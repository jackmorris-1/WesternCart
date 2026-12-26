// Years of living on the outside of a building: drainpipes, air-con boxes, shutters, patched tin, torn posters, balconies, roof junk and too many cables.
// All of it is plain boxes and beams in the building's own mesh, so it costs no extra draw calls. `m` stands at the foot of the building; its front faces +z.
import { C, shade } from './geo.js';
const RUST = C('#7a3f22'), IRON = C('#3a3a36'), TIN = C('#8a8f86'), PALE = C('#c9c6b2'), DARK = C('#161815'), SOOT = C('#2a2a26'), PAPER = ['#d8cfae', '#b5503a', '#c9a44a', '#5d7f7a', '#e3dcc6'].map((c) => C(c)), DIM = ['#ffcf86', '#f2b566', '#dfe8b0', '#ffdca4'].map((c) => C(c));

export function grime(M, Gl, r) {
  const pick = (a) => a[Math.floor(r() * a.length)], spread = (w) => (r() - 0.5) * w;
  const G = {
    dim: () => shade(pick(DIM), 0.3 + r() * 0.55),
    pipe(m, x, y0, y1, z, c = RUST) { M.box(m, x, y0, z + 0.22, 0.34, y1 - y0, 0.34, c); for (let y = y0 + 2; y < y1; y += 4.5) M.box(m, x, y, z + 0.2, 0.6, 0.25, 0.5, IRON); },
    aircon(m, x, y, z) { M.box(m, x, y, z + 0.5, 1.5, 1, 0.9, pick([PALE, TIN, TIN]), true); M.box(m, x - 0.2, y + 0.15, z + 0.97, 0.8, 0.7, 0.05, DARK); M.box(m, x, y - 0.15, z + 0.4, 1.6, 0.12, 0.8, IRON); M.box(m, x + 0.5, y - 2.6, z + 0.03, 0.22, 2.5, 0.05, RUST); },
    balcony(m, x, y, z, w) { M.box(m, x, y, z + 0.8, w, 0.25, 1.6, SOOT, true); M.box(m, x, y + 1.1, z + 1.55, w, 0.12, 0.12, RUST); for (let i = 0; i <= 4; i++) M.box(m, x + (i / 4 - 0.5) * w, y, z + 1.55, 0.1, 1.15, 0.1, IRON); if (r() < 0.6) for (let i = 0; i < 3; i++) M.box(m, x + (i - 1) * w * 0.28, y + 0.3, z + 1.68, w * 0.2, 0.75 + r() * 0.5, 0.06, pick(PAPER)); },
    shutter(m, x, y, z, w, h) { M.box(m, x, y, z + 0.06, w + 0.5, h + 0.4, 0.12, IRON); for (let i = 0; i < 6; i++) M.box(m, x, y + (i * h) / 6, z + 0.14 + (i % 2) * 0.05, w, h / 6.4, 0.1, i === 0 ? RUST : shade(TIN, 0.72 + (i % 2) * 0.16)); },
    tin(m, x, y, z, w, h) { const n = Math.max(3, Math.round(w / 0.5)); for (let i = 0; i < n; i++) M.box(m, x + ((i + 0.5) / n - 0.5) * w, y + spread(0.2), z + 0.05 + (i % 2) * 0.07, w / n, h + spread(0.3), 0.1, i % 5 === 3 ? RUST : shade(TIN, 0.6 + (i % 2) * 0.2)); },
    poster(m, x, y, z) { const w = 0.9 + r() * 0.7, h = w * 1.4, c = pick(PAPER); M.box(m, x, y, z + 0.02, w, h, 0.04, c); M.box(m, x, y + h * 0.55, z + 0.05, w * 0.7, h * 0.25, 0.03, shade(c, 0.45)); if (r() < 0.6) M.box(m, x + w * 0.3, y, z + 0.06, w * 0.42, h * (0.2 + r() * 0.3), 0.03, SOOT); },
    // A whole front, road level up.
    front(m, w, y0, y1, z, busy = 1) {
      const h = y1 - y0; if (h < 3) return; G.pipe(m, -w * 0.47, y0, y1, z); if (r() < 0.6) G.pipe(m, w * (0.3 + r() * 0.15), y0, y0 + h * (0.5 + r() * 0.5), z, pick([TIN, IRON, RUST]));
      M.box(m, 0, y0, z + 0.05, w * 1.005, 1.1, 0.14, SOOT); if (r() < 0.55) G.tin(m, spread(w * 0.4), y0 + 3.6 + r() * Math.max(0, h - 8), z, 2 + r() * 2.4, 1.8 + r() * 1.6);
      const S = (r() - 0.5) * w * 0.4; G.shutter(m, S, y0, z, Math.min(4, w * 0.34), 2.9); for (let i = 0; i < 3 * busy; i++) { const x = spread(w * 0.86); if (Math.abs(x - S) > w * 0.22) G.poster(m, x, y0 + 0.9 + r() * 1.1, z); }
      for (let y = y0 + 5; y < Math.min(y1 - 2, y0 + 34); y += 4.2) { if (r() < 0.6 * busy) G.aircon(m, spread(w * 0.8), y, z); if (r() < 0.32 * busy) G.balcony(m, spread(w * 0.5), y - 0.6, z, w * 0.26); }
      if (h > 7) { const y = y0 + 3.7 + r() * 0.8; M.box(m, 0, y, z + 0.5, w, 0.22, 0.22, IRON); M.box(m, 0, y + 0.4, z + 0.42, w, 0.14, 0.14, RUST); }
    },
    roof(m, w, d, y) { // tanks, vents, aerials, a dish
      const x = spread(w * 0.4), z = spread(d * 0.4); if (r() < 0.6) { for (const a of [-0.8, 0.8]) M.box(m, x + a, y, z, 0.2, 1.8, 1.6, IRON); M.tube([[y + 1.7, 1.3], [y + 4.1, 1.3], [y + 4.9, 0]].map(([v]) => M.v(m, x, v, z)), [1.3, 1.3, 0], 8, RUST); } for (let i = 0; i < 2; i++) M.box(m, spread(w * 0.7), y, spread(d * 0.7), 1 + r(), 0.8 + r(), 1 + r(), pick([TIN, SOOT])); const a = spread(w * 0.8), b = spread(d * 0.8), t = 3 + r() * 3; M.box(m, a, y, b, 0.12, t, 0.12, IRON); for (let i = 0; i < 3; i++) M.box(m, a, y + t - 0.3 - i * 0.6, b, 1.6 - i * 0.35, 0.08, 0.08, IRON);
    },
    // Slack cables between two points in the world.
    cables(p, q, n = 3, sag = 2.2) { for (let k = 0; k < n; k++) { const s = sag * (0.6 + r() * 0.8), dy = spread(1.6); let o = null; for (let i = 0; i <= 6; i++) { const f = i / 6, e = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f + dy - Math.sin(f * Math.PI) * s, p[2] + (q[2] - p[2]) * f]; if (o) M.beam(o, e, 0.1, DARK); o = e; } } },
  };
  return G;
}
