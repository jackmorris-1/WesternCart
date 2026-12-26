// Turns a control-point loop into evenly spaced samples that physics, bots and rendering all share.
export const STEP = 2; // metres between samples
const TAU = Math.PI * 2;
export const HOLE = -60; // ground height where there is no ground
export const wrapAngle = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

export class Track {
  constructor(def) {
    this.def = def;
    const P = def.points, n = P.length, fine = [];
    for (let i = 0; i < n; i++) {
      const p = [P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]];
      for (let k = 0; k < 60; k++) { const t = k / 60; fine.push([0, 1, 2, 3].map((c) => cr(p[0][c], p[1][c], p[2][c], p[3][c], t))); }
    }
    let L = 0; const cum = [0];
    for (let i = 0; i < fine.length; i++) { const a = fine[i], b = fine[(i + 1) % fine.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); cum.push(L); }
    const N = this.N = Math.round(L / STEP); this.length = L; this.ds = L / N;
    const mk = () => new Float32Array(N);
    this.x = mk(); this.z = mk(); this.y = mk(); this.hw = mk(); this.tx = mk(); this.tz = mk(); this.yaw = mk(); this.curv = mk(); this.wallL = mk(); this.wallR = mk(); this.bank = mk(); this.slope = mk();
    this.kind = new Uint8Array(N); // 0 open, 1 canyon, 2 tunnel, 3 bridge
    let j = 0;
    for (let i = 0; i < N; i++) {
      const s = i * this.ds; while (cum[j + 1] < s) j++;
      const t = (s - cum[j]) / (cum[j + 1] - cum[j]), a = fine[j], b = fine[(j + 1) % fine.length];
      this.x[i] = lerp(a[0], b[0], t); this.z[i] = lerp(a[1], b[1], t); this.y[i] = lerp(a[2], b[2], t); this.hw[i] = lerp(a[3], b[3], t);
    }
    for (let pass = 0; pass < 4; pass++) { const c = this.y.slice(); for (let i = 0; i < N; i++) this.y[i] = (c[(i + N - 2) % N] + c[(i + N - 1) % N] + c[i] * 2 + c[(i + 1) % N] + c[(i + 2) % N]) / 6; }
    for (let i = 0; i < N; i++) {
      const a = (i + N - 1) % N, b = (i + 1) % N, dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz);
      this.tx[i] = dx / l; this.tz[i] = dz / l; this.yaw[i] = Math.atan2(dx, dz); this.slope[i] = (this.y[b] - this.y[a]) / (2 * this.ds);
    }
    for (let i = 0; i < N; i++) { const a = (i + N - 3) % N, b = (i + 3) % N; this.curv[i] = wrapAngle(this.yaw[b] - this.yaw[a]) / (6 * this.ds); }
    const mark = (list, k) => (list || []).forEach((r) => { for (let i = 0; i < N; i++) if (this.inRange(i / N, r.from, r.to)) this.kind[i] = k; });
    mark(def.canyons, 1); mark(def.tunnels, 2); mark(def.bridges, 3);
    // Holes: gaps you have to jump, and decks with no rail to stop you riding off the side.
    this.gap = new Uint8Array(N); this.edge = new Uint8Array(N); const flag = (list, A) => (list || []).forEach((r) => { for (let i = 0; i < N; i++) if (this.inRange(i / N, r.from, r.to)) A[i] = 1; }); flag(def.gaps, this.gap); flag(def.edges, this.edge);
    this.hang = new Uint8Array(N); for (let i = 0, back = Math.ceil(30 / (L / N)); i < N; i++) if (this.gap[i]) for (let k = 0; k <= back; k++) this.hang[(i - k + N) % N] = 1; // a hole, and the run-up to it
    this.gaps = (def.gaps || []).map((g) => ({ s0: g.from * L, s1: g.to * L }));
    // River you ride down, and sheet ice. `flow` is where the fast water runs.
    this.wet = new Uint8Array(N); flag(def.river, this.wet); this.FLOW = 3; this.ice = (def.ice || []).map((c) => ({ s0: c.from * L, s1: c.to * L, d: c.d, w: c.w }));
    // Soft spots to steer round, stretches where a jump turns into a glide, and ridges where the wind gets a say.
    this.sink = (def.sink || []).map((c) => ({ s0: c.from * L, s1: c.to * L, d: c.d, w: c.w, k: c.k })); this.glide = new Uint8Array(N); this.gusty = new Uint8Array(N); flag(def.glide, this.glide); flag(def.wind, this.gusty);
    this.bio = { green: mk(), snow: mk() }; for (const b of def.biomes || []) for (let i = 0; i < N; i++) if (this.inRange(i / N, b.from, b.to)) this.bio[b.k][i] = 1; for (const k in this.bio) for (let p = 0; p < 40; p++) { const c = this.bio[k].slice(); for (let i = 0; i < N; i++) this.bio[k][i] = (c[(i + N - 1) % N] + c[i] + c[(i + 1) % N]) / 3; }
    // Walls are distances from the centre line, separately for each side so shortcuts can open one side up.
    for (let i = 0; i < N; i++) this.wallL[i] = this.wallR[i] = this.hw[i] + (this.edge[i] ? 7 : this.kind[i] === 3 ? 0.4 : this.kind[i] === 2 ? 1 : 4);
    this.cuts = (def.cuts || []).map((c) => ({ ...c }));
    for (const c of this.cuts) { const W = c.side > 0 ? this.wallR : this.wallL, span = (c.to - c.from + 1) % 1; for (let i = 0; i < N; i++) { const q = ((i / N - c.from + 1) % 1) / span; if (q <= 1) W[i] += c.w * smooth(Math.min(q, 1 - q) * 3.6); } }
    for (const W of [this.wallL, this.wallR]) for (let p = 0; p < 6; p++) { const c = W.slice(); for (let i = 0; i < N; i++) W[i] = Math.min(c[i], (c[(i + N - 1) % N] + c[i] + c[(i + 1) % N]) / 3); }
    // Corners lean into the turn. Bridges, tunnels and ramps stay level.
    for (let i = 0; i < N; i++) { const level = this.kind[i] >= 2 || this.wet[i] || this.wet[(i + 12) % N] || this.wet[(i + N - 12) % N] || (def.ramps || []).some((r) => Math.abs(((i / N - r.u + 1.5) % 1) - 0.5) * L < 26); this.bank[i] = level ? 0 : clamp(this.curv[i] * 10, -0.17, 0.17); }
    for (let p = 0; p < 14; p++) { const c = this.bank.slice(); for (let i = 0; i < N; i++) this.bank[i] = (c[(i + N - 1) % N] + c[i] * 2 + c[(i + 1) % N]) / 4; }
    // Corners. side 1 = right-hander.
    this.corners = [];
    { let i0 = 0; while (Math.abs(this.curv[i0]) > 0.009 && i0 < N) i0++; let run = null;
      for (let k = 0; k <= N; k++) { const i = (i0 + k) % N, c = this.curv[i], sg = Math.abs(c) > 0.009 ? (c < 0 ? 1 : -1) : 0;
        if (run && sg !== run.side) { if (run.n * this.ds > 18) { const ap = (run.best + N) % N; this.corners.push({ side: run.side, s0: run.i0 * this.ds, s1: i * this.ds, apex: ap * this.ds, radius: 1 / Math.abs(this.curv[ap]) }); } run = null; }
        if (sg && !run) run = { side: sg, i0: i, n: 0, best: i }; if (run) { run.n++; if (Math.abs(c) > Math.abs(this.curv[run.best])) run.best = i; } } }

    this.boxes = []; // {s, d, x, y, z}
    for (const u of def.boxes) { const hw = this.hw[Math.floor(u * N) % N]; const k = 5; for (let q = 0; q < k; q++) this.boxes.push(this.place(u * L, (q / (k - 1) * 2 - 1) * (hw - 2.2))); }
    this.pads = def.pads.map((p) => { const i = Math.floor(p.u * N) % N; return { ...this.place(p.u * L, p.d * (this.hw[i] - 3)), len: 9, w: 2.6 }; });
    this.ramps = def.ramps.map((r) => { const i = Math.floor(r.u * N) % N; return { ...this.place(r.u * L, 0), len: 10, w: this.hw[i] * (r.w || 0.62), h: r.h }; });
    this.hurdles = (def.hurdles || []).map((h) => { const i = Math.floor(h.u * N) % N; return { ...this.place(h.u * L, h.d * this.hw[i]), w: h.w * this.hw[i] }; }); // w = half length of the log
    // Barrels stand only where a rider sees them early: straight trail well before and after, nothing else close by, one side always open.
    this.barrels = [];
    { const busy = [...(def.gaps || []).map((g) => ({ s: g.from * L })), ...this.boxes, ...this.pads, ...this.ramps, ...this.hurdles].map((o) => o.s).concat((def.hazards || []).flatMap((h) => (h.at ? [] : h.from !== undefined ? [h.from * L, h.to * L] : [h.u * L]))), spots = [];
      if (!def.nobarrels) for (let s = 150; s < L - 60; s += 6) {
        let bend = 0; for (let q = -70; q <= 25; q += 5) bend = Math.max(bend, Math.abs(this.at(s + q, {}).curv));
        const room = Math.min(...busy.map((b) => Math.abs(this.delta(s, b)))), k = this.at(s, {}).kind; if (bend < 0.0125 && room > 24 && k !== 2) spots.push({ s, q: room - bend * 2500 });
      }
      spots.sort((a, b) => b.q - a.q); const got = []; for (const p of spots) if (got.length < 3 && got.every((g) => Math.abs(this.delta(g.s, p.s)) > L * 0.16)) got.push(p);
      got.sort((a, b) => a.s - b.s).forEach((p, n) => { const hw = this.at(p.s, {}).hw, side = n % 2 ? -1 : 1; for (const d of [0.32, 0.56]) this.barrels.push(this.place(p.s, side * d * hw)); }); }
    this.hazards = (def.hazards || []).map((h) => (h.at ? { ...h } : h.from !== undefined ? { ...h, s0: h.from * L, s1: h.to * L } : { ...h, ...this.place(h.u * L, 0), hw: this.hw[Math.floor(h.u * N) % N] }));
  }
  flow(s) { const i = Math.floor(((s % this.length) + this.length) % this.length / this.ds) % this.N; return (Math.sin(s * 0.036) * 0.42 + Math.sin(s * 0.0171 + 1.7) * 0.26) * this.hw[i]; }
  icy(s, d) { for (const c of this.ice) if (s > c.s0 && s < c.s1 && Math.abs(d - c.d) < c.w * Math.min(1, (s - c.s0) / 9, (c.s1 - s) / 9)) return true; return false; }
  sunk(s, d) { for (const c of this.sink) if (s > c.s0 && s < c.s1) { const m = (c.s0 + c.s1) / 2, h = (c.s1 - c.s0) / 2, q = (s - m) / h; if (Math.abs(d - c.d) < c.w * Math.sqrt(1 - q * q)) return c.k; } return ''; }
  // The gale: three seconds of quiet, a breath of warning, then two seconds of shove. Swaps sides every time. Returns { push, warn, side }.
  gust(t) { const T = 5.4, n = Math.floor(t / T), q = t - n * T, side = n % 2 ? 1 : -1; return { side, warn: q > 2.1 && q < 3.1, push: q < 3.1 ? 0 : side * smooth((q - 3.1) / 0.35) * smooth((T - q) / 0.4) }; }
  inRange(u, a, b) { return a <= b ? u >= a && u <= b : u >= a || u <= b; }
  place(s, d) { const p = this.at(s); return { s: p.s, d, x: p.x - p.tz * d, z: p.z + p.tx * d, y: p.y + p.bank * d, yaw: p.yaw }; }
  at(s, o = {}) {
    s = ((s % this.length) + this.length) % this.length;
    const f = s / this.ds, i = Math.floor(f) % this.N, k = (i + 1) % this.N, t = f - Math.floor(f);
    o.s = s; o.i = i; o.x = lerp(this.x[i], this.x[k], t); o.z = lerp(this.z[i], this.z[k], t); o.y = lerp(this.y[i], this.y[k], t);
    o.tx = lerp(this.tx[i], this.tx[k], t); o.tz = lerp(this.tz[i], this.tz[k], t); const l = Math.hypot(o.tx, o.tz); o.tx /= l; o.tz /= l;
    o.yaw = Math.atan2(o.tx, o.tz); o.hw = lerp(this.hw[i], this.hw[k], t); o.wallL = lerp(this.wallL[i], this.wallL[k], t); o.wallR = lerp(this.wallR[i], this.wallR[k], t); o.bank = lerp(this.bank[i], this.bank[k], t); o.curv = lerp(this.curv[i], this.curv[k], t); o.slope = lerp(this.slope[i], this.slope[k], t); o.kind = this.kind[i];
    return o;
  }
  // Project a world point on to the track, searching near sample `hint` so crossings never get confused.
  locate(x, z, hint, o = {}, win = 10) {
    const N = this.N; let best = 1e9, bi = 0;
    if (hint < 0) { hint = 0; win = N >> 1; }
    for (let q = -win; q <= win; q++) { const i = (((hint + q) % N) + N) % N, dx = x - this.x[i], dz = z - this.z[i], d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
    const along = (x - this.x[bi]) * this.tx[bi] + (z - this.z[bi]) * this.tz[bi];
    this.at(bi * this.ds + along, o); o.near = bi;
    o.d = (x - o.x) * -o.tz + (z - o.z) * o.tx;
    return o;
  }
  surface(s, d) { const o = this.at(s, {}); return o.y + o.bank * d; } // road height without ramps
  // Ground height under a located point (needs o.s, o.d, o.y, o.bank), including jump ramps.
  ground(o) {
    let y = o.y + o.bank * o.d; const i = o.i ?? 0; if (this.gap[i] || (this.edge[i] && Math.abs(o.d) > o.hw + 0.7)) return HOLE;
    for (const r of this.ramps) {
      let q = o.s - r.s; if (q > this.length / 2) q -= this.length; else if (q < -this.length / 2) q += this.length;
      if (q >= 0 && q <= r.len && Math.abs(o.d) < r.w) y += r.h * (q / r.len) ** 1.35;
    }
    return y;
  }
  delta(a, b) { let q = b - a; if (q > this.length / 2) q -= this.length; else if (q < -this.length / 2) q += this.length; return q; }

  // Moving hazards are pure functions of race time, so every screen agrees without any network traffic.
  // Returns [{ type, i, s, d, x, y, z, yaw, r, ... }]. Trains add { front, back, warn } (d range covered, seconds until arrival).
  hazardParts(h, t) {
    const out = [];
    if (h.type === 'cows') for (let i = 0; i < h.n; i++) { const ph = t * (0.3 + i * 0.045) + i * 1.9, d = Math.sin(ph) * h.hw * 0.86, p = this.place(h.s + (i - (h.n - 1) / 2) * 7, d); out.push({ type: 'cow', i, ...p, yaw: p.yaw + (Math.cos(ph) > 0 ? -Math.PI / 2 : Math.PI / 2), r: 1.7, walk: ph }); }
    else if (h.type === 'carts') { const len = h.s1 - h.s0; for (let i = 0; i < h.n; i++) { const q = (t * 13 + (i * len) / h.n) % len, edge = Math.min(1, q / 8, (len - q) / 8), s = h.s1 - q, o = this.at(s, {}), p = this.place(s, (i % 2 ? 0.45 : -0.45) * o.hw); out.push({ type: 'cart', i, ...p, yaw: p.yaw + Math.PI, r: edge < 0.3 ? 0 : 1.7, scale: edge }); } }
    else if (h.type === 'bulls') { const len = h.s1 - h.s0; for (let i = 0; i < h.n; i++) { const q = (t * 17 + (i * len) / h.n) % len, edge = Math.min(1, q / 8, (len - q) / 8), s = h.s1 - q, o = this.at(s, {}), p = this.place(s, Math.sin(t * 0.7 + i * 2.4) * 0.72 * o.hw); out.push({ type: 'bull', i, ...p, yaw: p.yaw + Math.PI - Math.cos(t * 0.7 + i * 2.4) * 0.3, r: edge < 0.3 ? 0 : 1.5, scale: edge, walk: t * 1.6 + i }); } }
    else if (h.type === 'ball') { const a = Math.sin(t * h.w + (h.ph || 0)) * 1.02, R = 13, d = Math.sin(a) * h.hw * 1.05, p = this.place(h.s, d); out.push({ type: 'ball', i: 0, ...p, y: p.y + 0.4 + R * (1 - Math.cos(a)) * 0.35, top: p.y + 14, a, r: 1.9 }); }
    else if (h.type === 'vents') for (let i = 0; i < h.n; i++) { const q = (t + i * 0.8) % 3.2, p = this.place(h.s + i * 13, (i % 2 ? 0.42 : -0.42) * h.hw); out.push({ type: 'vent', i, ...p, on: q > 2.1, warn: q > 1.5 && q <= 2.1, r: 0, w: 2.7 }); }
    else if (h.type === 'logs') { const len = h.s1 - h.s0; for (let i = 0; i < h.n; i++) { const q = (t * 9 + (i * len) / h.n) % len, edge = Math.min(1, q / 10, (len - q) / 10), s = h.s0 + q, o = this.at(s, {}), p = this.place(s, Math.sin(t * 0.42 + i * 2.1) * 0.62 * o.hw); out.push({ type: 'log', i, ...p, y: p.y + 0.1 + Math.sin(t * 2.6 + i) * 0.14, r: edge < 0.3 ? 0 : 2.6, w: edge < 0.3 ? -9 : 3, scale: edge, roll: t * 1.7 + i, yaw: p.yaw + Math.sin(t * 0.8 + i) * 0.16 }); } }
    else if (h.type === 'trees') h.at.forEach((u, i) => { // it leans, it creaks, it comes down across half the trail, then springs back up for the next lot
      const s = u * this.length, o = this.at(s, {}), sd = i % 2 ? 1 : -1, q = (t + i * 2.3) % 6.4, k = q < 3 ? 0 : q < 3.9 ? 0.07 + Math.sin(q * 34) * 0.025 : q < 4.45 ? 0.07 + 0.93 * ((q - 3.9) / 0.55) ** 2.4 : q < 5.6 ? 1 : 1 - smooth((q - 5.6) / 0.6), base = sd * (o.hw + 1.4), tip = base - sd * 14.5 * Math.sin(k * Math.PI / 2);
      out.push({ type: 'tree', i, ...this.place(s, base), side: sd, k, warn: q > 3 && q < 3.9, falls: q > 4.2 && q < 5.75, crush: q < 4.6, lo: Math.min(base, tip), hi: Math.max(base, tip), r: 1 }); });
    else if (h.type === 'snowballs') { const len = h.s1 - h.s0; for (let i = 0; i < h.n; i++) { const q = (t * 14 + (i * len) / h.n) % len, edge = Math.min(1, q / 8, (len - q) / 8), s = h.s1 - q, o = this.at(s, {}), r = 0.9 + 1.9 * (q / len), p = this.place(s, Math.sin(t * 0.5 + i * 2.7) * 0.68 * o.hw); out.push({ type: 'snowball', i, ...p, yaw: p.yaw + Math.PI, r: edge < 0.3 ? 0 : r, size: r, scale: edge, roll: (t * 14) / r }); } }
    else if (h.type === 'shrooms') h.at.forEach(([u, d], i) => { const s = u * this.length, o = this.at(s, {}); out.push({ type: 'shroom', i, ...this.place(s, d * o.hw), r: 0 }); });
    else if (h.type === 'boulders') { const len = h.s1 - h.s0; for (let i = 0; i < h.n; i++) { const q = (t * 16 + (i * len) / h.n) % len, edge = Math.min(1, q / 8, (len - q) / 8), s = h.s1 - q, o = this.at(s, {}), p = this.place(s, Math.sin(t * 0.55 + i * 2.2) * 0.66 * o.hw), b = Math.abs(Math.sin(q * 0.13)); out.push({ type: 'boulder', i, ...p, y: p.y + b * 0.9, yaw: p.yaw + Math.PI, r: edge < 0.3 ? 0 : 2.1, size: 2.1, scale: edge, roll: (t * 16) / 2.1 }); } }
    else if (h.type === 'worms') h.at.forEach((u, i) => { // up out of the sand on one side, over your head, and back down the other. The middle is always open
      const s = u * this.length, o = this.at(s, {}), sd = i % 2 ? 1 : -1, q = (t + i * 1.7) % 6, d0 = sd * o.hw * 0.74, k = clamp((q - 3) / 2.6, 0, 1), a = this.place(s, d0), b = this.place(s, -d0);
      out.push({ type: 'worm', i, ...this.place(s, 0), side: sd, k, span: Math.abs(d0), ax: a.x, az: a.z, bx: b.x, bz: b.z, warn: q > 1.7 && q <= 3.05, inA: q > 3 && q < 4.9, inB: q > 3.75 && q < 5.6, dA: d0, dB: -d0, r: 3.1 }); });
    else if (h.type === 'strikes') { const len = h.s1 - h.s0, P = 3.1; for (let i = 0; i < h.n; i++) { const tt = t + i * 0.83, n = Math.floor(tt / P), q = tt - n * P, f = (Math.sin(n * 91.7 + i * 47.3) * 43758.5) % 1, s = h.s0 + ((i + 0.5) / h.n) * len, o = this.at(s, {}), p = this.place(s, f * 0.74 * o.hw); out.push({ type: 'strike', i, ...p, n, k: clamp((q - 0.5) / 1.5, 0, 1), warn: q > 0.5 && q < 2, on: q >= 2 && q < 2.22, left: q >= 2 && q < 2.9 ? 1 - (q - 2) / 0.9 : 0, r: 3.2 }); } }
    else if (h.type === 'train') { const q = t % h.period, SPAN = 52, LEN = 42, V = 32, start = h.period - (SPAN * 2 + LEN) / V, run = q - start, front = -SPAN + run * V, p = this.place(h.s, 0); out.push({ type: 'train', i: 0, ...p, yaw: p.yaw - Math.PI / 2, front: Math.min(front, SPAN), back: Math.max(front - LEN, -SPAN), running: run > 0, warn: start + (SPAN - h.hw) / V - q, span: SPAN, len: LEN, r: 1.9 }); }
    if (h.look) for (const p of out) p.look = h.look;
    return out;
  }
}
