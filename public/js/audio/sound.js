// Every sound in the game, synthesised. One-shots are computed once into buffers (cheap to replay);
// only slides, whistles and wind run as live nodes. Pass { ctx } to render offline in tests.
// Blows, falls and landings are in impacts.js; hooves, slides and what's underfoot in hooves.js; breath, crowd and bull in voices.js; the shared kit in dsp.js.
import { ITEMS } from '../shared/items.js';
import { swingOf } from '../shared/riders.js';
import { TAU, clamp, hz, rnd, noise, filt, env, hump, modes, reed } from './dsp.js';
import { IMPACTS, IMPACT_VOL } from './impacts.js';
import { VOICES, VOICE_VOL } from './voices.js';
import { HOOVES, HOOF_VOL, GROUND, GAITS } from './hooves.js';

// name: [seconds, (sr) => (t, i) => sample]
const BANK = {
  ...IMPACTS, ...HOOVES, ...VOICES,
  stumble: [0.62, (sr) => { const hits = [[0, 1], [0.075, 0.8], [0.13, 0.95], [0.29, 0.6]].map(([at, a]) => ({ at, a, p: 0 })), f = filt(sr), g = filt(sr); return (t) => { let s = 0; for (const h of hits) { const u = t - h.at; if (u > 0) { h.p += (55 + 130 * Math.exp(-u * 45)) / sr; s += Math.sin(TAU * h.p) * env(u, 0.002, 0.045) * h.a + f.run(noise(), 1200, 0.8).bp * env(u, 0.001, 0.03) * 0.3 * h.a; } } return s + g.run(noise(), 520 + 200 * Math.sin(t * 160), 2.4).bp * hump(t - 0.26, 0.32, 0.2) * 0.9; }; }],
  stampede: [2, (sr) => { const f = filt(sr), g = filt(sr); const hits = Array.from({ length: 74 }, () => ({ at: rnd() * 2, a: 0.4 + rnd() * 0.6, f: 48 + rnd() * 26 })); return (t) => { let s = 0; for (const h of hits) { const u = (t - h.at + 2) % 2; if (u < 0.2) s += Math.sin(TAU * (h.f * u - 0.55 * Math.exp(-u * 60))) * env(u, 0.003, 0.036) * h.a; } return s * 0.6 + g.run(f.run(noise(), 420, 0.7).lp, 90, 0.7).hp * 0.22; }; }],
  // Movement
  hop: [0.16, (sr) => { const f = filt(sr); let p = 0; return (t) => { p += (150 + 900 * t) / sr; return Math.sin(TAU * p) * env(t, 0.004, 0.035) * 0.5 + f.run(noise(), 1400 + 5000 * t, 1).bp * hump(t, 0.14, 0.25) * 0.6; }; }],
  jump: [0.5, (sr) => { const f = filt(sr), g = filt(sr); return (t) => f.run(noise(), 450 + 2600 * Math.sin(Math.min(1, t / 0.4) * 1.57), 1.6).bp * hump(t, 0.48, 0.3) + g.run(noise(), 180, 0.8).lp * env(t, 0.002, 0.05) * 1.6; }],
  whoosh: [0.95, (sr) => { const f = filt(sr), g = filt(sr); let p = 0; return (t) => { const k = Math.min(1, t / 0.2); p += (70 + 170 * k) / sr; return f.run(noise(), 350 + 2900 * k * Math.exp(-Math.max(0, t - 0.2) * 1.8), 1.3).bp * hump(t, 0.95, 0.18) * 1.2 + g.run(reed(p, 6, 1), 700, 0.8).lp * hump(t, 0.5, 0.35) * 0.32; }; }],
  gust: [0.8, (sr) => { const f = filt(sr); return (t) => f.run(noise(), 700 + 900 * Math.sin(t * 3.6), 1.8).bp * hump(t, 0.8, 0.4); }],
  bump: [0.3, (sr) => { const m = modes([[118, 1, 0.06], [231, 0.6, 0.045], [397, 0.4, 0.03], [702, 0.2, 0.018]]), f = filt(sr); return (t) => m(t) + f.run(noise(), 1100, 0.7).bp * env(t, 0.001, 0.035) * 0.8; }],
  clash: [0.26, (sr) => { const f = filt(sr), g = filt(sr); let p = 0; return (t) => { p += (75 + 110 * Math.exp(-t * 40)) / sr; return Math.sin(TAU * p) * env(t, 0.002, 0.05) + f.run(noise(), 1900, 1.4).bp * env(t, 0.001, 0.02) * 0.7 + g.run(noise(), 5200, 3).bp * (env(t - 0.03, 0.001, 0.02) + env(t - 0.075, 0.001, 0.02)) * 0.6; }; }],
  barrel: [0.55, (sr) => { const m = modes([[148, 1, 0.12], [236, 0.8, 0.1], [412, 0.55, 0.07], [655, 0.35, 0.05], [1210, 0.18, 0.025]]), n = modes([[196, 0.6, 0.08], [371, 0.5, 0.06], [905, 0.2, 0.03]]), f = filt(sr); return (t) => m(t) + (t > 0.17 ? n(t - 0.17) * 0.6 : 0) + (t > 0.31 ? n(t - 0.31) * 0.35 : 0) + f.run(noise(), 1500, 0.8).bp * env(t, 0.001, 0.02) * 0.6; }],
  crate: [0.55, (sr) => { const m = modes([[205, 0.8, 0.04], [388, 0.6, 0.03], [764, 0.4, 0.02]]), sp = Array.from({ length: 13 }, () => ({ at: rnd() ** 1.7 * 0.34, f: 700 + rnd() * 2600, a: 0.25 + rnd() * 0.5 })), f = filt(sr); return (t) => { let s = m(t) + f.run(noise(), 2800 * Math.exp(-t * 7) + 500, 0.6).bp * env(t, 0.001, 0.055) * 1.1; for (const c of sp) { const u = t - c.at; if (u > 0 && u < 0.06) s += Math.sin(TAU * c.f * u) * Math.exp(-u / 0.009) * c.a; } return s; }; }],
  // Bells and rewards
  bell: [1.7, (sr) => { const m = modes([[440, 0.25, 1.1], [882, 1, 0.75], [1056, 0.5, 0.6], [1322, 0.45, 0.42], [1764, 0.5, 0.33], [2350, 0.3, 0.2], [3120, 0.22, 0.1], [4710, 0.14, 0.05]]), f = filt(sr); return (t) => m(t) * Math.min(1, t / 0.001) + f.run(noise(), 3600, 0.8).bp * env(t, 0.0005, 0.008) * 0.8; }],
  cross: [0.5, () => { const m = modes([[694, 0.7, 0.16], [1106, 1, 0.12], [1873, 0.5, 0.07], [2960, 0.35, 0.04], [4410, 0.2, 0.02]]); return (t) => m(t) * Math.min(1, t / 0.0007); }],
  ding: [0.9, () => { const a = modes([[1568, 1, 0.28], [3136, 0.35, 0.14], [4710, 0.18, 0.07]]), b = modes([[2349, 1, 0.34], [4698, 0.3, 0.14], [7060, 0.12, 0.06]]); return (t) => (a(t) + (t > 0.075 ? b(t - 0.075) : 0)) * Math.min(1, t / 0.001); }],
  tick: [0.05, () => { const m = modes([[1250, 1, 0.009], [2710, 0.5, 0.005]]); return (t) => m(t) * Math.min(1, t / 0.0004); }],
  spark: [0.35, (sr) => { const m = modes([[1175, 1, 0.09], [2350, 0.6, 0.06], [3525, 0.3, 0.035]]), f = filt(sr); return (t) => m(t) * Math.min(1, t / 0.001) + f.run(noise(), 6200, 1).bp * env(t, 0.002, 0.05) * 0.4; }],
  ping: [0.7, () => modes([[1310, 1, 0.16], [2084, 0.8, 0.13], [3377, 0.6, 0.08], [5120, 0.35, 0.05]])],
  crunch: [0.22, (sr) => { const f = filt(sr); let g = 0; return (t) => { if (rnd() < 0.006) g = 1; g *= 0.992; return f.run(noise(), 2300, 1).bp * g * hump(t, 0.21, 0.05) * 1.6; }; }],
  poof: [0.35, (sr) => { const f = filt(sr); return (t) => f.run(noise(), 1500 * Math.exp(-t * 9) + 200, 0.7).lp * hump(t, 0.34, 0.12); }],
  // Items
  whip: [0.5, (sr) => { const f = filt(sr), g = filt(sr), C = 0.15; return (t) => (t < C ? f.run(noise(), 500 + 5200 * (t / C) ** 2, 2.2).bp * (t / C) ** 2.4 * 0.5 : 0) + (t >= C ? g.run(noise(), 2100, 0.6).hp * (env(t - C, 0.0003, 0.011) * 1.5 + env(t - C - 0.09, 0.002, 0.03) * 0.22 + env(t - C - 0.17, 0.003, 0.05) * 0.1) : 0); }],
  lasso: [1, (sr) => { const f = filt(sr); return (t) => { const w = 0.5 + 0.5 * Math.sin(TAU * (3.2 * t + 1.6 * t * t) - 1.5); return f.run(noise(), 380 + 1300 * w, 3).bp * w * w * hump(t, 1, 0.3) * 1.5; }; }],
  rattle: [0.85, (sr) => { const f = filt(sr), g = filt(sr); return (t) => { const r = (t * (52 - 14 * t)) % 1; return f.run(noise() * Math.exp(-r * 6), 5600, 1.5).bp * hump(t, 0.6, 0.18) + g.run(noise(), 7200, 0.7).bp * hump(t - 0.5, 0.35, 0.3) * 0.5; }; }],
  fuse: [1.1, (sr) => { const f = filt(sr); let c = 0; return (t) => { if (rnd() < 0.004) c = 1; c *= 0.985; return f.run(noise(), 4600 + 1500 * Math.sin(t * 31), 0.9).bp * (0.3 + 0.9 * c) * hump(t, 1.1, 0.08); }; }],
  gun: [0.7, (sr) => { const f = filt(sr), g = filt(sr), h = filt(sr); let p = 0; return (t) => { p += (48 + 190 * Math.exp(-t * 34)) / sr; return Math.tanh(2.4 * (Math.sin(TAU * p) * env(t, 0.0008, 0.07) + f.run(noise(), 500 + 5200 * Math.exp(-t * 26), 0.7).lp * env(t, 0.0004, 0.05) * 1.9)) + g.run(noise(), 900, 0.7).bp * env(t - 0.05, 0.02, 0.17) * 0.32 + h.run(noise(), 420, 0.8).lp * env(t - 0.16, 0.04, 0.16) * 0.3; }; }],
  boom: [2.1, (sr) => { const f = filt(sr), g = filt(sr), h = filt(sr); let p = 0; const deb = Array.from({ length: 16 }, () => [0.25 + rnd() * 1.2, 300 + rnd() * 900, rnd() * 0.14]); return (t) => { p += (31 + 105 * Math.exp(-t * 7)) / sr; let s = Math.sin(TAU * p) * env(t, 0.003, 0.34) * 1.5 + f.run(noise(), 130 + 3800 * Math.exp(-t * 6.5), 0.7).lp * env(t, 0.002, 0.3) * 2 + g.run(noise(), 210, 0.7).lp * env(t, 0.05, 0.6) * 1.6 + h.run(noise(), 3000, 0.7).hp * env(t, 0.0005, 0.02); for (const [at, fr, a] of deb) { const u = t - at; if (u > 0 && u < 0.08) s += Math.sin(TAU * fr * u) * Math.exp(-u / 0.014) * a; } return Math.tanh(s * 1.3); }; }],
  tornado: [3.2, (sr) => { const f = filt(sr), g = filt(sr), h = filt(sr); return (t) => { const n = noise(), w = Math.sin(TAU * 0.72 * t) + 0.5 * Math.sin(TAU * 1.9 * t); return (f.run(n, 620 + 230 * w, 9).bp * 1.2 + g.run(n, 940 + 310 * w, 11).bp * 0.7 + h.run(n, 190, 0.8).lp * (1.3 + 0.4 * Math.sin(TAU * 7 * t))) * hump(t, 3.2, 0.2); }; }],
  sheriff: [1, () => { const N = [76, 80, 83, 88].map(hz); return (t) => { let s = 0; for (let i = 0; i < 4; i++) { const u = t - i * 0.07; if (u > 0) s += (Math.sin(TAU * N[i] * u) + 0.4 * Math.sin(TAU * N[i] * 2 * u) + 0.2 * Math.sin(TAU * N[i] * 3 * u)) * env(u, 0.002, i === 3 ? 0.3 : 0.12); } return s; }; }],
  whistle: [1.7, (sr) => { const N = [311.1, 370, 415.3, 466.2, 622.3], ph = N.map(() => 0), f = filt(sr), g = filt(sr), len = (t) => (t < 0.42 ? hump(t, 0.42, 0.12) ** 0.4 : hump(t - 0.5, 1.2, 0.05) ** 0.45); return (t) => { const u = t < 0.46 ? t : t - 0.5, bend = 1 - 0.07 * Math.exp(-Math.max(0, u) * 22) - 0.05 * Math.max(0, t - 1.25), e = len(t); let s = 0; for (let i = 0; i < 5; i++) { ph[i] += N[i] * bend / sr; s += reed(ph[i] % 1, 5, 1.1); } return (g.run(s * 0.3, 2100, 0.7).lp + f.run(noise(), 1300, 0.8).bp * 0.35) * e; }; }],
  chuff: [0.3, (sr) => { const f = filt(sr), g = filt(sr); return (t) => f.run(noise(), 420 + 900 * Math.exp(-t * 20), 0.8).lp * env(t, 0.012, 0.06) * 1.4 + g.run(noise(), 3100, 0.7).bp * env(t, 0.02, 0.05) * 0.35; }],
  crash: [0.7, (sr) => { const m = modes([[143, 1, 0.12], [287, 0.6, 0.1], [611, 0.55, 0.13], [1023, 0.45, 0.12], [1779, 0.35, 0.09], [2866, 0.25, 0.06]]), f = filt(sr); return (t) => Math.tanh(m(t) + f.run(noise(), 3000 * Math.exp(-t * 6) + 300, 0.6).lp * env(t, 0.001, 0.12) * 1.3); }],
  // Heavy weapons
  gat: [0.13, (sr) => { const f = filt(sr), g = filt(sr); let p = 0; return (t) => { p += (72 + 260 * Math.exp(-t * 70)) / sr; return Math.tanh(2 * (Math.sin(TAU * p) * env(t, 0.0006, 0.022) + f.run(noise(), 900 + 5200 * Math.exp(-t * 60), 0.7).lp * env(t, 0.0003, 0.016) * 1.7)) + g.run(noise(), 3400, 2.5).bp * env(t - 0.035, 0.001, 0.012) * 0.4; }; }],
  whirr: [0.6, (sr) => { const f = filt(sr); let p = 0; return (t) => { p += (9 + 34 * Math.min(1, t / 0.25)) / sr; const q = p % 1; return f.run(noise() * Math.exp(-q * 7) + Math.sin(TAU * p * 9) * 0.35, 2100, 1.6).bp * hump(t, 0.6, 0.3); }; }],
  rocket: [1.4, (sr) => { const f = filt(sr), g = filt(sr); let p = 0; return (t) => { p += (900 + 1700 * Math.min(1, t / 0.45) - 900 * Math.max(0, t - 0.45) + 45 * Math.sin(TAU * 27 * t)) / sr; const n = noise(); return f.run(n, 500 + 3600 * Math.min(1, t / 0.12) * Math.exp(-t * 1.5), 0.9).bp * env(t, 0.012, 0.36) * 1.5 + g.run(n, 190, 0.8).lp * env(t, 0.004, 0.16) * 2 + (Math.sin(TAU * p) + 0.25 * Math.sin(TAU * 2 * p)) * hump(t - 0.06, 1.3, 0.25) * 0.28; }; }],
  keg: [1.3, (sr) => { const m = modes([[92, 1, 0.13], [171, 0.7, 0.1], [288, 0.45, 0.07], [530, 0.25, 0.04]]), f = filt(sr), K = [0.2, 0.36, 0.5, 0.63, 0.75, 0.87, 0.99].map((at, k) => ({ at, a: 0.42 * 0.86 ** k, f: 118 + 46 * (k % 2) })); return (t) => { let s = m(t) * Math.min(1, t / 0.001); for (const h of K) { const u = t - h.at; if (u > 0) s += Math.sin(TAU * h.f * u) * env(u, 0.002, 0.045) * h.a; } return s + f.run(noise(), 310, 1.4).bp * hump(t - 0.08, 1.2, 0.2) * (0.6 + 0.4 * Math.sin(TAU * 7.5 * t)) * 0.7; }; }],
  jet: [3.2, (sr) => { const f = filt(sr), g = filt(sr); let c = 0; return (t) => { const n = noise(), k = t < 2.75 ? 1 : Math.exp(-(t - 2.75) * 9); if (rnd() < 0.0016) c = 1; c *= 0.994; return Math.tanh((f.run(n, 650 + 500 * Math.exp(-t * 5) + 130 * Math.sin(t * 5), 0.8).lp * 1.1 + g.run(n, 105, 2).bp * 1.2 + n * c * 0.3) * (0.86 + 0.14 * Math.sin(TAU * 31 * t)) * Math.min(1, t / 0.05) * (0.8 + 0.7 * Math.exp(-t * 6)) * 1.3) * k; }; }],
  blast: [2.3, (sr) => { const f = filt(sr), g = filt(sr); let p = 0, r = 0; return (t) => { p += (34 + 150 * Math.exp(-t * 11)) / sr; const n = noise(); r += (noise() - r) * 0.004; return Math.tanh(1.5 * (Math.sin(TAU * p) * env(t, 0.002, 0.36) * 1.5 + f.run(n, 150 + 5600 * Math.exp(-t * 9), 0.7).lp * env(t, 0.001, 0.24) * 2.2)) + g.run(n, 120, 0.8).lp * env(t, 0.06, 0.62) * (1.3 + r * 14); }; }],
  debris: [1.7, (sr) => { const f = filt(sr), D = Array.from({ length: 26 }, () => ({ at: rnd() ** 1.4 * 1.45, f: 260 + rnd() * 1500, a: 0.25 + rnd() * 0.75, d: 0.008 + rnd() * 0.018 })); return (t) => { let s = 0; for (const h of D) { const u = t - h.at; if (u > 0 && u < 0.12) s += Math.sin(TAU * h.f * u) * Math.exp(-u / h.d) * h.a; } return s * (1 - 0.4 * t / 1.7) + f.run(noise(), 2700, 0.8).bp * hump(t, 1.7, 0.25) * 0.22; }; }],
  clank: [0.9, (sr) => { const a = modes([[655, 1, 0.24], [661, 0.7, 0.26], [1487, 0.8, 0.16], [2390, 0.6, 0.1], [3710, 0.4, 0.05]]), f = filt(sr); let p = 0; const boot = (u) => env(u, 0.001, 0.035); return (t) => { p += 92 / sr; return a(t) * Math.min(1, t / 0.0008) * 0.5 + (Math.sin(TAU * p) * 1.1 + f.run(noise(), 1300, 0.8).bp * 0.9) * (boot(t) + 0.8 * boot(t - 0.045)); }; }],
  // Animals and people
  neigh: [1.15, (sr) => horse(sr, 1.15, 0.62, 1.22)], whinny: [1.6, (sr) => horse(sr, 1.6, 0.5, 1)],
  moo: [1.5, (sr) => { const f = filt(sr), g = filt(sr), h = filt(sr); let p = 0; return (t) => { const k = t / 1.5; p += (98 + 40 * Math.sin(Math.min(1, k * 1.5) * 2.2) - 28 * k + 2 * Math.sin(t * 34)) / sr; const src = reed(p % 1, 16, 0.75) * 0.6 + noise() * 0.05, open = Math.sin(clamp((k - 0.12) / 0.75, 0, 1) * Math.PI); return (f.run(src, 230 + 300 * open, 3).bp + g.run(src, 720 + 260 * open, 5).bp * 0.6 * open + h.run(src, 200, 0.7).lp * 0.5) * hump(t, 1.5, 0.14) ** 0.6; }; }],
  // Dangers, one voice each. Short, and none of them is just a pitched copy of another
  worm: [1.3, (sr) => { const f = filt(sr), g = filt(sr), h = filt(sr); let p = 0, q = 0; return (t) => { p += (44 + 26 * Math.sin(Math.min(1, t / 0.9) * 3.1)) * (1 + 0.05 * noise()) / sr; q += 23 / sr; const src = Math.tanh(reed(p % 1, 14, 0.6) * (1 + 0.6 * Math.sin(TAU * q))); return (f.run(src, 240 + 520 * Math.sin(Math.min(1, t) * 3.1), 4).bp * 1.6 + g.run(src, 95, 1).lp) * hump(t, 1.2, 0.3) + h.run(noise(), 1500, 0.6).bp * hump(t, 1.3, 0.15) * 0.4; }; }], // sand pouring off a throat the size of a barn
  chomp: [0.42, (sr) => { const m = modes([[310, 0.8, 0.03], [742, 0.7, 0.022], [1630, 0.5, 0.014]]), n = modes([[262, 0.7, 0.035], [655, 0.5, 0.02]]), f = filt(sr), g = filt(sr); return (t) => (t < 0.11 ? f.run(noise(), 500 + 9000 * t, 2.5).bp * (t / 0.11) ** 2 * 0.5 : m(t - 0.11) + n(Math.max(0, t - 0.125)) * (t > 0.125 ? 1 : 0)) + g.run(noise(), 900 - 1200 * Math.max(0, t - 0.15), 3).bp * hump(t - 0.13, 0.26, 0.2) * 0.9; }], // jaws, then a wet swallow
  stone: [1, (sr) => { const f = filt(sr), g = filt(sr); let c = 0; return (t) => { const k = t / 1; if (rnd() < 0.006 + 0.012 * k) c = 1; c *= 0.982; const n = noise(); return (f.run(n * (0.35 + c), 210 + 130 * k, 5).bp * 1.6 + g.run(n * c, 780, 3).bp) * hump(t, 1, 0.55); }; }], // a statue leaning on its own foot
  slab: [0.95, (sr) => { const m = modes([[61, 1, 0.2], [97, 0.7, 0.14], [163, 0.5, 0.08], [390, 0.3, 0.03]]), f = filt(sr), g = filt(sr); return (t) => m(t) * Math.min(1, t / 0.002) + f.run(noise(), 260 + 2600 * Math.exp(-t * 22), 0.7).lp * env(t, 0.001, 0.1) * 1.4 + g.run(noise(), 1900, 1).bp * env(t - 0.12, 0.05, 0.16) * 0.25; }],
  timber: [0.9, (sr) => { const f = filt(sr), h = filt(sr); let p = 0, c = 0; return (t) => { p += (13 + 60 * (t / 0.9) ** 2) / sr; const x = p % 1; if (rnd() < 0.0012) c = noise(); c *= 0.97; return f.run((x < 0.12 ? 1 : 0) * (0.6 + 0.4 * noise()), 620 + 700 * t, 7).bp * hump(t, 0.9, 0.6) * 1.5 + h.run(c, 2100, 1.5).bp * 1.2; }; }], // creak, creak-creak-creak
  axe: [0.75, (sr) => { const f = filt(sr), g = filt(sr); let p = 0; return (t) => { const k = Math.sin(clamp(t / 0.7, 0, 1) * Math.PI); p += (150 + 210 * k) / sr; const n = noise(); return f.run(n, 260 + 1500 * k * k, 4).bp * k * k * 1.3 + g.run(n, 5200, 6).bp * k ** 5 * 0.7 + Math.sin(TAU * p) * k ** 3 * 0.16; }; }], // something very heavy and very sharp going past
  chariot: [0.8, (sr) => { const f = filt(sr), g = filt(sr), J = [0, 0.13, 0.2, 0.4, 0.52, 0.6].map((at, i) => ({ at, m: modes([[2100 + i * 170, 0.5, 0.05], [3470 + i * 90, 0.4, 0.035], [5230, 0.25, 0.02]]) })); return (t) => { let s = 0; for (const j of J) if (t > j.at) s += j.m(t - j.at) * 0.6; const tr = (t * 10) % 1; return (s + f.run(noise(), 330, 2).bp * (0.5 + 0.5 * Math.sin(TAU * 20 * t)) * 1.2 + g.run(noise(), 900, 1).bp * Math.exp(-tr * 9) * 0.5) * hump(t, 0.8, 0.12); }; }], // harness bells, iron rims
  thunder: [1.6, (sr) => { const f = filt(sr), g = filt(sr), h = filt(sr); let r = 0; const C = [0, 0.03, 0.05, 0.09, 0.16]; return (t) => { let k = 0; for (const c of C) k += env(t - c, 0.0004, 0.012); r += (noise() - r) * 0.003; const n = noise(); return Math.tanh(1.6 * (f.run(n, 2600, 0.5).hp * k * 0.8 + g.run(n, 180 + 3200 * Math.exp(-t * 12), 0.7).lp * env(t, 0.001, 0.13) * 1.6)) + h.run(n, 130, 0.9).lp * hump(t, 1.6, 0.2) * (1.2 + 22 * r); }; }],
  zizz: [0.7, (sr) => { const f = filt(sr); let p = 0, g = 1; return (t) => { p += 118 / sr; if (rnd() < 0.004) g = rnd() < 0.4 ? 0.1 : 1; return f.run(((p % 1) < 0.5 ? 1 : -1) * 0.5 + noise() * 0.7, 2600 + 2600 * t, 2).bp * g * (0.25 + t) * hump(t, 0.7, 0.8); }; }], // the air going tight before a strike
  slide: [2.2, (sr) => { const f = filt(sr), g = filt(sr), h = filt(sr), T = Array.from({ length: 20 }, () => ({ at: rnd() * 1.7, f: 42 + rnd() * 40, a: 0.4 + rnd() * 0.6 })); return (t) => { let s = 0; for (const k of T) { const u = t - k.at; if (u > 0 && u < 0.4) s += Math.sin(TAU * (k.f * u - 0.7 * Math.exp(-u * 40))) * env(u, 0.004, 0.08) * k.a; } const n = noise(); return s * 0.7 + (f.run(n, 170 + 120 * t, 0.7).lp * 1.6 + g.run(n, 2300 + 900 * t, 0.6).bp * 0.4 * t + h.run(n, 620, 1).bp * 0.5) * hump(t, 2.2, 0.4); }; }], // half a mountain changing its mind
  rollrock: [0.6, (sr) => { const f = filt(sr), H = [0, 0.13, 0.21, 0.37, 0.48].map((at) => ({ at, f: 70 + rnd() * 50 })); return (t) => { let s = 0; for (const h of H) { const u = t - h.at; if (u > 0) s += Math.sin(TAU * h.f * u) * env(u, 0.002, 0.05); } return (s + f.run(noise(), 340, 1.4).bp * 0.9) * hump(t, 0.6, 0.1); }; }],
  snowroll: [0.7, (sr) => { const f = filt(sr), g = filt(sr); let c = 0; return (t) => { if (rnd() < 0.03) c = 1; c *= 0.96; const n = noise(); return (f.run(n * c, 3100, 1).bp * 1.1 + g.run(n, 150, 0.9).lp * 1.5) * hump(t, 0.7, 0.3) * (0.8 + 0.2 * Math.sin(TAU * 7 * t)); }; }], // packed snow squeaking
  skitter: [0.55, (sr) => { const f = filt(sr); let p = 0; return (t) => { p += (26 + 9 * Math.sin(t * 17)) / sr; const x = p % 1; return f.run(noise() * Math.exp(-x * 14), 3900 + 700 * Math.sin(t * 23), 7).bp * hump(t, 0.55, 0.2) * 2; }; }],
  hiss: [0.8, (sr) => { const f = filt(sr), g = filt(sr); return (t) => { const n = noise(); return f.run(n, 5200 - 2600 * t, 0.7).bp * hump(t, 0.8, 0.12) + g.run(n, 420, 3).bp * env(t, 0.01, 0.09) * 1.4; }; }],
  burble: [0.75, (sr) => { const B = Array.from({ length: 9 }, (_, i) => ({ at: i * 0.075 + rnd() * 0.03, f: 170 + rnd() * 210 })); return (t) => { let s = 0; for (const b of B) { const u = t - b.at; if (u > 0 && u < 0.12) s += Math.sin(TAU * (b.f * u + 1100 * u * u)) * hump(u, 0.12, 0.25); } return s; }; }],
  // One for each trail's own item
  gate: [0.75, (sr) => { const m = modes([[212, 1, 0.09], [530, 0.6, 0.06], [1140, 0.3, 0.03]]), f = filt(sr), g = filt(sr); let p = 0; return (t) => { p += (92 - 40 * t) * (1 + 0.1 * noise()) / sr; return m(t) * Math.min(1, t / 0.001) + g.run(noise(), 2200, 1).bp * env(t, 0.001, 0.02) + f.run(reed(p % 1, 14, 0.7) + noise(), 430, 1.5).bp * hump(t - 0.16, 0.58, 0.15) * 1.3; }; }], // the gate bangs, he snorts
  surge: [1.9, (sr) => { const f = filt(sr), g = filt(sr), h = filt(sr); return (t) => { const n = noise(), k = Math.min(1, t / 0.8); return (f.run(n, 200 + 900 * k, 0.8).lp * 1.4 + g.run(n, 2800 + 1800 * k, 0.7).bp * k * 0.7 + h.run(n, 560 + 160 * Math.sin(t * 31), 5).bp * 0.6) * hump(t, 1.9, 0.42); }; }],
  gong: [2, (sr) => { const m = modes([[98, 1, 0.9], [147, 0.7, 0.7], [211, 0.6, 0.55], [289, 0.5, 0.4], [463, 0.4, 0.3], [701, 0.25, 0.2]]), f = filt(sr); return (t) => m(t) * Math.min(1, t / 0.006) * (1 + 0.15 * Math.sin(TAU * 5 * t)) + f.run(noise(), 1300, 1).bp * hump(t, 0.9, 0.35) * 0.25; }], // the temple isn't pleased
  bounce: [0.6, (sr) => { let p = 0, q = 0; const f = filt(sr); return (t) => { p += (105 + 520 * t * t * 3 + 38 * Math.sin(TAU * 17 * t) * Math.exp(-t * 4)) / sr; q += 1; return Math.sin(TAU * p + 1.4 * Math.sin(TAU * p * 0.5)) * env(t, 0.004, 0.17) + f.run(noise(), 500, 1).lp * env(t, 0.001, 0.03); }; }],
  ghost: [1.6, (sr) => { const f = filt(sr), g = filt(sr); let p = 0, q = 0; return (t) => { const b = 330 + 190 * Math.sin(Math.min(1, t / 1.3) * 2.8) + 9 * Math.sin(TAU * 5.4 * t); p += b / sr; q += b * 1.492 / sr; const n = noise(); return (Math.sin(TAU * p) * 0.6 + Math.sin(TAU * q) * 0.3 + f.run(n, b * 2, 14).bp * 1.1 + g.run(n, 3400, 2).bp * 0.12) * hump(t, 1.6, 0.35); }; }],
  tumblers: [0.9, (sr) => { const f = filt(sr), g = filt(sr); let c = 0; return (t) => { const k = Math.abs(Math.sin(t * 11)); if (rnd() < 0.05 * k) c = noise(); c *= 0.9; return (g.run(c, 3400, 1).bp * 1.6 + f.run(noise(), 700 + 900 * k, 2).bp * k * 0.6) * hump(t, 0.9, 0.12); }; }],
  alarm: [0.62, (sr) => { const m = modes([[2093, 0.8, 0.05], [2637, 1, 0.045], [4186, 0.4, 0.03]]), f = filt(sr); let q = 0; return (t) => { q += 22 / sr; const x = (q % 1) / 22; return (m(x) * Math.min(1, x / 0.0006) + f.run(noise(), 3600, 2).bp * env(x, 0.0004, 0.004) * 0.6) * hump(t, 0.62, 0.05); }; }], // two brass bells and a hammer between them
  doorway: [0.9, () => { const a = modes([[523, 0.8, 0.4], [784, 0.7, 0.34], [1046, 0.6, 0.3], [1568, 0.4, 0.2]]); return (t) => a(t) * Math.min(1, t / 0.004) * (1 + 0.2 * Math.sin(TAU * 6 * t)); }], // the lobby chime
  // Drum kit
  kick: [0.3, (sr) => { let p = 0; const f = filt(sr); return (t) => { p += (47 + 125 * Math.exp(-t * 42)) / sr; return Math.tanh(1.5 * Math.sin(TAU * p) * env(t, 0.001, 0.085)) + f.run(noise(), 2500, 0.7).bp * env(t, 0.0005, 0.005) * 0.4; }; }],
  snare: [0.28, (sr) => { const m = modes([[186, 0.8, 0.05], [331, 0.5, 0.035]]), f = filt(sr); return (t) => m(t) * 0.7 + f.run(noise(), 1900, 0.5).hp * env(t, 0.001, 0.055) * 0.8; }],
  shaker: [0.09, (sr) => { const f = filt(sr); return (t) => f.run(noise(), 6400, 0.9).bp * hump(t, 0.085, 0.3); }],
  tom: [0.5, (sr) => { let p = 0; const f = filt(sr); return (t) => { p += (82 + 70 * Math.exp(-t * 26)) / sr; return Math.sin(TAU * p) * env(t, 0.002, 0.15) + f.run(noise(), 800, 0.7).lp * env(t, 0.001, 0.02) * 0.6; }; }],
  toll: [3, () => { const f = 164.8, m = modes([[f, 0.5, 1.5], [f * 2, 1, 1.1], [f * 2.4, 0.55, 0.8], [f * 3, 0.45, 0.6], [f * 4, 0.45, 0.45], [f * 5.4, 0.22, 0.25], [f * 6.8, 0.13, 0.13]]); return (t) => m(t) * Math.min(1, t / 0.002); }],
};
function horse(sr, dur, wob, pitch) { // falling, fluttering cry through two throat resonances
  const f = filt(sr), g = filt(sr), h = filt(sr); let p = 0;
  return (t) => { const k = t / dur, rise = Math.min(1, t / 0.13), fl = Math.sin(TAU * (9.5 * t + 1.6 * t * t)), base = (520 + 460 * rise - 560 * k ** 1.3) * pitch; p += base * (1 + 0.13 * wob * fl * Math.min(1, k * 5)) / sr; const src = Math.tanh(reed(p % 1, 9, 0.8) * 1.1) + noise() * (0.12 + 0.5 * k); return (f.run(src, 1050 * pitch, 2.2).bp + g.run(src, 2350 * pitch, 3).bp * 0.55 + h.run(src, 600, 0.7).lp * 0.3) * (1 - 0.42 * Math.min(1, k * 3) * (0.5 + 0.5 * fl)) * hump(t, dur, 0.09) ** 0.75; };
}

// Plucked string (Karplus-Strong) at midi note m. bright 0..1, damp = seconds to fall 60 dB.
function pluck(sr, m, dur, bright, damp, pick, drive) {
  const f = hz(m), n = Math.floor(sr * dur), out = new Float32Array(n), P = sr / f - 0.5, L = Math.floor(P), fr = P - L, line = new Float32Array(L + 2), ex = filt(sr);
  let mean = 0; for (let i = 0; i <= L; i++) { line[i] = ex.run(noise(), 700 + bright * 7500, 0.7).lp; mean += line[i]; } mean /= L + 1; for (let i = 0; i <= L; i++) line[i] -= mean;
  const comb = line.slice(), pk = Math.max(1, Math.floor(L * pick)); for (let i = 0; i <= L; i++) line[i] = comb[i] - comb[(i + pk) % (L + 1)];
  const g = 10 ** (-3 / (f * damp)); let j = 0, z = 0; const N = L + 1;
  for (let i = 0; i < n; i++) { const a = line[j], b = line[(j + 1) % N], y = a * fr + b * (1 - fr); out[i] = a; const s = g * (y * 0.5 + z * 0.5) ; z = y; line[j] = s; j = (j + 1) % N; }
  const body = filt(sr), hp = filt(sr); let pkv = 0; for (let i = 0; i < n; i++) { let x = out[i]; x = x + body.run(x, 240, 1).bp * 0.35; x = hp.run(Math.tanh(x * drive), 60, 0.7).hp; out[i] = x * Math.min(1, i / 40, (n - i) / (sr * 0.03)); pkv = Math.max(pkv, Math.abs(out[i])); }
  for (let i = 0; i < n; i++) out[i] /= pkv; return out;
}
function brass(sr, m, dur) { const f = hz(m), n = Math.floor(sr * dur), out = new Float32Array(n), H = Math.min(16, Math.floor(sr * 0.4 / f)), lp = filt(sr); let p = 0, pk = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += f * (1 - 0.03 * Math.exp(-t * 55) + 0.0045 * Math.sin(TAU * 5.6 * t) * clamp(t * 4 - 0.8, 0, 1)) / sr; const e = Math.min(1, t / 0.022) * (0.78 + 0.22 * Math.exp(-t * 9)); out[i] = lp.run(reed(p % 1, H, 0.62), 500 + 3600 * e * (0.7 + 0.3 * Math.exp(-t * 14)), 0.9).lp * e * Math.min(1, (n - i) / (sr * 0.05)); pk = Math.max(pk, Math.abs(out[i])); } for (let i = 0; i < n; i++) out[i] /= pk; return out; }
// Pitched instruments are sampled every third semitone and repitched slightly.
const INST = {
  twang: [(sr, m) => pluck(sr, m, 1.7, 0.95, m < 55 ? 3 : 2.1, 0.13, 1.7), 1.7], nylon: [(sr, m) => pluck(sr, m, 1.1, 0.5, 1.3, 0.24, 1), 1.1], bass: [(sr, m) => pluck(sr, m, 0.6, 0.3, 0.75, 0.2, 1.5), 0.6], muted: [(sr, m) => pluck(sr, m, 0.16, 0.75, 0.2, 0.18, 1.3), 0.16], horn: [(sr, m) => brass(sr, m, 1.5), 1.5],
};

// ---------- the songs ----------
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (s) => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };
const CHORD = { Em: ['E2', 'E3 B3 E4 G4'], G: ['G2', 'D3 B3 D4 G4'], C: ['C2', 'E3 C4 E4 G4'], D: ['D2', 'D3 A3 D4 F#4'], Am: ['A2', 'E3 A3 C4 E4'], B7: ['B1', 'D#3 A3 B3 F#4'], F: ['F2', 'F3 A3 C4 F4'], Bm: ['B1', 'F#3 B3 D4 F#4'] };
// Tunes: "note:sixteenths", bars split by |, r = rest. Each bar adds up to 16.
const T = {
  a1: 'E5:6 D5:2 B4:4 G4:4 | A4:2 B4:10 G4:2 A4:2 | C5:6 B4:2 G4:4 E4:4 | F#4:2 A4:10 A4:2 B4:2 | E5:6 F#5:2 G5:4 E5:4 | D5:4 B4:8 D5:4 | D#5:6 C5:2 B4:4 A4:4 | G4:2 F#4:2 E4:8 B3:2 D4:2',
  a2: 'E5:6 D5:2 B4:4 G4:4 | A4:2 B4:10 G4:2 A4:2 | C5:6 B4:2 G4:4 E4:4 | F#4:2 A4:10 B4:2 D5:2 | G5:6 F#5:2 E5:4 D5:4 | F#5:4 D5:4 A4:8 | B4:2 C5:2 B4:2 A4:2 F#4:4 D#4:4 | E4:12 r:4',
  b: 'A4:2 C5:2 E5:8 D5:2 C5:2 | B4:12 G4:2 B4:2 | D5:2 E5:2 F#5:8 E5:2 D5:2 | B4:4 D5:4 G5:8 | A5:6 G5:2 E5:4 C5:4 | G5:6 F#5:2 E5:4 B4:4 | C5:4 E5:4 G5:6 E5:2 | F#5:4 D#5:4 B4:8',
  bLow: 'E4:2 A4:2 C5:8 B4:2 A4:2 | G4:12 E4:2 G4:2 | A4:2 C5:2 D5:8 C5:2 A4:2 | G4:4 B4:4 D5:8 | E5:6 E5:2 C5:4 A4:4 | E5:6 D5:2 B4:4 G4:4 | G4:4 C5:4 E5:6 C5:2 | D#5:4 B4:4 F#4:8',
  riff: 'E3:2 E3:1 E3:1 G3:2 A3:2 B3:4 A3:2 G3:2 | D3:2 D3:1 D3:1 F#3:2 G3:2 A3:4 G3:2 F#3:2 | C3:2 C3:1 C3:1 E3:2 F#3:2 G3:4 F#3:2 E3:2 | B2:2 B2:1 B2:1 D#3:2 F#3:2 A3:4 F#3:2 D#3:2',
  riff2: 'E3:2 E3:1 E3:1 G3:2 A3:2 B3:4 D4:2 B3:2 | D3:2 D3:1 D3:1 F#3:2 G3:2 A3:4 G3:2 F#3:2 | C3:2 C3:1 C3:1 E3:2 F#3:2 G3:4 F#3:2 E3:2 | B2:1 B2:1 D#3:1 D#3:1 F#3:1 F#3:1 A3:1 A3:1 B3:2 B3:2 D#4:2 F#4:2',
  call: 'B5:12 A5:2 G5:2 | A5:16 | G5:8 E5:6 F#5:2 | D#5:16',
  m1: 'r:4 E5:6 D5:2 B4:4 | G4:4 B4:12 | r:4 D5:6 B4:2 A4:4 | B4:16 | r:4 C5:6 B4:2 G4:4 | D5:4 B4:12 | A4:4 B4:4 D#5:4 F#5:4 | E5:16',
  m2: 'G5:8 F#5:4 E5:4 | D5:4 B4:12 | C5:8 B4:4 A4:4 | B4:16 | C5:6 D5:2 E5:4 G5:4 | D5:4 B4:12 | C5:4 B4:4 A4:4 F#4:4 | E4:16',
  win: 'D5:2 D5:1 D5:1 G5:4 B5:4 A5:2 G5:2 | E5:2 G5:2 C6:8 B5:2 A5:2 | B5:4 G5:4 A5:4 F#5:4 | G5:12 r:4',
  winLow: 'B4:2 B4:1 B4:1 D5:4 G5:4 F#5:2 D5:2 | C5:2 E5:2 G5:8 G5:2 F#5:2 | G5:4 D5:4 F#5:4 D5:4 | B4:12 r:4',
  stroll: 'B4:4 D5:6 E5:2 D5:4 | C5:4 E5:12 | A4:4 D5:6 E5:2 F#5:4 | G5:4 D5:12 | E5:4 G5:6 E5:2 C5:4 | D5:4 B4:12 | A4:4 B4:4 C5:4 A4:4 | G4:12 r:4',
};
const A1 = 'Em Em C D Em G B7 Em', A2 = 'Em Em C D G D B7 Em', B = 'Am Em D G Am Em C B7', C1 = 'Em D C B7';
const race = [
  { ch: A1, beat: 'gallop', tune: [['twang', 'a1', 1]], strum: 1, toll: 1 },
  { ch: A2, beat: 'gallop', tune: [['twang', 'a2', 0.9], ['whistle', 'a2', 0.75, 12]], strum: 1, whip: 1, stabs: 1 },
  { ch: B, beat: 'drive', tune: [['horn', 'b', 0.8], ['horn', 'bLow', 0.5]], strum: 1, whip: 1 },
  { ch: C1, beat: 'toms', tune: [['twang', 'riff', 1]], toll: 1 },
  { ch: C1, beat: 'build', tune: [['twang', 'riff2', 1], ['whistle', 'call', 0.9]] },
];
const SONGS = {
  race: { bpm: 150, up: 0, vol: 0.46, parts: race },
  final: { bpm: 170, up: 2, vol: 0.5, parts: [race[1], { ...race[2] }, race[4], { ...race[0], whip: 1, stabs: 1 }] },
  menu: { bpm: 92, up: 0, vol: 0.85, parts: [{ ch: 'Em G D Em C G B7 Em', beat: 'camp', arp: 1, toll: 1, tune: [['whistle', 'm1', 0.9]] }, { ch: 'Em G C Em C G B7 Em', beat: 'camp', arp: 1, tune: [['twang', 'm2', 0.62, -12], ['whistle', 'm2', 0.3]] }] },
  results: { bpm: 126, up: 0, vol: 0.6, loopFrom: 1, parts: [{ ch: 'G C D G', beat: 'drive', strum: 1, whip: 1, tune: [['horn', 'win', 0.85], ['horn', 'winLow', 0.55]] }, { ch: 'G C D G C G D G', beat: 'trot', arp: 1, tune: [['whistle', 'stroll', 0.6], ['twang', 'stroll', 0.5, -12]] }] },
};
const BEATS = { // 16 steps a bar: x hit, o soft
  gallop: { kick: 'x...x...x...x...', snare: '..oo..xo..oo..xo', shaker: 'x.oox.oox.oox.oo', bass: 'x.xxx.xxx.xxx.xx' },
  drive: { kick: 'x..xx...x..xx...', snare: '....x..o....x.oo', shaker: 'xoxoxoxoxoxoxoxo', bass: 'x.xxx.xxx.xxx.xx' },
  toms: { kick: 'x.......x.......', tom: '..xx..x...xx..xx', shaker: '....x.......x...', bass: 'x.......x.......' },
  build: { kick: 'x...x...x...x...', tom: '..xx..x...xx..x.', snare: 'o.o.o.o.o.o.x.x.', bass: 'x.xxx.xxx.xxx.xx' },
  camp: { kick: 'o.......o.......', shaker: '..o...o...o...oo', bass: 'x.....o.x.......' },
  trot: { kick: 'x.......x.......', snare: '....o.......o...', shaker: 'x.o.x.o.x.o.x.o.', bass: 'x.......x.......' },
};
const compiled = {};
function compile(name) { // -> sections of { step: [[instrument, midi, velocity, sixteenths], ...] }
  if (compiled[name]) return compiled[name];
  const S = SONGS[name];
  return (compiled[name] = S.parts.map((p, pi) => {
    const ch = p.ch.split(' '), len = ch.length * 16, at = Array.from({ length: len }, () => []), b = BEATS[p.beat], add = (s, ...e) => { if (at[s]) at[s].push(e); };
    ch.forEach((c, bar) => {
      const [root, notes] = CHORD[c], R = midi(root), V = notes.split(' ').map(midi), o = bar * 16, last = bar === ch.length - 1;
      for (let s = 0; s < 16; s++) {
        for (const d of ['kick', 'snare', 'shaker', 'tom']) { const h = b[d]?.[s]; if (h === 'x' || h === 'o') add(o + s, d, 0, (h === 'x' ? 1 : 0.42) * (d === 'tom' ? 0.8 + 0.2 * (s % 3) : 1), 1); }
        if ('xo'.includes(b.bass[s])) { const fifth = s >= 12 && s < 14 ? 7 : 0; let m = R + (p.beat === 'gallop' || p.beat === 'drive' ? fifth : s >= 8 && p.beat === 'trot' ? 7 : 0); if (m < 35) m += 0; add(o + s, 'bass', m, s % 4 === 0 ? 1 : 0.68, 2); }
        if (p.strum && s % 4 !== 0 && s % 4 !== 1) V.slice(1).forEach((m, k) => add(o + s, 'muted', m, s % 4 === 2 ? 0.5 : 0.34, 1, k * 0.006)); // the "chk-a" answering the bass
        if (p.arp && s % 2 === 0) add(o + s, 'nylon', V[[0, 1, 2, 3, 2, 1, 2, 3][s / 2]] , s === 0 ? 0.9 : 0.58, 4);
      }
      if (p.stabs && bar % 2 === 1) V.slice(1).forEach((m) => { add(o + 10, 'horn', m, 0.34, 1); add(o + 12, 'horn', m, 0.46, 2); });
      if (p.whip && (bar % 4 === 3 || p.beat === 'drive' && bar % 2)) add(o + 12, 'whip', 0, 0.8, 1);
      if (last && (p.beat === 'gallop' || p.beat === 'drive')) for (let s = 8; s < 16; s++) add(o + s, s < 12 ? 'snare' : 'tom', 0, 0.45 + (s - 8) * 0.07, 1);
      if (last && p.beat === 'build') for (let s = 0; s < 16; s++) add(o + s, 'snare', 0, 0.25 + s * 0.045, 1);
      if (p.toll && bar === 0) add(o, 'toll', 0, 0.7, 16);
    });
    for (const [inst, key, vel, shift = 0] of p.tune) { let s = 0; const seq = T[key].replace(/\|/g, ' ').trim().split(/\s+/); while (s < len) for (const n of seq) { const [nm, d] = n.split(':'); if (nm !== 'r') add(s, inst, midi(nm) + shift, vel * (s % 16 === 0 ? 1 : 0.88), +d); s += +d; } if (s !== len) console.warn(`tune ${key} is ${s} of ${len} steps`); }
    return at;
  }));
}

// How loud each effect sits. Everything in the bank is peak-normalised first.
const VOL = { ...IMPACT_VOL, ...HOOF_VOL, ...VOICE_VOL, worm: 0.28, chomp: 0.42, stone: 0.34, slab: 0.5, timber: 0.32, axe: 0.34, chariot: 0.34, thunder: 0.5, zizz: 0.2, slide: 0.4, rollrock: 0.34, snowroll: 0.3, skitter: 0.24, hiss: 0.26, burble: 0.26, gate: 0.42, surge: 0.38, gong: 0.32, bounce: 0.4, ghost: 0.24, tumblers: 0.34, gat: 0.36, whirr: 0.24, rocket: 0.5, keg: 0.5, jet: 0.3, blast: 0.9, debris: 0.34, clank: 0.5, gun: 0.62, stumble: 0.6, hop: 0.2, jump: 0.34, whoosh: 0.44, gust: 0.24, bump: 0.45, clash: 0.36, barrel: 0.5, crate: 0.45, bell: 0.42, cross: 0.32, ding: 0.32, tick: 0.2, spark: 0.26, ping: 0.4, crunch: 0.4, poof: 0.3, whip: 0.55, lasso: 0.42, rattle: 0.36, fuse: 0.26, boom: 0.85, tornado: 0.5, sheriff: 0.36, whistle: 0.42, chuff: 0.4, crash: 0.6, neigh: 0.4, whinny: 0.38, moo: 0.42 };
const MIX = { kick: 0.3, snare: 0.5, shaker: 0.2, tom: 0.26, whip: 0.36, toll: 0.2, twang: 0.6, nylon: 0.46, bass: 0.27, muted: 0.36, horn: 0.8, whistle: 0.24 };
const SCORE_VOL = 0.62; let SCORES = null;
const ROLL = { bulls: ['gate', 0.8, 1.5], chariot: ['chariot', 1, 0.75], boulders: ['rollrock', 0.9, 0.55], ballbug: ['skitter', 1, 0.5], snowballs: ['snowroll', 1, 0.6], logs: ['burble', 0.6, 1.4] }; // what a rolling danger sounds like, how low, how often
ROLL.carousel = ['chariot', 1.25, 0.6]; ROLL.teacup = ['stone', 1.5, 0.45];
const MAX_VOICES = 44, HIT_VOICES = 64, HOOF_RIDERS = 3;
const TAKES = {}; for (const n in BANK) { const m = /^([a-z]+?)([0-9])$/.exec(n); if (m && m[2] >= (TAKES[m[1]] || 0)) TAKES[m[1]] = +m[2] + 1; } // sounds with several takes: play('crack') picks one, never the same twice running
const LOOPS = new Set(['stampede', 'wind', ...Object.keys(BANK).filter((n) => n.startsWith('s_'))]);
// The swing before the blow, and how each weapon changes the slap and thump under its own voice: [air, how loud, slap pitch, thump pitch]
const SWINGS = { sabre: ['cutair', 1, 1.15, 1.1], sword: ['cutair', 1.1, 1, 1], knife: ['cutair', 0.7, 1.1, 1.15], scythe: ['cutair', 1.2, 0.95, 0.95], hammer: ['heave', 1.2, 0.72, 0.82], bat: ['swing', 1.1, 1.05, 1], axe: ['swing', 1, 0.9, 0.95], pick: ['swing', 0.9, 1.05, 1.05], spear: ['swing', 0.8, 0.95, 1], gun: ['swing', 0.4, 1, 0.9] }, FIST = ['swing', 0.8, 0.95, 1.05];
const STAR = [76, 80, 83, 88, 92, 88, 83, 80], SLIDE = [700, 1150, 1900, 3200];
const GROUND_AT = 0.5; // a rider knocked off meets the trail this long after the blow (HIT in render/ride.js)

export class Sound {
  constructor({ ctx } = {}) { this.ctx = null; this.buffers = new Map(); this.voices = []; this.songName = null; this._muted = false; this.riders = []; this.held = {}; this.jets = {}; this.gats = {}; this.waiting = undefined; this.lastFrame = -1; this.near = [-1, -1, -1]; this.blow = { i: -1, j: -1, g: 0, t: -9 }; this.blows = 0; this.hurtAt = this.oohAt = this.missAt = -9; this.dips = { to: 1, end: 0 }; this.takes = {}; if (ctx) this.build(ctx); else { try { this._muted = localStorage.getItem('ddd-muted') === '1'; } catch {} } }
  now() { return this.t0 ?? this.ctx.currentTime; }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { this.build(new AC({ latencyHint: 'interactive' })); } catch { return; }
      const wake = () => { if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {}); };
      document.addEventListener('visibilitychange', wake); for (const e of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(e, wake, { passive: true });
      this.timer = setInterval(() => this.tick(), 60); this.warm();
      if (this.waiting !== undefined) { const m = this.waiting; this.waiting = undefined; this.music(m); }
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  // Compute buffers a sliver at a time so nothing stutters the first time it is heard. The commonest first.
  warm() {
    const notes = ['bass', 'nylon', 'twang', 'muted'].flatMap((i) => { const [a, b] = { bass: [30, 48], nylon: [48, 72], twang: [42, 84], muted: [54, 72] }[i], o = []; for (let m = a; m <= b; m += 3) o.push(() => this.sample(i, m)); return o; });
    const jobs = [...['tick', 'bell', 'dirt0', 'dirt1', 'dirt2', 'whoosh', 'hop', 'wind', 's_dirt'], ...notes, 'crack0', 'thump0', 'leather0', 'oof0', 'fall0', 'land', ...Object.keys(BANK), ...Array.from({ length: 12 }, (_, k) => () => this.sample('horn', 54 + k * 3))];
    const go = () => { const end = performance.now() + 7; while (jobs.length && performance.now() < end) { const j = jobs[0]; if (typeof j === 'function') j(); else if (!this.buffers.has(j) && !this.bake(j, end)) break; jobs.shift(); } if (jobs.length) setTimeout(go, 20); }; setTimeout(go, 30);
  }
  build(ctx) {
    this.ctx = ctx; const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    // limiter -> gentle ceiling, so eight riders and a dynamite blast never clip
    const ceil = ctx.createWaveShaper(), c = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25)); } ceil.curve = c;
    const pre = g(0.5, ceil), lim = ctx.createDynamicsCompressor(); lim.threshold.value = -11; lim.knee.value = 8; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.16; lim.connect(pre); this.out = g(1, ctx.destination); ceil.connect(this.out);
    this.master = g(this._muted ? 0 : 0.8, lim); this.sfx = g(1, this.master); this.bed = g(1, this.sfx); this.hits = g(0.8, this.master); this.duck = g(1, this.master); this.verbIn = g(1);
    const len = Math.floor(ctx.sampleRate * 1.5), ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch), f = filt(ctx.sampleRate); for (let i = 0; i < len; i++) { const t = i / ctx.sampleRate; d[i] = f.run(noise(), 4200 * Math.exp(-t * 1.6) + 400, 0.7).lp * Math.exp(-t * 4.2) * (t < 0.012 ? 0 : 1); } }
    const verb = ctx.createConvolver(); verb.buffer = ir; this.verbIn.connect(verb); const vo = g(0.5, this.master); verb.connect(vo); this.vduck = vo; this.sfxVerb = g(0.16, this.verbIn); this.sfx.connect(this.sfxVerb); this.hits.connect(this.sfxVerb);
    this.pans = Array.from({ length: 8 }, (_, i) => { const p = ctx.createStereoPanner(); p.pan.value = [0, -0.35, 0.35, -0.6, 0.6, -0.2, 0.2, 0.5][i]; p.connect(this.bed); return p; }); // hooves, slides and wind lie on the bed, which steps back for a second when something big lands
  }
  // Work on a sound until `until` (or to the end). Loops get their tail folded into their start.
  bake(name, until = Infinity) {
    const sr = this.ctx.sampleRate, [dur, make] = BANK[name], w = ((this.baking ||= {})[name] ||= { f: make(sr), a: new Float32Array(Math.floor(sr * dur)), i: 0, pk: 1e-6 }), a = w.a, n = a.length;
    while (w.i < n) { const stop = Math.min(n, w.i + 1500); for (let i = w.i; i < stop; i++) { let v = w.f(i / sr, i); if (!Number.isFinite(v)) v = 0; a[i] = v; if (v < 0) v = -v; if (v > w.pk) w.pk = v; } w.i = stop; if (stop < n && performance.now() > until) return null; }
    delete this.baking[name]; const loop = LOOPS.has(name), fade = Math.min(n / 4, sr * 0.012); for (let i = 0; i < n; i++) a[i] *= (loop ? 1 : Math.min(1, (n - i) / fade)) / w.pk; if (!loop) return this.store(name, a);
    const x = Math.floor(sr * 0.06); for (let i = 0; i < x; i++) { const k = i / x; a[n - x + i] = a[n - x + i] * (1 - k) + a[i] * k; } return this.store(name, a.subarray(x));
  }
  buf(name) { return this.buffers.get(name) || this.bake(name); }
  sample(inst, m) { const base = 30 + Math.round((m - 30) / 3) * 3, key = inst + base, b = this.buffers.get(key) || this.store(key, INST[inst][0](this.ctx.sampleRate, base)); return [b, 2 ** ((m - base) / 12)]; }
  store(k, a) { const b = this.ctx.createBuffer(1, a.length, this.ctx.sampleRate); b.getChannelData(0).set(a); this.buffers.set(k, b); return b; }

  get muted() { return this._muted; }
  set muted(v) { this._muted = !!v; try { localStorage.setItem('ddd-muted', v ? '1' : '0'); } catch {} if (this.ctx) this.master.gain.setTargetAtTime(v ? 0 : 0.8, this.now(), 0.03); }

  // Play a bank sound. Quiet sounds give way first when things get busy; blows keep a few places of their own.
  play(name, gain = 1, rate = 1, delay = 0, to = this.sfx) {
    const v = gain * (VOL[name] ?? 0.4); if (!this.ctx || this._muted || v < 0.004 || (this.ctx.state === 'suspended' && this.t0 === undefined)) return null;
    const now = this.now(), t = now + delay, V = this.voices; for (let k = V.length - 1; k >= 0; k--) if (V[k] <= now) { V[k] = V[V.length - 1]; V.length--; }
    if (V.length > (to === this.hits ? HIT_VOICES : MAX_VOICES) || (V.length > MAX_VOICES * 0.65 && v < 0.08)) return null;
    const n = TAKES[name]; if (n) { let k = Math.floor(rnd() * n); if (k === this.takes[name]) k = (k + 1) % n; this.takes[name] = k; name += k; }
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.buf(name); s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(to); s.start(t); V.push(t + s.buffer.duration / rate); return { s, g };
  }
  note(inst, m, gain, delay = 0, dur = 0.4, to = this.sfx) { if (!this.ctx || this._muted || (this.ctx.state === 'suspended' && this.t0 === undefined)) return; this.noteAt(inst, m, gain, this.now() + delay, dur, to); }
  noteAt(inst, m, gain, t, dur, to, rel = 0.05) { const [b, rate] = this.sample(inst, m), s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.setValueAtTime(gain, t); g.gain.setValueAtTime(gain, t + dur); g.gain.setTargetAtTime(0, t + dur, rel); s.connect(g); g.connect(to); s.start(t); s.stop(t + dur + rel * 7); }
  unjet(i) { const j = this.jets[i]; if (!j) return; delete this.jets[i]; const t = this.now(); if (t < j.end) { j.g.gain.setTargetAtTime(0, t, 0.06); j.s.stop(t + 0.4); } } // knocked off: the rocket saddle cuts out
  // The music steps back for a big moment. A small moment never cuts short a bigger one's.
  dip(depth = 0.4, hold = 0.35) { const t = this.now(), d = this.dips; if (!this.duck) return; if (t < d.end) { depth = Math.min(depth, d.to); hold = Math.max(hold, d.end - t); } d.to = depth; d.end = t + hold; const g = this.duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(depth, t, 0.012); g.setTargetAtTime(1, t + hold, 0.24); }
  hush(depth, hold) { const t = this.now(), g = this.bed.gain; g.cancelScheduledValues(t); g.setTargetAtTime(depth, t, 0.008); g.setTargetAtTime(1, t + hold, 0.12); } // the same for hooves and wind

  // ---------- blows ----------
  // A weapon meets a rider. Every layer starts on the same beat; breath and leather a hair later. If several land together the later ones are thinner, so you still hear each crack.
  struck(e, g, i) {
    const now = this.now(), w = swingOf(this.looks?.[i]), S = SWINGS[w] || FIST, hard = !!e.hard; this.blows = now - this.blow.t < 0.14 ? this.blows + 1 : 0; const n = this.blows, a = g / (1 + 0.55 * n), H = (name, v, r = 1, d = 0) => this.play(name, a * v, r * (0.96 + rnd() * 0.08), d, this.hits);
    H('crack', hard ? 0.95 : 0.56, S[2] * (hard ? 0.94 : 1.05)); if (w) H('w_' + w, hard ? 1.35 : 0.85, hard ? 0.96 : 1.03);
    if (n < 3) { H('thump', hard ? 0.85 : 0.42, S[3] * (hard ? 0.95 : 1.15), 0.002); H('leather', hard ? 0.9 : 0.6, hard ? 0.95 : 1.1, 0.03); this.oof(e.j, a * (hard ? 1.25 : 0.7), 0.04); }
    if (hard && !n) { H('quake', 0.32, 1, 0.004); if (g > 0.5 && now - this.oohAt > 5) { this.oohAt = now; this.play('ooh', g * 0.8, 1, 0.22); } }
    if (g > 0.4) { this.dip(hard ? 0.2 : 0.45, hard ? 0.32 : 0.12); this.hush(hard ? 0.35 : 0.6, hard ? 0.2 : 0.09); } const b = this.blow; b.i = i; b.j = e.j; b.g = g; b.t = now;
  }
  oof(i, v, d = 0) { if (i === undefined || i < 0) i = 0; this.play('oof' + (i % 3), v * VOL.oof / 0.4, 0.9 + ((i * 5) % 7) * 0.035, d, this.hits); } // each rider keeps their own voice
  // Out of the saddle: coat and leather on the way over, then shoulder, hip and boots along whatever is down there.
  thrown(i, g, d = GROUND_AT) {
    const H = (name, v, r = 1, at = 0) => this.play(name, g * v, r * (0.94 + rnd() * 0.12), at, this.hits), on = GROUND[this.riders[i]?.ground]?.on; H('leather', 0.6, 1.2, 0.14); H('swing', 0.4, 0.75, 0.16);
    H('fall', 1.05, 1, d); if (on) H(on, 0.9, 0.95, d); this.oof(i, g * 0.6, d + 0.05); H('jingle', 1.6, 0.8, d + 0.1);
  }
  // Four hooves and all that weight coming down. v is how fast it was falling.
  touchdown(i, g, v) {
    const k = clamp((v - 5) / 33, 0.2, 1), H = (name, a, r = 1, at = 0) => this.play(name, g * a, r * (0.95 + rnd() * 0.1), at, this.hits), on = GROUND[this.riders[i]?.ground]?.on;
    H('land', 0.5 + 0.85 * k, 1.1 - 0.17 * k); if (on) H(on, 0.35 + 0.65 * k, 1.1 - 0.2 * k); if (k > 0.4) { H('quake', 0.45 * k, 1.1); H('huff', 1.6 * k, 0.8, 0.08); } H('jingle', 1.5 * k, 0.9, 0.05); if (g > 0.4 && k > 0.55) { this.dip(0.5, 0.1); this.hush(0.5, 0.12); }
  }

  // ---------- game events ----------
  event(e, gain = 1) {
    if (!this.ctx || !e) return; let v = 0.94 + rnd() * 0.12; const g = clamp(gain, 0, 1), P = (n, a = 1, r = 1, d = 0) => this.play(n, g * a, r * v, d), H = (n, a = 1, r = 1, d = 0) => this.play(n, g * a, r * v, d, this.hits), i = e.i;
    if (g > 0.5 && (e.type === 'hit' || e.type === 'stumble' || e.type === 'parry')) this.hurtAt = this.now();
    switch (e.type) {
      case 'count': if (e.n === 3) this.held = {}; this.play('bell', g, 0.75); this.play('tom', g * 0.5, 1); break;
      case 'horn': if (e.k === 'bell') { this.play('bell', 0.8, 1.6); this.play('bell', 0.7, 1.7, 0.16); } this.note('horn', 34, 0.9, 0, 1.2); this.note('horn', 41, 0.6, 0.12, 1.1); break; // the herd is about to lean
      case 'bell': for (let k = 0; k < 4; k++) { this.play('bell', 0.85, k % 2 ? 0.62 : 0.78, k * 0.34); } P('surge', 0.5, 0.7, 0.4); break; // the harbour bell: the sea is going out
      case 'splash': H('splash', 1.1); P('burble', 0.6, 1.2, 0.1); break;
      case 'door': if (e.k === 'lit') { this.play('doorway', g, 1); P('whoosh', 1, 1.1, 0.03); P('slab', 0.6, 1.5, 0.22); } else { H('crack', 0.8, 0.8); P('crate', 1, 0.8); P('debris', 0.6, 1.4, 0.04); } break; // through the light, or through the wood
      case 'alarm': P('alarm', 1.1); break;
      case 'netted': P('lasso', 1, 0.8); P('slide', 0.7, 0.9, 0.05); break;
      case 'crust': P('stone', 1, 1.3); P('debris', 0.9, 1.5, 0.05); P('burble', 0.8, 1, 0.2); break;
      case 'twin': this.play('ding', g, 1.7); this.play('ding', g * 0.8, 2.2, 0.06); P('ping', 0.8, 1.6); P('gust', 0.8, 1.6, 0.04); break;
      case 'dragon': P('gong', 1.2, 0.8); [0, 0.16, 0.32, 0.4, 0.48].forEach((d, k) => this.play('tom', 0.8, 0.7 + k * 0.05, d + 0.3)); P('crowd', 0.6, 1, 0.3); break;
      case 'eye': if (e.k === 1) { [76, 72, 69, 64].forEach((m, k) => this.note('nylon', m, 0.26, k * 0.42, 0.5)); P('gust', 0.35, 0.6); } else if (e.k === 2) { this.play('bell', 0.55, 0.55); this.play('ding', 0.7, 0.75, 0.05); P('surge', 0.4, 1.5); } else if (e.k === 3) { this.play('ding', 0.5, 0.5); P('gust', 0.5, 0.5, 0.1); } break; // four slow notes, and then it is looking at you
      case 'awake': [76, 81, 88].forEach((m, k) => this.note('nylon', m, 0.24 * g, k * 0.05, 0.16)); this.play('ding', g * 0.6, 1.5); break;
      case 'drowsy': [83, 79, 76, 71].forEach((m, k) => this.note('nylon', m, 0.24 * g, k * 0.12, 0.25)); P('huff', 1.3, 0.6, 0.2); break;
      case 'go': this.play('bell', g, 1.12); this.play('bell', g * 0.8, 1.5, 0.05); P('whip', 1, 1, 0.02); P('crowd', 0.9); P('whinny', 0.6, 1, 0.12); break;
      case 'boost': { const lv = e.lv || 1; if (e.k === 'slide') { P('whoosh', 0.6 + lv * 0.18, 0.85 + lv * 0.12); P('whip', 0.25 + lv * 0.2, 1.1); if (lv === 3) P('neigh', 0.4, 1.15, 0.08); } else if (e.k === 'start') { P('whoosh', 1.1, 0.9); P('neigh', 0.7, 1.1); } else if (e.k === 'carrot') { P('crunch', 1); P('whoosh', 1, 1, 0.07); } else if (e.k === 'sling') { P('whip', 0.9); P('whoosh', 0.9, 1.15, 0.12); } else if (e.k === 'trick') { P('whoosh', 0.8, 1.15); P('ding', 0.5, 0.85); } else if (e.k === 'clear') P('whoosh', 0.45, 1.35); else if (e.k === 'saddle') { /* the item itself roars */ } else if (e.k === 'draft') { P('gust', 1); P('whoosh', 0.5, 1.2, 0.1); } else P('whoosh', 0.8, 1.05); break; }
      case 'charge': this.play('spark', g * (0.7 + e.lv * 0.2), [1, 0.89, 1.19, 1.5][e.lv] || 1); break;
      case 'hop': P('hop'); break;
      case 'reel': this.play('tick', g * 0.9, 0.8 + e.p * 0.09); P('gust', 0.25 + e.p * 0.05, 0.9 + e.p * 0.07); break; // the ratchet climbs as you haul in
      case 'rip': P('whip', 0.9, 0.8); P('gust', 1.2, e.k === 'ramp' ? 1.1 : 0.8); break;
      case 'stomp': H('quake', 1.05, 0.95); H('thump', 0.8, 0.8); P('blast', 0.22, 1.4); if (g > 0.4) this.dip(0.4, 0.18); break;
      case 'jump': P('jump'); break;
      case 'land': this.touchdown(i, g, e.v || 22); break;
      case 'trick': if (g > 0.4) { [79, 83, 86, 91].forEach((m, k) => this.note('nylon', m, 0.2 * g, k * 0.045, 0.12)); } P('gust', 0.6, 1.3); break;
      case 'bump': { const k = clamp((e.v || 15) / 22, 0.25, 1); H('bump', k); H('thump', 0.6 * k, 1.15); H('crack', 0.3 * k, 0.8); P('leather', 0.5 * k); break; }
      case 'clash': { const k = clamp((e.v || 6) / 11, 0.25, 1); H('clash', k); if (k > 0.5) H('thump', 0.38 * k, 1.25); P('leather', 0.6 * k, 1.1, 0.015); P('jingle', 1.4 * k); break; } // horse against horse
      case 'box': P('crate'); if (g >= 0.6 && !this.held[i]) { this.held[i] = -1; for (let k = 0, t = 0.05; k < 13; k++, t += 0.055 + k * 0.007) this.play('tick', g * 0.8, 0.8 + (k % 4) * 0.12, t); } break;
      case 'item': this.held[i] = ITEMS[e.item]?.n || 1; if (g >= 0.5) [71, 76, 80, 83].forEach((m, k) => this.note('twang', m, 0.15 * g, k * 0.06, 0.16)); break;
      case 'use': { const id = ITEMS[e.item]?.id, bk = e.face < 0 && id !== 'snake' && id !== 'shotgun'; if (this.held[i] > 0) this.held[i]--;
        if (bk) { v *= 0.88; P('gust', 0.7, 0.75); } // thrown over the shoulder: lower, with a swing of the arm
        if (id === 'sixshooter') { P('gun', 0.8, 1.35); P('gun', 0.7, 1.45, 0.09); } else if (id === 'shotgun') { H('sawnoff', 1.1, 0.95); H('quake', 0.5); P('tick', 0.8, 0.7, 0.35); P('tick', 0.8, 0.9, 0.45); } else if (id === 'goat') { P('neigh', 1, 1.7); P('scrub', 1, 1.2, 0.1); } else if (id === 'snake') P('rattle'); else if (id === 'tumbleweed') { P('gust', 1.2, 0.8); P('scrub', 1.2, 0.8, 0.03); } else if (id === 'horseshoe') { P('gust', 1, 1.5); P('ping', 0.6, 1.1); } else if (id === 'dynamite') { P('fuse'); P('hop', 1, 0.8); } else if (id === 'lasso') { P('lasso'); P('whip', 0.8, 1, 0.42); } else if (id === 'star') { P('sheriff', 1.1); P('whinny', 0.4, 1.1, 0.2); } else if (id === 'devil') P('tornado', 1.1); else if (id === 'train') { H('bellow', 0.95); [0, 0.2, 0.46, 0.66, 0.92].forEach((d, k) => H('bullhoof', 0.5 + k * 0.1, 1, d)); P('lasso', 1, 1, 0.1); P('whip', 1, 0.9, 0.36); H('quake', 0.7, 0.9, 1.08); P('leather', 1, 0.8, 1.1); }
        else if (id === 'bullrun') { P('gate'); P('snort', 0.9, 1.1, 0.2); P('bellow', 0.45, 1.25, 0.35); } else if (id === 'stampede') { [0.9, 1.1, 1.3].forEach((q, k) => P('moo', 0.4, q, k * 0.13)); P('slide', 0.5, 1.5); } else if (id === 'flood') P('surge', 1.1); else if (id === 'idol') { P('gong'); P('rollrock', 0.9, 0.9, 0.25); } else if (id === 'avalanche') { P('slide'); P('snowroll', 0.6, 0.8, 0.2); } else if (id === 'orecart') { P('clank', 0.6, 0.7); P('chariot', 0.9, 0.62, 0.08); } else if (id === 'tumblers') { P('tumblers'); P('gust', 0.7, 0.8); } else if (id === 'thumper') { P('worm', 1, 1.1); P('jump', 0.4, 0.8, 0.05); } else if (id === 'bouncer') { P('bounce', 1.1); P('jump', 0.6, 1.2, 0.05); } else if (id === 'phantom') P('ghost', 1.1); else if (id === 'bolt') { P('zizz', 1.4, 0.9); P('ping', 0.3, 1.9); }
        else if (id === 'musicbox') { for (let k = 0; k < 5; k++) this.play('tick', g * 0.7, 0.9 + k * 0.05, k * 0.05); [81, 84, 83, 79, 80, 76, 77, 72, 81, 84, 88, 83].forEach((m, k) => { this.note('nylon', m, 0.26 * g, 0.28 + k * 0.23, 0.3); if (k % 3 === 0) this.play('ding', g * 0.3, 1.4, 0.28 + k * 0.23); }); }
        else if (id === 'gatling') P('whirr'); else if (id === 'rocket') { P('rocket'); P('fuse', 0.5, 1.3); } else if (id === 'keg') { if (bk) { P('barrel', 1, 0.72); P('land', 0.4, 0.8); P('fuse', 0.8, 0.9, 0.1); } else { P('keg'); P('fuse', 0.5, 0.9, 0.15); } } else if (id === 'saddle') { P('blast', 0.3, 1.7); P('whoosh', 1.1, 0.75); this.unjet(i); const j = this.play('jet', g); if (j) this.jets[i] = { ...j, end: this.now() + 3.2 }; } break; }
      case 'gat': { const now = this.now(), t = Math.max(now, (this.gats[i] ?? 0) + 0.07); if (t > now + 0.16) break; this.gats[i] = t; this.play('gat', g * (0.86 + rnd() * 0.14), (e.face < 0 ? 0.86 : 1) * (0.93 + rnd() * 0.14), t - now); break; } // rounds that arrive in a clump are spread out again
      case 'cancel': P('clank', 1.1); P('clash', 0.8, 1.2); P('gust', 0.6, 1.4, 0.04); if (g > 0.5) this.dip(0.45, 0.2); break;
      case 'nope': if (g > 0.4) { this.note('muted', 52, 0.35 * g); this.note('muted', 51, 0.35 * g, 0.11); } break;
      case 'hit': { const k = e.k; this.unjet(i); const b = this.blow, mine = b.j === i && b.i === e.by && this.now() - b.t < 0.05;
        if (k === 'kick') { const q = mine ? Math.max(g, b.g) : g; this.thrown(i, q); this.play('neigh', q * 0.6, v, 0.16); break; } // the blow itself has just been played
        if (k === 'slam') { H('crack', 0.8, 0.85); H('thump', 0.9, 0.85); H('clash', 1.1); H('quake', 0.3); this.oof(i, g); this.thrown(i, g); P('neigh', 0.7, 1, 0.1); if (g > 0.4) { this.dip(0.22, 0.3); this.hush(0.4, 0.2); } break; }
        if (k === 'snake') P('rattle', 0.9, 1.25); else if (k === 'tumble') { P('crate', 0.6, 1.2); P('scrub', 1.4, 0.7); } else if (k === 'shoe') P('ping', 1, 0.75); else if (k === 'devil') P('tornado', 0.9, 1.4); else if (k === 'cow') { P('moo', 1, 1.15, 0.1); H('thump', 1, 0.85); } else if (k === 'train' || k === 'cart' || k === 'ram') { H('crash', 1, k === 'cart' ? 1.25 : 0.9); if (k !== 'cart' && (k === 'ram' || e.by >= 0)) { H('bullhoof', 1.1); P('snort', 0.9, 0.8, 0.1); } else if (k === 'train') this.play('whistle', g * 0.7, 1); } if (k === 'chomp') P('chomp', 1.1); else if (k === 'moai') P('slab', 1, 1.15); else if (k === 'axe') { P('axe', 0.8, 1.4); P('ping', 0.8, 0.5); } else if (k === 'worm') P('worm', 1, 1.35); else if (k === 'bolt') P('thunder', 1, 1.2); else if (k === 'snowball' || k === 'avalanche') P('snowroll', 1.3, 0.8); else if (k === 'chariot') P('chariot', 1.3, 0.8); else if (k === 'idol' || k === 'rock' || k === 'stalactite') P('slab', 0.9, 1.4); H('thump', 0.95, 0.9); H('crack', 0.6, 0.9); this.oof(i, g, 0.03); this.thrown(i, g); P('neigh', 0.8, 1, 0.06); if (g > 0.4) { this.dip(0.3, 0.35); this.hush(0.45, 0.2); } break; }
      case 'spur': this.play('ding', g * 0.9, 1.25); this.play('ding', g * 0.7, 1.6, 0.07); break; case 'dry': if (g > 0.4) this.note('muted', 48, 0.3 * g); break; case 'shot': H('ricochet', 1); H('w_gun', 0.6, 1.2); H('thump', 0.35, 1.3); break;
      case 'block': H('ping', 1); H('ricochet', 0.8, 0.9, 0.01); H('thump', 0.4, 1.2); P('poof', 0.7); break;
      case 'zap': P('thunder', 1.2); P('spark', 0.7, 0.6); P('debris', 0.7, 0.9, 0.2); if (g > 0.35) this.dip(0.3, 0.6); break;
      case 'boom': { const now = this.now(), a = now - (this.boomAt ?? -9) < 0.12 ? 0.5 : 1; this.boomAt = now; if (e.big) { P('blast', 1.1 * a, 0.62); P('blast', 0.6 * a, 1.05); P('debris', 1.2 * a, 0.8, 0.3); } else { P('blast', 0.95 * a); P('debris', 0.7 * a, 1.1, 0.22); } if (g > 0.35) this.dip(e.big ? 0.18 : 0.3, e.big ? 1 : 0.6); break; } // a chain of blasts adds up without flattening everything
      case 'poof': P('poof'); break;
      case 'stumble': P('stumble', e.k === 'kick' ? 0.8 : 1); if (e.k !== 'kick') { H('thump', 0.45, 1.2); P('leather', 0.5); P('dig', 0.8, 1.1, 0.05); } break;
      case 'clear': this.play('ding', g * 0.7, 0.75); break;
      case 'boing': P('hop', 1.2, 0.6); P('gust', 0.6, 1.8); break;
      case 'apex': this.play('ding', g, 1); break; case 'grab': P('leather', 0.45, 1.25); this.play('hop', g * 0.4, 1.4); break; case 'mount': H('leather', 1); H('thump', 0.45, 1.35, 0.05); P('jingle', 2, 1, 0.06); P('whip', 0.6); P('neigh', 0.5, 1.2, 0.05); break; case 'kick': P('whip'); break; case 'jab': { const w = swingOf(this.looks?.[i]), S = SWINGS[w] || FIST; this.play(S[0], g * S[1], 0.98 + rnd() * 0.04); if (w === 'scythe') P('heave', 0.5); P('leather', 0.18, 1.3); if (w === 'gun') { P('tick', 0.9, 0.7); H('sawnoff', 0.95, 1.06, 0.18); } break; } // the air peaks on the beat the blow lands
      case 'parry': H('ping', 1.5, 0.62); H('ping', 1.1, 0.93, 0.015); H('clash', 1, 1.2); H('thump', 0.8, 1.1); H('crack', 0.6, 1.2); H('ricochet', 0.8, 0.8, 0.02); P('cutair', 0.8, 1.1, 0.03); if (g > 0.5) { this.dip(0.3, 0.3); this.hush(0.5, 0.15); } break;
      case 'jabhit': this.struck(e, g, i); break;
      case 'slam': P('crowd', 0.5); break; case 'plunge': P('whinny', 1.2, 0.8); break; case 'vent': P('whoosh', 1.2, 0.7); break; case 'barrel': P('barrel'); break;
      case 'buck': P('whinny', 1.1, 0.95); P('stumble', 0.6); P('snort', 0.6, 1.3, 0.3); P('leather', 0.8); break;
      case 'lap': if (g < 0.5) break; this.play('bell', g * 0.7, 1.12); if (e.last) { this.play('bell', g * 0.7, 1.12, 0.17); this.play('bell', g * 0.7, 1.5, 0.34); [66, 71, 74, 78].forEach((m) => { this.note('horn', m, 0.13 * g, 0, 0.12); this.note('horn', m, 0.13 * g, 0.17, 0.12); this.note('horn', m + 1, 0.16 * g, 0.34, 0.6); }); this.dip(0.35, 0.7); } else [64, 67, 71, 76].forEach((m, k) => this.note('twang', m, 0.17 * g, k * 0.07, 0.2)); break;
      case 'finish': { this.unjet(i); if (g < 0.5) break; const win = e.place === 1, top = e.place <= 3; P('crowd', win ? 1.2 : top ? 0.9 : 0.5); this.dip(0.15, win ? 2 : 1.3); const seq = win ? [[67, 0, 0.1], [67, 0.13, 0.1], [67, 0.26, 0.1], [72, 0.39, 0.3], [71, 0.78, 0.1], [74, 0.91, 0.12], [79, 1.05, 0.95]] : top ? [[67, 0, 0.1], [71, 0.14, 0.12], [74, 0.29, 0.7]] : [[69, 0, 0.16], [67, 0.2, 0.16], [62, 0.4, 0.5]]; for (const [m, t, d] of seq) { this.note('horn', m, 0.24 * g, t, d); this.note('horn', m - (m === 72 ? 5 : 4) + (m === 79 ? -1 : 0), 0.17 * g, t, d); this.note('horn', m - 12, 0.15 * g, t, d); } if (win) { P('whip', 1, 1, 0.9); P('whinny', 0.6, 1, 1.3); } break; }
    }
  }

  // ---------- continuous sound, called every rendered frame ----------
  frame({ riders = [], hazards = [] } = {}) {
    if (!this.ctx || this._muted || (this.ctx.state !== 'running' && this.t0 === undefined)) return; const now = this.now(), dt = clamp(now - this.lastFrame, 0, 0.1); this.lastFrame = now;
    // The three loudest riders get real hooves; the rest are one distant rumble.
    const near = this.near; near[0] = near[1] = near[2] = -1; for (let i = 0; i < riders.length; i++) { const q = riders[i].gain; for (let k = 0; k < HOOF_RIDERS; k++) if (near[k] < 0 || q > riders[near[k]].gain) { for (let m = HOOF_RIDERS - 1; m > k; m--) near[m] = near[m - 1]; near[k] = i; break; } }
    const top = near[0] < 0 ? null : riders[near[0]]; let herd = 0;
    for (let i = 0; i < riders.length; i++) {
      const r = riders[i], st = this.riders[i] || (this.riders[i] = { next: 0, beat: 0, gait: 2, star: 0, n: 0, was: 0, slid: 0, ground: 'dirt' }), sp = r.speed || 0, vol = clamp(r.gain, 0, 1), pan = this.pans[i % 8], on = near[0] === i || near[1] === i || near[2] === i, G = GROUND[r.surface] ? r.surface : 'dirt'; st.ground = G;
      if ((on || r.train) && sp > 2 && (r.train || !r.air)) this.hoof(r, st, sp, vol, G, now, pan, i === near[0]); else { st.next = now; st.beat = 0; }
      if (!on && sp > 8 && !r.air) herd += vol * 0.35;
      if (r.star && now >= st.star) { st.star = now + 0.1; const m = STAR[st.n++ & 7]; if (vol > 0.4) this.noteAt('nylon', m, 0.1 * vol, now, 0.08, pan); }
      const jet = this.jets[i]; if (jet) { if (now >= jet.end) delete this.jets[i]; else jet.g.gain.setTargetAtTime(vol * VOL.jet, now, 0.08); }
      const slide = !!r.drift && !r.air && sp > 5; if (slide && !st.slid && vol > 0.08) this.play('dig', vol, 0.92 + rnd() * 0.16, 0, pan); st.slid = slide; if ((slide && vol > 0.08) || st.skid) this.skid(st, slide ? vol : 0, r.level || 0, now, pan, G, sp);
      if (vol < 0.5 && top && st.was > 0.36 && vol < st.was && st.rise && Math.abs(sp - top.speed) > 7) this.nearMiss(0.5, 0.95, now, pan); st.rise = vol > st.was; st.was = vol; // a rival going by, or you going by them
    }
    if (herd > 0.02 || this.herd) { this.herd ||= this.loop('stampede', this.bed, 'lowpass', 900); this.herd.g.gain.setTargetAtTime(Math.min(0.42, herd), now, 0.12); }
    const wind = top ? clamp((top.speed - 24) / 30, 0, 1) * clamp(top.gain, 0, 1) * (top.air ? 1.6 : 1) : 0;
    if (wind > 0.02 || this.wind) { this.wind ||= this.loop('wind', this.bed, 'bandpass', 600); this.wind.g.gain.setTargetAtTime(wind * 0.17, now, 0.15); this.wind.f.frequency.setTargetAtTime(380 + wind * 620 + 90 * Math.sin(now * 1.7), now, 0.2); }
    if (this.cave !== !!top?.cave) { this.cave = !!top?.cave; this.sfxVerb.gain.setTargetAtTime(this.cave ? 0.6 : 0.16, now, 0.15); } // rock overhead: everything comes back at you
    hazards.forEach((h, k) => {
      const st = (this.haz ||= {})[k] || (this.haz[k] = { bell: 0, chuff: 0, moo: now + 0.5 + rnd() * 2, clank: 0, n: 0, next: 0, on: false, warn: false }), g = clamp(h.gain, 0, 1), on = !!h.on && !st.on, warn = !!h.warn && !st.warn; st.on = !!h.on; st.warn = !!h.warn; if (g < 0.03) { st.was = g; return; }
      if (st.was > 0.86 && g < st.was && st.rise && st.was - (st.lag ?? 1) > 0.035 && st.was - g < 0.1) this.nearMiss(1, h.type === 'bulls' || h.type === 'train' || h.type === 'boulders' ? 0.72 : 1, now, this.hits); st.rise = g > st.was; st.lag = st.lag === undefined ? g : st.lag + (g - st.lag) * Math.min(1, dt * 6); st.was = g;
      if (h.type === 'train') { const run = h.running ?? (h.warn < 0.9 && h.warn > -4.5); if ((h.warn < 3.6 || run) && now >= st.bell) { st.bell = now + 0.3; this.play('cross', g * 0.9, st.n++ & 1 ? 1 : 0.94); } if (run && now >= st.chuff) { if (!st.run) { st.run = 1; this.play('whistle', g * 0.95); } st.chuff = now + 0.125; this.play('chuff', g, 0.8 + rnd() * 0.08); } if (!run) st.run = 0; }
      else if ((h.type === 'cows' || h.type === 'cow') && now >= st.moo) { st.moo = now + 2 + rnd() * 3.5; this.play('moo', g * 0.8, 0.88 + rnd() * 0.24); }
      else if (h.type === 'worms') { if (warn) this.play('stone', g * 0.9, 0.7); if (on) this.play('worm', g, 0.92 + rnd() * 0.16); }
      else if (h.type === 'trees') { if (warn) this.play(h.look === 'moai' ? 'stone' : h.look === 'chomp' ? 'hiss' : 'timber', g, h.look === 'chomp' ? 0.7 : 1); if (on) this.play(h.look === 'moai' ? 'slab' : h.look === 'chomp' ? 'chomp' : 'land', g, h.look ? 0.95 + rnd() * 0.1 : 0.7); }
      else if (h.type === 'strikes') { if (warn) this.play(h.look === 'bolt' ? 'zizz' : 'stone', g * 0.9, h.look === 'bolt' ? 1 : 1.5); if (on) this.play(h.look === 'bolt' ? 'thunder' : 'slab', g * 0.9, h.look === 'bolt' ? 0.95 + rnd() * 0.15 : 1.35); }
      else if (h.type === 'vents') { if (warn) this.play('burble', g, h.look === 'lava' ? 0.62 : 1); if (on) this.play(h.look === 'geyser' ? 'surge' : 'hiss', g * 0.7, h.look === 'geyser' ? 1.7 : 0.8); }
      else if (h.type === 'ball') { if (on) this.play(h.look === 'axe' ? 'axe' : 'gust', g, h.look === 'axe' ? 0.95 + rnd() * 0.1 : 0.6); }
      else if (ROLL[h.type] && g > 0.12 && now >= st.next && now >= (this.rollAt || 0)) { const [n, r, gap] = ROLL[h.look] || ROLL[h.type]; st.next = now + gap; this.rollAt = now + 0.2; this.play(n, g * 0.8, r * (0.93 + rnd() * 0.14)); } // two or three things coming at you, never a wall of noise
      else if ((h.type === 'carts' || h.type === 'cart') && now >= st.clank) { st.clank = now + (st.n++ & 1 ? 0.3 : 0.09); this.play('cross', g * 0.35, 0.42 + rnd() * 0.05); this.play('chuff', g * 0.3, 0.6); }
    });
  }
  loop(name, to, type, freq) { const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); s.buffer = this.buf(name); s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(to); s.start(this.now(), rnd()); return { s, f, g }; }
  nearMiss(g, rate, now, to) { if (now - this.missAt < 0.3 || now - this.hurtAt < 0.6) return; this.missAt = now; this.play('miss', g, rate * (0.93 + rnd() * 0.14), 0, to); }
  // One rider's hooves, booked a few hundredths ahead. Speed changes the gait as well as the pace: trot, canter, gallop.
  hoof(r, st, sp, vol, G, now, pan, lead) {
    if (st.next < now - 0.1) st.next = now; const fast = Math.min(1, sp / 38), stride = r.train ? 0.46 : sp < 9 ? 0.62 : sp < 17 ? 0.52 : 1 / (1.35 + sp * 0.037);
    while (st.next < now + 0.05) {
      if (st.beat === 0) st.gait = r.train ? 3 : sp < 9 ? 0 : sp < 17 ? 1 : 2; const Q = GAITS[st.gait], b = st.beat, d = Math.max(0, st.next - now), jig = 0.95 + rnd() * 0.1;
      if (r.train) { this.play('bullhoof', vol * Q.amp[b], Q.rate[b] * jig, d, pan); if (b === 0 && st.n++ % 3 === 0) this.play('snort', vol * 0.8, 0.72 + rnd() * 0.1, d + 0.05, pan); }
      else {
        this.play(G, vol * Q.amp[b] * (0.5 + 0.62 * fast) * (r.boost ? 1.14 : 1) * (0.9 + rnd() * 0.2), Q.rate[b] * jig * (1.1 - 0.16 * fast), d, pan); // faster means harder and deeper, not just more often
        if (lead && vol > 0.3) { if (b === 0 && sp > 20) this.play('huff', vol * (r.boost ? 1.1 : 0.4 + 0.5 * fast), 0.92 + rnd() * 0.16, d + 0.03, pan); if (b === Q.gaps.length - 1 && rnd() < 0.5) this.play('jingle', vol, 0.9 + rnd() * 0.2, d + 0.02, pan); }
      }
      st.next += stride * Q.gaps[b]; st.beat = (b + 1) % Q.gaps.length;
    }
  }
  // The ground tearing under a slide. Weight stays at the bottom; the edge on top climbs with the slide level, so you can hear it charge.
  skid(st, vol, level, now, to, G = 'dirt', sp = 30) {
    if (st.skid && vol > 0 && st.skid.G !== G) { st.skid.g.gain.setTargetAtTime(0, now, 0.04); st.skid.s.stop(now + 0.3); st.skid = null; } // on to different ground
    if (vol > 0) { if (!st.skid) { st.skid = this.loop('s_' + G, to, 'lowpass', 700); st.skid.G = G; } st.idle = now; } const k = st.skid; if (!k) return; k.f.Q.value = 5 + level * 1.5; k.f.frequency.setTargetAtTime(SLIDE[level] * (1 + 0.07 * Math.sin(now * 29)), now, 0.06); k.s.playbackRate.setTargetAtTime(0.72 + level * 0.12 + sp * 0.004, now, 0.06); k.g.gain.setTargetAtTime(vol * GROUND[G].slide * (1 + level * 0.16), now, 0.045);
    if (!vol && now - st.idle > 0.6) { k.s.stop(now); st.skid = null; }
  }
  quiet() { const t = this.now(); for (const i in this.jets) this.unjet(i); for (const st of this.riders) if (st?.skid) { st.skid.g.gain.setTargetAtTime(0, t, 0.05); st.skid.s.stop(t + 0.4); st.skid = null; } for (const k of ['herd', 'wind']) if (this[k]) { this[k].g.gain.setTargetAtTime(0, t, 0.08); this[k].s.stop(t + 0.6); this[k] = null; } }

  ui(k) { if (!this.ctx) return; if (k === 'tap') this.play('tick', 1.3, 0.8); else if (k === 'join') { this.play('whinny', 0.7, 1.1); [64, 71, 76].forEach((m, j) => this.note('twang', m, 0.2, j * 0.07, 0.3)); } else if (k === 'ready') { this.play('whip', 0.5, 1.1); [71, 76].forEach((m, j) => this.note('twang', m, 0.22, j * 0.09, 0.3)); } else if (k === 'back') { [67, 64].forEach((m, j) => this.note('muted', m, 0.3, j * 0.08)); } }

  // ---------- music ----------
  // Trails have a full recorded score (tools/score). It loops for ever; the last lap brings in a second layer in step with the first.
  fetchScore(id) { // files only; decoding waits until sound is allowed
    if (!id || typeof fetch === 'undefined') return null; if (this.files?.id === id) return this.files; const get = (n) => fetch(`/assets/music/${n}.m4a`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('no score for ' + n))));
    const all = Promise.all([SCORES ||= fetch('/assets/music/index.json').then((r) => r.json()), get(id), get(id + '-fury')]); all.catch(() => {}); return (this.files = { id, all });
  }
  loadScore(id) {
    if (!this.ctx || !id) return Promise.resolve(null); if (this.score?.id === id) return this.score.done;
    const f = this.fetchScore(id); if (!f) return Promise.resolve(null); const s = (this.score = { id });
    s.done = f.all.then(async ([meta, a, b]) => { const [base, fury] = await Promise.all([this.ctx.decodeAudioData(a.slice(0)), this.ctx.decodeAudioData(b.slice(0))]); Object.assign(s, { base, fury, meta: meta[id], ready: 1 }); return s; }).catch((e) => { console.warn('Score missing, playing the old tune', e.message); if (this.score === s) this.score = null; if (this.files === f) this.files = null; return null; }); return s.done;
  }
  startCue(name, from = 0) {
    const s = this.score, c = this.ctx, t = this.now() + 0.05, g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; }, bus = g(SCORE_VOL, this.duck), hot = g(name === 'final' ? 1 : 0, bus), { pad, loop } = s.meta;
    const nodes = [[s.base, bus], [s.fury, hot]].map(([b, to]) => { const n = c.createBufferSource(); n.buffer = b; n.loop = true; n.loopStart = pad; n.loopEnd = pad + loop; n.connect(to); n.start(t, pad + from); return n; }); this.cue = { id: s.id, bus, hot, nodes, t0: t - from, loop };
  }
  stopCue(fast) { const q = this.cue; if (!q) return; const t = this.now(); this.cue = null; q.bus.gain.setTargetAtTime(0, t, fast ? 0.1 : 0.35); for (const n of q.nodes) n.stop(t + 3); }
  music(name) {
    if (!this.ctx) { this.waiting = name; return; } const t = this.now(), race = name === 'race' || name === 'final'; if (name === this.songName && !(race && this.trail && this.trail !== this.playing)) return; this.playing = race ? this.trail : null;
    if (race && this.cue && this.cue.id === this.trail && this.songName !== null) { this.songName = name; this.cue.hot.gain.setTargetAtTime(name === 'final' ? 1 : 0, t, 0.25); if (name === 'final') this.play('boom', 0.7, 0.6); return; }
    if (this.cue) { if (name === null) this.held4 = { id: this.cue.id, at: (t - this.cue.t0) % this.cue.loop }; this.stopCue(name === null); } else if (name && !race) this.held4 = null;
    if (race && this.trail) {
      if (this.song) { const b = this.song.bus; b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(0, t, 0.2); setTimeout(() => b.disconnect(), 2500); this.song = null; }
      this.songName = name; const from = this.held4?.id === this.trail ? this.held4.at : 0; this.held4 = null;
      if (this.score?.id === this.trail && this.score.ready) return this.startCue(name, from);
      const id = this.trail; this.loadScore(id).then((s) => { if (this.trail !== id || (s && this.score !== s) || !['race', 'final'].includes(this.songName) || this.cue) return; if (s) return this.startCue(this.songName, from); const n = this.songName; this.songName = undefined; this.trail = null; this.music(n); }); return;
    }
    if (this.song) { const b = this.song.bus; b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(0, t, name === 'final' ? 0.05 : 0.14); setTimeout(() => b.disconnect(), 2500); this.song = null; }
    this.songName = name; const S = SONGS[name]; if (!S) return;
    const bus = this.ctx.createGain(); bus.gain.value = S.vol; bus.connect(this.duck);
    const wet = this.ctx.createGain(); wet.gain.value = 0.55; wet.connect(bus); const send = this.ctx.createGain(); send.gain.value = 0.32; wet.connect(send); const sg = this.ctx.createGain(); sg.gain.value = S.vol; send.connect(sg); sg.connect(this.verbIn);
    const twang = this.ctx.createGain(); twang.connect(wet); const d = this.ctx.createDelay(0.5), fb = this.ctx.createGain(), lfo = this.ctx.createOscillator(), depth = this.ctx.createGain(); d.delayTime.value = 45 / S.bpm / 2; fb.gain.value = 0.24; twang.connect(d); d.connect(fb); fb.connect(wet); twang.gain.value = 1.5; lfo.frequency.value = S.bpm / 15 * 0.5; depth.gain.value = 0.28; lfo.connect(depth); depth.connect(twang.gain); lfo.start(t);
    const pans = {}; for (const [k, p] of [['muted', 0.4], ['nylon', -0.3], ['shaker', 0.5], ['horn', 0.22], ['whip', -0.45], ['tom', -0.2]]) { const n = this.ctx.createStereoPanner(); n.pan.value = p; n.connect(k === 'horn' || k === 'whip' || k === 'nylon' ? wet : bus); pans[k] = n; }
    this.song = { S, parts: compile(name), bus, wet, twang, lfo, pans, part: 0, step: 0, t: t + 0.09, six: 15 / S.bpm }; this.fill();
  }
  tick() { if (this.ctx.state !== 'running') return; const now = this.now(); if (this.lastFrame > 0 && now - this.lastFrame > 0.35) { this.quiet(); this.lastFrame = -1; } this.fill(); }
  fill(until) { // queue notes a little ahead; further ahead when the tab is hidden and timers slow down
    const s = this.song; if (!s) return; const now = this.now(), ahead = until ?? now + (typeof document !== 'undefined' && document.hidden ? 1.6 : 0.28); if (until === undefined && s.t < now - 0.02) { const miss = Math.ceil((now + 0.03 - s.t) / s.six); for (let k = 0; k < miss; k++) this.advance(s); s.t += miss * s.six; }
    while (s.t < ahead) { for (const n of s.parts[s.part][s.step]) this.playNote(s, n); this.advance(s); s.t += s.six; }
  }
  advance(s) { if (++s.step >= s.parts[s.part].length) { s.step = 0; if (++s.part >= s.parts.length) s.part = s.S.loopFrom || 0; } }
  playNote(s, [inst, m, vel, len, late = 0]) {
    if (this._muted) return; const t = Math.max(this.now(), s.t + late + (INST[inst] ? rnd() * 0.004 : 0)), g = vel * MIX[inst], d = len * s.six, up = s.S.up;
    if (inst === 'whistle') return this.pucker(s, m + up, g, t, d);
    if (INST[inst]) return this.noteAt(inst, m + up, g, t, inst === 'twang' ? d * 1.15 : inst === 'bass' ? s.six * 1.7 : inst === 'horn' ? d * 0.86 : d, inst === 'twang' ? s.twang : s.pans[inst] || s.bus, inst === 'twang' ? 0.09 : 0.035);
    const b = this.ctx.createBufferSource(), n = this.ctx.createGain(), lead = inst === 'whip' ? 0.15 : 0; b.buffer = this.buf(inst); b.playbackRate.value = inst === 'toll' ? 2 ** (up / 12) : inst === 'tom' ? [1, 0.84, 1.19][s.step % 3] : 1; n.gain.value = g; b.connect(n); n.connect(inst === 'toll' ? s.wet : s.pans[inst] || s.bus); b.start(Math.max(this.now(), t - lead));
  }
  pucker(s, m, g, t, d) { // whistler: near-pure tone, scooped attack, late vibrato, a little breath
    const c = this.ctx, o = c.createOscillator(), h = c.createOscillator(), hg = c.createGain(), v = c.createOscillator(), vg = c.createGain(), a = c.createGain(), f = hz(m); o.frequency.setValueAtTime(f * 0.94, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); h.frequency.setValueAtTime(f * 1.88, t); h.frequency.exponentialRampToValueAtTime(f * 2, t + 0.06); hg.gain.value = 0.07; v.frequency.value = 5.7; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.013, t + Math.min(0.45, d)); v.connect(vg); vg.connect(o.frequency);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.045); a.gain.setValueAtTime(g, t + Math.max(0.05, d * 0.86)); a.gain.linearRampToValueAtTime(0, t + d + 0.05); o.connect(a); h.connect(hg); hg.connect(a); a.connect(s.wet); for (const n of [o, h, v]) { n.start(t); n.stop(t + d + 0.07); }
  }
}
export const _test = { BANK, SONGS, VOL, compile };
