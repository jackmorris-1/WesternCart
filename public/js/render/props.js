// Items, projectiles, hazards and trackside objects.
// Every mesh comes from one packed file (built by assets/props/build). Nearly all of them share a single material, the "kit":
// a stack of real surfaces (oak, rust, chipped paint, worn steel, leather, rope, hide...) that each vertex picks from and tints.
import * as THREE from 'three';
import { E } from '../shared/world.js';
import { RIDERS } from '../shared/riders.js';

const DIR = '/assets/props/', LAYERS = 9, SIZE = 512, PI = Math.PI, TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const geos = new Map(), waiting = new Map(), info = {}; // geometry by name; meshes made before loading finished

// ---- Materials ----
const blank = (n) => { const t = new THREE.DataArrayTexture(new Uint8Array(4 * n).fill(160), 1, 1, n); t.needsUpdate = true; return t; };
const kitU = { kC: { value: blank(LAYERS) }, kN: { value: blank(LAYERS) }, kDust: { value: new THREE.Color('#8a6a48') }, kDusty: { value: 0.3 }, kGlow: { value: 3 } };
function kitMaterial(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, ...opts });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, kitU);
    s.vertexShader = `attribute vec4 kit; attribute vec2 kuv; varying vec3 vTint; varying float vLay; varying vec2 vK;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTint = kit.rgb * kit.rgb * 2.0; vLay = floor(kit.a * 255.0 + 0.5); vK = kuv;');
    s.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray kC, kN; uniform vec3 kDust; uniform float kDusty, kGlow; varying vec3 vTint; varying float vLay; varying vec2 vK;
      const float kMetal[11] = float[11](0.0, 0.0, 0.45, 0.25, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0); vec3 kTex, kDet; float kUp;\n${s.fragmentShader}`
      .replace('#include <map_fragment>', `int kl = int(vLay + 0.5); float kz = min(vLay, 8.0); kTex = texture(kC, vec3(vK, kz)).rgb; kDet = texture(kN, vec3(vK, kz)).rgb;
        if (kl == 9) kTex = vec3(0.0); if (kl == 10) kDet = vec3(0.5, 0.5, 0.14); { vec3 c = kTex * vTint; float g = dot(c, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb *= mix(vec3(g), c, 0.66) * 0.78; } // sun-bleached and worn, nothing new on this planet`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * kDet.z;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * kMetal[kl];')
      .replace('#include <normal_fragment_maps>', `{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vK), s1 = dFdy(vK); vec3 r1 = cross(q1, normal), r0 = cross(normal, q0); vec3 T = r1 * s0.x + r0 * s1.x, B = r1 * s0.y + r0 * s1.y; float k = max(dot(T, T), dot(B, B)); vec2 d = kDet.xy * 2.0 - 1.0; if (k > 0.0) normal = normalize(normal + (T * d.x + B * d.y) * inversesqrt(k) * 1.1); }
        kUp = inverseTransformDirection(normal, viewMatrix).y; { float w = kDusty * smoothstep(0.25, 0.95, kUp) * step(vLay, 8.5) * (0.6 + 0.8 * kTex.g); diffuseColor.rgb = mix(diffuseColor.rgb, kDust * 0.8, clamp(w, 0.0, 0.9)); roughnessFactor = mix(roughnessFactor, 0.95, w); metalnessFactor *= 1.0 - w; }`)
      .replace('#include <emissivemap_fragment>', 'if (kl == 9) totalEmissiveRadiance += vTint * vTint * kGlow;');
  };
  m.customProgramCacheKey = () => 'kit4'; return m;
}
const kit = kitMaterial(), scanned = {};
for (const n of ['barrel', 'chest']) scanned[n] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, color: '#777' });

/** Settles the props into a map: `dust` powders their upper faces (snow does too), `amount` 0..1. `light` is the light falling on airborne dirt. */
export function setPropTheme({ dust = '#8a6a48', amount = 0.3, light } = {}) { kitU.kDust.value.set(dust); kitU.kDusty.value = amount; devilU.col.value.set(dust); if (light) devilU.light.value.copy(light); }

// ---- Loading ----
const image = async (f) => { const i = new Image(); i.src = DIR + f; await i.decode(); return i; };
const layers = async (f, srgb) => { // one tall strip becomes a stack of textures
  const im = await image(f), c = document.createElement('canvas'); c.width = SIZE; c.height = SIZE * LAYERS; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, SIZE, SIZE * LAYERS).data.buffer), SIZE, SIZE, LAYERS); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
};
const map = async (f, srgb) => { const t = new THREE.Texture(await image(f)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
let loading = null;
/** Fetches models and surfaces once. Anything created earlier fills in by itself. */
export function loadProps() {
  return loading ||= (async () => {
    const [J, B] = await Promise.all([fetch(DIR + 'pack.json').then((r) => r.json()), fetch(DIR + 'pack.bin').then((r) => r.arrayBuffer())]);
    for (const [name, e] of Object.entries(J)) {
      const g = new THREE.BufferGeometry(), n = e.n;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B, e.pos, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(B, e.nrm, n * 4), 4, true));
      if (scanned[name]) { const c = new Uint8Array(B, e.col, n * 4), f = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = (c[i * 4 + k] / 255) ** 2 * 2; g.setAttribute('color', new THREE.BufferAttribute(f, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(B, e.uv, n * 2), 2)); }
      else { g.setAttribute('kit', new THREE.BufferAttribute(new Uint8Array(B, e.col, n * 4), 4, true)); g.setAttribute('kuv', new THREE.BufferAttribute(new Float32Array(B, e.uv, n * 2), 2)); }
      if (e.si) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(B, e.si, n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(B, e.sw, n * 4), 4, true)); info[name] = { heads: e.heads, parent: e.parent }; }
      g.setIndex(new THREE.BufferAttribute(new (e.big ? Uint32Array : Uint16Array)(B, e.idx, e.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); geos.set(name, g);
    }
    for (const [name, list] of waiting) for (const f of list) f(geos.get(name)); waiting.clear();
    await Promise.all([layers('kit_color.jpg', true).then((t) => { kitU.kC.value = t; }), layers('kit_detail.jpg').then((t) => { kitU.kN.value = t; }), ...Object.entries(scanned).map(async ([n, m]) => { const [c, nr, arm] = await Promise.all([map(n + '_color.jpg', true), map(n + '_normal.jpg'), map(n + '_arm.jpg')]); m.map = c; m.normalMap = nr; m.roughnessMap = m.metalnessMap = arm; m.color.set('#fff'); m.needsUpdate = true; })]);
  })().catch((e) => { console.warn('Props failed to load', e); loading = null; });
}
const none = new THREE.BufferGeometry(); none.setAttribute('position', new THREE.Float32BufferAttribute(9, 3)); none.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
const whenReady = (name, f) => { if (geos.has(name)) f(geos.get(name)); else { if (!waiting.has(name)) waiting.set(name, []); waiting.get(name).push(f); } };
function mesh(name, material = scanned[name] || kit) { const m = new THREE.Mesh(none, material); m.name = name; m.visible = false; whenReady(name, (g) => { if (g) { m.geometry = g; m.visible = true; } }); m.castShadow = m.receiveShadow = true; return m; }
const wrap = (...kids) => { const group = new THREE.Group(); group.add(...kids); return { group, animate() {} }; };

// ---- Salvage built here, in the same surfaces: plain shapes gathered into one mesh ----
const WOOD = 0, STAIN = 1, RUST = 2, PAINT = 3, STEEL = 4, ROPE = 6, GLOWL = 9, TILE = [1.1, 1.2, 1.3, 1.7, 0.9, 0.5, 1, 0.55, 0.7, 1];
const M4 = new THREE.Matrix4(), N3 = new THREE.Matrix3(), V = new THREE.Vector3(), N = new THREE.Vector3(), EU = new THREE.Euler(), QU = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), QU.setFromEuler(EU.set(rx, ry, rz)), ONE);
class Salvage {
  constructor() { this.p = []; this.n = []; this.k = []; this.u = []; }
  add(geo, m, layer, tint) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, Q = g.attributes.normal, T = TILE[layer] || 1, byte = (v) => Math.round(Math.min(1, Math.sqrt(v / 2)) * 255), c = [byte(tint[0]), byte(tint[1]), byte(tint[2]), layer];
    N3.getNormalMatrix(m || M4.identity());
    for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i); N.fromBufferAttribute(Q, i); const ax = Math.abs(N.x), ay = Math.abs(N.y), az = Math.abs(N.z); this.u.push((ax > ay && ax > az ? V.z : V.x) / T, (ay > ax && ay > az ? V.z : V.y) / T); if (m) V.applyMatrix4(m); N.applyMatrix3(N3).normalize(); this.p.push(V.x, V.y, V.z); this.n.push(N.x, N.y, N.z); this.k.push(...c); }
    geo.dispose(); if (g !== geo) g.dispose(); return this;
  }
  box(w, h, d, m, layer, tint) { return this.add(new THREE.BoxGeometry(w, h, d), m, layer, tint); }
  cyl(r, r2, h, m, layer, tint, n = 12) { return this.add(new THREE.CylinderGeometry(r, r2, h, n), m, layer, tint); }
  torus(R, r, m, layer, tint, n = 18, arc = TAU) { return this.add(new THREE.TorusGeometry(R, r, 5, n, arc), m, layer, tint); }
  rope(pts, r, layer, tint, n = 12) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), n, r, 5), null, layer, tint); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('kit', new THREE.BufferAttribute(new Uint8Array(this.k), 4, true)); g.setAttribute('kuv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
const RUSTY = [0.85, 0.55, 0.4], OLD = [0.55, 0.5, 0.45], IRONY = [0.28, 0.27, 0.27], HEMP = [0.75, 0.62, 0.42], AMBER = [1, 0.5, 0.12];
{ // the item crate: a salvaged canister lashed with rope, a small lamp burning on top
  const b = new Salvage(); b.cyl(0.4, 0.4, 0.82, null, PAINT, [0.55, 0.52, 0.42], 14);
  for (const y of [-0.43, 0.43]) { b.cyl(0.45, 0.45, 0.1, at(0, y, 0), RUST, RUSTY, 14); b.cyl(0.3, 0.36, 0.08, at(0, y * 1.19, 0), STEEL, IRONY, 14); }
  for (const y of [-0.2, 0.17]) b.torus(0.405, 0.035, at(0, y, 0, PI / 2), RUST, OLD);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; b.box(0.09, 0.98, 0.05, at(Math.sin(a) * 0.43, 0, Math.cos(a) * 0.43, 0, a), STEEL, IRONY); }
  b.torus(0.42, 0.028, at(0, -0.02, 0, PI / 2 + 0.16), ROPE, HEMP).torus(0.42, 0.028, at(0, 0.02, 0, PI / 2 - 0.14, 0.5), ROPE, HEMP);
  b.cyl(0.1, 0.12, 0.05, at(0, 0.55, 0), STEEL, IRONY, 8).cyl(0.08, 0.08, 0.17, at(0, 0.66, 0), GLOWL, AMBER, 8).cyl(0.02, 0.13, 0.09, at(0, 0.79, 0), RUST, OLD, 8).torus(0.12, 0.014, at(0, 0.82, 0), STEEL, IRONY, 14, PI);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.box(0.014, 0.2, 0.014, at(Math.sin(a) * 0.095, 0.66, Math.cos(a) * 0.095), STEEL, IRONY); }
  geos.set('canister', b.geometry());
}
{ // the obstacle: a rusted fuel drum, dented, one rim sprung
  const b = new Salvage(), prof = [[0, 0.02], [0.44, 0.02], [0.47, 0.06], [0.445, 0.1], [0.44, 0.36], [0.475, 0.4], [0.44, 0.44], [0.432, 0.74], [0.47, 0.78], [0.435, 0.82], [0.44, 1.08], [0.47, 1.12], [0.43, 1.15], [0.4, 1.09], [0, 1.09]].map(([x, y]) => new THREE.Vector2(x, y)), g = new THREE.LatheGeometry(prof, 18), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { V.fromBufferAttribute(q, i); const dent = Math.max(0, 1 - Math.hypot(V.x - 0.4, V.y - 0.6, V.z - 0.15) * 2.4) * 0.14; q.setXYZ(i, V.x * (1 - dent), V.y, V.z * (1 - dent)); }
  g.computeVertexNormals(); b.add(g, null, RUST, [0.8, 0.5, 0.36]); b.cyl(0.451, 0.448, 0.2, at(0, 0.6, 0), PAINT, [0.62, 0.2, 0.12], 18); b.cyl(0.07, 0.07, 0.05, at(0.2, 1.11, 0.1), STEEL, IRONY, 8); geos.set('drum', b.geometry());
  geos.set('shard', new Salvage().box(0.26, 0.56, 0.02, at(0, 0, 0.012, 0.12), RUST, RUSTY).box(0.22, 0.3, 0.02, at(0.02, 0.38, -0.03, -0.3, 0, 0.1), PAINT, [0.6, 0.22, 0.13]).geometry());
  geos.set('rim', new Salvage().torus(0.45, 0.03, at(0, 0, 0, PI / 2), RUST, OLD).geometry());
}
/** Dressing for jump lips: `wreck` = a bent hull plate to ride up, `span` = the broken end of a bridge. `dune` and `ledge` are the ground's own.
 *  Returns { group, dispose() } in world space. */
export function createRampDressing(T) {
  const group = new THREE.Group(), o = {};
  for (const r of T.ramps || []) {
    if (r.style !== 'wreck' && r.style !== 'span') continue;
    const P = T.paths?.[r.path | 0] || T, lip = r.lip ?? r.s + r.len, len = r.len || 14, W = Math.min(r.w || 6, P.at(lip, o).hw), b = new Salvage(); let seed = 3 + Math.round(lip); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pt = (s, d, up = 0) => { P.at(s, o); return [o.x - o.tz * d, o.y + o.bank * d + up, o.z + o.tx * d]; };
    const frame = (s, d, up, rx = 0, ry = 0, rz = 0) => { const q = pt(s, d, up); P.at(s, o); return at(...q, 0, o.yaw, 0).multiply(at(0, 0, 0, rx, ry, rz)); };
    const pitch = (s) => -Math.atan2(pt(Math.min(lip, s + 0.6), 0)[1] - pt(Math.min(lip, s + 0.6) - 1.2, 0)[1], 1.2);
    if (r.style === 'wreck') {
      // plates overlapping up the rise, their sides curling like a piece of hull
      for (let s = lip - len * 0.92, n = 0; s < lip - 0.05; s += 2.1, n++) {
        const l = Math.min(2.25, lip - s + 0.1), mid = s + l / 2, cols = 5, cw = (W * 2) / cols;
        for (let c = 0; c < cols; c++) { const d = -W + cw * (c + 0.5), dull = 0.8 + rnd() * 0.35; b.box(cw - 0.03, 0.07, l, frame(mid, d, 0.045 + (n % 2) * 0.02, pitch(mid)), rnd() < 0.3 ? PAINT : RUST, rnd() < 0.3 ? [0.4 * dull, 0.42 * dull, 0.42 * dull] : [0.62 * dull, 0.45 * dull, 0.36 * dull]); }
        b.box(W * 2 + 0.2, 0.06, 0.16, frame(s + 0.08, 0, 0.11, pitch(s + 0.1)), STEEL, IRONY);
        for (let c = -W + 0.3; c <= W; c += 0.75) b.cyl(0.045, 0.06, 0.05, frame(s + 0.08, c, 0.15), STEEL, [0.45, 0.4, 0.36], 6);
      }
      for (const e of [-1, 1]) for (let s = lip - len * 0.85; s < lip - 0.4; s += 1.6) { const h = 0.25 + 0.9 * ((s - lip + len) / len) ** 2; b.box(0.09, h, 1.7, frame(s + 0.8, e * (W + 0.1), h / 2 - 0.05, pitch(s + 0.8), 0, -e * 0.45), RUST, [0.5, 0.34, 0.27]); b.box(0.16, 0.16, 1.7, frame(s + 0.8, e * (W + 0.14 + h * 0.2), h * 0.93, pitch(s + 0.8)), STEEL, IRONY); }
      // torn teeth past the lip, ribs and struts holding it over the drop
      for (let d = -W; d < W; d += 0.42) { const l = 0.2 + rnd() * rnd() * 1.1; b.add(new THREE.ConeGeometry(0.22, l, 3), frame(lip + l / 2 - 0.05, d + 0.2, -0.02, PI / 2 + (rnd() - 0.4) * 0.5), RUST, [0.45, 0.3, 0.22]); }
      b.box(W * 2 + 0.3, 0.3, 0.22, frame(lip - 0.12, 0, -0.14), STEEL, IRONY);
      for (const d of [-W * 0.85, -W * 0.3, W * 0.3, W * 0.85]) { b.box(0.2, 5, 0.26, frame(lip - 0.5, d, -2.6, 0.12), RUST, OLD); b.box(0.09, 3.6, 0.09, frame(lip - 1.9, d, -1.9, -0.75), STEEL, IRONY); }
    } else {
      // deck timbers up the rise, then a ragged break
      for (let s = lip - len * 0.8; s < lip + 0.1; s += 0.52) { const worn = 0.7 + rnd() * 0.45, over = s > lip - 1.6 ? rnd() * 0.3 : 0; b.box(W * 2 + 0.3 - rnd() * 0.5 - over * 2, 0.09, 0.44, frame(s, (rnd() - 0.5) * 0.25, 0.05, pitch(s), (rnd() - 0.5) * (over ? 0.14 : 0.03), (rnd() - 0.5) * 0.02), rnd() < 0.5 ? WOOD : STAIN, [0.62 * worn, 0.52 * worn, 0.42 * worn]); }
      const g = P.gapAt?.(lip + 1.5), ends = [[lip, 1]]; if (g) ends.push([g.to, -1]);
      for (const [s0, way] of ends) {
        for (let d = -W + 0.15; d < W; d += 0.5 + rnd() * 0.35) { const l = 0.3 + rnd() * rnd() * 2.2; b.box(0.2 + rnd() * 0.12, 0.12, l, frame(s0 + (way * l) / 2 - way * 0.3, d, -0.06 - rnd() * 0.12, rnd() * 0.3 * way, (rnd() - 0.5) * 0.2), STAIN, [0.5, 0.4, 0.3]); }
        for (const e of [-1, 1]) {
          b.box(0.3, 2.3, 0.3, frame(s0 - way * 0.4, e * (W + 0.25), 0.7, (rnd() - 0.5) * 0.14, 0, e * -0.07), WOOD, [0.5, 0.4, 0.32]); b.box(0.36, 0.42, 4.5, frame(s0 - way * 2.3, e * (W + 0.05), -0.32), STAIN, [0.45, 0.35, 0.27]);
          b.torus(0.21, 0.035, frame(s0 - way * 0.4, e * (W + 0.25), 1.55, PI / 2), ROPE, HEMP, 10);
          const a = pt(s0 - way * 0.4, e * (W + 0.25), 1.7), k = 2.5 + rnd() * 5; b.rope([pt(s0 - way * 6, e * (W + 0.25), 0.1), a], 0.035, ROPE, HEMP, 2); b.rope([a, pt(s0 + way * 0.9, e * (W + 0.2), 0.1), pt(s0 + way * (1.2 + rnd()), e * (W - 0.3 - rnd()), -k)], 0.035, ROPE, HEMP, 16);
          b.box(0.26, 7, 0.26, frame(s0 - way * 1.2, e * W * 0.8, -3.8, 0.1 * way, 0, e * 0.06), STAIN, [0.36, 0.28, 0.22]);
        }
      }
    }
    const m = new THREE.Mesh(b.geometry(), kit); m.name = r.style; m.castShadow = m.receiveShadow = true; group.add(m);
  }
  return { group, dispose() { for (const m of group.children) m.geometry.dispose(); group.removeFromParent(); } };
}

// ---- Animals: one skinned mesh with a small skeleton (0 body, 1 neck, 2 head, 3-6 front legs, 7-10 hind legs, 11 tail) ----
const zero = new THREE.Vector3(), wp = new THREE.Vector3();
function createBeast(name, { size = 1, stride = 1.7 } = {}) {
  const group = new THREE.Group(), seed = Math.random() * 9, bones = []; let ph = seed, t = seed, px, pz, sp = 0, run = 0, skel = null;
  whenReady(name, (g) => {
    if (!g) return; const I = info[name], P = I.heads.map((h) => new THREE.Vector3(...h));
    I.parent.forEach((p, i) => { const b = new THREE.Bone(); b.position.copy(P[i]).sub(p < 0 ? zero : P[p]); if (p >= 0) bones[p].add(b); bones.push(b); });
    const m = new THREE.SkinnedMesh(g, kit); m.name = name; m.add(bones[0]); m.updateMatrixWorld(true); m.bind(skel = new THREE.Skeleton(bones)); m.castShadow = m.receiveShadow = true; m.scale.setScalar(size); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0.2), 2.3); group.add(m);
  });
  const leg = (u, l, a, f, lift) => { bones[u].rotation.x = -Math.sin(a) * f; bones[l].rotation.x = Math.max(0, Math.cos(a)) * lift; }; // swing, then fold while travelling forward
  return { group, dispose() { skel?.dispose(); },
    animate(p, dt = 0) {
      if (!bones.length) return; t += dt; const x = p?.x ?? group.position.x, z = p?.z ?? group.position.z;
      if (px !== undefined && dt > 0) { const d = Math.hypot(x - px, z - pz); if (d < 3) { sp = damp(sp, d / dt, 8, dt); ph += (d / (lerp(stride, stride * 2.1, run) * size)) * TAU; } } px = x; pz = z; // feet are tied to ground covered, so they never skate
      run = damp(run, sp > 6 || p?.run ? 1 : 0, 6, dt); const go = Math.min(1, sp / 1.2), w = 1 - run, G = (o, q) => ph + lerp(o, q, run) * TAU, f = go * lerp(0.36, 0.72, run), l = go * lerp(0.7, 1.35, run);
      leg(3, 4, G(0.25, 0.42), f, l); leg(5, 6, G(0.75, 0.56), f, l); leg(7, 8, G(0, 0), f, l * 0.85); leg(9, 10, G(0.5, 0.13), f, l * 0.85);
      const b = bones[0]; b.position.y = 1.1 + go * (w * Math.sin(ph * 2) * 0.018 + run * Math.sin(ph + 1) * 0.085); b.rotation.x = run * go * Math.sin(ph + 0.4) * 0.1; b.rotation.z = go * w * Math.sin(ph) * 0.03;
      const graze = (1 - go) * (0.5 + 0.5 * Math.sin(t * 0.35 + seed)); bones[1].rotation.x = graze * 0.55 - b.rotation.x * 0.7 + go * w * Math.sin(ph * 2 + 1) * 0.05 + run * 0.12; bones[2].rotation.x = graze * 0.3 + run * Math.sin(ph + 1.4) * 0.1; bones[2].rotation.y = w * Math.sin(t * 0.7 + seed) * 0.16;
      bones[11].rotation.z = Math.sin(t * 2.3 + seed) * 0.28; bones[11].rotation.x = run * 0.9 + Math.sin(t * 1.7) * 0.08;
    } };
}
export const createCow = (skin) => (skin === 'buffalo' ? createBuffalo() : createBeast('longhorn'));
export const createBuffalo = () => createBeast('buffalo', { size: 1.12, stride: 1.9 });
// A stampede: nine head in a ragged wedge, about 13 m long and 7 m wide, each with its own pace and wander.
function createHerd() {
  const group = new THREE.Group(), all = [[0, 5.4], [-1.9, 3.6], [1.8, 3], [-0.2, 1.2], [-3, 0], [2.9, -0.6], [-1.3, -2.6], [1.2, -3.4], [-0.1, -5.6]].map(([x, z], i) => { const b = createBeast('longhorn', { size: 0.94 + ((i * 7) % 5) * 0.035 }); b.x = x; b.z = z; b.k = i * 1.7; group.add(b.group); return b; }); let t = 0;
  return { group, members: all, dispose() { all.forEach((b) => b.dispose()); }, animate(e, dt = 0) { t += dt; group.updateWorldMatrix(true, false); for (const b of all) { b.group.position.set(b.x + Math.sin(t * 1.3 + b.k) * 0.35, 0, b.z + Math.sin(t * 0.9 + b.k * 2) * 0.6); b.group.rotation.y = Math.cos(t * 1.3 + b.k) * 0.06; wp.copy(b.group.position).applyMatrix4(group.matrixWorld); b.animate({ x: wp.x, z: wp.z, run: true }, dt); } } };
}

// ---- Dust devil: a turning funnel of streaked dirt; the particle system adds the billows round it ----
const devilU = { t: { value: 0 }, col: { value: new THREE.Color('#a87850') }, light: { value: new THREE.Vector3(1, 1, 1) } };
const funnel = (() => { const R = 14, S = 26, P = [], U = [], I = []; for (let j = 0; j <= R; j++) for (let i = 0; i <= S; i++) { P.push(i / S, j / R, 0); U.push(i / S, j / R); } for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i; I.push(a, a + 1, a + S + 1, a + 1, a + S + 2, a + S + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 5); return g; })();
const devilMats = [1, 0.55].map((k) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...devilU, k: { value: k } },
  vertexShader: 'uniform float t, k; varying vec2 v; varying float f; void main(){ float h = position.y, a = position.x * 6.28318, r = (0.28 + pow(h, 1.5) * 2.3) * k; vec3 p = vec3(cos(a) * r + sin(h * 5.0 - t * 3.0) * 0.42 * h, h * 6.2 * (0.75 + 0.25 * k), sin(a) * r + cos(h * 4.0 - t * 2.6) * 0.42 * h); vec4 m = modelViewMatrix * vec4(p, 1.0); f = abs(dot(normalize(normalMatrix * vec3(cos(a), -0.35, sin(a))), normalize(m.xyz))); v = uv; gl_Position = projectionMatrix * m; }',
  fragmentShader: `uniform float t, k; uniform vec3 col, light; varying vec2 v; varying float f; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float n(vec2 p, float w){ vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q); float a = mod(i.x, w), b = mod(i.x + 1.0, w); return mix(mix(h(vec2(a, i.y)), h(vec2(b, i.y)), q.x), mix(h(vec2(a, i.y + 1.0)), h(vec2(b, i.y + 1.0)), q.x), q.y); }
    void main(){ float x = v.x * 10.0 + t * (9.0 + k * 3.0) + v.y * 7.0, y = v.y * 7.0 - t * 1.6, s = n(vec2(x, y), 10.0) * 0.6 + n(vec2(x * 2.0, y * 3.0 + 7.0), 20.0) * 0.4; float a = smoothstep(0.34, 0.72, s) * smoothstep(0.0, 0.5, f) * smoothstep(1.0, 0.72, v.y) * 0.72; gl_FragColor = vec4(col * light * (0.45 + s * 0.8) * (0.7 + v.y * 0.5), a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` }));
function devilGroup() { const g = new THREE.Group(); for (const m of devilMats) { const o = new THREE.Mesh(funnel, m); o.renderOrder = 18; g.add(o); } return g; }

// ---- Items ----
const small = (g, k, y) => { g.scale.setScalar(k); g.position.y = y; return g; };
const MODELS = {
  carrot: () => mesh('carrot'), carrots: () => mesh('carrots'), horseshoe: () => mesh('horseshoe'), tumbleweed: () => mesh('tumbleweed'), snake: () => mesh('snake'), dynamite: () => mesh('dynamite'), lasso: () => mesh('lasso'), star: () => mesh('star'),
  sixshooter: () => mesh('sixshooter'), shotgun: () => mesh('shotgun'), whiskey: () => mesh('bottle'), horde: () => small(createCow().group, 0.4, -0.4), devil: () => small(devilGroup(), 0.2, -0.5), train: () => small(engine().group, 0.24, -0.35),
};
export function createItemModel(id) { return wrap((MODELS[id] || MODELS.carrot)()); }

export function createEntity(type) {
  if (type === E.SNAKE) { const m = mesh('snake'), o = wrap(m); let t = Math.random() * 9; o.animate = (e, dt = 0) => { t += dt; const b = Math.sin(t * 4) * 0.015; m.rotation.y = Math.sin(t * 1.7) * 0.35; m.scale.set(1 + b, 1 + b * 2.6, 1 + b); m.position.x = Math.sin(t * 70) * 0.006; }; return o; }
  if (type === E.TUMBLE) { const m = mesh('tumbleweed'), o = wrap(m); m.position.y = 0.75; m.rotation.order = 'YXZ'; o.animate = (e, dt = 0) => { m.rotation.x += dt * 15; m.rotation.y = Math.sin((e?.t || 0) * 3) * 0.4; }; return o; }
  if (type === E.SHOE) { const m = mesh('horseshoe'), o = wrap(m); m.position.y = 0.95; m.scale.setScalar(1.15); m.rotation.order = 'YXZ'; m.rotation.x = PI / 2 - 0.25; o.animate = (e, dt = 0) => { m.rotation.z += dt * 21; }; return o; }
  if (type === E.TNT) { const m = mesh('dynamite'), o = wrap(m); m.position.y = 0.32; o.animate = (e, dt = 0) => { if (e?.h > 0) { m.rotation.x += dt * 12; m.rotation.z += dt * 3; } else { m.rotation.x = 0; m.rotation.z = 0.12; m.scale.setScalar(1 + Math.max(0, Math.sin((e?.t || 0) * 26)) * 0.14); } }; return o; }
  if (type === E.HORDE) return createHerd();
  const g = devilGroup(), o = wrap(g); let t = 0; o.animate = (e, dt = 0) => { t += dt; devilU.t.value += dt; g.rotation.z = Math.sin(t * 2.1) * 0.08; g.rotation.x = Math.cos(t * 1.7) * 0.08; g.scale.setScalar(Math.min(1, 0.3 + t * 2)); }; return o;
}
export const createCrate = () => wrap(mesh('canister', kit));
export const createBarrel = () => wrap(mesh('drum', kit));
/** The hidden reward: a banded chest spilling gold. */
export const createSecret = () => { const c = mesh('chest'); c.scale.setScalar(1.35); c.rotation.x = -0.06; const g = mesh('gold'); g.scale.setScalar(1.25); return wrap(c, g); };

/** A burst barrel: staves and hoops thrown about, settling on the ground, then gone. `burst(x, y, z, vx, vz)` starts it, `animate(dt)` runs it. */
export function createWreck() {
  const N = 14, H = 3, staves = new THREE.InstancedMesh(none, kit, N), hoops = new THREE.InstancedMesh(none, kit, H), group = new THREE.Group(), o = new THREE.Object3D(), bits = []; let life = 0, floor = 0;
  staves.geometry = geos.get('shard'); hoops.geometry = geos.get('rim'); for (const m of [staves, hoops]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); } group.visible = false;
  for (let i = 0; i < N + H; i++) bits.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), rest: false, ho: i >= N, yaw: 0 });
  const dq = new THREE.Quaternion(), ax = new THREE.Vector3(), flat = new THREE.Quaternion(), e = new THREE.Euler(), R = (a, b) => a + Math.random() * (b - a);
  return { group, dispose() { staves.dispose(); hoops.dispose(); },
    burst(x, y, z, vx, vz) { life = 4.5; floor = y; group.visible = true; bits.forEach((b, i) => { const a = (i / N) * TAU, c = Math.cos(a), s = Math.sin(a), r = b.ho ? 0 : 0.44, k = R(0.35, 0.75), o = R(2, 6); b.rest = false; b.p.set(x + s * r, y + (b.ho ? 0.3 + (i - N) * 0.35 : 0.6), z + c * r); b.q.setFromEuler(e.set(0, a, 0, 'XYZ')); b.v.set(vx * k + s * o, R(2.5, 8.5), vz * k + c * o); b.w.set(R(-11, 11), R(-5, 5), R(-11, 11)); }); },
    animate(dt) {
      if (life <= 0) { group.visible = false; return; } life -= dt; const k = Math.min(1, Math.max(0.001, life / 0.6));
      bits.forEach((b, i) => {
        if (!b.rest) { b.v.y -= 24 * dt; b.p.addScaledVector(b.v, dt); const l = b.w.length(); if (l > 0.01) b.q.premultiply(dq.setFromAxisAngle(ax.copy(b.w).multiplyScalar(1 / l), l * dt)); const g = floor + 0.04; if (b.p.y < g) { b.p.y = g; if (b.v.y < -2.5) { b.v.y *= -0.35; b.v.x *= 0.62; b.v.z *= 0.62; b.w.multiplyScalar(0.55); } else { b.rest = true; b.yaw = R(0, TAU); } } }
        else b.q.slerp(flat.setFromEuler(e.set(b.ho ? 0 : PI / 2, b.yaw, 0, 'YXZ')), 1 - Math.exp(-14 * dt));
        o.position.copy(b.p); o.quaternion.copy(b.q); o.scale.setScalar(k); o.updateMatrix(); (b.ho ? hoops : staves).setMatrixAt(b.ho ? i - N : i, o.matrix);
      }); staves.instanceMatrix.needsUpdate = hoops.instanceMatrix.needsUpdate = true;
    } };
}
export const createCart = () => { const m = mesh('cart'), o = wrap(m); let t = Math.random() * 9; o.animate = (p, dt = 0) => { t += dt; m.position.y = Math.abs(Math.sin(t * 17)) * 0.025; m.rotation.z = Math.sin(t * 13) * 0.014; }; return o; };

// ---- Locomotive ----
const tinted = new Map(), tint = (c) => { if (!tinted.has(c)) tinted.set(c, kitMaterial({ color: new THREE.Color(c).multiplyScalar(1.5) })); return tinted.get(c); };
function engine() {
  const body = mesh('loco'), a = mesh('axle'), b = mesh('axle'), rod = mesh('rod'), o = wrap(body, a, b, rod); a.position.set(0, 0.56, -0.35); b.position.set(0, 0.56, 0.75); let w = 0;
  o.roll = (d) => { w += d / 0.56; a.rotation.x = b.rotation.x = w; rod.position.set(0, 0.56 + Math.cos(w) * 0.22, 0.2 + Math.sin(w) * 0.22); }; o.roll(0); return o;
}
export function createLoco(look = 0) {
  const R = RIDERS[look] || RIDERS[0], o = engine(), d = new THREE.Group(), body = o.group.children[0]; d.position.set(0, 0.68, -1.75); d.scale.setScalar(1.12); d.add(mesh('driver_coat', tint(R.coat)), mesh('driver_skin', tint(R.skin)), mesh('driver_hat', tint(R.hat))); o.group.add(d); let t = 0;
  o.animate = (s, dt = 0) => { t += dt; o.roll((s?.speed || 30) * dt * 0.45); const y = Math.sin(t * 23) * 0.02; body.position.y = y; body.rotation.z = Math.sin(t * 11) * 0.012; d.position.y = 0.68 + y * 1.6; d.rotation.z = Math.sin(t * 5) * 0.06; }; return o;
}
export function createTrain(len = 42) {
  const e = engine(), o = wrap(e.group), K = ['boxcar', 'logcar', 'boxcar2'], cars = []; e.group.scale.setScalar(1.35); e.group.position.z = -4.15;
  const ten = mesh('tender'); ten.position.z = -10.1; ten.scale.setScalar(1.1); o.group.add(ten); cars.push(ten);
  for (let i = 0, z = -16.6; z - 3.5 > -len; i++, z -= 7.2) { const c = mesh(K[i % 3]); c.position.z = z; c.scale.setScalar(1.08); o.group.add(c); cars.push(c); }
  let t = 0; o.animate = (p, dt = 0) => { t += dt; e.roll((dt * 32) / 1.35); cars.forEach((c, i) => { c.rotation.z = Math.sin(t * 6 + i * 1.7) * 0.012; c.position.y = Math.abs(Math.sin(t * 9 + i)) * 0.02; }); }; return o;
}
/** One of everything, for compiling shaders and uploading textures before the race starts. */
export const warmup = () => [createCrate(), createBarrel(), createSecret(), createCow(), createCart(), createLoco(0), createWreck(), ...Object.values(E).map(createEntity)];
