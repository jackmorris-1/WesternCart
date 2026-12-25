// Bakes thousands of small props into a handful of vertex-coloured meshes, split by map cell so off-screen parts are skipped.
import * as THREE from 'three';
import { rng, lerp, clamp } from '../../shared/track.js';

const tmpC = new THREE.Color();
export const C = (hex, k = 1) => { tmpC.set(hex); return [tmpC.r * k, tmpC.g * k, tmpC.b * k]; };
export const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const mat = (x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(sx, sy, sz));
export const local = (m, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s)));

export function noise2(seed) {
  const h = (x, z) => { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const n = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return lerp(lerp(h(xi, zi), h(xi + 1, zi), u), lerp(h(xi, zi + 1), h(xi + 1, zi + 1), u), v); };
  n.fbm = (x, z, o = 4) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * n(x, z); t += a; a *= 0.5; x = x * 2.03 + 17; z = z * 2.03 + 31; } return s / t; };
  return n;
}

export class Mesher {
  constructor(cell = 170) { this.cell = cell; this.cells = new Map(); this.tris = 0; }
  bin(x, z) { const k = `${Math.floor(x / this.cell)},${Math.floor(z / this.cell)}`; let b = this.cells.get(k); if (!b) this.cells.set(k, b = { p: [], n: [], c: [], u: [] }); return b; }
  // a,b,c are [x,y,z]; col is one colour or three; up forces an upward normal (foliage)
  tri(a, b, c, col, up = false, uv = null) {
    const B = this.bin((a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3);
    B.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    let nx = 0, ny = 1, nz = 0;
    if (!up) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; }
    B.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    if (typeof col[0] === 'number') B.c.push(...col, ...col, ...col); else B.c.push(...col[0], ...col[1], ...col[2]);
    if (uv) B.u.push(...uv);
    this.tris++;
  }
  quad(a, b, c, d, col, up) { if (typeof col[0] === 'number') { this.tri(a, b, c, col, up); this.tri(a, c, d, col, up); } else { this.tri(a, b, c, [col[0], col[1], col[2]], up); this.tri(a, c, d, [col[0], col[2], col[3]], up); } }
  uvQuad(a, b, c, d, r) { const w = [1, 1, 1]; this.tri(a, b, c, w, false, [r[0], r[1], r[2], r[1], r[2], r[3]]); this.tri(a, c, d, w, false, [r[0], r[1], r[2], r[3], r[0], r[3]]); }
  v(m, x, y, z) { const e = m.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; }
  // Box centred on x,z with its base at y.
  box(m, x, y, z, sx, sy, sz, col, bottom = false) {
    const a = x - sx / 2, b = x + sx / 2, c = z - sz / 2, d = z + sz / 2, t = y + sy, P = [[a, y, c], [b, y, c], [b, y, d], [a, y, d], [a, t, c], [b, t, c], [b, t, d], [a, t, d]].map((p) => this.v(m, ...p)), k = shade(col, 0.86);
    this.quad(P[7], P[6], P[5], P[4], col); this.quad(P[3], P[2], P[6], P[7], col); this.quad(P[1], P[0], P[4], P[5], k); this.quad(P[2], P[1], P[5], P[6], k); this.quad(P[0], P[3], P[7], P[4], k); if (bottom) this.quad(P[0], P[1], P[2], P[3], shade(col, 0.6));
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
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) { const n = (k + 1) % seg, c = typeof col === 'function' ? col(i, k, rings[i][k]) : col; if (rad[i + 1] === 0) this.tri(rings[i][k], rings[i][n], rings[i + 1][0], c); else this.quad(rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k], c); }
  }
  template(t, m, col, up = false) { const f = typeof col === 'function'; for (let i = 0; i < t.length; i += 3) { const a = this.v(m, ...t[i]), b = this.v(m, ...t[i + 1]), c = this.v(m, ...t[i + 2]); this.tri(a, b, c, f ? col(t[i], t[i + 1], t[i + 2]) : col, up); } }
  build(material, { cast = true, receive = true, name = 'env' } = {}) {
    const out = [];
    for (const [k, B] of this.cells) {
      const g = new THREE.BufferGeometry(), n = B.p.length / 3, nn = new Int8Array(n * 4), cc = new Uint16Array(n * 4);
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { nn[i * 4 + j] = Math.round(B.n[i * 3 + j] * 127); cc[i * 4 + j] = Math.round(clamp(B.c[i * 3 + j], 0, 1) * 65535); }
      for (let i = 0; i < n; i++) cc[i * 4 + 3] = 65535;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(cc, 4, true));
      if (B.u.length) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(B.u), 2));
      const me = new THREE.Mesh(g, material); me.name = `${name}:${k}`; me.castShadow = cast; me.receiveShadow = receive; me.matrixAutoUpdate = false; g.computeBoundingSphere(); out.push(me);
    }
    this.cells.clear(); return out;
  }
}

// Reusable triangle lists, as arrays of [x,y,z].
export function templates(seed) {
  const r = rng(seed), T = { rocks: [], bush: [], grass: [] };
  const ico = (d) => { const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position, o = [], jit = new Map(); for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], k = v.map((q) => q.toFixed(3)).join(); if (!jit.has(k)) jit.set(k, 0.72 + r() * 0.5); const s = jit.get(k); o.push([v[0] * s, v[1] * s * 0.8, v[2] * s]); } return o; };
  for (let i = 0; i < 6; i++) T.rocks.push(ico(0)); T.big = [ico(1), ico(1), ico(1)];
  for (let v = 0; v < 5; v++) { // sagebrush: a few squashed facets clumped together
    const o = []; for (let b = 0; b < 3; b++) { const cx = b ? (r() - 0.5) * 1.1 : 0, cz = b ? (r() - 0.5) * 1.1 : 0, s = b ? 0.45 + r() * 0.2 : 0.7, h = s * (0.9 + r() * 0.5), top = [cx + (r() - 0.5) * 0.2, h, cz], ring = []; for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + b, q = s * (0.8 + r() * 0.45); ring.push([cx + Math.cos(a) * q, h * (0.25 + r() * 0.3), cz + Math.sin(a) * q]); } for (let k = 0; k < 5; k++) { const n = ring[(k + 1) % 5], a = ring[k]; o.push(a, top, n); o.push([a[0] * 0.6, -0.1, a[2] * 0.6], a, n); } } T.bush.push(o);
  }
  for (let v = 0; v < 5; v++) { const o = []; for (let k = 0; k < 6; k++) { const a = r() * 6.28, l = 0.5 + r() * 0.5, w = 0.07, x = (r() - 0.5) * 0.3, z = (r() - 0.5) * 0.3, dx = Math.cos(a), dz = Math.sin(a); o.push([x - dz * w, 0, z + dx * w], [x + dz * w, 0, z - dx * w], [x + dx * l * 0.55, l, z + dz * l * 0.55]); } T.grass.push(o); }
  return T;
}
