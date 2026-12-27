// What you can change about the rider's face, hat, coat and colours. See the top of ../builds.js for how a part works.
// The patches here are for `cast` (the CAST table in render/people.js, which says what each word means) and `rider` (RIDERS). Each piece carries everything that belongs to it, so it looks the same on whichever rider you start from.
import { colours } from './palette.js';
const own = { id: 'own', name: 'Original' }, cast = (id, name, patch) => ({ id, name, cast: patch }), pick = (id, name, step, shot, options) => ({ id, name, step, kind: 'pick', shot, options: [own, ...options] }), colour = (id, name, step, shot, of, patch) => ({ id, name, step, kind: 'colour', shot, ...(of && { of }), options: colours(patch) });
const tint = (key) => (c) => ({ cast: { [key]: c } });

// ---------- face ----------
// Whatever a rider has over the face, as one `veil`. The lit hoods and the plague doctor's beak are written differently in CAST.
const veil = (r) => r.veil || (r.face === 'hood' ? { low: 'hood', lamp: r.lamp, lens: r.glow } : r.face === 'plague' ? { low: 'plague', lens: '#ff5a2a' } : {});
const sex = (r) => (r.face === 'f' ? 'f' : 'm'), CLOTHS = ['cloth', 'wrap', 'gas', 'jaw'];
// A mask over the mouth keeps the eyewear you had (goggles if you had none). One that covers the whole face comes with eyes of its own, until you put something over them.
const mask = (id, name, v, more) => cast(id, name, (r) => { const o = veil(r); return { face: sex(r), veil: { lens: o.lens, ...(CLOTHS.includes(v.low) && { eyes: o.eyes || 'goggles' }), ...v }, ...more }; });
const eyes = (id, name) => cast(id, name, (r) => ({ face: sex(r), veil: { ...veil(r), eyes: id } }));
const MASKS = [mask('bandana', 'Bandana', { low: 'cloth', loose: 1 }, { print: 0 }), mask('dotted', 'Dotted bandana', { low: 'cloth', loose: 1 }, { print: 'dots' }), mask('flakes', 'Star bandana', { low: 'cloth', loose: 1 }, { print: 'flakes' }), mask('wrap', 'Dust wrap', { low: 'wrap' }),
  mask('gas', 'Gas mask', { low: 'gas', c: '#5a3a26' }), mask('spikedgas', 'Spiked gas mask', { low: 'gas', c: '#39412a', spikes: 1 }), mask('jaw', 'Skull jaw', { low: 'jaw', c: '#f2e4c4' }), mask('fangs', 'Fanged jaw', { low: 'jaw', c: '#e9e6f4', fangs: 1 }),
  mask('skull', 'Skull mask', { low: 'mask', shape: 'skull', c: '#f2e4c4' }), mask('gold', 'Gold mask', { low: 'mask', shape: 'gold', c: '#ffc93f', lens: 0 }), mask('wood', 'Wooden mask', { low: 'mask', shape: 'wood', c: '#9a6234' }), mask('steel', 'Steel mask', { low: 'mask', shape: 'steel', c: '#b9c2cf' }),
  mask('wrestler', 'Wrestling mask', { low: 'lucha' }), mask('plague', 'Plague mask', { low: 'plague', c: '#efe6d2' }), mask('lamp', 'Lamp hood', { low: 'hood', lamp: 'round' }), mask('jagged', 'Jagged hood', { low: 'hood', lamp: 'cross' }), mask('ghost', 'Ghost hood', { low: 'hood', lamp: 'slits' })];
const EYES = [eyes('goggles', 'Goggles'), eyes('shades', 'Round shades'), eyes('slit', 'Glowing eyes'), eyes('visor', 'Visor'), eyes('patch', 'Eye patch'), eyes('party', 'Party mask'), eyes('none', 'Dark')];
const HAIR = [['cropped', 'Hidden'], ['short', 'Short'], ['curls', 'Curls'], ['long', 'Long'], ['white', 'Loose locks'], ['fringe', 'Fringe'], ['bun', 'Bun'], ['tail', 'Ponytail'], ['braid', 'Side braid'], ['braids', 'Two braids'], ['dreads', 'Dreadlocks'], ['mohawk', 'Mohawk']].map(([id, name]) => cast(id, name, { hair: id, big: 1 }));
const BEARD = [['none', 'No beard'], ['goatee', 'Goatee'], ['point', 'Pointed beard'], ['full', 'Full beard'], ['long', 'Long beard'], ['braided', 'Braided beard']].map(([id, name]) => cast(id, name, { beard: id === 'none' ? null : id }));

// ---------- hat ----------
// One thing on the head at a time: an animal hood takes the hat's place, and a hat the hood's.
const hat = (id, name, o) => cast(id, name, { hat: null, hood: null, under: null, studs: 0, ...o });
const HATS = [hat('none', 'No hat', {}), hat('cowboy', 'Cowboy hat', { hat: 'cowboy' }), hat('spiked', 'Spiked cowboy hat', { hat: 'stetson' }), hat('studded', 'Studded cowboy hat', { hat: 'stetson', studs: 1 }), hat('longhorn', 'Longhorn hat', { hat: 'longhorn' }), hat('cavalry', 'Cavalry hat', { hat: 'cavalry' }), hat('sombrero', 'Sombrero', { hat: 'sombrero' }),
  hat('flat', 'Flat hat', { hat: 'cordobes' }), hat('scarfhat', 'Flat hat and headscarf', { hat: 'cordobes', under: 'kerchief' }), hat('wide', 'Feathered hat', { hat: 'wide' }), hat('bowler', 'Bowler hat', { hat: 'bowler' }), hat('top', 'Top hat', { hat: 'top' }), hat('bicorne', "Officer's hat", { hat: 'bicorne' }), hat('montera', "Bullfighter's cap", { hat: 'montera' }), hat('trapper', 'Trapper cap', { hat: 'trapper' }), hat('miner', "Miner's helmet", { hat: 'miner' }),
  hat('crown', 'Crown', { hat: 'crown' }), hat('comb', 'Comb and roses', { hat: 'comb' }), hat('antlers', 'Antlers', { hat: 'antlers' }), hat('bear', 'Bear hood', { hood: 'bear' }), hat('wolf', 'Wolf hood', { hood: 'wolf' }), hat('moose', 'Moose hood', { hood: 'moose' }), hat('deer', 'Deer hood', { hood: 'deer' }), hat('reindeer', 'Reindeer hood', { hood: 'reindeer' })];

// ---------- coat ----------
const coat = (id, name, shag, bulk, o) => cast(id, name, { shag, bulk, cut: 0, sharp: 0, ermine: 0, feathers: 0, spots: 0, frost: 0, claws: 0, ...o });
const COATS = [coat('duster', 'Long duster', 0.08, 1, { cut: 'long', sharp: 1 }), coat('short', 'Short jacket', 0.3, 0.96, { cut: 'short' }), coat('collar', 'High collar coat', 0.16, 1, { cut: 'collar', sharp: 1 }), coat('plates', 'Plated coat', 0.3, 1.04, { cut: 'plates' }), coat('poncho', 'Poncho', 0.22, 1.04, { cut: 'poncho' }),
  coat('riding', 'Riding coat', 0.12, 1), coat('velvet', 'Royal coat', 0.2, 1, { ermine: 1 }), coat('parka', 'Padded parka', 0.35, 1.08), coat('hide', 'Heavy hide', 0.3, 1.16), coat('fleece', 'Sheepskin', 0.6, 1), coat('fawn', 'Spotted hide', 0.55, 0.96, { spots: 1 }), coat('feather', 'Feather coat', 0.9, 1.04, { feathers: 1 }), coat('wolf', 'Wolf fur', 1.15, 1.02, { frost: 1 }), coat('bear', 'Bear fur', 1.0, 1.16, { claws: 1 }), coat('goat', 'Mountain goat', 1.35, 1.06)];
const NECK = [['none', 'Nothing'], ['kerchief', 'Neckerchief'], ['wrap', 'Big scarf'], ['bolo', 'Bolo tie']].map(([id, name]) => cast(id, name, { neck: id }));

const PRINTS = ['Suns', 'Halos and hearts', 'Star tiles', 'Painted tiles', 'Dots', 'Owls and bats', 'Roses', 'Cactus and pins', 'Big words', 'Bells and flakes', 'Lions and castles', 'Hearts and daggers', 'Iron scrolls', 'Paisley', 'Playing cards', 'Swallows', 'Plain'].map((name, i) => ({ id: i === 16 ? 'plain' : `print${i}`, name, rider: { motif: i } }));

export const RIDER = [
  pick('mask', 'Mask', 'Face', 'head', MASKS), colour('maskc', 'Mask colour', 'Face', 'head', 'mask', (c) => ({ cast: (r) => ({ veil: { ...veil(r), c } }) })),
  pick('eyes', 'Eyes', 'Face', 'head', EYES), colour('lens', 'Glass and glow', 'Face', 'head', 'eyes', (c) => ({ cast: (r) => ({ veil: { ...veil(r), lens: c } }) })),
  pick('hair', 'Hair', 'Face', 'head', HAIR), colour('hairc', 'Hair colour', 'Face', 'head', 'hair', tint('hairc')),
  pick('beard', 'Beard', 'Face', 'head', BEARD), colour('beardc', 'Beard colour', 'Face', 'head', 'beard', tint('beardc')),
  pick('hat', 'Hat', 'Hat', 'head', HATS), colour('hatc', 'Hat colour', 'Hat', 'head', 'hat', tint('hatc')), colour('bandc', 'Band and trim', 'Hat', 'head', 'hat', tint('bandc')),
  pick('coat', 'Coat', 'Coat', 'body', COATS), colour('coatc', 'Coat colour', 'Coat', 'body', 'coat', tint('fur')), colour('panelc', 'Printed panels', 'Coat', 'body', 'coat', tint('panelc')), colour('trimc', 'Collar and cuffs', 'Coat', 'body', 'coat', tint('trim')), colour('tipsc', 'Fur tips', 'Coat', 'body', 'coat', tint('dye')),
  pick('neck', 'Neck', 'Coat', 'body', NECK), colour('neckc', 'Neck colour', 'Coat', 'body', 'neck', tint('neckc')),
  colour('colour', 'Main colour', 'Colours', 'body', null, (c) => ({ rider: { color: c } })), pick('print', 'Print', 'Colours', 'body', PRINTS), colour('printc', 'Print colour', 'Colours', 'body', 'print', (c) => ({ rider: { pop: c } })),
  colour('legsc', 'Trousers', 'Colours', 'body', null, tint('legsc')), colour('bootsc', 'Boots', 'Colours', 'body', null, tint('bootsc')), colour('glovesc', 'Gloves', 'Colours', 'body', null, tint('glovesc')),
];
