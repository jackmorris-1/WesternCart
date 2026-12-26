// Horse + rider: one skinned mesh, one material, one draw call. Model built by tools/models/build.py, loaded from assets/models.
// Horse mesh: "Bay Horse" by vinish.dev (CC BY 4.0), reduced, re-rigged and re-coloured. Rider: Blender Studio base mesh (CC0), dressed here.
//
// Motion: gait.js says where each hoof is on the ground and how the spine moves; animate() lays reactions over that (slide, flight,
// knocks), every one faded in and out by a soft spring, then bends the real legs to reach the hooves. Overlaid leg poses (`leg()`) are
// written on a simpler chain (shoulder, knee, fetlock / hip, stifle, hock, fetlock) and converted in solveLeg().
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
const NOSE = [0.045, -0.45, 0.42]; // nostril, from the head bone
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
  let dy = ty - ay, dz = tz - az, d = Math.hypot(dy, dz) || 1e-6; const q = Math.abs(l1 - l2) * 1.02; { const e = softmax(d, l1 + l2); if (e < d) { dy *= e / d; dz *= e / d; d = e; } } if (d < q) { dy *= q / d; dz *= q / d; d = q; }
  const base = ang(dy, dz), k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), a1 = base - k, e = rot(-l1, 0, a1); return [a1, ang(dy - e[0], dz - e[1]), ay + dy, az + dz];
}
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
// Point a two-bone limb (arm or rider's leg) at a target given in the parent bone's space; `pole` says which way the joint sticks out.
function reach(up, low, r1, r2, target, pole, w) {
  if (w < 0.01) return; const l1 = r1.length(), l2 = r2.length(); v1.copy(target).sub(up.position); let d = v1.length(); d = Math.max(Math.abs(l1 - l2) * 1.05, softmax(d, l1 + l2)); v1.normalize();
  v2.copy(pole).addScaledVector(v1, -pole.dot(v1)).normalize(); const k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  v3.copy(v1).multiplyScalar(Math.cos(k) * l1).addScaledVector(v2, Math.sin(k) * l1); v4.copy(v1).multiplyScalar(d).sub(v3).normalize(); v3.normalize();
  q1.setFromUnitVectors(v1.copy(r1).normalize(), v3); q2.setFromUnitVectors(v2.copy(r2).normalize(), v4); q3.copy(q1).invert().multiply(q2); up.quaternion.slerp(q1, w); low.quaternion.slerp(q3, w);
}
const restVec = (a, b) => new THREE.Vector3(TABLE[b][1] - TABLE[a][1], TABLE[b][2] - TABLE[a][2], TABLE[b][3] - TABLE[a][3]);

// ---------- motion ----------
const LEGS = [['fuL', 'fkL', 'ffL'], ['fuR', 'fkR', 'ffR'], ['huL', 'hsL', 'hkL', 'hfL'], ['huR', 'hsR', 'hkR', 'hfR']].map((l) => l.map((n) => B[n]));
const TOE = [-0.193, 0.067]; // from the fetlock to the toe
// Hind leg: thigh and cannon always fold together (the horse's own linkage), so the leg solves as two links: thigh + cannon, and gaskin.
const HIND = (() => { const y = S.th.y + S.ca.y, z = S.th.z + S.ca.z; return { l: Math.hypot(y, z), a: ang(y, z) }; })();
// A weight that starts and stops softly however often its target changes. Exact, so any frame time is safe.
const ease = (o, k, to, w, dt) => { const v = o[k + 'V'] || 0, x = (o[k] ?? 0) - to, e = Math.exp(-w * dt), t = (v + w * x) * dt; o[k] = to + (x + t) * e; o[k + 'V'] = (v - w * t) * e; return o[k]; };
function softmax(d, m) { const a = m * 0.9, r = m * 0.994 - a; return d > a ? a + r * (1 - Math.exp(-(d - a) / r)) : d; } // a limb runs out of length gently
// Hair and cloth: each strand is a few points on a string that the body drags about. [bones, end of last bone, wind, stiffness, drag, weight]
const CHAINS = [
  [['tail1', 'tail2', 'tail3', 'tail4', 'tail5'], [0, -0.3, 0.01], 0.95, [150, 60, 26, 12, 7], 10, 13],
  [['mane1'], [0.17, -0.17, -0.02], 0.8, [90], 7, 8], [['mane2'], [0.17, -0.17, -0.02], 0.8, [90], 7, 8], [['mane3'], [0.17, -0.17, -0.02], 0.8, [95], 7, 8],
  [['coatL1', 'coatL2', 'coatL3'], [0.03, -0.12, -0.3], 0.55, [60, 30, 16], 8, 15], [['coatR1', 'coatR2', 'coatR3'], [-0.03, -0.12, -0.3], 0.55, [60, 30, 16], 8, 15],
  [['cape1', 'cape2'], [0, -0.15, -0.1], 0.45, [160, 80], 9, 11], [['scarf', 'scarf2'], [0, -0.05, -0.16], 0.8, [60, 30], 8, 8],
];
const chainRest = CHAINS.map(([names, tip]) => names.map((n, i) => { const a = TABLE[n], b = names[i + 1] ? TABLE[names[i + 1]] : null, v = b ? new THREE.Vector3(b[1] - a[1], b[2] - a[2], b[3] - a[3]) : new THREE.Vector3(...tip); return { v, l: v.length(), n: v.clone().normalize() }; }));
const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), mI = new THREE.Matrix4(), mR = new THREE.Matrix4(), pA = new THREE.Vector3(), pB = new THREE.Vector3(), pC = new THREE.Vector3(), sA = new THREE.Vector3(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion();
const footP = [0, 0, 0, 0]; // side, fetlock y, fetlock z, hoof angle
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
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.022, 5, 22), new THREE.MeshStandardMaterial({ color: '#8a7048', roughness: 0.95 })); loop.rotation.x = Math.PI / 2; loop.visible = false; group.add(loop);
  const trail = new THREE.Group(); trail.position.set(0, 0.75, -2.35); group.add(trail); let trailId = null;

  const P = new Float64Array(NB * 3); // euler per bone for this frame
  const grip = [1, 1], foot = [1, 1]; // how much each hand holds the reins, each boot its stirrup
  const set = (b, x, y, z, w = 1) => { if (b === 'auL') grip[0] *= 1 - w; else if (b === 'auR') grip[1] *= 1 - w; else if (b === 'luL') foot[0] *= 1 - w; else if (b === 'luR') foot[1] *= 1 - w; const k = (typeof b === 'string' ? B[b] : b) * 3; P[k] += (x - P[k]) * w; P[k + 1] += (y - P[k + 1]) * w; P[k + 2] += (z - P[k + 2]) * w; };
  const add = (b, x, y = 0, z = 0) => { const k = (typeof b === 'string' ? B[b] : b) * 3; P[k] += x; P[k + 1] += y; P[k + 2] += z; };
  const keep = [1, 1, 1, 1], leg = (i, w, z, ...a) => { const L = LEGS[i]; keep[i] *= 1 - w; for (let k = 0; k < L.length; k++) set(L[k], a[k] || 0, 0, k ? 0 : z, w); }; // legs posed from the body; the rest of the weight stays on the ground path
  const tilt = (w, x, h) => { P[B.neck1 * 3] += x * w; P[B.head * 3] += (h ?? -x) * w; };

  const pose = createPose();
  const m = { ph: Math.random(), lead: 1, leadS: 1, want: 1, t: Math.random() * 10, sp: 0, steer: 0, quick: 0, air: 0, q: 0, v0: 6, slide: 0, side: 1, lvl: 0, tight: 0, stumb: 0, trick: 0, boost: 0, win: 0, lasso: 0, roped: 0, rear: 0, hit: 0, fall: 0, off: 0, star: 0, gun: 0, lean: 0, glow: 0,
    hitT: 9, fallT: 9, offT: 9, stumbT: 9, sideK: 1, side2: 1, gy: null, gv: 0, wasAir: false, airT: 0, big: 0, yb: 0, ybV: 0, pb: 0, pbV: 0, ry: 0, ryV: 0, sy: null, ra: 0, raV: 0, rr: 0, rrV: 0, gl: 0, glT: 5 + Math.random() * 8, glS: 1, tricks: look, breathP: 0, chains: false, last: { speed: 0 } };
  const strands = CHAINS.map(([names]) => ({ p: names.map(() => new THREE.Vector3()), v: names.map(() => new THREE.Vector3()), root: new THREE.Vector3() }));
  const hooves = [0, 1, 2, 3].map(() => new THREE.Vector3()), hand = new THREE.Vector3(), muzzle = new THREE.Vector3(), aim = new THREE.Vector3(0, 0, 1), tgt = new THREE.Vector3(), pole = new THREE.Vector3(), inv = new THREE.Matrix4();
  const breath = { left: new THREE.Vector3(), right: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), strength: 0 };

  // Bend leg i so its toe meets the ground path, mixed with any pose laid over it.
  function solveLeg(i, M, out, floor) { // M: lean space -> parent bone (chest or hips)
    const fore = i < 2, L = LEGS[i], g = pose.legs[i], x = i % 2 ? -1 : 1, par = fore ? TABLE.chest : TABLE.hips, jx = (fore ? 0.15 : 0.157) * x, jr = fore ? 0.013 * x : 0.014 * x, J = fore ? N.sh : N.hu;
    const kp = keep[i]; let side = 0, ty = 0, tz = 0, hf = 0;
    if (kp > 0.001) {
      pA.set(g.x, g.y, g.z).applyMatrix4(M); const dx = pA.x + par[1] - jx, dy = pA.y + par[2] - J[0], dz = pA.z + par[3]; sA.set(0, 0, 1).transformDirection(M); // body pitch seen from the leg
      const sd = Math.atan2(dx - jr, Math.max(0.15, -dy)), h = g.hoof + Math.atan2(-sA.y, sA.z) , o = rot(TOE[0], TOE[1], h); side = sd * kp; ty = (J[0] - Math.hypot(dx - jr, dy) - o[0]) * kp; tz = (dz - o[1]) * kp; hf = h * kp;
    }
    if (kp < 0.999) { // the overlaid pose, authored on the old simple chain
      const n = 1 / (1 - kp), O = fore ? OLD.fore : OLD.hind; let w = 0, py = O[0][0], pz = O[0][1];
      for (let k = 0; k < L.length; k++) { w += P[L[k] * 3] * n; if (k < L.length - 1) { const d = rot(O[k + 1][0] - O[k][0], O[k + 1][1] - O[k][1], w); py += d[0]; pz += d[1]; } }
      const last = O[O.length - 1], end = fore ? N.ff : N.hf; side += P[L[0] * 3 + 2] * n * (1 - kp); ty += (end[0] + py - last[0]) * (1 - kp); tz += (end[1] + pz - last[1]) * (1 - kp); hf += w * (1 - kp);
    }
    if (kp < 0.999 && floor > 0.001) { // a posed hoof or knee never goes into the dirt
      const o = rot(TOE[0], TOE[1], hf), low = pA.set(jx, J[0] + (ty + o[0] - J[0]) * Math.cos(side) - par[1 + 1], tz + o[1] - par[3]).applyMatrix4(out).y - 0.015, f2 = pB.set(jx, ty - par[2], tz - par[3]).applyMatrix4(out).y - 0.1, d = Math.min(low, f2), up = 0.5 * (Math.sqrt(d * d + 0.0025) - d); ty += up * floor * (1 - kp);
    }
    footP[0] = side; footP[1] = ty; footP[2] = tz; footP[3] = hf;
    if (fore) {
      const sh = L[0] - 1, q = ang(ty - N.sh[0], tz - N.sh[1]) - S.sf.a, s0 = clamp(0.36 * q - 0.16 * Math.sqrt(q * q + 0.05) + 0.036, -0.75, 0.4), e = rot(S.se.y, S.se.z, s0), [w1, w2] = bend(N.sh[0] + e[0], N.sh[1] + e[1], ty, tz, S.ek.l, S.kf.l), A = w1 - S.ek.a, K = w2 - S.kf.a;
      bones[sh].rotation.set(s0, 0, side); bones[L[0]].rotation.set(A - s0, 0, 0); bones[L[1]].rotation.set(K - A, 0, 0); bones[L[2]].rotation.set(hf - K, 0, 0);
    } else {
      const [w1, w2] = bend(N.hu[0], N.hu[1], ty, tz, HIND.l, S.ga.l), T = w1 - HIND.a, G = w2 - S.ga.a;
      bones[L[0]].rotation.set(T, 0, side); bones[L[1]].rotation.set(G - T, 0, 0); bones[L[2]].rotation.set(T - G, 0, 0); bones[L[3]].rotation.set(hf - T, 0, 0);
    }
  }

  // Tail, mane, coat, cape, scarf: pulled by the body, the wind of the ride, turns, jumps and landings.
  function hair(dt) {
    inv.copy(mesh.matrixWorld).invert(); const steps = Math.min(10, Math.max(1, Math.ceil(dt * 85))), h = dt / steps, w = 34 * Math.pow(clamp(m.sp, 0, 60) / 36, 1.25) + 0.6, t = m.t, gust = 1 + 0.22 * Math.sin(t * 2.1 + look) * Math.sin(t * 1.27 + 1);
    const cent = clamp(m.lean, -1, 1) * Math.min(1, m.sp / 20) * 7 + m.slide * m.side * 9, down = clamp(m.gv, -14, 14), croup = bones[B.hips].matrixWorld;
    const calm = 1 - sst(2, 16, m.sp); pC.set(0, 0.27, -0.2).applyMatrix4(croup).applyMatrix4(inv); const cy = pC.y;
    for (let c = 0; c < CHAINS.length; c++) {
      const [names, , gain, stiff, drag, grav] = CHAINS[c], R = chainRest[c], st = strands[c], n = names.length, coat = c === 4 || c === 5, b0 = bones[B[names[0]]];
      mA.multiplyMatrices(inv, b0.parent.matrixWorld); pA.set(b0.position.x, b0.position.y, b0.position.z).applyMatrix4(mA); mA.decompose(pB, qA, sA);
      if (!m.chains || pA.distanceToSquared(st.root) > 0.8) { let q = pB.copy(pA); for (let k = 0; k < n; k++) { st.p[k].copy(R[k].v).applyQuaternion(qA).add(q); st.v[k].set(0, 0, 0); q = st.p[k]; } st.root.copy(pA); }
      if (dt > 1e-4) for (let s = 1; s <= steps; s++) {
        pB.copy(st.root).lerp(pA, s / steps); pC.copy(pA).sub(st.root).multiplyScalar(0.6 / steps); qB.copy(qA); let prev = pB; // mostly carried along, partly left behind
        for (let k = 0; k < n; k++) {
          const p = st.p[k], v = st.v[k], r = R[k], ph = t * 5.6 - k * 0.9 + c * 1.7, fl = gain * w * 0.075; let hitR = false; const x0 = (p.x += pC.x), y0 = (p.y += pC.y), z0 = (p.z += pC.z);
          v1.copy(r.v).applyQuaternion(qA).add(prev); // where it would lie if nothing pulled
          v.x += h * ((v1.x - p.x) * stiff[k] + cent * gain + fl * Math.sin(ph) * 0.8); if (coat) v.x += h * (c === 4 ? 1 : -1) * 9 * calm; v.y += h * ((v1.y - p.y) * stiff[k] * (coat ? 1 - calm * 0.8 : 1) - grav - down * 0.8 + gain * w * (0.05 + 0.07 * Math.sin(ph * 1.31 + 1))); v.z += h * ((v1.z - p.z) * stiff[k] - gain * w * gust);
          v.multiplyScalar(Math.exp(-drag * h)); p.addScaledVector(v, h);
          v2.copy(p).sub(prev); const d = v2.length() || 1e-6; p.copy(prev).addScaledVector(v2, r.l / d);
          if (coat) { const hi = prev.y + r.l * 0.35, lo = Math.min(hi, cy + 0.05 - Math.max(0, Math.abs(p.x) - 0.17) * 2.2), bk = prev.z - r.l * 0.1; if (p.y < lo) { hitR = true; p.y += (lo - p.y) * 0.5; } else if (p.y > hi) { hitR = true; p.y += (hi - p.y) * 0.5; } if (p.z > bk) p.z += (bk - p.z) * 0.6; } else if (c === 0 && p.y < 0.03 && m.air < 0.3) p.y = 0.03;
          if (c === 0 && k > 0) { const lim = bones[B.hips].position.z - 0.52; if (p.z > lim) p.z += (lim - p.z) * 0.5; }
          v.set((p.x - x0) / h, (p.y - y0) / h, (p.z - z0) / h).clampLength(0, 9); if (hitR) { v.y = Math.min(v.y, 0.4); v.multiplyScalar(0.9); }
          v3.copy(p).sub(prev).normalize(); v4.copy(r.n).applyQuaternion(qB); q1.setFromUnitVectors(v4, v3); qB.premultiply(q1); prev = p;
        }
      }
      st.root.copy(pA); let prev = pA; qB.copy(qA);
      for (let k = 0; k < n; k++) { v3.copy(st.p[k]).sub(prev).normalize().applyQuaternion(q2.copy(qB).invert()); const b = bones[B[names[k]]]; b.quaternion.setFromUnitVectors(R[k].n, v3); qB.multiply(b.quaternion); prev = st.p[k]; }
    }
    m.chains = true;
  }

  const api = {
    group, mesh, hooves, hand, muzzle, aim, breath, strikes: 0, material: mat, look,
    detail(on) { if (on !== fine) { fine = on; pick(); } },
    shoot() { m.gunT = 0; },
    setTrailItem(id) { if (typeof id === 'number') id = ITEMS[id]?.id || null; if (id === trailId) return; trailId = id; trail.clear(); if (id) { const it = createItemModel(id === 'carrots' ? 'carrot' : id); it.scale.setScalar(1.15); trail.add(it); } },
    animate(s, dt) {
      m.last = s; dt = Math.min(dt, 0.1); m.t += dt; const t = m.t, fell = s.spinT > 0 ? s.spinK || 1 : 0;
      const sp = Math.max(0, ease(m, 'sp', s.speed || 0, 9, dt)), steer = ease(m, 'steer', clamp(s.steer || 0, -1, 1), 14, dt), quick = ease(m, 'quick', clamp(s.steer || 0, -1, 1), 24, dt), surge = clamp((m.spV || 0) * 0.012, -0.22, 0.24);
      // how the ground under us moves: jumps, drops, landings
      const gy = group.position.y; let gv = m.gy === null || dt < 1e-4 ? m.gv : s.vy !== undefined && (s.air || 0) > 0 ? s.vy : (gy - m.gy) / dt; if (Math.abs(gv) > 34) gv = 0; m.gy = gy;
      const inAir = (s.air || 0) > 0.03 && !fell, sliding = !!s.drift && !inAir && !fell;
      if (inAir) { if (!m.wasAir) { m.v0 = 3; m.airT = 0; if (m.air < 0.15) { m.q = 0; m.qV = 0; } } m.airT += dt; if (m.airT < 0.2) m.v0 = Math.max(m.v0, gv); }
      const flightQ = Math.abs(m.gv) + Math.abs(gv) > 0.01 ? clamp(0.5 - gv / m.v0 / 2, 0, 1) : clamp((s.air || 0) / 0.8, 0, 1);
      if (inAir) ease(m, 'q', flightQ, 15, dt);
      if (m.wasAir && !inAir) { const k = clamp(-m.gv / 9, 0.35, 1.5) * clamp(m.airT * 3, 0.2, 1); m.ybV -= 1.5 * k; m.pbV += 0.8 * k; m.raV += 1.6 * k; m.ryV -= 0.7 * k; }
      if (inAir && !m.wasAir) { m.ybV -= 0.3; m.pbV -= 0.8; m.ryV -= 0.5; }
      m.wasAir = inAir; m.gv = gv; ease(m, 'big', inAir ? sst(7, 11, m.v0) : 0, 5, dt);
      if (sliding && (m.slide < 0.05 || Math.sign(s.drift) === m.side)) m.side = Math.sign(s.drift); const flip = sliding && Math.sign(s.drift) !== m.side; // unwind one slide before starting the other
      const air = clamp(ease(m, 'air', inAir ? 1 : 0, inAir ? 19 : 17, dt), 0, 1), slide = clamp(ease(m, 'slide', sliding && !flip ? 1 : 0, sliding ? 21 : 11, dt), 0, 1), d = m.side;
      const lvl = ease(m, 'lvl', sliding ? s.level || 0 : 0, 8, dt), boost = clamp(ease(m, 'boost', s.boost || s.starT > 0 ? 1 : 0, s.boost ? 13 : 5, dt), 0, 1);
      const win = ease(m, 'win', s.finished ? 1 : 0, 4, dt), lasso = ease(m, 'lasso', s.lasso ? 1 : 0, 11, dt), roped = ease(m, 'roped', s.roped ? 1 : 0, 10, dt), lean = ease(m, 'lean', s.turn === undefined ? steer : clamp(s.turn / 1.3, -1, 1), 9, dt), gather = clamp(ease(m, 'gather', s.armed && !inAir ? 1 : 0, 24, dt), 0, 1), slip = ease(m, 'slip', clamp(s.slip || 0, -0.6, 0.6), 24, dt);
      // knocks keep their own clocks, so a hit that ends early still finishes its movement
      if (s.stumbT > 0) { if (m.stumbOn !== 1) { m.stumbT = 0; m.sideK = Math.random() < 0.5 ? -1 : 1; m.raV += 2.6; } m.stumbOn = 1; } else m.stumbOn = 0; m.stumbT += dt;
      if (fell && m.fellK !== fell) { m.sideK = s.swerve ? Math.sign(s.swerve) : Math.abs(steer) > 0.2 ? Math.sign(steer) : look % 2 ? 1 : -1; if (fell === 1) { m.hitT = 0; m.raV += 1.5; } else if (fell === 2) m.fallT = 0; else if (fell === 4) m.offT = 0; } m.fellK = fell; m.hitT += dt; m.fallT += dt; m.offT += dt;
      const stumb = ease(m, 'stumb', s.stumbT > 0 ? 1 : 0, 15, dt), hit = ease(m, 'hit', fell === 1 ? 1 : 0, 13, dt), fall = ease(m, 'fall', fell === 2 ? 1 : 0, 13, dt), off = ease(m, 'off', fell === 4 ? 1 : 0, 9, dt), rearS = ease(m, 'rear', fell === 3 ? 1 : 0, 7, dt), sk = ease(m, 'side2', m.sideK, 11, dt), skL = Math.max(0, sk), skR = Math.max(0, -sk);
      const trick = clamp(ease(m, 'trick', s.trick > 0 && s.trick < 0.66 && inAir && m.q < 0.76 ? 1 : 0, 10, dt), 0, 1); if (s.trick && inAir) { if (!m.trickOn) { m.trickOn = true; m.tricks++; } } else m.trickOn = false;
      P.fill(0); grip.fill(1); foot.fill(1); keep.fill(1);

      // --- the stride: hooves, spine and neck come from gait.js ---
      const wG = sst(6.5, 15, sp), wI = 1 - sst(0.3, 3, sp), wT = 1 - wG - wI, was = m.ph;
      if (dt > 1e-4 && air < 0.5) ({ lead: m.lead, want: m.want } = chooseLead(m.lead, m.want, slide > 0.3 ? d : steer, dt)); ease(m, 'leadS', m.lead, 12, dt);
      const ph = (m.ph = advance(m.ph, sp, dt * (1 - air * 0.62))); gait(ph, sp, { lead: m.leadS, prev: was, out: pose });
      api.strikes = air < 0.5 && rearS < 0.5 && fall < 0.5 ? pose.strike : 0;
      let y = pose.body.lift, pitch = pose.body.pitch, roll = pose.body.roll, yaw = pose.body.yaw, z = pose.body.surge;
      add('hips', pose.hips.x, pose.hips.y, pose.hips.z); add('chest', pose.chest.x, pose.chest.y, pose.chest.z);
      const look1 = Math.sin(t * 0.43) * Math.sin(t * 0.29 + 1); // eyes wandering at a stand
      add('neck1', pose.neck[0] + boost * 0.07 - surge * 0.25 + wI * (0.05 + 0.03 * Math.sin(t * 0.8)), -steer * 0.05, 0); add('neck2', pose.neck[1] + boost * 0.05, wI * look1 * 0.3 - steer * 0.12 * (1 - slide)); add('head', pose.head - boost * 0.1 + wI * 0.05 * Math.sin(t * 0.9), -steer * 0.12 + wI * look1 * 0.2);
      const flick = Math.max(0, Math.sin(t * 0.9 + look) - 0.86) * 5 * wI; add('earL', -wG * 0.42 - boost * 0.3 - (hit + fall + stumb) * 0.4 + flick * 0.5, flick * 0.5, 0.1 * wG); add('earR', -wG * 0.42 - boost * 0.3 - (hit + fall + stumb) * 0.4, 0, -0.1 * wG);
      if (wI > 0.001) { const g = pose.legs[2]; g.y += 0.035 * wI; g.z += 0.1 * wI; g.hoof += 0.55 * wI; y += (Math.sin(t * 1.9) * 0.005 - 0.012) * wI; P[B.hips * 3 + 2] += 0.035 * wI; roll += Math.sin(t * 0.5) * 0.008 * wI; } // stand with one hind leg resting, breathe
      roll += lean * 0.17 * wG * (1 - slide); yaw -= lean * 0.05 * wG * (1 - slide);

      // --- rider: a jockey's balance with a cowboy's back ---
      const torso0 = 0.03 * wI + 0.1 * wT + wG * (0.44 + 0.1 * sst(24, 44, sp)) + boost * 0.2; let torso = torso0 - surge * 0.55, rx = -quick * 0.045 * wG, ryT = wG * (0.075 - boost * 0.02) + wT * 0.03 * (0.5 + 0.5 * Math.sin(TAU * ph)), rz = -wG * 0.03 + boost * 0.03, rlean = quick * 0.2 * (1 - slide), hx = 0, hy = -quick * 0.42 - wI * look1 * 0.25, hz = 0, twist = -quick * 0.1;

      if (gather > 0.001) { y -= 0.05 * gather; pitch -= 0.03 * gather; add('hips', -0.09 * gather); add('neck1', -0.07 * gather); torso += 0.05 * gather; ryT -= 0.03 * gather; } // button down: weight comes back onto the hocks, ready to jump or slide

      // --- slide: sits onto the haunches, body round the bend, legs still galloping under it ---
      if (slide > 0.001) {
        const w = slide, tight = ease(m, 'tight', clamp(steer * d, -1, 1), 10, dt); // d=+1 (right): the hindquarters swing out to the left
        for (let i = 0; i < 4; i++) { const g = pose.legs[i], hd = i > 1, mid = hd ? -0.66 : 0.5; g.z = mid + (g.z - mid) * (1 - w * (hd ? 0.42 : 0.24)) + w * (hd ? 0.2 : 0.1); g.y *= 1 - w * (hd ? 0.45 : 0.15); g.x += w * d * (hd ? 0.2 : 0.06) + w * (i % 2 ? -1 : 1) * 0.04; }
        roll += w * d * (0.27 + 0.07 * tight + lvl * 0.015); yaw -= w * d * (0.13 + 0.06 * tight); pitch = lerp(pitch, pitch * 0.6 - 0.085, w); y -= 0.085 * w; z -= 0.03 * w;
        add('hips', -0.13 * w, d * 0.1 * w); add('chest', 0.03 * w, -d * 0.12 * w); add('neck1', -0.1 * w, -d * 0.12 * w, -d * 0.06 * w); add('neck2', -0.1 * w, -d * 0.2 * w); add('head', 0.13 * w, -d * 0.14 * w, -d * 0.1 * w); add('jaw', 0.1 * w);
        rlean += w * d * 0.1; torso -= 0.16 * w; ryT -= 0.045 * w; rx -= d * 0.05 * w; hy -= d * 0.3 * w; hz -= d * 0.06 * w; twist -= d * 0.14 * w;
        const o = d > 0 ? 'L' : 'R'; set('au' + o, -0.45, 0, d * 1.05 + Math.sin(TAU * ph) * 0.08, w * 0.8); set('al' + o, -0.55, 0, d * 0.35, w * 0.8); // outside arm out for balance
        m.skid = (m.skid || 0) + dt * 13; if (m.skid >= 1) { m.skid %= 1; if (w > 0.5) api.strikes |= 12; }
      }

      { const a = -slip - yaw, sn = Math.sin(a), cs = Math.cos(a); if (Math.abs(a) > 0.01) for (let i = 0; i < 4; i++) { const g = pose.legs[i], mid = i > 1 ? -0.66 : 0.5, k = g.z - mid; g.x += k * sn; g.z = mid + k * cs; } } // hooves track the way the horse is really going, not the way it points

      // --- flight: drive off the hinds, round over the top, reach for the ground. q runs 0 .. 1 with the arc itself. ---
      if (air > 0.001) {
        const w = air, q = m.q, up = 1 - sst(0, 0.46, q), dn = sst(0.5, 0.97, q), top = 1 - up - dn, mx = (a, b, c) => a * up + b * top + c * dn, run = m.big * 0.16 * (1 - dn);
        for (const i of [0, 1]) { const k = i ? 0.12 : -0.08, r = Math.sin(TAU * ph + i * 1.6) * run; leg(i, w, 0, lerp(mx(-0.95, -1.12, -0.86) + k * 0.8, -1.12 + k, trick * 0.8) + r, lerp(mx(1.45, 1.75, 0.42), 0.55, trick * 0.8) - k - r, lerp(mx(1.0, 1.15, 0.1), 0.3, trick * 0.8)); }
        for (const i of [2, 3]) { const k = i === 2 ? -0.07 : 0.09, r = Math.sin(TAU * ph + 2 + i * 1.6) * run; leg(i, w, 0, lerp(mx(0.72, 0.42, -0.12), 0.72, trick * 0.7) + k + r, lerp(mx(0.02, 0.75, 0.75), 0.25, trick * 0.7), lerp(mx(0.2, -0.25, -0.4), 0, trick * 0.7), mx(0.75, 0.7, 0.35)); }
        pitch = lerp(pitch, mx(-0.17, 0, 0.1), w); y = lerp(y, 0.02, w); set('hips', mx(0.12, -0.08 + 0.1 * trick, -0.2), 0, 0, w); set('chest', mx(-0.03, 0.07, 0), 0, 0, w); set('neck1', mx(0.16, 0.42, 0.24), -steer * 0.05, 0, w); set('neck2', mx(0.12, 0.2, 0.06), -steer * 0.1, 0, w); set('head', mx(-0.24, -0.5, -0.28), -steer * 0.1, 0, w);
        torso = lerp(torso, mx(0.62, 0.42, 0.16), w); ryT = lerp(ryT, mx(0.1, 0.13, 0.04), w); rz += w * mx(0.05, 0, -0.05);
        if (trick > 0.001) { ryT += trick * 0.09; torso = lerp(torso, 0.1, trick); if (m.tricks % 2) { set('auL', -0.55, 0, 0.95, trick * 0.9); set('alL', -0.35, 0, 0.3, trick * 0.9); } } // stand in the stirrups
      }
      const hat = clamp(ease(m, 'hat', trick > 0.3 && m.tricks % 2 === 0 ? 1 : 0, 9, dt), 0, 1); // the other times he tips his hat

      // --- a trip: one foreleg folds late, the nose dips, then a big heave back up ---
      if (stumb > 0.001) { const w = stumb, u = clamp(m.stumbT / 0.75, 0, 1), dip = Math.sin(Math.PI * Math.min(1, u * 1.25)); pitch += w * 0.15 * dip; y -= w * 0.15 * dip; roll += sk * 0.07 * dip * w; leg(0, w * dip * 0.85 * skL, 0, 0.02, 1.25, 0.8); leg(1, w * dip * 0.85 * skR, 0, 0.02, 1.25, 0.8); tilt(w * dip, 0.22, -0.3); add('neck1', -0.14 * w * (1 - dip)); torso += 0.16 * w * dip; rz += 0.07 * w * dip; }
      if (roped > 0.001) { const w = roped, q = Math.sin(t * 7); tilt(w, -0.26, 0.2); add('head', 0, q * 0.1 * w); pitch -= 0.07 * w; y -= 0.04 * w; torso -= 0.45 * w; z -= 0.06 * w; }
      if (lasso > 0.001) { const w = lasso, a = t * 10; set('auR', -0.4 + Math.sin(a) * 0.2, 0, -2.45 + Math.cos(a) * 0.2, w); set('alR', -0.45 + Math.cos(a) * 0.22, 0, -0.25, w); torso -= 0.12 * w; }

      // --- hit: throws up the head, plants the forelegs, skids and swerves off its line, trips, runs on ---
      if (hit > 0.001) {
        const w = hit, u = clamp(m.hitT / 1.0, 0, 1), brace = sst(0, 0.14, u) * (1 - sst(0.36, 0.62, u)), trip = Math.sin(Math.PI * sst(0.34, 0.95, u)), sw = Math.sin(Math.PI * sst(0, 1, u));
        for (const i of [0, 1]) leg(i, w * brace * 0.8, 0, -0.62 + i * 0.16, 0.12, -0.1); for (const i of [2, 3]) { const g = pose.legs[i]; g.z += 0.32 * brace * w; g.y *= 1 - 0.6 * brace * w; }
        pitch += w * (-0.14 * brace + 0.17 * trip); y -= w * (0.15 * brace + 0.13 * trip); yaw += w * sk * -0.1 * sw; roll += w * sk * (0.2 * sw); add('hips', -0.18 * brace * w); tilt(w, -0.34 * brace + 0.2 * trip, 0.3 * brace - 0.2 * trip); add('neck2', 0, sk * 0.3 * sw * w); add('jaw', 0.25 * brace * w);
        torso += w * (0.05 * brace + 0.22 * trip); rz += w * 0.1 * sw; rlean -= sk * 0.26 * sw * w; ryT += 0.03 * brace * w; for (const [o, x, a] of [['L', 1, skL], ['R', -1, skR]]) { set('au' + o, -0.5, 0, x * 1.15, w * sw * 0.85 * a); set('al' + o, -0.5, 0, x * 0.3, w * sw * 0.85 * a); }
      }
      // --- going down: onto the knees, slides, one foreleg out, then the other, and up. The rider ends up on its neck. ---
      if (fall > 0.001) {
        const w = fall, u = clamp(m.fallT / 1.4, 0, 1), low = sst(0, 0.2, u) * (1 - sst(0.5, 0.86, u)), a = sst(0.42, 0.56, u) * (1 - sst(0.78, 0.95, u)), b = sst(0.54, 0.68, u) * (1 - sst(0.82, 0.98, u)), fly = sst(0.04, 0.26, u) * (1 - sst(0.56, 0.9, u)), back = 1 - sst(0.7, 1, u);
        [a, b].forEach((q, i) => leg(i, w * Math.max(low, q) * back, 0, lerp(-0.42, -0.95, q), lerp(2.05, 0.35, q), lerp(1.9, 0.2, q))); for (const i of [2, 3]) { const g = pose.legs[i]; g.z += low * 0.16 * w; g.y *= 1 - 0.8 * low * w; g.x *= 1 + 0.5 * low * w; }
        pitch += w * 0.33 * low; y -= w * 0.4 * low; roll += w * sk * 0.13 * low; yaw -= w * sk * 0.07 * Math.sin(Math.PI * u); tilt(w, -0.12 * low + 0.12 * a, -0.1 * low); add('neck2', 0, sk * 0.2 * low * w); add('jaw', 0.2 * low * w);
        rz += w * 0.36 * fly; ryT += w * (0.12 * fly); torso = lerp(torso, 0.72, w * fly); rlean += sk * -0.16 * fly * w; hx -= 0.1 * fly * w;
      }
      // --- shot half out of the saddle: hangs off one side by the horn and a stirrup, hauls back up ---
      if (off > 0.001) { const w = off, u = clamp(m.offT / 1.6, 0, 1), out = sst(0, 0.22, u) * (1 - sst(0.5, 0.94, u)), heave = Math.sin(Math.PI * sst(0.42, 0.96, u)), sd = look % 2 ? 1 : -1, far = sd > 0 ? 'R' : 'L';
        rx += sd * 0.3 * out * w; ryT -= 0.27 * out * w; rlean -= sd * 0.62 * out * w; torso = lerp(torso, 0.42, w * out) + 0.18 * heave * w; twist += sd * 0.3 * out * w; hz += sd * 0.35 * out * w; set('lu' + far, -0.35, 0, sd * -0.5, w * out * 0.8); set('ll' + far, 0.5, 0, 0, w * out * 0.8); tilt(w * out, -0.22, 0.16); roll += sd * -0.1 * out * w; yaw += sd * 0.08 * out * w; }

      // --- rears: weight goes back over the hocks, forelegs paw ---
      const rear = Math.max(rearS, win * sst(0.55, 0.95, Math.sin(t * 0.9)) * (1 - sst(2, 7, sp)) * 0.8);
      if (rear > 0.001) { const w = rear, q = Math.sin(t * 5.2) * 0.3; pitch = lerp(pitch, -0.74 + Math.sin(t * 2.6) * 0.03, w); y += 0.2 * w; z -= 0.3 * w; leg(0, w, 0.06, -0.95 + q, 1.55 - q, 0.9); leg(1, w, -0.06, -0.95 - q, 1.55 + q, 0.9); for (const i of [2, 3]) { const g = pose.legs[i]; g.z += w * (0.12 + (i - 2) * 0.12); } set('hips', 0.1, 0, 0, w); set('neck1', 0.22, 0, 0, w); set('head', 0.3, 0, 0, w); torso = lerp(torso, 0.78, w); rz += 0.06 * w; }
      if (win > 0.001) { const w = win * (1 - slide), q = Math.sin(t * 3.4); set('auR', -0.35, 0, -2.45 + q * 0.14, w); set('alR', -0.25, 0, q * 0.16, w); torso = lerp(torso, 0.06, w * (1 - rear)); }

      // --- weight: landings and take-offs ride on springs under everything else ---
      { let n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; while (n--) { m.ybV += h * (-150 * m.yb - 14 * m.ybV); m.yb += h * m.ybV; m.pbV += h * (-130 * m.pb - 13 * m.pbV); m.pb += h * m.pbV; } y += clamp(m.yb, -0.24, 0.1); pitch += clamp(m.pb, -0.16, 0.16); add('neck1', -m.yb * 0.7); add('hips', m.yb * 0.5); }

      // --- gun arm, glance back ---
      let gun = 0, kick = 0; if (m.gunT !== undefined && m.gunT < 0.62) { m.gunT += dt; gun = sst(0, 0.1, m.gunT) * (1 - sst(0.38, 0.62, m.gunT)); kick = sst(0.03, 0.07, m.gunT) * (1 - sst(0.09, 0.3, m.gunT)) * 0.35; } if (gun > 0.001) { set('auR', -1.25 - kick, 0, 0.1, gun); set('alR', -0.55 - kick, 0, 0, gun); }
      m.glT -= dt; if (m.glT < 0) { m.glT = 8 + Math.random() * 9; m.glN = Math.random() < 0.5 ? -1 : 1; } if (m.glT < 7) m.glS = m.glN || 1; const calm = m.glT < 0.95 && Math.abs(quick) < 0.35 && !inAir && !fell && !sliding && sp > 12 && !s.finished; const gl = ease(m, 'gl', calm ? 1 : 0, 9, dt) * m.glS; hy += gl * 1.05; twist += gl * 0.3;

      // --- write the horse ---
      const lean0 = bones[0], piv = bones[1]; lean0.rotation.set(0, yaw, 0); lean0.position.set(0, 0, 0);
      piv.position.set(-Math.sin(roll) * 0.92, rest[1][1] * lerp(1, Math.cos(roll), 0.9) + y, rest[1][2] + z); piv.rotation.set(pitch, 0, roll);
      // rider's springs: he keeps his own height and balance and the saddle moves under him
      { const saddle = piv.position.y + (m.gyS = (m.gyS || 0) + clamp(gv * dt, -0.8, 0.8) * 0.16), was0 = m.sy ?? saddle; if (m.sy === null) m.ry = saddle; m.sy = saddle; let n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; const vs = dt > 1e-4 ? (saddle - was0) / dt : 0, A = torso + pitch * 0.35, Rl = rlean + roll * 0.55;
        for (let k = 1; k <= n; k++) { const q = was0 + ((saddle - was0) * k) / n; m.ryV += h * (-95 * (m.ry - q) - 9.5 * (m.ryV - vs)); m.ry += h * m.ryV; m.raV += h * (-120 * (m.ra - A) - 13 * m.raV); m.ra += h * m.raV; m.rrV += h * (-130 * (m.rr - Rl) - 15 * m.rrV); m.rr += h * m.rrV; } }
      const bounce = 0.115 * Math.tanh((m.ry - m.sy) / 0.115), A = m.ra, Rr = m.rr - roll;
      add('seat', A * 0.34 - pitch, twist * 0.2, Rr * 0.45); add('spine', A * 0.36 - bounce * 0.8, twist * 0.4, Rr * 0.33); add('ribs', A * 0.3, twist * 0.4, Rr * 0.22); add('rhead', -A * 0.82 + hx + bounce * 0.6, hy, hz - m.rr * 0.5);
      if (grip[0] < 1) add('auL', -A * 0.4); if (grip[1] < 1) add('auR', -A * 0.4);
      for (let i = 0; i < NB; i++) bones[i].rotation.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      lean0.rotation.set(0, yaw, 0); piv.rotation.set(pitch, 0, roll);
      const n1 = P[B.neck1 * 3], n2 = P[B.neck2 * 3], nY = P[B.neck1 * 3 + 1], nZ = P[B.neck1 * 3 + 2]; bones[B.neck1].rotation.set(n1 * 0.6, nY * 0.6, nZ * 0.6); bones[B.neckm].rotation.set(n1 * 0.4 + n2 * 0.35, nY * 0.4 + P[B.neck2 * 3 + 1] * 0.35, nZ * 0.4); bones[B.neck2].rotation.set(n2 * 0.65, P[B.neck2 * 3 + 1] * 0.65, P[B.neck2 * 3 + 2]);
      piv.updateMatrix(); bones[2].updateMatrix(); mA.multiplyMatrices(piv.matrix, bones[2].matrix);
      bones[B.chest].updateMatrix(); mR.multiplyMatrices(mA, bones[B.chest].matrix); mB.copy(mR).invert(); solveLeg(0, mB, mR, 1 - air); solveLeg(1, mB, mR, 1 - air); bones[B.hips].updateMatrix(); mR.multiplyMatrices(mA, bones[B.hips].matrix); mB.copy(mR).invert(); solveLeg(2, mB, mR, 1 - air); solveLeg(3, mB, mR, 1 - air);

      bones[B.seat].position.set(rest[B.seat][0] + rx, rest[B.seat][1] + ryT + bounce, rest[B.seat][2] + rz);
      // boots stay in the stirrups, hands stay on the reins, whatever the body does
      const seat = bones[B.seat]; seat.updateMatrix(); inv.copy(seat.matrix).invert();
      for (let i = 0; i < 2; i++) { const x = i ? -1 : 1, K = KNEE[i], q = i ? 'lfR' : 'lfL', T = TABLE[q]; tgt.set(T[1], T[2] - TABLE.body[2] - 0.02 * wG, T[3] - 0.03 * wG).applyMatrix4(inv); pole.set(x * 0.55, 0.15, 1); reach(K[0], K[1], K[2], K[3], tgt, pole, foot[i]); q1.copy(seat.quaternion).multiply(K[0].quaternion).multiply(K[1].quaternion).invert(); q2.setFromAxisAngle(v1.set(1, 0, 0), -0.12 * wG - bounce * 1.6); q1.multiply(q2); K[4].quaternion.slerp(q1, foot[i] * 0.85); }

      // Sheriff's star: a low ember in the coat
      const star = ease(m, 'star', s.starT > 0 ? 1 : 0, 8, dt);
      if (star > 0.01) { starA.setHSL(0.075, 0.9, 0.5); mat.emissive.copy(starA); mat.emissiveIntensity = star * 0.16; } else if (mat.emissiveIntensity !== 0) { mat.emissive.copy(BLACK); mat.emissiveIntensity = 0; }

      group.updateWorldMatrix(true, false); mesh.updateMatrixWorld(true);
      if (grip[0] > 0.01 || grip[1] > 0.01) {
        const ribs = bones[B.ribs], neck = bones[B.neckm]; inv.copy(ribs.matrixWorld).invert(); const take = 0.04 * gather + 0.05 * boost + 0.05 * slide - 0.05 * fall;
        for (let i = 0; i < 2; i++) { const x = i ? -1 : 1, saw = Math.sin(TAU * ph + (i ? 0.5 : 0)) * (0.02 + 0.035 * boost) * wG; // hands give with the neck, and drive it on in a sprint
          tgt.set(x * lerp(0.1, 0.12, wG), lerp(0.3, 0.2, wG), lerp(-0.46, -0.44, wG) + saw + boost * 0.1 - take).applyMatrix4(neck.matrixWorld).applyMatrix4(inv); pole.set(x * 0.8, -0.9, -0.6); if (i && hat > 0.001) { pC.set(-0.13, 0.2, 0.17).applyMatrix4(bones[B.rhead].matrixWorld).applyMatrix4(inv); tgt.lerp(pC, hat); tgt.x -= Math.sin(Math.PI * hat) * 0.16; pole.lerp(pC.set(-1, -0.2, 0.1), hat); } reach(ARM[i][0], ARM[i][1], ARM[i][2], ARM[i][3], tgt, pole, grip[i]); }
      }
      hair(dt); mesh.updateMatrixWorld(true);
      for (let i = 0; i < 4; i++) { const L = LEGS[i]; hooves[i].copy(HOOF).applyMatrix4(bones[L[L.length - 1]].matrixWorld); }
      hand.set(0.03, 0, 0.08).applyMatrix4(bones[B.ahR].matrixWorld); aim.set(Math.sin(group.rotation.y + yaw), 0.02, Math.cos(group.rotation.y + yaw)).normalize(); muzzle.copy(hand).addScaledVector(aim, 0.3);
      // breath: one out-breath a stride at the gallop (as the forehand lands), slow and deep at a stand
      m.breathP += dt * lerp(0.32, 0.8, sst(0, 6, sp)); const out = lerp(Math.max(0, Math.sin(TAU * m.breathP)), Math.max(0, Math.cos(TAU * (ph - 0.42))), wG), hm = bones[B.head].matrixWorld; breath.strength = out * lerp(0.45, 1, sst(0, 25, sp)); breath.left.set(NOSE[0], NOSE[1], NOSE[2]).applyMatrix4(hm); breath.right.set(-NOSE[0], NOSE[1], NOSE[2]).applyMatrix4(hm); breath.dir.set(0, -0.55, 0.83).transformDirection(hm);
      loop.visible = lasso > 0.3; if (loop.visible) { const q = t * 10; loop.position.copy(hand); group.worldToLocal(loop.position); loop.position.y += 0.5; loop.position.x += Math.sin(q) * 0.35; loop.position.z += Math.cos(q) * 0.35; loop.rotation.set(Math.PI / 2 + Math.sin(q) * 0.25, Math.cos(q) * 0.25, 0); loop.scale.setScalar(lasso * 1.15); }
      if (trailId) { trail.position.y = 0.72 + Math.sin(t * 5) * 0.05; trail.position.x = Math.sin(t * 2.1) * 0.1; }
    },
    freeze(ph) { m.ph = ph; api.animate(m.last, 1e-6); }, // bench only: hold one point of the stride
    dispose() { live.delete(pick); mat.dispose(); mesh.skeleton.dispose(); loop.geometry.dispose(); loop.material.dispose(); group.removeFromParent(); },
  };
  return api;
}
