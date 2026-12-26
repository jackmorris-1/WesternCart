// What makes a moose a moose. Every mount shares the horse's skeleton, so gallop, drift, jumps, tricks and falls all work the same for everybody;
// here each one gets its own muscle volumes, head gear, markings and way of moving. Looks only: speed and handling are identical (world.js never sees this file).
//   sculpt(VOL)  returns the volumes to polygonise ([ax,ay,az, bx,by,bz, ra, rb, blend, xScale], see horse.js)
//   dress(b, k)  adds antlers, horns, ears, beard... k = { coat, mane, look, tube, hit, bodyW, ... } from buildGeometry
//   tint(q, c, k) paints the coat at a point
//   move         how it carries itself, read by animate() in horse.js
import * as THREE from '/vendor/three/build/three.module.js';
const C = (h) => new THREE.Color(h), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.clone().lerp(b, clamp(t, 0, 1)), mul = (c, k) => c.clone().multiplyScalar(k), H = [['head', 1]];
// groups of horse volumes, by index in VOL
const PART = { torso: [0, 1, 2, 3], rump: [4, 6, 7], breast: [5], leg: [8, 9, 10, 13], shoulder: [11, 12, 14], neck: [15, 16], crest: [17, 18], strap: [19], skull: [20, 21, 27], muzzle: [22, 23, 24, 25, 26], dock: [28] };
const shape = (VOL, k, more = [], drop = []) => { const out = VOL.map((v) => v.slice()); for (const p in k) for (const i of PART[p]) { out[i][6] *= k[p]; out[i][7] *= k[p]; } const no = new Set(drop.flatMap((p) => PART[p])); return [...out.filter((_, i) => !no.has(i)), ...more]; };
const both = (f) => { f(1); f(-1); };
const BONE = C('#e6cfa2'), TIP = C('#fff3d8'), DARK = C('#3a2a20');

// a leafy pair of ears held out sideways, lighter inside
const ears = (b, k, len, wide, up) => both((x) => { k.tube([[0.07 * x, 2.18, 1.1], [(0.07 + len * 0.55) * x, 2.2 + up * 0.6, 1.07], [(0.07 + len) * x, 2.2 + up, 1.06]], [0.03, wide, 0.006], mul(k.coat, 0.8), mul(k.coat, 0.55), H); k.tube([[0.09 * x, 2.185, 1.125], [(0.07 + len * 0.55) * x, 2.2 + up * 0.6, 1.1], [(0.07 + len * 0.85) * x, 2.2 + up * 0.85, 1.09]], [0.01, wide * 0.6, 0.004], C('#e8c3a4'), C('#e8c3a4'), H); });
const eyes = (b, k, dir = [1, 0.12, 0.42], r = 0.03, from = [0, 2.1, 1.27], w = H) => both((x) => { const p = k.hit(from, [dir[0] * x, dir[1], dir[2]]); b.tile = null; b.rough = 0.25; k.ball(p, r, C('#120a08'), w); k.ball([p[0] + r * 0.5 * x, p[1] + r * 0.45, p[2] + r * 0.55], r * 0.36, C('#fff8ea'), w); b.rough = 0.6; b.tile = 'hair'; });
const nose = (k, c = C('#160d0a'), w = H, y = 1.8, z = 1.7, spread = 0.034) => both((x) => { const p = k.hit([spread * x, y, z - 0.05], [0.7 * x, 0.1, 0.9]); k.ball(p, 0.017, c, w); });
// short tail that flicks up white
const scut = (b, k, c, len = 0.2, r = 0.06) => k.tube([[0, 1.46, -1.0], [0, 1.44, -1.1], [0, 1.36, -1.1 - len * 0.6], [0, 1.26, -1.1 - len]], [r * 0.7, r, r * 0.9, 0.008], c, mul(c, 0.9), [['tail1', 1]]);
// shaggy hair hanging under the neck
const beard = (b, k, c, len, n = 16, a = 0, z = 1) => { for (let i = 0; i < n; i++) { const t = lerp(a, z, (i + 0.5) / n), y = lerp(1.2, 1.94, t), zz = lerp(0.78, 1.2, t), l = len * (0.75 + k.rnd() * 0.5) * (0.55 + Math.sin(t * Math.PI) * 0.6), x = (k.rnd() - 0.5) * 0.16, w = [[t < 0.35 ? 'chest' : t < 0.75 ? 'neck1' : 'neck2', 1]]; k.tube([[x, y + 0.05, zz - 0.09], [x * 1.25, y - l * 0.35, zz + 0.0], [x * 1.1, y - l, zz - 0.05]], [0.05, 0.045, 0.004], mul(c, 0.8 + k.rnd() * 0.4), mul(c, 0.75), w); } };
const antler = (k, beam, r, tines, c = BONE) => { const T = k.b.tile; k.b.tile = 'horn'; both((x) => { const m = (p) => [p[0] * x, p[1], p[2]]; k.tube(beam.map(m), beam.map((_, i) => lerp(r, r * 0.28, i / (beam.length - 1))), c, TIP, H); for (const [a, ...rest] of tines) k.tube([a, ...rest].map(m), [r * 0.62, ...rest.map((_, i) => lerp(r * 0.5, 0.004, (i + 1) / rest.length))], c, TIP, H); }); k.b.tile = T; };
const patch = (q, x, y, z, r) => sst(r, r * 0.8, Math.hypot(q.x - x, q.y - y, q.z - z));

export const MOUNTS = {
  horse: { name: 'Horse' },
  deer: {
    name: 'Deer', leg: 0.86, sculpt: (V) => shape(V, { torso: 0.95, rump: 0.86, breast: 0.86, leg: 0.78, shoulder: 0.84, neck: 0.74, skull: 0.9, muzzle: 0.76, strap: 0.6 }, [], ['crest', 'dock']),
    tint: (q, c, k) => { const w = C('#f6e8d2'); c = mix(c, w, sst(1.12, 1.0, q.y) * sst(-0.7, -0.4, q.z) * sst(0.6, 0.3, q.z)); if (q.z > 0.5 && q.z < 1.25) c = mix(c, w, sst(0.0, 0.1, (q.z - 0.52) * 0.85 - (q.y - 1.25) * 0.62 + 0.02)); if (q.z > 1.45 && q.y < 1.83) c = mix(c, w, 0.8); if (q.z < -0.86) c = mix(c, w, 0.85);
      if (q.y > 1.12 && q.z < 0.62 && q.z > -0.95) { const u = q.z * 7.4, v = q.y * 8.6 + (Math.floor(u) % 2 ? 0.5 : 0), d = Math.hypot((u - Math.floor(u) - 0.5) / 7.4, (v - Math.floor(v) - 0.5) / 8.6); c = mix(c, w, sst(0.03, 0.022, d)); } return c; },
    dress: (b, k) => { ears(b, k, 0.24, 0.062, 0.1); eyes(b, k, [1, 0.12, 0.42], 0.034); nose(k); k.ball([0, 1.8, 1.745], 0.036, C('#1c1210'), H); scut(b, k, C('#fbf1de'), 0.22, 0.075);
      antler(k, [[0.05, 2.23, 1.14], [0.14, 2.38, 1.04], [0.27, 2.56, 1.0], [0.33, 2.76, 1.08], [0.28, 2.9, 1.2]], 0.026, [[[0.12, 2.36, 1.05], [0.13, 2.46, 1.16], [0.12, 2.57, 1.2]], [[0.27, 2.56, 1.0], [0.27, 2.7, 0.95], [0.25, 2.84, 0.94]], [[0.32, 2.72, 1.06], [0.38, 2.86, 1.05], [0.39, 2.97, 1.08]]]); },
    move: { neck: -0.12, head: 0.1, bound: 0.2, rock: 0.1, cadence: 1.12, leap: 0.14, nod: 0.05 },
  },
  reindeer: {
    name: 'Reindeer', leg: 1.0, sculpt: (V) => shape(V, { rump: 0.95, leg: 0.9, neck: 1.02, skull: 0.95, muzzle: 0.98 }, [[0, 1.3, 0.84, 0, 1.68, 1.08, 0.17, 0.12, 0.09, 0.85]], ['crest', 'dock']),
    tint: (q, c) => { const w = C('#f2ece2'); if (q.z > 0.4 && q.z < 1.3) c = mix(c, w, sst(0.55, 0.85, q.z) * sst(2.12, 1.95, q.y) * 0.9); c = mix(c, w, sst(1.08, 0.98, q.y) * sst(-0.8, -0.6, q.z) * sst(0.55, 0.3, q.z) * 0.8); if (q.z < -0.88) c = mix(c, w, 0.85); if (q.z > 1.5) c = mix(c, C('#55453c'), 0.5); return c; },
    dress: (b, k) => { ears(b, k, 0.17, 0.048, 0.03); eyes(b, k); b.rough = 2; k.ball([0, 1.815, 1.745], 0.062, C('#ff2a1a'), H); b.rough = 0.6; beard(b, k, C('#f4eee4'), 0.26, 18); scut(b, k, C('#fbf6ee'), 0.18, 0.075);
      for (let i = 0; i < 9; i++) { const an = (i - 4) * 0.36; const p = k.hit([0, 1.42, 0.62], [Math.sin(an), -0.25 + Math.cos(an) * -0.35, 0.55]); b.rough = 0.3; k.ball(p, 0.042, C('#ffc531'), [['chest', 0.6], ['neck1', 0.4]]); b.rough = 0.6; } // a collar of bells
      antler(k, [[0.05, 2.23, 1.14], [0.13, 2.42, 0.98], [0.28, 2.66, 0.84], [0.4, 2.92, 0.9], [0.42, 3.12, 1.08], [0.36, 3.24, 1.24]], 0.03, [[[0.07, 2.28, 1.1], [0.07, 2.38, 1.27], [0.05, 2.36, 1.42], [0.03, 2.44, 1.52]], [[0.16, 2.46, 0.96], [0.24, 2.56, 1.12], [0.26, 2.7, 1.22]], [[0.4, 2.94, 0.91], [0.47, 3.06, 0.84], [0.5, 3.18, 0.84]], [[0.42, 3.08, 1.04], [0.5, 3.2, 1.06], [0.54, 3.33, 1.1]], [[0.4, 3.16, 1.13], [0.43, 3.3, 1.18], [0.44, 3.42, 1.24]], [[0.29, 2.68, 0.84], [0.3, 2.78, 0.72], [0.3, 2.88, 0.68]]], C('#b98d5e')); },
    move: { neck: 0.06, head: -0.06, bound: 0.08, rock: 0.06, waddle: 0.05, nod: 0.12, cadence: 1.06 },
  },
  elk: {
    name: 'Elk', leg: 0.98, sculpt: (V) => shape(V, { torso: 1.03, rump: 0.98, leg: 0.9, neck: 1.04, skull: 0.95, muzzle: 0.9 }, [[0, 1.3, 0.8, 0, 1.75, 1.04, 0.18, 0.13, 0.09, 0.8]], ['crest', 'dock']),
    tint: (q, c, k) => { if (q.z > 0.42) c = mix(c, k.mane, sst(0.46, 0.74, q.z + (q.y - 1.4) * 0.12) * 0.88); if (q.z < -0.8 && q.y > 1.05) c = mix(c, C('#f7e6c2'), sst(-0.78, -0.88, q.z)); return mix(c, k.mane, sst(1.1, 0.96, q.y) * 0.6); },
    dress: (b, k) => { ears(b, k, 0.2, 0.055, 0.07); eyes(b, k); nose(k); k.ball([0, 1.8, 1.735], 0.042, C('#17100d'), H); beard(b, k, mul(k.mane, 0.9), 0.32, 22); scut(b, k, C('#f7e6c2'), 0.14, 0.06);
      antler(k, [[0.06, 2.23, 1.13], [0.2, 2.44, 1.0], [0.4, 2.74, 0.84], [0.54, 3.06, 0.74], [0.56, 3.36, 0.74], [0.5, 3.58, 0.8]], 0.036, [[[0.08, 2.27, 1.11], [0.11, 2.34, 1.3], [0.1, 2.46, 1.44]], [[0.16, 2.38, 1.04], [0.22, 2.48, 1.2], [0.23, 2.63, 1.3]], [[0.33, 2.64, 0.89], [0.42, 2.76, 1.04], [0.45, 2.92, 1.12]], [[0.5, 2.98, 0.76], [0.6, 3.12, 0.88], [0.64, 3.27, 0.94]], [[0.56, 3.3, 0.74], [0.66, 3.42, 0.78], [0.7, 3.56, 0.82]]], C('#8d6238')); },
    move: { neck: -0.22, neck2: -0.06, head: 0.26, bound: 0.1, rock: 0.05, nod: 0.04, cadence: 0.96 },
  },
  moose: {
    name: 'Moose', leg: 1.02, wide: 0.5, sculpt: (V) => shape(V, { torso: 1.04, breast: 1.12, shoulder: 1.12, neck: 1.08, crest: 1.25, skull: 1.02, muzzle: 1.12 }, [[0, 1.56, 0.36, 0, 1.6, 0.52, 0.17, 0.15, 0.1, 0.9], [0, 1.98, 1.44, 0, 1.76, 1.72, 0.105, 0.115, 0.05, 0.95], [0, 1.74, 1.72, 0, 1.68, 1.73, 0.1, 0.085, 0.04, 1.05]], ['dock']),
    tint: (q, c) => { c = mix(c, C('#8d7a68'), sst(0.95, 0.7, q.y) * 0.75); if (q.z > 1.5) c = mix(c, C('#7a6353'), 0.55); return c; },
    dress: (b, k) => { ears(b, k, 0.2, 0.055, 0.1); eyes(b, k, [1, 0.15, 0.3], 0.026); nose(k, C('#0e0807'), H, 1.76, 1.78, 0.05); scut(b, k, mul(k.coat, 0.9), 0.1, 0.05); beard(b, k, mul(k.coat, 0.75), 0.2, 12, 0, 0.7);
      k.tube([[0, 1.76, 1.24], [0, 1.6, 1.26], [0, 1.42, 1.24], [0, 1.34, 1.23]], [0.05, 0.05, 0.045, 0.005], mul(k.coat, 0.8), mul(k.coat, 0.6), [['neck2', 1]]); // the bell
      const c = C('#c79a62'); b.tile = 'horn'; both((x) => { k.tube([[0.06 * x, 2.22, 1.12], [0.2 * x, 2.3, 1.08], [0.36 * x, 2.36, 1.04]], [0.05, 0.045, 0.05], c, c, H);
        b.loft([[0.32, 2.35, 1.05, 0.05, 0.045], [0.46, 2.39, 1.03, 0.2, 0.036], [0.66, 2.46, 0.99, 0.33, 0.03], [0.86, 2.58, 0.95, 0.36, 0.026], [0.99, 2.72, 0.92, 0.3, 0.02]].map(([a, y, z, w, t], i) => ({ p: [a * x, y, z], r: [w, t], c: mix(c, TIP, i * 0.13) })), { segs: 10, sideRef: [0, 0, 1], w: H }); // the big flat paddles
        for (let i = 0; i < 6; i++) { const u = i / 5, z = lerp(1.24, 0.62, u), n = Math.sin(u * Math.PI), y = 2.6 + n * 0.1, a = 0.88 + n * 0.1, l = [0.7, 1, 0.75, 1.05, 0.7, 0.9][i]; k.tube([[a * x, y, z], [(a + 0.09 * l) * x, y + 0.1 * l, z + (0.5 - u) * 0.14], [(a + 0.13 * l) * x, y + 0.22 * l, z + (0.5 - u) * 0.2]], [0.07, 0.042, 0.004], mix(c, TIP, 0.4), TIP, H); }
        for (const [z, y] of [[1.36, 2.62], [1.46, 2.5]]) k.tube([[0.44 * x, 2.42, 1.12], [0.5 * x, 2.46, z - 0.06], [0.5 * x, y, z]], [0.04, 0.032, 0.004], c, TIP, H); }); },
    move: { rest: 0.42, neck: 0.32, neck2: 0.1, head: -0.24, bound: 0.05, rock: 0.09, waddle: 0.085, nod: 0.09, cadence: 0.88 },
  },
  bull: {
    name: 'Bull', leg: 1.16, wide: 0.52, mouth: [1.8, 1.54], sculpt: (V) => shape(V, { torso: 1.06, rump: 1.05, breast: 1.24, leg: 1.04, shoulder: 1.26, neck: 1.42, crest: 1.75, strap: 1.4, skull: 1.32, muzzle: 1.3 }, [[0, 1.54, 0.38, 0, 1.6, 0.56, 0.22, 0.2, 0.1, 1.05], [0, 1.15, 0.76, 0, 1.5, 1.02, 0.12, 0.1, 0.08, 0.6]], ['dock']),
    tint: (q, c, k) => { c = mix(c, C('#120b0a'), sst(0.2, 0.75, q.z) * 0.62); if (q.z > 1.54) c = mix(c, C('#d9b49a'), sst(1.54, 1.62, q.z) * 0.85); if (q.z > 1.2 && Math.abs(q.x) < 0.07 && q.y > 1.95) c = mix(c, C('#f3e8d6'), 0.8); return c; },
    dress: (b, k) => { both((x) => { k.tube([[0.12 * x, 2.18, 1.14], [0.26 * x, 2.16, 1.1], [0.37 * x, 2.1, 1.08]], [0.03, 0.062, 0.008], mul(k.coat, 0.7), mul(k.coat, 0.5), H); b.tile = 'horn'; // ears below the horns
        k.tube([[0.08 * x, 2.25, 1.2], [0.26 * x, 2.3, 1.2], [0.44 * x, 2.36, 1.27], [0.54 * x, 2.5, 1.38], [0.53 * x, 2.68, 1.46]], [0.075, 0.07, 0.056, 0.036, 0.004], C('#f2e2bd'), C('#1c1210'), H); b.tile = 'hair'; });
      eyes(b, k, [1, 0.2, 0.5], 0.03); nose(k, C('#1a0d0a'), H, 1.78, 1.72, 0.06);
      { const pts = []; for (let i = 0; i <= 10; i++) { const a = -0.6 + (i / 10) * 4.34; pts.push([Math.cos(a) * 0.07, 1.705 - Math.sin(a) * 0.075 + 0.02, 1.79]); } b.rough = 0.25; k.tube(pts, pts.map(() => 0.013), C('#ffc531'), C('#ffc531'), H); b.rough = 0.6; } // nose ring
      for (let i = 0; i < 9; i++) k.tube([[(k.rnd() - 0.5) * 0.14, 2.3, 1.17 + k.rnd() * 0.06], [(k.rnd() - 0.5) * 0.2, 2.33, 1.3], [(k.rnd() - 0.5) * 0.2, 2.2, 1.4]], [0.045, 0.04, 0.004], C('#1b100d'), C('#33201a'), H); // curly forelock
      k.rope(0.026, mul(k.coat, 0.75)); for (let i = 0; i < 7; i++) { const a = i * 0.9; k.tube([[Math.cos(a) * 0.02, 0.78, -1.48], [Math.cos(a) * 0.06, 0.62, -1.5 + Math.sin(a) * 0.05], [Math.cos(a) * 0.04, 0.42, -1.54]], [0.03, 0.045, 0.004], C('#150c0a'), C('#2a1a14'), [['tail5', 1]]); } },
    move: { neck: 0.34, neck2: 0.12, head: -0.1, bound: 0.05, rock: 0.13, nod: 0.12, cadence: 1.0, paw: 1 },
  },
  goat: {
    name: 'Mountain goat', leg: 1.04, wide: 0.5, sculpt: (V) => shape(V, { torso: 1.06, rump: 1.0, breast: 1.12, leg: 0.96, shoulder: 1.16, neck: 1.16, crest: 1.1, skull: 1.0, muzzle: 0.92 }, [[0, 1.56, 0.34, 0, 1.62, 0.52, 0.19, 0.17, 0.1, 0.9], [0, 1.2, 0.76, 0, 1.6, 1.02, 0.17, 0.13, 0.09, 0.85]], ['dock']),
    tint: (q, c) => { c = mix(c, C('#c9b79c'), sst(1.1, 0.85, q.y) * 0.55); if (q.z > 1.52) c = mix(c, C('#8d7a72'), 0.7); return c; },
    dress: (b, k) => { ears(b, k, 0.17, 0.045, -0.02); both((x) => { const p = k.hit([0, 2.1, 1.27], [x, 0.14, 0.38]); b.rough = 0.25; k.ball(p, 0.034, C('#ffc531'), H); k.ball([p[0] + 0.02 * x, p[1], p[2] + 0.01], 0.018, C('#120a08'), H); b.rough = 0.6; }); nose(k, C('#1a1010'), H, 1.8, 1.7, 0.036); k.ball([0, 1.8, 1.735], 0.04, C('#2a1c1c'), H);
      both((x) => { const R = [[0.055, 2.24, 1.16], [0.1, 2.46, 1.14], [0.16, 2.68, 1.02], [0.22, 2.82, 0.82], [0.27, 2.84, 0.6], [0.3, 2.76, 0.42]], r = [0.062, 0.06, 0.053, 0.043, 0.028, 0.004]; k.tube(R.map((q) => [q[0] * x, q[1], q[2]]), r, C('#241a20'), C('#57454e'), H, 8); // horns swept right back
        for (let i = 0; i < 9; i++) { const t = 0.25 + i * 0.42, a = Math.floor(t), f = t - a, P = R[a], Q = R[a + 1], d = Q.map((v, j) => v - P[j]), l = Math.hypot(...d), c = P.map((v, j) => lerp(v, Q[j], f)), w = lerp(r[a], r[a + 1], f) + 0.011; k.tube([c.map((v, j) => v - (d[j] / l) * 0.02), c, c.map((v, j) => v + (d[j] / l) * 0.02)].map((q) => [q[0] * x, q[1], q[2]]), [w * 0.8, w, w * 0.8], C('#6e5a62'), C('#6e5a62'), H, 8); } }); // with growth rings
      for (let i = 0; i < 11; i++) { const x = (k.rnd() - 0.5) * 0.09, z = 1.46 + k.rnd() * 0.14; k.tube([[x, 1.77, z], [x * 1.4, 1.62, z + 0.01], [x * 0.7, 1.42 - k.rnd() * 0.1, z - 0.05]], [0.036, 0.034, 0.003], mul(k.coat, 0.96), mul(k.coat, 0.8), H); } // the beard
      beard(b, k, mul(k.coat, 0.98), 0.38, 34); scut(b, k, k.coat, 0.14, 0.07);
      for (let i = 0; i < 70; i++) { const x = i % 2 ? 1 : -1, u = k.rnd(), z = lerp(-0.98, 0.74, u); if (z > -0.16 && z < 0.4) continue; const a = 0.95 + k.rnd() * 0.75, p = k.hit([0, 1.3, z], [Math.sin(a) * x, Math.cos(a), 0]), L = 0.2 + k.rnd() * 0.16; k.tube([[p[0] * 0.96, p[1] + 0.05, p[2] + 0.02], [p[0] * 1.04, p[1] - L * 0.45, p[2] - 0.02], [p[0] * 0.98, p[1] - L, p[2] - 0.06]], [0.05, 0.044, 0.003], mul(k.coat, 0.88 + k.rnd() * 0.16), mul(k.coat, 0.74), k.bodyW({ x: p[0], y: p[1], z: p[2] }), 5); } }, // long winter coat
    move: { neck: 0.12, head: -0.08, bound: 0.16, rock: 0.12, cadence: 1.14, leap: 0.12, nod: 0.08, paw: 1 },
  },
  wolf: {
    name: 'Wolf', leg: 0.92, paws: '#8f98ab', sculpt: (V) => shape(V, { torso: 0.94, rump: 0.84, breast: 0.95, leg: 0.8, shoulder: 0.9, neck: 1.18, crest: 1.2, strap: 0.9, skull: 1.16, muzzle: 0.86 }, [[0, 1.3, 0.8, 0, 1.78, 1.02, 0.2, 0.17, 0.1, 1.0], [0.1, 1.98, 1.12, 0.09, 1.92, 1.2, 0.09, 0.075, 0.05, 1]], ['dock']),
    tint: (q, c, k) => { const w = C('#e9edf6'); c = mix(c, k.mane, sst(1.42, 1.66, q.y + Math.max(0, q.z - 0.5) * -0.55) * 0.75); c = mix(c, w, sst(1.12, 0.98, q.y) * 0.75); if (q.z > 0.5 && q.z < 1.25) c = mix(c, w, sst(0.02, 0.14, (q.z - 0.52) * 0.85 - (q.y - 1.25) * 0.62) * 0.85); if (q.z > 1.2 && Math.abs(q.x) > 0.035 && q.y < 2.02) c = mix(c, w, 0.7); return c; },
    dress: (b, k) => { const inn = C('#c98f98'); both((x) => { b.loft([[0.1, 2.17, 1.1, 0.085, 0.045], [0.125, 2.3, 1.09, 0.07, 0.034], [0.135, 2.42, 1.07, 0.04, 0.02], [0.135, 2.53, 1.05, 0.004, 0.004]].map(([a, y, z, w, t]) => ({ p: [a * x, y, z], r: [w, t], c: mul(k.mane, 0.9) })), { segs: 8, sideRef: [1, 0, 0], w: H }); b.loft([[0.105, 2.19, 1.128, 0.052, 0.022], [0.13, 2.31, 1.116, 0.042, 0.016], [0.137, 2.44, 1.085, 0.006, 0.006]].map(([a, y, z, w, t]) => ({ p: [a * x, y, z], r: [w, t], c: inn })), { segs: 7, sideRef: [1, 0, 0], w: H });
        const p = k.hit([0, 2.09, 1.27], [0.9 * x, 0.18, 0.55]); b.rough = 2; k.ball(p, 0.034, C('#ffd21f'), H); b.rough = 0.3; k.ball([p[0] + 0.012 * x, p[1], p[2] + 0.022], 0.015, C('#120a08'), H); b.rough = 0.6; k.tube([[p[0] - 0.05 * x, p[1] + 0.025, p[2] + 0.05], [p[0], p[1] + 0.05, p[2] + 0.01], [p[0] + 0.02 * x, p[1] + 0.07, p[2] - 0.06]], [0.012, 0.024, 0.006], C('#1b1c26'), C('#1b1c26'), H); // glaring
        for (const [z, l] of [[1.6, 0.095], [1.5, 0.055]]) k.tube([[0.055 * x, 1.79, z], [0.06 * x, 1.79 - l * 0.6, z + 0.01], [0.058 * x, 1.79 - l, z + 0.004]], [0.017, 0.013, 0.002], C('#fffaf0'), C('#fffaf0'), H); // fangs
        for (let i = 0; i < 9; i++) { const y = lerp(2.08, 1.86, i / 8), q = k.hit([0, y, 1.1], [x, 0, 0.05]); k.tube([[q[0] * 0.85, y, q[2]], [q[0] * 1.15, y - 0.05, q[2] - 0.07], [q[0] * 1.3, y - 0.12, q[2] - 0.16]], [0.045, 0.036, 0.003], mix(k.coat, C('#e9edf6'), 0.5), k.coat, H); } }); // cheek ruff
      b.rough = 0.25; k.ball([0, 1.83, 1.74], 0.05, C('#0e0c12'), H); b.rough = 0.6; beard(b, k, C('#e4e9f3'), 0.27, 30);
      for (let i = 0; i < 30; i++) { const t = i / 29, y = lerp(1.62, 2.12, t), z = lerp(0.5, 1.0, t) + (k.rnd() - 0.5) * 0.05, x = (k.rnd() - 0.5) * 0.16; k.tube([[x, y - 0.06, z + 0.03], [x * 1.2, y + 0.1, z - 0.07], [x * 1.1, y + 0.12, z - 0.24]], [0.06, 0.045, 0.004], mul(k.mane, 0.85 + k.rnd() * 0.3), k.mane, [[t < 0.3 ? 'chest' : t < 0.7 ? 'neck1' : 'neck2', 1]], 5); } // hackles up
      k.rope(0.115, k.coat); k.rope(0.08, C('#dfe5f0')); },
    move: { neck: 0.26, neck2: 0.05, head: -0.2, bound: 0.07, rock: 0.14, cadence: 1.16, leap: 0.1, nod: 0.05 },
  },
};
