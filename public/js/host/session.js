// Runs on the big screen: owns the room, the players, and the authoritative race.
import { riderOf, cleanLook, isCustom, baseOf } from '../shared/builds.js';
import { World, DT } from '../shared/world.js'; import { TRACKS, trackById } from '../shared/tracks.js'; import { RIDERS } from '../shared/riders.js'; import { Poses } from '../shared/poses.js';
import { P_INPUT, decodeInput, encodePong, encodeSnap } from '../shared/protocol.js'; import { Link, Direct } from '../net/link.js';
import { Tour, RACES } from '../shared/tour.js'; import { squareName } from '../shared/squares.js'; import { DRIFT_LV } from '../shared/world.js'; import { threats } from '../shared/threats.js';
// Online, `far` (online.js) stands in for everything this page would normally decide: the race runs on the server and this page is one screen among several. The phones never notice.

const POINTS = [10, 8, 6, 5, 4, 3, 2, 1], INTRO = 7.2, MAX = 8, LINGER = 1.9, GAP = 10; // seconds: from the last finisher to the results, then on to the next race of a cup
const idle = () => ({ steer: 0, drift: false, brake: false, held: false, go: false, assist: false, back: false, use: 0, jab: 0 });
const SAVE = 'ddd-room', KEEP = 60e3, TRYING = 25e3; // how long after a refresh the room can be picked up again
// Names come from strangers' phones: drop control and direction-flipping characters and anything that looks like markup.
export const tidy = (s) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>&"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() : '');
const first = (look) => riderOf(look).name.split(' ')[0];
// Riders and items about to reach this phone's rider, small enough to send ten times a second. Gaps go in 3 m steps so it isn't new every time.
const closing = (w, i) => threats(w, i).map((t) => [t.side, t.kind, t.id, Math.round(t.gap / 3) * 3, t.hot ? 1 : 0, t.from === 'behind' ? 1 : 0]);
const r2 = (v) => Math.round(v * 100) / 100;

export class Session {
  constructor({ attract = true } = {}) {
    this.handlers = {}; this.phase = 'title'; this.party = false; this.players = []; this.settings = { track: TRACKS[0].id, laps: TRACKS[0].laps, riders: 8, level: 1, mode: 'single', races: 3, picks: [] }; this.cup = null; this.field = [];
    this.keys = [idle(), idle()]; this.totals = new Map(); this.sat = new Map(); this.raceNo = 0; this.riders = []; this.results = null; this.queue = []; this.acc = 0; this.paused = false; this.code = null; this.join = null; this.online = false; this.bots = [];
    this.worker(); if (attract) this.attract();
  }
  on(t, f) { (this.handlers[t] ||= []).push(f); return this; }
  emit(t, d) { for (const f of this.handlers[t] || []) f(d); }
  changed() { this.seatAll(); this.far?.crew(); this.emit('change'); this.sendLobby(); }
  leads() { return !this.far || this.far.lead; } // may this screen choose the trail and start races?

  // ---- Squares ----
  // Everyone watching the big screen has a square that is theirs, whatever the starting grid does. Someone who leaves and returns slots back in where they were.
  seatAll() {
    const on = this.players.filter((p) => !p.view); for (const p of on) if (p.square == null) p.square = this.sat.has(p.id) ? this.sat.get(p.id) - 0.5 : 99;
    on.sort((a, b) => a.square - b.square).forEach((p, i) => { p.square = i; if (p.connected) this.sat.set(p.id, i); }); for (const p of this.players) if (p.view) p.square = null; return on;
  }
  // Move to a square. Whoever was in it takes the one you left.
  setSquare(p, k) { if (!p || this.phase === 'race' || p.square == null || !Number.isInteger(k) || k === p.square) return; const q = this.players.find((x) => x !== p && x.square === k); if (!q) return; q.square = p.square; p.square = k; this.changed(); }
  squareOf(id) { return this.players.find((p) => p.id === id)?.square ?? 99; }

  // Browsers freeze animation in hidden tabs. Keep the race alive for anyone riding on their own screen.
  worker() { try { const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'], { type: 'text/javascript' })), w = this.pulse = new Worker(url); URL.revokeObjectURL(url); let last = performance.now(); w.onmessage = () => { const n = performance.now(); if (document.hidden && this.live() && this.party) { this.tick(Math.min(0.1, (n - last) / 1000)); this.queue.length = 0; } last = n; }; } catch {} }
  live() { return this.phase === 'race' || this.phase === 'results'; }

  // ---- Room ----
  openLobby({ party = false } = {}) {
    this.party = party; this.dropCup(); this.totals.clear(); this.results = null; this.phase = 'lobby';
    if (!party) { this.players = this.players.filter((p) => p.kind === 'keys'); if (!this.players.length) this.addLocal(0, true); } else { this.players = this.players.filter((p) => p.kind !== 'keys'); this.connect(); }
    this.changed();
  }
  connect() {
    if (this.link) return; let resume = false; if (!this.code) { const m = this.memory(); if (m) { this.code = m.code; this.key = m.key; resume = true; } }
    this.link = new Link({
      onOpen: () => { this.online = true; this.link.send({ t: 'host', code: this.code, key: this.key, resume, seats: this.players.filter((p) => p.pid && p.seat).map((p) => ({ pid: p.pid, seat: p.seat })) }); resume = false; this.emit('change'); },
      onDown: () => { this.online = false; this.emit('change'); }, onMsg: (m) => { try { this.message(m); } catch (e) { console.warn('ignored a bad message', e); } }, onBin: (b) => this.input(b[0], b.subarray(1), false),
    });
    this.info(); this.infoTimer = setInterval(() => this.info(), 5000); this.careTimer = setInterval(() => this.care(), 500);
    if (!this.leaving) { this.leaving = () => { if (this.link) this.save(); }; globalThis.addEventListener?.('pagehide', this.leaving); }
  }
  // Twice a second: notice phones that are really gone, revive direct links that died quietly, remember the race.
  care() {
    const now = performance.now();
    for (const p of this.players) { if (p.kind !== 'phone' || !p.connected) continue; if (p.limbo && !this.hearsDirect(p, 1500)) this.phoneLeft(p.pid, p.seat, true); else if (p.link?.ready && now - p.directAt > 3000 && now - p.relayAt < 1000) this.pair(p); }
    for (const p of this.players) if (p.trying != null && now - p.tryAt > TRYING) this.tryOn(p, null);
    if ((this.careN = (this.careN || 0) + 1) % 2 === 0) this.save();
  }
  hearsDirect(p, ms = 700) { return !!p.link?.ready && performance.now() - p.directAt < ms; }

  // ---- Surviving a refresh of this page ----
  memory() { try { const m = JSON.parse(sessionStorage.getItem(SAVE) || 'null'); return m && m.code && m.key && Date.now() - m.at < KEEP ? m : null; } catch { return null; } }
  save() {
    if (!this.code || !this.party) return; const w = this.world, far = this.far?.memo(), m = { far, code: this.code, key: this.key, at: Date.now(), phase: far ? 'lobby' : this.phase, settings: this.settings, raceNo: this.raceNo, totals: [...this.totals], results: this.results, cup: far ? undefined : this.cup?.save(), field: this.field, players: this.players.map(({ id, pid, seat, kind, slot, name, look, view, square }) => ({ id, pid, seat, kind, slot, name, look, view, square })) };
    if (this.live() && w && !far) m.race = { track: this.trackDef.id, laps: w.laps, level: w.level, riders: this.riders, data: Array.from(w.save(), (v) => +v.toFixed(3)) };
    try { sessionStorage.setItem(SAVE, JSON.stringify(m)); } catch {}
  }
  // Call once at page start. Picks up the room (and the race) this tab was hosting a moment ago. Returns 'lobby', 'race', 'results' or null.
  resume() {
    const m = this.memory(), safe = (r) => ({ ...r, look: cleanLook(r.look) ?? 0 }); if (!m || this.link) return null;
    try {
      this.party = true; Object.assign(this.settings, m.settings); this.raceNo = m.raceNo || 0; this.totals = new Map(m.totals); this.results = m.results; this.cup = m.cup ? Tour.load(m.cup) : null; this.field = m.field || [];
      this.players = m.players.map(safe).map((p) => (p.kind === 'keys' ? { ...p, ready: true, connected: true } : { ...this.blank(), ...p, kind: 'phone', connected: false })); this.phase = m.race ? m.phase : 'lobby';
      if (m.race) {
        const r = m.race; r.riders = r.riders.map(safe); this.build(trackById(r.track), r.riders, { laps: r.laps, level: r.level }); const w = this.world; if (this.cup && m.phase === 'race') this.cup.begin(w, r.riders); w.load(Float32Array.from(r.data)); if (w.phase === 'count') w.count = Math.max(w.count, 3.5);
        w.nextId = w.ents.reduce((a, e) => Math.max(a, e.id), 0) + 1; w.rank(); for (const q of w.racers) { q.auto = !!q.finT; q.lapSeen = w.lap(q); q.mem.lane = q.d; } if (this.phase === 'race' && w.phase === 'done') w.phase = 'race'; this.poses.fresh = true; this.poses.capture(w);
      } else for (const p of this.players) if (p.kind === 'phone') this.expire(p);
      this.connect(); if (this.live()) this.emit('race', { resumed: true }); if (this.phase === 'results') { this.emit('results', this.results); this.cupWait(); } this.emit('change'); return this.phase;
    } catch (e) { console.warn('could not resume', e); try { sessionStorage.removeItem(SAVE); } catch {} this.players = []; this.party = false; this.phase = 'title'; return null; }
  }
  async info() {
    try {
      const i = await (await fetch('/api/info')).json(); this.net = i; const local = /^(localhost|127\.|\[|\d+\.\d+\.\d+\.\d+$)/.test(location.hostname);
      const base = i.publicUrl || (local ? (i.ips[0] ? `http://${i.ips[0]}:${i.port}` : null) : location.origin), url = base && this.code ? `${base}/${this.code}` : null;
      if (url !== this.join?.url) { this.join = url ? { url, text: `${base.replace(/^https?:\/\//, '')}/join`, secure: base.startsWith('https') } : null; this.emit('change'); }
    } catch {}
  }
  message(m) {
    if (m.t === 'hosted') { const moved = this.code && this.code !== m.code; this.code = m.code; this.key = m.key; if (moved) for (const p of [...this.players]) if (p.pid) this.phoneLeft(p.pid, p.seat, true); this.save(); this.info(); this.changed(); }
    else if (m.t === 'replaced') { this.link.stop(); this.online = false; this.emit('notice', { kind: 'replaced' }); this.emit('change'); }
    else if (m.t === 'join') this.phoneJoin(m.pid, m.hello || {}, m.seat); else if (m.t === 'leave') this.phoneLeft(m.pid, m.seat);
    else if (m.t === 'sig') this.phone(m.pid)?.link?.recv(m.data); else if (m.t === 'from') this.phoneSays(m.pid, m.m || {});
  }
  phone(pid) { return this.players.find((p) => p.pid === pid); }
  rider(p) { return this.live() ? this.world?.racers[this.riders.findIndex((r) => r.id === p.id)] : undefined; }
  to(pid, m) { this.link?.send({ to: pid, m }); }
  freeLook(want, except) { want = cleanLook(want); if (isCustom(want)) return want; /* one somebody made: always theirs */ const used = new Set([...this.players.filter((p) => p !== except).map((p) => p.look), ...(this.far?.others || []).map((p) => p.look), ...(this.cup && !this.cup.over && this.phase !== 'lobby' ? this.field : [])]); if (Number.isInteger(want) && want >= 0 && want < RIDERS.length && !used.has(want)) return want; for (let i = 0; i < RIDERS.length; i++) if (!used.has(i)) return i; return 0; }
  blank() { return { ready: false, rtt: 0, in: idle(), seq: 0, ack: 0, heard: 0, directAt: 0, relayAt: 0, count: 0, hud: '', tries: 0, pairs: 0 }; }
  drop(p) { clearTimeout(p.gone); clearTimeout(p.retry); p.connected = false; p.link?.close(); p.link = null; this.players = this.players.filter((x) => x !== p); }

  phoneJoin(pid, hello, seat) {
    let p = this.phone(pid); if (p && p.seat !== seat) { this.drop(p); p = null; } // somebody new was given an abandoned seat
    const fresh = !p;
    if (!p) {
      if (this.players.length + (this.far?.others.length || 0) >= MAX) { const old = this.players.find((x) => x.kind === 'phone' && !x.connected); if (old) this.drop(old); else { this.link.send({ t: 'kick', to: pid, why: 'full' }); return; } }
      const look = this.freeLook(hello.look); p = { ...this.blank(), id: seat ? `p${pid}-${seat}` : `p${pid}`, pid, seat, kind: 'phone', look, name: tidy(hello.name) || first(look) }; this.players.push(p);
    }
    clearTimeout(p.gone); const now = performance.now(), keep = hello.keep && this.hearsDirect(p), was = p.connected;
    Object.assign(p, { connected: true, limbo: false, view: !!hello.view, heard: now, hud: '' }); const r = this.riders.find((x) => x.id === p.id); if (r) r.view = p.view;
    if (!keep) { Object.assign(p, { seq: 0, ack: 0, resync: true, tries: 0, relayAt: 0, directAt: 0 }); this.pair(p); }
    this.bossCheck(); if (!was) this.emit('notice', { kind: fresh ? 'joined' : 'back', player: p }); this.seatAll(); if (r) this.emit('views'); this.changed();
    if (this.live()) { this.sendRace(p); if (this.phase === 'results') this.sendResults(p); }
  }
  pair(p) {
    clearTimeout(p.retry); p.link?.close(); p.link = null; p.direct = false; if (typeof RTCPeerConnection === 'undefined' || !this.link) return;
    const link = p.link = new Direct({ caller: true, id: `${p.seat || p.pid}.${++p.pairs}.${Date.now() % 1e6}`, stun: !!this.net?.publicUrl || !!(this.join?.secure), signal: (data) => this.link?.send({ t: 'sig', to: p.pid, data }), onBin: (b) => { if (p.link === link) this.input(p.pid, b, true); }, onState: (v) => { if (p.link === link) { p.direct = v; if (v) { p.directAt = performance.now(); p.tries = 0; } this.emit('change'); } } });
    link.onFail = () => { if (p.link !== link || !p.connected) return; const wait = Math.min(60e3, 4000 * 2 ** p.tries++); p.retry = setTimeout(() => { if (p.link === link && p.connected) this.pair(p); }, wait); };
  }
  phoneLeft(pid, seat, sure) {
    const p = this.phone(pid); if (!p || (seat && p.seat !== seat) || !p.connected) return;
    if (!sure && this.hearsDirect(p)) { p.limbo = true; return; } // its server link blinked but it is still steering
    p.limbo = false; p.connected = false; p.direct = false; p.trying = null; this.emit('gone', pid); clearTimeout(p.retry); p.link?.close(); p.link = null; p.ready = false; this.emit('notice', { kind: 'left', player: p });
    if (this.phase === 'lobby') this.expire(p); this.bossCheck(); this.changed();
  }
  expire(p) { clearTimeout(p.gone); p.gone = setTimeout(() => { if (!p.connected && this.phase === 'lobby') { this.drop(p); this.bossCheck(); this.changed(); } }, 20000); }
  bossCheck() { const b = this.leads() && this.players.find((p) => p.kind === 'phone' && p.connected); for (const p of this.players) p.boss = p === b; } // whoever joined first; gets it back if they return
  phoneSays(pid, m) {
    const p = this.phone(pid); if (!p || typeof m !== 'object') return;
    if (m.k === 'draw') this.sketch(p, m); else if (m.k === 'edit') this.tryOn(p, m.v); else if (m.k === 'look') { this.tryOn(p, null); const l = this.freeLook(m.v, p); if (l === cleanLook(m.v) && l !== p.look) { p.look = l; this.changed(); } } else if (m.k === 'name') { const n = tidy(m.v); if (n && n !== p.name) { p.name = n; this.changed(); } } else if (m.k === 'ready') { if (p.ready !== !!m.v) { p.ready = !!m.v; this.changed(); } }
    else if (m.k === 'view') { p.view = !!m.v; const r = this.riders.find((x) => x.id === p.id); if (r) r.view = p.view; this.seatAll(); this.emit('views'); this.changed(); }
    else if (m.k === 'square') this.setSquare(p, m.v);
    else if (p.boss && m.k === 'settings' && this.phase !== 'race') this.set(m.v || {}); else if (p.boss && m.k === 'start' && this.phase === 'lobby') this.start(); else if (p.boss && m.k === 'skip' && this.cup?.over) this.emit('skip'); else if (p.boss && (m.k === 'again' || m.k === 'next') && this.phase === 'results') { if (this.cup && !this.cup.over) this.nextRace(); else if (m.k === 'again') this.again(m.v); } else if (p.boss && m.k === 'lobby' && this.phase === 'results') this.toLobby();
  }
  // A phone needs a picture of a rider somebody made: studio.js draws it. The big pictures are what that player is trying on, so their card in the lobby shows it too.
  sketch(p, m) { this.emit('draw', { pid: p.pid, look: m.v, big: m.big === true, ...(typeof m.shot === 'string' && { shot: m.shot }) }); if (m.big === true) this.tryOn(p, m.v); }
  tryOn(p, v) { const l = v == null || this.phase !== 'lobby' ? null : cleanLook(v), now = l === p.look ? null : l; p.tryAt = performance.now(); if ((p.trying ?? null) === now) return; p.trying = now; this.emit('change'); }
  input(pid, b, direct) {
    const p = this.phone(pid); if (!p || !p.connected || b[0] !== P_INPUT || b.length < 15) return; const i = decodeInput(b), now = performance.now();
    p.heard = now; if (direct) p.directAt = now; else p.relayAt = now; p.rtt = i.rtt; if (++p.count % 8 === 0) { const pong = encodePong(i.at); if (!(direct && p.link?.send(pong))) this.binTo(p, pong); }
    if (i.seq > p.seq) this.take(p, i);
  }
  take(p, i) {
    p.seq = i.seq; if (i.drift !== !!p.lastDrift) { p.lastDrift = i.drift; (p.taps ||= []).push(i.drift); if (p.taps.length > 8) p.taps.splice(0, 2); } p.in = i; // a tap can start and end between two ticks: queue both halves so it still counts
    if (p.resync) { p.resync = false; const q = this.rider(p); if (q) { q.useSeen = q.usePrev = i.use; q.jabPrev = i.jab; } } // a reloaded phone counts presses from zero; don't mistake that for a press
  }
  binTo(p, u8) { const b = new Uint8Array(u8.length + 1); b[0] = p.pid; b.set(u8, 1); this.link?.sendBinBig(b); }

  // ---- Players at the laptop ----
  addLocal(slot, quiet) { const id = `k${slot}`; if (this.players.some((p) => p.id === id) || this.players.length + (this.far?.others.length || 0) >= MAX) return; const look = this.freeLook(slot ? 3 : 0); this.players.push({ id, kind: 'keys', slot, name: riderOf(look).name.split(' ')[0], look, ready: true, connected: true }); if (!quiet) this.changed(); }
  removeLocal(slot) { this.players = this.players.filter((p) => p.id !== `k${slot}`); this.changed(); }
  setLook(id, look, name) { const p = this.players.find((x) => x.id === id); if (!p) return; const old = p.look; p.look = this.freeLook(look, p); if (p.kind === 'keys' && p.name === riderOf(old).name.split(' ')[0]) p.name = first(p.look); if (p.kind === 'keys' && tidy(name)) p.name = tidy(name); this.changed(); }
  setName(id, name) { const p = this.players.find((x) => x.id === id), n = tidy(name); if (p && n) { p.name = n; this.changed(); } }
  set(o) { if (this.far) return this.far.ask('settings', o); const s = this.settings; if (TRACKS.some((t) => t.id === o.track)) { if (o.track !== s.track || !this.lapsSet) s.laps = trackById(o.track).laps; this.lapsSet = true; s.track = o.track; } if ([1, 2, 3, 5].includes(o.laps)) s.laps = o.laps; if (o.riders >= 1 && o.riders <= MAX) s.riders = Math.round(o.riders); if ([0, 1, 2].includes(o.level)) s.level = o.level;
    if (o.mode === 'single' || o.mode === 'cup') s.mode = o.mode; if (RACES.includes(o.races)) s.races = o.races; if (Array.isArray(o.picks)) s.picks = [...new Set(o.picks)].filter((id) => TRACKS.some((t) => t.id === id)); this.changed(); }
  kick(pid) { this.link?.send({ t: 'kick', to: pid }); const p = this.phone(pid); if (p) this.drop(p); this.bossCheck(); this.changed(); }

  // ---- Race ----
  build(def, riders, opts) { this.trackDef = def; this.riders = riders; this.world = new World(def, riders.map((r) => ({ bot: r.kind === 'bot' })), { seed: (Math.random() * 1e9) | 0, ...opts }); this.poses = new Poses(riders.length); this.poses.capture(this.world); this.queue.length = 0; this.acc = 0; }
  attract() { const def = TRACKS[Math.floor(Math.random() * TRACKS.length)]; this.build(def, RIDERS.slice(-MAX).map((r, k) => [r, RIDERS.length - MAX + k]).map(([r, i]) => ({ id: `a${i}`, kind: 'bot', name: r.name.split(' ')[0], look: i })), { laps: 99, level: 2, count: 0.05 }); this.world.rand(); for (let i = 0; i < 60 * 6; i++) this.world.step([]); this.world.events.length = 0; this.poses.fresh = true; this.poses.capture(this.world); this.emit('race', { attract: true }); }
  start() {
    if (this.far) return this.far.ask('start');
    const humans = this.players.filter((p) => p.connected); if (!humans.length) { if (this.party) return false; }
    this.dropCup(); const s = this.settings; if (s.mode === 'cup') { this.cup = new Tour({ races: s.races, picks: s.picks }); this.field = []; }
    return this.launch();
  }
  // Line everyone up. In a cup the bots stay the same all the way through, and anyone whose phone dropped keeps their horse and points.
  launch() {
    const cup = this.cup, going = !!cup?.riders.size, s = this.settings, humans = this.players.filter((p) => p.connected || (cup && cup.riders.has(p.id))), used = new Set(humans.flatMap((p) => [p.look, baseOf(p.look)])), total = Math.max(s.riders, humans.length);
    if (!humans.some((p) => p.connected) && this.party) return false;
    let looks = going ? this.field.filter((l) => !used.has(l)) : []; const spare = RIDERS.map((_, i) => i).filter((i) => !used.has(i) && !looks.includes(i));
    const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    if (!going) looks = mix(spare).slice(0, Math.max(0, total - humans.length)); // a different field every time
    else { const pts = (l) => cup.riders.get(`b${l}`)?.pts || 0; looks = looks.sort((a, b) => pts(b) - pts(a)).slice(0, Math.max(0, total - humans.length)); } // somebody new mid-cup takes the lowest bot's horse
    this.field = looks; const bots = looks.map((look) => ({ id: `b${look}`, kind: 'bot', name: riderOf(look).name.split(' ')[0], look }));
    const riders = [...mix(bots), ...mix(humans.map((p) => ({ id: p.id, kind: p.kind, name: p.name, look: p.look, view: p.view, slot: p.slot, pid: p.pid })))]; // people start at the back and fight forward
    const def = trackById(cup ? cup.track : s.track);
    clearTimeout(this.cupTimer); this.cupAt = 0; this.raceNo++; this.results = null; this.phase = 'race'; this.paused = false; this.seatAll(); for (const p of this.players) { p.hud = ''; p.trying = null; }
    this.build(def, riders, { laps: cup ? this.cupLaps || def.laps : s.laps, level: s.level, count: INTRO }); if (cup) cup.begin(this.world, riders);
    this.emit('race', {}); this.emit('change'); for (const p of this.players) if (p.pid && p.connected) this.sendRace(p); return true;
  }
  // ---- Grand Prix ----
  dropCup() { clearTimeout(this.cupTimer); this.cup = null; this.field = []; this.cupAt = 0; }
  nextRace() { if (this.far) return this.far.ask('next'); if (!this.cup || this.cup.over || this.phase !== 'results') return false; if (!this.anyone()) { clearTimeout(this.cupTimer); this.cupHold(); return false; } this.cup.advance(); if (this.launch() === false) { this.toLobby(); return false; } return true; }
  restart() { if (this.far) return this.far.ask('restart'); if (this.cup && this.phase === 'race') return this.launch(); return this.again(); } // same trail, last attempt forgotten
  cupWait(secs = LINGER + GAP) { if (this.far) return; clearTimeout(this.cupTimer); if (!this.cup || this.cup.over) return; const ms = secs * 1000; this.cupAt = performance.now() + ms; this.cupTimer = setTimeout(() => { if (this.phase !== 'results') return; if (this.anyone()) this.nextRace(); else this.cupHold(); }, ms); }
  anyone() { return !this.party || this.players.some((p) => p.connected); }
  // Every phone is asleep or away: keep the standings up instead of throwing the cup out, and give whoever comes back a few seconds.
  cupHold() { this.cupAt = 0; this.emit('cupwait'); const look = () => { if (this.phase !== 'results' || !this.cup) return; if (this.anyone()) { this.cupWait(5); this.emit('cupwait'); } else this.cupTimer = setTimeout(look, 500); }; look(); }
  // The big screen calls this once the podium has been seen, so no phone gives the ending away.
  reveal() { if (!this.cup?.over || this.cup.told) return; this.cup.told = true; for (const p of this.players) if (p.pid && p.connected) this.sendResults(p); }
  cupFor(p) {
    const c = this.cup; if (!c) return undefined; const me = c.rows.find((r) => r.id === p.id), next = c.next && trackById(c.next).name, base = { no: c.done, of: c.order.length, next, over: c.over, told: !!c.told }; if (c.over && !c.told) return base;
    const a = c.over && c.awards?.find((x) => x.id === p.id); return { ...base, me: me && { place: me.place, pts: me.pts, gained: me.gained }, award: a ? { title: a.title, note: a.note } : undefined, rows: c.rows.map((r) => ({ name: r.name, look: r.look, pts: r.pts, gained: r.gained, place: r.place, you: r.id === p.id })) };
  }
  sendResults(p) { this.to(p.pid, { k: 'results', rows: this.rowsFor(p), cup: this.cupFor(p) }); }
  again(track) { if (this.far) return this.far.ask('again', track); if (track === 'next') { const i = TRACKS.findIndex((t) => t.id === this.settings.track); this.set({ track: TRACKS[(i + 1) % TRACKS.length].id }); } else if (track) this.set({ track }); if (this.start() === false) this.toLobby(); }
  toLobby() { if (this.far) return this.far.ask('lobby'); this.home(); }
  home() { this.dropCup(); this.phase = 'lobby'; for (const p of this.players) if (!p.connected && p.kind === 'phone') this.expire(p); for (const p of this.players) if (p.kind === 'phone') p.ready = false; this.bossCheck(); this.changed(); }
  unplug() { // everything the room holds open: phones, socket, timers, listeners
    for (const p of [...this.players]) if (p.pid) this.drop(p); this.link?.stop(); this.link = null; this.online = false; clearInterval(this.infoTimer); clearInterval(this.careTimer);
    if (this.leaving) { globalThis.removeEventListener?.('pagehide', this.leaving); this.leaving = null; }
  }
  close() { this.far?.leave(); clearTimeout(this.cupTimer); this.unplug(); this.pulse?.terminate(); this.pulse = null; this.handlers = {}; } // done with this session for good; the room stays claimable for a minute
  quit() {
    this.phase = 'title'; this.dropCup();
    this.far?.leave(); if (this.link) { this.link.send({ t: 'close' }); this.unplug(); this.code = this.key = this.join = null; try { sessionStorage.removeItem(SAVE); } catch {} }
    this.players = []; this.party = false; this.riders = []; this.attract(); this.emit('change');
  }
  pause(v) { if (this.far) return; this.paused = v; this.emit('change'); }

  frame(dt) { this.tick(Math.min(dt, 0.1)); const events = this.queue; this.queue = []; return { poses: this.poses.at(this.acc / DT, this.paused ? 0 : dt), events }; }
  // What this phone's rider does this tick. A phone that goes quiet rides straight on; one that stays quiet gets a stand-in.
  away(p, now) { return !p?.connected || now - p.heard > 2500; }
  hands(p, now) { if (!p) return idle(); p.ack = p.seq; return now - p.heard > 500 ? { ...p.in, steer: 0, drift: false, go: true, assist: true } : p.taps?.length ? { ...p.in, drift: p.taps.shift() } : p.in; }
  tick(dt) {
    if (this.far) return this.far.tick(dt);
    if (!this.world || this.paused) return false; this.acc += dt; let n = 0;
    while (this.acc >= DT) {
      if (++n > 8) { this.acc = 0; break; } this.acc -= DT; const w = this.world, now = performance.now(), inputs = [];
      if (this.phase !== 'title') this.riders.forEach((r, i) => {
        if (r.kind === 'keys') inputs[i] = this.keys[r.slot]; else if (r.kind === 'phone') { const p = this.players.find((x) => x.id === r.id), away = this.away(p, now); w.racers[i].gone = !p?.connected; if (!w.racers[i].finT) w.racers[i].auto = w.phase === 'race' && away; inputs[i] = this.hands(p, now); }
      });
      const before = w.phase; w.step(inputs); this.poses.capture(w); if (this.cup && this.phase === 'race') this.cup.watch(w);
      if (this.phase !== 'title') { if (this.live()) this.publish(w); if (w.phase === 'done' && before !== 'done') this.finish(); }
      this.queue.push(...w.events); w.events.length = 0;
    }
    return n > 0;
  }
  publish(w, ev = w.events, beat = w.tick) {
    const views = []; if (!this.link) return;
    this.riders.forEach((r, i) => {
      if (r.kind !== 'phone') return; const p = this.players.find((x) => x.id === r.id); if (!p?.connected) return; const q = w.racers[i];
      if (ev.length) { const mine = p.view ? ev : ev.filter((e) => e.i === i || e.j === i || e.to === i || e.by === i || e.type === 'count' || e.type === 'go' || e.type === 'done'); if (mine.length) this.to(p.pid, { k: 'ev', e: mine.map((e) => { const o = { ...e }; for (const k of ['x', 'y', 'z', 'v']) if (typeof o[k] === 'number') o[k] = r2(o[k]); return o; }) }); }
      if (beat % 6 === 0) { const lv = q.drift ? DRIFT_LV.filter((c) => q.charge >= c).length : 0, h = JSON.stringify({ k: 'hud', phase: w.phase, count: w.phase === 'count' ? Math.max(0, Math.ceil(w.count)) : 0, place: q.place, lap: w.lap(q), laps: w.laps, item: q.item, itemN: q.itemN, rolling: q.rollT > 0, trail: !!q.trail, slide: q.drift, level: lv, down: q.down > 0, grab: Math.floor((q.down > 0 ? q.grab : q.reel) * 10) / 10, reel: q.lassoT > 0 && !q.down, chain: q.chain, kick: Math.floor(q.kick), fin: q.finT ? r2(q.finT) : 0, th: closing(w, i) }); if (h !== p.hud) { p.hud = h; this.to(p.pid, JSON.parse(h)); } }
      if (p.view && beat % 2 === 0) views.push(p);
    });
    if (views.length) { const d = w.save(); const now = performance.now(); for (const p of views) { if (!p.seq) continue; const b = encodeSnap(d, p.ack, this.raceNo), sent = now - p.directAt < 500 && p.link?.send(b); if (!sent || now - p.relayAt < 400) this.binTo(p, b); } }
  }
  finish() {
    const w = this.world; this.phase = 'results';
    this.results = w.order.map((q) => { const r = this.riders[q.i], points = POINTS[q.place - 1] || 0, total = this.cup ? points : (this.totals.get(r.id) || 0) + points; if (!this.cup) this.totals.set(r.id, total); return { id: r.id, kind: r.kind, place: q.place, name: r.name, look: r.look, time: q.estT, finished: !!q.finT, points, total }; });
    if (this.cup) this.cup.finish(this.results); this.cupWait();
    this.emit('results', this.results); this.emit('change'); for (const p of this.players) if (p.pid && p.connected) this.sendResults(p);
    this.sendLobby();
  }
  rowsFor(p) { return (this.results || []).map((r) => ({ ...r, you: r.id === p.id })); }
  sendRace(p) { const you = this.riders.findIndex((r) => r.id === p.id); if (you < 0) return; this.to(p.pid, { k: 'race', race: this.raceNo & 255, track: this.trackDef.id, laps: this.world.laps, riders: this.riders.map((r) => ({ name: r.name, look: r.look, kind: r.kind })), you, square: this.squareFor(p) }); }
  // How the big screen will be cut up, for the little map on each phone.
  squareMap() { const on = this.players.filter((p) => p.square != null).sort((a, b) => a.square - b.square); return { wide: (globalThis.innerWidth ?? 2) >= (globalThis.innerHeight ?? 1), who: on.map((p) => ({ pid: p.pid || p.id, name: p.name, look: p.look })) }; }
  squareFor(p) { const m = this.squareMap(), who = m.who.filter((w) => this.riders.some((r) => (r.pid || r.id) === w.pid)), k = who.findIndex((w) => w.pid === (p.pid || p.id)); return k < 0 ? null : { k, n: who.length, wide: m.wide, name: squareName(k, who.length, m.wide) }; }
  sendLobby() {
    if (!this.link?.up) return; const s = this.settings, players = this.players.map((p) => ({ pid: p.pid || p.id, name: p.name, look: p.look, ready: !!p.ready, on: !!p.connected })).concat((this.far?.others || []).map((p) => ({ pid: p.id, name: p.name, look: p.look, ready: p.ready, on: p.on })));
    for (const p of this.players) if (p.pid && p.connected) this.to(p.pid, { k: 'lobby', phase: this.phase, waiting: this.phase === 'race' && !this.riders.some((r) => r.id === p.id), you: { pid: p.pid, name: p.name, look: p.look, ready: !!p.ready, boss: !!p.boss }, players, squares: this.squareMap(), track: s.track, laps: s.laps, level: s.level, riders: s.riders, mode: s.mode, races: s.races, picks: s.picks.length, cup: this.cup ? { over: this.cup.over } : undefined, led: this.leads() ? undefined : this.far.leader });
  }
}
