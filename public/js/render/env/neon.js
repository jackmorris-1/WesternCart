import { C, shade } from './geo.js';
export const theme = {
  top: '#0d0a1f', mid: '#2b1660', horizon: '#ff2e88', sunColor: '#d8f0ff', cloud: '#1a1038', cloudLit: '#6a2a8a', sunDir: [0.3, 0.5, 0.8], sunSize: 0.09, cloudAmt: 0.5, cloudStretch: [0.5, 2],
  fog: ['#3a1a6a', 90, 900], light: ['#c8b0ff', 3.7], hemi: ['#ff7ac0', '#2b1a60', 2.2], exposure: 1.08, night: false,
  ground: '#2a1c50', ground2: '#3a2466', road: '#8f7cd0', road2: '#54478c', scrub: '#221640', strata: ['#2b1660', '#4a2080', '#1a1038', '#ff2e88', '#38c6ff', '#ffb02e'],
  sage: ['#3dff8a'], grass: ['#38c6ff'], cactus: ['#3dff8a'], rock: ['#33245e', '#46307a', '#241a48'], stone: '#cfc0ff', wood: ['#4a3a7a', '#5e4a94', '#342a5a'], paint: '#ffb02e', accent: '#ff2e88', dust: '#9a80d0', dust2: '#5a4a90', cactusRate: 0, tree: 0, amp: 2,
};
// M props, Gl glowing, Rk rock, Far distant. Push { object, update(time, camera, world) {} } on to live for anything that moves.
function build({ M, Gl, Rk, Far, track, th, land, T, hi, r, live }) { return { live }; }
export const big = { build };
