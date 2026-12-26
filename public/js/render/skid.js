// Dirt thrown up by a drift: billows at each planted hoof, a rooster tail off the outside hind, clods, and a low rolling skirt along the line where
// hooves meet ground. One call a frame from stage.js. Colour comes from fx.dust / fx.clod, which every trail (and water, and snow) sets for itself.
import { K, LEVEL } from './fx.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = (a, b) => (b === undefined ? (Math.random() - 0.5) * 2 * a : a + Math.random() * (b - a));
let from = null, pale = [1, 1, 1]; const airy = (c) => { if (c !== from) { from = c; pale = c.map((v) => v + (1 - v) * 0.3); } return pale; }; // dust in the air catches more light than the ground

// h = the creature from createHorse, st = its state, g = { x, y, z, vx, vz, rx, rz (right), sf, br (slope ahead and to the right), hard: planks, wet }
export function skid(fx, h, st, dt, g) {
  const t = fx.time, lv = st.level || 0, k = clamp(dt * 60, 0.3, 2) * clamp(st.speed / 30, 0.5, 1.25) * (g.hard ? 0.4 : 1), o = -Math.sign(st.drift), ox = g.rx * o, oz = g.rz * o, D = airy(fx.dust), C = fx.clod, wet = g.wet ? 1 : 0, heavy = 1 + lv * 0.22;
  if (!(t - h.skidAt < 0.12)) h.skidOn = t; h.skidAt = t; const dig = Math.max(0, 1 - (t - h.skidOn) / 0.22) * 1.6, fX = g.rz, fZ = -g.rx, B = lv ? LEVEL[lv] : null;
  const gy = (x, z) => { const dx = x - g.x, dz = z - g.z; return g.y + (dx * fX + dz * fZ) * g.sf + (dx * g.rx + dz * g.rz) * g.br; };
  for (let i = 0; i < 4; i++) {
    const q = h.hooves[i], y = gy(q.x, q.z), hind = i > 1, outer = (i % 2 === 0) === (st.drift > 0); if (q.y - y > 0.13) continue; const w = k * heavy * (1 + dig) * (hind ? 1 : 0.75);
    // billow: rolls along with the hoof, then hangs
    for (let n = fx.n(0.8 * w); n--;) { const c = rnd(0.66, 0.9), s = rnd(0.5, 3.2); fx.p(K.PUFF, q.x + rnd(0.22), y + 0.12, q.z + rnd(0.22), g.vx * c + ox * s + rnd(0.8), rnd(0.5, 1.7), g.vz * c + oz * s + rnd(0.8), rnd(0.45, 0.95), rnd(0.35, 0.6), rnd(1.3, 2.3) * (0.9 + lv * 0.07), D, rnd(0.55, 0.85), 1.9, wet ? -3 : 0.35); }
    for (let n = fx.n(0.7 * w); n--;) { const c = rnd(0.55, 0.92), s = rnd(1, 7); fx.p(K.CHUNK, q.x + rnd(0.1), y + 0.06, q.z + rnd(0.1), g.vx * c + ox * s, rnd(1.6, 5.2), g.vz * c + oz * s, rnd(0.4, 0.8), Math.random() < 0.14 ? rnd(0.13, 0.2) : rnd(0.04, 0.1), 0, wet && Math.random() < 0.6 ? D : C, 1, 0.3, -20); }
    for (let n = fx.n((hind ? 0.5 : 0.95) * w); n--;) { const c = rnd(1, 1.07), a = hind ? 0.12 : 0.34; fx.p(K.PUFF, q.x + fX * a + rnd(0.18), y + 0.05, q.z + fZ * a + rnd(0.18), g.vx * c + ox * rnd(0.2, 1.6), rnd(0.15, 0.6), g.vz * c + oz * rnd(0.2, 1.6), rnd(0.24, 0.42), rnd(0.42, 0.62), rnd(0.8, 1.2), D, rnd(0.75, 1), 0.45, 0); } // and one that stays wrapped round the hoof, pushed ahead of the front pair like a bow wave
    if (hind && outer) for (let n = fx.n(1.15 * w); n--;) { // the rooster tail: up and over in an arc, away from the bend
      const s = rnd(4.5, 9.5), c = rnd(0.6, 0.86), e = Math.random() < 0.6; fx.p(e ? K.PUFF : K.CHUNK, q.x, y + 0.1, q.z, g.vx * c + ox * s, rnd(3.2, 5.6 + lv * 0.5), g.vz * c + oz * s, rnd(0.55, 0.95), e ? rnd(0.22, 0.4) : rnd(0.05, 0.13), e ? rnd(1.1, 2) : 0, e ? D : C, e ? rnd(0.6, 0.9) : 1, e ? 0.9 : 0.3, e ? -8 : -17); }
    if (B && outer) { for (let n = fx.n((0.5 + lv * 0.35) * k); n--;) { const c = rnd(0.78, 1), s = rnd(1, 7); fx.p(K.STREAK, q.x, y + 0.08, q.z, g.vx * c + ox * s, rnd(1.2, 4.5 + lv), g.vz * c + oz * s, rnd(0.16, 0.38), 0.07 + lv * 0.02, rnd(0.6, 1.3), B, 1, 0.8, -14); }
      if (Math.random() < 0.3 * k * fx.dens) fx.p(K.FIRE, q.x + ox * 0.15, y + 0.12, q.z + oz * 0.15, g.vx * 0.93 + ox * 2, rnd(0.3, 1), g.vz * 0.93 + oz * 2, rnd(0.14, 0.24), 0.35 + lv * 0.07, 0.7 + lv * 0.13, B, 0.5, 1, 0); }
  }
  // skirt: keeps pace with the animal, so from the front there is always something rolling over the contact line
  for (let n = fx.n(2.4 * k * heavy); n--;) { const f = rnd(-1.1, 1.35), s = rnd(-0.4, 0.7), x = g.x + fX * f + ox * s, z = g.z + fZ * f + oz * s, c = rnd(0.95, 1.03); fx.p(K.PUFF, x, gy(x, z) + 0.08, z, g.vx * c + ox * rnd(0.6, 2.6), rnd(0.1, 0.5), g.vz * c + oz * rnd(0.6, 2.6), rnd(0.3, 0.55), rnd(0.45, 0.7), rnd(1.0, 1.6), D, rnd(0.6, 0.85), 1.3, 0.2); }
}
