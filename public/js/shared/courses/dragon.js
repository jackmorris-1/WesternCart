// Paper Dragon. Up through a town of red towers, off the highest roof, then down the valley with a dragon in the way.
export const dragon = {
  laps: 3, raw: true, nobarrels: true, cuts: [], arches: [], town: null,
  id: 'dragon', name: 'Paper Dragon', blurb: 'Lantern night. Weave through the dragon.', theme: 'dragon', seed: 106, card: '#141a5e, #e5382e 52%, #ffd84a 94%',
  points: [
  [0, 0, 6, 15], [0, 15, 6.1, 15], [0, 30.1, 6.2, 15], [0, 45.1, 6.4, 15], [0, 60.1, 6.5, 15], [0, 75.2, 6.6, 14.9], [0, 90.2, 6.7, 14.8], [0, 105.2, 6.9, 14.6],
  [-0.1, 120.3, 7, 14.5], [-2.5, 135, 8, 14.4], [-9.6, 148.2, 9.1, 14.3], [-20.9, 158, 10.2, 14.1], [-34.9, 163.3, 11.3, 14], [-49.9, 163.3, 12.4, 13.9], [-63.9, 158.2, 13.5, 13.9], [-75.2, 148.4, 14.6, 13.8],
  [-82.6, 135.4, 15.6, 13.7], [-89.4, 122, 16.7, 13.7], [-100.6, 112.1, 17.8, 13.6], [-114.9, 107.9, 18.9, 13.6], [-129.6, 110, 20, 13.5], [-142.1, 118.1, 21.1, 13.4], [-150.1, 130.8, 22.2, 13.3], [-152, 145.6, 23.3, 13.3],
  [-150.6, 160.5, 24.4, 13.2], [-153.9, 175.1, 25.5, 13.1], [-163.1, 186.7, 26.6, 13.1], [-176.5, 193.3, 27.7, 13], [-191.5, 193.4, 28.8, 13], [-204.9, 187, 29.9, 13], [-214.3, 175.4, 31, 13], [-219.7, 161.4, 32.1, 13],
  [-228.3, 149.2, 33.2, 13], [-241.5, 142.4, 34.3, 13], [-256.4, 142.3, 35.3, 13], [-269.6, 149.1, 36.4, 13], [-278.3, 161.2, 37.5, 13], [-280.6, 175.9, 38.6, 13], [-280.3, 190.9, 39.7, 13], [-284, 205.4, 40.8, 13],
  [-292.2, 217.9, 41.9, 13], [-303.9, 227.3, 43, 13], [-317, 234.7, 43.2, 13], [-330.2, 241.9, 43.5, 13], [-343.4, 249.1, 43.7, 13.3], [-356.5, 256.4, 43.9, 13.6], [-369.7, 263.6, 37.4, 13.9], [-382.9, 270.8, 28.8, 14.4],
  [-396.1, 278.1, 26.9, 15], [-409.2, 285.3, 25.7, 15.5], [-422.4, 292.5, 24.5, 16], [-435.6, 299.8, 23.8, 16], [-448.8, 307, 23.5, 16], [-462.2, 313.7, 23.2, 16], [-476.8, 317.1, 22.8, 16], [-491.7, 315.6, 22.5, 16],
  [-505.3, 309.5, 22.2, 16], [-516.3, 299.4, 21.9, 16], [-523.5, 286.3, 21.5, 16], [-526.2, 271.5, 21.2, 16], [-524, 256.7, 20.9, 16], [-517.3, 243.3, 20.6, 16], [-509.6, 230.4, 20.2, 16], [-504.7, 216.2, 19.9, 16],
  [-503.2, 201.3, 19.6, 16], [-505.2, 186.5, 19.3, 16], [-510.6, 172.5, 19, 16], [-519.1, 160.1, 18.6, 16], [-530.2, 150, 18.3, 16], [-542.3, 141.1, 18, 16], [-551.6, 129.4, 17.7, 16], [-555.9, 115.1, 17.3, 16],
  [-554.8, 100.2, 17, 16], [-548.3, 86.7, 16.7, 16], [-537.4, 76.5, 16.4, 16], [-523.5, 71, 16, 16], [-508.6, 70.8, 15.7, 16], [-494, 74.6, 15.4, 16], [-479.2, 76.7, 15.1, 16], [-464.2, 75.7, 14.7, 16],
  [-449.8, 71.5, 14.4, 16], [-436.7, 64.2, 14.1, 15.9], [-425.4, 54.4, 13.8, 15.8], [-416.4, 42.3, 13.4, 15.7], [-410.3, 28.6, 13.1, 15.5], [-405, 14.5, 12.9, 15.4], [-396.3, 2.4, 12.6, 15.3], [-384, -6.1, 12.4, 15.1],
  [-369.6, -10.2, 12.2, 15], [-354.7, -9.2, 11.9, 15], [-340.9, -3.4, 11.7, 15], [-329.8, 6.6, 11.5, 15], [-321.2, 19, 11.3, 15], [-310.6, 29.5, 11, 15], [-297, 35.8, 10.8, 15], [-282.1, 37.3, 10.6, 15],
  [-267.6, 33.6, 10.3, 14.9], [-255.2, 25.4, 10.1, 14.9], [-246.2, 13.4, 9.9, 14.8], [-241.4, -0.8, 9.7, 14.7], [-236.7, -15.1, 9.4, 14.7], [-228.8, -27.8, 9.2, 14.6], [-217.9, -38.1, 9, 14.5], [-204.8, -45.3, 8.7, 14.4],
  [-190.2, -49, 8.5, 14.3], [-175.3, -48.8, 8.3, 14.3], [-160.4, -46.2, 8.1, 14.2], [-145.5, -45.9, 7.8, 14.1], [-130.8, -49.3, 7.6, 14], [-117.5, -56.2, 7.4, 14], [-106.3, -66.1, 7.1, 14], [-97.1, -78, 7, 14],
  [-86.8, -89, 6.9, 14], [-74.5, -97.5, 6.8, 14], [-60.7, -103.4, 6.7, 14], [-46, -106.3, 6.7, 14], [-31, -105.5, 6.6, 14], [-17.3, -99.5, 6.5, 14], [-6.8, -88.9, 6.4, 14.1], [-1.1, -75.1, 6.4, 14.4],
  [0, -60.1, 6.3, 14.6], [0, -45.1, 6.2, 14.8], [0, -30.1, 6.1, 15], [0, -15, 6.1, 15],
  ],
  falls: [{ from: 42.3, to: 48 }], gaps: [{ from: 43.25, to: 45.25 }], edges: [], bridges: [], tunnels: [], canyons: [], biomes: [],
  ramps: [{ u: 42.55, h: 2.9, w: 1.06 }], boxes: [5.5, 24, 49.5, 88], pads: [{ u: 1.2, d: 0 }], hurdles: [],
  hazards: [{ type: 'boulders', look: 'drum', from: 15, to: 30, n: 2 }, { type: 'ball', look: 'lamp', u: 100, w: 1.1 }],
  // Round by the old red bridge: longer, no leap, and quiet.
  ways: [{ name: 'The Red Bridge', from: 36.6, to: 60, bot: 0.16, boxes: [0.5], bridges: [{ from: 0.36, to: 0.66 }], points: [[-277, 236, 41, 11], [-287, 282, 39.5, 10.5], [-319, 319, 37, 10], [-368, 337, 33.5, 10], [-420, 343, 30, 10], [-470, 348, 26.5, 10.5], [-514, 341, 24, 11], [-545, 312, 22.4, 11.5], [-550, 276, 21.2, 12]] }],
  marks: { town: [8, 42], jump: 44.2, gorge: [43, 46], dragon: [50, 112], home: 113 },
};

// THE DRAGON. Ninety metres of paper and road signs that winds down the hill in front of the pack. It's slower than you are, so you catch it, ride
// through it, and come out ahead of it. Its back rises and dips: go under the arches, or round the side.
// world.rs = [metres ridden at its head, is it out, laps it has done, -]. Where every part of it is follows from those and the clock.
export const WYRM = { len: 92, parts: 24, speed: 27, wide: 1.75, back: 95 };
export const wyrm = (track) => { const m = track.def.marks.dragon; return { a: m[0] * track.length, b: m[1] * track.length }; };
// One place along the body, q metres behind the head: lane 0..1 across, and how high its belly is off the road.
export const coil = (prog, q, t) => { const p = prog - q; return { d: Math.sin(p * 0.062 + t * 0.55) * 0.66, h: Math.max(-1.2, Math.sin(p * 0.115 - t * 0.5) * 4.6 - 0.4) * Math.min(1, (q + 4) / 18) }; };
const LOW = 2.3; // a rider's hat clears it above this

export const dragonRule = {
  item: 'dragonhead',
  step(world, dt) {
    const S = world.rs, L = world.track.length, { a, b } = wyrm(world.track); let lead = -1e9; for (const r of world.racers) if (!r.finT && r.prog > lead) lead = r.prog;
    if (S[1]) { S[0] += WYRM.speed * dt; if (S[0] - WYRM.len > S[2] * L - L + b) S[1] = 0; }
    else if (S[2] < world.laps && lead > S[2] * L + a - WYRM.back) { S[0] = S[2] * L + a + 40; S[2]++; S[1] = 1; world.emit('dragon', world.racers.find((r) => r.place === 1)); }
  },
  rider(world, r, dt, at, path) {
    const S = world.rs; let v = 0;
    if (r.auxT > 0) { r.auxT = Math.max(0, r.auxT - dt); v += 7; // wearing the head: anyone in front gets shouldered out of the way
      if (!world.predict) for (const q of world.racers) { if (q === r || q.finT || q.down || (q.way | 0) !== (r.way | 0)) continue; const g = world.gap(r, q); if (g < -1 || g > 7 || Math.abs(q.d - r.d) > 3.6 || world.safe(q) || q.shoved > world.time - 1.2) continue; q.shoved = world.time; const sg = q.d >= r.d ? 1 : -1; q.kx -= at.tz * sg * 15; q.kz += at.tx * sg * 15; world.hit(q, 'shoe', r.i, 'dragon'); } }
    if (!S[1] || path.id || world.predict || r.finT || r.y - at.y > 2.6 || r.bitten > world.time - 5) return v; // one bump a pass, then it lets you be
    const L = world.track.length; let q = S[0] - r.prog; q -= Math.round((q - WYRM.len / 2) / L) * L; if (q < -1 || q > WYRM.len) return v;
    const c = coil(S[0], q, world.time), gap = r.d - c.d * at.hw; if (c.h < LOW && Math.abs(gap) < WYRM.wide + 0.7) { const sg = gap >= 0 ? 1 : -1, was = r.invT; if (r.auxT > 0) return v; r.bitten = world.time; if (world.hit(r, 'tumble', -1, 'dragon') || was > 0) { const push = was > 0 ? 40 * dt : 13; r.kx -= at.tz * sg * push; r.kz += at.tx * sg * push; } }
    else if (c.h >= LOW && Math.abs(gap) < 2 && r.under !== Math.floor(S[0] / 30)) { r.under = Math.floor(S[0] / 30); world.boost(r, 0.45, 8); world.emit('boost', r, { k: 'vault' }); } // right under an arch
    return v;
  },
  steer(world, r) { // bots look twelve metres on and go round
    const S = world.rs, L = world.track.length; if (!S[1]) return null; let q = S[0] - r.prog - 9; q -= Math.round((q - WYRM.len / 2) / L) * L; if (q < -14 || q > WYRM.len) return null; const c = coil(S[0], q, world.time + 0.25); return c.h > LOW + 0.5 ? null : { d: c.d * world.track.at(r.s, {}).hw, w: 4 };
  },
  say(world, r) { const S = world.rs; if (!S[1] || r.way) return ''; const L = world.track.length; let q = S[0] - WYRM.len - r.prog; q -= Math.round(q / L) * L; return q > 0 && q < 90 ? 'Dragon! Under the arches or round it' : ''; },
  use(world, r) { r.auxT = 3; r.aux = 1; world.boost(r, 0.6, 12); },
};
