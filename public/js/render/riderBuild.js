// Builds the body of one mount and its rider: skeleton, sculpted skin, tack, clothes and paintings. No page needed, so it can run in a worker. Animated in horse.js.
import { riderOf, rowOf, baseOf } from '../shared/builds.js';
import * as THREE from '/vendor/three/build/three.module.js';
import { RIDERS } from '../shared/riders.js';
import { MOUNTS, BEASTS } from './mounts.js';
import { Builder, setBones, setVolumes, sculpt, hit, skinAt, VOL, SEGS } from './sculpt.js';
import { dressRider } from './people.js';
import { fields, paintHide } from './hides.js';
import { paintMan } from './peoplePaint.js';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- skeleton (name, parent, bind position) ----------
export const BONES = [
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
export const B = Object.fromEntries(BONES.map((b, i) => [b[0], i])); setBones(B);

const C = (h) => new THREE.Color(h), mul = (c, k) => c.clone().multiplyScalar(k), mix = (a, b, t) => a.clone().lerp(b, clamp(t, 0, 1));

// Which horses get white socks / blaze, and which riders wear their hair long.
const EXTRA = [{ blaze: 1, socks: [1, 0, 1, 1], long: 1 }, { blaze: 1, socks: [0, 0, 0, 0] }, { blaze: 0, socks: [0, 0, 1, 0], long: 1 }, { blaze: 0, socks: [0, 0, 0, 0], dapple: 1 }, { blaze: 1, socks: [1, 1, 1, 1], long: 1 }, { blaze: 0, socks: [0, 0, 0, 0] }, { blaze: 1, socks: [0, 1, 1, 0], long: 1 }, { blaze: 0, socks: [0, 0, 1, 1], paint: 1 }];
// Everything heavy about one rider: the mesh and its two paintings, as plain arrays and canvases. Takes over half a second, so it runs in a worker (riderForge.js).
export function buildRider(look) {
  const wild = BEASTS[look], R = wild || riderOf(look), X = rowOf(look, 'extra', EXTRA) || { socks: [0, 0, 0, 0] }, SP = MOUNTS[R.mount], isHorse = R.mount === 'horse', b = new Builder(); setVolumes(SP.sculpt ? SP.sculpt(VOL) : VOL);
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
  b.rough = 0.8; b.proj = 0; const skin = sculpt('mount ' + R.mount, SP.seg || SEGS, [SP.wide || 0.44, SP.low || 0.62, 2.37, -1.16, 1.91]); b.skin(skin, hide); b.proj = null;
  const H = [['head', 1]];
  if (isHorse) for (const x of [1, -1]) {
    b.tile = 'fur'; b.loft([{ p: [0.06 * x, 2.2, 1.16], r: [0.036, 0.03] }, { p: [0.072 * x, 2.29, 1.17], r: [0.036, 0.026] }, { p: [0.08 * x, 2.4, 1.2], r: [0.006, 0.006] }], { segs: 5, c: (q) => mix(coat, mane, sst(2.24, 2.4, q.y)), w: H }); b.tile = null; // ears
    b.loft([{ p: [0.098 * x, 2.115, 1.33], r: [0.014, 0.012] }, { p: [0.112 * x, 2.1, 1.35], r: [0.026, 0.026] }, { p: [0.104 * x, 2.08, 1.375], r: [0.012, 0.012] }], { segs: 8, c: C('#120a08'), w: H }); b.ball([0.122 * x, 2.112, 1.362], 0.009, C('#fff8ea'), H, 5);
    b.loft([{ p: [0.05 * x, 1.79, 1.72], r: [0.014, 0.016] }, { p: [0.058 * x, 1.765, 1.735], r: [0.016, 0.018] }], { segs: 5, c: C('#160d0a'), w: H });
  }
  // Mane: many fine locks falling off the crest, plus a forelock
  b.rough = 0.8; b.tile = 'hair'; let sd = 7 + baseOf(look); const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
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
    SP.dress(b, { coat, mane, look, b, skin, tube: (...a) => b.tube(...a), hit, ball: (...a) => b.ball(...a), bodyW, rnd, rope: (r, c) => strand(0, 0, r, 0.86, c, 7) }); b.rough = 0.8;
  }
  if (isHorse) strand(0, 0, 0.08, 0.94, mul(mane, 0.85), 9);
  if (isHorse) for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU, q = 0.06 + rnd() * 0.07; strand(Math.cos(a) * q * 1.15, Math.sin(a) * q, 0.022 + rnd() * 0.02, 0.72 + rnd() * 0.34, mul(mane, 0.7 + rnd() * 0.75)); }
  // Lower legs: knees, hocks, tendons, fetlocks, hooves
  b.rough = 0.8; b.tile = null; const K = 1.2 * (SP.leg || 1), paws = SP.paws && C(SP.paws); b.proj = wild && paws ? null : 0; [['L', 1], ['R', -1]].forEach(([s, x], si) => {
    const sock = (i, top) => (q) => (paws ? mul(paws, q.y < 0.05 ? 0.6 : 1) : q.y < 0.088 ? mul(hoofC, X.socks[i] ? 2.1 : 1) : X.socks[i] ? mix(white, mul(points, 0.9), sst(top - 0.02, top + 0.03, q.y + wob(q) * 0.02)) : mix(points, hide(q), sst(0.62, 0.95, q.y)));
    const fw = (q) => { const k = sst(0.55, 0.67, q.y), f = sst(0.13, 0.21, q.y); return [['fu' + s, k], ['fk' + s, (1 - k) * f], ['ff' + s, (1 - k) * (1 - f)]]; };
    b.loft([[0.84, 0.555, 0.055, 0.07], [0.74, 0.555, 0.052, 0.06], [0.685, 0.56, 0.05, 0.055], [0.645, 0.568, 0.054, 0.058], [0.6, 0.57, 0.055, 0.056], [0.56, 0.558, 0.047, 0.05], [0.51, 0.55, 0.038, 0.046], [0.4, 0.545, 0.031, 0.042], [0.27, 0.542, 0.032, 0.043], [0.21, 0.542, 0.041, 0.05], [0.17, 0.545, 0.044, 0.05], [0.13, 0.562, 0.037, 0.04], [0.1, 0.578, 0.043, 0.046], [0.088, 0.58, 0.05, 0.054], [0.086, 0.58, 0.052, 0.056], [0.03, 0.6, 0.06, 0.07], [0.0, 0.608, 0.064, 0.078]].map(([y, z, w, d]) => ({ p: [0.18 * x, y, z], r: [w * K, d * K] })), { segs: 11, c: sock(si, 0.34), w: fw });
    const hw = (q) => { const k = sst(0.51, 0.63, q.y), f = sst(0.13, 0.21, q.y); return [['hs' + s, k], ['hk' + s, (1 - k) * f], ['hf' + s, (1 - k) * (1 - f)]]; };
    b.loft([[0.84, -0.68, 0.05, 0.06], [0.74, -0.745, 0.048, 0.062], [0.68, -0.8, 0.045, 0.066], [0.625, -0.85, 0.05, 0.07], [0.575, -0.866, 0.052, 0.064], [0.53, -0.86, 0.046, 0.056], [0.47, -0.848, 0.037, 0.05], [0.36, -0.832, 0.033, 0.045], [0.26, -0.815, 0.034, 0.046], [0.21, -0.806, 0.043, 0.053], [0.17, -0.795, 0.045, 0.052], [0.13, -0.772, 0.038, 0.041], [0.1, -0.757, 0.044, 0.047], [0.088, -0.752, 0.051, 0.055], [0.086, -0.752, 0.053, 0.057], [0.03, -0.733, 0.061, 0.07], [0.0, -0.726, 0.064, 0.077]].map(([y, z, w, d]) => ({ p: [0.19 * x, y, z], r: [w * K, d * K] })), { segs: 11, c: sock(si + 2, 0.42), w: hw });
  });

  b.proj = null; let reins = 0;
  if (!wild) { // a wild one wears nothing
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
  const at0 = b.ix.length; for (const [s, x] of [['L', 1], ['R', -1]]) b.sheet(8, 1, (u, v) => ({ p: [lerp(0.08, 0.12, u) * x + Math.sin(u * Math.PI) * 0.09 * x, lerp(my, 1.87, u) - Math.sin(u * Math.PI) * 0.16 + v * 0.03, lerp(mz, 0.4, u)], c: leatherD, w: [[mb, 1 - sst(0, 1, u)], ['ah' + s, sst(0, 1, u)]] }));
  { const cut = b.ix.splice(at0); reins = cut.length; b.ix = cut.concat(b.ix); b.tufts = b.tufts.map((t) => t + reins); } // reins go first in the list, so they can be left out while nobody holds them

  // ---- rider ----
  b.tile = null; b.rough = 0.88; dressRider(b, look, { rnd });
  }
  const far = lods(b, reins), full = b.ix.length, g = b.build(), ao = b.ao, F = fields(g, ao, 0, 0.022), Fm = fields(g, ao, 3, 0.026), pics = { hide: paintHide(look, F), man: paintMan(wild ? 8 : look, Fm) }, A = g.attributes.auv.array, col3 = g.attributes.color.array;
  for (let i = 0; i < ao.length; i++) { const m = A[i * 3 + 2]; if (m === 0 || m === 3) col3[i * 3] = col3[i * 3 + 1] = col3[i * 3 + 2] = lerp(0.5, 1.04, ao[i]); } // the colour now lives in the painting, the mesh keeps only its shade
  const at = {}; for (const k in g.attributes) at[k] = g.attributes[k].array; const index = new Uint32Array(full + far[0].length + far[1].length); index.set(b.ix); index.set(far[0], full); index.set(far[1], full + far[0].length);
  return { at, index, parts: [[0, full, reins], [full, far[0].length, far[0].reins], [full + far[0].length, far[1].length, far[1].reins]], ...pics };
}
// Two plainer versions for riders further off and for shadows. They share the same points: near neighbours facing the same way are pulled together, and most locks of fur are dropped.
function lods(b, reins) {
  const n = b.p.length / 3, N = new Float32Array(n * 3), P = b.p, ix = b.ix, tuft = new Set(b.tufts);
  for (let t = 0; t < ix.length; t += 3) { const i = ix[t] * 3, j = ix[t + 1] * 3, k = ix[t + 2] * 3, ax = P[j] - P[i], ay = P[j + 1] - P[i + 1], az = P[j + 2] - P[i + 2], bx = P[k] - P[i], by = P[k + 1] - P[i + 1], bz = P[k + 2] - P[i + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; for (const q of [i, j, k]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } }
  return [[0.05, 2], [0.085, 4]].map(([h, every]) => {
    const seen = new Map(), to = new Uint32Array(n), out = []; for (let i = 0; i < n; i++) { const j = i * 3, x = N[j], y = N[j + 1], z = N[j + 2], X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z), face = X > Y && X > Z ? (x > 0 ? 0 : 1) : Y > Z ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5, a = Math.floor(b.a[j + 2] * 10), flat = a >= 10 && a < 30 ? Math.floor(b.a[j] * 24) * 25 + Math.floor(b.a[j + 1] * 24) : 0;
      const key = ((Math.floor(P[j] / h) + 64) * 128 + Math.floor(P[j + 1] / h) + 16) * 128 + Math.floor(P[j + 2] / h) + 64, k = key * 6 + face + (a * 625 + flat) * 2 ** 27; const s = seen.get(k); if (s === undefined) { seen.set(k, i); to[i] = i; } else to[i] = s; }
    let q = 0; out.reins = 0; for (let t = 0; t < ix.length; t += 3) { if (t === reins) out.reins = out.length; if (tuft.has(t)) { if (q++ % every === 0) { const i = ix[t], tip = ix[t + 20]; out.push(i, i + 1, tip, i + 1, i + 2, tip, i + 2, i, tip); } t += 18; continue; } const i = to[ix[t]], j = to[ix[t + 1]], k = to[ix[t + 2]]; if (i !== j && j !== k && i !== k) out.push(i, j, k); }
    return out;
  });
}
