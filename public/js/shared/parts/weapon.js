// What you can change about the weapon. See the top of ../builds.js for how a part works. The models are in render/armory.js and look these ids up; reach, timing and force are the same whatever is picked.
import { ARM } from '../riders.js';
import { colours } from './palette.js';
const list = (key, all) => [{ id: 'own', name: 'Original' }, ...all.map(([id, name]) => ({ id, name, arm: { [key]: id } }))], tint = (key) => colours((c) => ({ arm: { [key]: c } }));
const pick = (id, name, step, key, all) => ({ id, name, step, kind: 'pick', shot: 'weapon', options: list(key, all) }), colour = (id, name, step, of, key) => ({ id, name, step, kind: 'colour', shot: 'weapon', of, options: tint(key) });
export const WEAPON = [
  { id: 'arm', name: 'Weapon', step: 'Weapon', kind: 'pick', shot: 'weapon', options: [{ id: 'own', name: 'Original' }, ...Object.entries(ARM).map(([id, [name, did]]) => ({ id, name, arm: { id, name, did } }))] },
  pick('armshape', 'Shape', 'Weapon', 'style', [['slim', 'Slim'], ['broad', 'Broad'], ['notched', 'Notched'], ['saw', 'Saw-toothed'], ['hooked', 'Hooked'], ['ornate', 'Ornate'], ['twin', 'Twin']]), // every kind of weapon has its own idea of each
  colour('armedgec', 'Edge colour', 'Weapon', 'armshape', 'edgeC'),
  pick('armgrip', 'Handle', 'Weapon', 'grip', [['oak', 'Oak'], ['ebony', 'Ebony'], ['bone', 'Bone'], ['horn', 'Horn'], ['leather', 'Laced leather'], ['iron', 'Iron'], ['rope', 'Rope'], ['bamboo', 'Bamboo'], ['studded', 'Studded']]),
  colour('armgripc', 'Handle colour', 'Weapon', 'armgrip', 'gripC'),
  pick('armwrap', 'Wrap', 'Weapon', 'wrap', [['bare', 'No wrap'], ['cord', 'Cord'], ['cross', 'Criss-cross'], ['ribbon', 'Loose ends'], ['bands', 'Buckled bands'], ['chain', 'Chain'], ['wire', 'Barbed wire'], ['beads', 'Beads'], ['fur', 'Fur']]),
  colour('armwrapc', 'Wrap colour', 'Weapon', 'armwrap', 'wrapC'),
  pick('armcap', 'End cap', 'Weapon', 'cap', [['ball', 'Ball'], ['spike', 'Spike'], ['ring', 'Ring'], ['skull', 'Skull'], ['gem', 'Gem'], ['spur', 'Spur'], ['claw', 'Claw'], ['bullet', 'Bullet']]),
  pick('armmetal', 'Metal', 'Finish', 'metal', [['polished', 'Polished'], ['blackened', 'Blackened'], ['blued', 'Blued'], ['gold', 'Gold'], ['brass', 'Brass'], ['copper', 'Copper'], ['hammered', 'Hammered'], ['damascus', 'Damascus'], ['heat', 'Heat-tinted'], ['rusty', 'Rusty'], ['obsidian', 'Obsidian'], ['bone', 'Carved bone']]),
  colour('armmetalc', 'Metal colour', 'Finish', 'armmetal', 'metalC'),
  colour('armtrimc', 'Fittings colour', 'Finish', 'armmetal', 'trimC'), // guard, collars, end cap, studs
  pick('armmark', 'Engraving', 'Finish', 'mark', [['runes', 'Runes'], ['stars', 'Stars'], ['diamonds', 'Diamonds'], ['bolts', 'Lightning'], ['scroll', 'Scrollwork'], ['waves', 'Waves'], ['arrows', 'Arrows'], ['hearts', 'Hearts'], ['crosses', 'Crosses'], ['suns', 'Suns'], ['snakes', 'Snakes']]),
  colour('armmarkc', 'Engraving colour', 'Finish', 'armmark', 'markC'),
  pick('armglow', 'Glow', 'Finish', 'glow', [['edge', 'Edge'], ['core', 'Centre line'], ['marks', 'Engraving'], ['vein', 'Cracks'], ['flames', 'Flames'], ['handle', 'Handle coil'], ['all', 'Whole blade']]),
  colour('armglowc', 'Glow colour', 'Finish', 'armglow', 'glowC'),
  pick('armcharm', 'Charm', 'Charm', 'charm', [['feather', 'Feather'], ['feathers', 'Three feathers'], ['tooth', 'Tooth'], ['teeth', 'String of teeth'], ['coin', 'Lucky coin'], ['ribbon', 'Ribbon'], ['bell', 'Bell'], ['horseshoe', 'Horseshoe'], ['star', 'Sheriff star'], ['dice', 'Dice'], ['key', 'Key'], ['bullet', 'Bullet'], ['skull', 'Skull'], ['paw', 'Lucky paw'], ['beads', 'Beads'], ['card', 'Ace of hearts'], ['catcher', 'Dreamcatcher'], ['bandana', 'Bandana']]),
  colour('armcharmc', 'Charm colour', 'Charm', 'armcharm', 'charmC'),
  pick('armslash', 'Slash', 'Charm', 'slash', [['clean', 'Clean arc'], ['flame', 'Flame'], ['lines', 'Speed lines'], ['sparks', 'Sparks'], ['ghost', 'Echo']]), // the stroke a swing leaves in the air. Spears and guns leave none
  colour('armslashc', 'Slash colour', 'Charm', 'armslash', 'slashC'),
];
