// Living (and dead) things and loose rock: how each is built, and where it grows.
import * as THREE from 'three';
import { clamp, lerp, rng, smooth } from '../../shared/track.js';
import { Batch, Herd, C } from './mesh.js';

const V = THREE.Vector3;
// Small mesh made of atlas cards. Cards carry a sway weight and soft outward normals so clumps light like volumes.
class Cards {
  constructor(at) { this.at = at; this.p = []; this.n = []; this.u = []; this.c = []; this.s = []; this.i = []; }
  // One card: centre of its foot, up axis, right axis, size, atlas name. bend > 0 droops the tip (needs seg > 1).
  card(name, foot, up, right, h, { w = null, col = 1, col0 = null, sway0 = 0, sway1 = 0.2, seg = 1, droop = 0, nrm = null, flip = false, mid = 0.5 } = {}) {
    const r = this.at[name]; if (!r) return; const W = w ?? h * r[4], k = this.p.length / 3, u0 = flip ? r[2] : r[0], u1 = flip ? r[0] : r[2], f = new V().crossVectors(right, up).normalize();
    for (let j = 0; j <= seg; j++) { const t = j / seg, y = t * h, dy = -droop * t * t * h; for (const e of [0, 1]) { const q = (e - mid) * W, P = [foot[0] + up.x * y + right.x * q, foot[1] + up.y * y + right.y * q + dy, foot[2] + up.z * y + right.z * q]; this.p.push(...P); const N = nrm ? nrm(P, f) : f; this.n.push(N.x, N.y, N.z); this.u.push(e ? u1 : u0, lerp(r[1], r[3], t)); const c = lerp(col0 ?? col, col, t); this.c.push(c, c, c); this.s.push(lerp(sway0, sway1, t)); } }
    for (let j = 0; j < seg; j++) { const a = k + j * 2; this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  geo() { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aSway', f(this.s, 1)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
const UP = new V(0, 1, 0), yawv = (a) => new V(Math.cos(a), 0, -Math.sin(a));
const cross = (at, name, h, n = 2, o = {}) => { const K = new Cards(at); for (let i = 0; i < n; i++) K.card(Array.isArray(name) ? name[i % name.length] : name, [0, o.y || 0, 0], UP, yawv((i / n) * Math.PI + (o.turn || 0)), h, { col0: 0.45, col: 1, sway1: 0.22, flip: i % 2 === 1, ...o, nrm: (p) => new V(p[0] * 0.5, h * 0.55 + p[1] * 0.2, p[2] * 0.5).normalize() }); return K.geo(); };
const trunk = (fn) => { const B = new Batch(() => [0, 0, 0, 1], 1e6); fn(B); const b = B.bins.get('bark|0,0') || [...B.bins.values()][0]; const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(b.p, 3)); g.setAttribute('normal', f(b.n, 3)); g.setAttribute('uv', f(b.u, 2)); g.setAttribute('color', f(b.c, 3)); g.setIndex(b.i); g.computeBoundingSphere(); return g; };

function fir(at, seed, h = 14) { // whorls of drooping fronds round a straight trunk
  const r = rng(seed), K = new Cards(at), base = 0.16 + r() * 0.12; const n = 15;
  for (let i = 0; i < n; i++) { const t = i / (n - 1), y = h * lerp(base, 0.95, t), len = lerp(h * 0.25, h * 0.045, Math.pow(t, 0.85)) * (0.85 + r() * 0.3), m = Math.round(lerp(6, 4, t)), a0 = r() * 6; for (let k = 0; k < m; k++) { const a = a0 + (k / m) * 6.283 + (r() - 0.5) * 0.4, out = yawv(a), up = out.clone().multiplyScalar(Math.cos(0.12)).add(new V(0, lerp(0.02, 0.55, t), 0)).normalize(), right = new V().crossVectors(up, UP).normalize(); K.card('fir_frond', [out.x * 0.1, y, out.z * 0.1], up, right, len, { w: len * 0.86, col0: 0.42, col: lerp(0.8, 1.05, t), sway0: 0.02, sway1: 0.16 + t * 0.12, seg: 2, droop: 0.3 * (1 - t * 0.7), nrm: (p) => new V(p[0] * 0.6, 0.55 * h * 0.18 + (p[1] - y) * 0.4, p[2] * 0.6).normalize() }); } }
  for (let k = 0; k < 2; k++) K.card(k ? 'fir_b' : 'fir_a', [0, h * 0.6, 0], UP, yawv(k * 1.57 + 0.4), h * 0.42, { w: h * 0.17, col0: 0.6, sway0: 0.05, sway1: 0.3, nrm: (p) => new V(p[0], h * 0.05, p[2]).normalize() });
  return { leaf: K.geo(), bark: trunk((B) => { B.tube('bark', [[0, -0.6, 0], [0, 0.3, 0], [0, h * 0.5, 0], [0, h * 0.97, 0]], [h * 0.026, h * 0.0185, h * 0.011, 0.02], 7, (t) => [0.6 + t * 0.3, 0.6 + t * 0.3, 0.6 + t * 0.3]); for (let i = 0; i < 7; i++) { const a = r() * 6.28, y = h * (0.06 + r() * 0.2), l = 0.4 + r() * 0.7; B.tube('bark', [[0, y, 0], [Math.cos(a) * l, y - 0.05, Math.sin(a) * l]], [0.035, 0.01], 3, [0.5, 0.5, 0.5]); } }) };
}
// A branching skeleton; returns tips for leaves to hang on.
function limbs(B, r, o) {
  const tips = [], go = (p, d, len, rad, lv) => { const n = lv === 0 ? 5 : 3, pts = [p], rs = [rad]; let q = p, D = d.clone(); for (let i = 1; i <= n; i++) { D.add(new V((r() - 0.5) * o.kink, (r() - 0.5) * o.kink * 0.6 + (lv ? o.lift : 0), (r() - 0.5) * o.kink)).normalize(); q = [q[0] + D.x * len / n, q[1] + D.y * len / n, q[2] + D.z * len / n]; pts.push(q); rs.push(rad * lerp(1, lv === o.levels ? 0.12 : 0.55, i / n)); }
    if (lv === 0) { pts.unshift([p[0], p[1] - 0.7, p[2]]); rs.unshift(rad * (o.flare || 1.7)); rs[1] = rad * 1.12; } B.tube('bark', pts, rs, lv === 0 ? 8 : lv === 1 ? 5 : 3, [1, 1, 1].map((c) => c * (lv ? 0.92 : 0.8))); if (lv >= o.levels - 1) tips.push({ p: q, d: D.clone(), lv }); if (lv >= o.levels) return;
    const k = o.split[lv]; for (let i = 0; i < k; i++) { const f = lv === 0 ? lerp(o.fork || 0.55, 1, i / Math.max(1, k - 1)) : lerp(0.45, 1, (i + 1) / k), at = Math.min(n, Math.max(1, Math.round(f * n))) + (lv === 0 ? 1 : 0), a = i * 2.4 + r() * 1.2, side = new V(Math.cos(a), 0, Math.sin(a)), nd = D.clone().multiplyScalar(lv ? 0.75 : 0.5).add(side.multiplyScalar(o.spread)).add(new V(0, o.up, 0)).normalize(); go(pts[at], nd, len * o.shrink * (0.8 + r() * 0.4), rs[at] * 0.68, lv + 1); } };
  go([0, 0, 0], new V((r() - 0.5) * (o.lean || 0.1), 1, (r() - 0.5) * (o.lean || 0.1)).normalize(), o.h, o.rad, 0); return tips;
}
function deadTree(seed, h = 7) { const r = rng(seed); return trunk((B) => limbs(B, r, { h: h * 0.5, rad: h * 0.034, levels: 3, split: [4, 3, 3], kink: 0.55, spread: 0.8, up: 0.3, lift: 0.04, shrink: 0.62, lean: 0.35, flare: 2 })); }
function leafy(at, seed, h, { cards = ['leaf_a', 'leaf_b'], size = 0.3, moss = 0, levels = 2, spread = 0.75, up = 0.5, per = 3, col = 1, flare = 1.7, fork = 0.5, rad = 0.03 } = {}) {
  const r = rng(seed), K = new Cards(at); let tips; const bark = trunk((B) => { tips = limbs(B, r, { h: h * 0.5, rad: h * rad, levels, split: [6, 4, 3], kink: 0.35, spread, up, lift: 0.08, shrink: 0.62, lean: 0.16, flare, fork }); });
  const cy = h * 0.62; for (const t of tips) for (let k = 0; k < per; k++) { const s = h * size * (0.75 + r() * 0.5), a = r() * 6.28, up = new V((r() - 0.5) * 0.9, 1, (r() - 0.5) * 0.9).normalize(), right = new V().crossVectors(up, yawv(a)).normalize(), c = [t.p[0] + (r() - 0.5) * s * 0.7, t.p[1] - s * 0.5 + (r() - 0.35) * s * 0.4, t.p[2] + (r() - 0.5) * s * 0.7]; if (cards.length) K.card(cards[Math.floor(r() * cards.length)], c, up, right, s, { col0: 0.5 * col, col: (0.8 + r() * 0.3) * col, sway0: 0.08, sway1: 0.2, flip: r() < 0.5, nrm: (p) => new V(p[0], (p[1] - cy) * 1.1 + h * 0.12, p[2]).normalize() }); }
  if (moss) for (const t of tips) for (let k = 0; k < moss; k++) { const l = h * (0.12 + r() * 0.16); K.card('moss', [t.p[0] + (r() - 0.5) * h * 0.16, t.p[1] - l + h * 0.02, t.p[2] + (r() - 0.5) * h * 0.16], UP, yawv(r() * 6), l, { col0: 0.95, col: 0.55, sway0: 0.35, sway1: 0 }); }
  return { leaf: K.geo(), bark };
}
function saguaro(seed) { const r = rng(seed); return trunk((B) => { const h = 4.4 + r() * 2.4, g = (t) => { const k = 0.7 + t * 0.35; return [k, k, k]; }; const rib = (pts, rad, s) => B.tube('bark', pts, rad, s, g, { rib: 0.16, uv: 0.5 }); rib([[0, -0.4, 0], [0, 0.6, 0], [0, h * 0.5, 0], [0.04, h * 0.85, 0], [0.05, h * 0.97, 0], [0.05, h, 0]], [0.24, 0.3, 0.34, 0.31, 0.2, 0.02], 16); const n = 1 + Math.floor(r() * 3.4); for (let i = 0; i < n; i++) { const a = r() * 6.28, y = h * (0.32 + r() * 0.25), o = 0.75 + r() * 0.35, u = 1 + r() * 1.7, c = Math.cos(a), s = Math.sin(a); rib([[c * 0.2, y, s * 0.2], [c * o * 0.7, y + 0.03, s * o * 0.7], [c * o, y + 0.32, s * o], [c * o * 1.03, y + u * 0.6, s * o * 1.03], [c * o * 1.03, y + u * 0.93, s * o * 1.03], [c * o * 1.03, y + u, s * o * 1.03]], [0.13, 0.19, 0.21, 0.2, 0.13, 0.01], 12); } }); }

export function buildKinds(at, rocks, mats, hi) {
  const leaf = mats.leaf, bark = mats.bark, depth = new THREE.MeshDepthMaterial({ map: leaf.userData.map, alphaTest: 0.45, side: THREE.DoubleSide }), L = (g) => ({ geo: g, mat: leaf, depth }), T = (g, m = bark) => ({ geo: g, mat: m }), K = {}, k = hi ? 1 : 0.6;
  const tree = (v, imp, h, f1, f2, r = h * 0.6) => ({ lods: [{ parts: [L(v.leaf), T(v.bark)], far: f1 * k }, { parts: [L(imp)], far: f2 }], radius: r, solid: h * 0.05 });
  const impostor = (name, h, n = 2, col = 0.85) => cross(at, name, h, n, { col, col0: col * 0.7, sway1: 0.15 });
  K.fir1 = () => { const t = tree(fir(at, 3, 15), impostor(['fir_a', 'fir_b'], 15.5, 3), 15, 75, 700, 9); return t; }; K.fir2 = () => tree(fir(at, 8, 11), impostor(['fir_b', 'fir_a'], 11.4, 3), 11, 70, 600, 7); K.fir3 = () => tree(fir(at, 21, 19), impostor(['fir_a', 'fir_b'], 19.6, 3), 19, 85, 800, 11);
  K.pine = () => ({ lods: [{ parts: [L(cross(at, ['pine_a', 'pine_b'], 6.5, 4))], far: 500 }], radius: 4 });
  K.cotton1 = () => tree(leafy(at, 5, 13, { size: 0.27 }), impostor('tree_c', 13, 2), 13, 95, 700); K.cotton2 = () => tree(leafy(at, 12, 10, { size: 0.3 }), impostor('tree_c', 10.4, 2), 10, 85, 600);
  K.cypress1 = () => tree(leafy(at, 31, 15, { size: 0.2, moss: 3, levels: 2, spread: 1.1, up: 0.25, per: 2, col: 0.8, flare: 4.2, fork: 0.62, rad: 0.034 }), impostor('tree_c', 14.5, 2, 0.6), 15, 110, 600); K.cypress2 = () => tree(leafy(at, 37, 12, { size: 0.17, moss: 4, spread: 1.2, up: 0.2, per: 1, col: 0.75, flare: 4.6, fork: 0.6, rad: 0.036 }), impostor('tree_c', 11.5, 2, 0.55), 12, 100, 500);
  K.dead1 = () => ({ lods: [{ parts: [T(deadTree(4, 8), mats.deadbark)], far: 420 }], radius: 6, solid: 0.5 }); K.dead2 = () => ({ lods: [{ parts: [T(deadTree(9, 6), mats.deadbark)], far: 360 }], radius: 5, solid: 0.4 }); K.dead3 = () => ({ lods: [{ parts: [T(deadTree(17, 10), mats.deadbark)], far: 460 }], radius: 7, solid: 0.6 });
  for (const [n, s] of [['cactus1', 2], ['cactus2', 7], ['cactus3', 15]]) K[n] = () => ({ lods: [{ parts: [T(saguaro(s), mats.cactus)], far: 420 }], radius: 4.5, solid: 0.5 });
  K.quiver = () => ({ lods: [{ parts: [L(cross(at, 'quiver', 4.4, 3, { col0: 0.8 }))], far: 360 }], radius: 3 });
  K.sage = () => ({ lods: [{ parts: [L(cross(at, ['searsia_a', 'searsia_b', 'searsia_d'], 1.25, 3, { w: 1.5 }))], far: 130 }, { parts: [L(cross(at, 'searsia_b', 1.25, 1, { w: 1.5 }))], far: 260 }], radius: 1.1 }); K.brush = () => ({ lods: [{ parts: [L(cross(at, ['rooibos_a', 'rooibos_b'], 0.95, 3))], far: 130 }, { parts: [L(cross(at, 'rooibos_a', 0.95, 1))], far: 260 }], radius: 0.9 }); K.bush = () => ({ lods: [{ parts: [L(cross(at, ['searsia_a', 'searsia_b', 'searsia_d'], 2.5, 4, { w: 2.5 }))], far: 300 }], radius: 1.8 });
  K.fern = () => ({ lods: [{ parts: [L(cross(at, ['fern_b', 'fern_c'], 0.62, 3))], far: 90 }], radius: 0.9 }); K.reed = () => ({ lods: [{ parts: [L(cross(at, ['grass1_t', 'grass1_b'], 1.7, 4, { col0: 0.4 }))], far: 130 }], radius: 1.2 });
  // Scanned rock. Sizes here are metres across at scale 1.
  if (rocks) for (const n in rocks) { const R = rocks[n], wood = n === 'log' || n.startsWith('branch') || n === 'stump', m = wood ? mats.logwood : mats.rock, big = n.startsWith('cliff'); K[n] = () => ({ lods: [{ parts: [T(R.lods[0], m)], far: (big ? 90 : 26) * k }, { parts: [T(R.lods[1], m)], far: big ? 900 : n.startsWith('stone') || wood ? 170 : 420 }], radius: 0.8, cast: 1, solid: 0.35 }); }
  return { K, depth };
}

// Low cover near the trail: dense, cheap, drawn square by square and only close up.
export class Turf extends THREE.Object3D {
  constructor(far) { super(); this.isLOD = true; this.autoUpdate = true; this.far = far; this.name = 'turf'; this.cells = []; }
  update(cam) { const e = cam.matrixWorld.elements; for (const m of this.children) { const b = m.userData; m.visible = Math.hypot(b.x - e[12], b.y - e[13], b.z - e[14]) < this.far + b.r; } }
}
export function buildTurf(list, at, mat, far) { // list: { x, y, z, s, a, kind, tint, lit }
  const T = new Turf(far), kinds = {}, bins = new Map(), S = 36; for (const g of list) { const k = `${g.kind}|${Math.floor(g.x / S)},${Math.floor(g.z / S)}`; if (!bins.has(k)) bins.set(k, []); bins.get(k).push(g); } let tris = 0;
  const names = { dry: ['grass2_d', 'grass2_e', 'grass2_b'], green: ['grass1_a', 'grass1_b', 'grass2_d'], tall: ['grass1_b', 'grass2_e', 'grass1_t'] };
  for (const [k, l] of bins) { const kind = k.split('|')[0], g0 = kinds[kind] || (kinds[kind] = cross(at, names[kind] || names.dry, 1, 3, { col0: 0.32, col: 1.1, sway1: 0.3 })), g = new THREE.BufferGeometry(); for (const a in g0.attributes) g.setAttribute(a, g0.attributes[a]); g.setIndex(g0.index); const im = new THREE.InstancedMesh(g, mat, l.length), M = new THREE.Matrix4(), Li = new Float32Array(l.length * 4), c = new THREE.Color(), sc = new V(), q = new THREE.Quaternion(), p = new V(), bx = new THREE.Box3();
    l.forEach((o, i) => { q.setFromAxisAngle(UP, o.a); M.compose(p.set(o.x, o.y, o.z), q, sc.set(o.s, o.s * (o.t || 1), o.s)); im.setMatrixAt(i, M); im.setColorAt(i, c.setRGB(...o.tint)); Li.set(o.lit || [0, 0, 0, 1], i * 4); bx.expandByPoint(p); }); g.setAttribute('aLit', new THREE.InstancedBufferAttribute(Li, 4)); bx.expandByScalar(1.5); im.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); const s = im.boundingSphere; im.userData = { x: s.center.x, y: s.center.y, z: s.center.z, r: s.radius }; im.receiveShadow = true; im.matrixAutoUpdate = false; T.add(im); tris += l.length * 6; }
  T.tris = tris; return T;
}

// Decide what grows where. `busy(x, z, r)` says a building or prop is in the way.
export function scatter(F, L, hi, light, busy) {
  const { track } = F, out = {}, turf = [], r = rng((track.def.seed || 1) * 31 + 7), o = {}, nz = F.nz, put = (k, it) => (out[k] || (out[k] = [])).push(it), M = () => new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new V(), p = new V();
  const tintOf = (t) => { const k = 0.82 + r() * 0.36; if (!t) return [k, k, k]; const a = C(t[Math.floor(r() * t.length)]); return [a[0] * k, a[1] * k, a[2] * k]; };
  for (const S of L.flora || []) { const kinds = [].concat(S.kind), dens = S.per * (hi ? 1 : S.low ?? 0.5);
    for (const P of F.paths) { const n = Math.round((P.length / 100) * dens); for (let i = 0; i < n; i++) {
      const s = r() * P.length, sd = r() < 0.5 ? -1 : 1, a = P.at(s, {}), g = S.gap[0] + Math.pow(r(), S.pow ?? 1.6) * (S.gap[1] - S.gap[0]), d = sd * ((sd > 0 ? a.wallR : a.wallL) + g), x = a.x - a.tz * d, z = a.z + a.tx * d; if (S.clump && nz.fbm(x * 0.022 + kinds.length * 7, z * 0.022, 3) < S.clump + r() * 0.12) continue;
      F.at(x, z, o); if (o.gap < S.gap[0] * 0.92 || o.roof < F.caveW + 5) continue; if (S.wade ? o.y < o.wy - 1.1 : o.y < o.wy + (S.dry ?? 0.12)) continue; if (S.bank !== undefined && o.y > o.wy + S.bank) continue;
      const s0 = lerp(S.size[0], S.size[1], Math.pow(r(), S.sizePow ?? 1.5)), kind = kinds[Math.floor(r() * kinds.length)], rad = Math.max(0.8, s0 * (S.foot ?? 0.5)); if (S.foot && o.gap < rad + 0.6) continue; if (busy(x, z, rad)) continue;
      const sl = Math.max(Math.abs(F.heightAt(x + 1.5, z) - o.y), Math.abs(F.heightAt(x, z + 1.5) - o.y)) / 1.5; if (sl > (S.steep ?? 0.7)) continue; F.at(x, z, o);
      if (S.turf) { const t = tintOf(S.tint), q = light(x, o.y + 0.3, z, 0, 1, 0, o.sky); turf.push({ x, y: o.y - 0.06, z, s: s0, t: 0.8 + r() * 0.5, a: r() * 6.28, kind, tint: t, lit: [q[0], q[1], q[2], q[3]] }); continue; }
      const tilt = S.tilt ?? 0.05; q.setFromEuler(e.set((r() - 0.5) * tilt * 2, r() * 6.283, (r() - 0.5) * tilt * 2, 'YXZ')); const sy = s0 * (S.squash ? lerp(1 - S.squash, 1 + S.squash, r()) : 1), m = M().compose(p.set(x, o.y - s0 * (S.sink ?? 0.02), z), q, sc.set(s0, sy, s0)), c = light(x, o.y + s0 * 0.5, z, 0, 1, 0, o.sky); put(kind, { m, lit: [c[0], c[1], c[2], c[3]], tint: tintOf(S.tint) });
    } } }
  return { out, turf };
}
export function plant(herd, kinds, lists) { for (const k in lists) { const f = kinds[k]; if (!f) continue; const d = f(); herd.add(d.lods, lists[k], { radius: d.radius, cast: d.cast ?? 0, name: k }); } return herd; }
export { Herd, smooth, clamp };
