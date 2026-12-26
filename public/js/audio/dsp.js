// Small signal-processing kit shared by the instruments, the mixer, the effects and the ambience.
// Pure maths, no DOM and no WebAudio, so it runs in a worker, on the page, or in Node for tests.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// Seeded random numbers: r() is 0..1, r.n() is -1..1, r.g() is roughly bell-shaped.
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  const r = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.n = () => r() * 2 - 1; r.g = () => (r() + r() + r() + r() - 2) * 0.87;
  return r;
}
// Fast white noise for inner loops.
export function hiss(seed = 1) { let s = seed | 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s / 2147483648; }; }

export class SVF { // state-variable filter, safe to sweep
  constructor(sr) { this.sr = sr; this.a = this.b = 0; this.lp = this.bp = this.hp = 0; }
  run(x, f, q = 0.7) {
    const g = Math.tan(Math.PI * Math.min(f, this.sr * 0.45) / this.sr), k = 1 / q, a1 = 1 / (1 + g * (g + k)), v3 = x - this.b, v1 = a1 * this.a + g * a1 * v3, v2 = this.b + g * v1;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.lp = v2; this.bp = v1 * k; this.hp = x - k * v1 - v2; return this;
  }
}

// Fixed biquads (RBJ cookbook). biquad() gives coefficients, new Bq(...).run(buffer) filters in place and keeps its state.
export function biquad(type, f, q, db, sr) {
  const w = TAU * Math.min(f, sr * 0.47) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** ((db || 0) / 40), sq = 2 * Math.sqrt(A) * al; let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'pk') { b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  else if (type === 'ls') { b0 = A * (A + 1 - (A - 1) * c + sq); b1 = 2 * A * (A - 1 - (A + 1) * c); b2 = A * (A + 1 - (A - 1) * c - sq); a0 = A + 1 + (A - 1) * c + sq; a1 = -2 * (A - 1 + (A + 1) * c); a2 = A + 1 + (A - 1) * c - sq; }
  else { b0 = A * (A + 1 + (A - 1) * c + sq); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - sq); a0 = A + 1 - (A - 1) * c + sq; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - sq; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
export class Bq {
  constructor(type, f, q, db, sr) { this.c = biquad(type, f, q, db, sr); this.x = this.y = 0; }
  run(b, n = b.length) { const [b0, b1, b2, a1, a2] = this.c; let z1 = this.x, z2 = this.y; for (let i = 0; i < n; i++) { const x = b[i], y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; b[i] = y; } this.x = Math.abs(z1) < 1e-15 ? 0 : z1; this.y = Math.abs(z2) < 1e-15 ? 0 : z2; return b; }
}
// Run a list of [type, freq, q, db] over a buffer.
export const shape = (b, sr, ...list) => { for (const [t, f, q = 0.7, db = 0] of list) new Bq(t, f, q, db, sr).run(b); return b; };
// Add resonances in parallel: out = dry * x + sum(gain * bandpass).
export function body(b, sr, dry, list) { const src = b.slice(); for (let i = 0; i < b.length; i++) b[i] *= dry; for (const [f, q, g] of list) { const t = new Bq('bp', f, q, 0, sr).run(src.slice()); for (let i = 0; i < b.length; i++) b[i] += t[i] * g; } return b; }

export function fades(b, sr, a = 0.001, r = 0.01) { const n = b.length, A = Math.max(1, Math.floor(a * sr)), R = Math.min(n, Math.floor(r * sr)); for (let i = 0; i < A && i < n; i++) b[i] *= i / A; for (let i = 0; i < R; i++) b[n - 1 - i] *= i / R; return b; }
export function peak(b, to = 1) { let p = 1e-9; for (let i = 0; i < b.length; i++) { const a = Math.abs(b[i]); if (a > p) p = a; } const g = to / p; for (let i = 0; i < b.length; i++) b[i] *= g; return b; }
// Level by the loudest 60 ms, so a banjo and a cello at the same velocity sound equally loud.
export function level(b, sr, to = 0.22, cap = 1.3) {
  const w = Math.max(1, Math.floor(sr * 0.06)); let best = 1e-9, p = 1e-9, s = 0; for (let i = 0; i < b.length; i++) { s += b[i] * b[i]; if (i % w === w - 1 || i === b.length - 1) { best = Math.max(best, s / w); s = 0; } const a = Math.abs(b[i]); if (a > p) p = a; }
  const g = Math.min(to / Math.sqrt(best), cap / p); for (let i = 0; i < b.length; i++) b[i] *= g; return b;
}
// Sum of decaying sines [freq, amp, seconds to fall by 1/e]. One multiply-add pair per sample per mode.
export function modal(sr, dur, list, R) {
  const n = Math.floor(sr * dur), o = new Float32Array(n);
  for (const [f, a, d, at = 0] of list) { if (f > sr * 0.45) continue; const w = TAU * f / sr, r = Math.exp(-1 / (d * sr)), k = 2 * r * Math.cos(w), rr = r * r, ph = R ? R() * 0.5 : 0, i0 = Math.floor(at * sr); let y1 = a * Math.sin(ph - w) / r, y2 = a * Math.sin(ph - 2 * w) / rr; const e = Math.min(n, i0 + Math.floor(sr * d * 8)); for (let i = i0; i < e; i++) { const y = k * y1 - rr * y2; o[i] += y; y2 = y1; y1 = y; } }
  return o;
}
// Bright noise burst through a sweeping band, the raw material of most hits.
export function burst(sr, dur, seed, fn) { const n = Math.floor(sr * dur), o = new Float32Array(n), N = hiss(seed), f = new SVF(sr); for (let i = 0; i < n; i++) { const t = i / sr, [fr, q, a, kind = 'bp'] = fn(t); o[i] = f.run(N(), fr, q)[kind] * a; } return o; }
export function add(a, b, g = 1, at = 0) { const n = Math.min(b.length, a.length - at); for (let i = 0; i < n; i++) a[at + i] += b[i] * g; return a; }

// Band-limited single-cycle tables. amp(k) is the level of harmonic k.
const SIZE = 2048, tables = new Map();
export function table(name, amp, f, sr) {
  const H = Math.max(1, Math.min(48, Math.floor(sr * 0.42 / f))), b = H > 24 ? H & ~7 : H > 10 ? H & ~3 : H, key = name + b; let t = tables.get(key); if (t) return t;
  t = new Float32Array(SIZE + 1); for (let k = 1; k <= b; k++) { const a = amp(k); if (!a) continue; const w = TAU * k / SIZE, ph = (k * k * 0.37) % 1 * 0.6, c = 2 * Math.cos(w); let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w); for (let i = 0; i <= SIZE; i++) { const y = c * y1 - y2; t[i] += y * a; y2 = y1; y1 = y; } }
  let e = 0; for (let i = 0; i < SIZE; i++) e += t[i] * t[i]; e = 1 / Math.sqrt(e / SIZE); for (let i = 0; i <= SIZE; i++) t[i] *= e; tables.set(key, t); return t;
}
export const read = (t, p) => { const x = (p - Math.floor(p)) * SIZE, i = x | 0; return t[i] + (t[i + 1] - t[i]) * (x - i); };
