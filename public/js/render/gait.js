// How a horse moves. Pure maths: no DOM, no three.js. Read off slow-motion footage of a racehorse, one full
// stride: hind .00, hind .13, fore .28, leading fore .46, last hoof leaves about .79, then all four legs
// bunch under the belly. Swing poses come from the footage; planted hooves are solved so they stay put.
//
//   phase = advance(phase, speed, dt)
//   const g = gait(phase, speed, { lead: 1 | -1 (or between, to change legs), prev: lastPhase })
//
// All angles are bone rotation.x in radians in horse.js's skeleton (positive tips forward / swings a leg back).
export const SCALE = 1.16; // horse.js mesh scale: rig units -> metres
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ramp = (T, v) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < v) i++; return lerp(T[i][1], T[i + 1][1], sst(T[i][0], T[i + 1][0], v)); };
const mod1 = (v) => v - Math.floor(v);

// Strides per second. Past a real gallop the stride gets longer rather than the legs blurring.
const FREQ = [[0, 0], [1, 0.75], [3.5, 1.4], [8, 1.75], [16, 2.25], [36, 2.95], [56, 3.35]];
export const strideFreq = (speed) => (speed <= 1 ? Math.max(0, speed) * 0.75 : ramp(FREQ, speed));
export const strideLength = (speed) => (speed > 0.01 ? speed / strideFreq(speed) : 0);
export const advance = (phase, speed, dt) => phase + strideFreq(speed) * dt;

// Rig: lengths and rest directions. Direction angle: 0 = straight down, positive = lower end behind.
const FL = [0.5708, 0.4401, 0.1803], FB = [0.0526, 0.0227, -0.3393];                    // forearm, cannon, pastern+hoof
const HL = [0.4123, 0.4601, 0.4045, 0.1803], HB = [-0.245, 0.8315, -0.1489, -0.3393];   // thigh, gaskin, cannon, pastern+hoof
const TOE = 0.09;

// Swing, u = 0 (hoof leaves) .. 1 (hoof lands). Directions read from the clip.
const FORE = [[0, 0.56, 0.62, 0.95], [0.06, 0.52, 1.05, 1.5], [0.12, 0.42, 1.5, 2.0], [0.2, 0.14, 1.9, 2.45], [0.29, -0.18, 1.94, 2.5], [0.38, -0.48, 1.68, 2.2], [0.46, -0.7, 1.34, 1.8], [0.53, -0.92, 0.96, 1.35], [0.6, -1.22, 0.5, 0.85], [0.67, -1.34, 0.12, 0.45], [0.74, -1.24, -0.38, -0.02], [0.81, -1.12, -0.78, -0.3], [0.89, -0.98, -0.94, -0.42], [0.95, -0.84, -0.84, -0.36], [1, -0.62, -0.61, -0.22]];
const HIND = [[0, -0.08, 1.0, 0.5, 0.85], [0.07, -0.06, 1.12, 0.76, 1.35], [0.15, -0.1, 1.22, 1.0, 1.75], [0.25, -0.18, 1.32, 1.04, 1.8], [0.35, -0.32, 1.42, 0.82, 1.5], [0.44, -0.46, 1.42, 0.5, 1.1], [0.52, -0.62, 1.3, 0.12, 0.7], [0.6, -0.8, 1.08, -0.36, 0.25], [0.68, -1.0, 0.78, -0.76, -0.05], [0.77, -1.16, 0.5, -0.98, -0.25], [0.86, -1.22, 0.32, -0.96, -0.38], [0.94, -1.14, 0.2, -0.8, -0.3], [1, -1.0, 0.14, -0.62, -0.18]];
const STAND_F = [0.0526, 0.0227, 0], STAND_H = [-0.245, 0.8315, -0.1489, 0];
const HCAN = [[0, -0.62], [0.3, -0.46], [0.55, -0.26], [0.8, 0.1], [1, 0.5]]; // hind cannon while planted
function table(T, u, out) { // Catmull-Rom with uneven keys
  let i = 0; while (i < T.length - 2 && T[i + 1][0] < u) i++; const b = T[i], c = T[i + 1], a = T[i - 1] || b, d = T[i + 2] || c, h = c[0] - b[0], t = clamp((u - b[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
  for (let k = 1; k < b.length; k++) { const m0 = a === b ? (c[k] - b[k]) : ((c[k] - a[k]) / (c[0] - a[0])) * h, m1 = d === c ? (c[k] - b[k]) : ((d[k] - b[k]) / (d[0] - b[0])) * h; out[k - 1] = (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1; }
  return out;
}
const rotY = (y, z, a) => y * Math.cos(a) - z * Math.sin(a), rotZ = (y, z, a) => y * Math.sin(a) + z * Math.cos(a);

// Hoof order everywhere: 0 fore left, 1 fore right, 2 hind left, 3 hind right (same as horse.js LEGS).
const mkLeg = (n) => ({ a: new Float32Array(n), z: 0, dy: 0, dz: 0, hoofY: 0, hoofZ: 0, load: 0 });
export const createPose = () => ({ legs: [mkLeg(3), mkLeg(3), mkLeg(4), mkLeg(4)], body: { lift: 0, pitch: 0, roll: 0, yaw: 0, surge: 0 }, hips: { x: 0, y: 0, z: 0 }, chest: { x: 0, y: 0, z: 0 }, neck: [0, 0], head: 0, tail: [0, 0, 0], tailSide: [0, 0, 0], rider: { lift: 0, pitch: 0, arms: 0, elbows: 0, roll: 0 }, contact: [false, false, false, false], strike: 0, duty: 0 });

// Footfall offsets per gait: first hind, second hind, first fore, leading fore. They slide into one another
// as speed changes, which is how a real horse goes from trot to canter to gallop.
const OFF = [[0, 0.5, 0.5, 1.0], [0, 0.3, 0.31, 0.6], [0, 0.127, 0.283, 0.46]];
const shared = createPose(), S = [0, 0, 0, 0], S0 = [0, 0, 0, 0], S1 = [0, 0, 0, 0], off = [0, 0, 0, 0];

export function gait(phase, speed, opts = {}) {
  const o = opts.out || shared, v = Math.max(0, speed), vb = v / SCALE, f = Math.max(strideFreq(v), 1e-3), lead = clamp(opts.lead ?? 1, -1, 1);
  const cant = sst(5, 8.5, v), gal = sst(9, 15, v), run = cant, go = sst(0, 1, v), a = go * lerp(0.42, 1, sst(2, 13, v)), drive = gal * lerp(0.92, 1.12, sst(14, 40, v)) + (cant - gal) * 0.7;
  // Reach on the ground, and the share of the stride that takes at this speed.
  const most = lerp(lerp(0.92, 1.12, cant), lerp(1.3, 1.36, sst(16, 40, v)), gal), travel = vb / f, duty = clamp(most / Math.max(travel, 1e-3), 0.115, 0.56), sweep = Math.min(travel * duty, most) * go;
  o.duty = duty;
  // Which side leads. lead=1: right fore reaches furthest, left hind lands first.
  const L = lead * 0.5 + 0.5, base = (k) => lerp(lerp(OFF[0][k], OFF[1][k], cant), OFF[2][k], gal), h1 = base(0), h2 = base(1), f1 = base(2), f2 = base(3);
  off[0] = lerp(f2, f1, L); off[1] = lerp(f1, f2, L); off[2] = lerp(h2, h1, L); off[3] = lerp(h1, h2, L);
  const c = (at) => Math.cos(TAU * (phase - at)), c2 = (at) => Math.cos(TAU * 2 * (phase - at)), trot = go * (1 - cant);

  // ---- trunk ----
  const B = o.body;
  B.lift = -0.055 * run + drive * 0.05 * c(0.9) + trot * (0.022 * c2(0.3) - 0.02);
  B.pitch = drive * (0.075 * c(0.47) + 0.015 * c2(0.4));          // rump up as the forelegs load, forehand up as the hinds drive
  B.surge = drive * 0.035 * c(0.35);
  o.hips.x = drive * (-0.05 - 0.23 * c(0.94) + 0.04 * c2(0.45));   // loins coil and tuck under, then open out
  o.chest.x = drive * 0.05 * c(0.55);
  const rock = Math.sin(TAU * (phase - 0.02)), sway = lead;
  B.roll = drive * 0.045 * rock * sway + trot * 0.03 * Math.sin(TAU * phase);
  B.yaw = drive * 0.035 * c(0.2) * sway;
  o.hips.z = -drive * 0.105 * Math.sin(TAU * (phase - 0.06)) * sway + trot * 0.05 * Math.sin(TAU * phase); o.hips.y = drive * 0.06 * c(0.12) * sway;
  o.chest.z = drive * 0.06 * Math.sin(TAU * (phase - 0.36)) * sway; o.chest.y = -drive * 0.05 * c(0.38) * sway;
  // ---- neck, head, tail: out and down while the forelegs carry, up as the quarters come under ----
  o.neck[0] = drive * (0.19 + 0.12 * c(0.46)) + trot * 0.03 * c2(0.1); o.neck[1] = drive * (0.13 + 0.1 * c(0.5)); o.head = -drive * (0.3 + 0.15 * c(0.5)) - B.pitch * 0.6 - trot * 0.03 * c2(0.15);
  o.tail[0] = drive * (0.5 + 0.05 * c(0.62)) + trot * 0.15 - 0.85 * (B.pitch + o.hips.x); o.tail[1] = drive * (0.3 + 0.12 * c(0.72)) + trot * 0.08; o.tail[2] = drive * (0.2 + 0.2 * c(0.84));
  o.tailSide[0] = drive * 0.16 * Math.sin(TAU * (phase - 0.14)) * sway; o.tailSide[1] = drive * 0.26 * Math.sin(TAU * (phase - 0.26)) * sway + trot * 0.1 * Math.sin(TAU * phase); o.tailSide[2] = drive * 0.34 * Math.sin(TAU * (phase - 0.4)) * sway;

  // ---- legs ----
  const py = 1.15 + B.lift, pz = B.surge, P = B.pitch; o.strike = 0;
  for (let i = 0; i < 4; i++) {
    const fore = i < 2, side = i % 2 ? -1 : 1, G = o.legs[i], turn = fore ? o.chest : o.hips, R = P + turn.x, p = mod1(phase - off[i]);
    // where this leg hangs from
    const by = fore ? 0.19 : 0.21, bz = fore ? 0.34 : -0.36, jy = fore ? -0.16 : -0.08, jz = fore ? 0.24 : -0.26, x = side * (fore ? 0.18 : 0.19);
    let Y = py + rotY(by, bz, P) + rotY(jy, jz, R) + x * Math.sin(turn.z + B.roll), Z = pz + rotZ(by, bz, P) + rotZ(jy, jz, R) - x * Math.sin(turn.y + B.yaw);
    const Y0 = Y, Z0 = Z, mid = lerp(fore ? 0.6153 : -0.7357, fore ? 0.62 : -0.6, sst(0.5, 11, v)), front = mid + sweep / 2, back = mid - sweep / 2, planted = go > 0 && p < duty, stand = fore ? STAND_F : STAND_H, T = fore ? FORE : HIND, n = fore ? 3 : 4;
    let hy, hz, hoof, can = 0; G.load = 0;
    // shoulder blades and hips glide with the leg, which is where a horse gets its reach
    const reachK = clamp(sweep / 1.3, 0, 1), glide = fore ? 0.13 : 0.09;
    if (planted) {
      const q = p / duty; G.load = Math.sin(Math.PI * q); hoof = lerp(-0.2 * a * (1 - sst(0, 0.16, q)), 0.8 * a, sst(0.62, 1, q)); hy = TOE * Math.sin(Math.max(0, hoof)) + (hoof < 0 ? TOE * Math.sin(-hoof) * 0.9 : 0); hz = front - sweep * q;
      Z += glide * reachK * Math.cos(Math.PI * q); if (!fore) can = lerp(stand[2], table(HCAN, q, S1)[0], a);
    } else {
      const u = (p - duty) / (1 - duty), e = sst(0, 1, u); table(T, u, S); const T0 = T[0], T1 = T[T.length - 1];
      for (let k = 0; k < n; k++) { S[k] = lerp(stand[k], S[k], a); S0[k] = lerp(stand[k], T0[k + 1], a); S1[k] = lerp(stand[k], T1[k + 1], a); }
      Z -= glide * reachK * Math.cos(Math.PI * u);
      // footage pose, bent so it leaves and meets the ground exactly where the planted phase has the hoof
      const len = fore ? FL : HL, bind = fore ? FB : HB, fy = (q) => { let s = 0; for (let k = 0; k < n - 1; k++) s -= Math.cos(q[k]) * len[k]; return s; }, fz = (q) => { let s = 0; for (let k = 0; k < n - 1; k++) s -= Math.sin(q[k]) * len[k]; return s; };
      const hoofAt = (h, w) => { const d = bind[n - 1] + h; return w ? -Math.sin(d) * len[n - 1] : -Math.cos(d) * len[n - 1]; };
      hoof = S[n - 1]; const lo = 0.8 * a, st = -0.2 * a; hoof += (lo - S0[n - 1]) * (1 - sst(0, 0.18, u)) + (st - S1[n - 1]) * sst(0.8, 1, u);
      const lift0 = TOE * Math.sin(lo), lift1 = TOE * Math.sin(-st) * 0.9;
      const e0y = lift0 - (Y0 + fy(S0) + hoofAt(lo, 0)), e0z = back - (Z0 - glide * reachK + fz(S0) + hoofAt(lo, 1)), e1y = lift1 - (Y0 + fy(S1) + hoofAt(st, 0)), e1z = front - (Z0 + glide * reachK + fz(S1) + hoofAt(st, 1));
      hy = Y + fy(S) + hoofAt(hoof, 0) + lerp(e0y, e1y, e); hz = Z + fz(S) + hoofAt(hoof, 1) + lerp(e0z, e1z, e);
      const clear = TOE * Math.abs(Math.sin(hoof)) + 0.05 * a * Math.min(1, Math.min(u, 1 - u) * 9); if (hy < clear) hy = clear;
      if (!fore) can = S[2] + (lerp(stand[2], 0.5, a) - S0[2]) * (1 - e) + (lerp(stand[2], -0.62, a) - S1[2]) * e;
    }
    // solve: hoof -> fetlock -> (hock) -> two-bone reach
    const pd = (fore ? FB[2] : HB[3]) + hoof, ey0 = hy + Math.cos(pd) * 0.1803, ez0 = hz + Math.sin(pd) * 0.1803;
    let l1, l2, ey = ey0, ez = ez0; if (fore) { l1 = FL[0]; l2 = FL[1]; } else { l1 = HL[0]; l2 = HL[1]; }
    const aim = () => { if (!fore) { ey = ey0 + Math.cos(can) * HL[2]; ez = ez0 + Math.sin(can) * HL[2]; } return Math.hypot(ey - Y, ez - Z); };
    // The foreleg carries as a straight pillar: the shoulder blade slides up or down over it, not the knee.
    if (fore) { const u = planted ? 0 : (p - duty) / (1 - duty), w = a * (planted ? 1 : Math.max(1 - sst(0, 0.12, u), sst(0.8, 0.96, u))), dz = ez - Z, L2 = (l1 + l2) * 0.994, h = L2 * L2 - dz * dz; if (h > 0) Y += clamp(ey + Math.sqrt(h) - Y, -0.17, 0.2) * w; }
    let D = aim(); const max = (l1 + l2) * 0.9985;
    if (!fore && D > max) for (let k = 0; k < 6 && D > max; k++) { const s0 = D, was = can; can += 0.08; if (aim() > s0) can = was - 0.08; D = aim(); if (D >= s0) { can = was; D = aim(); break; } } // open the hock before stretching
    if (D > max) { const k = (D - max) / D; Y += (ey - Y) * k; Z += (ez - Z) * k; D = max; }
    const Du = Math.max(D, Math.abs(l1 - l2) + 0.06), dir = Math.atan2(-(ez - Z), -(ey - Y)), A = Math.acos(clamp((l1 * l1 + Du * Du - l2 * l2) / (2 * l1 * Du), -1, 1)), K = Math.acos(clamp((l1 * l1 + l2 * l2 - Du * Du) / (2 * l1 * l2), -1, 1));
    const d1 = dir - A, d2 = d1 + Math.PI - K; // knee and stifle both point forward
    if (fore) { const r1 = d1 - FB[0], r2 = d2 - FB[1]; G.a[0] = r1 - R; G.a[1] = r2 - r1; G.a[2] = hoof - r2; }
    else { const r1 = d1 - HB[0], r2 = d2 - HB[1], r3 = can - HB[2]; G.a[0] = r1 - R; G.a[1] = r2 - r1; G.a[2] = r3 - r2; G.a[3] = hoof - r3; }
    G.dy = rotY(Y - Y0, Z - Z0, -R); G.dz = rotZ(Y - Y0, Z - Z0, -R); G.hoofY = hy; G.hoofZ = hz;
    // from behind: legs land close to the midline and swing slightly outward round the other pair
    const air = planted ? 0 : Math.sin(Math.PI * clamp((p - duty) / (1 - duty), 0, 1)); G.z = side * a * (fore ? -0.035 + air * 0.07 : -0.05 + air * 0.13) - (turn.z + B.roll) * 0.8;
    o.contact[i] = planted;
    if (opts.prev !== undefined && v > 0.8 && Math.floor(phase - off[i]) > Math.floor(opts.prev - off[i])) o.strike |= 1 << i;
  }
  // ---- rider: stays level while the horse works underneath ----
  const seatRise = B.lift + 0.055 * run + 0.06 * Math.sin(P); o.rider.lift = drive * 0.05 - seatRise * 0.8 * run + trot * 0.045 * (0.5 + 0.5 * Math.sin(TAU * phase)); o.rider.pitch = -P * 0.9; o.rider.roll = -(B.roll) * 0.85;
  o.rider.arms = -drive * (0.1 + 0.2 * c(0.47)); o.rider.elbows = drive * 0.22 * c(0.47);
  return o;
}

// Which foreleg should lead for a given turn. Horses lead with the inside leg and change legs in the air.
// Returns the new lead value to keep and pass back in; steer > 0 is a right turn.
export function chooseLead(lead, want, steer, dt) {
  if (Math.abs(steer) > 0.3) want = Math.sign(steer); return { want, lead: lead + clamp(want - lead, -dt * 7, dt * 7) };
}
