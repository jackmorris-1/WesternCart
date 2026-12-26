// node test/pace.js [track ...] [--seeds 6] [--quick]: how long does each map take, are both ways round fair, and can a clumsy thumb get round?
//  winner: 8 Medium bots, whole race (goal 125 to 135 s).   routes: one steady rider, no items, main trail against each branch.
//  thumb: a late, wobbly human (sees everything 0.2 s late, holds Slide in bends, assist on), wall touches per lap (any contact counts).
import { World } from '../public/js/shared/world.js'; import { TRACKS } from '../public/js/shared/tracks.js'; import { clamp, wrapAngle, rng } from '../public/js/shared/track.js';
const args = process.argv.slice(2), at = args.indexOf('--seeds'), SEEDS = at < 0 ? 6 : +args[at + 1], quick = args.includes('--quick'), ids = args.filter((a, i) => !a.startsWith('--') && i !== at + 1 || (at < 0 && !a.startsWith('--')));
export function winner(def, seed, level = 1) { const w = new World(def, Array.from({ length: 8 }, () => ({ bot: true })), { level, seed }); let ms = 0; const t0 = performance.now(); while (w.phase !== 'done' && w.tick < 60 * 400) { w.step([]); w.events.length = 0; } ms = (performance.now() - t0) / w.tick; const f = w.racers.map((r) => r.finT || 999).sort((a, b) => a - b); return { first: f[0], last: f[7], ms }; }
// Lap time for a rider told which way to go. 0 = main trail.
export function solo(def, plan, seed, thumb) {
  const w = new World(def, [{ bot: !thumb }], { level: 1, seed, laps: 3, count: 0.1 }), me = w.racers[0], T = w.track, r = rng(seed * 31 + 7), past = [], laps = [], where = {}; me.mem.skill = 0.8; me.mem.force = plan; let hits = 0, t0 = 0, took = 0, wob = 0, goal = 0, rub = 0, scrub = 0, ticks = 0;
  while (!me.finT && w.tick < 60 * 500) {
    w.boxT.fill(9); let inp;
    if (thumb && w.phase === 'race') {
      w.think(me); const pl = me.mem.plan || 0, tg = T.along(me.path, me.s, 11 + me.speed * 0.45, pl, {}), bend = T.along(me.path, me.s, 14, pl, {}).curv, err = -wrapAngle(Math.atan2(tg.x - me.x, tg.z - me.z) - me.yaw);
      if (w.tick % 25 === 0) goal = (r() - 0.5) * 0.9; wob += (goal - wob) * 0.12; past.push({ steer: clamp(err * 2.8 + wob, -1, 1), drift: Math.abs(bend) > 0.0125, assist: true }); inp = past.length > 12 ? past.shift() : { steer: 0, assist: true }; me.mult = 1;
    }
    w.step([inp || { steer: 0 }]); { const o = T.paths[me.path].at(me.s, {}), on = Math.abs(me.d) > (me.d > 0 ? o.wallR : o.wallL) - 0.72; if (on && !rub) { hits++; const k = `${T.paths[me.path].name}@${(me.s / T.paths[me.path].length).toFixed(2)}`; where[k] = (where[k] || 0) + 1; } rub = on ? 20 : Math.max(0, rub - 1); if (w.phase === 'race') { ticks++; if (Math.abs(me.d) > o.hw + 0.3 && !(me.d > 0 ? o.openR : o.openL)) scrub++; } } if (me.path === plan && plan) took = 1;
    for (const e of w.events) { if (e.type === 'lap') { laps.push(w.time - t0); t0 = w.time; } } w.events.length = 0;
  }
  return { lap: laps.length > 1 ? laps[1] : 999, hits: hits / 3, off: scrub / ticks, took, where };
}
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
if (process.argv[1].endsWith('pace.js')) for (const def of TRACKS) {
  if (ids.length && !ids.includes(def.id)) continue;
  const f = Array.from({ length: SEEDS }, (_, i) => winner(def, i + 1)), a = avg(f.map((x) => x.first)); const T = new World(def, [{}]).track;
  console.log(`${def.id.padEnd(12)} ${T.length.toFixed(0)} m  winner ${a.toFixed(1)} s (${Math.min(...f.map((x) => x.first)).toFixed(1)} to ${Math.max(...f.map((x) => x.first)).toFixed(1)}), last +${avg(f.map((x) => x.last - x.first)).toFixed(0)} s, step ${avg(f.map((x) => x.ms)).toFixed(3)} ms ${a < 125 || a > 135 ? '<<< off pace' : ''}`);
  if (quick) continue;
  const N = 5, base = avg(Array.from({ length: N }, (_, i) => solo(def, 0, i + 1).lap));
  for (const P of T.paths) { const b = Array.from({ length: N }, (_, i) => solo(def, P.id, i + 1)), t = avg(b.map((x) => x.lap)), h = Array.from({ length: N }, (_, i) => solo(def, P.id, i + 11, true)), hits = avg(h.map((x) => x.hits)), where = {}; for (const x of h) for (const k in x.where) where[k] = (where[k] || 0) + x.where[k];
    const d = t - base, bad = (P.type === 'route' && Math.abs(d / base) > 0.04) || (P.type === 'shortcut' && (d > -0.7 || d < -2.6)) || hits >= 1 || b.some((x) => P.id && !x.took) || h.some((x) => P.id && !x.took);
    console.log(`   ${P.type.padEnd(8)} ${P.name.padEnd(20)} lap ${t.toFixed(1)} s ${P.id ? `(${d >= 0 ? '+' : ''}${d.toFixed(1)} s, ${(d / base * 100).toFixed(1)}%)` : ''}  thumb: ${avg(h.map((x) => x.lap)).toFixed(1)} s, ${hits.toFixed(1)} wall touches a lap, ${(avg(h.map((x) => x.off)) * 100).toFixed(1)}% on the verge ${bad ? '<<< ' + Object.entries(where).sort((p, q) => q[1] - p[1]).slice(0, 4).map((x) => x.join(' x')).join(', ') : ''}`); }
}
