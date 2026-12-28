// A whole Grand Prix in an online room, with the wires replaced by plain function calls and time run fast. Also: strangers sending rubbish, and who gets in.
import test from 'node:test'; import assert from 'node:assert/strict';
globalThis.location = { protocol: 'http:', host: 'x', hostname: 'x', search: '' }; globalThis.document = { hidden: false };
for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, k, { value: { getItem: () => null, setItem() {}, removeItem() {} }, configurable: true });
const { Online: Server } = await import('../server/online.js'), { Session } = await import('../public/js/host/session.js'), { Online } = await import('../public/js/host/online.js'), { DT } = await import('../public/js/shared/world.js'); const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let k = 0; const server = () => { const s = new Server({ code: () => 'BCD' + 'FGHJKLMNPQ'[k++ % 10], taken: () => false }); clearInterval(s.timer); return s; };
// One laptop, wired straight to the server.
function laptop(srv, o, name = 'Kay') {
  const s = new Session({ attract: false }); s.party = true; s.phase = 'lobby'; s.said = []; s.addLocal(0); s.players[0].name = name; const conn = { closed: false, send: (m) => { const c = structuredClone(m); queueMicrotask(() => far.message(c)); }, sendBin: (b) => { const u = Uint8Array.from(b); queueMicrotask(() => far.snap(u)); }, close() { this.closed = true; } }; let far; s.on('far', (e) => s.said.push(e.why || e.state));
  far = s.far = new Online(s, { ...o, wire: () => ({ up: true, send: (m) => { const c = structuredClone(m); if (conn.far) conn.far.message(conn, c); else if (srv.ride(conn, c) === false) conn.send({ t: 'error', why: 'nocode' }); }, sendBin: (b) => conn.far?.binary(conn, b), stop() {} }) }); far.knock(); s.conn = conn; return s;
}
test('a Grand Prix of three, two laptops, one of them leaves half way', { timeout: 90000 }, async () => {
  const srv = server(), A = laptop(srv, { make: true, settings: { track: 'rodeo', mode: 'cup', races: 3, picks: ['rodeo', 'sundown', 'river'], riders: 8, level: 0 } }, 'Ann'); await wait(60); const B = laptop(srv, { code: A.far.code }, 'Bo'); await wait(60); assert.equal(B.far.others[0]?.name, 'Ann'); const room = [...srv.rooms.values()][0], race = room.race; assert.equal(race.settings.mode, 'cup');
  const ride = async (list) => { let n = 0; while (race.phase === 'race' && n++ < 60 * 400) { room.step(DT, Date.now()); if (n % 6 === 0) { for (const s of list) { Object.assign(s.keys[0], { go: true, assist: true }); s.frame(DT * 3); s.frame(DT * 3); } } if (n % 60 === 0) await wait(0); } await wait(40); };
  A.start(); await wait(30); const order = race.cup.order; assert.equal(order.length, 3); let last = -1;
  for (let no = 0; no < 3; no++) {
    assert.equal(race.trackDef.id, order[no]); assert.equal(B.trackDef.id, order[no]); assert.equal(B.phase, 'race'); assert.equal(B.cup.no, no); const on = no < 2 ? [A, B] : [B]; await ride(on); assert.equal(race.phase, 'results', `race ${no + 1} ended`); for (const s of on) assert.equal(s.phase, 'results');
    const me = B.cup.rows.find((r) => r.id === 'k0'); assert.equal(me.kind, 'keys'); assert.equal(me.name, 'Bo'); assert.ok(me.pts > last); last = me.pts; assert.equal(B.cup.rows.filter((r) => r.kind === 'far').length, 1); assert.equal(B.cup.done, no + 1); assert.equal(B.results.filter((r) => r.id === 'k0').length, 1);
    if (no === 1) { A.quit(); await wait(40); assert.ok(B.far.lead, 'Bo runs it now'); } if (no < 2) { assert.ok(B.cupAt > performance.now(), 'counting down to the next'); (no ? B : A).nextRace(); await wait(30); }
  }
  assert.ok(B.cup.over && B.cup.awards.length); assert.ok(B.cup.rows.some((r) => r.name === 'Ann'), 'points of someone who left stay on the board'); B.again(); await wait(30); assert.equal(B.phase, 'race'); assert.equal(B.cup.no, 0); B.far.leave(); await wait(80); B.close(); A.close(); srv.shut(room);
});
test('rubbish is ignored, full rooms say so, a restarted server gets its room back', async () => {
  const srv = server(), A = laptop(srv, { make: true }); await wait(60); const room = [...srv.rooms.values()][0], conn = A.conn;
  for (const m of [null, 5, 'x', [], {}, { k: 'crew' }, { k: 'crew', v: {} }, { k: 'crew', v: [null, { id: '../x', n: 1 }, { id: 'k0', n: 99 }, { id: 'k0', n: 9, name: '<b>\u202eX</b>'.repeat(9), look: { a: 1 }, on: true }] }, { k: 'settings', v: { track: '__proto__', laps: 1e9, riders: -4, level: 'x', races: [], picks: 'no' } }, { k: 'loaded', race: {} }]) try { room.message(conn, m); } catch (e) { if (m && typeof m === 'object') throw e; }
  for (const u of [[], [4], [4, 0, 0, 0, 9, 200], [4, 0, 0, 0, 9, 1, 9, 255, 255, 255, 1, 1], [9, 9, 9, 9, 9, 9, 9]]) room.binary(conn, Uint8Array.from(u));
  const p = room.race.players; assert.equal(p.length, 1); assert.ok(p[0].name.length <= 14 && !/[<>\u202e]/.test(p[0].name)); assert.ok(Number.isInteger(p[0].look)); assert.equal(room.race.settings.track, 'rodeo'); assert.ok([1, 2, 3, 5].includes(room.race.settings.laps));
  const more = []; for (let i = 0; i < 7; i++) { more.push(laptop(srv, { code: A.far.code }, `R${i}`)); await wait(5); } await wait(60); assert.equal(room.race.players.length, 8); const nine = laptop(srv, { code: A.far.code }); await wait(60); assert.ok(nine.said.includes('full')); assert.equal(nine.far, null); assert.equal(laptop(srv, { code: 'QQQQ' }).far?.state, 'joining');
  const memo = more[0].far.memo(), srv2 = server(), again = laptop(srv2, memo); await wait(60); assert.equal(again.far?.state, 'in'); assert.equal(again.far.code, memo.code); const thief = laptop(srv2, { ...memo, key: 'f'.repeat(24) }, 'T'); await wait(60); assert.notEqual(thief.far?.sid, again.far.sid);
  for (const s of [A, again, thief, nine, ...more]) s.close(); for (const x of [srv, srv2]) for (const r of [...x.rooms.values()]) x.shut(r);
});
