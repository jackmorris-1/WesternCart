// Mesh building: matrices, a batcher that bakes many small parts into a few big meshes, and a crowd manager for instanced things.
import * as THREE from 'three';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
export const mat = (x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new V3(x, y, z), new Q4().setFromAxisAngle(new V3(0, 1, 0), yaw), new V3(sx, sy, sz));
export const local = (m, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => m.clone().multiply(new THREE.Matrix4().compose(new V3(x, y, z), new Q4().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(s, s, s)));
const tc = new THREE.Color();
export const C = (hex, k = 1) => { tc.set(hex); return [tc.r * k, tc.g * k, tc.b * k]; };
export const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// Batches triangles by material name and by map square. Vertices: position, normal, uv, colour, light.
export class Batch {
  constructor(light, cell = 160) { this.light = light; this.cell = cell; this.bins = new Map(); this.tris = 0; }
  bin(name, x, z) { const c = name === 'sign' || name === 'glow' ? 900 : this.cell, k = `${name}|${Math.floor(x / c)},${Math.floor(z / c)}`; let b = this.bins.get(k); if (!b) this.bins.set(k, b = { name, p: [], n: [], u: [], c: [], s: [], i: [] }); return b; }
  static at(m, x, y, z) { const e = m.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; }
  // Four corners anticlockwise from the front; uv is the texture rectangle in repeats [u0,v0,u1,v1].
  quad(name, a, b, c, d, col = W, uv = [0, 0, 1, 1], sky = 1, two = false) {
    const B = this.bin(name, a[0], a[2]), k = B.p.length / 3, ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const col4 = Array.isArray(col[0]) ? col : null; [a, b, c, d].forEach((p, q) => { B.p.push(p[0], p[1], p[2]); B.n.push(nx, ny, nz); const cc = col4 ? col4[q] : col; B.c.push(cc[0], cc[1], cc[2]); B.s.push(sky); }); B.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); B.i.push(k, k + 1, k + 2, k, k + 2, k + 3); this.tris += 2; if (two) this.quad(name, b, a, d, c, col, [uv[2], uv[1], uv[0], uv[3]], sky);
  }
  tri(name, a, b, c, col = W, sky = 1, two = false) { this.quad(name, a, b, c, c, col, [0, 0, 1, 1], sky, two); }
  // A sawn piece of timber. Grain runs along its longest side; `r` picks a different bit of the photo each time. o.ao darkens the foot.
  box(name, m, x, y, z, w, h, d, col = W, o = {}) {
    const P = (a, b, c) => Batch.at(m, x + a * w / 2, y + b * h, z + c * d / 2), S = o.uv || 0.42, r = o.r ?? Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7 + m.elements[12] * 3.1)) * 7, sky = o.sky ?? 1, ao = o.ao ?? 1, dn = shade(col, ao), g = [dn, dn, col, col];
    const long = o.grain || (h >= w && h >= d ? 'y' : w >= d ? 'x' : 'z'); // photo planks run along V
    const uv = (a, b, alongV) => (alongV ? [r, r * 0.37, r + a * S, r * 0.37 + b * S] : null), face = (A, B, Cc, D, a, b, vert, c4) => { if (vert) this.quad(name, A, B, Cc, D, c4, uv(a, b, 1), sky); else this.quad(name, B, Cc, D, A, [c4[1], c4[2], c4[3], c4[0]], uv(b, a, 1), sky); };
    face(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), w, h, long === 'y', g); face(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), w, h, long === 'y', g);
    face(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), d, h, long === 'y', g); face(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), d, h, long === 'y', g);
    if (!o.noTop) face(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), w, d, long === 'z', [col, col, col, col]); if (o.under) face(P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1), w, d, long === 'z', [dn, dn, dn, dn]);
  }
  // A beam between two points; `sides` > 4 makes it a round pole.
  beam(name, a, b, t, col = W, o = {}) {
    const sides = o.sides || 4, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1e-3, D = [dx / L, dy / L, dz / L], up = Math.abs(D[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], X = [up[1] * D[2] - up[2] * D[1], up[2] * D[0] - up[0] * D[2], up[0] * D[1] - up[1] * D[0]], l = Math.hypot(...X); X[0] /= l; X[1] /= l; X[2] /= l; const Y = [D[1] * X[2] - D[2] * X[1], D[2] * X[0] - D[0] * X[2], D[0] * X[1] - D[1] * X[0]];
    const tw = (o.w || t) / 2, th = t / 2, te = o.taper ?? 1, r = o.r ?? Math.abs(Math.sin(a[0] * 1.9 + a[1] * 7.2 + a[2] * 3.7)) * 5, S = o.uv || 0.42, sky = o.sky ?? 1, k0 = sides === 4 ? Math.SQRT2 : 1, off = sides === 4 ? Math.PI / 4 : 0;
    if (sides === 4) { const R = (p, q, k) => { const c = Math.sign(Math.cos(off + q * Math.PI / 2)) * tw * k, s = Math.sign(Math.sin(off + q * Math.PI / 2)) * th * k; return [p[0] + X[0] * c + Y[0] * s, p[1] + X[1] * c + Y[1] * s, p[2] + X[2] * c + Y[2] * s]; }; for (let q = 0; q < 4; q++) this.quad(name, R(a, q, 1), R(a, q + 1, 1), R(b, q + 1, te), R(b, q, te), col, [r, r * 0.3, r + (q % 2 ? t : o.w || t) * S, r * 0.3 + L * S], sky); if (!o.open) { this.quad(name, R(b, 0, te), R(b, 1, te), R(b, 2, te), R(b, 3, te), shade(col, 1.15), [r, r, r + t * S, r + t * S], sky); this.quad(name, R(a, 3, 1), R(a, 2, 1), R(a, 1, 1), R(a, 0, 1), shade(col, 1.15), [r, r, r + t * S, r + t * S], sky); } return; }
    this.tube(name, [a, b], [th, th * te], sides, col, { sky, uv: S, r, cap: !o.open });
  }
  // A smooth-sided tube through points.
  tube(name, pts, rad, sides = 6, col = W, o = {}) {
    const B = this.bin(name, pts[0][0], pts[0][2]), n = pts.length, sky = o.sky ?? 1, S = o.uv || 0.42, r = o.r || 0; let k0 = B.p.length / 3, v = 0; let px = null;
    for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], D = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...D) || 1; D[0] /= L; D[1] /= L; D[2] /= L; let X = px || (Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]); const q = X[0] * D[0] + X[1] * D[1] + X[2] * D[2]; X = [X[0] - D[0] * q, X[1] - D[1] * q, X[2] - D[2] * q]; const l = Math.hypot(...X) || 1; X = [X[0] / l, X[1] / l, X[2] / l]; px = X; const Y = [D[1] * X[2] - D[2] * X[1], D[2] * X[0] - D[0] * X[2], D[0] * X[1] - D[1] * X[0]], c = typeof col === 'function' ? col(i / (n - 1)) : col; if (i) v += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
      for (let s = 0; s <= sides; s++) { const t = (s / sides) * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t), nx = X[0] * cs + Y[0] * sn, ny = X[1] * cs + Y[1] * sn, nz = X[2] * cs + Y[2] * sn, R = rad[i] * (o.rib ? 1 - o.rib * (s % 2) : 1); B.p.push(pts[i][0] + nx * R, pts[i][1] + ny * R, pts[i][2] + nz * R); B.n.push(nx, ny, nz); B.u.push(r + (s / sides) * Math.max(0.25, Math.round(rad[0] * 6.28 * S * 4) / 4), r + v * S); const w = o.rib ? 1 - (s % 2) * 0.45 : 1; B.c.push(c[0] * w, c[1] * w, c[2] * w); B.s.push(sky); } }
    const w = sides + 1; for (let i = 0; i < n - 1; i++) for (let s = 0; s < sides; s++) { const a = k0 + i * w + s; B.i.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); this.tris += 2; }
    if (o.cap) for (const e of [0, n - 1]) { const p = pts[e], q = pts[e ? n - 2 : 1], D = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], L = Math.hypot(...D) || 1, k = B.p.length / 3, c = typeof col === 'function' ? col(e ? 1 : 0) : col; for (let s = 0; s <= sides; s++) { const j = k0 + e * w + s; B.p.push(B.p[j * 3], B.p[j * 3 + 1], B.p[j * 3 + 2]); B.n.push(D[0] / L, D[1] / L, D[2] / L); const t = (s / sides) * 6.283; B.u.push(0.5 + Math.cos(t) * rad[e] * S, 0.5 + Math.sin(t) * rad[e] * S); B.c.push(c[0] * 1.1, c[1] * 1.1, c[2] * 1.1); B.s.push(sky); } for (let s = 1; s < sides - 1; s++) { if (e) B.i.push(k, k + s, k + s + 1); else B.i.push(k, k + s + 1, k + s); this.tris++; } }
  }
  // Any grid of points [rows][cols] as a smooth surface; colours and uvs optional.
  sheet(name, rows, { col = () => W, uv = null, flip = false, sky = null, bin = null } = {}) {
    const h = rows.length, w = rows[0].length, B = this.bin(name, ...(bin || [rows[h >> 1][w >> 1][0], rows[h >> 1][w >> 1][2]])), k0 = B.p.length / 3, nn = new Float32Array(h * w * 3);
    const add = (a, b, c) => { const A = rows[a / w | 0][a % w], Bb = rows[b / w | 0][b % w], Cc = rows[c / w | 0][c % w], ux = Bb[0] - A[0], uy = Bb[1] - A[1], uz = Bb[2] - A[2], vx = Cc[0] - A[0], vy = Cc[1] - A[1], vz = Cc[2] - A[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const q of [a, b, c]) for (let t = 0; t < 3; t++) nn[q * 3 + t] += n[t]; B.i.push(k0 + a, k0 + b, k0 + c); this.tris++; };
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; if (flip) { add(a, a + w, a + 1); add(a + 1, a + w, a + w + 1); } else { add(a, a + 1, a + w); add(a + 1, a + w + 1, a + w); } }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i, l = Math.hypot(nn[k * 3], nn[k * 3 + 1], nn[k * 3 + 2]) || 1, p = rows[j][i], c = col(j, i); B.p.push(p[0], p[1], p[2]); B.n.push(nn[k * 3] / l, nn[k * 3 + 1] / l, nn[k * 3 + 2] / l); B.c.push(c[0], c[1], c[2]); const u = uv ? uv(j, i) : [i, j]; B.u.push(u[0], u[1]); B.s.push(sky ? sky(j, i) : 1); }
  }
  build(mats) {
    const out = []; for (const b of this.bins.values()) { const M = mats[b.name]; if (!M || !b.i.length) continue; const g = new THREE.BufferGeometry(), n = b.p.length / 3, li = new Float32Array(n * 4), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k); for (let i = 0; i < n; i++) { const q = this.light(b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2], b.n[i * 3], b.n[i * 3 + 1], b.n[i * 3 + 2], b.s[i]); li[i * 4] = q[0]; li[i * 4 + 1] = q[1]; li[i * 4 + 2] = q[2]; li[i * 4 + 3] = q[3]; }
      g.setAttribute('position', F(b.p, 3)); g.setAttribute('normal', F(b.n, 3)); g.setAttribute('uv', F(b.u, 2)); g.setAttribute('color', F(b.c, 3)); g.setAttribute('aLit', new THREE.BufferAttribute(li, 4)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(b.i) : new Uint16Array(b.i), 1)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, M); m.name = b.name; m.castShadow = b.name !== 'glow' && b.name !== 'sign' && !b.name.startsWith('flat'); m.receiveShadow = b.name !== 'glow'; m.matrixAutoUpdate = false; out.push(m); }
    this.bins.clear(); return out;
  }
}
const W = [1, 1, 1];

// Thousands of rocks and trees in a handful of draw calls. Before each view is drawn it picks who is in sight and how detailed they need to be.
// Hooks into three's LOD update, so every split-screen view gets its own pick.
export class Herd extends THREE.Object3D {
  constructor() { super(); this.isLOD = true; this.autoUpdate = true; this.kinds = []; this.name = 'herd'; this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.sph = new THREE.Sphere(); this.scale1 = 1; this.shown = 0; this.before = []; }
  // lods: [{ parts: [{ geo, mat, depth }], far }], list: [{ m: Matrix4, lit: [r,g,b,sky], tint: [r,g,b] }]
  add(lods, list, { radius = 1, cast = 0, name = 'thing' } = {}) {
    if (!list.length) return; const S = 40, cells = new Map(); for (const it of list) { const e = it.m.elements, k = `${Math.floor(e[12] / S)},${Math.floor(e[14] / S)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(it); }
    const n = list.length, M = new Float32Array(n * 16), Li = new Float32Array(n * 4), Ti = new Float32Array(n * 3), rad = new Float32Array(n), cs = []; let i = 0;
    for (const c of cells.values()) { const a = i, bx = new THREE.Box3(); for (const it of c) { M.set(it.m.elements, i * 16); Li.set(it.lit || [0, 0, 0, 1], i * 4); Ti.set(it.tint || W, i * 3); const e = it.m.elements; rad[i] = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6])) * radius; bx.expandByPoint(new V3(e[12] - rad[i], e[13] - rad[i], e[14] - rad[i])); bx.expandByPoint(new V3(e[12] + rad[i], e[13] + rad[i], e[14] + rad[i])); i++; } const sp = bx.getBoundingSphere(new THREE.Sphere()); cs.push({ a, b: i, x: sp.center.x, y: sp.center.y, z: sp.center.z, r: sp.radius }); }
    const L = lods.map((l, q) => { const im = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16), li = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), ti = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); for (const a of [im, li, ti]) a.setUsage(THREE.DynamicDrawUsage);
      const parts = l.parts.map((p) => { const g = new THREE.BufferGeometry(); for (const k in p.geo.attributes) g.setAttribute(k, p.geo.attributes[k]); g.setIndex(p.geo.index); g.setAttribute('aLit', li); const me = new THREE.InstancedMesh(g, p.mat, 0); me.instanceMatrix = im; me.instanceColor = ti; me.count = 0; me.frustumCulled = false; me.castShadow = q <= cast; me.receiveShadow = true; me.name = name + q; if (p.depth) me.customDepthMaterial = p.depth; me.matrixAutoUpdate = false; this.add_(me); return me; }); return { far: l.far, im, li, ti, parts, n: 0 }; });
    this.kinds.push({ M, Li, Ti, rad, cs, L, n });
  }
  add_(o) { super.add(o); }
  update(cam) {
    for (const f of this.before) f(cam); this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const p = cam.matrixWorld.elements, cx = p[12], cy = p[13], cz = p[14], pl = this.fr.planes, z = this.scale1 * Math.min(1.6, cam.projectionMatrix.elements[5] / 1.5), out = (x, y, zz, r) => { for (let q = 0; q < 5; q++) { const P = pl[q]; if (P.normal.x * x + P.normal.y * y + P.normal.z * zz + P.constant < -r) return true; } return false; }; this.shown = 0;
    for (const K of this.kinds) { const L = K.L, last = L[L.length - 1].far * z; for (const l of L) l.n = 0;
      for (const c of K.cs) { const dc = Math.hypot(c.x - cx, c.y - cy, c.z - cz); if (dc - c.r > last) continue; if (dc - c.r > 55 && out(c.x, c.y, c.z, c.r)) continue;
        for (let i = c.a; i < c.b; i++) { const m = i * 16, x = K.M[m + 12], y = K.M[m + 13], w = K.M[m + 14], r = K.rad[i], d = Math.hypot(x - cx, y - cy, w - cz); if (d > last || (d > 55 + r && out(x, y, w, r))) continue; let q = 0; while (d > L[q].far * z) q++; const l = L[q], k = l.n++; const A = l.im.array, B = k * 16; for (let e = 0; e < 16; e++) A[B + e] = K.M[m + e]; const D = l.li.array, s = i * 4, t = k * 4; D[t] = K.Li[s]; D[t + 1] = K.Li[s + 1]; D[t + 2] = K.Li[s + 2]; D[t + 3] = K.Li[s + 3]; const T = l.ti.array, u = i * 3, v = k * 3; T[v] = K.Ti[u]; T[v + 1] = K.Ti[u + 1]; T[v + 2] = K.Ti[u + 2]; } }
      for (const l of L) { this.shown += l.n; for (const m of l.parts) { m.count = l.n; m.visible = l.n > 0; } if (l.n) for (const [a, w] of [[l.im, 16], [l.li, 4], [l.ti, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, l.n * w); a.needsUpdate = true; } } }
  }
  dispose() { for (const K of this.kinds) for (const l of K.L) for (const m of l.parts) { m.geometry.dispose(); m.dispose(); } }
}
