// Teaching while you ride, shared by phones and by keyboard riders on the big screen. No DOM in here.
// One instruction at a time, only when it can be acted on, gone the moment you have done it.
import { ITEMS } from '../shared/items.js';

// What the thing in your hand does, in about five words.
const USES = {
  carrot: 'Quick burst of speed', carrots: 'Three bursts of speed', horseshoe: 'Chases the rider ahead', tumbleweed: 'Rolls ahead and trips riders', snake: 'Drop it behind you', dynamite: 'Throw it ahead. Big bang',
  lasso: 'Reels in the rider ahead', star: 'Fast, and nothing hurts you', devil: 'Hunts down first place', train: 'Steams past everyone', sixshooter: 'Six shots straight ahead', shotgun: 'Tap ahead, hold for behind', whiskey: 'Faster, and nothing trips you', horde: 'Longhorns charge up the trail',
};
export const useOf = (item) => { const it = ITEMS[item]; return it ? USES[it.id] || it.hint || '' : ''; };

// What is coming up that a new rider needs telling about: 'log', 'barrels', 'bend' or ''.
export function cueFor(world, r) {
  const T = world.track; if (world.phase !== 'race' || r.finT) return '';
  const near = (list, a, b, wide) => (list || []).some((o) => { if (o.path) return false; const q = T.delta(r.s, o.s); return q > a && q < b && Math.abs((o.d || 0) - r.d) < (o.w || 1) + wide; });
  if (world.cue?.(r)) return near(T.hurdles, 0, 45, 5) ? 'log' : near(T.barrels, 0, 45, 5) ? 'barrels' : 'jump'; // only when a press would jump right now
  if (r.path) return '';
  for (const c of T.corners || []) { if (c.radius > 110) continue; const a = T.delta(r.s, c.s0), b = T.delta(r.s, c.apex); if ((a > 0 && a < 45) || (a <= 0 && b > 5 && b < 200)) return 'bend'; }
  return '';
}

const PATIENCE = 14, GIVE_UP = 3; // seconds one lesson may stay up per race; races before we stop offering it
export class Coach {
  // words(id, state) -> string. load/save keep { lesson: 1 } for done lessons and { '#lesson': n } for races it went unanswered.
  constructor({ words, known = {}, save = () => {} }) { this.words = words; this.known = known; this.save = save; this.reset(); }
  reset() { this.id = ''; this.shown = {}; this.skip = {}; this.steered = 0; this.wait = 0; this.good = 0; this.hold = 0; }
  done(id) { return !!this.known[id] || !!this.skip[id]; }
  get finished() { return ['steer', 'item', 'jump', 'slide'].every((k) => this.known[k]); }
  did(id) { if (this.known[id]) return; this.known[id] = 1; this.save(this.known); if (this.id === id) { this.id = ''; this.good = 0.9; this.wait = 1.6; } }
  // s: { racing, steer, item, cue, drift, level }
  update(dt, s) {
    if (!s.racing || this.finished) { this.id = ''; return this.good > 0 && s.racing ? (this.good -= dt, 'Good') : ''; }
    if (Math.abs(s.steer) > 0.3) this.steered += dt; if (this.steered > 1.1) this.did('steer');
    if (this.good > 0) { this.good -= dt; this.wait -= dt; return 'Good'; } if ((this.wait -= dt) > 0) return '';
    const ready = { steer: true, item: !!s.item, jump: ['log', 'barrels', 'jump'].includes(s.cue), slide: s.cue === 'bend' || !!s.drift };
    if (this.id && this.id !== 'steer' && !ready[this.id] && (this.hold -= dt) <= 0) this.id = '';
    if (this.id === 'item' && !s.item) this.id = ''; // used it, or lost it: nothing left to point at
    if (!this.id) for (const id of ['steer', 'item', 'jump', 'slide']) if (!this.done(id) && ready[id]) { this.id = id; this.hold = 1.2; break; }
    if (!this.id) return '';
    if ((this.shown[this.id] = (this.shown[this.id] || 0) + dt) > PATIENCE) { const k = this.id; this.skip[k] = 1; this.known['#' + k] = (this.known['#' + k] || 0) + 1; if (this.known['#' + k] >= GIVE_UP) this.known[k] = 1; this.save(this.known); this.id = ''; this.wait = 1.5; return ''; }
    return this.words(this.id, s);
  }
}
