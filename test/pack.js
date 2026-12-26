// node test/pack.js [folder] [tracks,comma] [seeds]: do people stay in the fight, and does the better rider still win?
// Five people of very different skill plus three bots. The people ride with the bots' eyes but fumble: the worse they are, the more they drift off line and lift.
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
const [dir = '.', ids, n = '4'] = process.argv.slice(2), load = (f) => import(pathToFileURL(resolve(dir, 'public/js/shared/' + f))), { World } = await load('world.js'), { TRACKS } = await load('tracks.js');
const SK = [0.95, 0.8, 0.6, 0.4, 0.2];
for (const def of TRACKS.filter((t) => !ids || ids.split(',').includes(t.id))) {
  let near = 0, tail = 0, k = 0, spread = 0, swaps = 0, trains = 0, place = SK.map(() => 0), wins = SK.map(() => 0), time = 0;
  for (let seed = 1; seed <= +n; seed++) {
    let q = seed * 7919 + 13; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, w = new World(def, Array.from({ length: 8 }, (_, i) => ({ bot: i > 4 })), { level: 1, seed }), oops = SK.map(() => 0), was = [];
    while (w.phase !== 'done' && w.tick < 60 * 260) {
      const inp = SK.map((s, i) => { const r = w.racers[i]; if (w.phase === 'count') return { steer: 0, go: true, use: 0 }; r.mem.skill = 0.35 + s * 0.6; const b = w.think(r); r.mult = 1; if (oops[i] <= 0 && rnd() < (1 - s) * 0.006) oops[i] = 40 + rnd() * 50; const bad = oops[i]-- > 0; if (r.item && !r.down && rnd() < 0.008) r.tapped = (r.tapped || 0) + 1; return { ...b, use: r.tapped || 0, back: false, steer: bad ? b.steer * 0.3 : b.steer, go: bad ? false : b.go, drift: b.drift && (r.down || s > 0.5 || rnd() < 0.97) }; });
      w.step(inp); for (const e of w.events) if (e.type === 'use' && e.item === 10) trains++; w.events.length = 0;
      if (w.phase === 'race' && w.time > 12 && !w.racers.some((r) => r.finT) && w.tick % 30 === 0) { const P = w.racers.slice(0, 5).map((r) => r.prog).sort((a, b) => b - a); k++; spread += P[0] - P[4]; for (const r of w.racers.slice(0, 5)) { if (w.racers.some((o) => o !== r && Math.abs(o.prog - r.prog) < 25)) near++; if (P[0] - r.prog > 200) tail++; } w.racers.forEach((r, i) => { if (was[i] && was[i] !== r.place) swaps++; was[i] = r.place; }); }
    }
    const H = w.racers.slice(0, 5).map((r, i) => ({ i, t: r.finT || 999 - r.prog / 1e4 })).sort((a, b) => a.t - b.t); H.forEach((h, j) => (place[h.i] += j + 1)); wins[H[0].i]++; time += H[0].t;
  }
  console.log(def.id.padEnd(8), 'someone within 25 m', Math.round((near / k / 5) * 100) + '%', ' left 200 m behind', Math.round((tail / k / 5) * 100) + '%', ' first to last', Math.round(spread / k) + ' m', ' place changes a race', Math.round(swaps / n), ' trains', trains, ' best to worst finish', place.map((p) => (p / n).toFixed(1)).join(' '), ' wins', wins.join('/'), ' time', Math.round(time / n) + 's');
}
