// Plays a song into plain arrays, a second or two at a time and for as long as anyone asks. Runs in the music
// worker. Two stereo stems come out, rhythm (drums, bass) and tune (everything else), already mixed and levelled.
import { clamp, rng, Bq } from './dsp.js';
import { PLUCK, PAD, DRUMS, phrase } from './instruments.js';
import { arrange, launch, swingAt, human } from './score.js';
import { SONGS } from './songs.js';

// Where everyone stands: g gain, pan, hall, spring and room sends. Songs override these in `mix`.
const DESK = {
  twang: { g: 0.62, pan: -0.12, hall: 0.12, spring: 0.34, trem: 0.32, echo: 0.2 }, bari: { g: 0.5, pan: -0.25, hall: 0.06, spring: 0.3, trem: 0.2 }, surf: { g: 0.6, pan: 0.05, hall: 0.05, spring: 0.55 }, fuzz: { g: 0.3, pan: 0.3, wide: 0.75, hall: 0.05 }, lead: { g: 0.42, pan: 0.1, hall: 0.16, spring: 0.2, echo: 0.22 },
  steel: { g: 0.29, wide: 0.7, hall: 0.08 }, chuck: { g: 0.31, pan: 0.45, hall: 0.05 }, nylon: { g: 0.4, pan: 0.3, hall: 0.2 }, dobro: { g: 0.52, pan: -0.2, hall: 0.12, spring: 0.12 }, slide: { g: 0.6, pan: 0.1, hall: 0.18, spring: 0.25 }, banjo: { g: 0.4, pan: -0.38, hall: 0.09 }, mando: { g: 0.44, pan: 0.42, hall: 0.1 }, dulcimer: { g: 0.38, pan: -0.3, hall: 0.2 },
  piano: { g: 0.52, pan: 0.15, hall: 0.1 }, box: { g: 0.42, pan: 0.2, hall: 0.4 }, bones: { g: 0.45, pan: -0.35, hall: 0.12 }, tubular: { g: 0.3, pan: 0.25, hall: 0.45 }, jaw: { g: 0.34, pan: 0.35, hall: 0.1 },
  upright: { g: 0.47, hall: 0, bass: 1 }, ebass: { g: 0.38, hall: 0, bass: 1 }, timp: { g: 0.5, pan: 0.1, hall: 0.25, bass: 1 },
  strings: { g: 0.35, wide: 0.8, hall: 0.3 }, spicc: { g: 0.39, wide: 0.6, hall: 0.2 }, choir: { g: 0.36, wide: 0.8, hall: 0.45 }, oohs: { g: 0.34, wide: 0.8, hall: 0.45 }, organ: { g: 0.26, pan: -0.25, hall: 0.25 }, squeeze: { g: 0.34, pan: -0.35, hall: 0.12 }, brass: { g: 0.42, pan: 0.3, hall: 0.2 }, gang: { g: 0.72, wide: 0.7, hall: 0.2 },
  whistle: { g: 0.5, pan: 0.08, hall: 0.36 }, flute: { g: 0.5, pan: -0.1, hall: 0.34 }, fiddle: { g: 0.48, pan: 0.18, hall: 0.18 }, harp: { g: 0.46, pan: -0.15, hall: 0.18 }, musette: { g: 0.34, pan: -0.25, hall: 0.12 }, trumpet: { g: 0.48, pan: 0.2, hall: 0.26 }, horn: { g: 0.52, pan: -0.2, hall: 0.34 }, ghost: { g: 0.44, pan: 0.15, hall: 0.42 },
};
const KIT = { // [gain, pan, room, hall]
  kick: [0.5, 0, 0.06], boomer: [0.66, 0, 0.16, 0.12], taiko: [0.6, -0.15, 0.2, 0.2], snare: [0.42, 0.06, 0.22, 0.05], soft: [0.2, 0.06, 0.15], brush: [0.32, 0.12, 0.12], rim: [0.34, 0.15, 0.2, 0.05], hat: [0.16, 0.35, 0.06], open: [0.16, 0.35, 0.06], ride: [0.17, -0.4, 0.08], crash: [0.3, -0.3, 0.1, 0.1], tom: [0.46, -0.25, 0.2, 0.05], floor: [0.52, 0.28, 0.2, 0.05],
  clap: [0.46, -0.1, 0.34, 0.08], stomp: [0.6, 0, 0.26, 0.05], tamb: [0.2, 0.45, 0.14], shaker: [0.15, -0.45, 0.08], sleigh: [0.2, 0.4, 0.14, 0.1], scrape: [0.2, -0.4, 0.1], rattler: [0.26, 0.5, 0.12, 0.1], anvil: [0.2, 0.42, 0.2, 0.22], pick: [0.3, -0.42, 0.26, 0.2], axe: [0.42, -0.3, 0.3, 0.16], wood: [0.24, 0.3, 0.2], spoon: [0.26, -0.3, 0.14], chain: [0.22, 0.3, 0.14, 0.1], chug: [0.3, -0.12, 0.1], whip: [0.42, 0.35, 0.16, 0.14], rise: [0.2, 0, 0, 0.2], thunder: [0.5, 0, 0, 0.1], steam: [0.16, -0.35, 0, 0.35],
};

export class Hall { // eight delay lines feeding each other
  constructor(sr, rt, size, damp, pre) { this.d = [1433, 1601, 1867, 2053, 2251, 2399, 2617, 2797].map((x) => Math.floor(x * size * sr / 48000)); this.b = this.d.map((x) => new Float32Array(x)); this.i = new Int32Array(8); this.g = this.d.map((x) => 10 ** (-3 * x / sr / rt)); this.z = new Float64Array(8); this.damp = damp; this.pre = new Float32Array(Math.max(1, Math.floor(pre * sr)) * 2); this.pi = 0; this.x = new Float64Array(8); }
  run(L, R, oL, oR, n) {
    const { b, i: ix, d, g, z, x, damp, pre } = this, P = pre.length / 2; let pi = this.pi; for (let i = 0; i < n; i++) {
      const l = pre[pi * 2], r = pre[pi * 2 + 1]; pre[pi * 2] = L[i]; pre[pi * 2 + 1] = R[i]; if (++pi === P) pi = 0; let s = 0; for (let k = 0; k < 8; k++) { const y = b[k][ix[k]]; z[k] += (y - z[k]) * damp; x[k] = z[k] * g[k]; s += x[k]; } s *= 0.25;
      oL[i] += x[0] - x[2] + x[4] - x[6]; oR[i] += x[1] - x[3] + x[5] - x[7]; for (let k = 0; k < 8; k++) { b[k][ix[k]] = x[k] - s + (k & 1 ? r : l) * 0.5 + 1e-18; if (++ix[k] === d[k]) ix[k] = 0; } } this.pi = pi;
  }
}
class Spring { // a chirping tank: long all-pass chain inside a short echo loop
  constructor(sr) { this.D = Math.floor(sr * 0.041); this.line = new Float32Array(this.D); this.st = new Float32Array(88); this.a = 0.62; this.i = 0; this.hp = new Bq('hp', 180, 0.7, 0, sr); this.lp = new Bq('lp', 3600, 0.7, 0, sr); this.t = new Float32Array(this.D); }
  run(x, oL, oR, n) { const { D, line, st, a, t } = this; for (let o = 0; o < n; ) { const m = Math.min(n - o, D - this.i); for (let i = 0; i < m; i++) t[i] = x[o + i] + line[this.i + i] * -0.62; for (let k = 0; k < 44; k++) { let x1 = st[k * 2], y1 = st[k * 2 + 1]; for (let i = 0; i < m; i++) { const v = t[i], y = a * (v - y1) + x1; x1 = v; y1 = y; t[i] = y; } st[k * 2] = x1; st[k * 2 + 1] = Math.abs(y1) < 1e-15 ? 0 : y1; } const u = t.subarray(0, m); this.lp.run(u); this.hp.run(u); for (let i = 0; i < m; i++) { line[this.i + i] = u[i]; oL[o + i] += u[i]; oR[o + i] -= u[i] * 0.8; } this.i = (this.i + m) % D; o += m; } }
}

const cache = new Map(); let held = 0; // finished one-shots, shared by every stream; the oldest go when it grows past ~24 MB
function sample(key, make) { let b = cache.get(key); if (b) { cache.delete(key); cache.set(key, b); return b; } b = make(); cache.set(key, b); held += b.length; for (const [k, v] of cache) { if (held < 6e6 || k === key) break; cache.delete(k); held -= v.length; } return b; }
export const forget = () => { cache.clear(); held = 0; };

export class Stream {
  constructor({ song, sr = 48000, final = false, bar = 0, section = null, seed = 1, lite = false }) {
    const S = SONGS[song]; if (!S) throw new Error('no song ' + song); this.S = S; this.sr = sr; this.final = final && !!S.final; this.lite = lite; const F = this.final ? S.final : null; this.bpm = F?.bpm || S.bpm; this.up = F?.up || 0; this.step = 240 / this.bpm / S.steps * sr; this.beat = 60 / this.bpm; this.barLen = 240 / this.bpm;
    this.form = F?.form || S.form; this.loop = F ? F.loop ?? 0 : S.loop ?? 0; this.fi = this.final ? -1 : 0; this.pass = 0; this.pos = 0; this.edge = 0; this.queue = []; this.voices = []; this.R = rng(seed * 7 + 1); this.ch = {}; this.bars = 0; this.trim = 10 ** ((F ? F.trim || 0 : S.trim || 0) / 20);
    this.hall = new Hall(sr, S.hall || 1.9, 1, 0.42, 0.018); this.room = new Hall(sr, 0.5, 0.42, 0.55, 0.004); this.spring = new Spring(sr); this.lcL = [0, 1, 2, 3].map(() => new Bq('hp', 38, 0.7, 0, sr)); this.gain = 1; this.lim = 1; this.det = 0; this.tail = null;
    if (section) { let g = 0; while (this.form[this.fi] !== section && g++ < 60) this.fi = this.fi + 1 >= this.form.length ? this.loop : this.fi + 1; } else if (bar > 0) { let b = bar; for (;;) { const n = this.fi < 0 ? 1 : S.sections[this.form[this.fi]].ch.trim().split(/\s+/).length; if (b < n) { this.skip = b; break; } b -= n; this.advance(); } this.bars = bar; }
  }
  advance() { if (++this.fi >= this.form.length) { this.fi = this.loop; this.pass++; } }
  // Write the next section's notes into the queue.
  compose() {
    const S = this.S, sec = this.fi < 0 ? launch(S) : arrange(S, this.form[this.fi], { pass: this.pass, final: this.final }), off = (this.skip || 0) * S.steps; this.skip = 0;
    for (const e of sec.events) { const t0 = e.t - off; if (t0 < 0) continue; const lead = e.inst === 'whip' ? 0.15 : 0; e.at = Math.max(this.pos, Math.floor(this.edge + swingAt(S, t0) * this.step + (human(this.R, e.inst) + (e.late || 0) - lead) * this.sr)); this.queue.push(e); }
    this.edge += (sec.len - off) * this.step; this.queue.sort((a, b) => a.at - b.at); this.advance();
  }
  start(e) { // give a note its sound
    const { sr, S } = this, inst = e.inst, up = this.up, sec = this.step / sr, v = (this.n = (this.n || 0) + 1);
    if (DRUMS[inst]) { const [g, pan, room, hall = 0] = KIT[inst], k = S.mix?.[inst], s = v % 3; this.voice('drums', sample(`${inst}/${s}/${sr}`, () => DRUMS[inst](sr, s + 1)), e.at, e.v * g * (k?.g ?? 1), k?.pan ?? pan, 0, 0, room, hall); return; }
    const c = this.desk(inst), pan = e.pan ?? c.pan ?? 0;
    if (e.lead) { const t0 = e.lead[0].t, notes = e.lead.map((x) => ({ t: (swingAt(S, x.t) - swingAt(S, t0)) * sec + (x.t > t0 ? this.R.g() * 0.006 : 0), d: x.d * sec, m: x.m + up, v: x.v, s: x.s })); for (let i = 0; i < notes.length - 1; i++) { notes[i + 1].t = Math.max(notes[i + 1].t, notes[i].t + 0.03); notes[i].d = Math.min(notes[i].d, notes[i + 1].t - notes[i].t); } const b = phrase(inst, sr, notes, v % 97 + 1), pre = Math.floor(0.012 * sr); this.voice(inst, b, Math.max(this.pos, e.at - pre), c.g, pan); return; }
    const m = Math.round(e.m + up), d = e.d * sec, wide = c.wide && !this.lite;
    if (PLUCK[inst]) { const take = v % 2 + 1; if (wide) for (const q of [1, 2]) this.voice(inst, sample(`${inst}/${m}/${q}/${sr}`, () => PLUCK[inst](sr, m, q)), e.at + (q - 1) * 140, e.v * c.g * 0.8, (q === 1 ? -1 : 1) * c.wide, d, 0.07); else this.voice(inst, sample(`${inst}/${m}/${take}/${sr}`, () => PLUCK[inst](sr, m, take)), e.at, e.v * c.g, pan, inst === 'box' || inst === 'tubular' || inst === 'bones' || inst === 'timp' ? 0 : Math.max(0.07, d), inst === 'piano' ? 0.12 : 0.07); return; }
    const q = Math.max(1, Math.round(d * 0.94 * 16)); for (const k of wide ? [1, 2] : [1]) this.voice(inst, sample(`${inst}/${m}/${q}/${k}/${sr}`, () => PAD[inst](sr, m, q / 16, k)), e.at, e.v * c.g * (wide ? 0.8 : 1), wide ? (k === 1 ? -1 : 1) * c.wide : pan);
  }
  desk(inst) { return (this.dk ||= {})[inst] ||= { ...DESK[inst], ...(this.S.mix?.[inst] || {}), g: (DESK[inst]?.g ?? 0.4) * (this.S.mix?.[inst]?.g ?? 1) }; }
  voice(ch, buf, at, g, pan = 0, dur = 0, rel = 0.05, room = 0, hall = 0) { const a = (clamp(pan, -1, 1) + 1) * Math.PI / 4; this.voices.push({ ch, buf, at, p: 0, l: g * Math.cos(a) * 1.2, r: g * Math.sin(a) * 1.2, end: dur ? Math.floor(dur * this.sr) : 1e12, rel: Math.floor(rel * this.sr) || 1, room, hall }); }
  // The next n frames -> { rhythm: [L, R], tune: [L, R] }
  next(n) {
    while (this.edge < this.pos + n + this.sr * 0.3) this.compose(); const to = this.pos + n, z = () => new Float32Array(n), room = [z(), z()], hall = [z(), z()], sp = z(), rh = [z(), z()], tu = [z(), z()]; const strips = {}; let any = false;
    while (this.queue.length && this.queue[0].at < to) this.start(this.queue.shift());
    this.voices = this.voices.filter((v) => { const s = (strips[v.ch] ||= [z(), z()]), L = s[0], R = s[1], o = Math.max(0, v.at - this.pos); if (o >= n) return true; const b = v.buf, stop = Math.min(b.length, v.end + v.rel), m = Math.min(n - o, stop - v.p), { l, r, end, rel } = v; let p = v.p; const flat = Math.min(m, Math.max(0, end - p)); let i = 0; for (; i < flat; i++, p++) { const x = b[p]; L[o + i] += x * l; R[o + i] += x * r; } for (; i < m; i++, p++) { const k = 1 - (p - end) / rel, x = b[p] * k * k; L[o + i] += x * l; R[o + i] += x * r; }
      if (v.room) { const q = v.p; for (let j = 0; j < m; j++) { const x = b[q + j]; room[0][o + j] += x * l * v.room; room[1][o + j] += x * r * v.room; if (v.hall) { hall[0][o + j] += x * l * v.hall; hall[1][o + j] += x * r * v.hall; } } } v.p = p; return p < stop; });
    for (const name in strips) { // channel strips
      const [L, R] = strips[name]; this.meter?.(name, L, R); if (name === 'drums') { const D = (this.ch.drums ||= [new Bq('pk', 340, 0.9, -2, this.sr), new Bq('pk', 340, 0.9, -2, this.sr)]); D[0].run(L); D[1].run(R); for (let i = 0; i < n; i++) { rh[0][i] += Math.tanh(L[i] * 1.25) * 0.86; rh[1][i] += Math.tanh(R[i] * 1.25) * 0.86; } continue; }
      const c = this.desk(name), out = c.bass ? rh : tu, st = (this.ch[name] ||= { e: c.echo ? [new Float32Array(Math.floor(this.beat * 0.75 * this.sr)), new Float32Array(Math.floor(this.beat * 0.75 * this.sr))] : null, i: 0 });
      if (c.eq) { st.q ||= [0, 1].map(() => c.eq.map(([t, f, q, g]) => new Bq(t, f, q, g, this.sr))); st.q[0].forEach((q) => q.run(L)); st.q[1].forEach((q) => q.run(R)); }
      if (c.trem && !this.lite) { const w = 2 * Math.PI * (this.bpm / 60 * (c.rate || 2)) / this.sr; for (let i = 0; i < n; i++) { const k = 1 - c.trem * (0.5 - 0.5 * Math.cos((this.pos + i) * w)); L[i] *= k; R[i] *= k; } }
      if (st.e) { const [a, b] = st.e, D = a.length; let j = st.i; for (let i = 0; i < n; i++) { const x = a[j], y = b[j]; a[j] = R[i] * c.echo + y * 0.35; b[j] = L[i] * c.echo + x * 0.35; L[i] += x; R[i] += y; if (++j === D) j = 0; } st.i = j; }
      const h = c.hall || 0, s = c.spring || 0; for (let i = 0; i < n; i++) { const l = L[i], r = R[i]; out[0][i] += l; out[1][i] += r; hall[0][i] += l * h; hall[1][i] += r * h; sp[i] += (l + r) * s; }
      if (s) any = true;
    }
    if (any || this.sprung) { this.sprung = true; this.spring.run(sp, tu[0], tu[1], n); } this.room.run(room[0], room[1], rh[0], rh[1], n); this.hall.run(hall[0], hall[1], tu[0], tu[1], n); this.master(rh, tu, n);
    const info = { rhythm: rh, tune: tu, pos: this.pos, bar: this.bars + this.pos / this.sr / this.barLen }; this.pos = to; return info;
  }
  // Glue compressor and peak limiter, worked out on the whole mix and applied equally to both stems.
  master(rh, tu, n) {
    const B = 32, all = [rh[0], rh[1], tu[0], tu[1]]; all.forEach((b, k) => this.lcL[k].run(b)); const blocks = Math.ceil(n / B), want = new Float32Array(blocks + 1); let det = this.det;
    const slow = Math.exp(-B / (0.12 * this.sr)), fast = Math.exp(-B / (0.012 * this.sr)); for (let k = 0; k < blocks; k++) { let e = 0, p = 0; for (let i = k * B; i < Math.min(n, k * B + B); i++) { const l = Math.abs(rh[0][i] + tu[0][i]), r = Math.abs(rh[1][i] + tu[1][i]), m = l > r ? l : r; e += m * m; if (m > p) p = m; } e = Math.sqrt(e / B); const c = e > det ? fast : slow; det = e + (det - e) * c; const comp = det > 0.17 ? (det / 0.17) ** -0.3 : 1; want[k] = Math.min(comp, 0.86 / Math.max(1e-6, p)); } this.det = det;
    let g = this.gain; const up = 1 - Math.exp(-B / (0.09 * this.sr)); for (let k = 0; k < blocks; k++) { const w = Math.min(want[k], k + 1 < blocks ? want[k + 1] : 1, k + 2 < blocks ? want[k + 2] : 1), g1 = w < g ? w : g + (w - g) * up, a = k * B, e = Math.min(n, a + B); for (let i = a; i < e; i++) { const q = (g + (g1 - g) * (i - a) / B) * this.trim; for (let c = 0; c < 4; c++) all[c][i] *= q; } g = g1; } this.gain = g;
  }
}
