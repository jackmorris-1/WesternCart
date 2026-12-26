// A Grand Prix: which trails, who's riding, the points, and what gets remembered from each race. No DOM, so it runs in tests.
import { TRACKS } from './tracks.js';
import { RaceStats, addUp, blank, giveAwards } from './stats.js';
import { Recorder, moments, pickReel } from './tape.js';

export const CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
export const RACES = [3, 5, 0]; // 0 = every trail once
export const raceCount = (n) => (n > 0 ? Math.min(n, TRACKS.length) : TRACKS.length);
const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// The trails you tapped, in that order, then a shuffle of the rest until there are enough.
export function trailOrder(races, picks = []) { const all = TRACKS.map((t) => t.id), first = [...new Set(picks)].filter((id) => all.includes(id)); return [...first, ...mix(all.filter((id) => !first.includes(id)))].slice(0, raceCount(races)); }

export class Tour {
  constructor({ races = 3, picks = [], seed = (Math.random() * 1e9) | 0 } = {}) { this.order = trailOrder(races, picks); this.no = 0; this.done = 0; this.riders = new Map(); this.reel = []; this.seed = seed; this.over = false; this.rows = []; this.awards = null; }
  get track() { return this.order[this.no]; }
  get next() { return this.over ? null : this.order[this.done]; }
  // Sign up a rider, or bring their name up to date. Points stay with the id, so leaving and coming back costs nothing.
  enter(r) { const e = this.riders.get(r.id); if (e) return Object.assign(e, { name: r.name, look: r.look, kind: r.kind }); const n = { id: r.id, kind: r.kind, name: r.name, look: r.look, pts: 0, wins: 0, lastPlace: 99, places: [], stats: blank(), join: this.riders.size }; this.riders.set(r.id, n); return n; }
  // The race about to start. Starting it again (a restart) throws the last attempt away.
  begin(world, riders) { this.field = riders.map((r) => r.id); for (const r of riders) this.enter(r); for (const [id, e] of this.riders) if (e.kind === 'bot' && !this.field.includes(id)) this.riders.delete(id); this.stats = new RaceStats(riders.length); try { this.tape = Recorder.reuse(this.tape, world, riders); } catch (e) { console.warn('no recording this race', e); this.tape = null; } }
  // Every tick, before the events are cleared. If anything in here breaks, the race carries on without it.
  watch(world) {
    let seen = []; try { if (this.stats) seen = this.stats.tick(world); } catch (e) { console.warn('stats stopped', e); this.stats = null; }
    try { this.tape?.tick(world, seen); } catch (e) { console.warn('recording stopped', e); this.tape = null; }
  }
  // order = [{ id, place }], best first.
  finish(order) {
    const before = this.table(); before.forEach((e, k) => { e.was = this.done ? k + 1 : 0; });
    for (const e of this.riders.values()) { e.gained = 0; e.lastPlace = 99; }
    for (const { id, place } of order) { const e = this.riders.get(id); if (!e) continue; e.gained = CUP_POINTS[place - 1] || 0; e.pts += e.gained; e.lastPlace = place; e.places.push(place); if (place === 1) e.wins++; }
    if (this.stats) this.stats.r.forEach((s, i) => { const e = this.riders.get(this.field[i]); if (e) addUp(e.stats, s, this.field); });
    try { if (this.tape) this.reel.push(...moments(this.tape, this.no)); } catch (e) { console.warn('no highlights from this race', e); }
    this.done = this.no + 1; this.over = this.done >= this.order.length; this.stats = null; this.rows = this.standings();
    if (this.over) this.wrap(); return this.rows;
  }
  advance() { if (!this.over) this.no = this.done; return this.track; }
  // Ties: more wins first, then whoever did better in the last race.
  table() { return [...this.riders.values()].sort((a, b) => b.pts - a.pts || b.wins - a.wins || a.lastPlace - b.lastPlace || a.join - b.join); }
  standings() { return this.table().map((e, k) => ({ id: e.id, kind: e.kind, name: e.name, look: e.look, pts: e.pts, gained: e.gained || 0, wins: e.wins, place: k + 1, was: e.was || k + 1, race: e.lastPlace, stats: e.stats })); }
  wrap() { this.tape = null; try { this.awards = giveAwards(this.rows, { seed: this.seed }); } catch (e) { console.warn('no awards', e); this.awards = []; } try { this.reel = pickReel(this.reel, { last: this.no }); } catch (e) { console.warn('no reel', e); this.reel = []; } }
  // Enough to carry on after the page is refreshed. The pictures of past highlights are too big to keep; the points and tallies aren't.
  save() { return { order: this.order, no: this.no, done: this.done, over: this.over, seed: this.seed, awards: this.awards, rows: this.rows.map(({ stats, ...r }) => r), riders: [...this.riders.values()].map((e) => ({ ...e, stats: Object.fromEntries(Object.entries(e.stats).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v])) })) }; }
  static load(m) { const t = new Tour(); t.order = m.order; t.no = m.no; t.done = m.done; t.over = m.over; t.seed = m.seed; t.awards = m.awards; t.riders = new Map(m.riders.map((e) => [e.id, { ...e, stats: { ...blank(), ...e.stats } }])); t.rows = m.rows.map((r) => ({ ...r, stats: t.riders.get(r.id)?.stats || blank() })); return t; }
}
