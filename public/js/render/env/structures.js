// Everything folk built: fences, corner boards, ramps, logs, gate, town, bridge, railroad, lanterns, grandstand.
import { lerp, clamp, rng } from '../../shared/track.js';
import { C, shade, mixc, mat, local } from './geo.js';
import { uvOf } from './signs.js';
import { inTown } from './ground.js';
import { wp, crossing } from './scenery.js';
import { grime } from './grime.js';

const at = (track, land, s, d, lift = 0, turn = 0) => { const o = track.at(s, {}); return mat(o.x - o.tz * d, land.besideY(s, d) + lift, o.z + o.tx * d, o.yaw + turn); };
const towards = (d) => (d > 0 ? Math.PI / 2 : -Math.PI / 2); // yaw offset that faces the trail
const BACK = Math.PI; // faces oncoming riders
const sign = (T, M, m, id, x, y, z, w, h, wood) => { const P = (a, b, c) => T.v(m, a, b, c); T.uvQuad(P(x - w / 2, y, z + 0.09), P(x + w / 2, y, z + 0.09), P(x + w / 2, y + h, z + 0.09), P(x - w / 2, y + h, z + 0.09), uvOf(id)); if (wood) M.box(m, x, y - 0.08, z, w + 0.16, h + 0.16, 0.14, wood); };

export function fences(M, track, th, land, r, T, hi) {
  const N = track.N, wood = th.wood.map((h) => C(h)), rock = th.rock.map((h) => C(h)), rails = track.hazards.filter((h) => h.type === 'train');
  if (track.def.fences === false) return; // the course brings its own
  const own = track; for (const track of own.ways) for (const sg of [-1, 1]) {
    let prev = null; const step = hi ? 2 : 3;
    for (let i = 0; i < N; i += step) {
      if ((track.id && !track.has(i * track.ds)) || Math.sign(track.open[i]) === sg || own.ways.some((O) => O.id !== track.id && (O.id ? O : track).has(i * track.ds) && Math.sign(-(O.x[i] - track.x[i]) * track.tz[i] + (O.z[i] - track.z[i]) * track.tx[i]) === sg && Math.hypot(O.x[i] - track.x[i], O.z[i] - track.z[i]) < track.hw[i] + O.hw[i] + 9)) { prev = null; continue; }
      const s = i * track.ds, k = track.kind[i], W = sg > 0 ? track.wallR[i] : track.wallL[i], o = track.at(s, {}), d = sg * (W + 0.8), p = [o.x - o.tz * d, track.id ? o.y + o.bank * d : land.besideY(s, d), o.z + o.tx * d], style = track.id ? 1 : land.nz(i * 0.028 + sg * 31, 8.8);
      if (land.blocks(p[0], p[2], p[1], p[1] + 1.4, 0.9)) { prev = null; continue; } const railGap = rails.some((h) => Math.abs(track.delta(h.s, s)) < 5);
      if (k !== 0 || railGap) { prev = null; continue; }
      if (style < 0.36 && !inTown(track, i / N)) { prev = null; const c = rock[i % 3], bd = sg * (W + 3.5), m = mat(p[0] = o.x - o.tz * bd, (p[1] = land.besideY(s, bd)) + 0.1, p[2] = o.z + o.tx * bd, r() * 6.28, 0.95 + r() * 0.8, 0.75 + r() * 0.75, 0.95 + r() * 0.6), t = T.rocks[i % 6]; if (land.blocks(p[0], p[2], p[1], p[1] + 2, 2.8)) continue; M.template(t, m, (a) => shade(c, 0.72 + a[1] * 0.35 + 0.15)); M.template(T.rocks[(i + 3) % 6], mat(p[0] + o.tx * 1.5, p[1], p[2] + o.tz * 1.5, r() * 6, 0.6 + r() * 0.5), (a) => shade(c, 0.75 + a[1] * 0.3)); continue; }
      const c = wood[(i / step) % 3 | 0], lean = (r() - 0.5) * 0.1, top = [p[0] + lean, p[1] + 1.35, p[2] + lean]; M.beam([p[0], p[1] - 0.5, p[2]], top, 0.2, c);
      if (prev && !land.crosses(prev, p, 0.9)) for (const h of [0.55, 1.1]) M.beam([prev[0], prev[1] + h + (r() - 0.5) * 0.08, prev[2]], [p[0], p[1] + h, p[2]], 0.09, shade(c, 1.08), 0.19); prev = p;
    }
  }
}

export function corners(M, Tx, track, th, land) {
  const paint = C(th.paint), acc = C(th.accent), wood = C(th.wood[2]), across = crossing(track);
  for (const c of track.corners) {
    const len = track.delta(c.s0, c.s1), n = clamp(Math.round(len / 13), 2, 5);
    for (let q = 0; q < n; q++) {
      const s = c.s0 + 6 + (len * (q + 0.35)) / n, o = track.at(s, {}); if (o.kind === 3 || o.kind === 2) continue; const W = c.side > 0 ? o.wallL : o.wallR, d = -c.side * (W + (o.kind === 1 ? 2.1 : 3.5)), m = at(track, land, s, d, 0, BACK + c.side * 0.75); if (across(m.elements[12], m.elements[13], m.elements[14], 2.6)) continue;
      const w = 4.6, h = 1.7, y = o.kind === 1 ? 3.9 : 2.1; M.box(m, 0, y, -0.05, w, h, 0.14, paint, true); M.box(m, -w * 0.36, -0.6, -0.16, 0.18, y + h + 0.5, 0.16, wood); M.box(m, w * 0.36, -0.6, -0.16, 0.18, y + h + 0.5, 0.16, wood);
      const P = (x, yy) => M.v(m, x, yy, 0.045), dir = c.side; // the board faces the rider, so its +x is the rider's right
      for (let k = 0; k < 3; k++) { const x = (k - 1) * 1.42 - dir * 0.36, a = 0.72 * dir, t = 0.62 * dir, y0 = y + 0.12, ym = y + h / 2, y1 = y + h - 0.12; const f = (A, B, D, E) => (dir > 0 ? M.quad(A, B, D, E, acc) : M.quad(B, A, E, D, acc)); f(P(x, y0), P(x + t, y0), P(x + a + t, ym), P(x + a, ym)); f(P(x + a, ym), P(x + a + t, ym), P(x + t, y1), P(x, y1)); }
    }
  }
  for (const c of track.cuts) { const s = c.from * track.length + 4, o = track.at(s, {}), d = c.side * ((c.side > 0 ? o.wallR : o.wallL) + 4), m = at(track, land, s, d, 0.9, BACK - c.side * 0.2); M.box(m, 0, -1.6, -0.12, 0.2, 3.8, 0.18, wood); sign(Tx, M, m, 'SHORT CUT?', 0, 1.7, 0, 4.2, 0.62, wood); const q = (x, y) => M.v(m, x, y, 0.06); const g = C('#ffd04a'); if (c.side > 0) M.tri(q(2.5, 1.6), q(3.5, 2.02), q(2.5, 2.45), g); else M.tri(q(-2.5, 2.45), q(-3.5, 2.02), q(-2.5, 1.6), g); }
  for (const h of track.hazards) if (h.type === 'cows') for (const sg of [-1, 1]) { const o = track.at(h.s - 34, {}), d = sg * ((sg > 0 ? o.wallR : o.wallL) + 3.8), m = at(track, land, h.s - 34, d, 0, BACK); M.box(m, 0, -0.5, -0.12, 0.2, 3, 0.18, wood); sign(Tx, M, m, 'CATTLE XING', 0, 2, 0, 4.4, 0.7, wood); }
}

export function ramps(M, track, th) {
  const wood = th.wood.map((h) => C(h)), paint = C(th.paint), acc = C(th.accent);
  const main = track; for (const r of main.ramps) { const track = main.on(r);
    const n = 14, row = (q, d, extra = 0) => { const o = track.at(r.s + q, {}); return [o.x - o.tz * d, o.y + o.bank * d + r.h * Math.pow(clamp(q / r.len, 0, 1), 1.35) + extra, o.z + o.tx * d]; }, dn = (p, y) => [p[0], y, p[2]];
    for (let k = 0; k < n; k++) { const a = (k / n) * r.len, b = ((k + 1) / n) * r.len, c = shade(wood[(k * 2) % 3], 0.95 + (k % 2) * 0.22); M.quad(row(a, -r.w, 0.03), row(a, r.w, 0.03), row(b, r.w, 0.03), row(b, -r.w, 0.03), c);
      for (const sg of [-1, 1]) { const e = k % 2 ? acc : paint, w0 = sg * r.w, w1 = sg * (r.w - 0.55); M.quad(...(sg > 0 ? [row(a, w1, 0.05), row(a, w0, 0.05), row(b, w0, 0.05), row(b, w1, 0.05)] : [row(a, w0, 0.05), row(a, w1, 0.05), row(b, w1, 0.05), row(b, w0, 0.05)]), e); const p = row(a, w0, 0.03), q = row(b, w0, 0.03), g = track.surface(r.s + a, w0) - 0.6, g2 = track.surface(r.s + b, w0) - 0.6; if (sg > 0) M.quad(dn(p, g), dn(q, g2), q, p, shade(wood[1], 0.75)); else M.quad(dn(q, g2), dn(p, g), p, q, shade(wood[1], 0.75)); } }
    const g = track.surface(r.s + r.len, 0) - 0.6, m = 6; for (let k = 0; k < m; k++) { const a = lerp(-r.w, r.w, k / m), b = lerp(-r.w, r.w, (k + 1) / m), p = row(r.len, a, 0.03), q = row(r.len, b, 0.03); M.quad(dn(q, g), dn(p, g), p, q, shade(wood[k % 3], 0.6)); }
    for (let k = 0; k < 2; k++) for (const sg of [-1, 1]) { const q0 = 2.4 + k * 3, A = row(q0, 0, 0.07), B = row(q0 + 1.3, 0, 0.07), D = row(q0 - 1.7, sg * 2.5, 0.07), E = row(q0 - 0.4, sg * 2.5, 0.07); if (sg > 0) M.quad(A, D, E, B, paint); else M.quad(D, A, B, E, paint); }
  }
}

export function hurdles(M, track, th) {
  const bark = C(th.wood[0], 0.9), cut = C('#e8c48d'), acc = C(th.accent), paint = C(th.paint);
  for (const c of track.barrels) { // chalk ring on the dirt round every turning barrel
    const b = c, n = 24, Q = (a, q) => { const s = b.s + Math.cos(a) * q, d = b.d + Math.sin(a) * q, o = track.at(s, {}); return [o.x - o.tz * d, o.y + o.bank * d + 0.055, o.z + o.tx * d]; };
    for (let k = 0; k < n; k++) { if (k % 3 === 2) continue; const a0 = (k / n) * 6.283, a1 = ((k + 1) / n) * 6.283; M.quad(Q(a0, 1.75), Q(a0, 2.15), Q(a1, 2.15), Q(a1, 1.75), paint); }
  }
  const main = track; for (const h of main.hurdles) { const track = main.on(h);
    for (const back of [7, 9.5, 12]) for (let k = 0; k < 5; k++) { const A = (s, d) => { const o = track.at(s, {}); return [o.x - o.tz * d, o.y + o.bank * d + 0.055, o.z + o.tx * d]; }, d0 = h.d + lerp(-h.w, h.w, k / 5) + 0.12, d1 = h.d + lerp(-h.w, h.w, (k + 1) / 5) - 0.12; M.quad(A(h.s - back, d0), A(h.s - back, d1), A(h.s - back + 0.75, d1), A(h.s - back + 0.75, d0), k % 2 ? acc : paint); }
    const n = 9, pts = [], rad = [], P = (d, y) => { const o = track.at(h.s, {}); return [o.x - o.tz * d, o.y + o.bank * d + y, o.z + o.tx * d]; };
    for (let k = 0; k <= n; k++) { const d = h.d + lerp(-h.w, h.w, k / n); pts.push(P(d, 0.4)); rad.push(0.36); }
    M.tube(pts, rad, 8, (i, k) => (i % 3 === 1 ? shade(paint, k % 2 ? 0.92 : 1) : i % 3 === 0 ? shade(acc, k % 2 ? 0.88 : 1) : shade(bark, k % 2 ? 0.85 : 1.1)));
    for (const sg of [-1, 1]) { const d = h.d + sg * (h.w + 0.02), o = track.at(h.s, {}), c = P(d, 0.4); for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283, b = ((k + 1) / 8) * 6.283, q = (t) => [c[0] + o.tx * Math.cos(t) * 0.37, c[1] + Math.sin(t) * 0.37, c[2] + o.tz * Math.cos(t) * 0.37]; if (sg > 0) M.tri(c, q(a), q(b), cut); else M.tri(c, q(b), q(a), cut); }
      const f = h.d + sg * (h.w + 0.35), a = P(f, -0.3), t = P(f, 3.3); M.beam(a, t, 0.13, bark); const u = P(f + sg * 1.5, 2.75), v = P(f, 2.2); M.tri(t, u, v, acc); M.tri(t, v, u, acc); }
  }
}

export function gate(M, Tx, track, th, land) {
  const o = track.at(0, {}), up = 0.45 + Math.abs(o.bank) * o.hw, wood = C(th.wood[1]), dk = C(th.wood[2]), acc = C(th.accent), paint = C(th.paint), a = -(o.wallL + 1.8), b = o.wallR + 1.8, y0 = o.y, m = mat(o.x, y0, o.z, o.yaw + BACK), ma = mat(o.x, y0, o.z, o.yaw); // m: +x = rider's right
  for (const x of [a, b]) for (const z of [-1.1, 1.1]) { M.box(m, x, -1, z, 0.55, 11.6 + up, 0.55, wood); }
  for (const x of [a, b]) { for (let k = 0; k < 4; k++) { M.beam(M.v(m, x, k * 2.5, -1.1), M.v(m, x, k * 2.5 + 2.5, 1.1), 0.2, dk); M.beam(M.v(m, x, k * 2.5, 1.1), M.v(m, x, k * 2.5 + 2.5, -1.1), 0.2, dk); } M.box(m, x, 10.6 + up, 0, 1.6, 0.25, 3.4, dk); }
  const w = b - a; M.box(m, (a + b) / 2, 6.9 + up, 0, w, 0.45, 0.6, wood, true); M.box(m, (a + b) / 2, 10.2 + up, 0, w, 0.45, 0.6, wood, true);
  for (const f of [m, ma]) { sign(Tx, M, f, 'banner', 0, 7.45 + up, 0.2, Math.min(w - 1.4, 20.5), 2.6, null); sign(Tx, M, f, 'track', 0, 10.75 + up, 0.1, 11, 1.4, dk); }
  for (let i = 0; i < 2; i++) for (let k = 0; k < 14; k++) { const d0 = lerp(-o.hw, o.hw, k / 14), d1 = lerp(-o.hw, o.hw, (k + 1) / 14), P = (s, d) => { const q = track.at(s, {}); return [q.x - q.tz * d, q.y + q.bank * d + 0.03, q.z + q.tx * d]; }; M.quad(P(i * 1.1 - 1.1, d0), P(i * 1.1 - 1.1, d1), P(i * 1.1, d1), P(i * 1.1, d0), (i + k) % 2 ? C('#1b1412') : C('#fff7e6')); }
  // bunting over the straight
  const cols = [acc, paint, C('#ffc23a'), C('#2f8f86')]; for (const u of [0.018, 0.036, 0.075, 0.98]) { const s = u * track.length, q = track.at(s, {}); if (q.kind) continue; const L = -(q.wallL + 1.5), R = q.wallR + 1.5, top = 10 + Math.abs(q.bank) * q.hw + (land.flight(s) ? 5 : 0), P = (f, dy = 0) => { const d = lerp(L, R, f); return [q.x - q.tz * d, q.y + top - Math.sin(f * Math.PI) * 1.7 - dy, q.z + q.tx * d]; }; for (const d of [L, R]) M.beam([q.x - q.tz * d, q.y - 1, q.z + q.tx * d], [q.x - q.tz * d, q.y + top + 0.2, q.z + q.tx * d], 0.26, wood); const n = 18; for (let k = 0; k < n; k++) { const A = P(k / n), B = P((k + 0.86) / n), D = P((k + 0.43) / n, 0.95), c = cols[k % 4]; M.tri(A, D, B, c); M.tri(A, B, D, c); M.beam(P(k / n), P((k + 1) / n), 0.05, dk); } }
}

function building(M, Tx, m, th, r, name, glowBox) {
  const w = 8.5 + r() * 4, dp = 9, h = 4.4 + (r() < 0.45 ? 2.8 : 0), ff = h + 1.6 + r() * 1.3, pal = th.night ? ['#5d566e', '#6d5d60', '#4d5870', '#75697a', '#57505f'] : ['#b0633a', '#d8b27c', '#7e9a94', '#c98f4e', '#9a4a34', '#e6d3a8'], body = C(pal[Math.floor(r() * pal.length)]), trim = C(th.night ? '#9a95ad' : '#f7e6c4'), dk = C(th.wood[2]), pane = th.night ? null : C('#3b3a3e'), roof = shade(dk, 0.8);
  M.tag = 48000; M.box(m, 0, -3, -dp / 2, w, h + 3, dp, body); M.box(m, 0, h, -dp / 2, w + 0.4, 0.3, dp + 0.2, roof);
  M.box(m, 0, 2, 0.1, w + 0.3, ff - 2, 0.25, shade(body, 1.12)); M.tag = 65535; const step = r(); if (step < 0.5) M.box(m, 0, ff, 0.1, w * 0.5, 0.9, 0.25, shade(body, 1.12)); M.box(m, 0, ff + (step < 0.5 ? 0.9 : 0), 0.12, step < 0.5 ? w * 0.54 : w + 0.7, 0.28, 0.6, trim); if (step < 0.5) for (const s of [-1, 1]) M.box(m, s * w * 0.39, ff, 0.12, w * 0.24, 0.24, 0.55, trim);
  for (const s of [-1, 1]) M.box(m, s * (w / 2), 0, 0.2, 0.3, ff, 0.3, trim);
  M.box(m, 0, -2.6, 1.5, w + 0.4, 2.9, 2.8, shade(dk, 1.2)); M.box(m, 0, 3.2, 1.5, w + 0.8, 0.18, 3.1, roof, true); for (let k = 0; k < 4; k++) M.box(m, lerp(-w / 2 + 0.2, w / 2 - 0.2, k / 3), 0.2, 2.7, 0.18, 3, 0.18, trim);
  const win = (x, y, ww, hh) => { M.box(m, x, y - 0.1, 0.24, ww + 0.3, hh + 0.2, 0.08, trim); const q = [[x - ww / 2, y], [x + ww / 2, y], [x + ww / 2, y + hh], [x - ww / 2, y + hh]].map((p) => M.v(m, p[0], p[1], 0.3)); if (pane) M.quad(...q, pane); else { const c = r() < 0.75 ? C('#ffb648', 0.75 + r() * 0.4) : C('#2a2a44'); glowBox.quad(...q, c); } };
  win(-w * 0.29, 1, 1.5, 1.6); win(w * 0.29, 1, 1.5, 1.6); if (h > 6) for (const x of [-0.3, 0, 0.3]) win(x * w, 4.4, 1.1, 1.5); M.box(m, 0, 0.3, 0.22, 1.5, 2.4, 0.12, shade(dk, 0.7)); if (r() < 0.5) M.box(m, w * 0.3, h, -dp * 0.6, 0.8, 1.8, 0.8, C(th.strata[1]));
  sign(Tx, M, m, name, 0, ff - (h > 6 ? 1.25 : 1.45), 0.28, w * 0.82, 1, trim);
  { const W8 = grime(M, null, r); W8.pipe(m, w * 0.46, 0, ff, 0.2); W8.tin(m, (r() - 0.5) * w * 0.5, h - 1.5, 0.24, 1.6 + r() * 1.4, 1.1); for (let i = 0; i < 3; i++) W8.poster(m, (i - 1) * w * 0.24 + r() * 0.5, 0.7 + r() * 0.5, 0.3); if (r() < 0.6) W8.roof(m.clone().multiply(mat(0, 0, -dp / 2)), w * 0.8, 6, h + 0.3); }
  if (r() < 0.8) { const x = -w * 0.3 + r() * w * 0.6; if (r() < 0.5) { M.box(m, x, 0.3, 2.2, 0.9, 0.7, 0.7, C('#b98a52')); M.box(m, x + 0.5, 1, 2.1, 0.6, 0.55, 0.6, C('#a87642')); } else M.box(m, x, 0.3, 1.9, 1.8, 0.5, 0.6, shade(dk, 1.4)); }
  return w;
}
const NAMES = ['SALOON', 'BANK', 'GENERAL STORE', 'SHERIFF', 'HOTEL', 'LIVERY', 'BARBER', 'UNDERTAKER', 'ASSAY OFFICE', 'GAZETTE', 'FEED & SEED', 'TELEGRAPH', 'GUNSMITH', 'DANCE HALL'];
export function town(M, Tx, glowM, track, th, land, r, people) {
  const t = track.def.town; if (!t) return; const span = ((t.to - t.from + 1) % 1) * track.length, s0 = t.from * track.length; let n = Math.floor(r() * 5);
  const gateAt = track.delta(s0, 0) + 0;
  for (const sg of [-1, 1]) {
    let q = 6; while (q < span - 6) {
      const s = s0 + q, o = track.at(s, {}), near = Math.abs(track.delta(0, s)); if (near < 5 || o.kind) { q += 6; continue; }
      if (sg > 0 && track.delta(0, s) > -46 && track.delta(0, s) < -8) { q = grandstand(M, track, th, land, s0, q, sg, people); continue; }
      const W = sg > 0 ? o.wallR : o.wallL, d = sg * (W + 5.6), m = at(track, land, s + 5.5, d, 0, towards(d)); const w = building(M, Tx, m, th, r, NAMES[n++ % NAMES.length], glowM); 
      for (let k = 0; k < 7; k++) if (r() < 0.8) people.push({ s: s + 0.5 + k * 1.6 + r() * 0.9, d: sg * (W + (k % 2 ? 1.2 : 2.3) + r() * 0.5) }); q += w + 1.2 + (r() < 0.25 ? 6 : r() * 2);
    }
  }
}
function grandstand(M, track, th, land, s0, q, sg, people) {
  const s = s0 + q, len = 28, o = track.at(s + len / 2, {}), W = sg > 0 ? o.wallR : o.wallL, d = sg * (W + 1.8), m = at(track, land, s + len / 2, d, 0, towards(d)), wood = th.wood.map((h) => C(h)), acc = C(th.accent), paint = C(th.paint);
  for (let k = 0; k < 6; k++) { M.box(m, 0, -1 + (k ? 0 : 0), -k * 1.25 - 0.6, len, 1.7 + k * 0.85, 1.25, shade(wood[k % 3], 1.1)); for (let x = -len / 2 + 0.8; x < len / 2 - 0.4; x += 1.05) if ((Math.sin(x * 91 + k * 47) + 1) / 2 < 0.86) { const p = M.v(m, x + Math.sin(x * 7 + k) * 0.2, 0.7 + k * 0.85, -k * 1.25 - 0.6); people.push({ x: p[0], y: p[1], z: p[2], yaw: o.yaw + towards(d) }); } }
  for (let x = -len / 2; x <= len / 2; x += len / 4) { M.box(m, x, -1, -7.6, 0.3, 10.2, 0.3, wood[2]); M.box(m, x, -1, 0.3, 0.3, 9, 0.3, wood[2]); }
  const n = 14; for (let k = 0; k < n; k++) { const a = lerp(-len / 2 - 0.6, len / 2 + 0.6, k / n), b = lerp(-len / 2 - 0.6, len / 2 + 0.6, (k + 1) / n), c = k % 2 ? acc : paint, P = (x, y, z) => M.v(m, x, y, z); M.quad(P(a, 7.9, 1.1), P(b, 7.9, 1.1), P(b, 9.3, -8.2), P(a, 9.3, -8.2), c); M.quad(P(a, 7.88, 1.1), P(a, 9.28, -8.2), P(b, 9.28, -8.2), P(b, 7.88, 1.1), shade(c, 0.6)); M.tri(P(a, 7.9, 1.1), P((a + b) / 2, 7, 1.12), P(b, 7.9, 1.1), c); M.box(m, (a + b) / 2, 0.2, 0.12, b - a, 0.7, 0.08, c); }
  return q + len + 2;
}

export function bridge(M, track, th, land) {
  const N = track.N, wood = th.wood.map((h) => C(h)), dk = C(th.wood[1], 0.72);
  for (const b of track.def.bridges || []) {
    if (b.style === 'isle') { // a painted rail by each jump; where it stops, the island's edge is open
      const L = track.length, on = (s) => { const i = Math.floor((s % L) / track.ds) % N; return !track.gap[i] && !track.edge[i]; }, Q = (s, sg, y) => { const o = track.at(s % L, {}), wall = (sg > 0 ? track.wallR : track.wallL)[o.i], d = sg * clamp(wall + 0.2, o.hw + 0.8, o.hw + 1.25); return [o.x - o.tz * d, o.y + o.bank * d + y, o.z + o.tx * d]; };
      for (let s = b.from * L, k = 0; s < b.to * L; s += 4, k++) { if (!on(s)) continue; const next = on(s + 4) && s + 4 < b.to * L; for (const sg of [-1, 1]) { M.beam(Q(s, sg, -0.4), Q(s, sg, 1.4), 0.3, k % 2 ? C(th.paint) : wood[0]); if (next) for (const h of [0.65, 1.2]) M.beam(Q(s, sg, h), Q(s + 4, sg, h), 0.2, h > 1 ? C(th.accent) : wood[1]); } }
      continue;
    }
    if (b.style === 'wall' || b.style === 'isle' || b.style === 'ridge') continue; const rope = b.style === 'rope';
    const s0 = b.from * track.length + 0.6, s1 = b.to * track.length; let k = 0; const P = (s, d, y) => { const o = track.at(s, {}); return [o.x - o.tz * d, o.y + o.bank * d + y, o.z + o.tx * d]; };
    const out = (s, sg) => { let d = 0; for (const e of [-3, 0, 3]) { const o = track.at(s + e, {}), W = sg > 0 ? o.wallR : o.wallL; d = Math.max(d, W < o.hw ? W + 0.35 : clamp(W + 0.35, o.hw + 0.6, o.hw + 1.45)); } return d; }; // where the rail stands: just past the furthest a rider can go
    for (let s = s0; s < s1; s += 1.02, k++) { if (track.gap[Math.floor(s / track.ds) % N]) continue; const o = track.at(s, {}), jag = 0.2 + ((k * 37) % 7) * 0.05, wl = out(s, -1) + jag, wr = out(s, 1) + jag, m = local(mat(o.x, o.y - 0.28, o.z, o.yaw), 0, 0, 0, 0, 0, -Math.atan(o.bank)); M.box(m, (wl - wr) / 2, 0, 0, wl + wr, 0.3, 0.92, shade(wood[(k * 7) % 3], 0.88 + ((k * 13) % 5) * 0.06), true); }
    for (let s = s0; s < s1; s += 4) for (const sg of [-1, 1]) { const gi = Math.floor(s / track.ds); if (track.gap[gi % N] || track.gap[(gi + 2) % N]) continue; const o = track.at(s, {}), d = sg * out(s, sg), d2 = sg * out(s + 4, sg), other = land.crosses(P(s, d, 1), P(s + 4, d2, 1), 0.4), bare = track.edge[gi % N] || other; if (!bare) M.beam(P(s, d, -0.3), P(s, d, 1.35), 0.24, wood[0]); if (!bare) for (const h of [0.6, 1.2]) M.beam(P(s, d, h), P(s + 4, d2, h), 0.12, wood[2], 0.2); for (const f of [0.55, 0.95]) M.beam(P(s, d * f, -0.75), P(s + 4, d2 * f, -0.75), 0.5, dk, 0.85); }
    if (rope) for (const sg of [-1, 1]) { const Q = (s, y) => { const f = (s - s0) / (s1 - s0); return P(s, sg * (out(s, sg) + 0.45), y + Math.abs(f * 2 - 1) ** 2 * 5); }; for (let s = s0; s < s1 - 3; s += 3) { M.beam(Q(s, 2.2), Q(Math.min(s1, s + 3), 2.2), 0.26, wood[2]); M.beam(Q(s, 2.2), P(s, sg * (out(s, sg) + 0.4), 0), 0.09, wood[1]); } for (const s of [s0, s1]) M.beam(P(s, sg * (track.at(s, {}).hw + 1.6), -5), P(s, sg * (track.at(s, {}).hw + 1.6), 8.2), 0.9, wood[0]); }
    if (!rope) for (let s = s0 + 3; s < s1; s += 7) {
      const o = track.at(s, {}), top = o.y - 1.1, legs = [-1, -0.35, 0.35, 1].map((f) => { const a = f * (o.hw - 0.5), bt = f * (o.hw + 3.5), x = o.x - o.tz * bt, z = o.z + o.tx * bt; return { a: [o.x - o.tz * a, top, o.z + o.tx * a], x, z, g: land.heightAt(x, z) - 0.8 }; });
      if (legs.some((l) => land.clearance(l.x, l.z, true) < 0.4 || land.crosses([l.a[0], top - 3, l.a[2]], [l.x, l.g, l.z], 1.6))) continue; // leave the road below open
      const H = top - Math.min(...legs.map((l) => l.g)); if (H < 1.5) continue; const pt = (l, y) => { const f = clamp((top - y) / 17, 0, 1); return [lerp(l.a[0], l.x, f), y, lerp(l.a[2], l.z, f)]; };
      for (const l of legs) M.beam([l.a[0], top + 0.4, l.a[2]], pt(l, l.g), 0.42, dk); M.beam(P(s, -o.hw - 0.3, -1.1), P(s, o.hw + 0.3, -1.1), 0.5, dk);
      const lo = Math.max(legs[0].g, legs[3].g); let y = top; while (y - 4.4 > lo) { const y2 = y - 4.4; M.beam(pt(legs[0], y2), pt(legs[3], y2), 0.3, wood[1]); M.beam(pt(legs[0], y), pt(legs[3], y2), 0.2, wood[2]); M.beam(pt(legs[3], y), pt(legs[0], y2), 0.2, wood[2]); y = y2; }
    }
    // Stone portals where road meets timber
    for (const s of [s0 + 1, s1 - 1]) for (const sg of [-1, 1]) { const o = track.at(s, {}), m = mat(o.x - o.tz * sg * (o.hw + 2.9), o.y - 6, o.z + o.tx * sg * (o.hw + 2.9), o.yaw); if (land.blocks(m.elements[12], m.elements[14], o.y, o.y + 2.6, 2.4)) continue; M.box(m, 0, 0, 0, 1.7, 8.2, 2, C(th.rock[1])); M.box(m, 0, 8.2, 0, 2.1, 0.4, 2.4, C(th.rock[0])); }
  }
}

export function railroad(M, Tx, glowM, track, th, land, T, lamps) {
  const steel = C(th.night ? '#aeb9d0' : '#8a8f96'), tie = C(th.wood[2], 0.8), wood = C(th.wood[1]), rk = th.rock.map((h) => C(h)), black = C('#07060a');
  for (const h of track.hazards) if (h.type === 'train') {
    const m = mat(h.x, h.y, h.z, h.yaw), hw = h.hw, yAt = (x) => (Math.abs(x) < hw + 5 ? track.surface(h.s, -x) - h.y : 0); // local +x is the rider's left
    for (let x = -54; x < 54; x += 0.95) if (Math.abs(x) > hw + 0.5) M.box(m, x, -0.42, 0, 0.32, 0.5, 3.1, tie);
    const strip = (x0, x1, z0, z1, lift, col) => M.quad(M.v(m, x0, yAt(x0) + lift, z1), M.v(m, x1, yAt(x1) + lift, z1), M.v(m, x1, yAt(x1) + lift, z0), M.v(m, x0, yAt(x0) + lift, z0), col);
    for (const z of [-0.82, 0.82]) for (let x = -56; x < 56; x += 2) { if (Math.abs(x + 1) < hw + 3) strip(x, x + 2, z - 0.09, z + 0.09, 0.085, steel); else M.box(m, x + 1, 0.02, z, 2.02, 0.16, 0.13, steel); }
    const plank = (hw * 2) / 16; for (let q = 0; q < 6; q++) for (let k = 0; k < 16; k++) strip(-hw + k * plank, -hw + (k + 1) * plank, -2.4 + q * 0.8, -2.4 + q * 0.8 + 0.74, 0.05, shade(wood, 0.8 + (((k >> 2) * 5 + q * 3) % 4) * 0.1));
    const lamp = [];
    for (const sg of [-1, 1]) { // portals and the hill each end of the line disappears into
      let len = 47; while (len > 8 && land.clearance(...((p) => [p[0], p[2]])(M.v(m, sg * (52 + len), 0, 0))) < 11) len -= 3;
      const pm = (x, y, z) => M.v(m, sg * x, y, z), K = 9, rings = []; for (let q = 0; q <= 7; q++) { const f = q / 7, x = 52.5 + f * len, R = []; for (let k = 0; k <= K; k++) { const a = Math.PI * (k / K), e = q === 7 ? 0.45 : 1, w = 0.85 + land.nz(q * 2.3 + sg * 9, k * 1.7) * 0.4; R.push(pm(x + (q ? (land.nz(q, k) - 0.5) * 2 : 0), -4 + Math.sin(a) * (14.5 + Math.sin(f * 5) * 1.6) * w * e, Math.cos(a) * 11.5 * w * e)); } rings.push(R); }
      for (let q = 0; q < 7; q++) for (let k = 0; k < K; k++) { const c = shade(rk[(q + k) % 3], 0.8 + land.nz(q * 5, k * 3) * 0.4), a = rings[q], b = rings[q + 1]; if (sg > 0) M.quad(a[k], a[k + 1], b[k + 1], b[k], c); else M.quad(a[k], b[k], b[k + 1], a[k + 1], c); }
      const I = []; for (let k = 0; k <= K; k++) { const a = Math.PI * (k / K); I.push(pm(52.5, Math.min(6.2, Math.sin(a) * 7.4) - 0.5, clamp(Math.cos(a) * 4.4, -3, 3))); } const F = (a, b, c, d, col) => (sg > 0 ? M.quad(a, d, c, b, col) : M.quad(a, b, c, d, col)); for (let k = 0; k < K; k++) F(I[k], rings[0][k], rings[0][k + 1], I[k + 1], shade(rk[k % 3], 0.85));
      const c0 = pm(52.7, 0, 0), J = I.map((p) => { const v = pm(52.7, 0, 0), u = pm(52.5, 0, 0); return [p[0] + v[0] - u[0], p[1], p[2] + v[2] - u[2]]; }); for (let k = 0; k < K; k++) { M.tri(c0, J[k], J[k + 1], black); M.tri(c0, J[k + 1], J[k], black); }
      for (const z of [-3.2, 3.2]) M.beam(pm(52.1, -1, z), pm(52.1, 6.1, z), 0.6, wood); M.beam(pm(52.1, 6.2, -4), pm(52.1, 6.2, 4), 0.7, wood);
    }
    for (const sg of [-1, 1]) { // crossbuck and warning lamps, facing oncoming riders on both sides
      const o = track.at(h.s - 7, {}), d = sg * ((sg > 0 ? o.wallR : o.wallL) + 2.7), p = at(track, land, h.s - 7, d, 0, BACK), dk = C('#2b2320'), wh = C('#fdf6e6'); M.box(p, 0, -0.5, 0, 0.24, 5.2, 0.24, dk);
      for (const a of [0.55, -0.55]) { const q = local(p, 0, 4.1, 0.2, 0, 0, a); M.box(q, 0, -0.26, 0, 3.6, 0.52, 0.07, wh, true); } sign(Tx, M, p, 'RAILROAD', 0, 2.55, 0.16, 2.8, 0.42, wh); M.box(p, 0, 1.9, 0.1, 1.7, 0.18, 0.12, dk); for (const x of [-0.7, 0.7]) { M.box(p, x, 1.6, 0.08, 0.72, 0.72, 0.1, dk, true); lamp.push({ p: M.v(p, x, 1.96, 0.18), side: x > 0 ? 1 : 0 }); }
    }
    lamps.cross = lamp; lamps.crossHazard = h;
  }
}

export function lanternPosts(M, track, th, land, glow, lamps, r) {
  const wood = C(th.wood[2]), gap = 17; let k = 0;
  for (let s = 5; s < track.length - 4; s += gap, k++) { const o = track.at(s, {}); if (o.kind >= 2) continue; const sg = k % 2 ? 1 : -1, W = sg > 0 ? o.wallR : o.wallL; if (W - o.hw > 6) continue; const d = sg * (W + 1.5), m = at(track, land, s, d, 0, towards(d)); M.box(m, 0, -0.5, 0, 0.18, 4, 0.18, wood); M.beam(M.v(m, 0, 3.3, 0), M.v(m, 0, 3.3, 1.25), 0.13, wood); M.box(m, 0, 2.55, 1.1, 0.42, 0.12, 0.42, wood, true); M.box(m, 0, 3.08, 1.1, 0.46, 0.14, 0.46, wood, true); glow.push(M.v(m, 0, 2.86, 1.1)); lamps.push({ s, d: d - sg * 4, r: 8.5 }); }
}
export function timberArch(M, Tx, track, th, land, u, glow, id) { const s = u * track.length, o = track.at(s, {}), m = mat(o.x, o.y, o.z, o.yaw + BACK), wood = C(th.wood[0]), a = -(o.wallL + 1.9), b = o.wallR + 1.9; for (const x of [a, b]) { M.box(m, x, -1.5, 0, 0.7, 11.5, 0.7, wood); M.beam(M.v(m, x, 7.2, 0), M.v(m, x * 0.78, 9.7, 0), 0.32, wood); } M.box(m, (a + b) / 2, 9.6, 0, b - a + 3, 0.6, 0.6, wood, true); sign(Tx, M, m, id, 0, 7.5, 0.1, 8, 1.5, C(th.wood[2])); for (const x of [-3.4, 3.4]) M.beam(M.v(m, x, 8.9, 0), M.v(m, x, 9.8, 0), 0.08, wood); for (const x of [-8, -5.4, 5.4, 8]) { M.beam(M.v(m, x, 8.6, 0), M.v(m, x, 9.7, 0), 0.06, wood); glow.push(M.v(m, x, 8.4, 0)); } }

export function landmarks(M, Tx, track, th, land, r, blades, people, plain = false) {
  const wood = th.wood.map((h) => C(h)), N = track.N; const spot = (u, sg, out) => { const s = u * track.length, o = track.at(s, {}), W = sg > 0 ? o.wallR : o.wallL, d = sg * (W + out), x = o.x - o.tz * d, z = o.z + o.tx * d; return { x, z, y: land.heightAt(x, z), yaw: o.yaw + towards(d), ok: o.kind === 0 && land.clearance(x, z) > out * 0.6 }; };
  const place = plain ? () => {} : (us, out, fn) => { for (const u of us) for (const sg of [1, -1]) { const p = spot(u, sg, out); if (p.ok) return fn(p); } };
  place([0.13, 0.12, 0.62, 0.9], 15, (p) => { const m = mat(p.x, p.y, p.z, p.yaw), P = (x, y, z) => M.v(m, x, y, z); for (const [x, z] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) M.beam(P(x * 1.25, -1, z * 1.25), P(x * 0.95, 8, z * 0.95), 0.35, wood[2]); for (const y of [2.5, 5.5]) for (const [a, b] of [[[-2.1, -2.1], [2.1, -2.1]], [[2.1, -2.1], [2.1, 2.1]], [[2.1, 2.1], [-2.1, 2.1]], [[-2.1, 2.1], [-2.1, -2.1]]]) { M.beam(P(a[0], y, a[1]), P(b[0], y, b[1]), 0.18, wood[0]); M.beam(P(a[0], y - 2.4, a[1]), P(b[0], y + 2.4, b[1]), 0.12, wood[0]); } M.tube([P(0, 8, 0), P(0, 12.6, 0), P(0, 14.6, 0)], [3, 3, 0], 14, (i, k) => (i ? C(th.accent, 0.8) : shade(wood[k % 3], 1.15))); M.box(m, 0, 7.7, 0, 6.6, 0.3, 6.6, wood[2], true); sign(Tx, M, m, 'RIDE HARD', 0, 9.6, 2.95, 5, 1.3, C(th.paint)); });
  place([0.955, 0.93, 0.5, 0.35], 14, (p) => { const m = mat(p.x, p.y, p.z, p.yaw), P = (x, y, z) => M.v(m, x, y, z), top = 13; for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [1.7, 1.7], [-1.7, 1.7]]) M.beam(P(x, -1, z), P(x * 0.12, top, z * 0.12), 0.22, wood[0]); for (let y = 1.5; y < 12; y += 2.6) { const f = 1.7 * (1 - y / 14.5), g = 1.7 * (1 - (y + 2.4) / 14.5); for (const [a, b] of [[-1, 1], [1, -1]]) { M.beam(P(a * f, y, f), P(b * g, y + 2.4, g), 0.1, wood[1]); M.beam(P(f, y, a * f), P(g, y + 2.4, b * g), 0.1, wood[1]); M.beam(P(a * f, y, -f), P(b * g, y + 2.4, -g), 0.1, wood[1]); } } M.beam(P(0, top, -3.4), P(0, top, 1.1), 0.16, wood[2]); const c = C(th.accent); M.quad(P(0.02, top - 0.8, -4.6), P(0.02, top - 0.4, -3.1), P(0.02, top + 0.4, -3.1), P(0.02, top + 0.9, -4.6), c); M.quad(P(-0.02, top - 0.8, -4.6), P(-0.02, top + 0.9, -4.6), P(-0.02, top + 0.4, -3.1), P(-0.02, top - 0.4, -3.1), c); blades.push({ p: P(0, top, 1.2), yaw: p.yaw }); });
  // Covered wagon, hay, and roadside boards wherever the ride is straight and open
  let last = -99; const ids = ['YEEHAW!', 'SNAKE OIL', 'HAY  5 CENTS', 'RIDE HARD', 'SALOON']; let n = 0;
  for (let i = 0; i < N; i += 3) { const s = i * track.ds; if (track.kind[i] || inTown(track, i / N) || Math.abs(track.curv[i]) > 0.012 || s - last < 85) continue; const sg = n % 2 ? 1 : -1, W = sg > 0 ? track.wallR[i] : track.wallL[i]; if (W - track.hw[i] > 6 || track.hazards.some((h) => h.type === 'train' && Math.abs(track.delta(h.s, s)) < 26)) continue; last = s; const o = track.at(s, {}), d = sg * (W + 5), x = o.x - o.tz * d, z = o.z + o.tx * d; if (land.clearance(x, z) < 2) continue; const m = at(track, land, s, d, 0, BACK - sg * -0.35); if ([-3.3, 0, 3.3].some((q) => { const p = M.v(m, q, 1, 0); return land.blocks(p[0], p[2], p[1], p[1] + 3, 1.6); })) continue; for (const q of [-2.6, 2.6]) M.box(m, q, -1, -0.15, 0.25, 4.6, 0.25, wood[2]); sign(Tx, M, m, ids[n % 5], 0, 1.7, 0, 6.6, 1.6, wood[0]); const hm = at(track, land, s + 9, -sg * ((sg > 0 ? track.wallL[i] : track.wallR[i]) + 2.6), 0, 0.2); if (!land.blocks(hm.elements[12], hm.elements[14], hm.elements[13], hm.elements[13] + 2, 2.4)) for (const [a, b, c] of [[0, 0, 0], [0, 0, 1.6], [0, 0.8, 0.8]]) M.box(hm, a, b, c - 1, 1.1, 0.8, 1.5, C(th.night ? '#9a8f76' : '#e9bf55')); n++; }
  // Fans at the best corners
  for (const c of track.corners) { if (c.radius > 38) continue; for (let k = 0; k < 9; k++) { const s = c.apex - 8 + r() * 24, o = track.at(s, {}); if (o.kind) continue; const W = c.side > 0 ? o.wallL : o.wallR; people.push({ s, d: -c.side * (W + 2.6 + r() * 2) }); } }
}
