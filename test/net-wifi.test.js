// Seven riders racing on their own screens over bad Wi-Fi. The picture must stay smooth and close to the truth.
import test from 'node:test'; import assert from 'node:assert/strict'; import { browserish, serve, until, wait, run, badWifi } from './net-util.js';
const PORT = 3960; browserish(PORT);
test('prediction stays smooth with 40-120 ms round trips, jitter and up to 10% loss', { timeout: 90000 }, async (t) => {
  const srv = await serve(PORT); t.after(() => srv.stop()); const { Session } = await import('../public/js/host/session.js'), { Client } = await import('../public/js/play/client.js');
  const s = new Session({ attract: false }); s.openLobby({ party: true }); await until(() => s.code, 3000, 'code');
  const nets = [[0, 0, 0], [20, 10, .05], [20, 30, .07], [40, 20, .1], [40, 20, .1], [20, 40, .1], [25, 25, .07]], cs = nets.map(([delay, jitter, loss], i) => { const c = new Client({ code: s.code, name: 'R' + i, seat: 'w' + i, view: true }); c.net = `${delay * 2}-${(delay + jitter) * 2}ms ${loss * 100}%`; badWifi(c, { delay, jitter, loss }); c.stat = { jerk: [], base: [], last: null }; return c; });
  t.after(() => { cs.forEach((c) => c.close()); s.close(); });
  await until(() => s.players.length === 7, 4000, 'joined'); s.set({ laps: 1 }); s.start(); const T0 = performance.now();
  const stop = run(() => s, cs, (c, f, dt) => {
    const you = c.raceInfo.you, h = s.world.racers[you]; if (!c.synced || s.world.phase !== 'race' || s.world.time < 1.5 || h.auto) { c.stat.last = null; return; }
    const k = s.world.time; c.input.assist = true; c.input.steer = Math.sin(k * 1.7 + you) * 0.45; c.input.drift = Math.sin(k * 0.9 + you * 2) > 0.75;
    const p = f.poses[you], r = c.world.racers[you], l = c.stat.last, spin = r.spinT > 0 || h.spinT > 0 || r.stumbT > 0 || h.stumbT > 0; if (spin) c.stat.quiet = k + 0.7;
    if (l && dt > 0.004 && dt < 0.03 && k > (c.stat.quiet || 0)) c.stat.jerk.push(Math.abs(Math.hypot(p.x - l.x, p.z - l.z) / dt - r.speed)); c.stat.last = { x: p.x, z: p.z };
    const hp = s.poses.out[you], b = c.stat.hl; if (b && dt > 0.004 && dt < 0.03 && k > (c.stat.quiet || 0)) c.stat.base.push(Math.abs(Math.hypot(hp.x - b.x, hp.z - b.z) / dt - h.speed)); c.stat.hl = { x: hp.x, z: hp.z };
  });
  await until(() => s.world.phase === 'race' && s.world.time > 24, 40000, 'riding'); stop();
  const q = (a, f) => a.sort((x, y) => x - y)[Math.floor(a.length * f)]; let worst = 0;
  cs.forEach((c) => { const p95 = q(c.stat.jerk, .95), p99 = q(c.stat.jerk, .99); worst = Math.max(worst, p95); console.log(`   ${c.net.padEnd(16)} rtt ${Math.round(c.rtt)}ms  speed wobble median ${q(c.stat.jerk, .5).toFixed(2)} p95 ${p95.toFixed(2)} p99 ${p99.toFixed(2)} m/s, on the laptop itself p95 ${q(c.stat.base, .95).toFixed(2)} p99 ${q(c.stat.base, .99).toFixed(2)} (${c.stat.jerk.length} frames)`); assert.ok(c.stat.jerk.length > 800, 'kept control'); });
  assert.ok(worst < 8, `p95 wobble ${worst.toFixed(1)} m/s at ~36 m/s`);
});
