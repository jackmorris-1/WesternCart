// A spray-can alphabet drawn from scratch: every letter is a bare skeleton that gets dressed in outline, fill, shine, shadow and drips.
const G = {
  A: [6, 'M0 10L3 0L6 10M1.2 6.6L4.8 6.6'], B: [5.4, 'M0 0L0 10M0 0C7 0 7 4.8 0 4.8C8 4.8 8 10 0 10'], C: [6, 'M6 2C4 -1.2 0 0 0 5C0 10 4 11.2 6 8'], D: [5.8, 'M0 0L0 10C8 10 8 0 0 0'], E: [5.4, 'M5.4 0L0 0L0 10L5.4 10M0 5L4.4 5'], F: [5.2, 'M5.4 0L0 0L0 10M0 5L4.4 5'],
  G: [6, 'M6 2C4 -1.2 0 0 0 5C0 10.6 6 11 6 6L3.6 6'], H: [6, 'M0 0L0 10M6 0L6 10M0 5L6 5'], I: [0.6, 'M0.3 0L0.3 10'], J: [5, 'M5 0L5 7C5 11 0 11 0 7.4'], K: [5.8, 'M0 0L0 10M5.8 0L0.4 5.4L5.8 10'], L: [5, 'M0 0L0 10L5 10'], M: [7.2, 'M0 10L0 0L3.6 6L7.2 0L7.2 10'],
  N: [6, 'M0 10L0 0L6 10L6 0'], O: [6, 'M3 0C-1 0 -1 10 3 10C7 10 7 0 3 0Z'], P: [5.4, 'M0 10L0 0C8 0 8 5.6 0 5.6'], Q: [6, 'M3 0C-1 0 -1 10 3 10C7 10 7 0 3 0ZM3.6 7L6.4 10.6'], R: [5.6, 'M0 10L0 0C8 0 8 5.6 0 5.6M2 5.6L5.8 10'],
  S: [6, 'M5.8 1.6C5 -0.6 0 -0.6 0.2 2.6C0.4 5.4 5.8 4.6 5.8 7.4C5.8 10.8 0.6 10.8 0 8.2'], T: [6.4, 'M0 0L6.4 0M3.2 0L3.2 10'], U: [6, 'M0 0L0 6.5C0 11.2 6 11.2 6 6.5L6 0'], V: [6, 'M0 0L3 10L6 0'], W: [8.4, 'M0 0L2 10L4.2 3.6L6.4 10L8.4 0'], X: [6, 'M0 0L6 10M6 0L0 10'],
  Y: [6, 'M0 0L3 5L6 0M3 5L3 10'], Z: [6, 'M0 0L6 0L0 10L6 10'], 0: [5.6, 'M2.8 0C-1 0 -1 10 2.8 10C6.6 10 6.6 0 2.8 0Z'], 1: [2.4, 'M0 2L2.2 0L2.2 10'], 5: [5.4, 'M5.2 0L0.6 0L0.2 4.4C6.8 2.8 7 10.4 0 9.6'], 8: [5.6, 'M2.8 4.7C-1 4.7 -0.6 0 2.8 0C6.2 0 6.6 4.7 2.8 4.7C-1.6 4.7 -1.2 10 2.8 10C6.8 10 7.2 4.7 2.8 4.7Z'], 9: [5.4, 'M5.2 4C4 6.8 0 6 0.2 3C0.6 -1 5.4 -1 5.4 3.4L4 10'],
  3: [5.6, 'M0.2 1.4C2 -0.8 5.4 -0.4 5.2 2.4C5 4.6 3.4 4.8 2 4.8C4 4.8 5.8 5.2 5.6 7.6C5.4 10.8 1.6 10.8 0 8.6'], 7: [5.4, 'M0 0L5.4 0L2 10'], '^': [5, 'M0 4L2.5 0L5 4M2.5 0L2.5 10'], '!': [0.8, 'M0.4 0L0.4 6.4M0.4 9.6L0.4 9.7'], '?': [5, 'M0 2.4C0.4 -1 5.2 -0.8 5 2.8C4.8 5 2.5 4.6 2.5 7M2.5 9.6L2.5 9.7'], '.': [0.6, 'M0.3 9.6L0.3 9.7'], "'": [0.6, 'M0.4 0L0.1 2'], '&': [6.4, 'M6.4 10L1.4 3C0 0.8 4.6 -1.6 4.4 1.8C4.2 4 0 4.6 0 7.4C0 10.8 5 11 6.2 5.6'], '-': [3.4, 'M0 5.4L3.4 5.4'], ' ': [2.4, ''],
};
const cache = {}; const path = (c) => (cache[c] ||= new Path2D(G[c]?.[1] || '')), wide = (c) => G[c]?.[0] ?? 3;
// Lay a word into a box. Returns one { p, m } per letter: its skeleton and where to draw it.
export function lay(word, x, y, w, h, r, { gap = 2, bounce = 0.5, tilt = 0.08, skew = 0, arc = 0, tall = 1 } = {}) {
  const cs = [...word], tot = cs.reduce((a, c) => a + wide(c) + gap, -gap), k = Math.min(w / tot, h / 10), out = []; let cx = x + (w - tot * k) / 2; const st = Math.min(tall, h / (10 * k)), y0 = y + (h - 10 * k) / 2;
  cs.forEach((c, i) => { const q = cs.length > 1 ? i / (cs.length - 1) - 0.5 : 0, a = (r() - 0.5) * 2 * tilt + q * arc, s = 1 + (r() - 0.5) * 0.16 * bounce, wd = wide(c), m = new DOMMatrix().translate(cx + (wd / 2) * k, y0 + 5 * k + (r() - 0.5) * k * bounce * 1.6 + q * q * arc * k * 26).rotate((a * 180) / Math.PI).skewX(skew).scale(k * s, k * s * st).translate(-wd / 2, -5); if (c !== ' ') out.push({ p: path(c), m, k: k * s, wd, c }); cx += (wd + gap) * k; });
  out.k = k; out.st = st; return out;
}
export const run = (g, L, w, dx = 0, dy = 0) => { for (const l of L) { g.save(); g.translate(dx, dy); g.transform(l.m.a, l.m.b, l.m.c, l.m.d, l.m.e, l.m.f); g.lineWidth = w; g.stroke(l.p); g.restore(); } };
export function plain(g, word, x, y, w, h, col, r, { t = 1.7, cap = 'butt', join = 'miter', ...o } = {}) { const L = lay(word, x, y, w, h, r, { bounce: 0, tilt: 0, gap: 1.3 + t, ...o }); g.strokeStyle = col; g.lineCap = cap; g.lineJoin = join; g.miterLimit = 3; run(g, L, t); return L; }
export function drip(g, x, y, l, w, col) { g.strokeStyle = g.fillStyle = col; g.lineCap = 'round'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + l); g.stroke(); g.beginPath(); g.ellipse(x, y + l, w * 0.8, w * 1.15, 0, 0, 7); g.fill(); }
export function fuzz(g, x, y, R, col, r, n = 40, a = 0.55) { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, col); q.addColorStop(1, `${col}00`); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); g.globalAlpha = 0.8; g.fillStyle = col; for (let i = 0; i < n; i++) { const t = r() * 6.28, d = R * (0.35 + r() * 0.75), s = 0.6 + r() * r() * 3.4; g.fillRect(x + Math.cos(t) * d, y + Math.sin(t) * d, s, s); } g.globalAlpha = 1; }
let scratch; const side = (w, h) => { scratch ||= document.createElement('canvas'); if (scratch.width < w || scratch.height < h) { scratch.width = Math.max(scratch.width, w); scratch.height = Math.max(scratch.height, h); } const g = scratch.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, scratch.width, scratch.height); return g; };
export const dropScratch = () => { scratch = null; };
// The full piece. pal: { glow, back, line, key, fill: [a, b, c] , pop }
export function piece(g, lines, x, y, w, h, pal, r, { block = false, skew = 0, arc = 0 } = {}) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); lines = [].concat(lines);
  const ink = pal.line || '#140810', n = lines.length, pad = h * 0.13, lh = (h - pad * 2) / n, T = block ? 2.5 : 3.1, gap = block ? 3 : 2.7;
  for (let i = 0; i < 9; i++) fuzz(g, x + h * 0.36 + ((w - h * 0.72) * i) / 8, y + h * (0.36 + r() * 0.28), h * (0.24 + r() * 0.11), i % 3 ? pal.glow : pal.back, r, 26, 0.75); // cloud behind the letters
  const all = lines.map((s, i) => lay(s, x + pad * 1.25, y + pad * (n > 1 ? 0.95 : 1.35) + lh * i, w - pad * 2.5, lh * (n > 1 ? 0.76 : 0.72), r, { gap, bounce: block ? 0.5 : 1, tilt: block ? 0.05 : 0.09, skew, arc, tall: 1.75 })); const caps = () => { g.lineCap = block ? 'square' : 'round'; g.lineJoin = block ? 'miter' : 'round'; g.miterLimit = 2.2; };
  for (const L of all) { caps(); const d = L.k * 0.16; g.strokeStyle = pal.key; run(g, L, T + 2.7); g.strokeStyle = ink; for (let e = 9; e > 0; e--) run(g, L, T + 1.3, e * d, e * d * 0.9); g.strokeStyle = pal.back; for (let e = 7; e > 3; e--) run(g, L, T + 0.3, e * d, e * d * 0.9); g.strokeStyle = ink; run(g, L, T + 1.35); }
  // fill: letter over letter on a side sheet, then pattern sprayed only where there is already paint
  const s = side(Math.ceil(w), Math.ceil(h)); s.translate(-x, -y); s.lineCap = block ? 'square' : 'round'; s.lineJoin = block ? 'miter' : 'round'; s.miterLimit = 2.2;
  for (const L of all) for (const l of L) { s.strokeStyle = ink; run(s, [l], T + 0.7); s.strokeStyle = pal.fill[0]; run(s, [l], T); }
  s.globalCompositeOperation = 'source-atop'; all.forEach((L, li) => { const k = L.k, ty = L[0].m.f + 5 * k * 0 - 5 * k, y0 = y + pad + lh * li, gr = s.createLinearGradient(0, y0, 0, y0 + lh * 0.8); gr.addColorStop(0, `${pal.fill[1]}`); gr.addColorStop(0.42, `${pal.fill[1]}00`); gr.addColorStop(0.6, `${pal.fill[2]}00`); gr.addColorStop(1, pal.fill[2]); s.globalAlpha = 0.95; s.fillStyle = gr; s.fillRect(x, y0 - pad, w, lh + pad); s.fillStyle = ink; s.globalAlpha = 0.5; const c = k * 0.62; for (let j = 0; j < 9; j++) for (let i = 0; i < w / c; i++) { const R = c * 0.4 * (1 - j / 9); s.beginPath(); s.arc(x + (i + (j % 2) / 2) * c, y0 + lh * 0.76 - j * c * 0.8, R, 0, 7); s.fill(); }
    s.globalAlpha = 0.9; s.strokeStyle = pal.pop; s.lineWidth = k * 0.34; s.lineJoin = 'miter'; s.beginPath(); for (let i = 0; i <= w / k; i++) s.lineTo(x + i * k, y0 + lh * 0.43 + (i % 2 ? k * 0.75 : 0)); s.stroke(); });
  s.globalAlpha = 1; s.globalCompositeOperation = 'source-over'; g.drawImage(scratch, 0, 0, w, h, x, y, w, h);
  for (const L of all) { // drips, then shine
    for (const l of L) if (r() < 0.6) { const q = l.m.transformPoint(new DOMPoint(l.wd * (r() < 0.5 ? 0.05 : 0.9), 10.6)); drip(g, q.x, q.y, L.k * (1.2 + r() * r() * 5), L.k * (0.3 + r() * 0.25), r() < 0.6 ? pal.fill[2] : ink); }
    g.strokeStyle = '#fffdf0'; g.lineCap = 'round'; g.lineJoin = 'round'; for (const l of L) { g.save(); g.setLineDash([2.4, 1.1, 0.5, 40]); run(g, [l], 0.5, -L.k * 0.62, -L.k * 0.62); g.restore(); }
    const f = L[Math.floor(r() * L.length)], q = f.m.transformPoint(new DOMPoint(0, 0)); star(g, q.x - L.k * 0.6, q.y - L.k * 0.8, L.k * 2.1, '#fffdf0'); }
  g.restore();
}
export function star(g, x, y, R, col, n = 4, q = 0.16) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI - Math.PI / 2, d = i % 2 ? R * q : R; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.fill(); }
// A quick signature with a fat marker: slanted nib, underline, a few runs.
export function tag(g, word, x, y, w, h, col, r, under = true) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const L = lay(word, x + w * 0.09, y + h * 0.16, w * 0.82, h * 0.52, r, { gap: 1.5, bounce: 1.7, tilt: 0.14, skew: -14 }), k = L.k; fuzz(g, x + w / 2, y + h * 0.45, h * 0.42, col, r, 60, 0.2); g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round'; for (let i = -3; i <= 3; i++) run(g, L, 0.75, i * k * 0.13, -i * k * 0.13);
  if (under) for (let i = -2; i <= 2; i++) { g.lineWidth = k * 0.5; g.beginPath(); g.moveTo(x + w * 0.9, y + h * 0.74 + i * 2); g.quadraticCurveTo(x + w * 0.3, y + h * 0.74, x + w * 0.1, y + h * 0.84 + i * 2); g.quadraticCurveTo(x + w * 0.4, y + h * 0.8, x + w * 0.66, y + h * 0.87); g.stroke(); }
  for (let i = 0; i < 4; i++) { const l = L[Math.floor(r() * L.length)], q = l.m.transformPoint(new DOMPoint(l.wd * r(), 10)); drip(g, q.x, q.y, h * (0.06 + r() * 0.2), k * 0.36, col); } g.restore();
}
