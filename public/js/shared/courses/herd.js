// The Last Herd. A trail over the backs of six walking giants, and the herd leans.
import { clamp, smooth } from '../track.js';

export const herd = {
  laps: 3, raw: true, nobarrels: true, cuts: [], arches: [], town: null,
  id: 'herd', name: 'The Last Herd', blurb: 'The trail is on the backs of giants, and they are walking.', theme: 'herd', seed: 93, card: '#6fc3bf, #ffc49a 50%, #ff7a5c 92%',
  // One point every 20 m. The Ripple: from the street to the horn every swing is longer than the last, a flick, then one spark, two, three,
  // and the last goes right round the horn: long, a breath to let go, then tight. The way home answers it with a sweep that opens, a hairpin, a sweep that tightens and a slingshot.
  points: [
    [0, -120, 40, 15], [0, -100, 40, 15], [0, -80, 40, 14.9], [0, -60, 40, 14.8], [0, -40.5, 40, 14.7], [0, -20.5, 40, 14.5], [0, -0.5, 40, 14.4], [0, 19.5, 40, 14.2], [-1.6, 39.4, 40, 14.1],
    [-11.1, 56.8, 40, 13.9], [-27, 68.8, 40, 13.8], [-39.7, 83.3, 40, 13.7], [-44.5, 102.5, 40, 13.6], [-40, 121.8, 40, 13.5], [-27.5, 137.3, 40, 13.5], [-13.1, 151.2, 40.1, 13.5], [1.2, 165.1, 40.4, 13.4], [15.6, 179, 40.9, 13.4],
    [29.6, 192.6, 41.4, 13.3], [41.5, 208.5, 42, 13.2], [46, 227.9, 42.6, 13.1], [42.4, 247.4, 43.2, 13], [31.1, 263.8, 43.9, 12.9], [15.1, 275.6, 44.5, 12.8], [2, 290.6, 45, 12.7], [-4.9, 308.7, 45.4, 12.6], [-5.2, 328.6, 45.8, 12.5],
    [1.5, 347.3, 46, 12.5], [13.8, 363, 46.1, 12.5], [24.9, 379.6, 47, 12.5], [30, 398.8, 48.6, 12.6], [28.2, 418.6, 50.8, 12.7], [20.1, 436.3, 53.4, 12.9], [6.3, 450.6, 56, 13], [-11.6, 459.4, 58.5, 13.1], [-31.4, 462.1, 60.6, 13.3],
    [-50.9, 458.8, 62.2, 13.4], [-65.8, 445.9, 63, 13.5], [-70.9, 426.8, 62.9, 13.5], [-68.1, 407.6, 62.5, 13.7], [-64.6, 387.9, 62.1, 14.5], [-61.1, 368.2, 37, 15.3], [-57.6, 348.5, 36.9, 15.5], [-54.1, 328.8, 36.8, 15.5], [-50.7, 309.1, 36.6, 15.4],
    [-49, 289.2, 36.4, 15.3], [-54.9, 270.8, 36.1, 15.2], [-67.9, 255.7, 35.8, 15], [-85.4, 246.3, 35.5, 14.8], [-105.1, 243.4, 35.1, 14.7], [-124.9, 245.9, 34.8, 14.5], [-144.7, 248.6, 34.4, 14.3], [-163.7, 243.3, 34.1, 14.1], [-176.8, 229.1, 33.8, 14],
    [-180.7, 209.8, 33.6, 13.8], [-173.8, 191.3, 33.3, 13.7], [-158.9, 178, 33.2, 13.6], [-147.4, 161.9, 33, 13.5], [-144.6, 142.3, 33, 13.5], [-147, 122.4, 33, 13.5], [-149.4, 103.1, 33.2, 13.5], [-151.2, 83.2, 33.4, 13.4], [-146.6, 63.9, 33.6, 13.4],
    [-134.3, 48.3, 34, 13.3], [-119.8, 34.6, 34.3, 13.3], [-111.3, 16.7, 34.6, 13.2], [-111.1, -3.2, 35, 13.2], [-119.6, -20.5, 35.3, 13.1], [-135.8, -32, 35.5, 13.1], [-151.2, -44.5, 35.8, 13], [-158.7, -62.8, 35.9, 13], [-156.6, -82.4, 36, 13],
    [-147.9, -100.5, 36, 13], [-138.9, -118.3, 36.1, 13.1], [-132.6, -136.6, 36.3, 13.1], [-134.6, -156.4, 36.6, 13.2], [-143.8, -174.1, 36.8, 13.3], [-148.4, -193.4, 37.2, 13.4], [-144.4, -212.8, 37.5, 13.6], [-132.6, -228.8, 37.9, 13.7], [-115.2, -238.3, 38.3, 13.8],
    [-95.9, -239.7, 38.6, 14], [-76.1, -237.4, 39, 14.1], [-56.7, -242.1, 39.3, 14.2], [-36.9, -242.6, 39.6, 14.3], [-19, -234, 39.8, 14.4], [-6.4, -218.7, 39.9, 14.5], [-0.5, -199.8, 40, 14.5], [0.1, -180.3, 40, 14.5], [0.1, -160.3, 40, 14.7],
    [0.1, -140.3, 40, 14.9],
  ],
  gaps: [{ from: 15.61, to: 16.51 }, { from: 40.07, to: 41.37 }], falls: [{ from: 39.67, to: 41.87 }], edges: [], bridges: [], tunnels: [], canyons: [], biomes: [],
  ramps: [{ u: 15, h: 2.6, w: 1.06 }, { u: 39.47, h: 2.8, w: 1.06 }], boxes: [5.02,22.48,49.77,72.25], pads: [{ u: 0.8, d: 0 }], hurdles: [],
  hazards: [{ type: 'ball', look: 'tail', u: 28.1, w: 1.1 }, { type: 'bulls', look: 'fly', from: 60.96, to: 70.25, n: 2 }, { type: 'carts', look: 'crate', from: 75.26, to: 82.29, n: 2 }],
  ways: [{ name: 'Belly Rigging', from: 42.68, to: 60.37, bot: 0.35, points: [[-45, 262, 34, 10.5], [-36, 230, 28, 9], [-42, 194, 24, 9], [-70, 170, 24, 9], [-104, 166, 25, 9], [-129, 143, 29, 9.5]], boxes: [0.5], edges: [{ from: 0.36, to: 0.66 }] }],
  marks: { hop: 13.7, neck: 27.6, horn: 33.12, jump: 38.28, fork: 43.15, join: 60.21, deck: 73.36, home: 87.36 },
};

// THE LEAN. A horn, a breath, then the whole herd shifts its weight and everybody slides to the low side. Next time it goes the other way.
// world.rs = [side it tips next or now (1 right), seconds into this round, whose cowbell it was (number + 1), unused]
export const LEAN = { horn: 6.2, tip: 7.8, end: 10.4, rest: 2.2, short: 0.9 };
// How far over the herd is, -1..1. The one number the rule, the crates and the scenery all follow.
export const lean = (rs) => (rs[1] < LEAN.tip ? 0 : rs[0] * smooth((rs[1] - LEAN.tip) / 0.6) * smooth((LEAN.end - rs[1]) / 0.6));
// Loose things slide down after it, sit there a moment, and drift back.
export const slid = (rs) => (rs[1] < LEAN.rest ? -rs[0] * (1 - smooth(rs[1] / LEAN.rest)) : rs[1] > LEAN.tip ? rs[0] * smooth((rs[1] - LEAN.tip) / 1.5) : 0);
const o = {};

export const herdRule = {
  item: 'cowbell',
  step(world, dt) {
    const rs = world.rs, was = rs[1]; if (!rs[0]) rs[0] = 1;
    rs[1] += dt; if (rs[1] >= LEAN.end) { rs[1] -= LEAN.end; rs[0] = -rs[0]; rs[2] = 0; }
    if (was < LEAN.horn && rs[1] >= LEAN.horn) world.emit('horn', null, { sg: rs[0] });
    const S = slid(rs); if (S === world.slidAt) return; world.slidAt = S; // the crates go too, so the low side is worth the trip
    for (const b of world.track.boxes) { const T = world.track.on(b); T.at(b.s, o); b.d0 ??= b.d; b.d = b.d0 * (1 - 0.55 * Math.abs(S)) + S * 0.45 * (o.hw - 2); b.x = o.x - o.tz * b.d; b.z = o.z + o.tx * b.d; b.y = o.y + o.bank * b.d; }
  },
  rider(world, r, dt, at, path) {
    const rs = world.rs, side = rs[0];
    if (r.bot && !world.predict && rs[1] > LEAN.horn) r.mem.lane = clamp(r.mem.lane - side * dt * 13 * r.mem.skill, -at.hw + 2, at.hw - 2); // bots hear the horn too
    const L = lean(rs); if (!L || r.trainT > 0 || r.starT > 0) return 0;
    const into = r.drift * side < 0, g = L * (into ? 5 : r.drift ? 36 : r.air > 0 ? 30 : 27) * (path.id ? 0.45 : 1) * (rs[2] === r.i + 1 ? 0.2 : 1) * dt; // the belly swings less, and whoever rang the bell was ready
    r.kx -= at.tz * g; r.kz += at.tx * g;
    if (into && r.air <= 0) { world.charge(r, dt * 0.3 * Math.abs(L)); return 2; } // dug in uphill: hold your ground and the spark comes sooner
    return !r.drift && (r.need || 0) > 25 && r.d * side > at.hw * 0.35 ? 2.5 : 0; // downhill on the low side, for whoever is chasing
  },
  // Between the horn and the herd settling again there is no second push: it can never tip two ways in a hurry.
  use(world, r) {
    const rs = world.rs; if (rs[1] < LEAN.rest || rs[1] > LEAN.tip - 0.3) return false;
    let side = Math.abs(r.steer) > 0.2 ? Math.sign(r.steer) : 0; if (r.bot || !side) { let n = 0; for (const t of world.racers) if (t !== r && !t.finT && Math.abs(world.gap(r, t)) < 120) n += t.d; side = Math.sign(n) || -Math.sign(r.d) || 1; }
    rs[0] = side; rs[1] = Math.max(rs[1], LEAN.tip - LEAN.short); rs[2] = r.i + 1; world.emit('horn', r, { sg: side, k: 'bell' });
  },
  tilt: (world) => slid(world.rs) * 0.05, // how far the view tips, under 3 degrees, slow in and slower out
  say(world) { const rs = world.rs; return rs[1] < LEAN.horn || rs[1] > LEAN.tip + 0.6 ? '' : rs[0] > 0 ? 'Leaning right! Slide left' : 'Leaning left! Slide right'; },
  fancy(world, r) { return 0.28 + 0.3 * clamp((r.need || 0) / 120, 0, 1); },
};
