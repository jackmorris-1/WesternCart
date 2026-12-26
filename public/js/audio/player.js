// Plays the music the worker writes: lines the pieces up end to end, and changes song, or up to the last lap, on the beat.
import { SONGS } from './songs.js';
import { keyOf } from './score.js';
const FIRST = 0.7, PIECE = 1.5, AHEAD = 3.2;
let nextId = 1;

export class Player {
  // ask(request) sends to the sound workshop; out is where music goes; now() is the clock
  constructor({ ctx, ask, out, now, lite }) { Object.assign(this, { ctx, ask, out, now, lite }); this.tracks = new Map(); this.cur = null; this.ready = null; this.leaving = new Set(); }
  open(song, { final = false, bar = 0, section = null, hold = false, keep = false, fade = 0 } = {}) {
    const S = SONGS[song], c = this.ctx, F = final && S.final ? S.final : null, bpm = F?.bpm || S.bpm, g = c.createGain(), rhythm = c.createGain(), tune = c.createGain(); rhythm.connect(g); tune.connect(g); g.connect(this.out); if (fade) { g.gain.setValueAtTime(0, this.now()); g.gain.linearRampToValueAtTime(1, this.now() + fade); } tune.gain.value = this.thin ?? 1;
    const t = { id: nextId++, song, final: !!F, up: F?.up || 0, beat: 60 / bpm, bar: 240 / bpm, from: bar, g, rhythm, tune, pieces: [], nodes: new Set(), t: null, t0: 0, asked: 0, hold, S };
    this.tracks.set(t.id, t); this.ask({ k: 'open', id: t.id, song, final: !!F, bar, section, seed: (nextId * 7 + (Date.now() % 1000)) | 0, lite: this.lite, keep }); this.more(t, FIRST); this.more(t, PIECE); return t;
  }
  more(t, secs) { t.asked++; this.ask({ k: 'more', id: t.id, n: Math.round(secs * this.ctx.sampleRate) }); }
  chunk(m) { const t = this.tracks.get(m.id); if (!t) return; t.asked--; t.pieces.push(m); if (!t.hold) this.lay(t); }
  // Next beat of a playing track at or after time x
  beatAfter(t, x) { return t.t0 + Math.ceil((x - t.t0) / t.beat - 1e-6) * t.beat; }
  lay(t) { // schedule everything that has arrived
    const c = this.ctx, sr = c.sampleRate, now = this.now();
    while (t.pieces.length) {
      const { data, n } = t.pieces.shift(); if (t.t === null) { const old = t.after; t.after = null; t.t = old && old.t !== null ? Math.max(this.beatAfter(old, now + 0.06), now + 0.03) : now + 0.05; t.t = Math.round(t.t * sr) / sr; t.t0 = t.t; if (old) this.leave(old, t.t, 0.045); } else if (t.t < now + 0.004) { const shift = Math.round((now + 0.05 - t.t) * sr) / sr; t.t += shift; t.t0 += shift; t.gaps = (t.gaps || 0) + 1; }
      for (const [k, to] of [[0, t.rhythm], [2, t.tune]]) { const b = c.createBuffer(2, n, sr); b.getChannelData(0).set(data[k]); b.getChannelData(1).set(data[k + 1]); const s = c.createBufferSource(); s.buffer = b; s.connect(to); s.start(t.t); t.nodes.add(s); s.onended = () => { t.nodes.delete(s); s.disconnect(); }; }
      t.t = Math.round((t.t * sr) + n) / sr;
    }
  }
  tick(until) { const t = this.cur; if (!t || t.hold) return; const want = until ?? this.now() + AHEAD; if (until !== undefined) { let g = 0; while ((t.t ?? 0) < until && g++ < 500) this.more(t, PIECE); } else if (!t.asked && t.t !== null && t.t < want) this.more(t, PIECE); }
  leave(t, at, tc = 0.12) { const now = this.now(); t.g.gain.cancelScheduledValues(now); if (at <= now) t.g.gain.setValueAtTime(t.g.gain.value, now); t.g.gain.setTargetAtTime(0, Math.max(now, at), tc); for (const s of t.nodes) try { s.stop(Math.max(now, at) + tc * 8); } catch {} this.ask({ k: 'close', id: t.id }); this.tracks.delete(t.id); if (this.cur === t) this.cur = null; const end = (Math.max(now, at) - now + tc * 8 + 0.2) * 1000; if (!this.ctx.startRendering) setTimeout(() => t.g.disconnect(), end); }
  drop() { if (this.ready) { this.ask({ k: 'close', id: this.ready.id }); this.tracks.delete(this.ready.id); this.ready.g.disconnect(); this.ready = null; } }
  play(song, opt = {}) { this.drop(); if (this.cur) this.leave(this.cur, 0, 0.14); this.cur = this.open(song, opt); return this.cur; }
  stop(tc = 0.14) { this.drop(); const t = this.cur; if (!t) return 0; const bar = t.t === null ? t.from : Math.max(0, Math.floor(t.from + (this.now() - t.t0) / t.bar)); this.leave(t, 0, tc); return bar; }
  // The last lap: have it written in advance, then cut over on the next beat.
  prepare() { const t = this.cur; if (t && !this.ready && !t.final && t.S.final) this.ready = this.open(t.song, { final: true, hold: true, keep: true }); }
  lift() { const old = this.cur; if (!old || old.final) return; if (!this.ready) this.prepare(); const t = this.ready; if (!t) return; this.ready = null; this.cur = t; t.after = old; t.hold = false; this.lay(t); }
  thinTo(v, at, tc) { for (const t of this.tracks.values()) t.tune.gain.setTargetAtTime(v, at, tc); }
  get key() { const s = this.cur?.S || SONGS.sundown, k = keyOf(s.key); return { root: k.root, minor: k.minor, up: this.cur?.up || 0 }; }
}
