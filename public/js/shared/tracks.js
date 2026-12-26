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
    branches: m.branches.map((b) => ({ ...b, from: u(b.from), to: u(b.to), points: b.points && b.points.map((p) => [p[0] * g, p[1] * g, p[2], p[3], p[4]]), surf: [...(b.surf || []), ...dip(b.fords)] })),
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
      { type: 'route', name: 'Rim Trail', from: 2.2, to: 5.4, points: [[400, 440, 22], [620, 470, 28], [780, 400, 22]], surf: [{ k: 3, from: 0.2, to: 0.85 }] },
      { type: 'shortcut', name: "Smuggler's Slot", from: 5.75, to: 8.2, points: [[735, -80, 10]], canyons: [{ from: 0.25, to: 0.8 }], surf: [{ k: 7, from: 0.15, to: 0.85 }] },
      { type: 'secret', name: "Prospector's Camp", from: 8.5, to: 10, off: 46, secret: 0.5 },
    ],
    landmarks: [{ type: 'town', u: 0.2, d: 40, size: 50 }, { type: 'saloon', u: 0.35, d: -32, size: 10 }, { type: 'windmill', u: 11.4, d: 40, size: 6 }, { type: 'butte', x: 200, z: 120, size: 60 }, { type: 'butte', x: 460, z: -160, size: 70 }, { type: 'camp', path: 3, u: 0.5, d: 14, size: 8 }],
  }),
  trail({
    id: 'redriver', name: 'Red River Crossing', blurb: 'Two splashing fords, or the covered bridge.', seed: 11, ground: 0,
    sky: { sunDir: [0.8, 0.24, 0.3], time: 7, weather: 'fog' },
    points: [[0, -200, 3], [260, -200, 3, 13, 100], [380, -20, 3, 13, 90], [380, 180, 4, 13, 90], [560, 300, 9, 13, 90], [760, 200, 5, 13, 90], [800, -60, 3, 13, 90], [960, -180, 6, 13, 80], [900, -360, 9, 13, 90], [660, -420, 7, 13, 100], [450, -330, 5, 13, 90], [220, -420, 6, 13, 100], [-120, -400, 4, 13, 90], [-170, -200, 3, 13, 70]],
    water: [{ type: 'river', y: 0, pts: [[-400, 90, 24], [-100, 40, 26], [150, 110, 24], [380, 80, 22], [600, 100, 22], [782, 70, 22], [1000, 130, 26], [1250, 80, 28]] }],
    fords: [{ from: 2.36, to: 2.64 }, { from: 5.4, to: 5.6 }],
    surf: [{ k: 6, from: 3.5, to: 4.6 }, { k: 1, from: 9.2, to: 9.8 }], ramps: [{ u: 8.6, h: 2.6 }, { u: 11.5, h: 2.6 }],
    hazards: [{ type: 'cows', u: 10.5, n: 3 }], puddles: [{ from: 2.7, to: 3.2, n: 3 }, { from: 5.7, to: 6.3, n: 3 }, { from: 12, to: 12.8, n: 4 }],
    branches: [
      { type: 'route', name: 'Covered Bridge', from: 1.5, to: 4.7, points: [[480, -60, 5], [600, -10, 8], [610, 160, 8]], bridges: [{ from: 0.5, to: 0.72 }] },
      { type: 'shortcut', name: 'Cattle Path', from: 7.6, to: 9.8, points: [[800, -310, 8], [640, -335, 7]], surf: [{ k: 1, from: 0.4, to: 0.6 }] },
      { type: 'secret', name: 'Old Ferry Landing', from: 6.1, to: 7.6, off: 44, secret: 0.5 },
    ],
    landmarks: [{ type: 'covered_bridge', path: 1, u: 0.61, size: 40 }, { type: 'ferry_wreck', path: 3, u: 0.5, d: 16, size: 8 }, { type: 'dock', x: 470, z: 50, size: 8 }, { type: 'barn', u: 11.7, d: 38, size: 12 }, { type: 'town', u: 0.2, d: -40, size: 40 }],
  }),
  trail({
    id: 'deadman', name: "Dead Man's Pass", blurb: 'Climb the cliff, cross the trestle over the start.', seed: 23, wide: 12.5, ground: 0, size: 0.86,
    sky: { sunDir: [0.35, 0.55, -0.6], time: 14, weather: 'storm' },
    points: [[0, 0, 0], [0, 230, 2, 12.5, 70], [-150, 330, 14, 12, 70], [-330, 310, 26, 12, 70], [-480, 390, 36, 12, 70], [-630, 300, 46, 12, 70], [-610, 110, 52, 12, 70], [-420, 50, 54, 12, 70], [-150, 70, 53, 11.5, 90], [170, 80, 49, 12, 90], [330, 180, 43, 12, 70], [480, 90, 35, 12, 60], [440, -110, 25, 12, 70], [270, -160, 18, 12, 60], [260, -330, 10, 12, 70], [60, -400, 3, 12.5, 80], [0, -250, 0, 12.5, 80]],
    canyons: [{ from: 12.2, to: 13.2, h: 34 }], bridges: [{ from: 7.4, to: 8.8 }], ramps: [{ u: 9.5, h: 2.6 }, { u: 14.5, h: 2.6 }],
    surf: [{ k: 3, from: 2.2, to: 6.8 }], hazards: [{ type: 'carts', path: 1, from: 0.35, to: 0.7, n: 3 }],
    branches: [
      { type: 'route', name: 'The Old Mine', from: 2.3, to: 5.7, points: [[-330, 195, 26], [-470, 230, 36]], tunnels: [{ from: 0.33, to: 0.74 }] },
      { type: 'shortcut', name: 'Goat Ledge', from: 11.8, to: 14.2, points: [[350, -230, 18]], surf: [{ k: 3, from: 0.15, to: 0.85 }] },
      { type: 'secret', name: "Hangtown Overlook", from: 14.3, to: 15.8, off: 42, secret: 0.5 },
    ],
    landmarks: [{ type: 'trestle', u: 8.1, size: 60 }, { type: 'mine_entrance', path: 1, u: 0.33, size: 9 }, { type: 'mine_entrance', path: 1, u: 0.74, size: 9 }, { type: 'headframe', x: -360, z: 230, size: 10 }],
  }),
  trail({
    id: 'snakegulch', name: 'Rattlesnake Gulch', blurb: 'Twisting slots under a natural bridge.', seed: 31, wide: 12, ground: 7,
    sky: { sunDir: [0.12, 0.97, 0.15], time: 12, weather: 'clear' },
    points: [[0, 0, 0], [0, 210, 0, 12, 60], [140, 310, 1, 12, 50], [290, 220, 1, 12, 50], [330, 60, 0, 12, 55], [620, 30, 2, 12, 60], [780, 130, 7, 12, 55], [740, 310, 12, 12, 60], [570, 360, 16, 12, 55], [480, 230, 18, 12, 50], [490, -130, 13, 12, 60], [640, -230, 8, 12, 50], [590, -380, 4, 12, 55], [410, -350, 2, 12, 50], [300, -450, 1, 12, 50], [120, -400, 0, 12, 55], [0, -270, 0, 12, 70]],
    canyons: [{ from: 2.3, to: 4.9, h: 26 }, { from: 11.2, to: 13.6, h: 24 }], bridges: [{ from: 9.32, to: 9.7 }], surf: [{ k: 3, from: 6, to: 9.95 }], ramps: [{ u: 5.4, h: 2.4 }, { u: 10.3, h: 2.4 }],
    branches: [
      { type: 'route', name: 'The Rim', from: 10.1, to: 14.6, points: [[400, -220, 16], [300, -300, 16], [330, -400, 10]] },
      { type: 'shortcut', name: 'Snake Slot', from: 6.6, to: 8.7, points: [[650, 280, 12]], canyons: [{ from: 0.2, to: 0.8 }] },
      { type: 'secret', name: 'Rattler Den', from: 0.6, to: 2.2, off: 40, secret: 0.5 },
    ],
    landmarks: [{ type: 'natural_bridge', u: 9.51, size: 40 }],
  }),
  trail({
    id: 'blacktimber', name: 'Black Timber', blurb: 'Fog, mud and the old logging camp.', seed: 43, ground: 0,
    sky: { sunDir: [-0.5, 0.42, 0.5], time: 9, weather: 'fog' },
    points: [[0, 0, 0], [0, 240, 1, 13, 70], [120, 360, 5, 13, 60], [110, 520, 10, 13, 60], [260, 620, 14, 13, 70], [440, 560, 18, 13, 70], [480, 400, 21, 13, 55], [640, 330, 23, 13, 60], [820, 400, 20, 13, 70], [930, 260, 15, 13, 70], [850, 90, 9, 13, 60], [670, 60, 5, 13, 55], [600, -110, 3, 13, 60], [420, -130, 2, 13, 50], [330, -290, 1.5, 13, 60], [130, -290, 1, 13, 60], [0, -180, 0, 13, 60]],
    water: [{ type: 'river', y: 0, pts: [[380, 800, 9], [350, 590, 9], [330, 400, 10], [290, 200, 10], [230, 0, 11], [260, -150, 11], [230, -290, 11], [240, -500, 12]] }],
    bridges: [{ from: 4.35, to: 4.65 }], fords: [{ from: 14.43, to: 14.57 }], surf: [{ k: 1, from: 6.3, to: 7 }, { k: 1, from: 12.2, to: 12.8 }],
    ramps: [{ u: 8.5, h: 2.5 }], puddles: [{ from: 1.2, to: 1.8, n: 3 }, { from: 7.2, to: 7.8, n: 3 }, { from: 15.2, to: 15.8, n: 3 }],
    branches: [
      { type: 'route', name: 'Sawmill Road', from: 9.7, to: 13.6, points: [[840, -70, 10], [740, -190, 8], [560, -260, 5]] },
      { type: 'shortcut', name: 'Log Flume', from: 5.1, to: 8, points: [[640, 470, 24]], surf: [{ k: 4, from: 0.25, to: 0.75 }] },
      { type: 'secret', name: "Trapper's Cabin", from: 2.1, to: 3.8, off: -44, secret: 0.5 },
    ],
    landmarks: [{ type: 'sawmill', path: 1, u: 0.5, d: 28, size: 14 }],
  }),
  trail({
    id: 'ghost', name: 'Ghost Town Midnight', blurb: 'Square corners, a graveyard and the night train.', seed: 41, wide: 12.5, ground: 0,
    sky: { sunDir: [0.5, 0.5, -0.55], time: 0, weather: 'fog' },
    points: [[0, 0, 0], [0, 220, 0, 12.5, 45], [-180, 220, 1, 12.5, 45], [-180, 400, 3, 12.5, 45], [-380, 400, 4, 12.5, 50], [-380, 240, 4, 12.5, 40], [-540, 220, 5, 12.5, 45], [-560, 20, 6, 12.5, 50], [-400, -40, 6, 12.5, 45], [-380, -200, 5, 12.5, 45], [-560, -260, 6, 12.5, 45], [-540, -420, 5, 12.5, 50], [-340, -440, 3, 12.5, 50], [-220, -330, 1, 12.5, 45], [-110, -420, 0, 12.5, 45], [0, -330, 0, 12.5, 50]],
    canyons: [{ from: 9.3, to: 10.8, h: 22 }], ramps: [{ u: 7.5, h: 2.5 }, { u: 11.5, h: 2.5 }], hazards: [{ type: 'train', u: 6.5, period: 15 }],
    branches: [
      { type: 'route', name: 'Graveyard', from: 0.55, to: 3.75, points: [[0, 380, 2], [-70, 480, 4], [-250, 480, 5]] },
      { type: 'shortcut', name: 'Undertaker Alley', from: 5.3, to: 7.2, points: [[-460, 110, 6]] },
      { type: 'secret', name: 'Boot Hill', from: 12.2, to: 14, off: 40, secret: 0.5 },
    ],
  }),
  trail({
    id: 'widowspeak', name: "Widow's Peak", blurb: 'Switchbacks into the blizzard, ice below.', seed: 59, wide: 12.5, ground: 5,
    sky: { sunDir: [-0.6, 0.22, -0.5], time: 17.5, weather: 'snow' },
    points: [[0, 0, 0], [0, 200, 5, 12.5, 70], [130, 290, 12, 12.5, 60], [430, 290, 30, 12.5, 48], [430, 390, 36, 12.5, 48], [200, 395, 50, 12.5, 48], [200, 495, 56, 12.5, 48], [480, 520, 72, 12.5, 70], [650, 420, 78, 12, 60], [700, 230, 70, 12, 70], [640, 60, 56, 12.5, 60], [740, -90, 42, 12.5, 60], [640, -240, 28, 12.5, 60], [440, -230, 18, 12.5, 60], [330, -360, 9, 12.5, 60], [110, -340, 2, 12.5, 60], [0, -220, 0, 12.5, 60]],
    bridges: [{ from: 8.35, to: 8.75 }], ramps: [{ u: 7.5, h: 2.4 }, { u: 14.5, h: 2.4 }], water: [{ type: 'lake', x: 450, z: -85, rx: 120, rz: 55, y: 18, frozen: true }],
    branches: [
      { type: 'route', name: 'Frozen Lake', from: 10.4, to: 13.8, points: [[560, -80, 22], [420, -90, 18], [335, -200, 14]], surf: [{ k: 8, from: 0.22, to: 0.55 }] },
      { type: 'shortcut', name: 'Avalanche Chute', from: 0.7, to: 2.5, points: [[170, 215, 12]] },
      { type: 'secret', name: 'Ice Cave', from: 6.2, to: 7.2, off: -42, secret: 0.5 },
    ],
  }),
  trail({
    id: 'hangman', name: "Hangman's Bayou", blurb: 'Boardwalks, black water and fireflies.', seed: 61, ground: 0, size: 0.9,
    sky: { sunDir: [0.3, 0.6, 0.5], time: 23, weather: 'fog' },
    points: [[0, 0, 1.5], [0, 200, 1.5, 13, 80], [-130, 330, 1.5, 13, 80], [-90, 500, 2, 13, 70], [90, 580, 2, 13, 80], [270, 490, 1.5, 13, 70], [240, 320, 1.5, 13, 60], [380, 210, 2, 13, 70], [560, 300, 2, 13, 80], [720, 190, 2, 13, 80], [670, 10, 1.5, 13, 70], [490, -30, 1.5, 13, 60], [470, -200, 1.5, 13, 70], [620, -310, 2, 13, 60], [520, -460, 2, 13, 70], [320, -420, 1.5, 13, 80], [180, -290, 1.5, 13, 60], [0, -230, 1.5, 13, 60]],
    surf: [{ k: 1, from: 2.2, to: 2.9 }, { k: 1, from: 11.2, to: 11.8 }], puddles: [{ from: 0.8, to: 1.8, n: 4 }, { from: 14.2, to: 15.8, n: 5 }],
    branches: [
      { type: 'route', name: 'Boardwalk', from: 4.8, to: 9.9, points: [[420, 470, 3], [480, 390, 3], [640, 405, 3], [800, 290, 3], [780, 110, 3]], bridges: [{ from: 0.2, to: 0.75 }] },
      { type: 'shortcut', name: 'Gator Run', from: 11.7, to: 13.9, points: [[530, -330, 1.5]] },
      { type: 'secret', name: 'Witch Shack', from: 1.2, to: 3, off: 42, secret: 0.5 },
    ],
  }),
  trail({
    id: 'boomtown', name: 'Boomtown Blaze', blurb: 'The oil town is burning. Ride through it.', seed: 67, ground: 0,
    sky: { sunDir: [0.4, 0.35, 0.5], time: 21, weather: 'embers' },
    points: [[0, 0, 0, 14], [0, 300, 0, 14, 55], [200, 330, 2, 13, 50], [240, 500, 4, 13, 55], [430, 540, 6, 13, 55], [530, 390, 6, 13, 50], [400, 260, 5, 13, 50], [530, 120, 4, 13, 50], [740, 140, 6, 13, 55], [860, 10, 8, 13, 60], [780, -160, 8, 13, 55], [590, -140, 6, 13, 50], [500, -290, 4, 13, 50], [300, -260, 2, 13, 45], [210, -400, 1, 13, 50], [0, -380, 0, 14, 60]],
    ramps: [{ u: 7.5, h: 2.6 }, { u: 15.4, h: 2.8 }],
    branches: [
      { type: 'route', name: 'Burning Street', from: 9.9, to: 13.8, points: [[690, -290, 8], [550, -400, 5], [380, -410, 3]] },
      { type: 'shortcut', name: 'Rooftops', from: 4.8, to: 7.2, points: [[550, 260, 11]] },
      { type: 'secret', name: 'Bank Vault', from: 2.2, to: 3.8, off: -42, secret: 0.5 },
    ],
  }),
  trail({
    id: 'boneflats', name: 'Bone Flats', blurb: 'Flat out across the salt, through the ribs.', seed: 71, wide: 19, ground: 7, size: 0.85,
    sky: { sunDir: [0.3, 0.75, 0.4], time: 13, weather: 'dust' },
    points: [[0, 0, 0], [0, 330, 0, 19, 170], [270, 520, 2, 19, 150], [600, 400, 4, 18, 160], [880, 520, 3, 19, 140], [1060, 280, 1, 19, 150], [880, 60, 3, 19, 130], [960, -200, 5, 19, 140], [700, -380, 2, 19, 160], [420, -230, 1, 18, 150], [160, -400, 0, 18, 100], [0, -300, 0, 19, 90]],
    ramps: [{ u: 3.5, h: 3 }, { u: 8.5, h: 3 }],
    branches: [
      { type: 'route', name: 'The Ribcage', from: 1.95, to: 4.1, points: [[440, 590, 3], [740, 600, 3]] },
      { type: 'shortcut', name: 'Skull Gap', from: 5.9, to: 8.1, points: [[800, -170, 4]] },
      { type: 'secret', name: 'Dry Well', from: 8.7, to: 10, off: 52, secret: 0.5 },
    ],
  }),
  trail({
    id: 'thunder', name: 'Thunder Prairie', blurb: 'Buffalo, rain and a washed-out bridge.', seed: 73, wide: 14, ground: 6, size: 1.08,
    sky: { sunDir: [0.5, 0.4, 0.4], time: 16, weather: 'storm' },
    points: [[0, 0, 3], [0, 260, 8, 14, 100], [-170, 380, 14, 14, 90], [-380, 310, 6, 14, 90], [-560, 420, 9, 14, 90], [-760, 330, 14, 14, 90], [-770, 110, 9, 14, 90], [-590, 10, 4, 14, 80], [-620, -170, 4, 14, 80], [-460, -310, 6, 14, 90], [-250, -220, 13, 14, 90], [-90, -340, 9, 14, 70], [0, -240, 4, 14, 70]],
    water: [{ type: 'river', y: 0, pts: [[-440, 700, 20], [-470, 365, 18], [-430, 180, 18], [-470, -50, 18], [-540, -240, 18], [-600, -500, 22]] }],
    fords: [{ from: 3.38, to: 3.62 }, { from: 8.38, to: 8.62 }], hazards: [{ type: 'cows', skin: 'buffalo', u: 9.5, n: 5 }],
    branches: [
      { type: 'route', name: 'South Pasture', from: 8.75, to: 11.5, points: [[-400, -400, 8], [-230, -440, 12], [-80, -430, 9]] },
      { type: 'shortcut', name: 'Buffalo Jump', from: 4.7, to: 6.7, points: [[-680, 200, 10]] },
      { type: 'secret', name: 'Storm Cellar', from: 1.3, to: 2.8, off: 46, secret: 0.5 },
    ],
  }),
  trail({
    id: 'goldfever', name: 'Gold Fever', blurb: 'Down the great mine, out through the waterfall.', seed: 79, ground: 0,
    sky: { sunDir: [-0.3, 0.6, -0.7], time: 11, weather: 'clear' },
    points: [[0, 0, 20], [0, 200, 18, 13, 60], [160, 260, 12, 13, 55], [330, 180, 4, 13, 55], [420, 330, -4, 13, 55], [600, 330, -12, 13, 50], [640, 160, -16, 13, 55], [500, 60, -20, 13, 50], [540, -110, -20, 13, 55], [720, -150, -16, 13, 55], [760, -330, -10, 13, 60], [580, -430, -4, 13, 60], [390, -350, 2, 13, 55], [270, -470, 10, 13, 55], [80, -430, 16, 13, 60], [0, -290, 20, 13, 60]],
    tunnels: [{ from: 1.7, to: 10.4 }], cavern: [{ from: 1.7, to: 10.4, w: 34, h: 26 }], ramps: [{ u: 12.5, h: 2.6 }], water: [{ type: 'lake', x: 625, z: 0, rx: 60, rz: 50, y: -21 }],
    hazards: [{ type: 'carts', from: 7.2, to: 7.9, n: 2 }],
    branches: [
      { type: 'route', name: 'Lake Shore', from: 5.2, to: 9.6, points: [[760, 230, -14], [800, 80, -18], [730, -20, -19], [830, -130, -16]], tunnels: [{ from: 0, to: 1 }] },
      { type: 'shortcut', name: 'Cart Rails', from: 2.7, to: 4.7, points: [[470, 215, -4]], tunnels: [{ from: 0, to: 1 }] },
      { type: 'secret', name: 'Mother Lode', from: 11.2, to: 13, off: 42, secret: 0.5 },
    ],
  }),
];
export const trackById = (id) => TRACKS.find((t) => t.id === id) || TRACKS[0];
