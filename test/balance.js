// node test/balance.js <track>: does riding well pay off, and does the order keep changing?
import { World } from '../public/js/shared/world.js'; import { trackById } from '../public/js/shared/tracks.js';
const def = trackById(process.argv[2]), SEEDS = 6;
function race(style, seed) { // same driver brain, different habits
  const w = new World(def, Array.from({ length: 8 }, (_, i) => ({ bot: i < 7 })), { level: 1, seed }), me = w.racers[7]; me.mem.skill = 0.85; let swaps = 0, last = 0, lastT = 0; const gaps = [];
  while (w.phase !== 'done' && w.tick < 60 * 240) {
    let inp = w.phase === 'count' ? { steer: 0, use: 0 } : w.think(me); me.mult = 1; if (style === 'noslide' && w.phase !== 'count') inp = { ...inp, drift: false, steer: inp.steer };
    if (style === 'idle') inp = { steer: 0, assist: true, use: Math.floor(w.tick / 200) }; w.step([,,,,,,, inp]); w.events.length = 0;
    if (w.phase === 'race' && w.tick % 30 === 0) { if (last && me.place !== last) { swaps++; gaps.push(w.time - lastT); lastT = w.time; } last = me.place; }
  }
  return { t: me.finT || 999, place: me.place, swaps };
}
for (const style of ['slides', 'noslide', 'idle']) { const r = Array.from({ length: SEEDS }, (_, i) => race(style, i + 1)), avg = (k) => (r.reduce((a, x) => a + x[k], 0) / SEEDS).toFixed(1); console.log(`${def.id.padEnd(8)} ${style.padEnd(8)} time ${avg('t')}s  place ${avg('place')}  place changes ${avg('swaps')}`); }
