// What you can change about the animal. See the top of ../builds.js for how a part works.
// An animal is five pieces that fit any other: body, head, horns, mane and tail (render/mounts.js). `mount` is the body, and the other four follow it until somebody picks their own.
import { colours } from './palette.js';
const own = { id: 'own', name: 'Original' }, pick = (key, list) => [own, ...list.map(([id, name, more]) => ({ id, name, rider: { [key]: id, ...more } }))], one = (key) => colours((c) => ({ rider: { [key]: c } }));
const light = (h) => [1, 3, 5].reduce((s, i, k) => s + parseInt(h.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0), dim = (h, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const NIGHT = 46, dark = (row, night) => { const l = light(row.coat); return { night, dyed: 1, coat: l > NIGHT ? dim(row.coat, (NIGHT * 0.6) / l) : row.coat }; }; // pale ink only shows on a dark coat
const KINDS = [['horse', 'Horse'], ['deer', 'Deer'], ['reindeer', 'Reindeer'], ['elk', 'Elk'], ['moose', 'Moose'], ['bull', 'Bull'], ['goat', 'Goat'], ['wolf', 'Wolf']];
const PAINTS = ['Suit of lights', 'Halo', 'Palace floor', 'Blue tiles', 'Polka frills', 'Night owls', 'Rose shawl', 'Punk stencils', 'Bull posters', 'Mission bells', 'Lions and castles', 'Hearts and knives', 'Iron and thorns', 'Bandana', 'Marked cards', 'Chain and swallows'];
const CLOTHS = ['Gold cord', 'Halos', 'Star tiles', 'Blue tiles', 'Polka dots', 'Owls', 'Roses', 'Stencils', 'Posters', 'Bells', 'Castles', 'Hearts', 'Ironwork', 'Paisley', 'Cards', 'Swallows'];
export const MOUNT = [
  { id: 'animal', name: 'Animal', step: 'Animal', kind: 'pick', shot: 'mount', options: pick('mount', KINDS) },
  { id: 'animalHead', name: 'Head', step: 'Head', kind: 'pick', shot: 'mount-head', options: pick('head', KINDS) },
  { id: 'animalEyes', name: 'Eyes', step: 'Head', kind: 'pick', shot: 'mount-head', options: pick('eyes', [['dark', 'Dark'], ['bright', 'Bright'], ['glow', 'Glowing']]) },
  { id: 'animalEyesColour', name: 'Eye colour', step: 'Head', kind: 'colour', of: 'animalEyes', shot: 'mount-head', options: one('eyesC') },
  { id: 'faceGear', name: 'Face gear', step: 'Head', kind: 'pick', shot: 'mount-head', options: pick('faceGear', [['none', 'None'], ['plate', 'Steel plate'], ['skull', 'Bone mask'], ['bandana', 'Bandana'], ['blinkers', 'Blinkers'], ['plume', 'Plumes']]) },
  { id: 'faceGearColour', name: 'Face gear colour', step: 'Head', kind: 'colour', of: 'faceGear', shot: 'mount-head', options: one('faceGearC') },
  { id: 'collar', name: 'Collar', step: 'Head', kind: 'pick', shot: 'mount-head', options: pick('collar', [['none', 'None'], ['bells', 'Bells'], ['spikes', 'Spikes'], ['chain', 'Chain'], ['scarf', 'Neckerchief']]) },
  { id: 'collarColour', name: 'Collar colour', step: 'Head', kind: 'colour', of: 'collar', shot: 'mount-head', options: one('collarC') },
  { id: 'horns', name: 'Horns', step: 'Horns', kind: 'pick', shot: 'mount-head', options: pick('horns', [['none', 'None'], ['deer', 'Deer antlers'], ['reindeer', 'Reindeer antlers'], ['elk', 'Elk antlers'], ['moose', 'Moose antlers'], ['bull', 'Bull horns'], ['goat', 'Goat horns'], ['ram', 'Ram curls'], ['longhorn', 'Longhorns'], ['broken', 'Broken antler'], ['spear', 'Spear horns'], ['lone', 'Lone horn'], ['thorns', 'Thorns'], ['iron', 'Iron horns']]) },
  { id: 'hornsColour', name: 'Horn colour', step: 'Horns', kind: 'colour', of: 'horns', shot: 'mount-head', options: one('hornsC') },
  { id: 'mane', name: 'Mane', step: 'Mane and tail', kind: 'pick', shot: 'mount-head', options: pick('maneKind', [['none', 'None'], ['horse', 'Long mane'], ['reindeer', 'Snow ruff'], ['elk', 'Dark ruff'], ['moose', 'Throat bell'], ['goat', 'Winter beard'], ['wolf', 'Hackles'], ['mohawk', 'Mohawk'], ['roach', 'Clipped'], ['braids', 'Braids'], ['lion', 'Full ruff'], ['spikes', 'Steel spikes']]) },
  { id: 'maneColour', name: 'Mane colour', step: 'Mane and tail', kind: 'colour', of: 'mane', shot: 'mount-head', options: one('maneC') },
  { id: 'tail', name: 'Tail', step: 'Mane and tail', kind: 'pick', shot: 'mount-tail', options: pick('tail', [['none', 'None'], ['horse', 'Long tail'], ['deer', 'White flick'], ['reindeer', 'Short flick'], ['elk', 'Stub'], ['bull', 'Tassel'], ['wolf', 'Wolf brush'], ['braid', 'Braid'], ['knot', 'Tied up'], ['fox', 'Fox brush'], ['rattle', 'Rattle']]) },
  { id: 'tailColour', name: 'Tail colour', step: 'Mane and tail', kind: 'colour', of: 'tail', shot: 'mount-tail', options: one('tailC') },
  { id: 'fur', name: 'Coat', step: 'Coat', kind: 'pick', shot: 'mount', options: pick('fur', [['sleek', 'Sleek'], ['shaggy', 'Shaggy']]) },
  { id: 'coatColour', name: 'Coat colour', step: 'Coat', kind: 'colour', of: 'fur', shot: 'mount', options: colours((c) => ({ rider: { coat: c, dyed: 1, night: light(c) < NIGHT ? 1 : 0 } })) },
  { id: 'marks', name: 'Markings', step: 'Coat', kind: 'pick', shot: 'mount', options: pick('marks', [['none', 'None'], ['dapple', 'Dapples'], ['patches', 'Paint patches'], ['spots', 'Appaloosa'], ['leopard', 'Leopard spots'], ['stripes', 'Stripes'], ['bones', 'Bones']]) },
  { id: 'marksColour', name: 'Markings colour', step: 'Coat', kind: 'colour', of: 'marks', shot: 'mount', options: one('marksC') },
  { id: 'faceMarks', name: 'Face marking', step: 'Coat', kind: 'pick', shot: 'mount-head', options: pick('faceMarks', [['none', 'None'], ['blaze', 'Blaze'], ['star', 'Star'], ['bald', 'White face'], ['mask', 'Bandit mask']]) },
  { id: 'faceMarksColour', name: 'Face marking colour', step: 'Coat', kind: 'colour', of: 'faceMarks', shot: 'mount-head', options: one('faceMarksC') },
  { id: 'socks', name: 'Socks', step: 'Coat', kind: 'pick', shot: 'mount', options: [own, ...[['none', 'None', [0, 0, 0, 0], 0], ['short', 'Short', [1, 1, 1, 1], 0], ['front', 'Front pair', [1, 1, 0, 0], 0], ['back', 'Back pair', [0, 0, 1, 1], 0], ['odd', 'Odd ones', [1, 0, 0, 1], 0], ['tall', 'Tall', [1, 1, 1, 1], 0.32]].map(([id, name, socks, sockUp]) => ({ id, name, rider: { socks, sockUp } }))] },
  { id: 'socksColour', name: 'Sock colour', step: 'Coat', kind: 'colour', of: 'socks', shot: 'mount', options: one('socksC') },
  { id: 'hoovesColour', name: 'Hoof colour', step: 'Coat', kind: 'colour', shot: 'mount', options: one('hoofC') },
  { id: 'paint', name: 'Paint job', step: 'Paint', kind: 'pick', shot: 'mount', options: [own, { id: 'none', name: 'No paint', rider: { job: -1 } }, ...PAINTS.map((name, job) => ({ id: `job${job}`, name, rider: { job } }))] },
  { id: 'paintColour', name: 'Paint colour', step: 'Paint', kind: 'colour', of: 'paint', shot: 'mount', options: one('paintC') },
  { id: 'paintTrim', name: 'Second colour', step: 'Paint', kind: 'colour', of: 'paint', shot: 'mount', options: one('paintP') },
  { id: 'lines', name: 'Drawn lines', step: 'Paint', kind: 'pick', shot: 'mount', options: [own, { id: 'dark', name: 'Black ink', rider: { night: 0 } }, { id: 'pale', name: 'Night, pale ink', rider: (r) => dark(r, 1) }, { id: 'neon', name: 'Night, neon ink', rider: (r) => dark(r, 2) }] },
  { id: 'blanket', name: 'Blanket', step: 'Paint', kind: 'pick', shot: 'mount', options: [own, { id: 'plain', name: 'Plain', rider: { blanket: -1 } }, { id: 'serape', name: 'Serape stripes', rider: { blanket: 16 } }, { id: 'diamond', name: 'Desert diamond', rider: { blanket: 17 } }, ...CLOTHS.map((name, blanket) => ({ id: `cloth${blanket}`, name, rider: { blanket } }))] },
  { id: 'blanketColour', name: 'Blanket colour', step: 'Paint', kind: 'colour', of: 'blanket', shot: 'mount', options: one('blanketC') },
  { id: 'saddleColour', name: 'Saddle colour', step: 'Paint', kind: 'colour', shot: 'mount', options: one('saddleC') },
  { id: 'tackColour', name: 'Reins and straps', step: 'Paint', kind: 'colour', shot: 'mount-head', options: one('tackC') },
];
// ---------- which pieces a row (riderOf(look)) comes out with ----------
const HORNS = { horse: 'none', wolf: 'none' }, MANES = { deer: 'none', bull: 'none' }; // everything else wears its own kind
export function piecesOf(row) { const body = row.mount, head = row.head ?? body; return { body, head, horns: row.horns ?? HORNS[head] ?? head, mane: row.maneKind ?? MANES[body] ?? body, tail: row.tail ?? body, collar: row.collar ?? (body === 'reindeer' ? 'bells' : 'none'), faceGear: row.faceGear ?? 'none', fur: row.fur ?? (body === 'goat' ? 'shaggy' : 'sleek') }; }
// "wolf", or "wolf-headed bull": for a line such as "Rides a ...".
export function animalName(row) { const { body, head } = piecesOf(row), n = (id) => KINDS.find(([k]) => k === id)?.[1].toLowerCase() || 'horse'; return head === body ? n(body) : `${n(head)}-headed ${n(body)}`; }
