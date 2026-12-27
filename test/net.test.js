// Real server, real host session, seven real clients, all in Node over sockets (no WebRTC here, so this also proves the relay path).
import test from 'node:test'; import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const PORT = 3977, root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms, what) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timed out: ' + what); await wait(15); } };
globalThis.location = { protocol: 'http:', host: `localhost:${PORT}`, hostname: 'localhost', search: '' }; globalThis.document = { hidden: false };
for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, k, { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
const realFetch = fetch; globalThis.fetch = (u, o) => realFetch(u.startsWith('/') ? `http://localhost:${PORT}${u}` : u, o);

test('seven phones: join by code, race, drop out, come back, finish', { timeout: 150000 }, async (t) => {
  await assert.rejects(realFetch(`http://localhost:${PORT}/api/info`), undefined, `something is already serving port ${PORT}: stop it, or this would test old code`);
  const srv = spawn(process.execPath, ['server/index.js'], { cwd: root, env: { ...process.env, PORT, TLS_PORT: 3978 }, stdio: 'ignore' }); t.after(() => srv.kill());
  for (let i = 0; i < 50; i++) { try { await fetch('/api/info'); break; } catch { await wait(100); } }
  const { Session } = await import('../public/js/host/session.js'), { Client } = await import('../public/js/play/client.js');
  const s = new Session({ attract: false }); s.openLobby({ party: true }); await until(() => s.code, 3000, 'room code');
  const bad = new Client({ code: 'ZZZZ', name: 'x', seat: 'bad' }); let why; bad.on('status', (e) => { if (e.state === 'error') why = e.why; }); await until(() => why, 3000, 'bad code rejected'); assert.equal(why, 'nocode');
  const cs = Array.from({ length: 7 }, (_, i) => new Client({ code: s.code.toLowerCase(), name: `Rider ${i}`, look: 2, seat: i, view: i >= 5 }));
  await until(() => s.players.length === 7 && s.players.every((p) => p.connected), 5000, '7 joined'); assert.equal(new Set(s.players.map((p) => p.look)).size, 7, 'everyone gets their own rider'); assert.equal(s.players.filter((p) => p.boss).length, 1);
  let races = 0, results = 0; const fx = cs.map(() => 0), err = []; cs.forEach((c, i) => { c.on('race', () => races++); c.on('results', () => results++); c.on('fx', () => fx[i]++); });
  await until(() => cs[0].lobby?.you, 2000, 'lobby state'); const boss = cs.find((c) => c.lobby.you.boss); boss.send({ k: 'settings', v: { laps: 1, riders: 8 } }); await until(() => s.settings.laps === 1, 1000, 'settings'); boss.send({ k: 'start' });
  await until(() => races === 7, 3000, 'race start'); assert.equal(s.riders.length, 8);
  let last = performance.now(); const loop = setInterval(() => { const n = performance.now(), dt = (n - last) / 1000; last = n; s.frame(dt); for (const c of cs) { c.input.steer = 0; c.input.assist = true; c.input.go = true; if (c.view && c.world) { c.frame(dt); if (c.synced && s.world.phase === 'race' && s.world.time > 2) { const y = c.raceInfo.you, a = c.world.racers[y], b = s.world.racers[y]; if (!b.auto) err.push(Math.hypot(a.x - b.x, a.z - b.z)); } } } }, 8); t.after(() => clearInterval(loop));
  t.after(() => { clearInterval(loop); for (const c of cs) c.close(); bad.close(); s.close(); }); // without this a failed check leaves the race running and the test never ends
  await until(() => s.world.phase === 'race' && s.world.time > 3, 15000, 'running');
  const rtts = s.players.map((p) => p.rtt); console.log('   relay round trip ms:', rtts.join(' ')); assert.ok(Math.max(...rtts) < 60);
  cs[1].input.held = true; const before = s.phone(cs[1].pid).in.held; await wait(40); assert.ok(!before || s.phone(cs[1].pid).in.held); assert.ok(s.phone(cs[1].pid).in.held, 'button reached the host inside 40 ms'); cs[1].input.held = false;
  // Drop one phone mid-race: a stand-in rides, then the same seat comes back.
  const gone = cs[3], pid = gone.pid, idx = gone.raceInfo.you, token = gone.token; gone.close(); await until(() => !s.phone(pid).connected, 3000, 'drop noticed'); await wait(300); assert.ok(s.world.racers[idx].auto, 'stand-in rides');
  const back = new Client({ code: s.code, name: 'Rider 3', token, seat: 3 }); cs[3] = back; back.on('results', () => results++); await until(() => back.raceInfo, 4000, 'rejoined race'); assert.equal(back.pid, pid); assert.equal(back.raceInfo.you, idx); await wait(200); assert.ok(!s.world.racers[idx].auto, 'control returned');
  await until(() => s.phase === 'results', 90000, 'finish'); await until(() => results === 7, 2000, 'results everywhere');
  err.sort((a, b) => a - b); console.log(`   on-device view vs host: median ${err[err.length >> 1].toFixed(2)} m, 95th ${err[Math.floor(err.length * 0.95)].toFixed(2)} m over ${err.length} frames`); assert.ok(err[err.length >> 1] < 2.5);
  assert.ok(fx.every((n) => n > 3)); assert.equal(s.results.length, 8); boss.send({ k: 'again' }); await until(() => s.phase === 'race' && s.raceNo === 2, 2000, 'ride again');
  clearInterval(loop); for (const c of cs) c.close(); bad.close(); s.close();
});
