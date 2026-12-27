// Cloaks, and everything strapped, slung or pinned on the rider: bags, belts, shoulders, necks. Part of its own group, after rider.js. See the top of ../builds.js for how a part works.
// Pieces are drawn in render/gear.js (modelled), render/cloth.js (cloaks) and render/aura.js. Every piece has an id there. Only ever add to the ends of these lists.
import { colours } from './palette.js';
const OWN = { id: 'own', name: 'Original' }, STEP = 'Bags and gear';
const row = (list, patch) => [OWN, ...list.map(([id, name, ...more]) => ({ id, name, ...patch(id, ...more) }))];
const dye = (id, name, of, step, shot, key) => ({ id, name, step, kind: 'colour', shot, of, options: colours((c) => ({ cast: { [key]: c } })) });

// ---------- cloaks ----------
// [garment, how the shoulders of it are made]. Garments are in cloth.js, shoulders in render/gear.js
const CLOAKS = [['none', 'No cloak'], ['capote', 'Bullring cape'], ['cape', 'Long cape'], ['shroud', 'Shroud'], ['shawl', 'Fringed shawl'], ['pelisse', 'Fur hem cape'], ['muleta', 'Torn red cloth'], ['tails', 'Coat tails'], ['serape', 'Waist serape'], ['rags', 'Rags'], ['spikes', 'Spike cut tails'],
  ['duster', 'Long duster', 'capelet'], ['traveller', 'Hooded traveller', 'hood'], ['banner', 'Torn war banner', 'clasps'], ['mantle', 'Feathered mantle', 'feathers'], ['chief', 'Fur-shouldered cloak', 'fur'], ['neon', 'Neon edge cape', 'high'], ['blanket', 'Long fringe serape', 'drape'], ['twin', 'Twin tails', 'clasps'], ['half', 'One-shoulder cape', 'clasps'], ['patch', 'Patchwork cloak', 'hood']];
const CLOAK = [
  { id: 'cloak', name: 'Cloak', step: 'Cloak', kind: 'pick', shot: 'back', options: row(CLOAKS, (id, top = 'none') => ({ worn: (was) => [id === 'none' ? null : id, was[1]], cast: { top, cloakOn: 1 } })) },
  dye('cloak-colour', 'Cloak colour', 'cloak', 'Cloak', 'back', 'cloakC'),
  { id: 'cloak-lining', name: 'Lining colour', step: 'Cloak', kind: 'colour', shot: 'back', of: 'cloak', options: colours((c) => ({ lining: c })) },
  { id: 'cloak-picture', name: 'Big picture', step: 'Cloak', kind: 'pick', shot: 'back', options: row([['none', 'No picture'], ...['Gold cord', 'Burning heart', 'Star tiles', 'Painted tiles', 'Ruffles', 'Owl', 'Roses', 'Cactus', 'Fight poster', 'Bell tower', 'Castles and lions', 'Heart and daggers', 'Iron gate', 'Paisley', 'Hand of cards', 'Swallows', 'Skull', 'Rattlesnake', 'Sun wheel', 'Lightning', 'All-seeing eye', 'Scorpion', 'Horseshoe', 'Flames', 'Rib cage', 'Crescent moon'].map((name, n) => [name.toLowerCase().replace(/ /g, '-'), name, n])], (id, n = 'none') => ({ cast: { cloakArt: n } })) },
  dye('cloak-picture-colour', 'Picture and trim colour', 'cloak-picture', 'Cloak', 'back', 'cloakP'),
  { id: 'cloak-hem', name: 'Hem', step: 'Cloak', kind: 'pick', shot: 'back', options: row([['straight', 'Straight'], ['tatter', 'Tattered'], ['spikes', 'Spikes'], ['scallop', 'Scalloped'], ['fringe', 'Fringe'], ['fur', 'Fur'], ['longfringe', 'Long fringe'], ['shred', 'Shredded'], ['swallow', 'Swallowtail'], ['point', 'One point'], ['feather', 'Feather tips'], ['steps', 'Steps']], (id) => ({ cast: { cloakHem: id } })) },
  { id: 'cloak-collar', name: 'Cloak shoulders', step: 'Cloak', kind: 'pick', shot: 'body', options: row([['none', 'Plain'], ['capelet', 'Short cape'], ['hood', 'Hood, worn down'], ['fur', 'Heavy fur'], ['feathers', 'Feathers'], ['drape', 'Draped blanket'], ['high', 'High collar'], ['clasps', 'Clasps and chain']], (id) => ({ cast: { collar: id } })) },
  dye('cloak-collar-colour', 'Shoulder colour', 'cloak-collar', 'Cloak', 'body', 'collarC'),
  { id: 'underskirt', name: 'Under layer', step: 'Cloak', kind: 'pick', shot: 'back', options: row([['none', 'None'], ['under', 'Ragged'], ['skirt', 'Fringed']], (id) => ({ worn: (was) => [was[0], id === 'none' ? null : id] })) },
  dye('underskirt-colour', 'Under layer colour', 'underskirt', 'Cloak', 'back', 'underC'),
];

// ---------- gear: one list for each place on the body, so one of each can be worn at once. Picking something takes off whatever the stock rider had in that place ----------
const SLOTS = [
  ['pack', 'On the back', 'back', ['pack'], [['rucksack', 'Rucksack'], ['radiopack', 'Radio pack'], ['snowpack', 'Snow pack'], ['trunkpack', 'Giant pack'], ['amp', 'Amplifier'], ['coils', 'Sparking coils'], ['toolroll', 'Tool roll'], ['furpack', 'Trapper frame'], ['glowtank', 'Glow tanks'], ['strongbox', 'Strongbox'], ['shield', 'Round shield'], ['cage', 'Fire cage'], ['bullskull', 'Longhorn skull'], ['wings', 'Iron wings']]],
  ['slung', 'Slung across', 'back', [], [['bedroll', 'Bedroll'], ['banderillas', 'Bullring darts'], ['cane', 'Gold-topped cane'], ['axe', 'Long axe'], ['iceaxe', 'Ice axe'], ['antenna', 'Aerials'], ['rug', 'Rolled rug'], ['quiver', 'Quiver'], ['swords', 'Crossed swords'], ['warflag', 'War flag'], ['parasol', 'Parasol']]],
  ['chest', 'Across the chest', 'body', [], [['bandolier', 'Bandolier'], ['cans', 'Spray cans'], ['knives', 'Throwing knives'], ['rope', 'Coiled rope'], ['frogs', 'Gold braid'], ['vials', 'Glass vials'], ['tubes', 'Air hoses'], ['harness', 'Studded harness'], ['doublebelt', 'Double bandolier'], ['ribplate', 'Bone armour'], ['breastplate', 'Breastplate']]],
  ['belt', 'Belt', 'body', [], [['sash', 'Sash'], ['bigbuckle', 'Champion buckle'], ['gunbelt', 'Cartridge belt'], ['skullbelt', 'Skull belt'], ['chainbelt', 'Hip chains'], ['tassets', 'Hip plates']]],
  ['bags', 'Hip bags', 'body', ['belt'], [['pouches', 'Belt pouches'], ['holster', 'Twin holsters'], ['fan', 'Folding fan'], ['lantern', 'Lantern'], ['saddlebags', 'Saddlebags'], ['satchel', 'Satchel'], ['canteen', 'Canteen'], ['medicine', 'Medicine bag'], ['powderhorn', 'Powder horn']]],
  ['shoulders', 'Shoulders', 'body', [], [['spikes', 'Spikes'], ['horns', 'Bull horns'], ['lamp', 'Headlamp'], ['pauldrons', 'Steel plates'], ['bigplate', 'One big plate'], ['skulls', 'Skulls'], ['plumes', 'Feather plumes'], ['epaulettes', 'Gold fringe'], ['furpads', 'Fur pads']]],
  ['neck', 'Neck', 'body', [], [['chain', 'Gold chain'], ['bells', 'Bells'], ['charms', 'Lucky charms'], ['knot', 'Knotted scarf'], ['longscarf', 'Long scarf'], ['spikecollar', 'Spiked collar'], ['beads', 'Beads'], ['teeth', 'Fang necklace'], ['medal', 'Big medal'], ['gorget', 'Steel collar'], ['wrap', 'Big scarf'], ['bolo', 'Bolo tie']]],
  ['cuffs', 'Cuffs', 'body', [], [['claws', 'Claws'], ['spikecuffs', 'Spiked cuffs'], ['bangles', 'Bangles'], ['shackles', 'Broken shackles']]],
];
const slot = ([id, name, shot, also, list]) => { const mine = [...also, ...list.map((o) => o[0])], bare = id === 'neck' ? { bareNeck: 1 } : id === 'cuffs' ? { claws: 0 } : null;
  return [{ id, name, step: STEP, kind: 'pick', shot, options: row([['none', 'None'], ...list], (n) => ({ cast: (k) => ({ gear: [...k.gear.filter((g) => !mine.includes(g)), ...(n === 'none' ? [] : [n])], ...bare }) })) }, dye(`${id}-colour`, `${name} colour`, id, STEP, shot, `${id}C`)]; };
export const GEAR = [...CLOAK, ...SLOTS.flatMap(slot),
  { id: 'aura', name: 'Aura', step: STEP, kind: 'pick', shot: 'back', options: row([['none', 'None'], ['thorns', 'Halo of thorns'], ['sunburst', 'Gold sunburst'], ['lanterns', 'Circling lanterns'], ['embers', 'Embers'], ['cards', 'Floating cards'], ['aerials', 'Aerial crown'], ['sparks', 'Crackling coils'], ['crows', 'Crows'], ['blades', 'Fan of blades'], ['moon', 'Horned moon'], ['skulls', 'Circling skulls'], ['petals', 'Rose petals']], (id) => ({ cast: { aura: id } })) },
  dye('aura-colour', 'Aura colour', 'aura', STEP, 'back', 'auraC')];
