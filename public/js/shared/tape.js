// The camera that never blinks. Keeps the last few minutes of a race as small whole numbers, finds the best bits, and plays them back.
// A Ghost looks enough like a World for the Stage to draw it. No DOM and no 3D in here.
import { World, F } from './world.js';
import { wrapAngle, clamp, rng } from './track.js';
import { STUNTS } from './stunts.js';

const HZ = 20, STEP = 60 / HZ, KEEP = HZ * 210; // twenty pictures a second, the last three and a half minutes
// field: how many steps per unit. 0 = depends on the trail (see fit).
const FIELDS = { x: 0, z: 0, y: 0, s: 0, prog: 0, idx: 1, d: 200, yaw: 10000, vyaw: 10000, speed: 300, vy: 300, steer: 30000, drift: 1, charge: 1000, boostT: 1000, boostV: 1000, spinT: 1000, spinK: 1, invT: 1000, starT: 1000, trainT: 1000, lassoT: 1000, lassoTo: 1, roped: 1000, item: 1, trail: 1, air: 1000, trick: 1, finT: 1, place: 1, draft: 1000, stumbT: 1000, down: 1, grab: 1000, hopT: 1000, jabT: 1000, jabS: 1, gatT: 1000, gatF: 1, rideT: 1000, way: 1, aux: 100, auxT: 1000 };
const NAMES = Object.keys(FIELDS), K = NAMES.length, EK = { id: 1, type: 1, s: 0, d: 200, h: 100, vs: 200, vd: 200, owner: 1, target: 1, t: 100, way: 1 }, EN = Object.keys(EK), M = EN.length;
const GLIDE = new Set(['x', 'y', 'z', 'd', 'prog', 'speed', 'vy', 'steer', 'charge', 'grab', 'draft']), CLOCK = new Set(['boostT', 'spinT', 'invT', 'starT', 'trainT', 'lassoT', 'roped', 'stumbT', 'hopT', 'jabT', 'gatT', 'rideT']);
const put = (v, k) => clamp(Math.round((v || 0) * k), -32768, 32767);

export class Recorder {
  // The same memory is used for every race of a cup.
  static reuse(old, world, riders) { const n = riders.length, r = old && old.n === n ? old : new Recorder(n); r.start(world, riders); return r; }
  constructor(n) { this.n = n; this.data = new Int16Array(KEEP * n * K); this.at = new Float32Array(KEEP); this.mask = new Float64Array(KEEP); this.ents = new Array(KEEP); }
  start(w, riders) {
    const T = w.track; let r = 1, h = 1; for (let i = 0; i < T.N; i++) { r = Math.max(r, Math.abs(T.x[i]), Math.abs(T.z[i])); h = Math.max(h, Math.abs(T.y[i])); }
    const fit = { x: 32000 / (r + 60), z: 32000 / (r + 60), y: 32000 / (h + 80), s: 32000 / T.length, prog: 32000 / ((w.laps + 0.6) * T.length) };
    this.sc = NAMES.map((k) => FIELDS[k] || fit[k]); this.es = EN.map((k) => EK[k] || fit[k]); this.count = 0; this.ents.fill(undefined); this.events = []; this.laps = w.laps; this.track = T.def?.id; this.length = T.length; this.riders = riders.map(({ id, kind, name, look }) => ({ id, kind, name, look })); this.end = 0;
  }
  tick(w, passes = []) {
    if (w.phase === 'count') return; for (const e of w.events) if (e.type !== 'spur' && e.type !== 'grab') this.events.push({ ...e, at: w.time }); for (const e of passes) this.events.push({ ...e, at: w.time }); this.end = w.time;
    if (this.events.length > 6000) this.events.splice(0, 1500); if (w.tick % STEP) return;
    const f = this.count % KEEP, D = this.data, sc = this.sc; let o = f * this.n * K; for (const r of w.racers) for (let k = 0; k < K; k++) D[o++] = put(r[NAMES[k]], sc[k]);
    this.at[f] = w.time; let m = 0; for (let b = 0; b < w.boxT.length; b++) if (w.boxT[b] > 0) m += 2 ** b; this.mask[f] = m;
    const E = w.ents; if (E.length) { const a = new Int16Array(E.length * M); let q = 0; for (const e of E) for (let k = 0; k < M; k++) a[q++] = put(e[EN[k]], this.es[k]); this.ents[f] = a; } else this.ents[f] = undefined;
    this.count++;
  }
  get bytes() { let b = this.data.byteLength + this.at.byteLength + this.mask.byteLength; for (const e of this.ents) if (e) b += e.byteLength; return b; }
  // Lift a few seconds out, so the rest can be recorded over.
  cut(t0, t1) {
    const first = Math.max(0, this.count - KEEP), pick = []; for (let c = first; c < this.count; c++) { const f = c % KEEP; if (this.at[f] >= t0 - 0.06 && this.at[f] <= t1 + 0.06) pick.push(f); }
    if (pick.length < HZ * 1.5) return null; const W = this.n * K, c = { track: this.track, laps: this.laps, riders: this.riders, n: this.n, sc: this.sc, es: this.es, length: this.length, data: new Int16Array(pick.length * W), at: new Float32Array(pick.length), mask: new Float64Array(pick.length), ents: [], t0: this.at[pick[0]], t1: this.at[pick[pick.length - 1]] };
    pick.forEach((f, i) => { c.data.set(this.data.subarray(f * W, (f + 1) * W), i * W); c.at[i] = this.at[f]; c.mask[i] = this.mask[f]; c.ents.push(this.ents[f]); }); c.events = this.events.filter((e) => e.at > c.t0 && e.at <= c.t1); return c;
  }
}

// Plays a clip. `racers`, `ents`, `boxT`, `time` and `track` are what the Stage and the sound ask a World for.
export class Ghost {
  constructor(clip, track) {
    this.clip = clip; this.track = track; this.laps = clip.laps; this.phase = 'race'; this.count = 0; this.tick = 0; this.time = clip.t0; this.boxT = new Float32Array(track.boxes.length); this.barrelT = new Float32Array(track.barrels.length); this.parts = []; this.ents = []; this.events = []; this.rs = [0, 0, 0, 0];
    this.racers = Array.from({ length: clip.n }, (_, i) => { const r = { i, bot: false, mult: 1 }; for (const f of F) r[f] = 0; return r; }); this.poses = this.racers.map(() => ({ x: 0, y: 0, z: 0, yaw: 0, vyaw: 0 })); this.last = clip.t0; this.go(clip.t0);
  }
  lap(r) { return World.prototype.lap.call(this, r); }
  // Move to a moment. Gives back whatever happened since the last one.
  go(t) {
    const c = this.clip, n = c.at.length; t = clamp(t, c.t0, c.t1); let f = Math.min(n - 2, Math.max(0, Math.floor((t - c.t0) * HZ))); while (f < n - 2 && c.at[f + 1] <= t) f++; while (f > 0 && c.at[f] > t) f--;
    const u = clamp((t - c.at[f]) / Math.max(0.001, c.at[f + 1] - c.at[f]), 0, 1), D = c.data, W = c.n * K;
    for (let i = 0; i < c.n; i++) {
      const r = this.racers[i], a = f * W + i * K, b = a + W, jump = Math.hypot(D[b] - D[a], D[b + 1] - D[a + 1]) / c.sc[0] > 9; // put back on the trail after a fall: don't slide there
      for (let k = 0; k < K; k++) { const name = NAMES[k], p = D[a + k] / c.sc[k], q = D[b + k] / c.sc[k]; let v = p;
        if (!jump) { if (name === 'yaw' || name === 'vyaw') v = p + wrapAngle(q - p) * u; else if (name === 's') { let d = q - p; if (d < -c.length / 2) d += c.length; else if (d > c.length / 2) d -= c.length; v = (p + d * u + c.length) % c.length; } else if (GLIDE.has(name)) v = p + (q - p) * u; else if (CLOCK.has(name)) { if (q <= p) v = p + (q - p) * u; } else if (name === 'air') v = q >= p ? p + (q - p) * u : p; }
        r[name] = v; }
      const o = this.poses[i]; o.x = r.x; o.y = r.y; o.z = r.z; o.yaw = r.yaw; o.vyaw = r.vyaw;
    }
    for (let b = 0; b < this.boxT.length; b++) this.boxT[b] = Math.floor(c.mask[f] / 2 ** b) % 2;
    const E = c.ents[f], N = c.ents[f + 1], ents = []; if (E) for (let q = 0; q < E.length; q += M) { const e = {}; for (let k = 0; k < M; k++) e[EN[k]] = E[q + k] / c.es[k]; if (N) for (let z = 0; z < N.length; z += M) if (N[z] === E[q]) for (const k of [2, 3, 4]) { const to = N[z + k] / c.es[k]; if (Math.abs(to - e[EN[k]]) < 12) e[EN[k]] += (to - e[EN[k]]) * u; } ents.push(e); }
    this.ents = ents; const from = this.last; this.last = this.time = t; this.tick = Math.round(t * 60); return t > from ? c.events.filter((e) => e.at > from && e.at <= t) : [];
  }
}

// ---------------------------------------------------------------- finding the good bits
const SAY = {
  passes: [(h, n) => `${h} goes past ${n}`, (h, n) => `${n} riders. One ${h}`, (h, n) => `${h} jumps the queue`], train: [(h, n) => `${h} rides the bull past ${n}`, (h) => `${h} came by bull`],
  drift: [(h, n) => `${h} links ${n} drifts`, (h) => `${h} forgets how to go straight`, (h) => `Butter. Just butter, ${h}`], flow: [(h, n, o) => `${h} drifts ${n} times, passes ${o}`, (h, n, o) => `Sideways past ${o}. Thanks, ${h}`],
  double: [(h, n) => `${h} throws ${n} off`, (h, n) => `${n} empty saddles, one ${h}`], comeback: [(h, n, o) => `${h} swats it, then flattens ${o}`, (h, n, o) => `Bad time to be ${o}`], parry: [(h) => `${h} says no thanks`, (h) => `Not today. Signed, ${h}`],
  photo: [(h, n, o) => `${h} by a nose from ${o}`, (h, n, o) => `Sorry ${o}. So close`], late: [(h, n, o) => `${h} steals it from ${o}`, (h, n, o) => `${o} had one job left`], tricks: [(h) => `${h} joins the circus`, (h) => `${h} is just showing off`, (h) => `The horse did not ask for this, ${h}`],
  mess: [(h) => `Nothing went right for ${h}`, (h) => `${h} finds every problem at once`, (h) => `A quiet ride for ${h}. Oh`], hole: [(h) => `${h} looked. Too late`, (h) => `Mind the gap, ${h}`, (h) => `${h} takes the short way down`], flat: [(h, n, o) => `${h} meets the ${o}`, (h, n, o) => `The ${o} says hello to ${h}`],
  boot: [(h, n, o) => `${h} boots ${o} into tomorrow`, (h, n, o) => `${o}, meet ${h}’s boot`],
};
const BIG = { train: 'train', ball: 'wrecking ball', worm: 'sandworm', tree: 'tree', boulder: 'boulder', snowball: 'snowball', bull: 'bull', goat: 'goat', strike: 'sky', bolt: 'lightning', ram: 'raging bull', boom: 'dynamite', cart: 'mine cart', cow: 'cow' };
const HUMAN = 1.7;

// Best few moments of the race just recorded, already cut out. `no` = which race of the cup.
export function moments(tape, no = 0, want = 5) {
  const E = tape.events, rd = tape.riders, found = [], rand = rng((tape.count * 7 + no * 131 + 1) | 0), name = (i) => rd[i]?.name.split(' ')[0] || 'someone', human = (i) => rd[i] && rd[i].kind !== 'bot';
  const fin = E.filter((e) => e.type === 'finish').sort((a, b) => a.at - b.at), finAt = (i) => fin.find((e) => e.i === i)?.at ?? 1e9;
  const add = (kind, i, key, score, { from = key - 2.1, to = key + 0.95, j = -1, n = 0, o = '', burst = '', cam = 'front' } = {}) => {
    if (!rd[i] || key > finAt(i) + 0.05) return; const s = SAY[kind]; found.push({ kind, hero: i, foe: j, key, from: Math.max(from, key - 3), to, burst, cam, score: score * (human(i) ? HUMAN : 1) * (human(j) ? 1.25 : 1), say: s[Math.floor(rand() * s.length)](name(i), n, o) }); };
  for (let i = 0; i < rd.length; i++) {
    const mine = E.filter((e) => e.i === i), P = mine.filter((e) => e.type === 'pass'), S = mine.filter((e) => e.type === 'boost' && e.k === 'slide'), KO = E.filter((e) => e.type === 'hit' && e.by === i && e.i !== i);
    for (let a = 0; a < P.length; a++) { const w = P.filter((e) => e.at >= P[a].at && e.at < P[a].at + 3.4), n = new Set(w.map((e) => e.j)).size; if (n >= 3) { const rail = w.some((e) => e.train), z = w[w.length - 1]; add(rail ? 'train' : 'passes', i, z.at, rail ? 9 + n * 2 : 10 + n * 6, { from: w[0].at - 0.7, n, burst: `${n} passed!`, cam: 'chase' }); } }
    for (const e of S) if (e.chain >= 3 && e.lv >= 2) { const n = new Set(P.filter((p) => p.at > e.at - 6 && p.at < e.at + 0.8).map((p) => p.j)).size, all3 = S.filter((x) => x.at > e.at - 9 && x.at <= e.at && x.lv === 3).length; add(n >= 2 ? 'flow' : 'drift', i, e.at, 4 * e.chain + 3 * all3 + 6 * n, { n: e.chain, o: n, burst: `Chain x${e.chain}!`, cam: n >= 2 ? 'chase' : 'post', to: e.at + 0.8 }); }
    for (const e of KO) { const n = new Set(KO.filter((x) => x.at >= e.at - 3 && x.at <= e.at).map((x) => x.i)).size; if (n >= 2) add('double', i, e.at, 14 + n * 6, { n, j: e.i, burst: n > 2 ? `${n} down!` : 'Double!', from: e.at - 2.6, cam: 'front' }); }
    for (const e of mine) {
      if (e.type === 'parry') { const b = mine.find((x) => x.type === 'jabhit' && x.at > e.at && x.at < e.at + 3); if (b) add('comeback', i, b.at, 30, { j: b.j, o: name(b.j), from: e.at - 0.8, burst: 'Clang! Wham!' }); add('parry', i, e.at, 13, { burst: 'Clang!' }); }
      else if (e.type === 'trick' && e.n >= 2) add('tricks', i, e.at, e.n * 5 + (STUNTS[e.k]?.big ? 3 : 0), { burst: STUNTS[e.k]?.name || 'Yeehaw!', cam: 'post', to: e.at + 1 });
      else if (e.type === 'jabhit' && e.hard) add('boot', i, e.at, 13, { j: e.j, o: name(e.j), burst: 'Wham!' });
      else if (e.type === 'plunge') add('hole', i, e.at, 15, { key: e.at, burst: 'Aaaah!', cam: 'post', from: e.at - 1.9, to: e.at + 0.7 });
      else if (e.type === 'hit' && BIG[e.k]) add('flat', i, e.at, e.k === 'train' || e.k === 'worm' || e.k === 'goat' ? 17 : 12, { o: BIG[e.k], burst: e.k === 'ram' ? 'Flattened!' : 'Oof!' });
      else if (e.type === 'finish' && e.place <= 3) for (const o of fin) if (o.at > e.at && o.at - e.at < 0.4 && o.place === e.place + 1) add('photo', i, e.at, 30 - e.place * 4 - (o.at - e.at) * 20, { j: o.i, o: name(o.i), burst: `${Math.max(0.01, o.at - e.at).toFixed(2)} s!`, cam: 'line', to: e.at + 0.8 });
    }
    const f = finAt(i), last = P.filter((e) => e.at > f - 6 && e.at < f); for (const e of last) { const place = fin.find((x) => x.i === i).place; if (place <= 3 && finAt(e.j) > f) add('late', i, e.at, place === 1 ? 32 : 20, { j: e.j, o: name(e.j), burst: place === 1 ? 'For the win!' : 'Late!', cam: 'chase' }); }
    const bad = mine.filter((e) => e.type === 'hit' || e.type === 'stumble' || e.type === 'plunge' || e.type === 'barrel' || (e.type === 'bump' && e.v > 12)); for (const e of bad) { const w = bad.filter((x) => x.at > e.at - 4.5 && x.at <= e.at); if (w.length >= 3) add('mess', i, e.at, 11 + w.length * 4, { burst: ['Ouch!', 'Oof!', 'Why?'][Math.floor(rand() * 3)], from: w[0].at - 0.6, cam: 'front' }); }
  }
  const out = [], score = (m) => m.score * 0.5 ** out.filter((x) => x.hero === m.hero).length * 0.55 ** out.filter((x) => x.kind === m.kind).length; let pool = found;
  while (out.length < want && pool.length) { let b = null, bs = 0; for (const m of pool) { const s = score(m); if (s > bs) { bs = s; b = m; } } if (!b) break; pool = pool.filter((m) => m !== b && (m.key < b.from - 1 || m.key > b.to + 1)); const clip = tape.cut(b.from, b.to); if (clip && clip.t1 >= b.key) out.push({ ...b, race: no, track: tape.track, name: rd[b.hero].name, id: rd[b.hero].id, look: rd[b.hero].look, bot: !human(b.hero), clip }); }
  return out;
}

// The cup's reel: the best handful, sharing out the fame, from no more than `trails` different trails, because each new one takes a moment to set up.
export function pickReel(all, { want = 4, trails = 3, last = 0 } = {}) {
  const out = []; let pool = [...all];
  while (out.length < want && pool.length) {
    const used = new Set(out.map((m) => m.track)); let b = null, bs = 0;
    for (const m of pool) { if (!used.has(m.track) && used.size >= trails) continue; const s = m.score * 0.35 ** out.filter((x) => x.id === m.id).length * 0.45 ** out.filter((x) => x.kind === m.kind).length * (used.size && !used.has(m.track) ? 0.9 : 1) * (m.race === last ? 1.1 : 1); if (s > bs) { bs = s; b = m; } }
    if (!b) break; out.push(b); pool = pool.filter((m) => m !== b);
  }
  const rank = (m) => (m.race === last ? -1e6 : Math.max(...out.filter((x) => x.track === m.track).map((x) => x.score)));
  return out.sort((a, b) => rank(a) - rank(b) || a.race - b.race || a.key - b.key); // the trail already on screen first, the best of the rest at the end
}
export const clipBytes = (m) => m.clip.data.byteLength + m.clip.at.byteLength + m.clip.mask.byteLength + m.clip.ents.reduce((a, e) => a + (e ? e.byteLength : 0), 0);
