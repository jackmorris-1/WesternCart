// Breath, crowd and the big animals.
import { TAU, clamp, noise, rnd, filt, env, hump, reed, weight, bits } from './dsp.js';

const oof = (f0, a1, a2) => (sr) => { // wind knocked clean out of somebody: a burst, a bark, then air
  const f = filt(sr), g = filt(sr), h = filt(sr), n1 = filt(sr); let p = 0;
  return (t) => { const k = Math.min(1, t / 0.24); p += (f0 * (1.12 - 0.42 * k) * (1 + 0.03 * noise())) / sr; const n = noise(), src = Math.tanh(reed(p % 1, 14, 0.8)) * env(t, 0.014, 0.075) + n * (0.16 * env(t, 0.004, 0.05) + 0.3 * hump(t - 0.06, 0.32, 0.25)); return f.run(src, a1 - 170 * k, 4).bp * 1.3 + g.run(src, a2 - 260 * k, 5).bp * 0.8 + h.run(src, 2500, 3).bp * 0.22 + n1.run(n, 1500, 0.8).bp * hump(t - 0.08, 0.32, 0.3) * 0.16; };
};
const people = (sr, n, from, over, calls) => Array.from({ length: n }, (_, i) => ({ at: from + rnd() * over, b: (i % 5 < 3 ? 135 : 235) * (0.85 + rnd() * 0.45), p: rnd(), a: 0.35 + rnd() * 0.65, d: 0.55 + rnd() * 0.9, w: rnd() * 6, f: filt(sr), g: filt(sr), call: calls[i % calls.length] }));

export const VOICES = {
  oof0: [0.42, oof(128, 620, 1080)], oof1: [0.42, oof(112, 540, 920)], oof2: [0.42, oof(172, 720, 1300)],
  huff: [0.3, (sr) => { const f = filt(sr), g = filt(sr); return (t) => { const n = noise(); return (f.run(n, 780 - 700 * t, 1.6).bp + g.run(n, 1900, 1.2).bp * 0.45) * hump(t, 0.28, 0.22) * (0.75 + 0.25 * Math.sin(TAU * 27 * t)); }; }], // a horse breathes once a stride
  snort: [0.6, (sr) => { const f = filt(sr), g = filt(sr), h = filt(sr); return (t) => { const n = noise(), fl = 0.5 + 0.5 * Math.sin(TAU * (38 - 26 * t) * t), e = hump(t, 0.5, 0.08); return Math.tanh((f.run(n, 420, 2).bp * 1.5 + g.run(n, 1250, 1.3).bp + h.run(n, 150, 1).lp * 1.3) * e * (0.3 + 0.7 * fl) * 1.6); }; }],
  bellow: [2, (sr) => { // the Raging Bull: a throat you could stable a horse in
    const f = filt(sr), g = filt(sr), h = filt(sr), l = filt(sr); let p = 0, q = 0;
    return (t) => { const k = t / 2, up = Math.sin(clamp(k * 1.5, 0, 1) * 1.9), open = Math.sin(clamp((k - 0.06) / 0.8, 0, 1) * Math.PI); p += ((58 + 44 * up - 20 * k) * (1 + 0.045 * noise())) / sr; q += (27 + 7 * k) / sr; const rough = 1 - 0.5 * open * (0.5 + 0.5 * Math.sin(TAU * q)), src = Math.tanh(1.7 * reed(p % 1, 20, 0.55) * rough) + noise() * 0.16 * open; return Math.tanh(1.5 * (f.run(src, 300 + 330 * open, 2.5).bp * 2.2 + g.run(src, 880 + 330 * open, 3.5).bp * 1.9 * open + h.run(src, 2300, 2).bp * 0.6 * open + l.run(src, 130, 0.9).lp * 0.3)) * hump(t, 2, 0.1) ** 0.6; };
  }],
  bullhoof: [0.5, (sr) => { const a = weight(sr, 47, 150, 21, 0.11, 3), b = weight(sr, 72, 150, 30, 0.07, 2.2), f = filt(sr), st = bits(16, 0.03, 0.34, 500, 2400, 0.006); return (t) => Math.tanh(1.2 * (a(t) + b(t - 0.028) * 0.6 + f.run(noise(), 420 + 1100 * Math.exp(-t * 30), 0.7).lp * env(t, 0.0015, 0.055) * 1.7)) + st(t) * 0.24; }],
  crowd: [3.2, (sr) => { // a rail full of people: yells with real vowels in them, clapping, one or two whistlers
    const V = people(sr, 24, 0, 1.3, [[640, 1090, 0.35], [520, 900, 0.2], [760, 1350, 0.45], [430, 2050, 0.3]]), f = filt(sr), g = filt(sr), h = filt(sr), W = [[0.5, 2150, 0.34], [1.15, 2600, 0.42]].map(([at, fr, d]) => ({ at, fr, d, p: 0 })); let c = 0, wide = 0;
    return (t) => { let s = 0; for (const v of V) { const u = t - v.at; if (u > 0 && u < v.d) { const x = u / v.d; v.p += (v.b * (1 + v.call[2] * Math.sin(x * 2.6) * 1.7 + 0.012 * Math.sin(TAU * 5.5 * u + v.w))) / sr; const src = ((v.p % 1) < 0.28 ? 0.9 : -0.35) + noise() * 0.15; s += (v.f.run(src, v.call[0] * (0.8 + 0.35 * Math.sin(x * 3)), 4).bp + v.g.run(src, v.call[1], 6).bp * 0.6) * hump(u, v.d, 0.14) * v.a; } }
      const up = hump(t, 3.2, 0.14); if (rnd() < 0.0045 * up) c = 0.6 + rnd() * 0.4; c *= 0.988; wide += (c - wide) * 0.5; let w = 0; for (const q of W) { const u = t - q.at; if (u > 0 && u < q.d) { q.p += (q.fr * (1 + 0.5 * Math.sin((u / q.d) * 3.1))) / sr; w += Math.sin(TAU * q.p) * hump(u, q.d, 0.2); } }
      const n = noise(); return s * 0.42 + h.run(n * wide, 1500, 1).bp * 0.9 + (f.run(n, 720, 0.7).bp + g.run(n, 1700, 0.8).bp * 0.6) * up * 0.5 * (0.88 + 0.12 * Math.sin(t * 19)) + w * 0.1; };
  }],
  ooh: [1.5, (sr) => { // everyone who saw that
    const V = people(sr, 16, 0, 0.13, [[410, 760, 0], [360, 690, 0], [470, 860, 0]]), f = filt(sr);
    return (t) => { let s = 0; for (const v of V) { const u = t - v.at; if (u > 0 && u < 1.3) { const x = u / 1.3; v.p += (v.b * (1.2 + 0.16 * Math.sin(Math.min(1, x * 3.5) * 1.57) - 0.45 * x) * (1 + 0.01 * Math.sin(TAU * 5 * u + v.w))) / sr; const src = ((v.p % 1) < 0.34 ? 0.8 : -0.41) + noise() * 0.08; s += (v.f.run(src, v.call[0], 4).bp + v.g.run(src, v.call[1], 5).bp * 0.4) * hump(u, 1.3, 0.12) * v.a; } } return s * 0.4 + f.run(noise(), 620, 0.9).bp * hump(t, 1.4, 0.15) * 0.3; };
  }],
};
export const VOICE_VOL = { oof: 0.4, huff: 0.11, snort: 0.36, bellow: 0.6, bullhoof: 0.36, crowd: 0.42, ooh: 0.3 };
