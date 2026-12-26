// The big five. Drawn full size. Every place along these trails is given in control points, so 4.5 is halfway between points 4 and 5
// and nothing slides about when a bend gets reshaped. byPoint() turns them into the lap fractions the engine wants.
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function byPoint(def) {
  const P = def.points, n = P.length, cum = [0]; let L = 0, last = P[0];
  for (let i = 0; i < n; i++) for (let k = 1; k <= 60; k++) { const q = [0, 1].map((e) => cr(P[(i + n - 1) % n][e], P[i][e], P[(i + 1) % n][e], P[(i + 2) % n][e], k / 60)); L += Math.hypot(q[0] - last[0], q[1] - last[1]); cum.push(L); last = q; }
  const u = (p) => { const f = p * 60, i = Math.min(n * 60 - 1, Math.floor(f)); return (cum[i] + (cum[i + 1] - cum[i]) * (f - i)) / L; };
  const range = (r) => ({ ...r, from: u(r.from), to: u(r.to) }), one = (r) => ({ ...r, u: u(r.u) }), out = { ...def, boxes: def.boxes.map(u), pads: def.pads.map(one), ramps: def.ramps.map(one), hurdles: (def.hurdles || []).map(one), hazards: def.hazards.map((h) => (h.at ? { ...h, at: h.at.map((q) => (Array.isArray(q) ? [u(q[0]), q[1]] : u(q))) } : h.from !== undefined ? range(h) : one(h))) };
  for (const k of ['biomes', 'river', 'falls', 'ice', 'gaps', 'edges', 'bridges', 'canyons', 'tunnels', 'glide', 'sink', 'wind', 'cuts']) out[k] = (def[k] || []).map(range);
  out.marks = Object.fromEntries(Object.entries(def.marks || {}).map(([k, v]) => [k, Array.isArray(v) ? v.map(u) : u(v)])); return out;
}
const base = { laps: 2, raw: true, nobarrels: true, cuts: [], arches: [], town: null };
export const WORLDS = [
  { ...base, // Pyramid, Petra, Colosseum, Great Wall, stone heads. In that order, at a gallop.
    id: 'wonders', name: 'Eight Wonders', blurb: 'Through a pyramid, over the Great Wall, round the Colosseum.', theme: 'wonders', seed: 57,
    points: [
      [0, -150, 0, 14], [0, -75, 0, 14], [0, 0, 0, 12.5], [0, 75, 0, 12.5], [2, 140, 0.5, 13], [36, 200, 3, 12.5], [100, 208, 5, 12], [138, 160, 7, 12], [118, 102, 9, 12], [156, 56, 11, 12], [218, 74, 12, 12],
      [276, 52, 12, 14], [318, 8, 12, 15], [316, -52, 12, 15], [270, -92, 12, 14], [212, -98, 14, 12.5], [168, -146, 21, 12], [190, -208, 28, 12], [150, -262, 34, 12], [84, -262, 38, 12], [36, -310, 36, 12], [-30, -322, 31, 12],
      [-82, -278, 25, 12], [-146, -272, 18, 12.5], [-190, -222, 11, 12.5], [-172, -158, 6, 12.5], [-216, -104, 3, 13], [-196, -40, 1, 13], [-132, -30, 0, 13], [-94, -84, 0, 13], [-88, -154, 0, 13], [-48, -206, 0, 13.5], [-8, -205, 0, 14],
    ],
    biomes: [{ from: 14.6, to: 23.6, k: 'green' }], tunnels: [{ from: 1.86, to: 3.62, style: 'tomb' }], canyons: [{ from: 5.9, to: 10.3, h: 40 }], bridges: [{ from: 15.4, to: 23.2, style: 'wall' }], gaps: [{ from: 19.72, to: 20.0 }],
    boxes: [1.35, 8.5, 14.6, 24.4], pads: [{ u: 0.7, d: 0 }, { u: 11.6, d: 0.7 }, { u: 17.5, d: 0 }, { u: 25.4, d: -0.6 }, { u: 30.6, d: 0.4 }], ramps: [{ u: 4.05, h: 3, w: 1.06 }, { u: 19.5, h: 3, w: 1.06 }, { u: 29.6, h: 2.4 }], hurdles: [{ u: 10.7, d: -0.4, w: 0.42 }, { u: 28.4, d: 0.4, w: 0.42 }],
    hazards: [{ type: 'ball', look: 'axe', u: 2.45, w: 1.5 }, { type: 'ball', look: 'axe', u: 2.85, w: 1.5, ph: 1.6 }, { type: 'ball', look: 'axe', u: 3.25, w: 1.5, ph: 3.2 }, { type: 'bulls', look: 'chariot', from: 11.2, to: 14.2, n: 3 }, { type: 'trees', look: 'moai', at: [25.2, 25.9, 26.5, 27.4, 27.9] }],
    marks: { pyramid: 2.75, treasury: 10.45, arena: 12.6, towers: [15.4, 17, 18.6, 21.2, 23.2], henge: 29.6, palace: 31.4 },
  },
  { ...base, // Whoops, a worm, a bowl the size of a stadium, and a gallop down something's ribcage.
    id: 'dunes', laps: 3, name: 'Sandworm Sea', blurb: 'Mind the sand. It is minding you.', theme: 'dunes', seed: 83,
    points: [
      [0, -160, 5, 14], [0, -95, 9, 14], [0, -30, 4, 14], [8, 35, 9, 13.5], [40, 96, 4, 13.5], [102, 118, 9, 13.5], [156, 82, 5, 13.5], [166, 16, 5, 14], [210, -36, 5, 14], [274, -30, 9, 13.5], [322, 18, 16, 13.5], [384, 34, 23, 14],
      [436, -6, 26, 14], [440, -72, 23, 14], [392, -118, 15, 13.5], [326, -110, 8, 12.5], [272, -146, 5, 12], [272, -208, 4, 12], [316, -256, 4, 12], [294, -316, 5, 12.5], [230, -336, 8, 13], [166, -318, 10, 13], [102, -336, 9, 13], [36, -346, 12, 13], [-26, -318, 8, 13], [-44, -258, 5, 13.5], [-18, -210, 4, 14],
    ],
    canyons: [{ from: 15.3, to: 19.2, h: 34 }], sink: [{ from: 4.35, to: 4.95, d: 5.5, w: 5, k: 'sand' }, { from: 9.25, to: 9.85, d: -5.5, w: 5, k: 'sand' }, { from: 16.3, to: 16.9, d: -5, w: 4.6, k: 'sand' }, { from: 24.3, to: 24.95, d: 5.5, w: 5.4, k: 'sand' }], glide: [], falls: [],
    boxes: [1.6, 9, 14.4, 23.4], pads: [{ u: 0.6, d: 0 }, { u: 11.4, d: -0.7 }, { u: 13.3, d: -0.7 }, { u: 18.4, d: 0.5 }, { u: 26, d: 0 }], ramps: [{ u: 1.02, h: 2.6, w: 1.06 }, { u: 3.04, h: 2.6, w: 1.06 }, { u: 5.02, h: 2.2, w: 1.06 }, { u: 14.02, h: 3, w: 1.06 }, { u: 23, h: 2.6, w: 1.06 }], hurdles: [],
    hazards: [{ type: 'worms', at: [6.6, 7.4, 8.2] }, { type: 'boulders', look: 'ballbug', from: 10.2, to: 13.8, n: 3 }, { type: 'worms', at: [24.4, 25.3, 26.2] }],
    marks: { ribs: [19.8, 22.4], jaws: 15.1, colossus: 12.5, oasis: 7.3, ship: 4.4 },
  },
  { ...base, // The whole race is underground. Down the big shaft, across the fire, and all the way back up.
    id: 'mine', name: 'The Motherlode', blurb: 'Down the great shaft and over the lava.', theme: 'mine', seed: 71,
    points: [
      [0, -150, 48, 13], [0, -80, 48, 13], [0, -10, 47.5, 13], [24, 52, 46.5, 12.5], [84, 78, 45.5, 12.5], [150, 72, 44, 12.5], [214, 72, 42, 12.5], [266, 46, 38, 12.5], [286, 0, 33, 12.5], [266, -46, 28, 12.5], [220, -66, 23, 12.5], [172, -48, 18, 12.5], [150, -2, 13, 12.5],
      [168, 46, 8.5, 12.5], [216, 72, 5, 12.5], [278, 84, 3, 13], [322, 128, 2, 13], [306, 190, 2, 13], [246, 212, 2, 13], [196, 176, 2, 13], [134, 180, 2, 13], [88, 222, 3, 13], [24, 214, 5, 13], [-24, 168, 8, 12.5],
      [-86, 172, 12, 12.5], [-132, 126, 17, 12.5], [-112, 64, 22, 12.5], [-150, 12, 27, 12.5], [-212, -8, 31, 12.5], [-232, -70, 35, 12.5], [-188, -118, 39, 12.5], [-126, -120, 42, 12.5], [-90, -174, 45, 12.5], [-40, -210, 47, 13], [-6, -198, 48, 13],
    ],
    tunnels: [{ from: 3.5, to: 4.9 }], bridges: [{ from: 5.0, to: 10.2, style: 'trestle' }, { from: 16.6, to: 17.35, style: 'trestle' }, { from: 29.2, to: 30.6, style: 'trestle' }], gaps: [{ from: 29.9, to: 30.16 }], sink: [{ from: 15.3, to: 15.8, d: -6, w: 4.6, k: 'lava' }, { from: 18.2, to: 18.75, d: 6, w: 4.8, k: 'lava' }, { from: 20.2, to: 20.7, d: -6, w: 4.8, k: 'lava' }],
    boxes: [1.5, 11.6, 19.6, 27.6], pads: [{ u: 0.6, d: 0 }, { u: 7.5, d: 0.7 }, { u: 9.5, d: 0.7 }, { u: 21.5, d: 0.5 }, { u: 26.5, d: -0.5 }, { u: 32.5, d: 0.6 }], ramps: [{ u: 14.55, h: 2.4 }, { u: 29.68, h: 3, w: 1.06 }], hurdles: [{ u: 2.6, d: -0.4, w: 0.42 }, { u: 31.4, d: 0.4, w: 0.42 }],
    hazards: [{ type: 'carts', from: 3.2, to: 5.6, n: 3 }, { type: 'strikes', look: 'stalactite', from: 11.9, to: 14.3, n: 4 }, { type: 'vents', look: 'lava', u: 17.6, n: 3 }, { type: 'shrooms', at: [[22.4, -0.5], [22.9, 0.5], [23.5, -0.5], [24.1, 0.45], [24.7, -0.5]] }, { type: 'boulders', look: 'rock', from: 25, to: 28.8, n: 3 }],
    marks: { shaft: [7, 11], lava: [15, 21], glow: [21.6, 25], town: 0.4, digger: 20.4 },
  },
  { ...base, // Down the river, off the edge of the world, and island to island on the updraught.
    id: 'falls', laps: 3, name: 'Skyfall Jungle', blurb: 'Off the great falls and glide between floating islands.', theme: 'jungle', seed: 37,
    points: [
      [0, -150, 34, 13], [0, -80, 34, 13], [0, -12, 33, 13], [-24, 48, 32, 13], [-80, 78, 31, 13], [-138, 72, 30, 13], [-186, 114, 29, 13], [-178, 178, 28, 13], [-124, 212, 27, 13], [-60, 200, 26.5, 13], [4, 212, 26, 13],
      [66, 222, 24, 15], [128, 214, 22, 15], [186, 188, 20, 15], [230, 144, 18, 15], [252, 86, 16, 15], [252, 24, 13, 15], [246, -36, 9, 14], [214, -88, 6, 13], [156, -94, 5, 13], [112, -52, 5, 13], [62, -86, 6, 13], [74, -146, 8, 12.5], [128, -178, 10, 12.5], [146, -238, 14, 12.5], [104, -286, 20, 12.5], [42, -286, 27, 12.5], [4, -240, 32, 13],
    ],
    biomes: [{ from: 0, to: 27.99, k: 'green' }], river: [{ from: 3.7, to: 10.25 }], bridges: [{ from: 10.3, to: 16.95, style: 'isle' }], edges: [{ from: 10.4, to: 16.85 }], gaps: [{ from: 10.42, to: 10.88 }, { from: 12.36, to: 12.8 }, { from: 14.4, to: 14.82 }, { from: 16.22, to: 16.57 }], glide: [{ from: 10.2, to: 16.9 }], tunnels: [{ from: 19.55, to: 20.5, style: 'trunk' }],
    boxes: [1.5, 7.5, 12.1, 21.6], pads: [{ u: 0.7, d: 0 }, { u: 12.1, d: 0 }, { u: 15.62, d: 0 }, { u: 23.4, d: 0.5 }], ramps: [{ u: 10.25, h: 2.6, w: 1.06 }, { u: 12.19, h: 2.6, w: 1.06 }, { u: 14.23, h: 2.6, w: 1.06 }, { u: 16.05, h: 2.6, w: 1.06 }, { u: 24.6, h: 2.4 }], hurdles: [{ u: 2.4, d: 0.4, w: 0.42 }, { u: 26.4, d: -0.4, w: 0.42 }],
    hazards: [{ type: 'logs', from: 4.1, to: 9, n: 4 }, { type: 'vents', look: 'geyser', u: 18.35, n: 3 }, { type: 'trees', look: 'chomp', at: [20.9, 21.3, 22.2, 22.8, 23.7, 24.1, 25.2] }, { type: 'shrooms', at: [[19, 0.55], [21.1, -0.5], [22.5, 0.5]] }],
    marks: { rim: 10.3, tree: 20.0, isles: [10.4, 16.7], ruins: [0.8, 26.8], behind: 18.9 },
  },
  { ...base, // Above the weather, until you jump into it.
    id: 'storm', laps: 3, name: 'Thunderhead Pass', blurb: 'Gales, lightning, and a leap off the summit.', theme: 'storm', seed: 19,
    points: [
      [0, -150, 40, 13], [0, -80, 40, 13], [0, -10, 41, 13], [28, 50, 43, 12.5], [88, 68, 47, 12.5], [138, 26, 52, 12.5], [198, 18, 57, 12.5], [240, 66, 62, 12.5], [302, 74, 67, 12.5], [350, 30, 72, 12.5], [356, -34, 77, 12.5], [312, -82, 82, 12.5], [250, -84, 85, 13], [206, -92, 86, 13],
      [118, -134, 50, 14], [88, -190, 45, 13], [110, -250, 42, 12.5], [170, -270, 40, 12.5], [224, -238, 39, 12.5], [280, -266, 38, 12.5], [288, -330, 36, 12.5], [238, -374, 35, 12.5], [174, -362, 35, 12.5], [118, -396, 36, 12.5], [54, -386, 37, 12.5], [10, -340, 38, 12.5], [0, -276, 39, 12.5], [0, -212, 40, 13],
    ],
    biomes: [{ from: 6.4, to: 14.4, k: 'snow' }], falls: [{ from: 12.7, to: 14.6 }], glide: [{ from: 12.9, to: 14.4 }], wind: [{ from: 8.3, to: 11.4 }], bridges: [{ from: 5.1, to: 6.2, style: 'rope' }, { from: 8.6, to: 11.2, style: 'ridge' }, { from: 18.2, to: 19.1, style: 'rope' }], gaps: [], edges: [], canyons: [{ from: 15.4, to: 17.4, h: 26 }], tunnels: [], ice: [{ from: 7.1, to: 7.9, d: 2, w: 8 }],
    boxes: [1.5, 8.1, 15.5, 22.5], pads: [{ u: 0.6, d: 0 }, { u: 4.5, d: 0.6 }, { u: 12.3, d: 0 }, { u: 19.5, d: -0.6 }, { u: 25.6, d: 0.4 }], ramps: [{ u: 13.0, h: 3, w: 1.06 }, { u: 23.5, h: 2.4 }], hurdles: [{ u: 2.6, d: 0.4, w: 0.42 }, { u: 26.4, d: -0.4, w: 0.42 }],
    hazards: [{ type: 'boulders', look: 'rock', from: 2.9, to: 5, n: 2 }, { type: 'strikes', look: 'bolt', from: 19.2, to: 25.4, n: 9 }, { type: 'snowballs', from: 6.3, to: 8.4, n: 2 }, { type: 'boulders', look: 'rock', from: 15.8, to: 18, n: 2 }],
    marks: { temple: 0.4, summit: 12.9, rods: [19.2, 25.4], bird: 21 },
  },
  { ...base, // One mountain. Up the front of it by every trick in the book, along the knife edge past the horn, and off the top.
    id: 'peak', name: 'Widow\u2019s Horn', blurb: 'Up the mountain, past three moons, and off the top.', theme: 'peak', seed: 64, card: '#1a1f86, #f0508c 46%, #ffd694 90%',
    points: [
      [0, -150, 10, 14], [0, -88, 10, 14], [6, -26, 11, 14], [44, 24, 16, 14], [104, 36, 23, 13.5], [164, 20, 31, 13.5], [214, 54, 39, 13.5], [204, 112, 47, 13.5], [150, 138, 55, 13.5], [90, 134, 63, 13.5],
      [46, 172, 71, 13.5], [66, 226, 79, 13.5], [126, 238, 87, 13.5], [186, 230, 95, 13], [234, 264, 103, 13.5], [226, 322, 111, 13.5], [174, 348, 119, 13], [114, 346, 127, 13], [56, 364, 135, 13], [-4, 384, 142, 13], [-66, 380, 149, 13], [-120, 352, 156, 14.5],
      [-150, 304, 161.5, 14.5], [-156, 280, 158, 14.5], [-168, 232, 116, 15], [-156, 166, 107, 14.5], [-112, 124, 98, 13.5], [-84, 74, 88, 13.5], [-98, 22, 80, 14], [-104, -2, 76, 14], [-126, -46, 45, 14.5], [-172, -84, 37, 13.5], [-168, -142, 28, 13.5], [-112, -166, 20, 13.5], [-66, -212, 12.5, 14], [-14, -210, 10, 14],
    ],
    biomes: [{ from: 0, to: 14.3, k: 'green' }, { from: 14.8, to: 27.6, k: 'snow' }, { from: 30, to: 35.99, k: 'green' }], falls: [{ from: 21.95, to: 24.3 }, { from: 28.4, to: 30.5 }], glide: [{ from: 21.95, to: 24.3 }, { from: 28.0, to: 30.5 }], bridges: [{ from: 4.15, to: 5.25, style: 'timber' }, { from: 13.25, to: 14.75, style: 'trestle' }, { from: 17.75, to: 21.1, style: 'ridge' }], tunnels: [{ from: 11.35, to: 12.55, style: 'mural' }, { from: 15.8, to: 17.05, style: 'ice' }],
    gaps: [{ from: 18.85, to: 19.07 }], edges: [{ from: 19.9, to: 20.6 }], wind: [{ from: 17.9, to: 18.6 }, { from: 20.65, to: 21.5 }], ice: [{ from: 15.1, to: 15.7, d: 3, w: 7 }, { from: 25.1, to: 25.8, d: -3, w: 7.5 }], cuts: [{ from: 2.05, to: 4.0, side: -1, w: 13 }],
    boxes: [1.5, 8.6, 17.5, 26.4], pads: [{ u: 0.6, d: 0 }, { u: 2.7, d: -2 }, { u: 3.2, d: -2 }, { u: 5.6, d: 0.7 }, { u: 10.4, d: -0.7 }, { u: 14.9, d: 0.6 }, { u: 21.3, d: 0 }, { u: 25.3, d: 0.6 }, { u: 31.4, d: -0.5 }],
    ramps: [{ u: 9.4, h: 2.2, w: 0.5 }, { u: 18.63, h: 3, w: 1.06 }, { u: 22.05, h: 3, w: 1.06 }, { u: 28.08, h: 3, w: 1.06 }, { u: 33.4, h: 2.4 }], hurdles: [{ u: 5.45, d: -0.45, w: 0.42 }, { u: 27.3, d: 0.4, w: 0.42 }, { u: 32.2, d: -0.4, w: 0.45 }],
    hazards: [{ type: 'boulders', look: 'rock', from: 5.4, to: 7.6, n: 1 }, { type: 'trees', at: [7.9, 9.0, 9.9] }, { type: 'carts', from: 11.5, to: 13.2, n: 1 }, { type: 'strikes', look: 'stalactite', from: 15.9, to: 17, n: 3 }, { type: 'snowballs', from: 14.9, to: 15.8, n: 1 }, { type: 'snowballs', from: 24.4, to: 27.8, n: 1 }, { type: 'cows', u: 34.1, n: 2 }],
    marks: { river: 4.7, works: 13.1, horn: 19.5, summit: 21.8, village: [31.7, 2.2], walls: [2.4, 5.75, 7.35, 8.3, 10.15, 15.35, 17.45, 24.75, 26.3, 27.6, 31.0, 32.6], sheds: [14.85, 15.7, 24.5, 25.6, 9.2, 9.9, 6.4, 7.2] },
    streams: [{ w: 6, pts: [[172, 100, 27], [160, 66, 22], [164, 22, 17], [186, -30, 12], [226, -88, 8], [272, -140, 6], [310, -170, 5]] }], fall: [174, 28, 47, 106, Math.PI, 5.5],
  },
].map(byPoint);
