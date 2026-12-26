// node test/player.js [folder] [tracks,comma] [levels,comma] [seeds]: how does an ordinary person get on?
// Not the bots' brain: sees things a fifth of a second late, has a wobbly thumb, misses some hazards, slides some bends, fumbles.
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
const [dir = '.', ids, lv = '1', n = '6'] = process.argv.slice(2), load = (f) => import(pathToFileURL(resolve(dir, 'public/js/shared/' + f)));
const { World, unbend, FOLLOW = 0 } = await load('world.js'), { TRACKS } = await load('tracks.js'), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const kinds = {}; const PEOPLE = { newcomer: { late: 17, wobble: 0.2, sees: 0.45, slides: 0.25 }, regular: { late: 12, wobble: 0.12, sees: 0.7, slides: 0.6 }, sharp: { late: 9, wobble: 0.07, sees: 0.88, slides: 0.9 } };
function race(def, level, seed, P) {
  const w = new World(def, Array.from({ length: 8 }, (_, i) => ({ bot: i < 7 })), { level, seed }), me = w.racers[7], T = w.track; let q = seed * 7919 + 13; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const past = [], seen = new Map(), out = { falls: 0, bumps: 0, trips: 0, weave: 0, n: 0 }; let shake = 0, use = 0, hold = 90, sliding = false, was = false, prev = 0;
  while (w.phase !== 'done' && !me.finT && w.tick < 60 * 260) {
    let inp = { steer: 0, go: true, use };
    if (w.phase !== 'count') {
      const all = w.parts; w.parts = all.filter((h, i) => { const k = i + ':' + me.idx * 0 + Math.floor(w.time / 12); if (!seen.has(k)) seen.set(k, rnd() < P.sees); return seen.get(k); }); me.mem.skill = 0.6; const b = w.think(me); w.parts = all;
      const sp = me.speed, tg = T.at(me.s + 9 + sp * 0.5, {}), lane = clamp(me.mem.lane, -tg.hw + 2, tg.hw - 2), err = -wrap(Math.atan2(tg.x - tg.tz * lane - me.x, tg.z + tg.tx * lane - me.z) - me.yaw);
      past.push(err); const e = past[Math.max(0, past.length - 1 - P.late)], bend = -T.at(me.s + sp * 0.12, {}).curv * sp; // they can see the bend coming, but judge their own heading late
      if (w.tick % 12 === 0) shake = (rnd() + rnd() - 1) * P.wobble * 1.6; const u = clamp((bend * (0.75 - FOLLOW) + e * 1.7) / 2.05, -1, 1), a = Math.abs(u), t = Math.sign(u) * (unbend ? unbend(a) : a ** (1 / 1.15)) + shake * (0.4 + 0.6 * a ** 0.5), c = clamp(t, -1, 1), steer = unbend ? c : Math.sign(c) * Math.abs(c) ** 1.15;
      if (b.drift && !was) sliding = rnd() < P.slides; was = b.drift; if (me.item && --hold < 0) { use++; hold = 60 + rnd() * 150; }
      inp = { ...b, steer, drift: me.down ? b.drift : b.drift && (sliding || me.kick >= 1 && Math.abs(bend) < 0.2), use, jab: 0 };
      const rel = wrap(me.yaw - T.at(me.s, {}).yaw); if (!me.down && !me.drift && Math.abs(bend) < 0.15) { out.weave += Math.abs(rel - prev); out.n++; } prev = rel;
    }
    w.step([,,,,,,, inp]); for (const e of w.events) if (e.i === 7) { if (e.type === 'hit') { out.falls++; kinds[e.k] = (kinds[e.k] || 0) + 1; } else if (e.type === 'bump') out.bumps++; else if (e.type === 'stumble') out.trips++; } w.events.length = 0;
  }
  return { ...out, place: me.finT ? me.place : 8, t: me.finT || 260, gap: Math.max(...w.racers.filter((r) => r.bot).map((r) => r.prog)) - me.prog, weave: (out.weave / out.n) * 600 };
}
for (const def of TRACKS.filter((t) => !ids || ids.split(',').includes(t.id))) for (const level of lv.split(',').map(Number)) for (const [who, P] of Object.entries(PEOPLE)) {
  const r = Array.from({ length: +n }, (_, i) => race(def, level, i + 1, P)), a = (k) => (r.reduce((s, x) => s + x[k], 0) / r.length).toFixed(1);
  console.log([def.id.padEnd(8), ['easy', 'medium', 'hard'][level].padEnd(6), who.padEnd(8), 'place', a('place'), 'won', r.filter((x) => x.place === 1).length + '/' + n, 'podium', r.filter((x) => x.place < 4).length, 'time', a('t'), 'falls', a('falls'), 'trips', a('trips'), 'walls', a('bumps'), 'weave', a('weave')].join(' '));
}
console.log('thrown by', Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', '));
