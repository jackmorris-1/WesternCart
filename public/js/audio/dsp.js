// The small kit every sound is built from. Used by sound.js, impacts.js, hooves.js and voices.js.
export const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 1234567; export const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296), noise = () => rnd() * 2 - 1;
class SVF { // state-variable filter, safe to sweep
  constructor(sr) { this.sr = sr; this.a = this.b = this.f = this.q = 0; }
  run(x, f, q = 0.7) { if (f !== this.f || q !== this.q) { this.f = f; this.q = q; this.g = Math.tan(Math.PI * Math.min(f, this.sr * 0.45) / this.sr); this.k = 1 / q; this.c = 1 / (1 + this.g * (this.g + this.k)); } const g = this.g, k = this.k, a1 = this.c, v3 = x - this.b, v1 = a1 * this.a + g * a1 * v3, v2 = this.b + g * v1; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.lp = v2; this.bp = v1 * k; this.hp = x - k * v1 - v2; return this; }
}
export const filt = (sr) => new SVF(sr);
export const env = (t, a, d) => (t < 0 ? 0 : t < a ? t / a : Math.exp(-(t - a) / d));
export const hump = (t, dur, up = 0.2) => (t < 0 || t > dur ? 0 : t < dur * up ? t / (dur * up) : 0.5 + 0.5 * Math.cos(Math.PI * (t - dur * up) / (dur * (1 - up))));
export const modes = (list) => { const ph = list.map(() => rnd() * 0.4); return (t) => { let s = 0; for (let i = 0; i < list.length; i++) { const [f, a, d] = list[i]; s += a * Math.sin(TAU * f * t + ph[i]) * Math.exp(-t / d); } return s; }; };
// Buzzy voice source from a running phase: rich but band-limited enough to not alias badly.
export const reed = (p, n, tilt) => { let s = 0; for (let k = 1; k <= n; k++) s += Math.sin(TAU * p * k) / k ** tilt; return s; };

// ---------- pieces for anything that hits anything ----------
// A dead weight landing: the pitch drops as it gives. Driven hard on purpose, so the punch is still there on a laptop speaker that can't play the bottom of it.
export const weight = (sr, lo, drop, fast, decay, drive = 2) => { let p = 0; return (t) => { if (t < 0) return 0; p += (lo + drop * Math.exp(-t * fast)) / sr; return Math.tanh(drive * Math.sin(TAU * p) * env(t, 0.0015, decay)); }; };
// Bits flying: n little knocks scattered over a stretch of time, thinning out.
export const bits = (n, from, over, lo, hi, d = 0.007, bunch = 1.6) => { const B = Array.from({ length: n }, () => ({ at: from + rnd() ** bunch * over, f: lo + rnd() ** 1.5 * (hi - lo), a: 0.25 + rnd() * 0.75, d: d * (0.6 + rnd() * 0.9) })); return (t) => { let s = 0; for (const b of B) { const u = t - b.at; if (u > 0 && u < b.d * 7) s += Math.sin(TAU * b.f * u) * Math.exp(-u / b.d) * b.a; } return s; }; };
// Something that catches and lets go over and over: leather creaking, planks groaning, iron dragged over stone.
export const slip = (sr, rate, wander, sharp = 9) => { let p = 0, r = rate; return (k = 1) => { p += (r * k) / sr; if (p >= 1) { p -= 1; r = rate * (1 + wander * noise()); } return Math.exp(-p * sharp) * (0.7 + 0.3 * noise()); }; };
