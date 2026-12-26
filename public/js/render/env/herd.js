import { C, shade } from './geo.js';
export const theme = {
  top: '#6fc3bf', mid: '#ffc49a', horizon: '#ff7a5c', sunColor: '#fff1d6', cloud: '#e8a0a0', cloudLit: '#fff1d6', sunDir: [0.5, 0.2, 0.84], sunSize: 0.09, cloudAmt: 0.5, cloudStretch: [0.5, 2],
  fog: ['#ffb890', 160, 1500], light: ['#ffe0b8', 3.7], hemi: ['#c8f0ea', '#a86a80', 2.2], exposure: 1.08, night: false,
  ground: '#ff9a6a', ground2: '#ffb888', road: '#fff1d6', road2: '#e8b890', scrub: '#c86a6a', strata: ['#ff7a5c', '#ffc49a', '#8a5a8c', '#fff1d6', '#6fc3bf', '#3a1f4a'],
  sage: ['#6fc3bf'], grass: ['#ffd070'], cactus: ['#6fc3bf'], rock: ['#8a5a8c', '#a8708c', '#6a4078'], stone: '#fff1d6', wood: ['#8a5a8c', '#a87098', '#5a3a68'], paint: '#fff1d6', accent: '#ff5a4a', dust: '#ffd8b0', dust2: '#d88a78', cactusRate: 0.4, tree: 0, amp: 6,
};
// M props, Gl glowing, Rk rock, Far distant. Push { object, update(time, camera, world) {} } on to live for anything that moves.
function build({ M, Gl, Rk, Far, track, th, land, T, hi, r, live }) { return { live }; }
export const big = { build };
