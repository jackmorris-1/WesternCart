// The Last Herd. First layout from docs/courses/plans.md.
export const herd = {
  laps: 3, raw: true, nobarrels: true, cuts: [], arches: [], town: null,
  id: 'herd', name: 'The Last Herd', blurb: 'The trail is on the backs of giants, and they are walking.', theme: 'herd', seed: 93, card: '#6fc3bf, #ffc49a 50%, #ff7a5c 92%',
  points: [
  [0, -150, 40, 15], [0, -90, 41, 15], [0, -30, 40, 14], [0, 16, 38, 14], [-2, 60, 36, 13.5], [26, 116, 39, 13.5], [20, 176, 42, 13],
  [-14, 226, 46, 13], [-6, 284, 52, 12.5], [-46, 330, 57, 12.5], [-106, 326, 60, 12.5], [-150, 288, 62, 13], [-170, 258, 62, 13], [-184, 222, 33, 15],
  [-198, 158, 29, 15], [-180, 96, 29, 13.5], [-202, 40, 31, 13], [-250, 6, 32, 13], [-262, -56, 33, 13], [-216, -98, 35, 13], [-206, -156, 37, 13],
  [-248, -204, 39, 13], [-232, -264, 40, 13], [-172, -288, 41, 13], [-116, -256, 41, 13], [-62, -282, 41, 13], [-10, -256, 40, 13.5], [0, -206, 40, 14.5],
  ],
  gaps: [{ from: 2.62, to: 3.02 }, { from: 12.16, to: 12.86 }], edges: [], bridges: [], tunnels: [], canyons: [], biomes: [],
  ramps: [{u:2.38,h:2.6,w:1.06},{u:11.66,h:2.8,w:1.06}], boxes: [1.4,6.4,13.8,23.6], pads: [{ u: 0.6, d: 0 }], hurdles: [],
  hazards: [{type:'ball',look:'tail',u:4.3,w:1.1},{type:'bulls',look:'fly',from:16,to:19.5,n:2},{type:'carts',look:'crate',from:23,to:26,n:2}],
  ways: [{ name: 'Belly Rigging', from: 15, to: 22, bot: 0.35, points: [[-142, 46, 23, 9], [-156, -12, 20, 9], [-138, -72, 20, 9], [-150, -134, 24, 9], [-182, -204, 31, 9]] }],
  marks: {},
};

export const herdRule = {
  item: 'cowbell',
  use(world, r) { world.boost(r, 1.2, 15); },
};
