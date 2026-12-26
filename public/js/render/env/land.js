// The land as one skin: small squares by the trail, big ones far off, each corner carrying what it is made of.
import * as THREE from 'three';
import { clamp, smooth } from '../../shared/track.js';

const ROOT = 96, SUB = 24;
export function buildGround(F, light, L, hi) {
  const { track } = F, span = L.land?.span ?? 620, X0 = Math.floor((F.x0 - span) / ROOT), X1 = Math.ceil((F.x1 + span) / ROOT), Z0 = Math.floor((F.z0 - span) / ROOT), Z1 = Math.ceil((F.z1 + span) / ROOT);
  const tiles = [], res = new Map(), key = (x, z) => Math.round(x / SUB + 4096) * 8192 + Math.round(z / SUB + 4096), fine = hi ? 1.6 : 3;
  for (let i = X0; i < X1; i++) for (let j = Z0; j < Z1; j++) {
    const x = i * ROOT, z = j * ROOT; let g = 1e9; for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) g = Math.min(g, F.gapAt(x + a * 24, z + b * 24));
    if (g > 62) { const q = g < 1e8 ? 12 : 24; tiles.push([x, z, ROOT, q]); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) res.set(key(x + a * SUB, z + b * SUB), q); continue; }
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const tx = x + a * SUB, tz = z + b * SUB; let q = 1e9; for (let m = 0; m <= 4; m++) for (let n = 0; n <= 4; n++) q = Math.min(q, F.gapAt(tx + m * 6, tz + n * 6)); const r = q < 4 ? fine : q < 16 ? (hi ? 3 : 4) : q < 46 ? 6 : 12; tiles.push([tx, tz, SUB, r]); res.set(key(tx, tz), r); }
  }
  const bins = new Map(), o = {}; let tris = 0;
  const bin = (x, z) => { const k = `${Math.floor(x / 192)},${Math.floor(z / 192)}`; let b = bins.get(k); if (!b) bins.set(k, b = { p: [], n: [], m: [], r: [], d: [], l: [], i: [], v: 0 }); return b; };
  const Hh = new Float32Array(40 * 40);
  for (const [tx, tz, size, step] of tiles) {
    const n = Math.round(size / step), w = n + 3, h = size / n, b = bin(tx + 1, tz + 1), v0 = b.v, rec = [];
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const x = tx + (i - 1) * h, z = tz + (j - 1) * h; F.at(x, z, o); Hh[j * w + i] = o.y; if (i && j && i < w - 1 && j < w - 1) rec.push(vertex(F, x, z, o)); }
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const k = (j + 1) * w + i + 1, y = Hh[k], sx = (Hh[k + 1] - Hh[k - 1]) / (2 * h), sz = (Hh[k + w] - Hh[k - w]) / (2 * h), l = Math.hypot(sx, 1, sz), x = tx + i * h, z = tz + j * h, r = rec[j * (n + 1) + i], nx = -sx / l, ny = 1 / l, nz = -sz / l;
      b.p.push(x, y, z); b.n.push(nx, ny, nz); b.m.push(r[0], r[1], r[2], r[3]); b.r.push(r[4], r[5], r[6], r[7]); b.d.push(r[8], r[9], r[10]); const q = light(x, y, z, nx, ny, nz, r[11]); b.l.push(q[0], q[1], q[2], q[3]); b.v++;
    }
    const W = n + 1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = v0 + j * W + i; const A = Hh[(j + 1) * w + i + 1], B = Hh[(j + 1) * w + i + 2], C = Hh[(j + 2) * w + i + 1], D = Hh[(j + 2) * w + i + 2]; if (Math.abs(A - D) < Math.abs(B - C)) b.i.push(k, k + W, k + W + 1, k, k + W + 1, k + 1); else b.i.push(k, k + W, k + 1, k + 1, k + W, k + W + 1); }
    tris += n * n * 2;
    // Skirts hide the hairline where squares of different size meet.
    const edge = (list, nx_, nz_) => { if (res.get(key(nx_, nz_)) === step && size === SUB) return; let prev = -1; for (const k of list) { const s = v0 + k, e = b.v; for (const [A, c] of [[b.p, 3], [b.n, 3], [b.m, 4], [b.r, 4], [b.d, 3], [b.l, 4]]) for (let q = 0; q < c; q++) A.push(A[s * c + q]); b.p[e * 3 + 1] -= 0.35 + h * 0.18; b.v++; if (prev >= 0) { b.i.push(prev, prev + 1e7, s, s, prev + 1e7, e, s, prev + 1e7, prev, e, prev + 1e7, s); const t = b.i.length; for (let q = t - 12; q < t; q++) if (b.i[q] >= 1e7) b.i[q] = e - 1; tris += 4; } prev = s; } };
    const R = [...Array(W).keys()]; edge(R, tx, tz - 1); edge(R.map((i) => n * W + i), tx, tz + size + 1); edge(R.map((i) => i * W), tx - 1, tz); edge(R.map((i) => i * W + n), tx + size + 1, tz);
  }
  const out = []; for (const b of bins.values()) { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(b.p, 3)); g.setAttribute('normal', f(b.n, 3)); g.setAttribute('aMix', f(b.m, 4)); g.setAttribute('aRoad', f(b.r, 4)); g.setAttribute('aDir', f(b.d, 3)); g.setAttribute('aLit', f(b.l, 4)); g.setIndex(new THREE.BufferAttribute(b.v > 65535 ? new Uint32Array(b.i) : new Uint16Array(b.i), 1)); g.computeBoundingSphere(); out.push(g); }
  return { geos: out, tris };
}

function vertex(F, x, z, o) {
  const nz = F.nz, c = o.c; let road = 0, mud = 0, rock = 0, alt = clamp(nz.fbm(x * 0.017 + 3, z * 0.017, 3) * 2.2 - 0.6, 0, 1), d = 99, hw = 10, ruts = 0, rx = 1, rz = 0, ice = 0;
  if (c) { const M = F.info[c.p].mix, i = c.i, hwk = c.hw; d = c.d; hw = hwk; rx = -c.tz; rz = c.tx; road = smooth((hwk - Math.abs(d) + 2.1) / 4.2); if (c.open && c.gap < -0.5) road = Math.max(road, smooth((-c.gap) / 2));
    if (c.kind === 3 || c.bank > 0) road *= 1 - smooth(c.bank / 4); ruts = smooth((-c.gap) / 2) * (c.open ? 0.35 : 1);
    if (M.mud) mud = M.mud[i] * smooth((hwk + 2 - Math.abs(d)) / 4); if (M.ford) mud = Math.max(mud, M.ford[i] * 0.55); if (M.rocky) { rock = M.rocky[i] * 0.55 * road; } if (M.grassy) road *= 1 - M.grassy[i] * (0.45 + 0.3 * smooth(Math.abs(d) / hwk)); if (M.snowy) road *= 1 - M.snowy[i] * 0.35; if (M.icy) { ice = M.icy[i] * smooth((-c.gap + 3) / 4); road *= 1 - ice; }
    alt = Math.max(alt * smooth((c.gap + 6) / 10), 0.75 * (1 - road) * (1 - smooth((c.gap - 1) / 5)));
    if (c.wh > 1 && c.gap > -1) rock = Math.max(rock, smooth((c.gap + 1) / 2) * (1 - smooth((c.gap - 5) / 4)) * 0.8); if (o.sky < 0.9) rock = Math.max(rock, (1 - road) * 0.75 * (1 - o.sky)); }
  if (o.cut) { road *= 1 - o.cut; ruts *= 1 - o.cut; rock = Math.max(rock, o.cut); }
  if (o.iced) ice = Math.max(ice, o.river < -1 ? 1 : 0); mud = Math.max(mud, o.wet * (o.iced ? 0 : 0.85) * (1 - road));
  return [road, mud, rock, alt, d, hw, ruts, F.puddleAt(x, z), rx, rz, ice, o.sky];
}
