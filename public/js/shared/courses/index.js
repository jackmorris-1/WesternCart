// The courses with a rule of their own. One file each: the trail, its rule and its item. See README.md here before adding another.
import { neon, neonRule } from './neon.js';
import { bahia, bahiaRule } from './bahia.js';
import { herd, herdRule } from './herd.js';
import { scrap, scrapRule } from './scrap.js';
import { mirror, mirrorRule } from './mirror.js';
import { dragon, dragonRule } from './dragon.js';
import { fair, fairRule } from './fair.js';
export const COURSES = [neon, bahia, herd, scrap, mirror, dragon];
export const RULES = { neon: neonRule, bahia: bahiaRule, herd: herdRule, scrap: scrapRule, mirror: mirrorRule, dragon: dragonRule };
COURSES.push(fair); RULES.fair = fairRule;
import { motel, motelRule } from './motel.js';
COURSES.push(motel);
RULES.motel = motelRule;
