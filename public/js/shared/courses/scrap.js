// Scrap Heaven. First layout from docs/courses/plans.md.
export const scrap = {
  laps: 3, raw: true, nobarrels: true, cuts: [], arches: [], town: null,
  id: 'scrap', name: 'Scrap Heaven', blurb: 'Through dead spaceships, and mind the magnet.', theme: 'scrap', seed: 104, card: '#0f6a6b, #f7d52a 52%, #ff7a1a 94%',
  points: [
  [0, -150, 4, 15], [0, -80, 4, 15], [0, -10, 5, 14.5], [14, 54, 8, 13], [70, 84, 12, 12.5], [126, 60, 16, 12.5], [184, 84, 20, 12.5],
  [196, 146, 25, 12.5], [150, 192, 30, 12.5], [86, 180, 35, 12.5], [26, 204, 40, 12.5], [-44, 202, 45, 12.5], [-76, 192, 46, 13], [-112, 177, 17, 15],
  [-184, 142, 12, 15], [-250, 140, 10, 14], [-304, 104, 8, 13], [-296, 44, 7, 13], [-240, 22, 6, 13], [-186, -14, 5, 13], [-194, -72, 4, 13],
  [-240, -116, 4, 13], [-226, -176, 4, 13], [-168, -196, 4, 13], [-116, -240, 4, 13], [-52, -256, 4, 13.5], [-8, -216, 4, 14.5],
  ],
  gaps: [{ from: 12.16, to: 12.86 }], edges: [], bridges: [], tunnels: [], canyons: [], biomes: [],
  ramps: [{u:11.68,h:2.8,w:1.06}], boxes: [1.6,8.2,14.6,20.6], pads: [{ u: 0.6, d: 0 }], hurdles: [],
  hazards: [{type:'boulders',look:'turbine',from:5,to:8.6,n:2},{type:'ball',look:'hook',u:10.2,w:1.1},{type:'vents',look:'cable',u:22.6,n:3}],
  ways: [{ name: 'The Crusher', from: 19, to: 25, bot: 0.35, points: [[-126, -34, 4, 9], [-76, -72, 4, 9], [-96, -128, 4, 9], [-64, -186, 4, 9]] }],
  marks: {},
};

export const scrapRule = {
  item: 'magnet',
  use(world, r) { world.boost(r, 1.2, 15); },
};
