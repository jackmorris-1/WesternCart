// node test/skill.js [track] [seeds]: does riding well pay off, how often does something happen, and does the order keep changing?
import { World } from '../public/js/shared/world.js'; import { trackById } from '../public/js/shared/tracks.js';
const def = trackById(process.argv[2]), SEEDS = +(process.argv[3] || 5); const mine = (r, k) => (r.reduce((a, x) => a + (x.ev['ME ' + k] || 0), 0) / SEEDS).toFixed(1);
const STYLES = { // same driver, different habits
  expert: (w, me, i) => { me.mem.skill = 0.95; return i; },
  nodrift: (w, me, i) => ({ ...i, drift: me.down ? i.drift : false, go: Math.abs(w.track.at(me.s + 22, {}).curv) < 0.03 }),
  floorit: (w, me, i) => ({ ...i, drift: me.down ? i.drift : false, go: true }),
  masher: (w, me, i) => ({ ...i, drift: w.tick % 12 < 6 }),
  lazydrag: (w, me, i) => (me.down ? { ...i, drift: false } : i),
  handsoff: () => ({ steer: 0, go: true, use: 0 }),
};
export function race(style, seed) {
  const w = new World(def, Array.from({ length: 8 }, (_, i) => ({ bot: i < 7 })), { level: 1, seed }), me = w.racers[7], ev = {}; me.mem.skill = 0.8; let swaps = 0, last = [], lead = 0, L = -1, boost = 0, n = 0;
  while (w.phase !== 'done' && w.tick < 60 * 300) {
    const base = w.phase === 'count' ? { steer: 0, use: 0, go: true } : w.think(me); me.mult = 0.95; w.step([,,,,,,, w.phase === 'count' ? base : STYLES[style](w, me, base)]);
    for (const e of w.events) { if (e.i === 7 && ['bump', 'hit'].includes(e.type)) ev['ME ' + e.type] = (ev['ME ' + e.type] || 0) + 1; const k = e.type === 'hit' ? 'hit:' + e.k : e.type === 'boost' ? 'boost:' + e.k : e.type === 'stumble' ? 'stumble:' + e.k : e.type; ev[k] = (ev[k] || 0) + 1; } w.events.length = 0;
    if (w.phase === 'race') for (const r of w.racers) { if (last[r.i] && r.place !== last[r.i]) swaps++; last[r.i] = r.place; if (r.place === 1 && L !== r.i) { L = r.i; lead++; } n++; if (r.boostT > 0) boost++; }
  }
  return { t: me.finT || 300, place: me.place, swaps, lead, ev, boost: boost / n, end: w.time, spread: Math.max(...w.racers.map((r) => r.finT || w.time)) - Math.min(...w.racers.map((r) => r.finT || w.time)) };
}
if (process.argv[1].endsWith('skill.js')) { let all;
  for (const s in STYLES) { if (process.argv[4] && process.argv[4] !== s) continue; const r = Array.from({ length: SEEDS }, (_, i) => race(s, i + 1)), avg = (k) => (r.reduce((a, x) => a + x[k], 0) / SEEDS).toFixed(1); console.log(s.padEnd(9), 'walls', mine(r, 'bump'), 'falls', mine(r, 'hit'), 'time', avg('t'), 'place', avg('place'), 'lead changes', avg('lead'), 'swaps', avg('swaps'), 'spread', avg('spread'), 'boosting', (100 * r.reduce((a, x) => a + x.boost, 0) / SEEDS).toFixed(0) + '%'); if (s === 'expert') all = r; }
  const sum = {}; if (all) for (const x of all) for (const k in x.ev) sum[k] = (sum[k] || 0) + x.ev[k] / SEEDS; console.log(Object.entries(sum).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')); }
