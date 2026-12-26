// Track definitions. Points are [x, z, height, halfWidth]. `u` values are fractions of a lap.
// Lanes (`d`) run from -1 (left edge) to 1 (right edge). side: 1 = right of the trail, -1 = left.
export const TRACKS = [
  { // A figure of eight that jumps over itself. Drawn full size, so the widening below leaves it alone.
    id: 'rodeo', name: 'Rodeo Ring', blurb: 'Jumps over itself. Bulls run the wrong way.', theme: 'hell', laps: 3, seed: 13, raw: true, nobarrels: true,
    points: [
      [0, -118, 0, 14], [0, -60, 0, 14], [0, 0, 0, 13], [0, 62, 0, 13], [14, 122, 1, 12.5], [62, 152, 3, 12], [108, 128, 5, 12], [106, 82, 6, 12],
      [140, 54, 8, 12], [186, 72, 10, 12], [222, 46, 12, 12], [212, 6, 14, 12.5], [160, -6, 15, 12.5], [100, 0, 15, 12.5], [44, 0, 15, 12.5], [0, 0, 15, 12.5], [-46, 0, 14.5, 12.5],
      [-100, 4, 12, 12.5], [-138, 34, 10, 12], [-182, 28, 9, 12], [-196, -14, 8, 12], [-162, -44, 6, 12], [-120, -58, 5, 12], [-118, -102, 4, 12],
      [-150, -140, 3, 12], [-136, -186, 2, 12], [-90, -204, 1, 12.5], [-38, -202, 0, 13], [-4, -170, 0, 14],
    ],
    boxes: [0.072, 0.317, 0.575, 0.81], pads: [{ u: 0.497, d: 0.96 }, { u: 0.888, d: -0.6 }],
    ramps: [{ u: 0.028, h: 3.2, w: 0.45 }, { u: 0.5249, h: 3.1, w: 1.06 }],
    hurdles: [{ u: 0.137, d: 0.45, w: 0.42 }, { u: 0.638, d: 0, w: 0.55 }, { u: 0.69, d: 0, w: 0.55 }, { u: 0.735, d: -0.4, w: 0.5 }, { u: 0.9, d: 0.35, w: 0.5 }], cuts: [],
    hazards: [{ type: 'vents', u: 0.097, n: 3 }, { type: 'ball', u: 0.445, w: 1.25 }, { type: 'bulls', from: 0.6, to: 0.72, n: 2 }, { type: 'ball', u: 0.955, w: 1.05, ph: 1 }],
    gaps: [{ from: 0.5317, to: 0.5492 }], edges: [{ from: 0.43, to: 0.594 }], bridges: [{ from: 0.425, to: 0.598 }],
    canyons: [{ from: 0.262, to: 0.31, h: 26 }], tunnels: [], arches: [0.41], town: null,
  },
  {
    id: 'sundown', name: 'Sundown Mesa', blurb: 'Wide sweepers, cattle on the trail.', theme: 'sunset', laps: 3, seed: 7,
    points: [
      [0, -120, 0, 12], [0, -35, 0, 12], [0, 55, 1, 12], [22, 128, 4, 11], [85, 160, 7, 11], [145, 125, 8, 11],
      [155, 58, 6, 11], [205, 15, 4, 11], [268, 35, 5, 11], [318, -8, 8, 11], [318, -82, 9, 11], [262, -122, 7, 11],
      [195, -108, 5, 11], [152, -152, 4, 11], [160, -218, 3, 11], [108, -264, 1, 11.5], [40, -252, 0, 12], [4, -195, 0, 12],
    ],
    boxes: [0.105, 0.36, 0.62, 0.87], pads: [{ u: 0.055, d: 0 }, { u: 0.215, d: 0.7 }, { u: 0.24, d: 0.7 }, { u: 0.4, d: 0.4 }, { u: 0.57, d: 0.5 }, { u: 0.93, d: -0.3 }],
    ramps: [{ u: 0.475, h: 2.6 }, { u: 0.735, h: 2.4 }],
    hurdles: [{ u: 0.14, d: -0.45, w: 0.4 }, { u: 0.325, d: 0.4, w: 0.45 }, { u: 0.665, d: 0, w: 0.5 }],
    cuts: [{ from: 0.52, to: 0.6, side: -1, w: 14 }, { from: 0.805, to: 0.885, side: -1, w: 15 }],
    hazards: [{ type: 'cows', u: 0.44, n: 4 }],
    canyons: [{ from: 0.16, to: 0.29, h: 26 }], tunnels: [], bridges: [], arches: [0.31, 0.7], town: { from: 0.955, to: 0.1 },
  },
  {
    id: 'deadman', name: "Dead Man's Pass", blurb: 'Mine carts, a trestle bridge, long drops.', theme: 'noon', laps: 3, seed: 23,
    points: [
      [0, -130, 0, 11], [0, -40, 0, 11], [0, 60, 0, 11], [-14, 132, 1, 10.5], [-66, 178, 4, 10], [-132, 164, 7, 10],
      [-188, 205, 10, 10], [-252, 180, 13, 10], [-268, 110, 16, 10], [-215, 62, 18, 10], [-150, 32, 18.5, 9.5], [-75, 12, 18.5, 9.5], [0, 10, 18.5, 9.5], [80, 10, 18, 9.5],
      [150, 26, 16, 10], [212, -8, 14, 10.5], [208, -78, 11, 10.5], [150, -112, 8, 10.5], [148, -178, 5, 10.5], [92, -226, 2, 10.5], [26, -205, 0.5, 11],
    ],
    boxes: [0.1, 0.3, 0.635, 0.86], pads: [{ u: 0.06, d: 0 }, { u: 0.235, d: 0.5 }, { u: 0.5, d: 0 }, { u: 0.715, d: 0.7 }, { u: 0.74, d: 0.7 }, { u: 0.93, d: 0.4 }],
    ramps: [{ u: 0.675, h: 2.6 }, { u: 0.83, h: 2.4 }],
    hurdles: [{ u: 0.135, d: 0.4, w: 0.45 }, { u: 0.265, d: -0.4, w: 0.4 }, { u: 0.895, d: 0, w: 0.5 }],
    cuts: [{ from: 0.685, to: 0.745, side: -1, w: 9 }],
    hazards: [{ type: 'carts', from: 0.315, to: 0.415, n: 3 }],
    canyons: [{ from: 0.165, to: 0.225, h: 24 }, { from: 0.775, to: 0.82, h: 30 }],
    tunnels: [{ from: 0.33, to: 0.4 }], bridges: [{ from: 0.475, to: 0.61 }], arches: [], town: { from: 0.965, to: 0.055 },
  },
  {
    id: 'ghost', name: 'Ghost Town Midnight', blurb: 'Tight corners. Mind the night train.', theme: 'night', laps: 3, seed: 41,
    points: [
      [0, -105, 0, 11], [0, -20, 0, 11], [0, 70, 0, 11], [-34, 124, 1, 10.5], [-98, 118, 3, 10.5], [-122, 58, 4, 10.5],
      [-84, 2, 3, 10.5], [-102, -58, 2, 10.5], [-168, -58, 2, 10.5], [-204, 0, 4, 10.5], [-264, -14, 6, 10.5], [-288, -80, 7, 10.5],
      [-240, -132, 6, 10.5], [-168, -130, 4, 10.5], [-118, -170, 3, 10.5], [-104, -234, 2, 10.5], [-42, -258, 0, 11], [2, -200, 0, 11],
    ],
    boxes: [0.115, 0.37, 0.62, 0.87], pads: [{ u: 0.06, d: 0 }, { u: 0.245, d: 0.4 }, { u: 0.345, d: -0.4 }, { u: 0.56, d: -0.5 }, { u: 0.7, d: -0.3 }, { u: 0.94, d: 0 }],
    ramps: [{ u: 0.3, h: 2.2 }, { u: 0.515, h: 2.4 }, { u: 0.775, h: 2.4 }],
    hurdles: [{ u: 0.145, d: 0.35, w: 0.4 }, { u: 0.47, d: -0.35, w: 0.45 }, { u: 0.905, d: 0.4, w: 0.4 }],
    cuts: [{ from: 0.53, to: 0.595, side: 1, w: 13 }],
    hazards: [{ type: 'train', u: 0.655, period: 15 }],
    canyons: [{ from: 0.17, to: 0.27, h: 22 }], tunnels: [], bridges: [], arches: [0.73], town: { from: 0.945, to: 0.16 },
  },
];
// Everything above is drawn compact, then opened up so corners and hazards have room to flow into each other.
const WIDE = 1.5;
for (const t of TRACKS) { if (t.raw) continue; t.points = t.points.map(([x, z, y, w]) => [x * WIDE, z * WIDE, y * 1.35, w * 1.22]); t.laps = 2; for (const c of t.cuts) c.w *= 1.25; for (const r of t.ramps) r.h *= 1.2; }
export const trackById = (id) => TRACKS.find((t) => t.id === id) || TRACKS[0];
