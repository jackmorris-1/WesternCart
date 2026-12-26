// How each of the twelve maps looks: light, air, sky photo, ground, rock, plants, timber and weather. Keyed by track id.
const turf = (kind, per, tint, size = [0.45, 1], gap = [0.6, 26], more = {}) => ({ kind, turf: true, per, gap, size, tint, pow: 1.9, clump: 0.36, steep: 0.9, low: 0.35, ...more });
const stones = (per, tint, size = [0.18, 0.9], gap = [0.7, 24]) => ({ kind: ['stone_1', 'stone_2', 'stone_3', 'stone_4', 'stone_5', 'stone_6'], per, gap, size, sizePow: 2.6, sink: 0.14, tilt: 0.4, squash: 0.2, tint, steep: 1.4 });
const boulders = (per, tint, size = [1.2, 4.5], gap = [3, 46]) => ({ kind: ['boulder_a', 'boulder_b', 'boulder_c', 'slab_a', 'blocks_a', 'crag_a'], per, gap, size, sizePow: 2, foot: 0.5, sink: 0.12, tilt: 0.3, squash: 0.2, tint, steep: 1.3 });
const crags = (per, tint, size = [7, 16], gap = [16, 90]) => ({ kind: ['cliff_a', 'cliff_b', 'crag_a'], per, gap, size, foot: 0.55, sink: 0.12, tilt: 0.12, squash: 0.2, tint, steep: 2 });
const trees = (kind, per, size, gap, more = {}) => ({ kind, per, size, gap, foot: 0, tilt: 0.05, clump: 0.38, pow: 1.4, steep: 1.1, low: 0.6, ...more });
const brush = (per, tint, kind = ['sage', 'brush'], size = [0.6, 1.35], gap = [0.9, 40]) => ({ kind, per, gap, size, tint, clump: 0.3, steep: 1, low: 0.5 });
const RED = ['#ffffff', '#f3d9cc', '#d9b8a8'];

const base = {
  sky: { tex: 'kloofendal_48d_partly_cloudy', gain: 1, tint: '#ffffff', sat: 1 }, sun: { col: '#fff1dc', k: 3.6 }, hemi: ['#b9cbe6', '#7a5b42', 0.35], exposure: 1, night: false,
  air: { start: 30, reach: 900, low: 0.0012, top: 0, fall: 0.05, max: 0.97, glow: [1, 0.8, 0.5, 0.5] }, grade: { contrast: 1.1, saturation: 0.96, shadows: '#5a6a80', highlights: '#c8a070', split: 0.2, bloom: 0.4, threshold: 1.15, shafts: 0.25, vignette: 0.38, grain: 0.05, ao: 0.8 },
  ground: { base: ['red_sand', '#9a5b3a', 0.9], alt: ['gravelly_sand', '#8a5236', 0.9], road: ['red_dirt_mud_01', '#a8673f', 0.95], mud: ['brown_mud_02', '#4b2f20', 0.9], rock: ['cliff_side', '#a5552f', 0.9] },
  rock: { tex: 'cliff_side', tint: '#a4502c', tint2: '#c98a5c', scale: 7, cover: 0.6, bands: 0.7, streak: 0.6 }, loose: '#a8603c', wood: '#8b6f55', wood2: '#5f4a39', paint: ['#8a5a45', '#8c8a78', '#5f6d6a', '#9a8a68', '#74433a'], accent: '#a3271d', dust: '#c98d5e', dust2: '#7a4a2e', wind: [0.9, 0.35], fence: 0.55, rocks: 0.25, weather: {}, land: {}, flora: [], leafTint: null, lampEvery: 0,
};
const L = {
  sundown: {
    sky: { tex: 'belfast_sunset', gain: 1.0, tint: '#ffe2cc', sat: 1.12 }, sun: { col: '#ffb070', k: 4.4 }, hemi: ['#8f9ccc', '#8a4326', 0.35], exposure: 1.0,
    air: { start: 40, reach: 850, low: 0.0022, top: 4, fall: 0.06, max: 0.94, col: [0.72, 0.36, 0.2], glow: [2.0, 0.95, 0.36] }, grade: { contrast: 1.12, saturation: 1.02, shadows: '#4a5a86', highlights: '#d08a48', split: 0.25, bloom: 0.5, shafts: 0.55 },
    skyline: { type: 'mesa', n: 15, size: 1.1, h: 0.95 }, land: { amp: 9, hills: 34, flat: 7, soft: 40 },
    flora: [crags(1.6, RED), boulders(9, RED), stones(75, RED), brush(34, ['#b9a982', '#a89a70', '#8d8a62']), trees(['cactus1', 'cactus2', 'cactus3'], 5, [0.8, 1.25], [3, 60], { clump: 0.42 }), trees(['dead1', 'dead2'], 1.3, [0.6, 1], [4, 40], { clump: 0 }), trees('quiver', 0.9, [0.8, 1.4], [6, 50], { clump: 0 }), turf('dry', 260, ['#d8b070', '#c29a5c', '#b08850'])],
  },
  redriver: {
    sky: { tex: 'drackenstein_quarry', gain: 1.05, tint: '#ffeccc', sat: 1.0 }, sun: { col: '#ffcf8c', k: 3.9 }, hemi: ['#a9bcd2', '#6b5a34', 0.4], exposure: 1.02,
    air: { start: 18, reach: 470, low: 0.011, top: 3, fall: 0.11, max: 0.95, col: [0.74, 0.6, 0.41], glow: [1.7, 1.1, 0.5] }, grade: { contrast: 1.08, saturation: 1.0, shadows: '#56707a', highlights: '#d9ae62', split: 0.24, bloom: 0.5, shafts: 0.7 },
    ground: { base: ['leafy_grass', '#6f6a34', 0.85], alt: ['forrest_ground_01', '#7d6a42', 0.85], road: ['dirt_floor', '#8f6c48', 0.95], mud: ['brown_mud_03', '#46321f', 0.9], rock: ['rock_face_03', '#8a7156', 0.85] }, wet: { road: 0.15, mud: 0.9, land: 0.1, pools: 0 },
    rock: { tex: 'rock_face_03', tint: '#8f7558', tint2: '#a8875e', scale: 6, cover: 0.9, bands: 0.4, streak: 0.4 }, loose: '#93806a', wood: '#86725a', dust: '#c4a67c', dust2: '#5a4630', skyline: { type: 'hills', h: 130 }, land: { amp: 6, hills: 30, flat: 9 },
    flora: [trees(['cotton1', 'cotton2'], 8, [0.75, 1.35], [6, 85]), { kind: ['bush'], per: 12, gap: [3, 50], size: [0.7, 1.5], tint: ['#b4b070', '#9da05c', '#c2a860'], clump: 0.36, steep: 1 }, { kind: 'reed', per: 60, gap: [0.8, 60], size: [0.7, 1.25], tint: ['#c0b070', '#a8a860'], bank: 1.1, dry: -0.5, wade: true, steep: 1.5, low: 0.4 }, boulders(2.4, null), stones(40, null), trees('dead1', 0.6, [0.7, 1.1], [4, 40], { clump: 0 }), turf('green', 300, ['#b2a85a', '#9c9a4e', '#c8b468'], [0.5, 1.15]), turf('tall', 120, ['#d2bc74', '#b8a45c'], [0.7, 1.4])],
  },
  deadman: {
    sky: { tex: 'farm_field', gain: 0.8, tint: '#dfe6f0', sat: 0.7 }, sun: { col: '#f4ead8', k: 3.4 }, hemi: ['#94a3b8', '#4c4238', 0.35], exposure: 1.0,
    air: { start: 40, reach: 640, low: 0.003, top: -4, fall: 0.03, max: 0.93, col: [0.25, 0.28, 0.32], glow: [0.35, 0.33, 0.28] }, grade: { contrast: 1.2, saturation: 0.78, shadows: '#4c6078', highlights: '#b39c78', split: 0.22, bloom: 0.3, shafts: 0.25, vignette: 0.45 },
    ground: { base: ['dry_ground_rocks', '#77695a', 0.85], alt: ['rocky_trail', '#6c6052', 0.8], road: ['rocky_trail', '#8c7a66', 0.9], mud: ['brown_mud_02', '#40352b', 0.9], rock: ['rock_face', '#776a5e', 0.85] },
    rock: { tex: 'rock_face', tint: '#74685e', tint2: '#988674', scale: 8, cover: 0.45, bands: 0.5, streak: 0.8 }, loose: '#857769', wood: '#75685c', wood2: '#4c4038', dust: '#a8957c', dust2: '#594a3c', skyline: { type: 'peaks', h: 300 }, land: { amp: 10, hills: 60, flat: 4, soft: 46, rough: 1.6 }, rocks: 0.45, fence: 0.35,
    weather: { flash: 14 }, flora: [crags(4, null, [6, 15], [9, 70]), boulders(16, null), stones(95, null), trees(['fir1', 'fir2'], 5, [0.55, 0.95], [5, 80], { clump: 0.46 }), trees(['dead1', 'dead2', 'dead3'], 3.4, [0.7, 1.1], [3, 60], { clump: 0 }), brush(16, ['#8c8a70', '#7c7860']), turf('dry', 130, ['#a89c70', '#8e8660'])],
  },
  snakegulch: {
    sky: { tex: 'kloofendal_48d_partly_cloudy', gain: 0.62, tint: '#eef3ff', sat: 1.1 }, sun: { col: '#fff2dc', k: 4.8 }, hemi: ['#9db4d8', '#b0683c', 0.55], exposure: 0.88,
    air: { start: 60, reach: 1100, low: 0.0015, top: 0, fall: 0.06, max: 0.9, col: [0.6, 0.5, 0.42], glow: [0.4, 0.3, 0.2] }, grade: { contrast: 1.16, saturation: 1.05, shadows: '#6a5a78', highlights: '#d8a468', split: 0.18, bloom: 0.45, shafts: 0.35 },
    ground: { base: ['gravelly_sand', '#b07a4c', 0.9], alt: ['mud_cracked_dry_03', '#bd8a5c', 0.9], road: ['gravelly_sand', '#c08c5e', 0.95], mud: ['mud_cracked_dry_03', '#9a6844', 0.9], rock: ['marble_cliff_03', '#b8693c', 0.9] },
    rock: { tex: 'marble_cliff_03', tint: '#b4582c', tint2: '#dea070', scale: 9, cover: 0.55, bands: 1, streak: 0.7 }, loose: '#b87850', dust: '#dcae7c', dust2: '#96643e', skyline: { type: 'mesa', n: 12, size: 0.9, h: 0.8 }, land: { amp: 10, hills: 30, slot: 0.75 }, rocks: 0.5, fence: 0.25, weather: { beams: true },
    flora: [crags(3, ['#ffffff', '#ffe6cf']), boulders(13, ['#ffffff', '#ffe0c8']), stones(100, ['#ffffff', '#ecd2bc']), brush(30, ['#a8a878', '#8f9466', '#c0b080']), trees(['cactus1', 'cactus2', 'cactus3'], 3, [0.7, 1.1], [3, 50], { clump: 0.4 }), trees('dead2', 1.4, [0.5, 1], [2, 40], { clump: 0 }), turf('dry', 110, ['#d8b878', '#c0a068'])],
  },
  blacktimber: {
    sky: { tex: 'kloofendal_misty_morning', gain: 0.85, tint: '#dfeaf0', sat: 0.6 }, sun: { col: '#ffeccc', k: 2.7 }, hemi: ['#93a8b4', '#2f3226', 0.4], exposure: 1.06,
    air: { start: 8, reach: 190, low: 0.012, top: 2, fall: 0.07, max: 0.96, col: [0.3, 0.36, 0.38], glow: [0.75, 0.68, 0.48] }, grade: { contrast: 1.12, saturation: 0.82, shadows: '#3f5f62', highlights: '#b8b080', split: 0.25, bloom: 0.5, shafts: 1, vignette: 0.45 },
    ground: { base: ['forest_leaves_03', '#4a3b26', 0.8], alt: ['forrest_ground_01', '#47472a', 0.9], road: ['brown_mud_02', '#5a4633', 0.9], mud: ['brown_mud_03', '#33261b', 0.9], rock: ['rock_boulder_dry', '#5f5c54', 0.9] }, wet: { road: 0.55, mud: 1, land: 0.3, pools: 0.55, built: 0.4 },
    rock: { tex: 'rock_boulder_dry', tint: '#5e5c55', tint2: '#75715f', scale: 5, cover: 0.95, bands: 0.2, streak: 0.5, wet: 0.5 }, loose: '#6d6c64', wood: '#6f5f4c', wood2: '#453a2e', dust: '#7d705c', dust2: '#33281d', skyline: { type: 'hills', h: 200 }, land: { amp: 9, hills: 40, flat: 6, soft: 24 }, fence: 0.3, rocks: 0.3, logs: 0.35,
    weather: { motes: 1 }, flora: [trees(['fir1', 'fir2', 'fir3'], 46, [0.75, 1.3], [3.4, 95], { clump: 0.18, pow: 1.25 }), trees('pine', 7, [0.5, 1.1], [2.5, 40]), { kind: 'fern', per: 130, gap: [0.8, 26], size: [0.8, 1.7], tint: ['#9cb070', '#7f9a58'], clump: 0.36, low: 0.3 }, { kind: ['log', 'stump', 'branch_a', 'branch_b'], per: 8, gap: [1.8, 30], size: [1.3, 4], tint: null, sink: 0.05, tilt: 0.1, foot: 0.4 }, boulders(3, null, [1, 3]), stones(24, null), trees(['dead1', 'dead3'], 1.8, [0.8, 1.2], [3, 40], { clump: 0 }), turf('green', 130, ['#7c8448', '#666c3c'], [0.35, 0.8])],
  },
  ghost: {
    sky: { tex: 'kloppenheim_07', gain: 0.115, tint: '#7f9fd8', sat: 0.35, stars: 1, moon: 0.085 }, sun: { col: '#a9c4ff', k: 1.5 }, hemi: ['#6078ac', '#22242e', 0.3], exposure: 1.3, night: true,
    air: { start: 14, reach: 330, low: 0.013, top: 1.5, fall: 0.16, max: 0.96, col: [0.045, 0.065, 0.11], glow: [0.2, 0.27, 0.4] }, grade: { contrast: 1.12, saturation: 0.85, shadows: '#33508c', highlights: '#c89860', split: 0.28, bloom: 0.75, threshold: 0.8, shafts: 0.3, vignette: 0.5 },
    ground: { base: ['dry_ground_rocks', '#6c6257', 0.85], alt: ['forrest_ground_01', '#5e5847', 0.85], road: ['dirt_floor', '#85745f', 0.9], mud: ['brown_mud_02', '#3d342b', 0.9], rock: ['rock_face_03', '#6a6560', 0.85] }, rock: { tex: 'rock_face_03', tint: '#6a6562', tint2: '#837a70', scale: 7, cover: 0.6, bands: 0.4, streak: 0.6 }, loose: '#77716a', wood: '#6e6258', wood2: '#463d37', dust: '#8d8478', dust2: '#4c443c', skyline: { type: 'mesa', n: 12, size: 1, h: 0.8 }, land: { amp: 7, hills: 30 }, lampEvery: 24, fence: 0.65,
    flora: [trees(['dead1', 'dead2', 'dead3'], 5, [0.7, 1.2], [3, 60], { clump: 0 }), boulders(4, null), stones(45, null), brush(26, ['#8a8874', '#74745f']), crags(1.2, null), turf('dry', 210, ['#a89c7c', '#8c8468'], [0.5, 1.15])],
  },
  widowspeak: {
    sky: { tex: 'kloofendal_overcast', gain: 0.62, tint: '#9fbbe4', sat: 0.7 }, sun: { col: '#b9cdf2', k: 1.6 }, hemi: ['#8ba6cf', '#5b6b85', 0.55], exposure: 1.08,
    air: { start: 6, reach: 210, low: 0.002, top: 0, fall: 0.03, max: 0.97, col: [0.2, 0.27, 0.38], glow: [0.14, 0.15, 0.17] }, grade: { contrast: 1.1, saturation: 0.82, shadows: '#3f5f94', highlights: '#c8b8a8', split: 0.26, bloom: 0.5, threshold: 0.95, shafts: 0, vignette: 0.45 },
    ground: { base: ['snow_02', '#b9c6d8', 0.9], alt: ['snow_02', '#a5b4ca', 0.9], road: ['rocky_trail', '#8f8d8f', 0.85], mud: ['brown_mud_02', '#4a4440', 0.9], rock: ['rock_face', '#5c6068', 0.9] }, snow: 0.85, ice: '#7fa9c4', rock: { tex: 'rock_face', tint: '#565a63', tint2: '#6f7279', scale: 8, cover: 0.2, bands: 0.3, streak: 0.5 }, loose: '#6a6e76', wood: '#6b625a', wood2: '#463f3a', dust: '#cdd9ea', dust2: '#8b98ac', skyline: { type: 'peaks', h: 380 }, land: { amp: 9, hills: 70, flat: 4, soft: 42, rough: 1.5 }, rocks: 0.4, fence: 0.4, wind: [2.2, 0.9], lampEvery: 60,
    weather: { snow: 1 }, flora: [trees(['fir1', 'fir2', 'fir3'], 17, [0.6, 1.15], [3.5, 90], { clump: 0.36 }), trees('pine', 5, [0.4, 0.9], [2.5, 40]), crags(4, null, [6, 15], [9, 70]), boulders(10, null), stones(45, null), trees(['dead1', 'dead2'], 1.6, [0.7, 1], [3, 40], { clump: 0 })],
  },
  hangman: {
    sky: { tex: 'kloppenheim_02', gain: 0.12, tint: '#9ad0a8', sat: 0.45, stars: 0.4, moon: 0.06, moonCol: '#e4ffd8' }, sun: { col: '#b4e6b4', k: 1.35 }, hemi: ['#5c8c74', '#1c2618', 0.35], exposure: 1.32, night: true,
    air: { start: 7, reach: 155, low: 0.02, top: 1.8, fall: 0.2, max: 0.97, col: [0.045, 0.085, 0.06], glow: [0.18, 0.28, 0.17] }, grade: { contrast: 1.12, saturation: 0.9, shadows: '#2f6a5a', highlights: '#c0b060', split: 0.3, bloom: 0.8, threshold: 0.7, shafts: 0.4, vignette: 0.5 },
    ground: { base: ['forest_leaves_03', '#443b26', 0.8], alt: ['forrest_ground_01', '#4a4c2c', 0.9], road: ['brown_mud_02', '#63503b', 0.9], mud: ['brown_mud_03', '#33281c', 0.95], rock: ['rock_boulder_dry', '#55584c', 0.9] }, wet: { road: 0.6, mud: 1, land: 0.5, pools: 0.6, built: 0.5 }, rock: { tex: 'rock_boulder_dry', tint: '#55584c', tint2: '#62634f', scale: 5, cover: 1, bands: 0.2, streak: 0.5, wet: 0.6 }, loose: '#5c5f52', wood: '#6a604e', wood2: '#413a2e', dust: '#6d6c56', dust2: '#2c251a', skyline: { type: 'hills', h: 60 }, land: { swamp: 0.55, amp: 2, hills: 8, flat: 4, soft: 16 }, lampEvery: 34, fence: 0.25, rocks: 0.08, logs: 0.35,
    weather: { flies: 1 }, flora: [trees(['cypress1', 'cypress2'], 19, [0.7, 1.25], [3.6, 85], { wade: true, clump: 0.2, dry: -2 }), trees('dead3', 2.6, [0.7, 1.1], [3, 50], { clump: 0, wade: true, dry: -2 }), { kind: 'reed', per: 110, gap: [0.8, 34], size: [0.7, 1.3], tint: ['#8c9454', '#a09a5c'], bank: 0.9, dry: -0.7, wade: true, clump: 0.36, steep: 2, low: 0.4 }, { kind: 'fern', per: 70, gap: [0.6, 20], size: [0.8, 1.8], tint: ['#88a25c', '#6c8a4c'], clump: 0.3, low: 0.3 }, { kind: ['log', 'stump', 'branch_a'], per: 5, gap: [2, 24], size: [1.4, 4], tint: null, foot: 0.4, wade: true, dry: -0.8 }, turf('tall', 130, ['#8c9250', '#727c44'], [0.5, 1.2])],
  },
  boomtown: {
    sky: { tex: 'overcast_soil', gain: 0.16, tint: '#ff9a5c', sat: 0.8, under: [0.85, 0.24, 0.05] }, sun: { col: '#ff9048', k: 1.7 }, hemi: ['#7c5a5c', '#7a3010', 0.4], exposure: 1.2, night: true,
    air: { start: 12, reach: 300, low: 0.007, top: 3, fall: 0.07, max: 0.96, col: [0.16, 0.062, 0.028], glow: [0.75, 0.24, 0.06] }, grade: { contrast: 1.18, saturation: 1.0, shadows: '#4a4866', highlights: '#e0823a', split: 0.3, bloom: 0.85, threshold: 0.9, shafts: 0.5, vignette: 0.5 },
    ground: { base: ['burned_ground_01', '#54463a', 0.9], alt: ['dry_ground_rocks', '#6b5644', 0.9], road: ['dirt_floor', '#80634a', 0.95], mud: ['brown_mud_02', '#2b211a', 0.9], rock: ['dark_rock', '#4c423c', 0.8] }, wet: { road: 0.12, mud: 1, land: 0, pools: 0 }, rock: { tex: 'rock_face_03', tint: '#5c4c42', tint2: '#6c5748', scale: 7, cover: 0.5, bands: 0.4, streak: 0.7 }, loose: '#665850', wood: '#6b5444', wood2: '#33271f', dust: '#8c6a50', dust2: '#3a2a20', skyline: { type: 'mesa', n: 10, size: 0.9, h: 0.7 }, land: { amp: 5, hills: 22 }, fence: 0.6, lampEvery: 40,
    weather: { embers: 1 }, flora: [trees(['dead1', 'dead2', 'dead3'], 4, [0.6, 1.1], [4, 60], { clump: 0 }), boulders(4, null), stones(55, null), brush(12, ['#6a5c48', '#544838']), turf('dry', 110, ['#7c6848', '#5c4c38'])],
  },
  boneflats: {
    sky: { tex: 'rocky_ridge', gain: 0.72, tint: '#fff4e2', sat: 0.55 }, sun: { col: '#fff6e8', k: 4.1 }, hemi: ['#d8dce4', '#cbbda4', 0.5], exposure: 0.82,
    air: { start: 50, reach: 760, low: 0.0035, top: 1, fall: 0.05, max: 0.95, col: [0.86, 0.72, 0.54], glow: [0.7, 0.6, 0.42] }, grade: { contrast: 1.16, saturation: 0.72, shadows: '#7a7488', highlights: '#d8c498', split: 0.16, bloom: 0.55, threshold: 1.3, shafts: 0.35, vignette: 0.36 },
    ground: { base: ['mud_cracked_dry_03', '#cdbda4', 0.92], alt: ['gravelly_sand', '#c2ae92', 0.92], road: ['mud_cracked_dry_03', '#c0a98a', 0.92], mud: ['mud_cracked_dry_03', '#a08a70', 0.9], rock: ['marble_cliff_03', '#a8947c', 0.9], scale: 5, roadScale: 4.4 }, rock: { tex: 'marble_cliff_03', tint: '#a08a72', tint2: '#c4b094', scale: 9, cover: 0.8, bands: 0.7, streak: 0.4 }, loose: '#b4a48c', wood: '#a3978a', wood2: '#6e6358', dust: '#e4d4b8', dust2: '#b09c80', skyline: { type: 'mesa', n: 9, size: 1.3, h: 0.5 }, land: { amp: 2.2, hills: 10, flat: 14, soft: 60, rough: 0.35 }, fence: 0.2, rocks: 0.18, wind: [2, 0.6],
    weather: { wall: true, sand: 1 }, flora: [boulders(3, ['#ffffff', '#f0e4d0']), stones(38, ['#ffffff', '#efe2cc']), trees(['dead1', 'dead2', 'dead3'], 0.9, [0.6, 1.1], [5, 60], { clump: 0 }), brush(5, ['#b8a888', '#a09070'], ['brush']), crags(0.6, null), turf('dry', 24, ['#e0cca0', '#ccb488'])],
  },
  thunder: {
    sky: { tex: 'overcast_soil', gain: 0.62, tint: '#c8d4dc', sat: 0.8 }, sun: { col: '#e8e4cc', k: 1.8 }, hemi: ['#8498a4', '#40442a', 0.45], exposure: 1.08,
    air: { start: 20, reach: 380, low: 0.002, top: 0, fall: 0.04, max: 0.96, col: [0.2, 0.225, 0.225], glow: [0.2, 0.2, 0.14] }, grade: { contrast: 1.16, saturation: 0.84, shadows: '#3f5a68', highlights: '#b0a468', split: 0.24, bloom: 0.35, shafts: 0.15, vignette: 0.46 },
    ground: { base: ['leafy_grass', '#5f6032', 0.85], alt: ['grass_path_3', '#5e5434', 0.85], road: ['brown_mud_02', '#6a543d', 0.9], mud: ['brown_mud_03', '#382a1d', 0.95], rock: ['rock_face_03', '#5f5a50', 0.85] }, wet: { road: 0.8, mud: 1, land: 0.45, pools: 0.7, built: 0.8 }, rock: { tex: 'rock_face_03', tint: '#5f594e', tint2: '#746a58', scale: 6, cover: 0.9, bands: 0.3, streak: 0.5, wet: 0.8 }, loose: '#6c675d', wood: '#685a4a', wood2: '#3f352b', dust: '#7f745f', dust2: '#382b1f', skyline: { type: 'hills', h: 110 }, land: { amp: 9, hills: 26, flat: 7, soft: 34 }, wind: [2.6, 1], fence: 0.4, rocks: 0.12,
    weather: { rain: 1, flash: 7 }, flora: [turf('tall', 620, ['#b0a860', '#98964e', '#c0b070'], [0.7, 1.5], [0.5, 34], { clump: 0.2 }), turf('green', 260, ['#8c9450', '#7a8444'], [0.5, 1]), trees(['cotton1', 'cotton2'], 1.6, [0.7, 1.2], [10, 90], { clump: 0.52 }), { kind: 'bush', per: 6, gap: [3, 50], size: [0.6, 1.3], tint: ['#8a9058', '#787c4a'], clump: 0.42 }, { kind: 'reed', per: 40, gap: [0.8, 60], size: [0.7, 1.2], tint: ['#a8a060'], bank: 1, dry: -0.5, wade: true, steep: 1.5, low: 0.4 }, boulders(2, null), stones(22, null), trees('dead3', 0.5, [0.8, 1.2], [5, 50], { clump: 0 })],
  },
  goldfever: {
    sky: { tex: 'sunflowers', gain: 0.6, tint: '#fff6e0', sat: 1 }, sun: { col: '#fff0cc', k: 4.6 }, hemi: ['#a8bcd8', '#6b5a38', 0.4], exposure: 1.0,
    air: { start: 40, reach: 800, low: 0.0015, top: 0, fall: 0.05, max: 0.93, col: [0.52, 0.52, 0.46], glow: [0.6, 0.5, 0.3] }, grade: { contrast: 1.14, saturation: 1.02, shadows: '#5a5478', highlights: '#dca850', split: 0.24, bloom: 0.7, threshold: 0.95, shafts: 0.45, vignette: 0.42 },
    ground: { base: ['forrest_ground_01', '#75683c', 0.85], alt: ['dry_ground_rocks', '#7f6a4c', 0.85], road: ['rocky_trail', '#8e7452', 0.9], mud: ['brown_mud_02', '#4a3826', 0.9], rock: ['rock_face_03', '#7a644a', 0.9] }, wet: { road: 0.1, mud: 0.9, land: 0, pools: 0 }, rock: { tex: 'rock_face_03', tint: '#7c664c', tint2: '#a08560', scale: 7, cover: 0.8, bands: 0.5, streak: 0.6 }, cave: { tex: 'dark_rock', tint: '#57483a', gold: 1 }, loose: '#87745c', wood: '#7d6248', wood2: '#4c3a2a', dust: '#c0a070', dust2: '#5c4630', skyline: { type: 'peaks', h: 230 }, land: { amp: 10, hills: 50 }, cavern: [0.03, 0.02, 0.012], lampEvery: 0,
    flora: [trees(['fir1', 'fir2'], 9, [0.6, 1.1], [5, 85]), trees(['cotton2'], 2, [0.7, 1.1], [7, 60]), boulders(8, null), crags(2.4, null), stones(60, null), { kind: 'bush', per: 8, gap: [2.5, 40], size: [0.6, 1.2], tint: ['#a8a45c', '#8c944c'], clump: 0.34 }, turf('green', 240, ['#a8a458', '#8e9448'], [0.45, 1])],
  },
};
const cache = {};
export function lookOf(id) {
  if (!L[id]) id = 'sundown'; if (cache[id]) return cache[id]; const q = L[id], o = { ...base, ...q, id };
  for (const k of ['sky', 'air', 'grade', 'ground', 'rock']) o[k] = { ...base[k], ...q[k] }; return (cache[id] = o);
}
export const LOOKS = L;
