// Neon Gallows. A drifter's city: quick corners through the market, three stacked slides up the car park with a breather between each,
// two big arcs on the freeway, the leap over the start street, then rooftops, a five-corner tram alley and one long bend home.
export const neon = {
  laps: 3, raw: true, nobarrels: true, cuts: [], arches: [], town: null,
  id: 'neon', name: 'Neon Gallows', blurb: 'A city stacked ten streets high. Outrun the lights.', theme: 'neon', seed: 71, card: '#0d0a1f, #ff2e88 52%, #3dff8a 96%',
  points: [
  [0, 0, 0, 15], [0, 18, 0, 14.9], [0, 35, 0, 14.8], [0, 55, 0, 14.8], [0, 73, 0, 14.7], [0, 92, 0, 14.6], [0, 111, 0, 14.5], [-3, 130, 0, 14.3], [-12, 144, 0, 14],
  [-30, 153, 0, 13.7], [-47, 152, 0, 13.5], [-66, 147, 0, 13.5], [-84, 145, 0, 13.4], [-102, 152, 0, 13.2], [-113, 165, 0, 13.1], [-119, 184, 0.4, 13], [-123, 200, 0.9, 13], [-131, 218, 1, 13],
  [-143, 230, 1, 13], [-161, 238, 1, 13], [-178, 238, 1.2, 13], [-198, 237, 1.9, 13], [-216, 235, 2.4, 13], [-235, 233, 3.1, 13], [-252, 228, 4, 13.1], [-266, 215, 5, 13.1], [-273, 198, 5.9, 13.2],
  [-273, 179, 6.9, 13.3], [-264, 163, 7.8, 13.4], [-250, 151, 8.8, 13.4], [-232, 146, 9.7, 13.5], [-215, 146, 10.7, 13.5], [-195, 146, 11.8, 13.5], [-178, 149, 12.7, 13.5], [-162, 160, 13.8, 13.5], [-154, 175, 14.8, 13.5],
  [-154, 195, 15.9, 13.5], [-162, 210, 16.8, 13.5], [-178, 221, 17.9, 13.5], [-196, 222, 18.9, 13.5], [-213, 219, 19.9, 13.5], [-232, 216, 21, 13.5], [-251, 209, 22, 13.5], [-264, 197, 22.8, 13.5], [-271, 179, 23.8, 13.5],
  [-271, 162, 24.7, 13.5], [-263, 144, 25.7, 13.5], [-250, 133, 26.6, 13.5], [-231, 128, 27.6, 13.5], [-213, 129, 28.8, 13.5], [-194, 129, 29.2, 13.6], [-177, 124, 29.4, 13.7], [-159, 114, 29.6, 13.8], [-146, 102, 29.8, 13.9],
  [-135, 86, 30, 14], [-127, 70, 30, 14], [-114, 57, 30, 14], [-98, 47, 30, 14], [-81, 43, 30, 14], [-62, 43, 30, 14], [-45, 48, 30, 14], [-25, 54, 30, 14], [-9, 59, 29.3, 14],
  [10, 66, 26.8, 14], [26, 72, 24.5, 14], [45, 78, 21.9, 14], [62, 84, 20.3, 14], [80, 90, 19.7, 14], [97, 96, 19.2, 14], [114, 103, 18.3, 14], [128, 118, 17.4, 14], [136, 133, 17, 14],
  [144, 150, 16.9, 14], [155, 165, 16.6, 14], [168, 176, 16.2, 14], [186, 184, 15.9, 14], [206, 187, 15.5, 14], [222, 185, 15.1, 14], [240, 176, 14.4, 14], [251, 162, 13.6, 14], [254, 143, 12.7, 14],
  [250, 125, 11.4, 13.4], [243, 109, 10.3, 12.5], [244, 89, 10.1, 12.5], [250, 73, 9.9, 12.5], [250, 53, 9.3, 12.5], [242, 37, 8.7, 12.5], [226, 26, 8.1, 12.5], [209, 20, 7.6, 12.5], [195, 7, 6.7, 12.5],
  [189, -10, 6, 12.5], [185, -28, 5.7, 12.5], [174, -42, 5.1, 12.5], [155, -50, 4.6, 12.5], [139, -53, 4.3, 12.5], [121, -63, 3.6, 12.5], [108, -75, 3, 13], [95, -87, 2.6, 13.4], [79, -99, 2.1, 13.8],
  [63, -105, 1.7, 14.1], [43, -107, 1.2, 14.4], [25, -103, 0.8, 14.6], [10, -91, 0.5, 14.7], [1, -76, 0.2, 14.9], [0, -58, 0, 15], [0, -37, 0, 15], [0, -20, 0, 15],
  ],
  gaps: [{ from: 61.65, to: 63.35 }], edges: [], bridges: [{ from: 93.6, to: 98.2 }], tunnels: [], canyons: [], biomes: [],
  ramps: [{ u: 61.02, h: 3, w: 1.06 }], boxes: [4.3, 31.1, 59.6, 95.8], pads: [{ u: 1.6, d: 0 }], hurdles: [],
  hazards: [{ type: 'ball', look: 'sign', u: 15.2, w: 1.1 }, { type: 'strikes', look: 'drone', from: 32.5, to: 40.5, n: 3 }, { type: 'boulders', look: 'tram', from: 82, to: 94.5, n: 2 }],
  // Under the rooftops: shorter, tighter, ankle deep. See the water in the rule below.
  ways: [{ name: 'The Drain', from: 66.4, to: 98.8, bot: 0.22, boxes: [0.47], points: [[138, 101, 20.3, 11], [163, 90, 17, 10], [176, 66, 13.8, 10], [170, 44, 12, 10], [149, 34, 11, 10], [120, 41, 9.8, 10], [92, 49, 9, 10], [68, 47, 8.4, 10], [49, 31, 7.9, 10], [46, 8, 7.4, 10], [61, -10, 7, 10], [84, -15, 6.2, 10], [101, -29, 5.6, 10], [103, -52, 4.6, 10], [92, -74, 3.3, 11]] }],
  // Places the scenery hangs things on.
  marks: { market: [6.2, 19.5], park: [22.8, 48.4], freeway: [48.6, 61.6], jump: 62.5, roofs: [65.6, 80.8], alley: [81.2, 95], payday: [97, 103.5] },
};

export const WAVE = { long: 45, fast: 48, push: 6, back: 60, at: [0.4, 0.62, 0.3] }; // the lit strip, and how far round each lap the leader sets it off
const SPRAY = 2.8, WET = [17, 8]; // seconds of paint. How much the drain slows you, riding and sliding

// world.rs: [front of the wave in metres ridden, is it running, waves so far, -]
export const neonRule = {
  item: 'spraycan',
  step(world, dt) { // THE GREEN WAVE starts behind last place and dies the moment it catches the leader
    const S = world.rs, L = world.track.length; let lead = -1e9, last = 1e9; for (const r of world.racers) if (!r.finT) { if (r.prog > lead) lead = r.prog; if (r.prog < last) last = r.prog; }
    if (lead < -1e8) { S[1] = 0; return; }
    if (S[1]) { S[0] += WAVE.fast * dt; if (S[0] >= lead) S[1] = 0; } else if (S[2] < world.laps && lead > (S[2] + WAVE.at[S[2] % 3]) * L) { S[2]++; S[1] = 1; S[0] = last - WAVE.back; }
  },
  rider(world, r, dt, at, path) {
    if (r.aux && r.s < 30) r.aux = 0; // a fresh lap washes the paint off
    if (r.auxT > 0) { const was = r.auxT; r.auxT = Math.max(0, was - dt); if (!world.predict && r.air <= 0 && Math.floor(was / 0.4) !== Math.floor(r.auxT / 0.4) && world.ents.length < 36) world.ents.push({ id: world.nextId = (world.nextId % 60000) + 1, type: 12, s: r.s - 3, d: r.d, h: 0, vs: 0, vd: 0, vh: 0, owner: r.i, target: -1, t: 0, way: r.way | 0 }); }
    let v = 0; const S = world.rs, q = S[0] - r.prog; if (S[1] && q >= 0 && q < WAVE.long && r.place > 1 && !r.finT && !r.down) v += WAVE.push;
    if (path.id && r.air <= 0 && !path.open[r.idx % path.N]) v -= r.drift ? WET[1] : WET[0]; // ankle deep: slide and you skim over it
    return v;
  },
  fancy(world, r, way) { return way.spec.bot + 0.25 * Math.min(1, (r.need || 0) / 120); },
  use(world, r) { r.auxT = SPRAY; },
  ent(world, e, dt, path) { // paint: a skid sideways, and you wear it until the end of the lap
    if (e.t > 13) { e.dead = 1; return; }
    for (const r of world.racers) { if (r.i === e.owner || r.finT || r.air > 0.05 || (r.way | 0) !== (e.way | 0) || Math.abs(path.delta(e.s, r.s)) > 2.6 || Math.abs(r.d - e.d) > 2.6) continue;
      if (!world.hit(r, 'snake', e.owner)) continue; const o = path.at(r.s), sg = r.d > e.d ? 1 : -1; r.kx -= o.tz * sg * 9; r.kz += o.tx * sg * 9; r.aux = e.owner + 1; e.dead = 1; return; }
  },
};
