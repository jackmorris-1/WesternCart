// Runs on each phone (or second laptop). Sends steering 60 times a second and, when the race is shown
// on this device, predicts it locally so the horse answers instantly whatever the network is doing.
import { World, DT } from '../shared/world.js'; import { trackById } from '../shared/tracks.js'; import { Poses } from '../shared/poses.js';
import { P_PONG, P_SNAP, encodeInput, decodeSnap } from '../shared/protocol.js'; import { Link, Direct } from '../net/link.js';

export class Client {
  constructor({ code, name, look, token, view = false, seat }) {
    this.handlers = {}; this.code = code; this.name = name; this.look = look; this.view = view; this.key = `ddd-seat-${code}${seat ?? new URLSearchParams(location.search || '').get('seat') ?? ''}`;
    // This tab's own seat always wins. A seat remembered from an earlier tab is only reclaimed if nobody is sitting in it.
    this.token = token; try { if (!this.token) this.token = sessionStorage.getItem(this.key); if (!this.token) { this.token = localStorage.getItem(this.key); this.soft = !!this.token; } } catch {}
    this.seq = 0; this.beats = 0; this.use = 0; this.back = false; this.rtt = 0; this.direct = false; this.world = null; this.pend = []; this.events = []; this.acc = 0; this.state = 'connecting'; this.lastFrame = 0; this.seated = false; this.hostAway = false; this.over = false; this.directHeard = 0; this.strays = []; this.born = performance.now(); this.lastUp = this.born;
    const self = this, v = { steer: 0, drift: false, brake: false, held: false, go: false, assist: false };
    this.input = { get steer() { return v.steer; }, set steer(x) { v.steer = Math.max(-1, Math.min(1, x || 0)); }, get assist() { return v.assist; }, set assist(x) { v.assist = x; } };
    for (const k of ['drift', 'brake', 'held', 'go']) Object.defineProperty(this.input, k, { get: () => v[k], set: (x) => { x = !!x; if (x !== v[k]) { v[k] = x; self.now(); } } });
    this.link = new Link({ onOpen: () => this.join(), onDown: () => { this.seated = false; this.lastUp = performance.now(); this.review(); }, onMsg: (m) => this.message(m), onBin: (b) => this.bin(b, false) });
    this.timer = setInterval(() => this.beat(), 16);
  }
  on(t, f) { (this.handlers[t] ||= []).push(f); return this; }
  emit(t, d) { for (const f of this.handlers[t] || []) f(d); }
  status(state, why) { if (state === this.state && !why) return; this.state = state; this.emit('status', { state, why }); }
  join() { this.link.send({ t: 'join', code: this.code, token: this.token, soft: this.soft, name: this.name, look: this.look, view: this.view, keep: this.alive() }); }
  alive() { return !!this.peer?.ready && performance.now() - this.directHeard < 1000; } // the direct link is carrying the race by itself
  // One place decides what the player is told. A hiccup in the server link is not worth mentioning while the direct link still works.
  review() { if (this.over || this.state === 'connecting' && !this.pid) return; const ok = this.alive(); this.status(this.seated ? (this.hostAway && !ok ? 'host-away' : 'joined') : ok ? 'joined' : this.hostAway ? 'host-away' : 'reconnecting'); }
  end(state, why) { this.over = true; this.peer?.close(); this.peer = null; this.direct = false; this.link.stop(); clearInterval(this.timer); clearTimeout(this.again); this.status(state, why); }
  send(m) { this.link.send(m); }
  setView(on) { this.view = !!on; this.send({ k: 'view', v: this.view }); if (this.raceInfo && on && !this.world) this.makeWorld(); }
  press(back = false) { this.back = !!back; this.use = (this.use + 1) & 255; this.now(); } // `back` stays put until the next press, so a lost packet can't turn a throw around
  jab(side) { this.jabs = ((((this.jabs || 0) >> 1) + 1) << 1 | (side > 0 ? 1 : 0)) & 255; this.now(); } // a counter whose lowest bit says which side

  close() { this.over = true; clearInterval(this.timer); clearTimeout(this.again); this.peer?.close(); this.peer = null; this.link.stop(); }

  message(m) {
    if (this.over) return;
    if (m.t === 'joined') { this.token = m.token; this.soft = false; this.pid = m.pid; try { localStorage.setItem(this.key, m.token); sessionStorage.setItem(this.key, m.token); } catch {} this.seated = true; this.hostAway = !m.host; this.state = this.state === 'connecting' ? '' : this.state; this.review(); }
    else if (m.t === 'error') {
      // A seat we already hold doesn't vanish because the laptop or server is still restarting. Keep knocking for a while.
      const patience = this.pid ? 90e3 : this.token ? 6e3 : 0, t = performance.now();
      if ((m.why === 'nocode' || m.why === 'slow') && t - (this.pid ? this.lastUp : this.born) < patience) { this.hostAway = true; this.review(); clearTimeout(this.again); this.again = setTimeout(() => this.join(), m.why === 'slow' ? 5000 : 1200); } else this.end('error', m.why);
    }
    else if (m.t === 'closed' || m.t === 'replaced') this.end(m.t); else if (m.t === 'kicked') this.end(m.why === 'closed' ? 'closed' : m.why ? 'error' : 'kicked', m.why);
    else if (m.t === 'host-away') { this.hostAway = true; this.review(); } else if (m.t === 'host-back') { this.hostAway = false; this.synced = false; this.off = null; this.offs = []; this.review(); }
    else if (m.t === 'sig') this.sig(m.data);
    else if (m.k === 'lobby') { this.lobby = m; if (m.phase === 'lobby') { this.raceInfo = null; this.world = null; } this.emit('lobby', m); }
    else if (m.k === 'race') { const was = this.raceInfo; if (was && was.race === m.race && was.track === m.track && was.you === m.you && was.riders.length === m.riders.length) return; this.raceInfo = m; this.world = null; if (this.view) this.makeWorld(); this.emit('race', m); }
    else if (m.k === 'hud') { this.hud = m; this.emit('hud', m); } else if (m.k === 'results') this.emit('results', m); else if (m.k === 'pic') this.emit('pic', m);
    else if (m.k === 'ev') { const you = this.raceInfo?.you; if (!Array.isArray(m.e)) return; if (this.view) { this.events.push(...m.e); if (this.events.length > 200) this.events.splice(0, this.events.length - 200); } for (const e of m.e) if (e.i === you || e.i === -1 || e.j === you || e.to === you || e.by === you) this.emit('fx', e); }
  }
  sig(d) {
    if (!d || typeof RTCPeerConnection === 'undefined') return;
    if (d.desc?.type === 'offer') {
      this.peer?.close(); this.direct = false;
      const peer = this.peer = new Direct({ caller: false, id: d.id, stun: location.protocol === 'https:' && !/^[\d.]+$|localhost/.test(location.hostname), signal: (data) => this.link.send({ t: 'sig', data }), onBin: (b) => { if (this.peer === peer) this.bin(b, true); }, onState: (v) => { if (this.peer === peer) { this.direct = v; if (v) this.directHeard = performance.now(); this.emit('net', { direct: v }); this.review(); } } });
      peer.recv(d); for (const s of this.strays) if (s.id === d.id) peer.recv(s); this.strays = [];
    } else if (this.peer && (d.id === undefined || d.id === this.peer.id)) this.peer.recv(d); else { this.strays.push(d); if (this.strays.length > 40) this.strays.shift(); } // candidates can outrun their offer
  }
  makeWorld() { const r = this.raceInfo; this.world = new World(trackById(r.track), r.riders.map((x) => ({ bot: x.kind === 'bot' })), { laps: r.laps, predict: true }); this.poses = new Poses(r.riders.length); this.poses.capture(this.world); this.pend = []; this.synced = false; this.off = null; this.offs = []; this.events = []; this.acc = 0; }

  bin(b, direct) {
    if (this.over) return; if (direct) this.directHeard = performance.now();
    if (b[0] === P_PONG && b.length >= 5) { const at = new DataView(b.buffer, b.byteOffset).getUint32(1), rtt = (performance.now() >>> 0) - at; if (rtt >= 0 && rtt < 5000) this.rtt = this.rtt ? this.rtt * 0.8 + rtt * 0.2 : rtt; }
    else if (b[0] === P_SNAP && this.world && this.raceInfo) {
      const s = decodeSnap(b), tick = s.data[0]; if (s.race !== (this.raceInfo.race & 255) || !s.ack) return;
      if (this.synced && tick <= this.lastTick && this.lastTick - tick < 60) return; // late or duplicate. A big step back means the laptop reloaded.
      this.lastTick = tick; this.world.load(s.data);
      // How far ahead of the laptop to run. Wi-Fi jitter makes each single measurement jump by several ticks, which would
      // yank the horse back and forth, so follow the median and only move a tick at a time.
      const o = tick - s.ack; this.offs.push(o); if (this.offs.length > 25) this.offs.shift(); const mid = [...this.offs].sort((x, y) => x - y)[this.offs.length >> 1];
      if (this.off === null || Math.abs(mid - this.off) > 20) { this.off = mid; this.offT = tick; } else if (Math.abs(mid - this.off) >= 2 && tick - this.offT >= 12) { this.off += Math.sign(mid - this.off); this.offT = tick; }
      const steps = Math.max(0, Math.min(40, this.seq + this.off - tick)), you = this.raceInfo.you, inp = [], from = this.pend.length - steps;
      for (let k = 0; k < steps; k++) { inp[you] = this.pend[Math.max(0, from + k)]; this.world.step(inp); }
      if (!this.synced) { this.synced = true; this.poses.fresh = true; this.poses.capture(this.world); } else this.poses.corrected(this.world);
    }
  }
  packet() { const i = this.input; return encodeInput({ steer: i.steer, drift: i.drift, brake: i.brake, held: i.held, go: i.go, assist: i.assist, use: this.use, back: this.back, jab: this.jabs || 0, seq: this.seq, at: performance.now(), rtt: Math.round(this.rtt) }); }
  out() { const b = this.packet(), sent = this.peer?.send(b); if (!sent || performance.now() - this.directHeard > 350) this.link.sendBin(b); } // if the direct link goes quiet, cover it with the relay at once
  now() { if (this.over || this.predicting()) return; this.seq++; this.out(); } // buttons leave immediately, not on the next beat
  predicting() { return !!(this.world && this.view && performance.now() - this.lastFrame < 250); }
  beat() { if (this.over) return; if (++this.beats % 16 === 0) this.review(); if ((!this.seated && !this.peer?.ready) || this.predicting()) return; this.seq++; if (this.world) { this.pend.length = 0; this.synced = false; this.off = null; this.offs = []; } this.out(); }
  frame(dt) {
    if (!this.world) return null; this.lastFrame = performance.now(); this.acc = Math.min(this.acc + dt, 0.1); const you = this.raceInfo.you, inp = [];
    while (this.acc >= DT) { this.acc -= DT; const i = this.input, p = { seq: ++this.seq, steer: i.steer, drift: i.drift, brake: i.brake, held: i.held, go: i.go, assist: i.assist, use: this.use, back: this.back, jab: this.jabs || 0 }; this.pend.push(p); if (this.synced) { inp[you] = p; this.world.step(inp); this.poses.capture(this.world); } this.out(); }
    if (this.pend.length > 120) this.pend.splice(0, 60);
    const events = this.events; this.events = []; return { poses: this.poses.at(this.acc / DT, dt), events };
  }
}
