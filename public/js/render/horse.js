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
import { createArm, SPAN } from './arms.js';
import { MOUNTS } from './mounts.js';
import { Builder, setBones, setVolumes, sculpt, body, hit, skinAt, VOL, SEGS } from './sculpt.js';
import { dressRider } from './people.js';
import { fields, paintHide, inkSkin, texture } from './hides.js';
import { paintMan } from './peoplePaint.js';
import { Cloak } from './cloth.js';
import { gait, advance, createPose, chooseLead } from './gait.js';

const TAU = Math.PI * 2, SCALE = 1.16;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// ---------- skeleton (name, parent, bind position) ----------
const BONES = [
  ['lean', null, 0, 0, 0], ['pivot', 'lean', 0, 1.15, 0], ['body', 'pivot', 0, 1.28, 0],
  ['hips', 'body', 0, 1.36, -0.36], ['chest', 'body', 0, 1.34, 0.34],
  ['neck1', 'chest', 0, 1.46, 0.64], ['neck2', 'neck1', 0, 1.76, 0.96], ['head', 'neck2', 0, 2.1, 1.18], ['jaw', 'head', 0, 2.0, 1.28],
  ['mane1', 'neck1', 0, 1.74, 0.72], ['mane2', 'neck2', 0, 2.02, 0.94],
  ['tail1', 'hips', 0, 1.47, -1.0], ['tail2', 'tail1', 0, 1.42, -1.17], ['tail3', 'tail2', 0, 1.22, -1.33], ['tail4', 'tail3', 0, 0.97, -1.43], ['tail5', 'tail4', 0, 0.72, -1.5],
];
for (const [s, x] of [['L', 1], ['R', -1]]) BONES.push(
  ['fu' + s, 'chest', 0.18 * x, 1.18, 0.58], ['fk' + s, 'fu' + s, 0.18 * x, 0.61, 0.55], ['ff' + s, 'fk' + s, 0.18 * x, 0.17, 0.54],
  ['hu' + s, 'hips', 0.19 * x, 1.28, -0.62], ['hs' + s, 'hu' + s, 0.19 * x, 0.88, -0.52], ['hk' + s, 'hs' + s, 0.19 * x, 0.57, -0.86], ['hf' + s, 'hk' + s, 0.19 * x, 0.17, -0.8]);
BONES.push(['seat', 'body', 0, 1.66, -0.06], ['spine', 'seat', 0, 1.76, -0.05], ['ribs', 'spine', 0, 1.98, -0.02], ['rhead', 'ribs', 0, 2.3, 0.03], ['scarf', 'ribs', 0, 2.27, -0.1], ['scarf2', 'scarf', 0, 2.2, -0.32]);
for (const [s, x] of [['L', 1], ['R', -1]]) BONES.push(['au' + s, 'ribs', 0.21 * x, 2.17, 0], ['al' + s, 'au' + s, 0.33 * x, 1.93, 0.1], ['ah' + s, 'al' + s, 0.13 * x, 1.86, 0.4], ['lu' + s, 'seat', 0.12 * x, 1.68, -0.02], ['ll' + s, 'lu' + s, 0.35 * x, 1.4, 0.27]);
const B = Object.fromEntries(BONES.map((b, i) => [b[0], i])), NB = BONES.length; setBones(B);
const HOOF = new THREE.Vector3(0, -0.17, 0.06);

const C = (h) => new THREE.Color(h), mul = (c, k) => c.clone().multiplyScalar(k), mix = (a, b, t) => a.clone().lerp(b, clamp(t, 0, 1));

// Which horses get white socks / blaze, and which riders wear their hair long.
const EXTRA = [{ blaze: 1, socks: [1, 0, 1, 1], long: 1 }, { blaze: 1, socks: [0, 0, 0, 0] }, { blaze: 0, socks: [0, 0, 1, 0], long: 1 }, { blaze: 0, socks: [0, 0, 0, 0], dapple: 1 }, { blaze: 1, socks: [1, 1, 1, 1], long: 1 }, { blaze: 0, socks: [0, 0, 0, 0] }, { blaze: 1, socks: [0, 1, 1, 0], long: 1 }, { blaze: 0, socks: [0, 0, 1, 1], paint: 1 }];
const cache = new Map();

function buildGeometry(look) {
  if (cache.has(look)) return cache.get(look);
  const R = RIDERS[look], X = EXTRA[look] || { socks: [0, 0, 0, 0] }, SP = MOUNTS[R.mount], isHorse = R.mount === 'horse', b = new Builder(); setVolumes(SP.sculpt ? SP.sculpt(VOL) : VOL);
  const coat = C(R.coat), mane = C(R.mane), dark = mix(coat, C('#0e0807'), 0.62), white = C('#f3ece0'), hoofC = C('#4a3a30'), leather = C('#8a4a26'), leatherD = C('#5a321c'), col = C(R.color), gold = C('#f0b93a');
  const light = coat.r + coat.g + coat.b > 1.4, points = light ? mix(coat, mane, 0.5) : dark;
  // coat: soft painted shading, darker points on bays, dapples and paint patches where the coat calls for them
  const wob = (q) => Math.sin(q.x * 9 + q.y * 5) * Math.sin(q.z * 7.3 - q.y * 6.1);
  const muz = light ? mix(coat, C('#5d463c'), 0.65) : dark;
  const hide = (q) => {
    let k = lerp(0.74, 1.08, sst(0.95, 1.6, q.y)) * (1 + wob(q) * 0.05), c = coat;
    if (!light) c = mix(c, points, sst(0.98, 0.72, q.y) * 0.8); // legs darken toward the knee
    if (X.dapple) { const n = Math.sin(q.x * 34 + q.z * 21) * Math.sin(q.y * 33 - q.z * 25); k *= 1 + 0.2 * sst(0.1, 0.7, n) * sst(0.95, 1.2, q.y); c = mix(c, mane, sst(1.0, 0.7, q.y) * 0.6); }
    if (X.paint) { const n = Math.sin(q.z * 4.6 + 1.2) + Math.sin(q.y * 5.3 + q.z * 2.2) + Math.sin(q.x * 6 + 0.6) * 0.7; c = mix(c, white, sst(0.72, 0.86, n)); }
    if (q.z > 1.15) { const m = sst(1.52, 1.68, q.z); c = mix(c, muz, m); if (X.blaze) { const f = Math.abs(q.x) - (0.03 + 0.012 * Math.sin(q.y * 23)), onFace = q.z + q.y * 0.93 - 3.255; if (q.y < 2.2 && onFace > 0.015) c = mix(c, white, sst(0.012, -0.004, f)); } }
    if (SP.tint) c = SP.tint(q, c, { coat, mane }); return mul(c, k);
  };
  const bodyW = (q) => { const h = 1 - sst(-0.62, -0.12, q.z), f = sst(0.08, 0.55, q.z); return [['hips', h], ['chest', f], ['body', Math.max(0, 1 - h - f)]]; };
  b.rough = 0.8; b.proj = 0; b.skin(sculpt('mount ' + R.mount, SP.seg || SEGS, [SP.wide || 0.44, SP.low || 0.62, 2.37, -1.16, 1.91]), hide); b.proj = null;
  const H = [['head', 1]];
  if (isHorse) for (const x of [1, -1]) {
    b.tile = 'fur'; b.loft([{ p: [0.06 * x, 2.2, 1.16], r: [0.036, 0.03] }, { p: [0.072 * x, 2.29, 1.17], r: [0.036, 0.026] }, { p: [0.08 * x, 2.4, 1.2], r: [0.006, 0.006] }], { segs: 5, c: (q) => mix(coat, mane, sst(2.24, 2.4, q.y)), w: H }); b.tile = null; // ears
    b.loft([{ p: [0.098 * x, 2.115, 1.33], r: [0.014, 0.012] }, { p: [0.112 * x, 2.1, 1.35], r: [0.026, 0.026] }, { p: [0.104 * x, 2.08, 1.375], r: [0.012, 0.012] }], { segs: 8, c: C('#120a08'), w: H }); b.ball([0.122 * x, 2.112, 1.362], 0.009, C('#fff8ea'), H, 5);
    b.loft([{ p: [0.05 * x, 1.79, 1.72], r: [0.014, 0.016] }, { p: [0.058 * x, 1.765, 1.735], r: [0.016, 0.018] }], { segs: 5, c: C('#160d0a'), w: H });
  }
  // Mane: many fine locks falling off the crest, plus a forelock
  b.rough = 0.8; b.tile = 'hair'; let sd = 7 + look; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const crest = (t) => [0, lerp(1.63, 2.25, t), lerp(0.46, 1.08, t) - Math.sin(t * Math.PI) * 0.03];
  if (isHorse) for (let i = 0; i < 34; i++) { const t = (i + 0.4) / 34, a = crest(t), x = i % 3 === 0 ? -1 : 1, len = lerp(0.36, 0.25, t) * (0.8 + rnd() * 0.45), mb = t < 0.45 ? 'mane1' : 'mane2', nb = t < 0.12 ? 'chest' : t < 0.52 ? 'neck1' : 'neck2', c1 = mul(mane, 0.75 + rnd() * 0.6), o = rnd() * 0.05;
    b.loft([{ p: [-0.01 * x, a[1] - 0.05, a[2] + 0.05], r: [0.022, 0.05], w: [[nb, 1]] }, { p: [0.03 * x, a[1] + 0.012, a[2] + 0.0], r: [0.026, 0.05], w: [[nb, 0.9], [mb, 0.1]] }, { p: [(0.085 + o) * x, a[1] - len * 0.3, a[2] - 0.06], r: [0.02, 0.045], w: [[nb, 0.55], [mb, 0.45]] }, { p: [(0.115 + o) * x, a[1] - len * 0.72, a[2] - 0.12], r: [0.014, 0.032], w: [[nb, 0.12], [mb, 0.88]] }, { p: [(0.12 + o) * x, a[1] - len * 1.08, a[2] - 0.17], r: [0.002, 0.003], w: [[mb, 1]] }], { segs: 6, c: c1 }); }
  if (isHorse) for (const x of [-1, 0, 1]) b.loft([{ p: [0.02 * x, 2.23, 1.12], r: [0.03, 0.03] }, { p: [0.025 * x, 2.25, 1.2], r: [0.03, 0.02] }, { p: [0.04 * x, 2.17, 1.33], r: [0.02, 0.014] }, { p: [0.05 * x, 2.07, 1.43], r: [0.002, 0.002] }], { segs: 6, c: mul(mane, 1 + x * 0.2), w: H });
  // Tail: dock, then a long fall of separate strands that stream out behind at speed
  const tb = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'], TP = [[1.47, -0.98], [1.46, -1.1], [1.33, -1.26], [1.1, -1.38], [0.8, -1.48], [0.42, -1.55]];
  const tailW = (u) => { const f = clamp(u * 5 - 0.35, 0, 4), i = Math.min(3, Math.floor(f)), t = sst(0, 1, f - i); return [[tb[i], 1 - t], [tb[i + 1], t]]; }, tailP = (u) => { const f = clamp(u, 0, 1) * 5, i = Math.min(4, Math.floor(f)), t = f - i; return [lerp(TP[i][0], TP[i + 1][0], t), lerp(TP[i][1], TP[i + 1][1], t)]; };
  const strand = (ox, oz, r, len, c, segs = 6) => b.loft([0, 0.1, 0.22, 0.38, 0.55, 0.72, 0.87, 1].map((u, i) => { const [y, z] = tailP(u * len), sp = Math.sin(Math.min(1, u * 1.7) * 1.57); return { p: [ox * sp + Math.sin(u * 5 + ox * 30) * 0.012, y + oz * sp * 0.6, z + oz * sp], r: [r * [0.75, 1, 1.05, 1, 0.9, 0.7, 0.42, 0.02][i], r * [0.75, 1, 1, 0.95, 0.85, 0.65, 0.4, 0.02][i]], w: tailW(u * len) }; }), { segs, c });
  if (SP.dress) { // antlers, horns, quills, ears and beards
    b.rough = 0.8;
    SP.dress(b, { coat, mane, look, b, tube: (...a) => b.tube(...a), hit, ball: (...a) => b.ball(...a), bodyW, rnd, rope: (r, c) => strand(0, 0, r, 0.86, c, 7) }); b.rough = 0.8;
  }
  if (isHorse) strand(0, 0, 0.08, 0.94, mul(mane, 0.85), 9);
  if (isHorse) for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU, q = 0.06 + rnd() * 0.07; strand(Math.cos(a) * q * 1.15, Math.sin(a) * q, 0.022 + rnd() * 0.02, 0.72 + rnd() * 0.34, mul(mane, 0.7 + rnd() * 0.75)); }
  // Lower legs: knees, hocks, tendons, fetlocks, hooves
  b.rough = 0.8; b.tile = null; b.proj = 0; const K = 1.2 * (SP.leg || 1), paws = SP.paws && C(SP.paws); [['L', 1], ['R', -1]].forEach(([s, x], si) => {
    const sock = (i, top) => (q) => (paws ? mul(paws, q.y < 0.05 ? 0.6 : 1) : q.y < 0.088 ? mul(hoofC, X.socks[i] ? 2.1 : 1) : X.socks[i] ? mix(white, mul(points, 0.9), sst(top - 0.02, top + 0.03, q.y + wob(q) * 0.02)) : mix(points, hide(q), sst(0.62, 0.95, q.y)));
    const fw = (q) => { const k = sst(0.55, 0.67, q.y), f = sst(0.13, 0.21, q.y); return [['fu' + s, k], ['fk' + s, (1 - k) * f], ['ff' + s, (1 - k) * (1 - f)]]; };
    b.loft([[0.84, 0.555, 0.055, 0.07], [0.74, 0.555, 0.052, 0.06], [0.685, 0.56, 0.05, 0.055], [0.645, 0.568, 0.054, 0.058], [0.6, 0.57, 0.055, 0.056], [0.56, 0.558, 0.047, 0.05], [0.51, 0.55, 0.038, 0.046], [0.4, 0.545, 0.031, 0.042], [0.27, 0.542, 0.032, 0.043], [0.21, 0.542, 0.041, 0.05], [0.17, 0.545, 0.044, 0.05], [0.13, 0.562, 0.037, 0.04], [0.1, 0.578, 0.043, 0.046], [0.088, 0.58, 0.05, 0.054], [0.086, 0.58, 0.052, 0.056], [0.03, 0.6, 0.06, 0.07], [0.0, 0.608, 0.064, 0.078]].map(([y, z, w, d]) => ({ p: [0.18 * x, y, z], r: [w * K, d * K] })), { segs: 11, c: sock(si, 0.34), w: fw });
    const hw = (q) => { const k = sst(0.51, 0.63, q.y), f = sst(0.13, 0.21, q.y); return [['hs' + s, k], ['hk' + s, (1 - k) * f], ['hf' + s, (1 - k) * (1 - f)]]; };
    b.loft([[0.84, -0.68, 0.05, 0.06], [0.74, -0.745, 0.048, 0.062], [0.68, -0.8, 0.045, 0.066], [0.625, -0.85, 0.05, 0.07], [0.575, -0.866, 0.052, 0.064], [0.53, -0.86, 0.046, 0.056], [0.47, -0.848, 0.037, 0.05], [0.36, -0.832, 0.033, 0.045], [0.26, -0.815, 0.034, 0.046], [0.21, -0.806, 0.043, 0.053], [0.17, -0.795, 0.045, 0.052], [0.13, -0.772, 0.038, 0.041], [0.1, -0.757, 0.044, 0.047], [0.088, -0.752, 0.051, 0.055], [0.086, -0.752, 0.053, 0.057], [0.03, -0.733, 0.061, 0.07], [0.0, -0.726, 0.064, 0.077]].map(([y, z, w, d]) => ({ p: [0.19 * x, y, z], r: [w * K, d * K] })), { segs: 11, c: sock(si + 2, 0.42), w: hw });
  });

  b.proj = null;
  // ---- tack ----
  b.rough = 0.9;
  const wrap = (z0, z1, a0, off, c, nu, nv, uv) => b.sheet(nu, nv, (u, v) => { const z = lerp(z0, z1, u), an = lerp(-a0, a0, v), r = skinAt(z, an, SP.axis) + off, x = Math.sin(an) * r, y = (SP.axis || 1.3) + Math.cos(an) * r; return { p: [x, y, z], c, w: bodyW({ x, y, z }), uv: uv?.(u, v) }; }), hem = [];
  b.tile = 'blanket'; wrap(-0.54, 0.3, 1.86, 0.024, C('#ffffff'), 9, 20, (u, v) => [u, 1 - Math.abs(v * 2 - 1)]); b.tile = null;
  for (const x of [1, -1]) for (let i = 0; i < 17; i++) { const z = lerp(-0.53, 0.29, i / 16), r = skinAt(z, 1.86, SP.axis) + 0.024, y = (SP.axis || 1.3) + Math.cos(1.86) * r, X = Math.sin(1.86) * r * x; b.tuft([X, y + 0.01, z], [x, 0, 0], [x * 0.08, -1, rnd() * 0.16 - 0.12], 0.1 + rnd() * 0.03, 0.017, i % 3 ? mix(col, C('#fff6df'), 0.6) : gold, [...bodyW({ z }), [x > 0 ? 'luL' : 'luR', 0.14]], 0.8, 1.05); } // fringe
  b.tile = 'leather'; wrap(0.1, 0.17, 3.12, 0.012, leatherD, 1, 30); // girth
  b.rough = 0.55;
  b.loft([{ p: [0, 1.66, -0.44], r: [0.16, 0.05] }, { p: [0, 1.7, -0.36], r: [0.2, 0.09] }, { p: [0, 1.62, -0.26], r: [0.2, 0.08] }, { p: [0, 1.56, -0.04], r: [0.2, 0.09] }, { p: [0, 1.6, 0.14], r: [0.19, 0.09] }, { p: [0, 1.66, 0.24], r: [0.12, 0.1] }, { p: [0, 1.62, 0.32], r: [0.06, 0.05] }], { segs: 12, c: leather, w: [['body', 1]] });
  b.loft([{ p: [0, 1.68, 0.2], r: [0.03, 0.03] }, { p: [0, 1.82, 0.25], r: [0.028, 0.028] }, { p: [0, 1.83, 0.255], r: [0.055, 0.05] }, { p: [0, 1.86, 0.26], r: [0.045, 0.045] }], { segs: 7, c: gold, w: [['body', 1]] });
  b.rough = 0.9;
  // saddle roll
  b.loft([-0.3, -0.29, -0.13, -0.12, -0.09, -0.08, 0.08, 0.09, 0.12, 0.13, 0.29, 0.3].map((x, i) => ({ p: [x, 1.64, -0.62], r: [0.08, 0.08], c: [3, 4, 7, 8].includes(i) ? leatherD : mul(leather, i % 2 ? 1.25 : 1.5) })), { segs: 8, sideRef: [0, 0, 1], w: [['hips', 0.55], ['body', 0.45]] });
  // bridle and reins
  const band = (y, z, rx, ry, c) => b.loft([{ p: [0, y + 0.012, z - 0.014], r: [rx, ry] }, { p: [0, y - 0.012, z + 0.014], r: [rx, ry] }], { segs: 8, c, w: H, cap: false });
  if (isHorse) band(1.9, 1.52, 0.077, 0.096, leatherD); const [my, mz] = SP.mouth || [1.86, 1.56], mb = SP.mouthBone || 'head';
  for (const [s, x] of [['L', 1], ['R', -1]]) b.sheet(8, 1, (u, v) => ({ p: [lerp(0.08, 0.12, u) * x + Math.sin(u * Math.PI) * 0.09 * x, lerp(my, 1.87, u) - Math.sin(u * Math.PI) * 0.16 + v * 0.03, lerp(mz, 0.4, u)], c: leatherD, w: [[mb, 1 - sst(0, 1, u)], ['ah' + s, sst(0, 1, u)]] }));

  // ---- rider ----
  b.tile = null; b.rough = 0.88; dressRider(b, look, { rnd });
  const g = b.build(), ao = b.ao, F = fields(g, ao, 0, 0.022), Fm = fields(g, ao, 3, 0.026), tex = { hide: texture(paintHide(look, F)), man: texture(paintMan(look, Fm)) }, A = g.attributes.auv.array, col3 = g.attributes.color.array;
  for (let i = 0; i < ao.length; i++) { const m = A[i * 3 + 2]; if (m === 0 || m === 3) col3[i * 3] = col3[i * 3 + 1] = col3[i * 3 + 2] = lerp(0.5, 1.04, ao[i]); } // the colour now lives in the painting, the mesh keeps only its shade
  const out = { g, tex }; cache.set(look, out); return out;
}

// ---------- motion ----------
const LEGS = [['fuL', 'fkL', 'ffL'], ['fuR', 'fkR', 'ffR'], ['huL', 'hsL', 'hkL', 'hfL'], ['huR', 'hsR', 'hkR', 'hfR']].map((l) => l.map((n) => B[n]));
const GALLOP = [0.42, 0.56, 0, 0.12], TROT = [0.5, 0, 0, 0.5]; // hoof-strike times: fore L, fore R, hind L, hind R
const tmp = [0, 0, 0, 0], tmp2 = [0, 0, 0, 0], wmat = new THREE.Matrix4();
const starA = new THREE.Color(), BLACK = new THREE.Color(0, 0, 0);

export function createHorse(look = 0) {
  look = ((look % RIDERS.length) + RIDERS.length) % RIDERS.length; const MV = MOUNTS[RIDERS[look].mount].move;
  const made = buildGeometry(look), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide }); inkSkin(mat, made.tex, look === 8);
  const mesh = new THREE.SkinnedMesh(made.g, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.scale.setScalar(SCALE);
  const bones = BONES.map(([n]) => { const b = new THREE.Bone(); b.name = n; b.rotation.order = 'YXZ'; return b; }), rest = [];
  BONES.forEach(([, par, x, y, z], i) => { const p = par ? BONES[B[par]] : null; rest.push([x - (p ? p[2] : 0), y - (p ? p[3] : 0), z - (p ? p[4] : 0)]); bones[i].position.set(...rest[i]); if (p) bones[B[par]].add(bones[i]); });
  mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.3, 0), 3.2); mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-2.5, -1, -3), new THREE.Vector3(2.5, 4.4, 3));
  const group = new THREE.Group(); group.add(mesh); const cloak = new Cloak(look); mesh.add(cloak.group);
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
        if (wI > 0.01) { add('neck1', Math.max(0, Math.sin(t * 0.7)) * 0.16 * wI, Math.sin(t * 0.9) * 0.22 * wI); add('head', 0, Math.sin(t * 1.1 + 1) * 0.16 * wI); }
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
        if (m.jab >= 0 && arm.kind !== 'boot') { ry += arm.pose(u, x, set, add); roll += x * 0.07 * sst(0, 0.08, u) * (1 - sst(0.3, 0.9, u)); } else if (m.jab >= 0) { // knee to the chest, a snap straight out that overshoots, then a long follow-through
          const cock = 1 - sst(0.02, 0.1, u), out = sst(0.03, 0.13, u) * (1 - sst(0.5, 1, u)), w = Math.max(cock, out), over = 1 + 0.22 * Math.sin(clamp((u - 0.1) / 0.3, 0, 1) * Math.PI); ext = out;
          set('lu' + d, lerp(-1.5, -0.35, out), 0, x * lerp(0.35, 1.5 * over, out), w); set('ll' + d, lerp(1.5, -0.62, out), 0, 0, w); add('seat', 0, x * 0.3 * out, -x * 0.5 * out); add('spine', 0.1 * out, -x * 0.35 * out, -x * 0.62 * out); set('rhead', 0, x * 0.5, x * 0.35, out); const o = d === 'R' ? 'L' : 'R'; set('au' + o, -0.7, 0, -x * 2.1, out); set('al' + o, -0.3, 0, 0, out); ry += 0.16 * out; roll += x * 0.12 * out; }
        for (const q of ['L', 'R']) { const k = q === d ? 1 + ext * 0.75 : 1, f = q === d ? 1 + ext * 0.5 : 1; bones[B['lu' + q]].scale.set(1 + (f - 1) * 0.4, k, 1 + (f - 1) * 0.4); bones[B['ll' + q]].scale.setScalar(f); } }

      // --- slide: haunches dropped, legs braced across the turn, hooves chattering ---
      if (m.slide > 0.01) {
        const w = m.slide, d = m.side, lv = s.level || 0, j = Math.sin(t * 38) * 0.07, j2 = Math.sin(t * 33 + 2) * 0.07, tight = clamp(steer * d, -1, 1), scr = Math.sin(TAU * ph * 1.0), z1 = d * 0.42; // d=+1 (right): feet swing to the left
        const S = 0.85 * w; // a little of the gallop still shows, so it never freezes
        const out = d > 0 ? [0, 1] : [1, 0], [fo, fi] = out;
        leg(fo, S, z1 + 0.12 * d, -0.62 + j, 0.05, -0.2); leg(fi, S, z1 * 0.55, -0.2 + scr * 0.42, 0.55 - scr * 0.5, 0.35);
        leg(fo + 2, S, z1 + 0.08 * d, -0.86 + j2, 0.55, -0.3, -0.25); leg(fi + 2, S, z1 * 0.8, -0.55 - scr * 0.25, 0.75 + scr * 0.2, -0.55, 0);
        roll += w * d * (0.4 + 0.1 * tight + lv * 0.02); yaw -= w * d * (0.3 + 0.1 * tight); pitch = lerp(pitch, -0.13, w * 0.8) ; y = lerp(y, -0.13, w) + Math.abs(j) * 0.15 * w;
        set('hips', -0.2, d * 0.12, 0, w); set('chest', 0.05, -d * 0.12, 0, w); set('neck1', 0.02 + scr * 0.05, -d * 0.24, -d * 0.12, w); set('neck2', -0.02, -d * 0.26, 0, w); set('head', 0.05, -d * 0.16, -d * 0.2, w); add('jaw', 0.2 * w);
        add('tail1', 0, d * 0.75 * w); add('tail2', 0, d * 0.5 * w);
        // rider hangs off the inside, outside arm thrown high like a bronc rider
        set('seat', 0, 0, d * 0.12, w); set('spine', 0.16, -d * 0.12, d * 0.3, w); set('ribs', 0.14, -d * 0.18, d * 0.2, w); set('rhead', 0.02, -d * 0.22, -d * 0.42, w);
        const o = d > 0 ? 'L' : 'R', n = d > 0 ? 'R' : 'L', wave = Math.sin(t * 9) * 0.2; set('au' + o, -0.5 + wave * 0.5, 0, d * 1.75 + wave, w); set('al' + o, -0.7, 0, d * 0.5, w); set('au' + n, -0.35, 0, 0, w); add('lu' + n, 0, 0, -d * 0.12 * w); add('lu' + o, 0, 0, d * 0.14 * w); ry = lerp(ry, 0.03, w);
        api.strikes = 0; m.skid += dt * 14; if (m.skid >= 1) { m.skid %= 1; api.strikes = 15; }
      }

      // --- airborne: stretch on take-off, tuck at the top, reach for the ground ---
      if (m.air > 0.01) {
        const w = m.air, a = s.air || 0.3, tk = sst(0.06, 0.26, a) * (1 - 0.65 * sst(0.55, 0.95, a));
        for (const i of [0, 1]) leg(i, w, 0, lerp(-0.7, -1.3, tk), lerp(0.5, 1.95, tk) - i * 0.18, lerp(0.2, 1.2, tk));
        for (const i of [2, 3]) leg(i, w, 0, lerp(0.75, 0.2, tk) + (i - 2) * 0.12, lerp(0, 0.95, tk), lerp(0.25, -0.4, tk), 0.8);
        pitch = lerp(pitch, lerp(-0.3, 0.16, sst(0.1, 0.85, a)), w); y = lerp(y, 0.03, w); set('hips', 0.06, 0, 0, w * 0.8); set('neck1', 0.3, 0, 0, w * 0.6); set('head', -0.36, 0, 0, w * 0.6); add('tail1', 0.35 * w); add('mane1', -0.3 * w); add('mane2', -0.35 * w);
        ry = lerp(ry, 0.15, w); set('spine', 0.42, 0, 0, w * 0.7); set('ribs', 0.32, 0, 0, w * 0.6);
      }
      { const n = inAir ? s.trick || 0 : 0; if (n > (m.trickN || 0) && !(m.told > 0) && !stunts.on) stunts.start(pickStunt(0.5, n + (m.trickNo = (m.trickNo || 0) + 1), look), 0.5); m.trickN = n; m.told = Math.max(0, (m.told || 0) - 1); }
      if (m.trick > 0.01) { // the horse holds steady and kicks its heels out; the rider does the showing off (stunts.js)
        const w = m.trick, kick = Math.sin(clamp(m.trickT / 0.5, 0, 1) * Math.PI); pitch += kick * 0.1; for (const i of [2, 3]) leg(i, w * kick, (i === 2 ? 1 : -1) * 0.14, 1.2, -0.1, 0.4, 0.4); for (const i of [0, 1]) leg(i, w, (i ? -1 : 1) * 0.08, -1.25, 1.9, 1.3);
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
      if (s.down || s.spinT > 0 || s.trainT > 0 || m.jab >= 0) stunts.stop(); stunts.pose(dt, !inAir);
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
      cloak.look(mat.opacity, mat.depthWrite); if (group.visible) { Mi.copy(mesh.matrixWorld).invert(); const at = (n, x, y, z) => v0.set(x, y, z).applyMatrix4(M.multiplyMatrices(Mi, bones[B[n]].matrixWorld)), W = cloak.body, put = (k) => { W[k] = v0.x; W[k + 1] = v0.y; W[k + 2] = v0.z; }; at('seat', 0, 0.02, -0.02); put(0); at('ribs', 0, 0.2, -0.02); put(3); W[6] = 0.27 * cloak.bulk; at('hips', 0, -0.03, -0.42); put(7); at('chest', 0, -0.02, 0.1); put(10); W[13] = m.wasDown ? 0 : MV?.paw ? 0.42 : 0.37; at('hips', 0, 0.14, -0.3); put(14); at('body', 0, 0.3, -0.1); put(17); W[20] = m.wasDown ? 0 : 0.2;
        for (const s of cloak.sheets) { const n = s.low ? 'seat' : 'ribs', [, , bx, by, bz] = BONES[B[n]]; M.multiplyMatrices(Mi, bones[B[n]].matrixWorld); for (let k = 0; k < s.pins.length; k++) { const p = s.pins[k]; v0.set(p[0] - bx, p[1] - by, p[2] - bz).applyMatrix4(M); s.pin[k * 3] = v0.x; s.pin[k * 3 + 1] = v0.y; s.pin[k * 3 + 2] = v0.z; } }
        if (dt > 1e-5) { m.py ??= group.position.y; const vy = clamp((group.position.y - m.py) / dt, -14, 14); m.py = group.position.y; for (const s of cloak.sheets) s.step(dt, W, sp, m.lean + m.slide * m.side * 0.9, vy, y + fy); } } else cloak.fresh = true;
      for (let i = 0; i < 4; i++) { const L = LEGS[i]; hooves[i].copy(HOOF).applyMatrix4(bones[L[L.length - 1]].matrixWorld); }
      hand.set(0, 0, 0.05).applyMatrix4(bones[B.ahR].matrixWorld);
      if (gun) { const g = gun.group; g.position.copy(hand); group.worldToLocal(g.position); g.position.y += 0.06; const r = gun.spin ? 0 : Math.exp(-(m.act?.t || 0) * 9) * 0.5; g.rotation.set(-r, 0, 0); g.rotation.order = 'YXZ'; g.rotation.y = m.aimF < 0 ? Math.PI : 0; g.scale.setScalar(Math.max(0.01, m.aimW)); gun.spin?.(t * 34); }
      if (s.rideT > 0) { if (!pods) { pods = createPods().group; bones[B.body].add(pods); pods.position.set(0, 0.12, -0.2); } pods.visible = true; pods.scale.setScalar(0.9 + Math.sin(t * 60) * 0.02); } else if (pods) pods.visible = false;
      if (m.jab >= 0 && !s.down && !(s.spinT > 0) && !(s.trainT > 0)) { const L = m.jabX > 0, k = arm.kind === 'boot'; grip.set(0, k ? -0.12 : 0, k ? 0 : 0.05).applyMatrix4(bones[k ? B[L ? 'llL' : 'llR'] : B[L ? 'ahL' : 'ahR']].matrixWorld); group.worldToLocal(grip); arm.place(m.jab, m.jabX, grip, 1.15); } else arm.hide();
      loop.visible = m.lasso > 0.3; if (loop.visible) { const q = t * 11; loop.position.copy(hand); group.worldToLocal(loop.position); loop.position.y += 0.5; loop.position.x += Math.sin(q) * 0.35; loop.position.z += Math.cos(q) * 0.35; loop.rotation.set(Math.PI / 2 + Math.sin(q) * 0.25, Math.cos(q) * 0.25, 0); loop.scale.setScalar(m.lasso * 1.15); }
      if (trailId) { trail.position.y = 0.72 + Math.sin(t * 9) * 0.07; trail.position.x = Math.sin(t * 3.1) * 0.12; trail.rotation.y += dt * 2.4; }
    },
    get stunting() { return stunts.on; }, get stuntId() { return stunts.id; }, bones: B,
    freeze(ph) { m.ph = ph; api.animate(m.last, 1e-6); }, // bench only: hold one point of the stride
    dispose() { arm.dispose(); cloak.dispose(); mat.dispose(); mesh.skeleton.dispose(); loop.geometry.dispose(); loop.material.dispose(); group.removeFromParent(); },
  };
  return api;
}
