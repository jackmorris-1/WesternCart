// Nature: mesas, canyon walls, tunnel mountain, rock arches, plants and boulders.
import { lerp, clamp, smooth, rng } from '../../shared/track.js';
import { C, shade, mixc, mat, local } from './geo.js';
import { inTown } from './ground.js';

const wp = (track, i, d, y) => [track.x[i] - track.tz[i] * d, y, track.z[i] + track.tx[i] * d];
const reach = (track, i, d) => { const inner = track.curv[i] < 0 ? 1 : -1; return Math.sign(d) === inner ? Math.sign(d) * Math.min(Math.abs(d), Math.max(track.hw[i], 0.88 / Math.max(1e-4, Math.abs(track.curv[i])))) : d; };

// Rock colour by height: broad sediment bands with a slow warp, never a per-face lottery.
export function strataFn(th, nz, f = 0.16) { const S = th.strata.map((h) => C(h)); return (x, y, z, k = 1) => { const q = y * f + nz.fbm(x * 0.012, z * 0.012, 2) * 2 + 60, i = Math.floor(q), a = S[i % S.length], b = S[(i + 1) % S.length]; return shade(mixc(a, b, smooth((q - i - 0.55) / 0.45)), k * (0.93 + nz(x * 0.35 + y, z * 0.35) * 0.14)); }; }

// Flat-topped butte: talus skirt, then two cliffs cut into level bands, like Monument Valley.
function butte(M, x, z, base, R, h, th, nz, r, segs, bands) {
  const S = th.strata.map((q) => C(q)), g = C(th.ground), prof = [[2.05, -6, g], [1.7, 0, g], [1.4, h * 0.13, mixc(g, S[0], 0.5)], [1.13, h * 0.28, mixc(g, S[0], 0.85)]], sx = 0.75 + r() * 0.6, rot = r() * 6.28, sd = r() * 99;
  for (let i = 0; i <= bands; i++) prof.push([1 - (i % 2 ? 0.018 : 0) - i * 0.006, h * lerp(0.3, 0.63, i / bands), S[i % S.length], 1]); prof.push([0.91, h * 0.655, S[3]]); for (let i = 0; i <= bands; i++) prof.push([0.885 - (i % 2 ? 0.016 : 0) - i * 0.006, h * lerp(0.66, 0.965, i / bands), S[(i + 2) % S.length], 1]); prof.push([0.76, h, S[5]]);
  const rings = prof.map(([pr, ph, , cliff], i) => { const o = []; for (let k = 0; k < segs; k++) { const a = (k / segs) * Math.PI * 2, w = 1 + (nz.fbm(Math.cos(a) * 2.2 + sd, Math.sin(a) * 2.2 + sd, 3) - 0.5) * 0.95 + (k % 2 ? 0.055 : -0.055) * (cliff ? 1 : 0.35), px = Math.cos(a) * R * pr * w * sx, pz = Math.sin(a) * R * pr * w; o.push([x + px * Math.cos(rot) - pz * Math.sin(rot), base + ph + (i > 3 ? (nz(k * 0.5, sd + i * 0.1) - 0.5) * h * 0.022 : 0), z + px * Math.sin(rot) + pz * Math.cos(rot)]); } return o; });
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < segs; k++) { const n = (k + 1) % segs; M.quad(rings[i][k], rings[i + 1][k], rings[i + 1][n], rings[i][n], shade(prof[i][2], 0.93 + nz(k * 1.7 + sd, i * 0.3) * 0.14)); if (M.fine && i > 0 && i < 12 && (i + k) % 2) M.fine.ledge(rings[i][k], k, 1.3, prof[i][2]); }
  const top = rings[rings.length - 1], ctr = [x, base + h * 1.01, z]; for (let k = 0; k < segs; k++) M.tri(top[k], ctr, top[(k + 1) % segs], shade(S[5], 1.08));
}

export function mesas(M, far, track, th, land, hi, only = null) {
  const r = rng(track.def.seed * 31), cx = (Math.min(...track.x) + Math.max(...track.x)) / 2, cz = (Math.min(...track.z) + Math.max(...track.z)) / 2, put = [];
  const tries = hi ? 26 : 16; let n = 0;
  for (let q = 0; q < 900 && n < tries; q++) { const a = r() * 6.28, D = 40 + r() * 390, x = cx + Math.cos(a) * D, z = cz + Math.sin(a) * D, slim = r() < 0.5, R = slim ? 7 + r() * 8 : 16 + r() * 22, h = slim ? 30 + r() * 34 : 26 + r() * 40; if ((only && !only(x, z, R)) || land.clearance(x, z) < R * 2.1 + 6 || put.some((p) => Math.hypot(p[0] - x, p[1] - z) < (p[2] + R) * 1.9)) continue; put.push([x, z, R]); n++; butte(M, x, z, land.heightAt(x, z) - 1, R, h, th, land.nz, r, hi ? 20 : 13, hi ? 4 : 2); }
  if (!only) for (let i = 0; i < (hi ? 22 : 14); i++) { const a = (i / (hi ? 22 : 14)) * 6.28 + r() * 0.2, D = 560 + r() * 260, x = cx + Math.cos(a) * D, z = cz + Math.sin(a) * D, R = 34 + r() * 62; butte(far, x, z, land.heightAt(x, z) - 4, R, 60 + r() * 100, th, land.nz, r, 13, 2); }
  return put;
}

export function canyons(M, track, th, land, hi) {
  const S = th.strata.map((h) => C(h)), g = C(th.scrub), N = track.N, nz = land.nz;
  //            out from fence, height, noise in/out, colour
  const prof = [[0.9, -1.5, 0, g], [0.7, 0.05, 0.4, S[0]], [1.5, 0.17, 1.6, S[1]], [1.7, 0.29, 1.8, S[2]], [1.6, 0.4, 1.8, S[3]], [3.6, 0.43, 2, S[1]], [3.4, 0.56, 2.4, S[4]], [3.8, 0.7, 2.4, S[0]], [5.6, 0.73, 2.4, S[3]], [5.5, 0.88, 2.6, S[1]], [6.2, 1, 2.6, S[5]], [13, 0.96, 5, S[4]], [27, 0, 0, g]];
  for (const c of track.def.canyons || []) {
    const a = Math.floor(c.from * N), n = Math.floor(((c.to - c.from + 1) % 1) * N), st = hi ? 2 : 4;
    for (const sg of [-1, 1]) {
      const rows = [];
      for (let q = 0; q <= n; q += st) {
        const i = (a + q) % N, W = sg > 0 ? track.wallR[i] : track.wallL[i], y = track.y[i] + track.bank[i] * W * sg, e = smooth((Math.min(q, n - q) * track.ds) / 26), H = c.h * e * (0.66 + nz.fbm(q * 0.05 + sg * 9, 3.3, 3) * 0.7) + 1.2, flute = (q / st) % 2 ? 0.45 : -0.1;
        rows.push(prof.map(([out, h, wob], k) => { const d = W + 1.6 + Math.max(0.1, out - 0.6 + (nz.fbm(q * 0.09 + sg * 40, k * 0.12, 3) - 0.4) * wob * 2 * e + (wob ? flute : 0)); return wp(track, i, reach(track, i, sg * d), y + (k === prof.length - 1 ? -4 : h * (k ? H : 1))); }));
      }
      for (let q = 0; q < rows.length - 1; q++) for (let k = 0; k < prof.length - 1; k++) { const A = rows[q][k], B = rows[q + 1][k], D = rows[q + 1][k + 1], E = rows[q][k + 1], col = shade(mixc(prof[k][3], S[(k + 2) % 6], nz(q * 0.07, k * 3) * 0.35), 0.9 + nz(q * 1.3, k * 2.1) * 0.16 + (k === 4 || k === 7 ? 0.1 : 0)); if (sg > 0) M.quad(A, E, D, B, col); else M.quad(A, B, D, E, col); if (M.fine && k > 1 && k < 11 && q % 3 === k % 3) M.fine.ledge([(A[0] + D[0]) / 2, (A[1] + D[1]) / 2, (A[2] + D[2]) / 2], q, 0.7 + ((q * 7 + k) % 5) * 0.28, col); }
    }
  }
}

export function tunnels(M, glow, track, th, land, hi, lamps) {
  const S = strataFn(th, land.nz, 0.3), N = track.N, nz = land.nz, wood = C(th.wood[0]), dark = 0.24;
  for (const t of track.def.tunnels || []) {
    if (t.style) continue; // tombs and hollow trees are built with their maps
    const a = Math.floor(t.from * N), n = Math.floor((t.to - t.from) * N), st = 2, K = 10, inn = [], out = [];
    for (let q = 0; q <= n; q += st) {
      const i = (a + q) % N, W = track.hw[i] + 3.4, y = track.y[i], e = smooth(Math.min(q, n - q) * track.ds / 34), I = [], O = [];
      for (let k = 0; k <= K; k++) { const an = Math.PI * (k / K), c = Math.cos(an), s = Math.sin(an), wob = 1 + (nz(q * 0.5 + k * 3, k * 2.2) - 0.5) * 0.1; I.push(wp(track, i, c * W * wob, y - 1 + Math.pow(s, 0.6) * 9.6 * wob)); const R = (15 + e * 17) * (0.85 + nz.fbm(q * 0.05 + k, k * 0.8, 3) * 0.4) + 4, hh = (12.5 + e * 15) * (0.8 + nz.fbm(q * 0.06, k * 0.6 + 5, 3) * 0.45); O.push(wp(track, i, reach(track, i, c * (R + 3)), y - 5 + Math.pow(s, 0.75) * (hh + 5))); }
      inn.push(I); out.push(O);
      if (q % 6 === 0) { // timber sets, with a lantern on every other one
        const b = W - 0.75, p = (d, h) => wp(track, i, d, y + h); M.beam(p(-b, -1), p(-b, 6.6), 0.5, shade(wood, 0.6)); M.beam(p(b, -1), p(b, 6.6), 0.5, shade(wood, 0.6)); M.beam(p(-b - 0.5, 6.8), p(b + 0.5, 6.8), 0.55, shade(wood, 0.7)); M.beam(p(-b, 5.2), p(-b + 1.8, 6.7), 0.3, shade(wood, 0.5)); M.beam(p(b, 5.2), p(b - 1.8, 6.7), 0.3, shade(wood, 0.5));
        const sg = (q / 6) % 2 ? 1 : -1, lp = p(sg * (b - 0.8), 5.2); glow.push(lp); if (q > 9 && q < n - 9) lamps.push({ s: i * track.ds, d: sg * (b - 3), r: 7.5 });
      }
    }
    for (let q = 0; q < inn.length - 1; q++) for (let k = 0; k < K; k++) { const A = inn[q], B = inn[q + 1], m = A[k], ck = (0.75 + nz(q * 2, k * 3) * 0.5) * dark; M.quad(A[k], A[k + 1], B[k + 1], B[k], S(m[0], m[1], m[2], ck)); const O = out[q], P = out[q + 1], o = O[k]; M.quad(O[k], P[k], P[k + 1], O[k + 1], S(o[0], o[1], o[2])); }
    for (const [I, O, f] of [[inn[0], out[0], 1], [inn[inn.length - 1], out[out.length - 1], 0]]) for (let k = 0; k < K; k++) { const c = S(O[k][0], O[k][1], O[k][2], 0.95); if (f) M.quad(I[k], O[k], O[k + 1], I[k + 1], c); else M.quad(I[k], I[k + 1], O[k + 1], O[k], c); }
  }
}

export function rockArch(M, track, th, land, u) {
  const o = track.at(u * track.length, {}), S = strataFn(th, land.nz), pts = [], rad = [], n = 13, a = -(o.wallL + 8.6), b = o.wallR + 8.6;
  for (let k = 0; k <= n; k++) { const f = k / n, d = lerp(a, b, f), h = Math.pow(Math.sin(Math.PI * f), 0.55) * 16.5 - 3; pts.push([o.x - o.tz * d + o.tx * Math.sin(f * 5) * 1.6, o.y + h, o.z + o.tx * d + o.tz * Math.sin(f * 5) * 1.6]); rad.push(4.6 - Math.sin(Math.PI * f) * 1.7); }
  M.tube(pts, rad, 9, (i, k, p) => S(p[0], p[1] * 1.3, p[2]), (i, k) => 0.8 + land.nz(i * 1.3 + u * 90, k * 2.1) * 0.5);
}

export function saguaro(M, m, th, r, h) {
  const c = C(th.cactus[r() < 0.5 ? 0 : 1], 0.85 + r() * 0.3), c2 = shade(c, 0.72), col = (i, k) => (k % 2 ? c2 : c), P = (a) => a.map((q) => M.v(m, ...q)), R = 0.34 * (h / 5) ** 0.5;
  M.tube(P([[0, -0.4, 0], [0, h * 0.55, 0], [0, h * 0.93, 0], [0, h, 0]]), [R, R * 1.08, R * 0.8, 0], 8, col);
  M.fine?.spines(m, h, R);
  const arms = r() < 0.2 ? 0 : 1 + (r() < 0.65 ? 1 : 0); for (let q = 0; q < arms; q++) { const s = q ? -1 : 1, y = h * (0.38 + r() * 0.2), l = 0.9 + r() * 0.4, up = h * (0.24 + r() * 0.2), a = r() * 0.8 - 0.4, x = Math.cos(a) * s, z = Math.sin(a); M.tube(P([[0, y, 0], [x * l, y + 0.1, z * l], [x * (l + 0.18), y + 0.5, z * (l + 0.18)], [x * (l + 0.18), y + up, z * (l + 0.18)], [x * (l + 0.18), y + up + 0.3, z * (l + 0.18)]]), [R * 0.7, R * 0.72, R * 0.74, R * 0.6, 0], 6, col); }
}
export function deadTree(M, m, th, r, h) {
  const c = th.night ? C('#4a4458') : C('#8d6f57'); const grow = (p, a, el, l, w, dep) => { const e = [p[0] + Math.cos(a) * Math.cos(el) * l, p[1] + Math.sin(el) * l, p[2] + Math.sin(a) * Math.cos(el) * l]; M.tube([M.v(m, ...p), M.v(m, ...e)], [w, dep ? w * 0.62 : 0], 4, c); if (dep) for (let i = 0; i < 2 + (dep > 1 ? 1 : 0); i++) grow(e, a + (r() - 0.5) * 3 + i * 2.1, clamp(el - 0.2 - r() * 0.7, -0.1, 1.3), l * (0.55 + r() * 0.25), w * 0.6, dep - 1); };
  M.fine?.trunk(m, h * 0.4, 0.26 * (h / 6), c); grow([0, -0.3, 0], r() * 6.28, 1.35, h * 0.42, 0.26 * (h / 6), 2);
}
function skull(M, m) { const c = C('#f2ead8'); M.box(m, 0, 0.1, 0, 0.42, 0.36, 0.4, c); M.box(m, 0, 0.02, 0.42, 0.26, 0.26, 0.5, shade(c, 0.95)); const P = (a) => a.map((q) => M.v(m, ...q)); for (const s of [-1, 1]) { M.tube(P([[s * 0.15, 0.35, -0.05], [s * 0.6, 0.42, -0.05], [s * 0.85, 0.75, 0]]), [0.09, 0.07, 0], 4, shade(c, 0.85)); M.box(m, s * 0.14, 0.24, 0.205, 0.1, 0.1, 0.01, C('#1a1210')); } }
function wheel(M, m, col) { const n = 12, P = (a, r, x) => M.v(m, x, 0.85 + Math.sin(a) * r, Math.cos(a) * r); for (let k = 0; k < n; k++) { const a = (k / n) * 6.283, b = ((k + 1) / n) * 6.283; for (const [r1, r2, x, f] of [[0.72, 0.88, 0.05, 1], [0.72, 0.88, -0.05, 0]]) f ? M.quad(P(a, r1, x), P(b, r1, x), P(b, r2, x), P(a, r2, x), col) : M.quad(P(a, r1, x), P(a, r2, x), P(b, r2, x), P(b, r1, x), col); M.quad(P(a, 0.88, -0.05), P(a, 0.88, 0.05), P(b, 0.88, 0.05), P(b, 0.88, -0.05), shade(col, 1.2)); if (k % 2) M.beam(P(0, 0, 0), P(a, 0.8, 0), 0.07, col); } }

export function scatter(M, track, th, land, T, hi, rails) {
  const r = rng(track.def.seed * 77 + 5), N = track.N, sage = th.sage.map((h) => C(h)), grass = th.grass.map((h) => C(h)), rock = th.rock.map((h) => C(h)), stone = C(th.stone), accent = C(th.accent), pick = (a) => a[Math.floor(r() * a.length)], K = (hi ? 1 : 0.5) * (th.sparse ?? 1), P = (s, d) => { const o = track.at(s, {}); return [o.x - o.tz * d, land.besideY(s, d), o.z + o.tx * d]; };
  const nearRail = (x, z, m) => rails.some((h) => { const s = Math.sin(h.yaw), c = Math.cos(h.yaw); return Math.abs((x - h.x) * s + (z - h.z) * c) < m && Math.abs((x - h.x) * -c + (z - h.z) * s) < 108; });
  const put = (tpl, x, y, z, s, col, up, sy = s) => { const m = mat(x, y, z, r() * 6.28, s, sy, s), b = shade(col, 0.62); M.template(tpl, m, (a, bb, c) => { const f = clamp((a[1] + bb[1] + c[1]) / 2.1, 0, 1); return mixc(b, col, f); }, up); const F = M.fine; if (F) { if (T.bush.includes(tpl)) F.bush(m, col); else if (T.grass.includes(tpl)) F.blades(m, col); else if (s > 0.6) F.scree(x, y, z, s, col, T); } };
  for (let i = 0; i < N; i++) {
    const s = i * track.ds, kind = track.kind[i], town = inTown(track, i / N), hw = track.hw[i];
    if (kind === 3) continue;
    for (const sg of [-1, 1]) {
      const W = sg > 0 ? track.wallR[i] : track.wallL[i], corner = track.corners.find((c) => track.inRange(s, c.s0, c.s1));
      // Painted stones mark the edge of the good dirt.
      if (i % (hi ? 2 : 3) === 0) { const p = P(s, sg * (hw + 0.35)), red = corner && i % 4 === 0; if (!nearRail(p[0], p[2], 3)) put(T.rocks[i % 6], p[0], p[1] + 0.02, p[2], 0.29 + r() * 0.13, red ? accent : stone, false); }
      if (kind === 2 || track.wet[i] || track.bio.green[i] + track.bio.snow[i] > 0.4) continue; // other country, other plants: see wild.js
      const wide = W - hw; for (let q = 0; q < wide * 0.6 * K; q++) if (r() < 0.75) { const p = P(s + r() * 2, sg * (hw + 0.9 + r() * (wide - 1.5))); if (nearRail(p[0], p[2], 2.6)) continue; put(pick(T.grass), p[0], p[1] - 0.03, p[2], 0.5 + r() * 0.55, pick(grass), true);  }
      if (kind === 1) { if (r() < 0.55 * K) { const p = P(s, sg * (W + 2.2)); put(pick(T.rocks), p[0], p[1], p[2], 0.25 + r() * 0.35, pick(rock), false); } continue; }
      const dense = (hi ? 3 : 1.4) * (th.sparse ?? 1); if (!town && r() < 0.6 * K) { const p = P(s, sg * (W + 2.4 + r())); if (!nearRail(p[0], p[2], 8)) put(pick(T.bush), p[0], p[1] - 0.05, p[2], 0.7 + r() * 0.6, pick(sage), false); } for (let q = 0; q < dense; q++) {
        if (q > dense - 1 && r() > dense % 1 && dense % 1) continue; const out = 2.4 + r() * r() * 46; if (town && out < 20) continue; const d = sg * (W + out); const o = track.at(s + r() * 2, {}), R = 1 / Math.max(1e-4, Math.abs(o.curv)); if (Math.sign(d) === (o.curv < 0 ? 1 : -1) && Math.abs(d) > R * 1.15) continue;
        const x = o.x - o.tz * d, z = o.z + o.tx * d; if (out > 5 && land.clearance(x, z) < 1.6) continue; if (nearRail(x, z, 8.5)) continue; const y = land.besideY(o.s, d) - 0.05, t = r(), y2 = out > 8 ? land.heightAt(x, z) - 0.05 : y;
        if (t < 0.42) put(pick(T.bush), x, y2, z, 0.55 + r() * 0.75, pick(sage), false); else if (t < 0.68) { for (let g = 0; g < 2; g++) put(pick(T.grass), x + (r() - 0.5) * 2, y2, z + (r() - 0.5) * 2, 0.8 + r() * 0.8, pick(grass), true); } else if (t < 0.84) put(pick(T.rocks), x, y2, z, Math.min((out - 1.5) * 0.7, 0.35 + r() * r() * 1.9), pick(rock), false);
        else if (t < 0.84 + 0.11 * th.cactusRate && out > 3.2) saguaro(M, mat(x, y2, z, r() * 6.28), th, r, 3 + r() * 4); else if (t < 0.955 + th.tree * 0.05 && r() < th.tree * 1.4) deadTree(M, mat(x, y2, z), th, r, 4.5 + r() * 4); else if (t > 0.992) skull(M, mat(x, y2, z, r() * 6.28, 1.3)); else if (t > 0.984) wheel(M, mat(x, y2, z, r() * 6.28), C(th.wood[0]));
      }
    }
  }
  // Sparse cover further out so the desert never looks bare.
  const x0 = Math.min(...track.x) - 170, x1 = Math.max(...track.x) + 170, z0 = Math.min(...track.z) - 170, z1 = Math.max(...track.z) + 170;
  for (let q = 0; q < (hi ? 900 : 350) * (th.sparse ?? 1); q++) { const x = lerp(x0, x1, r()), z = lerp(z0, z1, r()), g = land.clearance(x, z); if (g < 26 || nearRail(x, z, 9) || (th.green && (land.stream(x, z) < 3 || land.bio(x, z).some((v) => v > 0.35)))) continue; const y = land.heightAt(x, z) - 0.1, t = r(); if (t < 0.55) put(pick(T.bush), x, y, z, 0.8 + r() * 1.3, pick(sage), false); else if (t < 0.8) put(pick(T.rocks), x, y, z, 0.7 + r() * 2.6, pick(rock), false); else if (t < 0.8 + 0.2 * th.cactusRate) saguaro(M, mat(x, y, z, r() * 6.28), th, r, 4 + r() * 4); else deadTree(M, mat(x, y, z), th, r, 5 + r() * 4); }
}
export { wp, reach, skull, wheel };
