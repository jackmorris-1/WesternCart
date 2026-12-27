// Carved country: cliffs with ledges and gullies, buttes, ridged mountains, broken boulders, full trees.
// Everything here is a grid of points handed to Mesher.surf, which rounds the light over it and tells the colour function how worn each spot is.
import { lerp, clamp, smooth } from '../../shared/track.js';
import { C, shade, mixc } from './geo.js';

const TAU = Math.PI * 2, SAND = C('#e8b878'), SNOW = C('#f8fbff'), BLUE = C('#9db8ec');
const ridge = (v) => 1 - Math.abs(v * 2 - 1); // noise folded into sharp crests
export const wear = (c, cv, k = 1) => shade(c, 1 + clamp(cv * k, -0.5, 0.34)); // corners rubbed pale, cracks packed with dirt

// How far a cliff stands back at s metres along it and y metres up. Hard beds stand proud and break into blocks, soft ones wash out into ledges, and rain cuts gullies down the lot.
export function cliff(nz, sd, h, { beds = 5, step = 2.6, cut = 1.9 } = {}) {
  const tops = [0], th = []; for (let i = 0; i < beds + 3; i++) { const t = (h / beds) * (0.62 + nz(i * 3.7, sd + 0.5) * 0.8); th.push(t); tops.push(tops[i] + t); }
  return (s, y) => {
    let b = 0; while (b < th.length - 1 && y > tops[b + 1]) b++; const f = clamp((y - tops[b]) / th[b], 0, 1);
    let o = 0; for (let i = 0; i <= b; i++) { const w = step * (0.15 + nz(s * 0.045 + i * 7.3, sd + i * 2.1) * 1.5); o += i < b ? w : w * smooth((f - 0.8) / 0.2) + f * 0.35 - Math.sin(f * Math.PI) * 0.4; }
    const bend = nz(y * 0.07, sd) * 5, g = ridge(nz((s + bend) * 0.13, sd + 3)), g2 = ridge(nz((s - bend) * 0.36, sd + 9 + b)), hi = 0.35 + 0.65 * clamp(y / h, 0, 1), row = Math.floor(y / 2.3), blk = nz.at(Math.floor(s / 2.7 + (row % 2) * 0.5), row + Math.floor(sd * 7));
    return o + g ** 5 * cut * 1.5 * hi + g2 ** 5 * cut * 0.5 + blk * 0.55 * (1 - smooth((f - 0.75) / 0.25)) + (nz(s * 0.7, y * 0.8 + sd) - 0.5) * 0.6;
  };
}
// Paint for bare rock: bands at the height they were laid down, dust on whatever is flat, dark varnish weeping down whatever is not.
export function rockPaint(S, nz, f = 0.16, dust = SAND) {
  return (p, n, cv, s = p[0] + p[2], k = 1) => {
    const y = p[1], q = y * f + nz.fbm(p[0] * 0.012, p[2] * 0.012, 2) * 2 + 60, i = Math.floor(q), c = mixc(S[i % S.length], S[(i + 1) % S.length], smooth((q - i - 0.5) / 0.5)), fine = nz(y * 1.35 + 9, s * 0.02), streak = nz.fbm(s * 0.42, y * 0.045, 3), up = smooth((n[1] - 0.45) / 0.4);
    let o = shade(c, k * (0.84 + fine * 0.3)); if (up < 1) o = shade(o, 1 - (1 - up) * 0.42 * smooth((streak - 0.5) / 0.16)); if (up > 0) o = mixc(o, dust, up * 0.42); return wear(o, cv, 0.85);
  };
}

// A flat-topped butte on its skirt of rubble. fine: 0 far off, 1 middle distance, 2 beside the trail.
export function butte(M, x, z, base, R, h, th, nz, r, fine) {
  const S = th.strata.map((q) => C(q)), g = C(th.ground), sx = 0.75 + r() * 0.6, rot = r() * TAU, sd = r() * 99, segs = fine === 2 ? clamp(Math.round((TAU * R) / 1.9), 40, 104) : fine ? 44 : 26, lv = fine === 2 ? 34 : fine ? 20 : 11, skirt = fine === 2 ? 8 : 4, L = TAU * R, cr = Math.cos(rot), sr = Math.sin(rot);
  const off = cliff(nz, sd, h * 0.72, { beds: R < 14 ? 3 : 4, step: Math.min(3.4, R * 0.085), cut: Math.min(3.2, R * 0.13) }), rough = fine ? 1 : 0.7, paint = rockPaint(S, nz, 0.16, mixc(g, SAND, 0.5)), rows = [], sk = h * 0.28;
  const at = (a, rr, y) => { const px = Math.cos(a) * rr * sx, pz = Math.sin(a) * rr; return [x + px * cr - pz * sr, base + y, z + px * sr + pz * cr]; };
  for (let i = 0; i <= skirt + lv + 2; i++) { const o = []; for (let k = 0; k < segs; k++) {
    const a = (k / segs) * TAU, s = (k / segs) * L, w = 1 + (nz.fbm(Math.cos(a) * 1.7 + sd, Math.sin(a) * 1.7 + sd, 3) - 0.5) * 1.05, F = (y) => { const e = smooth((k / segs - 0.86) / 0.14), q = off(s, y); return (e ? lerp(q, off(s - L, y), e) : q) * rough; };
    if (i < skirt) { const f = i / skirt, gu = ridge(nz(Math.cos(a) * 5 + sd, Math.sin(a) * 5)) ** 3; o.push(at(a, R * w * lerp(2.05, 1.06, f ** 0.8) - gu * R * 0.16 * Math.sin(f * 3.1), lerp(-6, sk, f ** 1.7) + (nz(k * 0.9, i * 1.3 + sd) - 0.5) * 1.4 * f)); }
    else if (i <= skirt + lv) { const f = (i - skirt) / lv, y = f * h * 0.72, rag = f > 0.99 ? (nz(k * 0.33, sd) - 0.5) * h * 0.05 : 0; o.push(at(a, Math.max(R * 0.3, R * w - F(y)), sk + y + rag)); }
    else { const j = i - skirt - lv; o.push(at(a, Math.max(R * 0.1, R * w - F(h * 0.72)) * (j === 1 ? 0.72 : 0.02), h * (j === 1 ? 1.012 : 1.02) + (j === 1 ? nz(k * 0.6, sd) * 0.8 : 0))); }
  } rows.push(o); }
  M.surf(rows, (i, k, p, n, cv) => { const c = paint(p, n, cv, (k / segs) * L); return i < skirt ? mixc(g, c, (i / skirt) * 0.8) : c; }, { close: true, crease: 0.42 });
}

// A mountain: spurs running down from the top, gullies between them, snow wherever it can lie.
export function mountain(M, x, z, base, R, h, nz, sd, line, segs, { rock = ['#5b4a86', '#7a5ea0', '#463a72', '#a0688c'], lv = 24 } = {}) {
  const K = rock.map((q) => C(q)), rows = [], hgt = (px, pz, f) => { const u = px / R, v = pz / R; let s = 0, a = 0.58, q = 1.7; for (let o = 0; o < 4; o++) { s += a * ridge(nz(u * q + sd + o * 5, v * q + sd * 1.3)) ** 1.6; a *= 0.46; q *= 2.15; } return h * ((1 - f) ** 1.3 * 0.62 + (1 - f) ** 0.8 * f ** 0.35 * s * 0.62 + (1 - f) ** 3 * 0.38); };
  for (let i = 0; i <= lv; i++) { const f = 1 - i / lv, o = []; for (let k = 0; k < segs; k++) { const a = (k / segs) * TAU + f * 0.2, w = 0.74 + nz.fbm(Math.cos(a) * 1.9 + sd, Math.sin(a) * 1.9 + sd, 3) * 0.56, rr = R * Math.max(0.004, f) * lerp(1, w, f), px = Math.cos(a) * rr, pz = Math.sin(a) * rr; o.push([x + px, base + (i ? hgt(px, pz, f) : -14), z + pz]); } rows.push(o); }
  M.surf(rows, (i, k, p, n, cv) => {
    const e = (p[1] - base) / h, v = nz.fbm(p[0] * 0.05 + sd, p[2] * 0.05, 3) - 0.5, lie = smooth((e + v * 0.5 + (n[1] - 0.55) * 0.55 + Math.max(0, -cv) * 0.3 - line) / 0.1), q = p[1] * 0.075 + v * 3 + 40, b = Math.floor(q);
    const c = wear(shade(mixc(K[b % 4], K[(b + 1) % 4], smooth((q - b - 0.4) / 0.6)), 0.78 + nz(p[0] * 0.3, p[1] * 0.4 + p[2] * 0.3) * 0.42), cv, 0.9); return lie > 0 ? mixc(c, wear(mixc(SNOW, BLUE, clamp(0.35 - n[1] * 0.4 - cv, 0, 0.7)), cv, 0.2), lie) : c;
  }, { close: true, crease: 0.5 });
}

// A limestone tower: undercut foot, deep flutes, bulges, a crown that spills over.
export function tower(M, x, z, y, R, h, S, nz, sd, fine, top) {
  const segs = fine ? clamp(Math.round(R * 3.2), 26, 48) : 16, lv = fine ? 24 : 11, off = cliff(nz, sd, h, { beds: 6, step: 0.5, cut: R * 0.2 }), paint = rockPaint(S, nz, 0.11, top), rows = [], L = TAU * R;
  for (let i = 0; i <= lv; i++) { const f = i / lv, q = f * 8, cx = x + (nz(q * 0.8, sd) - 0.5) * R * 0.7, cz = z + (nz(sd, q * 0.8) - 0.5) * R * 0.7, dome = Math.sqrt(Math.max(0.0004, 1 - clamp((f - 0.8) / 0.2, 0, 1) ** 2.4)), o = []; for (let k = 0; k < segs; k++) { const a = (k / segs) * TAU, w = 0.84 + nz.fbm(Math.cos(a) * 1.5 + sd, Math.sin(a) * 1.5 + f * 1.6, 3) * 0.5, e = smooth((k / segs - 0.84) / 0.16), s = (k / segs) * L, d = lerp(off(s, f * h), off(s - L, f * h), e), rr = Math.max(0.05, (R * w * (1.12 - f * 0.3 - Math.exp(-(((f - 0.09) / 0.05) ** 2)) * 0.14) - d * 0.7) * dome); o.push([cx + Math.cos(a) * rr, y + f * h, cz + Math.sin(a) * rr]); } rows.push(o); }
  M.surf(rows, (i, k, p, n, cv) => { const c = paint(p, n, cv, (k / segs) * L), f = i / lv, gr = smooth((n[1] - 0.12 + (f - 0.86) * 2.2 + (nz(k * 0.7, i * 0.9 + sd) - 0.5) * 0.5) / 0.3); return gr > 0 ? mixc(c, wear(top, cv), gr * 0.95) : c; }, { close: true, crease: 0.4 });
}

// A thick limb of rock along a bent line, for arches. pts are the bones; it is resampled and roughed up.
export function limb(M, pts, rad, nz, sd, paint, { seg = 22, rows: N = 54 } = {}) {
  const n = pts.length - 1, at = (t) => { const i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n, i + 2)]; return [0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f ** 3)); };
  const rows = []; for (let i = 0; i <= N; i++) { const t = i / N, p = at(t), a = at(Math.max(0, t - 0.01)), b = at(Math.min(1, t + 0.01)); let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; let sx = -tz, sz = tx; const h = Math.hypot(sx, sz) || 1; sx /= h; sz /= h; const ux = ty * sz, uy = tz * sx - tx * sz, uz = -ty * sx, j = Math.min(n - 1, Math.floor(t * n)), R = lerp(rad[j], rad[j + 1], t * n - j), o = [];
    for (let k = 0; k < seg; k++) { const an = (k / seg) * TAU, c = Math.cos(an), s = Math.sin(an), w = R * (0.72 + nz.fbm(c * 1.4 + t * 9 + sd, s * 1.4 + t * 4, 3) * 0.55) , x = p[0] + (sx * c + ux * s) * w, y = p[1] + uy * s * w, z = p[2] + (sz * c + uz * s) * w, bed = 1 - 0.1 * ridge(nz(y * 0.55, sd + 4)) ** 3; o.push([lerp(p[0], x, bed), y, lerp(p[2], z, bed)]); } rows.push(o); }
  M.surf(rows, (i, k, p, nn, cv) => paint(p, nn, cv), { close: true, crease: 0.4 });
}

// Conifer: drooping skirts of ragged boughs, dark at the heart and bright at the tips. lod 2 beside the trail, 1 middling, 0 far.
export function conifer(M, m, h, R, r, c, white, lod, bark = C('#5a2c1c')) {
  const P = (a, q, y) => M.v(m, Math.cos(a) * q, y, Math.sin(a) * q), tag = M.tag, T = [4, 6, 8][lod], seg = [5, 7, 11][lod], lean = (r() - 0.5) * h * 0.05; M.tube([P(0, 0, -0.8), P(0, 0, h * 0.35)], [h * 0.036, h * 0.024], lod ? 7 : 4, bark); M.tag = 16000;
  const dark = shade(c, 0.4), mid = shade(c, 0.88), tip = shade(mixc(c, C('#d8e860'), 0.16), 1.32), s1 = mixc(c, SNOW, 0.9), s0 = mixc(c, BLUE, 0.7);
  for (let t = 0; t < T; t++) {
    const f = t / T, y = h * (0.15 + f * 0.7), rr = R * (1 - f) ** 0.82 * (0.9 + r() * 0.22), top = y + h * (0.3 - f * 0.1), o = r() * TAU, sx = lean * f, rows = [[], [], []], n = seg * 2;
    for (let k = 0; k < n; k++) { const a = o + (k / n) * TAU, out = k % 2, j = 0.82 + r() * 0.36, A = P(a, rr * 0.1, top), B = P(a, rr * (out ? 0.62 : 0.5), lerp(top, y, 0.62)), D = P(a, rr * (out ? 1.08 * j : 0.66), y - (out ? h * 0.035 * j : -h * 0.012)); for (const q of [A, B, D]) q[0] += sx; rows[0].push(A); rows[1].push(B); rows[2].push(D); }
    M.surf(lod ? rows : [rows[0], rows[2]], (i, k) => { const e = lod ? i : i * 2; return white ? (e === 0 ? s0 : e === 1 ? (k % 2 ? s1 : s0) : k % 2 ? SNOW : dark) : e === 0 ? dark : e === 1 ? (k % 2 ? mid : shade(c, 0.6)) : k % 2 ? tip : dark; }, { close: true, crease: 0.3, flip: true });
    if (lod === 2) { const u = P(0, 0, y + h * 0.05); u[0] += sx; for (let k = 0; k < n; k++) M.raw(...rows[2][k], ...rows[2][(k + 1) % n], ...u, shade(c, 0.28)); }
  }
  M.tag = tag;
}
