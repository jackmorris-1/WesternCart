// Track definitions. Points are [x, z, height, halfWidth]. `u` values are fractions of a lap.
// Lanes (`d`) run from -1 (left edge) to 1 (right edge). side: 1 = right of the trail, -1 = left.
import { WORLDS } from './worlds.js';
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
  { // Desert, down a river, over the falls, through the timber, up the mountain, and a leap home.
    id: 'river', name: 'Widowmaker River', blurb: 'Ride the current, dodge the timber, slide the ice.', theme: 'wild', laps: 2, seed: 29, raw: true, nobarrels: true,
    points: [
      [0, -150, 22, 13], [0, -80, 22, 13], [0, -10, 22, 13], [8, 58, 21.5, 13], [48, 108, 20, 12.5], [108, 112, 18.5, 12.5], [158, 78, 17.5, 12.5], [212, 84, 16.5, 12.5], [248, 130, 16, 12.5], [302, 154, 15.5, 12.5], [354, 126, 15, 12.5], [370, 72, 14.6, 12.5],
      [371, 44, 3, 12.5], [368, -30, 1.5, 13], [330, -90, 2, 12.5], [272, -86, 3, 12], [232, -42, 4, 12], [178, -36, 5, 12], [150, -88, 6, 12], [184, -140, 8, 12], [240, -162, 10, 12],
      [262, -214, 13, 12], [226, -266, 17, 12], [160, -278, 21, 12], [106, -248, 25, 12], [64, -290, 28, 12], [66, -342, 30, 12], [26, -380, 31, 12], [-14, -346, 31, 12], [0, -285, 29, 12.5], [0, -215, 24, 12.5],
    ],
    biomes: [{ from: 0.392, to: 0.672, k: 'green' }, { from: 0.695, to: 0.925, k: 'snow' }], river: [{ from: 0.186, to: 0.408 }], falls: [{ from: 0.352, to: 0.395 }], ice: [{ from: 0.688, to: 0.738, d: 2.5, w: 8 }, { from: 0.768, to: 0.806, d: 2.5, w: 8 }, { from: 0.848, to: 0.905, d: -2, w: 8.5 }],
    streams: [{ w: 7, pts: [[336, 14, -2], [285, 4, -2.4], [240, 14, -2.7], [208, 8, -3], [204, -38, -3.2], [214, -92, -3.5], [262, -124, -3.8], [330, -134, -4.2], [470, -150, -5]] }, { w: 11, deep: 1, pts: [[34, -250, 8], [0, -249, 7.6], [-60, -250, 7], [-160, -240, 6], [-300, -262, 4], [-470, -250, 2]] }],
    boxes: [0.09, 0.262, 0.425, 0.66], pads: [{ u: 0.03, d: 0 }, { u: 0.755, d: 0.6 }, { u: 0.827, d: -0.6 }],
    ramps: [{ u: 0.3525, h: 2.4, w: 1.06 }, { u: 0.9385, h: 3.1, w: 1.06 }], hurdles: [{ u: 0.125, d: 0.45, w: 0.42 }, { u: 0.56, d: -0.4, w: 0.45 }], cuts: [],
    hazards: [{ type: 'logs', from: 0.196, to: 0.342, n: 5 }, { type: 'trees', at: [0.447, 0.475, 0.508, 0.572, 0.603, 0.634] }, { type: 'shrooms', at: [[0.438, -0.55], [0.466, 0.5], [0.498, -0.5], [0.594, 0.5], [0.625, -0.5]] }, { type: 'snowballs', from: 0.7, to: 0.842, n: 4 }],
    gaps: [{ from: 0.9441, to: 0.9573 }], edges: [], bridges: [{ from: 0.527, to: 0.547 }, { from: 0.928, to: 0.969 }], canyons: [{ from: 0.165, to: 0.338, h: 30 }], tunnels: [], arches: [], town: null,
  },
  ...WORLDS,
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
