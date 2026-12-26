import { C, shade } from './geo.js';
export const theme = {
  top: '#141a5e', mid: '#1f5a98', horizon: '#ff7a1a', sunColor: '#ffe8b0', cloud: '#2a3a88', cloudLit: '#ff9a60', sunDir: [-0.4, 0.3, 0.86], sunSize: 0.09, cloudAmt: 0.5, cloudStretch: [0.5, 2],
  fog: ['#5a4a98', 120, 1200], light: ['#ffe0b0', 3.7], hemi: ['#a0c0ff', '#a82a28', 2.2], exposure: 1.08, night: false,
  ground: '#1f6a68', ground2: '#1fa3a8', road: '#f0c890', road2: '#d8a068', scrub: '#e5382e', strata: ['#a82a28', '#ff7a1a', '#141a5e', '#ff7a1a', '#19c08a', '#2a2a68'],
  sage: ['#1f5a98'], grass: ['#ff7a1a'], cactus: ['#1f5a98'], rock: ['#a82a28', '#d85a28', '#2a2a68'], stone: '#ffe8c0', wood: ['#8a3a20', '#b5501f', '#5a2418'], paint: '#ff7a1a', accent: '#e5382e', dust: '#f0d0a0', dust2: '#c08050', cactusRate: 0.2, tree: 0, amp: 7,
};
// M props, Gl glowing, Rk rock, Far distant. Push { object, update(time, camera, world) {} } on to live for anything that moves.
function build({ M, Gl, Rk, Far, track, th, land, T, hi, r, live }) { return { live }; }
export const big = { build };
