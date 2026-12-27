// Nature: mesas, canyon walls, tunnel mountain, rock arches, plants and boulders.
import { lerp, clamp, smooth, rng } from '../../shared/track.js';
import { C, shade, mixc, mat, local } from './geo.js';
import { inTown } from './ground.js';
import { butte, cliff, limb, rockPaint, wear } from './sculpt.js';

const wp = (track, i, d, y) => [track.x[i] - track.tz[i] * d, y, track.z[i] + track.tx[i] * d];
const reach = (track, i, d) => { const inner = track.curv[i] < 0 ? 1 : -1; return Math.sign(d) === inner ? Math.sign(d) * Math.min(Math.abs(d), Math.max(track.hw[i], 0.88 / Math.max(1e-4, Math.abs(track.curv[i])))) : d; };

// Rock colour by height: broad sediment bands with a slow warp, never a per-face lottery.
export function strataFn(th, nz, f = 0.16) { const S = th.strata.map((h) => C(h)); return (x, y, z, k = 1) => { const q = y * f + nz.fbm(x * 0.012, z * 0.012, 2) * 2 + 60, i = Math.floor(q), a = S[i % S.length], b = S[(i + 1) % S.length]; return shade(mixc(a, b, smooth((q - i - 0.55) / 0.45)), k * (0.93 + nz(x * 0.35 + y, z * 0.35) * 0.14)); }; }

export function mesas(M, far, track, th, land, hi, only = null) {
  const r = rng(track.def.seed * 31), cx = (Math.min(...track.x) + Math.max(...track.x)) / 2, cz = (Math.min(...track.z) + Math.max(...track.z)) / 2, put = [];
  const tries = hi ? 26 : 16; let n = 0;
  for (let q = 0; q < 900 && n < tries; q++) { const a = r() * 6.28, D = 40 + r() * 390, x = cx + Math.cos(a) * D, z = cz + Math.sin(a) * D, slim = r() < 0.5, R = slim ? 7 + r() * 8 : 16 + r() * 22, h = slim ? 30 + r() * 34 : 26 + r() * 40; if ((only && !only(x, z, R)) || land.clearance(x, z) < R * 2.1 + 6 || put.some((p) => Math.hypot(p[0] - x, p[1] - z) < (p[2] + R) * 1.9)) continue; put.push([x, z, R]); n++; butte(M, x, z, land.heightAt(x, z) - 1, R, h, th, land.nz, r, hi ? (land.clearance(x, z) < 170 ? 2 : 1) : 0); }
  if (!only) for (let i = 0; i < (hi ? 22 : 14); i++) { const a = (i / (hi ? 22 : 14)) * 6.28 + r() * 0.2, D = 560 + r() * 260, x = cx + Math.cos(a) * D, z = cz + Math.sin(a) * D, R = 34 + r() * 62; butte(far, x, z, land.heightAt(x, z) - 4, R, 60 + r() * 100, th, land.nz, r, hi ? 1 : 0); }
  return put;
}

// Canyon walls, carved: rubble at the foot, then hard beds and soft ledges with gullies cut down through them.
export function canyons(M, track, th, land, hi) {
  const S = th.strata.map((h) => C(h)), g = C(th.scrub), nz = land.nz, paint = rockPaint(S, nz, 0.17, mixc(C(th.ground), C('#e8b878'), 0.4)), L = track.length, du = hi ? 1.35 : 4, lv = hi ? 34 : 12, foot = hi ? 5 : 2;
  for (const c of track.def.canyons || []) {
    const s0 = c.from * L, len = ((c.to - c.from + 1) % 1) * L, n = Math.ceil(len / du);
    for (const sg of [-1, 1]) {
      const thin = Array.from({ length: n + 1 }, (_, q) => { const o = track.at((s0 + (q / n) * len) % L, {}), W = (sg > 0 ? o.wallR : o.wallL) + 1.9, i = Math.floor(o.s / track.ds) % track.N; for (let d = 0; d < 46; d += 1.5) { const e = reach(track, i, sg * (W + d)); if (Math.abs(e) >= W + d - 0.01 && land.blocks(o.x - o.tz * e, o.z + o.tx * e, o.y - 6, o.y + c.h, 1.8)) return Math.min(1, Math.max(0, d - 2) / 40); } return 1; }); for (let p = 0; p < 3; p++) { const w = thin.slice(); for (let q = 0; q <= n; q++) thin[q] = Math.min(...[-3, -2, -1, 0, 1, 2, 3].map((e) => w[clamp(q + e, 0, n)])); } // how much of its full depth the wall may have
      const rows = [], off = cliff(nz, c.from * 50 + sg * 11 + 20, c.h, { beds: 5, step: 2.9, cut: 2.3 }), back = [2.2, 7, 14], bn = hi ? 10 : 3, rear = cliff(nz, c.from * 70 + sg * 5 + 31, c.h, { beds: 4, step: 2.4, cut: 2 });
      for (let q = 0; q <= n; q++) {
        const u = (q / n) * len, o = track.at((s0 + u) % L, {}), i = Math.floor((((s0 + u) % L) / L) * track.N) % track.N, W = sg > 0 ? o.wallR : o.wallL, y = o.y + o.bank * W * sg, e = smooth(Math.min(u, len - u) / 26), H = c.h * e * (0.68 + nz.fbm(u * 0.024 + sg * 9, 3.3, 3) * 0.66) + 2.4 * e - 1.2, bay = (nz.fbm(u * 0.03 + sg * 40, 7.7, 2) - 0.25) * 9 * e, low = H * 0.13, base = W + 1.9, P = (d, h) => { const e = reach(track, i, sg * (d > base ? base + (d - base) * thin[q] : d)); return [o.x - o.tz * e, y + h, o.z + o.tx * e]; }, row = [];
        const set = 2.6 * e + Math.max(0, bay); for (let k = 0; k < foot; k++) { const f = k / foot; row.push(P(base + set * f + (nz(u * 0.5, k * 1.7 + sg) - 0.3) * 0.9 * f, k ? low * f ** 1.5 : -1.5)); }
        for (let k = 0; k <= lv; k++) { const f = k / lv, h = lerp(low, H, f); row.push(P(base + set + Math.max(-1.2, off(u, h) * e), h)); }
        const lip = base + set + off(u, H) * e; const sp = 0.2 + 0.8 * e; back.forEach((b, k) => row.push(P(lip + b * sp, H * (k ? 0.985 - k * 0.02 : 1.015) + (nz(u * 0.2, k * 3) - 0.5) * 1.6 * e)));
        const ft = P(lip + 27 * sp, 0), gh = Math.min(-4, land.heightAt(ft[0], ft[2]) - y - 2); for (let k = 1; k <= bn; k++) { const h = lerp(H * 0.945, gh, k / bn); row.push(P(lip + (k === bn ? 27 : 27 - clamp(rear(u, Math.max(0, h)), 0, 12)) * sp, h)); } rows.push(row); // the far side is worked like the front, and goes down to the ground however low that lies
      }
      M.surf(rows, (q, k, p, nn, cv) => { const cl = paint(p, nn, cv, q * du), f = k / foot; return k < foot ? mixc(g, shade(cl, 0.92), f * 0.85) : k >= foot + lv + 3 ? mixc(cl, g, k === foot + lv + 3 + bn ? 1 : k === foot + lv + 3 ? 0.4 : 0.15) : cl; }, { crease: 0.42, flip: sg > 0 });
      if (M.fine) for (let q = 3; q < n; q += 5) { const k = foot + 2 + ((q * 7) % (lv - 4)), p = rows[q][k], in2 = rows[q][foot + lv + 2], dx = in2[0] - p[0], dz = in2[2] - p[2], dl = Math.hypot(dx, dz) || 1; if (Math.min(q, n - q) * du > 18) M.fine.ledge([p[0] + (dx / dl) * 0.7, p[1], p[2] + (dz / dl) * 0.7], q, 0.7 + ((q * 7 + k) % 5) * 0.22, S[(q + k) % 6]); const b = rows[q][1 + (q % 3)]; M.fine.scree(b[0], b[1], b[2], 1.6, shade(S[q % 6], 0.95), M.kitT, 3); }
    }
  }
}

export function tunnels(M, glow, track, th, land, hi, lamps) {
  const S = strataFn(th, land.nz, 0.3), N = track.N, nz = land.nz, wood = C(th.wood[0]), dark = 0.24, rp = rockPaint(th.strata.map((h) => C(h)), nz, 0.24);
  for (const t of track.def.tunnels || []) {
    if (t.style) continue; // tombs and hollow trees are built with their maps
    const a = Math.floor(t.from * N), n = Math.floor((t.to - t.from) * N), st = 1, K = hi ? 40 : 10, inn = [], out = [], sk = 10 / K;
    for (let q = 0; q <= n; q += st) {
      const i = (a + q) % N, W = track.hw[i] + 3.4, y = track.y[i], e = smooth(Math.min(q, n - q) * track.ds / 34), I = [], O = [];
      for (let j = 0; j <= K; j++) { const k = j * sk, an = Math.PI * (j / K), c = Math.cos(an), s = Math.sin(an), wob = 1 + (nz(q * 0.5 + k * 3, k * 2.2) - 0.5) * 0.1 + nz(q * 0.9, k * 3.1) * 0.05; I.push(wp(track, i, c * W * wob, y - 1 + Math.pow(s, 0.6) * 14 * wob)); const R = (15 + e * 17) * (0.85 + nz.fbm(q * 0.05 + k, k * 0.8, 3) * 0.4) + 4 - (1 - Math.abs(nz(q * 0.22, k * 1.1 + 40) * 2 - 1)) ** 4 * 3 * e - nz.at(Math.floor(q / 2), Math.floor(k * 1.6) + 70) * 0.9 * e, hh = (16 + e * 12.5) * (0.8 + nz.fbm(q * 0.06, k * 0.6 + 5, 3) * 0.45); O.push(wp(track, i, reach(track, i, c * (R + 3)), y - 5 + Math.pow(s, 0.75) * (hh + 5))); }
      inn.push(I); out.push(O);
      if (q % 6 === 0) { // timber sets, with a lantern on every other one
        const b = W - 0.75, p = (d, h) => wp(track, i, d, y + h); M.beam(p(-b, -1), p(-b, 8.1), 0.5, shade(wood, 0.6)); M.beam(p(b, -1), p(b, 8.1), 0.5, shade(wood, 0.6)); M.beam(p(-b - 0.5, 8.3), p(b + 0.5, 8.3), 0.55, shade(wood, 0.7)); M.beam(p(-b, 7.2), p(-b + 1, 8.1), 0.3, shade(wood, 0.5)); M.beam(p(b, 7.2), p(b - 1, 8.1), 0.3, shade(wood, 0.5));
        const sg = (q / 6) % 2 ? 1 : -1, lp = p(sg * (b - 0.8), 5.2); glow.push(lp); if (q > 9 && q < n - 9) lamps.push({ s: i * track.ds, d: sg * (b - 3), r: 7.5 });
      }
    }
    M.surf(inn, (q, k, p, nn, cv) => wear(S(p[0], p[1], p[2], dark * (0.8 + nz(q * 0.8, k * 0.9) * 0.45)), cv, 0.9), { crease: 0.5, flip: true }); M.surf(out, (q, k, p, nn, cv) => rp(p, nn, cv), { crease: 0.42 });
    for (const [I, O, f] of [[inn[0], out[0], 1], [inn[inn.length - 1], out[out.length - 1], 0]]) for (let k = 0; k < K; k++) { const c = S(O[k][0], O[k][1], O[k][2], 0.95); if (f) M.quad(I[k], O[k], O[k + 1], I[k + 1], c); else M.quad(I[k], I[k + 1], O[k + 1], O[k], c); }
  }
}

export function rockArch(M, track, th, land, u) {
  const o = track.at(u * track.length, {}), pts = [], rad = [], n = 13, a = -(o.wallL + 10.8), b = o.wallR + 10.8;
  for (let k = 0; k <= n; k++) { const f = k / n, d = lerp(a, b, f), h = Math.pow(Math.sin(Math.PI * f), 0.55) * 20.4 - 3; pts.push([o.x - o.tz * d + o.tx * Math.sin(f * 5) * 1.6, o.y + h, o.z + o.tx * d + o.tz * Math.sin(f * 5) * 1.6]); rad.push(4.9 - Math.sin(Math.PI * f) * 1.7); }
  limb(M, pts, rad, land.nz, u * 90, rockPaint(th.strata.map((h) => C(h)), land.nz, 0.2), M.fine ? {} : { seg: 10, rows: 16 });
}

// Ribbed like the real thing: ridges stand out, the grooves between hold the shade, and it closes in a dome.
export function saguaro(M, m, th, r, h) {
  const near = !!M.fine?.near(m.elements[12], m.elements[14], 45), seg = near ? 18 : 8, c = C(th.cactus[r() < 0.5 ? 0 : 1], 0.85 + r() * 0.3), c2 = shade(c, near ? 0.5 : 0.72), col = (i, k) => (near ? [c, c2][k % 2] : k % 2 ? c2 : c), rib = near ? (i, k) => (k % 2 ? 0.84 : 1.04) : null, P = (a) => a.map((q) => M.v(m, ...q)), R = 0.34 * (h / 5) ** 0.5;
  M.tube(P([[0, -0.4, 0], [0, h * 0.25, 0], [0, h * 0.6, 0], [0, h * 0.88, 0], [0, h * 0.95, 0], [0, h * 0.99, 0], [0, h * 1.005, 0]]), [R * 0.86, R * 0.98, R * 1.08, R * 0.95, R * 0.72, R * 0.36, 0], seg, col, rib);
  M.fine?.spines(m, h, R);
  const arms = r() < 0.2 ? 0 : 1 + (r() < 0.65 ? 1 : 0); for (let q = 0; q < arms; q++) { const s = q ? -1 : 1, y = h * (0.38 + r() * 0.2), l = 0.9 + r() * 0.4, up = h * (0.24 + r() * 0.2), a = r() * 0.8 - 0.4, x = Math.cos(a) * s, z = Math.sin(a), e = l + 0.18; M.tube(P([[0, y, 0], [x * l * 0.6, y - 0.02, z * l * 0.6], [x * l * 0.93, y + 0.14, z * l * 0.93], [x * e, y + 0.5, z * e], [x * e, y + up, z * e], [x * e, y + up + 0.2, z * e], [x * e, y + up + 0.32, z * e]]), [R * 0.6, R * 0.68, R * 0.72, R * 0.74, R * 0.7, R * 0.42, 0], near ? 14 : 6, col, rib); }
}
export function deadTree(M, m, th, r, h) {
  const c = th.night ? C('#4a4458') : C('#8d6f57'); const near = !!M.fine?.near(m.elements[12], m.elements[14], 45), cr = shade(c, 0.66), grow = (p, a, el, l, w, dep) => { const e = [p[0] + Math.cos(a) * Math.cos(el) * l, p[1] + Math.sin(el) * l, p[2] + Math.sin(a) * Math.cos(el) * l]; if (near) { const j = l * 0.13, g = (f, s) => M.v(m, lerp(p[0], e[0], f) + Math.cos(a * 7 + s) * j, lerp(p[1], e[1], f), lerp(p[2], e[2], f) + Math.sin(a * 5 + s) * j); M.tube([M.v(m, ...p), g(0.34, 1), g(0.68, 4), M.v(m, ...e)], [w, w * 0.84, w * 0.72, dep ? w * 0.62 : 0], 7, (i, k) => (k % 3 ? c : cr), (i, k) => (k % 3 ? 1 : 0.84)); } else M.tube([M.v(m, ...p), M.v(m, ...e)], [w, dep ? w * 0.62 : 0], 4, c); if (dep) for (let i = 0; i < 2 + (dep > 1 ? 1 : 0); i++) grow(e, a + (r() - 0.5) * 3 + i * 2.1, clamp(el - 0.2 - r() * 0.7, -0.1, 1.3), l * (0.55 + r() * 0.25), w * 0.6, dep - 1); };
  M.fine?.trunk(m, h * 0.4, 0.26 * (h / 6), c); grow([0, -0.3, 0], r() * 6.28, 1.35, h * 0.42, 0.26 * (h / 6), 2);
}
function skull(M, m) { const c = C('#f2ead8'); M.box(m, 0, 0.1, 0, 0.42, 0.36, 0.4, c); M.box(m, 0, 0.02, 0.42, 0.26, 0.26, 0.5, shade(c, 0.95)); const P = (a) => a.map((q) => M.v(m, ...q)); for (const s of [-1, 1]) { M.tube(P([[s * 0.15, 0.35, -0.05], [s * 0.6, 0.42, -0.05], [s * 0.85, 0.75, 0]]), [0.09, 0.07, 0], 4, shade(c, 0.85)); M.box(m, s * 0.14, 0.24, 0.205, 0.1, 0.1, 0.01, C('#1a1210')); } }
function wheel(M, m, col) { const n = 12, P = (a, r, x) => M.v(m, x, 0.85 + Math.sin(a) * r, Math.cos(a) * r); for (let k = 0; k < n; k++) { const a = (k / n) * 6.283, b = ((k + 1) / n) * 6.283; for (const [r1, r2, x, f] of [[0.72, 0.88, 0.05, 1], [0.72, 0.88, -0.05, 0]]) f ? M.quad(P(a, r1, x), P(b, r1, x), P(b, r2, x), P(a, r2, x), col) : M.quad(P(a, r1, x), P(a, r2, x), P(b, r2, x), P(b, r1, x), col); M.quad(P(a, 0.88, -0.05), P(a, 0.88, 0.05), P(b, 0.88, 0.05), P(b, 0.88, -0.05), shade(col, 1.2)); if (k % 2) M.beam(P(0, 0, 0), P(a, 0.8, 0), 0.07, col); } }

// Where a second route leaves or joins, its road runs over the first one's verge: true if (x, y, z) is on it.
export const crossing = (track) => { const P = []; for (const W of track.ways.slice(1)) for (let i = 0; i < track.N; i++) if (W.has(i * track.ds)) P.push([W.x[i], W.y[i], W.z[i], W.hw[i]]); return (x, y, z, m = 0.6) => P.some((p) => Math.abs(p[0] - x) < 30 && y > p[1] - 5 && y < p[1] + 9 && Math.hypot(p[0] - x, p[2] - z) < p[3] + m); };
export function scatter(M, track, th, land, T, hi, rails) {
  const across = crossing(track);
  const r = rng(track.def.seed * 77 + 5), N = track.N, sage = th.sage.map((h) => C(h)), grass = th.grass.map((h) => C(h)), rock = th.rock.map((h) => C(h)), stone = C(th.stone), accent = C(th.accent), pick = (a) => a[Math.floor(r() * a.length)], K = (hi ? 1 : 0.5) * (th.sparse ?? 1), P = (s, d) => { const o = track.at(s, {}); return [o.x - o.tz * d, land.besideY(s, d), o.z + o.tx * d]; };
  const nearRail = (x, z, m) => rails.some((h) => { const s = Math.sin(h.yaw), c = Math.cos(h.yaw); return Math.abs((x - h.x) * s + (z - h.z) * c) < m && Math.abs((x - h.x) * -c + (z - h.z) * s) < 108; });
  const put = (tpl, x, y, z, s, col, up, sy = s) => { const m = mat(x, y, z, r() * 6.28, s, sy, s); if (across(x, y, z, 0.9 + s * 0.8)) return; const b = shade(col, 0.62); M.template(tpl, m, (a, bb, c) => { const f = clamp((a[1] + bb[1] + c[1]) / 2.1, 0, 1); return mixc(b, col, f); }, up); const F = M.fine; if (F) { if (T.bush.includes(tpl)) F.bush(m, col); else if (T.grass.includes(tpl)) F.blades(m, col); else if (s > 0.6) F.scree(x, y, z, s, col, T); } };
  const inside = track.def.marks?.indoors; // from, to, from, to: nothing grows on carpet or tiles
  for (let i = 0; i < N; i++) {
    if (inside) { let q = 0; while (q < inside.length && i / N >= inside[q]) q++; if (q % 2) continue; }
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
        const x = o.x - o.tz * d, z = o.z + o.tx * d; if ((out > 5 && land.clearance(x, z) < 1.6) || across(x, o.y, z, 1.6)) continue; if (nearRail(x, z, 8.5)) continue; const y = land.besideY(o.s, d) - 0.05, t = r(), y2 = out > 8 ? land.heightAt(x, z) - 0.05 : y;
        if (t < 0.42) put(pick(T.bush), x, y2, z, 0.55 + r() * 0.75, pick(sage), false); else if (t < 0.68) { for (let g = 0; g < 2; g++) { const tp = pick(T.grass), gx = x + (r() - 0.5) * 2, gz = z + (r() - 0.5) * 2; put(tp, gx, out > 8 ? land.heightAt(gx, gz) - 0.05 : y2, gz, 0.8 + r() * 0.8, pick(grass), true); } } else if (t < 0.84) put(pick(T.rocks), x, y2, z, Math.min((out - 1.5) * 0.7, 0.35 + r() * r() * 1.9), pick(rock), false);
        else if (t < 0.84 + 0.11 * th.cactusRate && out > 3.2) saguaro(M, mat(x, y2, z, r() * 6.28), th, r, 3 + r() * 4); else if (t < 0.955 + th.tree * 0.05 && r() < th.tree * 1.4) deadTree(M, mat(x, y2, z), th, r, 4.5 + r() * 4); else if (t > 0.992) skull(M, mat(x, y2, z, r() * 6.28, 1.3)); else if (t > 0.984) wheel(M, mat(x, y2, z, r() * 6.28), C(th.wood[0]));
      }
    }
  }
  // Sparse cover further out so the desert never looks bare.
  const x0 = Math.min(...track.x) - 170, x1 = Math.max(...track.x) + 170, z0 = Math.min(...track.z) - 170, z1 = Math.max(...track.z) + 170;
  for (let q = 0; q < (hi ? 900 : 350) * (th.sparse ?? 1); q++) { const x = lerp(x0, x1, r()), z = lerp(z0, z1, r()), g = land.clearance(x, z); if (g < 26 || nearRail(x, z, 9) || (th.green && (land.stream(x, z) < 3 || land.bio(x, z).some((v) => v > 0.35)))) continue; const y = land.heightAt(x, z) - 0.1, t = r(); if (t < 0.55) put(pick(T.bush), x, y, z, 0.8 + r() * 1.3, pick(sage), false); else if (t < 0.8) put(pick(T.rocks), x, y, z, 0.7 + r() * 2.6, pick(rock), false); else if (t < 0.8 + 0.2 * th.cactusRate) saguaro(M, mat(x, y, z, r() * 6.28), th, r, 4 + r() * 4); else deadTree(M, mat(x, y, z), th, r, 5 + r() * 4); }
}
export { wp, reach, skull, wheel };
