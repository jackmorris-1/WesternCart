// Scrap Heaven. Round, through, out of and between dead spaceships that a canyon has grown over.
// The path is a figure of eight: right-handed up round the great engines, over the top of itself inside the liner, left-handed home.
import { clamp, lerp, smooth } from '../track.js';
import { ITEMS } from '../items.js';
export const scrap = {
  laps: 3, raw: true, nobarrels: true, cuts: [], arches: [], town: null,
  id: 'scrap', name: 'Scrap Heaven', blurb: 'Through dead spaceships, and mind the magnet.', theme: 'scrap', seed: 104, card: '#0f6a6b, #f7d52a 52%, #ff7a1a 94%',
  points: [
    [0, 0, 6, 15], [0, 27, 6, 15], [0, 54, 6, 15], [0, 80.9, 6, 15], [0, 107.9, 6, 15], [-3.3, 134.6, 6, 15.3], [-15.5, 158.4, 6, 15.7], [-37.4, 173.6, 6.4, 16],
    [-63.8, 173.4, 7.3, 14.9], [-83.1, 155.5, 8.2, 13.7], [-95, 131.3, 9.1, 13.2], [-114.4, 112.9, 10, 13.7], [-139.9, 105, 11.8, 14.1], [-166.8, 107.1, 13.5, 14.7], [-193, 102, 15.3, 16.3], [-212.7, 84.2, 17.3, 17],
    [-218.5, 58.3, 19.6, 17], [-206.6, 34.8, 21.9, 17], [-181.8, 25.8, 24.2, 17], [-155, 25.3, 26.5, 17], [-129.7, 16.1, 28.7, 17], [-108.4, -0.3, 31, 17], [-84.3, -11.9, 33.3, 17], [-57.6, -11.2, 35.6, 17],
    [-35.7, 3.7, 37.3, 17], [-27.9, 28.9, 38.9, 16.4], [-38.7, 53.2, 40.6, 14.7], [-52.6, 76.3, 42.2, 13.9], [-57.1, 102.7, 43.8, 13.7], [-51.4, 128.9, 44.6, 13.5], [-37.1, 151.6, 45.2, 13.3], [-16.5, 168.9, 45.8, 13.1],
    [5.5, 184.6, 46.2, 13], [27.5, 200.2, 45.6, 13.1], [50.3, 216.4, 19.9, 15], [72.2, 232, 17.6, 15.3], [94.2, 247.6, 16.5, 15.6], [116.4, 262.8, 15.5, 15.9], [141.7, 271.3, 14.6, 16.7], [168.3, 269.1, 13.7, 17.7],
    [191.8, 256.4, 12.8, 17.5], [207.9, 235.1, 11.9, 16.8], [213.9, 209.1, 11.1, 16.1], [218.7, 182.7, 10.2, 15.4], [231.6, 159.1, 9.3, 14.7], [250.2, 139.8, 8.7, 14.1], [269, 120.6, 8.3, 13.4], [280.4, 96.5, 7.9, 13],
    [278.9, 69.9, 7.5, 13], [264.5, 47.4, 7, 13], [251, 24.5, 6.6, 13], [253.6, -1.7, 6.2, 13], [266.3, -25.4, 6, 13], [268.1, -51.9, 6, 13], [255.9, -75.6, 6, 13], [233, -89, 6, 13],
    [206.6, -87.1, 6, 13], [181.7, -77.2, 6, 13], [155, -78.2, 6, 13], [131.2, -90.4, 6, 13.3], [109, -105.7, 6, 14.4], [86, -119.5, 6, 15.5], [59.9, -125.4, 6, 16.6], [33.6, -120.7, 6, 16.9],
    [12, -105.1, 6, 16.7], [0.6, -81, 6, 16.4], [-0.3, -54.1, 6, 15.9], [-0.3, -27.2, 6, 15.5],
  ],
  gaps: [{ from: 32.96, to: 33.93 }], falls: [{ from: 32.44, to: 34.3 }], bridges: [{ from: 28.33, to: 33.07, style: 'ridge' }], edges: [], tunnels: [], canyons: [], biomes: [],
  ramps: [{ u: 32.52, h: 2.8, w: 1.06 }], boxes: [3.89,19.26,35.98,44.64], // the third row is where you land
  // Up on the wall of every bowl: the long way round is the quick way, if you can hold it there.
  pads: [{ u: 0.6, d: 0 }, { u: 15.73, d: -0.86 }, { u: 23.18, d: -0.86 }, { u: 39.52, d: 0.86 }, { u: 63.1, d: 0.86 }], hurdles: [],
  hazards: [{ type: 'boulders', look: 'turbine', from: 13.37, to: 21.67, n: 2 }, { type: 'ball', look: 'hook', u: 30.41, w: 1.1 }, { type: 'vents', look: 'cable', u: 65.63, n: 3 }],
  ways: [{ name: 'The Crusher', from: 44.36, to: 60.06, bot: 0.4, points: [[247, 112, 8, 11], [213.7, 77.9, 7.2, 10.5], [157.2, 78.6, 6.7, 10.5], [99.9, 69.4, 6.3, 10.5], [77.7, 24.9, 6, 10.5], [100.8, -24.8, 6, 10.5], [123.7, -73.1, 6, 11]] }],
  marks: { hull: 7.03, engine: [13.9, 25.19], liner: [28.33, 32.96], yard: [36.31, 44.36], pinch: [45.76, 58.75], last: [60.39, 65.31] },
};

// THE BIG MAGNET hangs over the yard. It clunks on for 2.5 seconds and off for 4. While it is on, whoever is ahead of the middle of the yard is held
// back and whoever is behind is hauled up. Iron shoes off the ground don't count, and be in the air as it clunks and it misses you altogether.
export const PULSE = { on: 2.5, off: 4, clunk: 0.4 };
const T0 = PULSE.on + PULSE.off, zone = new WeakMap();
export const yardOf = (track) => { let z = zone.get(track); if (!z) zone.set(track, z = { s0: track.def.marks.yard[0] * track.length, s1: track.def.marks.yard[1] * track.length, w: track.ways[1] }); return z; };
export const beat = (t) => { const q = t % T0; return { n: Math.floor(t / T0) + 1, on: q >= PULSE.off, since: q - PULSE.off, till: PULSE.off - q }; };
// THE CRUSHER. Three pairs of hull plates that lean in and back out. They never shut and never hurt: get caught and you're squeezed into single file.
export const JAWS = [0.3, 0.47, 0.64], JAW = 26; // where each starts along the second route, and how long it is
export function jaw(W, k, t) { const q = (t * 0.19 + k * 0.36) % 1, c = q < 0.5 ? 0 : q < 0.62 ? smooth((q - 0.5) / 0.12) : q < 0.84 ? 1 : 1 - smooth((q - 0.84) / 0.16); return { s0: (W.s0 + JAWS[k] * W.span * W.length) % W.length, shut: c, room: lerp(11, 3.4, c) }; }

export const scrapRule = {
  item: 'magnet',
  step(world) { // rs: where the magnet hangs along the yard, how hard it is pulling, how many it has hold of
    const z = yardOf(world.track); let sum = 0, n = 0;
    for (const r of world.racers) if (!r.finT && !r.way && r.s > z.s0 && r.s < z.s1) { sum += r.s; n++; }
    const b = beat(world.time), want = n ? sum / n : lerp(z.s0, z.s1, 0.3); world.rs[0] = world.rs[0] ? lerp(world.rs[0], want, 0.06) : want; world.rs[1] = b.on && n > 1 ? 1 : 0; world.rs[2] = n;
    if (!world.predict && !b.on && b.till < 0.16 && n > 1) for (const r of world.racers) if (r.bot && r.s > want + 4 && r.s < z.s1 && !r.way && r.kick >= 1 && r.air <= 0 && !r.down && r.magAt !== b.n) { // good riders out in front see it coming
      r.magAt = b.n; if (world.rand() < 0.12 + 0.2 * world.level * r.mem.skill) { r.kick -= 1; r.vy = 8.8; r.y += 0.05; r.air = 0.01; r.hopped = 1; r.drift = 0; r.charge = 0; world.emit('jump', r, { k: 'kick' }); } }
  },
  rider(world, r, dt, o, T) {
    if (r.loot && !world.predict && !r.item) { r.item = r.loot; r.itemN = r.lootN; r.loot = 0; world.emit('item', r, { item: r.item }); }
    if (T.id) { // between the jaws
      for (let k = 0; k < JAWS.length; k++) { const j = jaw(T, k, world.time), a = T.delta(j.s0, r.s); if (a < 0 || a > JAW * 1.1) continue; const over = Math.abs(r.d) - (j.room - 1); if (over > 0 && j.shut > 0) { const sg = Math.sign(r.d), v = Math.min(14, 3 + over * 7), now = (r.kx * o.tz - r.kz * o.tx) * sg; if (now < v) { r.kx += o.tz * sg * (v - now); r.kz -= o.tx * sg * (v - now); } return over > 1.2 ? -9 : -3; } }
      return 0; }
    const z = yardOf(world.track); if (r.s < z.s0 || r.s > z.s1 || r.finT) return 0;
    const b = beat(world.time); if (!b.on) { r.aux = 0; return 0; }
    if (!world.rs[1] || r.aux) return 0;
    if (r.air > 0) { if (b.since < PULSE.clunk) { r.aux = 1; if (!world.predict && r.s > world.rs[0]) { world.boost(r, 0.7, 10); world.emit('boost', r, { k: 'vault' }); } } return 0; } // slipped it
    const q = clamp((world.rs[0] - r.s) / 22, -1, 1); return q > 0 ? q * 5 : q * (r.drift ? 2 : 4); // hooves dug into a slide drag half as much
  },
  // POCKET MAGNET: the next rider's item jumps into your hand. Nothing in theirs, and it hauls you up to them instead.
  use(world, r) {
    let t = null, best = 150; for (const q of world.racers) { const g = q.prog - r.prog; if (q !== r && !q.finT && g > 0 && g < best) { best = g; t = q; } }
    if (t && t.item && ITEMS[t.item].id !== 'train' && ITEMS[t.item].id !== 'magnet' && !world.predict) { r.loot = t.item; r.lootN = t.itemN; t.item = 0; t.itemN = 0; t.trail = 0; world.emit('stumble', t, { k: 'lasso', by: r.i }); world.boost(r, 0.6, 12); }
    else world.boost(r, t ? clamp(best / 19, 0.9, 2.4) : 1, t ? 21 : 13);
    world.emit('boost', r, { k: 'carrot' });
  },
};
