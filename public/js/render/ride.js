// Horse and rider as one animal. Read off footage of Mongolian mounted archers and kok boru riders:
//   - they stand in short stirrups; the knees are the springs, so the horse heaves underneath and the head hardly moves
//   - the body opens as the horse gathers its legs and folds as it stretches out, and the hands go out with its neck
//   - one hand on the reins, the other loose. Into a bend it swings out as a counterweight
//   - a turn runs through the pair in order: eyes, shoulders, hips, then the horse tips in under them
// horse.js calls ride() between the gait and the drift; unseat() works out the fall and the vault back on. Looks only: nothing here touches the race.
import { baseOf } from '../shared/builds.js';
import * as THREE from 'three';
const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), bump = (a, b, v) => Math.sin(clamp((v - a) / (b - a), 0, 1) * Math.PI);

// Two-bone reach. `to` is measured from the limb's root in its parent's space, `bend` is the way the elbow or knee points.
export function createReach(set) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), v = new THREE.Vector3(), pole = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
  return (limb, to, bend, w) => {
    const { v1, v2 } = limb, l1 = v1.length(), l2 = v2.length(), D = clamp(to.length(), Math.abs(l1 - l2) + 0.03, (l1 + l2) * 0.995); a.copy(to).normalize(); pole.copy(bend).addScaledVector(a, -bend.dot(a)).normalize();
    const along = (l1 * l1 - l2 * l2 + D * D) / (2 * D), side = Math.sqrt(Math.max(0, l1 * l1 - along * along)); b.copy(a).multiplyScalar(along).addScaledVector(pole, side); c.copy(a).multiplyScalar(D).sub(b).normalize(); // b = elbow, c = way the forearm points
    q0.setFromUnitVectors(v.copy(v1).normalize(), b.normalize()); c.applyQuaternion(q1.copy(q0).invert()); q1.setFromUnitVectors(v.copy(v2).normalize(), c);
    eu.setFromQuaternion(q0); set(limb.up, eu.x, eu.y, eu.z, w); eu.setFromQuaternion(q1); set(limb.low, eu.x, eu.y, eu.z, w);
  };
}
export function riderLimbs(B, rest) {
  const R = (n) => new THREE.Vector3(...rest[B[n]]);
  return Object.fromEntries(['L', 'R'].flatMap((s) => [['a' + s, { up: 'au' + s, low: 'al' + s, r: R('au' + s), v1: R('al' + s), v2: R('ah' + s) }], ['l' + s, { up: 'lu' + s, low: 'll' + s, r: R('lu' + s), v1: R('ll' + s), v2: new THREE.Vector3(s === 'L' ? 0.035 : -0.035, -0.47, -0.19) }]]));
}

export const SIZE = 0.84, HEAD = 0.8; // riders are drawn this much smaller than they're modelled, and their heads smaller again, so the animal is the big one
// How each group of riders carries themselves (by kit): fold = how low they ride, roll = how loose the shoulders are, free = where the spare hand lives.
const SEATS = [{ fold: 1, roll: 1, free: 'thigh' }, { fold: 0.85, roll: 1.3, free: 'high' }, { fold: 1.15, roll: 0.8, free: 'back' }, { fold: 0.95, roll: 1.1, free: 'thigh' }, { fold: 0.9, roll: 1.35, free: 'high' }, { fold: 1.2, roll: 0.9, free: 'back' }, { fold: 1.05, roll: 1.2, free: 'thigh' }, { fold: 1.1, roll: 0.85, free: 'back' }];
const spring = (s, goal, k, c, dt) => { for (let n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; n--;) { s.v += ((goal - s.x) * k - s.v * c) * h; s.x += s.v * h; } return s.x; };

export function createRide({ B, rest, P, set, add, look = 0, kit = 0 }) {
  const seat = SEATS[kit] || SEATS[0], limbs = riderLimbs(B, rest), reach = createReach(set), spare = baseOf(look) % 2 ? 'L' : 'R', holds = baseOf(look) % 2 ? 'R' : 'L';
  const eyes = { x: 0, v: 0 }, body = { x: 0, v: 0 }, horse = { x: 0, v: 0 }, sit = { x: 0, v: 0 }, st = { hip: 0, lean: 0, spareW: 1, dip: 0 };
  const qs = new THREE.Quaternion(), q = new THREE.Quaternion(), qi = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), to = new THREE.Vector3(), bend = new THREE.Vector3();
  const rot = (n, out) => { const k = B[n] * 3; return out.setFromEuler(eu.set(P[k], P[k + 1], P[k + 2])); };
  const SP = rest[B.spine], RB = rest[B.ribs];
  const inRibs = (x, y, z) => { to.set(x / SIZE, y / SIZE, z / SIZE).applyQuaternion(rot('seat', q).invert()); to.y -= SP[1]; to.z -= SP[2]; to.applyQuaternion(rot('spine', q).invert()); to.y -= RB[1]; to.z -= RB[2]; return to.applyQuaternion(rot('ribs', q).invert()); }; // a point measured from the hips, in the saddle's space -> the shoulders' space

  return {
    st,
    // o = { y, pitch, roll, ry } from the gait. wG, wT = how much of a gallop / trot this is.
    pose(s, dt, m, o, g, { wG, wT, ph }) {
      const steer = s.steer || 0, sp = s.speed || 0, c = (at) => Math.cos(TAU * (ph - at)), free = 1 - m.slide, w = sst(3, 9, sp), fast = sst(18, 44, sp), slip = clamp((s.air || 0) > 0.03 ? 0 : 1, 0, 1);
      // the turn runs through them: eyes, shoulders, then the horse, each a bit slower and each going slightly past and settling
      spring(eyes, steer, 420, 34, dt); spring(body, steer, 150, 17, dt); spring(horse, steer, 95, 14, dt); const E = eyes.x, L = body.x, H = horse.x, hard = Math.min(1, Math.abs(L)), d = Math.sign(L) || 1;
      st.lean = H; const bank = H * 0.43 * wG * free; o.roll += bank; o.y -= Math.abs(H) * 0.05 * wG * free; o.pitch += Math.abs(H) * 0.03 * wG * free;
      add('chest', 0, -H * 0.08 * wG * free, 0); add('neck1', 0, -H * 0.13 * wG * free, -H * 0.16 * wG * free); add('neck2', 0, -E * 0.13 * free, -H * 0.06 * wG * free); add('head', 0, -E * 0.16 * free, -H * 0.05 * wG * free); add('hips', 0, H * 0.12 * wG * free, 0);

      // up out of the saddle, folded over the withers; every stride opens and closes the body
      const drive = wG * slip, fold = drive * c(0.5), late = drive * c(0.58), ride = seat.fold * wG * lerp(0.42, 0.62, fast) + m.boost * 0.3 + hard * 0.12 * wG * free, push = -m.surge * 0.5;
      spring(sit, wG * 0.19 + m.boost * 0.03 - hard * 0.05 * wG, 160, 20, dt); o.ry += sit.x + g.rider.lift - drive * 0.022 * c(0.5);
      const sway = seat.roll * wG * free, hipZ = 0.055 * Math.sin(TAU * (ph - 0.1)) * sway, shZ = -0.075 * Math.sin(TAU * (ph - 0.2)) * sway, shY = 0.07 * Math.sin(TAU * (ph - 0.28)) * sway;
      const x0 = ride * 0.42 + g.rider.pitch + fold * 0.05, x1 = ride * 0.6 + push + fold * 0.09, x2 = ride * 0.36 + late * 0.07, z0 = hipZ + g.rider.roll + L * 0.05 * free, z1 = shZ * 0.6 + L * 0.2 * free, z2 = shZ * 0.6 + L * 0.13 * free, y1 = shY - L * 0.12 * free, y2 = shY * 0.7 - L * 0.1 * free;
      add('seat', x0, 0, z0); add('spine', x1, y1, z1); add('ribs', x2, y2, z2);
      add('rhead', -(ride * 1.3 + fold * 0.13 + late * 0.05) + 0.03 * Math.sin(TAU * (ph - 0.75)) * drive, -(y1 + y2) * 0.7 - E * 0.42, -(z0 + z1 + z2 + bank * 0.75) * 0.72); // the face stays level and looks through the bend
      st.hip = L * 0.1 * wG * free;

      if (w > 0.01) {
        // boots stay in the stirrups wherever the hips go, so the knees do the work; the inside knee opens into the bend
        rot('seat', qs); qi.copy(qs).invert();
        for (const [k, x] of [['L', 1], ['R', -1]]) { const inside = Math.max(0, -x * L) * wG * free; to.set(x * (0.37 + inside * 0.05) + st.hip, 1.12 - 1.66 - o.ry, 0.14 - fast * 0.06).multiplyScalar(1 / SIZE).applyQuaternion(qi).sub(limbs['l' + k].r); bend.set(x * (0.55 + inside * 0.9), 0.25, 1); reach(limbs['l' + k], to, bend, w); }
        // reins: the hand rides on the horse's neck, out as it stretches and back as it gathers
        const neck = drive * c(0.47), hand = (A, x, k) => { inRibs(x + st.hip, 0.3 - o.ry - neck * 0.05 + m.boost * 0.04, 0.56 + neck * 0.11 + m.boost * 0.1).sub(A.r); bend.set(Math.sign(A.r.x) * 0.9, -0.6, -0.5); reach(A, to, bend, k); };
        hand(limbs['a' + holds], (holds === 'L' ? 1 : -1) * 0.05, w);
        // the spare one: loose by default, both hands forward when flat out, thrown wide on the outside of a bend
        const A = limbs['a' + spare], x = spare === 'L' ? 1 : -1, both = Math.max(m.boost, 1 - wG), wide = Math.max(0, x * L) * free, tuck = Math.max(0, -x * L) * free, t = m.t, beat = 0.5 + 0.5 * c(0.62), beat2 = Math.sin(TAU * (ph - 0.7));
        st.spareW = damp(st.spareW, 1 - both, 7, dt); hand(A, x * 0.09, w); const k = w * st.spareW;
        if (k > 0.01) {
          if (seat.free === 'high') to.set(x * 0.3, 0.02 + beat * 0.1, 0.1 + beat2 * 0.07); else if (seat.free === 'back') to.set(x * 0.24, -0.36 + beat * 0.05, -0.24 + beat2 * 0.06); else to.set(x * 0.3, -0.42 + beat * 0.05, 0.02 + beat2 * 0.09);
          to.x += x * wide * 0.2; to.y = lerp(to.y, 0.16 + 0.06 * Math.sin(t * 7), wide * 0.95); to.z = lerp(to.z, -0.08, wide); to.z = lerp(to.z, 0.3, tuck * 0.6); bend.set(x, -0.1 - wide * 0.4, -0.7); reach(A, to, bend, k);
        }
      }
      // settling back in after a vault or a landing
      if (m.settle > 0) { const e = m.settle, u = Math.sin(e * Math.PI) * e; o.ry -= 0.13 * u; o.y -= 0.09 * u; add('spine', 0.32 * u); add('ribs', 0.15 * u); add('rhead', -0.3 * u); add('neck1', 0.14 * u); m.settle = Math.max(0, m.settle - dt * 2.6); }
      return d;
    },
  };
}

// Off. seconds since the blow -> where the rider's hips are, in the horse's space. x is towards the side they go off.
// Slips the saddle, hangs off the flank for a beat, goes past the hip, hits the dirt on a shoulder, bounces, and is snatched straight by the rope.
const PATH = [[0, 0, 0, 0], [0.12, 0.2, -0.02, -0.04], [0.26, 0.62, -0.3, -0.22], [0.4, 0.92, -0.95, -0.95], [0.52, 0.86, -1.5, -1.75], [0.66, 0.55, -1.22, -2.5], [0.8, 0.26, -1.52, -3.0], [0.95, 0.05, -1.5, -2.75]];
export const FALL = 0.95, CLIMB = 0.5, HIT = 0.5;
export function fallPath(t, out) { let i = 0; while (i < PATH.length - 2 && PATH[i + 1][0] < t) i++; const a = PATH[Math.max(0, i - 1)], b = PATH[i], c = PATH[i + 1], d = PATH[Math.min(PATH.length - 1, i + 2)], h = c[0] - b[0], u = clamp((t - b[0]) / h, 0, 1), u2 = u * u, u3 = u2 * u; const f = (k) => { const m0 = ((c[k] - a[k]) / (c[0] - a[0] || 1)) * h, m1 = ((d[k] - b[k]) / (d[0] - b[0])) * h; return (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[k] + (u3 - u2) * m1; }; return out.set(f(1), f(2), f(3)); }

export function createUnseat({ bones, B }) {
  const M = new THREE.Matrix4(), Mi = new THREE.Matrix4(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const st = { was: false, fall: 0, climb: 0, reach: 1, sway: 0, side: 1, grab: 0, pull: 0, thud: false, from: 0 };
  return {
    st,
    // What the horse does about it: staggers towards the weight as it goes, throws its head, then runs on light. And braces when they land back on.
    horse(o, add, s, dt) {
      if (s.down && !st.was) { st.fall = 0; st.reach = 0; st.grab = 0; st.pull = 0; st.side = s.hurt ? -Math.sign(s.hurt) : st.side * -1; st.climb = 0; }
      if (!s.down) return; const f = st.fall, tug = bump(0.04, 0.42, f), light = bump(0.34, 0.8, f); o.roll -= st.side * 0.13 * tug; o.y -= 0.05 * tug; o.y += 0.04 * light; o.pitch -= 0.07 * light; add('neck1', -0.3 * tug, st.side * 0.18 * tug, st.side * 0.12 * tug); add('neck2', -0.12 * tug); add('head', 0.1 * tug + 0.16 * Math.sin(f * 22) * light, 0, st.side * 0.1 * tug); add('jaw', 0.2 * tug); add('hips', 0, -st.side * 0.14 * tug); add('tail1', 0.4 * light);
    },
    // Worked out in the horse's space, not the saddle's, so the gallop can't swing the rider about on the end of the rope.
    pose(s, dt, m, sp, t) {
      st.thud = false; const f0 = st.fall; if (s.down) st.fall += dt; else if (st.was) { st.climb = CLIMB; st.from = Math.min(1, st.fall / FALL); } else if (st.climb > 0) { st.climb = Math.max(0, st.climb - dt); if (!st.climb) m.settle = 1; } st.was = !!s.down;
      if (s.down && f0 < HIT && st.fall >= HIT) st.thud = true;
      st.reach = damp(st.reach, s.down ? s.grab || 0 : 1, 7, dt); st.sway = damp(st.sway, s.down ? -(s.steer || 0) : 0, 3.2, dt); if (s.down) { if ((s.grab || 0) > st.grab + 0.05) st.pull = 1; st.grab = s.grab || 0; } st.pull = Math.max(0, st.pull - dt * 4.5);
      if (!s.down && !(st.climb > 0)) return;
      const f = st.fall, lean = bones[0], piv = bones[1], b = bones[B.seat], on = sst(0.72, FALL, f), up = sst(0.15, 0.8, st.reach) * on, tug = Math.sin(st.pull * Math.PI) * on, go = clamp(sp / 24, 0, 1.2), hop = Math.abs(Math.sin(t * 8.2)), e = st.side;
      lean.updateMatrix(); piv.updateMatrix(); bones[B.body].updateMatrix(); M.multiplyMatrices(lean.matrix, piv.matrix).multiply(bones[B.body].matrix); Mi.copy(M).invert();
      v0.copy(b.position).applyMatrix4(M); q0.setFromRotationMatrix(M).multiply(q1.setFromEuler(b.rotation)); // where the saddle has them
      const floor = lerp(0.3, 0.86, up), far = lerp(-2.75, -1.65, st.reach) + tug * 0.16;
      // --- the tumble: tips off sideways from the hips, then rolls once along the ground and comes up face down on the rope
      fallPath(f, v1); v1.x = v1.x * e; v1.y = Math.max(0.27, v1.y + v0.y); v1.z += v0.z * (1 - sst(0.2, 0.6, f));
      if (on > 0) { v1.x = lerp(v1.x, st.sway * 1.3 + Math.sin(t * 2.3) * 0.16, on); v1.y = lerp(v1.y, floor + hop * lerp(0.34, 0.12, up) * go + Math.sin(t * 9) * 0.025, on); v1.z = lerp(v1.z, far, on); }
      const tip = lerp(1.32, -0.2, up), side = 1.75 * sst(0.03, 0.34, f) * (1 - sst(0.46, 0.74, f)), nose = lerp(0.25 * bump(0, 0.3, f) + tip * sst(0.36, 0.72, f), tip, on) + (hop - 0.5) * 0.2 * go * (1 - up) * on - tug * 0.12;
      eu.set(nose, -st.sway * 0.35 * on, (st.sway * 0.3 + Math.sin(t * 5.1) * 0.13) * on); q1.setFromEuler(eu); q1.premultiply(q2.setFromAxisAngle(Z, -e * side)); q1.multiply(q2.setFromAxisAngle(Y, -e * TAU * sst(0.34, 0.86, f)));
      let stay = 1 - sst(0, 0.14, f), u = 0;
      // --- back on: two hauls and a spring, over the croup with the legs split, and down into the saddle
      if (!s.down) { u = 1 - st.climb / CLIMB; const over = sst(0.12, 1, u); stay = over; v1.lerp(v0, over); v1.y += Math.sin(sst(0.08, 1, u) * Math.PI) * 0.62; q2.setFromAxisAngle(Z, -e * 0.38 * bump(0.1, 0.9, u)); q1.slerp(q0, over); q1.premultiply(q2); b.position.copy(v1).applyMatrix4(Mi); }
      else { v1.lerp(v0, stay); q1.slerp(q0, stay); b.position.copy(v1).applyMatrix4(Mi); }
      q0.setFromRotationMatrix(Mi); b.quaternion.copy(q0.multiply(q1));

      // --- limbs. loose = going through the air, on = on the rope, arms stay on it whatever the body does and each tug swaps hands
      const w = s.down ? sst(0.02, 0.14, f) : 1 - sst(0.72, 1, u), limb = (n, x, y, z) => { const r = bones[B[n]].rotation; r.set(lerp(r.x, x, w), lerp(r.y, y, w), lerp(r.z, z, w)); }, kick = Math.sin(t * 13), armx = -1.5 - lerp(1.32, -0.2, up) - 0.12, turn = Math.floor(st.reach * 6.5) % 2 ? 1 : -1, wild = Math.sin(f * 17), wild2 = Math.cos(f * 21);
      const cling = 1 - sst(0.24, 0.4, f), curl = bump(0.36, 0.8, f), vault = s.down ? 0 : bump(0.02, 0.92, u);
      for (const [k, x] of [['L', 1], ['R', -1]]) {
        const own = x === turn ? tug : -tug * 0.4, near = x === e; // near = the side they're falling to: that arm windmills, the other claws for the saddle horn, and that leg is hung up over the seat
        let ax = near ? -0.5 + wild * 0.9 : lerp(-0.9 + wild2 * 0.8, -1.25, cling), az = near ? x * (1.9 + wild2 * 0.35) : lerp(x * 1.5, -x * 0.55, cling), bx = near ? -0.5 : lerp(-0.7, 0.35, cling); ax = lerp(ax, -1.5, curl * 0.7); az = lerp(az, x * 0.2, curl * 0.7); bx = lerp(bx, -1.5, curl * 0.7);
        let lx = near ? 0.75 + wild * 0.3 : lerp(0.1 + wild2 * 0.5, -0.5, cling), lz = near ? x * 0.15 : x * lerp(0.4, 1.15, cling), kx = near ? 0.35 : lerp(0.8 + wild * 0.4, 0.5, cling); lx = lerp(lx, -0.9, curl * 0.6); kx = lerp(kx, 1.5, curl * 0.6);
        ax = lerp(ax, armx + own * 0.75, on); az = lerp(az, x * 0.1, on); bx = lerp(bx, 0.35 - own * 0.9, on); lx = lerp(lx, lerp(1.35, 0.72, up) + kick * lerp(0.16, 0.1, up) * x, on); lz = lerp(lz, x * lerp(0.2, 0.12, up), on); kx = lerp(kx, lerp(0.3, 0.12, up) - kick * lerp(0.3, 0.1, up) * x, on);
        if (vault > 0) { ax = lerp(ax, x === e ? -0.75 : -1.0, vault); az = lerp(az, x === e ? x * 0.15 : x * 1.6, vault); bx = lerp(bx, 0.3, vault); lx = lerp(lx, x === e ? 0.5 : 0.35, vault); lz = lerp(lz, x * (x === e ? 0.35 : 1.35), vault); kx = lerp(kx, x === e ? 0.5 : 0.15, vault); }
        limb('au' + k, ax, 0, az); limb('al' + k, bx, 0, 0); limb('lu' + k, lx, 0, lz); limb('ll' + k, kx, 0, 0);
      }
      const bow = lerp(lerp(-0.3 * cling, 0.6, curl), lerp(-0.14, 0.12, up) - tug * 0.15, on); limb('spine', bow + vault * 0.45, 0, lerp(e * 0.35 * cling, st.sway * 0.2, on)); limb('ribs', lerp(lerp(-0.2, 0.45, curl), lerp(-0.2, 0.1, up), on) + vault * 0.2, 0, e * 0.25 * cling * (1 - on)); limb('rhead', lerp(lerp(-0.25 + wild * 0.3, 0.6, curl), lerp(-0.6, 0, up), on) - vault * 0.45, Math.sin(t * 2.6) * 0.12 * on, e * 0.4 * cling * (1 - on));
    },
  };
}
