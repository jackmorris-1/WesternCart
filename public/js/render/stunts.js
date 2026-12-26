// The rider's air tricks, taken from freestyle motocross and rodeo trick riding. Works in the horse's own space, after everything else has posed the rider.
// Limbs are aimed rather than turned: each entry is the way a bone should point, in the rider's space (x = left, y = up the spine, z = chest forward).
// grip = where the hands hold the horse. The body is then hung from the hands, so they really stay on the saddle horn.
import * as THREE from 'three';
import { STUNTS } from '../shared/stunts.js';
const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const HORN = [0, 1.8, 0.2], both = (x, y, z) => [[x, y, z], [-x, y, z]];
// turn(w, u): w = how far into the pose (0..1), u = time through the trick (0..1). full = goes all the way round, so it never unwinds.
const ACTS = {
  handstand: { turn: (w) => [w * 3.05, 0, 0], grip: HORN, au: both(0.22, 1, 0.05), al: both(-0.1, 1, 0), lu: [[0.22, -1, 0.55], [-0.22, -1, -0.5]], ll: [[0.1, -1, 0.1], [-0.1, -1, -0.75]], head: -0.5 },
  superman: { turn: (w) => [w * 1.95, 0, w * 0.12], grip: [0, 1.85, 0.25], au: both(0.2, 1, 0.12), al: both(-0.12, 1, 0.1), lu: both(0.3, -1, -0.1), ll: both(0.16, -1, -0.12), head: -0.95 },
  backflip: { full: 1, turn: (w, u) => [-TAU * sst(0.02, 0.94, u), 0, 0], up: 1.15, au: both(0.35, -0.5, 0.8), al: both(-0.2, -0.6, 0.6), lu: both(0.3, 0.25, 1), ll: both(0, -1, -0.15), spine: 0.35, head: 0.3 },
  flag: { turn: (w, u, side) => [w * 0.15, 0, w * -1.42 * side], grip: [0, 1.95, 0.15], au: both(0.35, 1, 0.25), al: both(-0.3, 1, 0.15), lu: [[0.32, -1, 0.3], [-0.32, -1, -0.25]], ll: [[0.1, -1, 0], [-0.1, -1, -0.2]], head: -0.2 },
  clicker: { turn: (w) => [w * -0.5, 0, 0], up: 0.42, au: both(0.1, -0.75, 0.75), al: both(-0.15, -0.35, 1), lu: both(0.85, 0.35, 0.75), ll: both(-0.75, 0.6, 0.5), spine: 0.25, head: 0.1 },
  surf: { turn: (w, u, side) => [w * 0.06, w * 1.15 * side, 0], up: 0.72, au: both(1, 0.28, 0), al: both(1, 0.35, 0.05), lu: both(0.5, -1, 0.35), ll: both(0.12, -1, -0.35), spine: 0.12, look: -0.95 },
  spin: { full: 1, turn: (w, u, side) => [0, TAU * side * sst(0.02, 0.94, u), 0], up: 0.55, au: both(1, 0.3, 0), al: both(1, 0.2, 0.1), lu: both(1, -0.12, 0.3), ll: both(1, -0.25, 0.1), head: 0 },
  cancan: { turn: (w, u, side) => [w * -0.25, w * -0.35 * side, w * 0.3 * side], up: 0.38, au: [[0.35, -0.8, 0.6], [-0.9, 0.8, 0]], al: [[-0.1, -0.5, 0.9], [-0.35, 1, 0]], lu: [[0.75, 0.3, 0.85], [0.25, 0.35, 1]], ll: [[0.8, 0.35, 0.6], [0.8, 0.45, 0.5]], head: 0 },
};
const MIX = 0.13; // seconds to blend out of whatever the rider was doing
const LIMBS = [['auL', 'alL', 'au', 0], ['auR', 'alR', 'au', 1], ['luL', 'llL', 'lu', 0], ['luR', 'llR', 'lu', 1]], RIDER = ['seat', 'spine', 'ribs', 'rhead', 'auL', 'alL', 'ahL', 'auR', 'alR', 'ahR', 'luL', 'llL', 'luR', 'llR'];

export function createStunts(bones, B, rest) {
  const from = {}, v = new THREE.Vector3(), a = new THREE.Vector3(), base = new THREE.Vector3(), to = new THREE.Vector3(), hands = new THREE.Vector3(), q = new THREE.Quaternion(), qp = new THREE.Quaternion(), qa = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), I = new THREE.Quaternion();
  const dir = (n) => new THREE.Vector3(...rest[B[n]]).normalize(), REST = { auL: dir('alL'), auR: dir('alR'), alL: dir('ahL'), alR: dir('ahR'), luL: dir('llL'), luR: dir('llR'), llL: new THREE.Vector3(0, -1, 0), llR: new THREE.Vector3(0, -1, 0) };
  for (const n of RIDER) from[n] = new THREE.Quaternion(); const fromP = new THREE.Vector3(), lastQ = {}, lastP = new THREE.Vector3(); for (const n of RIDER) lastQ[n] = new THREE.Quaternion();
  let on = null, u = 1, len = 0.5, side = 1, mix = 0, seen = false;
  // aim a bone; parent = turn of everything above it, measured from the seat. Returns that turn with this bone added.
  const aim = (n, d, parent, w, out) => { v.set(...d).normalize().applyQuaternion(qa.copy(parent).invert()); q.setFromUnitVectors(REST[n], v); bones[B[n]].quaternion.slerp(q, w); return out.copy(parent).multiply(bones[B[n]].quaternion); };
  const torso = new THREE.Quaternion(), upper = new THREE.Quaternion();
  return {
    get on() { return !!on; }, get id() { return on; }, get u() { return on ? u : 0; },
    start(i, secs) { on = STUNTS[i]?.id || 'handstand'; u = 0; len = clamp(secs || 0.5, 0.3, 1.4); side = Math.random() < 0.5 ? -1 : 1; if (on === 'cancan') side = 1; mix = seen ? MIX : 0; for (const n of RIDER) from[n].copy(lastQ[n]); fromP.copy(lastP); },
    stop() { on = null; },
    // grounded: touched down before the end, so hurry back into the saddle. left = seconds to touchdown: the trick is paced to finish just before it
    pose(dt, grounded, left) {
      const seat = bones[B.seat];
      if (on) {
        u += grounded ? (dt / Math.min(len, 0.5)) * 2 : left > 0 ? dt * clamp((1 - u) / Math.max(left - 0.05, 0.02), 0.7, 3.4) : dt / len; mix = Math.max(0, mix - dt); if (u >= 1) on = null; else {
          const k = ACTS[on], w = sst(0, 0.26, u) * (1 - sst(0.74, 1, u)), r = k.turn(w, u, side); base.copy(seat.position);
          for (const [n, x, y] of [['spine', (k.spine || 0), 0], ['ribs', (k.spine || 0) * 0.6, 0], ['rhead', k.head || 0, (k.look || 0) * side]]) bones[B[n]].quaternion.slerp(q.setFromEuler(eu.set(x, y, 0)), w);
          eu.set(...r); q.setFromEuler(eu); if (k.full) seat.quaternion.slerp(I, w).premultiply(q); else seat.quaternion.slerp(I, w).premultiply(q);
          torso.copy(bones[B.spine].quaternion).multiply(bones[B.ribs].quaternion);
          for (const [up, low, part, i] of LIMBS) { const arm = part === 'au', par = arm ? torso : I; aim(up, k[part][i], par, w, upper); aim(low, k[arm ? 'al' : 'll'][i], upper, w, upper); if (arm) bones[B[i ? 'ahR' : 'ahL']].quaternion.slerp(I, w); }
          if (k.grip) { // find the hands, then move the body so they sit on the horn
            hands.set(0, 0, 0); for (const s of ['L', 'R']) { a.set(0, 0, 0); for (const n of ['ah' + s, 'al' + s, 'au' + s, 'ribs', 'spine']) { const b = bones[B[n]]; a.applyQuaternion(b.quaternion).add(b.position); } hands.addScaledVector(a, 0.5); }
            hands.applyQuaternion(seat.quaternion); const bp = [0, 1.28, 0]; to.set(k.grip[0] - bp[0], k.grip[1] - bp[1], k.grip[2] - bp[2]).sub(hands); seat.position.lerp(to, sst(0, 0.75, w));
          } else { a.set(0, 0.22, 0.06); to.copy(a).applyQuaternion(q); seat.position.copy(base).add(a).sub(to); seat.position.y += (k.up || 0) * Math.sin(Math.PI * clamp(w, 0, 1) / 2); } // turn about the belly, not the seat of the trousers
        }
      }
      if (mix > 0) { const f = sst(0, MIX, mix); for (const n of RIDER) bones[B[n]].quaternion.slerp(from[n], f); seat.position.lerp(fromP, f); }
      for (const n of RIDER) lastQ[n].copy(bones[B[n]].quaternion); lastP.copy(seat.position); seen = true;
    },
  };
}
