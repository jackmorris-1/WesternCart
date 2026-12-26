import { C, shade } from './geo.js';
export const theme = {
  top: '#0f6a6b', mid: '#5aa088', horizon: '#f7d52a', sunColor: '#ffb050', cloud: '#3a8a80', cloudLit: '#f8e880', sunDir: [-0.4, 0.3, 0.86], sunSize: 0.09, cloudAmt: 0.5, cloudStretch: [0.5, 2],
  fog: ['#d8c850', 120, 1200], light: ['#fff0a8', 3.7], hemi: ['#b8f0d8', '#b5401f', 2.2], exposure: 1.08, night: false,
  ground: '#d8622a', ground2: '#f0862e', road: '#f8d878', road2: '#e0a848', scrub: '#8a3420', strata: ['#b5401f', '#ff7a1a', '#0f6a6b', '#f7d52a', '#8fb3ad', '#7a2a1a'],
  sage: ['#5aa088'], grass: ['#f7d52a'], cactus: ['#5aa088'], rock: ['#b5401f', '#d85a28', '#7a2a1a'], stone: '#f8e8b8', wood: ['#8a3a20', '#b5501f', '#5a2418'], paint: '#f7d52a', accent: '#ff5a1a', dust: '#f8d080', dust2: '#c87038', cactusRate: 0.2, tree: 0, amp: 7,
};
// M props, Gl glowing, Rk rock, Far distant. Push { object, update(time, camera, world) {} } on to live for anything that moves.
function build({ M, Gl, Rk, Far, track, th, land, T, hi, r, live }) { return { live }; }
export const big = { build };
