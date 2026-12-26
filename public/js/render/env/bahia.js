import { C, shade } from './geo.js';
export const theme = {
  top: '#173a86', mid: '#e2582f', horizon: '#ffb24a', sunColor: '#fff3dc', cloud: '#c84a5a', cloudLit: '#ffd08a', sunDir: [0.6, 0.18, 0.76], sunSize: 0.09, cloudAmt: 0.5, cloudStretch: [0.5, 2],
  fog: ['#ffa060', 130, 1300], light: ['#ffd8a0', 3.7], hemi: ['#ffc8b0', '#4a6ab0', 2.2], exposure: 1.08, night: false,
  ground: '#e8c890', ground2: '#d8a868', road: '#fff3dc', road2: '#e8c8a0', scrub: '#b87848', strata: ['#fff3dc', '#e2582f', '#17a79a', '#e0347c', '#ffb24a', '#173a86'],
  sage: ['#17a79a'], grass: ['#e8c040'], cactus: ['#17a79a'], rock: ['#d8b088', '#c08860', '#a86a50'], stone: '#fff3dc', wood: ['#8a4a2a', '#a8603a', '#6a3420'], paint: '#fff3dc', accent: '#173a86', dust: '#ffe0b0', dust2: '#d8a070', cactusRate: 0, tree: 0, amp: 5,
};
// M props, Gl glowing, Rk rock, Far distant. Push { object, update(time, camera, world) {} } on to live for anything that moves.
function build({ M, Gl, Rk, Far, track, th, land, T, hi, r, live }) { return { live }; }
export const big = { build };
