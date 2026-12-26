// Devil’s Mirror. First layout from docs/courses/plans.md. To do: path redrawn for drifting, rule, item, dangers, scenery.
export const mirror = {
  laps: 3, raw: true, nobarrels: true, cuts: [], arches: [], town: null,
  id: 'mirror', name: 'Devil\'s Mirror', blurb: 'A flooded salt lake. Mind the thin crust.', theme: 'mirror', seed: 105, card: '#2a1266, #e0347c 52%, #ffb06a 94%',
  points: [
  [0, -150, 3, 16], [0, -75, 3, 16], [0, 0, 3, 16], [6, 75, 3, 16], [50, 140, 3, 15], [122, 160, 4, 14], [185, 120, 6, 13],
  [205, 55, 9, 13], [250, -5, 13, 13], [315, -10, 18, 13], [362, 38, 24, 13], [368, 105, 29, 13], [350, 165, 33, 13], [338, 198, 34, 13],
  [322, 240, 6, 16], [298, 305, 4, 17], [238, 352, 3, 17], [160, 350, 3, 17], [95, 300, 3, 16], [20, 285, 3, 15], [-40, 330, 3, 15],
  [-115, 325, 3, 15], [-160, 262, 3, 15], [-130, 190, 3, 15], [-170, 120, 3, 15], [-150, 45, 3, 15], [-185, -30, 3, 15], [-150, -110, 3, 15],
  [-175, -185, 3, 15], [-125, -245, 3, 15], [-50, -250, 3, 15], [-8, -210, 3, 16],
  ],
  gaps: [{ from: 13.16, to: 13.84 }], edges: [], bridges: [], tunnels: [], canyons: [], biomes: [],
  ramps: [{u:12.66,h:2.8,w:1.06}], boxes: [1.6, 7.5, 15.4, 24.5], pads: [{ u: 0.6, d: 0 }], hurdles: [],
  hazards: [{type:'trees',look:'crust',at:[19.6,21.6,25,27]}],
  ways: [{ name: 'Behind the Island', from: 12, to: 17, bot: 0.2, points: [[402, 212, 28, 10], [432, 280, 20, 10], [405, 355, 12, 10], [325, 405, 6, 11], [235, 408, 3, 12]] }],
  marks: {},
};

export const mirrorRule = {
  item: 'twin',
  use(world, r) { world.boost(r, 1.2, 15); },
};
