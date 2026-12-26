// Items, projectiles, hazards and trackside objects. Each prop is merged to one vertex-coloured mesh per moving part.
import * as THREE from 'three';
import { E } from '../shared/world.js'; import { RIDERS } from '../shared/riders.js';
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true }), glow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.2, emissive: '#ffb020', emissiveIntensity: 0.55, flatShading: true });
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), col = new THREE.Color();
// part = [geometry, colour, [x,y,z], [rx,ry,rz], scale]
function merge(parts, material = mat) {
  const P = [], N = [], C = [];
  for (const [g0, c, p = [0, 0, 0], r = [0, 0, 0], s = 1] of parts) {
    const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(m4.compose(new THREE.Vector3(...p), q.setFromEuler(eu.set(...r)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)));
    P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); col.set(c); for (let i = 0; i < g.attributes.position.count; i++) C.push(col.r, col.g, col.b);
  }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, material); mesh.castShadow = true; return mesh;
}
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d), tor = (r, t, a = Math.PI * 2, n = 14) => new THREE.TorusGeometry(r, t, 6, n, a), cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
const PI = Math.PI, cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k).clone(); }; // clones share geometry
const wrap = (...kids) => { const group = new THREE.Group(); kids.forEach((k) => group.add(k)); return { group, animate() {} }; };

const carrot = (p = [0, 0, 0], z = 0) => [[cone(0.2, 0.95), '#ff7a1a', p, [PI, 0, z]], [cone(0.07, 0.4, 5), '#3fae3a', [p[0] - 0.08, p[1] + 0.62, p[2]], [0, 0, 0.3]], [cone(0.07, 0.45, 5), '#58c94a', [p[0] + 0.06, p[1] + 0.64, p[2]], [0, 0, -0.2]]];
function snakeParts() { const a = []; for (let i = 0; i < 26; i++) { const t = i / 25, an = t * PI * 4.4, r = 0.75 - t * 0.5; a.push([ball(0.17 - t * 0.02, 0), i % 4 < 2 ? '#b98a3c' : '#6d4720', [Math.cos(an) * r, 0.16 + t * 0.32, Math.sin(an) * r]]); } a.push([cyl(0.1, 0.13, 0.55, 6), '#b98a3c', [0.1, 0.72, 0.05], [0.3, 0, 0]], [ball(0.22, 0), '#c99a48', [0.1, 1.02, 0.2], [0, 0, 0], [0.9, 0.6, 1.3]], [box(0.06, 0.06, 0.05), '#111111', [0.22, 1.08, 0.32]], [box(0.06, 0.06, 0.05), '#111111', [-0.02, 1.08, 0.32]], [box(0.03, 0.02, 0.3), '#e02020', [0.1, 0.98, 0.55]], [cone(0.1, 0.4, 5), '#f0e0b0', [0.8, 0.45, 0], [0, 0, -0.5]]); return a; }
function starGeo() { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2 + PI / 2, r = i % 2 ? 0.26 : 0.6; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false }); }
const shoe = () => merge([[tor(0.42, 0.11, PI * 1.45, 18), '#ffc93c', [0, 0, 0], [0, 0, -PI * 0.225 - PI / 2 + PI]], ...[0.3, 0.9, 1.6, 2.3, 2.9].map((a) => [box(0.07, 0.07, 0.26), '#7a5310', [Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0]])], glow);
const tumble = () => merge(Array.from({ length: 13 }, (_, i) => [tor(0.62 + (i % 3) * 0.12, 0.035, PI * 2, 9), i % 2 ? '#a9793d' : '#7d5527', [0, 0, 0], [i * 1.3, i * 2.1, i * 0.7]]));
const tnt = () => merge([[-0.16, 0], [0.16, 0], [0, 0.27]].flatMap(([x, y]) => [[cyl(0.15, 0.15, 0.95, 8), '#d8261c', [x, y, 0], [PI / 2, 0, 0]], [cyl(0.155, 0.155, 0.12, 8), '#f3e2bd', [x, y, 0.2], [PI / 2, 0, 0]]]).concat([[cyl(0.025, 0.025, 0.4, 4), '#e8d9b0', [0, 0.35, 0.6], [0.9, 0, 0]], [ball(0.1, 0), '#ffd23c', [0, 0.52, 0.76]]]));
const devilMesh = () => merge(Array.from({ length: 11 }, (_, i) => [tor(0.35 + i * 0.17, 0.13 + i * 0.012, PI * 1.7, 12), ['#c98f55', '#e0b27a', '#a87040'][i % 3], [Math.sin(i) * 0.15, 0.25 + i * 0.45, Math.cos(i * 1.4) * 0.15], [PI / 2, 0, i * 1.1]]));
const MODELS = {
  carrot: () => merge(carrot()), carrots: () => merge([...carrot([-0.28, 0, 0], 0.25), ...carrot([0, 0.05, 0.1]), ...carrot([0.28, 0, 0], -0.25)]), horseshoe: shoe, tumbleweed: tumble, snake: () => merge(snakeParts()), dynamite: tnt,
  lasso: () => merge([0, 1, 2, 3].map((i) => [tor(0.45 - i * 0.03, 0.055), i % 2 ? '#d9b071' : '#b98a4a', [0, i * 0.08, 0], [PI / 2 + i * 0.05, 0, 0]])), star: () => merge([[starGeo(), '#ffd447', [0, 0, -0.07]], [ball(0.14, 0), '#fff2b0', [0, 0, 0.1]]], glow), goat: () => goatMesh(), devil: () => { const m = devilMesh(); m.scale.setScalar(0.22); return m; }, train: () => { const m = locoMesh('#2b2f36', '#d33a2c'); m.scale.setScalar(0.2); return m; },
};
const goatMesh = () => merge([[ball(0.55, 1), '#f4ead8', [0, 0.95, 0], [0, 0, 0], [0.8, 0.85, 1.35]], [box(0.36, 0.44, 0.5), '#f4ead8', [0, 1.45, 0.85]], [box(0.26, 0.2, 0.24), '#d8b8a0', [0, 1.33, 1.16]], [cone(0.1, 0.4, 5), '#d8c8a8', [0, 1.08, 1.0], [PI, 0, 0]], ...[-1, 1].flatMap((x) => [[tor(0.3, 0.09, PI * 1.2, 9), '#b98a3c', [x * 0.24, 1.7, 0.66], [0, PI / 2, 0]], [ball(0.08, 0), '#ff2414', [x * 0.17, 1.52, 1.1]], [box(0.16, 0.05, 0.08), '#160a12', [x * 0.15, 1.62, 1.11], [0, 0, x * 0.5]], [cyl(0.09, 0.07, 0.75, 5), '#e4d6bc', [x * 0.26, 0.36, 0.42]], [cyl(0.09, 0.07, 0.75, 5), '#e4d6bc', [x * 0.26, 0.36, -0.45]]])]);
export function createItemModel(id) { const m = once('i:' + id, MODELS[id] || MODELS.carrot), o = wrap(m); return o; }

export function createEntity(type) {
  if (type === E.SNAKE) { const o = wrap(once('snake', MODELS.snake)); o.animate = (e, dt) => { o.t = (o.t || 0) + (dt || 0); o.group.children[0].rotation.y = Math.sin(o.t * 5) * 0.25; }; return o; }
  if (type === E.TUMBLE) { const m = once('tumble', tumble), o = wrap(m); m.position.y = 0.75; o.animate = (e, dt) => { m.rotation.x += (dt || 0) * 14; }; return o; }
  if (type === E.SHOE) { const m = once('shoe', shoe), o = wrap(m); m.position.y = 0.9; m.rotation.order = 'YXZ'; m.rotation.x = PI / 2; o.animate = (e, dt) => { m.rotation.z += (dt || 0) * 18; }; return o; }
  if (type === E.TNT) { const m = once('tnt', tnt), o = wrap(m); m.position.y = 0.3; o.animate = (e, dt) => { if (e?.h > 0) m.rotation.x += (dt || 0) * 11; else { m.rotation.x = 0; m.scale.setScalar(1 + Math.max(0, Math.sin((e?.t || 0) * 26)) * 0.22); } }; return o; }
  if (type === E.GOAT) { const m = once('goat', goatMesh), o = wrap(m); m.scale.setScalar(1.35); o.animate = (e, dt) => { o.t = (o.t || 0) + (dt || 0); const k = Math.min(1, Math.abs(e?.vs || 0) / 20); m.position.y = Math.abs(Math.sin(o.t * 15)) * 0.45 * k; m.rotation.x = Math.sin(o.t * 15) * 0.3 * k + (e?.h > 0.1 ? -0.5 : 0.15 * k); }; return o; }
  const m = once('devil', devilMesh), o = wrap(m); o.animate = (e, dt) => { m.rotation.y += (dt || 0) * 11; }; return o;
}
export function createCrate() {
  const g = []; g.push([box(1.25, 1.25, 1.25), '#c98436']); for (const s of [-1, 1]) for (const t of [-1, 1]) g.push([box(0.2, 1.4, 0.2), '#7b4517', [s * 0.62, 0, t * 0.62]], [box(1.4, 0.2, 0.2), '#7b4517', [0, s * 0.62, t * 0.62]], [box(0.2, 0.2, 1.4), '#7b4517', [s * 0.62, t * 0.62, 0]]);
  for (let f = 0; f < 4; f++) { const a = (f * PI) / 2, at = (x, y) => [Math.cos(a) * x + Math.sin(a) * 0.65, y, -Math.sin(a) * x + Math.cos(a) * 0.65]; g.push([tor(0.2, 0.06, PI * 1.35, 10), '#ffe27a', at(0, 0.16), [0, a, -PI * 0.35]], [box(0.12, 0.22, 0.06), '#ffe27a', at(0, -0.12), [0, a, 0]], [box(0.13, 0.13, 0.06), '#ffe27a', at(0, -0.38), [0, a, 0]]); }
  return wrap(once('crate', () => merge(g)));
}
export function createBarrel() { return wrap(once('barrel', () => merge([[cyl(0.5, 0.42, 0.62, 12), '#d8402c', [0, 0.31, 0], [PI, 0, 0]], [cyl(0.5, 0.42, 0.62, 12), '#f4ead6', [0, 0.93, 0]], [cyl(0.52, 0.52, 0.1, 12), '#3a3a3e', [0, 0.62, 0]], [cyl(0.46, 0.46, 0.08, 12), '#3a3a3e', [0, 1.2, 0]], [cyl(0.46, 0.46, 0.08, 12), '#3a3a3e', [0, 0.08, 0]]]))); }
export function createCow() {
  const body = once('cow', () => merge([[ball(0.8, 1), '#7d4a28', [0, 1.35, 0], [0, 0, 0], [0.78, 0.82, 1.45]], [ball(0.45, 1), '#f2e8d8', [0.3, 1.5, -0.4], [0, 0, 0], [0.85, 0.9, 1.1]], [box(0.4, 0.45, 0.6), '#6b3d20', [0, 1.75, 1.35]], [box(0.34, 0.26, 0.26), '#e7c0a4', [0, 1.62, 1.7]], [cone(0.09, 0.95, 6), '#efe4c8', [0.6, 2.02, 1.3], [0, 0, -1.2]], [cone(0.09, 0.95, 6), '#efe4c8', [-0.6, 2.02, 1.3], [0, 0, 1.2]], [cyl(0.03, 0.04, 0.9, 4), '#3d2413', [0, 1.2, -1.2], [0.15, 0, 0]]]));
  const o = wrap(body), legs = [[0.35, 0.7], [-0.35, 0.7], [0.35, -0.75], [-0.35, -0.75]].map(([x, z]) => { const l = once('cowleg', () => merge([[cyl(0.13, 0.1, 0.95, 6), '#5d351b', [0, -0.45, 0]], [cyl(0.12, 0.13, 0.12, 6), '#1d1410', [0, -0.93, 0]]])); l.position.set(x, 1, z); o.group.add(l); return l; });
  o.animate = (p) => { const w = (p?.walk || 0) * 14; legs.forEach((l, i) => { l.rotation.x = Math.sin(w + (i === 0 || i === 3 ? 0 : PI)) * 0.45; }); body.position.y = Math.abs(Math.sin(w)) * 0.05; }; return o;
}
export function createBull() { // half again as big as a cow, twice as cross
  const o = createCow(), b = once('bull', () => merge([[ball(0.98, 1), '#2a1016', [0, 1.6, 0.35], [0, 0, 0], [0.95, 1, 1.15]], [box(0.6, 0.6, 0.7), '#1c0a10', [0, 1.75, 1.6]], [tor(0.16, 0.05), '#f5b81c', [0, 1.45, 2.0]], ...[-1, 1].flatMap((x) => [[cone(0.16, 1.4, 6), '#f3e2b8', [x * 0.85, 2.3, 1.5], [0.4, 0, -x * 0.9]], [ball(0.1, 0), '#ff3a14', [x * 0.22, 1.92, 1.95]]])])); o.group.add(b); return o;
}
export function createBall() { // hangs from a gallows; origin is the hinge
  const o = wrap(once('ball', () => merge([[ball(1.75, 1), '#241018', [0, -13.4, 0]], [tor(1.78, 0.16), '#d3201c', [0, -13.4, 0], [PI / 2, 0, 0]], ...Array.from({ length: 12 }, (_, i) => [tor(0.34, 0.1, PI * 2, 7), '#7a6a5c', [0, -0.6 - i, 0], [0, (i % 2) * PI / 2, 0], [0.8, 1.6, 1]]), ...Array.from({ length: 10 }, (_, i) => { const a = i * 2.4, y = 1 - (i / 9) * 2, q = Math.sqrt(Math.max(0, 1 - y * y)); return [ball(0.42, 0), '#f3e2b8', [Math.cos(a) * q * 1.75, -13.4 + y * 1.75, Math.sin(a) * q * 1.75]]; })]))); return o;
}
export function createVent() { return wrap(once('vent', () => merge([[tor(2.5, 0.28, PI * 2, 16), '#d3201c', [0, 0.1, 0], [PI / 2, 0, 0]], [cyl(2.4, 2.4, 0.08, 16), '#160a12', [0, 0.05, 0]], ...[-1.4, -0.5, 0.5, 1.4].map((x) => [box(0.2, 0.12, 4.2 - Math.abs(x)), '#f5b81c', [x, 0.14, 0]])]))); }
const wheels = (r, xs, zs, c = '#26262a') => zs.flatMap((z) => xs.flatMap((x) => [[cyl(r, r, 0.14, 12), c, [x, r, z], [0, 0, PI / 2]], [cyl(r * 0.35, r * 0.35, 0.2, 8), '#c0392b', [x, r, z], [0, 0, PI / 2]]]));
export function createCart() { return wrap(once('cart', () => merge([[box(1.5, 0.95, 2.1), '#6d6f76', [0, 0.95, 0]], [box(1.65, 0.14, 2.25), '#3d3f45', [0, 1.45, 0]], ...wheels(0.33, [-0.7, 0.7], [-0.65, 0.65]), ...[[-0.3, -0.5], [0.35, 0.1], [-0.2, 0.5], [0.2, -0.7]].map(([x, z], i) => [ball(0.42, 0), i % 2 ? '#ffc53a' : '#8a6a3a', [x, 1.6, z], [i, i * 2, 0]]), [ball(0.18, 1), '#fff1a8', [0, 1.05, 1.12]]]))); }
function locoMesh(main, trim) {
  return merge([[cyl(0.72, 0.72, 2.5, 14), main, [0, 1.65, 0.45], [PI / 2, 0, 0]], [cyl(0.78, 0.78, 0.16, 14), '#e0a93a', [0, 1.65, 1.7], [PI / 2, 0, 0]], [cyl(0.77, 0.77, 0.12, 14), '#e0a93a', [0, 1.65, 0.3], [PI / 2, 0, 0]], [cyl(0.42, 0.2, 0.95, 10), '#1c1d21', [0, 2.75, 1.25]], [cyl(0.26, 0.3, 0.5, 10), '#e0a93a', [0, 2.5, 0.35]], [ball(0.2, 1), '#fff3b0', [0, 2.35, 1.85]], [box(1.7, 0.22, 4), trim, [0, 0.95, 0]], [box(1.7, 1, 1.1), trim, [0, 1.55, -1.35]], [box(0.12, 1, 0.12), '#1c1d21', [0.78, 2.5, -0.85]], [box(0.12, 1, 0.12), '#1c1d21', [-0.78, 2.5, -0.85]], [box(0.12, 1, 0.12), '#1c1d21', [0.78, 2.5, -1.85]], [box(0.12, 1, 0.12), '#1c1d21', [-0.78, 2.5, -1.85]], [box(1.95, 0.14, 1.5), '#1c1d21', [0, 3.05, -1.35]], [cone(1, 0.9, 4), '#c0392b', [0, 0.45, 2.15], [PI / 2 - 0.5, PI / 4, 0], [1, 1, 0.55]], ...wheels(0.45, [-0.8, 0.8], [-1.3, -0.25, 0.8])]);
}
export function createLoco(look = 0) {
  const R = RIDERS[look] || RIDERS[0], m = locoMesh('#2b2f36', R.color), rider = merge([[box(0.5, 0.65, 0.35), R.shirt, [0, 2.35, -1.35]], [ball(0.22, 1), R.skin, [0, 2.86, -1.35]], [cyl(0.42, 0.42, 0.05, 12), R.hat, [0, 3.18, -1.35]], [cyl(0.2, 0.24, 0.26, 10), R.hat, [0, 3.32, -1.35]]]), o = wrap(m, rider); let t = 0;
  o.animate = (s, dt) => { t += dt || 0; o.group.children[0].position.y = Math.abs(Math.sin(t * 24)) * 0.07; }; return o;
}
export function createTrain(len = 42) {
  const loco = locoMesh('#23262c', '#8e2419'); loco.scale.setScalar(1.35); loco.position.z = -3.3; const o = wrap(loco), car = (i) => { const c = ['#8e2419', '#2f5d50', '#b07a2a', '#38465e'][i % 4]; return once('car' + (i % 4), () => merge([[box(2.4, 2.4, 6.2), c, [0, 2.2, 0]], [box(2.7, 0.2, 6.6), '#2a2422', [0, 3.5, 0]], ...[-2, 0, 2].flatMap((z) => [-1, 1].map((x) => [box(0.06, 0.8, 1.1), '#ffd98a', [x * 1.21, 2.6, z]])), ...wheels(0.5, [-1, 1], [-2, 2])])); };
  for (let i = 0, z = -10.4; z - 3.3 > -len; i++, z -= 7.2) { const c = car(i); c.position.z = z; o.group.add(c); } let t = 0; o.animate = (p, dt) => { t += dt || 0; o.group.position.y += Math.sin(t * 30) * 0.004; }; return o;
}
