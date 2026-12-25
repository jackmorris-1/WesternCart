import test from 'node:test'; import assert from 'node:assert/strict';
import { TRACKS } from '../public/js/shared/tracks.js'; import { Track } from '../public/js/shared/track.js'; import { World } from '../public/js/shared/world.js'; import { pickItem, ITEM } from '../public/js/shared/items.js'; import { rng } from '../public/js/shared/track.js';

export function run(def, { n = 8, level = 1, seed = 1, humans = 0, drive, max = 60 * 400 } = {}) {
  const w = new World(def, Array.from({ length: n }, (_, i) => ({ bot: i >= humans })), { level, seed }), ev = {}; let k = 0;
  while (w.phase !== 'done' && k++ < max) { w.step(drive ? drive(w, k) : []); for (const e of w.events) { const t = e.type === 'use' ? 'use:' + e.item : e.type === 'boost' ? 'boost:' + e.k + (e.lv || '') : e.type === 'hit' ? 'hit:' + e.k : e.type === 'barrel' ? 'barrel:' + (e.clean ? 'clean' : 'knock') : e.type; ev[t] = (ev[t] || 0) + 1; } w.events.length = 0;
    for (const r of w.racers) for (const f of ['x', 'y', 'z', 'yaw', 'speed', 'prog']) assert.ok(Number.isFinite(r[f]), `${f} went bad`); }
  return { w, ev };
}
for (const def of TRACKS) {
  test(`${def.id}: geometry is raceable`, () => { const t = new Track(def); const r = 1 / Math.max(...t.curv.map(Math.abs)); assert.ok(r > 19, `tightest corner ${r.toFixed(1)}m`); assert.ok(t.length > 900); assert.ok(t.corners.length >= 10); for (const c of t.corners) if (c.radius < 24) for (const W of [t.wallL, t.wallR]) assert.ok(Math.max(...W) < 40); assert.ok(Math.max(...t.slope.map(Math.abs)) < 0.2);
    for (let i = 0; i < t.N; i++) for (let j = i + 40; j < t.N; j++) { if (i + t.N - j < 40) continue; const d = Math.hypot(t.x[i] - t.x[j], t.z[i] - t.z[j]); if (d < 30) assert.ok(Math.abs(t.y[i] - t.y[j]) > 9, `track runs into itself at ${i / t.N} / ${j / t.N}`); } });
  for (const level of [0, 1, 2]) test(`${def.id}: 8 bots finish (level ${level})`, () => { const { w, ev } = run(def, { level, seed: 5 + level }); assert.equal(w.phase, 'done'); assert.ok(w.racers.every((r) => r.finT)); const t = w.racers.map((r) => r.finT).sort((a, b) => a - b); console.log(`   ${t[0].toFixed(1)}s .. ${t[7].toFixed(1)}s`, JSON.stringify(ev)); assert.ok(t[7] - t[0] < 45); });
}
test('steer right goes right, left goes left', () => { for (const s of [1, -1]) { const w = new World(TRACKS[0], [{}], { count: 0.01 }); const d0 = w.racers[0].d; for (let i = 0; i < 80; i++) w.step([{ steer: s * 0.4 }]); assert.ok((w.racers[0].d - d0) * s > 0.5, `d=${w.racers[0].d}`); } });
test('a rider who never touches anything still gets round with assist', () => { const { w } = run(TRACKS[0], { n: 1, humans: 1, drive: () => [{ steer: 0, assist: true }] }); assert.ok(w.racers[0].finT > 0); });
test('a rider mashing full lock never escapes the track', () => { const { w } = run(TRACKS[1], { n: 4, humans: 4, max: 60 * 60, drive: (w, k) => [0, 1, 2, 3].map((i) => ({ steer: i < 2 ? (i ? 1 : -1) : Math.sin(k / 40 * i), drift: k % 90 < 50, use: Math.floor(k / 60) })) }); for (const r of w.racers) assert.ok(Math.abs(r.d) < 30, `d=${r.d}`); });
test('snapshot round-trips and prediction tracks the host', () => {
  const w = new World(TRACKS[0], [{}, { bot: true }, { bot: true }], { seed: 3 }), p = new World(TRACKS[0], [{}, { bot: true }, { bot: true }], { predict: true }); const inp = (k) => ({ steer: Math.sin(k / 50) * 0.5, assist: true });
  for (let k = 0; k < 900; k++) w.step([inp(k)]); p.load(w.save()); for (let k = 900; k < 912; k++) { w.step([inp(k)]); p.step([inp(k)]); }
  const e = Math.hypot(w.racers[0].x - p.racers[0].x, w.racers[0].z - p.racers[0].z); assert.ok(e < 0.4, `drifted ${e}m in 200ms`); });
test('leaders never get catch-up items', () => { const r = rng(2); for (let i = 0; i < 500; i++) { const it = pickItem(1, 8, r); assert.ok(![ITEM.star, ITEM.train, ITEM.devil, ITEM.lasso, ITEM.horseshoe].includes(it)); } });
