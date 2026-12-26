// Paper Dragon. First layout from docs/courses/plans.md. To do: path redrawn for drifting, rule, item, dangers, scenery.
export const dragon = {
  laps: 3, raw: true, nobarrels: true, cuts: [], arches: [], town: null,
  id: 'dragon', name: 'Paper Dragon', blurb: 'Lantern night. Weave through the dragon.', theme: 'dragon', seed: 106, card: '#141a5e, #e5382e 52%, #ffd84a 94%',
  points: [
  [0, -150, 6, 15], [0, -75, 6, 15], [0, 0, 7, 15], [-6, 70, 9, 14], [-50, 120, 12, 13], [-118, 112, 15, 13], [-172, 165, 19, 13],
  [-125, 224, 23, 13], [-55, 224, 26, 13], [5, 274, 30, 13], [-45, 336, 34, 13], [-125, 340, 38, 13], [-195, 328, 41, 13], [-235, 300, 42, 13],
  [-262, 272, 43, 13], [-300, 232, 17, 15], [-352, 178, 14, 15], [-380, 110, 13, 14], [-350, 45, 12, 14], [-285, 20, 11, 14], [-245, -40, 10, 14],
  [-285, -105, 9, 14], [-255, -180, 8, 14], [-190, -200, 7, 14], [-135, -172, 7, 14], [-88, -212, 6, 14], [-40, -250, 6, 14], [-8, -215, 6, 15],
  ],
  gaps: [{ from: 14.2, to: 14.7 }], edges: [], bridges: [], tunnels: [], canyons: [], biomes: [],
  ramps: [{u:13.75,h:2.8,w:1.06}], boxes: [1.6, 7.5, 16.3, 24.5], pads: [{ u: 0.6, d: 0 }], hurdles: [],
  hazards: [{type:'bulls',look:'dragon',from:18.4,to:22.4}],
  ways: [{ name: 'The Red Bridge', from: 12, to: 17, bot: 0.2, points: [[-262, 350, 38, 11], [-335, 358, 32, 11], [-402, 322, 26, 11], [-436, 252, 20, 11], [-422, 172, 15, 12]] }],
  marks: {},
};

export const dragonRule = {
  item: 'dragonhead',
  use(world, r) { world.boost(r, 1.2, 15); },
};
