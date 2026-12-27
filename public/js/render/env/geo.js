// Bakes thousands of small props into a handful of vertex-coloured meshes, split by map cell so off-screen parts are skipped.
import * as THREE from 'three';
import { rng, lerp } from '../../shared/track.js';
import { boulderShape, crownShape } from './lumps.js';

const known = new Map(), tmpC = new THREE.Color(); // a few hundred colours asked for thousands of times
export const C = (hex, k = 1) => { let c = known.get(hex); if (!c) { tmpC.set(hex); known.set(hex, c = [tmpC.r, tmpC.g, tmpC.b]); } return [c[0] * k, c[1] * k, c[2] * k]; };
export const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const mat = (x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx) => { const m = new THREE.Matrix4(), e = m.elements, s = Math.sin(yaw / 2), w = Math.cos(yaw / 2), c = 1 - 2 * s * s, k = 2 * s * w; e[0] = c * sx; e[2] = -k * sx; e[5] = sy; e[8] = k * sz; e[10] = c * sz; e[12] = x; e[13] = y; e[14] = z; return m; };
export const local = (m, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s)));

// Value noise on a whole-number lattice. Asked for millions of times while a trail is built, so the hash is written out flat.
const HX = 374761393, HZ = 668265263, HS = 1274126177, hash = (n) => { n = Math.imul(n ^ (n >>> 13), HS); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
export function noise2(seed) {
  const sd = Math.imul(seed, HS);
  const n = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), k = (Math.imul(xi, HX) + Math.imul(zi, HZ) + sd) | 0, a = hash(k), c = hash((k + HZ) | 0), p = a + (hash((k + HX) | 0) - a) * u, q = c + (hash((k + HX + HZ) | 0) - c) * u; return p + (q - p) * v; };
  n.fbm = (x, z, o = 4) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * n(x, z); t += a; a *= 0.5; x = x * 2.03 + 17; z = z * 2.03 + 31; } return s / t; };
  n.at = (xi, zi) => hash((Math.imul(xi, HX) + Math.imul(zi, HZ) + sd) | 0); // the lattice itself
  return n;
}

// One map cell's worth of triangles, already in the form the graphics card wants.
class Bin {
  constructor(name) { this.name = name; this.n = 0; this.cap = 192; this.p = new Float32Array(576); this.nn = new Int8Array(768); this.c = new Uint16Array(768); this.u = null; }
  grow() { const up = (A, k) => { const B = new A.constructor(this.cap * k); B.set(A); return B; }; this.cap *= 2; this.p = up(this.p, 3); this.nn = up(this.nn, 4); this.c = up(this.c, 4); if (this.u) this.u = up(this.u, 2); }
}
const to16 = (v) => (v <= 0 ? 0 : v >= 1 ? 65535 : (v * 65535 + 0.5) | 0);

export class Mesher {
  constructor(cell = 170) { this.cell = cell; this.cells = new Map(); this.tris = 0; this.lx = this.lz = NaN; this.last = null; this.tag = 65535; this.fine = null; }
  bin(x, z) { const i = Math.floor(x / this.cell) + 0, j = Math.floor(z / this.cell) + 0; if (i === this.lx && j === this.lz) return this.last; const k = i * 65536 + j; let b = this.cells.get(k); if (!b) this.cells.set(k, b = new Bin(`${i},${j}`)); this.lx = i; this.lz = j; return this.last = b; }
  // a,b,c are [x,y,z]; col is one colour or three; up forces an upward normal (foliage)
  tri(a, b, c, col, up = false, uv = null) { const B = this.raw(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], col, up); if (uv) { B.u ||= new Float32Array(B.cap * 2); B.u.set(uv, (B.n - 3) * 2); } }
  raw(ax, ay, az, bx, by, bz, cx, cy, cz, col, up) {
    const B = this.bin((ax + bx + cx) / 3, (az + bz + cz) / 3); if (B.n + 3 > B.cap) B.grow(); const n = B.n, p = B.p, q = B.nn, k = B.c, i = n * 3, j = n * 4; B.n = n + 3; this.tris++;
    p[i] = ax; p[i + 1] = ay; p[i + 2] = az; p[i + 3] = bx; p[i + 4] = by; p[i + 5] = bz; p[i + 6] = cx; p[i + 7] = cy; p[i + 8] = cz;
    let nx = 0, ny = 1, nz = 0;
    if (up && up.length) { const l = Math.sqrt(up[0] * up[0] + up[1] * up[1] + up[2] * up[2]) || 1; nx = up[0] / l; ny = up[1] / l; nz = up[2] / l; } else if (!up) { const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az; nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; }
    q[j] = q[j + 4] = q[j + 8] = Math.round(nx * 127); q[j + 1] = q[j + 5] = q[j + 9] = Math.round(ny * 127); q[j + 2] = q[j + 6] = q[j + 10] = Math.round(nz * 127);
    if (typeof col[0] === 'number') { k[j] = k[j + 4] = k[j + 8] = to16(col[0]); k[j + 1] = k[j + 5] = k[j + 9] = to16(col[1]); k[j + 2] = k[j + 6] = k[j + 10] = to16(col[2]); } else for (let e = 0; e < 3; e++) { const c = col[e], o = j + e * 4; k[o] = to16(c[0]); k[o + 1] = to16(c[1]); k[o + 2] = to16(c[2]); }
    k[j + 3] = k[j + 7] = k[j + 11] = this.tag; return B;
  }
  quad(a, b, c, d, col, up) { if (typeof col[0] === 'number') { this.raw(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], col, up); this.raw(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], col, up); } else { this.tri(a, b, c, [col[0], col[1], col[2]], up); this.tri(a, c, d, [col[0], col[2], col[3]], up); } }
  nrm(B, a, b, c) { const q = B.nn; let j = (B.n - 3) * 4; for (const v of [a, b, c]) { q[j] = Math.round(v[0] * 127); q[j + 1] = Math.round(v[1] * 127); q[j + 2] = Math.round(v[2] * 127); j += 4; } }
  // A sheet of points, light rolled smoothly over it. crease keeps some of each facet's own edge. col(i, k, point, normal, worn): worn is above 0 on corners, below 0 in cracks.
  surf(R, col, { close = false, flip = false, crease = 0.4 } = {}) {
    const nu = R.length, nv = R[0].length, N = R.map((q) => q.map(() => [0, 0, 0])), K = close ? nv : nv - 1, fn = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; return flip ? [uz * vy - uy * vz, ux * vz - uz * vx, uy * vx - ux * vy] : [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; }, unit = (v) => { const l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; };
    const each = (f) => { for (let i = 0; i < nu - 1; i++) for (let k = 0; k < K; k++) { const n = (k + 1) % nv; f([i, k], [i + 1, k], [i + 1, n]); f([i, k], [i + 1, n], [i, n]); } }, P = (q) => R[q[0]][q[1]], add = (q, v) => { const n = N[q[0]][q[1]]; n[0] += v[0]; n[1] += v[1]; n[2] += v[2]; };
    each((a, b, c) => { const v = fn(P(a), P(b), P(c)); add(a, v); add(b, v); add(c, v); }); for (const q of N) q.forEach(unit);
    const Q = R.map((row, i) => row.map((p, k) => { const n = N[i][k], L = [i ? R[i - 1][k] : null, i < nu - 1 ? R[i + 1][k] : null, close || k ? row[(k + nv - 1) % nv] : null, close || k < nv - 1 ? row[(k + 1) % nv] : null]; let s = 0, l = 0; for (const q of L) if (q) { const x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2]; s += x * n[0] + y * n[1] + z * n[2]; l += Math.sqrt(x * x + y * y + z * z); } return col(i, k, p, n, l ? s / l : 0); }));
    const mix = (q, v) => { const n = N[q[0]][q[1]]; return unit([n[0] + (v[0] - n[0]) * crease, n[1] + (v[1] - n[1]) * crease, n[2] + (v[2] - n[2]) * crease]); };
    each((a, b, c) => { const v = unit(fn(P(a), P(b), P(c))); if (flip) [b, c] = [c, b]; const A = P(a), D = P(b), E = P(c); if ((A[0] === D[0] && A[1] === D[1] && A[2] === D[2])) return; this.nrm(this.raw(A[0], A[1], A[2], D[0], D[1], D[2], E[0], E[1], E[2], [Q[a[0]][a[1]], Q[b[0]][b[1]], Q[c[0]][c[1]]]), mix(a, v), mix(b, v), mix(c, v)); });
  }
  uvQuad(a, b, c, d, r) { const w = [1, 1, 1]; this.tri(a, b, c, w, false, [r[0], r[1], r[2], r[1], r[2], r[3]]); this.tri(a, c, d, w, false, [r[0], r[1], r[2], r[3], r[0], r[3]]); }
  v(m, x, y, z) { const e = m.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; }
  // Box centred on x,z with its base at y.
  box(m, x, y, z, sx, sy, sz, col, bottom = false) {
    const a = x - sx / 2, b = x + sx / 2, c = z - sz / 2, d = z + sz / 2, t = y + sy, P0 = this.v(m, a, y, c), P1 = this.v(m, b, y, c), P2 = this.v(m, b, y, d), P3 = this.v(m, a, y, d), P4 = this.v(m, a, t, c), P5 = this.v(m, b, t, c), P6 = this.v(m, b, t, d), P7 = this.v(m, a, t, d), k = shade(col, 0.86);
    this.quad(P7, P6, P5, P4, col); this.quad(P3, P2, P6, P7, col); this.quad(P1, P0, P4, P5, k); this.quad(P2, P1, P5, P6, k); this.quad(P0, P3, P7, P4, k); if (bottom) this.quad(P0, P1, P2, P3, shade(col, 0.6));
  }
  // Square beam between two world points.
  beam(a, b, w, col, h = w) {
    const A = new THREE.Vector3(...a), B2 = new THREE.Vector3(...b), dir = B2.clone().sub(A).normalize(), side = Math.abs(dir.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(side).normalize();
    side.multiplyScalar(w / 2); up.multiplyScalar(h / 2);
    const q = (p, i, j) => [p.x + side.x * i + up.x * j, p.y + side.y * i + up.y * j, p.z + side.z * i + up.z * j], r = [[-1, -1], [1, -1], [1, 1], [-1, 1]], k = shade(col, 0.82);
    for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; this.quad(q(A, ...r[i]), q(A, ...r[n]), q(B2, ...r[n]), q(B2, ...r[i]), i % 2 ? k : col); }
  }
  // Tapered tube through points with a radius each, closed with a cone at the end when the last radius is 0.
  tube(pts, rad, seg, col, wob = null) {
    const rings = []; let ref = new THREE.Vector3(1, 0, 0.01).normalize();
    for (let i = 0; i < pts.length; i++) {
      const a = new THREE.Vector3(...pts[Math.max(0, i - 1)]), b = new THREE.Vector3(...pts[Math.min(pts.length - 1, i + 1)]), t = b.sub(a).normalize(), s = ref.clone().addScaledVector(t, -ref.dot(t)); if (s.lengthSq() < 0.01) s.set(0, 0, 1).addScaledVector(t, -t.z); s.normalize(); ref = s; const u = t.clone().cross(s), R = [];
      for (let k = 0; k < seg; k++) { const an = (k / seg) * Math.PI * 2, r = rad[i] * (wob ? wob(i, k) : 1); R.push([pts[i][0] + (s.x * Math.cos(an) + u.x * Math.sin(an)) * r, pts[i][1] + (s.y * Math.cos(an) + u.y * Math.sin(an)) * r, pts[i][2] + (s.z * Math.cos(an) + u.z * Math.sin(an)) * r]); }
      rings.push(R);
    }
    if (seg >= 6 && !this.facet) { // enough sides to pass for round: carry the light smoothly across them
      for (let i = 0; i < rings.length - 1; i++) { const A = rings[i], B = rings[i + 1], F = A.map((a, k) => { const b = A[(k + 1) % seg], d = B[k], e = B[(k + 1) % seg], ux = e[0] - a[0], uy = e[1] - a[1], uz = e[2] - a[2], q = rad[i + 1] === 0, vx = q ? b[0] - a[0] : d[0] - b[0], vy = q ? b[1] - a[1] : d[1] - b[1], vz = q ? b[2] - a[2] : d[2] - b[2]; const s = q ? -1 : 1, n = [s * (uy * vz - uz * vy), s * (uz * vx - ux * vz), s * (ux * vy - uy * vx)], l = Math.hypot(...n) || 1; return n.map((v) => v / l); }), N = F.map((f, k) => { const g = F[(k + seg - 1) % seg], n = [f[0] + g[0], f[1] + g[1], f[2] + g[2]], l = Math.hypot(...n) || 1; return n.map((v) => v / l); });
        for (let k = 0; k < seg; k++) { const n = (k + 1) % seg, c = typeof col === 'function' ? col(i, k, A[k]) : col, a = A[k], b = A[n], d = B[n], e = B[k]; if (rad[i + 1] === 0) this.nrm(this.raw(...a, ...b, ...B[0], c), N[k], N[n], F[k]); else { this.nrm(this.raw(...a, ...b, ...d, c), N[k], N[n], N[n]); this.nrm(this.raw(...a, ...d, ...e, c), N[k], N[n], N[k]); } } }
      return;
    }
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) { const n = (k + 1) % seg, c = typeof col === 'function' ? col(i, k, rings[i][k]) : col; if (rad[i + 1] === 0) this.tri(rings[i][k], rings[i][n], rings[i + 1][0], c); else this.quad(rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k], c); }
  }
  template(t, m, col, up = false) {
    if (t.fine && this.fine && this.tag === 65535) { const e = m.elements, s = Math.hypot(e[0], e[1], e[2]); if (s > 0.55 && this.fine.near(e[12], e[14], s > 6 ? 90 : 45)) t = t.fine; }
    const f = typeof col === 'function', e = m.elements, e0 = e[0], e1 = e[1], e2 = e[2], e4 = e[4], e5 = e[5], e6 = e[6], e8 = e[8], e9 = e[9], e10 = e[10], X = e[12], Y = e[13], Z = e[14], lit = t.n && !up, i0 = 1 / (e0 * e0 + e1 * e1 + e2 * e2 || 1), i1 = 1 / (e4 * e4 + e5 * e5 + e6 * e6 || 1), i2 = 1 / (e8 * e8 + e9 * e9 + e10 * e10 || 1), turn = (n) => { const x = n[0] * i0, y = n[1] * i1, z = n[2] * i2, p = e0 * x + e4 * y + e8 * z, q = e1 * x + e5 * y + e9 * z, w = e2 * x + e6 * y + e10 * z, l = Math.sqrt(p * p + q * q + w * w) || 1; return [p / l, q / l, w / l]; };
    for (let i = 0; i < t.length; i += 3) { const a = t[i], b = t[i + 1], c = t[i + 2], a0 = a[0], a1 = a[1], a2 = a[2], b0 = b[0], b1 = b[1], b2 = b[2], c0 = c[0], c1 = c[1], c2 = c[2];
      let q = f ? col(a, b, c) : col; if (lit) q = [shade(q, t.k[i]), shade(q, t.k[i + 1]), shade(q, t.k[i + 2])];
      const B = this.raw(e0 * a0 + e4 * a1 + e8 * a2 + X, e1 * a0 + e5 * a1 + e9 * a2 + Y, e2 * a0 + e6 * a1 + e10 * a2 + Z, e0 * b0 + e4 * b1 + e8 * b2 + X, e1 * b0 + e5 * b1 + e9 * b2 + Y, e2 * b0 + e6 * b1 + e10 * b2 + Z, e0 * c0 + e4 * c1 + e8 * c2 + X, e1 * c0 + e5 * c1 + e9 * c2 + Y, e2 * c0 + e6 * c1 + e10 * c2 + Z, q, up); if (lit) this.nrm(B, turn(t.n[i]), turn(t.n[i + 1]), turn(t.n[i + 2])); }
  }
  build(material, { cast = true, receive = true, name = 'env' } = {}) {
    const out = [];
    for (const B of this.cells.values()) {
      const g = new THREE.BufferGeometry(), n = B.n, p = B.p.slice(0, n * 3);
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(B.nn.slice(0, n * 4), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(B.c.slice(0, n * 4), 4, true));
      if (B.u) g.setAttribute('uv', new THREE.BufferAttribute(B.u.slice(0, n * 2), 2));
      const me = new THREE.Mesh(g, material); me.name = `${name}:${B.name}`; me.castShadow = cast; me.receiveShadow = receive; me.matrixAutoUpdate = false; bound(g, p); out.push(me);
    }
    this.cells.clear(); this.lx = NaN; this.last = null; return out;
  }
}
// The same ball three.js would fit, without a trip through its accessors for every corner.
function bound(g, p) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity; for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2; let r = 0; for (let i = 0; i < p.length; i += 3) { const x = p[i] - cx, y = p[i + 1] - cy, z = p[i + 2] - cz, d = x * x + y * y + z * z; if (d > r) r = d; } g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), Math.sqrt(r));
}

// Reusable triangle lists, as arrays of [x,y,z].
export function templates(seed) {
  const r = rng(seed), T = { rocks: [], bush: [], grass: [] };
  // A lump cut from a finely divided ball. fn says how far out each direction reaches and how worn it is there.
  const lump = (fn, d, crease, dark) => { const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position, o = [], k = [], N = new Map(), id = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), [s, w] = fn(x, y, z); o.push([x * s, y * s * 0.8, z * s]); k.push((1 + w * (w > 0 ? 0.26 : 0.42)) * (1 - dark * Math.max(0, 0.35 - y))); id.push(`${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`); }
    const F = []; for (let i = 0; i < o.length; i += 3) { const [a, b, c] = [o[i], o[i + 1], o[i + 2]], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; F.push(n); for (let q = 0; q < 3; q++) { const e = N.get(id[i + q]) || [0, 0, 0]; N.set(id[i + q], e.map((w, j) => w + n[j])); } } const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
    o.n = o.map((_, i) => { const a = unit(N.get(id[i])), f = unit(F[Math.floor(i / 3)]); return unit(a.map((v, q) => v + (f[q] - v) * crease)); }); o.k = k; g.dispose(); return o; };
  const both = (fn, lo, hi, crease, dark) => { const t = lump(fn, lo, crease, dark); t.fine = lump(fn, hi, crease, dark); return t; };
  const sunk = (t) => { const o = [], n = [], k = []; for (let i = 0; i < t.length; i += 3) if (Math.max(t[i][1], t[i + 1][1], t[i + 2][1]) > -0.22) for (let q = i; q < i + 3; q++) { o.push(t[q]); n.push(t.n[q]); k.push(t.k[q]); } o.n = n; o.k = k; if (t.fine) o.fine = sunk(t.fine); return o; }; // the half in the ground is never drawn
  for (let i = 0; i < 6; i++) T.rocks.push(sunk(both(boulderShape(r), 1, 2, 0.6, 0.3))); T.big = [0, 1, 2].map(() => both(boulderShape(r), 1, 4, 0.5, 0.3)); T.crown = []; T.puff = []; for (let i = 0; i < 3; i++) { const fn = crownShape(r); T.crown.push(both(fn, 2, 3, 0.12, 0.55)); T.puff.push(lump(fn, 1, 0, 0.55)); } // puff: the same clump for trees far off
  for (let v = 0; v < 5; v++) { // sagebrush: a few squashed facets clumped together
    const o = []; for (let b = 0; b < 3; b++) { const cx = b ? (r() - 0.5) * 1.1 : 0, cz = b ? (r() - 0.5) * 1.1 : 0, s = b ? 0.45 + r() * 0.2 : 0.7, h = s * (0.9 + r() * 0.5), top = [cx + (r() - 0.5) * 0.2, h, cz], ring = []; for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + b, q = s * (0.8 + r() * 0.45); ring.push([cx + Math.cos(a) * q, h * (0.25 + r() * 0.3), cz + Math.sin(a) * q]); } for (let k = 0; k < 5; k++) { const n = ring[(k + 1) % 5], a = ring[k]; o.push(a, top, n); o.push([a[0] * 0.6, -0.1, a[2] * 0.6], a, n); } } T.bush.push(o);
  }
  for (let v = 0; v < 5; v++) { const o = []; for (let k = 0; k < 6; k++) { const a = r() * 6.28, l = 0.5 + r() * 0.5, w = 0.07, x = (r() - 0.5) * 0.3, z = (r() - 0.5) * 0.3, dx = Math.cos(a), dz = Math.sin(a); o.push([x - dz * w, 0, z + dx * w], [x + dz * w, 0, z - dx * w], [x + dx * l * 0.55, l, z + dz * l * 0.55]); } T.grass.push(o); }
  return T;
}
