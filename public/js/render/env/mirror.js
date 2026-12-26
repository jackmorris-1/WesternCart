import { C, shade } from './geo.js';
export const theme = {
  top: '#2a1266', mid: '#e0347c', horizon: '#ffb06a', sunColor: '#ffe6a8', cloud: '#8a2a8a', cloudLit: '#ffb0a0', sunDir: [-0.4, 0.3, 0.86], sunSize: 0.09, cloudAmt: 0.5, cloudStretch: [0.5, 2],
  fog: ['#ff8a8a', 120, 1200], light: ['#ffd0b0', 3.7], hemi: ['#ffa0c0', '#a8407a', 2.2], exposure: 1.08, night: false,
  ground: '#e8a0b0', ground2: '#ffc0b8', road: '#fff0e0', road2: '#ffd0c0', scrub: '#8a3a78', strata: ['#a8407a', '#ff4f8b', '#2a1266', '#ffb06a', '#38e0d0', '#5a2070'],
  sage: ['#e0347c'], grass: ['#ffb06a'], cactus: ['#e0347c'], rock: ['#a8407a', '#d85a28', '#5a2070'], stone: '#fff0e0', wood: ['#8a3a20', '#b5501f', '#5a2418'], paint: '#ffb06a', accent: '#e0347c', dust: '#ffe0d8', dust2: '#e8a0b0', cactusRate: 0.2, tree: 0, amp: 7,
};
// M props, Gl glowing, Rk rock, Far distant. Push { object, update(time, camera, world) {} } on to live for anything that moves.
function build({ M, Gl, Rk, Far, track, th, land, T, hi, r, live }) { return { live }; }
export const big = { build };
