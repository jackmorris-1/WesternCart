// One question, answered fast: what is the ground like at (x, z)? Every trail, river, canyon and cave is folded into a single surface.
import { clamp, lerp, smooth } from '../../shared/track.js';

export function noise2(seed) {
  const h = (x, z) => { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const n = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return lerp(lerp(h(xi, zi), h(xi + 1, zi), u), lerp(h(xi, zi + 1), h(xi + 1, zi + 1), u), v); };
  n.fbm = (x, z, o = 4) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * n(x, z); t += a; a *= 0.5; x = x * 2.03 + 17; z = z * 2.03 + 31; } return s / t; };
  n.ridge = (x, z, o = 4) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(n(x, z) * 2 - 1)); t += a; a *= 0.5; x = x * 2.07 + 11; z = z * 2.07 + 37; } return s / t; };
  return n;
}

export class Field {
  constructor(track, L) {
    this.track = track; this.L = L; this.nz = noise2(track.def.seed || 1); this.paths = track.paths || [track]; const T = this.T = { flat: 8, soft: 34, amp: 12, hills: 38, base: 0, drop: 0, floor: -1e9, ...(L.land || {}) };
    this.x0 = 1e9; this.x1 = -1e9; this.z0 = 1e9; this.z1 = -1e9;
    this.info = this.paths.map((P) => { // per sample: how far to solid ground (for bridges), canyon wall height, distance to a roof
      const N = P.N, bank = new Float32Array(N).fill(1e9), bi = new Int32Array(N), wh = new Float32Array(N), roof = new Float32Array(N);
      for (let i = 0; i < N; i++) { this.x0 = Math.min(this.x0, P.x[i]); this.x1 = Math.max(this.x1, P.x[i]); this.z0 = Math.min(this.z0, P.z[i]); this.z1 = Math.max(this.z1, P.z[i]); bi[i] = i; if (P.kind[i] !== 3) bank[i] = 0; if (P.kind[i] === 1) wh[i] = this.canyonH(P, i); if (P.kind[i] === 2) roof[i] = 1; }
      const ix = (i) => (P.loop === false ? clamp(i, 0, N - 1) : (i + N) % N);
      for (let p = 0; p < 2; p++) { for (let i = 0; i < N; i++) { const a = ix(i - 1); if (bank[a] + P.ds < bank[i]) { bank[i] = bank[a] + P.ds; bi[i] = bi[a]; } } for (let i = N - 1; i >= 0; i--) { const a = ix(i + 1); if (bank[a] + P.ds < bank[i]) { bank[i] = bank[a] + P.ds; bi[i] = bi[a]; } } }
      const ease = (A, r, q) => { for (let p = 0; p < q; p++) { const c = A.slice(); for (let i = 0; i < N; i++) { let t = 0; for (let k = -r; k <= r; k++) t += c[ix(i + k)]; A[i] = t / (2 * r + 1); } } }; ease(wh, 4, 2);
      const sky = new Float32Array(N).fill(1), deep = new Float32Array(N); for (let i = 0; i < N; i++) deep[i] = P.kind[i] === 2 ? 1e9 : 0; for (let p = 0; p < 2; p++) { for (let i = 0; i < N; i++) deep[i] = Math.min(deep[i], deep[ix(i - 1)] + P.ds); for (let i = N - 1; i >= 0; i--) deep[i] = Math.min(deep[i], deep[ix(i + 1)] + P.ds); }
      for (let i = 0; i < N; i++) sky[i] = deep[i] ? Math.exp(-deep[i] / 13) : 1;
      const mix = {}; if (P.surf) for (const [k, n] of [[1, 'mud'], [2, 'ford'], [3, 'rocky'], [5, 'snowy'], [6, 'grassy'], [7, 'sandy'], [8, 'icy']]) { if (!P.surf.includes(k)) continue; const A = mix[n] = new Float32Array(N); for (let i = 0; i < N; i++) A[i] = P.surf[i] === k ? 1 : 0; ease(A, 3, 2); }
      const cw = new Float32Array(N), ch = new Float32Array(N), cav = (this.track.cavern || []).find((c) => (c.path || 0) === P.id) || (this.track.cavern || [])[0]; for (let i = 0; i < N; i++) if (deep[i]) { const k = cav ? smooth((deep[i] - 6) / 46) : 0; cw[i] = lerp(3.2, cav?.w || 3.2, k); ch[i] = lerp(cav ? 11 : 7.6, cav?.h || 7.6, k); }
      const cut = new Float32Array(N), fl = new Float32Array(N); for (const g of P.own?.gaps || []) for (let i = 0; i < N; i++) { const q = P.delta(g.from, i * P.ds), len = g.to - g.from; if (q > 0 && q < len) { cut[i] = Math.min(q, len - q); fl[i] = g.floor; } }
      return { cut, fl, bank, bi, wh, roof, ix, sky, deep, mix, cw, ch };
    });
    this.water = track.water || []; this.rivers = this.water.filter((w) => w.pts?.length > 1).map((w) => ({ ...w, pts: spline(w.pts) }));
    this.lakes = this.water.filter((w) => w.type === 'lake'); this.puddles = track.puddles || []; this.rails = (track.hazards || []).filter((h) => h.type === 'train');
    this.caveW = (track.cavern || [])[0]?.w || 2; this.caveH = (track.cavern || [])[0]?.h || 7.5; this.hash(); this.puds = new Map(); for (const p of this.puddles) { const r = p.r * 1.7; for (let a = Math.floor((p.x - r) / 16); a <= (p.x + r) / 16; a++) for (let b = Math.floor((p.z - r) / 16); b <= (p.z + r) / 16; b++) { const k = a * 4096 + b; if (!this.puds.has(k)) this.puds.set(k, []); this.puds.get(k).push(p); } }
    this.c = []; for (let i = 0; i < 24; i++) this.c.push({});
  }
  canyonH(P, i) { const def = P.id ? P.def : this.track.def, u = P.u ? P.u(i) : i / P.N; for (const c of def?.canyons || []) if (c.from <= c.to ? u >= c.from && u <= c.to : u >= c.from || u <= c.to) return c.h || 24; return 24; }
  // Each 12 m square remembers the closest sample of every pass of trail near it.
  hash() {
    const S = this.S = 12, R = this.R = 100, pad = R + 24; this.gx = Math.floor((this.x0 - pad) / S); this.gz = Math.floor((this.z0 - pad) / S); this.gw = Math.ceil((this.x1 + pad) / S) - this.gx + 1; this.gh = Math.ceil((this.z1 + pad) / S) - this.gz + 1;
    const cells = this.cells = new Array(this.gw * this.gh), rr = Math.ceil(R / S), last = new Int32Array(cells.length);
    this.paths.forEach((P, p) => { last.fill(-9); const stride = 2;
      for (let i = 0; i < P.N; i += stride) { const cx = Math.floor(P.x[i] / S) - this.gx, cz = Math.floor(P.z[i] / S) - this.gz;
        for (let a = -rr; a <= rr; a++) for (let b = -rr; b <= rr; b++) { const X = cx + a, Z = cz + b; if (X < 0 || Z < 0 || X >= this.gw || Z >= this.gh) continue; const dx = (X + this.gx + 0.5) * S - P.x[i], dz = (Z + this.gz + 0.5) * S - P.z[i], d = dx * dx + dz * dz; if (d > R * R) continue;
          const k = Z * this.gw + X, l = cells[k] || (cells[k] = []); if (last[k] === i - stride) { const e = l[l.length - 1]; if (d < e.d) { e.d = d; e.i = i; } } else l.push({ p, i, d }); last[k] = i; } } });
    // coarse height of the country, for far ground
    this.far = []; for (const P of this.paths) for (let i = 0; i < P.N; i += 12) if (P.kind[i] !== 3) this.far.push(P.x[i], P.z[i], P.y[i]);
  }
  base(x, z) { const F = this.far; let a = 0, w = 0; for (let i = 0; i < F.length; i += 3) { const dx = x - F[i], dz = z - F[i + 1], d = dx * dx + dz * dz, q = 1 / (d * d + 6e6); a += F[i + 2] * q; w += q; } return a / w; }
  baseAt(x, z) { // bilinear cache on a 48 m grid
    const S = 48, i = Math.floor(x / S), j = Math.floor(z / S), m = this.bc || (this.bc = new Map()), g = (a, b) => { const k = (a + 2048) * 4096 + b + 2048; let v = m.get(k); if (v === undefined) m.set(k, v = this.base(a * S, b * S)); return v; }, u = x / S - i, v = z / S - j; return lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), v);
  }
  // Closest point on each nearby pass of trail. Returns how many; results in this.c.
  near(x, z) {
    const X = Math.floor(x / this.S) - this.gx, Z = Math.floor(z / this.S) - this.gz; if (X < 0 || Z < 0 || X >= this.gw || Z >= this.gh) return 0; const l = this.cells[Z * this.gw + X]; if (!l) return 0; let n = 0;
    for (const e of l) { if (n >= 24) break; const P = this.paths[e.p], I = this.info[e.p]; let i = e.i, b = (x - P.x[i]) ** 2 + (z - P.z[i]) ** 2;
      for (let dir = -1; dir <= 1; dir += 2) for (let q = 0; q < 14; q++) { const k = I.ix(i + dir), d = (x - P.x[k]) ** 2 + (z - P.z[k]) ** 2; if (d < b) { b = d; i = k; } else break; }
      const al = (x - P.x[i]) * P.tx[i] + (z - P.z[i]) * P.tz[i], k = I.ix(i + (al > 0 ? 1 : -1)), t = clamp(Math.abs(al) / P.ds, 0, 1) * (k === i ? 0 : 1), o = this.c[n], tx = lerp(P.tx[i], P.tx[k], t), tz = lerp(P.tz[i], P.tz[k], t), px = lerp(P.x[i], P.x[k], t), pz = lerp(P.z[i], P.z[k], t);
      const d = (x - px) * -tz + (z - pz) * tx, end = P.loop === false && (i === 0 || i === P.N - 1) ? Math.max(0, i ? al : -al) : 0, W = d > 0 ? lerp(P.wallR[i], P.wallR[k], t) : lerp(P.wallL[i], P.wallL[k], t);
      o.p = e.p; o.P = P; o.i = i; o.d = d; o.s = i * P.ds + al; o.W = W; o.hw = lerp(P.hw[i], P.hw[k], t); o.kind = P.kind[i]; o.surf = P.surf ? P.surf[i] : 0; o.tx = tx; o.tz = tz; o.wh = I.wh[i]; o.roof = I.roof[i]; o.open = d > 0 ? P.openR?.[i] : P.openL?.[i];
      o.gap = Math.max(Math.abs(d) - W, end - 1); o.y = lerp(P.y[i], P.y[k], t) + lerp(P.bank[i], P.bank[k], t) * clamp(d, -W, W); o.bank = I.bank[i]; if (o.kind === 3) { const j = I.bi[i]; o.by = P.y[j]; } n++; }
    return n;
  }
  river(x, z) { // { gap: metres outside the bank (negative = in the water), y, depth }
    let best = null; for (const r of this.rivers) { const p = r.pts; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; if (Math.min(a[0], b[0]) - 90 > x || Math.max(a[0], b[0]) + 90 < x || Math.min(a[1], b[1]) - 90 > z || Math.max(a[1], b[1]) + 90 < z) continue; const ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1), d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) - lerp(a[2], b[2], t); if (!best || d < best.gap) best = { gap: d, y: r.y || 0, w: lerp(a[2], b[2], t) }; } }
    for (const l of this.lakes) { const q = Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz), d = (q - 1) * Math.min(l.rx, l.rz) * (q > 1 ? 1.2 : 1); if (d < 90 && (!best || d < best.gap)) best = { gap: d, y: l.y, w: Math.min(l.rx, l.rz), ice: l.frozen }; }
    return best;
  }
  // Everything about the ground at a point. Fills `o` and returns it.
  at(x, z, o) {
    const T = this.T, nz = this.nz, n = this.near(x, z), C = this.c; let gap = 1e9, wy = 0, ww = 0, cap = 1e9, b = null, plateau = 0, roofGap = 1e9, roofY = 0, roofW = 0, og = 1e9, over = -1e9, inC = -1e9;
    for (let q = 0; q < n; q++) { const c = C[q];
      if (c.kind === 3) { if (Math.abs(c.d) < c.W + 9) cap = Math.min(cap, c.P.y[c.i] - 0.7 - Math.min(T.under ?? 30, c.bank * (T.gorge ?? 0.95))); c.gap = Math.max(c.gap, c.bank); c.y = c.by; if (c.bank > 60) continue; }
      if (c.gap < gap) { gap = c.gap; b = c; }
      const g = Math.max(0, c.gap), w = 1 / (g * g * g + 0.02); wy += c.y * w; ww += w;
      if (c.wh > 0.5) { const k = smooth((c.gap - 0.6) / 5) * (1 - smooth((c.gap - 26) / 46)); plateau = Math.max(plateau, c.wh * k); }
      if (!c.roof) og = Math.min(og, c.gap); else { const I = this.info[c.p], cw = I.cw[c.i], ch = I.ch[c.i]; inC = Math.max(inC, cw - c.gap); over = Math.max(over, c.y + (ch + 5) * (1 - smooth((c.gap - cw - 8) / 60))); }
      if (c.roof) { const w = 1 / (g * g + 2); roofGap = Math.min(roofGap, c.gap); roofY += c.y * w; roofW += w; }
    }
    let sky = 1; for (let q = 0; q < n; q++) { const c = C[q]; if (c.roof && c.gap < this.info[c.p].cw[c.i] + 4) sky = Math.min(sky, this.info[c.p].sky[c.i]); } o.sky = sky; let y; const far = Math.max(0, gap - 30), bs = this.baseAt(x, z);
    const hill = (nz.fbm(x * 0.011, z * 0.011, 4) - 0.45) * T.amp * 2 + Math.pow(Math.min(1, far / 300), 1.5) * (nz.ridge(x * 0.0032 + 9, z * 0.0032, 4) - 0.35) * T.hills;
    const wild = bs + T.base + hill - T.drop * smooth(far / 60);
    if (b) { const yb = wy / ww; y = lerp(yb - 0.06, wild, smooth((gap - T.flat) / T.soft)); if (gap > 0.3) y += (nz.fbm(x * 0.16, z * 0.16, 3) - 0.42) * 1.5 * smooth((gap - 0.5) / 7) * (T.rough ?? 1); if (plateau) y = Math.max(y, yb + plateau * (0.96 + 0.1 * nz(x * 0.05, z * 0.05))); if (cap < 1e8) y = Math.min(y, Math.max(cap, gap < 0.5 && b.kind !== 3 ? y : -1e9)); if (gap < 0) y = yb; if (over > -1e8) { if (inC > -3 && gap > 0) y = lerp(y, yb + (nz.fbm(x * 0.09, z * 0.09, 3) - 0.35) * 5 * smooth(gap / 12) + smooth((4 - inC) / 7) * 5, smooth((inC + 3) / 3)); else if (gap > 0) y = lerp(y, Math.max(y, over + nz.fbm(x * 0.05, z * 0.05, 3) * 5), smooth((og - 2) / 9)); } }
    else y = wild;
    // A gap in the trail is a chasm that runs on across the country.
    o.cut = 0; for (let q = 0; q < n; q++) { const c = C[q], I = this.info[c.p]; if (!I.cut[c.i]) continue; const k = smooth(I.cut[c.i] / 2.5) * (1 - smooth((c.gap - 26) / 40)); if (k > o.cut) { o.cut = k; y = lerp(y, Math.min(y, I.fl[c.i]), k); } }
    const rv = this.river(x, z); o.wet = 0; o.wy = -1e9;
    if (rv) { const bed = rv.gap < 0 ? rv.y - 0.25 - Math.min(rv.ice ? 1.2 : 2.4, -rv.gap * 0.32) : rv.y + 0.02 + rv.gap * 0.14 + Math.max(0, rv.gap - 4) * 0.22 + nz(x * 0.3, z * 0.3) * 0.5 * smooth(rv.gap / 3), k = smooth(gap / 9) * (1 - smooth((rv.gap - 6) / 46)); if (gap > 0) y = lerp(y, rv.gap < 4 ? bed : Math.min(y, bed) * 0.5 + bed * 0.5, k); o.wet = 1 - smooth((rv.gap + 0.5) / 5); o.wy = rv.y; o.river = rv.gap; o.iced = rv.ice && rv.gap < 1; } else { o.river = 1e9; o.iced = false; }
    if (T.swamp !== undefined && gap > 0.5) { const k = smooth((gap - 2) / 8), pond = nz.fbm(x * 0.024 + 5, z * 0.024, 3); y = lerp(y, T.swamp - 1.3 + smooth((pond - 0.42) / 0.2) * 2.3 + nz(x * 0.2, z * 0.2) * 0.35, k); o.wet = Math.max(o.wet, 1 - smooth((y - T.swamp - 0.1) / 0.9)); o.wy = T.swamp; }
    for (const h of this.rails) { const s = Math.sin(h.yaw), c = Math.cos(h.yaw), lx = (x - h.x) * -c + (z - h.z) * s, lz = (x - h.x) * s + (z - h.z) * c, k = 1 - smooth((Math.abs(lx) - 58) / 18); if (k > 0 && gap > 0) y = lerp(y, lerp(h.y - 0.35, y, smooth((Math.abs(lz) - 3.6) / 9)), k); }
    o.y = y; o.gap = gap; o.c = b; o.roof = roofGap; o.roofY = roofW ? roofY / roofW : 0; o.plateau = plateau; o.inCave = inC; o.over = over; o.open = og; return o;
  }
  // Roof of a cave above (x, z): underside height, or -1e9 when there is none.
  roofAt(x, z) { let y = -1e9; const n = this.near(x, z); for (let q = 0; q < n; q++) { const c = this.c[q]; if (!c.roof) continue; const I = this.info[c.p], g = c.gap / I.cw[c.i], v = g < 0 ? 1 : 1 - g * g; y = Math.max(y, v > 0 ? c.y + I.ch[c.i] * Math.sqrt(v) : c.y - 1 - (g - 1) * I.cw[c.i] * 0.8); } return y; }
  heightAt(x, z) { return this.at(x, z, this.tmp || (this.tmp = {})).y; }
  // Ground under something d metres to the side of path P at s.
  beside(P, s, d) { const p = P.place(s, d), o = P.at(s, {}), W = d > 0 ? o.wallR : o.wallL; return Math.abs(d) <= W && o.kind !== 3 ? p.y : this.heightAt(p.x, p.z); }
  gapAt(x, z) { let g = 1e9; const n = this.near(x, z); for (let q = 0; q < n; q++) g = Math.min(g, this.c[q].gap); return g; }
  puddleAt(x, z) { let v = 0; const l = this.puds.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)); if (l) for (const p of l) v = Math.max(v, 1 - Math.hypot(x - p.x, z - p.z) / (p.r * 1.5)); return Math.max(0, v); }
}
export function spline(P, k = 6) { const o = [], n = P.length, cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); for (let i = 0; i < n - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)]; for (let q = 0; q < k; q++) o.push([0, 1, 2].map((j) => cr(a[j], b[j], c[j], d[j], q / k))); } o.push(P[n - 1].slice()); return o; }
