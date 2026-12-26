// Item ids are array positions, so they travel over the network as single numbers. 0 = empty.
export const ITEMS = [
  null,
  { id: 'carrot', name: 'Carrot', hint: 'Speed burst' },
  { id: 'carrots', name: 'Carrot Bunch', hint: 'Three bursts', n: 3 },
  { id: 'horseshoe', name: 'Lucky Horseshoe', hint: 'Homes in on the rider ahead' },
  { id: 'tumbleweed', name: 'Tumbleweed', hint: 'Bounces down the trail' },
  { id: 'snake', name: 'Rattlesnake', hint: 'Drop it behind you' },
  { id: 'dynamite', name: 'Dynamite', hint: 'Lob it up the trail' },
  { id: 'lasso', name: 'Lasso', hint: 'Reel in the rider ahead' },
  { id: 'star', name: "Sheriff's Star", hint: 'Fast and untouchable' },
  { id: 'devil', name: 'Dust Devil', hint: 'Hunts down first place' },
  { id: 'train', name: 'Iron Horse', hint: 'Plough through everyone' },
  { id: 'goat', name: 'Angry Goat', hint: 'Runs down the closest rider' },
];
export const ITEM = Object.fromEntries(ITEMS.map((it, i) => (it ? [it.id, i] : ['none', 0])));
// Five power-ups for now, each one a different kind of trouble. The rest stay defined above but out of the crates.
//             front  .25   .5   .75  back
const W = {
  carrot:     [38,    34,   28,  20,  12],
  snake:      [62,    26,   8,   0,   0],
  horseshoe:  [0,     28,   30,  26,  14],
  goat:       [0,     8,    16,  18,  14],
  train:      [0,     0,    4,   20,  48],
};
export function pickItem(place, count, rand, block = {}) {
  const f = count < 2 ? 0.4 : (place - 1) / (count - 1), q = f * 4, a = Math.min(3, Math.floor(q)), t = q - a;
  let total = 0; const list = [];
  for (const k in W) { if (block[k]) continue; const w = W[k][a] * (1 - t) + W[k][a + 1] * t; if (w > 0) { total += w; list.push([k, w]); } }
  let r = rand() * total;
  for (const [k, w] of list) if ((r -= w) <= 0) return ITEM[k];
  return ITEM.carrot;
}
