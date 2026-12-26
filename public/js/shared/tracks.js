// The twelve trails. Corner posts are [x, z, height, halfWidth, bendRadius] in metres, up the page = +z.
// Places along the main trail are written in posts: 3.5 = halfway between post 3 and post 4. Places on a branch are fractions of it (0 to 1).
// `size` stretches the drawing (not the bends), which is how each map's race time is tuned. surf k: 1 mud 2 water 3 rock 4 planks 5 snow 6 grass 7 sand/salt 8 ice.
import { trace } from './track.js';
const K = (list, k) => (list || []).map((r) => ({ ...r, k }));
function trail(m) {
  const g = m.size || 1, W = m.wide || 13, big = (p) => [p[0] * g, p[1] * g, p[2] || 0, p[3] || W, p[4] || 60], points = m.points.map(big), { at, length } = trace(points, true);
  const u = (v) => { v = ((v % at.length) + at.length) % at.length; const i = Math.floor(v), a = at[i], b = i + 1 < at.length ? at[i + 1] : length; return (a + (b - a) * (v - i)) / length; };
  const fix = (r) => { if (r.path) return r; const o = { ...r }; for (const k of ['from', 'to', 'u']) if (o[k] !== undefined) o[k] = u(o[k]); return o; }, all = (l) => (l || []).map(fix), num = (w) => (Array.isArray(w) ? w.map(u) : w);
  const wet = (w) => (w.type === 'river' ? { ...w, pts: w.pts.map(([x, z, h]) => [x * g, z * g, h]) } : { ...w, x: w.x * g, z: w.z * g, rx: w.rx * g, rz: w.rz * g }), dip = (l) => K(l, 2);
  return {
    ...m, theme: m.id, laps: 2, points, wide: W, water: (m.water || []).map(wet),
    canyons: all(m.canyons), tunnels: all(m.tunnels), bridges: all(m.bridges), arches: num(m.arches || []), town: fix(m.town || { from: -0.4, to: 0.7 }), fords: all(m.fords), cuts: all(m.cuts),
    surf: [...all(m.surf), ...dip(all(m.fords))], ramps: all(m.ramps), hazards: all(m.hazards), puddles: all(m.puddles), landmarks: (m.landmarks || []).map((l) => (l.x !== undefined ? { ...l, x: l.x * g, z: l.z * g } : fix(l))), cavern: all(m.cavern),
    boxes: num(m.boxes), hurdles: num(m.hurdles), pads: num(m.pads),
    branches: m.branches.map((b) => ({ ...b, from: u(b.from), to: u(b.to), points: b.points && b.points.map((p) => [p[0] * g, p[1] * g, p[2], p[3], p[4]]), fords: [...(b.fords || []), ...(b.ice || [])], surf: [...(b.surf || []), ...dip(b.fords), ...K(b.ice, 8)] })),
  };
}
export const TRACKS = [
  trail({
    id: 'sundown', name: 'Sundown Mesa', blurb: 'Wide sweepers, a red canyon, cattle on the trail.', seed: 7, wide: 14, ground: 0,
    sky: { sunDir: [-0.75, 0.2, 0.62], time: 18.6, weather: 'clear' },
    points: [[0, 0, 0, 14.5], [0, 260, 1, 14, 110], [190, 370, 6, 14, 110], [390, 250, 12, 13.5, 100], [590, 360, 14, 13.5, 100], [800, 260, 13, 14, 110], [790, 40, 9, 14, 90], [600, -40, 6, 14, 80], [640, -230, 9, 14, 90], [470, -370, 5, 14, 100], [250, -250, 2, 14, 100], [0, -300, 0, 14.5, 90]],
    canyons: [{ from: 3.2, to: 4.7, h: 30 }], arches: [2.55, 8.5], ramps: [{ u: 5.6, h: 2.8 }, { u: 9.5, h: 2.8 }],
    hazards: [{ type: 'cows', u: 10.5, n: 4 }],
    branches: [
      { type: 'route', name: 'Rim Trail', from: 2.2, to: 5.4, points: [[410, 425, 20], [615, 455, 26], [780, 390, 21]], surf: [{ k: 3, from: 0.2, to: 0.85 }] },
      { type: 'shortcut', name: "Smuggler's Slot", from: 5.8, to: 8.2, points: [[725, -95, 10]], canyons: [{ from: 0.25, to: 0.8 }], surf: [{ k: 7, from: 0.15, to: 0.85 }] },
      { type: 'secret', name: "Prospector's Camp", from: 8.5, to: 10, off: 46, secret: 0.5 },
    ],
    landmarks: [{ type: 'town', u: 0.2, d: 40, size: 50 }, { type: 'saloon', u: 0.35, d: -32, size: 10 }, { type: 'windmill', u: 11.4, d: 40, size: 6 }, { type: 'butte', x: 200, z: 120, size: 60 }, { type: 'butte', x: 460, z: -160, size: 70 }, { type: 'camp', path: 3, u: 0.5, d: 14, size: 8 }],
  }),
  trail({
    id: 'redriver', name: 'Red River Crossing', blurb: 'Two splashing fords, or the covered bridge.', seed: 11, ground: 0, size: 0.89,
    sky: { sunDir: [0.8, 0.24, 0.3], time: 7, weather: 'fog' },
    points: [[0, -200, 3], [260, -200, 3, 13, 100], [380, -20, 3, 13, 90], [380, 180, 4, 13, 90], [560, 300, 9, 13, 90], [760, 200, 5, 13, 90], [800, -60, 3, 13, 90], [960, -180, 6, 13, 80], [900, -360, 9, 13, 90], [660, -420, 7, 13, 100], [450, -330, 5, 13, 90], [220, -420, 6, 13, 100], [-120, -400, 4, 13, 90], [-170, -200, 3, 13, 70]],
    water: [{ type: 'river', y: 0, pts: [[-400, 90, 24], [-100, 40, 26], [150, 110, 24], [380, 80, 22], [600, 100, 22], [782, 70, 22], [1000, 130, 26], [1250, 80, 28]] }],
    fords: [{ from: 2.36, to: 2.64 }, { from: 5.4, to: 5.6 }],
    surf: [{ k: 6, from: 3.5, to: 4.6 }, { k: 1, from: 9.2, to: 9.8 }], ramps: [{ ford: 1, h: 2.8 }, { u: 11.5, h: 2.6 }],
    hazards: [{ type: 'cows', u: 10.5, n: 3 }], puddles: [{ from: 2.7, to: 3.2, n: 3 }, { from: 5.7, to: 6.3, n: 3 }, { from: 12, to: 12.8, n: 4 }],
    branches: [
      { type: 'route', name: 'Covered Bridge', from: 1.5, to: 4.7, points: [[485, -105, 5], [640, -45, 8, 11, 62], [640, 160, 8, 11, 55]], bridges: [{ from: 0.5, to: 0.8 }] },
      { type: 'shortcut', name: 'Cattle Path', from: 7.75, to: 9.8, points: [[800, -310, 8], [640, -335, 7]], surf: [{ k: 1, from: 0.33, to: 0.7 }] },
      { type: 'secret', surf: [{ k: 1, from: 0.2, to: 0.4 }], name: 'Old Ferry Landing', from: 5.95, to: 7.25, off: 44, secret: 0.5 },
    ],
    landmarks: [{ type: 'church', u: 0.75, d: 36, size: 9 }, { type: 'big_tree', x: 480, z: 200, size: 10 }, { type: 'big_tree', x: 560, z: -200, size: 12 }, { type: 'covered_bridge', path: 1, u: 0.61, size: 40 }, { type: 'ferry_wreck', path: 3, u: 0.5, d: 16, size: 8 }, { type: 'dock', x: 470, z: 50, size: 8 }, { type: 'barn', u: 11.7, d: 38, size: 12 }, { type: 'town', u: 0.2, d: -40, size: 40 }],
  }),
  trail({
    id: 'deadman', name: "Dead Man's Pass", blurb: 'Climb the cliff, cross the trestle over the start.', seed: 23, wide: 12.5, ground: 0, size: 0.82,
    sky: { sunDir: [0.35, 0.55, -0.6], time: 14, weather: 'storm' },
    points: [[0, 0, 0], [0, 230, 2, 12.5, 70], [-150, 330, 14, 12, 70], [-330, 310, 26, 12, 70], [-480, 390, 36, 12, 70], [-630, 300, 46, 12, 70], [-610, 110, 52, 12, 70], [-420, 50, 54, 12, 70], [-150, 70, 53, 11.5, 90], [170, 80, 49, 12, 90], [330, 180, 43, 12, 70], [480, 90, 35, 12, 60], [440, -110, 25, 12, 70], [235, -150, 18, 12, 60], [235, -335, 10, 12, 70], [60, -400, 3, 12.5, 80], [0, -250, 0, 12.5, 80]],
    canyons: [{ from: 12.2, to: 13.2, h: 34 }], bridges: [{ from: 7.4, to: 8.8 }], ramps: [{ u: 9.5, h: 2.6 }, { u: 14.9, h: 2.6 }, { u: 0.6, h: 2.4 }],
    surf: [{ k: 3, from: 2.2, to: 6.8 }], hazards: [{ type: 'carts', path: 1, from: 0.35, to: 0.7, n: 3 }],
    branches: [
      { type: 'route', name: 'The Old Mine', from: 2.3, to: 5.7, points: [[-310, 190, 26], [-390, 140, 34], [-490, 215, 43]], tunnels: [{ from: 0.33, to: 0.74 }] },
      { type: 'shortcut', name: 'Goat Ledge', from: 11.7, to: 14.3, hurdles: 0, points: [[345, -225, 18]], surf: [{ k: 3, from: 0.15, to: 0.85 }] },
      { type: 'secret', name: "Hangtown Overlook", from: 9.15, to: 10.7, off: 42, secret: 0.5 },
    ],
    landmarks: [{ type: 'water_tower', u: 0.5, d: -30, size: 5 }, { type: 'camp', path: 3, u: 0.5, d: 14, size: 7 }, { type: 'rockfall', path: 2, u: 0.5, d: 16, size: 6 }, { type: 'town', u: 0.25, d: 38, size: 34 }, { type: 'trestle', u: 8.1, size: 60 }, { type: 'mine_entrance', path: 1, u: 0.33, size: 9 }, { type: 'mine_entrance', path: 1, u: 0.74, size: 9 }, { type: 'headframe', x: -360, z: 230, size: 10 }],
  }),
  trail({
    id: 'snakegulch', name: 'Rattlesnake Gulch', blurb: 'Twisting slots under a natural bridge.', seed: 31, wide: 12, ground: 7, size: 0.9,
    sky: { sunDir: [0.12, 0.97, 0.15], time: 12, weather: 'clear' },
    points: [[0, 0, 0], [0, 210, 0, 12, 60], [140, 310, 1, 12, 50], [290, 220, 1, 12, 50], [330, 60, 0, 12, 55], [620, 30, 2, 12, 60], [780, 130, 7, 12, 55], [740, 310, 12, 12, 60], [570, 360, 16, 12, 55], [480, 230, 18, 12, 50], [490, -130, 13, 12, 60], [600, -220, 8, 12, 50], [565, -360, 4, 12, 55], [410, -400, 2, 12, 55], [260, -440, 1, 12, 60], [110, -400, 0, 12, 55], [0, -270, 0, 12, 70]],
    canyons: [{ from: 2.3, to: 4.9, h: 26 }, { from: 11.2, to: 13.6, h: 24 }], bridges: [{ from: 9.32, to: 9.7 }], surf: [{ k: 3, from: 6, to: 9.95 }], ramps: [{ u: 5.4, h: 2.4 }, { u: 10.3, h: 2.4 }],
    branches: [
      { type: 'route', name: 'The Rim', from: 9.78, to: 14.75, points: [[400, -215, 14], [278, -85, 14], [138, -228, 12], [222, -338, 6]] },
      { type: 'shortcut', name: 'Snake Slot', from: 6.75, to: 8.55, points: [[655, 300, 13]], canyons: [{ from: 0.2, to: 0.8 }] },
      { type: 'secret', name: 'Rattler Den', from: 0.6, to: 2.2, off: 40, secret: 0.5 },
    ],
    landmarks: [{ type: 'boulder', u: 2.6, d: 21, size: 5 }, { type: 'boulder', u: 12.4, d: -21, size: 6 }, { type: 'skull', path: 3, u: 0.5, d: 12, size: 4 }, { type: 'butte', x: 200, z: 60, size: 45 }, { type: 'wagon_wreck', u: 5.5, d: 24, size: 4 }, { type: 'natural_bridge', u: 9.51, size: 40 }],
  }),
  trail({
    id: 'blacktimber', name: 'Black Timber', blurb: 'Fog, mud and the old logging camp.', seed: 43, ground: 0, size: 0.91,
    sky: { sunDir: [-0.5, 0.42, 0.5], time: 9, weather: 'fog' },
    points: [[0, 0, 0], [0, 240, 1, 13, 70], [120, 360, 5, 13, 60], [110, 520, 10, 13, 60], [260, 620, 14, 13, 70], [440, 560, 18, 13, 70], [480, 400, 21, 13, 55], [640, 330, 23, 13, 60], [820, 400, 20, 13, 70], [930, 260, 15, 13, 70], [850, 90, 9, 13, 60], [670, 60, 5, 13, 55], [600, -110, 3, 13, 60], [420, -130, 2, 13, 50], [330, -290, 1.5, 13, 60], [130, -290, 1, 13, 60], [0, -180, 0, 13, 60]],
    water: [{ type: 'river', y: 0, pts: [[380, 800, 9], [350, 590, 9], [330, 400, 10], [290, 200, 10], [230, 0, 11], [260, -150, 11], [230, -290, 11], [240, -500, 12]] }],
    bridges: [{ from: 4.35, to: 4.65 }], fords: [{ from: 14.4, to: 14.6 }], surf: [{ k: 1, from: 6.3, to: 7 }, { k: 1, from: 12.2, to: 12.8 }],
    ramps: [{ u: 8.5, h: 2.5 }, { ford: 0, h: 2.6 }, { u: 15.5, h: 2.4 }], puddles: [{ from: 1.2, to: 1.8, n: 3 }, { from: 7.2, to: 7.8, n: 3 }, { from: 15.2, to: 15.8, n: 3 }],
    branches: [
      { type: 'route', name: 'Sawmill Road', from: 9.7, to: 13.6, points: [[840, -70, 10], [740, -190, 8], [560, -260, 5]] },
      { type: 'shortcut', name: 'Log Flume', from: 4.72, to: 8, points: [[560, 545, 20], [700, 490, 23]], surf: [{ k: 4, from: 0.25, to: 0.75 }] },
      { type: 'secret', name: "Trapper's Cabin", from: 2.1, to: 3.8, off: 44, secret: 0.5 },
    ],
    landmarks: [{ type: 'cabin', path: 3, u: 0.5, d: 14, size: 6 }, { type: 'flume', path: 2, u: 0.5, size: 60 }, { type: 'log_pile', u: 11.5, d: 24, size: 6 }, { type: 'log_pile', path: 1, u: 0.35, d: 18, size: 6 }, { type: 'camp', u: 0.4, d: 34, size: 12 }, { type: 'sawmill', path: 1, u: 0.5, d: 28, size: 14 }],
  }),
  trail({
    id: 'ghost', name: 'Ghost Town Midnight', blurb: 'Square corners, a graveyard and the night train.', seed: 41, wide: 12.5, ground: 0,
    sky: { sunDir: [0.5, 0.5, -0.55], time: 0, weather: 'fog' },
    points: [[0, 0, 0], [0, 220, 0, 12.5, 45], [-180, 220, 1, 12.5, 45], [-180, 400, 3, 12.5, 45], [-380, 400, 4, 12.5, 50], [-380, 240, 4, 12.5, 40], [-540, 220, 5, 12.5, 45], [-560, 20, 6, 12.5, 50], [-400, -40, 6, 12.5, 45], [-380, -200, 5, 12.5, 45], [-560, -260, 6, 12.5, 45], [-540, -420, 5, 12.5, 50], [-340, -440, 3, 12.5, 50], [-220, -330, 1, 12.5, 45], [-110, -420, 0, 12.5, 45], [0, -330, 0, 12.5, 50]],
    canyons: [{ from: 9.3, to: 10.8, h: 22 }], ramps: [{ u: 7.5, h: 2.5 }, { u: 11.5, h: 2.5 }, { u: 15.4, h: 2.5 }], hazards: [{ type: 'train', u: 6.5, period: 15 }],
    branches: [
      { type: 'route', name: 'Graveyard', pads: 3, from: 0.55, to: 3.75, points: [[0, 380, 2], [-70, 450, 4], [-240, 455, 5]] },
      { type: 'shortcut', name: 'Undertaker Alley', from: 5.45, to: 7.35, points: [[-468, 115, 6]] },
      { type: 'secret', name: 'Boot Hill', from: 12.2, to: 14, off: 40, secret: 0.5 },
    ],
    landmarks: [{ type: 'graveyard', path: 1, u: 0.55, d: 26, size: 20 }, { type: 'church', path: 1, u: 0.72, d: 26, size: 9 }, { type: 'saloon', u: 0.4, d: 30, size: 10 }, { type: 'town', u: 0.2, d: -36, size: 40 }, { type: 'station', u: 6.7, d: 30, size: 10 }, { type: 'water_tower', u: 6.3, d: 28, size: 5 }, { type: 'graveyard', path: 3, u: 0.5, d: 14, size: 9 }, { type: 'dead_tree', u: 8.5, d: 24, size: 6 }],
  }),
  trail({
    id: 'widowspeak', name: "Widow's Peak", blurb: 'Switchbacks into the blizzard, ice below.', seed: 59, wide: 12.5, ground: 5, size: 0.88,
    sky: { sunDir: [-0.6, 0.22, -0.5], time: 17.5, weather: 'snow' },
    points: [[0, 0, 0], [0, 200, 5, 12.5, 70], [130, 290, 12, 12.5, 60], [430, 290, 30, 13.5, 56], [430, 408, 36, 13.5, 56], [200, 413, 50, 13.5, 56], [200, 530, 56, 13.5, 56], [480, 550, 72, 12.5, 70], [650, 420, 78, 12, 60], [700, 230, 70, 12, 70], [640, 60, 56, 12.5, 60], [740, -90, 42, 12.5, 60], [640, -240, 28, 12.5, 60], [440, -230, 18, 12.5, 60], [330, -360, 9, 12.5, 60], [110, -340, 2, 12.5, 60], [0, -220, 0, 12.5, 60]],
    bridges: [{ from: 8.35, to: 8.75 }], ramps: [{ u: 7.5, h: 2.4 }, { u: 14.5, h: 2.4 }], water: [{ type: 'lake', x: 430, z: -110, rx: 115, rz: 50, y: 29, frozen: true }],
    branches: [
      { type: 'route', name: 'Frozen Lake', from: 9.75, to: 13.85, points: [[600, -65, 43], [485, -130, 32, 13], [355, -95, 29, 13], [305, -215, 18]], ice: [{ from: 0.35, to: 0.72, soft: 75 }] },
      { type: 'shortcut', name: 'Avalanche Chute', from: 0.7, to: 2.5, points: [[170, 215, 12]] },
      { type: 'secret', name: 'Ice Cave', from: 6.2, to: 7.2, off: -42, secret: 0.5 },
    ],
    landmarks: [{ type: 'rope_bridge', u: 8.55, size: 24 }, { type: 'cabin', u: 7.4, d: 26, size: 7 }, { type: 'mine_entrance', path: 3, u: 0.5, d: 14, size: 6 }, { type: 'crystal', path: 3, u: 0.42, d: 11, size: 3 }, { type: 'shack', path: 1, u: 0.75, d: 20, size: 5 }, { type: 'town', u: 0.2, d: 36, size: 30 }],
  }),
  trail({
    id: 'hangman', name: "Hangman's Bayou", blurb: 'Boardwalks, black water and fireflies.', seed: 61, ground: 0, size: 0.82,
    sky: { sunDir: [0.3, 0.6, 0.5], time: 23, weather: 'fog' },
    points: [[0, 0, 1.5], [0, 200, 1.5, 13, 80], [-130, 330, 1.5, 13, 80], [-90, 500, 2, 13, 70], [90, 580, 2, 13, 80], [270, 490, 1.5, 13, 70], [240, 320, 1.5, 13, 60], [380, 210, 2, 13, 70], [560, 300, 2, 13, 80], [720, 190, 2, 13, 80], [670, 10, 1.5, 13, 70], [490, -30, 1.5, 13, 60], [470, -200, 1.5, 13, 70], [620, -310, 2, 13, 60], [520, -460, 2, 13, 70], [320, -420, 1.5, 13, 80], [180, -290, 1.5, 13, 60], [0, -230, 1.5, 13, 60]],
    ramps: [{ u: 7.6, h: 2.4 }, { u: 15.4, h: 2.5 }], surf: [{ k: 1, from: 2.2, to: 2.9 }, { k: 1, from: 11.2, to: 11.8 }], puddles: [{ from: 0.8, to: 1.8, n: 4 }, { from: 14.2, to: 15.8, n: 5 }],
    branches: [
      { type: 'route', name: 'Boardwalk', from: 4.8, to: 9.9, points: [[420, 470, 3], [480, 390, 3], [640, 405, 3], [800, 290, 3], [780, 110, 3]], bridges: [{ from: 0.2, to: 0.75 }] },
      { type: 'shortcut', name: 'Gator Run', from: 11.7, to: 13.9, points: [[532, -328, 1.5]] },
      { type: 'secret', name: 'Witch Shack', from: 1.2, to: 3, off: 42, secret: 0.5 },
    ],
    landmarks: [{ type: 'boardwalk', path: 1, u: 0.45, size: 200 }, { type: 'shack', path: 3, u: 0.5, d: 13, size: 5 }, { type: 'shack', path: 1, u: 0.3, d: 16, size: 5 }, { type: 'shack', path: 1, u: 0.65, d: -16, size: 5 }, { type: 'big_tree', u: 7.5, d: 28, size: 10 }, { type: 'big_tree', u: 12.5, d: 28, size: 10 }, { type: 'dock', path: 1, u: 0.5, d: 18, size: 6 }],
  }),
  trail({
    id: 'boomtown', name: 'Boomtown Blaze', blurb: 'The oil town is burning. Ride through it.', seed: 67, ground: 0, size: 0.89,
    sky: { sunDir: [0.4, 0.35, 0.5], time: 21, weather: 'embers' },
    points: [[0, 0, 0, 14], [0, 300, 0, 14, 55], [200, 330, 2, 13, 50], [240, 500, 4, 13, 55], [430, 540, 6, 13, 55], [530, 390, 6, 13, 50], [400, 260, 5, 13, 50], [530, 120, 4, 13, 50], [740, 140, 6, 13, 55], [860, 10, 8, 13, 60], [780, -160, 8, 13, 55], [590, -140, 6, 13, 50], [500, -290, 4, 13, 50], [300, -260, 2, 13, 45], [210, -400, 1, 13, 50], [0, -380, 0, 14, 60]],
    ramps: [{ u: 8.5, h: 2.6 }, { u: 15.4, h: 2.8 }, { u: 4.4, h: 2.4 }],
    branches: [
      { type: 'route', name: 'Burning Street', from: 9.9, to: 13.8, points: [[690, -290, 8], [550, -400, 5], [380, -410, 3]] },
      { type: 'shortcut', name: 'Rooftops', from: 4.8, to: 7.45, points: [[590, 255, 11]] },
      { type: 'secret', name: 'Bank Vault', surf: [{ k: 1, from: 0.35, to: 0.6 }], from: 2.2, to: 3.8, off: -42, secret: 0.5 },
    ],
    landmarks: [{ type: 'burning_derrick', u: 8.5, d: 34, size: 9 }, { type: 'burning_derrick', path: 1, u: 0.5, d: 24, size: 9 }, { type: 'derrick', u: 5.5, d: 30, size: 8 }, { type: 'derrick', u: 9.5, d: -34, size: 8 }, { type: 'derrick', u: 0.8, d: 34, size: 8 }, { type: 'burning_building', path: 1, u: 0.3, d: 20, size: 9 }, { type: 'burning_building', path: 1, u: 0.4, d: -20, size: 9 }, { type: 'burning_building', path: 1, u: 0.7, d: 20, size: 9 }, { type: 'oil_tank', u: 10.6, d: 30, size: 8 }, { type: 'town', u: 0.2, d: -38, size: 40 }, { type: 'building', path: 2, u: 0.5, d: 18, size: 8 }, { type: 'building', path: 3, u: 0.5, d: 14, size: 7 }],
  }),
  trail({
    id: 'boneflats', name: 'Bone Flats', blurb: 'Flat out across the salt, through the ribs.', seed: 71, wide: 19, ground: 7, size: 0.8,
    sky: { sunDir: [0.3, 0.75, 0.4], time: 13, weather: 'dust' },
    points: [[0, 0, 0], [0, 330, 0, 19, 170], [270, 520, 2, 19, 150], [600, 400, 4, 18, 160], [880, 520, 3, 19, 140], [1060, 280, 1, 19, 150], [880, 60, 3, 19, 130], [960, -200, 5, 19, 140], [700, -380, 2, 19, 160], [420, -230, 1, 18, 150], [160, -400, 0, 18, 100], [0, -300, 0, 19, 90]],
    ramps: [{ u: 3.5, h: 3 }, { u: 8.5, h: 3 }],
    branches: [
      { type: 'route', name: 'The Ribcage', from: 1.95, to: 4.1, points: [[440, 590, 3], [740, 600, 3]] },
      { type: 'shortcut', name: 'Skull Gap', from: 5.9, to: 8.1, points: [[800, -170, 4]] },
      { type: 'secret', name: 'Dry Well', w: 6.5, lead: 34, from: 8.7, to: 10, off: 52, secret: 0.5 },
    ],
    landmarks: [{ type: 'ribcage', path: 1, u: 0.5, size: 90 }, { type: 'skull', path: 2, u: 0.5, d: 25, size: 14 }, { type: 'buffalo_skeleton', u: 2.6, d: 34, size: 8 }, { type: 'buffalo_skeleton', u: 9.4, d: -34, size: 8 }, { type: 'skull', u: 0.5, d: 40, size: 10 }, { type: 'wagon_wreck', path: 3, u: 0.5, d: 14, size: 4 }, { type: 'windmill', path: 3, u: 0.55, d: 16, size: 5 }],
  }),
  trail({
    id: 'thunder', name: 'Thunder Prairie', blurb: 'Buffalo, rain and a washed-out bridge.', seed: 73, wide: 14, ground: 6, size: 1.01,
    sky: { sunDir: [0.5, 0.4, 0.4], time: 16, weather: 'storm' },
    points: [[0, 0, 3], [0, 260, 8, 14, 100], [-170, 380, 14, 14, 90], [-380, 310, 6, 14, 90], [-560, 420, 9, 14, 90], [-760, 330, 14, 14, 90], [-770, 110, 9, 14, 90], [-590, 10, 4, 14, 80], [-620, -170, 4, 14, 80], [-460, -310, 6, 14, 90], [-250, -220, 13, 14, 90], [-90, -340, 9, 14, 70], [0, -240, 4, 14, 70]],
    water: [{ type: 'river', y: 0, pts: [[-440, 700, 20], [-470, 365, 18], [-430, 180, 18], [-470, -50, 18], [-540, -240, 18], [-600, -500, 22]] }],
    fords: [{ from: 3.38, to: 3.62, soft: 75 }, { from: 8.38, to: 8.62 }], ramps: [{ ford: 0, h: 3.2 }, { u: 5.6, h: 2.8 }], hazards: [{ type: 'cows', skin: 'buffalo', u: 9.5, n: 5 }],
    puddles: [{ from: 0.3, to: 1.2, n: 4 }, { from: 4.8, to: 5.6, n: 4 }, { from: 7.1, to: 8, n: 3 }, { path: 1, from: 0.3, to: 0.7, n: 3 }],
    branches: [
      { type: 'route', name: 'South Pasture', from: 8.75, to: 11.5, points: [[-400, -375, 8], [-230, -415, 12], [-85, -405, 9]] },
      { type: 'shortcut', name: 'Buffalo Jump', from: 4.7, to: 6.7, points: [[-705, 205, 11]] },
      { type: 'secret', name: 'Storm Cellar', from: 1.3, to: 2.8, off: -46, secret: 0.5 },
    ],
    landmarks: [{ type: 'barn', u: 0.4, d: 38, size: 12 }, { type: 'windmill', path: 1, u: 0.4, d: 24, size: 6 }, { type: 'barn', path: 1, u: 0.55, d: 26, size: 12 }, { type: 'shack', path: 3, u: 0.5, d: 14, size: 5 }, { type: 'big_tree', x: -300, z: 60, size: 12 }, { type: 'telegraph', u: 5.5, d: 24, size: 40 }, { type: 'wagon', u: 2.5, d: 26, size: 4 }],
  }),
  trail({
    id: 'goldfever', name: 'Gold Fever', blurb: 'Down the great mine, out through the waterfall.', seed: 79, ground: 0, size: 0.955,
    sky: { sunDir: [-0.3, 0.6, -0.7], time: 11, weather: 'clear' },
    points: [[0, 0, 20], [0, 200, 18, 13, 60], [160, 260, 12, 13, 55], [330, 150, 4, 13, 55], [405, 365, -4, 13, 55], [600, 355, -12, 13, 50], [640, 160, -16, 13, 55], [500, 60, -20, 13, 50], [540, -110, -20, 13, 55], [720, -150, -16, 13, 55], [760, -330, -10, 13, 60], [580, -430, -4, 13, 60], [390, -350, 2, 13, 55], [270, -470, 10, 13, 55], [80, -430, 16, 13, 60], [0, -290, 20, 13, 60]],
    tunnels: [{ from: 1.7, to: 10.4 }], cavern: [{ from: 1.7, to: 10.4, w: 34, h: 26 }], ramps: [{ u: 10.6, h: 2.6 }, { u: 13.5, h: 2.6 }, { u: 0.6, h: 2.4 }], water: [{ type: 'lake', x: 625, z: 0, rx: 60, rz: 50, y: -21 }],
    hazards: [{ type: 'carts', from: 7.2, to: 7.9, n: 2 }],
    branches: [
      { type: 'route', name: 'Lake Shore', from: 4.85, to: 9.6, points: [[690, 325, -13], [790, 215, -15], [795, 80, -18], [730, -20, -19], [830, -130, -16]], tunnels: [{ from: 0, to: 1 }] },
      { type: 'shortcut', name: 'Cart Rails', w: 7.2, from: 2.3, to: 3.75, hurdles: 0, points: [[315, 248, 4]], tunnels: [{ from: 0, to: 1 }] },
      { type: 'secret', name: 'Mother Lode', from: 11.2, to: 13, off: -38, secret: 0.5 },
    ],
    landmarks: [{ type: 'mine_entrance', u: 1.72, size: 15 }, { type: 'waterfall', u: 10.4, size: 34 }, { type: 'headframe', u: 1.2, d: 30, size: 10 }, { type: 'ore_crusher', u: 6.5, d: 26, size: 8 }, { type: 'crystal', path: 1, u: 0.5, d: 18, size: 5 }, { type: 'crystal', path: 1, u: 0.7, d: -18, size: 5 }, { type: 'island', x: 625, z: 0, size: 14 }, { type: 'camp', path: 3, u: 0.5, d: -16, size: 5 }, { type: 'town', u: 0.2, d: 38, size: 34 }],
  }),
];
export const trackById = (id) => TRACKS.find((t) => t.id === id) || TRACKS[0];
