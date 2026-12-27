// Hooves, sliding and the ground under them. ground() says what a rider is on; every kind has its own hoof, slide and landing.
import { TAU, noise, rnd, filt, env, hump, modes, weight, bits, slip } from './dsp.js';

const dirt = (lo, grit) => (sr) => { // heel then toe, a push of low air, and clods coming down after
  const w = weight(sr, lo, 150, 46, 0.04, 2), f = filt(sr), g = filt(sr), c = bits(6, 0.035, 0.13, 420, 1900, 0.006), toe = 0.011 + rnd() * 0.004;
  return (t) => { const n = noise(); return w(t) + f.run(n, 1350 * Math.exp(-t * 50) + 330, 0.8).lp * (env(t, 0.0012, 0.017) + 0.7 * env(t - toe, 0.0012, 0.02)) * 2.3 + g.run(n, 2300, 0.7).bp * env(t - 0.018, 0.012, 0.036) * grit + c(t) * 0.24; };
};
const scrub = (lo) => (sr) => { const w = weight(sr, lo, 95, 48, 0.04, 1.6), f = filt(sr), g = filt(sr); let c = 0; return (t) => { if (rnd() < 0.02 * Math.exp(-t * 14)) c = noise(); c *= 0.93; return w(t) * 0.85 + f.run(noise(), 3000, 0.6).bp * env(t, 0.01, 0.05) * 0.5 + g.run(c, 2200, 1.2).bp * 1.2; }; };
const wood = (k) => (sr) => { const m = modes([[118 * k, 1, 0.075], [196 * k, 0.8, 0.06], [331 * k, 0.6, 0.04], [574 * k, 0.45, 0.024], [1020 * k, 0.25, 0.012]]), w = weight(sr, 66, 80, 50, 0.035, 1.5), f = filt(sr); return (t) => m(t) * Math.min(1, t / 0.0008) + w(t) * 0.6 + f.run(noise(), 2100, 0.9).bp * env(t, 0.0005, 0.006) * 0.9; };
const stone = (k) => (sr) => { const m = modes([[612 * k, 0.8, 0.02], [1130 * k, 1, 0.016], [1890 * k, 0.7, 0.011], [3020 * k, 0.4, 0.007]]), w = weight(sr, 78, 110, 60, 0.03, 1.7), f = filt(sr); return (t) => m(t) * Math.min(1, t / 0.0005) * 0.8 + w(t) * 0.85 + f.run(noise(), 3600, 0.9).bp * (env(t, 0.0004, 0.005) + 0.4 * env(t - 0.013, 0.0004, 0.006)) * 0.7; }; // iron shoe on rock
const metal = (k) => (sr) => { const m = modes([[151 * k, 0.8, 0.09], [263 * k, 0.9, 0.1], [437 * k, 0.8, 0.08], [742 * k, 0.65, 0.055], [1270 * k, 0.5, 0.035], [2210 * k, 0.3, 0.018]]), w = weight(sr, 70, 90, 55, 0.032, 1.6), f = filt(sr); return (t) => m(t) * Math.min(1, t / 0.0006) * 0.7 + w(t) * 0.7 + f.run(noise(), 3000, 0.9).bp * env(t, 0.0004, 0.006) * 0.8; };
const water = (k) => (sr) => { const w = weight(sr, 58, 85, 40, 0.036, 1.4), f = filt(sr), g = filt(sr), D = Array.from({ length: 5 }, () => ({ at: 0.04 + rnd() * 0.16, f: (600 + rnd() * 900) * k })); return (t) => { let s = 0; for (const d of D) { const u = t - d.at; if (u > 0 && u < 0.04) s += Math.sin(TAU * (d.f * u + 8000 * u * u)) * hump(u, 0.04, 0.1); } const n = noise(); return w(t) * 0.8 + f.run(n, (900 + 2700 * Math.min(1, t * 14)) * k, 0.8).bp * (env(t, 0.003, 0.035) + 0.5 * hump(t - 0.03, 0.2, 0.25)) * 1.2 + g.run(n, 380, 0.8).lp * env(t, 0.003, 0.03) * 0.7 + s * 0.22; }; };
const snow = (k) => (sr) => { const w = weight(sr, 54, 70, 38, 0.034, 1.3), f = filt(sr), g = filt(sr); let c = 0; return (t) => { if (rnd() < 0.07 * Math.exp(-t * 16)) c = 1; c *= 0.945; const n = noise(); return w(t) * 0.85 + f.run(n * c, 2300 * k, 1).bp * 1.3 + g.run(n, 300, 0.8).lp * env(t, 0.004, 0.035) * 0.9; }; }; // a soft thud with a squeak in it

// Slides are two seconds that loop. Low tearing underneath, the surface's own voice on top.
const tear = (sr, lowAmt, grain, top) => { const f = filt(sr), g = filt(sr), h = filt(sr); let c = 0, a = 0; return (t) => { const n = noise(); if (rnd() < 0.0035) a = 0.5 + rnd() * 0.5; a *= 0.9975; if (rnd() < grain) c = noise(); c *= 0.9; return f.run(n, 170, 0.8).lp * lowAmt * (0.75 + 0.5 * a) + g.run(n, 900, 0.7).bp * (0.35 + 0.65 * a) + h.run(c, top, 0.8).bp * 1.2; }; };
export const HOOVES = {
  dirt0: [0.24, dirt(72, 0.4)], dirt1: [0.24, dirt(63, 0.3)], dirt2: [0.24, dirt(80, 0.48)],
  scrub0: [0.2, scrub(56)], scrub1: [0.2, scrub(64)], wood0: [0.28, wood(1)], wood1: [0.28, wood(1.17)], stone0: [0.16, stone(1)], stone1: [0.16, stone(0.86)], metal0: [0.4, metal(1)], metal1: [0.4, metal(1.13)], water0: [0.28, water(1)], water1: [0.28, water(0.84)], snow0: [0.22, snow(1)], snow1: [0.22, snow(0.85)],
  jingle: [0.24, () => { const m = modes([[3120, 0.8, 0.05], [4390, 0.7, 0.045], [5730, 0.5, 0.03]]), n = modes([[3560, 0.6, 0.05], [5020, 0.5, 0.035]]); return (t) => m(t) * Math.min(1, t / 0.0006) + (t > 0.055 ? n(t - 0.055) * 0.6 : 0); }], // bit, buckles and spurs
  dig: [0.34, (sr) => { const w = weight(sr, 52, 100, 30, 0.07, 2), f = filt(sr), c = bits(18, 0.02, 0.26, 700, 3000, 0.005); return (t) => w(t) * 0.8 + f.run(noise(), 1900 - 3600 * t, 0.8).bp * hump(t, 0.32, 0.12) + c(t) * 0.3; }], // hooves biting as a slide starts
  s_dirt: [2, (sr) => tear(sr, 2.2, 0.02, 2300)], s_scrub: [2, (sr) => tear(sr, 1.5, 0.06, 3300)],
  s_wood: [2, (sr) => { const s = slip(sr, 41, 0.35, 6), a = filt(sr), b = filt(sr), l = filt(sr); return () => { const k = s(), n = noise(); return a.run(k, 285, 5).bp * 1.9 + b.run(k, 760, 5).bp * 1.2 + l.run(n, 1500, 0.8).bp * 0.4 * (0.4 + k); }; }], // planks juddering
  s_stone: [2, (sr) => { const s = slip(sr, 63, 0.5, 5), a = filt(sr), b = filt(sr), l = filt(sr); return () => { const k = s(), n = noise(); return a.run(k * n * 1.6 + k * 0.4, 1150, 2.5).bp * 1.5 + b.run(n * k, 3100, 1.4).bp * 1.2 + l.run(n, 210, 0.8).lp * 1.1; }; }],
  s_metal: [2, (sr) => { const s = slip(sr, 77, 0.25, 4), a = filt(sr), b = filt(sr), c = filt(sr), l = filt(sr); return (t) => { const k = s(), n = noise(), x = k * 0.6 + n * k * 0.6, w = 1 + 0.025 * Math.sin(TAU * 1.5 * t); return a.run(x, 610 * w, 8).bp * 1.3 + b.run(x, 1470 * w, 11).bp * 1.1 + c.run(x, 2380 * w, 12).bp * 0.5 + l.run(n, 230, 0.8).lp * 0.9; }; }], // the bad one
  s_water: [2, (sr) => { const f = filt(sr), g = filt(sr), h = filt(sr); let a = 0; return (t) => { const n = noise(); if (rnd() < 0.004) a = 1; a *= 0.997; return f.run(n, 1500 + 500 * Math.sin(TAU * 4 * t), 0.7).bp * (0.6 + 0.6 * a) + g.run(n, 4200, 0.8).bp * 0.3 * (0.4 + a) + h.run(n, 260, 0.8).lp * 1.1; }; }],
  s_snow: [2, (sr) => { const f = filt(sr), g = filt(sr); let c = 0; return () => { if (rnd() < 0.05) c = 1; c *= 0.95; const n = noise(); return f.run(n * (0.25 + c), 1900, 0.9).bp * 1.3 + g.run(n, 220, 0.8).lp * 1.6; }; }],
  wind: [2, (sr) => { const f = filt(sr); return () => f.run(noise(), 900, 0.5).lp; }],
};
export const HOOF_VOL = { dirt: 0.27, scrub: 0.27, wood: 0.31, stone: 0.33, metal: 0.27, water: 0.25, snow: 0.27, jingle: 0.05, dig: 0.4 };
// How the slide sounds and how loud each surface sits; `on` is laid over a landing or a fall there.
export const GROUND = { dirt: { slide: 0.21, on: null }, scrub: { slide: 0.2, on: null }, wood: { slide: 0.22, on: 'plank' }, stone: { slide: 0.25, on: 'flags' }, metal: { slide: 0.18, on: 'sheet' }, water: { slide: 0.16, on: 'splash' }, snow: { slide: 0.17, on: 'crumple' } };

// Beats in one stride: how long until the next, and how hard. Trot, canter, gallop, and the bull at full charge.
export const GAITS = [
  { gaps: [0.25, 0.25, 0.25, 0.25], amp: [0.72, 0.6, 0.76, 0.62], rate: [1, 1.05, 0.97, 1.04] },
  { gaps: [0.27, 0.24, 0.49], amp: [0.75, 1, 0.82], rate: [1, 0.94, 1.06] },
  { gaps: [0.17, 0.17, 0.21, 0.45], amp: [0.62, 0.78, 1, 0.9], rate: [1.02, 1.08, 0.92, 1] },
  { gaps: [0.14, 0.33, 0.14, 0.39], amp: [0.8, 1, 0.75, 0.95], rate: [1.05, 0.95, 1.1, 0.9] },
];

// ---------- what is under a rider ----------
const NAMES = ['dirt', 'scrub', 'wood', 'stone', 'metal', 'water', 'snow'], ID = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const ROAD = { neon: 'stone', bahia: 'stone', dragon: 'stone', mirror: 'water', peak: 'dirt' }, DECK = { neon: 'metal', scrap: 'metal' }, SECOND = { bahia: 'water', scrap: 'metal', herd: 'wood' }, STYLE = { ridge: 'stone', wall: 'stone', isle: 'dirt' };
ROAD.fair = 'wood'; DECK.fair = 'wood'; SECOND.fair = 'snow'; STYLE.cloud = 'snow';
ROAD.motel = 'stone'; SECOND.motel = 'stone';
const maps = new WeakMap();
function survey(T, def) { // worked out once for each path, then it is one lookup a frame
  const N = T.N, A = new Uint8Array(N), road = ID[(T.id && SECOND[def.id]) || ROAD[def.id] || 'dirt'], spec = T.spec, span = T.span || 1, list = (spec || def).bridges || [];
  for (let i = 0; i < N; i++) {
    let g = road; const k = T.kind[i]; if (T.bio?.snow?.[i] > 0.5) g = ID.snow; if (T.wet[i]) g = ID.water;
    if (k === 2 && g === ID.dirt) g = ID.stone; else if (k === 3) { let u = i / N; if (spec) u = (((u - spec.from) % 1) + 1) % 1 / span; const b = list.find((r) => u >= r.from - 0.002 && u <= r.to + 0.002); const deck = DECK[def.id] || STYLE[b?.style] || 'wood'; g = deck === 'stone' && g === ID.snow ? g : ID[deck]; }
    A[i] = g;
  }
  return A;
}
export function ground(track, r) {
  const T = track.on ? track.on(r) : track; let A = maps.get(T); if (!A) maps.set(T, (A = survey(T, track.def || {}))); const i = r.idx % T.N;
  return T.icy?.(r.s, r.d) ? 'stone' : Math.abs(r.d) > T.hw[i] + 0.3 && T.kind[i] < 2 ? (A[i] === ID.snow ? 'snow' : A[i] === ID.water ? 'water' : 'scrub') : NAMES[A[i]];
}
export const inCave = (track, r) => { const T = track.on ? track.on(r) : track; return T.kind[r.idx % T.N] === 2; };
