// Bahía Tres Lunas. First layout from docs/courses/plans.md.
export const bahia = {
  laps: 3, raw: true, nobarrels: true, cuts: [], arches: [], town: null,
  id: 'bahia', name: 'Bahía Tres Lunas', blurb: 'Up through the old town, off the lookout, along the sea.', theme: 'bahia', seed: 82, card: '#173a86, #e2582f 50%, #ffb24a 92%',
  points: [
  [0, -150, 3, 15], [0, -85, 3, 15], [0, -20, 3, 15], [6, 45, 3.5, 14], [42, 98, 6, 12.5], [104, 104, 10, 12.5], [150, 62, 14, 12.5],
  [212, 62, 19, 12.5], [238, 120, 24, 12.5], [196, 166, 29, 12.5], [132, 164, 33, 12.5], [82, 204, 37, 12.5], [16, 222, 40, 13], [-60, 212, 41, 13],
  [-88, 204, 41, 13], [-128, 190, 13, 14], [-200, 158, 10, 13], [-262, 140, 7, 13], [-312, 98, 5, 13], [-322, 34, 4, 13], [-298, -30, 4, 13],
  [-312, -94, 4, 12.5], [-290, -154, 4, 12.5], [-232, -180, 4, 12.5], [-196, -232, 4, 12.5], [-134, -254, 4, 13], [-70, -256, 3, 13], [-16, -222, 3, 14],
  ],
  gaps: [{ from: 14.16, to: 14.86 }], edges: [], bridges: [], tunnels: [], canyons: [], biomes: [],
  ramps: [{u:13.7,h:2.6,w:1.06}], boxes: [1.7,7.5,16.2,25.4], pads: [{ u: 0.6, d: 0 }], hurdles: [],
  hazards: [{type:'boulders',look:'barrel',from:6,to:10.5,n:2},{type:'worms',look:'marlin',at:[17.4,18.4,19.3]},{type:'ball',look:'claw',u:22,w:1.1}],
  ways: [{ name: 'Harbour Floor', from: 20, to: 25, bot: 0.35, points: [[-240, -62, -3, 13], [-190, -88, -5, 14], [-166, -140, -5, 14], [-150, -200, -2, 12]] }],
  marks: {},
};

export const bahiaRule = {
  item: 'net',
  use(world, r) { world.boost(r, 1.2, 15); },
};
