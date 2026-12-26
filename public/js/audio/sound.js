// The game's ears. Everything heard is synthesised, nothing is a recording. Heavy work happens in a worker
// (engine.js); this file mixes the finished pieces: music with the race, hooves with speed, places with their map.
//   unlock()                     call from a tap or key press
//   songs                        [{ id, name, blurb }] to choose from; ids match the map ids
//   music(mode, songId?)         mode 'menu' | 'race' | 'final' | 'results' | null. Without songId a race uses the map's own song
//   setMap(mapId)                which map we are on: picks the default song and the background ambience
//   preview(songId | null)       a taste of a song, then back to what was playing
//   event(e, gain) frame({...})  game events, and once per rendered frame the riders and hazards
//   ui(kind)                     menu sounds
// Pass { ctx } (an OfflineAudioContext) to render in tests; set t0 to the time being rendered.
import { ITEMS } from '../shared/items.js';
import { clamp } from './dsp.js';
import { SONGS } from './songs.js';
import { BANK, PLACES, variants } from './bank.js';
import { Player } from './player.js';

const rnd = Math.random;
const LIST = Object.values(SONGS).filter((s) => !s.hidden).map(({ id, name, blurb }) => ({ id, name, blurb }));
// How loud each effect sits. Everything in the bank is at full scale first.
const VOL = {
  dirt: 0.3, dirt2: 0.3, wood: 0.32, scrub: 0.3, mud: 0.3, water: 0.32, rock: 0.24, snow: 0.3, grass: 0.28, sand: 0.28, ice: 0.22, breath: 0.09, stumble: 0.6, hop: 0.2, jump: 0.34, land: 0.55, whoosh: 0.44, gust: 0.24, bump: 0.45, clash: 0.36, barrel: 0.5, crate: 0.45, bell: 0.42, cross: 0.32, ding: 0.32, tick: 0.2, blip: 0.24, spark: 0.26, ping: 0.4, crunch: 0.4, poof: 0.3,
  whip: 0.55, lasso: 0.42, rattle: 0.36, fuse: 0.26, boom: 0.85, tornado: 0.5, sheriff: 0.36, whistle: 0.42, chuff: 0.4, crash: 0.6, neigh: 0.4, whinny: 0.38, snort: 0.3, moo: 0.42, crowd: 0.36, tom: 0.5, shot: 0.62, shotgun: 0.8, cock: 0.34, ricochet: 0.26, bottle: 0.4, gulp: 0.34, grunt: 0.34, hyah: 0.36, yell: 0.36, fall: 0.6, splash: 0.5, squelch: 0.46, crump: 0.42, planks: 0.42, zap: 0.75, rumble: 0.6,
};
const STING = { win: 0.62, place: 0.55, lose: 0.5, lap: 0.34, lastlap: 0.46, secret: 0.5, item: 0.26, trick: 0.3, join: 0.36, ready: 0.36, back: 0.3, nope: 0.34 };
const SURFACE = ['dirt', 'mud', 'water', 'rock', 'wood', 'snow', 'grass', 'sand', 'ice'], GROUND = new Set([...SURFACE, 'scrub']); // track.surf numbers in order
const FREQ = [[0, 0.6], [1, 0.75], [3.5, 1.4], [8, 1.75], [16, 2.25], [36, 2.95], [56, 3.35]], strides = (v) => { let i = 0; while (i < FREQ.length - 2 && FREQ[i + 1][0] < v) i++; const [a, b] = [FREQ[i], FREQ[i + 1]], k = clamp((v - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * k * k * (3 - 2 * k); }; // same strides as render/gait.js
const GAITS = { walk: [[0.25, 0.25, 0.25, 0.25], [0.6, 0.7, 0.62, 0.72]], trot: [[0.04, 0.46, 0.04, 0.46], [0.7, 0.8, 0.66, 0.76]], gallop: [[0.13, 0.15, 0.18, 0.54], [0.66, 0.8, 0.74, 1]] };
const MAX_VOICES = 44, HOOF_RIDERS = 3, MUSIC = 0.66;

export class Sound {
  constructor({ ctx, lite } = {}) {
    this.ctx = null; this.lite = lite ?? (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches); this.buffers = new Map(); this.wanted = new Set(); this.voices = []; this._muted = false; this.riders = []; this.held = {}; this.take = {}; this.lastFrame = -1;
    this.songs = LIST; this.map = null; this.want = null; this.raceSong = null; if (ctx) this.build(ctx, true); else { try { this._muted = localStorage.getItem('ddd-muted') === '1'; } catch {} }
  }
  now() { return this.t0 ?? this.ctx.currentTime; }
  get asleep() { return this.ctx.state === 'suspended' && this.t0 === undefined; }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { this.build(new AC({ latencyHint: 'interactive' })); } catch (e) { console.warn('No sound', e); this.ctx = null; return; }
      const wake = () => { if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {}); };
      document.addEventListener('visibilitychange', wake); for (const e of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(e, wake, { passive: true });
      this.timer = setInterval(() => this.tick(), 60); this.warm();
      if (this.map) this.setMap(this.map); if (this.want) { const [m, s] = this.want; this.want = null; this.music(m, s); }
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  // Order the effects from the workshop, most likely first.
  warm() { const first = ['tick', 'bell', 'dirt', 'dirt2', 'whoosh', 'hop', 'grind', 'whip', 'crate', 'jump', 'land']; for (const n of ['join', 'ready', 'back', 'item']) this.askSting(n); for (const n of new Set([...first, ...Object.keys(BANK).filter((n) => VOL[n])])) for (let k = 0; k < variants(n); k++) this.request(k ? `${n}~${k}` : n); }
  build(ctx, sync = false) {
    this.ctx = ctx; this.sync = sync; const sr = ctx.sampleRate, g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    // limiter -> gentle ceiling, so eight riders and a dynamite blast never clip
    const ceil = ctx.createWaveShaper(), c = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25)); } ceil.curve = c;
    const pre = g(0.5, ceil), lim = ctx.createDynamicsCompressor(); lim.threshold.value = -11; lim.knee.value = 8; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.16; lim.connect(pre); this.out = g(1, ctx.destination); ceil.connect(this.out);
    this.master = g(this._muted ? 0 : 0.8, lim); this.sfx = g(1, this.master); this.place = g(0, this.master);
    // music -> muffler (hits, going under) -> ducking (explosions, fanfares) -> master
    this.duck = g(1, this.master); this.muff = ctx.createBiquadFilter(); this.muff.type = 'lowpass'; this.muff.frequency.value = 20000; this.muff.Q.value = 0.8; this.muff.connect(this.duck); this.musicBus = g(MUSIC, this.muff);
    this.verbIn = g(1); const len = Math.floor(sr * 1.6), ir = ctx.createBuffer(2, len, sr); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / sr, k = 0.75 * Math.exp(-t * 1.9) + 0.06; lp += (rnd() * 2 - 1 - lp) * k; d[i] = lp * Math.exp(-t * 4) * (t < 0.012 ? 0 : 1); } }
    const verb = ctx.createConvolver(); verb.buffer = ir; this.verbIn.connect(verb); verb.connect(g(0.5, this.master)); this.sfxVerb = g(0.16, this.verbIn); this.sfx.connect(this.sfxVerb);
    this.pans = Array.from({ length: 8 }, (_, i) => { const p = ctx.createStereoPanner(); p.pan.value = [0, -0.35, 0.35, -0.6, 0.6, -0.2, 0.2, 0.5][i]; p.connect(this.sfx); return p; });
    this.wire(sr); this.player = new Player({ ctx, ask: (q) => this.ask(q), out: this.musicBus, now: () => this.now(), lite: this.lite });
  }

  // ---------- the workshop ----------
  wire(sr) { // a worker if we can have one, small slices of the page's own time if not
    const local = () => import('./engine.js').then(({ Engine }) => { const e = new Engine(sr), go = () => { const r = e.step(); if (r) this.answer(r); if (e.jobs.length) setTimeout(go, 12); else e.on = false; }; this.send = (q) => { e.push(q); if (!e.on) { e.on = true; setTimeout(go, 4); } }; const w = this.waiting; this.waiting = null; w?.forEach(this.send); });
    this.waiting = []; this.send = (q) => this.waiting.push(q);
    if (this.sync) return; // tests hand over an Engine with useEngine()
    try { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); this.worker = w; let up = false; w.onmessage = ({ data: m }) => { if (!up) { up = true; this.send = (q) => w.postMessage(q); const l = this.waiting; this.waiting = null; l?.forEach(this.send); } if (m.k !== 'ready') this.answer(m); }; w.onerror = (e) => { if (up) return console.warn('sound worker', e.message); w.terminate(); this.worker = null; local(); }; w.postMessage({ k: 'init', sr }); } catch { local(); }
  }
  useEngine(e) { this.send = (q) => { const r = e.handle(q); if (r) this.answer(r); }; const w = this.waiting; this.waiting = null; w?.forEach(this.send); }
  ask(q) { this.send(q); }
  answer(m) { if (m.k === 'chunk') return this.player.chunk(m); const key = m.k === 'fx' ? m.name : m.k === 'bed' ? 'bed:' + m.name : m.key; this.wanted.delete(key); const b = this.ctx.createBuffer(m.data.length, m.data[0].length, this.ctx.sampleRate); m.data.forEach((d, i) => b.getChannelData(i).set(d)); this.buffers.set(key, b); if (m.k === 'bed') this.dress(); }
  request(name, rush = false) { if (this.buffers.has(name) || this.wanted.has(name)) return; this.wanted.add(name); this.ask({ k: 'fx', name, rush }); }
  buf(name) { const b = this.buffers.get(name); if (b) return b; this.request(name, true); return this.buffers.get(name) || null; } // null = still being made
  askSting(name) { const { root, minor } = this.player.key, key = `sting:${name}:${root}${minor ? 'm' : ''}`; if (!this.buffers.has(key) && !this.wanted.has(key)) { this.wanted.add(key); this.ask({ k: 'sting', name, key, root, minor }); } return key; }
  sting(name, gain = 1, delay = 0) { if (!this.ctx || this._muted || this.asleep || gain < 0.02) return; const b = this.buffers.get(this.askSting(name)); if (!b) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = 2 ** (this.player.key.up / 12); g.gain.value = gain * STING[name]; s.connect(g); g.connect(this.master); s.start(this.now() + delay); }

  get muted() { return this._muted; }
  set muted(v) { this._muted = !!v; try { localStorage.setItem('ddd-muted', v ? '1' : '0'); } catch {} if (this.ctx) this.master.gain.setTargetAtTime(v ? 0 : 0.8, this.now(), 0.03); }

  // Play a bank sound. Quiet sounds give way first when things get busy.
  play(name, gain = 1, rate = 1, delay = 0, to = this.sfx) {
    const v = gain * (VOL[name] ?? 1); if (!this.ctx || this._muted || v < 0.004 || this.asleep) return null;
    const now = this.now(), t = now + Math.max(0, delay); this.voices = this.voices.filter((e) => e > now); if (this.voices.length > MAX_VOICES || (this.voices.length > MAX_VOICES * 0.65 && v < 0.08)) return null;
    const n = variants(name), k = n > 1 ? (this.take[name] = ((this.take[name] ?? 0) + 1) % n) : 0, b = this.buf(k ? `${name}~${k}` : name) || this.buffers.get(name); if (!b) return null;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(to); s.start(t); this.voices.push(t + b.duration / rate); return { s, g };
  }
  dip(depth = 0.4, hold = 0.35) { const t = this.now(); if (!this.duck) return; this.duck.gain.cancelScheduledValues(t); this.duck.gain.setTargetAtTime(depth, t, 0.02); this.duck.gain.setTargetAtTime(1, t + hold, 0.35); }
  // Knock the wind out of the music: the tune drops back and everything goes dull, then it swells in again.
  stun(secs = 0.7) { if (this.under) return; const t = this.now(), f = this.muff.frequency; f.cancelScheduledValues(t); f.setTargetAtTime(520, t, 0.025); f.setTargetAtTime(20000, t + secs, 0.5); this.player.thinTo(0.35, t, 0.03); this.player.thinTo(1, t + secs, 0.4); }
  muffle(on) { on = !!on; if (!this.ctx || on === !!this.under) return; this.under = on; const t = this.now(), f = this.muff.frequency; f.cancelScheduledValues(t); f.setTargetAtTime(on ? 420 : 20000, t, on ? 0.07 : 0.3); this.player.thin = on ? 0.6 : 1; this.player.thinTo(on ? 0.6 : 1, t, 0.15); }

  // ---------- game events ----------
  event(e, gain = 1) {
    if (!this.ctx || !e) return; const g = clamp(gain, 0, 1), v = 0.94 + rnd() * 0.12, P = (n, a = 1, r = 1, d = 0) => this.play(n, g * a, r * v, d), i = e.i;
    switch (e.type) {
      case 'count': if (e.n === 3) { this.held = {}; for (const s of ['win', 'place', 'lose', 'lap', 'lastlap', 'secret', 'trick', 'item', 'nope']) this.askSting(s); P('snort', 0.7); } this.play('bell', g, 0.75); this.play('tom', g * 0.5, 1); break;
      case 'go': this.play('bell', g, 1.12); this.play('bell', g * 0.8, 1.5, 0.05); P('whip', 1, 1, 0.02); P('hyah', 0.8, 1, 0.05); P('crowd', 0.9); P('whinny', 0.6, 1, 0.12); break;
      case 'boost': { const lv = e.lv || 1; if (e.k === 'slide') { P('whoosh', 0.6 + lv * 0.18, 0.85 + lv * 0.12); P('whip', 0.25 + lv * 0.2, 1.1); if (lv === 3) P('neigh', 0.4, 1.15, 0.08); } else if (e.k === 'start') { P('whoosh', 1.1, 0.9); P('neigh', 0.7, 1.1); } else if (e.k === 'carrot') { P('crunch', 1); P('whoosh', 1, 1, 0.07); } else if (e.k === 'sling') { P('whip', 0.9); P('whoosh', 0.9, 1.15, 0.12); } else if (e.k === 'trick') { P('whoosh', 0.8, 1.15); P('ding', 0.5, 0.85); } else if (e.k === 'clear') P('whoosh', 0.45, 1.35); else if (e.k === 'draft') { P('gust', 1); P('whoosh', 0.5, 1.2, 0.1); } else P('whoosh', 0.8, 1.05); break; }
      case 'charge': this.play('spark', g * (0.7 + e.lv * 0.2), [1, 0.89, 1.19, 1.5][e.lv] || 1); break;
      case 'hop': P('hop'); break;
      case 'jump': P('jump'); P('snort', 0.4, 1.1, 0.04); break;
      case 'land': P('land'); break;
      case 'trick': if (g > 0.4) this.sting('trick', g); P('gust', 0.6, 1.3); break;
      case 'bump': P('bump', clamp((e.v || 15) / 22, 0.25, 1)); break;
      case 'clash': P('clash', clamp((e.v || 6) / 11, 0.25, 1)); break;
      case 'box': P('crate'); if (g >= 0.6 && !this.held[i]) { this.held[i] = -1; for (let k = 0, t = 0.05; k < 13; k++, t += 0.055 + k * 0.007) this.play('tick', g * 0.8, 0.8 + (k % 4) * 0.12, t); } break;
      case 'item': { const id = ITEMS[e.item]?.id; this.held[i] = ITEMS[e.item]?.n || 1; if (g >= 0.5) { this.sting('item', g); if (id === 'sixshooter' || id === 'shotgun') P('cock', 1, id === 'shotgun' ? 0.75 : 1, 0.2); } break; }
      case 'use': { const id = ITEMS[e.item]?.id; if (this.held[i] > 0) this.held[i]--;
        if (id === 'snake') P('rattle'); else if (id === 'tumbleweed') { P('gust', 1.2, 0.8); P('scrub', 1.2, 0.8, 0.03); } else if (id === 'horseshoe') { P('gust', 1, 1.5); P('ping', 0.6, 1.1); } else if (id === 'dynamite') { P('fuse'); P('hop', 1, 0.8); } else if (id === 'lasso') { P('lasso'); P('whip', 0.8, 1, 0.42); } else if (id === 'star') { P('sheriff', 1.1); P('whinny', 0.4, 1.1, 0.2); } else if (id === 'devil') P('tornado', 1.1); else if (id === 'train') { this.play('whistle', g); P('chuff', 1, 0.8); P('chuff', 1, 0.9, 0.24); P('chuff', 1, 1, 0.44); }
        else if (id === 'sixshooter') P('cock'); else if (id === 'shotgun') P('cock', 1, 0.75); else if (id === 'whiskey') { P('gulp'); P('hyah', 0.6, 0.85, 0.72); P('bottle', 0.7, 1, 0.95); } else if (id === 'horde') { P('stampede', 0.6); P('moo', 1, 0.95); P('moo', 0.7, 1.15, 0.35); P('whip', 0.7, 1, 0.1); } break; }
      case 'shot': { const big = e.gun === 'shotgun' || e.k === 'shotgun' || ITEMS[e.item]?.id === 'shotgun'; P(big ? 'shotgun' : 'shot'); if (e.to === undefined || e.to === null || e.to < 0) { if (!big && rnd() < 0.7) P('ricochet', 0.9, 0.85 + rnd() * 0.4, 0.05 + rnd() * 0.08); } else P('bump', 0.5, 1.4, 0.04); if (big && g > 0.5) this.dip(0.5, 0.2); break; }
      case 'ricochet': P('ricochet'); break; case 'bottle': P('bottle'); break; case 'stampede': P('stampede', 0.7); P('moo', 0.8); break;
      case 'unhorsed': P('grunt', 1.1); P('yell', 1, 1, 0.06); P('fall', 1, 1, 0.24); P('whinny', 0.8, 1.05, 0.3); if (g > 0.55) { this.dip(0.5, 0.6); this.stun(1.2); } break;
      case 'remount': P('hyah', 0.8); P('snort', 0.8, 1, 0.1); break;
      case 'secret': this.sting('secret', g); P('ding', 0.4, 0.75, 0.5); if (g > 0.5) this.dip(0.45, 0.9); break;
      case 'splash': P('splash', clamp((e.v ?? 20) / 24, 0.35, 1)); break; case 'mud': case 'squelch': P('squelch'); break; case 'snow': P('crump'); break; case 'planks': P('planks'); break;
      case 'thunder': case 'lightning': P(g > 0.6 ? 'zap' : 'rumble', 1, 0.85 + rnd() * 0.25); break;
      case 'nope': if (g > 0.4) this.sting('nope', g); break;
      case 'hit': { const k = e.k; if (k === 'snake') P('rattle', 0.9, 1.25); else if (k === 'tumble') { P('crate', 0.6, 1.2); P('scrub', 1.4, 0.7); } else if (k === 'shoe') P('ping', 1, 0.75); else if (k === 'devil') P('tornado', 0.9, 1.4); else if (k === 'shot' || k === 'shotgun') P('bump', 1, 1.2); else if (k === 'cow' || k === 'horde' || k === 'buffalo') { P('moo', 1, k === 'buffalo' ? 0.75 : 1.15, 0.1); P('bump', 1, 0.8); } else if (k === 'train' || k === 'cart' || k === 'ram') { P('crash', 1, k === 'cart' ? 1.25 : 0.9); if (k === 'train') this.play('whistle', g * 0.7, 1); } P('land', 0.7, 0.9); P('neigh', 0.95, 1, 0.05); P('grunt', 0.8, 1, 0.02); if (g > 0.55) { this.dip(0.5, 0.45); this.stun(0.7); } break; }
      case 'block': P('ping', 1); P('poof', 0.7); break;
      case 'boom': P('boom'); if (g > 0.35) this.dip(0.3, 0.6); break;
      case 'poof': P('poof'); break;
      case 'stumble': P('stumble'); P('grunt', 0.7, 1.1, 0.06); break;
      case 'clear': this.play('ding', g * 0.7, 0.75); break;
      case 'apex': this.play('ding', g, 1); break; case 'kick': P('whip', 0.8); P('hyah', 0.75, 1, 0.1); P('snort', 0.6, 1.1, 0.22); break; case 'barrel': P('barrel'); break;
      case 'buck': P('whinny', 1.1, 0.95); P('stumble', 0.6); break;
      case 'lap': if (g < 0.5) break; this.play('bell', g * 0.7, 1.12); if (e.last) this.sting('lastlap', g); else this.sting('lap', g); break;
      case 'finish': { if (g < 0.5) break; const win = e.place === 1, top = e.place <= 3; P('crowd', win ? 1.2 : top ? 0.9 : 0.5); this.dip(0.1, win ? 3.4 : 2.6); this.sting(win ? 'win' : top ? 'place' : 'lose', g); if (win) { P('whinny', 0.6, 1, 2.2); P('shot', 0.5, 1.1, 2.6); P('shot', 0.5, 1, 2.85); } break; }
    }
  }

  // ---------- continuous sound, called every rendered frame ----------
  // riders: { speed, gain, surface, drift, level, boost, star, train, air } and, if known, surf (track.surf number),
  // cave (in a tunnel) and under (head below water). hazards: { type, gain, warn, running }.
  frame({ riders = [], hazards = [] } = {}) {
    if (!this.ctx || this._muted || (this.ctx.state !== 'running' && this.t0 === undefined)) return; const now = this.now(), dt = clamp(now - this.lastFrame, 0, 0.1); this.lastFrame = now;
    const order = riders.map((r, i) => i).sort((a, b) => riders[b].gain - riders[a].gain), near = new Set(order.slice(0, HOOF_RIDERS)); let herd = 0;
    riders.forEach((r, i) => {
      const st = this.riders[i] || (this.riders[i] = { next: 0, beat: 0, chuff: 0, star: 0, n: 0, wet: -9 }), sp = r.speed || 0, vol = clamp(r.gain, 0, 1), pan = this.pans[i % 8]; let ground = r.surf !== undefined && r.surface !== 'scrub' && !(r.surf === 0 && r.surface === 'wood') ? SURFACE[r.surf] : r.surface; if (!GROUND.has(ground)) ground = 'dirt';
      if (r.train) { if (now >= st.chuff) { st.chuff = now + 0.15; this.play('chuff', vol * (st.n++ % 4 ? 0.65 : 1), 0.95 + rnd() * 0.1, 0, pan); } }
      else if (near.has(i) && sp > 0.8 && !r.air) {
        if (st.next < now - 0.1) st.next = now; const stride = 1 / strides(sp), [gaps, amp] = GAITS[sp < 3 ? 'walk' : sp < 8.5 ? 'trot' : 'gallop'], loud = 0.42 + 0.58 * Math.min(1, sp / 32);
        while (st.next < now + 0.05) { const b = st.beat++ & 3, name = ground === 'dirt' && !(b & 1) ? 'dirt2' : ground, at = Math.max(0, st.next - now); this.play(name, vol * amp[b] * loud * (r.boost ? 1.15 : 1) * (0.9 + rnd() * 0.2), (0.93 + rnd() * 0.12) * [1, 1.08, 0.95, 0.88][b], at, pan); if (b === 3 && i === order[0] && sp > 15) this.play('breath', vol * Math.min(1, sp / 34), 0.92 + rnd() * 0.16, at + stride * 0.12, pan); st.next += stride * gaps[b]; }
      } else st.next = now;
      if (near.has(i) && ground !== st.ground) { if (st.ground && !r.air && sp > 9 && now - st.wet > 0.8) { const hit = { water: 'splash', mud: 'squelch', wood: 'planks', snow: 'crump' }[ground]; if (hit) { st.wet = now; this.play(hit, vol * clamp(sp / 34, 0.3, 1), 0.92 + rnd() * 0.16, 0, pan); } } st.ground = ground; }
      if (!near.has(i) && sp > 8 && !r.air) herd += vol * 0.35;
      if (r.star && now >= st.star) { st.star = now + 0.1; if (vol > 0.4) this.play('blip', 0.6 * vol, 2 ** ([0, 4, 7, 12, 16, 12, 7, 4][st.n++ & 7] / 12), 0, pan); }
      const on = r.drift && !r.air && sp > 5; if (on && vol > 0.08 || st.skid) this.skid(st, on ? vol : 0, r.level || 0, now, pan);
    });
    if (herd > 0.02 || this.herd) { this.herd ||= this.loop('stampede', this.sfx, 'lowpass', 900); this.herd?.g.gain.setTargetAtTime(Math.min(0.42, herd), now, 0.12); }
    const top = riders[order[0]], wind = top ? clamp((top.speed - 24) / 30, 0, 1) * clamp(top.gain, 0, 1) * (top.air ? 1.5 : 1) : 0;
    if (wind > 0.02 || this.wind) { this.wind ||= this.loop('grind', this.sfx, 'bandpass', 600); if (this.wind) { this.wind.g.gain.setTargetAtTime(wind * 0.055, now, 0.15); this.wind.f.frequency.setTargetAtTime(420 + wind * 700, now, 0.2); } }
    if (top) { this.muffle(top.under); const cave = !!top.cave; if (cave !== !!this.inCave) { this.inCave = cave; this.sfxVerb.gain.setTargetAtTime(cave ? 0.7 : 0.16, now, 0.15); } }
    hazards.forEach((h, k) => {
      const st = (this.haz ||= {})[k] || (this.haz[k] = { bell: 0, chuff: 0, moo: now + 0.5 + rnd() * 2, clank: 0, n: 0 }), g = clamp(h.gain, 0, 1); if (g < 0.03) return;
      if (h.type === 'train') { const run = h.running ?? (h.warn < 0.9 && h.warn > -4.5); if ((h.warn < 3.6 || run) && now >= st.bell) { st.bell = now + 0.3; this.play('cross', g * 0.9, st.n++ & 1 ? 1 : 0.94); } if (run && now >= st.chuff) { if (!st.run) { st.run = 1; this.play('whistle', g * 0.95); } st.chuff = now + 0.125; this.play('chuff', g, 0.8 + rnd() * 0.08); } if (!run) st.run = 0; }
      else if (['cows', 'cow', 'buffalo', 'herd', 'horde'].includes(h.type) && now >= st.moo) { st.moo = now + 2 + rnd() * 3.5; this.play('moo', g * 0.8, (h.type === 'buffalo' ? 0.68 : 0.88) + rnd() * 0.24); }
      else if ((h.type === 'carts' || h.type === 'cart') && now >= st.clank) { st.clank = now + (st.n++ & 1 ? 0.3 : 0.09); this.play('cross', g * 0.35, 0.42 + rnd() * 0.05); this.play('chuff', g * 0.3, 0.6); }
    });
  }
  loop(name, to, type, freq) { const b = this.buf(name); if (!b) return null; const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); s.buffer = b; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(to); s.start(this.now(), rnd()); return { s, f, g }; }
  skid(st, vol, level, now, to) { // grinding dirt that climbs in pitch and bite with slide level
    if (vol > 0) { st.skid ||= this.loop('grind', to, 'bandpass', 500); st.idle = now; } const k = st.skid; if (!k) return; k.f.Q.value = 0.8 + level * 0.5; k.f.frequency.setTargetAtTime([520, 850, 1400, 2200][level] * (1 + 0.08 * Math.sin(now * 29)), now, 0.06); k.s.playbackRate.setTargetAtTime(0.75 + level * 0.18, now, 0.06); k.g.gain.setTargetAtTime(vol * (0.3 + level * 0.07), now, vol > 0 ? 0.04 : 0.05);
    if (!vol && now - st.idle > 0.6) { k.s.stop(now); st.skid = null; }
  }
  quiet() { const t = this.now(); for (const st of this.riders) if (st?.skid) { st.skid.g.gain.setTargetAtTime(0, t, 0.05); st.skid.s.stop(t + 0.4); st.skid = null; } for (const k of ['herd', 'wind']) if (this[k]) { this[k].g.gain.setTargetAtTime(0, t, 0.08); this[k].s.stop(t + 0.6); this[k] = null; } this.muffle(false); }

  ui(k) { if (!this.ctx) return; if (k === 'tap') this.play('tick', 1.3, 0.8); else if (k === 'join') { this.play('whinny', 0.7, 1.1); this.sting('join'); } else if (k === 'ready') { this.play('whip', 0.5, 1.1); this.sting('ready'); } else if (k === 'back') this.sting('back'); }

  // ---------- the place ----------
  setMap(id) {
    this.map = PLACES[id] ? id : null; if (!this.ctx) return; const P = PLACES[this.map], keep = new Set(P ? P.beds.map((b) => 'bed:' + b[0]) : []);
    for (const k of [...this.buffers.keys()]) if (k.startsWith('bed:') && !keep.has(k)) this.buffers.delete(k); // one map's weather in memory at a time
    if (this.air && this.air.map !== this.map) this.still(); if (P) for (const [n] of P.beds) { const k = 'bed:' + n; if (!this.buffers.has(k) && !this.wanted.has(k)) { this.wanted.add(k); this.ask({ k: 'bed', name: n }); } } if (P) for (const f of P.far) for (let k = 0; k < variants(f[0]); k++) this.request(k ? `${f[0]}~${k}` : f[0]); this.dress();
  }
  still() { const a = this.air; this.air = null; if (!a) return; const t = this.now(); for (const l of a.loops) { l.g.gain.setTargetAtTime(0, t, 0.3); l.s.stop(t + 2); } }
  dress() { // start any beds that have arrived, if we are out on the trail
    const P = PLACES[this.map]; if (!P || !this.outside) return; const t = this.now(), a = (this.air ||= { map: this.map, loops: [], on: new Set(), far: P.far.map((f) => t + 1 + rnd() * f[3]) });
    for (const [n, v] of P.beds) { const b = this.buffers.get('bed:' + n); if (!b || a.on.has(n)) continue; a.on.add(n); const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(v * 0.55, t, 0.6); s.connect(g); g.connect(this.place); s.start(t, rnd() * 5); a.loops.push({ s, g }); }
  }
  roam() { // now and then something calls from out there
    const a = this.air, t = this.now(); if (!a) return; PLACES[a.map].far.forEach(([n, v, lo, hi, rate, wet], k) => { if (t < a.far[k]) return; a.far[k] = t + lo + rnd() * (hi - lo); if (this._muted || this.asleep) return; const b = this.buf(variants(n) > 1 ? [n, n + '~1', n + '~2'][Math.floor(rnd() * Math.min(3, variants(n)))] : n); if (!b) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), w = c.createGain(); s.buffer = b; s.playbackRate.value = rate * (0.92 + rnd() * 0.16); g.gain.value = v * (0.6 + rnd() * 0.4); p.pan.value = rnd() * 1.7 - 0.85; w.gain.value = wet; s.connect(g); g.connect(p); p.connect(this.place); p.connect(w); w.connect(this.verbIn); s.start(t); });
  }

  // ---------- music ----------
  get songName() { return this.want?.[0] ?? null; }
  resolve(mode, id) { if (mode === 'menu' || mode === 'results') return SONGS[id] ? id : mode; if (mode !== 'race' && mode !== 'final') return null; return SONGS[id] ? id : mode === 'final' && this.raceSong ? this.raceSong : this.map || this.raceSong || 'sundown'; }
  music(mode, songId) {
    mode ||= null; if (!this.ctx) { this.want = mode ? [mode, songId] : null; return; } const song = this.resolve(mode, songId), p = this.player, cur = this.on; this.tasting = null; this.back = undefined;
    this.outside = mode === 'race' || mode === 'final'; this.place.gain.setTargetAtTime(this.outside ? 1 : 0, this.now(), 0.4); if (this.outside) this.dress(); else this.still(); this.want = mode ? [mode, songId] : null;
    if (!song) { if (cur && p.cur) this.parked = { ...cur, bar: p.stop() }; else p.stop(); this.on = null; return; }
    if (cur && cur.mode === mode && cur.song === song && p.cur) return; const back = !cur && this.parked?.mode === mode && this.parked.song === song ? this.parked.bar : 0; this.parked = null; this.on = { mode, song }; if (this.outside) this.raceSong = song;
    if (mode === 'final' && cur?.mode === 'race' && cur.song === song && p.cur) { p.lift(); this.muff.frequency.cancelScheduledValues(this.now()); this.muff.frequency.setTargetAtTime(20000, this.now(), 0.05); return; }
    p.play(song, { final: mode === 'final', bar: back }); const { root, minor } = p.key, mine = `:${root}${minor ? 'm' : ''}`; for (const k of [...this.buffers.keys()]) if (k.startsWith('sting:') && !k.endsWith(mine)) this.buffers.delete(k); this.liftAt = mode === 'race' ? this.now() + 6 : null; if (this.outside) for (const s of ['lastlap', 'lap', 'win', 'place', 'lose', 'secret', 'trick', 'item', 'nope']) this.askSting(s);
  }
  preview(id) { // the hook of a song, about fourteen seconds of it
    if (!this.ctx) return; const p = this.player; if (!SONGS[id]) { if (this.tasting) this.taste(); return; } this.back ??= this.want; this.tasting = this.now() + 14; this.on = null; const f = SONGS[id].form; p.play(id, { section: f[Math.min(2, f.length - 1)], keep: true, fade: 0.25 });
  }
  taste() { const [m, s] = this.back || []; this.on = null; this.player.stop(0.3); this.music(m || null, s); }
  tick() { if (this.ctx.state !== 'running') return; const now = this.now(); if (this.lastFrame > 0 && now - this.lastFrame > 0.35) { this.quiet(); this.lastFrame = -1; } if (this.tasting && now > this.tasting) this.taste(); if (this.liftAt && now > this.liftAt) { this.liftAt = null; this.player.prepare(); } this.player.tick(); this.roam(); }
  fill(until) { this.player.tick(until); } // tests: write the music as far as `until`
}
export const _test = { BANK, SONGS, VOL, PLACES };
