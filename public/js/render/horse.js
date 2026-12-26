// Horse + rider: one skinned mesh, one material, one draw call. Model built by tools/models/build.py, loaded from assets/models.
// Horse mesh: "Bay Horse" by vinish.dev (CC BY 4.0), reduced, re-rigged and re-coloured. Rider: Blender Studio base mesh (CC0), dressed here.
//
// Motion is still authored on the simple leg chain gait.js uses (shoulder, knee, fetlock / hip, stifle, hock, fetlock).
// `P` holds those angles; at the end of animate() the feet they describe are handed to the real legs by inverse kinematics.
// All bone axes are world-aligned in the bind pose. rotation.x > 0 swings a leg BACK / tips spine, neck, rider FORWARD-DOWN.
import * as THREE from 'three';
import { RIDERS } from '../shared/riders.js';
import { ITEMS } from '../shared/items.js';
import { createItemModel } from './props.js';
import { gait, advance, createPose, chooseLead } from './gait.js';

const TAU = Math.PI * 2, SCALE = 1.16, UP = 0.12; // UP: how high the saddle carries the rider
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// ---------- skeleton (name, parent, bind position); the order must match BONES in build.py ----------
const TABLE = {
  lean: [null, 0, 0, 0], pivot: ['lean', 0, 1.15, 0], body: ['pivot', 0, 1.28, 0], hips: ['body', 0, 1.36, -0.36], chest: ['body', 0, 1.34, 0.34],
  neck1: ['chest', 0, 1.341, 0.538], neckm: ['neck1', 0, 1.579, 0.755], neck2: ['neckm', 0, 1.844, 0.944], head: ['neck2', 0, 2.048, 1.141], jaw: ['head', 0, 1.948, 1.171],
  earL: ['head', 0.045, 2.087, 1.193], earR: ['head', -0.045, 2.087, 1.193], mane1: ['neck1', 0, 1.72, 0.55], mane2: ['neckm', 0, 1.98, 0.8], mane3: ['neck2', 0, 2.16, 1.0],
  tail1: ['hips', 0, 1.483, -0.872], tail2: ['tail1', 0, 1.475, -0.97], tail3: ['tail2', 0, 1.32, -1.076], tail4: ['tail3', 0, 1.075, -1.117], tail5: ['tail4', 0, 0.798, -1.108],
};
for (const [s, x] of [['L', 1], ['R', -1]]) Object.assign(TABLE, {
  ['sh' + s]: ['chest', 0.15 * x, 1.152, 0.587], ['fu' + s]: ['sh' + s, 0.176 * x, 0.963, 0.383], ['fk' + s]: ['fu' + s, 0.163 * x, 0.538, 0.416], ['ff' + s]: ['fk' + s, 0.163 * x, 0.193, 0.407],
  ['hu' + s]: ['hips', 0.157 * x, 1.286, -0.554], ['hs' + s]: ['hu' + s, 0.202 * x, 1.018, -0.334], ['hk' + s]: ['hs' + s, 0.171 * x, 0.655, -0.758], ['hf' + s]: ['hk' + s, 0.171 * x, 0.206, -0.717],
  ['au' + s]: ['ribs', 0.2 * x, 2.15 + UP, 0], ['al' + s]: ['au' + s, 0.33 * x, 1.93 + UP, 0.1], ['ah' + s]: ['al' + s, 0.19 * x, 1.88 + UP, 0.3],
  ['lu' + s]: ['seat', 0.12 * x, 1.68 + UP, -0.02], ['ll' + s]: ['lu' + s, 0.35 * x, 1.42 + UP, 0.25], ['lf' + s]: ['ll' + s, 0.385 * x, 0.99 + UP, 0.06],
  ['coat' + s + '1']: ['spine', 0.13 * x, 1.88 + UP, -0.12], ['coat' + s + '2']: ['coat' + s + '1', 0.17 * x, 1.78 + UP, -0.42], ['coat' + s + '3']: ['coat' + s + '2', 0.2 * x, 1.66 + UP, -0.74],
});
Object.assign(TABLE, { seat: ['body', 0, 1.66 + UP, -0.06], spine: ['seat', 0, 1.76 + UP, -0.05], ribs: ['spine', 0, 1.98 + UP, -0.02], rhead: ['ribs', 0, 2.26 + UP, 0.03], scarf: ['ribs', 0, 2.26 + UP, -0.08], scarf2: ['scarf', 0, 2.21 + UP, -0.23], cape1: ['ribs', 0, 2.2 + UP, -0.1], cape2: ['cape1', 0, 2.06 + UP, -0.18] });
const ORDER = 'lean pivot body hips chest neck1 neckm neck2 head jaw earL earR mane1 mane2 mane3 tail1 tail2 tail3 tail4 tail5 shL fuL fkL ffL shR fuR fkR ffR huL hsL hkL hfL huR hsR hkR hfR seat spine ribs rhead scarf scarf2 auL alL ahL auR alR ahR luL llL lfL luR llR lfR coatL1 coatL2 coatL3 coatR1 coatR2 coatR3 cape1 cape2'.split(' ');
const BONES = ORDER.map((n) => [n, ...TABLE[n]]), B = Object.fromEntries(ORDER.map((n, i) => [n, i])), NB = ORDER.length;
const HOOF = new THREE.Vector3(0, -0.19, 0.06);
const ZONES = ['duster', 'trousers', 'hat', 'bandana', 'leather', 'tan', 'skin', 'shirt', 'metal', 'blanket', 'roll', 'fur', 'hair', 'hoof', 'eye', 'band'];

// ---------- model files: shared by every horse; empty until loaded, then filled in place ----------
const blank = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2)); g.setAttribute('info', new THREE.BufferAttribute(new Uint8Array(12), 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(12), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(12), 4, true)); return g; };
const shared = { full: blank(), lite: blank(), hasFull: false, hasLite: false };
const live = new Set(); // horses to refresh when a model arrives
const uTex = { value: null }, uHasTex = { value: 0 };
function unpack(buf) {
  const v = new DataView(buf), hl = v.getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), n = h.n; let o = 4 + hl;
  if (h.bones.join() !== ORDER.join()) throw new Error('rider model does not match the skeleton');
  const take = (T, len) => { const a = new T(buf, o, len); o += a.byteLength; return a; }, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(take(Float32Array, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(take(Float32Array, n * 2), 2));
  g.setAttribute('info', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(take(Uint32Array, h.i), 1));
  return g;
}
async function fetchModel(name, key) { const r = await fetch(new URL(`../../assets/models/${name}.bin`, import.meta.url)); if (!r.ok) throw new Error(`${name}: ${r.status}`); shared[key] = unpack(await r.arrayBuffer()); shared[key === 'full' ? 'hasFull' : 'hasLite'] = true; for (const f of live) f(); }
async function fetchDetail() { // one strip of four 512px tiles becomes a texture array: fur, hair, cloth, leather
  const im = new Image(); im.src = new URL('../../assets/models/detail.jpg', import.meta.url).href; await im.decode();
  const c = document.createElement('canvas'); c.width = 512; c.height = 2048; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const t = new THREE.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, 512, 2048).data.buffer), 512, 512, 4);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; uTex.value = t; uHasTex.value = 1;
}
let loading = {};
/** Load the horse and rider. `lite` (phones) skips the full model. Safe to call often; createHorse works before it resolves. */
export function loadRiders({ lite = false } = {}) {
  const once = (k, f) => (loading[k] ||= f().catch((e) => { loading[k] = null; throw e; }));
  return Promise.all([once('tex', fetchDetail).catch(() => {}), once('lite', () => fetchModel('rider-lite', 'lite')), ...(lite ? [] : [once('full', () => fetchModel('rider', 'full'))])]).then(() => {});
}

// ---------- looks ----------
// Which horses get white socks (fore L, fore R, hind L, hind R), a blaze, dapples or paint patches.
const EXTRA = [{ blaze: 1, socks: [1, 0, 1, 1] }, { blaze: 1, socks: [0, 0, 0, 0] }, { socks: [0, 0, 1, 0] }, { socks: [0, 0, 0, 0], dapple: 1 }, { blaze: 1, socks: [1, 1, 1, 1] }, { socks: [0, 0, 0, 0] }, { blaze: 1, socks: [0, 1, 1, 0] }, { socks: [0, 0, 1, 1], paint: 1 }];
// Dusters and gear, chosen to sit together in low light: [duster, trousers, hat, saddle, blanket, hat shape (brim, crown, curl)]
const OUTFIT = [
  ['#4a3423', '#2c2a2b', '#241611', '#4b2614', '#6e1f18', [1.0, 1.0, 1.0]], ['#8a7150', '#4a3a2a', '#b39a6e', '#5c3018', '#7a5a1e', [1.12, 0.85, 0.7]],
  ['#23302b', '#1c1b1c', '#15191a', '#2c1a12', '#1d4a40', [0.94, 1.25, 0.5]], ['#5b5145', '#2b3444', '#3f3022', '#54301b', '#24426e', [1.06, 0.95, 1.35]],
  ['#2a1f2c', '#1e1a20', '#1a1118', '#33180f', '#4b2a63', [0.98, 1.4, 0.3]], ['#8c8a84', '#3b3a3c', '#6d6a66', '#3b2a20', '#7c7f84', [1.18, 0.9, 1.1]],
  ['#6b3a2a', '#3a2620', '#c4b196', '#6a3a20', '#8a3458', [1.08, 0.8, 1.5]], ['#4d4a2c', '#33291d', '#3a2a17', '#45260f', '#4f6a1f', [1.15, 1.1, 0.9]],
];
const C = (h) => new THREE.Color(h), mix = (a, b, t) => a.clone().lerp(b, clamp(t, 0, 1));
function looks(look) {
  const R = RIDERS[look], X = EXTRA[look], O = OUTFIT[look], coat = C(R.coat), mane = C(R.mane), light = coat.r + coat.g + coat.b > 0.9;
  const pal = { duster: C(O[0]), trousers: C(O[1]), hat: C(O[2]), bandana: mix(C(R.color), C('#5a4636'), 0.25), leather: C(O[3]), tan: mix(C(O[3]), C('#a8713c'), 0.4), skin: C(R.skin), shirt: C(R.shirt), metal: C('#a7a094'), blanket: C(O[4]), roll: C('#8a795a'), fur: coat, hair: mane, hoof: light ? C('#6a5a49') : C('#2c241f'), eye: C('#140b07'), band: C(R.color) };
  return { uPal: { value: ZONES.map((z) => pal[z]) }, uPoints: { value: light ? mix(coat, C('#57463a'), 0.55) : mix(coat, C('#0b0706'), 0.85) }, uSocks: { value: new THREE.Vector4(...X.socks) }, uMarks: { value: new THREE.Vector3(X.blaze || 0, X.dapple || 0, X.paint || 0) }, uHat: { value: new THREE.Vector3(...O[5]) } };
}

// ---------- surface: one physically lit material that knows fur from felt from leather ----------
const VERT_HEAD = `#include <common>
attribute vec4 info; varying vec4 vInfo; varying vec3 vBind; varying vec2 vDet; uniform vec3 uPal[16]; varying vec3 vPal; uniform vec3 uHat;`;
const VERT_BODY = `#include <begin_vertex>
vInfo = info; vBind = position; vDet = uv; int zi = int(info.z + .5); vPal = uPal[zi];
if (zi == 2) { vec2 q = transformed.xz - vec2(0., .055); float r = length(q), t = smoothstep(.11, .25, r); q *= 1.06 + (uHat.x - .98) * t; transformed.xz = q + vec2(0., .055); float hy = 2.465; transformed.y = hy + (transformed.y - hy) * mix(uHat.y, uHat.z, t); }`;
const FRAG_HEAD = `#include <common>
varying vec4 vInfo; varying vec3 vBind; varying vec2 vDet; varying vec3 vPal; uniform mediump sampler2DArray uTex; uniform float uHasTex; uniform vec3 uPoints; uniform vec4 uSocks; uniform vec3 uMarks; float gRough, gSheen; vec2 gN; float gAO;
float hs(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ns(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hs(i), hs(i + vec3(1,0,0)), f.x), mix(hs(i + vec3(0,1,0)), hs(i + vec3(1,1,0)), f.x), f.y), mix(mix(hs(i + vec3(0,0,1)), hs(i + vec3(1,0,1)), f.x), mix(hs(i + vec3(0,1,1)), hs(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const FRAG_COLOR = `
{ int z = int(vInfo.z + .5); float shade = vInfo.x / 255. * 1.6; gAO = vInfo.y / 255.; vec3 c = vPal; float layer = 2., amt = .5, bump = 1.; gRough = .92; gSheen = 0.;
  float dirtN = ns(vBind * 5.) * .6 + ns(vBind * 17.) * .4;
  if (z == 11) { layer = 0.; amt = .35; bump = .55; gRough = .58; // coat: dark points, white markings, sweat and dust
    c = mix(uPoints, vPal, smoothstep(.12, .72, shade)) * mix(.72, 1.12, smoothstep(.3, 1.15, shade));
    if (uMarks.y > 0.) c *= 1. + .28 * smoothstep(.45, .7, ns(vBind * 24.)) * smoothstep(.9, 1.2, vBind.y);
    float n = ns(vBind * vec3(4.2, 3.6, 3.4) + 7.); if (uMarks.z > 0.) c = mix(c, vec3(.72, .66, .56), smoothstep(.54, .58, n + (hs(floor(vBind * 90.)) - .5) * .03) * smoothstep(.5, .8, vBind.y) * step(vBind.z, 1.15));
    float s = vBind.z > 0. ? (vBind.x > 0. ? uSocks.x : uSocks.y) : (vBind.x > 0. ? uSocks.z : uSocks.w); c = mix(c, vec3(.66, .61, .53), s * smoothstep(.40, .33, vBind.y + (n - .5) * .16));
    c = mix(c, vec3(.7, .65, .57), uMarks.x * smoothstep(.034, .02, abs(vBind.x) + (n - .5) * .02) * smoothstep(1.27, 1.33, vBind.z) * smoothstep(1.55, 1.7, vBind.y));
    c = mix(c, vec3(.20, .145, .095), .5 * smoothstep(.95, .2, vBind.y + dirtN * .35)); }
  else if (z == 12) { layer = 1.; amt = .9; bump = .9; gRough = .5; c = max(c, vec3(.012)); }
  else if (z == 13) { layer = 3.; gRough = .7; } else if (z == 14) { gRough = .08; amt = 0.; bump = 0.; }
  else if (z == 4 || z == 5) { layer = 3.; amt = .7; gRough = mix(.42, .75, dirtN); c *= shade; }
  else if (z == 6) { layer = 3.; amt = .12; bump = .25; gRough = .62; c = mix(c * shade, vec3(.16, .10, .07), dirtN * .35); }
  else if (z == 8) { layer = 3.; amt = .5; bump = .3; gRough = .38; c *= mix(.45, 1., dirtN); }
  else { c *= shade; gSheen = 1.; amt = .7; float fine = ns(vBind * 46.) * .5 + ns(vBind * 110.) * .5; c = mix(c, vec3(.21, .15, .10), (z == 0 ? .16 + .4 * smoothstep(1.75, 1.2, vBind.y) : .22) * (.45 + .4 * dirtN + .45 * fine)); if (z == 0) { bump = 1.3; gRough = .84; c *= mix(.8, 1.08, ns(vBind * vec3(3., 1.2, 3.))); } }
  gN = vec2(0.); if (uHasTex > .5) { vec3 d = texture(uTex, vec3(vDet * (layer > 1.5 ? 1.35 : 1.), layer)).rgb; c *= 1. + (d.r - .5) * 2. * amt; gN = (d.gb * 2. - 1.) * bump; }
  diffuseColor.rgb = max(c, vec3(0.)); }`;
const FRAG_NORMAL = `#include <normal_fragment_maps>
{ vec3 q0 = dFdx(vViewPosition), q1 = dFdy(vViewPosition); vec2 s0 = dFdx(vDet), s1 = dFdy(vDet); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0); vec3 T = q1p * s0.x + q0p * s1.x, Bt = q1p * s0.y + q0p * s1.y; float dt = max(dot(T, T), dot(Bt, Bt)); if (dt > 0.) normal = normalize(normal - (T * gN.x + Bt * gN.y) * inversesqrt(dt)); }`;
const FRAG_AO = `#include <aomap_fragment>
{ float a = mix(gAO, 1., .12); reflectedLight.indirectDiffuse *= a; reflectedLight.indirectSpecular *= a * a; reflectedLight.directDiffuse *= mix(1., a, .45); reflectedLight.directSpecular *= a;
  float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse * rim * mix(.35, 1.1, gSheen); }`;
function surface(look) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, side: THREE.DoubleSide }), u = looks(look);
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uTex, uHasTex });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_HEAD).replace('#include <begin_vertex>', VERT_BODY);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FRAG_HEAD).replace('#include <map_fragment>', FRAG_COLOR).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = int(vInfo.z + .5) == 8 ? .85 : 0.;').replace('#include <normal_fragment_maps>', FRAG_NORMAL).replace('#include <aomap_fragment>', FRAG_AO);
  };
  mat.customProgramCacheKey = () => 'rider3'; mat.userData.looks = u; return mat;
}

// ---------- limbs ----------
const OLD = { // the chain gait.js animates: [y, z] of each joint
  fore: [[1.18, 0.58], [0.61, 0.55], [0.17, 0.54]], hind: [[1.28, -0.62], [0.88, -0.52], [0.57, -0.86], [0.17, -0.8]],
};
const rot = (y, z, a) => { const c = Math.cos(a), s = Math.sin(a); return [y * c - z * s, y * s + z * c]; }, ang = (y, z) => Math.atan2(-z, -y);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], yz = (n) => [TABLE[n][2], TABLE[n][3]];
const N = { sh: yz('shL'), fu: yz('fuL'), fk: yz('fkL'), ff: yz('ffL'), hu: yz('huL'), hs: yz('hsL'), hk: yz('hkL'), hf: yz('hfL') };
const seg = (a, b) => { const d = sub(N[b], N[a]); return { y: d[0], z: d[1], l: Math.hypot(...d), a: ang(...d) }; };
const S = { sf: seg('sh', 'ff'), se: seg('sh', 'fu'), ek: seg('fu', 'fk'), kf: seg('fk', 'ff'), th: seg('hu', 'hs'), ga: seg('hs', 'hk'), ca: seg('hk', 'hf') };
// two links from `a` to `t` with the middle joint pushed forward; returns the world angles of both links
function bend(ay, az, ty, tz, l1, l2) {
  let dy = ty - ay, dz = tz - az, d = Math.hypot(dy, dz); const m = (l1 + l2) * 0.999, q = Math.abs(l1 - l2) * 1.02; if (d > m) { dy *= m / d; dz *= m / d; d = m; } else if (d < q) { dy *= q / d; dz *= q / d; d = q; }
  const base = ang(dy, dz), k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), a1 = base - k, e = rot(-l1, 0, a1); return [a1, ang(dy - e[0], dz - e[1]), ay + dy, az + dz];
}
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
// Point a two-bone limb (arm or rider's leg) at a target given in the parent bone's space; `pole` says which way the joint sticks out.
function reach(up, low, r1, r2, target, pole, w) {
  if (w < 0.01) return; const l1 = r1.length(), l2 = r2.length(); v1.copy(target).sub(up.position); let d = v1.length(); d = clamp(d, Math.abs(l1 - l2) * 1.05, (l1 + l2) * 0.998); v1.normalize();
  v2.copy(pole).addScaledVector(v1, -pole.dot(v1)).normalize(); const k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  v3.copy(v1).multiplyScalar(Math.cos(k) * l1).addScaledVector(v2, Math.sin(k) * l1); v4.copy(v1).multiplyScalar(d).sub(v3).normalize(); v3.normalize();
  q1.setFromUnitVectors(v1.copy(r1).normalize(), v3); q2.setFromUnitVectors(v2.copy(r2).normalize(), v4); q3.copy(q1).invert().multiply(q2); up.quaternion.slerp(q1, w); low.quaternion.slerp(q3, w);
}
const restVec = (a, b) => new THREE.Vector3(TABLE[b][1] - TABLE[a][1], TABLE[b][2] - TABLE[a][2], TABLE[b][3] - TABLE[a][3]);

// ---------- motion ----------
const LEGS = [['fuL', 'fkL', 'ffL'], ['fuR', 'fkR', 'ffR'], ['huL', 'hsL', 'hkL', 'hfL'], ['huR', 'hsR', 'hkR', 'hfR']].map((l) => l.map((n) => B[n]));
const GALLOP = [0.42, 0.56, 0, 0.12], TROT = [0.5, 0, 0, 0.5]; // hoof-strike times: fore L, fore R, hind L, hind R
const tmp = [0, 0, 0, 0], tmp2 = [0, 0, 0, 0], wmat = new THREE.Matrix4();
const starA = new THREE.Color(), BLACK = new THREE.Color(0, 0, 0);

export function createHorse(look = 0) {
  look = ((look % RIDERS.length) + RIDERS.length) % RIDERS.length;
  const mat = surface(look), ARM = [], KNEE = []; let fine = true;
  const mesh = new THREE.SkinnedMesh(shared.full, mat), pick = () => { const g = fine && shared.hasFull ? shared.full : shared.hasLite ? shared.lite : shared.full; if (mesh.geometry !== g) mesh.geometry = g; }; pick(); live.add(pick); loadRiders().catch(() => {}); mesh.castShadow = mesh.receiveShadow = true; mesh.scale.setScalar(SCALE);
  const bones = BONES.map(([n]) => { const b = new THREE.Bone(); b.name = n; b.rotation.order = 'YXZ'; return b; }), rest = [];
  BONES.forEach(([, par, x, y, z], i) => { const p = par ? BONES[B[par]] : null; rest.push([x - (p ? p[2] : 0), y - (p ? p[3] : 0), z - (p ? p[4] : 0)]); bones[i].position.set(...rest[i]); }); BONES.forEach(([, par], i) => { if (par) bones[B[par]].add(bones[i]); });
  for (const q of ['L', 'R']) { ARM.push([bones[B['au' + q]], bones[B['al' + q]], restVec('au' + q, 'al' + q), restVec('al' + q, 'ah' + q)]); KNEE.push([bones[B['lu' + q]], bones[B['ll' + q]], restVec('lu' + q, 'll' + q), restVec('ll' + q, 'lf' + q), bones[B['lf' + q]]]); }
  mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.3, 0), 3.2); mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-2.5, -1, -3), new THREE.Vector3(2.5, 4.4, 3));
  const group = new THREE.Group(); group.add(mesh);
  // lasso loop spun overhead
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.028, 5, 22), new THREE.MeshStandardMaterial({ color: '#e2b872', roughness: 0.9, emissive: '#5a3a12' })); loop.rotation.x = Math.PI / 2; loop.visible = false; group.add(loop);
  const trail = new THREE.Group(); trail.position.set(0, 0.75, -2.35); group.add(trail); let trailId = null;

  const P = new Float32Array(NB * 3); // euler per bone for this frame
  const grip = [1, 1], foot = [1, 1]; // how much each hand holds the reins, each boot its stirrup
  const set = (b, x, y, z, w = 1) => { if (b === 'auL') grip[0] *= 1 - w; else if (b === 'auR') grip[1] *= 1 - w; else if (b === 'luL') foot[0] *= 1 - w; else if (b === 'luR') foot[1] *= 1 - w; const k = (typeof b === 'string' ? B[b] : b) * 3; P[k] += (x - P[k]) * w; P[k + 1] += (y - P[k + 1]) * w; P[k + 2] += (z - P[k + 2]) * w; };
  const add = (b, x, y = 0, z = 0) => { const k = (typeof b === 'string' ? B[b] : b) * 3; P[k] += x; P[k + 1] += y; P[k + 2] += z; };
  const keep = [1, 1, 1, 1], leg = (i, w, z, ...a) => { const L = LEGS[i]; keep[i] *= 1 - w; for (let k = 0; k < L.length; k++) set(L[k], a[k] || 0, 0, k ? 0 : z, w); };

  const pose = createPose();
  const m = { ph: Math.random(), lead: 1, want: 1, air: 0, slide: 0, side: 1, spin: 0, stumb: 0, trick: 0, trickT: 0, boost: 0, rear: 0, win: 0, lasso: 0, roped: 0, lean: 0, idle: 1, star: 0, land: 0, wasAir: 0, tx: 0, tz: 0, t: Math.random() * 10, spd: 0, yaw: 0, lean2: 0, ear: 0, skid: 0, off: 0, gun: 0, crouch: 0 };
  const hooves = [0, 1, 2, 3].map(() => new THREE.Vector3()), hand = new THREE.Vector3(), muzzle = new THREE.Vector3(), aim = new THREE.Vector3(0, 0, 1), tgt = new THREE.Vector3(), pole = new THREE.Vector3(), inv = new THREE.Matrix4();

  const api = {
    group, mesh, hooves, hand, muzzle, aim, strikes: 0, material: mat, look,
    detail(on) { if (on !== fine) { fine = on; pick(); } },
    shoot() { m.gun = 0.55; },
    setTrailItem(id) { if (typeof id === 'number') id = ITEMS[id]?.id || null; if (id === trailId) return; trailId = id; trail.clear(); if (id) { const it = createItemModel(id === 'carrots' ? 'carrot' : id); it.scale.setScalar(1.15); trail.add(it); } },
    animate(s, dt) {
      m.last = s; dt = Math.min(dt, 0.1); m.t += dt; const t = m.t, sp = s.speed || 0, steer = s.steer || 0;
      const accel = dt > 0 ? (sp - m.spd) / dt : 0; m.spd = sp; m.surge = damp(m.surge || 0, clamp(accel * 0.012, -0.25, 0.3), 6, dt);
      const inAir = (s.air || 0) > 0.03 && !(s.spinT > 0), sliding = !!s.drift && !inAir && !(s.spinT > 0);
      if (sliding) m.side = Math.sign(s.drift);
      m.air = damp(m.air, inAir ? 1 : 0, inAir ? 18 : 14, dt); m.slide = damp(m.slide, sliding ? 1 : 0, sliding ? 13 : 9, dt); m.stumb = damp(m.stumb, s.stumbT > 0 ? 1 : 0, 16, dt);
      m.boost = damp(m.boost, s.boost || s.starT > 0 ? 1 : 0, s.boost ? 12 : 4, dt); m.win = damp(m.win, s.finished ? 1 : 0, 3, dt); m.lasso = damp(m.lasso, s.lasso ? 1 : 0, 12, dt); m.roped = damp(m.roped, s.roped ? 1 : 0, 10, dt);
      m.lean = damp(m.lean, steer, 10, dt); if (m.wasAir > 0.3 && !inAir) m.land = 1; m.wasAir = inAir ? s.air : 0; m.land = Math.max(0, m.land - dt * 3.4);
      const spinK = s.spinT > 0 ? s.spinK || 1 : 0; m.rear = damp(m.rear, spinK === 3 ? 1 : 0, 9, dt); m.spin = damp(m.spin, spinK === 1 || spinK === 2 ? 1 : 0, 14, dt);
      if (s.trick && inAir) { m.trickT += dt; } else if (!inAir) m.trickT = 0; m.trick = damp(m.trick, s.trick && inAir ? 1 : 0, 14, dt);
      P.fill(0); grip.fill(1); foot.fill(1);

      // --- base gait: legs, spine, neck and tail all come from gait.js ---
      const wG = sst(7, 14, sp), wT = sst(0.6, 3, sp) * (1 - wG), wI = 1 - wG - wT, was = m.ph;
      if (dt > 0) ({ lead: m.lead, want: m.want } = chooseLead(m.lead, m.want, steer, dt));
      const ph = (m.ph = advance(m.ph, sp, dt * (1 - m.air * 0.6))), c = (o) => Math.cos(TAU * (ph - o)); gait(ph, sp, { lead: m.lead, prev: was, out: pose }); keep.fill(1);
      for (let i = 0; i < 4; i++) { const L = LEGS[i], g = pose.legs[i]; for (let k = 0; k < L.length; k++) P[L[k] * 3] = g.a[k]; P[L[0] * 3 + 2] = g.z; }
      api.strikes = m.air < 0.5 && m.spin < 0.5 && m.rear < 0.5 ? pose.strike : 0;
      let y = pose.body.lift, pitch = pose.body.pitch, roll = pose.body.roll, yaw = pose.body.yaw, z = pose.body.surge;
      add('hips', pose.hips.x, pose.hips.y, pose.hips.z); add('chest', pose.chest.x, pose.chest.y, pose.chest.z);
      add('neck1', pose.neck[0] + wG * 0.22 + m.boost * 0.1 - m.surge * 0.2 + 0.03 * Math.sin(t * 1.3) * wI); add('neck2', pose.neck[1] + wG * 0.16 + m.boost * 0.06); add('head', pose.head - wG * 0.4 - m.boost * 0.12 + wI * 0.05 * Math.sin(t * 0.9));
      add('neck2', 0, wI * Math.sin(t * 0.6) * 0.16 - steer * 0.12 * (1 - m.slide)); add('head', 0, -steer * 0.14);
      // hair in the wind
      const wind = clamp(sp / 36, 0, 1.5), fl = Math.sin(t * 17), fl2 = Math.sin(t * 21 + 1.3);
      add('mane1', wind * 0.75 + fl * 0.13 * wind, 0, fl2 * 0.1 * wind); add('mane2', wind * 0.85 + fl2 * 0.17 * wind, 0, fl * 0.12 * wind); add('mane3', wind * 0.7 + fl * 0.16 * wind, 0, fl2 * 0.12 * wind);
      add('earL', -wG * 0.55 - m.boost * 0.3, 0, 0.1 * wG); add('earR', -wG * 0.55 - m.boost * 0.3, 0, -0.1 * wG); add('tail1', wind * 0.28); add('tail2', wind * 0.3); add('tail3', wind * 0.12);
      for (let k = 0; k < 3; k++) add(B.tail1 + k, pose.tail[k] * [0.75, 0.4, 0.3][k] + Math.sin(t * 13 - k * 0.9) * 0.05 * wind, pose.tailSide[k] * 1.5 + Math.sin(t * 6.3 - k * 0.8) * 0.13 * wind - m.lean * 0.1 + wI * Math.sin(t * 1.7 - k * 0.6) * 0.16);
      for (const [q, l] of [['tail4', 1], ['tail5', 2]]) add(q, wind * 0.04 + 0.13 * Math.sin(TAU * ph - 1.2 - l * 0.8) * wG + Math.sin(t * 13 - 2.7 - l) * 0.08 * wind, Math.sin(t * 7.3 - 2 - l) * 0.17 * wind + wI * Math.sin(t * 1.7 - 2 - l * 0.6) * 0.15);
      // stand: rest a hind leg, breathe
      if (wI > 0.01) { set('huL', -0.12, 0, 0, wI); set('hsL', 0.32, 0, 0, wI); set('hkL', -0.28, 0, 0, wI); set('hfL', 0.45, 0, 0, wI); y += Math.sin(t * 2) * 0.006 * wI; }

      // --- rider base ---
      const push = sst(20, 42, sp), crouch = wG * lerp(0.98, 1.22, push) + m.boost * 0.16; m.crouch = crouch; // chest on the mane, eyes on the trail
      let ry = -wG * 0.015 + pose.rider.lift, rz = -wG * 0.05, rx = 0;
      add('seat', wG * 0.16 + pose.rider.pitch, 0, pose.rider.roll); add('spine', crouch * 0.5 - m.surge * 0.4); add('ribs', crouch * 0.42); add('rhead', -crouch * 0.8 - wG * 0.12);
      for (const [q, x] of [['L', 1], ['R', -1]]) { add('au' + q, pose.rider.arms, 0, x * 0.1 * wG); add('al' + q, pose.rider.elbows); }
      const gust = 0.5 + 0.5 * Math.sin(t * 2.3) * Math.sin(t * 1.1 + 1), beat = Math.cos(TAU * ph - 0.6) * wG;
      add('scarf', wind * 0.12 + fl * 0.22 * wind - 0.9 * (1 - Math.min(1, wind)) - crouch * 0.88, fl2 * 0.25 * wind, 0); add('scarf2', fl2 * 0.45 * wind + 0.1 * wind, fl * 0.4 * wind, 0);
      // --- steering lean ---
      roll += m.lean * 0.2 * wG * (1 - m.slide); add('spine', 0, 0, m.lean * 0.12 * (1 - m.slide)); add('seat', 0, 0, -m.lean * 0.06); rx = -m.lean * 0.05 * wG;

      // --- slide: haunches dropped, legs braced across the turn, hooves chattering ---
      if (m.slide > 0.01) {
        const w = m.slide, d = m.side, lv = s.level || 0, j = Math.sin(t * 38) * 0.07, j2 = Math.sin(t * 33 + 2) * 0.07, tight = clamp(steer * d, -1, 1), scr = Math.sin(TAU * ph * 1.0), z1 = d * 0.42; // d=+1 (right): feet swing to the left
        const S = 0.85 * w; // a little of the gallop still shows, so it never freezes
        const out = d > 0 ? [0, 1] : [1, 0], [fo, fi] = out;
        leg(fo, S, z1 + 0.12 * d, -0.62 + j, 0.05, -0.2); leg(fi, S, z1 * 0.55, -0.2 + scr * 0.42, 0.55 - scr * 0.5, 0.35);
        leg(fo + 2, S, z1 + 0.08 * d, -0.86 + j2, 0.55, -0.3, -0.25); leg(fi + 2, S, z1 * 0.8, -0.55 - scr * 0.25, 0.75 + scr * 0.2, -0.55, 0);
        roll += w * d * (0.4 + 0.1 * tight + lv * 0.02); yaw -= w * d * (0.3 + 0.1 * tight); pitch = lerp(pitch, -0.13, w * 0.8) ; y = lerp(y, -0.13, w) + Math.abs(j) * 0.15 * w;
        set('hips', -0.2, d * 0.12, 0, w); set('chest', 0.05, -d * 0.12, 0, w); set('neck1', 0.02 + scr * 0.05, -d * 0.24, -d * 0.12, w); set('neck2', -0.02, -d * 0.26, 0, w); set('head', 0.05, -d * 0.16, -d * 0.2, w); add('jaw', 0.2 * w);
        add('tail1', 0, d * 0.75 * w); add('tail2', 0, d * 0.5 * w);
        // rider hangs off the inside, outside arm thrown high like a bronc rider
        set('seat', 0, 0, d * 0.12, w); set('spine', 0.16, -d * 0.12, d * 0.3, w); set('ribs', 0.14, -d * 0.18, d * 0.2, w); set('rhead', 0.02, -d * 0.22, -d * 0.42, w);
        const o = d > 0 ? 'L' : 'R', n = d > 0 ? 'R' : 'L', wave = Math.sin(t * 9) * 0.2; set('au' + o, -0.5 + wave * 0.5, 0, d * 1.75 + wave, w); set('al' + o, -0.7, 0, d * 0.5, w); set('au' + n, -0.35, 0, 0, w); add('lu' + n, 0, 0, -d * 0.12 * w); add('lu' + o, 0, 0, d * 0.14 * w); ry = lerp(ry, 0.03, w);
        api.strikes = 0; m.skid += dt * 14; if (m.skid >= 1) { m.skid %= 1; api.strikes = 15; }
      }

      // --- airborne: stretch on take-off, tuck at the top, reach for the ground ---
      if (m.air > 0.01) {
        const w = m.air, a = s.air || 0.3, tk = sst(0.06, 0.26, a) * (1 - 0.65 * sst(0.55, 0.95, a));
        for (const i of [0, 1]) leg(i, w, 0, lerp(-0.7, -1.3, tk), lerp(0.5, 1.95, tk) - i * 0.18, lerp(0.2, 1.2, tk));
        for (const i of [2, 3]) leg(i, w, 0, lerp(0.75, 0.2, tk) + (i - 2) * 0.12, lerp(0, 0.95, tk), lerp(0.25, -0.4, tk), 0.8);
        pitch = lerp(pitch, lerp(-0.3, 0.16, sst(0.1, 0.85, a)), w); y = lerp(y, 0.03, w); set('hips', 0.06, 0, 0, w * 0.8); set('neck1', 0.3, 0, 0, w * 0.6); set('head', -0.36, 0, 0, w * 0.6); add('tail1', 0.35 * w); add('mane1', -0.3 * w); add('mane2', -0.35 * w);
        ry = lerp(ry, 0.15, w); set('spine', 0.42, 0, 0, w * 0.7); set('ribs', 0.32, 0, 0, w * 0.6);
      }
      if (m.trick > 0.01) { // full spin, capriole kick, rider standing tall with the hat hand up
        const w = m.trick, u = sst(0, 0.62, m.trickT), kick = Math.sin(clamp(m.trickT / 0.5, 0, 1) * Math.PI);
        yaw += u * TAU; roll += kick * 0.35; pitch += kick * 0.2; for (const i of [2, 3]) leg(i, w * kick, (i === 2 ? 1 : -1) * 0.18, 1.35, -0.15, 0.5, 0.4); for (const i of [0, 1]) leg(i, w, (i ? -1 : 1) * 0.1, -1.25, 1.9, 1.3);
        set('spine', -0.12, 0, 0, w); set('ribs', -0.18, 0, 0, w); set('rhead', -0.15, 0, 0, w); ry = lerp(ry, 0.3, w); set('auR', -0.3, 0, -2.35, w); set('alR', -0.5, 0, -0.3, w); set('auL', -0.4, 0, 1.5, w * 0.8); set('luL', 0.15, 0, 0.28, w); set('luR', 0.15, 0, -0.28, w); set('llL', -0.15, 0, 0, w); set('llR', -0.15, 0, 0, w);
      }
      if (m.land > 0) { const q = Math.sin(m.land * Math.PI) * (1 - m.air); y -= q * 0.17; pitch += q * 0.09; add('spine', q * 0.35); add('neck1', q * 0.22); ry -= q * 0.05; }

      // --- stumble: knees buckle, nose dips, rider pitched forward ---
      if (m.stumb > 0.01) { const w = m.stumb, q = Math.sin(t * 24); pitch = lerp(pitch, 0.36 + q * 0.07, w); y = lerp(y, -0.26, w); roll += q * 0.1 * w; leg(0, w, 0.12, 0.25 + q * 0.2, 1.35, 0.9); leg(1, w, -0.12, -0.75 - q * 0.3, 0.5, 0.2); add('neck1', 0.35 * w); add('head', -0.45 * w); set('spine', 0.75, 0, 0, w); set('ribs', 0.5, 0, q * 0.1, w); set('rhead', -0.7, 0, 0, w); set('auR', -1.6, 0, -1.0 + q * 0.3, w); }
      if (m.roped > 0.01) { const w = m.roped, q = Math.sin(t * 19); add('neck1', -0.45 * w); add('head', 0.25 * w, q * 0.14 * w); pitch -= 0.1 * w; add('spine', -0.5 * w); add('ribs', -0.3 * w); set('auL', -1.5, 0, 0.9 + q * 0.3, w); set('auR', -1.5, 0, -0.9 + q * 0.3, w); z -= 0.12 * w; }
      if (m.lasso > 0.01) { const w = m.lasso, a = t * 11; set('auR', -0.4 + Math.sin(a) * 0.22, 0, -2.5 + Math.cos(a) * 0.22, w); set('alR', -0.45 + Math.cos(a) * 0.25, 0, -0.25, w); add('spine', -0.18 * w); }

      // --- start-line rear, and victory rear ---
      const rearW = Math.max(m.rear, m.win * sst(0.35, 0.8, Math.sin(t * 1.5)) * (1 - sst(3, 9, sp)));
      if (rearW > 0.01) { const w = rearW, q = Math.sin(t * 13); pitch = lerp(pitch, -0.92 + Math.sin(t * 5) * 0.06, w); y += 0.05 * w; z -= 0.12 * w; leg(0, w, 0.1, -1.0 + q * 0.4, 1.5 - q * 0.35, 0.8); leg(1, w, -0.1, -1.0 - q * 0.4, 1.5 + q * 0.35, 0.8); for (const i of [2, 3]) leg(i, w, (i === 2 ? 1 : -1) * 0.1, 0.42 + (i - 2) * 0.18, 0.5, -0.12, 0.1); set('hips', 0.18, 0, 0, w); set('neck1', 0.25, 0, 0, w); set('head', 0.35 + q * 0.08, 0, 0, w); set('spine', 0.55, 0, 0, w); set('ribs', 0.2, 0, 0, w); }
      if (m.win > 0.01) { const w = m.win * (1 - m.slide), q = Math.sin(t * 7); set('auR', -0.3, 0, -2.55 + q * 0.28, w); set('alR', -0.3, 0, q * 0.3, w); set('spine', 0.02, 0, 0, w * 0.75); set('ribs', -0.12, 0, 0, w * 0.75); set('rhead', -0.12, 0, 0, w * 0.6); }

      // --- wipe-outs ---
      let flip = 0, fy = 0;
      if (spinK === 1 || spinK === 2) {
        const D = spinK === 2 ? 1.7 : 1.2, u = clamp(1 - s.spinT / D, 0, 1), e = 1 - (1 - u) ** 2.2, w = m.spin * (1 - sst(0.8, 1, u)), f = t * 26;
        yaw = yaw * (1 - w) + e * TAU * (spinK === 2 ? 1 : 2);
        if (spinK === 2) { flip = -TAU * sst(0, 0.62, u); roll += Math.sin(u * 9) * 0.5 * w; fy = Math.sin(clamp(u / 0.62, 0, 1) * Math.PI) * 0.4; } else { roll += Math.sin(u * 14) * 0.32 * w; pitch = lerp(pitch, 0.1, w); y = lerp(y, -0.32 * Math.sin(Math.min(1, u * 1.3) * Math.PI), w); }
        for (let i = 0; i < 4; i++) { const q = Math.sin(f + i * 1.7), sx = i % 2 ? -1 : 1; if (i < 2) leg(i, w, sx * 0.5, -0.75 + q * 0.5, 0.75 - q * 0.6, 0.3); else leg(i, w, sx * 0.45, (spinK === 2 ? 0.4 : -0.3) + q * 0.5, 0.6 + q * 0.3, -0.4, 0.4); }
        set('neck1', -0.35 + Math.sin(f * 0.6) * 0.2, 0, 0, w); set('head', 0.1, Math.sin(f * 0.5) * 0.35, 0, w); set('spine', -0.25, 0, Math.sin(f * 0.7) * 0.4, w); set('ribs', -0.1, 0, Math.sin(f * 0.7 + 1) * 0.3, w); set('auL', -0.6 + Math.sin(f) * 0.4, 0, 2.2, w); set('auR', -0.6 + Math.cos(f) * 0.4, 0, -2.2, w); set('luL', 0, 0, 0.5, w); set('luR', 0, 0, -0.5, w); ry = lerp(ry, 0.16, w);
      }

      m.off = 0;
      if (spinK === 4) {
        const D = 1.6, u = clamp(1 - s.spinT / D, 0, 1), out = sst(0, 0.2, u) * (1 - sst(0.72, 0.97, u)), sd = look % 2 ? 1 : -1, run = Math.sin(t * 17), hop = Math.sin(clamp((u - 0.68) / 0.3, 0, 1) * Math.PI) * 0.55, fall = Math.sin(clamp(u / 0.24, 0, 1) * Math.PI) * 0.4; m.off = out;
        rx = sd * 0.78 * out; ry = lerp(ry, -0.98 + Math.abs(run) * 0.09, out) + fall + hop; rz -= 0.12 * out; add('seat', 0, 0, -sd * (fall * 2.2 + hop * 0.9)); roll += sd * -0.12 * out; yaw += sd * 0.06 * Math.sin(t * 9) * out;
        set('spine', 0.35, 0, sd * 0.25, out); set('ribs', 0.2, 0, sd * 0.2, out); set('rhead', -0.3, 0, 0, out);
        set('luL', -0.1 - run * 0.95, 0, -0.35, out); set('luR', -0.1 + run * 0.95, 0, 0.35, out); set('llL', 0.1 + Math.max(0, run) * 0.9, 0, 0, out); set('llR', 0.1 + Math.max(0, -run) * 0.9, 0, 0, out);
        const near = sd > 0 ? 'R' : 'L', far = sd > 0 ? 'L' : 'R'; set('au' + near, -1.1, 0, sd * -0.9, out); set('al' + near, -0.6, 0, 0, out); set('au' + far, -0.4 + run * 0.7, 0, sd * (1.2 + fall * 2), out); set('al' + far, -0.6, 0, 0, out);
        add('neck1', -0.25 * out); add('head', 0.15 * out, Math.sin(t * 7) * 0.2 * out);
      }
      if (m.gun > 0) { m.gun -= dt; const w = sst(0, 0.12, m.gun), kick = sst(0.42, 0.55, m.gun) * 0.35; set('auR', -1.25 - kick + crouch * 0.1, 0, 0.1, w); set('alR', -0.75 - kick, 0, 0, w); add('rhead', 0, 0, -0.08 * w); }

      // --- coat, shoulder cape: they hang when still, stream when moving, snap on landings ---
      { const air = m.air * 0.35 + m.land * 0.3, w1 = Math.min(1, wind), lift = lerp(-0.62, -0.2, w1) + air - P[B.spine * 3] * 0.86 - P[B.seat * 3], side = -m.lean * 0.16 - (m.slide ? m.slide * m.side * 0.5 : 0);
        for (const [q, x, o] of [['L', 1, 0], ['R', -1, 1.7]]) {
          const k = wind * (0.75 + gust * 0.5), f1 = Math.sin(t * 11.5 + o), f2 = Math.sin(t * 14.5 - 1.3 + o), f3 = Math.sin(t * 17.5 - 2.7 + o);
          add('coat' + q + 1, lift + f1 * 0.1 * k + beat * 0.07, side + x * 0.08 * k + f2 * 0.05 * k, f2 * 0.07 * k); add('coat' + q + 2, lerp(-0.22, 0.02, w1) + f2 * 0.17 * k + beat * 0.05, side * 0.7 + f1 * 0.1 * k, f3 * 0.13 * k); add('coat' + q + 3, lerp(-0.15, -0.04, w1) + f3 * 0.26 * k, side * 0.6 + f2 * 0.2 * k, f1 * 0.2 * k);
        }
        add('cape1', -w1 * 0.1 + fl * 0.04 * wind + air * 0.4, 0, fl2 * 0.05 * wind); add('cape2', -w1 * 0.05 + fl2 * 0.13 * wind + air * 0.8, 0, fl * 0.09 * wind); }

      // --- write the skeleton ---
      for (let i = 0; i < NB; i++) bones[i].rotation.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      const n1 = P[B.neck1 * 3]; bones[B.neck1].rotation.x = n1 * 0.6; bones[B.neckm].rotation.set(n1 * 0.4, P[B.neck1 * 3 + 1] * 0.4, P[B.neck1 * 3 + 2] * 0.4); bones[B.neck1].rotation.y *= 0.6; bones[B.neck1].rotation.z *= 0.6;
      for (let i = 0; i < 4; i++) { // hand each foot over to the real leg
        const L = LEGS[i], g = pose.legs[i], fore = i < 2, O = fore ? OLD.fore : OLD.hind, a = [0, 0, 0, 0]; let w = 0, py = O[0][0], pz = O[0][1];
        for (let k = 0; k < L.length; k++) { w += P[L[k] * 3]; a[k] = w; if (k < L.length - 1) { const d = rot(O[k + 1][0] - O[k][0], O[k + 1][1] - O[k][1], w); py += d[0]; pz += d[1]; } }
        const last = O[O.length - 1], end = fore ? N.ff : N.hf, ty = end[0] + py - last[0] + g.dy * keep[i], tz = end[1] + pz - last[1] + g.dz * keep[i], side = P[L[0] * 3 + 2];
        if (fore) {
          const sh = L[0] - 1, s0 = clamp((ang(ty - N.sh[0], tz - N.sh[1]) - S.sf.a) * 0.42, -0.6, 0.5), e = rot(S.se.y, S.se.z, s0), [w1, w2] = bend(N.sh[0] + e[0], N.sh[1] + e[1], ty, tz, S.ek.l, S.kf.l), A = w1 - S.ek.a, K = w2 - S.kf.a;
          bones[sh].rotation.set(s0, 0, side); bones[L[0]].rotation.set(A - s0, 0, 0); bones[L[1]].rotation.set(K - A, 0, 0); bones[L[2]].rotation.set(a[2] - K, 0, 0);
        } else {
          const c = rot(S.ca.y, S.ca.z, a[2]), [w1, w2] = bend(N.hu[0], N.hu[1], ty - c[0], tz - c[1], S.th.l, S.ga.l), T = w1 - S.th.a, G = w2 - S.ga.a;
          bones[L[0]].rotation.set(T, 0, side); bones[L[1]].rotation.set(G - T, 0, 0); bones[L[2]].rotation.set(a[2] - G, 0, 0); bones[L[3]].rotation.set(a[3] - a[2], 0, 0);
        }
      }
      const lean = bones[0], piv = bones[1]; lean.rotation.set(0, yaw, 0); lean.position.set(0, 0, 0);
      // rolling about the ground point would sink the inside hooves, so lift a touch
      piv.position.set(rest[1][0] - Math.sin(roll) * 1.15 * 0.75, rest[1][1] * lerp(1, Math.cos(roll), 0.9) + y + fy + Math.abs(roll) * 0.04 + Math.max(0, -pitch - 0.3) * 0.62, rest[1][2] + z);
      piv.rotation.set(pitch + flip, 0, roll);
      bones[B.seat].position.set(rest[B.seat][0] + rx, rest[B.seat][1] + ry, rest[B.seat][2] + rz);
      // boots stay in the stirrups, hands stay on the reins, whatever the body does
      const seat = bones[B.seat]; seat.updateMatrix(); inv.copy(seat.matrix).invert();
      for (let i = 0; i < 2; i++) { const x = i ? -1 : 1, K = KNEE[i], q = i ? 'lfR' : 'lfL', T = TABLE[q]; tgt.set(T[1], T[2] - TABLE.body[2], T[3] - 0.03 * wG).applyMatrix4(inv); pole.set(x * 0.55, 0.15, 1); reach(K[0], K[1], K[2], K[3], tgt, pole, foot[i]); q1.copy(seat.quaternion).multiply(K[0].quaternion).multiply(K[1].quaternion).invert(); q2.setFromAxisAngle(v1.set(1, 0, 0), -0.12 * wG); q1.multiply(q2); K[4].quaternion.slerp(q1, foot[i] * 0.85); }

      // Sheriff's star: molten shimmer
      m.star = damp(m.star, s.starT > 0 ? 1 : 0, 8, dt);
      if (m.star > 0.01) { const fade = s.starT > 0 && s.starT < 1.2 ? 0.5 + 0.5 * Math.sin(t * 30) : 1; starA.setHSL(0.075 + 0.03 * Math.sin(t * 9), 1, 0.5); mat.emissive.copy(starA); mat.emissiveIntensity = m.star * fade * (0.2 + 0.08 * Math.sin(t * 15)); } else if (mat.emissiveIntensity !== 0) { mat.emissive.copy(BLACK); mat.emissiveIntensity = 0; }

      group.updateWorldMatrix(true, false); mesh.updateMatrixWorld(true);
      if (grip[0] > 0.01 || grip[1] > 0.01) {
        const ribs = bones[B.ribs], neck = bones[B.neckm]; inv.copy(ribs.matrixWorld).invert();
        for (let i = 0; i < 2; i++) { const x = i ? -1 : 1, saw = Math.sin(TAU * ph + (i ? 0.5 : 0)) * 0.035 * wG; // hands work the reins up the neck
          tgt.set(x * lerp(0.1, 0.125, wG), lerp(0.36, 0.28, wG), lerp(-0.42, -0.24, wG) + saw + m.boost * 0.05).applyMatrix4(neck.matrixWorld).applyMatrix4(inv); pole.set(x * 0.9, -0.6, -0.7); reach(ARM[i][0], ARM[i][1], ARM[i][2], ARM[i][3], tgt, pole, grip[i]); }
        ribs.updateMatrixWorld(true);
      }
      for (let i = 0; i < 4; i++) { const L = LEGS[i]; hooves[i].copy(HOOF).applyMatrix4(bones[L[L.length - 1]].matrixWorld); }
      hand.set(0.03, 0, 0.08).applyMatrix4(bones[B.ahR].matrixWorld); aim.set(Math.sin(group.rotation.y + yaw), 0.02, Math.cos(group.rotation.y + yaw)).normalize(); muzzle.copy(hand).addScaledVector(aim, 0.3);
      loop.visible = m.lasso > 0.3; if (loop.visible) { const q = t * 11; loop.position.copy(hand); group.worldToLocal(loop.position); loop.position.y += 0.5; loop.position.x += Math.sin(q) * 0.35; loop.position.z += Math.cos(q) * 0.35; loop.rotation.set(Math.PI / 2 + Math.sin(q) * 0.25, Math.cos(q) * 0.25, 0); loop.scale.setScalar(m.lasso * 1.15); }
      if (trailId) { trail.position.y = 0.72 + Math.sin(t * 9) * 0.07; trail.position.x = Math.sin(t * 3.1) * 0.12; trail.rotation.y += dt * 2.4; }
    },
    freeze(ph) { m.ph = ph; api.animate(m.last, 1e-6); }, // bench only: hold one point of the stride
    dispose() { live.delete(pick); mat.dispose(); mesh.skeleton.dispose(); loop.geometry.dispose(); loop.material.dispose(); group.removeFromParent(); },
  };
  return api;
}
