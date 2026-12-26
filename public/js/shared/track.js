// Turns a drawn trail (corner posts, each with a bend radius) into evenly spaced samples that physics, bots and rendering all share.
// A Track is the main loop AND path 0. Branches (other ways round, shortcuts, secrets) are Paths in `track.paths`, with the same arrays.
export const STEP = 2; // metres between samples
const TAU = Math.PI * 2;
export const wrapAngle = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const SURF = { DIRT: 0, MUD: 1, WATER: 2, ROCK: 3, PLANKS: 4, SNOW: 5, GRASS: 6, SAND: 7, ICE: 8 };

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Corner posts [x, z, height, halfWidth, bendRadius] joined by straights and round bends.
// Returns { pts: [[x, z, y, hw]...] about 1 m apart, at: [distance of each post], length }.
export function trace(V, loop) {
  const n = V.length, pts = [], at = [], cut = [], edge = (i) => { const a = V[i], b = V[(i + 1) % n]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const dir = (i) => { const a = V[i], b = V[(i + 1) % n], l = edge(i) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (let i = 0; i < n; i++) {
    if (!loop && (i === 0 || i === n - 1)) { cut.push({ T: 0, a: 0 }); continue; }
    const u = dir((i + n - 1) % n), v = dir(i), a = Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]); cut.push({ u, v, a, T: (V[i][4] || 60) * Math.tan(Math.abs(a) / 2) });
  }
  for (let i = 0; i < (loop ? n : n - 1); i++) { const p = cut[i], q = cut[(i + 1) % n], room = edge(i) * 0.99, need = p.T + q.T; if (need > room) { p.k = Math.min(p.k ?? 1, room / need); q.k = Math.min(q.k ?? 1, room / need); } }
  let L = 0, last = null; const put = (x, z) => { if (last) { const d = Math.hypot(x - last[0], z - last[1]); if (d < 1e-6) return; L += d; } last = [x, z, L]; pts.push(last); };
  const line = (x, z) => { if (!last) return put(x, z); const [a, b] = last, d = Math.hypot(x - a, z - b), k = Math.ceil(d); for (let q = 1; q <= k; q++) put(lerp(a, x, q / k), lerp(b, z, q / k)); };
  for (let i = 0; i < n; i++) {
    const c = cut[i], [x, z] = V[i], T = c.T * (c.k ?? 1);
    if (T < 0.5) { line(x, z); at.push(L); continue; }
    const r = T / Math.tan(Math.abs(c.a) / 2), sg = Math.sign(c.a), x0 = x - c.u[0] * T, z0 = z - c.u[1] * T, cx = x0 - c.u[1] * r * sg, cz = z0 + c.u[0] * r * sg, k = Math.max(2, Math.ceil(Math.abs(c.a) * r));
    line(x0, z0); const l0 = L; for (let q = 1; q <= k; q++) { const t = c.a * q / k, cs = Math.cos(t), sn = Math.sin(t), px = x0 - cx, pz = z0 - cz; put(cx + px * cs - pz * sn, cz + px * sn + pz * cs); } at.push((l0 + L) / 2);
  }
  if (loop) { const [x, z] = pts[0]; line(x, z); pts.pop(); }
  // Height and width run straight from post to post here; the path smooths them.
  let j = 0; const m = at.length;
  const out = pts.map(([x, z, s]) => { while (j < m - 1 && at[j + 1] <= s) j++; const a = V[j], end = j === m - 1, b = end ? (loop ? V[0] : a) : V[j + 1], s1 = end ? L : at[j + 1], t = s1 > at[j] ? clamp((s - at[j]) / (s1 - at[j]), 0, 1) : 0; return [x, z, lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; });
  return { pts: out, at, length: L };
}

const F32 = ['x', 'z', 'y', 'hw', 'tx', 'tz', 'yaw', 'curv', 'wallL', 'wallR', 'sideL', 'sideR', 'bank', 'slope'];

export class Path {
  // Lay evenly spaced samples along the traced points.
  shape(pts, loop, length, soft = 2) {
    this.loop = loop; const n = pts.length, cum = [0], m = loop ? n : n - 1;
    for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % n]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L = cum[m], N = this.N = loop ? Math.round(L / STEP) : Math.round(L / STEP) + 1; this.ds = loop ? L / N : L / (N - 1); this.length = L;
    for (const f of F32) this[f] = new Float32Array(N);
    this.kind = new Uint8Array(N); this.surf = new Uint8Array(N); this.openL = new Uint8Array(N); this.openR = new Uint8Array(N);
    let j = 0;
    for (let i = 0; i < N; i++) {
      const s = Math.min(i * this.ds, L); while (j < m - 1 && cum[j + 1] < s) j++;
      const t = (s - cum[j]) / (cum[j + 1] - cum[j]), a = pts[j], b = pts[(j + 1) % n];
      this.x[i] = lerp(a[0], b[0], t); this.z[i] = lerp(a[1], b[1], t); this.y[i] = lerp(a[2], b[2], t); this.hw[i] = lerp(a[3], b[3], t);
    }
    this.blur(this.x, soft, 2); this.blur(this.z, soft, 2); this.blur(this.hw, 5, 2); this.blur(this.y, 8, 3);
  }
  // Box blur, `r` samples each way. Ends of branches stay put.
  blur(A, r, passes = 1) {
    const N = this.N;
    for (let p = 0; p < passes; p++) { const c = A.slice(); for (let i = 0; i < N; i++) { const w = this.loop ? r : Math.min(r, i, N - 1 - i); let t = 0; for (let q = -w; q <= w; q++) t += c[(i + q + N) % N]; A[i] = t / (2 * w + 1); } }
  }
  ix(i) { const N = this.N; return this.loop ? ((i % N) + N) % N : i < 0 ? 0 : i >= N ? N - 1 : i; }
  aim() { // directions and bends from the final positions
    const { N, x, z } = this;
    for (let i = 0; i < N; i++) { const a = this.ix(i - 1), b = this.ix(i + 1), dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz); this.tx[i] = dx / l; this.tz[i] = dz / l; this.yaw[i] = Math.atan2(dx, dz); }
    for (let i = 0; i < N; i++) { const a = this.ix(i - 3), b = this.ix(i + 3); this.curv[i] = wrapAngle(this.yaw[b] - this.yaw[a]) / ((this.loop ? 6 : b - a) * this.ds); }
  }
  climb() { for (let i = 0; i < this.N; i++) { const a = this.ix(i - 1), b = this.ix(i + 1); this.slope[i] = (this.y[b] - this.y[a]) / ((this.loop ? 2 : b - a) * this.ds); } }
  u(i) { return this.loop ? i / this.N : i / (this.N - 1); }
  inRange(u, a, b) { return a <= b ? u >= a && u <= b : u >= a || u <= b; }
  mark(A, list, k) { for (const r of list || []) for (let i = 0; i < this.N; i++) if (this.inRange(this.u(i), r.from, r.to)) A[i] = k ?? r.k; }
  // Kinds, surfaces and the path's own edges (sideL/sideR), before any junction opens them up.
  dress(def, base, pad) {
    const { N } = this; this.surf.fill(base);
    this.mark(this.kind, def.canyons, 1); this.mark(this.kind, def.tunnels, 2); this.mark(this.kind, def.bridges, 3);
    for (let i = 0; i < N; i++) if (this.kind[i] === 3) this.surf[i] = SURF.PLANKS; else if (this.kind[i] === 2) this.surf[i] = SURF.ROCK;
    this.mark(this.surf, def.surf);
    for (const f of def.fords || []) { const w = this.track.water[f.water || 0]; if (!w.frozen) for (let i = 0; i < N; i++) { const s = i * this.ds; if (this.y[i] < w.y + 0.12 && s > f.from * this.length - 60 && s < f.to * this.length + 60) this.surf[i] = SURF.WATER; } } // wherever the ford is under water
    for (let i = 0; i < N; i++) this.sideL[i] = this.sideR[i] = this.hw[i] + (this.kind[i] === 3 ? 0.4 : this.kind[i] === 2 ? 1 : pad);
    for (const c of def.cuts || []) { const W = c.side > 0 ? this.sideR : this.sideL, span = (c.to - c.from + 1) % 1; for (let i = 0; i < N; i++) { const q = ((this.u(i) - c.from + 1) % 1) / span; if (q <= 1) W[i] += c.w * smooth(Math.min(q, 1 - q) * 3.6); } }
    for (const W of [this.sideL, this.sideR]) for (let p = 0; p < 6; p++) { const c = W.slice(); for (let i = 0; i < N; i++) W[i] = Math.min(c[i], (c[this.ix(i - 1)] + c[i] + c[this.ix(i + 1)]) / 3); }
  }
  // Corners lean into the turn. Bridges, tunnels, ramps and junctions stay level.
  // `banks` ([{ from, to, b }]) marks the big sweepers, which lean much harder (b = the most, radians, default 0.32).
  lean(flat, banks) {
    for (let i = 0; i < this.N; i++) { const z = (banks || []).find((r) => this.inRange(this.u(i), r.from, r.to)), most = z ? z.b || 0.32 : 0.19; this.bank[i] = this.kind[i] >= 2 || flat(i * this.ds) ? 0 : clamp(this.curv[i] * (z ? 30 : 12), -most, most); }
    for (let p = 0; p < 14; p++) { const c = this.bank.slice(); for (let i = 0; i < this.N; i++) this.bank[i] = (c[this.ix(i - 1)] + c[i] * 2 + c[this.ix(i + 1)]) / 4; }
  }
  // Bends. side 1 = right-hander.
  bends() {
    const { N, curv, ds } = this, out = []; let i0 = 0; if (this.loop) while (Math.abs(curv[i0]) > 0.009 && i0 < N - 1) i0++; let run = null;
    for (let k = 0; k <= N; k++) { const i = this.loop ? (i0 + k) % N : Math.min(k, N - 1), c = curv[i], sg = k < N && Math.abs(c) > 0.009 ? (c < 0 ? 1 : -1) : 0;
      if (run && sg !== run.side) { if (run.n * ds > 18) out.push({ path: this.id, side: run.side, s0: run.i0 * ds, s1: i * ds, apex: run.best * ds, radius: 1 / Math.abs(curv[run.best]) }); run = null; }
      if (sg && !run) run = { side: sg, i0: i, n: 0, best: i }; if (run) { run.n++; if (Math.abs(c) > Math.abs(curv[run.best])) run.best = i; } }
    return out;
  }
  wrap(s) { return this.loop ? ((s % this.length) + this.length) % this.length : clamp(s, 0, this.length); }
  place(s, d) { const p = this.at(s); return { path: this.id, s: p.s, d, x: p.x - p.tz * d, z: p.z + p.tx * d, y: p.y + p.bank * d, yaw: p.yaw }; }
  at(s, o = {}) {
    s = this.wrap(s);
    const f = s / this.ds, i = Math.min(Math.floor(f), this.N - 1), k = this.loop ? (i + 1) % this.N : Math.min(i + 1, this.N - 1), t = f - i;
    o.path = this.id; o.s = s; o.i = i; o.x = lerp(this.x[i], this.x[k], t); o.z = lerp(this.z[i], this.z[k], t); o.y = lerp(this.y[i], this.y[k], t);
    o.tx = lerp(this.tx[i], this.tx[k], t); o.tz = lerp(this.tz[i], this.tz[k], t); const l = Math.hypot(o.tx, o.tz); o.tx /= l; o.tz /= l;
    o.yaw = Math.atan2(o.tx, o.tz); o.hw = lerp(this.hw[i], this.hw[k], t); o.wallL = lerp(this.wallL[i], this.wallL[k], t); o.wallR = lerp(this.wallR[i], this.wallR[k], t); o.sideL = lerp(this.sideL[i], this.sideL[k], t); o.sideR = lerp(this.sideR[i], this.sideR[k], t);
    o.bank = lerp(this.bank[i], this.bank[k], t); o.curv = lerp(this.curv[i], this.curv[k], t); o.slope = lerp(this.slope[i], this.slope[k], t); o.kind = this.kind[i]; o.surf = this.surf[i]; o.openL = this.openL[i]; o.openR = this.openR[i];
    return o;
  }
  // Project a world point on to this path, searching near sample `hint` so crossings never get confused.
  locate(x, z, hint, o = {}, win = 10) {
    let best = 1e9, bi = 0;
    if (hint < 0) { hint = 0; win = this.loop ? this.N >> 1 : this.N; }
    hint = Math.round(hint);
    for (let q = -win; q <= win; q++) { const i = this.ix(hint + q), dx = x - this.x[i], dz = z - this.z[i], d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
    const along = (x - this.x[bi]) * this.tx[bi] + (z - this.z[bi]) * this.tz[bi], s = bi * this.ds + along;
    this.at(s, o); o.near = bi; o.over = this.loop ? 0 : s < 0 ? s : s > this.length ? s - this.length : 0; // metres past the end of a branch
    o.d = (x - o.x) * -o.tz + (z - o.z) * o.tx;
    return o;
  }
  // How far inside this path's own edges a located point is (negative = outside).
  inside(o) { return Math.abs(o.over) > 1 ? -99 : (o.d > 0 ? o.sideR : o.sideL) - Math.abs(o.d); }
  surface(s, d) { const o = this.at(s, {}); return o.y + o.bank * d; } // road height without ramps
  // Ground height under a located point (needs o.s, o.d, o.y, o.bank). Jumps are part of o.y already.
  ground(o) { return o.y + o.bank * o.d; }
  // The gap (no trail, see track.gaps) that covers distance s on this path, or null.
  gapAt(s) { for (const g of this.own.gaps) { const q = this.delta(g.from, s); if (q >= 0 && q <= g.to - g.from) return g; } return null; }
  // Shape the jumps into the ground: a smooth rise of `h` to a sharp lip, then a landing that falls `drop` below and eases back over `land` metres.
  mould() {
    for (const r of this.own.ramps) {
      for (let i = 0; i < this.N; i++) { const q = this.delta(r.lip, i * this.ds); if (q >= -r.len && q <= 0.01) this.y[i] += r.h * clamp((q + r.len) / r.len, 0, 1) ** 1.7; else if (q > 0 && q < r.land) this.y[i] -= r.drop * Math.sin(Math.PI * q / r.land) ** 2; }
      r.y = this.at(r.s, {}).y;
    }
    for (const g of this.own.gaps) { let low = 1e9; for (let s = g.from - 2; s <= g.to + 2; s += 2) low = Math.min(low, this.at(s, {}).y); if (g.floor === undefined) g.floor = low - (g.kind === 'river' ? 5 : 16); }
    if (this.own.ramps.length) this.climb();
    // The sheer face at a lip is not a slope anyone rides or leans into.
    for (const r of this.own.ramps) { const i = Math.round(r.lip / this.ds); this.slope[this.ix(i)] = this.slope[this.ix(i - 1)]; this.slope[this.ix(i + 1)] = this.slope[this.ix(i + 2)]; }
  }
  delta(a, b) { let q = b - a; if (this.loop) { if (q > this.length / 2) q -= this.length; else if (q < -this.length / 2) q += this.length; } return q; }
}

const near = (a, b, L) => { const q = Math.abs(a - b); return Math.min(q, L - q); };

export class Track extends Path {
  constructor(def) {
    super(); this.def = def; this.track = this; this.cuts = (def.cuts || []).map((c) => ({ ...c })); this.id = 0; this.type = 'main'; this.name = def.name; this.track = this;
    const base = def.ground || 0, rand = rng((def.seed || 1) * 977 + 5);
    this.shape(trace(def.points, true).pts, true);
    this.water = (def.water || []).map((w) => ({ ...w }));
    const L = this.length, N = this.N, B = def.branches || [];
    this.dip(def.fords, this); this.aim(); this.climb(); this.dress(def, base, 4);
    const joins = B.flatMap((b) => [[b.from * L - 30, b.from * L + 135], [b.to * L - 135, b.to * L + 45]]); // where roads fork and meet: keep clear
    this.quiet = joins; const level = joins.concat(B.filter((b) => (b.to - b.from) * L < 430).map((b) => [b.from * L, b.to * L])), flatMouth = (s) => level.some(([a, b]) => { const q = this.delta(a, s); return q >= 0 && q <= b - a; });
    this.gaps = []; this.own = { ramps: [], gaps: [] }; this.busy = [];
    for (const h of def.hazards || []) if (!h.path) this.busy.push(h.type === 'carts' ? [h.from * L, h.to * L] : [h.u * L - 14, h.u * L + 14]);
    this.pickRamps(def.ramps, rand);
    this.lean((s) => flatMouth(s) || this.own.ramps.some((r) => { const q = this.delta(r.lip, s); return q > -r.len - 16 && q < (r.big ? 70 : 34); }), def.banks);
    this.mould();
    this.ms = null; this.paths = [this]; this.links = []; this.mouths = [];
    B.forEach((b, k) => this.fork(b, k + 1, base, rand));
    for (const P of this.paths) { P.wallL.set(P.sideL); P.wallR.set(P.sideR); }
    for (const P of this.paths) this.openUp(P);

    // Things on the trail. Wishes in the map are nudged to the nearest spot with room around it and a clear view of it.
    this.boxes = []; this.pads = []; this.ramps = []; this.hurdles = []; this.barrels = []; this.secrets = []; this.corners = [];
    for (const P of this.paths) this.furnish(P, P === this ? def : P.def, rand);
    this.hazards = (def.hazards || []).map((h) => { const P = this.paths[h.path || 0]; return h.type === 'carts' ? { ...h, path: P.id, s0: h.from * P.length, s1: h.to * P.length } : { ...h, ...P.place(h.u * P.length, 0), hw: P.at(h.u * P.length, {}).hw }; });
    this.puddles = (def.puddles || []).flatMap((q) => { const P = this.paths[q.path || 0], out = [], n = q.n || 1; for (let i = 0; i < n; i++) { const s = (n > 1 ? lerp(q.from, q.to, (i + 0.3 + rand() * 0.4) / n) : q.u) * P.length, o = P.at(s, {}), r = (q.r || 3) * (0.8 + rand() * 0.4); if (o.kind === 3 || o.surf === 2) continue; out.push({ ...P.place(s, (q.d ?? (rand() * 1.5 - 0.75)) * (o.hw - r)), r }); } return out; });
    for (const P of this.paths) P.own.puddles = this.puddles.filter((q) => q.path === P.id);
    for (const l of [this.boxes, this.barrels, this.secrets]) l.forEach((q, i) => { q.i = i; });
    this.landmarks = (def.landmarks || []).map((m) => { if (m.x !== undefined) { let best = 1e9, y = 0; for (const P of this.paths) for (let i = 0; i < P.N; i += 4) { const q = (P.x[i] - m.x) ** 2 + (P.z[i] - m.z) ** 2; if (q < best) { best = q; y = P.y[i]; } } return { yaw: 0, ...m, y: m.y ?? y }; } const P = this.paths[m.path || 0], o = P.at(m.u * P.length, {}), d = m.d || 0, p = P.place(m.u * P.length, d); return { type: m.type, x: p.x, z: p.z, y: m.y ?? (d ? o.y : p.y), size: m.size, path: P.id, s: p.s, d, yaw: m.yaw ?? (Math.abs(d) < 1 ? p.yaw : wrapAngle(p.yaw + (d > 0 ? Math.PI / 2 : -Math.PI / 2) )) }; });
    this.cavern = (def.cavern || []).map((c) => ({ path: 0, ...c }));
    this.standRocks(def.rocks || 0);
  }
  // The great rocks the trail winds round: one inside each of the `most` tightest bends where there is room. Landmarks { type: 'rock_tower', x, y, z, r (footprint), size (height) }.
  standRocks(most) {
    let n = 0;
    for (const b of [...this.own.corners].sort((a, b) => a.radius - b.radius)) {
      if (n >= most) break;
      const o = this.at(b.apex, {}); if (o.kind) continue;
      for (let r = 24; r >= 9; r -= 3) {
        const d = b.side * (o.hw + r + 5), x = o.x - o.tz * d, z = o.z + o.tx * d;
        const free = this.paths.every((P) => { for (let i = 0; i < P.N; i += 2) if (Math.hypot(P.x[i] - x, P.z[i] - z) < P.hw[i] + r + 4) return false; return true; }) && this.water.every((w) => (w.type === 'river' ? w.pts.every((q) => Math.hypot(q[0] - x, q[1] - z) > q[2] + r + 30) : Math.hypot((x - w.x) / (w.rx + r), (z - w.z) / (w.rz + r)) > 1)) && this.landmarks.every((m) => Math.hypot(m.x - x, m.z - z) > r + 12);
        if (!free) continue;
        this.landmarks.push({ type: 'rock_tower', x, y: o.y, z, yaw: ((n * 2.4) % TAU) - Math.PI, r, size: Math.round(r * (2.4 + (n % 3) * 0.7)), path: 0, s: b.apex }); n++; break;
      }
    }
  }
  // Fords: the road drops to just under the water, so horses splash through.
  dip(list, P) {
    for (const f of list || []) { const lake = this.water[f.water || 0], wy = lake.y - (lake.frozen ? -0.08 : 0.25), a = f.from * P.length, b = f.to * P.length, soft = f.soft || 55; for (let i = 0; i < P.N; i++) { const s = i * P.ds, q = P.loop ? (P.delta((a + b) / 2, s)) : s - (a + b) / 2, out = Math.abs(q) - (b - a) / 2; P.y[i] = lerp(wy, P.y[i], smooth(out / soft)); } }
  }
  // Add a branch: it leaves the main trail as a widening of the road, goes its own way, and folds back in.
  fork(b, id, base, rand) {
    const P = new Path(), L = this.length; P.id = id; P.def = b; P.track = this; P.name = b.name; P.type = b.type; P.from = b.from * L; P.to = b.to * L; P.own = { ramps: [], gaps: [] }; P.busy = []; P.quiet = [];
    const w = b.w || (b.type === 'route' ? 9.5 : b.type === 'shortcut' ? 6.5 : 5), pad = b.pad ?? (b.type === 'route' ? 3 : 2), A = this.at(P.from, {}), Z = this.at(P.to, {}), mid = b.points || [];
    let pts = mid; const lead = b.lead || 24;
    if (b.off) { pts = []; const n = Math.max(1, Math.round((P.to - P.from - 170) / 55)); for (let q = 0; q <= n; q++) { const s = lerp(P.from + 85, P.to - 85, q / n), p = this.place(s, b.off); pts.push([p.x, p.z, p.y + (b.rise || 0), w, 45]); } }
    const f = pts[0], l = pts[pts.length - 1], side = (o, p) => ((p[0] - o.x) * -o.tz + (p[1] - o.z) * o.tx > 0 ? 1 : -1); P.side = side(A, f); const s1 = side(Z, l);
    const edge = (o, s) => s * ((s > 0 ? o.sideR : o.sideL) - w - pad - 0.4), spot = (s, d, more) => { const o = this.at(s, {}), m = more || 0; return [o.x - o.tz * d + o.tx * m, o.z + o.tx * d + o.tz * m, this.surface(s, d), w, b.r0 || 70]; };
    const V = [spot(P.from, edge(A, P.side)), spot(P.from, edge(A, P.side), lead), ...pts.map((p) => [p[0], p[1], p[2], p[3] || w, p[4] || 50]), spot(P.to, edge(Z, s1), -lead), spot(P.to, edge(Z, s1))];
    P.outSide = s1; P.shape(trace(V, false).pts, false); this.dip(b.fords, P); P.aim(); P.dress(b, b.ground ?? base, pad); this.paths.push(P);
    // Where does it stop overlapping the main trail? Progress there follows the main trail exactly; in between it is spread evenly.
    const ms = P.ms = new Float32Array(P.N), o = {};
    let a = 0, z = P.N - 1, hint = P.from / this.ds; const part = (i) => { this.locate(P.x[i], P.z[i], hint, o, 16); hint = o.near; ms[i] = o.s; return Math.abs(o.d) - (o.d > 0 ? o.sideR : o.sideL) - Math.max(P.sideL[i], P.sideR[i]) > 0; };
    for (a = 0; a < P.N - 1; a++) if (part(a)) break; hint = P.to / this.ds; for (z = P.N - 1; z > 0; z--) if (part(z)) break;
    if (a >= z) { a = Math.floor(P.N * 0.45); z = Math.ceil(P.N * 0.55); P.merged = true; }
    P.nose = a * P.ds; P.tail = z * P.ds; const m0 = ms[a], m1 = ms[z]; P.gain = (m1 - m0) - (P.tail - P.nose); // metres saved against the main trail
    for (let i = a; i <= z; i++) ms[i] = lerp(m0, m1, (i - a) / (z - a)); for (let i = 1; i < P.N; i++) ms[i] = Math.max(ms[i], ms[i - 1] + 0.02);
    // Share the main trail's height and lean while they overlap, then ease into its own.
    P.lean((s) => s < P.nose + 40 || s > P.tail - 40); const own = P.y.slice();
    for (let i = 0; i < P.N; i++) { const s = i * P.ds, k = Math.max(1 - smooth((s - P.nose - 10) / 45), 1 - smooth((P.tail - 10 - s) / 45)); if (k <= 0) continue; const front = s < P.length / 2, c = this.locate(P.x[i], P.z[i], (front ? P.from + s : P.to - (P.length - s)) / this.ds, {}, 40), turn = c.tx * P.tx[i] + c.tz * P.tz[i]; P.y[i] = lerp(own[i], c.y + c.bank * clamp(c.d, -24, 24), k); P.bank[i] = lerp(P.bank[i], c.bank * turn + c.slope * (c.tz * P.tx[i] - c.tx * P.tz[i]), k); }
    { const c = P.y.slice(); P.blur(c, 9, 2); for (let i = 0; i < P.N; i++) { const s = i * P.ds, k = smooth(Math.min(s - P.nose, P.tail - s) / 25); if (k > 0 && P.surf[i] !== SURF.ICE && P.surf[i] !== SURF.WATER) P.y[i] = lerp(P.y[i], c[i], k); } }
    P.climb(); const calm = b.type === 'route' ? 45 : 32; P.quiet = [[-1, P.nose + calm], [P.tail - calm, P.length + 1]];
    for (const h of this.def.hazards || []) if (h.path === id) P.busy.push(h.type === 'carts' ? [h.from * P.length, h.to * P.length] : [h.u * P.length - 14, h.u * P.length + 14]);
    P.pickRamps(b.ramps, rand);
    for (const r of P.own.ramps) for (let i = 0; i < P.N; i++) { const q = P.delta(r.lip, i * P.ds); P.bank[i] *= smooth(Math.max(-r.len - 12 - q, q - (r.big ? 60 : 30)) / 30); }
    P.mould();
    this.links.push({ to: id, s0: P.from - 6, s1: ms[a] + 24, hint: (s) => Math.max(0, this.delta(P.from, s) / P.ds) }, { to: id, s0: ms[z] - 24, s1: P.to + 6, hint: (s) => Math.max(0, (P.length + this.delta(P.to, s)) / P.ds) });
    P.links = [{ to: 0, s0: 0, s1: P.nose + 24, hint: (s) => P.ms[P.ix(Math.round(s / P.ds))] / this.ds }, { to: 0, s0: P.tail - 24, s1: P.length, hint: (s) => P.ms[P.ix(Math.round(s / P.ds))] / this.ds }];
    for (const [s, sd, kind] of [[P.nose, P.side, 'in'], [P.tail, s1, 'out']]) { const p = P.at(s, {}); this.mouths.push({ path: id, s, side: sd, kind, x: p.x, y: p.y, z: p.z, yaw: p.yaw, w: p.hw }); }
  }
  // Widen the drivable edge wherever another road joins on, and note which side has no fence there.
  openUp(P) {
    const o = {}, g = {};
    for (const k of P.links) for (let i = 0; i < P.N; i++) {
      const s = i * P.ds; if (P.loop ? P.delta(k.s0, s) < 0 || P.delta(s, k.s1) < 0 : s < k.s0 || s > k.s1) continue;
      const O = this.paths[k.to]; P.at(s, g);
      for (const sd of [-1, 1]) {
        const own = sd > 0 ? P.sideR[i] : P.sideL[i], W = sd > 0 ? P.wallR : P.wallL, open = sd > 0 ? P.openR : P.openL, probe = (t) => { const x = g.x - g.tz * t * sd, z = g.z + g.tx * t * sd; O.locate(x, z, k.hint(s), o, 26); return O.inside(o) > 0.05 && Math.abs(o.y - g.y) < 5; };
        if (!probe(own + 0.1)) continue; let t = own; while (t < own + 60 && probe(t + 0.5)) t += 0.5; if (t > W[i]) W[i] = t; open[i] = 1;
      }
    }
  }
  // ---- finding good spots ----
  mainS(path, s) { const P = this.paths[path]; if (!path) return s; const f = clamp(s / P.ds, 0, P.N - 1), i = Math.floor(f), k = Math.min(i + 1, P.N - 1); return lerp(P.ms[i], P.ms[k], f - i); }
  pathOf(r) { return this.paths[r.path | 0]; }
  // The road `dist` metres ahead of (path, s), following branch `plan` if its mouth comes up first.
  along(path, s, dist, plan = 0, o = {}) {
    if (path) { const P = this.paths[path], q = s + dist; return q <= P.length ? P.at(q, o) : this.at(P.to + q - P.length, o); }
    if (plan) { const P = this.paths[plan], q = this.delta(P.from, s + dist); if (q >= 0 && q < P.length && this.delta(P.from, s) < 90) return P.at(q, o); }
    return this.at(s + dist, o);
  }
  // Which way the road points `n` samples ahead.
  heading(path, i, n) { const P = this.paths[path]; return path && i + n >= P.N ? this.yaw[this.ix(Math.round(P.to / this.ds) + i + n - P.N)] : P.yaw[P.ix(i + n)]; }
  // Is there open trail (no rock in the way) between two points? Used by anything that shoots.
  clear(path, idx, x0, z0, x1, z1) { const o = {}, l = Math.hypot(x1 - x0, z1 - z0), k = Math.ceil(l / 4), P = this.paths[path]; let h = idx; for (let q = 1; q < k; q++) { P.locate(lerp(x0, x1, q / k), lerp(z0, z1, q / k), h, o, 8); h = o.near; if (o.over) return true; if (Math.abs(o.d) > (o.d > 0 ? o.wallR : o.wallL) + 1) return false; } return true; }
  // Metres from (path, s) forward to thing `t`, or 1e9 if it isn't on the way.
  ahead(path, s, t, plan = 0) {
    const tp = t.path || 0; if (tp === path) return this.paths[path].delta(s, t.s);
    if (path && !tp) { const P = this.paths[path], q = this.delta(P.to, t.s); return q >= 0 && q < 300 ? P.length - s + q : 1e9; }
    if (!path && tp === plan) { const q = this.delta(s, this.paths[tp].from); return q > -60 && q < 300 ? q + t.s : 1e9; }
    return 1e9;
  }

  // Moving hazards are pure functions of race time, so every screen agrees without any network traffic.
  // Returns [{ type, i, path, s, d, x, y, z, yaw, r, ... }]. Trains add { front, back, warn } (d range covered, seconds until arrival).
  hazardParts(h, t) {
    const out = [], P = this.paths[h.path || 0];
    if (h.type === 'cows') for (let i = 0; i < h.n; i++) { const ph = t * (0.3 + (i % 5) * 0.045) + i * 1.9, d = Math.sin(ph) * h.hw * 0.86, p = P.place(h.s + (i - (h.n - 1) / 2) * 7, d); out.push({ type: 'cow', skin: h.skin || 'cow', i, ...p, yaw: p.yaw + (Math.cos(ph) > 0 ? -Math.PI / 2 : Math.PI / 2), r: 1.7, walk: ph }); }
    else if (h.type === 'carts') { const len = h.s1 - h.s0; for (let i = 0; i < h.n; i++) { const q = (t * 13 + (i * len) / h.n) % len, edge = Math.min(1, q / 8, (len - q) / 8), s = h.s1 - q, o = P.at(s, {}), p = P.place(s, (i % 2 ? 0.45 : -0.45) * o.hw); out.push({ type: 'cart', i, ...p, yaw: p.yaw + Math.PI, r: edge < 0.3 ? 0 : 1.7, scale: edge }); } }
    else if (h.type === 'train') { const q = t % h.period, SPAN = 52, LEN = 42, V = 32, start = h.period - (SPAN * 2 + LEN) / V, run = q - start, front = -SPAN + run * V, p = P.place(h.s, 0); out.push({ type: 'train', i: 0, ...p, yaw: p.yaw - Math.PI / 2, front: Math.min(front, SPAN), back: Math.max(front - LEN, -SPAN), running: run > 0, warn: start + (SPAN - h.hw) / V - q, span: SPAN, len: LEN, r: 1.9 }); }
    return out;
  }
  // Put boxes, strips, logs and barrels on one path.
  furnish(P, def, rand) {
    const L = P.length, own = P.own, tag = (list, all) => { for (const o of list) all.push(o); return list; }, main = P === this;
    own.ramps = tag(own.ramps, this.ramps);
    own.boxes = []; const rows = P.wish(def.boxes ?? (main ? 6 : P.type === 'route' ? (L > 420 ? 2 : 1) : 0), rand);
    rows.forEach((w) => { const s = P.spot(w, { bend: 0.016, room: 40, back: 45, fwd: 12, reach: 170 }); if (s === null) return; const hw = P.at(s, {}).hw, k = hw > 11 ? 5 : hw > 7 ? 4 : 3; P.busy.push([s - 4, s + 4]); for (let q = 0; q < k; q++) own.boxes.push(P.place(s, (q / (k - 1) * 2 - 1) * (hw - 2.2))); });
    own.hurdles = []; P.wish(def.hurdles ?? (main ? 4 : P.type === 'route' ? 1 : P.type === 'shortcut' ? 1 : 0), rand).forEach((w) => { const s = P.spot(w, { bend: 0.0105, room: 42, back: 75, fwd: 20, reach: 200, sight: 1 }); if (s === null) return; const hw = P.at(s, {}).hw, narrow = hw < 8, wide = narrow ? 0.62 : 0.4 + rand() * 0.1, d = narrow ? (rand() < 0.5 ? -1 : 1) * 0.36 : [-0.45, 0, 0.45][Math.floor(rand() * 3)]; P.busy.push([s - 4, s + 4]); own.hurdles.push({ ...P.place(s, d * hw), w: wide * hw }); }); // w = half length of the log
    own.pads = []; P.wish(def.pads ?? (main ? 6 : P.type === 'secret' ? 0 : 1), rand).forEach((w) => { const s = P.spot(w, { bend: 0.0215, room: 34, back: 20, fwd: 40, reach: 150 }); if (s === null) return; const hw = P.at(s, {}).hw, c = P.at(s + 25, {}).curv; P.busy.push([s - 2, s + 18]); own.pads.push({ ...P.place(s, clamp(-c * 60 + (rand() - 0.5) * 0.9, -0.75, 0.75) * Math.max(0, hw - 3)), style: 'seam', len: 10 + Math.round(rand() * 6), w: 2.6 }); });
    // Barrels stand only where a rider sees them early: straight trail well before and after, nothing else close by, one side always open.
    own.barrels = []; { const spots = []; for (let s = main ? 170 : 60; s < L - 60; s += 6) { const q = P.fits(s, { bend: 0.0115, room: 28, back: 80, fwd: 25, sight: 1 }); if (q > 0 && P.at(s, {}).hw > 8.5) spots.push({ s, q }); }
      spots.sort((a, b) => b.q - a.q); const got = [], most = main ? 3 : P.type === 'route' ? 1 : 0; for (const p of spots) if (got.length < most && got.every((g) => Math.abs(P.delta(g.s, p.s)) > L * 0.16)) got.push(p);
      got.sort((a, b) => a.s - b.s).forEach((p, n) => { const hw = P.at(p.s, {}).hw, side = (n + P.id) % 2 ? -1 : 1; P.busy.push([p.s - 3, p.s + 3]); for (const d of [0.32, 0.56]) own.barrels.push(P.place(p.s, side * d * hw)); }); }
    if (def.secret !== undefined) for (const u of [].concat(def.secret)) { const p = P.place(u * L, 0); this.secrets.push({ ...p, reward: 'gold' }); }
    own.secrets = this.secrets.filter((q) => q.path === P.id); own.corners = P.bends();
    tag(own.boxes, this.boxes); tag(own.hurdles, this.hurdles); tag(own.pads, this.pads); tag(own.barrels, this.barrels); tag(own.corners, this.corners);
  }
}
Object.assign(Path.prototype, {
  wish(w, rand) { if (Array.isArray(w)) return w.map((u) => u * this.length); const L = this.length, off = this.loop ? 0.45 + rand() * 0.25 : 0.5; return Array.from({ length: w }, (_, i) => ((i + off) / w) * L); },
  // Room score for a spot (metres to the nearest other thing), or -1 if it's no good.
  fits(s, { bend, room, back, fwd, sight, kinds = 0 }) {
    const o = {}, L = this.length; if (this.loop ? s < 90 || s > L - 50 : s < 30 || s > L - 30) return -1;
    for (const [a, b] of this.quiet) if (this.loop ? this.delta(a, s) >= 0 && this.delta(s, b) >= 0 : s > a && s < b) return -1;
    let gap = 1e9; for (const [a, b] of this.busy) { const p = this.delta(a, s), q = this.delta(s, b); gap = Math.min(gap, p >= 0 && q >= 0 ? 0 : Math.min(Math.abs(p), Math.abs(q))); } if (gap < room) return -1;
    let most = 0; for (let q = -back; q <= fwd; q += 5) { this.at(s + q, o); most = Math.max(most, Math.abs(o.curv)); } if (most > bend) return -1;
    this.at(s, o); if (o.surf === 2 || o.surf === 8 || (o.kind === 2 && !this.track.def.cavern)) return -1;
    if (sight && !this.seen(s, back)) return -1;
    return Math.min(gap, 200) - most * 2500;
  },
  // Can a rider `back` metres away see something knee-high at s over the crests?
  seen(s, back) { const o = {}, top = this.at(s, o).y + 0.9; for (const b of [back, back * 0.6]) { const eye = this.at(s - b, o).y + 3; for (let q = b - 4; q > 4; q -= 4) if (this.at(s - q, o).y > lerp(top, eye, q / b)) return false; } return true; },
  spot(want, rule) { for (let q = 0; q <= rule.reach; q += 4) for (const g of q ? [1, -1] : [1]) { const s = want + q * g; if ((this.loop || (s > 0 && s < this.length)) && this.fits(this.wrap(s), rule) >= 0) return this.wrap(s); } return null; },
  // Ramps: def { u (where the rise starts, or `ford`), h, len, big, style: 'dune'|'ledge'|'wreck'|'span', drop, land, gap (metres of missing trail after the lip), kind: 'void'|'river'|'canyon', floor, fix }.
  pickRamps(list, rand) {
    for (const r of list || []) {
      const big = !!(r.big || r.gap), len = Math.round((r.len || (big ? 28 : 16)) / this.ds) * this.ds, h = r.h || (big ? 5 : 2.6); let wet = 0;
      if (r.ford !== undefined) { const f = this.def.fords[r.ford]; wet = Math.max(0, Math.round((f.from * this.length - 50) / this.ds)); while (this.surf[wet] !== SURF.WATER) wet++; }
      let s = wet ? wet * this.ds - len - 3 : r.fix || big ? r.u * this.length : this.spot(r.u * this.length, { bend: 0.0125, room: 55, back: 40, fwd: 70, reach: 180 }); if (s === null) continue;
      const lip = Math.round((s + len) / this.ds) * this.ds; s = lip - len;
      const p = this.place(s, 0), land = r.land || (big ? 160 : 60), drop = r.drop ?? (wet ? 0 : big ? 7.5 : 1.2), style = r.style || 'dune';
      this.busy.push([s - 12, lip + (big ? 92 : 45)]);
      const ramp = { ...p, len, lip, w: this.at(s, {}).hw, h, big, style, drop, land, gap: r.gap || 0 }; this.own.ramps.push(ramp);
      if (r.gap) { const g = { path: this.id, from: lip + 1, to: lip + 1 + r.gap, floor: r.floor, kind: r.kind || 'void' }; this.own.gaps.push(g); this.track.gaps.push(g); }
    }
  },
});
