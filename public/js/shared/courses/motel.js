// Motel Nowhere. Three in the morning, a motel that never ends, and one door with the light on.
import { clamp, lerp, smooth } from '../track.js';
export const motel = {
  laps: 3, raw: true, nobarrels: true, fences: false, cuts: [], arches: [], town: null,
  id: 'motel', name: 'Motel Nowhere', blurb: 'Vacancy. Ride for the lit door.', theme: 'motel', seed: 118, card: '#14204a, #2f8f98 46%, #ff9cbc 92%',
  points: [
  [0, 0, 6, 15], [0, 15, 6, 15], [0, 30.1, 6, 15], [0, 45.1, 6, 15], [0, 60.1, 6, 15], [0, 75.2, 6, 15], [0, 90.2, 6, 15], [0, 105.2, 6, 15],
  [0, 120.3, 5.6, 15], [0, 135.3, 5.1, 15.3], [0, 150.3, 4.6, 15.9], [0.1, 165.4, 4.1, 16.5], [2.1, 180.2, 4, 17], [8.8, 193.6, 4, 17], [19.6, 203.9, 4, 17], [33.3, 210, 4, 17],
  [48.2, 211, 4, 17], [62.6, 206.9, 4, 17], [74.7, 198.1, 4.1, 16.9], [83.4, 185.9, 4.5, 16.4], [91.7, 173.4, 4.9, 15.9], [103, 163.6, 5.2, 15.4], [116.7, 157.5, 5.6, 15], [131.6, 155.3, 6, 14.5],
  [145.9, 151.2, 7.6, 14], [156.7, 140.9, 9.1, 13.5], [166.8, 129.8, 10.2, 13.3], [179.5, 121.8, 11.3, 13.1], [193.9, 117.7, 12.4, 13], [208.9, 117.7, 13.4, 12.8], [223.2, 122, 14.5, 12.6], [236.1, 129.8, 15.6, 12.5],
  [249.1, 137.2, 16.7, 12.5], [263.6, 141.3, 17.7, 12.5], [278.5, 141.8, 18.8, 12.5], [293.2, 138.8, 19.9, 12.5], [306.7, 132.2, 20.9, 12.5], [318.3, 122.7, 22, 12.5], [327.1, 110.6, 23.1, 12.5], [332.8, 96.7, 24.2, 12.5],
  [334.9, 81.8, 25.2, 12.5], [333.3, 66.9, 26.3, 12.5], [327.9, 52.9, 27.4, 12.5], [319.3, 40.7, 28.5, 12.5], [307.8, 31, 29.5, 12.5], [294.3, 24.5, 30.6, 12.6], [279.6, 21.6, 31.7, 13], [264.6, 22.6, 32.8, 13.3],
  [250.2, 26.8, 33.3, 13.5], [236.1, 31.9, 33.6, 13.5], [222, 37.1, 34, 13.6], [207.9, 42.3, 27.1, 14], [193.7, 47.4, 20.1, 14.4], [179.6, 52.6, 15.7, 15.1], [165.5, 57.8, 11.4, 15.7], [151.3, 62.7, 7, 16.4],
  [136.5, 65.2, 4.7, 17], [121.7, 63, 4.1, 17], [108.3, 56.3, 4, 17], [97.7, 45.8, 4, 17], [90.9, 32.4, 4, 17], [88.6, 17.6, 4, 17], [91, 2.9, 4, 17], [97.9, -10.4, 4, 16.5],
  [107.1, -22.3, 4, 15.9], [113.6, -35.8, 4, 15.3], [115.5, -50.7, 4, 15], [112.5, -65.4, 4, 15], [105.2, -78.4, 4, 14.9], [94, -88.4, 4, 14.9], [80.3, -94.4, 4, 14.9], [65.8, -98.5, 4, 14.8],
  [53.1, -106.2, 4, 14.8], [43.8, -118, 4, 14.8], [39, -132.2, 4, 14.7], [38.7, -147.1, 4, 14.7], [42.9, -161.5, 4, 14.7], [47.5, -175.8, 4.2, 14.6], [47.7, -190.8, 4.4, 14.6], [42.9, -205, 4.5, 14.6],
  [33.6, -216.7, 4.7, 14.5], [21, -224.8, 4.9, 14.5], [6.7, -229.5, 5.4, 14.6], [-7.8, -233.4, 6, 14.8], [-22.3, -237.2, 6.6, 15], [-37.1, -240.1, 7.2, 15], [-52.1, -240.8, 7.8, 15], [-67, -239.3, 8.4, 15],
  [-81.6, -235.5, 9, 15], [-95.4, -229.6, 8.9, 15], [-108.2, -221.8, 8.8, 15], [-119.6, -212.1, 8.7, 15], [-129.5, -200.7, 8.6, 15], [-137.6, -188.1, 8.5, 15], [-143.7, -174.4, 8.4, 15], [-147.7, -159.9, 8.3, 15],
  [-149.5, -145, 8.3, 15], [-149, -130, 8.2, 15], [-146.3, -115.2, 8.1, 15], [-141.1, -101.1, 7.9, 15], [-132.5, -88.8, 7.7, 15], [-120.6, -79.8, 7.4, 15], [-106.5, -74.8, 7.2, 15], [-91.5, -74.4, 6.9, 15],
  [-77.2, -78.5, 6.6, 15], [-63.8, -85.5, 6.5, 15], [-49.5, -89.7, 6.4, 15], [-34.5, -88.9, 6.4, 15], [-20.7, -83.1, 6.3, 15], [-9.7, -73.1, 6.3, 15], [-2.6, -59.9, 6.2, 15], [-0.1, -45.1, 6.2, 15],
  [0, -30.1, 6.1, 15], [0, -15, 6.1, 15],
  ],
  // The hall opens on to the sky: off the end of the carpet, over the gap, down the slide and into the deep end.
  falls: [{ from: 48.8, to: 56 }], gaps: [{ from: 50, to: 51.7 }], edges: [], bridges: [], tunnels: [], canyons: [], biomes: [],
  ramps: [{ u: 49.28, h: 2.7, w: 1.06 }], boxes: [3.4, 26, 65, 101.4], pads: [{ u: 1.2, d: 0 }], hurdles: [],
  hazards: [{ type: 'carts', look: 'luggage', from: 31.6, to: 37.2, n: 2 }, { type: 'boulders', look: 'icebox', from: 82, to: 94.4, n: 2 }],
  // Employees only: down the back stairs and through the laundry. No leap, and no doors to fight over.
  ways: [{ name: 'Employees Only', from: 43, to: 80, bot: 0.2, boxes: [0.5], pads: [{ u: 0.78, d: 0 }], points: [[290, -26, 25, 10.5], [262, -82, 20.5, 9], [208, -70, 16.5, 9], [186, -112, 13, 9], [206, -166, 10, 9], [162, -202, 7, 9], [112, -178, 5.2, 9.5], [66, -212, 4.4, 11.5]] }],
  marks: { shallow: [11.2, 19], lot: [19, 30], hall: [31, 49.8], jump: 50, slide: [51.7, 55], deep: [55.2, 63.6], halls: [64, 79], dunes: [82, 99], home: 104.5, indoors: [10.8, 19.7, 30.8, 49.9, 51.7, 79.2], doors: [7, 14.8, 39.2, 69, 97, 107.6] },
};

// THE LIT DOOR. Rows of doors stand across the trail with nothing behind them. One in each row is lit and open: ride through it and it throws you
// forward, then it shuts and another in that row lights up. The dark ones burst: a little pace gone, nobody thrown. The gaps between are always free.
// world.rs = [which door is lit in each row, which have been broken, when the last one shut, which one that was]
const LANES = { 3: [-0.62, 0, 0.62], 4: [-0.74, -0.25, 0.25, 0.74] }, FIRST = [1, 2, 0, 2, 0, 1];
export const DOOR = { half: 2.5, high: 5.2, grace: 0.3 };
const kept = new WeakMap();
export const rows = (track) => { let z = kept.get(track); if (!z) kept.set(track, z = track.def.marks.doors.map((u, k) => { const s = u * track.length, hw = track.at(s, {}).hw, L = LANES[hw > 16 ? 4 : 3]; return { s, k, n: L.length, d: L.map((f) => f * hw) }; })); return z; };
export const lit = (rs, row) => (FIRST[row.k] + (Math.floor((rs?.[0] || 0) / 4 ** row.k) % 4)) % row.n; // counted from FIRST, so a fresh race needs no setting up
export const broken = (rs, row, i) => Math.floor((rs?.[1] || 0) / 2 ** (row.k * 4 + i)) % 2 === 1;
const shut = (world, row, i) => { const S = world.rs, p = 4 ** row.k, was = Math.floor(S[0] / p) % 4, step = 1 + (Math.floor(world.time * 5) % (row.n - 1)); S[0] += ((was + step) % row.n - was) * p; S[2] = world.time; S[3] = row.k * 4 + i; for (let q = 0; q < row.n; q++) if (broken(S, row, q)) S[1] -= 2 ** (row.k * 4 + q); };

// THE DEEP END fills and empties on a beat. The water lies on the low inside of the bend, so the high line round the outside stays dry.
export const TIDE = { dry: 5, fill: 1.6, full: 3.2, drain: 1.6 };
const BEAT = TIDE.dry + TIDE.fill + TIDE.full + TIDE.drain;
export const tide = (t) => { const q = t % BEAT - TIDE.dry; return q < 0 ? 0 : q < TIDE.fill ? smooth(q / TIDE.fill) : q < TIDE.fill + TIDE.full ? 1 : 1 - smooth((q - TIDE.fill - TIDE.full) / TIDE.drain); };
export const pool = (track, t) => track.y[Math.floor(track.def.marks.deep[1] * track.N) - 30] + lerp(-3.4, 0.35, tide(t)); // height of the water
const inDeep = (track, s) => { const m = track.def.marks.deep, u = s / track.length; return u > m[0] && u < m[1]; };

export const motelRule = {
  item: 'wakeup',
  step(world) {
    if (world.predict) return; // a row nobody is near puts its broken doors back up
    if (world.rs[1]) for (const row of rows(world.track)) { let any = 0, near = 0; for (let i = 0; i < row.n; i++) any |= broken(world.rs, row, i); if (!any) continue; for (const r of world.racers) if (!r.finT) { const q = world.track.delta(row.s, r.s); if (q > -150 && q < 25) near = 1; } if (!near) for (let i = 0; i < row.n; i++) if (broken(world.rs, row, i)) world.rs[1] -= 2 ** (row.k * 4 + i); }
  },
  rider(world, r, dt, at, path) {
    const T = world.track, was = r.doorS; r.doorS = r.s; if (path.id || r.finT) return 0;
    if (was !== undefined) for (const row of rows(T)) { const a = T.delta(row.s, was), b = T.delta(row.s, r.s); if (!(a < 0 && b >= 0 && b - a < 8)) continue; if (r.y - at.y > DOOR.high) break; // over the top
      const on = lit(world.rs, row); for (let i = 0; i < row.n; i++) { const off = Math.abs(r.d - row.d[i]); if (off > DOOR.half + (i === on ? 0.5 : 0)) continue;
        if (i === on) { r.speed = Math.max(r.speed, 44); r.stumbT = 0; world.boost(r, 1.15, 17); shut(world, row, i); world.emit('door', r, { k: 'lit', row: row.k, d: i }); if (!world.predict) for (const q of world.racers) if (q.bot && T.delta(q.s, row.s) > 0 && T.delta(q.s, row.s) < 70) q.mem.t = 0; }
        else if (broken(world.rs, row, i) || (world.rs[3] === row.k * 4 + i && world.time - world.rs[2] < DOOR.grace)) { /* nothing left to hit, or it is still swinging shut */ }
        else { world.rs[1] += 2 ** (row.k * 4 + i); if (r.starT <= 0 && r.trainT <= 0) { r.speed *= 0.84; if (r.boostT > 0.25) r.boostT = 0.25; } world.emit('door', r, { k: 'dark', row: row.k, d: i }); }
        break; } break; }
    if (!inDeep(T, r.s) || r.air > 0 || r.starT > 0 || r.trainT > 0) { r.wet = 0; return 0; }
    const up = tide(world.time); if (up <= 0) { r.wet = 0; return 0; } const deep = pool(T, world.time) - at.y - at.bank * r.d; if (deep <= 0.05) { r.wet = 0; return up > 0.9 && deep < -0.8 ? 2 : 0; } // dry up here, and quick
    if (!r.wet && !world.predict) { r.wet = 1; world.emit('splash', r, { k: 'tide' }); } return -(r.drift ? 3 : 8) * clamp(deep / 1.1, 0.25, 1);
  },
  steer(world, r) { // a bot looks for the light, and goes for it if it can still get across. Otherwise it takes the nearest gap.
    const T = world.track; if (r.way || !r.mem) return null; const m = r.mem;
    for (const row of rows(T)) { const q = T.delta(r.s, row.s); if (q < 1 || q > 95) continue; if (q < 60) m.t = 0.1; const d = row.d[lit(world.rs, row)], key = world.lap(r) * 8 + row.k; if (m.doorKey !== key) { m.doorKey = key; m.doorGo = world.rand() < 0.2 + world.level * 0.16 + m.skill * 0.3; }
      if (m.doorGo && Math.abs(d - r.d) < 2 + q * 0.3) { m.lane = d; return null; }
      if (q < 60) { let best = 1e9, lane = m.lane; const G = row.d.slice(1).map((x, i) => (x + row.d[i]) / 2); for (const g of G) if (Math.abs(g - r.d) < best) { best = Math.abs(g - r.d); lane = g; } m.lane = lane; } return null; }
    const up = tide(world.time + 0.8); if (up > 0.2) { const o = T.at(r.s + 14, {}); if (inDeep(T, o.s)) return { d: -Math.sign(o.bank) * o.hw * 0.5, w: o.hw * 0.55 }; } return null;
  },
  say(world, r) {
    const T = world.track; if (r.way) return ''; if (r.prog < T.length) for (const row of rows(T)) { const q = T.delta(r.s, row.s); if (q > 8 && q < 100 && row.k < 2) return 'Ride through the lit door'; }
    const q = T.delta(r.s, T.def.marks.deep[0] * T.length); return q > -20 && q < 90 && tide(world.time + 1.5) > 0.3 ? 'Pool filling! Take the high side' : '';
  },
  // WAKE-UP CALL: an alarm clock left on the road behind you. It rings four times, and anybody near it gets the fright of their life.
  use(world, r, face, spawn) { spawn(12, { s: r.s - 5, vs: 0 }); world.boost(r, 0.8, 13); },
  ent(world, e) {
    const n = Math.floor((e.t - 0.45) / 0.8); if (e.t > 3.7) { e.dead = 1; const p = world.track.on(e).place(e.s, e.d); world.emit('poof', null, { x: p.x, y: p.y, z: p.z }); return; } if (n < 0 || n === e.rang) return; e.rang = n;
    const p = world.track.on(e).place(e.s, e.d); world.emit('alarm', null, { x: p.x, y: p.y, z: p.z }); e.got ||= {};
    for (const q of world.racers) { if (q.i === e.owner || q.finT || q.down || e.got[q.i] || Math.abs(world.gap(e, q)) > 11) continue; const dx = q.x - p.x, dz = q.z - p.z; if (dx * dx + dz * dz > 100 || q.y - p.y > 3) continue; e.got[q.i] = 1; if (world.hit(q, 'tumble', e.owner, 'alarm') && q.air <= 0) { q.vy = 6; q.y += 0.05; q.air = 0.01; } } // every horse near it leaves the ground
  },
};
