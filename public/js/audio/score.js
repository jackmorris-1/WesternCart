// Turns the written songs (songs.js) into timed notes: chords into voicings, patterns into strums and rolls,
// tunes into phrases, and the last bar of a section into a fill. Also where the playing gets its human wobble.
import { rng } from './dsp.js';
import { PLUCK, PAD, DRUMS } from './instruments.js';

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pc = (s) => NOTE[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
export const midi = (s) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) throw new Error('bad note ' + s); return pc(m[1] + m[2]) + (+m[3] + 1) * 12; };
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 9: [0, 4, 10, 14], sus4: [0, 5, 7], sus2: [0, 2, 7], 5: [0, 7], dim: [0, 3, 6], aug: [0, 4, 8], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], '7b9': [0, 4, 10, 13] };
const chords = new Map();
export function chord(s) {
  let c = chords.get(s); if (c) return c; const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(s); if (!m || !QUAL[m[2]]) throw new Error('bad chord ' + s);
  const root = (pc(m[1]) + 12) % 12, tones = QUAL[m[2]].map((x) => (root + x) % 12); c = { name: s, root, iv: QUAL[m[2]], tones, bass: m[3] ? (pc(m[3]) + 12) % 12 : root }; chords.set(s, c); return c;
}
const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phryg: [0, 1, 4, 5, 7, 8, 10], blues: [0, 2, 3, 5, 7, 9, 10], mixo: [0, 2, 4, 5, 7, 9, 10] };
export function keyOf(k) { const [t, s] = k.split(' '); return { root: (pc(t) + 12) % 12, scale: SCALE[s] || SCALE.major, minor: !['major', 'mixo'].includes(s) }; }
function harmony(m, steps, key, on) { // the note `steps` scale steps away; long ones settle on a chord note
  const r = ((m - key.root) % 12 + 12) % 12, S = key.scale; let i = S.length - 1; while (i > 0 && S[i] > r) i--; const j = i + steps, oct = Math.floor(j / 7); const h = m - r + S[j - oct * 7] + oct * 12;
  if (on) for (const q of [0, -1, 1, -2, 2]) if (on.tones.includes((h + q) % 12) && (h + q - m) % 12) return h + q; return h;
}
const root = (c, lo) => lo + ((c.bass - lo) % 12 + 12) % 12;
function guitar(c) { const r = root(c, 40), T = c.iv, third = T.find((x) => x > 0 && x < 6), v = [r]; if (T.length === 2) return [r, r + 7, r + 12]; v.push(r + (T.includes(7) || T.length < 3 ? 7 : T[2]), r + (T.length > 3 && T[3] < 12 ? T[3] : 12), r + 12 + (third ?? 7), r + 19, r + 24); return v; }
function close(c, center, n, prev) { // nearest voicing to the last one, so inner parts move by steps
  const all = []; for (let m = center - 14; m <= center + 14; m++) if (c.tones.includes(((m % 12) + 12) % 12)) all.push(m);
  let best = null, bs = 1e9; for (let i = 0; i + n <= all.length; i++) { const v = all.slice(i, i + n); let s = Math.abs(v.reduce((a, b) => a + b, 0) / n - center) * 0.5; if (prev) for (let k = 0; k < n; k++) s += Math.abs(v[k] - (prev[k] ?? v[k])); if (s < bs) { bs = s; best = v; } } return best || all;
}
const LEADS = new Set(['whistle', 'flute', 'fiddle', 'harp', 'musette', 'trumpet', 'horn', 'ghost', 'slide', 'lead']);
const HIT = { X: 1.12, x: 0.88, o: 0.5, '-': 0, '.': 0, r: 0.6 };
export const parse = (s) => s.replace(/\|/g, ' ').trim().split(/\s+/).map((n) => { const m = /^([/]?)([A-G][#b]?-?\d|r)([!*]*):(\d+)([!*]*)$/.exec(n); if (!m) throw new Error('bad token ' + n); const f = m[3] + m[5]; return { m: m[2] === 'r' ? null : midi(m[2]), d: +m[4], slide: m[1] === '/', acc: f.includes('!'), trem: f.includes('*') }; });

// Fills: what the drummer does to the last bar. step 0..1 across the bar -> [lane, velocity] or nothing.
const FILLS = {
  toms: (q, i) => (q >= 0.5 ? [['snare', 'tom', 'floor'][Math.min(2, Math.floor((q - 0.5) * 6))], 0.65 + q * 0.4] : null),
  snare: (q, i, R) => (q >= 0.5 ? ['snare', 0.35 + (q - 0.5) * 1.3] : null),
  build: (q) => ['snare', 0.22 + q * 0.75], taikos: (q, i) => (q >= 0.25 && i % 2 === 0 || q > 0.72 ? ['taiko', 0.55 + q * 0.5] : null),
  boots: (q, i) => (q >= 0.5 ? (i % 2 ? ['clap', 0.7] : ['stomp', 0.85]) : null), brushes: (q) => (q >= 0.5 ? ['brush', 0.5 + q * 0.5] : null), wood: (q, i) => (q >= 0.5 ? [i % 2 ? 'wood' : 'axe', 0.7] : null),
};

// One section -> list of { t (steps), inst, m, v, d (steps), lead?: notes, side } sorted by time.
export function arrange(song, name, { pass = 0, final = false } = {}) {
  const S = song.sections[name]; if (!S) throw new Error(`${song.id}: no section ${name}`);
  const n = song.steps, out = [], key = keyOf(S.key || song.key), R = rng(song.id.length * 7919 + name.charCodeAt(0) * 131 + pass * 17 + 5), add = (t, inst, m, v, d, x) => out.push({ t, inst, m, v, d, ...x });
  const bars = S.ch.trim().split(/\s+/).map((b) => b.split(',').map(chord)), len = bars.length * n, at = (s) => { const b = bars[Math.min(bars.length - 1, Math.floor(s / n))]; return b[Math.min(b.length - 1, Math.floor((s % n) / n * b.length))]; };
  const lvl = S.v ?? 1, parts = [...S.p, ...(final ? song.final?.plus || [] : [])];
  for (const [inst, spec, vel = 0.8, o = {}] of parts) {
    const kind = spec[0], body = spec.slice(2).replace(/[| ]/g, kind === 'm' ? ' ' : ''), v0 = vel * lvl, up = o.o || 0;
    if (kind === 'm') {
      const seq = parse(song.tunes[body.trim()]); let s = 0, group = [], beat = n / 4; const flush = () => { if (group.length) add(group[0].t, inst, 0, 1, group[group.length - 1].t + group[group.length - 1].d - group[0].t, { lead: group, pan: o.pan }); group = []; };
      while (s < len) for (const k of seq) {
        if (s >= len) break; const d = Math.min(k.d, len - s); if (k.m === null) flush(); else {
          const m = (o.h ? harmony(k.m, o.h, key, d >= n / 6 ? at(s) : null) : k.m) + up, v = v0 * (k.acc ? 1.15 : s % n === 0 ? 1.04 : s % beat === 0 ? 0.96 : 0.86) * (0.95 + R() * 0.1);
          if (LEADS.has(inst)) { group.push({ t: s, d: d * (k.d >= 6 ? 0.94 : 1), m, v, s: k.slide || (o.slur && group.length && R() < o.slur) }); if (s + d - group[0].t >= n * 2 && k.d >= beat) flush(); }
          else if (k.trem || o.trem) { const q = o.trem || 1; for (let u = 0; u < d; u += q) add(s + u, inst, m, v * (u ? (u / q % 2 ? 0.62 : 0.78) : 1) * (1 + 0.12 * u / d), q * 1.4, { pan: o.pan }); }
          else add(s, inst, m, v, d * (o.ring || 1.05), { pan: o.pan });
        } s += d;
      } flush();
    } else if (kind === 'p') { // held chords
      let prev = null, s = 0; const cen = +body || 62, cnt = o.n || 3; while (s < len) { const c = at(s); let e = s + 1; while (e < len && at(e) === c && e - s < n * 2) e++; const v = close(c, cen, cnt, prev); prev = v; v.forEach((m, k) => add(s, inst, m + up, v0 * (k === cnt - 1 ? 1 : 0.82), e - s, { pan: o.pan })); if (o.bass) add(s, inst, root(c, o.bass), v0 * 0.9, e - s, { pan: o.pan }); s = e; }
    } else if (kind === 'h') { // chord hits: x or o, then dashes to hold
      let prev = null; for (let s = 0; s < len; s++) { const c = body[s % body.length], a = HIT[c]; if (!a) continue; let e = s + 1; while (body[e % body.length] === '-' && e < len) e++; const v = close(at(s), +o.lo || 64, o.n || 3, prev); prev = v; v.forEach((m, k) => add(s, inst, m + up, v0 * a * (k === v.length - 1 ? 1 : 0.85), e - s, { late: k * (o.roll || 0), pan: o.pan })); }
    } else if (kind === 's') { // strums: D d down, U u up, B bass string, x choked
      for (let s = 0; s < len; s++) { const c = body[s % body.length]; if (c === '.' || c === '-') continue; let e = s + 1; while (!'DdUuBx'.includes(body[e % body.length]) && e - s < n) e++; const G = guitar(at(s)), hard = c === 'D' || c === 'U' ? 1 : 0.62; if (c === 'B') { add(s, inst, G[s % n >= n / 2 && G.length > 3 ? 1 : 0], v0, e - s); continue; } if (c === 'x') { G.slice(1, 5).forEach((m, k) => add(s, 'chuck', m, v0 * 0.7, 1, { late: k * 0.003 })); continue; }
        const pick = c === 'D' || c === 'd' ? G : G.slice(-4).reverse(); pick.forEach((m, k) => add(s, inst, m + up, v0 * hard * (0.62 + 0.38 * k / pick.length), (e - s) * 1.1, { late: k * (0.006 + R() * 0.003), wide: 1 })); }
    } else if (kind === 'r') { // finger rolls: digits pick chord notes, low to high; * is the high drone string
      let prev = null; const cen = o.lo || 62, seen = new Map(); for (let s = 0; s < len; s++) { const c = body[s % body.length]; if (c === '.' || c === '-') continue; const ch = at(s); if (!seen.has(ch)) { prev = close(ch, cen, o.n || 4, prev); seen.set(ch, prev); } const v = seen.get(ch), i = parseInt(c, 10); add(s, inst, (c === '*' ? o.drone || 67 : v[i % v.length] + (i >= v.length ? 12 : 0)) + up, v0 * (s % (n / 4) === 0 ? 1 : 0.72 + R() * 0.14), o.d || 3, { pan: o.pan }); }
    } else if (kind === 'b') { // bass: R root, 8 octave, 5 fifth, 3 third, 6, 7, 4, a step into the next chord, x dead
      const lo = o.lo || 28; for (let s = 0; s < len; s++) { const c = body[s % body.length]; if (c === '.' || c === '-') continue; let e = s + 1; while (body[e % body.length] === '-' && e < len) e++; const ch = at(s), r = root(ch, lo), iv = ch.iv, next = at((s + (n / 4)) % len), nr = root(next, lo); let m = r; if (c === '8') m = r + 12; else if (c === '5') m = r + (iv.includes(6) ? 6 : 7) - (r + 7 > lo + 14 ? 12 : 0); else if (c === '3') m = r + (iv.includes(3) ? 3 : iv.includes(4) ? 4 : 7); else if (c === '6') m = r + 9; else if (c === '7') m = r + 10; else if (c === '4') m = r + 5; else if (c === 'a') m = nr === r ? r + 7 : nr + (nr > r ? -1 : 1) * (R() < 0.6 ? 1 : 2); if (m < lo - 1) m += 12;
        add(s, inst, m + up, v0 * (c === 'x' ? 0.35 : s % n === 0 ? 1.05 : s % (n / 4) === 0 ? 0.95 : 0.8), c === 'x' ? 0.3 : (e - s) * (o.legato || 0.92)); }
    } else throw new Error('bad part ' + spec);
  }
  // Drums, with the fill replacing whatever the last bar was doing.
  const lanes = { ...(S.d || {}), ...(final ? song.final?.d || {} : {}) }, fill = S.fill === undefined ? song.fill : S.fill, last = len - n, F = FILLS[fill];
  const busy = new Set(['snare', 'soft', 'tom', 'floor', 'brush', 'clap', 'rim', 'taiko', 'stomp']);
  for (const lane in lanes) { const p = lanes[lane].replace(/[| ]/g, ''); for (let s = 0; s < len; s++) { const a = HIT[p[s % p.length]]; if (!a) continue; if (F && s >= last + (fill === 'build' ? 0 : n / 2) && busy.has(lane)) continue; const v = a * lvl * (0.92 + R() * 0.16); add(s, lane, 0, v, 1); if (p[s % p.length] === 'r') add(s + 0.5, lane, 0, v * 0.8, 1); } }
  if (F) for (let i = 0; i < n; i++) { const h = F(i / n, i, R); if (h && (n !== 16 || fill !== 'toms' || R() < 0.92)) add(last + i, h[0], 0, h[1] * lvl * (0.94 + R() * 0.1), 1); }
  if (S.crash !== 0) add(0, S.crash || song.crash || 'crash', 0, 0.75 * lvl, 1); if (S.hits) for (const [bar, lane, v] of S.hits) add(bar * n, lane, 0, v, 1); if (S.rise) add(len - S.rise, 'rise', 0, 0.7, S.rise);
  for (const e of out) if (!e.lead && !PLUCK[e.inst] && !PAD[e.inst] && !DRUMS[e.inst]) throw new Error(`${song.id}: no instrument ${e.inst}`);
  out.sort((a, b) => a.t - b.t); return { events: out, len, bars: bars.length };
}

// One bar that throws the band into the last lap: a roll, a rising sweep and stabs on the dominant.
export function launch(song) {
  const k = keyOf(song.key), n = song.steps, ev = [], V = k.root + 7, lo = 28 + ((V - 28) % 12 + 12) % 12; const add = (t, inst, m, v, d) => ev.push({ t, inst, m, v, d });
  for (let i = 0; i < n; i++) { add(i, i < n / 2 ? 'snare' : i % 2 ? 'snare' : 'tom', 0, 0.35 + 0.6 * i / n, 1); if (i % (n / 4) === 0) { add(i, 'kick', 0, 0.9, 1); for (const x of [0, 4, 7]) add(i, 'brass', lo + 24 + x, 0.55 + 0.35 * i / n, n / 8); add(i, 'ebass', lo, 0.9, n / 4); } } add(0, 'crash', 0, 0.7, 1); add(0, 'rise', 0, 0.7, n);
  return { events: ev.sort((a, b) => a.t - b.t), len: n, bars: 1 };
}
export const swingAt = (song, t) => { const s = song.swing; if (!s || song.steps !== 16) return t; const u = song.swingOn || 2, q = Math.floor(t / u); return t + (q % 2 ? s * u : 0); };
export const human = (R, inst) => R.g() * (DRUMS[inst] ? 0.0028 : 0.005) + (inst === 'snare' || inst === 'clap' ? 0.004 : 0);
