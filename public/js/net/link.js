// Connection to the server: WebSocket first, plain HTTP streaming if that is refused. Reconnects by itself,
// including when the network dies silently (phone locked, Wi-Fi switched), which sockets don't report for minutes.
const PING = 2000, DEAD = 5000;
const now = () => performance.now();
export class Link {
  constructor({ onOpen, onMsg, onBin, onDown }) {
    Object.assign(this, { onOpen, onMsg, onBin, onDown }); this.host = location.host; this.up = false; this.tries = 0; this.wsFails = 0; this.wsWorks = false; this.dead = false; this.gen = 0; this.heard = 0;
    this.wake = () => this.check(true); this.wakeOn = [['online', globalThis], ['pageshow', globalThis], ['focus', globalThis], ['visibilitychange', globalThis.document]];
    for (const [t, o] of this.wakeOn) o?.addEventListener?.(t, this.wake);
    this.lastBeat = now(); this.beater = setInterval(() => this.check(), 1000); this.connect();
  }
  got() { this.heard = now(); this.asked = 0; }
  check(woke) {
    if (this.dead) return; const t = now(), slept = t - this.lastBeat > 3000; this.lastBeat = t;
    if (!this.up) { if (woke && globalThis.document?.visibilityState !== 'hidden' && this.timer) { clearTimeout(this.timer); this.timer = null; this.tries = 0; this.connect(); } return; }
    if (slept) this.asked = 0; // timers were frozen; that silence says nothing about the network
    if (this.asked && t - this.asked > (this.urgent ? 1500 : DEAD)) return this.drop();
    if (!this.asked && (woke || slept || t - this.heard > PING)) { this.asked = t; this.urgent = woke || slept; this.send({ t: 'ping', at: Math.round(t) }); if (this.urgent) setTimeout(() => this.check(), 1600); }
    else if (t - (this.told || 0) > PING) { this.told = t; this.send({ t: 'ping', at: Math.round(t) }); } // also tells the server this page is awake
  }
  drop() { const gen = this.gen; try { this.ws?.close(); } catch {} this.es?.close(); this.retry(gen, true); }
  connect() {
    if (this.dead) return; this.timer = null; const gen = ++this.gen; this.asked = 0;
    if (!this.wsWorks && this.wsFails >= 2 && this.wsFails % 4 !== 0) return this.connectHTTP(gen);
    let ws; try { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${this.host}/ws`); } catch { this.wsFails++; return this.retry(gen); }
    ws.binaryType = 'arraybuffer'; this.ws = ws; this.es = null; const slow = setTimeout(() => { if (ws.readyState === 0) { ws.onclose = null; try { ws.close(); } catch {} this.wsFails++; this.retry(gen); } }, 3500);
    ws.onopen = () => { clearTimeout(slow); if (gen !== this.gen) return ws.close(); this.wsFails = 0; this.wsWorks = true; this.mode = 'ws'; this.opened(); };
    ws.onmessage = (e) => { if (gen === this.gen) { this.got(); if (typeof e.data === 'string') this.text(e.data); else this.onBin(new Uint8Array(e.data)); } };
    ws.onerror = () => {}; ws.onclose = () => { clearTimeout(slow); if (gen !== this.gen) return; if (!this.up) this.wsFails++; this.retry(gen); };
  }
  text(s) { let m; try { m = JSON.parse(s); } catch { return; } if (!m || typeof m !== 'object' || m.t === 'pong') return; if (typeof m.b === 'string') this.onBin(Uint8Array.from(atob(m.b), (c) => c.charCodeAt(0))); else try { this.onMsg(m); } catch (e) { console.error(e); } }
  async connectHTTP(gen) {
    try {
      const { sid } = await (await fetch('/api/open', { method: 'POST', signal: AbortSignal.timeout(4000) })).json(); if (gen !== this.gen) return; if (!sid) throw 0;
      const es = new EventSource(`/api/stream?sid=${sid}`), fail = () => { clearTimeout(slow); es.close(); if (gen === this.gen) { this.wsFails++; this.retry(gen); } }, slow = setTimeout(fail, 4000);
      this.es = es; this.ws = null; this.sid = sid; this.q = []; this.busy = false;
      es.onopen = () => { clearTimeout(slow); if (gen === this.gen) { this.mode = 'http'; this.opened(); } else es.close(); };
      es.onmessage = (e) => { if (gen === this.gen) { this.got(); this.text(e.data); } }; es.onerror = fail;
    } catch { if (gen === this.gen) { this.wsFails++; this.retry(gen); } }
  }
  opened() { this.up = true; this.tries = 0; this.got(); this.onOpen(); }
  retry(gen, fast) { if (gen !== this.gen || this.dead) return; const was = this.up; this.up = false; this.gen++; if (was) this.onDown?.(); clearTimeout(this.timer); this.timer = setTimeout(() => this.connect(), fast ? 0 : Math.min(3000, 250 * 2 ** this.tries++)); }
  send(o) { if (!this.up) return; if (this.mode === 'ws') { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); } else { this.q.push(o); this.flush(); } }
  sendBin(u8) { if (!this.up) return; if (this.mode === 'ws') { if (this.ws.readyState === 1 && this.ws.bufferedAmount < 4096) this.ws.send(u8); } else { this.q = this.q.filter((m) => !m.b); this.post(u8); } }
  sendBinBig(u8) { if (!this.up) return; if (this.mode === 'ws') { if (this.ws.readyState === 1 && this.ws.bufferedAmount < 64e3) this.ws.send(u8); } else if (this.q.length < 60) this.post(u8); }
  post(u8) { let s = ''; for (const c of u8) s += String.fromCharCode(c); this.q.push({ b: btoa(s) }); this.flush(); }
  async flush() {
    if (this.busy || !this.q.length) return; this.busy = true; const gen = this.gen, batch = this.q, sid = this.sid; this.q = []; let r = null;
    try { r = await fetch(`/api/send?sid=${sid}`, { method: 'POST', body: JSON.stringify(batch), signal: AbortSignal.timeout(5000) }); } catch {}
    if (gen !== this.gen) return; this.busy = false;
    if (r?.status === 410) return this.drop(); if (!r) { this.q = [...batch.filter((m) => !m.b), ...this.q].slice(-100); return void setTimeout(() => { if (gen === this.gen) this.flush(); }, 200); } // never lose a button like "start"
    if (this.q.length) this.flush();
  }
  stop() { this.dead = true; this.up = false; this.gen++; clearTimeout(this.timer); clearInterval(this.beater); for (const [t, o] of this.wakeOn) o?.removeEventListener?.(t, this.wake); try { this.ws?.close(); } catch {} this.es?.close(); }
}

// Direct phone-to-laptop channel. Unordered and never retransmitted: a late steering packet is worthless.
// `id` ties both ends to the same attempt, so leftovers from an earlier attempt can't break a new one.
export class Direct {
  constructor({ caller, signal, onBin, onState, stun, id }) {
    this.id = id; this.signal = (d) => signal({ id, ...d }); this.onState = onState; this.ready = false; this.pend = []; this.closed = false;
    const pc = this.pc = new RTCPeerConnection({ iceServers: stun ? [{ urls: 'stun:stun.l.google.com:19302' }] : [] });
    pc.onicecandidate = (e) => { if (e.candidate) this.signal({ cand: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) this.set(false); else if (pc.connectionState === 'connected' && this.dc?.readyState === 'open') this.set(true); if (pc.connectionState === 'failed') this.onFail?.(); };
    const wire = (dc) => { this.dc = dc; dc.binaryType = 'arraybuffer'; dc.onopen = () => this.set(true); dc.onclose = () => this.set(false); dc.onmessage = (e) => { if (!this.closed && e.data instanceof ArrayBuffer) onBin(new Uint8Array(e.data)); }; };
    if (caller) { wire(pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 })); pc.createOffer().then((o) => pc.setLocalDescription(o)).then(() => this.signal({ desc: pc.localDescription.toJSON() })).catch(() => {}); } else pc.ondatachannel = (e) => wire(e.channel);
  }
  set(v) { if (this.closed) v = false; if (v !== this.ready) { this.ready = v; this.onState?.(v); } }
  async recv(d) {
    try {
      if (!d || this.closed || (d.id !== undefined && d.id !== this.id)) return;
      if (d.desc) { await this.pc.setRemoteDescription(d.desc); if (d.desc.type === 'offer') { await this.pc.setLocalDescription(await this.pc.createAnswer()); this.signal({ desc: this.pc.localDescription.toJSON() }); } const q = this.pend || []; this.pend = null; for (const c of q) this.pc.addIceCandidate(c).catch(() => {}); }
      else if (d.cand) { if (this.pend) { if (this.pend.length < 60) this.pend.push(d.cand); } else await this.pc.addIceCandidate(d.cand); }
    } catch (e) { console.debug('ice', e.message); }
  }
  send(u8) { if (!this.ready || this.dc.readyState !== 'open' || this.dc.bufferedAmount > 32e3) return false; try { this.dc.send(u8); return true; } catch { return false; } }
  close() { if (this.closed) return; this.set(false); this.closed = true; this.pc.onconnectionstatechange = this.pc.onicecandidate = this.pc.ondatachannel = null; if (this.dc) this.dc.onopen = this.dc.onclose = this.dc.onmessage = null; this.pc.close(); }
}
