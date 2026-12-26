const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// Places along a trail are written in control points (4.5 = halfway between points 4 and 5). This turns them into lap fractions.
export function byPoint(def) {
  const P = def.points, n = P.length, cum = [0]; let L = 0, last = P[0];
  for (let i = 0; i < n; i++) for (let k = 1; k <= 60; k++) { const q = [0, 1].map((e) => cr(P[(i + n - 1) % n][e], P[i][e], P[(i + 1) % n][e], P[(i + 2) % n][e], k / 60)); L += Math.hypot(q[0] - last[0], q[1] - last[1]); cum.push(L); last = q; }
  const u = (p) => { const f = p * 60, i = Math.min(n * 60 - 1, Math.floor(f)); return (cum[i] + (cum[i + 1] - cum[i]) * (f - i)) / L; };
  const range = (r) => ({ ...r, from: u(r.from), to: u(r.to) }), one = (r) => ({ ...r, u: u(r.u) }), out = { ...def, boxes: def.boxes.map(u), pads: def.pads.map(one), ramps: def.ramps.map(one), hurdles: (def.hurdles || []).map(one), hazards: def.hazards.map((h) => (h.at ? { ...h, at: h.at.map((q) => (Array.isArray(q) ? [u(q[0]), q[1]] : u(q))) } : h.from !== undefined ? range(h) : one(h))) };
  for (const k of ['biomes', 'river', 'falls', 'ice', 'gaps', 'edges', 'bridges', 'canyons', 'tunnels', 'glide', 'sink', 'wind', 'cuts']) out[k] = (def[k] || []).map(range);
  out.ways = (def.ways || []).map((w) => ({ ...w, from: u(w.from), to: u(w.to) })); // what's on a second route is already 0..1 along it
  out.marks = Object.fromEntries(Object.entries(def.marks || {}).map(([k, v]) => [k, Array.isArray(v) ? v.map(u) : u(v)])); return out;
}
