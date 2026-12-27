// Mesh making: a builder for lofts, sheets, tubes, boxes and fur, and a sculptor that melts soft volumes into one skin.
// Every vertex carries colour, bone weights, roughness, and auv = where its drawing comes from:
//   auv.z 0 = the mount's painting, laid on from outside. 3 = the rider's, the same way. 1 / 2 = a flat piece of the mount's / rider's sheet at auv.xy. A bit over a whole number = fur: same picture, own colour.
import * as THREE from '/vendor/three/build/three.module.js';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
// Flat pieces on the rider's sheet, in 2048ths: [x, y, w, h]. The top half of that sheet is the coat seen from the front, back and side (hides.js).
export const TILE = {
  face: [0, 1010, 1024, 520], brim: [1030, 1010, 500, 500], crown: [1540, 1010, 504, 250], hair: [1540, 1266, 250, 250], fur: [1794, 1266, 250, 250],
  leather: [0, 1540, 250, 250], canvas: [256, 1540, 250, 250], horn: [512, 1540, 250, 250], metal: [768, 1540, 250, 250], feather: [1024, 1540, 250, 250], strap: [1280, 1540, 250, 250], band: [1540, 1540, 500, 500],
  leg: [0, 1796, 250, 250], boot: [256, 1796, 250, 250], pack: [512, 1796, 500, 250], white: [1030, 1800, 230, 230], skin: [1280, 1796, 250, 250],
};
const SH = 2048, WHITE = [0.56, 0.063, 2], tileUV = (t, u, v) => { if (t === 'blanket') return [(1540 + u * 504) / SH, 1 - (1412 + (1 - v) * 632) / SH, 1]; const [x, y, w, h] = TILE[t]; return [(x + 4 + u * (w - 8)) / SH, 1 - (y + 4 + (1 - v) * (h - 8)) / SH, 2]; };
export let B = {}; export const setBones = (b) => { B = b; }; // bone name -> number

// ---------- mesh building ----------
export class Builder {
  constructor() { this.p = []; this.c = []; this.si = []; this.sw = []; this.ix = []; this.ro = []; this.a = []; this.ao = []; this.fixed = []; this.weld = []; this.tufts = []; this.rough = 0.85; this.tile = null; this.proj = null; }
  // tile = which flat piece to draw it with (u, v from the shape), proj = 0 or 3 to be painted from outside instead
  v(x, y, z, col, w, uv, ao = 1) {
    this.p.push(x, y, z); this.c.push(col.r, col.g, col.b); this.ro.push(this.rough); this.ao.push(ao); const q = this.proj !== null ? [0, 0, this.proj] : uv && this.tile ? tileUV(this.tile, uv[0], uv[1]) : WHITE; this.a.push(q[0], q[1], q[2]);
    let t = 0; const a = w.filter((q) => q[1] > 0.004).sort((m, n) => n[1] - m[1]).slice(0, 4); for (const q of a) t += q[1];
    for (let k = 0; k < 4; k++) { this.si.push(a[k] ? B[a[k][0]] : 0); this.sw.push(a[k] ? a[k][1] / t : 0); }
    return this.p.length / 3 - 1;
  }
  // rings: { p:[x,y,z], r:[side, up, down?], c, w }. `side` is roughly world X, `up` is perpendicular to travel. wrap = the picture goes once round, with the join at angle `seam`
  loft(rings, { segs = 12, w, c, cap = true, sq = 0, twist = 0, sideRef = [1, 0, 0], wrap = false, seam = 0, v0 = 0, v1 = 1 } = {}) {
    const V = (a) => new THREE.Vector3(...a), n = rings.length, rows = [], X = V(sideRef), cols = wrap ? segs + 1 : segs, way = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const r = rings[i], P = V(r.p); let a = i, b = i; while (a > 0 && V(rings[a].p).distanceTo(P) < 1e-4) a--; while (b < n - 1 && V(rings[b].p).distanceTo(P) < 1e-4) b++;
      if (r.pa !== undefined) a = r.pa; const T = V(rings[Math.min(n - 1, Math.max(b, i))].p).sub(V(rings[a].p)); if (i > 0 && i < n - 1) { const q = V(rings[Math.min(n - 1, i + 1)].p).sub(V(rings[i - 1].p)); if (q.length() > 1e-4) T.copy(q); } T.normalize(); if (T.dot(way) < 0) T.negate(); way.copy(T); // a rim that folds back on itself keeps its sides
      const S = X.clone().addScaledVector(T, -X.dot(T)).normalize(), U = new THREE.Vector3().crossVectors(T, S), row = [];
      for (let k = 0; k < cols; k++) {
        const an = wrap ? seam + (k / segs) * TAU : ((k + 0.5) / segs) * TAU + twist; let cs = Math.cos(an), sn = Math.sin(an);
        const e = r.sq ?? sq; if (e) { const m = 1 + e * (1 / Math.max(Math.abs(cs), Math.abs(sn)) - 1); cs *= m; sn *= m; }
        const ru = sn > 0 ? r.r[1] : (r.r[2] ?? r.r[1]), q = P.clone().addScaledVector(S, cs * r.r[0]).addScaledVector(U, sn * ru);
        const col = typeof (r.c || c) === 'function' ? (r.c || c)(q, cs, sn) : r.c || c, f = k / segs, t = i / (n - 1);
        row.push(this.v(q.x, q.y, q.z, col, typeof (r.w || w) === 'function' ? (r.w || w)(q) : r.w || w, [wrap ? f : Math.abs(((f + 0.25) % 1) * 2 - 1), v0 + (r.v ?? t) * (v1 - v0)]));
      }
      if (wrap) this.weld.push([row[0], row[segs]]); rows.push(row);
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < segs; k++) { const k2 = wrap ? k + 1 : (k + 1) % segs, a = rows[i][k], b = rows[i][k2], d = rows[i + 1][k], e = rows[i + 1][k2]; this.ix.push(a, b, d, b, e, d); }
    if (cap) for (const [row, f] of [[rows[0], 1], [rows[n - 1], 0]]) for (let k = 1; k < segs - 1; k++) f ? this.ix.push(row[0], row[k + 1], row[k]) : this.ix.push(row[0], row[k], row[k + 1]);
    return rows;
  }
  sheet(nu, nv, fn) { // fn(u,v) -> {p, c, w, uv?}
    const id = []; for (let i = 0; i <= nu; i++) { id.push([]); for (let j = 0; j <= nv; j++) { const q = fn(i / nu, j / nv); id[i].push(this.v(...q.p, q.c, q.w, q.uv || [j / nv, 1 - i / nu])); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) this.ix.push(id[i][j], id[i][j + 1], id[i + 1][j], id[i][j + 1], id[i + 1][j + 1], id[i + 1][j]);
  }
  // a tapering tube through points; tip = colour at the far end
  tube(pts, rs, c, tip, w, segs = 6, o = {}) { const T = pts.slice(1).map((p, i) => new THREE.Vector3(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]).normalize()), worst = (k) => Math.max(...T.map((v) => Math.abs(v.getComponent(k)))), ax = [0, 1, 2].sort((m, n) => worst(m) - worst(n))[0], ref = [0, 0, 0]; ref[ax] = 1; this.loft(pts.map((p, i) => ({ p, r: Array.isArray(rs[i]) ? rs[i] : [rs[i], rs[i]], c: c.clone().lerp(tip || c, (i / (pts.length - 1)) ** 1.6) })), { segs, w, sideRef: ref, ...o }); }
  ball(p, r, c, w, segs = 9) { this.loft([-0.98, -0.7, 0, 0.7, 0.98].map((t) => ({ p: [p[0], p[1], p[2] + t * r], r: [r * Math.sqrt(1 - t * t) + 0.001, r * Math.sqrt(1 - t * t) + 0.001] })), { segs, c, w }); }
  // a hard-edged box. turn = Euler angles
  box(p, size, c, w, turn = [0, 0, 0]) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...p), q = new THREE.Vector3(); for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const id = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = [0, 0, 0]; v[ax] = s; v[(ax + 1) % 3] = a * s; v[(ax + 2) % 3] = b; q.set((v[0] * size[0]) / 2, (v[1] * size[1]) / 2, (v[2] * size[2]) / 2).applyMatrix4(m); const h = ax === 1 ? v[0] : ax === 0 ? v[2] : v[0], k = ax === 1 ? v[2] : v[1]; id.push(this.v(q.x, q.y, q.z, c, w, [h * 0.5 + 0.5, k * 0.5 + 0.5])); } this.ix.push(id[0], id[1], id[2], id[0], id[2], id[3]); } }
  // one lock of fur: three-sided, bent over, seven points
  tuft(p, n, d, len, wid, c, w, root = 0.5, tip = 1.15) { this.tufts.push(this.ix.length);
    let sx = n[1] * d[2] - n[2] * d[1], sy = n[2] * d[0] - n[0] * d[2], sz = n[0] * d[1] - n[1] * d[0]; const l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l; const id = [], uv = [[0, 0], [1, 0], [0.5, 0]], rc = { r: c.r * root, g: c.g * root, b: c.b * root }, tc = { r: c.r * tip, g: c.g * tip, b: c.b * tip };
    const ring = (o, h, k, cc, v) => { for (const [a, b] of [[1, -0.25], [-1, -0.25], [0, 0.6]]) id.push(this.v(p[0] + n[0] * (h + b * k) + d[0] * o + sx * a * k, p[1] + n[1] * (h + b * k) + d[1] * o + sy * a * k, p[2] + n[2] * (h + b * k) + d[2] * o + sz * a * k, cc, w, [uv[id.length % 3][0], v])); };
    ring(0, -0.012, wid, rc, 0); ring(len * 0.45, len * 0.16, wid * 0.8, c, 0.5); id.push(this.v(p[0] + n[0] * len * 0.06 + d[0] * len, p[1] + n[1] * len * 0.06 + d[1] * len, p[2] + n[2] * len * 0.06 + d[2] * len, tc, w, [0.5, 1]));
    for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; this.ix.push(id[k], id[m], id[k + 3], id[m], id[m + 3], id[k + 3], id[k + 3], id[m + 3], id[6]); }
  }
  // drop a sculpted skin in: colour(q, i) paints it, uv(q) gives a flat position if it has one
  skin(M, colour, uv, seamZ, hole) { const base = this.p.length / 3, q = {}, map = new Map(); const put = (i, side) => { q.x = M.pos[i * 3]; q.y = M.pos[i * 3 + 1]; q.z = M.pos[i * 3 + 2]; const w = []; for (let s = 0; s < M.nb; s++) w.push([M.SEG[s][0], M.w[i * M.nb + s]]); const k = this.v(q.x, q.y, q.z, colour(q, i), w, uv?.(q, side), M.ao[i]); this.fixed.push([k, M.nrm[i * 3], M.nrm[i * 3 + 1], M.nrm[i * 3 + 2]]); return k; }; for (let i = 0; i < M.n; i++) put(i, M.pos[i * 3] >= 0 ? 1 : -1);
    for (let t = 0; t < M.idx.length; t += 3) { const id = [M.idx[t], M.idx[t + 1], M.idx[t + 2]]; if (hole && id.every((i) => hole(M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]))) continue; if (seamZ !== undefined && id.every((i) => M.pos[i * 3 + 2] < seamZ) && Math.max(...id.map((i) => M.pos[i * 3])) >= 0 && Math.min(...id.map((i) => M.pos[i * 3])) < 0) { const s = id.filter((i) => M.pos[i * 3] >= 0).length > 1 ? 1 : -1; this.ix.push(...id.map((i) => { if ((M.pos[i * 3] >= 0 ? 1 : -1) === s) return base + i; const k = i * 2 + (s > 0 ? 1 : 0); if (!map.has(k)) map.set(k, put(i, s)); return map.get(k); })); } else this.ix.push(base + id[0], base + id[1], base + id[2]); } }
  build() {
    const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); F('position', this.p, 3); F('color', this.c, 3); F('auv', this.a, 3); F('skinWeight', this.sw, 4); F('rough', this.ro, 1); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setIndex(this.ix); g.computeVertexNormals();
    const N = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(); for (const [i, j] of this.weld) { a.fromBufferAttribute(N, i); b.fromBufferAttribute(N, j); a.add(b).normalize(); N.setXYZ(i, a.x, a.y, a.z); N.setXYZ(j, a.x, a.y, a.z); } for (const [i, x, y, z] of this.fixed) N.setXYZ(i, x, y, z); return g;
  }
}

// ---------- sculpted body: soft-blended muscle volumes, polygonised once and shared by every horse ----------
// [ax,ay,az, bx,by,bz, ra, rb, blend, xScale]; x > 0 entries are mirrored.
export const VOL = [
  [0, 1.255, 0.4, 0, 1.265, -0.12, 0.335, 0.325, 0.05, 0.88], [0, 1.265, -0.12, 0, 1.335, -0.5, 0.32, 0.255, 0.08, 0.92],   // ribs, tucked belly
  [0, 1.47, 0.34, 0, 1.4, 0.02, 0.115, 0.115, 0.09, 1], [0, 1.4, 0.02, 0, 1.43, -0.45, 0.115, 0.12, 0.09, 1.2],              // withers, back
  [0, 1.42, -0.5, 0, 1.37, -0.88, 0.17, 0.115, 0.08, 1.25], [0, 1.2, 0.5, 0, 1.27, 0.7, 0.25, 0.185, 0.07, 0.92],           // croup, breast
  [0.1, 1.42, -0.54, 0.15, 1.31, -0.82, 0.175, 0.175, 0.045, 1], [0.13, 1.32, -0.88, 0.185, 0.93, -0.74, 0.15, 0.105, 0.045, 1], // gluteals, hamstring
  [0.19, 1.24, -0.6, 0.205, 0.92, -0.56, 0.175, 0.115, 0.055, 0.85], [0.195, 0.98, -0.62, 0.19, 0.68, -0.79, 0.125, 0.062, 0.05, 1],  // thigh, gaskin
  [0.18, 0.95, -0.7, 0.19, 0.72, -0.83, 0.085, 0.045, 0.03, 1],                                                            // back of gaskin
  [0.12, 1.46, 0.38, 0.185, 1.2, 0.68, 0.1, 0.115, 0.05, 0.72], [0.17, 1.27, 0.38, 0.185, 1.04, 0.5, 0.135, 0.085, 0.04, 0.75],    // shoulder, triceps
  [0.18, 1.04, 0.56, 0.18, 0.7, 0.55, 0.112, 0.06, 0.045, 0.95], [0.09, 1.16, 0.7, 0.12, 1.03, 0.62, 0.1, 0.075, 0.035, 1],       // forearm, pectorals
  [0, 1.38, 0.56, 0, 1.72, 0.92, 0.245, 0.16, 0.09, 0.6], [0, 1.72, 0.92, 0, 2.05, 1.15, 0.16, 0.115, 0.06, 0.66],          // neck
  [0, 1.55, 0.44, 0, 1.88, 0.78, 0.085, 0.075, 0.08, 0.75], [0, 1.88, 0.78, 0, 2.17, 1.08, 0.075, 0.07, 0.06, 0.75],        // crest
  [0.05, 1.32, 0.76, 0.045, 1.9, 1.16, 0.07, 0.045, 0.05, 1],                                                               // neck muscle strap
  [0, 2.14, 1.18, 0, 2.08, 1.31, 0.105, 0.105, 0.05, 0.92], [0.04, 2.03, 1.28, 0.04, 1.99, 1.33, 0.11, 0.1, 0.035, 0.62],   // skull, cheek
  [0, 2.08, 1.35, 0, 1.83, 1.62, 0.09, 0.064, 0.04, 0.88], [0, 1.95, 1.36, 0, 1.76, 1.59, 0.068, 0.045, 0.035, 0.85],        // face, jaw
  [0, 1.79, 1.66, 0, 1.765, 1.69, 0.068, 0.062, 0.03, 1], [0.034, 1.79, 1.7, 0.036, 1.775, 1.71, 0.034, 0.03, 0.015, 1],     // muzzle, nostrils
  [0, 1.715, 1.64, 0, 1.71, 1.66, 0.042, 0.038, 0.015, 1], [0.074, 2.11, 1.32, 0.07, 2.08, 1.38, 0.03, 0.022, 0.03, 1],      // chin, brow
  [0, 1.45, -0.95, 0, 1.46, -1.05, 0.06, 0.05, 0.05, 1],                                                                    // dock
];
let V = VOL; export const setVolumes = (v) => { V = v; }; // the volumes being sculpted right now (each kind of mount has its own)
export function body(x, y, z) {
  x = Math.abs(x); let d = 1e3;
  for (const v of V) {
    const sx = 1 / v[9], ax = v[0] * sx, bx = v[3] * sx - ax, by = v[4] - v[1], bz = v[5] - v[2], px = x * sx - ax, py = y - v[1], pz = z - v[2];
    let t = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = px - bx * t, qy = py - by * t, qz = pz - bz * t, e = (Math.sqrt(qx * qx + qy * qy + qz * qz) - (v[6] + (v[7] - v[6]) * t)) * (v[9] < 1 ? 0.5 + v[9] * 0.5 : 1), k = v[8], h = k - Math.abs(d - e);
    d = Math.min(d, e) - (h > 0 ? (h * h) / (4 * k) : 0);
  }
  return d;
}
export const SEGS = [['hips', 0, 1.38, -0.92, 0, 1.38, -0.38, 0.27], ['body', 0, 1.3, -0.3, 0, 1.3, 0.12, 0.3], ['chest', 0, 1.32, 0.26, 0, 1.3, 0.56, 0.27], ['neck1', 0, 1.52, 0.7, 0, 1.76, 0.95, 0.17], ['neck2', 0, 1.8, 0.99, 0, 2.06, 1.15, 0.125], ['head', 0, 2.12, 1.22, 0, 1.75, 1.66, 0.1],
  ['fuL', 0.18, 1.08, 0.56, 0.18, 0.62, 0.55, 0.115], ['fuR', -0.18, 1.08, 0.56, -0.18, 0.62, 0.55, 0.115], ['huL', 0.2, 1.17, -0.65, 0.2, 0.92, -0.56, 0.165], ['huR', -0.2, 1.17, -0.65, -0.2, 0.92, -0.56, 0.165], ['hsL', 0.19, 0.86, -0.62, 0.19, 0.6, -0.84, 0.085], ['hsR', -0.19, 0.86, -0.62, -0.19, 0.6, -0.84, 0.085]];
const sculpts = new Map();
// Turns the volumes set by setVolumes() into a skinned mesh. box = [half width, bottom, top, back, front]; passes = how far the bone weights are blurred.
export function sculpt(name, SEG, box, h = 0.025, passes = 7) { // surface nets on a mirrored grid
  if (sculpts.has(name)) { const m = sculpts.get(name); sculpts.delete(name); sculpts.set(name, m); return m; } const [wide, y0, top, z0, z1] = box;
  const nx = Math.ceil(wide / h), ny = Math.ceil((top - y0) / h), nz = Math.ceil((z1 - z0) / h), W = nx + 1, H = ny + 1, F = new Float32Array(W * H * (nz + 1)), id = (i, j, k) => i + W * (j + H * k);
  const S = 4; // skip empty blocks: the field changes by at most ~1 m per m
  for (let K = 0; K <= nz; K += S) for (let J = 0; J <= ny; J += S) for (let I = 0; I <= nx; I += S) { const c = body((I + 1.5) * h, y0 + (J + 1.5) * h, z0 + (K + 1.5) * h), far = Math.abs(c) > h * S * 1.5; for (let k = K; k < Math.min(K + S, nz + 1); k++) for (let j = J; j < Math.min(J + S, ny + 1); j++) for (let i = I; i < Math.min(I + S, nx + 1); i++) F[id(i, j, k)] = far ? c : body(i * h, y0 + j * h, z0 + k * h); }
  const f = (i, j, k) => F[id(Math.abs(i), j, k)], pos = [], idx = [], cell = new Map(), key = (i, j, k) => (i + 100) + 256 * (j + 256 * k);
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = -nx; i < nx; i++) { if (Math.abs(f(i, j, k)) > h * 3) continue; // nowhere near the surface
    const v = []; let m = 0; for (let q = 0; q < 8; q++) { v[q] = f(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)); if (v[q] < 0) m |= 1 << q; } if (!m || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    cell.set(key(i, j, k), pos.length / 3); pos.push((i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h);
  }
  const quad = (a, b, c, d, flip) => { if ([a, b, c, d].some((q) => q === undefined)) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = -nx + 1; i < nx; i++) { if (Math.abs(f(i, j, k)) > h * 3) continue; const s0 = f(i, j, k) < 0, G = (a, b, c) => cell.get(key(a, b, c));
    if (s0 !== f(i + 1, j, k) < 0) quad(G(i, j - 1, k - 1), G(i, j, k - 1), G(i, j, k), G(i, j - 1, k), !s0);
    if (s0 !== f(i, j + 1, k) < 0) quad(G(i - 1, j, k - 1), G(i - 1, j, k), G(i, j, k), G(i, j, k - 1), !s0);
    if (s0 !== f(i, j, k + 1) < 0) quad(G(i - 1, j - 1, k), G(i, j - 1, k), G(i, j, k), G(i - 1, j, k), !s0); }
  const n = pos.length / 3, nrm = new Float32Array(n * 3), ao = new Float32Array(n), e = 0.012, nb = SEG.length; let w = new Float32Array(n * nb);
  for (let i = 0; i < n; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; const grad = () => { const a = body(x + e, y, z) - body(x - e, y, z), b = body(x, y + e, z) - body(x, y - e, z), c = body(x, y, z + e) - body(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
    const g = grad(), d = body(x, y, z); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nrm.set(g, i * 3);
    ao[i] = clamp(0.5 * body(x + g[0] * 0.05, y + g[1] * 0.05, z + g[2] * 0.05) / 0.05 + 0.5 * body(x + g[0] * 0.13, y + g[1] * 0.13, z + g[2] * 0.13) / 0.13, 0, 1);
    let t = 0; for (let s = 0; s < nb; s++) { const q = SEG[s], bx = q[4] - q[1], by = q[5] - q[2], bz = q[6] - q[3], u = clamp(((x - q[1]) * bx + (y - q[2]) * by + (z - q[3]) * bz) / (bx * bx + by * by + bz * bz), 0, 1), r = Math.hypot(x - q[1] - bx * u, y - q[2] - by * u, z - q[3] - bz * u) / q[7], v = 1 / (0.05 + r ** 6); w[i * nb + s] = v; t += v; } for (let s = 0; s < nb; s++) w[i * nb + s] /= t;
  }
  const count = new Float32Array(n).fill(1), tri = Uint32Array.from(idx); for (let q = 0; q < tri.length; q++) count[tri[q]] += 2;
  for (let pass = 0; pass < passes; pass++) { const o = w.slice(); for (let q = 0; q < tri.length; q += 3) { let a = tri[q] * nb, b = tri[q + 1] * nb, c = tri[q + 2] * nb; for (let s = 0; s < nb; s++, a++, b++, c++) { const x = w[a], y = w[b], z = w[c]; o[a] += y + z; o[b] += x + z; o[c] += x + y; } } for (let i = 0, k = 0; i < n; i++) for (let s = 0; s < nb; s++, k++) o[k] /= count[i]; w = o; }
  const out = { pos, idx, nrm, ao, w, n, nb, SEG }; sculpts.set(name, out); if (sculpts.size > 34) sculpts.delete(sculpts.keys().next().value); return out; // people can mix animals for ever: only the shapes used lately are kept
}
// distance from the barrel's axis to the skin, for wrapping tack on snugly
export function skinAt(z, an, cy = 1.3) { const sx = Math.sin(an), cy2 = Math.cos(an); let r = 0.16; for (let i = 0; i < 24; i++) { const d = body(sx * r, cy + cy2 * r, z); if (d > -0.001) break; r += Math.max(0.004, -d * 0.8); } return r; }
// from a point inside, out along d until the surface
export function hit(o, d) { const l = Math.hypot(d[0], d[1], d[2]); let r = 0; for (let i = 0; i < 60; i++) { const q = body(o[0] + (d[0] / l) * r, o[1] + (d[1] / l) * r, o[2] + (d[2] / l) * r); if (q > -0.002) break; r += Math.max(0.004, -q * 0.7); } return o.map((v, i) => v + (d[i] / l) * r); }
