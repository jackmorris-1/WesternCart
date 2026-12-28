// Online rooms. Several laptops share one race, each with its own phones. The race runs here, so nobody's laptop is in charge of it:
// anyone can close theirs and the others ride on. A "screen" is one laptop; its riders arrive as a crew.
import { randomBytes } from 'node:crypto';
import { Session, tidy } from '../public/js/host/session.js'; import { cleanLook } from '../public/js/shared/builds.js';
import { P_CREW, decodeCrew, encodeSnap } from '../public/js/shared/protocol.js';
const MAX = 8, MAX_ROOMS = 80, GRACE = 3 * 60e3, SEAT = 10 * 60e3, LOAD = 20e3, AFTER = 15e3; // how long to wait: for a screen to come back, for its riders' seats, for slow laptops to build the trail, before an ended race stops moving
const id = (n = 12) => randomBytes(n).toString('hex'), isKey = (s, n = 24) => typeof s === 'string' && s.length === n && /^[0-9a-f]+$/.test(s), r2 = (v) => Math.round(v * 100) / 100;

// The same rules as a race on one laptop, minus the phones: riders come from screens instead.
class Race extends Session {
  constructor(room) { super({ attract: false }); this.room = room; this.party = true; this.phase = 'lobby'; }
  worker() {}
  changed() { this.seatAll(); this.emit('change'); }
  launch() { const ok = super.launch(); if (this.cup) this.cup.tape = null; return ok; } // no highlights: nothing here has a screen to draw them
  publish(w) { this.room.publish(w); }
}

class Room {
  constructor(code, key) { this.code = code; this.key = key; this.screens = new Map(); this.race = new Race(this); this.emptyAt = Date.now(); this.running = false; this.dirty = false; const s = this.race; s.on('change', () => this.soon()); s.on('race', () => this.begin()); s.on('results', () => this.ended()); s.on('cupwait', () => this.soon()); }
  live() { return [...this.screens.values()].filter((c) => c.conn); }
  lead() { return this.live().sort((a, b) => a.no - b.no)[0]; } // whoever came first; gets it back if they return
  nameOf(c) { return this.race.players.find((p) => p.screen === c.sid && p.connected)?.name || 'The host'; }
  all(m) { for (const c of this.live()) c.conn.send(m); }

  join(conn, m, tok) {
    let c = tok; if (!c) { c = { sid: id(3), tok: id(), no: (this.no = (this.no || 0) + 1), seats: new Map() }; this.screens.set(c.sid, c); }
    const old = c.conn; c.conn = conn; c.seq = 0; c.loaded = false; conn.far = this; conn.screen = c; if (old && old !== conn) { old.onclose = null; old.send({ t: 'replaced' }); old.close(); }
    for (const p of this.race.players) if (p.screen === c.sid) { p.seq = 0; p.resync = true; } // a refreshed page counts from zero again
    conn.onclose = () => { if (c.conn === conn) this.gone(c); };
    conn.send({ t: 'rode', code: this.code, key: this.key, sid: c.sid, tok: c.tok }); this.state(c); const s = this.race; if (s.live()) { conn.send(this.raceFor()); if (s.phase === 'results') conn.send(this.resultsFor()); } this.soon();
  }
  gone(c, left) {
    c.conn = null; c.left = Date.now(); const s = this.race; if (left) this.screens.delete(c.sid);
    for (const p of [...s.players]) if (p.screen === c.sid) { p.connected = false; p.ready = false; if (s.phase === 'lobby') left ? s.drop(p) : s.expire(p); }
    if (!this.live().length) this.emptyAt = Date.now(); s.changed(); this.waiting();
  }
  // Everyone on one screen: who they are, what they look like, whether they are ready.
  crew(c, list) {
    if (!Array.isArray(list)) return; const s = this.race, seen = new Set(); c.full = [];
    for (const e of list.slice(0, MAX)) {
      if (!e || typeof e.id !== 'string' || !/^[\w-]{1,30}$/.test(e.id) || !Number.isInteger(e.n) || e.n < 1 || e.n > 12) continue; const pid = `${c.sid}.${e.id}`, want = cleanLook(e.look) ?? 0; seen.add(pid); let p = s.players.find((x) => x.id === pid);
      if (!p) {
        if (s.players.length >= MAX) { const old = s.players.find((x) => !x.connected && x.screen !== c.sid); if (old && s.phase === 'lobby') s.drop(old); else { c.full.push(e.id); continue; } }
        p = { ...s.blank(), id: pid, kind: 'phone', screen: c.sid, view: true, resync: true, look: s.freeLook(want), want }; s.players.push(p);
      } else if (p.want !== want) { p.want = want; p.look = s.freeLook(want, p); }
      clearTimeout(p.gone); if (e.on !== false) { if (!p.connected) p.heard = performance.now(); p.connected = true; } else if (p.connected) { p.connected = false; if (s.phase === 'lobby') s.expire(p); }
      Object.assign(p, { n: e.n, name: tidy(e.name) || 'Rider', ready: !!e.ready, rev: e.rev | 0 });
    }
    for (const p of [...s.players]) if (p.screen === c.sid && !seen.has(p.id)) { if (s.phase === 'lobby') s.drop(p); else p.connected = false; }
    s.changed();
  }
  message(conn, m) {
    const c = conn.screen, s = this.race; if (c.conn !== conn) return; if (m.t === 'leave') { conn.onclose = null; conn.far = null; this.gone(c, true); return conn.close(); }
    if (m.k === 'crew') return this.crew(c, m.v); if (m.k === 'loaded') { if (m.race === (s.raceNo & 255)) { c.loaded = true; this.waiting(); } return; }
    if (this.lead() !== c) return;
    if (m.k === 'settings' && s.phase !== 'race' && m.v && typeof m.v === 'object') s.set(m.v);
    else if (m.k === 'start' && s.phase === 'lobby') s.start(); else if (m.k === 'next' && s.phase === 'results') s.nextRace(); else if (m.k === 'restart' && s.live()) s.restart();
    else if (m.k === 'again' && s.phase === 'results') s.again(typeof m.v === 'string' ? m.v : undefined); else if (m.k === 'lobby' && s.live()) s.toLobby();
  }
  binary(conn, u) {
    if (u[0] !== P_CREW) return; const c = conn.screen, m = decodeCrew(u), s = this.race; if (!m || c.conn !== conn || m.seq <= c.seq) return; c.seq = m.seq; const now = performance.now();
    for (const { n, away, i } of m.list) { const p = s.players.find((x) => x.screen === c.sid && x.n === n); if (!p?.connected || away) continue; p.heard = now; if (i.seq > p.seq) s.take(p, i); } // someone whose phone went quiet is left to their stand-in
  }

  soon() { if (this.dirty) return; this.dirty = true; setTimeout(() => { this.dirty = false; for (const c of this.live()) this.state(c); }, 20); }
  state(c) {
    const s = this.race, L = this.lead(); c.conn.send({ k: 'room', phase: s.phase, lead: L === c, leader: L ? this.nameOf(L) : '', screens: this.live().length, settings: s.settings, left: s.cupAt ? Math.max(0, s.cupAt - performance.now()) : 0, over: !!s.cup?.over,
      full: c.full?.length ? c.full : undefined, players: s.players.map((p) => ({ id: p.id, name: p.name, look: p.look, ready: !!p.ready, on: !!p.connected, rev: p.rev })) }); c.full = null;
  }
  raceFor() { const s = this.race; return { k: 'race', race: s.raceNo & 255, track: s.trackDef.id, laps: s.world.laps, level: s.world.level, on: this.running, riders: s.riders.map(({ id: i, kind, name, look }) => ({ id: i, kind, name, look })), cup: s.cup?.save() }; }
  resultsFor() { const s = this.race; return { k: 'results', rows: s.results, cup: s.cup?.save(), left: s.cupAt ? Math.max(0, s.cupAt - performance.now()) : 0 }; }

  // Nobody starts until every screen has built the trail, or has had long enough.
  begin() { this.running = false; this.endAt = 0; this.askedAt = Date.now(); for (const c of this.screens.values()) c.loaded = false; this.all(this.raceFor()); }
  waiting() { const s = this.race; if (s.phase !== 'race' || this.running) return; const slow = this.live().filter((c) => !c.loaded); if (!slow.length) this.go(); else for (const c of this.live()) if (c.loaded) c.conn.send({ k: 'waiting', who: this.nameOf(slow[0]) }); }
  go() { this.running = true; this.race.acc = 0; this.all({ k: 'go' }); }
  ended() { this.endAt = Date.now(); this.all(this.resultsFor()); }
  step(dt, now) {
    const s = this.race; if (!s.live() || !this.live().length) return; if (!this.running) { if (now - this.askedAt > LOAD) this.go(); return; }
    if (this.endAt && now - this.endAt > AFTER) return; s.tick(Math.min(dt, 0.1)); s.queue.length = 0;
  }
  publish(w) {
    const on = this.live(); if (w.events.length) { const m = { k: 'ev', e: w.events.map((e) => { const o = { ...e }; for (const k of ['x', 'y', 'z', 'v']) if (typeof o[k] === 'number') o[k] = r2(o[k]); return o; }) }; for (const c of on) if (c.loaded) c.conn.send(m); }
    if (w.tick % 2) return; let d = null; for (const c of on) if (c.loaded && c.seq) c.conn.sendBin(Buffer.from(encodeSnap(d ||= w.save(), c.seq, this.race.raceNo)), 8e3); // behind by more than a few: skip it, a fresher one is coming
  }
  close(why = 'closed') { for (const c of this.live()) { c.conn.onclose = null; c.conn.send({ t: 'error', why }); c.conn.close(); } this.screens.clear(); for (const p of [...this.race.players]) this.race.drop(p); this.race.close(); }
}

export class Online {
  constructor({ code, taken }) { this.rooms = new Map(); this.code = code; this.taken = taken; let last = performance.now(); this.timer = setInterval(() => { const t = performance.now(), dt = (t - last) / 1000, now = Date.now(); last = t; for (const r of this.rooms.values()) try { r.step(dt, now); } catch (e) { console.error('  a race broke, back to the lobby:', e); try { r.race.toLobby(); } catch { this.shut(r); } } }, 8); this.timer.unref(); }
  has(code) { return this.rooms.has(code); }
  conns() { return [...this.rooms.values()].flatMap((r) => r.live().map((c) => c.conn)); }
  shut(r) { this.rooms.delete(r.code); r.close(); }
  sweep(now) { for (const r of [...this.rooms.values()]) { if (!r.live().length) { if (now - r.emptyAt > GRACE) this.shut(r); continue; } for (const [sid, c] of r.screens) if (!c.conn && now - c.left > SEAT) r.screens.delete(sid); } }
  // { make } starts a room, { code } joins one. key + tok bring back a screen that was here before, and the room itself if the server restarted.
  ride(conn, m, waited) {
    const code = typeof m.code === 'string' ? m.code.toUpperCase() : ''; let r = this.rooms.get(code); const mine = r && isKey(m.key) && r.key === m.key;
    if (m.make || (!r && isKey(m.key) && /^[A-Z]{4}$/.test(code) && !this.taken(code))) { if (this.rooms.size >= MAX_ROOMS) { conn.send({ t: 'error', why: 'busy' }); return true; } r = new Room(m.make ? this.code() : code, m.make ? id() : m.key); this.rooms.set(r.code, r); if (m.settings && typeof m.settings === 'object') r.race.set(m.settings); }
    if (!r) return false; const c = mine && isKey(m.tok) ? [...r.screens.values()].find((x) => x.tok === m.tok) : null;
    if (c?.conn && m.soft) { if (!waited) { setTimeout(() => { if (!conn.closed && !conn.far) this.ride(conn, m, true); }, 600); return true; } r.join(conn, m); return true; } // a copied tab is a new screen, not a thief
    if (!c && r.live().length >= MAX) { conn.send({ t: 'error', why: 'full' }); return true; } r.join(conn, m, c); return true;
  }
}
