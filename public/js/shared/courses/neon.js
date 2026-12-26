// Neon Gallows. First layout from docs/courses/plans.md.
export const neon = {
  laps: 3, raw: true, nobarrels: true, cuts: [], arches: [], town: null,
  id: 'neon', name: 'Neon Gallows', blurb: 'A city stacked ten streets high. Outrun the lights.', theme: 'neon', seed: 71, card: '#0d0a1f, #ff2e88 52%, #3dff8a 96%',
  points: [
  [0, -150, 0, 15], [0, -75, 0, 15], [0, 0, 0, 15], [0, 75, 0, 14], [-24, 138, 1, 12.5], [-84, 164, 3, 12.5], [-150, 152, 6, 12.5],
  [-235, 149, 9, 12.5], [-273, 133, 11.4, 12.5], [-289, 95, 13.8, 12.5], [-273, 57, 16.3, 12.5], [-235, 41, 18.7, 12.5], [-197, 57, 21.1, 12.5], [-181, 95, 23.5, 12.5],
  [-197, 133, 25.9, 12.5], [-235, 149, 28.3, 12.5], [-273, 133, 30.8, 12.5], [-289, 95, 33.2, 12.5], [-273, 57, 35.6, 12.5], [-235, 41, 38, 12.5], [-170, 42, 39, 12.5],
  [-105, 45, 40, 13], [-50, 45, 41, 13], [-20, 45, 41, 13], [19, 45, 28, 14], [85, 45, 27, 14], [145, 64, 25, 12.5], [200, 34, 22, 12.5],
  [212, -30, 19, 12.5], [170, -78, 16, 12.5], [186, -140, 12, 12.5], [236, -186, 8, 12.5], [218, -246, 4, 12.5], [155, -270, 1.5, 13], [90, -262, 0, 13],
  [34, -258, 0, 14], [4, -215, 0, 15],
  ],
  gaps: [{ from: 23.2, to: 23.82 }], edges: [], bridges: [], tunnels: [], canyons: [], biomes: [],
  ramps: [{u:22.72,h:3,w:1.06}], boxes: [1.6,6.2,20.4,31.6], pads: [{ u: 0.6, d: 0 }], hurdles: [],
  hazards: [{type:'ball',look:'sign',u:5.2,w:1.1},{type:'strikes',look:'drone',from:10,to:17,n:5},{type:'boulders',look:'tram',from:26.5,to:30.5,n:2}],
  ways: [{ name: 'The Drain', from: 25, to: 33, bot: 0.35, points: [[128, -6, 18, 9], [84, -44, 12, 9], [116, -100, 7, 9], [70, -150, 4, 9], [104, -206, 2, 9]] }],
  marks: {},
};

export const neonRule = {
  item: 'spraycan',
  use(world, r) { world.boost(r, 1.2, 15); },
};
