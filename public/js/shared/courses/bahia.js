// Bahía Tres Lunas. Six linked hairpins up the old town, each slide thrown into the opposite one, then off the lookout and round the bay.
// Control points stand about 15 m apart. Where things are: start 0, gate 6, h1 11, h2 17, h1b 23, h2b 29, h3 35, h4 40, h5 47, plaza 50, run 59, land 62, swell 70, cala 75, punta 79, bay 83, ease 94, bay2 97, bell 102, b1 107, b2 111, b3 120, join 123, last 126, home 130.
export const bahia = {
  laps: 3, raw: true, nobarrels: true, cuts: [], arches: [], town: null,
  id: 'bahia', name: 'Bahía Tres Lunas', blurb: 'Up through the old town, off the lookout, along the sea.', theme: 'bahia', seed: 82, card: '#173a86, #e2582f 50%, #ffb24a 92%',
  points: [
  [0, 0, 3, 15], [0, 14.8, 3, 14.9], [0, 28.7, 3, 14.8], [0, 43.5, 3, 14.7], [0, 57.4, 3, 14.7], [0, 72.2, 3, 14.6], [0, 86.1, 3, 14.5], [-2.3, 99.8, 3.8, 14.2],
  [-8.9, 111.9, 4.6, 13.9], [-19.1, 121.3, 5.4, 13.6], [-31.8, 126.8, 6.2, 13.3], [-45.6, 127.9, 7, 13], [-59.3, 129.5, 7.8, 13], [-72, 137.2, 8.7, 13],
  [-79.8, 148.5, 9.5, 13], [-82.5, 163, 10.3, 13], [-79.2, 176.4, 11.1, 13], [-70.1, 188, 12, 13], [-60.5, 200.5, 12.9, 13], [-57.6, 216.1, 13.9, 13],
  [-61.4, 230.4, 14.7, 13], [-71.8, 242.3, 15.6, 13], [-86.4, 248.3, 16.6, 13], [-102.1, 247.2, 17.5, 13], [-116.8, 245.9, 18.4, 13], [-130.7, 250.8, 19.4, 13],
  [-141.3, 261.1, 20.3, 13], [-146.3, 273.9, 21.1, 13], [-145.8, 288.7, 22.1, 13], [-139.1, 301.8, 23, 13], [-132.5, 315.1, 23.9, 13], [-132.4, 328.9, 24.8, 13],
  [-138.6, 342.3, 25.8, 13], [-150.2, 351.6, 26.7, 13], [-163.7, 354.7, 27.6, 13], [-178.1, 351.4, 28.5, 13], [-193.5, 348.3, 29.6, 13], [-208.4, 352.9, 30.7, 13],
  [-219.3, 364.2, 31.8, 13], [-223.4, 379.3, 32.9, 13], [-219.8, 394.6, 34, 13], [-216.1, 408.9, 34.8, 13], [-218.7, 422.6, 35.5, 13], [-226.9, 434.9, 36.3, 13],
  [-239.2, 443.3, 37.2, 13], [-253.7, 446.8, 38, 13], [-267.5, 445.6, 38.7, 13], [-281.3, 439.9, 39.5, 13], [-296.8, 434.1, 40, 13], [-312.4, 434.3, 40.5, 13],
  [-327.9, 440.5, 41, 13], [-340.6, 446.1, 41.2, 13.2], [-354.4, 447.5, 41.4, 13.3], [-369, 444.7, 41.7, 13.5], [-381.3, 438.1, 41.9, 13.7], [-391.3, 428.5, 42.1, 13.8],
  [-398.6, 416.6, 42.3, 14], [-402.7, 402.3, 42.6, 14.2], [-403, 388.4, 42.8, 14.3], [-400.1, 374.8, 43, 14.5], [-394.9, 359.8, 43, 14.3], [-389.4, 343.8, 43, 14.2],
  [-384.2, 328.8, 43, 14], [-379.3, 314.7, 29.5, 14.1], [-374.4, 300.5, 21, 14.1], [-369.2, 285.4, 19, 14.2], [-364.3, 271.2, 17.6, 14.3], [-359.4, 257, 16.5, 14.3],
  [-354.5, 242.8, 15.6, 14.4], [-349.3, 227.7, 15, 14.4], [-344.4, 213.5, 14.5, 14.5], [-341.1, 198, 13.9, 14.3], [-341.8, 182.1, 13.3, 14.1],
  [-346.4, 166.9, 12.7, 13.9], [-354.7, 153.3, 12.1, 13.7], [-366, 142.2, 11.5, 13.5], [-375.7, 132.4, 10.9, 13.5], [-382.3, 119.1, 10.2, 13.5],
  [-384.4, 105.5, 9.6, 13.5], [-382.4, 91.8, 9, 13.5], [-380.6, 77.1, 8.5, 13.5], [-384.4, 61.7, 8, 13.5], [-393.4, 48.8, 7.5, 13.5], [-405.7, 40.4, 7, 13.5],
  [-418.8, 33.1, 6.8, 13.5], [-430.4, 23.8, 6.6, 13.6], [-440.3, 12.6, 6.5, 13.6], [-448.2, 0, 6.3, 13.7], [-453.9, -13.9, 6.1, 13.7], [-457.2, -28.4, 5.9, 13.8],
  [-457.9, -43.4, 5.7, 13.8], [-456.2, -58.2, 5.5, 13.9], [-452, -72.5, 5.4, 13.9], [-445.5, -86, 5.2, 14], [-436.8, -98.1, 5, 14], [-428.5, -107.8, 4.8, 14],
  [-419.6, -118.3, 4.7, 14], [-411.3, -128, 4.5, 14], [-399.7, -139, 4.4, 14], [-387, -146.8, 4.3, 14], [-371.8, -151.7, 4.2, 14], [-356.9, -152.4, 4.1, 14],
  [-341.5, -148.6, 4, 14], [-327.9, -142.7, 4, 14], [-314.3, -136.8, 4, 14], [-301.6, -131.3, 4, 14], [-288, -125.4, 4, 14], [-274.4, -119.5, 4, 14],
  [-260.1, -115.7, 4, 13.8], [-244.4, -116.6, 4, 13.5], [-230.6, -122, 4, 13.2], [-219.1, -131.3, 4, 13], [-208.1, -141.3, 4, 13], [-195.5, -149.2, 4, 13],
  [-181.5, -154.3, 4, 13], [-166.8, -156.3, 4, 13], [-153, -155.1, 4, 13], [-139, -150.2, 4, 13], [-126.8, -141.7, 4, 13], [-117.9, -129.9, 4, 13],
  [-113.4, -115.8, 4, 13], [-108.6, -101.9, 4, 13], [-97.6, -90.7, 4, 13], [-83.7, -85.7, 4, 13], [-67.1, -83.6, 4, 13.3], [-51.4, -81.5, 4, 13.7],
  [-34.8, -79.4, 4, 14], [-20.7, -74.8, 3.7, 14.1], [-9.9, -66.1, 3.5, 14.3], [-2.3, -53.3, 3.2, 14.4], [0.1, -39.7, 3, 14.5], [0.1, -26.7, 3, 14.7],
  [0, -12.7, 3, 14.8],
  ],
  falls: [{ from: 61.2, to: 65.5 }], gaps: [{ from: 62.05, to: 63.7 }], edges: [], bridges: [], tunnels: [], canyons: [], biomes: [],
  ramps: [{ u: 61.4, h: 2.6, w: 1.06 }], boxes: [4.5, 48.6, 69, 124.5], hurdles: [],
  pads: [{ u: 2, d: 0 }, { u: 32, d: 0.9 }, { u: 54, d: 0.9 }, { u: 89, d: -0.95 }], // inside of the fourth hairpin, inside of the plaza, and out along the very edge of the sea
  hazards: [{ type: 'boulders', look: 'barrel', from: 12, to: 41, n: 2 }, { type: 'ball', look: 'claw', u: 95.6, w: 1.1 }, { type: 'worms', look: 'marlin', at: [109.5, 113.5, 117.5] }],
  ways: [{ name: 'Harbour Floor', from: 102.2, to: 125.9, bot: 0.5, points: [[-311, -130, 4, 11], [-289, -99, 4.6, 10.5], [-256, -74, 0.6, 10], [-218, -65, -5, 10], [-182, -70, -5.5, 10], [-140, -58, -2.6, 10], [-98, -53, 4.6, 10.5], [-66, -67, 4.6, 11]], pads: [{ u: 0.36, d: 0.6 }, { u: 0.68, d: -0.6 }] }],
  marks: { gate: 101, mirador: 62, plaza: [50, 59], town: [6, 50], bay: [70, 102], wall: [102.2, 125.9], lonja: 128 },
};

// LOW TIDE. The first rider of each lap through the Bell Gate rings the bell. Three seconds later the harbour is dry and the low road opens; then the sea comes back.
// world.rs = [when the bell rang, laps rung]. Everything else follows from the clock, so phones and the big screen agree.
export const TIDE = { dry: 3, shut: 14, wave: 22 };
export const tide = (w) => (w.rs[1] ? w.time - w.rs[0] : 99); // seconds since the bell
const TIED = 2, WASHED = 99, scratch = {};
export const bahiaRule = {
  item: 'net',
  step(w) {
    const L = w.track.length, g = w.track.def.marks.gate * L; let best = 0;
    for (const r of w.racers) if (!r.finT) best = Math.max(best, Math.floor((r.prog - g) / L) + 1);
    if (best > w.rs[1] && best <= w.laps) { w.rs[1] = best; w.rs[0] = w.time; w.emit('bell', w.racers.find((r) => r.place === 1)); }
  },
  open(w) { const t = tide(w); return t > TIDE.dry && t < TIDE.shut; },
  // Will it be open by the time this one gets there? If the bell hasn't gone yet, guess from how far the leader still has to ride.
  fancy(w, r, way) {
    const L = w.track.length, g = w.track.def.marks.gate * L, lap = Math.floor((r.prog - g) / L) + 2; let t = tide(w), lead = 0; for (const q of w.racers) if (!q.finT && q.prog > lead) lead = q.prog;
    if (w.rs[1] < lap) t = -Math.max(0, g + (lap - 1) * L - lead) / 40;
    const then = t + (way.till(r.s) + 25) / 40; return then > TIDE.dry && then < TIDE.shut ? 0.86 : 0;
  },
  rider(w, r, dt, at, T) {
    let v = 0; if (r.auxT > 0) { r.auxT = Math.max(0, r.auxT - dt); if (!r.auxT) r.aux = 0; }
    if (T.id) v = 4; // hard wet sand runs fast
    // Still down there when the wave comes: it knocks you about and carries you out of the far end.
    if (T.id && tide(w) > TIDE.wave) {
      if (r.aux !== WASHED) { r.aux = WASHED; r.auxT = 6; r.drift = 0; r.charge = 0; if (!w.predict) { r.invT = 0; w.stumble(r, 'tide'); r.invT = 2.5; } }
      const k = -r.d * 2 * dt; r.kx -= at.tz * k; r.kz += at.tx * k; return 4;
    }
    // In the net: up to three horses pulled to one place, riding as one.
    if (r.auxT > 0 && r.aux !== WASHED) {
      let n = 0, d = 0, s = 0; for (const q of w.racers) if (q.aux === r.aux && q.auxT > 0 && (q.way | 0) === (r.way | 0) && Math.abs(w.track.delta(r.s, q.s)) < 25) { n++; d += q.d; s += w.track.delta(r.s, q.s); }
      if (n > 1) { const k = Math.max(-1, Math.min(1, (d / n - r.d) / 4)) * 30 * dt; r.kx -= at.tz * k; r.kz += at.tx * k; v += Math.max(-4, Math.min(4, s / n)); }
      r.drift = 0; v -= 9;
    }
    return v;
  },
  use(w, r, face, spawn) { spawn(12, { s: r.s + 4, h: 1.2, vs: Math.max(62, r.speed + 28) }); },
  ent(w, e, dt, T) {
    const hw = T.at(e.s, scratch).hw, free = (q) => q.i !== e.owner && !q.finT && !(q.auxT > 0) && !w.safe(q); let first = null; e.vh = 0; e.h = 1.2;
    if (e.t > 1.6) { e.dead = 1; return; }
    for (const q of w.racers) if (free(q)) { const g = w.gap(e, q); if (Math.abs(g) < 2.6 && Math.abs(q.d - e.d) < hw * 0.55 && q.air < 0.3) { first = q; break; } }
    if (!first) return; e.dead = 1; let n = 0;
    const near = w.racers.filter((q) => free(q) && Math.abs(w.gap(first, q)) < 13).sort((a, b) => Math.abs(w.gap(first, a)) - Math.abs(w.gap(first, b)));
    for (const q of near) { if (n === 3) break; if (q.trail) { q.trail = 0; q.item = 0; q.itemN = 0; w.emit('block', q); n++; continue; } q.aux = first.i + 1; q.auxT = TIED; q.boostT = 0; w.emit('netted', q, { by: e.owner }); n++; }
  },
};
