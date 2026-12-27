// Lullaby Fair. A fairground adrift on a sea of cloud, at a dawn that never finishes. A sleepy eye hangs where the moon should be.
export const fair = {
  laps: 3, raw: true, nobarrels: true, fences: false, cuts: [], arches: [], town: null,
  id: 'fair', name: 'Lullaby Fair', blurb: 'The moon is watching. Drift in its light.', theme: 'fair', seed: 107, card: '#8f7be0, #ffb79a 52%, #8ff0c4 94%',
  points: [
  [0, 0, 26, 15], [-0.1, 15, 26, 15], [-0.2, 30.1, 26.2, 15], [-0.4, 45.1, 26.3, 15], [-0.5, 60.2, 26.5, 15], [-0.6, 75.2, 26.7, 15], [0, 90.2, 26.9, 15], [3.6, 104.8, 27, 15],
  [11.8, 117.2, 27, 15], [23.3, 126.9, 27, 14.7], [36.2, 134.6, 28.7, 14.4], [50.4, 139.3, 29.3, 14.1], [65.1, 142.2, 27.8, 14], [78, 149.8, 26.2, 14], [89.5, 159.5, 26.3, 14], [101, 169.2, 28.2, 14],
  [113.6, 177.4, 30.5, 14], [127.8, 182.3, 31.2, 14], [142.7, 182.6, 30, 14], [157.6, 180.5, 28.4, 14], [172.6, 179.2, 28.2, 14], [186.6, 184.3, 29.9, 14], [201.5, 185.3, 32.1, 14], [215.9, 181.1, 32.9, 14],
  [229.1, 174, 31.7, 14], [240.3, 164.1, 29.7, 14], [247.7, 151.1, 28.9, 14], [250.1, 136.3, 30, 14], [249.8, 121.3, 31.9, 14], [249.2, 106.2, 32.1, 14], [249.7, 91.2, 30.6, 14], [252.9, 76.6, 30.2, 14],
  [259.5, 63.1, 30.1, 14], [268.7, 51.2, 30, 14], [279.7, 41, 30, 14], [292.1, 32.5, 30.1, 14], [305.8, 26.4, 30.4, 14], [320.5, 23.9, 30.6, 14], [335.2, 26.5, 31.7, 14], [347.9, 34.4, 33.3, 14],
  [359.7, 43.1, 32.9, 14], [373.1, 49.8, 31.7, 14], [387.4, 54.6, 32, 14], [402.3, 56.4, 34, 14], [416.8, 53.1, 35.9, 14], [428.9, 44.4, 35.8, 14], [438, 32.5, 34.2, 14], [444.5, 19, 33.4, 14],
  [448.8, 4.6, 34.4, 14], [450.7, -10.3, 36, 14], [450, -25.3, 35.9, 14], [446.1, -39.8, 34.1, 14], [439, -52.9, 32.3, 14], [429.1, -64.3, 32.5, 14], [417.4, -73.6, 33.9, 14], [404.3, -81, 33.7, 14],
  [390.2, -86.3, 33, 14], [375.5, -89, 32.9, 14], [360.5, -88.5, 32.3, 14], [345.8, -85.4, 31.6, 14], [331.1, -82.1, 30.8, 14], [316.3, -83.3, 30.2, 14], [303.5, -90.9, 30.2, 14], [293, -101.6, 32.6, 14],
  [284.6, -114.1, 35, 14], [278.4, -127.7, 37.4, 14], [274.5, -142.3, 39.8, 14.2], [272.5, -157.2, 42.1, 14.4], [271.2, -172.1, 44.5, 14.9], [269.9, -187.1, 45, 15.3], [268.6, -202.1, 34.8, 15.5], [267.4, -217.1, 26.9, 15.5],
  [266.1, -232.1, 25.7, 15.5], [264.8, -247.1, 25, 15.5], [263.5, -262, 24.9, 15.4], [261.4, -276.9, 24.8, 15.2], [256.9, -291.2, 24.6, 15.1], [249.2, -304.1, 25.4, 15], [239.5, -315.6, 25.3, 15], [230, -327.2, 23, 14.9],
  [222.6, -340.3, 21.2, 14.6], [219.8, -354.9, 21.4, 14.3], [220.8, -369.9, 23.2, 14], [223, -384.8, 25, 14], [224.1, -399.8, 25, 14], [221.9, -414.5, 23.1, 14], [214.2, -427.3, 20.9, 14], [202.8, -437.1, 20.2, 14],
  [189.5, -443.9, 21.5, 14], [175, -447.7, 23.4, 14], [160, -447.6, 24, 14], [146, -442.5, 22.5, 14], [134.4, -433.1, 20.2, 14], [125.2, -421.2, 18.8, 14], [118, -408.1, 19.6, 14], [112, -394.2, 21.7, 14],
  [103.5, -382.1, 23.3, 14], [90.8, -374.1, 22.9, 14], [78.3, -365.8, 21.1, 14], [69.6, -353.8, 19.5, 14], [66.9, -339.1, 19.9, 14], [68.8, -324.3, 22.1, 14], [72.2, -309.7, 22.8, 14], [69.9, -294.9, 22.8, 14],
  [64.7, -280.8, 23.7, 14], [56.8, -268, 24.2, 14], [45.2, -258.6, 22.8, 14], [32.8, -250.2, 22.1, 14], [24, -238.2, 23.2, 14], [18.9, -224, 25.1, 14], [16.5, -209.2, 25.7, 14], [17, -194.2, 24.4, 14],
  [21.5, -180, 22.8, 14], [29, -167, 22.8, 14], [36.3, -153.8, 24.5, 14], [40.5, -139.4, 26.1, 14], [41.5, -124.5, 26, 14], [40, -109.5, 24.5, 14], [35.9, -95.1, 23.8, 14.3], [28.9, -81.8, 25, 14.6],
  [19.8, -69.9, 25.5, 14.9], [10.4, -58.1, 25.7, 15], [3.6, -44.8, 25.8, 15], [0.7, -30.1, 25.9, 15], [0.1, -15, 26, 15],
  ],
  falls: [{ from: 67.4, to: 72.6 }], gaps: [{ from: 68.75, to: 70.75 }], edges: [], bridges: [{ from: 66.1, to: 70.7, style: 'ridge' }], tunnels: [], canyons: [], biomes: [],
  ramps: [{ u: 68.05, h: 2.9, w: 1.06 }], boxes: [3.2, 24, 50, 78, 104], pads: [{ u: 1.4, d: 0 }, { u: 64.6, d: 0 }], hurdles: [],
  hazards: [{ type: 'boulders', look: 'teacup', from: 12, to: 25, n: 2 }, { type: 'ball', look: 'chairs', u: 44.6, w: 1.05 }, { type: 'bulls', look: 'carousel', from: 83.5, to: 97, n: 2 }, { type: 'ball', look: 'chairs', u: 113.4, w: 1.05, ph: 1.4 }],
  // Straight on, out over nothing. The cloud only holds while the eye is shut.
  ways: [{ name: 'The Cloud Bridges', from: 29.4, to: 65.8, bot: 0.5, boxes: [0.42], bridges: [{ from: 0.1, to: 0.9, style: 'cloud' }], pads: [{ u: 0.3, d: 0.5 }, { u: 0.66, d: -0.5 }], points: [[249.4, 71.9, 30, 11], [236.4, 42.9, 30, 10.5], [205.4, 27.9, 31, 10], [167.4, 23.9, 32, 10], [131.4, 7.9, 33, 10], [117.4, -26.1, 33.5, 10], [139.4, -56.1, 33, 10], [177.4, -60.1, 32, 10], [211.4, -44.1, 31.5, 10], [245.4, -44.1, 31, 10.5], [268.4, -69.1, 31.5, 11], [279.4, -100.1, 33, 12]] }],
  marks: { jump: 69.7, ring: 69.9, coaster: [66.1, 68.7], cloth: [[9, 27], [83, 119]] },
};

// THE EYE. Shut, stirring, open, closing: eighteen seconds, over and over. Everything here follows from the race clock, so every screen agrees.
// Open, patches of its light creep along the trail and the pack rides up through them. Drift in the light and it wakes you. Ride straight and you nod off.
// Shut, the cloud bridges are solid.
export const EYE = { beat: 18, stir: 8, open: 10, close: 17, half: 50, creep: 17, every: 268 };
export const eye = (t) => { const c = ((t % EYE.beat) + EYE.beat) % EYE.beat; return c < EYE.stir ? 0 : c < EYE.open ? 1 : c < EYE.close ? 2 : 3; }; // 0 shut, 1 stirring, 2 open, 3 closing
const ease = (q) => { q = q < 0 ? 0 : q > 1 ? 1 : q; return q * q * (3 - 2 * q); };
export const lid = (t) => { const c = ((t % EYE.beat) + EYE.beat) % EYE.beat; return c < EYE.stir ? 0 : c < EYE.open ? 0.1 + 0.06 * Math.sin((c - EYE.stir) * 9) : c < EYE.close ? 0.16 + 0.84 * ease((c - EYE.open) / 0.7) : 1 - ease((c - EYE.close) / 0.9); }; // how far open, 0 to 1
export const cloudHold = (t) => { const c = ((t % EYE.beat) + EYE.beat) % EYE.beat; return c < EYE.stir ? 1 : c < EYE.open ? 1 - ease((c - EYE.stir) / 1.8) : c < EYE.close ? 0 : ease(c - EYE.close); }; // how solid the cloud looks
export const patches = (track) => Math.max(1, Math.round(track.length / EYE.every));
export const patchAt = (track, t, k) => (t * EYE.creep + (k * track.length) / patches(track)) % track.length; // the middle of patch k
export const lightAt = (track, t, s) => { const step = track.length / patches(track); let q = (s - t * EYE.creep) % step; if (q < 0) q += step; if (q > step / 2) q -= step; return q; }; // metres past the middle of the nearest patch
export const inLight = (track, t, s) => eye(t) === 2 && Math.abs(lightAt(track, t, s)) < EYE.half;
const REACH = 46; // how far ahead the music box is heard

export const fairRule = {
  item: 'musicbox',
  step(world) {
    if (world.predict) return; const k = eye(world.time); if (world.eyeWas === undefined) world.eyeWas = k; if (k === world.eyeWas) return; world.eyeWas = k; world.emit('eye', null, { k });
  },
  rider(world, r, dt, at, path) {
    const lit = !path.id && r.air <= 0 && !r.finT && inLight(world.track, world.time, r.s); let v = 0;
    // awake is -1 nodding off to 1 wide awake. It eases in, so clipping the edge of the light costs next to nothing.
    r.awake ??= 0; const to = lit ? (r.drift ? 1 : -1) : 0; r.awake += (to - r.awake) * Math.min(1, dt * (to > 0 ? 5 : to < 0 ? 1.4 : 1.1));
    if (Math.abs(r.awake) > 0.03) v += r.awake > 0 ? r.awake * 6 : r.awake * 4;
    if (lit && r.drift && r.awake > 0.6 && !r.woke) { r.woke = 1; if (!world.predict) { world.emit('awake', r); world.emit('boost', r, { k: 'wake' }); } } else if (!lit) r.woke = 0;
    if (r.auxT > 0) {
      r.auxT = Math.max(0, r.auxT - dt * (r.aux === 1 && r.drift ? 3 : 1)); // drifting shakes it off
      if (r.aux === 1) v -= 8;
      else if (r.aux === 2 && !world.predict) for (const q of world.racers) { if (q === r || q.finT || q.down || (q.way | 0) !== (r.way | 0) || q.auxT > 0 || q.lulled > world.time - 5 || world.safe(q)) continue; const g = world.gap(r, q); if (g < 1 || g > REACH) continue; q.lulled = world.time; q.aux = 1; q.auxT = 2.4; world.emit('drowsy', q, { by: r.i }); }
      if (!r.auxT) r.aux = 0;
    }
    return v;
  },
  open(world) { const k = eye(world.time); return k === 0 || k === 3; },
  fancy(world, r, way) { const eta = way.till(r.s) / Math.max(r.speed, 18); return eye(world.time + eta) === 0 && eye(world.time + eta + 0.8) === 0 ? 0.72 : 0; },
  wake(world, r) { return !r.way && r.air <= 0 && inLight(world.track, world.time, r.s); }, // bots: worth throwing it sideways right now
  // MUSIC BOX: it plays for three seconds and anyone just ahead of you nods off.
  use(world, r) { r.aux = 2; r.auxT = 3.2; world.boost(r, 0.45, 8); },
  say(world, r) {
    const W = world.track.ways[1], k = eye(world.time); if (r.aux === 1 && r.auxT > 0) return 'Sleepy! Drift to wake up';
    if (!r.way && W.till(r.s) < 120) return k === 0 ? 'Cloud bridge is open' : 'Cloud bridge is melting';
    if (r.way || k === 0 || k === 3) return ''; if (k === 1) return 'The eye is opening';
    const q = lightAt(world.track, world.time, r.s); return q > -120 && q < EYE.half ? 'Drift in the light' : '';
  },
};
