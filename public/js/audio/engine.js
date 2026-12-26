// The sound workshop: answers requests with finished audio. Lives in a worker (worker.js) so the game never waits
// for it, or on the page in small slices where workers are not available.
import { Stream, forget } from './stream.js';
import { effect, bed } from './bank.js';
import { sting } from './stings.js';

export class Engine {
  constructor(sr) { this.sr = sr; this.streams = new Map(); this.jobs = []; }
  // One request -> { reply, transfer } or null
  handle(q) {
    const { sr } = this;
    if (q.k === 'open') { if (this.song && this.song !== q.song && !q.keep) forget(); if (!q.keep) this.song = q.song; this.streams.set(q.id, new Stream({ ...q, sr })); return null; }
    if (q.k === 'close') { this.streams.delete(q.id); return null; }
    if (q.k === 'more') { const s = this.streams.get(q.id); if (!s) return null; const r = s.next(q.n), data = [...r.rhythm, ...r.tune]; return { k: 'chunk', id: q.id, n: q.n, data }; }
    if (q.k === 'fx') return { k: 'fx', name: q.name, data: [effect(q.name, sr)] };
    if (q.k === 'bed') return { k: 'bed', name: q.name, data: bed(q.name, sr) };
    if (q.k === 'sting') return { k: 'sting', key: q.key, data: sting(q.name, sr, q.root, q.minor) };
    return null;
  }
  // Music first: a late effect is a shrug, a late bar of music is a hole.
  push(q) { if (q.k === 'fx' || q.k === 'bed' || q.k === 'sting') q.rush ? this.jobs.unshift(q) : this.jobs.push(q); else { let i = 0; while (i < this.jobs.length && !'fx bed sting'.includes(this.jobs[i].k)) i++; this.jobs.splice(i, 0, q); } }
  step() { const q = this.jobs.shift(); return q ? this.handle(q) : null; }
}
