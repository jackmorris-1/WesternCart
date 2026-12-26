// The band. Three families:
//   PLUCK  one-shots, rendered once per pitch and reused (guitars, banjo, bass, piano, bells, bones)
//   PAD    notes with a length (string section, choir, organ, brass section, accordion)
//   LEAD   whole phrases rendered in one breath, so notes slide, scoop and swell into each other
// plus DRUMS. Everything returns a mono Float32Array at a matched loudness.
import { TAU, clamp, lerp, hz, rng, hiss, SVF, Bq, shape, body, fades, peak, level, modal, burst, add, table, read } from './dsp.js';

// ---------- strings that ring ----------
// Karplus-Strong with an all-pass tuned loop, a pick position and a loss filter. damp = seconds to fall 60 dB.
function string(sr, f, dur, { bright = 0.7, damp = 2, pick = 0.15, loss = 0.4, grit = 0.35, seed = 1 }) {
  const n = Math.floor(sr * dur), o = new Float32Array(n), P = sr / f - loss, N = Math.max(4, Math.floor(P - 0.2)), fr = P - N, c = (1 - fr) / (1 + fr), L = new Float32Array(N), R = hiss(seed * 7919 + 13);
  const p = Math.max(1, Math.floor(N * pick)), lp = new SVF(sr), cut = 500 + bright * 8500; L[0] = 1.6; L[p] -= 1.6; for (let i = 0; i < N; i++) L[i] += R() * grit;
  for (let r = 0; r < 2; r++) for (let i = 0; i < N; i++) { const y = lp.run(L[i], cut, 0.7).lp; if (r) L[i] = y; }
  let m = 0; for (let i = 0; i < N; i++) m += L[i]; m /= N; for (let i = 0; i < N; i++) L[i] -= m;
  const g = 10 ** (-3 / (f * damp)), a = g * (1 - loss), b = g * loss; let j = 0, z = 0, ax = 0, ay = 0;
  for (let i = 0; i < n; i++) { const x = L[j]; o[i] = x; const s = a * x + b * z; z = x; const y = c * s + ax - c * ay; ax = s; ay = y; L[j] = y; if (++j === N) j = 0; }
  return o;
}
const pluck = (o) => (sr, m, s) => { // o: options for string() plus body, eq, drive, double (two strings slightly apart)
  const f = hz(m), dur = o.dur, low = clamp((76 - m) / 36, 0, 1), damp = o.damp * lerp(0.55, 1.25, low); let b = string(sr, f * (1 + (s % 3 - 1) * 0.0004), dur, { ...o, damp, seed: s * 31 + m });
  if (o.double) add(b, string(sr, f * o.double, dur, { ...o, damp, seed: s * 31 + m + 500 }), 0.85, Math.floor(sr * 0.004));
  if (o.knock) add(b, burst(sr, 0.03, m * 3 + s, (t) => [o.knock[0], 1.2, Math.exp(-t / 0.005) * o.knock[1]]));
  if (o.body) body(b, sr, o.dry ?? 0.7, o.body); shape(b, sr, ['hp', o.hp || 70, 0.7], ...(o.eq || []));
  if (o.drive) { peak(b); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * o.drive); }
  if (o.after) shape(b, sr, ...o.after); if (o.mute) for (let i = 0; i < b.length; i++) b[i] *= Math.exp(-i / sr / o.mute);
  return level(fades(b, sr, 0.0006, 0.05), sr);
};
const guitarBody = [[104, 3, 0.7], [205, 4, 0.8], [395, 4, 0.5], [1150, 2, 0.35], [2700, 1.2, 0.4]];
const struck = (dur, list, hit, eq = []) => (sr, m, s) => { const f = hz(m), R = rng(s * 17 + m), b = modal(sr, dur, list(f, m).map(([r, a, d]) => [r, a * (0.92 + R() * 0.16), d]), R); if (hit) add(b, burst(sr, 0.04, s * 5 + m, (t) => [hit[0], hit[2] || 0.9, Math.exp(-t / hit[1]) * hit[3]])); shape(b, sr, ...eq); return level(fades(b, sr, 0.0005, 0.06), sr); };

export const PLUCK = {
  twang: pluck({ dur: 2.4, bright: 0.95, damp: 3.4, pick: 0.09, loss: 0.24, grit: 0.25, eq: [['pk', 2600, 0.9, 5], ['pk', 420, 1, -3]], drive: 1.5, after: [['lp', 6800, 0.7]] }), // single-coil, right by the bridge
  bari: pluck({ dur: 2.2, bright: 0.8, damp: 4, pick: 0.11, loss: 0.3, grit: 0.25, hp: 45, eq: [['pk', 1900, 0.8, 4]], drive: 1.9, after: [['lp', 5200, 0.7]] }),
  surf: pluck({ dur: 0.9, bright: 1, damp: 1.6, pick: 0.07, loss: 0.2, grit: 0.4, eq: [['pk', 3000, 0.8, 6]], drive: 2.2, after: [['lp', 7500, 0.7]] }),
  fuzz: pluck({ dur: 2.2, bright: 0.8, damp: 6, pick: 0.14, loss: 0.3, grit: 0.3, hp: 40, eq: [['pk', 700, 0.8, 4]], drive: 14, after: [['hp', 75, 0.7], ['pk', 110, 1, 4], ['pk', 2400, 1, 3], ['lp', 4200, 0.8], ['lp', 5200, 0.7]] }),
  steel: pluck({ dur: 1.7, bright: 0.95, damp: 2.6, pick: 0.17, loss: 0.3, grit: 0.45, body: guitarBody, eq: [['hs', 3800, 0.7, 3]] }),
  chuck: pluck({ dur: 0.2, bright: 0.85, damp: 0.5, pick: 0.17, loss: 0.4, grit: 0.7, body: guitarBody, mute: 0.05 }),
  nylon: pluck({ dur: 1.7, bright: 0.42, damp: 2, pick: 0.24, loss: 0.42, grit: 0.2, body: guitarBody }),
  dobro: pluck({ dur: 1.9, bright: 1, damp: 2.6, pick: 0.1, loss: 0.24, grit: 0.3, body: [[240, 5, 1], [510, 5, 1.1], [1020, 4, 1.2], [2350, 3, 1.1]], dry: 0.35, drive: 1.3 }),
  banjo: pluck({ dur: 0.75, bright: 1, damp: 0.8, pick: 0.08, loss: 0.3, grit: 0.3, body: [[330, 3, 0.9], [640, 3, 1.1], [1250, 2.5, 0.9], [3100, 1.5, 0.8]], dry: 0.45, hp: 180, knock: [1500, 0.5] }),
  mando: pluck({ dur: 0.8, bright: 1, damp: 1, pick: 0.12, loss: 0.28, grit: 0.4, double: 1.0035, body: [[290, 3, 0.8], [620, 3, 0.6], [2600, 1.4, 0.7]], hp: 170 }),
  dulcimer: pluck({ dur: 1.7, bright: 0.9, damp: 2.4, pick: 0.2, loss: 0.3, grit: 0.15, double: 1.0028, body: [[230, 3, 0.6], [900, 2, 0.5], [3000, 1.4, 0.7]], hp: 110, knock: [2600, 0.35] }),
  upright: pluck({ dur: 1.1, bright: 0.24, damp: 2, pick: 0.28, loss: 0.5, grit: 0.12, body: [[82, 2.5, 1.2], [165, 3, 0.7], [700, 1.5, 0.5]], hp: 34, knock: [900, 0.35], drive: 1.2 }),
  ebass: pluck({ dur: 1.4, bright: 0.45, damp: 3.4, pick: 0.13, loss: 0.42, grit: 0.12, hp: 32, eq: [['pk', 900, 1, 4]], drive: 2.1, after: [['lp', 3600, 0.7]] }),
  piano: (sr, m, s) => { // upright with tacks in the hammers, three strings that have not been tuned since spring
    const f = hz(m), B = 0.00018 * 2 ** ((m - 48) / 14), R = rng(m * 7 + s), det = [0.9985 - R() * 0.0012, 1, 1.0022 + R() * 0.0012], list = [];
    for (const d of det) for (let k = 1; k <= Math.min(14, Math.floor(9000 / f)); k++) list.push([f * d * k * Math.sqrt(1 + B * k * k), (Math.abs(Math.sin(Math.PI * k / 8.3)) + 0.12) / k ** 0.75, 0.9 * 2 ** (-(m - 60) / 18) / (1 + 0.28 * k)]);
    const b = modal(sr, 1.5, list, R); add(b, burst(sr, 0.03, m + s, (t) => [3400, 0.8, Math.exp(-t / 0.004) * 3.2])); return level(fades(shape(b, sr, ['pk', 1700, 0.8, 4], ['hp', 60, 0.7]), sr, 0.0007, 0.06), sr);
  },
  box: struck(2.2, (f) => [[f, 1, 0.7], [f * 2.0, 0.22, 0.4], [f * 3.01, 0.3, 0.22], [f * 6.27, 0.22, 0.09], [f * 10.4, 0.1, 0.04]], [5200, 0.003, 1, 0.5]), // music box comb
  bones: struck(0.35, (f) => [[f, 1, 0.055], [f * 3.02, 0.5, 0.026], [f * 6.1, 0.3, 0.012], [f * 9.3, 0.2, 0.007]], [2600, 0.004, 1.2, 1.2]), // xylophone, dry
  tubular: struck(3.4, (f) => [[f * 0.5, 0.25, 1.6], [f, 0.8, 1.7], [f * 1.5, 0.35, 1.1], [f * 2, 1, 1.1], [f * 2.67, 0.5, 0.7], [f * 3.44, 0.35, 0.5], [f * 4.3, 0.25, 0.3], [f * 6.6, 0.12, 0.12]], [2500, 0.006, 0.8, 0.5]),
  jaw: (sr, m, s) => { const f = hz(m), n = Math.floor(sr * 0.55), o = new Float32Array(n), T = table('jaw', (k) => 1 / k ** 0.35, f, sr), v = new SVF(sr), w = new SVF(sr), up = s % 2; let p = 0; for (let i = 0; i < n; i++) { const t = i / sr, x = read(T, (p += f / sr)), k = Math.min(1, t / 0.28), fr = up ? 700 + 1500 * k : 2300 - 1500 * k; o[i] = (v.run(x, fr, 9).bp * 2 + w.run(x, fr * 2.1, 8).bp * 0.6 + x * 0.12) * Math.exp(-t / 0.2); } return level(fades(o, sr, 0.001, 0.05), sr); },
  timp: (sr, m, s) => { const f = hz(m), b = modal(sr, 1.6, [[f, 1, 0.5], [f * 1.5, 0.6, 0.38], [f * 1.99, 0.4, 0.28], [f * 2.44, 0.25, 0.2], [f * 0.63, 0.4, 0.09]], rng(s + m)); add(b, burst(sr, 0.08, s, (t) => [420, 0.7, Math.exp(-t / 0.014) * 1.2, 'lp'])); return level(fades(b, sr, 0.001, 0.1), sr); },
};

// ---------- notes with a length ----------
const VOWEL = { ah: [[700, 6, 1], [1120, 8, 0.62], [2650, 9, 0.28], [3400, 9, 0.16]], oo: [[330, 5, 1], [780, 8, 0.3], [2400, 9, 0.05]] };
function section(sr, m, d, s, { voices, spread, a, r, tab, amp, vib = 0.12, after, body: bd, dry, swell = 0, air = 0, drop = 0 }) {
  const f = hz(m), n = Math.floor(sr * (d + r)), o = new Float32Array(n), T = table(tab, amp, f, sr), R = rng(s * 101 + m), N = hiss(s + m * 3 + 1);
  for (let v = 0; v < voices; v++) { let p = R(); const det = 2 ** ((voices > 1 ? (v / (voices - 1) - 0.5) * spread + R.n() * spread * 0.2 : 0) / 12), w = 4.8 + R() * 1.3, ph = R() * TAU, late = R() * 0.02, base = f * det / sr; let inc = base; for (let i = 0; i < n; i++) { if ((i & 31) === 0) { const t = i / sr; inc = base * (1 + 0.0577 * (vib * Math.sin(TAU * w * t + ph) * clamp(t * 3 - 0.4, 0, 1) - drop * Math.exp(-(t + late) / 0.035))); } p += inc; if (p >= 1) p -= 1; o[i] += read(T, p); } }
  if (air) for (let i = 0; i < n; i++) o[i] += N() * air * voices; if (bd) body(o, sr, dry ?? 0.3, bd); if (after) shape(o, sr, ...after);
  const A = a * sr, D = d * sr, rel = r * sr; for (let i = 0; i < n; i++) o[i] *= (i < A ? Math.sin(i / A * 1.5708) : 1) * (i > D ? Math.max(0, 1 - (i - D) / rel) ** 1.6 : 1) * (1 + swell * (Math.min(1, i / D) - 0.5)); return level(o, sr);
}
const violin = [[285, 5, 0.9], [470, 5, 0.8], [980, 3, 0.55], [2700, 1.6, 0.8]];
export const PAD = {
  strings: (sr, m, d, s) => section(sr, m, d, s, { voices: 4, spread: 0.24, a: Math.min(0.16, d * 0.35), r: 0.28, tab: 'saw', amp: (k) => 1 / k, body: violin, dry: 0.55, after: [['lp', 6500, 0.6], ['hp', 90, 0.7]], swell: 0.25, air: 0.02 }),
  spicc: (sr, m, d, s) => { const b = section(sr, m, 0.1, s, { voices: 3, spread: 0.16, a: 0.006, r: 0.14, tab: 'saw', amp: (k) => 1 / k, body: violin, dry: 0.5, vib: 0, air: 0.12, after: [['lp', 6800, 0.7], ['hp', 80, 0.7]] }); return b; },
  choir: (sr, m, d, s) => section(sr, m, d, s, { voices: 5, spread: 0.3, a: Math.min(0.22, d * 0.4), r: 0.4, tab: 'glot', amp: (k) => 1 / k ** 1.15, body: VOWEL.ah, dry: 0.06, vib: 0.2, air: 0.05, swell: 0.2 }),
  oohs: (sr, m, d, s) => section(sr, m, d, s, { voices: 5, spread: 0.26, a: Math.min(0.3, d * 0.4), r: 0.45, tab: 'glot', amp: (k) => 1 / k ** 1.15, body: VOWEL.oo, dry: 0.05, vib: 0.18, air: 0.04 }),
  organ: (sr, m, d, s) => section(sr, m, d, s, { voices: 2, spread: 0.08, a: 0.025, r: 0.07, tab: 'pump', amp: (k) => [1, 0.8, 0.5, 0.6, 0.2, 0.32, 0.1, 0.3, 0.06, 0.1, 0.04, 0.12][k - 1] || 0, vib: 0.05, air: 0.03, after: [['pk', 900, 1, 3], ['lp', 5200, 0.7]] }),
  squeeze: (sr, m, d, s) => section(sr, m, d, s, { voices: 3, spread: 0.26, a: 0.02, r: 0.06, tab: 'reed', amp: (k) => 1 / k ** 0.8 * (k % 2 ? 1 : 0.7), vib: 0, air: 0.02, after: [['pk', 1300, 1, 4], ['hp', 160, 0.7], ['lp', 6000, 0.7]] }),
  brass: (sr, m, d, s) => { const b = section(sr, m, d, s, { voices: 3, spread: 0.13, a: 0.022, r: 0.09, tab: 'brs', amp: (k) => 1 / k ** 0.75, vib: 0.05, drop: 1.1, air: 0.015 }), n = b.length, f = new SVF(sr), f0 = hz(m); for (let i = 0; i < n; i++) { const t = i / sr; b[i] = f.run(b[i], Math.min(9000, f0 * 2 + 3600 * Math.min(1, t / 0.03) * (0.45 + 0.55 * Math.exp(-t / 0.14))), 0.9).lp; } return level(b, sr); },
  gang: (sr, m, d, s) => { // a barroom of men shouting "hey"
    const n = Math.floor(sr * 0.42), o = new Float32Array(n), R = rng(s * 13 + 5); for (let v = 0; v < 7; v++) { const f = 150 + R() * 120, T = table('shout', (k) => 1 / k ** 0.6, f, sr), at = R() * 0.02, a = new SVF(sr), b = new SVF(sr), N = hiss(v * 77 + s + 1), q = 0.92 + R() * 0.18; let p = R(); for (let i = Math.floor(at * sr); i < n; i++) { const t = i / sr - at, k = Math.min(1, t / 0.2); p += f * (1.25 - 0.4 * k) / sr; const x = read(T, p) + N() * 0.35; o[i] += (a.run(x, (620 - 230 * k) * q, 5).bp + b.run(x, (1750 + 350 * k) * q, 7).bp * 0.6) * Math.min(1, t / 0.015) * Math.exp(-Math.max(0, t - 0.1) / 0.075); } } return level(fades(o, sr, 0.001, 0.03), sr); },
};

// ---------- phrases ----------
// notes: [{ t, d, m, v, s }] in seconds from the start of the phrase, in order, one at a time. s = slide into it.
const TONE = {
  whistle: { glide: 0.045, a: 0.05, r: 0.07, vib: 0.28, rate: 5.6, wait: 0.16, scoop: 0.9, dip: 0.35 },
  flute: { glide: 0.03, a: 0.07, r: 0.12, vib: 0.22, rate: 4.8, wait: 0.25, scoop: 0.5, dip: 0.45 },
  fiddle: { glide: 0.028, a: 0.035, r: 0.09, vib: 0.2, rate: 5.8, wait: 0.12, scoop: 0.35, dip: 0.55 },
  harp: { glide: 0.03, a: 0.03, r: 0.06, vib: 0.06, rate: 5.2, wait: 0.15, scoop: 0.8, dip: 0.5 }, // harmonica
  musette: { glide: 0.004, a: 0.02, r: 0.05, vib: 0, rate: 5, wait: 0, scoop: 0, dip: 0.6 }, // accordion
  trumpet: { glide: 0.02, a: 0.028, r: 0.07, vib: 0.2, rate: 5.4, wait: 0.14, scoop: 0.5, dip: 0.6 },
  horn: { glide: 0.035, a: 0.06, r: 0.13, vib: 0.05, rate: 4.8, wait: 0.3, scoop: 0.4, dip: 0.5 },
  ghost: { glide: 0.09, a: 0.09, r: 0.2, vib: 0.42, rate: 6, wait: 0.08, scoop: 1.6, dip: 0.12 }, // bowed saw
  slide: { glide: 0.06, a: 0.002, r: 0.12, vib: 0.32, rate: 5.4, wait: 0.12, scoop: 1.2, dip: 0 },
  lead: { glide: 0.035, a: 0.002, r: 0.1, vib: 0.26, rate: 5.6, wait: 0.2, scoop: 0.6, dip: 0 }, // overdriven guitar
};
const HARM = { fiddle: (k) => 1 / k ** 0.95, harp: (k) => [0.8, 1, 0.8, 0.75, 0.6, 0.5, 0.45, 0.35, 0.3, 0.25, 0.18, 0.14, 0.1][k - 1] || 0, musette: (k) => 1 / k ** 0.75 * (k % 2 ? 1 : 0.75), trumpet: (k) => 1 / k ** 0.55, horn: (k) => 1 / k ** 1.05, ghost: (k) => [1, 0.12, 0.09, 0.03][k - 1] || 0 };
export function phrase(kind, sr, notes, seed = 1) {
  const T = TONE[kind], R = rng(seed * 997 + 3), last = notes[notes.length - 1], tail = T.r + 0.05, n = Math.floor(sr * (last.t + last.d + tail)), out = new Float32Array(n), S = 64, C = Math.ceil(n / S) + 2, F = new Float32Array(C), A = new Float32Array(C), X = new Float32Array(C);
  // Control curves: pitch, loudness, and how hard the bow or breath is biting.
  let k = 0, cur = notes[0].m - (notes[0].s ? 2 : T.scoop), amp = 0, drift = 0, since = 0; const dt = S / sr;
  for (let c = 0; c < C; c++) {
    const t = c * dt; while (k < notes.length - 1 && t >= notes[k + 1].t - 0.004) { k++; since = 0; const N = notes[k], gap = N.t - (notes[k - 1].t + notes[k - 1].d); if (gap > 0.05) cur = N.m - (N.s ? 2 : T.scoop); }
    const N = notes[k], u = t - N.t, left = N.t + N.d - t, sl = N.s ? 3 : 1; cur += (N.m - cur) * (1 - Math.exp(-dt / (T.glide * sl * 0.6))); drift += R.n() * 0.012 - drift * 0.02;
    const deep = T.vib * clamp((u - T.wait) * 4, 0, 1) * (0.7 + 0.5 * N.v); F[c] = cur + drift + deep * Math.sin(TAU * T.rate * (t + 0.02 * Math.sin(t * 2.3)));
    const next = notes[k + 1], tied = next && next.t - (N.t + N.d) < 0.03; let want = u < 0 ? 0 : N.v * (0.86 + 0.2 * Math.sin(Math.PI * clamp(u / Math.max(0.3, N.d), 0, 1)));
    if (left < 0) want = 0; else if (tied && left < 0.03) want *= 1 - T.dip * (next.s ? 0.2 : 1); amp += (want - amp) * (1 - Math.exp(-dt / (want > amp ? T.a : left < 0 ? T.r : 0.02) * 1.8)); A[c] = amp; X[c] = Math.exp(-Math.max(0, u) / 0.035) * (u >= 0 ? 1 : 0); since += dt;
  }
  if (kind === 'slide' || kind === 'lead') return bottleneck(kind, sr, notes, out, F, A, S, seed);
  const mid = hz(notes.reduce((a, x) => Math.max(a, x.m), 0)), H = HARM[kind] && table(kind, HARM[kind], mid * 1.06, sr), N = hiss(seed * 31 + 7), v1 = new SVF(sr), v2 = new SVF(sr); let p = R(), p2 = R(), p3 = R();
  for (let i = 0; i < n; i++) {
    const c = i / S | 0, q = (i - c * S) / S, f = hzFast(F[c] + (F[c + 1] - F[c]) * q), a = A[c] + (A[c + 1] - A[c]) * q, x = X[c], inc = f / sr; p += inc; if (p >= 1) p -= 1; let y;
    if (kind === 'whistle') { const s = TAU * p, no = N(); y = Math.sin(s) + 0.055 * Math.sin(2 * s) + 0.02 * Math.sin(3 * s) + v1.run(no, f, 14).bp * 0.5 * (0.35 + x) + v2.run(no, 3800, 0.6).bp * 0.028 * (1 + 3 * x); }
    else if (kind === 'flute') { const s = TAU * p, no = N(); y = Math.sin(s) + (0.16 + 0.22 * a) * Math.sin(2 * s) + 0.1 * Math.sin(3 * s) + v1.run(no, f * 2, 3).bp * (0.24 + 0.9 * x) + v2.run(no, 2600, 0.7).bp * 0.06; y *= 1 + 0.1 * Math.sin(TAU * 4.8 * i / sr); }
    else if (kind === 'fiddle') y = read(H, p) * (1 - 0.25 * x) + N() * (0.05 + 0.4 * x) * (p < 0.35 ? 1 : 0.25);
    else if (kind === 'harp') { p2 += inc * 1.003; if (p2 >= 1) p2 -= 1; const w = 0.5 + 0.5 * Math.sin(TAU * 5.1 * i / sr); y = v1.run((read(H, p) + read(H, p2) * 0.6) * (0.82 + 0.18 * w) + N() * (0.04 + 0.2 * x), 1500 + 2600 * a * (0.55 + 0.45 * w), 0.9).lp; }
    else if (kind === 'musette') { p2 += inc * 1.0062; if (p2 >= 1) p2 -= 1; p3 += inc * 0.4972; if (p3 >= 1) p3 -= 1; y = read(H, p) + read(H, p2) * 0.85 + read(H, p3) * 0.4 + N() * 0.02; }
    else if (kind === 'ghost') y = read(H, p) + N() * 0.012;
    else { const top = kind === 'trumpet' ? f * (1.6 + 8.5 * a) : f * (1.3 + 3.6 * a); y = v1.run(read(H, p) + N() * 0.05 * x, Math.min(11000, top * (1 + 0.5 * x)), 0.8).lp; }
    out[i] = y * a;
  }
  if (kind === 'fiddle') { body(out, sr, 0.5, violin); shape(out, sr, ['hp', 170, 0.7], ['lp', 7200, 0.6]); } else if (kind === 'harp') shape(out, sr, ['hp', 220, 0.7], ['pk', 1900, 1, 4]); else if (kind === 'musette') shape(out, sr, ['hp', 180, 0.7], ['pk', 1500, 0.9, 3], ['lp', 5800, 0.7]); else if (kind === 'trumpet') shape(out, sr, ['pk', 1300, 1, 3], ['pk', 2700, 1, 3], ['hp', 180, 0.7]); else if (kind === 'horn') shape(out, sr, ['pk', 480, 1, 4], ['hp', 70, 0.7]);
  return lift(out, sr, notes);
}
const hzFast = (m) => 440 * Math.exp((m - 69) * 0.05776226504666);
// Scale so the notes' own velocities survive: level by typical loudness, not the single loudest moment.
function lift(b, sr, notes) { let s = 0, w = 0; for (const x of notes) { const a = Math.floor((x.t + 0.03) * sr), e = Math.min(b.length, Math.floor((x.t + x.d * 0.8) * sr)); for (let i = a; i < e; i += 3) { s += b[i] * b[i]; w += x.v * x.v; } } const g = 0.2 / Math.sqrt(s / Math.max(1, w) + 1e-12); let p = 0; for (let i = 0; i < b.length; i++) { b[i] *= g; p = Math.max(p, Math.abs(b[i])); } if (p > 1.6) for (let i = 0; i < b.length; i++) b[i] *= 1.6 / p; return fades(b, sr, 0.002, 0.03); }
// A string whose length really changes while it rings: bottleneck slide, or a bent and overdriven lead.
function bottleneck(kind, sr, notes, out, F, A, S, seed) {
  const n = out.length, Z = 4096, L = new Float32Array(Z), N = hiss(seed * 17 + 5), dirty = kind === 'lead', loss = dirty ? 0.3 : 0.26; let w = 0, z = 0, k = 0, ex = 0, exf = 0; const f0 = new SVF(sr);
  for (let i = 0; i < n; i++) {
    const c = i / S | 0, q = (i - c * S) / S, f = hzFast(F[c] + (F[c + 1] - F[c]) * q), t = i / sr, D = sr / f - loss - 0.2; while (k < notes.length && t >= notes[k].t) { if (!(notes[k].s && k && notes[k].t - notes[k - 1].t - notes[k - 1].d < 0.03)) { ex = Math.floor(sr / f); exf = notes[k].v; } k++; }
    const r = w - D, r0 = Math.floor(r), fr = r - r0, a = L[(r0 + Z) & (Z - 1)], b = L[(r0 + 1 + Z) & (Z - 1)], y = a + (b - a) * fr, g = Math.exp(-6.9 / (f * (dirty ? 7 : 3.4))); let x = g * ((1 - loss) * y + loss * z); z = y; if (ex > 0) { ex--; x += N() * exf * 0.7; }
    L[w & (Z - 1)] = x; w = (w + 1) & (Z - 1); out[i] = f0.run(y, dirty ? 5200 : 6200, 0.7).lp;
  }
  if (dirty) { shape(out, sr, ['hp', 120, 0.7], ['pk', 900, 0.8, 5]); peak(out); for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * 9); shape(out, sr, ['pk', 2300, 1, 3], ['lp', 4600, 0.8]); } else body(out, sr, 0.5, [[240, 4, 0.7], [520, 4, 0.8], [1100, 3, 0.9], [2500, 2, 0.8]]);
  for (let i = 0; i < n; i++) { const c = i / S | 0, q = (i - c * S) / S; out[i] *= Math.min(1.2, (A[c] + (A[c + 1] - A[c]) * q) * 1.1); } return lift(out, sr, notes);
}

// ---------- drums and things to hit ----------
const thud = (sr, dur, f0, f1, fall, dec, drive = 1) => { const n = Math.floor(sr * dur), o = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += (f0 + f1 * Math.exp(-t / fall)) / sr; o[i] = Math.tanh(drive * Math.sin(TAU * p) * Math.exp(-t / dec)); } return o; };
const metal = (sr, dur, f, dec, seed) => { const n = Math.floor(sr * dur), o = new Float32Array(n), r = [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523], p = r.map((x, i) => (seed * 0.37 + i * 0.21) % 1), N = hiss(seed + 3); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 6; k++) { p[k] += f * r[k] / sr; if (p[k] >= 1) p[k] -= 1; s += p[k] < 0.5 ? 1 : -1; } o[i] = (s / 6 + N() * 0.6) * Math.exp(-i / sr / dec); } return o; };
const D = (fn, to = 1) => (sr, s) => peak(fades(fn(sr, s, rng(s * 71 + 9)), sr, 0.0004, 0.012), to);
export const DRUMS = {
  kick: D((sr, s) => { const b = thud(sr, 0.34, 48, 130, 0.022, 0.1, 1.7); return add(b, burst(sr, 0.02, s, (t) => [3000, 0.8, Math.exp(-t / 0.003) * 0.7])); }),
  boomer: D((sr, s) => { const b = thud(sr, 0.9, 43, 75, 0.04, 0.24, 1.4); add(b, modal(sr, 0.5, [[96, 0.4, 0.12], [151, 0.25, 0.08]])); return add(b, burst(sr, 0.1, s, (t) => [650, 0.7, Math.exp(-t / 0.016) * 0.9, 'lp'])); }), // wide concert bass drum
  taiko: D((sr, s) => { const b = thud(sr, 0.8, 68, 60, 0.03, 0.17, 1.5); add(b, modal(sr, 0.5, [[112, 0.5, 0.12], [176, 0.35, 0.09], [251, 0.2, 0.06]])); return add(b, burst(sr, 0.09, s, (t) => [1300, 0.6, Math.exp(-t / 0.012) * 1.1, 'lp'])); }),
  snare: D((sr, s, R) => { const b = modal(sr, 0.3, [[184 + R() * 4, 0.8, 0.055], [330, 0.45, 0.035], [476, 0.2, 0.02]], R); add(b, burst(sr, 0.3, s + 9, (t) => [1700, 0.6, (Math.exp(-t / 0.012) * 0.9 + Math.exp(-t / 0.075) * 0.55) * Math.min(1, t / 0.0008), 'hp'])); return b; }),
  soft: D((sr, s) => add(modal(sr, 0.14, [[205, 0.5, 0.025]]), burst(sr, 0.14, s + 21, (t) => [2600, 0.7, Math.exp(-t / 0.028)]))),
  brush: D((sr, s) => burst(sr, 0.2, s + 5, (t) => [3600, 0.6, Math.min(1, t / 0.012) * Math.exp(-t / 0.045)])),
  rim: D((sr, s, R) => add(modal(sr, 0.12, [[430, 0.6, 0.012], [1720, 1, 0.011], [2650, 0.5, 0.007]], R), burst(sr, 0.02, s, (t) => [4200, 0.8, Math.exp(-t / 0.002)]))),
  hat: D((sr, s) => shape(metal(sr, 0.09, 520, 0.022, s), sr, ['hp', 7000, 0.8], ['hp', 6000, 0.7])),
  open: D((sr, s) => shape(metal(sr, 0.42, 520, 0.13, s), sr, ['hp', 6400, 0.8], ['hp', 5000, 0.7])),
  ride: D((sr, s, R) => add(shape(metal(sr, 0.9, 410, 0.28, s), sr, ['hp', 5200, 0.8]), modal(sr, 0.9, [[3240, 0.16, 0.24], [4710, 0.1, 0.2], [5870, 0.08, 0.14]], R))),
  crash: D((sr, s) => { const b = shape(metal(sr, 2.2, 470, 0.62, s), sr, ['hp', 3000, 0.7]); return add(b, burst(sr, 1.6, s + 2, (t) => [6200, 0.5, Math.exp(-t / 0.4) * 0.5])); }),
  tom: D((sr, s) => add(thud(sr, 0.5, 118, 70, 0.03, 0.13, 1.3), burst(sr, 0.05, s, (t) => [1500, 0.7, Math.exp(-t / 0.008) * 0.5]))),
  floor: D((sr, s) => add(thud(sr, 0.6, 74, 50, 0.035, 0.18, 1.4), burst(sr, 0.05, s, (t) => [1100, 0.7, Math.exp(-t / 0.01) * 0.5]))),
  clap: D((sr, s, R) => { const n = Math.floor(sr * 0.26), b = new Float32Array(n); for (let k = 0; k < 9; k++) { const at = Math.floor(R() * 0.022 * sr), f = 950 + R() * 1100; add(b, burst(sr, 0.12, s * 40 + k, (t) => [f, 1.5, Math.exp(-t / 0.009) * (0.5 + 0.5 * (k % 3))]), 1, at); } return add(b, burst(sr, 0.24, s + 77, (t) => [1500, 0.8, Math.exp(-t / 0.05) * 0.22])); }),
  stomp: D((sr, s, R) => { const n = Math.floor(sr * 0.4), b = new Float32Array(n); for (let k = 0; k < 4; k++) add(b, thud(sr, 0.35, 56 + R() * 22, 70, 0.018, 0.06 + R() * 0.03, 1.2), 0.7, Math.floor(R() * 0.018 * sr)); add(b, modal(sr, 0.3, [[142, 0.5, 0.05], [263, 0.4, 0.03], [441, 0.2, 0.02]], R)); return add(b, burst(sr, 0.12, s, (t) => [900, 0.7, Math.exp(-t / 0.02) * 0.6])); }), // boots on floorboards
  tamb: D((sr, s, R) => { const n = Math.floor(sr * 0.22), b = new Float32Array(n); for (let k = 0; k < 5; k++) add(b, modal(sr, 0.18, [[5200 + R() * 2400, 0.5, 0.035], [7900 + R() * 2500, 0.4, 0.028], [10400 + R() * 1500, 0.25, 0.02]], R), 0.6, Math.floor(R() * 0.02 * sr)); return add(b, burst(sr, 0.12, s, (t) => [8200, 0.8, Math.exp(-t / 0.018) * 0.5])); }),
  shaker: D((sr, s) => burst(sr, 0.1, s, (t) => [6700, 0.9, Math.sin(Math.PI * Math.min(1, t / 0.085)) ** 1.5])),
  sleigh: D((sr, s, R) => { const n = Math.floor(sr * 0.34), b = new Float32Array(n); for (let k = 0; k < 9; k++) { const f = 4100 + R() * 3600; add(b, modal(sr, 0.3, [[f, 0.5, 0.06], [f * 1.47, 0.3, 0.04]], R), 0.5, Math.floor(R() * 0.03 * sr)); } return b; }),
  scrape: D((sr, s) => { const f = 46 + (s % 3) * 8; return burst(sr, 0.17, s, (t) => [3000 + 1400 * t / 0.17, 1.4, Math.exp(-((t * f) % 1) * 5) * Math.sin(Math.PI * Math.min(1, t / 0.16))]); }), // washboard
  rattler: D((sr, s) => burst(sr, 0.62, s, (t) => { const r = (t * 44) % 1; return [6100, 1.3, Math.exp(-r * 5) * Math.min(1, t / 0.05) * Math.exp(-t / 0.26)]; })),
  anvil: D((sr, s, R) => add(modal(sr, 1, [[1180, 0.7, 0.16], [2890, 1, 0.2], [4320, 0.6, 0.13], [5710, 0.4, 0.08], [7400, 0.2, 0.05]], R), burst(sr, 0.02, s, (t) => [5000, 0.7, Math.exp(-t / 0.002) * 2]))),
  pick: D((sr, s, R) => { const b = modal(sr, 0.4, [[1960, 0.8, 0.05], [3340, 0.6, 0.04], [5230, 0.3, 0.02]], R); return add(b, burst(sr, 0.3, s, (t) => [2100, 0.7, Math.exp(-t / 0.01) + (t > 0.05 ? 0.14 * Math.exp(-(t - 0.05) / 0.06) : 0)])); }), // pickaxe on rock
  axe: D((sr, s, R) => { const b = modal(sr, 0.3, [[210, 0.9, 0.035], [415, 0.8, 0.028], [760, 0.6, 0.018], [1480, 0.3, 0.01]], R); return add(b, burst(sr, 0.1, s, (t) => [2400, 0.7, Math.exp(-t / 0.007) * 1.1])); }), // axe in a pine
  wood: D((sr, s, R) => modal(sr, 0.16, [[830, 1, 0.022], [1390, 0.5, 0.014], [2480, 0.25, 0.008]], R)),
  spoon: D((sr, s, R) => { const b = modal(sr, 0.12, [[2150, 0.8, 0.012], [3480, 0.6, 0.009], [5200, 0.35, 0.006]], R); return add(b, modal(sr, 0.1, [[2300, 0.7, 0.01], [3700, 0.5, 0.008]], R), 0.7, Math.floor(sr * 0.012)); }),
  chain: D((sr, s, R) => { const n = Math.floor(sr * 0.45), b = new Float32Array(n); for (let k = 0; k < 14; k++) { const f = 2400 + R() * 4200; add(b, modal(sr, 0.12, [[f, 0.5, 0.02], [f * 1.6, 0.3, 0.012]], R), 0.3 + R() * 0.7, Math.floor(R() ** 0.7 * 0.3 * sr)); } return b; }),
  chug: D((sr, s) => add(burst(sr, 0.16, s, (t) => [820 + 900 * Math.exp(-t / 0.03), 0.8, Math.min(1, t / 0.008) * Math.exp(-t / 0.035)]), thud(sr, 0.12, 70, 40, 0.02, 0.03), 0.35)), // steam out of a cylinder
  whip: D((sr, s) => { const C = 0.15; return burst(sr, 0.5, s, (t) => (t < C ? [500 + 5200 * (t / C) ** 2, 2.2, (t / C) ** 2.4 * 0.32] : [2100, 0.6, Math.exp(-(t - C) / 0.011) * 1.3 + (t > C + 0.09 ? 0.16 * Math.exp(-(t - C - 0.09) / 0.03) : 0) + (t > C + 0.17 ? 0.08 * Math.exp(-(t - C - 0.17) / 0.05) : 0), 'hp'])); }),
  rise: D((sr, s) => burst(sr, 1.6, s, (t) => [500 + 6500 * (t / 1.6) ** 2, 1.1, (t / 1.6) ** 2.2])), // reversed cymbal before a drop
  thunder: D((sr, s, R) => { const n = Math.floor(sr * 3), o = new Float32Array(n), N = hiss(s + 1), f = new SVF(sr), g = new SVF(sr), L = Array.from({ length: 7 }, () => [R() * 1.1, 0.4 + R() * 0.6, 0.15 + R() * 0.4]); for (let i = 0; i < n; i++) { const t = i / sr; let e = 0; for (const [at, a, d] of L) if (t > at) e += a * Math.exp(-(t - at) / d); const x = N(); o[i] = f.run(x, 90 + 420 * Math.exp(-t / 0.5), 0.7).lp * e * 2.4 + g.run(x, 1900, 0.6).lp * Math.exp(-t / 0.07) * 0.35; } return o; }),
  steam: D((sr, s) => { const N = [329.6, 392, 466.2, 587.3], b = new Float32Array(Math.floor(sr * 1.5)), P = N.map(() => 0), n = hiss(s), f = new SVF(sr); const T = table('steam', (k) => 1 / k ** 1.4, 600, sr); for (let i = 0; i < b.length; i++) { const t = i / sr, e = t < 0.34 ? Math.min(1, t / 0.05) : t < 0.44 ? 0.12 : Math.min(1, (t - 0.44) / 0.05 + 0.12) * Math.min(1, (1.5 - t) / 0.35), bend = 1 - 0.05 * Math.exp(-t / 0.04) - 0.04 * Math.max(0, t - 1); let y = 0; for (let k = 0; k < 4; k++) y += read(T, (P[k] += N[k] * bend / sr)); b[i] = (y * 0.25 + f.run(n(), 1400, 0.8).bp * 0.5) * e; } return b; }), // engine whistle, a long way off
};
