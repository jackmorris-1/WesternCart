// Animals without a rider: the giant bull you leap onto and the wild goat you set loose. Same skeleton, stride and painted hide as everything people ride.
import * as THREE from 'three';
import { BONES, B } from './riderBuild.js';
import { MOUNTS, BEASTS, TITAN, WILD } from './mounts.js';
import { claim } from './riderForge.js';
import { inkSkin } from './hides.js';
import { gait, advance, createPose } from './gait.js';
export { TITAN, WILD };
const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const LEGS = [['fuL', 'fkL', 'ffL'], ['fuR', 'fkR', 'ffR'], ['huL', 'hsL', 'hkL', 'hfL'], ['huR', 'hsR', 'hkR', 'hfR']].map((l) => l.map((n) => B[n]));
const SIZE = { [TITAN]: 3.3, [WILD]: 0.95 }, HOOF = new THREE.Vector3(0, -0.17, 0.12), SEAT = { [TITAN]: [0, 0.68, -0.14], [WILD]: [0, 0.4, -0.1] }, port = new THREE.Vector4();
const blank = () => { const g = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['skinWeight', 4]]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * k), k)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(12), 4)); return g; };

export function createCreature(look) {
  const MV = MOUNTS[BEASTS[look].mount].move, S = SIZE[look], mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide }), paint = inkSkin(mat, false);
  const mesh = new THREE.SkinnedMesh(blank(), mat), group = new THREE.Group(); mesh.castShadow = mesh.receiveShadow = true; mesh.scale.setScalar(S); mesh.visible = false; let parts = null;
  mesh.onBeforeRender = (gl, _, cam) => { const e = cam.matrixWorld.elements, q = mesh.matrixWorld.elements, d = Math.hypot(e[12] - q[12], e[13] - q[13], e[14] - q[14]) * Math.tan((cam.fov || 60) * 0.00873) * (gl.domElement.height / gl.getCurrentViewport(port).w) / S, p = parts[d < 5.5 ? 0 : d < 17 ? 1 : 2]; mesh.geometry.setDrawRange(p[0], p[1]); };
  mesh.onBeforeShadow = () => { mesh.geometry.setDrawRange(parts[1][0], parts[1][1]); };
  const rest = [], bones = BONES.map(([n]) => { const b = new THREE.Bone(); b.name = n; b.rotation.order = 'YXZ'; return b; });
  BONES.forEach(([, par, x, y, z], i) => { const p = par ? BONES[B[par]] : null; rest.push([x - (p ? p[2] : 0), y - (p ? p[3] : 0), z - (p ? p[4] : 0)]); bones[i].position.set(...rest[i]); if (p) bones[B[par]].add(bones[i]); });
  mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.4, 0), 3.2); mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-1.5, -0.5, -2.3), new THREE.Vector3(1.5, 3.6, 2.5)); group.add(mesh);
  const drop = claim(look, (m) => { mesh.geometry = m.g; parts = m.parts; paint(m.tex); mesh.visible = true; });
  const pose = createPose(), P = new Float32Array(BONES.length * 3), add = (n, x, y = 0, z = 0) => { const k = (typeof n === 'string' ? B[n] : n) * 3; P[k] += x; P[k + 1] += y; P[k + 2] += z; }, hooves = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const m = { ph: Math.random(), t: Math.random() * 9, air: 0, sink: 0, vel: 0, steer: 0, call: 0 };
  return {
    group, mesh, bones, hooves, strikes: 0, scale: S,
    slam(v) { m.vel -= v; }, // something heavy lands on its back
    bellow(t = 1) { m.call = t; }, // throws its head up and roars
    // s = { speed, steer, air, butt } ; butt = head down, leading with the horns
    animate(s, dt) {
      dt = Math.min(dt, 0.1); m.t += dt; const t = m.t, sp = (s.speed || 0) / (S / 1.16), wG = sst(5, 11, sp), wT = sst(0.6, 3, sp) * (1 - wG), wI = 1 - wG - wT, was = m.ph, T = TAU;
      m.air = damp(m.air, s.air ? 1 : 0, 12, dt); m.steer = damp(m.steer, s.steer || 0, 7, dt); m.call = Math.max(0, m.call - dt); m.vel += (-m.sink * 160 - m.vel * 15) * dt; m.sink += m.vel * dt;
      m.ph = advance(m.ph, sp, dt * (MV.cadence || 1) * (1 - m.air * 0.6)); gait(m.ph, sp, { lead: 1, prev: was, out: pose }); P.fill(0); this.strikes = m.air < 0.5 ? pose.strike : 0;
      const up = 1 - m.air, S1 = Math.sin(T * m.ph + 0.6), S2 = Math.sin(T * m.ph - 0.9), run = wG * up, roar = Math.sin(clamp(m.call, 0, 1) * Math.PI);
      for (let i = 0; i < 4; i++) { const L = LEGS[i], g = pose.legs[i], tuck = i < 2 ? [-1.1, 1.6, 0.8] : [0.5, 0.5, -0.1, 0.6]; for (let k = 0; k < L.length; k++) P[L[k] * 3] = lerp(g.a[k], tuck[k], m.air); P[L[0] * 3 + 2] = g.z; const b = L[0]; bones[b].position.set(rest[b][0], rest[b][1] + g.dy * up, rest[b][2] + g.dz * up); }
      const y = pose.body.lift + (MV.bound || 0) * run * Math.max(0, S1) + m.sink, pitch = pose.body.pitch + (MV.rock || 0) * run * S2 - m.air * 0.12, roll = pose.body.roll - m.steer * 0.12;
      add('hips', pose.hips.x, pose.hips.y, pose.hips.z); add('chest', pose.chest.x, pose.chest.y - m.steer * 0.1, pose.chest.z); add('spine', 0);
      add('neck1', pose.neck[0] + (MV.neck || 0) + wG * 0.2 + (s.butt || 0) * 0.45 + (MV.nod || 0) * S2 * (wG + wT * 0.6) - roar * 0.75, -m.steer * 0.22); add('neck2', pose.neck[1] + (MV.neck2 || 0) + (s.butt || 0) * 0.3 - roar * 0.3, -m.steer * 0.18, Math.sin(t * 2.1) * 0.05); add('head', pose.head + (MV.head || 0) - (s.butt || 0) * 0.1 - (MV.nod || 0) * 0.6 * S2 * wG - roar * 0.25, Math.sin(t * 1.7) * 0.07, Math.sin(t * 2.6) * 0.06); add('jaw', 0.08 + 0.1 * Math.max(0, S1) * wG + roar * 0.6);
      if (wI > 0.01) add('neck1', Math.sin(t * 1.1) * 0.08 * wI, Math.sin(t * 0.7) * 0.2 * wI);
      for (let k = 0; k < 5; k++) add(B.tail1 + k, (k < 3 ? pose.tail[k] * [0.75, 0.4, 0.3][k] : 0) + Math.sin(t * 9 - k * 0.9) * 0.07, Math.sin(t * 5.3 - k * 0.8) * 0.16);
      for (let i = 0; i < BONES.length; i++) bones[i].rotation.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      bones[1].position.set(rest[1][0] - Math.sin(roll) * 0.8, rest[1][1] + y, rest[1][2] + pose.body.surge); bones[1].rotation.set(pitch, pose.body.yaw, roll);
      group.updateWorldMatrix(true, false); mesh.updateMatrixWorld(true); for (let i = 0; i < 4; i++) { const L = LEGS[i]; hooves[i].copy(HOOF).applyMatrix4(bones[L[L.length - 1]].matrixWorld); }
    },
    saddle(v) { return v.set(...SEAT[look]).applyMatrix4(bones[B.body].matrixWorld); }, // where somebody would sit
    at(v, bone, x, y, z) { return v.set(x, y, z).applyMatrix4(bones[B[bone]].matrixWorld); },
    dispose() { drop(); mat.dispose(); mesh.skeleton.dispose(); group.removeFromParent(); },
  };
}

// The same animal standing still and small, for the prize in your hand. One body shared by every copy, filled in as soon as it has been built.
const still = new Map();
export function creatureModel(look, size) {
  let s = still.get(look);
  if (!s) { const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), paint = inkSkin(mat, false); s = { mat, g: null, wait: [] }; still.set(look, s); claim(look, (m) => { const g = (s.g = new THREE.BufferGeometry()); for (const k in m.g.attributes) if (k !== 'skinIndex' && k !== 'skinWeight') g.setAttribute(k, m.g.attributes[k]); g.setIndex(m.g.index); g.setDrawRange(...m.parts[2]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.4, 0), 2.6); paint(m.tex); for (const q of s.wait.splice(0)) { q.geometry = g; q.visible = true; } }); }
  const q = new THREE.Mesh(s.g || blank(), s.mat); q.castShadow = true; q.scale.setScalar(size); if (!s.g) { q.visible = false; s.wait.push(q); } return q;
}
