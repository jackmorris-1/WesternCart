// A brush pen for canvas. Every line is a filled ribbon that swells and tapers, sometimes lifts off the paper, and sometimes runs dry at the end.
// Colour goes down first and a touch out of place, like a cheap poster print; the ink goes over the top where it belongs.
const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
export const INK = '#140a12', BONE = '#f6e6be';
const hx = (n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0'), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mixc = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => hx(lerp(v, q[i], t))).join(''); }, shade = (h, k) => '#' + rgb(h).map((v) => hx(v * k)).join('');

const bx = new Float32Array(400), by = new Float32Array(400); // smoothed points of the stroke being drawn
function spline(p, closed, per) { // Catmull-Rom through the points, no garbage
  const n = p.length, segs = closed ? n : n - 1; let m = 0; per = Math.max(1, Math.min(per, Math.floor(396 / segs)));
  for (let i = 0; i < segs && m < 390; i++) { const a = p[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = p[i], c = p[(i + 1) % n], d = p[closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
    for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t; bx[m] = 0.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * b[0] - a[0] - 3 * c[0] + d[0]) * t3); by[m++] = 0.5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t3); } }
  const e = closed ? p[0] : p[n - 1]; bx[m] = e[0]; by[m++] = e[1]; return m;
}
const BX = new Float32Array(400), BY = new Float32Array(400);
export class Pen {
  constructor(g, seed = 1) { this.g = g; this.r = rng(seed * 7919 + 13); for (let i = 0; i < 5; i++) this.r(); this.ink = INK; this.off = [0.011, -0.009]; this.k = 1; }
  // adds one ribbon to the open path. a, b = how blunt the ends are, peak = where it presses hardest, brk = chance the pen lifts, dry = splits at the tail
  rib(p, w, { a = 0.08, b = 0, peak = 0.35, brk = 0.25, dry = 0, closed = false, heavy = 0, per = 7, wob = 0.16, flat = false } = {}) {
    let m; if (flat) { m = 0; for (const q of p) { bx[m] = q[0]; by[m++] = q[1]; } if (closed) { bx[m] = p[0][0]; by[m++] = p[0][1]; } } else m = spline(p, closed, per); if (m < 2) return;
    const g = this.g, r = this.r, ph = r() * 9, f = 2 + r() * 3, gap = r() < brk ? 0.25 + r() * 0.55 : -9, gl = 0.03 + r() * 0.04, W = w * this.k * 0.5;
    let ar = 0; if (heavy) { for (let i = 0; i < m - 1; i++) ar += bx[i] * by[i + 1] - bx[i + 1] * by[i]; ar = Math.sign(ar) || 1; }
    for (let i = 0; i < m; i++) {
      const t = i / (m - 1), i0 = i ? i - 1 : closed ? m - 2 : 0, i1 = i < m - 1 ? i + 1 : closed ? 1 : m - 1; let tx = bx[i1] - bx[i0], ty = by[i1] - by[i0]; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
      let q = closed ? 0.8 : t < peak ? lerp(a, 1, Math.sin((t / peak) * 1.571)) : lerp(b, 1, Math.max(0, Math.cos(((t - peak) / (1 - peak)) * 1.571)) ** 0.8);
      q *= 1 + wob * Math.sin(t * f * TAU + ph); if (gap > 0) q *= sst(gl * 0.35, gl, Math.abs(t - gap)); if (heavy) q *= 1 + heavy * ar * (ty * 0.55 + tx * 0.83); q = Math.max(0, q) * W;
      const x = bx[i], y = by[i]; if (i) g.lineTo(x - ty * q, y + tx * q); else g.moveTo(x - ty * q, y + tx * q); BX[i] = x + ty * q; BY[i] = y - tx * q;
    }
    for (let i = m - 1; i >= 0; i--) g.lineTo(BX[i], BY[i]); g.closePath();
    if (dry && m > 6) { const e = m - 1, s = Math.floor(m * 0.62), dx = bx[e] - bx[s], dy = by[e] - by[s], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; for (const o of [-0.55, 0.15, 0.6]) { const u = 0.12 + r() * 0.5, x0 = bx[s] + dx * u + nx * o * W, y0 = by[s] + dy * u + ny * o * W, l = 0.5 + r() * 0.55, h = W * 0.13; g.moveTo(x0, y0); g.lineTo(x0 + dx * l * 0.5 + nx * h, y0 + dy * l * 0.5 + ny * h); g.lineTo(x0 + dx * l, y0 + dy * l); g.lineTo(x0 + dx * l * 0.5 - nx * h, y0 + dy * l * 0.5 - ny * h); g.closePath(); } }
  }
  line(p, w, o = {}) { const g = this.g; g.fillStyle = o.ink || this.ink; g.beginPath(); this.rib(p, w, o); g.fill(); }
  many(list, o = {}) { const g = this.g; g.fillStyle = o.ink || this.ink; g.beginPath(); for (const [p, w, q] of list) this.rib(p, w, q ? { ...o, ...q } : o); g.fill(); }
  trace(p, smooth) { const g = this.g; g.beginPath(); if (smooth) { const m = spline(p, true, 6); g.moveTo(bx[0], by[0]); for (let i = 1; i < m; i++) g.lineTo(bx[i], by[i]); } else p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); }
  // a flat colour shape printed slightly off, then its outline, heavier on the shadow side
  shape(p, fill, w = 0, o = {}) { const g = this.g, k = o.off ?? 1; if (fill) { g.save(); g.translate(this.off[0] * k, this.off[1] * k); this.trace(p, o.smooth); g.fillStyle = fill; g.fill(); g.restore(); } if (w) this.line(p, w, { closed: true, heavy: 0.45, brk: 0.35, flat: !o.smooth, ink: o.ink, ...o.line }); }
  disc(x, y, q, fill, w = 0, o) { const p = []; for (let i = 0; i < 9; i++) p.push([x + Math.cos(i * 0.698) * q, y + Math.sin(i * 0.698) * q]); this.shape(p, fill, w, { smooth: true, ...o }); }
  dots(x0, y0, x1, y1, s, col, size, ang = 0.6) { // Ben-Day dots; size(x, y) = 0..1
    const g = this.g, c = Math.cos(ang), n = Math.sin(ang), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) / 2; g.fillStyle = col; g.beginPath();
    for (let a = -R; a < R; a += s) for (let b = -R; b < R; b += s) { const x = mx + a * c - b * n, y = my + a * n + b * c; if (x < x0 || x > x1 || y < y0 || y > y1) continue; const q = typeof size === 'function' ? size(x, y) : size; if (q > 0.12) { const h = q * s * 0.5; g.moveTo(x + h, y); g.arc(x, y, h, 0, TAU); } } g.fill();
  }
  spray(x, y, rad, n, col, max = 0.012) { const g = this.g, r = this.r; g.fillStyle = col; g.beginPath(); for (let i = 0; i < n; i++) { const a = r() * TAU, d = rad * Math.sqrt(r()) * (0.5 + r() * 0.8), q = max * (0.15 + r() ** 4), X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d; g.moveTo(X + q, Y); g.arc(X, Y, q, 0, TAU); } g.fill(); }
  at(x, y, s, rot, fn, sy = s) { const g = this.g, o = this.off; g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, sy); this.off = [o[0] / Math.abs(s), o[1] / Math.abs(s)]; fn(this); this.off = o; g.restore(); }
}

// What the skin looks like from one direction: position, normal and paint sampled from the finished mesh onto a grid, so strokes can follow the real form.
export class Field {
  constructor(x0, x1, y0, y1, h) { this.x0 = x0; this.y0 = y0; this.h = h; this.w = Math.ceil((x1 - x0) / h) + 1; this.n = Math.ceil((y1 - y0) / h) + 1; const N = this.w * this.n; this.d = new Float32Array(N * 7); this.k = new Float32Array(N); this.x1 = x1; this.y1 = y1; this.o = new Float32Array(7); }
  add(x, y, nu, nv, no, r, g, b, ao) { const fx = (x - this.x0) / this.h, fy = (y - this.y0) / this.h; for (let j = Math.max(0, Math.ceil(fy - 1.6)); j <= Math.min(this.n - 1, fy + 1.6); j++) for (let i = Math.max(0, Math.ceil(fx - 1.6)); i <= Math.min(this.w - 1, fx + 1.6); i++) { const q = (i - fx) ** 2 + (j - fy) ** 2, w = Math.exp(-q * 1.6) * (0.05 + Math.max(0, no)), c = i + j * this.w, k = c * 7, D = this.d; D[k] += nu * w; D[k + 1] += nv * w; D[k + 2] += no * w; D[k + 3] += r * w; D[k + 4] += g * w; D[k + 5] += b * w; D[k + 6] += ao * w; this.k[c] += w; } }
  done() { const { d, k, w, n } = this; this.on = new Uint8Array(w * n); for (let i = 0; i < w * n; i++) if (k[i] > 0.02) { this.on[i] = 1; for (let q = 0; q < 7; q++) d[i * 7 + q] /= k[i]; }
    let front = []; for (let i = 0; i < w * n; i++) if (this.on[i]) front.push(i); // bleed colour outwards so nothing at an edge picks up bare paper
    const seen = this.on.slice(); while (front.length) { const nx = []; for (const c of front) for (const o of [1, -1, w, -w]) { const e = c + o; if (e < 0 || e >= w * n || seen[e] || (o === 1 && e % w === 0) || (o === -1 && c % w === 0)) continue; seen[e] = 1; for (let q = 0; q < 7; q++) d[e * 7 + q] = d[c * 7 + q]; nx.push(e); } front = nx; } return this; }
  at(x, y, out) { const fx = clamp((x - this.x0) / this.h, 0, this.w - 1.001), fy = clamp((y - this.y0) / this.h, 0, this.n - 1.001), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, c = i + j * this.w, D = this.d, w = this.w; for (let q = 0; q < 7; q++) out[q] = lerp(lerp(D[c * 7 + q], D[(c + 1) * 7 + q], u), lerp(D[(c + w) * 7 + q], D[(c + w + 1) * 7 + q], u), v); return this.on[Math.round(fx) + Math.round(fy) * w]; }
  tone(x, y) { const o = this.o; if (!this.at(x, y, o)) return -1; return clamp(1 - (0.42 + 0.42 * (o[0] * 0.3 + o[1] * 0.85 + o[2] * 0.42)) * lerp(0.62, 1, o[6]), 0, 1); } // 0 = full light, 1 = deep shade
  loops(thr, f = (x, y) => this.tone(x, y)) { // outlines of the area where f > thr, for cutting flat shapes of colour
    const { w, n, h, x0, y0 } = this, T = new Float32Array(w * n).fill(-1), next = new Map(), pt = new Map(), out = []; for (let j = 1; j < n - 1; j++) for (let i = 1; i < w - 1; i++) T[i + j * w] = f(x0 + i * h, y0 + j * h) - thr;
    const H = (i, j) => { const k = (i + j * w) * 2, a = T[i + j * w], b = T[i + 1 + j * w]; if (!pt.has(k)) pt.set(k, [x0 + (i + a / (a - b)) * h, y0 + j * h]); return k; }, V = (i, j) => { const k = (i + j * w) * 2 + 1, a = T[i + j * w], b = T[i + (j + 1) * w]; if (!pt.has(k)) pt.set(k, [x0 + i * h, y0 + (j + a / (a - b)) * h]); return k; };
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < w - 1; i++) { const m = (T[i + j * w] > 0) | ((T[i + 1 + j * w] > 0) << 1) | ((T[i + 1 + (j + 1) * w] > 0) << 2) | ((T[i + (j + 1) * w] > 0) << 3); if (!m || m === 15) continue; const E = (q) => (q === 0 ? H(i, j) : q === 1 ? V(i + 1, j) : q === 2 ? H(i, j + 1) : V(i, j)); for (const s of CASES[m]) next.set(E(s[0]), E(s[1])); }
    while (next.size) { const s = next.keys().next().value, L = []; let k = s; while (next.has(k)) { L.push(pt.get(k)); const q = next.get(k); next.delete(k); k = q; } if (L.length > 7) out.push(L); } return out;
  }
  // hatching that wraps the form: each stroke runs down the slope of the surface, towards its edge
  hatch(pen, { s = 0.03, lo = 0.5, w = 0.006, len = 0.09, ink, turn = 0, skip = 0.1, where, jit = 0.35 } = {}) {
    const o = this.o, r = pen.r, g = pen.g; g.fillStyle = ink || pen.ink; g.beginPath();
    for (let y = this.y0 + s; y < this.y1; y += s) for (let x = this.x0 + s; x < this.x1; x += s * 0.8) {
      const X = x + (r() - 0.5) * s * jit, Y = y + (r() - 0.5) * s * jit, t = this.tone(X, Y); if (t < lo || r() < skip || (where && !where(X, Y))) continue; const k = sst(lo, lo + 0.28, t), L = len * (0.4 + k * 0.7), p = [[X, Y]]; let px = X, py = Y, dx = 0, dy = 0;
      for (let i = 0; i < 4; i++) { if (!this.at(px, py, o)) break; let a = o[0], b = o[1] - 0.05; const q = Math.hypot(a, b) || 1; a /= q; b /= q; const c = Math.cos(turn), n = Math.sin(turn), ux = a * c - b * n, uy = a * n + b * c; dx = i ? lerp(dx, ux, 0.5) : ux; dy = i ? lerp(dy, uy, 0.5) : uy; px += dx * L * 0.25; py += dy * L * 0.25; p.push([px, py]); }
      if (p.length > 2) pen.rib(p, w * (0.5 + k * 0.8), { per: 3, a: 0.3, peak: 0.3, brk: 0 });
    } g.fill();
  }
}
const CASES = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 2], [1, 0]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 10: [[0, 3], [2, 1]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] };
export function canvas(w, h) { if (typeof document === 'undefined') { const c = new OffscreenCanvas(w, h); c.getContext('2d', { willReadFrequently: true }); return c; } const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
