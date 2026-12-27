// Blows, falls and landings. A big hit is built from separate layers (sound.js stacks them): the weapon's own voice, a crack, a body thump, leather, breath, and half a second later the rider meeting the ground.
import { TAU, noise, rnd, filt, env, hump, modes, weight, bits, slip } from './dsp.js';

const steel = (list, sr) => { const m = modes(list); return (t) => (t < 0 ? 0 : m(t) * Math.min(1, t / 0.0006)); };
// Flesh and coat giving way under something hard. `f` is how sharp the edge of it is.
const flesh = (sr, f, d) => { const a = filt(sr), b = filt(sr); return (t) => a.run(noise(), f * Math.exp(-t * 30) + 260, 0.8).lp * env(t, 0.0008, d) * 1.5 + b.run(noise(), 1150, 1.2).bp * env(t, 0.0008, d * 0.6) * 0.9; };

const crack = (hi) => (sr) => { // three slaps inside fifteen thousandths of a second: how a hard slap on leather really goes
  const f = filt(sr), g = filt(sr), h = filt(sr), b = 0.006 + rnd() * 0.003, c = b + 0.005 + rnd() * 0.004;
  return (t) => { const n = noise(), e = env(t, 0.0002, 0.0042) + 0.75 * env(t - b, 0.0002, 0.005) + 0.55 * env(t - c, 0.0003, 0.012); return Math.tanh(1.8 * (f.run(n, hi * 1.3, 0.6).hp * e * 0.22 + g.run(n, hi * 0.72, 1).bp * e * 1.9 + h.run(n, 820, 1.1).bp * (env(t, 0.0004, 0.016) + 0.4 * env(t - c, 0.0005, 0.02)) * 1.3)); };
};
const thump = (lo) => (sr) => { // the chest of it: pitch drops from a knock to a boom, with ribs and meat on top
  const w = weight(sr, lo, 190, 27, 0.1, 2.6), ribs = modes([[lo * 2.3, 1, 0.085], [lo * 3.6, 0.95, 0.06], [lo * 5.9, 0.6, 0.032]]), f = filt(sr);
  return (t) => Math.tanh(1.25 * (w(t) + ribs(t) * Math.min(1, t / 0.001) * 1.15 + f.run(noise(), 2100 * Math.exp(-t * 32) + 330, 0.7).lp * env(t, 0.001, 0.05) * 2.1));
};
const leather = (rate) => (sr) => { // saddle leather wrenching, then a coat snapping round
  const s = slip(sr, rate, 0.45, 7), f = filt(sr), g = filt(sr), h = filt(sr); let c = 0, a = 0;
  return (t) => { const k = s(1 + 0.7 * Math.sin(t * 13)), n = noise(); if (rnd() < 0.0016) a = 1; a *= 0.9985; c += (a - c) * 0.01; return (f.run(k, 520, 5).bp * 2.6 + g.run(k, 1180, 6).bp * 1.4) * hump(t, 0.34, 0.15) + h.run(n, 1900 - 1700 * t, 0.9).bp * (0.12 + c) * hump(t - 0.02, 0.44, 0.25) * 0.8; };
};
const fall = (v) => (sr) => { // shoulder, hip, heel, then a yard of trail with a rider sliding on it
  const at = [0, 0.095 + v * 0.03, 0.21 + v * 0.05, 0.34 + v * 0.03], W = [weight(sr, 74, 170, 30, 0.07, 2.4), weight(sr, 58, 150, 25, 0.1, 2.8), weight(sr, 88, 120, 40, 0.05, 1.8), weight(sr, 100, 110, 45, 0.035, 1.5)], A = [0.8, 1, 0.5, 0.28], f = filt(sr), g = filt(sr), h = filt(sr), stones = bits(34, 0.03, 0.72, 900, 4200, 0.0035);
  return (t) => { let s = 0, d = 0; for (let i = 0; i < 4; i++) { const u = t - at[i]; if (u >= 0) { s += W[i](u) * A[i]; d += env(u, 0.0012, 0.032) * A[i]; } } const n = noise(); return Math.tanh(1.2 * (s + f.run(n, 900, 0.7).lp * d * 2.6 + g.run(n, 1700, 0.8).bp * d * 1.3)) + h.run(n, 2400 - 2100 * Math.min(1, t), 0.7).bp * hump(t - 0.05, 0.85, 0.22) * 0.34 + stones(t) * 0.26; };
};

export const IMPACTS = {
  crack0: [0.16, crack(2700)], crack1: [0.16, crack(3300)], crack2: [0.16, crack(2250)],
  thump0: [0.5, thump(60)], thump1: [0.5, thump(67)], thump2: [0.5, thump(55)],
  leather0: [0.5, leather(74)], leather1: [0.5, leather(58)],
  fall0: [1, fall(0)], fall1: [1, fall(1)],
  // Air moved by the weapon. All three peak 0.17 s in, which is when the blow lands.
  cutair: [0.34, (sr) => { const f = filt(sr), g = filt(sr); return (t) => { const k = Math.min(1, t / 0.17), e = t < 0.17 ? k ** 2.6 : Math.exp(-(t - 0.17) / 0.035), n = noise(); return (f.run(n, 900 + 4300 * k, 4).bp + g.run(n, 500 + 1500 * k, 1.2).bp * 0.6) * e; }; }],
  swing: [0.36, (sr) => { const f = filt(sr), g = filt(sr); return (t) => { const k = Math.min(1, t / 0.17), e = t < 0.17 ? k ** 2.2 : Math.exp(-(t - 0.17) / 0.045), n = noise(); return (f.run(n, 320 + 1500 * k, 1.8).bp + g.run(n, 220, 0.8).lp * 0.9) * e; }; }],
  heave: [0.4, (sr) => { const f = filt(sr), g = filt(sr); return (t) => { const k = Math.min(1, t / 0.17), e = t < 0.17 ? k ** 1.7 : Math.exp(-(t - 0.17) / 0.06), n = noise(); return (f.run(n, 160 + 620 * k, 2.2).bp + g.run(n, 150, 0.9).lp * 1.6) * e * (0.8 + 0.2 * Math.sin(TAU * 24 * t)); }; }],

  // ---- each weapon's own voice, on the beat it connects
  w_sabre: [0.6, (sr) => { const m = steel([[2480, 0.8, 0.13], [3910, 0.7, 0.1], [5630, 0.5, 0.07], [7400, 0.3, 0.04]], sr), f = filt(sr), b = flesh(sr, 4200, 0.03); return (t) => m(t) * 0.42 + f.run(noise(), 7200 * Math.exp(-t * 14) + 1300, 1.6).bp * env(t, 0.001, 0.055) * 1.4 + b(t) * 0.7; }], // a quick bright slice
  w_sword: [0.95, (sr) => { const m = steel([[867, 0.9, 0.24], [1493, 0.8, 0.2], [2310, 0.6, 0.14], [3720, 0.45, 0.09], [5290, 0.25, 0.05]], sr), f = filt(sr), b = flesh(sr, 3000, 0.045); return (t) => m(t) * 0.5 + f.run(noise(), 5200 * Math.exp(-t * 11) + 700, 1.3).bp * env(t, 0.001, 0.08) * 1.2 + b(t); }], // longer, lower, rings
  w_knife: [0.3, (sr) => { const m = steel([[3350, 0.5, 0.04], [5120, 0.4, 0.025]], sr), b = flesh(sr, 2600, 0.022), w = weight(sr, 88, 170, 60, 0.03, 1.7), f = filt(sr); return (t) => b(t) * 1.3 + w(t) * 0.7 + m(t) * 0.3 + f.run(noise(), 1700, 2).bp * env(t - 0.06, 0.012, 0.03) * 0.5; }], // short and close: in, out
  w_hammer: [0.8, (sr) => { const m = steel([[318, 1, 0.12], [509, 0.7, 0.1], [1130, 0.6, 0.07], [1985, 0.35, 0.04]], sr), w = weight(sr, 52, 190, 21, 0.13, 3), f = filt(sr); return (t) => Math.tanh(1.3 * (w(t) * 0.85 + m(t) * 0.75 + f.run(noise(), 1200 * Math.exp(-t * 28) + 160, 0.7).lp * env(t, 0.001, 0.07) * 1.6)); }], // an anvil dropped on a sofa
  w_bat: [0.32, (sr) => { const m = steel([[412, 0.9, 0.032], [765, 1, 0.026], [1290, 0.85, 0.02], [2140, 0.6, 0.012], [3380, 0.35, 0.007]], sr), nails = steel([[4100, 0.4, 0.02], [5900, 0.3, 0.016]], sr), f = filt(sr); return (t) => Math.tanh(1.5 * (m(t) + f.run(noise(), 1900, 0.8).bp * env(t, 0.0004, 0.01) * 1.4)) + nails(t - 0.012) * 0.25; }], // hard ash, dead crisp
  w_scythe: [0.85, (sr) => { const m = steel([[1720, 0.7, 0.26], [2635, 0.8, 0.22], [3960, 0.5, 0.15], [6100, 0.3, 0.08]], sr), f = filt(sr), b = flesh(sr, 3300, 0.05); return (t) => m(t) * 0.34 * (1 + 0.4 * Math.sin(TAU * 19 * t)) + f.run(noise(), 1500 + 5200 * Math.exp(-t * 7), 2.4).bp * hump(t, 0.36, 0.1) * 1.5 + b(t) * 0.9; }], // a long pull, blade singing
  w_axe: [0.45, (sr) => { const m = steel([[236, 1, 0.045], [421, 0.8, 0.035], [733, 0.5, 0.022]], sr), r = steel([[1870, 0.5, 0.08], [3240, 0.3, 0.05]], sr), b = flesh(sr, 3600, 0.026), split = bits(9, 0.004, 0.09, 900, 3000, 0.004); return (t) => Math.tanh(1.4 * (m(t) + b(t) * 1.1)) + r(t) * 0.28 + split(t) * 0.4; }], // chop
  w_pick: [0.4, (sr) => { const m = steel([[2890, 0.8, 0.05], [4470, 0.7, 0.035], [6650, 0.4, 0.02]], sr), w = weight(sr, 74, 190, 55, 0.045, 2), b = flesh(sr, 2400, 0.024); return (t) => m(t) * 0.55 + w(t) * 0.9 + b(t); }], // a spike: all point
  w_spear: [0.6, (sr) => { const m = steel([[188, 0.9, 0.06], [347, 0.8, 0.05], [690, 0.4, 0.03]], sr), sh = modes([[96, 1, 0.16], [283, 0.5, 0.12]]), b = flesh(sr, 2800, 0.03), f = filt(sr); return (t) => m(t) + b(t) * 1.1 + (sh(t) * 0.8 + f.run(noise(), 620, 3).bp * env(t, 0.004, 0.12)) * (0.5 + 0.5 * Math.sin(TAU * 31 * t)) * 0.8; }], // the shaft shivers after
  w_gun: [0.42, (sr) => { const b = flesh(sr, 5200, 0.03), pellets = bits(15, 0, 0.05, 1300, 5200, 0.003), w = weight(sr, 58, 150, 40, 0.07, 2.4), f = filt(sr); return (t) => b(t) * 1.2 + pellets(t) * 0.55 + w(t) + f.run(noise(), 3000, 0.7).bp * env(t - 0.05, 0.02, 0.09) * 0.25; }], // shot tearing into a thick coat (the bang itself goes off with the swing)
  sawnoff: [1.1, (sr) => { const w = weight(sr, 56, 260, 23, 0.1, 3), f = filt(sr), g = filt(sr), h = filt(sr); return (t) => { const n = noise(); return Math.tanh(1.7 * (w(t) + f.run(n, 700 + 8800 * Math.exp(-t * 38), 0.6).lp * env(t, 0.0004, 0.05) * 2.2)) + g.run(n, 750, 0.6).bp * (env(t - 0.06, 0.02, 0.13) + 0.6 * env(t - 0.21, 0.03, 0.2)) * 0.5 + h.run(n, 240, 0.7).lp * env(t - 0.12, 0.05, 0.25) * 0.5; }; }], // both barrels, and the hills answer

  // ---- landings
  land: [0.55, (sr) => { // four hooves inside a tenth of a second, then the saddle, stirrups and rider arrive
    const at = [0, 0.014, 0.047, 0.066], W = at.map((_, i) => weight(sr, 68 + i * 7, 160, 32, [0.06, 0.06, 0.09, 0.1][i], 2)), f = filt(sr), g = filt(sr), tack = steel([[2230, 0.4, 0.05], [3480, 0.5, 0.045], [5150, 0.3, 0.03]], sr), cr = slip(sr, 62, 0.4), h = filt(sr);
    return (t) => { let s = 0, d = 0; for (let i = 0; i < 4; i++) { const u = t - at[i]; if (u >= 0) { s += W[i](u) * 0.62; d += env(u, 0.001, 0.022); } } const n = noise(); return Math.tanh(1.2 * (s + f.run(n, 850, 0.7).lp * d * 2.4)) + g.run(n, 2100, 0.7).bp * env(t - 0.03, 0.03, 0.09) * 0.3 + tack(t - 0.055) * 0.16 + h.run(cr(), 820, 4).bp * hump(t - 0.07, 0.24, 0.3) * 0.7; }; }],
  quake: [0.9, (sr) => { const w = weight(sr, 40, 120, 14, 0.2, 2.8), f = filt(sr), g = filt(sr); return (t) => Math.tanh(1.2 * (w(t) + f.run(noise(), 330 * Math.exp(-t * 6) + 90, 0.8).lp * env(t, 0.003, 0.2) * 2)) + g.run(noise(), 1500, 0.8).bp * env(t - 0.06, 0.06, 0.16) * 0.16; }], // under the biggest hits and drops

  // ---- what you came down on, laid over a landing or a fall
  plank: [0.5, (sr) => { const m = modes([[91, 1, 0.13], [147, 0.9, 0.1], [262, 0.7, 0.07], [418, 0.5, 0.045], [812, 0.25, 0.02]]), r = bits(8, 0.05, 0.25, 180, 620, 0.02), f = filt(sr); return (t) => m(t) * Math.min(1, t / 0.0012) + r(t) * 0.35 + f.run(noise(), 1700, 0.8).bp * env(t, 0.0008, 0.012) * 0.7; }],
  sheet: [0.9, (sr) => { const m = modes([[83, 0.9, 0.2], [139, 0.8, 0.22], [227, 0.8, 0.2], [371, 0.7, 0.16], [598, 0.6, 0.12], [1013, 0.45, 0.08], [1720, 0.3, 0.05]]), f = filt(sr); return (t) => Math.tanh(m(t) * Math.min(1, t / 0.001) * (1 + 0.35 * Math.sin(TAU * 11 * t))) + f.run(noise(), 2600, 0.8).bp * env(t, 0.0006, 0.018) * 0.6; }],
  splash: [0.95, (sr) => { const f = filt(sr), g = filt(sr), D = Array.from({ length: 22 }, () => ({ at: 0.08 + rnd() ** 1.3 * 0.7, f: 500 + rnd() * 1300, a: 0.2 + rnd() * 0.6 })), w = weight(sr, 60, 90, 25, 0.06, 1.5); return (t) => { let s = 0; for (const d of D) { const u = t - d.at; if (u > 0 && u < 0.05) s += Math.sin(TAU * (d.f * u + 9000 * u * u)) * hump(u, 0.05, 0.1) * d.a; } const n = noise(); return w(t) * 0.7 + f.run(n, 700 + 2900 * Math.min(1, t * 6), 0.7).bp * (env(t, 0.004, 0.09) * 1.5 + hump(t - 0.06, 0.6, 0.25) * 0.55) + g.run(n, 420, 0.8).lp * env(t, 0.006, 0.09) + s * 0.4; }; }],
  crumple: [0.5, (sr) => { const f = filt(sr), g = filt(sr); let c = 0; return (t) => { if (rnd() < 0.05 * Math.exp(-t * 7)) c = 1; c *= 0.955; const n = noise(); return f.run(n * c, 2700, 0.8).bp * 1.5 + g.run(n, 260, 0.8).lp * env(t, 0.006, 0.07) * 1.9; }; }],
  flags: [0.35, (sr) => { const m = modes([[540, 0.8, 0.03], [1010, 0.9, 0.022], [1730, 0.6, 0.016], [2810, 0.4, 0.01]]), w = weight(sr, 80, 120, 50, 0.04, 1.8), f = filt(sr); return (t) => m(t) * Math.min(1, t / 0.0006) + w(t) * 0.8 + f.run(noise(), 3300, 0.8).bp * (env(t, 0.0005, 0.008) + env(t - 0.05, 0.02, 0.05) * 0.2); }],

  // ---- things that just miss you
  miss: [0.6, (sr) => { const f = filt(sr), g = filt(sr), h = filt(sr); return (t) => { const k = 1 / (1 + Math.exp((t - 0.2) * 24)), e = t < 0.2 ? (t / 0.2) ** 2.4 : Math.exp(-(t - 0.2) / 0.085), n = noise(); return (f.run(n, 480 + 1900 * k, 2.4).bp + g.run(n, 190 + 130 * k, 0.9).lp * 1.7 + h.run(n, 3600, 1).bp * 0.16 * k) * e; }; }], // the note drops as it goes by
  ricochet: [0.75, (sr) => { const f = filt(sr); let p = 0; const m = steel([[3100, 0.8, 0.02], [4700, 0.6, 0.014]], sr); return (t) => { const fr = 3300 * Math.exp(-t * 2.3) + 260 * Math.sin(TAU * (34 - 16 * t) * t); p += fr / sr; return m(t) * 0.7 + f.run(noise(), 2800, 0.8).bp * env(t, 0.0004, 0.01) + (Math.sin(TAU * p) + 0.3 * Math.sin(TAU * 2 * p)) * env(t - 0.012, 0.01, 0.2) * 0.4 + f.run(noise(), fr, 9).bp * env(t - 0.012, 0.01, 0.16) * 0.5; }; }],
};
export const IMPACT_VOL = { crack: 0.62, thump: 0.95, leather: 0.42, fall: 0.8, cutair: 0.34, swing: 0.4, heave: 0.5, w_sabre: 0.52, w_sword: 0.58, w_knife: 0.6, w_hammer: 0.9, w_bat: 0.66, w_scythe: 0.54, w_axe: 0.68, w_pick: 0.58, w_spear: 0.66, w_gun: 0.66, sawnoff: 0.85, land: 0.62, quake: 0.8, plank: 0.5, sheet: 0.46, splash: 0.46, crumple: 0.5, flags: 0.4, miss: 0.5, ricochet: 0.32 };
