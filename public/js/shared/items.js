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
  { id: 'train', name: 'Iron Horse', hint: 'Ride the rails past everyone' },
  { id: 'sixshooter', name: 'Sixshooter', hint: 'Six shots. Two quick hits knock a rider off', n: 6 },
  { id: 'shotgun', name: 'Shotgun', hint: 'Tap to blast ahead, hold to blast behind' },
  { id: 'whiskey', name: 'Whiskey', hint: 'Steady in the saddle, and a bit quicker' },
  { id: 'horde', name: 'Longhorn Stampede', hint: 'Sends a herd charging up the trail' },
];
export const ITEM = Object.fromEntries(ITEMS.map((it, i) => (it ? [it.id, i] : ['none', 0])));
//             front  .25   .5   .75  back
// Retired from the draw: carrot bunch (kicks already do that) and tumbleweed (the stampede does it better). They still work if handed out.
const W = {
  carrot:     [24,    20,   14,  6,   0],
  snake:      [30,    14,   5,   0,   0],
  dynamite:   [14,    14,   12,  6,   0],
  shotgun:    [22,    16,   10,  4,   0],
  whiskey:    [10,    14,   14,  10,  4],
  horseshoe:  [0,     14,   14,  8,   2],
  sixshooter: [0,     14,   18,  16,  10],
  lasso:      [0,     8,    12,  14,  10],
  horde:      [0,     0,    8,   14,  14],
  star:       [0,     0,    6,   14,  24],
  devil:      [0,     0,    3,   7,   8],
  train:      [0,     0,    0,   7,   26],
};
export function pickItem(place, count, rand, block = {}) {
  const f = count < 2 ? 0.4 : (place - 1) / (count - 1), q = f * 4, a = Math.min(3, Math.floor(q)), t = q - a;
  let total = 0; const list = [];
  for (const k in W) { if (block[k]) continue; const w = W[k][a] * (1 - t) + W[k][a + 1] * t; if (w > 0) { total += w; list.push([k, w]); } }
  let r = rand() * total;
  for (const [k, w] of list) if ((r -= w) <= 0) return ITEM[k];
  return ITEM.carrot;
}
