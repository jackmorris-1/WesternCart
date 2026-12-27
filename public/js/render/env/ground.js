// Terrain heightfield and the dirt ribbon the horses run on.
import * as THREE from 'three';
import { lerp, clamp, smooth } from '../../shared/track.js';
import { C, mixc, shade, noise2 } from './geo.js';

export const inTown = (track, u) => track.def.town && track.inRange(u, track.def.town.from, track.def.town.to);

// Every sample of every road, main trail and second routes, in flat lists. i: which main sample it belongs to.
function everyRoad(track) {
  const o = { i: [] }, K = ['x', 'z', 'y', 'tx', 'tz', 'wallL', 'wallR', 'kind', 'bank']; for (const k of K) o[k] = [];
  for (const W of track.ways || [track]) for (let i = 0; i < track.N; i++) { if (W.id && !W.has(i * track.ds)) continue; for (const k of K) o[k].push(W[k][i]); o.i.push(i); if (W.open[i]) { const L = o.wallL, R = o.wallR, e = L.length - 1; if (W.open[i] > 0) R[e] = Math.max(R[e], W.open[i]); else L[e] = Math.max(L[e], -W.open[i]); } }
  return o;
}

export function buildLand(track, th, hi, shape = null) { // shape(x, z, y, gap, i) lets a map bend its own land
  const N = track.N, nz = noise2(track.def.seed), night = th.night, A = everyRoad(track), M = A.x.length;
  const minX = Math.min(...A.x), maxX = Math.max(...A.x), minZ = Math.min(...A.z), maxZ = Math.max(...A.z);
  const axis = (a, b) => { const step = hi ? 5 : 8, o = []; a -= 70; b += 70; for (let v = a; v <= b; v += step) o.push(v); let l = a, r = o[o.length - 1], w = step; while (r < b + 750) { w *= 1.28; r += w; l -= w; o.push(r); o.unshift(l); } return o; };
  const X = axis(minX, maxX), Z = axis(minZ, maxZ), nx = X.length, nZ = Z.length, H = new Float32Array(nx * nZ), G = new Float32Array(nx * nZ);
  const flat = new Float32Array(N); for (let i = 0; i < N; i++) flat[i] = inTown(track, i / N) ? 27 : 9;
  for (let p = 0; p < 20; p++) { const c = flat.slice(); for (let i = 0; i < N; i++) flat[i] = (c[(i + N - 1) % N] + c[i] + c[(i + 1) % N]) / 3; }
  const rails = track.hazards.filter((h) => h.type === 'train');
  // Signed gap to the fence line of the nearest stretch of road (negative = inside the course).
  const probe = (x, z) => { let b = 1e9, bi = 0; for (let i = 0; i < M; i++) { const dx = x - A.x[i], dz = z - A.z[i], d = dx * dx + dz * dz; if (d < b) { b = d; bi = i; } } const d = (x - A.x[bi]) * -A.tz[bi] + (z - A.z[bi]) * A.tx[bi]; return { i: A.i[bi], dist: Math.sqrt(b), d, gap: Math.sqrt(b) - (d > 0 ? A.wallR[bi] : A.wallL[bi]) }; };
  let wide = 0; for (let i = 0; i < M; i++) wide = Math.max(wide, A.wallL[i], A.wallR[i]);
  const tx = Float64Array.from(A.tx), tz = Float64Array.from(A.tz), X0 = Float64Array.from(A.x), Z0 = Float64Array.from(A.z), wR = A.wallR, wL = A.wallL, kd = A.kind;
  const clearance = (x, z, skipBridge = false) => { let g = 1e9, far = 1e18; for (let i = 0; i < M; i++) { const dx = x - X0[i], dz = z - Z0[i], q = dx * dx + dz * dz; if (q > far || (skipBridge && kd[i] === 3)) continue; const d = Math.sqrt(q) - (dx * -tz[i] + dz * tx[i] > 0 ? wR[i] : wL[i]); if (d < g) { g = d; const m = Math.max(0, g + wide); far = m * m; } } return g; };
  // Side streams: a smooth line each, carved into the land. stream() = metres from the nearest bank.
  const streams = track.def.streams || []; for (const st of streams) { const q = st.pts, o = st.line = []; for (let i = 0; i < q.length - 1; i++) { const a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], d = q[Math.min(q.length - 1, i + 2)], n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 6); for (let k = 0; k < n; k++) { const t = k / n; o.push([0, 1, 2].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); } } o.push(q[q.length - 1]); }
  for (const st of streams) { st.flat = new Float64Array(st.line.flat()); st.box = [0, 1].flatMap((e) => [Math.min(...st.line.map((p) => p[e])), Math.max(...st.line.map((p) => p[e]))]); }
  const near = (x, z) => { let b = 1e9, y = 0, deep = 0; for (const st of streams) { const B = st.box, ox = Math.max(B[0] - x, x - B[1], 0), oz = Math.max(B[2] - z, z - B[3], 0); if (Math.sqrt(ox * ox + oz * oz) - st.w >= b) continue; const f = st.flat; let m = 1e18, at = 0; for (let k = 0; k < f.length; k += 3) { const dx = f[k] - x, dz = f[k + 1] - z, d = dx * dx + dz * dz; if (d < m) { m = d; at = k; } } const d = Math.sqrt(m) - st.w; if (d < b) { b = d; y = f[at + 2]; deep = st.deep; } } return { d: b, y, deep }; }, stream = (x, z) => near(x, z).d;
  const Bn = Math.ceil(N / 5), B5 = new Float64Array(Bn * 4); for (let k = 0; k < Bn; k++) B5.set([X0[k * 5], Z0[k * 5], track.bio.green[k * 5], track.bio.snow[k * 5]], k * 4);
  const bio = (x, z) => { let g = 0, w = 0, t = 0; for (let k = 0; k < B5.length; k += 4) { const dx = x - B5[k], dz = z - B5[k + 1], p = dx * dx + dz * dz + 300, q = 1 / (p * p); g += B5[k + 2] * q; w += B5[k + 3] * q; t += q; } return [g / t, w / t]; };
  // Only trail within 95 m bends the land, so each row, then each run of eight columns, looks at a short list. Every fourth sample sets the lie of the land further out.
  const lie = []; for (let k = 0; k < M; k += 4) if (kd[k] !== 3) lie.push(X0[k], Z0[k], A.y[k]); const Lie = new Float64Array(lie), rowK = new Int32Array(M), colK = new Int32Array(M); let nr = 0, nc = 0;
  for (let j = 0; j < nZ; j++) for (let i = 0; i < nx; i++) {
    const x = X[i], z = Z[j]; let best = 1e9, bi = 0, bd = 0, cap = 1e9, wy = 0, ws = 0;
    if (!i) { nr = 0; for (let k = 0; k < M; k++) if (Math.abs(z - Z0[k]) < 95) rowK[nr++] = k; } if (!(i & 7)) { const a = x - 95, b = X[Math.min(nx - 1, i + 7)] + 95; nc = 0; for (let q = 0; q < nr; q++) { const v = X0[rowK[q]]; if (v > a && v < b) colK[nc++] = rowK[q]; } }
    for (let k = 0; k < Lie.length; k += 3) { const dx = x - Lie[k], dz = z - Lie[k + 1], d2 = dx * dx + dz * dz, w = 1 / (d2 * d2 + 4e5); wy += Lie[k + 2] * w; ws += w; }
    for (let c = 0; c < nc; c++) {
      const k = colK[c], dx = x - X0[k], dz = z - Z0[k], d2 = dx * dx + dz * dz;
      if (d2 > 9000) continue; const d = Math.sqrt(d2), lat = -dx * A.tz[k] + dz * A.tx[k], W = lat > 0 ? A.wallR[k] : A.wallL[k];
      if (A.kind[k] === 3) { if (d < W + 7) cap = Math.min(cap, A.y[k] - 1.3); continue; }
      const g = d - W, yb = A.y[k] + A.bank[k] * clamp(lat, -W, W); cap = Math.min(cap, yb - 1 + Math.max(0, g - 9) * 0.85); if (g < best) { best = g; bi = A.i[k]; bd = yb; }
    }
    const base = ws ? wy / ws : 0, far = Math.max(0, (best > 1e8 ? 120 : best) - 30);
    let y = base - 1.5 + (nz.fbm(x * 0.011, z * 0.011, 4) - 0.42) * th.amp * 2.6 + Math.pow(Math.min(1, far / 260), 1.5) * (nz.fbm(x * 0.004 + 9, z * 0.004, 3) - 0.3) * 38;
    if (best < 1e8) y = lerp(bd - 1, y, smooth((best - flat[bi]) / 34));
    if (shape) y = shape(x, z, y, best, bi, nz);
    y = Math.min(y, cap);
    for (const h of rails) { const s = Math.sin(h.yaw), c = Math.cos(h.yaw), lx = (x - h.x) * -c + (z - h.z) * s, lz = (x - h.x) * s + (z - h.z) * c; const near = 1 - smooth((Math.abs(lx) - 56) / 16); if (near > 0) { const f = smooth((Math.abs(lz) - 5) / 14), bed = h.y - 0.45; if (best > 0) y = Math.min(cap, lerp(y, lerp(bed, y, f), near)); else y = Math.min(y, bed); } }
    if (streams.length) { const q = near(x, z); if (q.d < 60) { const bed = q.y - 1.8 + Math.max(0, q.d) * (q.deep ? 1.5 : 0.7); if (bed < y) y = lerp(y, bed, best > 1e8 ? 1 : smooth((best - 1.5) / 7)); } }
    H[j * nx + i] = y; G[j * nx + i] = best > 1e8 ? 200 : best;
  }
  const find = (A, v) => { let a = 0, b = A.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (A[m] <= v) a = m; else b = m - 1; } return a; };
  const heightAt = (x, z) => { const i = find(X, x), j = find(Z, z), u = clamp((x - X[i]) / (X[i + 1] - X[i]), 0, 1), v = clamp((z - Z[j]) / (Z[j + 1] - Z[j]), 0, 1), k = j * nx + i; return u + v < 1 ? H[k] + (H[k + 1] - H[k]) * u + (H[k + nx] - H[k]) * v : H[k + nx + 1] + (H[k + nx] - H[k + nx + 1]) * (1 - u) + (H[k + 1] - H[k + nx + 1]) * (1 - v); };
  // Ground under a prop placed at lane offset d beside the road.
  const besideY = (s, d) => { const o = track.at(s, {}), W = d > 0 ? o.wallR : o.wallL, g = Math.abs(d) - W, y = o.y + o.bank * d; if (g < 3) return y; const x = o.x - o.tz * d, z = o.z + o.tx * d; return Math.max(heightAt(x, z), g < 8 ? y - (g - 3) * 0.44 : -1e9); };

  // Terrain mesh, split 3x3
  const conv = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, C(v)])), bC = th.green ? { green: conv(th.green), snow: conv(th.snow) } : null;
  const cG = C(th.ground), cG2 = C(th.ground2), cS = C(th.scrub), cG0 = cG, cG20 = cG2, cS0 = cS, parts = [];
  const col = new Float32Array(nx * nZ * 3), nor = new Float32Array(nx * nZ * 3), pos = new Float32Array(nx * nZ * 3), uv = new Float32Array(nx * nZ * 2);
  for (let j = 0; j < nZ; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, y = H[k], i0 = Math.max(0, i - 1), i1 = Math.min(nx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nZ - 1, j + 1), sx = (H[j * nx + i1] - H[j * nx + i0]) / (X[i1] - X[i0]), sz = (H[j1 * nx + i] - H[j0 * nx + i]) / (Z[j1] - Z[j0]), l = Math.sqrt(sx * sx + 1 + sz * sz), k2 = k * 2, k3 = k * 3;
    nor[k3] = -sx / l; nor[k3 + 1] = 1 / l; nor[k3 + 2] = -sz / l; pos[k3] = X[i]; pos[k3 + 1] = y; pos[k3 + 2] = Z[j]; uv[k2] = X[i] / 14; uv[k2 + 1] = Z[j] / 14;
    const n0 = clamp(nz.fbm(X[i] * 0.03, Z[j] * 0.03, 3) * 2 - 0.5, 0, 1), sl = clamp(Math.sqrt(sx * sx + sz * sz) * 1.6 - 0.15, 0, 0.5); let c = mixc(mixc(cG, cG2, n0), cS, sl); if (bC) { const [bg, bs] = bio(X[i], Z[j]), rag = (nz.fbm(X[i] * 0.06, Z[j] * 0.06, 3) - 0.5) * 0.9, e = (v) => clamp((v + rag * (v > 0.02 && v < 0.98 ? 1 : 0) - 0.4) * 5, 0, 1), of = (o) => mixc(mixc(o.ground, o.ground2, n0), o.scrub, sl); c = mixc(c, of(bC.green), e(bg)); c = mixc(c, of(bC.snow), e(bs)); } c = shade(c, 0.88 + nz(X[i] * 0.2, Z[j] * 0.2) * 0.22); col[k3] = c[0]; col[k3 + 1] = c[1]; col[k3 + 2] = c[2];
  }
  const att = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), color: new THREE.BufferAttribute(col, 3), uv: new THREE.BufferAttribute(uv, 2) };
  const cut = (A, a, b) => [0, find(A, lerp(a, b, 1 / 3)), find(A, lerp(a, b, 2 / 3)), A.length - 1], cx = cut(X, minX, maxX), cz = cut(Z, minZ, maxZ);
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const ix = []; for (let j = cz[b]; j < cz[b + 1]; j++) for (let i = cx[a]; i < cx[a + 1]; i++) { const k = j * nx + i; ix.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); } const g = new THREE.BufferGeometry(); for (const n in att) g.setAttribute(n, att[n]); g.setIndex(ix); const bx = new THREE.Box3(new THREE.Vector3(X[cx[a]], Infinity, Z[cz[b]]), new THREE.Vector3(X[cx[a + 1]], -Infinity, Z[cz[b + 1]])); for (let q = 0; q < ix.length; q += 3) { const y = pos[ix[q] * 3 + 1]; if (y < bx.min.y) bx.min.y = y; if (y > bx.max.y) bx.max.y = y; } g.boundingBox = bx; g.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); parts.push(g); }

  // Road ribbon
  const road = [], cR0 = C(th.road), cR20 = C(th.road2), SEG = hi ? 8 : 6, step = hi ? 1 : 2, vs = track.length / Math.round(track.length / 12);
  const lit = (night ? track.lanterns || [] : []);
  const ribbon = (track, from, to, SEG) => {
  const beside = (i, sg) => { if (track.open[i] && Math.sign(track.open[i]) === sg) return 2; for (const O of track.ways) { if (O.id === track.id || !(O.id ? O : track).has?.(i * track.ds)) continue; const off = -(O.x[i] - track.x[i]) * track.tz[i] + (O.z[i] - track.z[i]) * track.tx[i], far = Math.hypot(O.x[i] - track.x[i], O.z[i] - track.z[i]); if (Math.sign(off) === sg && far < (sg > 0 ? track.wallR[i] : track.wallL[i]) + O.hw[i] + 14 && Math.abs(O.y[i] - track.y[i]) < 5) return 1; } return 0; }, low = track.id ? 0.05 : 0; // 2 = the roads run into each other here, 1 = the other road is right alongside
  const column = (i) => { // returns [d, y, colour][]
    let cR = cR0, cR2 = cR20, cG = cG0, cS = cS0, cG2 = cG20; if (bC) { const g = track.bio.green[i], w = track.bio.snow[i], f = (a, k) => mixc(mixc(a, bC.green[k], g), bC.snow[k], w); cR = f(cR, 'road'); cR2 = f(cR2, 'road2'); cG = f(cG, 'ground'); cG2 = f(cG2, 'ground2'); cS = f(cS, 'scrub'); if (track.wet[i]) cR = cR2 = cS = cG2 = C('#1f5a5c'); }
    const hw = track.hw[i], wL = track.wallL[i], wR = track.wallR[i], R = 0.9 / Math.max(1e-4, Math.abs(track.curv[i])), inner = track.curv[i] < 0 ? 1 : -1, y = track.y[i], b = track.bank[i], tun = track.kind[i] === 2 ? 0.34 : 1, o = [];
    const at = (d, drop, c, k = 1) => { const lim = Math.sign(d) === inner ? Math.min(Math.abs(d), Math.max(R, hw + 0.5)) * Math.sign(d) : d; o.push([lim, under(lim, y + b * lim - drop) - (track.id && track.has(i * track.ds) && (track.open[i] || track.split.some((q) => q[0] === i)) ? low : 0), shade(c, k * tun)]); };
    const mouth = track.id && track.has(i * track.ds) && (track.open[i] || track.split.some((q) => q[0] === i)), under = (d, h) => { if (!mouth) return h; const T = track.main, X = track.x[i] - track.tz[i] * d, Zz = track.z[i] + track.tx[i] * d; let j = i, best = 1e9; for (let q = -16; q <= 16; q++) { const k = (i + q + N) % N, l = Math.hypot(X - T.x[k], Zz - T.z[k]); if (l < best) { best = l; j = k; } } const lat = -(X - T.x[j]) * T.tz[j] + (Zz - T.z[j]) * T.tx[j]; return Math.abs(lat) < T.hw[j] + 0.5 && best < T.hw[j] + 1 ? Math.min(h, T.y[j] + T.bank[j] * lat) : h; }; // where the two roads are one, the second never stands above the first
    const x = track.x[i], z = track.z[i], n1 = nz.fbm(x * 0.09, z * 0.09, 3), rough = (d) => shade(mixc(cS, cG2, nz(i * 0.35 + d, d * 3.1) * 0.75), 0.82 + nz(i * 0.8, d * 7) * 0.3);
    const cutAt = (sg) => { const c = (track.cuts || []).find((q) => q.side === sg && track.inRange(i / N, q.from, q.to)); return c ? smooth((((sg > 0 ? wR : wL) - hw - 5) / 5)) : 0; }; // shortcuts show a beaten path through the scrub
    const side = (sg, W) => { const by = beside(i, sg); W = Math.max(W, hw + 1.4); return by === 2 ? [[hw + 1.3, 0.5, cR], [hw + 1, 0.3, cR], [hw + 0.7, 0.1, cR], [hw + 0.4, 0, cR], [hw + 0.2, 0, cR]] : by ? [[W + 3, 2.4, cG], [W + 1.5, 0.8, mixc(cG, cS, 0.4)], [W, 0.1, rough(sg * 1)], [(hw + W) / 2 + 0.4, 0, rough(sg * 2)], [hw + 0.9, 0, rough(sg * 3)]] : [[W + 8, 2.4, cG], [W + 3, 0, mixc(cG, cS, 0.4)], [W, 0, rough(sg * 1)], [(hw + W) / 2 + 0.4, 0, mixc(rough(sg * 2), cR, cutAt(sg) * 0.8)], [hw + 0.9 + n1 * 0.7, 0, rough(sg * 3)]]; }, flank = (sg, W) => side(sg, W).map((q) => [sg * q[0], q[1], q[2]]);
    // Where the land falls away faster than the verge does, a bank of earth closes the gap under the edge.
    const bank = (sg, q) => { const by = beside(i, sg), d = q[0] + sg * 1.6, l = Math.sign(d) === inner ? Math.min(Math.abs(d), Math.max(R, hw + 0.5)) * sg : d; at(d, Math.max(q[1] + 0.3, by ? 0 : Math.min(16, y + b * l - heightAt(x - track.tz[i] * l, z + track.tx[i] * l) + 0.7)), q[2], 0.85); };
    const fl = flank(-1, wL), fr = flank(1, wR).reverse(); bank(-1, fl[0]); for (const q of fl) at(...q);
    for (const f of [-1, -0.74, -0.46, -0.16, 0.16, 0.46, 0.74, 1]) { const worn = Math.abs(Math.abs(f) - 0.46) < 0.01 ? 0.45 : Math.abs(f) === 1 ? 0.3 : 0.12; at(f * hw, 0, mixc(cR, cR2, clamp(worn + (nz(i * 0.12, f * 6) - 0.45) * 0.7, 0, 1)), 0.95 + n1 * 0.12); }
    for (const q of fr) at(...q); bank(1, fr[fr.length - 1]);
    return o;
  };
  for (let g0 = 0; g0 < SEG; g0++) {
    const n = to - from, a = from + Math.floor((g0 * n) / SEG / step) * step, b = g0 === SEG - 1 ? to : from + Math.floor(((g0 + 1) * n) / SEG / step) * step, P = [], Co = [], U = [], ix = []; let w = 0, row = 0; const rows = [];
    for (let i = a; ; i = Math.min(b, i + step)) { const k = i % N, cs = column(k); w = cs.length; for (const [d, y, c] of cs) { P.push(track.x[k] - track.tz[k] * d, y, track.z[k] + track.tx[k] * d); Co.push(...c); U.push(d / 12, (i * track.ds) / vs); } rows.push(k); row++; if (i >= b) break; }
    for (let r = 0; r < row - 1; r++) { if (track.kind[rows[r]] === 3 && track.kind[rows[r + 1]] === 3) continue; for (let q = 0; q < w - 1; q++) { const k = r * w + q; ix.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); } }
    if (!ix.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Co, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals(); road.push(g);
  }
  };
  ribbon(track, 0, N, SEG); for (const W of track.ways.slice(1)) { const i0 = Math.round(W.s0 / track.ds); ribbon(W, i0, i0 + Math.round(W.span * N), 2); }
  // Smooth the lighting seam between ribbon pieces by leaning on the road's own slope.
  for (const g of road) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
  // ---- Keeping the way clear. Ask these before standing anything near a road; they know every route, not just the main one.
  const Near = new Map(), CELL = 12, grid = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL); track.ways.forEach((W) => { for (let i = 0; i < N; i++) if (!W.id || W.has(i * track.ds)) { const k = grid(W.x[i], W.z[i]), o = { x: W.x[i], y: W.y[i], z: W.z[i], hw: W.hw[i], W, i }; if (Near.has(k)) Near.get(k).push(o); else Near.set(k, [o]); } });
  const roads = (x, z, m, f) => { const R = 20 + m; for (let a = Math.floor((x - R) / CELL); a <= Math.floor((x + R) / CELL); a++) for (let b = Math.floor((z - R) / CELL); b <= Math.floor((z + R) / CELL); b++) { const l = Near.get(a * 65536 + b); if (l) for (const o of l) if (Math.hypot(o.x - x, o.z - z) < o.hw + m && f(o)) return o; } return null; };
  const blocks = (x, z, lo, hi, m = 1) => roads(x, z, m, (o) => hi > o.y - 0.3 && lo < o.y + 7.5); // the road that something standing here from lo to hi would be in the way of, or null
  const crosses = (a, b, m = 1) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 1.5); for (let k = 0; k <= n; k++) { const t = k / n, y = lerp(a[1], b[1], t); if (blocks(lerp(a[0], b[0], t), lerp(a[2], b[2], t), y, y, m)) return true; } return false; }; // the same for a beam from a to b
  const lowest = (x, z, m) => { let y = 1e9; roads(x, z, m, (o) => { y = Math.min(y, o.y); }); return y; }; // height of the lowest road over or near this spot
  const flight = (s, T = track) => track.ramps.some((r) => (r.way | 0) === T.id && Math.abs(track.delta(r.s + 28, s)) < 34) || T.gaps.some((g) => track.delta(g.s0, s) > -12 && track.delta(g.s1, s) < 26); // horses are in the air along here: hang things higher
  return { terrain: parts, road, heightAt, besideY, probe, clearance, nz, bio, stream, blocks, crosses, lowest, flight };
}

// The two dirt sheets are the same on every trail, so they are painted once and kept.
const sheets = {}; export const dirtTexture = (kind, hi) => (sheets[kind + hi] ||= paintDirt(kind, hi));
// Four-octave noise over a whole S x S tile, wrapped so the edges meet. Works a row at a time from a table of lattice points; the same numbers as asking nz.fbm for every pixel, for a fraction of the work.
function tile(nz, S, f) {
  const out = new Float32Array(S * S), row = [new Float32Array(S), new Float32Array(S)]; let mul = 1, off = 0, offZ = 0, amp = 0.5 / 0.9375;
  for (let o = 0; o < 4; o++) {
    const lo = Math.floor(-f * mul + off) - 1, n = Math.ceil(f * mul * 2) + 4, loZ = Math.floor(-f * mul + offZ) - 1, T = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) T[j * n + i] = nz.at(lo + i, loZ + j);
    const xi = [new Int32Array(S), new Int32Array(S)], xu = [new Float32Array(S), new Float32Array(S)]; for (const e of [0, 1]) for (let x = 0; x < S; x++) { const p = (x / S - e) * f * mul + off, i = Math.floor(p), q = p - i; xi[e][x] = i - lo; xu[e][x] = q * q * (3 - 2 * q); }
    const [i0, i1] = xi, [u0, u1] = xu, L = new Float32Array(n);
    for (let y = 0; y < S; y++) {
      for (const e of [0, 1]) { const p = (y / S - e) * f * mul + offZ, j = Math.floor(p), q = p - j, v = q * q * (3 - 2 * q), a = (j - loZ) * n, R = row[e]; for (let i = 0; i < n; i++) L[i] = T[a + i] + (T[a + n + i] - T[a + i]) * v; for (let x = 0; x < S; x++) { const m = i0[x], k = i1[x], A = L[m] + (L[m + 1] - L[m]) * u0[x], B = L[k] + (L[k + 1] - L[k]) * u1[x]; R[x] = A + (B - A) * (x / S); } }
      const b = y / S, [A, B] = row, w = y * S; for (let x = 0; x < S; x++) out[w + x] += (A[x] + (B[x] - A[x]) * b) * amp;
    }
    mul *= 2.03; off = off * 2.03 + 17; offZ = offZ * 2.03 + 31; amp *= 0.5;
  }
  return out;
}
function paintDirt(kind, hi) {
  const S = hi ? 512 : 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), nz = noise2(kind === 'road' ? 5 : 11), im = g.createImageData(S, S);
  const big = tile(nz, S, 9), D = im.data; for (let y = 0, q = 0; y < S; y++) for (let x = 0; x < S; x++, q += 4) { D[q] = D[q + 1] = D[q + 2] = 188 + (big[y * S + x] - 0.5) * 95 + (nz(x * 0.9, y * 0.9) - 0.5) * 34; D[q + 3] = 255; }
  g.putImageData(im, 0, 0); const k = S / 512, wrap = (x, y, fn) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (x + ox > -60 && x + ox < S + 60 && y + oy > -60 && y + oy < S + 60) { g.save(); g.translate(x + ox, y + oy); fn(); g.restore(); } }; let r = 7; const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
  if (kind === 'road') {
    for (let i = 0; i < 130; i++) { const x = rand() * S, y = rand() * S, l = (40 + rand() * 130) * k; g.globalAlpha = 0.1; g.strokeStyle = rand() < 0.6 ? '#5a4a40' : '#fff'; g.lineWidth = (1 + rand() * 4) * k; wrap(x, y, () => { g.beginPath(); g.moveTo(0, -l / 2); g.lineTo((rand() - 0.5) * 5, l / 2); g.stroke(); }); }
    for (let i = 0; i < 120; i++) { const x = rand() * S, y = rand() * S, a = (rand() - 0.5) * 0.7, s = (3.4 + rand() * 1.4) * k; wrap(x, y, () => { g.rotate(a); g.globalAlpha = 0.26; g.strokeStyle = '#4a382c'; g.lineWidth = 2.2 * k; g.beginPath(); g.arc(0, 0, s, Math.PI * 0.8, Math.PI * 2.2); g.stroke(); g.globalAlpha = 0.25; g.strokeStyle = '#fff'; g.lineWidth = k; g.beginPath(); g.arc(0, 0, s + 1.8 * k, Math.PI * 0.8, Math.PI * 2.2); g.stroke(); }); }
  }
  g.globalAlpha = 0.5; for (let i = 0; i < (kind === 'road' ? 160 : 420); i++) { const x = rand() * S, y = rand() * S, s = (0.8 + rand() * 2.4) * k, dk = rand() < 0.5; g.fillStyle = dk ? '#5d4c42' : '#fff'; wrap(x, y, () => { g.beginPath(); g.ellipse(0, 0, s, s * 0.7, 0, 0, 7); g.fill(); }); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = hi ? 8 : 4; t.colorSpace = THREE.SRGBColorSpace; return t;
}
