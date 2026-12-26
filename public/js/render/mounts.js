// What makes a moose a moose. Every mount shares the horse's skeleton, so gallop, drift, jumps, tricks and falls all work the same for everybody;
// here each one gets its own muscle volumes, head gear, markings and way of moving. Looks only: speed and handling are identical (world.js never sees this file).
//   sculpt(VOL)  returns the volumes to polygonise ([ax,ay,az, bx,by,bz, ra, rb, blend, xScale], see horse.js)
//   dress(b, k)  adds antlers, quills, ears, beard... k = { coat, mane, look, tube, hit, bodyW, ... } from buildGeometry
//   tint(q, c, k) paints the coat at a point
//   move         how it carries itself, read by animate() in horse.js
import * as THREE from 'three';
const C = (h) => new THREE.Color(h), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.clone().lerp(b, clamp(t, 0, 1)), mul = (c, k) => c.clone().multiplyScalar(k), H = [['head', 1]];
// groups of horse volumes, by index in VOL
const PART = { torso: [0, 1, 2, 3], rump: [4, 6, 7], breast: [5], leg: [8, 9, 10, 13], shoulder: [11, 12, 14], neck: [15, 16], crest: [17, 18], strap: [19], skull: [20, 21, 27], muzzle: [22, 23, 24, 25, 26], dock: [28] };
const shape = (VOL, k, more = [], drop = []) => { const out = VOL.map((v) => v.slice()); for (const p in k) for (const i of PART[p]) { out[i][6] *= k[p]; out[i][7] *= k[p]; } const no = new Set(drop.flatMap((p) => PART[p])); return [...out.filter((_, i) => !no.has(i)), ...more]; };
const both = (f) => { f(1); f(-1); };
const BONE = C('#e6cfa2'), TIP = C('#fff3d8'), DARK = C('#3a2a20');

// a leafy pair of ears held out sideways, lighter inside
const ears = (b, k, len, wide, up) => both((x) => { k.tube([[0.07 * x, 2.18, 1.1], [(0.07 + len * 0.55) * x, 2.2 + up * 0.6, 1.07], [(0.07 + len) * x, 2.2 + up, 1.06]], [0.03, wide, 0.006], mul(k.coat, 0.8), mul(k.coat, 0.55), H); k.tube([[0.09 * x, 2.185, 1.125], [(0.07 + len * 0.55) * x, 2.2 + up * 0.6, 1.1], [(0.07 + len * 0.85) * x, 2.2 + up * 0.85, 1.09]], [0.01, wide * 0.6, 0.004], C('#e8c3a4'), C('#e8c3a4'), H); });
const eyes = (b, k, dir = [1, 0.12, 0.42], r = 0.03, from = [0, 2.1, 1.27], w = H) => both((x) => { const p = k.hit(from, [dir[0] * x, dir[1], dir[2]]); b.rough = 0.25; k.ball(p, r, C('#120a08'), w); k.ball([p[0] + r * 0.5 * x, p[1] + r * 0.45, p[2] + r * 0.55], r * 0.36, C('#fff8ea'), w); b.rough = 0.6; });
const nose = (k, c = C('#160d0a'), w = H, y = 1.8, z = 1.7, spread = 0.034) => both((x) => { const p = k.hit([spread * x, y, z - 0.05], [0.7 * x, 0.1, 0.9]); k.ball(p, 0.017, c, w); });
// short tail that flicks up white
const scut = (b, k, c, len = 0.2, r = 0.06) => k.tube([[0, 1.46, -1.0], [0, 1.44, -1.1], [0, 1.36, -1.1 - len * 0.6], [0, 1.26, -1.1 - len]], [r * 0.7, r, r * 0.9, 0.008], c, mul(c, 0.9), [['tail1', 1]]);
// shaggy hair hanging under the neck
const beard = (b, k, c, len, n = 16, a = 0, z = 1) => { for (let i = 0; i < n; i++) { const t = lerp(a, z, (i + 0.5) / n), y = lerp(1.2, 1.94, t), zz = lerp(0.78, 1.2, t), l = len * (0.75 + k.rnd() * 0.5) * (0.55 + Math.sin(t * Math.PI) * 0.6), x = (k.rnd() - 0.5) * 0.16, w = [[t < 0.35 ? 'chest' : t < 0.75 ? 'neck1' : 'neck2', 1]]; k.tube([[x, y + 0.05, zz - 0.09], [x * 1.25, y - l * 0.35, zz + 0.0], [x * 1.1, y - l, zz - 0.05]], [0.05, 0.045, 0.004], mul(c, 0.8 + k.rnd() * 0.4), mul(c, 0.75), w); } };
const antler = (k, beam, r, tines, c = BONE) => both((x) => { const m = (p) => [p[0] * x, p[1], p[2]]; k.tube(beam.map(m), beam.map((_, i) => lerp(r, r * 0.28, i / (beam.length - 1))), c, TIP, H); for (const [a, ...rest] of tines) k.tube([a, ...rest].map(m), [r * 0.62, ...rest.map((_, i) => lerp(r * 0.5, 0.004, (i + 1) / rest.length))], c, TIP, H); });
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
      const c = C('#c79a62'); both((x) => { k.tube([[0.06 * x, 2.22, 1.12], [0.2 * x, 2.3, 1.08], [0.36 * x, 2.36, 1.04]], [0.05, 0.045, 0.05], c, c, H);
        b.loft([[0.32, 2.35, 1.05, 0.05, 0.045], [0.46, 2.39, 1.03, 0.2, 0.036], [0.66, 2.46, 0.99, 0.33, 0.03], [0.86, 2.58, 0.95, 0.36, 0.026], [0.99, 2.72, 0.92, 0.3, 0.02]].map(([a, y, z, w, t], i) => ({ p: [a * x, y, z], r: [w, t], c: mix(c, TIP, i * 0.13) })), { segs: 10, sideRef: [0, 0, 1], w: H }); // the big flat paddles
        for (let i = 0; i < 6; i++) { const u = i / 5, z = lerp(1.24, 0.62, u), n = Math.sin(u * Math.PI), y = 2.6 + n * 0.1, a = 0.88 + n * 0.1, l = [0.7, 1, 0.75, 1.05, 0.7, 0.9][i]; k.tube([[a * x, y, z], [(a + 0.09 * l) * x, y + 0.1 * l, z + (0.5 - u) * 0.14], [(a + 0.13 * l) * x, y + 0.22 * l, z + (0.5 - u) * 0.2]], [0.07, 0.042, 0.004], mix(c, TIP, 0.4), TIP, H); }
        for (const [z, y] of [[1.36, 2.62], [1.46, 2.5]]) k.tube([[0.44 * x, 2.42, 1.12], [0.5 * x, 2.46, z - 0.06], [0.5 * x, y, z]], [0.04, 0.032, 0.004], c, TIP, H); }); },
    move: { neck: 0.2, neck2: 0.06, head: -0.12, bound: 0.05, rock: 0.09, waddle: 0.085, nod: 0.09, cadence: 0.88 },
  },
  bull: {
    name: 'Bull', leg: 1.16, wide: 0.52, mouth: [1.8, 1.54], sculpt: (V) => shape(V, { torso: 1.06, rump: 1.05, breast: 1.24, leg: 1.04, shoulder: 1.26, neck: 1.42, crest: 1.75, strap: 1.4, skull: 1.32, muzzle: 1.3 }, [[0, 1.54, 0.38, 0, 1.6, 0.56, 0.22, 0.2, 0.1, 1.05], [0, 1.15, 0.76, 0, 1.5, 1.02, 0.12, 0.1, 0.08, 0.6]], ['dock']),
    tint: (q, c, k) => { c = mix(c, C('#120b0a'), sst(0.2, 0.75, q.z) * 0.62); if (q.z > 1.54) c = mix(c, C('#d9b49a'), sst(1.54, 1.62, q.z) * 0.85); if (q.z > 1.2 && Math.abs(q.x) < 0.07 && q.y > 1.95) c = mix(c, C('#f3e8d6'), 0.8); return c; },
    dress: (b, k) => { both((x) => { k.tube([[0.12 * x, 2.18, 1.14], [0.26 * x, 2.16, 1.1], [0.37 * x, 2.1, 1.08]], [0.03, 0.062, 0.008], mul(k.coat, 0.7), mul(k.coat, 0.5), H); // ears below the horns
        k.tube([[0.08 * x, 2.25, 1.2], [0.26 * x, 2.3, 1.2], [0.44 * x, 2.36, 1.27], [0.54 * x, 2.5, 1.38], [0.53 * x, 2.68, 1.46]], [0.075, 0.07, 0.056, 0.036, 0.004], C('#f2e2bd'), C('#1c1210'), H); });
      eyes(b, k, [1, 0.2, 0.5], 0.03); nose(k, C('#1a0d0a'), H, 1.78, 1.72, 0.06);
      { const pts = []; for (let i = 0; i <= 10; i++) { const a = -0.6 + (i / 10) * 4.34; pts.push([Math.cos(a) * 0.07, 1.705 - Math.sin(a) * 0.075 + 0.02, 1.79]); } b.rough = 0.25; k.tube(pts, pts.map(() => 0.013), C('#ffc531'), C('#ffc531'), H); b.rough = 0.6; } // nose ring
      for (let i = 0; i < 9; i++) k.tube([[(k.rnd() - 0.5) * 0.14, 2.3, 1.17 + k.rnd() * 0.06], [(k.rnd() - 0.5) * 0.2, 2.33, 1.3], [(k.rnd() - 0.5) * 0.2, 2.2, 1.4]], [0.045, 0.04, 0.004], C('#1b100d'), C('#33201a'), H); // curly forelock
      k.rope(0.026, mul(k.coat, 0.75)); for (let i = 0; i < 7; i++) { const a = i * 0.9; k.tube([[Math.cos(a) * 0.02, 0.78, -1.48], [Math.cos(a) * 0.06, 0.62, -1.5 + Math.sin(a) * 0.05], [Math.cos(a) * 0.04, 0.42, -1.54]], [0.03, 0.045, 0.004], C('#150c0a'), C('#2a1a14'), [['tail5', 1]]); } },
    move: { neck: 0.34, neck2: 0.12, head: -0.1, bound: 0.05, rock: 0.13, nod: 0.12, cadence: 1.0, paw: 1 },
  },
  hedgehog: {
    name: 'Hedgehog', leg: 1.75, wide: 0.64, low: 0.42, paws: '#f0cfa8', axis: 1.12, mouth: [1.03, 1.3], mouthBone: 'neck1',
    seg: [['hips', 0, 1.1, -0.95, 0, 1.1, -0.38, 0.4], ['body', 0, 1.1, -0.3, 0, 1.1, 0.12, 0.42], ['chest', 0, 1.1, 0.26, 0, 1.08, 0.56, 0.38], ['neck1', 0, 1.1, 0.86, 0, 1.03, 1.42, 0.22]],
    sculpt: () => [[0, 0.88, -0.6, 0, 0.88, 0.3, 0.42, 0.38, 0.14, 1.1], [0, 1.12, -0.5, 0, 1.1, 0.2, 0.5, 0.48, 0.1, 1.08], [0, 1.08, -0.72, 0, 1.08, -0.5, 0.4, 0.46, 0.1, 1.05], [0, 1.1, 0.35, 0, 1.08, 0.72, 0.46, 0.33, 0.12, 1.02], [0, 1.08, 0.75, 0, 1.03, 1.05, 0.31, 0.2, 0.1, 1], [0, 1.02, 1.05, 0, 1.04, 1.44, 0.165, 0.062, 0.08, 1], [0.12, 1.0, 0.96, 0.1, 0.99, 1.06, 0.13, 0.11, 0.06, 1], [0.2, 0.78, 0.5, 0.18, 0.66, 0.55, 0.15, 0.13, 0.06, 1], [0.22, 0.78, -0.72, 0.2, 0.66, -0.78, 0.17, 0.14, 0.06, 1]],
    tint: (q, c, k) => { const face = C('#f4dcb8'); c = mix(k.mane, face, Math.max(sst(0.62, 0.8, q.z), sst(0.86, 0.72, q.y))); return mix(c, C('#c98a62'), sst(1.2, 1.4, q.z) * 0.35); },
    dress: (b, k) => { const N = [['neck1', 1]]; b.rough = 0.25; k.ball([0, 1.05, 1.51], 0.072, C('#160d0c'), N); k.ball([0.02, 1.085, 1.565], 0.016, C('#fff6e8'), N); b.rough = 0.6; eyes(b, k, [0.72, 0.62, 0.62], 0.052, [0, 1.06, 1.0], N);
      both((x) => { const p = k.hit([0, 1.1, 0.78], [0.78 * x, 0.78, 0.12]); k.tube([[p[0] * 0.85, p[1] - 0.05, p[2]], [p[0] * 1.08, p[1] + 0.05, p[2] + 0.02], [p[0] * 1.18, p[1] + 0.13, p[2]]], [0.07, 0.085, 0.02], C('#d9a57c'), C('#a8714e'), N); });
      k.tube([[0.07, 0.955, 1.3], [0.0, 0.935, 1.36], [-0.07, 0.955, 1.3]], [0.008, 0.013, 0.008], C('#5a2a20'), C('#5a2a20'), N);
      for (let i = 0; i < 560; i++) { const y = 1 - (2 * (i + 0.5)) / 560, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = [Math.cos(a) * r, y, Math.sin(a) * r]; if (y < -0.42 || d[2] > 0.93) continue; const back = i % 2 ? -0.35 : 0.3, p = k.hit([0, 1.1, back], d); if (p[2] > 0.74 + d[1] * 0.06 || (p[1] < 0.9 && p[2] > 0.3)) continue;
        if (Math.abs(p[0]) < 0.44 && p[1] > 1.2 && p[2] > -0.66 && p[2] < 0.42) continue; if (p[2] > -0.2 && p[2] < 0.42 && p[1] > 0.7) continue; // room for the saddle and the rider's legs
        const L = 0.2 + k.rnd() * 0.12, q = [d[0] * 0.75, d[1] * 0.7 + 0.12, d[2] * 0.4 - 0.62], l = Math.hypot(...q), tip = p.map((v, j) => v + (q[j] / l) * L), root = p.map((v, j) => v - (q[j] / l) * 0.05); k.tube([root, p.map((v, j) => (v * 0.45 + tip[j] * 0.55)), tip], [0.034, 0.026, 0.002], mul(k.mane, 0.8 + k.rnd() * 0.5), C('#f7e3bd'), k.bodyW({ x: p[0], y: p[1], z: p[2] }), 5); } },
    move: { cadence: 1.55, waddle: 0.075, bound: 0.05, rock: 0.05, nod: 0.05, scurry: 1, still: 0.25 },
  },
};
