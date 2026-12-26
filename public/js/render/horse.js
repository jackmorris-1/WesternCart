// Horse + rider: one skinned, vertex-coloured mesh (a single draw call), sculpted and animated in code.
//
// SKELETON (stable; gait.js relies on it). Bind pose = standing square, metres before SCALE, faces +Z, left = +X.
//   All bone axes are world-aligned in the bind pose. rotation.x > 0 swings a leg BACK / tips spine, neck, rider FORWARD-DOWN.
//   lean > pivot(y1.15) > body(1.28) > hips(1.36,-.36) , chest(1.34,+.34), seat(rider)
//   fore leg : fu elbow/shoulder (y1.18 z.58) -.57m- fk knee (.61 .55) -.44m- ff fetlock (.17 .54) -.17m- toe
//   hind leg : hu hip (1.28 -.62) -.41m- hs stifle (.88 -.52) -.46m- hk hock (.57 -.86) -.40m- hf fetlock (.17 -.80) -.17m- toe
//   neck1 > neck2 > head > jaw, mane1/mane2, tail1..tail5. Suffix L/R on limbs. Rider: seat spine ribs rhead, au al ah (arm), lu ll (leg), scarf scarf2.
import * as THREE from 'three';
import { RIDERS } from '../shared/riders.js';
import { ITEMS } from '../shared/items.js';
import { createItemModel, createGatling, createPods } from './props.js';
import { createStunts } from './stunts.js';
import { pickStunt } from '../shared/stunts.js';
import { createArm, SPAN, HIT_AT } from './arms.js';
import { MOUNTS } from './mounts.js';
import { gait, advance, createPose, chooseLead } from './gait.js';

const TAU = Math.PI * 2, SCALE = 1.16;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// ---------- skeleton (name, parent, bind position) ----------
const BONES = [
  ['lean', null, 0, 0, 0], ['pivot', 'lean', 0, 1.15, 0], ['body', 'pivot', 0, 1.28, 0],
  ['hips', 'body', 0, 1.36, -0.36], ['chest', 'body', 0, 1.34, 0.34],
  ['neck1', 'chest', 0, 1.46, 0.64], ['neck2', 'neck1', 0, 1.76, 0.96], ['head', 'neck2', 0, 2.1, 1.18], ['jaw', 'head', 0, 2.0, 1.28],
  ['mane1', 'neck1', 0, 1.74, 0.72], ['mane2', 'neck2', 0, 2.02, 0.94],
  ['tail1', 'hips', 0, 1.47, -1.0], ['tail2', 'tail1', 0, 1.42, -1.17], ['tail3', 'tail2', 0, 1.22, -1.33], ['tail4', 'tail3', 0, 0.97, -1.43], ['tail5', 'tail4', 0, 0.72, -1.5],
];
for (const [s, x] of [['L', 1], ['R', -1]]) BONES.push(
  ['fu' + s, 'chest', 0.18 * x, 1.18, 0.58], ['fk' + s, 'fu' + s, 0.18 * x, 0.61, 0.55], ['ff' + s, 'fk' + s, 0.18 * x, 0.17, 0.54],
  ['hu' + s, 'hips', 0.19 * x, 1.28, -0.62], ['hs' + s, 'hu' + s, 0.19 * x, 0.88, -0.52], ['hk' + s, 'hs' + s, 0.19 * x, 0.57, -0.86], ['hf' + s, 'hk' + s, 0.19 * x, 0.17, -0.8]);
BONES.push(['seat', 'body', 0, 1.66, -0.06], ['spine', 'seat', 0, 1.76, -0.05], ['ribs', 'spine', 0, 1.98, -0.02], ['rhead', 'ribs', 0, 2.3, 0.03], ['scarf', 'ribs', 0, 2.27, -0.1], ['scarf2', 'scarf', 0, 2.2, -0.32]);
for (const [s, x] of [['L', 1], ['R', -1]]) BONES.push(['au' + s, 'ribs', 0.21 * x, 2.17, 0], ['al' + s, 'au' + s, 0.33 * x, 1.93, 0.1], ['ah' + s, 'al' + s, 0.13 * x, 1.86, 0.4], ['lu' + s, 'seat', 0.12 * x, 1.68, -0.02], ['ll' + s, 'lu' + s, 0.35 * x, 1.4, 0.27]);
const B = Object.fromEntries(BONES.map((b, i) => [b[0], i])), NB = BONES.length;
const HOOF = new THREE.Vector3(0, -0.17, 0.06);

// ---------- mesh building ----------
class Builder {
  constructor() { this.p = []; this.c = []; this.si = []; this.sw = []; this.ix = []; this.ro = []; this.fixed = []; this.rough = 0.85; }
  v(x, y, z, col, w) {
    this.p.push(x, y, z); this.c.push(col.r, col.g, col.b); this.ro.push(this.rough);
    let t = 0; const a = w.filter((q) => q[1] > 0.004).sort((m, n) => n[1] - m[1]).slice(0, 4); for (const q of a) t += q[1];
    for (let k = 0; k < 4; k++) { this.si.push(a[k] ? B[a[k][0]] : 0); this.sw.push(a[k] ? a[k][1] / t : 0); }
    return this.p.length / 3 - 1;
  }
  // rings: { p:[x,y,z], r:[side, up, down?], c, w }. `side` is roughly world X, `up` is perpendicular to travel.
  loft(rings, { segs = 12, w, c, cap = true, sq = 0, twist = 0, sideRef = [1, 0, 0] } = {}) {
    const V = (a) => new THREE.Vector3(...a), n = rings.length, rows = [], X = V(sideRef);
    for (let i = 0; i < n; i++) {
      const r = rings[i], P = V(r.p); let a = i, b = i; while (a > 0 && V(rings[a].p).distanceTo(P) < 1e-4) a--; while (b < n - 1 && V(rings[b].p).distanceTo(P) < 1e-4) b++;
      if (r.pa !== undefined) a = r.pa; const T = V(rings[Math.min(n - 1, Math.max(b, i))].p).sub(V(rings[a].p)); if (i > 0 && i < n - 1) { const q = V(rings[Math.min(n - 1, i + 1)].p).sub(V(rings[i - 1].p)); if (q.length() > 1e-4) T.copy(q); } T.normalize();
      const S = X.clone().addScaledVector(T, -X.dot(T)).normalize(), U = new THREE.Vector3().crossVectors(T, S).multiplyScalar(-1); // for T=+Z, S=+X: U = -(Z x X) = -Y -> flip below
      U.multiplyScalar(-1); const row = [];
      for (let k = 0; k < segs; k++) {
        const an = ((k + 0.5) / segs) * TAU + twist; let cs = Math.cos(an), sn = Math.sin(an);
        const e = r.sq ?? sq; if (e) { const m = 1 + e * (1 / Math.max(Math.abs(cs), Math.abs(sn)) - 1); cs *= m; sn *= m; }
        const ru = sn > 0 ? r.r[1] : (r.r[2] ?? r.r[1]), q = P.clone().addScaledVector(S, cs * r.r[0]).addScaledVector(U, sn * ru);
        const col = typeof (r.c || c) === 'function' ? (r.c || c)(q, cs, sn) : r.c || c;
        row.push(this.v(q.x, q.y, q.z, col, typeof (r.w || w) === 'function' ? (r.w || w)(q) : r.w || w));
      }
      rows.push(row);
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < segs; k++) { const k2 = (k + 1) % segs, a = rows[i][k], b = rows[i][k2], d = rows[i + 1][k], e = rows[i + 1][k2]; this.ix.push(a, b, d, b, e, d); }
    if (cap) for (const [row, f] of [[rows[0], 1], [rows[n - 1], 0]]) for (let k = 1; k < segs - 1; k++) f ? this.ix.push(row[0], row[k + 1], row[k]) : this.ix.push(row[0], row[k], row[k + 1]);
  }
  sheet(nu, nv, fn) { // fn(u,v) -> {p, c, w}
    const id = []; for (let i = 0; i <= nu; i++) { id.push([]); for (let j = 0; j <= nv; j++) { const q = fn(i / nu, j / nv); id[i].push(this.v(...q.p, q.c, q.w)); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) this.ix.push(id[i][j], id[i][j + 1], id[i + 1][j], id[i][j + 1], id[i + 1][j + 1], id[i + 1][j]);
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); g.setAttribute('rough', new THREE.Float32BufferAttribute(this.ro, 1)); g.setIndex(this.ix); g.computeVertexNormals(); const N = g.attributes.normal; for (const [i, x, y, z] of this.fixed) N.setXYZ(i, x, y, z); return g;
  }
}

// ---------- sculpted body: soft-blended muscle volumes, polygonised once and shared by every horse ----------
// [ax,ay,az, bx,by,bz, ra, rb, blend, xScale]; x > 0 entries are mirrored.
const VOL = [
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
let V = VOL; // the volumes being sculpted right now (each kind of mount has its own)
function body(x, y, z) {
  x = Math.abs(x); let d = 1e3;
  for (const v of V) {
    const sx = 1 / v[9], ax = v[0] * sx, bx = v[3] * sx - ax, by = v[4] - v[1], bz = v[5] - v[2], px = x * sx - ax, py = y - v[1], pz = z - v[2];
    let t = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = px - bx * t, qy = py - by * t, qz = pz - bz * t, e = (Math.sqrt(qx * qx + qy * qy + qz * qz) - (v[6] + (v[7] - v[6]) * t)) * (v[9] < 1 ? 0.5 + v[9] * 0.5 : 1), k = v[8], h = k - Math.abs(d - e);
    d = Math.min(d, e) - (h > 0 ? (h * h) / (4 * k) : 0);
  }
  return d;
}
const SEGS = [['hips', 0, 1.38, -0.92, 0, 1.38, -0.38, 0.27], ['body', 0, 1.3, -0.3, 0, 1.3, 0.12, 0.3], ['chest', 0, 1.32, 0.26, 0, 1.3, 0.56, 0.27], ['neck1', 0, 1.52, 0.7, 0, 1.76, 0.95, 0.17], ['neck2', 0, 1.8, 0.99, 0, 2.06, 1.15, 0.125], ['head', 0, 2.12, 1.22, 0, 1.75, 1.66, 0.1],
  ['fuL', 0.18, 1.08, 0.56, 0.18, 0.62, 0.55, 0.115], ['fuR', -0.18, 1.08, 0.56, -0.18, 0.62, 0.55, 0.115], ['huL', 0.2, 1.17, -0.65, 0.2, 0.92, -0.56, 0.165], ['huR', -0.2, 1.17, -0.65, -0.2, 0.92, -0.56, 0.165], ['hsL', 0.19, 0.86, -0.62, 0.19, 0.6, -0.84, 0.085], ['hsR', -0.19, 0.86, -0.62, -0.19, 0.6, -0.84, 0.085]];
const sculpts = new Map();
function sculptBody(kind, h = 0.025) { // surface nets on a mirrored grid
  if (sculpts.has(kind)) return sculpts.get(kind); const SP = MOUNTS[kind], SEG = SP.seg || SEGS, y0 = SP.low || 0.62;
  const nx = Math.ceil((SP.wide || 0.44) / h), ny = Math.ceil((2.37 - y0) / h), nz = Math.ceil(3.07 / h), z0 = -1.16, W = nx + 1, H = ny + 1, F = new Float32Array(W * H * (nz + 1)), id = (i, j, k) => i + W * (j + H * k);
  const S = 4; // skip empty blocks: the field changes by at most ~1 m per m
  for (let K = 0; K <= nz; K += S) for (let J = 0; J <= ny; J += S) for (let I = 0; I <= nx; I += S) { const c = body((I + 1.5) * h, y0 + (J + 1.5) * h, z0 + (K + 1.5) * h), far = Math.abs(c) > h * S * 1.5; for (let k = K; k < Math.min(K + S, nz + 1); k++) for (let j = J; j < Math.min(J + S, ny + 1); j++) for (let i = I; i < Math.min(I + S, nx + 1); i++) F[id(i, j, k)] = far ? c : body(i * h, y0 + j * h, z0 + k * h); }
  const f = (i, j, k) => F[id(Math.abs(i), j, k)], pos = [], idx = [], cell = new Map(), key = (i, j, k) => (i + 100) + 256 * (j + 256 * k);
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = -nx; i < nx; i++) {
    const v = []; let m = 0; for (let q = 0; q < 8; q++) { v[q] = f(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)); if (v[q] < 0) m |= 1 << q; } if (!m || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    cell.set(key(i, j, k), pos.length / 3); pos.push((i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h);
  }
  const quad = (a, b, c, d, flip) => { if ([a, b, c, d].some((q) => q === undefined)) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = -nx + 1; i < nx; i++) { const s0 = f(i, j, k) < 0, G = (a, b, c) => cell.get(key(a, b, c));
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
  for (let pass = 0; pass < 7; pass++) { const o = w.slice(), c = new Float32Array(n).fill(1); for (let q = 0; q < idx.length; q += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = idx[q + a], r = idx[q + b]; for (let s = 0; s < nb; s++) { o[p * nb + s] += w[r * nb + s]; o[r * nb + s] += w[p * nb + s]; } c[p]++; c[r]++; } for (let i = 0; i < n; i++) for (let s = 0; s < nb; s++) o[i * nb + s] /= c[i]; w = o; }
  const out = { pos, idx, nrm, ao, w, n, nb, SEG }; sculpts.set(kind, out); return out;
}
// distance from the barrel's axis to the skin, for wrapping tack on snugly
function skinAt(z, an, cy = 1.3) { const sx = Math.sin(an), cy2 = Math.cos(an); let r = 0.16; for (let i = 0; i < 24; i++) { const d = body(sx * r, cy + cy2 * r, z); if (d > -0.001) break; r += Math.max(0.004, -d * 0.8); } return r; }

const C = (h) => new THREE.Color(h), mul = (c, k) => c.clone().multiplyScalar(k), mix = (a, b, t) => a.clone().lerp(b, clamp(t, 0, 1));

// Which horses get white socks / blaze, and which riders wear their hair long.
const EXTRA = [{ blaze: 1, socks: [1, 0, 1, 1], long: 1 }, { blaze: 1, socks: [0, 0, 0, 0] }, { blaze: 0, socks: [0, 0, 1, 0], long: 1 }, { blaze: 0, socks: [0, 0, 0, 0], dapple: 1 }, { blaze: 1, socks: [1, 1, 1, 1], long: 1 }, { blaze: 0, socks: [0, 0, 0, 0] }, { blaze: 1, socks: [0, 1, 1, 0], long: 1 }, { blaze: 0, socks: [0, 0, 1, 1], paint: 1 }];
const cache = new Map();

function buildGeometry(look) {
  if (cache.has(look)) return cache.get(look);
  const R = RIDERS[look], X = EXTRA[look] || { socks: [0, 0, 0, 0] }, SP = MOUNTS[R.mount], isHorse = R.mount === 'horse', b = new Builder(); V = SP.sculpt ? SP.sculpt(VOL) : VOL;
  const kit = R.kit; const coat = C(R.coat), mane = C(R.mane), dark = mix(coat, C('#0e0807'), 0.62), white = C('#f3ece0'), hoofC = C('#2a211c'), leather = C('#5a2d16'), leatherD = C('#341a0e'), col = C(R.color), shirt = C(['#f3e3c6', '#7a2e1d', '#f0dcae', '#f4ead8', '#f2d9a0', '#3f6f9e', '#fdf0e4', '#f2e2bd'][kit]), skin = C(R.skin), hat = C(R.hat), gold = C('#f0b93a');
  const light = coat.r + coat.g + coat.b > 1.4, points = light ? mix(coat, mane, 0.5) : dark;
  // coat: soft painted shading, darker points on bays, dapples and paint patches where the coat calls for them
  const wob = (q) => Math.sin(q.x * 9 + q.y * 5) * Math.sin(q.z * 7.3 - q.y * 6.1);
  // War paint: rings, bars, lightning and dots daubed on in the rider's colour, never quite even.
  const daub = light ? mix(col, C('#140a12'), 0.12) : mix(col, C('#fff2d0'), 0.12), ivory = light ? C('#2a1420') : C('#f6e6be');
  const warpaint = (q, c) => {
    const rag = wob(q) * 0.012 + Math.sin(q.x * 61 + q.y * 47 + q.z * 53) * 0.006, ax = Math.abs(q.x); let a = 0, b = 0;
    if (ax > 0.1 && q.z < -0.36 && q.z > -1) { const d = Math.hypot(q.y - 1.2, q.z + 0.66) + rag; if (Math.abs(d - 0.17) < 0.03) a = 1; else if (Math.abs(d - 0.085) < 0.022) b = 1; else if (d < 0.034) a = 1; } // target on the haunch
    if (q.z > 0.5 && q.z < 1.12 && q.y > 1.25) { const t = (q.z - 0.5) * 9 + (Math.abs(((q.y * 7) % 1) - 0.5)) * 1.3 + rag * 20; const f = t % 1.7; if (f < 0.42) a = 1; else if (f > 0.62 && f < 0.8) b = 1; } // zigzags down the neck
    if (q.z > 0.3 && q.z < 0.72 && q.y < 1.26 && q.y > 0.7 && ax > 0.08) { const f = ((q.y + rag * 1.5) * 8.5) % 1; if (f < 0.4) a = 1; } // bars on the shoulder
    if (q.y < 0.95 && q.z < -0.4) { const f = ((q.y + rag) * 7.5) % 1; if (f < 0.32) b = 1; }
    if (q.z > 1.22 && q.y > 1.95 && ax > 0.05) { const d = Math.hypot(q.y - 2.08, q.z - 1.35) + rag; if (d < 0.082 && d > 0.05) a = 1; } // ring round the eye
    return a ? mix(c, daub, 0.92) : b ? mix(c, ivory, 0.9) : c;
  };
  const muz = light ? mix(coat, C('#5d463c'), 0.65) : dark;
  const hide = (q) => {
    let k = lerp(0.74, 1.08, sst(0.95, 1.6, q.y)) * (1 + wob(q) * 0.05), c = coat;
    if (!light) c = mix(c, points, sst(0.98, 0.72, q.y) * 0.8); // legs darken toward the knee
    if (X.dapple) { const n = Math.sin(q.x * 34 + q.z * 21) * Math.sin(q.y * 33 - q.z * 25); k *= 1 + 0.2 * sst(0.1, 0.7, n) * sst(0.95, 1.2, q.y); c = mix(c, mane, sst(1.0, 0.7, q.y) * 0.6); }
    if (X.paint) { const n = Math.sin(q.z * 4.6 + 1.2) + Math.sin(q.y * 5.3 + q.z * 2.2) + Math.sin(q.x * 6 + 0.6) * 0.7; c = mix(c, white, sst(0.72, 0.86, n)); }
    if (q.z > 1.15) { const m = sst(1.52, 1.68, q.z); c = mix(c, muz, m); if (X.blaze) { const f = Math.abs(q.x) - (0.03 + 0.012 * Math.sin(q.y * 23)), onFace = q.z + q.y * 0.93 - 3.255; if (q.y < 2.2 && onFace > 0.015) c = mix(c, white, sst(0.012, -0.004, f)); } }
    if (SP.tint) c = SP.tint(q, c, { coat, mane }); c = warpaint(q, c); return mul(c, k);
  };
  const bodyW = (q) => { const h = 1 - sst(-0.62, -0.12, q.z), f = sst(0.08, 0.55, q.z); return [['hips', h], ['chest', f], ['body', Math.max(0, 1 - h - f)]]; };
  { b.rough = 0.5; const M = sculptBody(R.mount), SEG = M.SEG, base = b.p.length / 3, q = {}; for (let i = 0; i < M.n; i++) { q.x = M.pos[i * 3]; q.y = M.pos[i * 3 + 1]; q.z = M.pos[i * 3 + 2]; const c = mul(hide(q), lerp(0.4, 1.06, M.ao[i])), w = []; for (let s = 0; s < M.nb; s++) w.push([SEG[s][0], M.w[i * M.nb + s]]); b.v(q.x, q.y, q.z, c, w); b.fixed.push([base + i, M.nrm[i * 3], M.nrm[i * 3 + 1], M.nrm[i * 3 + 2]]); } for (const i of M.idx) b.ix.push(base + i); }
  const H = [['head', 1]];
  if (isHorse) for (const x of [1, -1]) {
    b.loft([{ p: [0.06 * x, 2.2, 1.16], r: [0.036, 0.03] }, { p: [0.072 * x, 2.29, 1.17], r: [0.036, 0.026] }, { p: [0.08 * x, 2.4, 1.2], r: [0.006, 0.006] }], { segs: 5, c: (q) => mix(coat, mane, sst(2.24, 2.4, q.y)), w: H }); // ears
    b.loft([{ p: [0.098 * x, 2.115, 1.33], r: [0.014, 0.012] }, { p: [0.112 * x, 2.1, 1.35], r: [0.026, 0.026] }, { p: [0.104 * x, 2.08, 1.375], r: [0.012, 0.012] }], { segs: 6, c: C('#120a08'), w: H });
    b.loft([{ p: [0.05 * x, 1.79, 1.72], r: [0.014, 0.016] }, { p: [0.058 * x, 1.765, 1.735], r: [0.016, 0.018] }], { segs: 5, c: C('#160d0a'), w: H });
  }
  // Mane: many fine locks falling off the crest, plus a forelock
  b.rough = 0.62; let sd = 7 + look; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const crest = (t) => [0, lerp(1.63, 2.25, t), lerp(0.46, 1.08, t) - Math.sin(t * Math.PI) * 0.03];
  if (isHorse) for (let i = 0; i < 26; i++) { const t = (i + 0.4) / 26, a = crest(t), x = i % 3 === 0 ? -1 : 1, len = lerp(0.36, 0.25, t) * (0.8 + rnd() * 0.45), mb = t < 0.45 ? 'mane1' : 'mane2', nb = t < 0.12 ? 'chest' : t < 0.52 ? 'neck1' : 'neck2', c1 = mul(mane, 0.75 + rnd() * 0.6), o = rnd() * 0.05;
    b.loft([{ p: [-0.01 * x, a[1] - 0.05, a[2] + 0.05], r: [0.022, 0.05], w: [[nb, 1]] }, { p: [0.03 * x, a[1] + 0.012, a[2] + 0.0], r: [0.026, 0.05], w: [[nb, 0.9], [mb, 0.1]] }, { p: [(0.085 + o) * x, a[1] - len * 0.3, a[2] - 0.06], r: [0.02, 0.045], w: [[nb, 0.55], [mb, 0.45]] }, { p: [(0.115 + o) * x, a[1] - len * 0.72, a[2] - 0.12], r: [0.014, 0.032], w: [[nb, 0.12], [mb, 0.88]] }, { p: [(0.12 + o) * x, a[1] - len * 1.08, a[2] - 0.17], r: [0.002, 0.003], w: [[mb, 1]] }], { segs: 6, c: c1 }); }
  if (isHorse) for (const x of [-1, 0, 1]) b.loft([{ p: [0.02 * x, 2.23, 1.12], r: [0.03, 0.03] }, { p: [0.025 * x, 2.25, 1.2], r: [0.03, 0.02] }, { p: [0.04 * x, 2.17, 1.33], r: [0.02, 0.014] }, { p: [0.05 * x, 2.07, 1.43], r: [0.002, 0.002] }], { segs: 6, c: mul(mane, 1 + x * 0.2), w: H });
  // Tail: dock, then a long fall of separate strands that stream out behind at speed
  const tb = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'], TP = [[1.47, -0.98], [1.46, -1.1], [1.33, -1.26], [1.1, -1.38], [0.8, -1.48], [0.42, -1.55]];
  const tailW = (u) => { const f = clamp(u * 5 - 0.35, 0, 4), i = Math.min(3, Math.floor(f)), t = sst(0, 1, f - i); return [[tb[i], 1 - t], [tb[i + 1], t]]; }, tailP = (u) => { const f = clamp(u, 0, 1) * 5, i = Math.min(4, Math.floor(f)), t = f - i; return [lerp(TP[i][0], TP[i + 1][0], t), lerp(TP[i][1], TP[i + 1][1], t)]; };
  const strand = (ox, oz, r, len, c, segs = 6) => b.loft([0, 0.1, 0.22, 0.38, 0.55, 0.72, 0.87, 1].map((u, i) => { const [y, z] = tailP(u * len), sp = Math.sin(Math.min(1, u * 1.7) * 1.57); return { p: [ox * sp + Math.sin(u * 5 + ox * 30) * 0.012, y + oz * sp * 0.6, z + oz * sp], r: [r * [0.75, 1, 1.05, 1, 0.9, 0.7, 0.42, 0.02][i], r * [0.75, 1, 1, 0.95, 0.85, 0.65, 0.4, 0.02][i]], w: tailW(u * len) }; }), { segs, c });
  if (SP.dress) { // antlers, horns, quills, ears and beards
    b.rough = 0.6; const tube = (pts, rs, c, tip, w, segs = 6) => { const T = pts.slice(1).map((p, i) => new THREE.Vector3(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]).normalize()), worst = (k) => Math.max(...T.map((v) => Math.abs(v.getComponent(k)))), ax = [0, 1, 2].sort((m, n) => worst(m) - worst(n))[0], ref = [0, 0, 0]; ref[ax] = 1; b.loft(pts.map((p, i) => ({ p, r: [rs[i], rs[i]], c: mix(c, tip, (i / (pts.length - 1)) ** 1.6) })), { segs, w, sideRef: ref }); };
    const hit = (o, d) => { const l = Math.hypot(...d); let r = 0; for (let i = 0; i < 60; i++) { const q = body(o[0] + (d[0] / l) * r, o[1] + (d[1] / l) * r, o[2] + (d[2] / l) * r); if (q > -0.002) break; r += Math.max(0.004, -q * 0.7); } return o.map((v, i) => v + (d[i] / l) * r); }; // out from inside until the skin
    const ball = (p, r, c, w) => b.loft([-0.98, -0.7, 0, 0.7, 0.98].map((t) => ({ p: [p[0], p[1], p[2] + t * r], r: [r * Math.sqrt(1 - t * t) + 0.001, r * Math.sqrt(1 - t * t) + 0.001] })), { segs: 9, c, w });
    SP.dress(b, { coat, mane, look, tube, hit, ball, bodyW, rnd, rope: (r, c) => strand(0, 0, r, 0.86, c, 7) }); b.rough = 0.62;
  }
  if (isHorse) strand(0, 0, 0.08, 0.94, mul(mane, 0.85), 9);
  if (isHorse) for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU, q = 0.06 + rnd() * 0.07; strand(Math.cos(a) * q * 1.15, Math.sin(a) * q, 0.022 + rnd() * 0.02, 0.72 + rnd() * 0.34, mul(mane, 0.7 + rnd() * 0.75)); }
  // Lower legs: knees, hocks, tendons, fetlocks, hooves
  b.rough = 0.55; const K = 1.2 * (SP.leg || 1), paws = SP.paws && C(SP.paws); [['L', 1], ['R', -1]].forEach(([s, x], si) => {
    const sock = (i, top) => (q) => (paws ? mul(paws, q.y < 0.05 ? 0.6 : 1) : q.y < 0.088 ? mul(hoofC, X.socks[i] ? 2.1 : 1) : X.socks[i] ? mix(white, mul(points, 0.9), sst(top - 0.02, top + 0.03, q.y + wob(q) * 0.02)) : mix(points, hide(q), sst(0.62, 0.95, q.y)));
    const fw = (q) => { const k = sst(0.55, 0.67, q.y), f = sst(0.13, 0.21, q.y); return [['fu' + s, k], ['fk' + s, (1 - k) * f], ['ff' + s, (1 - k) * (1 - f)]]; };
    b.loft([[0.84, 0.555, 0.055, 0.07], [0.74, 0.555, 0.052, 0.06], [0.685, 0.56, 0.05, 0.055], [0.645, 0.568, 0.054, 0.058], [0.6, 0.57, 0.055, 0.056], [0.56, 0.558, 0.047, 0.05], [0.51, 0.55, 0.038, 0.046], [0.4, 0.545, 0.031, 0.042], [0.27, 0.542, 0.032, 0.043], [0.21, 0.542, 0.041, 0.05], [0.17, 0.545, 0.044, 0.05], [0.13, 0.562, 0.037, 0.04], [0.1, 0.578, 0.043, 0.046], [0.088, 0.58, 0.05, 0.054], [0.086, 0.58, 0.052, 0.056], [0.03, 0.6, 0.06, 0.07], [0.0, 0.608, 0.064, 0.078]].map(([y, z, w, d]) => ({ p: [0.18 * x, y, z], r: [w * K, d * K] })), { segs: 11, c: sock(si, 0.34), w: fw });
    const hw = (q) => { const k = sst(0.51, 0.63, q.y), f = sst(0.13, 0.21, q.y); return [['hs' + s, k], ['hk' + s, (1 - k) * f], ['hf' + s, (1 - k) * (1 - f)]]; };
    b.loft([[0.84, -0.68, 0.05, 0.06], [0.74, -0.745, 0.048, 0.062], [0.68, -0.8, 0.045, 0.066], [0.625, -0.85, 0.05, 0.07], [0.575, -0.866, 0.052, 0.064], [0.53, -0.86, 0.046, 0.056], [0.47, -0.848, 0.037, 0.05], [0.36, -0.832, 0.033, 0.045], [0.26, -0.815, 0.034, 0.046], [0.21, -0.806, 0.043, 0.053], [0.17, -0.795, 0.045, 0.052], [0.13, -0.772, 0.038, 0.041], [0.1, -0.757, 0.044, 0.047], [0.088, -0.752, 0.051, 0.055], [0.086, -0.752, 0.053, 0.057], [0.03, -0.733, 0.061, 0.07], [0.0, -0.726, 0.064, 0.077]].map(([y, z, w, d]) => ({ p: [0.19 * x, y, z], r: [w * K, d * K] })), { segs: 11, c: sock(si + 2, 0.42), w: hw });
  });

  // ---- tack ----
  b.rough = 0.9;
  const wrap = (z0, z1, a0, off, colf, nu = 5, nv = 10) => b.sheet(nu, nv, (u, v) => { const z = lerp(z0, z1, u), an = lerp(-a0, a0, v), r = skinAt(z, an, SP.axis) + off, x = Math.sin(an) * r, y = (SP.axis || 1.3) + Math.cos(an) * r; return { p: [x, y, z], c: colf(u, v), w: bodyW({ x, y, z }) }; });
  const trim = mix(col, C('#fff6df'), 0.72);
  wrap(-0.5, 0.3, 1.72, 0.022, (u, v) => { const X = Math.round(u * 24), Y = Math.round(v * 40), e = Math.min(X, 24 - X, Y, 40 - Y); if (e < 1) return C('#140a12'); if (e < 3) return trim; if (e < 4) return C('#140a12'); const d = Math.abs(((Y + 4) % 8) - 4) + Math.abs(X - 12); return d < 2 ? gold : d < 4 ? C('#140a12') : d < 6 ? trim : (X + Math.abs(((Y + 2) % 8) - 4)) % 5 < 2 ? mul(col, 0.45) : col; }, 24, 40);
  wrap(0.1, 0.17, 3.12, 0.012, () => leatherD, 1, 30); // girth
  b.rough = 0.55;
  b.loft([{ p: [0, 1.66, -0.44], r: [0.16, 0.05] }, { p: [0, 1.7, -0.36], r: [0.2, 0.09] }, { p: [0, 1.62, -0.26], r: [0.2, 0.08] }, { p: [0, 1.56, -0.04], r: [0.2, 0.09] }, { p: [0, 1.6, 0.14], r: [0.19, 0.09] }, { p: [0, 1.66, 0.24], r: [0.12, 0.1] }, { p: [0, 1.62, 0.32], r: [0.06, 0.05] }], { segs: 12, c: leather, w: [['body', 1]] });
  b.loft([{ p: [0, 1.68, 0.2], r: [0.03, 0.03] }, { p: [0, 1.82, 0.25], r: [0.028, 0.028] }, { p: [0, 1.83, 0.255], r: [0.055, 0.05] }, { p: [0, 1.86, 0.26], r: [0.045, 0.045] }], { segs: 7, c: gold, w: [['body', 1]] });
  b.rough = 0.9;
  // bedroll behind the saddle, in the rider's colour
  b.loft([-0.3, -0.29, -0.13, -0.12, -0.09, -0.08, 0.08, 0.09, 0.12, 0.13, 0.29, 0.3].map((x, i) => ({ p: [x, 1.71, -0.56], r: [0.095, 0.095], c: [3, 4, 7, 8].includes(i) ? leatherD : mul(leather, i % 2 ? 1.25 : 1.5) })), { segs: 8, sideRef: [0, 0, 1], w: [['hips', 0.55], ['body', 0.45]] });
  // bridle and reins
  const band = (y, z, rx, ry, c) => b.loft([{ p: [0, y + 0.012, z - 0.014], r: [rx, ry] }, { p: [0, y - 0.012, z + 0.014], r: [rx, ry] }], { segs: 8, c, w: H, cap: false });
  if (isHorse) band(1.9, 1.52, 0.077, 0.096, leatherD); const [my, mz] = SP.mouth || [1.86, 1.56], mb = SP.mouthBone || 'head';
  for (const [s, x] of [['L', 1], ['R', -1]]) b.sheet(8, 1, (u, v) => ({ p: [lerp(0.08, 0.12, u) * x + Math.sin(u * Math.PI) * 0.09 * x, lerp(my, 1.87, u) - Math.sin(u * Math.PI) * 0.16 + v * 0.03, lerp(mz, 0.4, u)], c: leatherD, w: [[mb, 1 - sst(0, 1, u)], ['ah' + s, sst(0, 1, u)]] }));

  // ---- rider ----
  b.rough = 0.88;
  const ink0 = C('#1a1018'), denim = C('#2a2130') || C(['#26344f', '#3b2a1e', '#2b2b33', '#29384a', '#231b2e', '#3a4048', '#40536e', '#4a3a24'][kit]), boot = C('#3b1d10'), glove = ink0, suit = C('#241c2a');
  for (const [s, x] of [['L', 1], ['R', -1]]) {
    b.loft([{ p: [0.07 * x, 1.7, -0.06], r: [0.09, 0.1] }, { p: [0.2 * x, 1.62, 0.07], r: [0.098, 0.1] }, { p: [0.31 * x, 1.47, 0.22], r: [0.08, 0.085] }, { p: [0.355 * x, 1.4, 0.26], r: [0.078, 0.08] }, { p: [0.375 * x, 1.26, 0.2], r: [0.07, 0.074] }, { p: [0.38 * x, 1.18, 0.16], r: [0.066, 0.07] }], { segs: 11, c: denim, w: (q) => { const t = sst(1.52, 1.34, q.y); return [['lu' + s, 1 - t], ['ll' + s, t]]; } });
    const L = [['ll' + s, 1]];
    b.loft([{ p: [0.378 * x, 1.24, 0.19], r: [0.082, 0.088] }, { p: [0.382 * x, 1.1, 0.12], r: [0.066, 0.074] }, { p: [0.385 * x, 0.99, 0.08], r: [0.058, 0.074] }, { p: [0.385 * x, 0.93, 0.08], r: [0.058, 0.085] }], { segs: 11, c: boot, w: L });
    b.loft([{ p: [0.385 * x, 0.95, 0.0], r: [0.05, 0.045] }, { p: [0.387 * x, 0.955, 0.12], r: [0.056, 0.05] }, { p: [0.39 * x, 0.94, 0.25], r: [0.045, 0.034] }, { p: [0.39 * x, 0.945, 0.31], r: [0.014, 0.012] }], { segs: 12, c: boot, w: L });
    b.loft([{ p: [0.385 * x, 0.99, -0.01], r: [0.014, 0.014] }, { p: [0.385 * x, 0.99, -0.09], r: [0.014, 0.014] }, { p: [0.385 * x, 0.99, -0.091], r: [0.045, 0.045] }, { p: [0.385 * x, 0.99, -0.105], r: [0.045, 0.045] }], { segs: 6, c: gold, w: L }); // spur
    b.loft([{ p: [0.387 * x, 0.9, 0.05], r: [0.075, 0.02] }, { p: [0.387 * x, 0.9, 0.17], r: [0.075, 0.02] }], { segs: 6, c: leather, w: L });
    // arms
    b.loft([{ p: [0.16 * x, 2.2, 0], r: [0.06, 0.07] }, { p: [0.23 * x, 2.15, 0.01], r: [0.08, 0.085] }, { p: [0.3 * x, 2.02, 0.06], r: [0.066, 0.068] }, { p: [0.335 * x, 1.93, 0.11], r: [0.062, 0.062] }, { p: [0.25 * x, 1.89, 0.25], r: [0.056, 0.056] }, { p: [0.165 * x, 1.87, 0.36], r: [0.046, 0.046] }], { segs: 11, c: suit, w: (q) => { const t = sst(0.04, 0.17, q.z), a = sst(0.13, 0.24, Math.abs(q.x)); return [['ribs', (1 - a) * (1 - t)], ['au' + s, a * (1 - t)], ['al' + s, t]]; } });
    b.loft([{ p: [0.18 * x, 1.873, 0.33], r: [0.066, 0.066] }, { p: [0.15 * x, 1.865, 0.385], r: [0.06, 0.06] }, { p: [0.12 * x, 1.86, 0.44], r: [0.062, 0.06] }, { p: [0.1 * x, 1.86, 0.48], r: [0.03, 0.03] }], { segs: 12, c: glove, w: [['ah' + s, 1]] });
  }
  const tor = (q) => { const a = sst(1.68, 1.84, q.y), d = sst(1.9, 2.06, q.y); return [['seat', 1 - a], ['spine', a * (1 - d)], ['ribs', d]]; };
  const TOR = [[1.62, -0.05, 0.17, 0.14], [1.74, -0.05, 0.17, 0.13], [1.88, -0.03, 0.17, 0.125], [2.03, 0, 0.2, 0.14], [2.15, 0, 0.2, 0.125], [2.23, 0.01, 0.13, 0.095], [2.32, 0.02, 0.07, 0.07]];
  b.loft(TOR.map(([y, z, w, d]) => ({ p: [0, y, z], r: [w, d], c: suit })), { segs: 14, w: tor });
  b.loft([[1.735, -0.05, 0.18, 0.142], [1.79, -0.05, 0.172, 0.137]].map(([y, z, w, d]) => ({ p: [0, y, z], r: [w, d] })), { segs: 10, c: col, w: tor });
  // mantle: a cowl over the shoulders. The long cloak hangs from it (see Cloak below).
  const RH = [['rhead', 1]], cloth = mul(col, 0.82), fold = mul(col, 0.55), RB = [['ribs', 1]];
  b.sheet(4, 20, (u, v) => { const an = v * TAU, sx = Math.sin(an), cz = Math.cos(an), r = [0.1, 0.2, 0.29, 0.33, 0.35][Math.round(u * 4)], y = [2.34, 2.28, 2.2, 2.08, 1.97 - (Math.round(v * 20) % 2) * 0.06][Math.round(u * 4)]; return { p: [sx * r * 1.02, y, 0.01 + cz * r * 0.72], c: u > 0.9 ? C('#140a12') : Math.round(v * 20) % 4 === 0 ? fold : cloth, w: RB }; });
  // hood: deep, pointed at the back, so all you see inside is the mask
  const HOOD = [[-0.3, 2.6, 0.012, 0.012], [-0.2, 2.6, 0.085, 0.09], [-0.09, 2.555, 0.158, 0.17], [0.04, 2.52, 0.186, 0.205], [0.16, 2.51, 0.18, 0.21], [0.23, 2.515, 0.158, 0.195]];
  b.loft(HOOD.map(([z, y, w, h], q) => ({ p: [0, y, z], r: [w, h], c: q === 5 ? C('#140a12') : q === 0 ? fold : cloth })), { segs: 12, w: RH, cap: false });
  b.loft([{ p: [0, 2.51, 0.06], r: [0.14, 0.16] }, { p: [0, 2.51, 0.17], r: [0.14, 0.165] }], { segs: 12, c: C('#08050a'), w: RH });
  // mask: one of eight, lit from inside. rough > 1.5 tells the shader to glow.
  const glow = C(['#ff4a2a', '#ffd23a', '#3affc0', '#4ab8ff', '#c86aff', '#eafcff', '#ff6ac8', '#b8ff3a'][kit]), plate = C(kit === 5 ? '#e8e2d4' : '#241a28'), zf = 0.235;
  const patch = (pts, c, z = zf, lit = true) => { b.rough = lit ? 2 : 0.6; const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cy = pts.reduce((a, q) => a + q[1], 0) / pts.length, id = [b.v(cx, cy, z + 0.012, c, RH), ...pts.map(([x, y]) => b.v(x, y, z - Math.abs(x) * 0.28, c, RH))]; for (let k = 0; k < pts.length; k++) b.ix.push(id[0], id[1 + k], id[1 + ((k + 1) % pts.length)]); b.rough = 0.88; };
  const both = (pts, c, z, lit) => { patch(pts, c, z, lit); patch(pts.map(([x, y]) => [-x, y]).reverse(), c, z, lit); };
  patch([[-0.11, 2.62], [0.11, 2.62], [0.13, 2.52], [0.09, 2.41], [0, 2.35], [-0.09, 2.41], [-0.13, 2.52]], plate, 0.222, false);
  [() => patch([[-0.12, 2.555], [0.12, 2.555], [0.12, 2.51], [-0.12, 2.51]], glow), // slit visor
    () => { both([[0.025, 2.5], [0.1, 2.56], [0.11, 2.52], [0.04, 2.475]], glow); for (const x of [-0.05, -0.017, 0.017, 0.05]) patch([[x - 0.01, 2.43], [x + 0.01, 2.43], [x, 2.39]], glow); }, // grinning devil
    () => patch(Array.from({ length: 8 }, (_, k) => [Math.cos(k * 0.785) * 0.058, 2.52 + Math.sin(k * 0.785) * 0.058]), glow), // one eye
    () => { both([[0.03, 2.57], [0.06, 2.57], [0.06, 2.42], [0.03, 2.42]], glow); }, // two bars
    () => { for (const sg of [1, -1]) both([[0.03, 2.52 + sg * 0.035], [0.05, 2.52 + sg * 0.045], [0.1, 2.52 - sg * 0.035], [0.08, 2.52 - sg * 0.045]], glow); }, // crosses for eyes
    () => { both([[0.025, 2.545], [0.09, 2.56], [0.095, 2.5], [0.04, 2.485]], C('#ff3a2a')); patch([[-0.014, 2.46], [0.014, 2.46], [0, 2.485]], C('#160a12'), zf, false); }, // bone
    () => { patch([[-0.1, 2.57], [0, 2.5], [0.1, 2.57], [0.1, 2.53], [0, 2.455], [-0.1, 2.53]], glow); }, // chevron
    () => { for (const [x, y] of [[-0.07, 2.55], [0.07, 2.55], [0, 2.5], [-0.045, 2.44], [0.045, 2.44]]) patch([[x - 0.022, y], [x, y + 0.022], [x + 0.022, y], [x, y - 0.022]], glow); }][kit](); // spider
  // something on top, so the outlines differ from behind
  const horn = (pts, r, c) => b.loft(pts.map((q, k) => ({ p: q, r: [r * (1 - k / (pts.length - 0.7)), r * (1 - k / (pts.length - 0.7))] })), { segs: 6, c, w: RH }), bone = C('#f0dfb8'), ink = C('#160a12');
  if (kit === 0 || kit === 3 || kit === 6) { // flat gaucho brim over the hood
    b.sheet(2, 18, (u, v) => { const an = v * TAU, sx = Math.sin(an), cz = Math.cos(an); return { p: [sx * lerp(0.15, 0.43, u), 2.655 + u * u * Math.abs(sx) ** 1.6 * 0.09, 0.02 + cz * lerp(0.16, 0.44, u)], c: u > 0.9 ? mul(col, 1.1) : ink, w: RH }; });
    b.loft([[2.65, 0.16, 0.17], [2.7, 0.155, 0.165], [2.71, 0.15, 0.16], [2.82, 0.125, 0.14], [2.83, 0.05, 0.06]].map(([y, w, d], k) => ({ p: [0, y, 0.02], r: [w, d], c: k < 2 ? col : ink })), { segs: 12, w: RH });
  } else if (kit === 1) for (const x of [1, -1]) horn([[0.12 * x, 2.62, 0.08], [0.26 * x, 2.72, 0.1], [0.32 * x, 2.88, 0.14], [0.28 * x, 3.0, 0.2]], 0.05, bone);
  else if (kit === 2) { b.rough = 2; horn([[0, 2.68, -0.02], [0, 2.84, -0.06], [0, 3.02, -0.14]], 0.022, glow); b.rough = 0.88; } else if (kit === 4) for (const x of [1, -1]) horn([[0.1 * x, 2.64, 0], [0.15 * x, 2.86, -0.06], [0.17 * x, 3.06, -0.16]], 0.055, ink);
  else if (kit === 5) for (const x of [1, 0, -1]) horn([[0.09 * x, 2.68, 0.06], [0.12 * x, 2.86, 0.02]], 0.035, bone);
  else for (let k = 0; k < 5; k++) horn([[0, 2.7 - k * 0.035, 0.12 - k * 0.09], [0, 2.86 - k * 0.05, 0.04 - k * 0.12]], 0.035, glow);
  const g = b.build(); cache.set(look, g); return g;
}

// ---------- motion ----------
const LEGS = [['fuL', 'fkL', 'ffL'], ['fuR', 'fkR', 'ffR'], ['huL', 'hsL', 'hkL', 'hfL'], ['huR', 'hsR', 'hkR', 'hfR']].map((l) => l.map((n) => B[n]));
const GALLOP = [0.42, 0.56, 0, 0.12], TROT = [0.5, 0, 0, 0.5]; // hoof-strike times: fore L, fore R, hind L, hind R
const tmp = [0, 0, 0, 0], tmp2 = [0, 0, 0, 0], wmat = new THREE.Matrix4();
const starA = new THREE.Color(), BLACK = new THREE.Color(0, 0, 0);

function perVertexRoughness(sh) {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float rough; varying float vRough; varying vec3 vBP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRough = rough; vBP = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRough; varying vec3 vBP; float bh(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float bn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z); }').replace('#include <color_fragment>', '#include <color_fragment>\nif (vRough < 1.5) { float st=bn(vBP*vec3(34.0,58.0,13.0))*0.6+bn(vBP*vec3(80.0,120.0,34.0))*0.4, bl=bn(vBP*6.5); diffuseColor.rgb*=0.62+0.62*floor(st*5.0+0.4)/5.0+0.22*(bl-0.4); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.3,0.13,0.07),smoothstep(0.75,0.1,vBP.y)*0.45*step(0.42,bn(vBP*vec3(22.0,14.0,22.0)))); }').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vRough;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vRough > 1.5) totalEmissiveRadiance += vColor.rgb * 1.6;');
}

// ---------- the cloak: real cloth, a small grid of points tugged about by speed, turns, jumps and falls ----------
const CW = 8, CH = 11, STEP = 0.185;
// Eight blankets, painted once each: a loud design in the rider's colour, inked outlines, then years of dust, drips and scuffs over the top.
const cloths = new Map();
function clothTexture(look) {
  if (cloths.has(look)) return cloths.get(look); const W = 384, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), R = RIDERS[look], kit = R.kit, col = R.color, hx = (c) => `#${c.getHexString()}`, dk = hx(mul(C(col), 0.42)), md = hx(mul(C(col), 0.72)), INK = '#140a12', BONE = '#f6e6be', POP = ['#ffd23a', '#d3201c', '#ff7a1a', '#ffd23a', '#3affc0', '#d3201c', '#7a2bd0', '#ff5a2a'][kit];
  let sd = 31 + look * 97; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), poly = (pts, f, lw = 7) => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.fillStyle = f; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.lineJoin = 'miter'; g.stroke(); } };
  const zig = (y, h, n, f, th = 26) => { const a = [], b = []; for (let i = 0; i <= n * 2; i++) { const x = (i / (n * 2)) * W, v = y + (i % 2 ? -h : h) / 2; a.push([x, v]); b.unshift([x, v + th]); } poly([...a, ...b], f, 6); }, band = (y, h, f) => { g.fillStyle = INK; g.fillRect(0, y - 4, W, h + 8); g.fillStyle = f; g.fillRect(0, y, W, h); }, dia = (x, y, w, h, f, lw) => poly([[x, y - h], [x + w, y], [x, y + h], [x - w, y]], f, lw), disc = (x, y, q, f, lw = 7) => { g.beginPath(); g.arc(x, y, q, 0, 7); g.fillStyle = f; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); } };
  g.fillStyle = col; g.fillRect(0, 0, W, H);
  [() => { for (let k = 5; k >= 0; k--) { const q = []; for (let i = 0; i <= 8; i++) q.push([(i / 8) * W, H - 40 - k * 56 - (i % 2 ? 78 : 0) - (i % 4 === 1 ? 26 : 0)]); poly([[0, H], ...q, [W, H]], [BONE, POP, '#ff7a1a', col, dk, INK][k], 7); } }, // fire climbing from the hem
    () => { for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283, b = ((i + 0.5) / 22) * 6.283; poly([[W / 2, 200], [W / 2 + Math.cos(a) * 520, 200 + Math.sin(a) * 520], [W / 2 + Math.cos(b) * 520, 200 + Math.sin(b) * 520]], i % 2 ? POP : BONE, 5); } disc(W / 2, 200, 82, POP); disc(W / 2, 200, 52, BONE); disc(W / 2, 200, 22, INK); band(420, 26, POP); }, // rising sun
    () => { [[0, 40, dk], [44, 18, BONE], [96, 34, POP], [140, 12, INK], [250, 60, dk], [264, 32, BONE], [340, 20, POP], [392, 40, dk]].forEach(([y, h, f]) => band(y, h, f)); for (let i = 0; i < 6; i++) dia(32 + i * 64, 210, 26, 24, i % 2 ? BONE : POP, 6); zig(446, 26, 7, BONE, 18); }, // serape
    () => { for (const [w, h, f] of [[185, 230, dk], [145, 180, BONE], [108, 134, col], [70, 86, POP], [30, 38, INK]]) dia(W / 2, 230, w, h, f, 7); for (const x of [0, W]) for (const y of [40, 230, 420]) { dia(x, y, 62, 76, BONE, 7); dia(x, y, 30, 38, INK, 0); } band(462, 14, POP); }, // stacked diamonds
    () => { g.fillStyle = dk; g.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, s = 9 + r() * 25; poly(Array.from({ length: 10 }, (_, k) => { const a = k * 0.6283 - 1.57, q = k % 2 ? s * 0.42 : s; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), i % 3 ? BONE : POP, 4); } g.save(); disc(W / 2, 220, 104, col, 9); disc(W / 2 + 42, 196, 88, dk, 8); g.restore(); band(452, 20, col); }, // night sky
    () => { g.fillStyle = '#1d1420'; g.fillRect(0, 0, W, H); poly([[W / 2 - 17, 20], [W / 2 + 17, 20], [W / 2 + 12, 452], [W / 2 - 12, 452]], BONE, 0); for (let i = 0; i < 7; i++) { const y = 58 + i * 50, l = 158 - Math.abs(i - 2) * 17; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W / 2, y); g.quadraticCurveTo(W / 2 + s * l * 1.15, y - 26, W / 2 + s * l, y + 54); g.lineWidth = 21; g.lineCap = 'round'; g.strokeStyle = BONE; g.stroke(); } } band(462, 16, POP); }, // ribs
    () => { for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) { const X = x * 128 + (y % 2) * 64 - 16, Y = y * 108 + 44; for (let k = 0; k < 5; k++) disc(X + Math.cos(k * 1.2566) * 24, Y + Math.sin(k * 1.2566) * 24, 21, (x + y) % 2 ? BONE : POP, 6); disc(X, Y, 17, INK, 0); disc(X, Y, 8, col, 0); } band(470, 14, BONE); }, // big blooms
    () => { for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) { const X = x * 64, Y = y * 64; if ((x + y) % 2) { g.fillStyle = INK; g.fillRect(X, Y, 64, 64); } else dia(X + 32, Y + 32, 20, 20, x % 2 ? POP : BONE, 0); } for (const y of [180, 330]) zig(y, 52, 4, BONE, 30); }][kit](); // hazard checks
  for (const x of [0, W - 16]) { g.fillStyle = INK; g.fillRect(x, 0, 16, H); g.fillStyle = POP; for (let y = 6; y < H; y += 30) g.fillRect(x + 4, y, 8, 15); } // stitched edges
  g.globalAlpha = 0.16; g.fillStyle = INK; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.4); for (let x = 0; x < W; x += 5) g.fillRect(x, 0, 1.4, H); // weave
  for (let i = 0; i < 900; i++) { const dkk = r() < 0.6; g.globalAlpha = 0.12 + r() * 0.3; g.fillStyle = dkk ? INK : BONE; const s = r() * r() * 9; g.fillRect(r() * W, r() * H, 1 + s, 1 + s * r()); } for (let i = 0; i < 46; i++) { g.globalAlpha = 0.3; g.strokeStyle = r() < 0.5 ? INK : md; g.lineWidth = 1 + r() * 4; const x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 20, y + 20 + r() * 100); g.stroke(); }
  const q = g.createLinearGradient(0, H * 0.7, 0, H); q.addColorStop(0, 'rgb(40 16 20/0)'); q.addColorStop(1, 'rgb(40 16 20/.6)'); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(0, 0, W, H); // trail dust
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; cloths.set(look, t); return t;
}
class Cloak {
  constructor(look) {
    const R = RIDERS[look], n = CW * CH, c = []; this.p = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.t = 0; this.fresh = true;
    const uv = []; for (let r = 0; r < CH; r++) for (let k = 0; k < CW; k++) { const q = 0.8 + (k % 2) * 0.28; c.push(q, q, q); uv.push(k / (CW - 1), 1 - r / (CH - 1)); } // light and dark folds
    const ix = []; for (let r = 0; r < CH - 1; r++) for (let k = 0; k < CW - 1; k++) { const a = r * CW + k; ix.push(a, a + CW, a + 1, a + 1, a + CW, a + CW + 1); }
    const g = this.g = new THREE.BufferGeometry(); this.attr = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.attr); this.nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.nor.setUsage(THREE.DynamicDrawUsage); g.setAttribute('normal', this.nor); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: clothTexture(look), roughness: 0.95, side: THREE.DoubleSide, transparent: true, forceSinglePass: true }); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    this.rest = Array.from({ length: CH }, (_, r) => Array.from({ length: CW }, (_, k) => STEP * (r === CH - 1 ? (k % 2 ? 1.35 : 0.7) : 1))); // ragged hem
  }
  // top row pinned to the shoulders; everything is in the horse's own space, so wind is simply how fast we're going
  step(dt, pin, sp, turn, vy, lift, drag, far = false) { // far: too small on screen to tell, so half the work
    const p = this.p, o = this.o, n = CW * CH, jump = this.fresh || Math.hypot(pin[0].x - p[0], pin[0].y - p[1], pin[0].z - p[2]) > 1.6; this.fresh = false; this.t += dt; const t = this.t;
    if (jump) for (let r = 0; r < CH; r++) for (let k = 0; k < CW; k++) { const i = (r * CW + k) * 3; p[i] = o[i] = pin[k].x * (1 + r * 0.04); p[i + 1] = o[i + 1] = pin[k].y - r * STEP * 0.6; p[i + 2] = o[i + 2] = pin[k].z - r * STEP * 0.75; }
    const sub = far ? 1 : Math.max(1, Math.min(4, Math.ceil(dt / 0.012))), tight = far ? 2 : 4, h = Math.min(dt, 0.05) / sub, h2 = h * h, wind = Math.min(sp, 60);
    for (let q = 0; q < sub; q++) {
      for (let r = 1; r < CH; r++) for (let k = 0; k < CW; k++) {
        const i = (r * CW + k) * 3, f = r / CH, gust = Math.sin(t * 13 - r * 0.95 + k * 0.5) * 0.6 + Math.sin(t * 7.7 - r * 0.6 - k * 0.9) * 0.5;
        const ax = turn * wind * 0.5 * f + gust * wind * 0.22 + (k - 3.5) * wind * 0.045, ay = -13 + wind * (0.27 + gust * 0.3) - vy * 1.6, az = -wind * 0.8;
        const vx = p[i] - o[i], vyy = p[i + 1] - o[i + 1], vz = p[i + 2] - o[i + 2]; o[i] = p[i]; o[i + 1] = p[i + 1]; o[i + 2] = p[i + 2]; // written out by hand: this runs thousands of times a frame
        p[i] += clamp(vx * 0.965, -0.16, 0.16) + ax * h2; p[i + 1] += clamp(vyy * 0.965, -0.16, 0.16) + ay * h2; p[i + 2] += clamp(vz * 0.965, -0.16, 0.16) + az * h2;
      }
      for (let it = 0; it < tight; it++) {
        for (let k = 0; k < CW; k++) { p[k * 3] = pin[k].x; p[k * 3 + 1] = pin[k].y; p[k * 3 + 2] = pin[k].z; }
        for (let r = 0; r < CH; r++) for (let k = 0; k < CW; k++) { const i = r * CW + k; if (r) this.link(i - CW, i, this.rest[r][k], r === 1); if (k) this.link(i - 1, i, 0.075 + r * 0.013, r === 0); }
        for (let i = CW; i < n; i++) { const j = i * 3; if (p[j + 1] < 0.06) p[j + 1] = 0.06; // ground, then the horse's back and rump
          if (!drag) { const z = clamp(p[j + 2], -0.85, 0.3), dx = p[j], dy = p[j + 1] - (1.3 + lift), dz = p[j + 2] - z, L = Math.sqrt(dx * dx + dy * dy + dz * dz); if (L < 0.46 && L > 1e-4) { const m = 0.46 / L; p[j] = dx * m; p[j + 1] = 1.3 + lift + dy * m; p[j + 2] = z + dz * m; } } }
      }
    }
    this.attr.array.set(p); this.attr.needsUpdate = true; this.shade();
  }
  // Normals straight off the grid: each point looks along its neighbours. Far cheaper than working through every triangle.
  shade() {
    const p = this.p, na = this.nor, N = na.array;
    for (let r = 0; r < CH; r++) for (let k = 0; k < CW; k++) {
      const i = (r * CW + k) * 3, l = (r * CW + Math.max(0, k - 1)) * 3, q = (r * CW + Math.min(CW - 1, k + 1)) * 3, u = (Math.max(0, r - 1) * CW + k) * 3, d = (Math.min(CH - 1, r + 1) * CW + k) * 3;
      const ax = p[d] - p[u], ay = p[d + 1] - p[u + 1], az = p[d + 2] - p[u + 2], bx = p[q] - p[l], by = p[q + 1] - p[l + 1], bz = p[q + 2] - p[l + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, L = Math.sqrt(x * x + y * y + z * z) || 1; N[i] = x / L; N[i + 1] = y / L; N[i + 2] = z / L;
    }
    na.needsUpdate = true;
  }
  link(a, b, len, pinned) { const p = this.p; a *= 3; b *= 3; const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], L = Math.sqrt(x * x + y * y + z * z) || 1e-4, m = (L - len) / L * (pinned ? 1 : 0.5); if (!pinned) { p[a] += x * m; p[a + 1] += y * m; p[a + 2] += z * m; } p[b] -= x * m; p[b + 1] -= y * m; p[b + 2] -= z * m; }
}

export function createHorse(look = 0) {
  look = ((look % RIDERS.length) + RIDERS.length) % RIDERS.length; const MV = MOUNTS[RIDERS[look].mount].move;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide }); mat.onBeforeCompile = perVertexRoughness;
  const mesh = new THREE.SkinnedMesh(buildGeometry(look), mat); mesh.castShadow = mesh.receiveShadow = true; mesh.scale.setScalar(SCALE);
  const bones = BONES.map(([n]) => { const b = new THREE.Bone(); b.name = n; b.rotation.order = 'YXZ'; return b; }), rest = [];
  BONES.forEach(([, par, x, y, z], i) => { const p = par ? BONES[B[par]] : null; rest.push([x - (p ? p[2] : 0), y - (p ? p[3] : 0), z - (p ? p[4] : 0)]); bones[i].position.set(...rest[i]); if (p) bones[B[par]].add(bones[i]); });
  mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.3, 0), 3.2); mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-2.5, -1, -3), new THREE.Vector3(2.5, 4.4, 3));
  const group = new THREE.Group(); group.add(mesh); const cloak = new Cloak(look); mesh.add(cloak.mesh);
  const pins = Array.from({ length: CW }, () => new THREE.Vector3()), M = new THREE.Matrix4(), Mi = new THREE.Matrix4(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
  // lasso loop spun overhead
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.028, 5, 22), new THREE.MeshStandardMaterial({ color: '#e2b872', roughness: 0.9, emissive: '#5a3a12' })); loop.rotation.x = Math.PI / 2; loop.visible = false; group.add(loop);
  const arm = createArm(look), grip = new THREE.Vector3(); group.add(arm.group, arm.smear);
  const trail = new THREE.Group(); trail.position.set(0, 0.75, -2.35); group.add(trail); let trailId = null;
  // What the rider is holding (guns), and the rockets strapped on by the Rocket Saddle. Made the first time they're needed.
  const guns = {}; let gun = null, pods = null; const hold = (id) => { if (!guns[id]) { const o = id === 'gatling' ? createGatling() : { group: createItemModel(id) }; o.group = o.group.group || o.group; group.add(o.group); guns[id] = o; } for (const k in guns) guns[k].group.visible = k === id; return (gun = guns[id]); };

  const P = new Float32Array(NB * 3); // euler per bone for this frame
  const set = (b, x, y, z, w = 1) => { const k = (typeof b === 'string' ? B[b] : b) * 3; P[k] += (x - P[k]) * w; P[k + 1] += (y - P[k + 1]) * w; P[k + 2] += (z - P[k + 2]) * w; };
  const add = (b, x, y = 0, z = 0) => { const k = (typeof b === 'string' ? B[b] : b) * 3; P[k] += x; P[k + 1] += y; P[k + 2] += z; };
  const keep = [1, 1, 1, 1], leg = (i, w, z, ...a) => { const L = LEGS[i]; keep[i] *= 1 - w; for (let k = 0; k < L.length; k++) set(L[k], a[k] || 0, 0, k ? 0 : z, w); };

  const pose = createPose();
  const m = { ph: Math.random(), lead: 1, want: 1, air: 0, slide: 0, side: 1, spin: 0, stumb: 0, trick: 0, trickT: 0, boost: 0, rear: 0, win: 0, lasso: 0, roped: 0, lean: 0, idle: 1, star: 0, land: 0, wasAir: 0, tx: 0, tz: 0, t: Math.random() * 10, spd: 0, yaw: 0, lean2: 0, ear: 0, skid: 0 };
  const hooves = [0, 1, 2, 3].map(() => new THREE.Vector3()), hand = new THREE.Vector3();

  const stunts = createStunts(bones, B, rest);
  const api = {
    stunt(i, secs) { m.told = 3; stunts.start(i, secs); }, // 3 = frames to ignore the trick counter for, so one trick isn't started twice
    group, mesh, hooves, hand, strikes: 0, material: mat, look,
    setTrailItem(id) { if (typeof id === 'number') id = ITEMS[id]?.id || null; if (id === trailId) return; trailId = id; trail.clear(); if (id) { const it = createItemModel(id === 'carrots' ? 'carrot' : id); it.scale.setScalar(1.15); trail.add(it); } },
    act(kind, face) { m.act = { kind, f: face, t: 0 }; }, // 'sixshooter' | 'shotgun' aim and fire, 'toss' throws; face -1 = backwards
    animate(s, dt) {
      m.last = s; dt = Math.min(dt, 0.1); m.t += dt; const t = m.t, sp = s.speed || 0, steer = s.steer || 0;
      const accel = dt > 0 ? (sp - m.spd) / dt : 0; m.spd = sp; m.surge = damp(m.surge || 0, clamp(accel * 0.012, -0.25, 0.3), 6, dt);
      const inAir = (s.air || 0) > 0.03 && !(s.spinT > 0), sliding = !!s.drift && !inAir && !(s.spinT > 0);
      if (sliding) m.side = Math.sign(s.drift);
      m.air = damp(m.air, inAir ? 1 : 0, inAir ? 18 : 14, dt); m.slide = damp(m.slide, sliding ? 1 : 0, sliding ? 13 : 9, dt); m.stumb = damp(m.stumb, s.stumbT > 0 ? 1 : 0, 16, dt);
      m.boost = damp(m.boost, s.boost || s.starT > 0 ? 1 : 0, s.boost ? 12 : 4, dt); m.win = damp(m.win, s.finished ? 1 : 0, 3, dt); m.lasso = damp(m.lasso, s.lasso ? 1 : 0, 12, dt); m.roped = damp(m.roped, s.roped ? 1 : 0, 10, dt);
      m.lean = damp(m.lean, steer, 10, dt); if (m.wasAir > 0.3 && !inAir) m.land = 1; m.wasAir = inAir ? s.air : 0; m.land = Math.max(0, m.land - dt * 3.4);
      const spinK = s.spinT > 0 ? s.spinK || 1 : 0; m.rear = damp(m.rear, spinK === 3 ? 1 : 0, 9, dt); m.spin = damp(m.spin, spinK === 1 || spinK === 2 ? 1 : 0, 14, dt);
      if (s.trick && inAir) { m.trickT += dt; } else if (!inAir) m.trickT = 0; m.trick = damp(m.trick, s.trick && inAir ? 1 : 0, 14, dt);
      P.fill(0);

      // --- base gait: legs, spine, neck and tail all come from gait.js ---
      const wG = sst(7, 14, sp), wT = sst(0.6, 3, sp) * (1 - wG), wI = 1 - wG - wT, was = m.ph;
      if (dt > 0) ({ lead: m.lead, want: m.want } = chooseLead(m.lead, m.want, steer, dt));
      const ph = (m.ph = advance(m.ph, sp, dt * (1 - m.air * 0.6) * (MV?.cadence || 1))), c = (o) => Math.cos(TAU * (ph - o)); gait(ph, sp, { lead: m.lead, prev: was, out: pose }); keep.fill(1);
      for (let i = 0; i < 4; i++) { const L = LEGS[i], g = pose.legs[i]; for (let k = 0; k < L.length; k++) P[L[k] * 3] = g.a[k]; P[L[0] * 3 + 2] = g.z; }
      api.strikes = m.air < 0.5 && m.spin < 0.5 && m.rear < 0.5 ? pose.strike : 0;
      let y = pose.body.lift, pitch = pose.body.pitch, roll = pose.body.roll, yaw = pose.body.yaw, z = pose.body.surge;
      add('hips', pose.hips.x, pose.hips.y, pose.hips.z); add('chest', pose.chest.x, pose.chest.y, pose.chest.z);
      add('neck1', pose.neck[0] + wG * 0.3 + m.boost * 0.1 - m.surge * 0.2 + 0.03 * Math.sin(t * 1.3) * wI); add('neck2', pose.neck[1] + wG * 0.16 + m.boost * 0.06); add('head', pose.head - wG * 0.4 - m.boost * 0.12 + wI * 0.05 * Math.sin(t * 0.9));
      add('neck2', 0, wI * Math.sin(t * 0.6) * 0.16 - steer * 0.12 * (1 - m.slide)); add('head', 0, -steer * 0.14);
      // hair in the wind
      const wind = clamp(sp / 36, 0, 1.5), fl = Math.sin(t * 17), fl2 = Math.sin(t * 21 + 1.3);
      add('mane1', wind * 0.75 + fl * 0.13 * wind, 0, fl2 * 0.1 * wind); add('mane2', wind * 0.85 + fl2 * 0.17 * wind, 0, fl * 0.12 * wind);
      for (let k = 0; k < 3; k++) add(B.tail1 + k, pose.tail[k] * [0.75, 0.4, 0.3][k] + Math.sin(t * 13 - k * 0.9) * 0.05 * wind, pose.tailSide[k] * 1.5 + Math.sin(t * 6.3 - k * 0.8) * 0.13 * wind - m.lean * 0.1 + wI * Math.sin(t * 1.7 - k * 0.6) * 0.16);
      for (const [q, l] of [['tail4', 1], ['tail5', 2]]) add(q, wind * 0.04 + 0.13 * Math.sin(TAU * ph - 1.2 - l * 0.8) * wG + Math.sin(t * 13 - 2.7 - l) * 0.08 * wind, Math.sin(t * 7.3 - 2 - l) * 0.17 * wind + wI * Math.sin(t * 1.7 - 2 - l * 0.6) * 0.15);
      // stand: rest a hind leg, breathe
      if (wI > 0.01) { set('huL', -0.12, 0, 0, wI); set('hsL', 0.32, 0, 0, wI); set('hkL', -0.28, 0, 0, wI); set('hfL', 0.45, 0, 0, wI); y += Math.sin(t * 2) * 0.006 * wI; }

      // --- each mount carries itself differently: a deer bounds, a moose lollops, a bull charges head down, a wolf lopes low ---
      if (MV) { const up = 1 - m.air, S1 = Math.sin(TAU * ph + 0.6), S2 = Math.sin(TAU * ph - 0.9), run = wG * up; y += (MV.bound || 0) * run * Math.max(0, S1); pitch += (MV.rock || 0) * run * S2 - (MV.leap || 0) * m.air; roll += (MV.waddle || 0) * (wG + wT) * up * Math.sin(TAU * ph * 0.5);
        add('neck1', (MV.neck || 0) * (1 - 0.35 * m.air) + (MV.nod || 0) * S2 * (wG + wT * 0.6)); add('neck2', MV.neck2 || 0); add('head', (MV.head || 0) - (MV.nod || 0) * 0.6 * S2 * wG);
        if (wI > 0.01) { add('neck1', Math.max(0, Math.sin(t * 0.7)) * 0.16 * wI, Math.sin(t * 0.9) * 0.22 * wI); add('head', 0, Math.sin(t * 1.1 + 1) * 0.16 * wI); }
        if (MV.paw && wI > 0.01) { const p = Math.max(0, Math.sin(t * 1.1)), k = Math.sin(t * 7) * p; leg(1, wI * sst(0, 0.3, p), -0.05, -0.35 + k * 0.45, 0.75 - k * 0.3, 0.35); add('neck1', 0.2 * p * wI); } } // pawing the dirt
      // --- rider base ---
      const crouch = wG * lerp(0.3, 0.4, sst(20, 42, sp)) + m.boost * 0.14;
      let ry = wG * 0.17 + pose.rider.lift; // standing in the stirrups, hat well clear of the horse
      add('seat', wG * 0.08 + pose.rider.pitch, 0, pose.rider.roll); add('spine', crouch * 0.75 - m.surge * 0.4); add('ribs', crouch * 0.4); add('rhead', -crouch * 1.05);
      for (const [q, x] of [['L', 1], ['R', -1]]) { add('au' + q, -0.12 * wG + pose.rider.arms, 0, x * 0.16 * wG); add('al' + q, 0.12 * wG + pose.rider.elbows, x * 0.1 * wG); add('lu' + q, -wG * 0.04); add('ll' + q, wG * 0.22, 0, x * 0.05); }
      add('scarf', wind * 0.75 + fl * 0.18 * wind, fl2 * 0.2 * wind, 0); add('scarf2', fl2 * 0.35 * wind + 0.1, fl * 0.3 * wind, 0);

      // --- steering lean ---
      roll += m.lean * 0.3 * wG * (1 - m.slide); add('spine', 0, -m.lean * 0.1, m.lean * 0.26 * (1 - m.slide)); add('ribs', 0, 0, m.lean * 0.12 * (1 - m.slide)); add('rhead', 0, -m.lean * 0.3, -m.lean * 0.22); add('seat', 0, 0, -m.lean * 0.04);
      add(m.lean > 0 ? 'luR' : 'luL', 0, 0, -m.lean * 0.3 * wG); // inside knee drops into the bend
      // --- heels in: arms and reins snap forward, legs flare out and clap back ---
      if ((s.hopT || 0) > (m.hopWas || 0) + 0.1) m.whip = 1; m.hopWas = s.hopT || 0; m.whip = Math.max(0, (m.whip || 0) - dt * 2.6);
      if (m.whip > 0) { const u = 1 - m.whip, out = Math.sin(clamp(u / 0.4, 0, 1) * Math.PI), w = Math.sin(u * Math.PI); for (const [q, x] of [['L', 1], ['R', -1]]) { add('lu' + q, -0.25 * out, 0, x * 0.75 * out); add('ll' + q, 0.5 * out, 0, 0); } set('auR', -1.3, 0, -1.5, out); add('auL', -0.6 * w); add('spine', 0.35 * w); ry += 0.14 * out; pitch -= 0.1 * out; add('neck1', 0.2 * w); }
      // --- side kick: everybody has their own, see arms.js. Ruby's is the plain one: lean away, boot straight out ---
      { let ext = 0; const u = (0.8 - (s.jabT || 0)) / SPAN, d = s.jabS > 0 ? 'R' : 'L', x = s.jabS > 0 ? -1 : 1; m.jab = s.jabT > 0 && u < 1 ? u : -1; m.jabX = x;
        if (m.jab >= 0 && arm.kind !== 'boot') { ry += arm.pose(u, x, set, add); roll += x * 0.07 * sst(0, 0.08, u) * (1 - sst(0.3, 0.9, u)); } else if (m.jab >= 0) { // knee to the chest, a snap straight out that overshoots, then a long follow-through
          const cock = sst(-0.02, 0.08, u) * (1 - sst(HIT_AT * 0.5, HIT_AT, u)), out = sst(HIT_AT * 0.5, HIT_AT, u) * (1 - sst(0.6, 1, u)), w = Math.max(cock, out), over = 1 + 0.22 * Math.sin(clamp((u - HIT_AT) / 0.3, 0, 1) * Math.PI); ext = out;
          set('lu' + d, lerp(-1.5, -0.35, out), 0, x * lerp(0.35, 1.5 * over, out), w); set('ll' + d, lerp(1.5, -0.62, out), 0, 0, w); add('seat', 0, x * 0.3 * out, -x * 0.5 * out); add('spine', 0.1 * out, -x * 0.35 * out, -x * 0.62 * out); set('rhead', 0, x * 0.5, x * 0.35, out); const o = d === 'R' ? 'L' : 'R'; set('au' + o, -0.7, 0, -x * 2.1, out); set('al' + o, -0.3, 0, 0, out); ry += 0.16 * out; roll += x * 0.12 * out; }
        for (const q of ['L', 'R']) { const k = q === d ? 1 + ext * 0.75 : 1, f = q === d ? 1 + ext * 0.5 : 1; bones[B['lu' + q]].scale.set(1 + (f - 1) * 0.4, k, 1 + (f - 1) * 0.4); bones[B['ll' + q]].scale.setScalar(f); } }

      // --- slide: haunches dropped, legs braced across the turn, hooves chattering ---
      if (m.slide > 0.01) {
        const w = m.slide, d = m.side, lv = s.level || 0, j = Math.sin(t * 38) * 0.07, j2 = Math.sin(t * 33 + 2) * 0.07, tight = clamp(steer * d, -1, 1), scr = Math.sin(TAU * ph * 1.0), z1 = d * 0.42; // d=+1 (right): feet swing to the left
        const S = 0.85 * w; // a little of the gallop still shows, so it never freezes
        const out = d > 0 ? [0, 1] : [1, 0], [fo, fi] = out;
        leg(fo, S, z1 + 0.12 * d, -0.62 + j, 0.05, -0.2); leg(fi, S, z1 * 0.55, -0.2 + scr * 0.42, 0.55 - scr * 0.5, 0.35);
        leg(fo + 2, S, z1 + 0.08 * d, -0.86 + j2, 0.55, -0.3, -0.25); leg(fi + 2, S, z1 * 0.8, -0.55 - scr * 0.25, 0.75 + scr * 0.2, -0.55, 0);
        roll += w * d * (0.4 + 0.1 * tight + lv * 0.02); yaw -= w * d * (0.3 + 0.1 * tight); pitch = lerp(pitch, -0.13, w * 0.8) ; y = lerp(y, -0.13, w) + Math.abs(j) * 0.15 * w;
        set('hips', -0.2, d * 0.12, 0, w); set('chest', 0.05, -d * 0.12, 0, w); set('neck1', 0.02 + scr * 0.05, -d * 0.24, -d * 0.12, w); set('neck2', -0.02, -d * 0.26, 0, w); set('head', 0.05, -d * 0.16, -d * 0.2, w); add('jaw', 0.2 * w);
        add('tail1', 0, d * 0.75 * w); add('tail2', 0, d * 0.5 * w);
        // rider hangs off the inside, outside arm thrown high like a bronc rider
        set('seat', 0, 0, d * 0.12, w); set('spine', 0.16, -d * 0.12, d * 0.3, w); set('ribs', 0.14, -d * 0.18, d * 0.2, w); set('rhead', 0.02, -d * 0.22, -d * 0.42, w);
        const o = d > 0 ? 'L' : 'R', n = d > 0 ? 'R' : 'L', wave = Math.sin(t * 9) * 0.2; set('au' + o, -0.5 + wave * 0.5, 0, d * 1.75 + wave, w); set('al' + o, -0.7, 0, d * 0.5, w); set('au' + n, -0.35, 0, 0, w); add('lu' + n, 0, 0, -d * 0.12 * w); add('lu' + o, 0, 0, d * 0.14 * w); ry = lerp(ry, 0.03, w);
        api.strikes = 0; m.skid += dt * 14; if (m.skid >= 1) { m.skid %= 1; api.strikes = 15; }
      }

      // --- airborne: stretch on take-off, tuck at the top, reach for the ground ---
      if (m.air > 0.01) {
        const w = m.air, a = s.air || 0.3, tk = sst(0.06, 0.26, a) * (1 - 0.65 * sst(0.55, 0.95, a));
        for (const i of [0, 1]) leg(i, w, 0, lerp(-0.7, -1.3, tk), lerp(0.5, 1.95, tk) - i * 0.18, lerp(0.2, 1.2, tk));
        for (const i of [2, 3]) leg(i, w, 0, lerp(0.75, 0.2, tk) + (i - 2) * 0.12, lerp(0, 0.95, tk), lerp(0.25, -0.4, tk), 0.8);
        pitch = lerp(pitch, lerp(-0.3, 0.16, sst(0.1, 0.85, a)), w); y = lerp(y, 0.03, w); set('hips', 0.06, 0, 0, w * 0.8); set('neck1', 0.3, 0, 0, w * 0.6); set('head', -0.36, 0, 0, w * 0.6); add('tail1', 0.35 * w); add('mane1', -0.3 * w); add('mane2', -0.35 * w);
        ry = lerp(ry, 0.15, w); set('spine', 0.42, 0, 0, w * 0.7); set('ribs', 0.32, 0, 0, w * 0.6);
      }
      { const n = inAir ? s.trick || 0 : 0; if (n > (m.trickN || 0) && !(m.told > 0) && !stunts.on) stunts.start(pickStunt(0.5, n + (m.trickNo = (m.trickNo || 0) + 1), look), 0.5); m.trickN = n; m.told = Math.max(0, (m.told || 0) - 1); }
      if (m.trick > 0.01) { // the horse holds steady and kicks its heels out; the rider does the showing off (stunts.js)
        const w = m.trick, kick = Math.sin(clamp(m.trickT / 0.5, 0, 1) * Math.PI); pitch += kick * 0.1; for (const i of [2, 3]) leg(i, w * kick, (i === 2 ? 1 : -1) * 0.14, 1.2, -0.1, 0.4, 0.4); for (const i of [0, 1]) leg(i, w, (i ? -1 : 1) * 0.08, -1.25, 1.9, 1.3);
      }
      if (m.land > 0) { const q = Math.sin(m.land * Math.PI) * (1 - m.air); y -= q * 0.17; pitch += q * 0.09; add('spine', q * 0.35); add('neck1', q * 0.22); ry -= q * 0.05; }

      // --- stumble: knees buckle, nose dips, rider pitched forward ---
      if (m.stumb > 0.01) { const w = m.stumb, q = Math.sin(t * 24); pitch = lerp(pitch, 0.36 + q * 0.07, w); y = lerp(y, -0.26, w); roll += q * 0.1 * w; leg(0, w, 0.12, 0.25 + q * 0.2, 1.35, 0.9); leg(1, w, -0.12, -0.75 - q * 0.3, 0.5, 0.2); add('neck1', 0.35 * w); add('head', -0.45 * w); set('spine', 0.75, 0, 0, w); set('ribs', 0.5, 0, q * 0.1, w); set('rhead', -0.7, 0, 0, w); set('auR', -1.6, 0, -1.0 + q * 0.3, w); }
      if (m.roped > 0.01) { const w = m.roped, q = Math.sin(t * 19); add('neck1', -0.45 * w); add('head', 0.25 * w, q * 0.14 * w); pitch -= 0.1 * w; add('spine', -0.5 * w); add('ribs', -0.3 * w); set('auL', -1.5, 0, 0.9 + q * 0.3, w); set('auR', -1.5, 0, -0.9 + q * 0.3, w); z -= 0.12 * w; }
      if (m.lasso > 0.01) { const w = m.lasso, a = t * 11; set('auR', -0.4 + Math.sin(a) * 0.22, 0, -2.5 + Math.cos(a) * 0.22, w); set('alR', -0.45 + Math.cos(a) * 0.25, 0, -0.25, w); add('spine', -0.18 * w); }
      // --- guns and throws, ahead or over the shoulder. Backwards = twist right round in the saddle ---
      { const g = s.gatT > 0 && !s.down; if (g) m.gatF = s.gatF < 0 ? -1 : 1; m.gat = damp(m.gat || 0, g ? 1 : 0, g ? 24 : 9, dt); const A = m.act; if (A) { A.t += dt; if (A.t > 0.5 || s.down) m.act = null; } const shot = A && A.kind !== 'toss' ? sst(-0.05, 0.04, A.t) * (1 - sst(0.34, 0.5, A.t)) : 0;
        const w = m.jab >= 0 || s.down ? 0 : Math.max(m.gat, shot), f = m.gat > shot ? m.gatF : A?.f || 1; m.aimW = w; m.aimF = f; if (w > 0.02) hold(m.gat > shot ? 'gatling' : A.kind); else if (gun) { gun.group.visible = false; gun = null; }
        const q = m.gat > shot ? Math.sin(t * 74) * 0.07 : 0, kick = shot && A ? Math.exp(-A.t * 9) * 0.6 : 0;
        if (w > 0.02 && f > 0) { set('spine', 0.16, 0.25, 0, w); set('ribs', 0.08, 0.2, 0, w); set('rhead', -0.15, -0.35, 0, w); set('auR', -1.25 - kick + q, 0, 0, w); set('alR', 0.95, 0, 0, w); set('auL', -1.05 - kick + q, -0.5, 0, w); set('alL', 0.3, -0.5, 0, w); }
        else if (w > 0.02) { set('seat', 0, -0.35, 0, w); set('spine', -0.05, -0.65, 0, w); set('ribs', -0.05, -0.65, 0, w); set('rhead', 0, -0.95, 0, w); set('auR', 0, 0, -1.5 - kick - q, w); set('alR', 0.65, -0.65, 0, w); set('auL', -1.2 + q, -0.6, 0, w); set('alL', 0.2, -0.5, 0, w); ry += 0.1 * w; }
        if (A && A.kind === 'toss' && m.jab < 0 && !s.down) { const u = A.t / 0.45, k = sst(-0.05, 0.12, u) * (1 - sst(0.65, 1, u)), a = sst(0.1, 0.45, u); if (A.f > 0) { set('auR', lerp(-3.5, -0.9, a), 0, -0.15, k); set('alR', lerp(-0.6, 0.7, a), 0, 0, k); add('spine', lerp(-0.25, 0.3, a) * k); } else { set('auR', lerp(-1.1, -3.9, a), 0, -0.3, k); set('alR', lerp(-0.3, 0.7, a), 0, 0, k); add('spine', lerp(0.2, -0.3, a) * k, -0.55 * k); set('rhead', 0, -0.9, 0, k); } }
      }

      // --- start-line rear, and victory rear ---
      const rearW = Math.max(m.rear, m.win * sst(0.35, 0.8, Math.sin(t * 1.5)) * (1 - sst(3, 9, sp)));
      if (rearW > 0.01) { const w = rearW, q = Math.sin(t * 13); pitch = lerp(pitch, -0.92 + Math.sin(t * 5) * 0.06, w); y += 0.05 * w; z -= 0.12 * w; leg(0, w, 0.1, -1.0 + q * 0.4, 1.5 - q * 0.35, 0.8); leg(1, w, -0.1, -1.0 - q * 0.4, 1.5 + q * 0.35, 0.8); for (const i of [2, 3]) leg(i, w, (i === 2 ? 1 : -1) * 0.1, 0.42 + (i - 2) * 0.18, 0.5, -0.12, 0.1); set('hips', 0.18, 0, 0, w); set('neck1', 0.25, 0, 0, w); set('head', 0.35 + q * 0.08, 0, 0, w); set('spine', 0.55, 0, 0, w); set('ribs', 0.2, 0, 0, w); }
      if (m.win > 0.01) { const w = m.win * (1 - m.slide), q = Math.sin(t * 7); set('auR', -0.3, 0, -2.55 + q * 0.28, w); set('alR', -0.3, 0, q * 0.3, w); set('spine', 0.02, 0, 0, w * 0.75); set('ribs', -0.12, 0, 0, w * 0.75); set('rhead', -0.12, 0, 0, w * 0.6); }

      // --- wipe-outs ---
      let flip = 0, fy = 0;
      if (spinK === 1 || spinK === 2) {
        const D = spinK === 2 ? 0.95 : 0.6, u = clamp(1 - s.spinT / D, 0, 1), e = 1 - (1 - u) ** 2.2, w = m.spin * (1 - sst(0.8, 1, u)), f = t * 26;
        void e;
        if (spinK === 2) { flip = (sst(0, 0.18, u) * (1 - sst(0.25, 0.5, u)) * -0.55 + sst(0.3, 0.5, u) * (1 - sst(0.6, 0.95, u)) * 0.5); roll += Math.sin(u * 7) * 0.16 * w; fy = Math.sin(clamp(u / 0.6, 0, 1) * Math.PI) * 0.35; } else { roll += Math.sin(u * 14) * 0.32 * w; pitch = lerp(pitch, 0.1, w); y = lerp(y, -0.32 * Math.sin(Math.min(1, u * 1.3) * Math.PI), w); }
        for (let i = 0; i < 4; i++) { const q = Math.sin(f + i * 1.7), sx = i % 2 ? -1 : 1; if (i < 2) leg(i, w, sx * 0.5, -0.75 + q * 0.5, 0.75 - q * 0.6, 0.3); else leg(i, w, sx * 0.45, (spinK === 2 ? 0.4 : -0.3) + q * 0.5, 0.6 + q * 0.3, -0.4, 0.4); }
        set('neck1', -0.35 + Math.sin(f * 0.6) * 0.2, 0, 0, w); set('head', 0.1, Math.sin(f * 0.5) * 0.35, 0, w); set('spine', -0.25, 0, Math.sin(f * 0.7) * 0.4, w); set('ribs', -0.1, 0, Math.sin(f * 0.7 + 1) * 0.3, w); set('auL', -0.6 + Math.sin(f) * 0.4, 0, 2.2, w); set('auR', -0.6 + Math.cos(f) * 0.4, 0, -2.2, w); set('luL', 0, 0, 0.5, w); set('luR', 0, 0, -0.5, w); ry = lerp(ry, 0.16, w);
      }

      // --- write the skeleton ---
      for (let i = 0; i < NB; i++) bones[i].rotation.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      for (let i = 0; i < 4; i++) { const b0 = LEGS[i][0], g = pose.legs[i]; bones[b0].position.set(rest[b0][0], rest[b0][1] + g.dy * keep[i], rest[b0][2] + g.dz * keep[i]); } // shoulder blade and hip glide
      // Cartoon stretch: long and low on a boost, squashed flat on a landing.
      m.st = damp(m.st || 0, m.boost * 0.13 - m.land * 0.2 + (m.air > 0.5 ? 0.05 : 0), 14, dt); mesh.scale.set(SCALE * (1 - m.st * 0.45), SCALE * (1 - m.st * 0.55), SCALE * (1 + m.st));
      const lean = bones[0], piv = bones[1]; lean.rotation.set(0, yaw, 0); lean.position.set(0, 0, 0);
      // rolling about the ground point would sink the inside hooves, so lift a touch
      piv.position.set(rest[1][0] - Math.sin(roll) * 1.15 * 0.75, rest[1][1] * lerp(1, Math.cos(roll), 0.9) + y + fy + Math.abs(roll) * 0.04 + Math.max(0, -pitch - 0.3) * 0.62, rest[1][2] + z);
      piv.rotation.set(pitch + flip, 0, roll);
      bones[B.seat].position.set(rest[B.seat][0], rest[B.seat][1] + ry, rest[B.seat][2]);
      if (s.down || s.spinT > 0 || s.trainT > 0 || m.jab >= 0) stunts.stop(); stunts.pose(dt, !inAir);
      // THE FALL. Worked out in the horse's space, not the saddle's, so the gallop can't swing the rider about on the end of the rope.
      // Off: slips over the tail, no somersault. The horse never notices and keeps cantering. The rider skips along on the rope on their belly,
      // and as grab goes 0..1 hauls in hand over hand, gets their boots under them and water-skis up behind the tail. Back on: one quick hop.
      if (s.down) { if (!m.wasDown) { m.fall = 0; m.reach = 0; m.twist = Math.random() < 0.5 ? -1 : 1; m.grabWas = 0; m.pull = 0; } m.fall = (m.fall || 0) + dt; m.climb = 0; } else if (m.wasDown) m.climb = 0.26; else m.climb = Math.max(0, (m.climb || 0) - dt); m.wasDown = !!s.down;
      m.reach = damp(m.reach || 0, s.down ? s.grab || 0 : 1, 7, dt); m.sway = damp(m.sway || 0, s.down ? -steer : 0, 3.2, dt);
      if (s.down) { if ((s.grab || 0) > m.grabWas + 0.05) m.pull = 1; m.grabWas = s.grab || 0; } m.pull = Math.max(0, (m.pull || 0) - dt * 4.5);
      if (s.down || m.climb > 0) {
        const T = 0.4, u = s.down ? clamp(m.fall / T, 0, 1) : 1, up = sst(0.15, 0.8, m.reach), tug = Math.sin(m.pull * Math.PI), far = lerp(-2.75, -1.65, m.reach) + tug * 0.16, back = s.down ? 0 : sst(0, 1, 1 - m.climb / 0.26), b = bones[B.seat], go = clamp(sp / 24, 0, 1.2), hopq = Math.abs(Math.sin(t * 8.2)), bump = hopq * lerp(0.34, 0.12, up) * go * sst(0.7, 1, u), rub = Math.sin(t * 9) * 0.025 + Math.sin(t * 15.7) * 0.015;
        lean.updateMatrix(); piv.updateMatrix(); bones[B.body].updateMatrix(); M.multiplyMatrices(lean.matrix, piv.matrix).multiply(bones[B.body].matrix); Mi.copy(M).invert();
        v0.copy(b.position).applyMatrix4(M); q0.setFromRotationMatrix(M).multiply(q1.setFromEuler(b.rotation)); // where the saddle would put them
        const ease = 1 - (1 - u) ** 2, floor = lerp(0.3, 0.86, up), drop = 1.75 + 1.3 * u - (1.3 + 1.75 - floor) * u * u, tip = lerp(1.32, -0.2, up); // slides off the back rather than being thrown
        v1.set(m.sway * 1.3 * ease + Math.sin(t * 2.3) * 0.16 * ease, Math.max(floor, drop) + bump + rub, lerp(-0.1, far, ease));
        eu.set(tip * ease + (hopq - 0.5) * 0.2 * go * (1 - up) - tug * 0.12, -m.sway * 0.35 * ease, m.twist * Math.sin(u * Math.PI) * 0.35 + m.sway * 0.3 + Math.sin(t * 5.1) * 0.13 * ease); q1.setFromEuler(eu);
        const stay = s.down ? 1 - sst(0, 0.12, m.fall) : back; if (!s.down) v1.y += Math.sin(back * Math.PI) * 0.85;
        v1.lerp(v0, stay); q1.slerp(q0, stay); b.position.copy(v1).applyMatrix4(Mi); q0.setFromRotationMatrix(Mi); b.quaternion.copy(q0.multiply(q1));
        const w = 1 - stay, ragd = 1 - sst(0.3, 1, u), kickq = Math.sin(t * 13), limb = (n, x, y, z) => { const e = bones[B[n]].rotation; e.set(lerp(e.x, x, w), lerp(e.y, y, w), lerp(e.z, z, w)); }, armx = -1.5 - tip * ease - 0.12, side = Math.floor(m.reach * 6.5) % 2 ? 1 : -1; // arms stay on the rope whatever the body does; each tug swaps hands
        for (const [k, x] of [['L', 1], ['R', -1]]) { const own = x === side ? tug : -tug * 0.4; limb('au' + k, lerp(armx + own * 0.75, armx + 0.4, ragd), 0, x * lerp(0.1, 0.9, ragd)); limb('al' + k, lerp(0.35 - own * 0.9, -0.3, ragd), 0, 0); limb('lu' + k, lerp(lerp(1.35, 0.72, up) + kickq * lerp(0.16, 0.1, up) * x, 0.7, ragd), 0, x * lerp(0.2, 0.12, up)); limb('ll' + k, lerp(lerp(0.3, 0.12, up) - kickq * lerp(0.3, 0.1, up) * x, 0.6, ragd), 0, 0); }
        limb('spine', lerp(-0.14, 0.12, up) - tug * 0.15, 0, m.sway * 0.2); limb('ribs', lerp(-0.2, 0.1, up), 0, 0); limb('rhead', lerp(-0.6, 0, up), Math.sin(t * 2.6) * 0.12, 0);
      }

      // Sheriff's star: molten shimmer
      m.star = damp(m.star, s.starT > 0 ? 1 : 0, 8, dt);
      if (m.star > 0.01) { const fade = s.starT > 0 && s.starT < 1.2 ? 0.5 + 0.5 * Math.sin(t * 30) : 1; starA.setHSL((t * 1.1) % 1, 1, 0.55).lerp(new THREE.Color('#ffd84a'), 0.45); mat.emissive.copy(starA); mat.emissiveIntensity = m.star * fade * (0.62 + 0.2 * Math.sin(t * 15)); } else if (mat.emissiveIntensity !== 0) { mat.emissive.copy(BLACK); mat.emissiveIntensity = 0; }

      group.updateWorldMatrix(true, false); mesh.updateMatrixWorld(true);
      // cloak hangs from the mantle, blown by our own speed
      cloak.mat.opacity = mat.opacity; cloak.mat.depthWrite = mat.depthWrite; if (group.visible && !(s.far > 1)) { Mi.copy(mesh.matrixWorld).invert(); M.multiplyMatrices(Mi, bones[B.ribs].matrixWorld); for (let k = 0; k < CW; k++) { const f = (k / (CW - 1)) * 2 - 1; pins[k].set(f * 0.27, 0.2 - f * f * 0.05, -0.17 + f * f * 0.13).applyMatrix4(M); } if (dt > 1e-5) { m.py ??= group.position.y; const vy = clamp((group.position.y - m.py) / dt, -14, 14); m.py = group.position.y; cloak.step(dt, pins, sp, m.lean, vy, y + fy, m.wasDown, s.far > 0); } } else cloak.fresh = true;
      for (let i = 0; i < 4; i++) { const L = LEGS[i]; hooves[i].copy(HOOF).applyMatrix4(bones[L[L.length - 1]].matrixWorld); }
      hand.set(0, 0, 0.05).applyMatrix4(bones[B.ahR].matrixWorld);
      if (gun) { const g = gun.group; g.position.copy(hand); group.worldToLocal(g.position); g.position.y += 0.06; const r = gun.spin ? 0 : Math.exp(-(m.act?.t || 0) * 9) * 0.5; g.rotation.set(-r, 0, 0); g.rotation.order = 'YXZ'; g.rotation.y = m.aimF < 0 ? Math.PI : 0; g.scale.setScalar(Math.max(0.01, m.aimW)); gun.spin?.(t * 34); }
      if (s.rideT > 0) { if (!pods) { pods = createPods().group; bones[B.body].add(pods); pods.position.set(0, 0.12, -0.2); } pods.visible = true; pods.scale.setScalar(0.9 + Math.sin(t * 60) * 0.02); } else if (pods) pods.visible = false;
      if (m.jab >= 0 && !s.down && !(s.spinT > 0) && !(s.trainT > 0)) { const L = m.jabX > 0, k = arm.kind === 'boot'; grip.set(0, k ? -0.12 : 0, k ? 0 : 0.05).applyMatrix4(bones[k ? B[L ? 'llL' : 'llR'] : B[L ? 'ahL' : 'ahR']].matrixWorld); group.worldToLocal(grip); arm.place(m.jab, m.jabX, grip, 1.4); } else arm.hide();
      loop.visible = m.lasso > 0.3; if (loop.visible) { const q = t * 11; loop.position.copy(hand); group.worldToLocal(loop.position); loop.position.y += 0.5; loop.position.x += Math.sin(q) * 0.35; loop.position.z += Math.cos(q) * 0.35; loop.rotation.set(Math.PI / 2 + Math.sin(q) * 0.25, Math.cos(q) * 0.25, 0); loop.scale.setScalar(m.lasso * 1.15); }
      if (trailId) { trail.position.y = 0.72 + Math.sin(t * 9) * 0.07; trail.position.x = Math.sin(t * 3.1) * 0.12; trail.rotation.y += dt * 2.4; }
    },
    get stunting() { return stunts.on; }, get stuntId() { return stunts.id; }, bones: B,
    freeze(ph) { m.ph = ph; api.animate(m.last, 1e-6); }, // bench only: hold one point of the stride
    dispose() { arm.dispose(); cloak.g.dispose(); cloak.mat.dispose(); mat.dispose(); mesh.skeleton.dispose(); loop.geometry.dispose(); loop.material.dispose(); group.removeFromParent(); },
  };
  return api;
}

// Sculpt one rider ahead of time, so the first race doesn't have to make all eight at once.
export const warmHorse = (look) => { buildGeometry(look); clothTexture(look); };
