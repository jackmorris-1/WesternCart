// Item ids are array positions, so they travel over the network as single numbers. 0 = empty.
export const ITEMS = [
  null,
  { id: 'carrot', name: 'Carrot', hint: 'Speed burst' },
  { id: 'carrots', name: 'Carrot Bunch', hint: 'Three bursts', n: 3 },
  { id: 'horseshoe', name: 'Lucky Horseshoe', hint: 'Homes in on the rider ahead' },
  { id: 'tumbleweed', name: 'Tumbleweed', hint: 'Bounces down the trail' },
  { id: 'snake', name: 'Rattlesnake', hint: 'Drop it behind you' },
  { id: 'dynamite', name: 'Dynamite', hint: 'Lob it up the trail' },
  { id: 'lasso', name: 'Lasso', hint: 'Rope them, then tap to haul yourself past' },
  { id: 'star', name: "Sheriff's Star", hint: 'Fast and untouchable' },
  { id: 'devil', name: 'Dust Devil', hint: 'Hunts down first place' },
  { id: 'train', name: 'Raging Bull', hint: 'Dead last only. Leap on and flatten everyone' },
  { id: 'sixshooter', name: 'Sixshooter', hint: 'Three pulls. Two hits stagger a rider', n: 3 },
  { id: 'shotgun', name: 'Shotgun', hint: 'Blasts whoever is close. Nobody ahead? It launches you', n: 2 },
  { id: 'goat', name: 'Angry Goat', hint: 'Runs all the way up and butts first place' }, // last place only, see world.js
  { id: 'gatling', name: 'Gatling Gun', hint: 'A storm of bullets, ahead or behind' },
  { id: 'rocket', name: 'Firework Rocket', hint: 'Straight, fast and goes bang' },
  { id: 'keg', name: 'Powder Keg', hint: 'Roll it on or drop it behind. Huge bang' },
  { id: 'saddle', name: 'Rocket Saddle', hint: 'Blasts you along and holds the trail' },
  // One of these per trail, found nowhere else. See LOCAL below.
  { id: 'bullrun', name: 'Loose Bull', hint: 'Open the gate and let him run' },
  { id: 'flood', name: 'Flash Flood', hint: 'A wall of water, bank to bank' },
  { id: 'idol', name: 'Rolling Idol', hint: 'Every temple has one' },
  { id: 'thumper', name: 'Worm Call', hint: 'A worm throws you up the trail' },
  { id: 'orecart', name: 'Runaway Cart', hint: 'No brakes, no driver' },
  { id: 'bouncer', name: 'Sky Shroom', hint: 'Bounce clean over everybody' },
  { id: 'bolt', name: 'Bottled Lightning', hint: 'Strikes the rider ahead' },
  { id: 'tumblers', name: 'Tumble Trio', hint: 'Three at once, bank to bank' },
  { id: 'stampede', name: 'Stampede', hint: 'The whole herd, right now' },
  { id: 'phantom', name: 'Ghost Ride', hint: 'Fast, and nothing can touch you' },
  { id: 'avalanche', name: 'Avalanche', hint: 'It only gets bigger' },
  { id: 'spraycan', name: 'Spray Can', hint: 'Slippery paint behind you' },
  { id: 'net', name: 'Fishing Net', hint: 'Ties up the riders ahead' },
  { id: 'cowbell', name: 'Cowbell', hint: 'Tips the whole herd' },
  { id: 'magnet', name: 'Pocket Magnet', hint: 'Steals the next item, or pulls you up' },
  { id: 'twin', name: 'Mirror Twin', hint: 'Takes the next hit for you' },
  { id: 'dragonhead', name: 'Dragon Head', hint: 'Charge and shove for three seconds' },
  { id: 'musicbox', name: 'Music Box', hint: 'Sends riders just ahead to sleep' },
  { id: 'wakeup', name: 'Wake-up Call', hint: 'Drop it behind. It rings, they jump' },
];
// Which trail hands out which, and for the ones that roll: what it looks like, how many, how wide.
export const LOCAL = { rodeo: 'bullrun', river: 'flood', wonders: 'idol', dunes: 'thumper', mine: 'orecart', falls: 'bouncer', storm: 'bolt', sundown: 'tumblers', deadman: 'stampede', ghost: 'phantom', peak: 'avalanche', neon: 'spraycan', bahia: 'net', herd: 'cowbell', scrap: 'magnet', mirror: 'twin', dragon: 'dragonhead' };
LOCAL.fair = 'musicbox';
LOCAL.motel = 'wakeup';
export const ROLLERS = { bullrun: { look: 'bull', n: 1, r: 2.6 }, flood: { look: 'flood', n: 1, r: 6.5 }, idol: { look: 'boulder', n: 1, r: 2.8 }, orecart: { look: 'cart', n: 2, r: 2 }, tumblers: { look: 'tumble', n: 3, r: 1.9 }, stampede: { look: 'cow', n: 4, r: 1.9 }, avalanche: { look: 'snowball', n: 1, r: 3 } };
// Swipe down (or the back key) sends these behind you instead.
export const BACKWARD = new Set(['snake', 'horseshoe', 'tumbleweed', 'dynamite', 'sixshooter', 'shotgun', 'gatling', 'rocket', 'keg', 'lasso']);
export const ITEM = Object.fromEntries(ITEMS.map((it, i) => (it ? [it.id, i] : ['none', 0])));
// Each one a different kind of trouble. Tumbleweed, star and devil stay defined above but out of the crates.
//             front  .25   .5   .75  back
const W = {
  carrot:     [30,    24,   20,  14,  10],
  snake:      [46,    20,   6,   0,   0],
  shotgun:    [24,    22,   18,  14,  8],
  sixshooter: [0,     22,   24,  20,  12],
  horseshoe:  [0,     16,   18,  16,  10],
  dynamite:   [0,     12,   16,  12,  8],
  lasso:      [0,     4,    12,  18,  16],
  gatling:    [0,     10,   16,  16,  12],
  rocket:     [6,     16,   18,  16,  10],
  keg:        [20,    16,   12,  8,   4],
  saddle:     [0,     4,    10,  18,  22],
  train:      [0,     0,    0,   0,   46], // dead last only, see trainOk in world.js
};
// far: 0 = right on somebody's tail, 1 = properly left behind. Being last but close gets you a scrap; being last and lost gets you the big stuff.
export function pickItem(place, count, rand, block = {}, far = 1) {
  const f = count < 2 ? 0.4 : ((place - 1) / (count - 1)) * (0.82 + 0.18 * far), q = f * 4, a = Math.min(3, Math.floor(q)), t = q - a;
  let total = 0; const list = [];
  for (const k in W) { if (block[k]) continue; const w = W[k][a] * (1 - t) + W[k][a + 1] * t; if (w > 0) { total += w; list.push([k, w]); } }
  if (block.mine) { const w = [8, 18, 20, 20, 16], v = w[a] * (1 - t) + w[a + 1] * t; total += v; list.push([block.mine, v]); }
  let r = rand() * total;
  for (const [k, w] of list) if ((r -= w) <= 0) return ITEM[k];
  return ITEM.carrot;
}
