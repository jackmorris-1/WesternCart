import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto'; import { Online } from './online.js';
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ', MAX_PLAYERS = 8, PLAYER_GRACE = 10 * 60e3, MAX_ROOMS = 200, MAX_SIDS = 400, MAX_JSON = 32e3;
const id = (n = 12) => randomBytes(n).toString('hex');
const cleanIP = (a = '') => a.replace(/^::ffff:/, '');
const isLoop = (a) => a === '::1' || a.startsWith('127.');
const isRoom = (s) => typeof s === 'string' && /^[A-Z]{4}$/.test(s), isKey = (s) => typeof s === 'string' && /^[0-9a-f]{24}$/.test(s);
export const viaTunnel = (req) => !!(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for']);

// Seats are signed with the room key rather than remembered, so phones get their own seat back even if this server restarts.
const sign = (key, pid, nonce) => createHmac('sha256', key).update(`${pid}-${nonce}`).digest('hex').slice(0, 24);
const seatToken = (key, pid, nonce) => `${pid}-${nonce}-${sign(key, pid, nonce)}`;
function readToken(key, t) {
  const m = typeof t === 'string' && /^([1-8])-([0-9a-f]{12})-([0-9a-f]{24})$/.exec(t); if (!m) return null;
  return timingSafeEqual(Buffer.from(m[3]), Buffer.from(sign(key, +m[1], m[2]))) ? { pid: +m[1], nonce: m[2] } : null;
}

// One interface over both transports: WebSocket, or server-sent events + POST for browsers that
// refuse secure WebSockets on a home-made certificate.
class Conn {
  constructor(req) {
    this.tunnelled = viaTunnel(req); const sock = cleanIP(req.socket.remoteAddress); this.ip = sock;
    this.who = isLoop(sock) && req.headers['cf-connecting-ip'] ? String(req.headers['cf-connecting-ip']) : sock; // for rate limits
    this.alive = this.heard = Date.now(); this.closed = false; this.budget = 300; this.budgetAt = Date.now();
  }
  allow() { const n = Date.now(); this.budget = Math.min(300, this.budget + (n - this.budgetAt) * 0.4); this.budgetAt = n; return this.budget >= 1 && (this.budget--, true); } // 400 messages a second, sustained
  send(o) { if (this.closed) return; let s; try { s = JSON.stringify(o); } catch { return; } if (!s) return; if (this.ws) { if (this.ws.readyState === 1) this.ws.send(s); } else this.push(s); }
  sendBin(buf, room = 48e3) { // realtime data: drop it rather than queue it when the link is behind
    if (this.closed) return; if (this.ws) { if (this.ws.readyState === 1 && this.ws.bufferedAmount < room) this.ws.send(buf, { binary: true }); } else if (this.res ? this.res.writableLength < room : false) this.push(JSON.stringify({ b: buf.toString('base64') }));
  }
  push(s) { if (this.res) this.res.write(`data: ${s}\n\n`); else if ((this.q ||= []).length < 200) this.q.push(s); }
  close() { if (this.closed) return; this.closed = true; this.ws?.close(); this.res?.end(); this.q = null; this.onclose?.(); }
}

export class Rooms {
  constructor({ lanIP, hostGrace = 60e3 }) { this.rooms = new Map(); this.sids = new Map(); this.lanIP = lanIP; this.hostGrace = hostGrace; this.misses = new Map(); this.online = new Online({ code: () => this.code(), taken: (c) => this.rooms.has(c) }); setInterval(() => this.sweep(), 5000).unref(); }

  sweep() {
    const now = Date.now(); this.misses.clear();
    for (const [sid, c] of this.sids) if (c.closed || now - c.alive > 12e3) { c.close(); this.sids.delete(sid); }
    this.online.sweep(now); for (const c of this.online.conns()) if (c.ws) { if (now - c.alive > 12e3) { c.ws.terminate(); c.close(); } else c.ws.ping(); }
    for (const r of [...this.rooms.values()]) {
      for (const c of [r.host, ...[...r.players.values()].map((p) => p.conn)]) if (c?.ws) { if (now - c.alive > 12e3) { c.ws.terminate(); c.close(); } else c.ws.ping(); }
      for (const [pid, p] of r.players) if (!p.conn && now - p.left > PLAYER_GRACE) r.players.delete(pid);
      if (!r.host && now - r.hostLeft > this.hostGrace) this.shut(r);
    }
  }
  shut(r) { this.rooms.delete(r.code); for (const p of r.players.values()) if (p.conn) { p.conn.onclose = null; p.conn.send({ t: 'closed' }); p.conn.close(); } r.players.clear(); }

  socket(ws, req) {
    const c = new Conn(req); c.ws = ws;
    ws.on('pong', () => { c.alive = Date.now(); });
    ws.on('message', (data, bin) => { c.alive = Date.now(); if (!c.allow()) return; if (bin) this.binary(c, data); else this.json(c, data); });
    ws.on('close', () => c.close()); ws.on('error', () => c.close());
  }
  json(c, text) { if (text.length > MAX_JSON) return; let m; try { m = JSON.parse(text); } catch { return; } this.safely(c, m); }
  safely(c, m) { try { if (c.closed) return; this.message(c, m); } catch (e) { console.warn('  ignored a bad message:', e.message); } } // nothing a phone sends may stop the server

  http(req, res, p) {
    const u = new URL(req.url, 'http://x'), done = (o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
    if (p === '/api/open' && req.method === 'POST') { if (this.sids.size >= MAX_SIDS) return done({ busy: true }, 503); const c = new Conn(req), sid = id(); this.sids.set(sid, c); return done({ sid }); }
    const c = this.sids.get(u.searchParams.get('sid')); if (!c || c.closed) return done({ gone: true }, 410);
    c.alive = Date.now();
    if (p === '/api/stream' && req.method === 'GET') {
      const old = c.res; res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); res.write(':ok\n\n'); c.res = res; old?.end(); for (const s of c.q || []) res.write(`data: ${s}\n\n`); c.q = null;
      const beat = setInterval(() => { c.alive = Date.now(); res.write(':\n\n'); }, 4000); res.on('close', () => { clearInterval(beat); if (c.res === res) { c.res = null; c.close(); } }); return;
    }
    if (p === '/api/send' && req.method === 'POST') {
      const parts = []; let size = 0; req.on('data', (d) => { size += d.length; if (size > 128e3) req.destroy(); else parts.push(d); });
      req.on('end', () => { let list; try { list = JSON.parse(Buffer.concat(parts)); } catch { return done({}, 400); } if (Array.isArray(list)) for (const m of list.slice(0, 200)) { if (!c.allow()) break; if (m && typeof m.b === 'string') this.binary(c, Buffer.from(m.b, 'base64')); else this.safely(c, m); } done({}); }); return;
    }
    done({}, 404);
  }

  code() { for (;;) { let s = ''; for (const b of randomBytes(4)) s += LETTERS[b % LETTERS.length]; if (!this.rooms.has(s) && !this.online.has(s)) return s; } }

  message(c, m) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) return; c.heard = Date.now();
    if (m.t === 'ping') return c.send({ t: 'pong', at: typeof m.at === 'number' ? m.at : 0 });
    if (c.far) return c.far.message(c, m); if (m.t === 'ride' && !c.room) return this.ride(c, m);
    if (!c.room) { if (m.t === 'host') return this.host(c, m); if (m.t === 'join') return this.join(c, m); return; }
    const r = c.room;
    if (c === r.host) {
      if (m.t === 'close') return this.shut(r);
      if (m.t === 'sig') return this.signal(c, r.players.get(m.to)?.conn, m, 0);
      if (m.t === 'kick') { const p = r.players.get(m.to); if (p) { r.players.delete(m.to); if (p.conn) { p.conn.onclose = null; p.conn.send({ t: 'kicked', why: m.why }); p.conn.close(); } } return; }
      if (m.m === undefined) return; if (m.to === 'all') { for (const p of r.players.values()) p.conn?.send(m.m); } else r.players.get(m.to)?.conn?.send(m.m);
    } else if (c.pid && r.players.get(c.pid)?.conn === c) {
      if (m.t === 'sig') return this.signal(c, r.host, m, c.pid);
      if (typeof m.k === 'string') r.host?.send({ t: 'from', pid: c.pid, m });
    }
  }

  // Phones hide their address behind a random ".local" name, which many Wi-Fi routers fail to resolve.
  // We can see the real LAN address, so pass along a second candidate that uses it.
  signal(from, to, m, pid) {
    if (!to || !m.data || typeof m.data !== 'object') return; to.send({ t: 'sig', pid, data: m.data });
    const cand = m.data.cand?.candidate; if (typeof cand !== 'string' || cand.length > 1000 || !/ [0-9a-f-]+\.local /i.test(cand) || from.tunnelled) return;
    const ip = isLoop(from.ip) ? this.lanIP() : from.ip; if (!ip || ip.includes(':')) return;
    for (const a of isLoop(from.ip) && isLoop(to.ip) ? ['127.0.0.1', ip] : [ip]) to.send({ t: 'sig', pid, data: { ...m.data, cand: { ...m.data.cand, candidate: cand.replace(/ [0-9a-f-]+\.local /i, ` ${a} `) } } });
  }

  binary(c, buf) {
    if (c.far) { if (!c.closed && buf.length < 80) c.far.binary(c, buf); return; }
    const r = c.room; if (!r || c.closed || !buf.length) return;
    if (c === r.host) r.players.get(buf[0])?.conn?.sendBin(buf.subarray(1));
    else if (c.pid && r.host && buf.length < 64 && r.players.get(c.pid)?.conn === c) r.host.sendBin(Buffer.concat([Buffer.from([c.pid]), buf]));
  }

  host(c, m, waited) {
    const known = isRoom(m.code) && isKey(m.key); let r = known && this.rooms.get(m.code);
    if (r && r.key !== m.key) r = null;
    if (r?.host && m.resume) { // a refreshed page takes its room back; a duplicated tab must not steal it from the original
      if (!waited) { setTimeout(() => { if (!c.closed && !c.room) this.host(c, m, true); }, 500); return; }
      r = null;
    } else if (r?.host) { const old = r.host; old.onclose = null; old.send({ t: 'replaced' }); old.close(); }
    if (!r) {
      if (this.rooms.size >= MAX_ROOMS) return c.send({ t: 'error', why: 'busy' });
      const reuse = known && !this.rooms.has(m.code) && !this.online.has(m.code); // server restarted: rebuild the same room, seats and all
      r = { code: reuse ? m.code : this.code(), key: reuse ? m.key : id(), players: new Map() }; this.rooms.set(r.code, r);
      if (reuse && Array.isArray(m.seats)) for (const s of m.seats.slice(0, MAX_PLAYERS)) if (s && Number.isInteger(s.pid) && s.pid >= 1 && s.pid <= MAX_PLAYERS && /^[0-9a-f]{12}$/.test(s.seat)) r.players.set(s.pid, { nonce: s.seat, conn: null, left: Date.now() });
    }
    r.host = c; c.room = r; c.onclose = () => { if (r.host === c) { r.host = null; r.hostLeft = Date.now(); for (const p of r.players.values()) p.conn?.send({ t: 'host-away' }); } };
    c.send({ t: 'hosted', code: r.code, key: r.key });
    for (const [pid, p] of r.players) if (p.conn) { c.send({ t: 'join', pid, seat: p.nonce, hello: { ...p.hello, keep: false } }); p.conn.send({ t: 'host-back' }); }
  }

  ride(c, m) {
    const n = this.misses.get(c.who) || 0; if (n > 40) return c.send({ t: 'error', why: 'slow' }); if (this.online.ride(c, m)) return;
    if (c.far || c.closed) return; this.misses.set(c.who, n + 1); c.send({ t: 'error', why: this.rooms.has(String(m.code).toUpperCase()) ? 'phones' : 'nocode' });
  }
  join(c, m) {
    const code = typeof m.code === 'string' ? m.code.toUpperCase() : '', r = isRoom(code) ? this.rooms.get(code) : null, n = this.misses.get(c.who) || 0;
    if (n > 40) return c.send({ t: 'error', why: 'slow' });
    if (!r) { this.misses.set(c.who, n + 1); return c.send({ t: 'error', why: this.online.has(code) ? 'screens' : 'nocode' }); }
    const tok = readToken(r.key, m.token); let pid = null, p = null;
    if (tok) {
      const q = r.players.get(tok.pid), busy = q?.conn && Date.now() - q.conn.heard < 5000; // a frozen or lost tab stops talking
      if (!q) { pid = tok.pid; p = { nonce: tok.nonce }; } else if (q.nonce === tok.nonce && !(m.soft && busy)) { pid = tok.pid; p = q; }
    }
    if (!p) {
      for (let k = 1; k <= MAX_PLAYERS && !pid; k++) if (!r.players.has(k)) pid = k;
      if (!pid) { const idle = [...r.players].filter(([, q]) => !q.conn).sort((a, b) => a[1].left - b[1].left)[0]; if (idle) pid = idle[0]; }
      if (!pid) return c.send({ t: 'error', why: 'full' });
      p = { nonce: id(6) };
    }
    r.players.set(pid, p); const old = p.conn; p.conn = c; c.room = r; c.pid = pid;
    p.hello = { name: typeof m.name === 'string' ? m.name.slice(0, 40) : '', look: Number.isInteger(m.look) || (typeof m.look === 'string' && /^c[\w-]{1,180}$/.test(m.look)) ? m.look : undefined, view: m.view === true, keep: m.keep === true };
    if (old && old !== c) { old.onclose = null; old.send({ t: 'replaced' }); old.close(); }
    c.onclose = () => { if (p.conn === c) { p.conn = null; p.left = Date.now(); r.host?.send({ t: 'leave', pid, seat: p.nonce }); } };
    c.send({ t: 'joined', pid, token: seatToken(r.key, pid, p.nonce), code: r.code, host: !!r.host }); r.host?.send({ t: 'join', pid, seat: p.nonce, hello: p.hello });
  }
}
