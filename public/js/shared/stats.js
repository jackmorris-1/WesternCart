// Who did what. Reads the real race one tick at a time and keeps a tally per rider; a cup adds the races together.
// Also hands out the awards at the end. No DOM and no 3D, so the tests can run whole cups.
import { rng } from './track.js';

const DTICK = 1 / 60, CLEAR = 1.5, SETTLE = 5; // ahead by this many metres counts as a pass. The first few seconds off the grid don't.
const BEST = new Set(['chain', 'top', 'climb', 'hang', 'combo']); // kept as a record, everything else adds up
export const blank = () => ({ races: 0, boots: 0, booted: 0, slams: 0, thrown: 0, falls: 0, perfect: 0, slides: 0, chain: 0, tricks: 0, combo: 0, passes: 0, passed: 0, climb: 0, parries: 0, blocks: 0, crates: 0, fired: 0, first: 0, last: 0, holes: 0, walls: 0, top: 0, trips: 0, burnt: 0, air: 0, hang: 0, dragged: 0, barrels: 0, drafts: 0, aces: 0, trains: 0, vs: {} });

export class RaceStats {
  constructor(n) { this.n = n; this.r = Array.from({ length: n }, blank); this.r.forEach((s) => { s.races = 1; }); this.up = Array.from({ length: n }, () => new Int8Array(n)); this.low = new Array(n).fill(0); this.fly = new Array(n).fill(0); this.train = new Array(n).fill(false); }
  // Call after every step, before the events are cleared. Gives back the passes it noticed.
  tick(w) {
    const R = w.racers, S = this.r, out = []; if (w.phase === 'count') return out;
    for (const e of w.events) this.event(e, S, R.length);
    for (const r of R) { const s = S[r.i]; if (!s || r.finT) continue;
      if (r.place === 1) s.first += DTICK; if (r.place === this.n) s.last += DTICK; if (r.speed > s.top) s.top = r.speed; if (r.down) s.dragged += DTICK;
      if (r.air > 0 && !r.dropT) { s.air += DTICK; this.fly[r.i] += DTICK; if (this.fly[r.i] > s.hang) s.hang = this.fly[r.i]; } else this.fly[r.i] = 0;
      if ((r.trainT > 0) !== this.train[r.i]) { this.train[r.i] = r.trainT > 0; if (r.trainT > 0) s.trains++; }
      if (w.time > SETTLE) { this.low[r.i] = Math.max(this.low[r.i], r.place); s.climb = Math.max(s.climb, this.low[r.i] - r.place); }
    }
    const settled = w.time > SETTLE;
    for (let a = 0; a < R.length; a++) for (let b = a + 1; b < R.length; b++) {
      const p = R[a], q = R[b]; if (p.finT || q.finT) continue; const g = p.prog - q.prog, was = this.up[a][b], now = g > CLEAR ? 1 : g < -CLEAR ? -1 : was; if (now === was) continue; this.up[a][b] = now;
      if (!was || !settled) continue; const [i, j] = now > 0 ? [p, q] : [q, p]; S[i.i].passes++; S[j.i].passed++; out.push({ type: 'pass', i: i.i, j: j.i, place: i.place, train: i.trainT > 0 });
    }
    return out;
  }
  event(e, S) {
    const s = S[e.i], by = S[e.by];
    switch (e.type) {
      case 'jabhit': s.boots++; if (S[e.j]) S[e.j].booted++; break;
      case 'slam': s.slams++; break;
      case 'hit': s.falls++; if (by && by !== s) { by.thrown++; by.vs[e.i] = (by.vs[e.i] || 0) + 1; } break;
      case 'stumble': s.trips++; if (e.k === 'overcook') s.burnt++; break;
      case 'boost': if (e.k === 'slide') { s.slides++; if (e.lv === 3) s.perfect++; s.chain = Math.max(s.chain, e.chain || 0); } else if (e.k === 'draft') s.drafts++; break;
      case 'trick': s.tricks++; s.combo = Math.max(s.combo, e.n || 1); break;
      case 'parry': s.parries++; break;
      case 'cancel': s.blocks++; if (S[e.j]) S[e.j].blocks++; break;
      case 'box': s.crates++; break;
      case 'use': s.fired++; break;
      case 'plunge': s.holes++; break;
      case 'bump': s.walls++; break;
      case 'barrel': s.barrels++; break;
      case 'apex': s.aces++; break;
    }
  }
}
// Add one race to a cup total. Rivalries are kept by rider id, because the grid changes every race.
export function addUp(total, s, ids) { for (const k in s) if (k === 'vs') for (const j in s.vs) { const id = ids ? ids[j] : j; total.vs[id] = (total.vs[id] || 0) + s.vs[j]; } else total[k] = BEST.has(k) ? Math.max(total[k] || 0, s[k]) : (total[k] || 0) + s[k]; return total; }

// ---------------------------------------------------------------- awards
const n1 = (v, one, many = `${one}s`) => `${v} ${v === 1 ? one : many}`, secs = (v) => n1(Math.round(v), 'second'), mph = (v) => `${Math.round(v * 2.237)} mph`;
// v = the number, min = below this it isn't worth a mention, good = something to be proud of, roast = something to laugh about.
// Titles are nicknames, never "most", so they stay true whoever gets them.
const AWARDS = [
  { k: 'boots', good: 1, min: 3, v: (s) => s.boots, say: (v) => `${n1(v, 'hit')} landed`, t: ['Swings first, questions later', 'Sharp and generous with it', 'Hits like the mule', 'Your ribs know this rider'] },
  { k: 'booted', roast: 1, min: 4, v: (s) => s.booted, say: (v) => `Hit ${n1(v, 'time')}`, t: ['Human doormat', 'Has a hit me sign on', 'Every blade found a home', 'Loved by hammers everywhere'] },
  { k: 'thrown', good: 1.1, min: 3, v: (s) => s.thrown, say: (v) => `${n1(v, 'rider')} thrown off`, t: ['Emptier of saddles', 'Runs the lost and found', 'Bad for everyone’s insurance', 'Nobody rides near them twice'] },
  { k: 'perfect', good: 1.2, min: 3, v: (s) => s.perfect, say: (v) => `${n1(v, 'perfect drift')}`, t: ['Drift royalty', 'Goes sideways on purpose', 'Butter on a hot trail', 'The bends ask for autographs'] },
  { k: 'chain', good: 1, min: 3, v: (s) => s.chain, say: (v) => `${v} drifts in one chain`, t: ['Off the chain', 'Forgot how to go straight', 'One long beautiful skid', 'Never met a bend they left alone'] },
  { k: 'burnt', roast: 1, min: 2, v: (s) => s.burnt, say: (v) => `${n1(v, 'drift')} held too long`, t: ['Never knows when to let go', 'Cooked it. Then cooked it again', 'Greedy in the bends', 'Drifts well done, very well done'] },
  { k: 'tricks', good: 1, min: 5, v: (s) => s.tricks, say: (v) => `${n1(v, 'trick')} in the air`, t: ['Here for the circus', 'Rides better upside down', 'The horse just wants to race', 'Showing off, frankly'] },
  { k: 'air', good: 0.7, min: 12, v: (s) => s.air, say: (v) => `${secs(v)} off the ground`, t: ['Needs a pilot’s licence', 'Allergic to the ground', 'Waved at some birds'] },
  { k: 'passes', good: 1, min: 8, v: (s) => s.passes, say: (v) => `${n1(v, 'rider')} passed`, t: ['Coming through', 'Excuse me, pardon me', 'Never seen a queue they liked'] },
  { k: 'passed', roast: 0.8, min: 12, v: (s) => s.passed, say: (v) => `Got passed ${n1(v, 'time')}`, t: ['Waves everyone through', 'A gentle speed bump', 'After you. No, after you', 'Best view of everyone’s tail'] },
  { k: 'climb', good: 1, min: 4, v: (s) => s.climb, say: (v) => `Climbed ${v} places in one race`, t: ['Never count them out', 'Back from the dead', 'Slow start, rude finish', 'Woke up halfway round'] },
  { k: 'parries', good: 1.2, min: 2, v: (s) => s.parries, say: (v) => `${n1(v, 'hazard')} swatted away`, t: ['Talk to the blade', 'Not today, boulder', 'Swats bulls for fun', 'The trail tried. They said no'] },
  { k: 'blocks', good: 0.9, min: 2, v: (s) => s.blocks, say: (v) => `${n1(v, 'hit')} blocked`, t: ['Saw that one coming', 'Toe to toe, literally', 'Eyes in the back of the hat'] },
  { k: 'crates', good: 0.6, min: 8, v: (s) => s.crates, say: (v) => `${n1(v, 'crate')} smashed`, t: ['Signed for every parcel', 'Allergic to unopened boxes', 'It’s always their birthday'] },
  { k: 'fired', good: 0.6, min: 6, v: (s) => s.fired, say: (v) => `${n1(v, 'item')} used`, t: ['Walking fireworks shop', 'Throws first, aims later', 'Travels heavy'] },
  { k: 'first', good: 1.1, min: 25, v: (s) => s.first, say: (v) => `${secs(v)} in first`, t: ['Never saw the rest of you', 'Lonely at the front', 'Ate no dust at all', 'Kept the front warm'] },
  { k: 'last', roast: 1.3, min: 15, v: (s) => s.last, say: (v) => `${secs(v)} in last`, t: ['Paid rent in last place', 'Guarding the back, very well', 'Enjoyed the scenery', 'Someone has to sweep the trail', 'Making sure nobody got left behind'] },
  { k: 'falls', roast: 1.2, min: 4, v: (s) => s.falls, say: (v) => `${n1(v, 'fall')}`, t: ['Fell off more than they rode', 'The horse finished without them', 'Knows the dirt by its first name', 'Saddle sold separately', 'Taste tested every trail'] },
  { k: 'dragged', roast: 0.9, min: 12, v: (s) => s.dragged, say: (v) => `${secs(v)} dragged behind the horse`, t: ['Water skiing, but dirt', 'Took the scenic rope', 'Technically still racing'] },
  { k: 'walls', roast: 1.1, min: 7, v: (s) => s.walls, say: (v) => `${n1(v, 'wall')} hit`, t: ['Best friends with the wall', 'Steers by touch', 'The wall started it', 'Tested every fence. They hold', 'Heard the walls were soft'] },
  { k: 'holes', roast: 1.4, min: 2, v: (s) => s.holes, say: (v) => `${n1(v, 'hole')} fallen in`, t: ['Professional hole inspector', 'Looked before leaping. Leapt anyway', 'Gravity’s favourite', 'Took the short way down'] },
  { k: 'trips', roast: 0.7, min: 10, v: (s) => s.trips, say: (v) => `${n1(v, 'stumble')}`, t: ['Two left hooves, four of them', 'Dances like nobody’s watching', 'Tripped over a shadow'] },
  { k: 'barrels', roast: 0.9, min: 4, v: (s) => s.barrels, say: (v) => `${n1(v, 'barrel')} knocked down`, t: ['Bowling was next door', 'Barrel by barrel', 'Owes the saloon some barrels'] },
  { k: 'top', good: 0.4, min: 50, v: (s) => s.top, say: (v) => `Top speed ${mph(v)}`, t: ['Hold on to your hat', 'The brakes are just for show', 'Left their shadow behind'] },
  { k: 'trains', good: 0.7, min: 2, v: (s) => s.trains, say: (v) => `Rode the bull ${n1(v, 'time')}`, t: ['On first name terms with the bull', 'Back on the bull', 'Late, but by bull'] },
  { k: 'rival', good: 1.1, min: 3, v: (s) => Math.max(0, ...Object.values(s.vs)), say: (v, who) => `Threw ${who} off ${n1(v, 'time')}`, t: ['It’s personal', 'One target, no mercy', 'Someone owes someone an apology', 'Will sit apart on the way home'] },
];
const EVEN = [ // nothing stood out? Say so kindly
  ['Quiet. Too quiet', (r) => `${n1(r.pts, 'point')}, no fuss`], ['Just here for the ride', (r) => `${n1(r.pts, 'point')}, clean boots`], ['The horse did its best', (r) => `${n1(r.pts, 'point')}`], ['Knows more than they’re letting on', (r) => `${n1(r.pts, 'point')}`],
  ['Saving it for next time', (r) => `${n1(r.pts, 'point')}`], ['Kept it tidy', (r) => `${n1(r.pts, 'point')}`],
];
export const LINES = AWARDS.reduce((a, w) => a + w.t.length, 0) + EVEN.length;
const recent = []; // titles used lately, so running it back doesn't tell the same jokes
const seenN = (t) => recent.indexOf(t);

// rows = final standings, best first: { id, kind, name, look, pts, stats }. Every person gets one; bots only fill the empty chairs.
export function giveAwards(rows, { seed = 1, room = 6 } = {}) {
  const rand = rng(seed), used = new Set(), out = [], people = rows.filter((r) => r.kind !== 'bot'), mean = {}, top = {}, name = (id) => rows.find((r) => r.id === id)?.name || 'someone';
  for (const w of AWARDS) { const v = rows.map((r) => w.v(r.stats)); mean[w.k] = v.reduce((a, b) => a + b, 0) / (v.length || 1); top[w.k] = Math.max(0, ...v); }
  const worst = people.length > 1 || (people.length && rows.indexOf(people[0]) >= rows.length / 2) ? people[people.length - 1] : null, races = Math.max(1, rows[0]?.stats.races || 1);
  const line = (list) => { const fresh = list.filter((t) => seenN(t) < 0), from = fresh.length ? fresh : [[...list].sort((a, b) => seenN(a) - seenN(b))[0]], t = from[Math.floor(rand() * from.length)]; if (seenN(t) >= 0) recent.splice(seenN(t), 1); recent.push(t); if (recent.length > 60) recent.shift(); return t; };
  const give = (r, tease) => {
    let best = null, bs = 0;
    for (const w of AWARDS) { const v = w.v(r.stats); if (used.has(w.k) || v < Math.max(tease ? 0.5 : 0, w.min * (w.k === 'top' || BEST.has(w.k) ? 1 : 0.6 + races * 0.13) * (tease && w.roast ? 0.5 : 1))) continue; if (w.k === 'rival' && rows.length < 2) continue;
      const s = (tease ? w.roast || (w.good || 0) * 0.12 : w.good || (w.roast || 0) * 0.55) * Math.min(4, v / (mean[w.k] || 1)) * (v >= top[w.k] ? 1.7 : 1) * (0.92 + rand() * 0.16); if (s > bs) { bs = s; best = w; } }
    if (!best) { const t = line(EVEN.map((x) => x[0])); out.push({ id: r.id, name: r.name, look: r.look, bot: r.kind === 'bot', title: t, note: EVEN.find((x) => x[0] === t)[1](r) }); return; }
    used.add(best.k); const v = best.v(r.stats), foe = best.k === 'rival' ? name(Object.entries(r.stats.vs).sort((a, b) => b[1] - a[1])[0][0]) : '';
    out.push({ id: r.id, k: best.k, name: r.name, look: r.look, bot: r.kind === 'bot', title: line(best.t), note: best.say(best.k === 'air' || best.k === 'first' ? v : Math.round(v * 10) / 10, foe), tease: !!(tease && best.roast) });
  };
  if (worst) give(worst, true); // the best joke goes to whoever needs it most
  for (const r of people) if (r !== worst) give(r, false);
  if (people.length === 1 && out.length < room) give(people[0], !worst); // riding alone? You get two
  for (const r of [...rows].filter((r) => r.kind === 'bot').sort(() => rand() - 0.5)) if (out.length < room) give(r, rand() < 0.5);
  const at = (a) => rows.findIndex((r) => r.id === a.id); return out.sort((a, b) => (a.bot ? 1 : 0) - (b.bot ? 1 : 0) || at(b) - at(a)); // people first, from the back up
}
