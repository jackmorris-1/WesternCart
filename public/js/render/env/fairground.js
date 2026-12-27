// Things you find lying about a fairground that has come adrift. Each takes a Mesher and a frame. Lullaby Fair builds itself out of these, and its dangers wear the same paint.
import { C, shade, mixc, mat, quad2, I0 } from './courseKit.js';

export const P = { lav: C('#b89cf4'), plum: C('#5a3a9a'), peach: C('#ffb08a'), rose: C('#ff7fa8'), mint: C('#7fe6b8'), teal: C('#2fa8a0'), cream: C('#fff2df'), gold: C('#ffc84a'), red: C('#f0506a'), ink: C('#2a1c4c'), chrome: C('#cfd8f0'), rust: C('#c8694a'), sky: C('#8ec8ff') };
export const CANDY = [P.rose, P.mint, P.gold, P.lav, P.peach, P.sky];
const at = (F, m) => (x, y, z) => F.v(m, x, y, z);

// A carved horse at full stretch, still on its brass pole. About three metres nose to tail, standing at the origin, facing +z.
export function gallop(F, m, { coat = P.cream, mane = P.rose, cloth = P.teal, pole = true } = {}) {
  const V = at(F, m), T = (pts, rad, c, seg = 7) => F.tube(pts.map((p) => V(...p)), rad, seg, c), hoof = P.gold;
  T([[0, 1.62, -1.35], [0, 1.72, -1.05], [0, 1.6, -0.5], [0, 1.52, 0.1], [0, 1.6, 0.65], [0, 1.78, 1.0]], [0.12, 0.42, 0.47, 0.44, 0.46, 0.3], coat, 9); // barrel and quarters
  T([[0, 1.62, 0.7], [0, 2.1, 1.12], [0, 2.52, 1.3], [0, 2.7, 1.38]], [0.4, 0.29, 0.21, 0.16], coat, 8); // neck
  T([[0, 2.74, 1.22], [0, 2.66, 1.5], [0, 2.42, 1.86], [0, 2.3, 2.02]], [0.13, 0.21, 0.13, 0.09], coat, 7); // head
  for (const e of [-1, 1]) {
    F.tri(V(e * 0.05, 2.82, 1.26), V(e * 0.17, 2.8, 1.3), V(e * 0.13, 3.06, 1.24), coat); F.tri(V(e * 0.17, 2.8, 1.3), V(e * 0.05, 2.82, 1.26), V(e * 0.13, 3.06, 1.24), coat);
    F.box(m, e * 0.17, 2.6, 1.56, 0.07, 0.08, 0.1, P.ink);
    T([[e * 0.24, 1.6, 0.72], [e * 0.27, 1.3, 1.32], [e * 0.27, 1.02, 1.62 + e * 0.12]], [0.19, 0.12, 0.08], coat, 6); T([[e * 0.27, 1.02, 1.62 + e * 0.12], [e * 0.27, 0.72, 1.36 + e * 0.12]], [0.09, 0.08], coat, 6); T([[e * 0.27, 0.74, 1.38 + e * 0.12], [e * 0.27, 0.58, 1.3 + e * 0.12]], [0.1, 0.13], hoof, 6); // front legs tucked
    T([[e * 0.24, 1.66, -0.95], [e * 0.28, 1.2, -1.2], [e * 0.28, 1.0, -1.72 - e * 0.1]], [0.25, 0.14, 0.09], coat, 6); T([[e * 0.28, 1.0, -1.72 - e * 0.1], [e * 0.28, 0.62, -2.02 - e * 0.1]], [0.09, 0.08], coat, 6); T([[e * 0.28, 0.64, -2 - e * 0.1], [e * 0.28, 0.5, -2.14 - e * 0.1]], [0.1, 0.13], hoof, 6); // hind legs kicked out
    quad2(F, V(e * 0.47, 1.88, -0.42), V(e * 0.45, 1.86, 0.42), V(e * 0.52, 1.18, 0.3), V(e * 0.54, 1.2, -0.3), cloth);
    F.beam(V(e * 0.2, 2.62, 1.44), V(e * 0.36, 2.02, 0.5), 0.05, P.red);
  }
  F.box(m, 0, 1.98, -0.05, 0.62, 0.14, 0.86, P.red); F.box(m, 0, 2.06, -0.42, 0.56, 0.24, 0.14, P.gold); F.box(m, 0, 1.42, 1.02, 0.66, 0.14, 0.14, P.gold);
  for (let i = 0; i < 6; i++) { const f = i / 5, y = 2.86 - f * 1.0, z = 1.24 - f * 0.72; quad2(F, V(0, y, z), V(0, y - 0.2, z - 0.14), V(0.1, y - 0.12, z - 0.62), V(-0.06, y + 0.16, z - 0.42), i % 2 ? mane : shade(mane, 0.82)); }
  for (let i = 0; i < 3; i++) quad2(F, V((i - 1) * 0.07, 1.8, -1.3), V((i - 1) * 0.14, 1.62, -1.42), V((i - 1) * 0.3, 1.2 + i * 0.12, -2.4), V((i - 1) * 0.24, 1.74, -2.2), i % 2 ? shade(mane, 0.82) : mane);
  if (pole) { T([[0, -0.6, 0], [0, 4.7, 0]], [0.075, 0.075], P.gold, 6); T([[0, 4.7, 0], [0, 4.95, 0], [0, 5.2, 0]], [0.075, 0.2, 0], P.gold, 6); }
}

// A teacup you could sit in, saucer and all. Two metres or so across the rim.
export function teacup(F, m, k = 1, a = P.rose, b = P.cream) {
  const V = at(F, m), n = 14, col = (c, d) => (i, j) => (j % 2 ? c : d);
  F.tube([[0, 0.02, 0], [0, 0.1, 0], [0, 0.32, 0]].map((p) => V(p[0] * k, p[1] * k, p[2] * k)), [1.1 * k, 2.1 * k, 2.35 * k], n, col(P.gold, b)); F.tube([[0, 0.33, 0], [0, 0.34, 0]].map((p) => V(0, p[1] * k, 0)), [2.35 * k, 0], n, b);
  F.tube([0.3, 0.5, 1.05, 1.7, 2.15].map((y) => V(0, y * k, 0)), [0.75, 1.25, 1.62, 1.72, 1.9].map((q) => q * k), n, (i, j) => (i === 3 ? P.gold : (j >> 1) % 2 ? a : b));
  F.tube([V(0, 2.15 * k, 0), V(0, 1.8 * k, 0), V(0, 1.3 * k, 0)], [1.9 * k, 1.55 * k, 0], n, shade(a, 0.62));
  const h = Array.from({ length: 8 }, (_, i) => { const q = -1.2 + (i / 7) * 2.4; return V((1.62 + Math.cos(q) * 0.85) * k, (1.25 + Math.sin(q) * 0.62) * k, 0); }); F.tube(h, h.map(() => 0.15 * k), 6, P.gold);
  F.tube([V(0, 1.2 * k, 0), V(0, 2.25 * k, 0)], [0.1 * k, 0.1 * k], 6, P.chrome); F.tube([V(0, 2.25 * k, 0), V(0, 2.35 * k, 0)], [0.6 * k, 0.55 * k], 10, P.chrome); F.tube([V(0, 2.35 * k, 0), V(0, 2.36 * k, 0)], [0.55 * k, 0], 10, P.ink);
}

// A pair of swing chairs on long chains, hanging down from the origin.
export function chairs(F, m, len = 12.4) {
  const V = at(F, m); F.beam(V(-1.3, 0, 0), V(1.3, 0, 0), 0.2, P.gold);
  for (const x of [-0.95, 0.95]) { const y = -len; for (const e of [-1, 1]) for (const z of [-0.42, 0.42]) F.beam(V(x + e * 0.24, 0, 0), V(x + e * 0.56, y + 0.6, z), 0.07, P.chrome);
    const a = x < 0 ? P.red : P.teal; F.box(m, x, y - 0.1, 0, 1.24, 0.18, 1.1, a, true); F.tube([V(x, y + 0.05, -0.5), V(x, y + 0.7, -0.62), V(x, y + 1.3, -0.62)], [0.62, 0.66, 0.4], 8, a); for (const e of [-1, 1]) F.box(m, x + e * 0.6, y + 0.36, 0.1, 0.12, 0.12, 1, P.gold); F.beam(V(x - 0.62, y + 0.5, 0.56), V(x + 0.62, y + 0.5, 0.56), 0.1, P.gold); F.box(m, x, y - 0.34, 0.1, 0.8, 0.26, 0.6, shade(a, 0.7)); for (let i = 0; i < 5; i++) quad2(F, V(x - 0.6 + i * 0.25, y - 0.1, 0.57), V(x - 0.38 + i * 0.25, y - 0.1, 0.57), V(x - 0.42 + i * 0.25, y - 0.46, 0.62), V(x - 0.56 + i * 0.25, y - 0.46, 0.62), i % 2 ? P.cream : P.gold); }
}

// A big top. Printed stripes, a scalloped edge, a sagging roof, a slack guy rope at each corner and a flag.
export function tent(F, m, R, h, a, b, n = 16) {
  const V = at(F, m), stripe = (i, j) => (j % 2 ? a : b), dark = (i, j) => shade(j % 2 ? a : b, 0.86);
  F.tube([V(0, -3, 0), V(0, 0, 0), V(0, h * 0.42, 0)], [R * 0.93, R * 0.92, R * 0.95], n, dark);
  F.tube([V(0, h * 0.36, 0), V(0, h * 0.44, 0), V(0, h * 0.6, 0), V(0, h * 0.82, 0), V(0, h * 1.12, 0), V(0, h * 1.16, 0)], [R * 1.1, R * 1.08, R * 0.62, R * 0.28, R * 0.08, 0], n, stripe);
  for (let j = 0; j < n; j++) { const q = (j / n) * 6.283, p = ((j + 1) / n) * 6.283, e = (q + p) / 2, r = R * 1.1; const A = V(Math.cos(q) * r, h * 0.38, Math.sin(q) * r), B = V(Math.cos(p) * r, h * 0.38, Math.sin(p) * r), D = V(Math.cos(e) * r * 1.01, h * 0.29, Math.sin(e) * r * 1.01), c = j % 2 ? P.gold : a; F.tri(A, B, D, c); F.tri(B, A, D, c); }
  for (let j = 0; j < 4; j++) { const q = j * 1.571 + 0.4; F.beam(V(Math.cos(q) * R * 1.08, h * 0.44, Math.sin(q) * R * 1.08), V(Math.cos(q) * R * 1.5, 0.3, Math.sin(q) * R * 1.5), 0.09, P.cream); }
  F.beam(V(0, h * 1.1, 0), V(0, h * 1.42, 0), 0.16, P.gold); quad2(F, V(0, h * 1.42, 0), V(0, h * 1.28, 0), V(R * 0.32, h * 1.3, R * 0.05), V(R * 0.3, h * 1.38, R * 0.05), a);
  quad2(F, V(-R * 0.2, 0, R * 0.935), V(R * 0.2, 0, R * 0.935), V(R * 0.06, h * 0.34, R * 0.95), V(-R * 0.06, h * 0.34, R * 0.95), P.ink); // the way in, wide open
}

// A kiddie rocket off a coin-op ride, patched with whatever was about. Points up along +y, tipped by its frame.
export function rocket(F, Gl, m, k = 1, a = P.red) {
  const V = (x, y, z) => F.v(m, x * k, y * k, z * k); F.tube([V(0, 0, 0), V(0, 0.8, 0), V(0, 3, 0), V(0, 5.2, 0), V(0, 6.6, 0), V(0, 7.8, 0)], [0.75, 1.15, 1.5, 1.35, 0.85, 0].map((q) => q * k), 12, (i, j) => (i === 0 ? P.ink : i >= 4 ? a : i === 3 && j % 3 ? P.chrome : j % 4 === 1 && i === 2 ? P.rust : i === 1 && j % 2 ? P.mint : P.chrome));
  for (let i = 0; i < 3; i++) { const q = i * 2.094 + 0.5, X = Math.cos(q), Z = Math.sin(q); quad2(F, V(X * 1.1, 0.7, Z * 1.1), V(X * 1.4, 3, Z * 1.4), V(X * 2.7, 0.9, Z * 2.7), V(X * 2.8, -0.9, Z * 2.8), a); F.beam(V(X * 2.8, -0.9, Z * 2.8), V(X * 2.8, 0.3, Z * 2.8), 0.22 * k, P.gold); }
  F.tube([V(0, 4.1, 1.15), V(0, 4.1, 1.55)], [0.62 * k, 0.55 * k], 10, P.gold); Gl.tube([V(0, 4.1, 1.56), V(0, 4.1, 1.6)], [0.42 * k, 0], 10, P.mint);
  for (let i = 0; i < 4; i++) { const q = i * 1.7 + 0.9; F.box(m.clone().multiply(mat(Math.cos(q) * 1.36 * k, (1.5 + i * 0.72) * k, Math.sin(q) * 1.36 * k, -q + 1.571)), 0, 0, 0, 0.9 * k, 0.62 * k, 0.12 * k, [P.rust, P.lav, P.gold, P.teal][i]); }
}

// A flight of stairs that goes up and stops. Chequered treads, brass rail down one side, nothing under it.
export function stairs(F, m, n = 14, w = 3.4, a = P.cream, b = P.lav, rise = 0.62, run = 0.86) {
  const V = at(F, m); for (let i = 0; i < n; i++) { F.box(m, 0, i * rise, i * run, w, 0.24, run * 1.06, i % 2 ? a : b, true); F.box(m, 0, i * rise - rise * 0.7, i * run + run * 0.42, w * 0.94, rise * 0.72, 0.12, shade(P.lav, 0.8)); if (i % 2 === 0) for (const e of [-1, 1]) F.beam(V(e * w * 0.47, i * rise, i * run), V(e * w * 0.47, i * rise + 1.35, i * run), 0.09, P.gold); }
  for (const e of [-1, 1]) { F.beam(V(e * w * 0.47, 1.35, 0), V(e * w * 0.47, (n - 1) * rise + 1.35, (n - 1) * run), 0.15, P.gold); F.beam(V(e * w * 0.4, -rise, 0), V(e * w * 0.4, (n - 1.6) * rise, (n - 1) * run), 0.34, P.plum); }
}

// A front door with no house. Stands a little open and there is light behind it.
export function door(F, Gl, m, k = 1, c = P.red) {
  const B = (x, y, z, a, b, d, q) => F.box(m, x * k, y * k, z * k, a * k, b * k, d * k, q); B(0, -0.6, 0.2, 3.6, 0.7, 2.2, P.cream); for (const e of [-1, 1]) { B(e * 1.35, 0, 0, 0.36, 4.7, 0.5, P.cream); B(e * 1.35, 4.5, 0, 0.62, 0.3, 0.7, P.gold); } B(0, 4.6, 0, 3.5, 0.42, 0.62, P.cream); B(0, 5, 0, 2.6, 0.3, 0.5, P.lav);
  Gl.box(m, 0, 0.05 * k, -0.08 * k, 2.3 * k, 4.5 * k, 0.06 * k, C('#ffe9a8')); const d = m.clone().multiply(mat(-1.15 * k, 0, 0.1 * k, -0.95)); const D = (x, y, z, a, b, e, q) => F.box(d, x * k, y * k, z * k, a * k, b * k, e * k, q); D(1.12, 0.05, 0, 2.24, 4.45, 0.16, c); for (const y of [0.45, 2.5]) for (const x of [0.62, 1.62]) D(x, y, 0.1, 0.72, 1.6, 0.08, shade(c, 0.78)); D(2.02, 2.1, 0.16, 0.18, 0.18, 0.2, P.gold);
}

// Dead televisions. Each screen goes in S as [four corners] and is painted later by whoever is looking.
export function telly(F, S, m, w, seed, shell) {
  const h = w * 0.8, d = w * 0.7; F.tag = 48000; F.box(m, 0, 0, 0, w, h, d, shell, true); F.tag = 65535; F.box(m, 0, h * 0.06, d * 0.5, w * 0.94, h * 0.88, 0.1, shade(shell, 0.6)); const V = at(F, m), z = d * 0.5 + 0.12, x0 = -w * 0.43, x1 = w * 0.24, y0 = h * 0.14, y1 = h * 0.86; S.push([V(x0, y0, z), V(x1, y0, z), V(x1, y1, z), V(x0, y1, z), seed]);
  for (const y of [0.66, 0.4]) F.box(m, w * 0.35, h * y, z - 0.05, w * 0.11, w * 0.11, 0.14, P.gold); for (let i = 0; i < 3; i++) F.box(m, w * 0.35, h * (0.14 + i * 0.07), z - 0.05, w * 0.15, h * 0.03, 0.08, P.ink);
}
export const stackTellies = (F, S, m, r, { cols = 3, rows = 4, w = 3 } = {}) => { let s = 0; for (let j = 0; j < rows; j++) { const n = Math.max(1, cols - Math.floor(j * cols / rows * (0.6 + r() * 0.5))); for (let i = 0; i < n; i++) { const q = w * (0.86 + r() * 0.2), f = m.clone().multiply(mat((i - (n - 1) / 2) * w * 1.06, j * w * 0.8 - 0.4, (r() - 0.5) * 0.8, (r() - 0.5) * 0.5)); telly(F, S, f, q, r() * 50 + s++, [P.plum, P.rust, P.lav, P.teal, P.cream][Math.floor(r() * 5)]); if (j === rows - 1 || i >= n - 1 && r() < 0.5) for (const e of [-1, 1]) F.beam(F.v(f, 0, q * 0.8, 0), F.v(f, e * w * 0.4, q * 0.8 + w * 0.6, 0), 0.08, P.chrome); } } };
