// What makes each trail's sky and horizon its own: something vast that moves, some weather passing through, and light. No two trails share the same set.
//   rodeo     devil's wheel, embers going up, searchlights swinging
//   river     leaping salmon, snow flurries in the high country only, green-gold shafts through the timber
//   wonders   the Colossus out walking, paper lanterns rising, gold light on the painted stone
//   dunes     breaching worms, sand blowing past low and fast
//   mine      the great gears, sparks, canvas moons the miners hung up, coloured shafts from cracks in the roof
//   falls     the old turtle, petals, shafts through the canopy
//   storm     the thunderbird, driving rain, lightning round the horizon
//   sundown   two dust devils walking, thistledown, long low sun
//   deadman   the sky railway, a sun shower and the rainbow that comes with it
//   ghost     riders in the sky, wisps over the ground, moonbeams
import { C } from './geo.js';
import { INK } from './big.js';
import * as G from './giants.js';
import { rays, weather, rainbow, bolts } from './skyworks.js';
import { SPOTS } from './spots.js';

export function show({ track, th, land, T, hi, Gl, Far, M }) {
  const id = track.def.id, x0 = Math.min(...track.x), x1 = Math.max(...track.x), z0 = Math.min(...track.z), z1 = Math.max(...track.z), x = (x0 + x1) / 2, z = (z0 + z1) / 2; let out = 0; for (let i = 0; i < track.N; i += 4) out = Math.max(out, Math.hypot(track.x[i] - x, track.z[i] - z));
  const H = (a, b) => land.heightAt(a, b), n = (k) => (hi ? k : Math.round(k * 0.45)), up = th.sunDir.map((v) => -v), walls = (SPOTS[id] || []).filter((s) => s[1] > 11), lands = (k, o) => rays({ at: walls.filter((_, i) => i % Math.ceil(walls.length / k) === 0).map((s) => [s[2], s[3] - 2, s[4]]), dir: up, length: 150, width: 9, ...o });
  const S = {
    rodeo: () => [...G.wheel(Far, x + 60, z1 + 330, H(x + 60, z1 + 330), Math.PI), weather({ kind: 'ember', n: n(420), box: 60, wind: [1.5, 4.5, 1], cycle: 17, ebb: 0.35, color: '#ff5a14', color2: '#ffe08a', size: 0.13, cap: 9, near: 9, sway: 1.6 }), rays({ at: [[-62, 2, -60], [62, 2, -40], [-66, 2, 70], [230, 10, 130], [-210, 6, -110]], dir: [0, 1, 0], sweep: 0.42, length: 230, width: 9, color: '#ffd27a', strength: 0.3 })],
    river: () => [...G.salmon([[330, 470, H(330, 470), 1.9], [640, 60, H(640, 60), 0.2], [-300, -120, H(-300, -120), 2.7]]), weather({ kind: 'snow', n: n(1300), wind: [4, -4.4, 2.4], cycle: 19, ebb: 0.42, zone: [105, -330, 135, 205] }), lands(9, { color: '#e8ff9a', strength: 0.13 })],
    wonders: () => [...G.colossus(x, z, out + 235, H(x, z + out + 235) - 6), weather({ kind: 'lantern', n: n(150), box: 190, wind: [1.6, 2.6, 0.7], cycle: 40, ebb: 0.2, color: '#ff5a1c', color2: '#ffe27a', size: 1.7, cap: 34, near: 34, sway: 2 }), lands(9, { color: '#ffdc7a', strength: 0.14, width: 12 })],
    dunes: () => [...G.worms([[90, 430, H(90, 430), 1.7, 1], [650, -210, H(650, -210), 0.2, 1.15], [-330, -150, H(-330, -150), 2.9, 1.05]]), weather({ kind: 'rain', n: n(500), box: 44, hi: -9e3, wind: [26, -3.4, 9], cycle: 21, ebb: 0.5, color: '#ffd890', size: 0.9, cap: 60, near: 9, sway: 0.4 })],
    mine: () => {
      const wall = []; for (let k = 0; k < 40 && wall.length < 5; k++) { const a = k * 2.4 + 1.2; for (let d = 60; d < out + 160; d += 6) { const X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, g = land.clearance(X, Z); if (g > 74 && d > out * 0.55) { if (wall.every((w) => Math.hypot(w[0] - X, w[2] - Z) > 190)) wall.push([X, 44, Z, Math.atan2(x - X, z - Z), 46, wall.length % 2 ? 0.1 : -0.1]); break; } } }
      const all = wall.flatMap((w) => [w, [w[0] + Math.cos(w[3]) * 62, 71, w[2] - Math.sin(w[3]) * 62, w[3], 25, -w[5] * 1.84]]), hung = [], col = [['#ffd23a', '#ff8a1c'], ['#ff5fa8', '#a01e7a'], ['#6affe0', '#148a9a'], ['#fff2d0', '#c08ae0']];
      for (let k = 0; k < 400 && hung.length < 4; k++) { const X = x0 + 40 + ((k * 0.618) % 1) * (x1 - x0 - 80), Z = z0 + 40 + ((k * 0.367) % 1) * (z1 - z0 - 80); if (land.clearance(X, Z) < 24 || hung.some((q) => Math.hypot(q[0] - X, q[1] - Z) < 130) || Math.hypot(X - 212, Z - 4) < 70) continue; const [a, b] = col[hung.length].map((q) => C(q)), y = 66 + (hung.length % 3) * 6, R = 12 - hung.length * 1.3; hung.push([X, Z]);
        const m = 10, rad = Array.from({ length: m + 1 }, (_, i) => Math.sin((i / m) * Math.PI) * R + (i % m ? 0 : 0.01)), dent = (i, e) => Math.sin(i * 12.9 + e * 78.2 + k) > 0.62; Gl.tube(Array.from({ length: m + 1 }, (_, i) => [X, y - Math.cos((i / m) * Math.PI) * R, Z]), rad, 16, (i, e) => (e > 9 ? b : dent(i, e) ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] : a)); M.beam([X, y + R, Z], [X, 118, Z], 0.7, C(INK)); M.tube([[X, y + R - 0.6, Z], [X, y + R + 1.4, Z]], [2.6, 1.8], 8, C('#d8431c')); }
      return [...G.gears(all), weather({ kind: 'ember', n: n(420), box: 56, wind: [0.6, 2.2, -0.5], cycle: 23, ebb: 0.3, color: '#ff8a2a', color2: '#fff0a0', size: 0.1, cap: 8, near: 8, sway: 2.2 }), lands(8, { dir: [0.18, -1, 0.1], length: 120, color: '#7affea', strength: 0.13, width: 7 })];
    },
    falls: () => [...G.turtle(T, x, z, out + 150, 152), weather({ kind: 'petal', n: n(420), box: 52, wind: [3.4, -1.7, 2.2], cycle: 27, ebb: 0.35, color: '#ff5fa8', color2: '#ffd84a', size: 0.26, cap: 15, near: 7, sway: 1.8 }), lands(10, { color: '#f4ffa0', strength: 0.15, width: 8 })],
    storm: () => [...G.thunderbird(x, z, out + 130, 168), weather({ kind: 'rain', n: n(1300), box: 42, wind: [9, -30, 5], cycle: 18, ebb: 0.5, color: '#c8c0ff', size: 0.75, cap: 64, near: 7, sway: 0 }), bolts({ x, z, r: out + 520, y0: 10, y1: 330 })],
    sundown: () => [...G.devils([[x - 40, H(x, z1 + 330) - 4, z1 + 330, 235, 78], [x1 + 330, H(x1 + 330, z) - 4, z - 60, 200, 62]], ['#ffcf8a', '#e8704a', '#8a2f5a']), weather({ kind: 'petal', n: n(240), box: 56, wind: [2.6, 0.5, 1.4], cycle: 31, ebb: 0.3, color: '#fff4d8', color2: '#ffd9a0', size: 0.13, cap: 8, near: 6, sway: 2.6 }), lands(9, { color: '#ffb070', strength: 0.16, width: 13, length: 210 })],
    deadman: () => [...G.skyline(Far, x, z, out + 135, 104, land), weather({ kind: 'rain', n: n(700), box: 42, wind: [4, -26, 2], cycle: 34, ebb: 0.62, color: '#ffffff', size: 0.7, cap: 56, near: 7, sway: 0 }), rainbow({ dir: [-0.28, 0.1, 0.95], size: 0.5, cycle: 34 })],
    ghost: () => [...G.riders(x, z, out + 170, 118, n(9)), weather({ kind: 'wisp', n: n(130), box: 90, wind: [1.6, 0, 0.9], cycle: 29, ebb: 0.25, color: '#1c4468', size: 6, cap: 220, near: 20, sway: 3 }), lands(9, { color: '#8ab4ff', strength: 0.17, width: 10 })],
  }[id];
  return S ? S().filter((p) => p.object.geometry.attributes.position.count) : [];
}
