// Everything made of stone that the ground sheet can't do: canyon walls, caves, arches, natural bridges, mesas and the far skyline.
import { clamp, lerp, rng, smooth } from '../../shared/track.js';

const T = {}, grey = (v) => [v, v, v];
// Layers of hard and soft stone: how far the face steps back by height h.
const layers = (nz, h, seed) => { let o = 0; for (let i = 0; i < 9; i++) { const hb = i * 3.6 + nz(i * 7.7, seed) * 2.6, hard = nz(i * 3.1 + 5, seed + 2); o += smooth((h - hb) / 0.7) * (0.25 + hard * 1.25) - smooth((h - hb - 1.4) / 1.8) * hard * 0.5; } return o; };
const bore = (a) => [Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.62), Math.pow(Math.max(0, Math.sin(a)), 0.7)]; // squarish arch
function othersInside(F, p, x, z) { const n = F.near(x, z); for (let q = 0; q < n; q++) { const c = F.c[q]; if (c.gap < -0.4 && c.p !== p) return true; } return false; }

export function canyons(B, F, L, hi) {
  const nz = F.nz, slot = L.land?.slot || 0;
  F.paths.forEach((P, p) => { const I = F.info[p]; if (!I.wh.some((v) => v > 3)) return; const step = hi ? 1 : 2, up = hi ? 17 : 10, loop = P.loop !== false;
    for (const sd of [-1, 1]) { let run = []; const flush = () => { if (run.length > 2) for (let a = 0; a < run.length - 1; a += 22) { const part = run.slice(a, a + 23); if (part.length > 1) B.sheet('rock', part.map((r) => r.pts), { flip: sd < 0, col: (j, i) => grey(part[j].ao[i]) }); } run = []; };
      for (let q = 0; q <= P.N; q += step) { if (!loop && q >= P.N) break; const i = q % P.N, H0 = I.wh[i], open = sd > 0 ? P.openR?.[i] : P.openL?.[i]; if (H0 < 1.5 || open || P.kind[i] > 1) { flush(); continue; }
        const W = sd > 0 ? P.wallR[i] : P.wallL[i], rx = -P.tz[i] * sd, rz = P.tx[i] * sd, bx = P.x[i] + rx * (W + 0.5), bz = P.z[i] + rz * (W + 0.5); if (othersInside(F, p, bx, bz)) { flush(); continue; }
        const H = H0 * (0.86 + 0.34 * nz(bx * 0.03, bz * 0.03 + 7)) + 1, y0 = P.y[i] + P.bank[i] * sd * W, pts = [], ao = [], but = Math.pow(nz.fbm(bx * 0.055, bz * 0.055, 2), 1.5) * 7.5, inR = P.curv[i] * -sd > 0 ? 0.9 / Math.abs(P.curv[i]) : 1e9;
        for (let k = 0; k <= up + 2; k++) { const t = Math.min(1, k / up), h = -1.2 + (H + 1.2) * Math.pow(t, 1.12), n3 = nz.fbm(bx * 0.23 + h * 0.11, bz * 0.23 + h * 0.37, 3) - 0.5, crack = Math.pow(1 - Math.abs(nz(bx * 0.42 + 9, bz * 0.42) * 2 - 1), 6);
          let off = 0.35 + but * smooth(h / 5) * 0.8 + layers(nz, h, 3) * 0.75 + h * 0.07 + n3 * 2.4 * smooth(h / 2) + crack * 0.8; off -= slot * smooth((h - 3) / (H * 0.6)) * (W * 0.5) * (0.7 + 0.6 * nz(bx * 0.04, 4)); if (h < 2.4) off -= (1 - h / 2.4) * 0.3; if (k > up) off += (k - up) * 5.5 + 1; off = Math.min(off, inR - W);
          pts.push([P.x[i] + rx * (W + off), y0 + h - (k > up ? (k - up) * 0.9 : 0), P.z[i] + rz * (W + off)]); ao.push(clamp(0.5 + 0.5 * smooth(h / (H * 0.55)) - crack * 0.35 * (k <= up) - (0.5 - n3) * 0.12, 0.2, 1)); }
        run.push({ pts, ao }); }
      flush(); } });
}

// Mine tunnels: a rough bore through the hill plus a lid of hillside above it. Also lists every cave mouth.
export function tunnels(B, F, L, hi, portals) {
  const nz = F.nz, cav = !!(F.track.cavern || []).length;
  F.paths.forEach((P, p) => { const I = F.info[p], loop = P.loop !== false, N = P.N; let run = null, i0 = 0; if (loop) while (P.kind[i0] === 2 && i0 < N - 1) i0++;
    for (let q = 0; q <= N; q++) { const i = loop ? (i0 + q) % N : Math.min(q, N - 1); if (q < N && P.kind[i] === 2) { (run || (run = [])).push(i); continue; } if (!run) continue; const r = run; run = null; if (r.length < 3) continue;
      const end = (i, out) => { if (!loop && (i < 3 || i > N - 4)) return; if (othersInside(F, p, P.x[i], P.z[i])) return; portals.push({ path: P, i, out, x: P.x[i], y: P.y[i], z: P.z[i], W: Math.max(P.wallL[i], P.wallR[i]), cav }); }; end(r[0], -1); end(r[r.length - 1], 1); if (cav) continue;
      const step = hi ? 1 : 2, C = hi ? 15 : 9, rows = [], lid = []; for (let a = 0; a < r.length; a += step) { const i = r[a], x = P.x[i], z = P.z[i], row = [], top = []; for (let k = 0; k <= C; k++) { const t = (k / C) * Math.PI, w = (Math.cos(t) < 0 ? P.wallL[i] : P.wallR[i]) + 1.1, [cs, sn] = bore(t), n = (nz.fbm(i * 0.31 + k * 3.7, k * 0.9 + p * 9, 2) - 0.45) * 2.2, d = cs * (w + n * 0.6); row.push([x - P.tz[i] * d, P.y[i] - 0.8 + sn * (8.4 + n), z + P.tx[i] * d]); }
        for (let k = -6; k <= 6; k++) { const d = k * 3.6, lx = x - P.tz[i] * d, lz = z + P.tx[i] * d; F.at(lx, lz, T); const o = P.y[i] + 12.6 + nz.fbm(lx * 0.05, lz * 0.05, 3) * 5; top.push([lx, Math.abs(k) === 6 ? Math.max(T.y - 1, o - 5) : o, lz]); } rows.push(row); lid.push(top); }
      for (let a = 0; a < rows.length - 1; a += 24) { const R = rows.slice(a, a + 25), D = lid.slice(a, a + 25); if (R.length < 2) continue; B.sheet('rock2', R, { col: (j, i) => grey(0.55 + 0.3 * nz(j + a, i)), sky: (j) => I.sky[r[Math.min(r.length - 1, (a + j) * step)]] }); B.sheet('rock', D, { flip: true, col: () => grey(0.9) }); }
    } });
}

// The great cavern: a roof hung over every underground trail at once, with hanging stone and pillars, and a mountainside on top.
export function cavern(B, F, L, hi) {
  if (!(F.track.cavern || []).length) return; const nz = F.nz, S = hi ? 5 : 8, o = {}; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; F.paths.forEach((P) => { for (let i = 0; i < P.N; i++) if (P.kind[i] === 2) { x0 = Math.min(x0, P.x[i]); x1 = Math.max(x1, P.x[i]); z0 = Math.min(z0, P.z[i]); z1 = Math.max(z1, P.z[i]); } }); const pad = 64; x0 -= pad; z0 -= pad; x1 += pad; z1 += pad;
  const nx = Math.ceil((x1 - x0) / S), nZ = Math.ceil((z1 - z0) / S), V = nx + 1, Y = new Float32Array(V * (nZ + 1)), K = new Uint8Array(Y.length), Sk = new Float32Array(Y.length), Lid = new Float32Array(Y.length);
  for (let j = 0; j <= nZ; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * S, z = z0 + j * S, k = j * V + i, y = F.roofAt(x, z); F.at(x, z, o); if (y > -1e8 && o.inCave > -9) K[k] = o.open < -1 ? 2 : 1; Y[k] = y + (nz.fbm(x * 0.06, z * 0.06, 3) - 0.5) * 9 * smooth(o.inCave / 12) - Math.pow(nz(x * 0.33, z * 0.33), 3) * 5 * smooth(o.inCave / 14); Sk[k] = o.sky; Lid[k] = o.over + 1 + nz.fbm(x * 0.05, z * 0.05, 3) * 5; }
  const keep = (i, j) => { const k = j * V + i; return K[k] && K[k + 1] && K[k + V] && K[k + V + 1] && !(K[k] === 2 && K[k + V + 1] === 2); }, CH = 12;
  for (let a = 0; a < nx; a += CH) for (let b = 0; b < nZ; b += CH) { const w = Math.min(CH, nx - a), h = Math.min(CH, nZ - b); let any = false; for (let j = b; j < b + h; j++) for (let i = a; i < a + w; i++) any ||= keep(i, j); if (!any) continue;
    for (const [name, A, flip] of [['rock2', Y, false], ['rock', Lid, true]]) { const rows = []; for (let j = b; j <= b + h; j++) { const row = []; for (let i = a; i <= a + w; i++) { const k = j * V + i; row.push([x0 + i * S, K[k] ? A[k] : 0, z0 + j * S]); } rows.push(row); }
      const at = [rows[0][0][0], rows[0][0][2]], bin = B.bin(name, ...at), i0 = bin.i.length; B.sheet(name, rows, { flip: !flip, bin: at, col: (j, i) => grey(0.6 + 0.35 * nz((a + i) * 0.7, (b + j) * 0.7)), sky: flip ? null : (j, i) => Sk[(b + j) * V + a + i] });
      const ix = bin.i.splice(i0); for (let q = 0; q < ix.length; q += 6) { const c = q / 6; if (keep(a + (c % w), b + Math.floor(c / w))) bin.i.push(...ix.slice(q, q + 6)); } } }
  const r = rng(77); for (const P of F.paths) for (let i = 0; i < P.N; i += hi ? 3 : 6) { if (P.kind[i] !== 2) continue; const sd = r() < 0.5 ? -1 : 1, g = 3 + r() * 20, W = sd > 0 ? P.wallR[i] : P.wallL[i], d = sd * (W + g), x = P.x[i] - P.tz[i] * d, z = P.z[i] + P.tx[i] * d; F.at(x, z, o); if (o.gap < 2 || o.inCave < 5) continue; const top = F.roofAt(x, z), sky = o.sky, fl = o.y, R = 0.7 + r() * 1.8, H = top - fl;
    const cone = (y0, y1, R0, R1) => { const n = 5, pts = [], rad = []; for (let k = 0; k <= n; k++) { const t = k / n; pts.push([x + (nz(k, x) - 0.5) * 0.7, lerp(y0, y1, t), z + (nz(k, z) - 0.5) * 0.7]); rad.push(lerp(R0, R1, Math.pow(t, 0.7)) * (0.8 + nz(k * 3, x) * 0.45)); } B.tube('rock2', pts, rad, hi ? 9 : 6, grey(0.75), { sky }); };
    if (H < 12 && r() < 0.4) cone(fl - 1, top + 3, R * 1.5, R * 1.7); else { cone(top + 3, top - H * (0.15 + r() * 0.3), R * 1.2, 0.08); if (r() < 0.6) cone(fl - 0.8, fl + 1 + r() * 4, R, 0.12); } }
}

// Rock frame round a cave mouth.
export function portal(B, F, m, hi) {
  const nz = F.nz, { path: P, i } = m, tx = P.tx[i] * m.out, tz = P.tz[i] * m.out, rx = -P.tz[i], rz = P.tx[i], n = hi ? 20 : 12, rows = [], hIn = m.cav ? 10.4 : 7.4, wIn = m.W + (m.cav ? 2.6 : 0.9); // tx points out of the hill
  for (let q = 0; q <= 5; q++) { const row = [], t = q / 5; for (let k = 0; k <= n; k++) { const [cs, sn] = bore((k / n) * Math.PI), d = cs * wIn * (1 + t * (0.6 + 0.8 * nz(k * 0.6, 3))), h = -1 + sn * (hIn + 0.6) * (1 + t * (0.75 + 0.5 * nz(k * 0.5, 8))), f = 1.6 - t * t * 6 + (nz.fbm(k * 0.55 + q * 2, q * 1.7 + i, 2) - 0.4) * 3 * (q > 0); row.push([m.x + rx * d + tx * f, m.y + h, m.z + rz * d + tz * f]); } rows.push(row); }
  rows.unshift(rows[0].map((p) => [p[0] - tx * 5, p[1], p[2] - tz * 5])); B.sheet('rock', rows, { flip: m.out < 0, col: (j) => grey(j < 1 ? 0.45 : 0.8) });
}

// A thick loop of stone over the trail. half = half span, H = height of the opening.
export function arch(B, F, x, y, z, yaw, half, H, thick, hi) {
  const nz = F.nz, rx = -Math.cos(yaw), rz = Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw), n = hi ? 30 : 16, s = hi ? 14 : 9, rows = [];
  for (let k = 0; k <= n; k++) { const a = Math.PI * (1.06 - (k / n) * 1.12), cs = Math.cos(a), sn = Math.sin(a), cx = cs * (half + thick * 0.55), cy = sn * (H + thick * 0.5), foot = Math.pow(Math.abs(cs), 3), row = []; for (let q = 0; q <= s; q++) { const b = ((q % s) / s) * Math.PI * 2, wob = 0.72 + 0.65 * nz.fbm(k * 0.33 + x, Math.cos(b) * 1.1 + 5 + Math.sin(b), 3), out = Math.cos(b) * thick * 0.62 * wob * (1 + foot * 0.7), side = Math.sin(b) * thick * 0.75 * wob * (1 + foot * 0.9), px = cx + cs * out, py = cy + sn * out; row.push([x + rx * px + fx * side, y + Math.max(-3, py), z + rz * px + fz * side]); } rows.push(row); }
  B.sheet('rock', rows, { flip: true, col: (j, q) => grey(0.62 + 0.38 * (0.5 + 0.5 * Math.cos((q / s) * 6.283))) });
}

// Flat-topped mountain with a skirt of fallen rock.
export function butte(B, F, x, z, R, H, hi, far = false) {
  const nz = F.nz, n = hi && !far ? 56 : far ? 34 : 28, up = hi && !far ? 18 : 10, rows = [], ao = []; let lo = F.heightAt(x, z) - 6; for (let a = 0; a < 8; a++) lo = Math.min(lo, F.heightAt(x + Math.cos(a * 0.785) * R, z + Math.sin(a * 0.785) * R) - 5);
  for (let k = 0; k <= up + 1; k++) { const t = Math.min(1, k / up), row = [], A = []; for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * 6.283, ca = Math.cos(a), sa = Math.sin(a), lob = 0.72 + 0.5 * nz.fbm(ca * 1.6 + x * 0.01 + 9, sa * 1.6 + z * 0.01 + 9, 3), tal = t < 0.38 ? 1 + (1 - t / 0.38) * 0.75 : 1, lay = layers(nz, (t * H - H * 0.38) * (30 / H), 5) * (R / 60), n3 = nz.fbm(ca * 5 + 3, sa * 5 + t * 2.4, 3) - 0.5, bt = Math.pow(1 - Math.abs(nz(ca * 9 + 20, sa * 9 + 20) * 2 - 1), 3); let r = R * lob * tal - (t > 0.38 ? lay * 1.6 : 0) + n3 * R * 0.16 - bt * R * 0.07 * (t > 0.3 ? 1 : 0.3); if (k > up) r *= 0.05; row.push([x + ca * r, lo + t * H + (k > up ? H * 0.03 : (nz(ca * 3 + 5, sa * 3 + 5) - 0.5) * H * 0.06 * t), z + sa * r]); A.push(clamp(0.92 - bt * 0.4 + n3 * 0.4, 0.3, 1)); } rows.push(row); ao.push(A); }
  B.sheet(far ? 'flatrock' : 'rock', rows, { flip: true, col: (j, i) => grey(ao[j][i]) });
}
// Skyline beyond the edge of the land.
export function skyline(B, F, L, hi) {
  const K = L.skyline; if (!K) return; const nz = F.nz, cx = (F.x0 + F.x1) / 2, cz = (F.z0 + F.z1) / 2, R0 = Math.hypot(F.x1 - F.x0, F.z1 - F.z0) / 2 + 420, y0 = F.base(cx, cz) - 30, r = rng(5);
  if (K.type === 'mesa') { const c = hi ? K.n || 14 : 8; for (let i = 0; i < c; i++) { const a = (i / c) * 6.283 + r() * 0.35, d = R0 * (0.9 + r() * 0.75), s = (70 + r() * 150) * (K.size || 1); butte(B, F, cx + Math.cos(a) * d, cz + Math.sin(a) * d, s, s * (0.75 + r() * 0.5) * (K.h || 1), hi, true); } }
  for (const [dist, h, sd] of K.type === 'mesa' ? [[1.75, 60, 3]] : [[1.0, K.h * 0.55, 1], [1.45, K.h, 2]]) { const n = hi ? 150 : 80, m = 7, rows = []; for (let k = 0; k <= m; k++) { const row = []; for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * 6.283, t = k / m, ca = Math.cos(a), sa = Math.sin(a), pk = K.type === 'peaks' ? Math.pow(nz.ridge(ca * 3.4 + sd * 9, sa * 3.4 + sd * 5, 5), 1.6) : 0.35 + 0.65 * nz.fbm(ca * 4 + sd * 9, sa * 4 + sd * 7, 4), d = R0 * dist - (1 - t) * h * 1.5 + nz.fbm(ca * 14 + 30, sa * 14 + t * 3 + 30, 3) * h * 0.5; row.push([cx + ca * d, y0 - 20 + t * h * pk * 1.6, cz + sa * d]); } rows.push(row); } for (let a = 0; a < n; a += 38) B.sheet('flatrock', rows.map((q) => q.slice(a, Math.min(n + 1, a + 39))), { flip: true, col: () => grey(0.85) }); }
}
// Stone deck from bank to bank with an arched belly (natural bridge).
export function stoneBridge(B, F, P, a, b) {
  const nz = F.nz, rows = [], n = b - a, s = 16; for (let q = 0; q <= n; q++) { const i = F.info[P.id || 0].ix(a + q), W = Math.max(P.wallL[i], P.wallR[i]) + 1.2, th = lerp(9, 2.6, Math.sin((q / n) * Math.PI)), row = []; for (let k = 0; k <= s; k++) { const c = k / s, wob = (nz.fbm(q * 0.3 + 5, k * 0.7, 2) - 0.4) * 2; if (c <= 0.5) { const u = c * 2, e = Math.max(0, Math.abs(u - 0.5) * 2 - 0.86) / 0.14; row.push([lerp(W, -W, u), 0.02 + e * (0.7 + wob * 0.4)]); } else { const g = (c - 0.5) * 2 * Math.PI; row.push([-Math.cos(g) * W * (1 + 0.12 * Math.sin(g)), -Math.sin(g) * th - wob * Math.sin(g)]); } } rows.push(row.map(([d, h]) => [P.x[i] - P.tz[i] * d, P.y[i] + P.bank[i] * d + h, P.z[i] + P.tx[i] * d])); }
  B.sheet('rock', rows, { flip: false, col: (j, k) => grey(k > 8 ? 0.6 : 1) });
}
