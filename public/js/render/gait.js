// How a horse moves. Pure maths: no DOM, no three.js.
//
//   phase = advance(phase, speed, dt)
//   const g = gait(phase, speed, { lead: 1 | -1 (or between, while changing legs), prev: lastPhase, out: createPose() })
//
// One full gallop stride: hind .00, second hind .13, first fore .28, leading fore .46, last hoof leaves about .58,
// then all four legs gather under the belly and the horse floats until 1.0.
//
// Two ideas hold it together:
//  * The trunk is a wave, not a rocker. The loins coil first, then the back, withers, neck and poll follow,
//    each later and softer, so the head stays almost still. Neck and head are aimed in the world, not added up joint by joint.
//  * Hooves are drawn as paths, not poses. Each hoof follows one smooth curve (continuous speed, no clamps);
//    while planted it goes back in a straight line with the ground. horse.js bends the real leg to reach it.
//
// Units are the rig's (metres / SCALE). Ground is y = 0, forward is +z. Angles are rotation.x in radians: positive tips the
// nose down and swings a hoof back.
export const SCALE = 1.16; // horse.js mesh scale: rig units -> metres
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mod1 = (v) => v - Math.floor(v);

// Strides per second. Past a real gallop the stride gets longer instead of the legs blurring.
const FREQ = [[0, 0], [1, 0.75], [3.5, 1.35], [8, 1.7], [16, 2.05], [36, 2.3], [56, 2.55]];
export const strideFreq = (v) => { if (v <= 1) return Math.max(0, v) * 0.75; let i = 0; while (i < FREQ.length - 2 && FREQ[i + 1][0] < v) i++; const a = FREQ[i], b = FREQ[i + 1]; return lerp(a[1], b[1], clamp((v - a[0]) / (b[0] - a[0]), 0, 1)); };
export const strideLength = (v) => (v > 0.01 ? v / strideFreq(v) : 0);
export const advance = (phase, speed, dt) => phase + strideFreq(speed) * dt;

// ---- hoof paths through the air: [z, y, hoof angle] at KU. u = 0 the hoof leaves .. 1 it lands. ----
// z is measured from the middle of the footprint, in rig units (gallop) or half-footprints (walk).
const KU = [0, 0.13, 0.27, 0.42, 0.57, 0.72, 0.87, 1], N = 8;
const FORE = [[-0.68, 0.24, 1.75], [-0.6, 0.5, 2.35], [-0.24, 0.6, 2.15], [0.22, 0.52, 1.3], [0.62, 0.42, 0.3], [0.78, 0.22, -0.3]];
const HIND = [[-0.86, 0.22, 1.55], [-0.9, 0.42, 1.95], [-0.55, 0.44, 1.7], [-0.06, 0.34, 1.0], [0.42, 0.25, 0.25], [0.68, 0.14, -0.25]];
const WALK_Z = [-1.12, -0.86, -0.25, 0.42, 0.92, 1.12], WALK_F = [0.1, 0.24, 0.32, 0.27, 0.15, 0.05], WALK_H = [0.07, 0.15, 0.18, 0.14, 0.09, 0.04], WALK_A = [0.95, 1.1, 0.85, 0.45, 0.1, -0.1];
const kz = new Float64Array(N), ky = new Float64Array(N), kh = new Float64Array(N), cp = new Float64Array(N), dp = new Float64Array(N), mm = new Float64Array(N);
function spline(y, s0, s1, u) { // clamped cubic spline: smooth through every key, with the slope given at both ends
  const h0 = KU[1]; cp[0] = 0.5; dp[0] = (3 / h0) * ((y[1] - y[0]) / h0 - s0);
  for (let i = 1; i < N - 1; i++) { const a = KU[i] - KU[i - 1], b = KU[i + 1] - KU[i], w = 2 * (a + b) - a * cp[i - 1]; cp[i] = b / w; dp[i] = (6 * ((y[i + 1] - y[i]) / b - (y[i] - y[i - 1]) / a) - a * dp[i - 1]) / w; }
  const hn = 1 - KU[N - 2]; mm[N - 1] = (6 * (s1 - (y[N - 1] - y[N - 2]) / hn) - hn * dp[N - 2]) / (2 * hn - hn * cp[N - 2]);
  for (let i = N - 2; i >= 0; i--) mm[i] = dp[i] - cp[i] * mm[i + 1];
  let i = 0; while (i < N - 2 && KU[i + 1] < u) i++; const h = KU[i + 1] - KU[i], A = (KU[i + 1] - u) / h, B = 1 - A;
  return A * y[i] + B * y[i + 1] + (((A * A * A - A) * mm[i] + (B * B * B - B) * mm[i + 1]) * h * h) / 6;
}

// Hoof order everywhere: 0 fore left, 1 fore right, 2 hind left, 3 hind right (same as horse.js LEGS).
const mkLeg = () => ({ x: 0, y: 0, z: 0, hoof: 0, load: 0 });
export const createPose = () => ({ legs: [mkLeg(), mkLeg(), mkLeg(), mkLeg()], body: { lift: 0, pitch: 0, roll: 0, yaw: 0, surge: 0 }, hips: { x: 0, y: 0, z: 0 }, chest: { x: 0, y: 0, z: 0 }, neck: [0, 0], head: 0, contact: [false, false, false, false], strike: 0, duty: 0, sweep: 0 });

// Footfall offsets per gait: first hind, second hind, first fore, leading fore. They slide into one another
// as speed changes, which is how a real horse goes from trot to canter to gallop.
const OFF = [[0, 0.5, 0.5, 1.0], [0, 0.3, 0.31, 0.6], [0, 0.13, 0.28, 0.46]];
const shared = createPose(), off = [0, 0, 0, 0];

export function gait(phase, speed, opts = {}) {
  const o = opts.out || shared, v = Math.max(0, speed), f = Math.max(strideFreq(v), 1e-3), lead = clamp(opts.lead ?? 1, -1, 1);
  const cant = sst(4.5, 9, v), gal = sst(8.5, 16, v), go = sst(0, 1, v), a = sst(2, 12, v), drive = gal * lerp(0.9, 1.1, sst(14, 46, v)) + (cant - gal) * 0.7, trot = go * (1 - cant);
  // Ground covered while a hoof is down. At racing speed a true footprint would last under two frames, so it is held a little longer.
  const travel = v / SCALE / f, most = lerp(lerp(0.8, 0.98, cant), 1.08, gal), duty = clamp(most / Math.max(travel, 1e-3), 0.112, 0.56), sweep = Math.min(travel * duty, most) * go;
  o.duty = duty; o.sweep = sweep;
  // Which side leads. lead=1: right fore reaches furthest, left hind lands first.
  const L = lead * 0.5 + 0.5, base = (k) => lerp(lerp(OFF[0][k], OFF[1][k], cant), OFF[2][k], gal), h1 = base(0), h2 = base(1), f1 = base(2), f2 = base(3);
  off[0] = lerp(f2, f1, L); off[1] = lerp(f1, f2, L); off[2] = lerp(h2, h1, L); off[3] = lerp(h1, h2, L);
  const c = (at) => Math.cos(TAU * (phase - at)), c2 = (at) => Math.cos(TAU * 2 * (phase - at)), s = (at) => Math.sin(TAU * (phase - at));

  // ---- trunk: rises into the float (.80), sinks as the legs carry (.30); the wave runs croup -> withers ----
  const B = o.body;
  B.lift = -0.075 * cant + drive * (0.06 * c(0.8) + 0.007 * c2(0.8)) + trot * (0.02 * c2(0.3) - 0.02);
  B.pitch = drive * 0.04 * c(0.55);
  B.surge = drive * 0.008 * c(0.35);
  o.hips.x = drive * (-0.04 - 0.15 * c(0.92) + 0.02 * c2(0.45)); // loins coil and tuck under, then open out
  o.chest.x = drive * 0.03 * c(0.02);                              // the back rounds just after them
  B.roll = lead * drive * 0.026 * s(0.04) + trot * 0.025 * s(0);
  B.yaw = lead * drive * 0.02 * c(0.2);
  o.hips.z = -lead * drive * 0.06 * s(0.06) + trot * 0.05 * s(0); o.hips.y = lead * drive * 0.035 * c(0.12);
  o.chest.z = lead * drive * 0.035 * s(0.3); o.chest.y = -lead * drive * 0.03 * c(0.38);
  // ---- neck and head: a level line in the world plus what is left of the wave, later and softer at each joint ----
  const under = B.pitch + o.chest.x, n1 = drive * (0.36 + 0.05 * c(0.62)) + trot * 0.03 * c2(0.1), n2 = drive * (0.6 + 0.04 * c(0.71)) + trot * 0.03 * c2(0.13), hd = drive * 0.02 * c(0.8);
  o.neck[0] = n1 - under; o.neck[1] = n2 - n1; o.head = hd - n2;

  // ---- hooves ----
  o.strike = 0;
  for (let i = 0; i < 4; i++) {
    const fore = i < 2, side = i % 2 ? -1 : 1, G = o.legs[i], K = fore ? FORE : HIND, p = mod1(phase - off[i]), half = sweep / 2, planted = go > 0 && p < duty;
    const mid = fore ? lerp(0.467, 0.5, a) : lerp(-0.657, -0.66, a), up = lerp(0.4, 0.95, a) * go, down = -0.14 * a, heel = 0.03 * a;
    let y, z, hoof; G.load = 0;
    if (planted) {
      const q = p / duty, r = clamp((q - 0.35) / 0.65, 0, 1); G.load = Math.sin(Math.PI * q);
      z = half - sweep * q; hoof = down * (1 - sst(0, 0.5, q)) + up * r * r; y = heel * (1 - q) * (1 - q);
    } else {
      const u = (p - duty) / (1 - duty), k0 = (1 - duty) / duty, back = -sweep * k0, wf = fore ? WALK_F : WALK_H;
      kz[0] = -half; ky[0] = 0; kh[0] = up; kz[7] = half; ky[7] = heel; kh[7] = down;
      for (let k = 0; k < 6; k++) { const g = K[k]; kz[k + 1] = lerp(WALK_Z[k] * half, g[0], a); ky[k + 1] = lerp(wf[k] * go, g[1], a); kh[k + 1] = lerp(WALK_A[k] * go, g[2], a); }
      z = spline(kz, back, back, u); y = Math.max(0, spline(ky, lerp(0.3, 1.2, a) * go, -2 * heel * k0 * 0.8, u)); hoof = spline(kh, (up * 2 * k0) / 0.65 * 0.8, 0, u);
    }
    const air = planted ? 0 : Math.sin(Math.PI * clamp((p - duty) / (1 - duty), 0, 1));
    G.y = y; G.z = mid + z; G.hoof = hoof; G.x = side * ((fore ? 0.163 : 0.171) + a * (fore ? -0.045 + air * air * 0.05 : -0.05 + air * air * 0.09)); // land near the midline, swing round the other pair
    o.contact[i] = planted;
    if (opts.prev !== undefined && v > 0.8 && Math.floor(phase - off[i]) > Math.floor(opts.prev - off[i])) o.strike |= 1 << i;
  }
  return o;
}

// Which foreleg should lead for a given turn. Horses lead with the inside leg and change legs in the air.
// Returns the new lead value to keep and pass back in; steer > 0 is a right turn.
export function chooseLead(lead, want, steer, dt) {
  if (Math.abs(steer) > 0.4) want = Math.sign(steer); return { want, lead: lead + clamp(want - lead, -dt * 3.2, dt * 3.2) };
}
