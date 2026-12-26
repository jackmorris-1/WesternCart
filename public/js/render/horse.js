// Horse + rider: one skinned mesh (a single draw call), sculpted (sculpt.js), dressed (people.js), painted by brush (hides.js, peoplePaint.js) and animated in code. Cloaks are in cloth.js.
//
// SKELETON (stable; gait.js relies on it). Bind pose = standing square, metres before SCALE, faces +Z, left = +X.
//   All bone axes are world-aligned in the bind pose. rotation.x > 0 swings a leg BACK / tips spine, neck, rider FORWARD-DOWN.
//   lean > pivot(y1.15) > body(1.28) > hips(1.36,-.36) , chest(1.34,+.34), seat(rider)
//   fore leg : fu elbow/shoulder (y1.18 z.58) -.57m- fk knee (.61 .55) -.44m- ff fetlock (.17 .54) -.17m- toe
//   hind leg : hu hip (1.28 -.62) -.41m- hs stifle (.88 -.52) -.46m- hk hock (.57 -.86) -.40m- hf fetlock (.17 -.80) -.17m- toe
//   neck1 > neck2 > head > jaw, mane1/mane2, tail1..tail5. Suffix L/R on limbs. Rider: seat spine ribs rhead, au al ah (arm), lu ll (leg), scarf scarf2.
import * as THREE from 'three';
import { RIDERS } from '../shared/riders.js';
import { ITEMS } from '../shared/items.js';
import { createItemModel, createGatling, createPods } from './props.js';
import { createStunts } from './stunts.js';
import { pickStunt } from '../shared/stunts.js';
import { createArm, SPAN, HIT_AT } from './arms.js';
import { MOUNTS } from './mounts.js';
import { BONES, B } from './riderBuild.js';
import { claim } from './riderForge.js';
import { inkSkin } from './hides.js';
import { Cloak } from './cloth.js';
import { createSlide } from './slide.js';
import { gait, advance, createPose, chooseLead } from './gait.js';

const TAU = Math.PI * 2, SCALE = 1.16;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

const NB = BONES.length;
const HOOF = new THREE.Vector3(0, -0.17, 0.06), port = new THREE.Vector4(), BARE = new THREE.BufferGeometry(); BARE.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); BARE.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(12), 4)); BARE.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(12), 4));

// ---------- motion ----------
const LEGS = [['fuL', 'fkL', 'ffL'], ['fuR', 'fkR', 'ffR'], ['huL', 'hsL', 'hkL', 'hfL'], ['huR', 'hsR', 'hkR', 'hfR']].map((l) => l.map((n) => B[n]));
const GALLOP = [0.42, 0.56, 0, 0.12], TROT = [0.5, 0, 0, 0.5]; // hoof-strike times: fore L, fore R, hind L, hind R
const tmp = [0, 0, 0, 0], tmp2 = [0, 0, 0, 0], wmat = new THREE.Matrix4();
const starA = new THREE.Color(), BLACK = new THREE.Color(0, 0, 0);

export function createHorse(look = 0) {
  look = ((look % RIDERS.length) + RIDERS.length) % RIDERS.length; const MV = MOUNTS[RIDERS[look].mount].move;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide }), paint = inkSkin(mat, look === 8);
  const mesh = new THREE.SkinnedMesh(BARE, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.scale.setScalar(SCALE); mesh.visible = false; let parts = null;
  mesh.onBeforeRender = (gl, _, cam) => { const e = cam.matrixWorld.elements, q = mesh.matrixWorld.elements, d = Math.hypot(e[12] - q[12], e[13] - q[13], e[14] - q[14]) * Math.tan((cam.fov || 60) * 0.00873) * (gl.domElement.height / gl.getCurrentViewport(port).w), p = parts[d < 5.5 ? 0 : d < 17 ? 1 : 2]; mesh.geometry.setDrawRange(p[0], p[1]); }; // how big it looks decides how much of it we draw
  mesh.onBeforeShadow = () => { mesh.geometry.setDrawRange(parts[1][0], parts[1][1]); };
  const bones = BONES.map(([n]) => { const b = new THREE.Bone(); b.name = n; b.rotation.order = 'YXZ'; return b; }), rest = [];
  BONES.forEach(([, par, x, y, z], i) => { const p = par ? BONES[B[par]] : null; rest.push([x - (p ? p[2] : 0), y - (p ? p[3] : 0), z - (p ? p[4] : 0)]); bones[i].position.set(...rest[i]); if (p) bones[B[par]].add(bones[i]); });
  mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.3, 0), 3.2); mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-2.5, -1, -3), new THREE.Vector3(2.5, 4.4, 3));
  const group = new THREE.Group(); group.add(mesh); const cloak = new Cloak(look); mesh.add(cloak.group);
  const drop = claim(look, (m) => { mesh.geometry = m.g; parts = m.parts; paint(m.tex); mesh.visible = true; }); // at once if it's built, a moment later if a worker is still on it
  const M = new THREE.Matrix4(), Mi = new THREE.Matrix4(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
  // lasso loop spun overhead
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.028, 5, 22), new THREE.MeshStandardMaterial({ color: '#e2b872', roughness: 0.9, emissive: '#5a3a12' })); loop.rotation.x = Math.PI / 2; loop.visible = false; group.add(loop);
  const arm = createArm(look), grip = new THREE.Vector3(); group.add(arm.group, arm.smear);
  const trail = new THREE.Group(); trail.position.set(0, 0.75, -2.35); group.add(trail); let trailId = null;
  // What the rider is holding (guns), and the rockets strapped on by the Rocket Saddle. Made the first time they're needed.
  const guns = {}; let gun = null, pods = null; const hold = (id) => { if (!guns[id]) { const o = id === 'gatling' ? createGatling() : { group: createItemModel(id) }; o.group = o.group.group || o.group; group.add(o.group); guns[id] = o; } for (const k in guns) guns[k].group.visible = k === id; return (gun = guns[id]); };

  const P = new Float32Array(NB * 3); // euler per bone for this frame
  const set = (b, x, y, z, w = 1) => { const k = (typeof b === 'string' ? B[b] : b) * 3; P[k] += (x - P[k]) * w; P[k + 1] += (y - P[k + 1]) * w; P[k + 2] += (z - P[k + 2]) * w; };
  const add = (b, x, y = 0, z = 0) => { const k = (typeof b === 'string' ? B[b] : b) * 3; P[k] += x; P[k + 1] += y; P[k + 2] += z; };
  const keep = [1, 1, 1, 1], leg = (i, w, z, ...a) => { const L = LEGS[i]; keep[i] *= 1 - w; for (let k = 0; k < L.length; k++) set(L[k], a[k] || 0, 0, k ? 0 : z, w); };

  const pose = createPose();
  const m = { ph: Math.random(), lead: 1, want: 1, air: 0, slide: 0, side: 1, spin: 0, stumb: 0, trick: 0, trickT: 0, boost: 0, rear: 0, win: 0, lasso: 0, roped: 0, lean: 0, idle: 1, star: 0, land: 0, wasAir: 0, tx: 0, tz: 0, t: Math.random() * 10, spd: 0, yaw: 0, lean2: 0, ear: 0, skid: 0 };
  const hooves = [0, 1, 2, 3].map(() => new THREE.Vector3()), hand = new THREE.Vector3();

  const stunts = createStunts(bones, B, rest);
  const slide = createSlide({ bones, B, rest, P, set, add, LEGS, mount: RIDERS[look].mount, move: MV, look, kit: RIDERS[look].kit });
  const api = {
    stunt(i, secs) { m.told = 3; stunts.start(i, secs); }, // 3 = frames to ignore the trick counter for, so one trick isn't started twice
    group, mesh, hooves, hand, strikes: 0, material: mat, look,
    setTrailItem(id) { if (typeof id === 'number') id = ITEMS[id]?.id || null; if (id === trailId) return; trailId = id; trail.clear(); if (id) { const it = createItemModel(id === 'carrots' ? 'carrot' : id); it.scale.setScalar(1.15); trail.add(it); } },
    act(kind, face) { m.act = { kind, f: face, t: 0 }; }, // 'sixshooter' | 'shotgun' aim and fire, 'toss' throws; face -1 = backwards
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
      P.fill(0);

      // --- base gait: legs, spine, neck and tail all come from gait.js ---
      const wG = sst(7, 14, sp), wT = sst(0.6, 3, sp) * (1 - wG), wI = 1 - wG - wT, was = m.ph;
      if (dt > 0) ({ lead: m.lead, want: m.want } = chooseLead(m.lead, m.want, steer, dt));
      const ph = (m.ph = advance(m.ph, sp, dt * (1 - m.air * 0.6) * (MV?.cadence || 1))), c = (o) => Math.cos(TAU * (ph - o)); gait(ph, sp, { lead: m.lead, prev: was, out: pose }); keep.fill(1);
      for (let i = 0; i < 4; i++) { const L = LEGS[i], g = pose.legs[i]; for (let k = 0; k < L.length; k++) P[L[k] * 3] = g.a[k]; P[L[0] * 3 + 2] = g.z; }
      api.strikes = m.air < 0.5 && m.spin < 0.5 && m.rear < 0.5 ? pose.strike : 0;
      let y = pose.body.lift, pitch = pose.body.pitch, roll = pose.body.roll, yaw = pose.body.yaw, z = pose.body.surge;
      add('hips', pose.hips.x, pose.hips.y, pose.hips.z); add('chest', pose.chest.x, pose.chest.y, pose.chest.z);
      add('neck1', pose.neck[0] + wG * 0.3 + m.boost * 0.1 - m.surge * 0.2 + 0.03 * Math.sin(t * 1.3) * wI); add('neck2', pose.neck[1] + wG * 0.16 + m.boost * 0.06); add('head', pose.head - wG * 0.4 - m.boost * 0.12 + wI * 0.05 * Math.sin(t * 0.9));
      add('neck2', 0, wI * Math.sin(t * 0.6) * 0.16 - steer * 0.12 * (1 - m.slide)); add('head', 0, -steer * 0.14);
      // hair in the wind
      const wind = clamp(sp / 36, 0, 1.5), fl = Math.sin(t * 17), fl2 = Math.sin(t * 21 + 1.3);
      add('mane1', wind * 0.75 + fl * 0.13 * wind, 0, fl2 * 0.1 * wind); add('mane2', wind * 0.85 + fl2 * 0.17 * wind, 0, fl * 0.12 * wind);
      for (let k = 0; k < 3; k++) add(B.tail1 + k, pose.tail[k] * [0.75, 0.4, 0.3][k] + Math.sin(t * 13 - k * 0.9) * 0.05 * wind, pose.tailSide[k] * 1.5 + Math.sin(t * 6.3 - k * 0.8) * 0.13 * wind - m.lean * 0.1 + wI * Math.sin(t * 1.7 - k * 0.6) * 0.16);
      for (const [q, l] of [['tail4', 1], ['tail5', 2]]) add(q, wind * 0.04 + 0.13 * Math.sin(TAU * ph - 1.2 - l * 0.8) * wG + Math.sin(t * 13 - 2.7 - l) * 0.08 * wind, Math.sin(t * 7.3 - 2 - l) * 0.17 * wind + wI * Math.sin(t * 1.7 - 2 - l * 0.6) * 0.15);
      // stand: rest a hind leg, breathe
      if (wI > 0.01) { set('huL', -0.12, 0, 0, wI); set('hsL', 0.32, 0, 0, wI); set('hkL', -0.28, 0, 0, wI); set('hfL', 0.45, 0, 0, wI); y += Math.sin(t * 2) * 0.006 * wI; }

      // --- each mount carries itself differently: a deer bounds, a moose lollops, a bull charges head down, a wolf lopes low ---
      if (MV) { const up = 1 - m.air, S1 = Math.sin(TAU * ph + 0.6), S2 = Math.sin(TAU * ph - 0.9), run = wG * up; y += (MV.bound || 0) * run * Math.max(0, S1); pitch += (MV.rock || 0) * run * S2 - (MV.leap || 0) * m.air; roll += (MV.waddle || 0) * (wG + wT) * up * Math.sin(TAU * ph * 0.5);
        add('neck1', (MV.neck || 0) * (1 - 0.35 * m.air) + (MV.nod || 0) * S2 * (wG + wT * 0.6)); add('neck2', MV.neck2 || 0); add('head', (MV.head || 0) - (MV.nod || 0) * 0.6 * S2 * wG);
        if (wI > 0.01) { add('neck1', (Math.max(0, Math.sin(t * 0.7)) * 0.16 + (MV.rest || 0)) * wI, Math.sin(t * 0.9) * 0.22 * wI); add('head', 0, Math.sin(t * 1.1 + 1) * 0.16 * wI); }
        if (MV.paw && wI > 0.01) { const p = Math.max(0, Math.sin(t * 1.1)), k = Math.sin(t * 7) * p; leg(1, wI * sst(0, 0.3, p), -0.05, -0.35 + k * 0.45, 0.75 - k * 0.3, 0.35); add('neck1', 0.2 * p * wI); } } // pawing the dirt
      // --- rider base ---
      const crouch = wG * lerp(0.3, 0.4, sst(20, 42, sp)) + m.boost * 0.14;
      let ry = wG * 0.17 + pose.rider.lift; // standing in the stirrups, hat well clear of the horse
      add('seat', wG * 0.08 + pose.rider.pitch, 0, pose.rider.roll); add('spine', crouch * 0.75 - m.surge * 0.4); add('ribs', crouch * 0.4); add('rhead', -crouch * 1.05);
      for (const [q, x] of [['L', 1], ['R', -1]]) { add('au' + q, -0.12 * wG + pose.rider.arms, 0, x * 0.16 * wG); add('al' + q, 0.12 * wG + pose.rider.elbows, x * 0.1 * wG); add('lu' + q, -wG * 0.04); add('ll' + q, wG * 0.22, 0, x * 0.05); }
      add('scarf', wind * 0.75 + fl * 0.18 * wind, fl2 * 0.2 * wind, 0); add('scarf2', fl2 * 0.35 * wind + 0.1, fl * 0.3 * wind, 0);

      // --- steering lean ---
      roll += m.lean * 0.3 * wG * (1 - m.slide); add('spine', 0, -m.lean * 0.1, m.lean * 0.26 * (1 - m.slide)); add('ribs', 0, 0, m.lean * 0.12 * (1 - m.slide)); add('rhead', 0, -m.lean * 0.3, -m.lean * 0.22); add('seat', 0, 0, -m.lean * 0.04);
      add(m.lean > 0 ? 'luR' : 'luL', 0, 0, -m.lean * 0.3 * wG); // inside knee drops into the bend
      // --- heels in: arms and reins snap forward, legs flare out and clap back ---
      if ((s.hopT || 0) > (m.hopWas || 0) + 0.1) m.whip = 1; m.hopWas = s.hopT || 0; m.whip = Math.max(0, (m.whip || 0) - dt * 2.6);
      if (m.whip > 0) { const u = 1 - m.whip, out = Math.sin(clamp(u / 0.4, 0, 1) * Math.PI), w = Math.sin(u * Math.PI); for (const [q, x] of [['L', 1], ['R', -1]]) { add('lu' + q, -0.25 * out, 0, x * 0.75 * out); add('ll' + q, 0.5 * out, 0, 0); } set('auR', -1.3, 0, -1.5, out); add('auL', -0.6 * w); add('spine', 0.35 * w); ry += 0.14 * out; pitch -= 0.1 * out; add('neck1', 0.2 * w); }
      // --- side kick: everybody has their own, see arms.js. Ruby's is the plain one: lean away, boot straight out ---
      { let ext = 0; const u = (0.8 - (s.jabT || 0)) / SPAN, d = s.jabS > 0 ? 'R' : 'L', x = s.jabS > 0 ? -1 : 1; m.jab = s.jabT > 0 && u < 1 ? u : -1; m.jabX = x;
        if (m.jab >= 0 && arm.kind !== 'boot') { ry += arm.pose(u, x, set, add, s.aim); roll += x * 0.07 * sst(0, 0.08, u) * (1 - sst(0.3, 0.9, u)); } else if (m.jab >= 0) { // knee to the chest, a snap straight out that overshoots, then a long follow-through
          const cock = sst(-0.02, 0.08, u) * (1 - sst(HIT_AT * 0.5, HIT_AT, u)), out = sst(HIT_AT * 0.5, HIT_AT, u) * (1 - sst(0.6, 1, u)), w = Math.max(cock, out), over = 1 + 0.22 * Math.sin(clamp((u - HIT_AT) / 0.3, 0, 1) * Math.PI); ext = out;
          set('lu' + d, lerp(-1.5, -0.35, out), 0, x * lerp(0.35, 1.5 * over, out), w); set('ll' + d, lerp(1.5, -0.62, out), 0, 0, w); add('seat', 0, x * 0.3 * out, -x * 0.5 * out); add('spine', 0.1 * out, -x * 0.35 * out, -x * 0.62 * out); set('rhead', 0, x * 0.5, x * 0.35, out); const o = d === 'R' ? 'L' : 'R'; set('au' + o, -0.7, 0, -x * 2.1, out); set('al' + o, -0.3, 0, 0, out); ry += 0.16 * out; roll += x * 0.12 * out; }
        for (const q of ['L', 'R']) { const k = q === d ? 1 + ext * 0.75 : 1, f = q === d ? 1 + ext * 0.5 : 1; bones[B['lu' + q]].scale.set(1 + (f - 1) * 0.4, k, 1 + (f - 1) * 0.4); bones[B['ll' + q]].scale.setScalar(f); } }

      // --- the drift, and the pop out of it: slide.js ---
      ({ y, pitch, roll, yaw, z, ry } = slide.pose(s, dt, m, { y, pitch, roll, yaw, z, ry })); if (m.slide > 0.01) api.strikes = slide.st.strikes;

      // --- airborne: stretch on take-off, tuck at the top, reach for the ground ---
      if (m.air > 0.01) {
        if (s.air > 0.03) { const T = (m.flight = damp(!(m.flight > s.air + 0.02) || s.air < 0.06 ? s.air + (s.left || 0) : m.flight, s.air + (s.left || 0), 10, dt)); m.airA = s.air * (s.left === undefined ? 1 : lerp(1, 0.95 / T, sst(0.5, 0.7, T))); } // big jumps: the whole pose is spread over the flight, however long. Little hops run on their own clock
        const w = m.air, a = m.airA || 0.3, tk = sst(0.06, 0.26, a) * (1 - 0.65 * sst(0.55, 0.95, a));
        for (const i of [0, 1]) leg(i, w, 0, lerp(-0.7, -1.3, tk), lerp(0.5, 1.95, tk) - i * 0.18, lerp(0.2, 1.2, tk));
        for (const i of [2, 3]) leg(i, w, 0, lerp(0.75, 0.2, tk) + (i - 2) * 0.12, lerp(0, 0.95, tk), lerp(0.25, -0.4, tk), 0.8);
        pitch = lerp(pitch, lerp(-0.3, 0.16, sst(0.1, 0.85, a)), w); y = lerp(y, 0.03, w); set('hips', 0.06, 0, 0, w * 0.8); set('neck1', 0.3, 0, 0, w * 0.6); set('head', -0.36, 0, 0, w * 0.6); add('tail1', 0.35 * w); add('mane1', -0.3 * w); add('mane2', -0.35 * w);
        ry = lerp(ry, 0.15, w); set('spine', 0.42, 0, 0, w * 0.7); set('ribs', 0.32, 0, 0, w * 0.6);
      }
      { const n = inAir ? s.trick || 0 : 0; if (n > (m.trickN || 0) && !(m.told > 0) && !stunts.on) stunts.start(pickStunt(0.5, n + (m.trickNo = (m.trickNo || 0) + 1), look), 0.5); m.trickN = n; m.told = Math.max(0, (m.told || 0) - 1); }
      if (m.trick > 0.01) { // the horse holds steady and kicks its heels out; the rider does the showing off (stunts.js)
        const w = m.trick * (1 - sst(0.68, 0.95, m.airA || 0)), kick = Math.sin(clamp(m.trickT / 0.5, 0, 1) * Math.PI); pitch += kick * 0.1; for (const i of [2, 3]) leg(i, w * kick, (i === 2 ? 1 : -1) * 0.14, 1.2, -0.1, 0.4, 0.4); for (const i of [0, 1]) leg(i, w, (i ? -1 : 1) * 0.08, -1.25, 1.9, 1.3);
      }
      if (m.land > 0) { const q = Math.sin(m.land * Math.PI) * (1 - m.air); y -= q * 0.17; pitch += q * 0.09; add('spine', q * 0.35); add('neck1', q * 0.22); ry -= q * 0.05; }

      // --- stumble: knees buckle, nose dips, rider pitched forward ---
      if (m.stumb > 0.01) { const w = m.stumb, q = Math.sin(t * 24); pitch = lerp(pitch, 0.36 + q * 0.07, w); y = lerp(y, -0.26, w); roll += q * 0.1 * w; leg(0, w, 0.12, 0.25 + q * 0.2, 1.35, 0.9); leg(1, w, -0.12, -0.75 - q * 0.3, 0.5, 0.2); add('neck1', 0.35 * w); add('head', -0.45 * w); set('spine', 0.75, 0, 0, w); set('ribs', 0.5, 0, q * 0.1, w); set('rhead', -0.7, 0, 0, w); set('auR', -1.6, 0, -1.0 + q * 0.3, w); }
      if (m.roped > 0.01) { const w = m.roped, q = Math.sin(t * 19); add('neck1', -0.45 * w); add('head', 0.25 * w, q * 0.14 * w); pitch -= 0.1 * w; add('spine', -0.5 * w); add('ribs', -0.3 * w); set('auL', -1.5, 0, 0.9 + q * 0.3, w); set('auR', -1.5, 0, -0.9 + q * 0.3, w); z -= 0.12 * w; }
      if (m.lasso > 0.01) { const w = m.lasso, a = t * 11; set('auR', -0.4 + Math.sin(a) * 0.22, 0, -2.5 + Math.cos(a) * 0.22, w); set('alR', -0.45 + Math.cos(a) * 0.25, 0, -0.25, w); add('spine', -0.18 * w); }
      // --- guns and throws, ahead or over the shoulder. Backwards = twist right round in the saddle ---
      { const g = s.gatT > 0 && !s.down; if (g) m.gatF = s.gatF < 0 ? -1 : 1; m.gat = damp(m.gat || 0, g ? 1 : 0, g ? 24 : 9, dt); const A = m.act; if (A) { A.t += dt; if (A.t > 0.5 || s.down) m.act = null; } const shot = A && A.kind !== 'toss' ? sst(-0.05, 0.04, A.t) * (1 - sst(0.34, 0.5, A.t)) : 0;
        const w = m.jab >= 0 || s.down ? 0 : Math.max(m.gat, shot), f = m.gat > shot ? m.gatF : A?.f || 1; m.aimW = w; m.aimF = f; if (w > 0.02) hold(m.gat > shot ? 'gatling' : A.kind); else if (gun) { gun.group.visible = false; gun = null; }
        const q = m.gat > shot ? Math.sin(t * 74) * 0.07 : 0, kick = shot && A ? Math.exp(-A.t * 9) * 0.6 : 0;
        if (w > 0.02 && f > 0) { set('spine', 0.16, 0.25, 0, w); set('ribs', 0.08, 0.2, 0, w); set('rhead', -0.15, -0.35, 0, w); set('auR', -1.25 - kick + q, 0, 0, w); set('alR', 0.95, 0, 0, w); set('auL', -1.05 - kick + q, -0.5, 0, w); set('alL', 0.3, -0.5, 0, w); }
        else if (w > 0.02) { set('seat', 0, -0.35, 0, w); set('spine', -0.05, -0.65, 0, w); set('ribs', -0.05, -0.65, 0, w); set('rhead', 0, -0.95, 0, w); set('auR', 0, 0, -1.5 - kick - q, w); set('alR', 0.65, -0.65, 0, w); set('auL', -1.2 + q, -0.6, 0, w); set('alL', 0.2, -0.5, 0, w); ry += 0.1 * w; }
        if (A && A.kind === 'toss' && m.jab < 0 && !s.down) { const u = A.t / 0.45, k = sst(-0.05, 0.12, u) * (1 - sst(0.65, 1, u)), a = sst(0.1, 0.45, u); if (A.f > 0) { set('auR', lerp(-3.5, -0.9, a), 0, -0.15, k); set('alR', lerp(-0.6, 0.7, a), 0, 0, k); add('spine', lerp(-0.25, 0.3, a) * k); } else { set('auR', lerp(-1.1, -3.9, a), 0, -0.3, k); set('alR', lerp(-0.3, 0.7, a), 0, 0, k); add('spine', lerp(0.2, -0.3, a) * k, -0.55 * k); set('rhead', 0, -0.9, 0, k); } }
      }

      // --- start-line rear, and victory rear ---
      const rearW = Math.max(m.rear, m.win * sst(0.35, 0.8, Math.sin(t * 1.5)) * (1 - sst(3, 9, sp)));
      if (rearW > 0.01) { const w = rearW, q = Math.sin(t * 13); pitch = lerp(pitch, -0.92 + Math.sin(t * 5) * 0.06, w); y += 0.05 * w; z -= 0.12 * w; leg(0, w, 0.1, -1.0 + q * 0.4, 1.5 - q * 0.35, 0.8); leg(1, w, -0.1, -1.0 - q * 0.4, 1.5 + q * 0.35, 0.8); for (const i of [2, 3]) leg(i, w, (i === 2 ? 1 : -1) * 0.1, 0.42 + (i - 2) * 0.18, 0.5, -0.12, 0.1); set('hips', 0.18, 0, 0, w); set('neck1', 0.25, 0, 0, w); set('head', 0.35 + q * 0.08, 0, 0, w); set('spine', 0.55, 0, 0, w); set('ribs', 0.2, 0, 0, w); }
      if (m.win > 0.01) { const w = m.win * (1 - m.slide), q = Math.sin(t * 7); set('auR', -0.3, 0, -2.55 + q * 0.28, w); set('alR', -0.3, 0, q * 0.3, w); set('spine', 0.02, 0, 0, w * 0.75); set('ribs', -0.12, 0, 0, w * 0.75); set('rhead', -0.12, 0, 0, w * 0.6); }

      // --- wipe-outs ---
      let flip = 0, fy = 0;
      if (spinK === 1 || spinK === 2) {
        const D = spinK === 2 ? 0.95 : 0.6, u = clamp(1 - s.spinT / D, 0, 1), e = 1 - (1 - u) ** 2.2, w = m.spin * (1 - sst(0.8, 1, u)), f = t * 26;
        void e;
        if (spinK === 2) { flip = (sst(0, 0.18, u) * (1 - sst(0.25, 0.5, u)) * -0.55 + sst(0.3, 0.5, u) * (1 - sst(0.6, 0.95, u)) * 0.5); roll += Math.sin(u * 7) * 0.16 * w; fy = Math.sin(clamp(u / 0.6, 0, 1) * Math.PI) * 0.35; } else { roll += Math.sin(u * 14) * 0.32 * w; pitch = lerp(pitch, 0.1, w); y = lerp(y, -0.32 * Math.sin(Math.min(1, u * 1.3) * Math.PI), w); }
        for (let i = 0; i < 4; i++) { const q = Math.sin(f + i * 1.7), sx = i % 2 ? -1 : 1; if (i < 2) leg(i, w, sx * 0.5, -0.75 + q * 0.5, 0.75 - q * 0.6, 0.3); else leg(i, w, sx * 0.45, (spinK === 2 ? 0.4 : -0.3) + q * 0.5, 0.6 + q * 0.3, -0.4, 0.4); }
        set('neck1', -0.35 + Math.sin(f * 0.6) * 0.2, 0, 0, w); set('head', 0.1, Math.sin(f * 0.5) * 0.35, 0, w); set('spine', -0.25, 0, Math.sin(f * 0.7) * 0.4, w); set('ribs', -0.1, 0, Math.sin(f * 0.7 + 1) * 0.3, w); set('auL', -0.6 + Math.sin(f) * 0.4, 0, 2.2, w); set('auR', -0.6 + Math.cos(f) * 0.4, 0, -2.2, w); set('luL', 0, 0, 0.5, w); set('luR', 0, 0, -0.5, w); ry = lerp(ry, 0.16, w);
      }

      // --- just been hit: rider folds away from the blow with both arms up, the animal's head whips round. s.hurt = -1..1, see fling in stage.js ---
      if (s.hurt) { const q = s.hurt, w = Math.min(1, Math.abs(q)); set('spine', -0.15, 0, q * 0.85, w); set('ribs', -0.1, 0, q * 0.45, w); set('rhead', 0.2, 0, -q * 0.6, w); set('auL', -0.5, 0, 2.5, w); set('auR', -0.5, 0, -2.5, w); add('neck1', -0.25 * w, 0, q * 0.35); add('head', -0.2 * w, -q * 0.5); }

      // --- write the skeleton ---
      for (let i = 0; i < NB; i++) bones[i].rotation.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      for (let i = 0; i < 4; i++) { const b0 = LEGS[i][0], g = pose.legs[i]; bones[b0].position.set(rest[b0][0], rest[b0][1] + g.dy * keep[i], rest[b0][2] + g.dz * keep[i]); } // shoulder blade and hip glide
      // Cartoon stretch: long and low on a boost, squashed flat on a landing.
      m.st = damp(m.st || 0, m.boost * 0.13 - m.land * 0.2 + (m.air > 0.5 ? 0.05 : 0), 14, dt); mesh.scale.set(SCALE * (1 - m.st * 0.45), SCALE * (1 - m.st * 0.55), SCALE * (1 + m.st));
      const lean = bones[0], piv = bones[1]; lean.rotation.set(0, yaw, 0); lean.position.set(0, 0, 0);
      // rolling about the ground point would sink the inside hooves, so lift a touch
      piv.position.set(rest[1][0] - Math.sin(roll) * 1.15 * 0.75, rest[1][1] * lerp(1, Math.cos(roll), 0.9) + y + fy + Math.abs(roll) * 0.04 + Math.max(0, -pitch - 0.3) * 0.62, rest[1][2] + z);
      piv.rotation.set(pitch + flip, 0, roll);
      bones[B.seat].position.set(rest[B.seat][0], rest[B.seat][1] + ry, rest[B.seat][2]);
      slide.plant(m, dt, roll, yaw);
      if (s.down || s.spinT > 0 || s.trainT > 0 || m.jab >= 0) stunts.stop(); stunts.pose(dt, !inAir, s.left);
      // THE FALL. Worked out in the horse's space, not the saddle's, so the gallop can't swing the rider about on the end of the rope.
      // Off: slips over the tail, no somersault. The horse never notices and keeps cantering. The rider skips along on the rope on their belly,
      // and as grab goes 0..1 hauls in hand over hand, gets their boots under them and water-skis up behind the tail. Back on: one quick hop.
      if (s.down) { if (!m.wasDown) { m.fall = 0; m.reach = 0; m.twist = Math.random() < 0.5 ? -1 : 1; m.grabWas = 0; m.pull = 0; } m.fall = (m.fall || 0) + dt; m.climb = 0; } else if (m.wasDown) m.climb = 0.26; else m.climb = Math.max(0, (m.climb || 0) - dt); m.wasDown = !!s.down;
      m.reach = damp(m.reach || 0, s.down ? s.grab || 0 : 1, 7, dt); m.sway = damp(m.sway || 0, s.down ? -steer : 0, 3.2, dt);
      if (s.down) { if ((s.grab || 0) > m.grabWas + 0.05) m.pull = 1; m.grabWas = s.grab || 0; } m.pull = Math.max(0, (m.pull || 0) - dt * 4.5);
      if (s.down || m.climb > 0) {
        const T = 0.4, u = s.down ? clamp(m.fall / T, 0, 1) : 1, up = sst(0.15, 0.8, m.reach), tug = Math.sin(m.pull * Math.PI), far = lerp(-2.75, -1.65, m.reach) + tug * 0.16, back = s.down ? 0 : sst(0, 1, 1 - m.climb / 0.26), b = bones[B.seat], go = clamp(sp / 24, 0, 1.2), hopq = Math.abs(Math.sin(t * 8.2)), bump = hopq * lerp(0.34, 0.12, up) * go * sst(0.7, 1, u), rub = Math.sin(t * 9) * 0.025 + Math.sin(t * 15.7) * 0.015;
        lean.updateMatrix(); piv.updateMatrix(); bones[B.body].updateMatrix(); M.multiplyMatrices(lean.matrix, piv.matrix).multiply(bones[B.body].matrix); Mi.copy(M).invert();
        v0.copy(b.position).applyMatrix4(M); q0.setFromRotationMatrix(M).multiply(q1.setFromEuler(b.rotation)); // where the saddle would put them
        const ease = 1 - (1 - u) ** 2, floor = lerp(0.3, 0.86, up), drop = 1.75 + 1.3 * u - (1.3 + 1.75 - floor) * u * u, tip = lerp(1.32, -0.2, up); // slides off the back rather than being thrown
        v1.set(m.sway * 1.3 * ease + Math.sin(t * 2.3) * 0.16 * ease, Math.max(floor, drop) + bump + rub, lerp(-0.1, far, ease));
        eu.set(tip * ease + (hopq - 0.5) * 0.2 * go * (1 - up) - tug * 0.12, -m.sway * 0.35 * ease, m.twist * Math.sin(u * Math.PI) * 0.35 + m.sway * 0.3 + Math.sin(t * 5.1) * 0.13 * ease); q1.setFromEuler(eu);
        const stay = s.down ? 1 - sst(0, 0.12, m.fall) : back; if (!s.down) v1.y += Math.sin(back * Math.PI) * 0.85;
        v1.lerp(v0, stay); q1.slerp(q0, stay); b.position.copy(v1).applyMatrix4(Mi); q0.setFromRotationMatrix(Mi); b.quaternion.copy(q0.multiply(q1));
        const w = 1 - stay, ragd = 1 - sst(0.3, 1, u), kickq = Math.sin(t * 13), limb = (n, x, y, z) => { const e = bones[B[n]].rotation; e.set(lerp(e.x, x, w), lerp(e.y, y, w), lerp(e.z, z, w)); }, armx = -1.5 - tip * ease - 0.12, side = Math.floor(m.reach * 6.5) % 2 ? 1 : -1; // arms stay on the rope whatever the body does; each tug swaps hands
        for (const [k, x] of [['L', 1], ['R', -1]]) { const own = x === side ? tug : -tug * 0.4; limb('au' + k, lerp(armx + own * 0.75, armx + 0.4, ragd), 0, x * lerp(0.1, 0.9, ragd)); limb('al' + k, lerp(0.35 - own * 0.9, -0.3, ragd), 0, 0); limb('lu' + k, lerp(lerp(1.35, 0.72, up) + kickq * lerp(0.16, 0.1, up) * x, 0.7, ragd), 0, x * lerp(0.2, 0.12, up)); limb('ll' + k, lerp(lerp(0.3, 0.12, up) - kickq * lerp(0.3, 0.1, up) * x, 0.6, ragd), 0, 0); }
        limb('spine', lerp(-0.14, 0.12, up) - tug * 0.15, 0, m.sway * 0.2); limb('ribs', lerp(-0.2, 0.1, up), 0, 0); limb('rhead', lerp(-0.6, 0, up), Math.sin(t * 2.6) * 0.12, 0);
      }

      // Sheriff's star: molten shimmer
      m.star = damp(m.star, s.starT > 0 ? 1 : 0, 8, dt);
      if (m.star > 0.01) { const fade = s.starT > 0 && s.starT < 1.2 ? 0.5 + 0.5 * Math.sin(t * 30) : 1; starA.setHSL((t * 1.1) % 1, 1, 0.55).lerp(new THREE.Color('#ffd84a'), 0.45); mat.emissive.copy(starA); mat.emissiveIntensity = m.star * fade * (0.62 + 0.2 * Math.sin(t * 15)); } else if (mat.emissiveIntensity !== 0) { mat.emissive.copy(BLACK); mat.emissiveIntensity = 0; }

      group.updateWorldMatrix(true, false); mesh.updateMatrixWorld(true);
      // cloak hangs from the mantle, blown by our own speed
      cloak.look(mat.opacity, mat.depthWrite); if (group.visible && !(s.far > 1)) { const far = s.far > 0; Mi.copy(mesh.matrixWorld).invert(); const at = (n, x, y, z) => v0.set(x, y, z).applyMatrix4(M.multiplyMatrices(Mi, bones[B[n]].matrixWorld)), W = cloak.body, put = (k) => { W[k] = v0.x; W[k + 1] = v0.y; W[k + 2] = v0.z; }; at('seat', 0, 0.02, -0.02); put(0); at('ribs', 0, 0.2, -0.02); put(3); W[6] = 0.27 * cloak.bulk; at('hips', 0, -0.03, -0.42); put(7); at('chest', 0, -0.02, 0.1); put(10); W[13] = m.wasDown ? 0 : MV?.paw ? 0.42 : 0.37; at('hips', 0, 0.14, -0.3); put(14); at('body', 0, 0.3, -0.1); put(17); W[20] = m.wasDown ? 0 : 0.2;
        for (const s of cloak.sheets) { const n = s.low ? 'seat' : 'ribs', [, , bx, by, bz] = BONES[B[n]]; M.multiplyMatrices(Mi, bones[B[n]].matrixWorld); for (let k = 0; k < s.pins.length; k++) { const p = s.pins[k]; v0.set(p[0] - bx, p[1] - by, p[2] - bz).applyMatrix4(M); s.pin[k * 3] = v0.x; s.pin[k * 3 + 1] = v0.y; s.pin[k * 3 + 2] = v0.z; } }
        if (dt > 1e-5) { m.py ??= group.position.y; const vy = clamp((group.position.y - m.py) / dt, -14, 14); m.py = group.position.y; for (const s of cloak.sheets) s.step(dt, W, sp, m.lean + m.slide * m.side * 0.9, vy, y + fy, far); } } else cloak.fresh = true;
      for (let i = 0; i < 4; i++) { const L = LEGS[i]; hooves[i].copy(HOOF).applyMatrix4(bones[L[L.length - 1]].matrixWorld); }
      hand.set(0, 0, 0.05).applyMatrix4(bones[B.ahR].matrixWorld);
      if (gun) { const g = gun.group; g.position.copy(hand); group.worldToLocal(g.position); g.position.y += 0.06; const r = gun.spin ? 0 : Math.exp(-(m.act?.t || 0) * 9) * 0.5; g.rotation.set(-r, 0, 0); g.rotation.order = 'YXZ'; g.rotation.y = m.aimF < 0 ? Math.PI : 0; g.scale.setScalar(Math.max(0.01, m.aimW)); gun.spin?.(t * 34); }
      if (s.rideT > 0) { if (!pods) { pods = createPods().group; bones[B.body].add(pods); pods.position.set(0, 0.12, -0.2); } pods.visible = true; pods.scale.setScalar(0.9 + Math.sin(t * 60) * 0.02); } else if (pods) pods.visible = false;
      if (m.jab >= 0 && !s.down && !(s.spinT > 0) && !(s.trainT > 0)) { const L = m.jabX > 0, k = arm.kind === 'boot'; grip.set(0, k ? -0.12 : 0, k ? 0 : 0.05).applyMatrix4(bones[k ? B[L ? 'llL' : 'llR'] : B[L ? 'ahL' : 'ahR']].matrixWorld); group.worldToLocal(grip); arm.place(m.jab, m.jabX, grip, s.aim); } else arm.hide();
      loop.visible = m.lasso > 0.3; if (loop.visible) { const q = t * 11; loop.position.copy(hand); group.worldToLocal(loop.position); loop.position.y += 0.5; loop.position.x += Math.sin(q) * 0.35; loop.position.z += Math.cos(q) * 0.35; loop.rotation.set(Math.PI / 2 + Math.sin(q) * 0.25, Math.cos(q) * 0.25, 0); loop.scale.setScalar(m.lasso * 1.15); }
      if (trailId) { trail.position.y = 0.72 + Math.sin(t * 9) * 0.07; trail.position.x = Math.sin(t * 3.1) * 0.12; trail.rotation.y += dt * 2.4; }
    },
    get stunting() { return stunts.on; }, get stuntId() { return stunts.id; }, bones: B,
    freeze(ph) { m.ph = ph; api.animate(m.last, 1e-6); }, // bench only: hold one point of the stride
    dispose() { drop(); arm.dispose(); cloak.dispose(); mat.dispose(); mesh.skeleton.dispose(); loop.geometry.dispose(); loop.material.dispose(); group.removeFromParent(); },
  };
  return api;
}

