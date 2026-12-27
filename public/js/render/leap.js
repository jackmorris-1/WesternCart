// The rider's half of the bull ride: up onto the saddle, off into the air, a rope round the horns, a swing onto its back; and at the end a jump down,
// a dead run beside the horse and a vault back on. Looks only. bullride.js works out where the bull and the horse are and hands them over as `R`:
//   R = { mode 0 none | 1 getting on | 2 riding | 3 getting off, t seconds into it, e side the bull is on (+1 = left), hx, hz = how far the horse has moved from its place (m),
//         gone = horse out of sight, seat, turn = where the bull's back is and which way it faces (world) }
// Worked out in the mesh's own space, after everything else in horse.js has had its say.
import * as THREE from 'three';
import { SIZE } from './ride.js';
export const ON = 1.42, OFF = 1.45, LEAVE = 0.26, LAND = 1.1, THROW = 0.36; // seconds
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bump = (a, b, v) => Math.sin(clamp((v - a) / (b - a), 0, 1) * Math.PI);
const TINY = 0.001, RUN = 0.6, GRAB = 1.0;
// Key poses: [time, left arm (swing, out, elbow), right arm, left leg (swing, out, knee), right leg, spine, ribs, head]. Arms: minus = forward and up. Legs: 0 = astride, 0.8 = hanging straight down.
const GETON = [
  [0.0, -0.9, 0.2, -0.3, -0.4, -1.6, -0.4, 0, 0.1, 0.2, 0, -0.1, 0.2, 0.2, 0.1, 0],
  [0.13, -1.1, 0.3, -0.7, -0.5, -2.3, -0.5, -0.45, 0.35, 1.15, -0.45, -0.35, 1.15, 0.75, 0.35, -0.8], // down into the stirrups
  [0.25, -0.3, 1.3, -0.2, -0.5, -2.7, -0.3, 0.75, -0.1, 0.05, 0.6, 0.1, 0.25, -0.1, -0.1, 0], // up, standing on the saddle, loop turning
  [0.36, 0.5, 1.5, -0.2, -0.2, -2.9, -0.9, 1.15, 0, 0.35, -0.75, -0.1, 1.5, -0.4, -0.2, 0.1], // off, one knee driving, arm right back
  [0.48, 0.7, 1.4, -0.1, -1.75, -0.35, 0.3, 1.3, 0.2, 0.5, 1.0, -0.2, 0.8, 0.45, 0.25, -0.45], // the throw
  [0.64, -1.9, 0.1, 0.1, -2.35, -0.1, 0.1, 1.45, 0.25, 0.35, 1.6, -0.25, 0.6, -0.35, -0.2, -0.25], // it bites: arms wrenched up, body streaming out behind
  [0.86, -1.7, 0.15, -0.7, -1.9, -0.15, -0.8, -0.5, 0.3, 1.5, -0.35, -0.3, 1.6, 0.4, 0.3, -0.3], // hauling in, knees up
  [1.02, -0.9, 1.4, -0.3, -1.6, -0.1, -0.4, -0.45, 0.95, 0.35, -0.45, -0.95, 0.35, -0.1, 0, 0], // legs thrown wide
  [1.14, -0.5, 1.2, -0.5, -1.0, -0.2, -0.6, 0.05, 0.5, 0.35, 0.05, -0.5, 0.35, 0.85, 0.5, -0.7], // slam
  [1.42, -0.4, 2.2, -0.4, -1.1, -0.15, 0.1, 0, 0.5, 0.2, 0, -0.5, 0.2, 0.05, 0.05, 0],
];
const GETOFF = [
  [0.0, -0.4, 1.8, -0.4, -1.1, -0.15, 0.1, 0, 0.5, 0.2, 0, -0.5, 0.2, 0.1, 0.05, 0],
  [0.12, -1.0, 0.5, -0.5, -1.0, -0.5, -0.5, -0.5, 0.35, 1.3, -0.5, -0.35, 1.3, 0.8, 0.4, -0.7], // crouched on its back
  [0.26, -0.4, 2.1, -0.2, -0.6, -2.0, -0.2, 1.2, 0.15, 0.5, -0.8, -0.1, 0.9, -0.15, -0.1, 0.1], // off, arms wide
  [0.42, -0.2, 2.5, -0.2, -0.2, -2.5, -0.2, 0.2, 0.15, 0.5, 0.55, -0.1, 0.35, 0.15, 0.1, -0.2], // feet reaching for the ground
  [0.52, 0.4, 0.7, -0.6, 0.4, -0.7, -0.6, -0.35, 0.05, 1.45, 0.15, 0, 1.2, 0.85, 0.4, -0.9], // takes the landing in the knees
  [0.62, -0.5, 0.2, -1.2, 0.7, -0.2, -1.2, 0.1, -0.1, 1.1, 1.2, 0.1, 0.7, 0.45, 0.2, -0.45],
  [1.45, -0.9, 0.2, -0.3, -0.6, -0.4, -0.3, 0, 0.05, 0.2, 0, -0.05, 0.2, 0.2, 0.1, 0],
];
const K = new Float32Array(15), LIMB = ['auL', 'alL', 'auR', 'alR', 'luL', 'llL', 'luR', 'llR'];
const read = (T, t) => { let i = 0; while (i < T.length - 2 && t >= T[i + 1][0]) i++; const a = T[i], b = T[i + 1], u = sst(a[0], b[0], t); for (let k = 0; k < 15; k++) K[k] = lerp(a[k + 1], b[k + 1], u); };

export function createLeap({ bones, B }) {
  const M = new THREE.Matrix4(), Mi = new THREE.Matrix4(), W = new THREE.Matrix4(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), p0 = new THREE.Vector3(), last = new THREE.Vector3(), g = new THREE.Vector3(), q0 = new THREE.Quaternion(), qb = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qm = new THREE.Quaternion(), ql = new THREE.Quaternion(), s0 = new THREE.Vector3(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
  const st = { mode: 0, left: false };
  const limbs = (w) => { for (let k = 0; k < 4; k++) { const u = bones[B[LIMB[k * 2]]].rotation, l = bones[B[LIMB[k * 2 + 1]]].rotation; u.set(lerp(u.x, K[k * 3], w), lerp(u.y, 0, w), lerp(u.z, K[k * 3 + 1], w)); l.set(lerp(l.x, K[k * 3 + 2], w), lerp(l.y, 0, w), lerp(l.z, 0, w)); } ['spine', 'ribs', 'rhead'].forEach((n, k) => { const r = bones[B[n]].rotation; r.set(lerp(r.x, K[12 + k], w), lerp(r.y, 0, w), lerp(r.z, 0, w)); }); };
  return {
    st,
    pose(R, m, mesh, t, s) {
      const body = bones[B.body], b = bones[B.seat], on = R && R.mode; if (!on) { if (st.mode) { st.mode = 0; body.scale.setScalar(1); b.scale.setScalar(SIZE); } return; }
      if (st.mode !== R.mode) { st.mode = R.mode; st.left = false; if (R.mode === 3) p0.copy(last); }
      const lean = bones[0], piv = bones[1], S = mesh.scale.x, e = R.e, T = R.t; lean.position.x += R.hx / S; lean.position.z += R.hz / mesh.scale.z; body.scale.setScalar(R.gone ? TINY : 1); b.scale.setScalar(R.gone ? SIZE / TINY : SIZE);
      lean.updateMatrix(); piv.updateMatrix(); body.updateMatrix(); M.multiplyMatrices(lean.matrix, piv.matrix).multiply(body.matrix); Mi.copy(M).invert(); qb.copy(lean.quaternion).multiply(piv.quaternion).multiply(body.quaternion);
      v0.copy(b.position).applyMatrix4(M); q0.copy(qb).multiply(b.quaternion); // where the horse's saddle has them
      mesh.updateWorldMatrix(true, false); W.copy(mesh.matrixWorld).invert(); mesh.matrixWorld.decompose(g, qm, s0); v1.copy(R.seat).applyMatrix4(W); q1.copy(qm).invert().multiply(R.turn); // and the bull's back, seen from here
      let w = 1;
      if (R.mode === 1) {
        read(GETON, T); w = sst(0, 0.1, T); const up = sst(0.1, LEAVE, T) * 0.42 - bump(0, 0.2, T) * 0.12;
        if (T < LEAVE) { v0.y += up; b.position.copy(v0); ql.copy(q0); last.copy(v0); }
        else { if (!st.left) { st.left = true; p0.copy(last); } const u = clamp((T - LEAVE) / (LAND - LEAVE), 0, 1), go = lerp(u, u * u * (3 - 2 * u), 0.5) * lerp(0.75, 1, u), rise = sst(0, 0.85, u); // hangs on the throw, then the rope takes over
          b.position.set(lerp(p0.x, v1.x, go), lerp(p0.y, v1.y, rise) + Math.sin(u ** 0.8 * Math.PI) * 1.15 - bump(1.08, 1.4, T) * 0.12, lerp(p0.z, v1.z, go) + bump(0, 0.7, u) * 0.35);
          eu.set(lerp(-0.25, 0.75, sst(0.1, 0.4, u)) - 1.05 * sst(0.45, 0.75, u) + 0.3 * sst(0.8, 1, u), e * 0.9 * bump(0.05, 0.75, u), -e * 0.75 * bump(0.1, 0.8, u)); q2.setFromEuler(eu); ql.copy(q0).slerp(q1, sst(0.35, 0.95, u)).multiply(q2); if (u >= 1) ql.slerp(q1, sst(1.1, 1.4, T)); last.copy(b.position); }
      } else if (R.mode === 2) { // sat on a landslide: one hand on the rope, the other up in the air
        const q = Math.sin(t * 7.5), q2n = Math.cos(t * 7.5), r = R.rock || 0; K.set([-0.45 + q * 0.28, 2.2 + q2n * 0.3 - (s.steer || 0) * 0.3, -0.45 + q2n * 0.25, -1.1 - r * 0.25, -0.15, 0.1 + r * 0.25, 0.03 - r * 0.12, 0.5, 0.2 + r * 0.15, 0.03 - r * 0.12, -0.5, 0.2 + r * 0.15, 0.06 + r * 0.3, 0.06 + r * 0.16, -0.08 - r * 0.3]);
        b.position.copy(v1); b.position.y += Math.max(0, r) * 0.07; ql.copy(q1).multiply(q2.setFromEuler(eu.set(0, 0, (s.steer || 0) * 0.16))); last.copy(b.position);
      } else {
        read(GETOFF, T); const gx = v0.x + e * 0.8, gz = v0.z + 0.12, u = clamp((T - 0.12) / 0.4, 0, 1), ph = (T - RUN) * 21; // the ground beside the horse
        if (T < 0.12) { b.position.copy(p0); b.position.y -= bump(0, 0.2, T) * 0.14; ql.copy(q1); }
        else if (T < GRAB) { const run = sst(0.54, 0.66, T) * (1 - sst(0.94, GRAB, T)), foot = 0.72 - bump(0.47, 0.64, T) * 0.3 + Math.abs(Math.sin(ph)) * 0.09 * run; g.set(lerp(p0.x, gx, sst(0, 1, u)), u < 1 ? lerp(p0.y, 0.72, u * u) + Math.sin(u * Math.PI) * 0.7 : foot, lerp(p0.z, gz, u) - bump(0.5, 0.95, T) * 0.25); b.position.copy(g);
          if (run > 0) for (const [k, sg] of [[2, 1], [3, -1]]) { const c = Math.sin(ph) * sg, d = Math.cos(ph) * sg; K[k * 3] = lerp(K[k * 3], 0.55 + c * 1.0, run); K[k * 3 + 1] = lerp(K[k * 3 + 1], -sg * 0.12, run); K[k * 3 + 2] = lerp(K[k * 3 + 2], 0.55 + Math.max(0, d) * 1.25, run); const a = (k - 2) * 3, reach = sst(0.8, 0.98, T); K[a] = lerp(K[a], lerp(-0.1 - c * 0.95, -1.65, reach), run); K[a + 1] = lerp(K[a + 1], sg * 0.18, run); K[a + 2] = lerp(K[a + 2], lerp(-1.25, 0.1, reach), run); }
          if (run > 0) { K[12] = lerp(K[12], 0.32, run); K[13] = lerp(K[13], 0.12, run); K[14] = lerp(K[14], -0.3, run); }
          ql.copy(q1).slerp(q2.set(0, 0, 0, 1), sst(0.1, 0.4, u)).multiply(q2.setFromEuler(eu.set(bump(0, 1, u) * -0.25 + 0.12 * run, -e * 0.3 * bump(0.1, 0.9, u) - e * 0.12 * run, 0))); }
        else { // both hands on the horn, one spring, a leg over
          const k = (T - GRAB) / (OFF - GRAB), over = sst(0.1, 0.92, k), far = e > 0 ? 3 : 2, nr = e > 0 ? 2 : 3, sF = far === 2 ? 1 : -1, V = bump(0.05, 0.95, k); b.position.set(lerp(gx, v0.x, over), lerp(0.72, v0.y, sst(0, 0.7, k)) + bump(0, 1, k) * 0.5 - bump(0.85, 1.1, k) * 0.08, lerp(gz, v0.z, over));
          K[0] = K[3] = lerp(-1.65, -0.9, k); K[1] = 0.15; K[4] = -0.15; K[2] = K[5] = 0.1 + V * 0.3; K[far * 3] = lerp(0.6, 0, k) + V * 0.6; K[far * 3 + 1] = sF * V * 1.5; K[far * 3 + 2] = 0.25 - V * 0.1; K[nr * 3] = lerp(0.8, 0, k) + V * 0.35; K[nr * 3 + 1] = sF * -0.1; K[nr * 3 + 2] = 0.2 + V * 0.4; K[12] = 0.25 + V * 0.5; K[13] = 0.15 + V * 0.15; K[14] = -0.2 - V * 0.4;
          ql.set(0, 0, 0, 1).slerp(q0, over).premultiply(q2.setFromEuler(eu.set(0.25 * V, 0, e * 0.55 * V))); w = 1 - sst(0.8, 1, k); if (k >= 0.98) m.settle = 1; }
        last.copy(b.position);
      }
      b.position.applyMatrix4(Mi); b.quaternion.copy(qb.invert().multiply(ql)); limbs(w);
    },
  };
}
