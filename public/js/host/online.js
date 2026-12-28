// One laptop's side of an online room. The race itself runs on the server (server/online.js). This page sends up what its own riders are doing,
// and runs the same race a moment ahead for them, so a horse answers the phone in your hand at once however far away the server is.
// The Session keeps looking after this laptop's phones exactly as it does offline; it asks here for everything that belongs to the whole room.
import { World, DT } from '../shared/world.js'; import { trackById } from '../shared/tracks.js'; import { Poses } from '../shared/poses.js'; import { Tour } from '../shared/tour.js';
import { P_SNAP, decodeSnap, encodeCrew } from '../shared/protocol.js'; import { Link } from '../net/link.js';
const PATIENCE = 90e3; // how long to keep knocking when the server or the room can't be found

export class Online {
  // make = start a room; code = join one. key, sid and tok come from memo() after a refresh.
  constructor(session, { make, code, key, tok, settings, wire = (o) => new Link(o) }) {
    Object.assign(this, { s: session, make: !!make, code: code || null, key, tok, soft: !!tok, lead: !!make, leader: '', others: [], screens: 1, state: 'joining', seq: 0, beat: 0, pend: [], offs: [], off: null, synced: false, told: true, sent: '', born: performance.now(), lag: 0, at: new Map(), want: settings });
    this.link = wire({ onOpen: () => this.knock(), onDown: () => { this.lost = performance.now(); this.set('lost'); }, onMsg: (m) => { try { this.message(m); } catch (e) { console.warn('ignored a bad message', e); } }, onBin: (b) => this.snap(b) });
  }
  set(state, why) { if (state === this.state && !why) return; this.state = state; this.s.emit('far', { state, why }); this.s.emit('change'); }
  knock() { this.sent = ''; this.link.send({ t: 'ride', make: this.make || undefined, code: this.code, key: this.key, tok: this.tok, soft: this.soft, settings: this.make || this.key ? this.want || this.s.settings : undefined }); }
  memo() { return this.key ? { code: this.code, key: this.key, tok: this.tok } : undefined; }
  ask(k, v) { if (this.lead || k === 'crew' || k === 'loaded') this.link.send({ k, v }); return true; }
  leave() { if (this.s.far !== this) return; this.link.send({ t: 'leave' }); this.stop(); }
  stop() { clearTimeout(this.again); this.state = 'gone'; this.s.far = null; setTimeout(() => this.link.stop(), 60); }

  // ---- who is here ----
  number(p) { return p.pid || 9 + (p.slot || 0); }
  crew() {
    if (this.state !== 'in') return; const list = this.s.players.map((p) => { if (p.look !== p.sentLook) { p.sentLook = p.look; p.rev = (p.rev || 0) + 1; } return { id: p.id, n: this.number(p), name: p.name, look: p.look, ready: !!p.ready, on: !!p.connected, rev: p.rev }; }), v = JSON.stringify(list);
    if (v !== this.sent) { this.sent = v; this.link.send({ k: 'crew', v: list }); }
  }
  own(id) { return id.startsWith(`${this.sid}.`) ? id.slice(this.sid.length + 1) : id; }
  mine(id) { return id.startsWith(`${this.sid}.`); }

  message(m) {
    const s = this.s; if (this.state === 'gone') return;
    if (m.t === 'rode') { Object.assign(this, { code: m.code, key: m.key, sid: m.sid, tok: m.tok, make: false, soft: false }); this.synced = false; this.off = null; this.offs = []; this.set('in'); s.save(); this.crew(); if (s.live() && this.told) this.loaded(); }
    else if (m.t === 'error') { if (this.key && (m.why === 'nocode' || m.why === 'slow' || m.why === 'busy') && performance.now() - (this.lost || this.born) < PATIENCE) { clearTimeout(this.again); this.again = setTimeout(() => this.knock(), m.why === 'slow' ? 5000 : 1500); } else this.over(m.why); }
    else if (m.t === 'replaced') this.over('replaced');
    else if (m.k === 'room') this.room(m); else if (m.k === 'race') this.race(m); else if (m.k === 'results') this.results(m);
    else if (m.k === 'waiting') s.emit('waiting', m.who); else if (m.k === 'go') s.emit('waiting', null);
    else if (m.k === 'ev' && Array.isArray(m.e) && s.live() && this.told) { s.queue.push(...m.e); if (s.queue.length > 200) s.queue.splice(0, s.queue.length - 200); if (s.world) s.publish(s.world, m.e, 1); } // and each phone hears about its own rider
  }
  // The room is gone or has no space. Everyone here is still sitting on this laptop, so they land back in its own lobby.
  over(why) { const s = this.s, was = s.live(); this.stop(); this.link.stop(); if (was || s.phase !== 'lobby') s.home(); else s.changed(); s.emit('far', { state: 'over', why }); }

  room(m) {
    const s = this.s, before = new Map(this.others.map((p) => [p.id, p])), first = !this.known; this.known = true; Object.assign(this, { leader: m.leader, screens: m.screens }); const led = this.lead; this.lead = !!m.lead;
    this.others = m.players.filter((p) => !this.mine(p.id)); Object.assign(s.settings, m.settings); s.cupAt = m.left ? performance.now() + m.left : 0;
    for (const p of m.players) if (this.mine(p.id)) { const q = s.players.find((x) => x.id === this.own(p.id)); if (q && p.rev === q.rev && p.look !== q.look && q.look === q.sentLook) q.look = q.sentLook = p.look; } // somebody on another screen already has that rider
    if (m.full) for (const id of m.full) { const p = s.players.find((x) => x.id === id); if (p?.pid) { s.link?.send({ t: 'kick', to: p.pid, why: 'full' }); s.drop(p); } else if (p) s.players = s.players.filter((x) => x !== p); s.emit('far', { state: 'full' }); }
    if (!first) { for (const p of this.others) { const o = before.get(p.id); if (p.on && !o?.on) s.emit('notice', { kind: o ? 'back' : 'joined', player: p, far: true }); else if (!p.on && o?.on) s.emit('notice', { kind: 'left', player: p, far: true }); } }
    if (!first && led !== this.lead && this.lead) s.emit('far', { state: 'lead' });
    s.bossCheck(); if (m.phase === 'lobby' && s.phase !== 'lobby') return s.home(); s.changed(); s.emit('cupwait');
  }
  cup(c) { if (!c) return null; const fix = (r) => ({ ...r, id: this.own(r.id), kind: r.kind === 'bot' ? 'bot' : this.mine(r.id) ? s.players.find((p) => p.id === this.own(r.id))?.kind || 'phone' : 'far' }), s = this.s, t = Tour.load({ ...c, riders: c.riders.map((e) => fix(e[1] ? e[1] : e)), rows: c.rows.map(fix), awards: c.awards?.map((a) => ({ ...a, id: this.own(a.id) })) }); t.told = this.s.cup?.over && t.over ? this.s.cup.told : false; return t; }
  race(m) {
    const s = this.s; if (s.phase === 'race' && s.raceNo === m.race && s.world && s.trackDef?.id === m.track && s.riders.length === m.riders.length) { this.loaded(); return; } // only the connection blinked
    const riders = m.riders.map((r) => { if (r.kind === 'bot') return r; if (!this.mine(r.id)) return { ...r, kind: 'far' }; const p = s.players.find((x) => x.id === this.own(r.id)); return p ? { ...r, id: p.id, kind: p.kind, view: p.view, slot: p.slot, pid: p.pid } : { ...r, id: this.own(r.id), kind: 'phone' }; });
    s.cup = this.cup(m.cup); s.raceNo = m.race; s.results = null; s.phase = 'race'; s.paused = false; for (const p of s.players) { p.hud = ''; p.trying = null; }
    s.trackDef = trackById(m.track); s.riders = riders; s.world = new World(s.trackDef, riders.map((r) => ({ bot: r.kind === 'bot' })), { laps: m.laps, level: m.level, predict: true, count: 7.2 }); s.poses = new Poses(riders.length); s.poses.capture(s.world); s.queue.length = 0; s.acc = 0;
    Object.assign(this, { pend: [], synced: false, off: null, offs: [], told: false }); s.seatAll(); s.emit('race', { resumed: m.on }); s.emit('change'); for (const p of s.players) if (p.pid && p.connected) s.sendRace(p);
  }
  results(m) {
    const s = this.s; if (!s.world) return; s.results = m.rows.map((r) => ({ ...r, id: this.own(r.id), kind: s.riders.find((x) => x.id === this.own(r.id))?.kind || r.kind })); s.cup = this.cup(m.cup); s.cupAt = m.left ? performance.now() + m.left : 0;
    if (s.phase === 'results') return; s.phase = 'results'; s.emit('results', s.results); s.emit('change'); for (const p of s.players) if (p.pid && p.connected) s.sendResults(p); s.sendLobby();
  }
  loaded() { this.told = true; this.link.send({ k: 'loaded', race: this.s.raceNo & 255 }); }

  // ---- the race, a moment ahead of the server ----
  tick(dt) {
    const s = this.s, w = s.world; if (!w || !s.live()) return false; if (!this.told) this.loaded(); s.acc += dt; let n = 0;
    while (s.acc >= DT) {
      if (++n > 8) { s.acc = 0; break; } s.acc -= DT; const now = performance.now(), inputs = [], list = [];
      s.riders.forEach((r, i) => { if (r.kind !== 'keys' && r.kind !== 'phone') return; const p = s.players.find((x) => x.id === r.id); if (!p) return; const away = r.kind === 'phone' && s.away(p, now), q = r.kind === 'keys' ? { ...s.keys[r.slot] } : s.hands(p, now); list.push({ n: this.number(p), i: q, away }); if (!away && !w.racers[i].finT) inputs[i] = q; });
      this.seq++; this.pend.push(inputs); if (this.pend.length > 180) this.pend.splice(0, 60); if (this.state === 'in') { this.at.set(this.seq, now); if (this.at.size > 240) this.at.delete(this.at.keys().next().value); this.link.sendBin(encodeCrew(this.seq, list)); }
      if (this.synced && s.phase === 'race' && !(this.lost && this.state !== 'in' && now - this.lost > 4000)) { w.step(inputs); s.poses.capture(w); } // cut off for long: hold still rather than ride on into a race that isn't there
      s.publish(w, [], ++this.beat);
    }
    return n > 0;
  }
  snap(b) {
    const s = this.s, w = s.world; if (b[0] !== P_SNAP || !w || !s.live() || !this.told) return; const m = decodeSnap(b), tick = m.data[0]; if (m.race !== (s.raceNo & 255) || !m.ack || m.data[4] !== s.riders.length) return;
    if (this.synced && tick <= this.lastTick && this.lastTick - tick < 60) return; this.lastTick = tick; const sent = this.at.get(m.ack); if (sent) this.lag = this.lag ? this.lag * 0.9 + (performance.now() - sent) * 0.1 : performance.now() - sent;
    w.load(m.data); if (s.phase === 'results') { this.synced = true; s.poses.corrected(w); return; }
    // How far ahead to run: follow the middle of recent measurements, a tick at a time, so an uneven connection doesn't yank the horses about.
    const o = tick - m.ack; this.offs.push(o); if (this.offs.length > 25) this.offs.shift(); const mid = [...this.offs].sort((x, y) => x - y)[this.offs.length >> 1];
    if (this.off === null || Math.abs(mid - this.off) > 20) { this.off = mid; this.offT = tick; } else if (Math.abs(mid - this.off) >= 2 && tick - this.offT >= 12) { this.off += Math.sign(mid - this.off); this.offT = tick; }
    const steps = Math.max(0, Math.min(40, this.seq + this.off - tick)), from = this.pend.length - steps; for (let k = 0; k < steps; k++) w.step(this.pend[Math.max(0, from + k)] || []);
    if (!this.synced) { this.synced = true; s.poses.fresh = true; s.poses.capture(w); } else s.poses.corrected(w);
  }
}
