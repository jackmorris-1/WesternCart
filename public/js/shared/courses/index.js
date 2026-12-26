// The big four with a rule of their own. One file each: the trail, its rule and its item. See README.md here before adding another.
import { neon, neonRule } from './neon.js';
import { bahia, bahiaRule } from './bahia.js';
import { herd, herdRule } from './herd.js';
import { scrap, scrapRule } from './scrap.js';
export const COURSES = [neon, bahia, herd, scrap];
export const RULES = { neon: neonRule, bahia: bahiaRule, herd: herdRule, scrap: scrapRule };
