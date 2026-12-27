// The whole race simulation. No DOM, no rendering, so it runs the same on the host, on phones
// (to predict ahead of the network) and in Node tests.
import { pickStunt } from './stunts.js';
import { Track, clamp, lerp, wrapAngle, rng } from './track.js';
import { RULES } from './courses/index.js';
import { BACKWARD, ITEM, ITEMS, pickItem, LOCAL, ROLLERS } from './items.js';

export const DT = 1 / 60;
export const DRAFT = { from: 2, to: 24, wide: 2.6, fill: 1, pull: 5, rest: 1.2 }; // SLIPSTREAM: tuck in behind somebody and they break the wind for you. A steady pull, and once it's full a slingshot worth one kick
export const TOP = 38;            // m/s flat out
export const MAX_RACERS = 8;
export const COUNT = 4;           // seconds from grid to GO
export const DRIFT_LV = [0.55, 1.3, 2.2];
export const OVERCOOK = 3.1;      // hold a slide past this and the whole charge is lost
export const TRICK_T = 0.32;      // gap between tricks. They can't be failed: tap in the air for more speed, or don't
export const KICKS = 3, TAP = 0.2, HOP_WAIT = 0.6, JAB_REST = 0.8, PARRY = 0.4, SWING = 0.18; // most kicks you can bank, and how quick a press counts as a tap
// Kicks are earned, never given: you line up with none. Slides by level, then a ramp, a crate, a landed trick, a jumped bull, a rival booted.
export const CRATE = { reach: 2.75, back: 1.2 }; // how near counts as smashing one (metres), and how soon it is back (seconds)
export const EARN = { slide: [0, 0.34, 1, 1.5], ramp: 1, box: 0.5, trick: 0.2, vault: 0.5, boot: 0.5, parry: 0.5 };
// What a well-timed side attack can swat away. Not the train. Nobody parries the train.
const PARRIED = new Set(['snowball', 'boulder', 'bull', 'cow', 'cart', 'ball', 'strike', 'log', 'tree', 'worm', 'tumble', 'shoe', 'goat', 'devil', 'rocket', 'shot', 'slam']), ROLLING = new Set(['snowball', 'boulder', 'bull', 'cow', 'cart', 'log']);
// Thumb to turn: gentle round the middle for picking a line, the lot at full lean for a hairpin. unbend() is the way back, for the bots.
const bow = (s) => s * (0.65 + 0.35 * s * s);
export const unbend = (t) => { const a = Math.min(1, Math.abs(t)); let s = a; for (let i = 0; i < 5; i++) s -= (bow(s) - a) / (0.65 + 1.05 * s * s); return Math.sign(t) * s; };
export const FOLLOW = 0.45; // how much of a bend the horse takes by itself, so your thumb stays in the gentle middle
// MERCY, in seconds. Thrown again this soon and a rider only staggers; and the bots leave a rider they've just hurt alone. Easy, medium, hard.
const MERCY = [30, 20, 0], TRUCE = [60, 28, 10], SHELLED = [25, 11, 0];
// Jumps pop and drop: quick up, quicker down. Only over a hole (T.hang) does a horse get the old, longer hang, so every gap still clears.
// Little hops (logs, a kick-jump) keep a touch more air so you can see them. Big jumps are heavier: real airtime, then a proper drop.
const RISE = 40, FALL = 62, LITTLE = [38, 60], POP = 1.1, HANG = 46, YANK = 1.15; // HANG = over a hole. YANK = a trick drags you back to earth a little sooner
export const BIG = 2; // r.hopped: 1 = jumped off a kick, BIG = thrown by a ramp, cliff, geyser or mushroom
// What a big jump pays on landing: modest speed that lasts, so the jump is the quick way round but the next corner is still yours.
export const FLIGHT = { bare: [0.8, 11], trick: [1.6, 14.5], more: 0.2 };
const REFILL = [16, 8]; // seconds for an empty kick to grow back by itself: just adrift, and properly left behind. Never past one, and never for the pack
const CROSS = 45; // slowest anybody crosses a hole
const RIP = 12, BLAST = 17; // leaving a ramp or a cliff you surge forward: you cover the same ground in far less time, so it feels thrown, not floated
export const FAR = 170; // metres behind the pack that counts as properly left behind
const G = 30, RAD = 1.15, COAST = 15, CANTER = 27; // how fast a horse runs on without its rider
export const LAUNCH = 9.4;
export const TRAIN = { t: 8.5, top: 74, wide: 4.6, long: 6.5, rest: 60 }; // nearly twice a gallop, and it flattens half the trail
const TRAILS = new Set(['snake', 'horseshoe', 'tumbleweed', 'dynamite', 'keg']); // items you can hold behind you as a shield

// Every field here is copied into network snapshots, in this order.
export const F = ['x', 'y', 'z', 'vy', 'yaw', 'vyaw', 'speed', 'steer', 'drift', 'charge', 'boostT', 'boostV', 'spinT', 'spinK', 'invT', 'starT', 'trainT',
  'lassoT', 'lassoTo', 'roped', 'item', 'itemN', 'rollT', 'prog', 'idx', 's', 'd', 'kx', 'kz', 'air', 'trick', 'finT', 'place', 'flags', 'mult', 'draft', 'hold', 'wasDrift', 'stumbT', 'trail', 'down', 'grab', 'tapT', 'chain', 'chainT', 'trickT', 'dropT', 'shovT', 'kick', 'pressT', 'hopT', 'hopped', 'jabT', 'jabS', 'gatT', 'gatF', 'rideT', 'reel', 'ancS', 'ancD', 'way', 'aux', 'auxT'];
const EF = ['id', 'type', 's', 'd', 'h', 'vs', 'vd', 'vh', 'owner', 'target', 't', 'way'];
export const E = { SNAKE: 1, TUMBLE: 2, SHOE: 3, TNT: 4, DEVIL: 5, GOAT: 6, BULLET: 7, ROCKET: 8, KEG: 9, ROLL: 10, BOLT: 11, OWN: 12 }; // OWN: belongs to the course, see its rule

const scratch = {}, scratch2 = {}, scratch3 = {}, ELSEWHERE = 999;

export class World {
  constructor(def, riders, opts = {}) {
    this.track = new Track(def);
    this.laps = opts.laps || def.laps; this.predict = !!opts.predict; this.level = opts.level ?? 1;
    this.rand = rng(opts.seed ?? 1);
    this.tick = 0; this.time = 0; this.count = opts.count ?? COUNT; this.phase = 'count'; this.endT = 0;
    this.boxT = new Float32Array(this.track.boxes.length); this.barrelT = new Float32Array(this.track.barrels.length); this.parts = []; this.swat = []; // swat: when each parried hazard is back in play
    this.ents = []; this.nextId = 1; this.events = [];
    { const c = this.track.corners.reduce((n, q) => n + this.track.delta(q.s0, q.s1), 0) / this.track.length; this.twisty = lerp(0.15, 0.34, clamp((c - 0.6) / 0.08, 0, 1)); } // a fumble costs more where it is all bends, so those behind get more pull there
    this.rule = RULES[def.id] || null; this.rs = [0, 0, 0, 0]; // what this course alone does, and four numbers it can keep that every screen shares
    this.racers = riders.map((r, i) => {
      const row = Math.floor(i / 4), col = i % 4, p = this.track.place(-(7 + row * 6 + col * 1.6), (col - 1.5) * 4.2);
      const o = {}; for (const f of F) o[f] = 0;
      Object.assign(o, { i, bot: !!r.bot, auto: false, x: p.x, y: p.y, z: p.z, yaw: p.yaw, vyaw: p.yaw, s: p.s, d: p.d, prog: p.s - this.track.length, idx: Math.round(p.s / this.track.ds) % this.track.N, lassoTo: -1, place: i + 1, mult: 1, kick: 0, shovBy: -1, useSeen: 0, stuck: 0, mem: { lane: p.d, t: 0, use: 0, skill: 0.5 + this.rand() * 0.5 } });
      return o;
    });
  }
  // Metres from a to b along the trail. Riders on different roads are nowhere near each other, whatever the lap says.
  gap(a, b) { return (a.way | 0) !== (b.way | 0) ? ELSEWHERE : this.track.delta(a.s, b.s); }
  isOpen(id) { return !this.rule?.open || this.rule.open(this, id); }
  // Where two roads are still one wide place you can ride across to the other. Closed roads stay closed on the way in, never on the way out.
  across(T, i, s) { if (!T.open[i]) return null; const W = T.id ? T : this.track.ways.find((w) => w.id && w.has(s)); if (!W) return null; return T.id ? this.track : (s - W.s0 + T.length) % T.length < W.span * T.length / 2 && !this.isOpen(W.id) ? null : W; }
  pull(r, up) { return this.track.hang[r.idx % this.track.N] ? (up ? HANG : HANG * 1.15) : r.hopped === BIG ? (up ? RISE : FALL) : LITTLE[up ? 0 : 1]; }
  airLeft(r) { const h = Math.max(0, r.gy < -50 ? 2 : r.y - r.gy), g = this.pull(r, false) * YANK, u = Math.max(0, r.vy), up = this.pull(r, true) * YANK, d = Math.max(0, -r.vy); return u / up + (Math.sqrt(d * d + 2 * g * (h + (u * u) / (2 * up))) - d) / g; } // seconds until touchdown on level ground
  emit(type, r, extra) { if (!this.predict) this.events.push({ type, i: r ? r.i : -1, x: r?.x, y: r?.y, z: r?.z, ...extra }); }
  lap(r) { return clamp(Math.floor(r.prog / this.track.length) + 1, 1, this.laps); }

  step(inputs) {
    const dt = DT, T = this.track;
    this.tick++;
    if (this.phase === 'count') {
      const before = Math.ceil(this.count); this.count -= dt;
      const now = Math.ceil(this.count); if (now !== before && now > 0 && now <= 3) this.emit('count', null, { n: now });
      for (const r of this.racers) {
        const inp = this.input(r, inputs); r.hold = inp.drift ? r.hold + dt : 0; r.steer = lerp(r.steer, inp.steer || 0, 0.2);
        r.useSeen = inp.use ?? 0;
      }
      if (this.count <= 0) {
        this.phase = 'race'; this.time = 0; this.emit('go', null);
        for (const r of this.racers) {
          if (r.hold > 0.1 && r.hold < 1.15) { this.boost(r, 1.3, 16); this.emit('boost', r, { k: 'start' }); }
          else if (r.hold > 2.2) { r.spinT = 0.9; r.spinK = 3; this.emit('buck', r); }
          r.hold = 0; r.wasDrift = 1;
        }
      }
      return;
    }
    this.time += dt;
    for (let b = 0; b < this.boxT.length; b++) if (this.boxT[b] > 0) this.boxT[b] -= dt;
    for (let b = 0; b < this.barrelT.length; b++) if (this.barrelT[b] > 0) this.barrelT[b] -= dt;
    this.parts = []; for (const h of T.hazards) this.parts.push(...T.hazardParts(h, this.time));
    this.rule?.step?.(this, dt); let lead = -1e9; for (const r of this.racers) if (!r.finT && r.prog > lead) lead = r.prog;
    this.gaps(); for (const r of this.racers) this.stepRacer(r, this.input(r, inputs), dt, lead);
    this.collide();
    if (!this.predict) this.stepEnts(dt); else this.coastEnts(dt);
    this.rank();
    if (!this.predict && this.phase === 'race') {
      const humans = this.racers.filter((r) => !r.bot && !r.gone);
      if (humans.length ? humans.every((r) => r.finT) : this.racers.every((r) => r.finT)) this.endT += dt;
      else if (humans.some((r) => r.finT)) this.endT += dt / 30; // stragglers get 30 s
      if (this.endT > 1) { this.phase = 'done'; this.finalize(); this.emit('done', null); }
    }
  }

  input(r, inputs) {
    if (this.predict) { const i = inputs[r.i]; return i || { steer: r.steer, drift: !!(r.flags & 1), brake: !!(r.flags & 2), assist: !!(r.flags & 4), held: !!(r.flags & 8), go: !!(r.flags & 16) }; }
    if (r.bot || r.auto || r.finT) return this.think(r);
    return inputs[r.i] || { steer: 0 };
  }

  // THE PACK. The fun is in the scrum, so being left behind is what gets helped, never being ahead. r.need = metres back to where the fight is:
  // the rider just ahead of you, or the middle of the field if that is further off. Everything that lets you catch up scales with it and fades to nothing as you arrive.
  gaps() {
    const P = this.racers.filter((q) => !q.finT).sort((a, b) => b.prog - a.prog), mid = P[Math.floor((P.length - 1) / 2)]; if (P.length) P[0].need = 0;
    for (let i = 1; i < P.length; i++) { const r = P[i], near = P[i - 1].prog - r.prog, m = Math.max(0, mid.prog - r.prog); r.need = Math.max(near, m * 0.8, (P[0].prog - r.prog) * 0.45); }
  }
  // Land a trick in a crowd and the crowd knows about it: a shove outwards, nobody thrown.
  stomp(r) {
    const o = this.track.at(r.s, scratch2); let n = 0; for (const t of this.racers) { if (t === r || t.finT || t.air > 0.1 || this.safe(t) || Math.abs(this.gap(r, t)) > 5 || Math.abs(t.d - r.d) > 5.5) continue; const sg = t.d > r.d ? 1 : -1; t.kx -= o.tz * sg * 11; t.kz += o.tx * sg * 11; t.shovT = 0.5; t.shovBy = r.i; n++; }
    if (n) { this.earn(r, EARN.boot); this.emit('stomp', r, { n }); }
  }

  boost(r, t, v) { if (t > r.boostT || v > r.boostV) { r.boostT = Math.max(r.boostT, t); r.boostV = Math.max(v, r.boostT > 0 ? r.boostV : 0); } }

  earn(r, n) { const was = Math.floor(r.kick + 0.001); r.kick = Math.min(KICKS, r.kick + n); const now = Math.floor(r.kick + 0.001); if (now > was) this.emit('spur', r, { n: now }); }

  safe(r) { return r.invT > 0 || r.starT > 0 || r.trainT > 0 || r.down > 0 || r.dropT > 0; }
  // Knocked clean out of the saddle: a tumble, then hanging on to the rope until you climb back up.
  hit(r, kind, by = -1, look = kind, part = -1) {
    if (this.safe(r) || this.predict) return false;
    if (r.jabT > JAB_REST - PARRY && PARRIED.has(kind)) { this.parry(r, kind, look, part); return false; }
    if (this.rule?.guard?.(this, r, kind)) return false;
    if (kind === 'slam' || kind === 'kick') { if (this.truce(r, by)) return false; } else if (!r.bot && this.racers[by]?.bot && kind !== 'ram') { if (this.time - (r.shelledAt ?? -99) < SHELLED[this.level]) return false; r.shelledAt = this.time; } // bots take turns shooting at people
    if (kind === 'snake' || kind === 'shoe' || kind === 'tumble' || kind === 'log') { this.stumble(r, kind === 'tumble' ? look : kind, by); r.invT = 1.6; return true; } // small stuff staggers you; it takes something big to unseat you
    if (kind === 'shot') { // one bullet rocks you, a second soon after staggers you. Lead never throws anyone.
      if (r.shotAt > this.time - 2.5) { r.shotAt = -9; this.stumble(r, kind, by); r.invT = 1.8; } else { r.shotAt = this.time; r.speed *= 0.8; r.invT = 0.12; r.drift = 0; r.charge = 0; this.emit('shot', r, { by }); }
      return true;
    }
    const big = kind === 'boom' || kind === 'devil' || kind === 'goat' || kind === 'train' || kind === 'ball' || kind === 'tree' || kind === 'snowball' || kind === 'boulder' || kind === 'worm' || kind === 'strike' || kind === 'ram';
    if (!r.bot && kind !== 'train') { if (this.time - (r.fellAt ?? -99) < MERCY[this.level]) { this.stumble(r, kind, by); r.invT = 2.2; return true; } r.fellAt = this.time; }
    if (r.trail) { r.trail = 0; r.item = 0; r.itemN = 0; }
    Object.assign(r, { stumbT: 0, spinT: 0, spinK: 0, down: 1, grab: 0, tapT: 0, drift: 0, charge: 0, chain: 0, chainT: 0, boostT: 0, lassoT: 0, lassoTo: -1, trick: 0, trickT: 0, gatT: 0, rideT: 0 }); r.speed = Math.max(r.speed * 0.78, Math.min(r.speed, 22)); // your horse keeps running, it just stops sprinting
    if (big && kind !== 'ram') { r.vy = 6; r.air = 0.01; }
    this.emit('hit', r, { k: look, by });
    return true;
  }
  // TRUCE. A bot that has just hurt a person doesn't get to pile on, and nor do its friends. People can do what they like to each other.
  truce(r, by) { if (r.bot || !this.racers[by]?.bot) return false; if (this.time - (r.pickedAt ?? -99) < TRUCE[this.level]) return true; r.pickedAt = this.time; return false; }
  // PARRY. A side attack thrown just before something hits you swats it away: no harm done, and a burst for your nerve. Too early and you wear it.
  parry(r, kind, look, part) {
    r.invT = Math.max(r.invT, 0.7); r.speed = Math.max(r.speed, 30); this.boost(r, 0.8, 11); this.earn(r, EARN.parry);
    const n = part >= 0 && ROLLING.has(kind) ? part : -1; if (n >= 0) this.swat[n] = this.time + 1.6; this.emit('parry', r, { k: look, n, sg: r.jabS });
  }
  stumble(r, k, by = -1) { r.stumbT = 0.55; r.speed *= 0.72; r.drift = 0; r.charge = 0; r.chain = 0; r.chainT = 0; r.boostT = 0; this.emit('stumble', r, { k, by }); }

  sideKick(r, sg) {
    this.emit('jab', r, { sg }); r.swing = sg; } // the boot lands a beat later, in stepRacer: time enough to swing back and block it
  landKick(r, sg) {
    const T = this.track; let t = null, best = 5.4;
    for (const o of this.racers) { if (o === r || o.finT || Math.abs(T.delta(r.s, o.s)) > 3.8 || Math.abs(o.y - r.y) > 2.4) continue; const side = (o.d - r.d) * sg; if (side > 0.2 && side < best) { best = side; t = o; } }
    if (!t) { r.speed *= 0.94; return; }
    const o = T.at(t.s, scratch2), push = r.boostT > 0 ? 23 : 17; if (t.trainT > 0 || t.starT > 0) return;
    if (t.jabT > JAB_REST - PARRY && t.jabS === -sg) { for (const [q, w] of [[r, -sg], [t, sg]]) { q.kx -= o.tz * w * 7; q.kz += o.tx * w * 7; q.invT = Math.max(q.invT, 0.5); } t.swing = 0; this.earn(r, 0.25); this.earn(t, 0.25); this.emit('cancel', r, { j: t.i, sg }); return; } // both swung at each other: boots meet, nobody's hurt
    t.kx -= o.tz * sg * push; t.kz += o.tx * sg * push; t.shovT = 0.55; t.shovBy = r.i; this.earn(r, EARN.boot);
    const hard = !this.safe(t) && (t.stumbT > 0 || r.boostT > 0.25); this.emit('jabhit', r, { j: t.i, sg, hard }); this.boost(r, 0.5, 9); // a clean boot pays in speed
    if (!this.safe(t) && t.air <= 0) { t.vy = 5.5; t.y += 0.05; t.air = 0.01; } // booted clean off its hooves
    if (this.safe(t)) return;
    if (!hard && this.truce(t, r.i)) return;
    if (hard) this.hit(t, 'kick', r.i); else { this.stumble(t, 'kick', r.i); t.shovT = 0.55; } // one boot staggers, a boosted or second one unseats
  }

  charge(r, q) { const was = r.charge; r.charge += q; for (let l = 0; l < 3; l++) if (was < DRIFT_LV[l] && r.charge >= DRIFT_LV[l]) this.emit('charge', r, { lv: l + 1 }); }

  stepRacer(r, inp, dt, lead) {
    let T = this.track.on(r);
    for (const k of ['boostT', 'spinT', 'invT', 'starT', 'trainT', 'lassoT', 'roped', 'stumbT', 'tapT', 'chainT', 'trickT', 'shovT', 'gatT', 'rideT']) if (r[k] > 0) r[k] = Math.max(0, r[k] - dt);
    if (r.trainT > 0.45 && !this.predict && this.racers.length > 1 && r.place <= (this.racers.length > 4 ? 3 : this.racers.length > 2 ? 2 : 1)) { if (this.time - (r.railAt ?? -9) > 1.7) r.trainT = 0.45; else r.whoa = 1; } else r.whoa = 0; // it drops you into the fight, not past it
    if (r.trainT > 0) r.rode = 1; else if (r.rode) { r.rode = 0; r.invT = Math.max(r.invT, 1.8); r.vaultT = 1.45; this.boost(r, 1.4, 14); } // it spits you out at speed, and nothing touches you until you're back in the saddle
    if (r.vaultT > 0) r.vaultT -= dt;
    if (r.boostT <= 0) r.boostV = 0; if (r.chainT <= 0 && !r.drift) r.chain = 0;
    if (r.dropT > 0) return this.falling(r, dt);
    // LEFT BEHIND: the horse gets its wind back, up to one kick, quicker the further adrift you are. Someone always has something to spend.
    if (r.kick < 1 && (r.need || 0) > 25 && !r.down && !r.finT) this.earn(r, Math.min(1 - r.kick, dt / lerp(...REFILL, clamp((r.need - 25) / (FAR - 25), 0, 1))));
    let steer = clamp(inp.steer || 0, -1, 1), drift = !!inp.drift, brake = !!inp.brake, go = !!inp.go; const raw = drift; let tap = drift && !r.wasDrift;
    r.flags = (drift ? 1 : 0) | (brake ? 2 : 0) | (inp.assist ? 4 : 0) | (inp.held ? 8 : 0) | (go ? 16 : 0);
    // LASSO. While you've got one on something every tap hauls in rope, and the more rope the faster you come. So the button does nothing else.
    const roping = r.lassoT > 0 && !r.down; if (roping) { if (tap) { r.reel = Math.min(1, r.reel + 0.21); this.emit('reel', r, { p: Math.round(r.reel * 10) }); } r.reel = Math.max(0, r.reel - dt * 0.42); drift = tap = false; r.pressT = 0; } else r.reel = 0;
    const grounded = r.air <= 0, o = T.at(r.s, scratch);
    const ahead = T.yaw[(r.idx + Math.round(3 + r.speed * 0.16)) % T.N];

    let rail = 0;
    if (r.trainT > 0) { // the train follows the trail by itself; your thumb slides it from side to side
      const tgt = T.at(r.s + 5 + Math.min(r.speed, 54) * 0.16, scratch2), lane = steer * Math.max(0, tgt.hw - 2.5), want = Math.atan2(tgt.x - tgt.tz * lane - r.x, tgt.z + tgt.tx * lane - r.z);
      rail = clamp(-wrapAngle(want - r.yaw) * 7, -4, 4); steer = clamp(rail / 2, -1, 1); drift = false; brake = false; go = true;
    }
    if (r.rideT > 0 && r.trainT <= 0 && !r.down) { const lane = clamp(r.d + steer * 6, -o.hw + 3, o.hw - 3), tg = T.at(r.s + 6 + r.speed * 0.2, scratch2), want = Math.atan2(tg.x - tg.tz * lane - r.x, tg.z + tg.tx * lane - r.z); rail = clamp(-wrapAngle(want - r.yaw) * 6, -3.4, 3.4); drift = false; } // ROCKET SADDLE holds the trail, you pick the lane
    if (r.spinT > 0) steer *= 0.3;
    { const v = r.drift ? 9 : steer * r.steer < 0 || Math.abs(steer) < Math.abs(r.steer) ? 40 : 26; r.steer += clamp(steer - r.steer, -dt * v, dt * v); } // quick to answer, quicker still to change its mind

    // DRAGGED. You still race and still steer; tap fast to haul yourself back into the saddle.
    if (r.down) {
      if (r.spinT <= 0) { r.grab += dt * (0.1 + 0.32 * clamp((r.need || 0) / FAR, 0, 1)); if (tap && r.tapT <= 0) { r.grab += 0.17; r.tapT = 0.07; this.emit('grab', r); } }
      if (r.grab >= 1 && r.air <= 0) { r.down = 0; r.grab = 0; r.invT = 3; this.boost(r, 0.8, 11); this.emit('mount', r); }
    }
    const able = r.spinT <= 0 && r.stumbT <= 0 && !r.down;
    // KICK. Same thumb: a quick tap on the ground puts the heels in, if you've earned one.
    if (tap) r.pressT = able && r.air <= 0.05 && r.trainT <= 0 ? 0.001 : 0; else if (drift && r.pressT > 0) r.pressT += dt;
    // SIDE KICK. Swipe left or right: a boot into whoever is alongside. Miss and you lose a step.
    if (r.jabT > 0) r.jabT = Math.max(0, r.jabT - dt); if (r.hopT > 0) r.hopT = Math.max(0, r.hopT - dt);
    if (r.swing && r.jabT <= JAB_REST - SWING) { const sg = r.swing; r.swing = 0; if (able && !this.predict && !r.finT) this.landKick(r, sg); }
    if (inp.jab !== undefined && inp.jab !== r.jabPrev) { const first = r.jabPrev === undefined; r.jabPrev = inp.jab; r.pressT = 0; if (!first && able && r.jabT <= 0 && r.trainT <= 0 && !(r.vaultT > 0) && !r.finT) { r.jabT = JAB_REST; r.jabS = inp.jab & 1 ? 1 : -1; this.sideKick(r, r.jabS); } }
    // JUMP. Only straight after a kick, so there's no hopping along on the spot.
    if (tap && able && r.hopT > 0 && r.air <= 0 && r.trainT <= 0) { r.hopT = 0; r.pressT = 0; r.vy = 8.8; r.y += 0.05; r.air = 0.01; r.hopped = 1; r.drift = 0; r.charge = 0; this.emit('jump', r, { k: 'kick' }); }
    if (inp.use !== undefined && inp.use !== r.usePrev) { r.usePrev = inp.use; r.pressT = 0; } // that press was a swipe for the item
    if (!drift && r.pressT > 0) { if (r.pressT < TAP && r.kick >= 1 && able) { r.kick -= 1; r.hopT = HOP_WAIT; r.speed += 3; this.boost(r, 1.05, 11); this.emit('kick', r); } else if (r.pressT < TAP && r.kick < 1 && able && r.invT < 2.5) { r.speed *= 0.94; this.emit('dry', r); } r.pressT = 0; } // nag a horse with nothing banked and it sulks
    // TRICKS. Only in the air, always landed. More tricks, more speed.
    if (tap && able && r.air > 0.05 && r.trickT <= 0 && r.trick < 3) { r.trick++; r.trickT = TRICK_T; r.stunts = (r.stunts || 0) + 1; const left = this.airLeft(r); this.emit('trick', r, { n: r.trick, k: pickStunt(left, r.stunts, r.i), t: left }); }
    // DRIFT. No hop: hold and turn, and you're straight in. Let go for the burst. Greed loses the lot.
    if (drift && !r.drift && able && grounded && Math.abs(r.steer) > 0.25 && r.speed > 17 && r.hold <= 0) { r.drift = Math.sign(r.steer); r.charge = 0; }
    r.hold = drift ? r.hold : 0;
    if (r.drift && r.charge >= OVERCOOK) { this.stumble(r, 'overcook'); r.hold = 1; }
    if (r.drift && (!drift || r.speed < 13)) {
      const lv = r.charge >= DRIFT_LV[2] ? 3 : r.charge >= DRIFT_LV[1] ? 2 : r.charge >= DRIFT_LV[0] ? 1 : 0;
      if (lv && !drift) { r.chain = Math.min(5, r.chain + 1); r.chainT = 2.4; const c = r.chain - 1; this.earn(r, EARN.slide[lv]); this.boost(r, [0, 0.6, 1.1, 1.8][lv] + c * 0.1, [0, 11, 14, 17][lv] + c * 0.6); this.emit('boost', r, { k: 'slide', lv, chain: r.chain }); }
      r.drift = 0; r.charge = 0;
    }
    // Only a real bend winds up the charge, so wiggling down a straight earns next to nothing.
    if (r.drift && r.air <= 0) { const bend = clamp(-o.curv * r.drift * 55, 0, 1); this.charge(r, dt * (0.12 + bend * (0.62 + 0.55 * Math.max(0, r.steer * r.drift))) * (1 + 0.13 * r.chain)); }
    r.wasDrift = raw ? 1 : 0;
    const flying = r.air > 0 && !r.drift && r.y - r.gy > 0.6;

    // Turning. Positive steer = right = decreasing yaw.
    const sp = r.speed, tight = sp < 24 ? 1 + (24 - sp) / 40 : 1;
    // In a slide the thumb still decides the line: neutral drifts gently in, full lean tightens it, leaning away eases you back out. Kept calmer than riding: small thumb moves make small changes.
    const wide = 1 - 0.14 * clamp((sp - 25) / 15, 0, 1); // hooves alone will hold a bend, but they scrub off pace doing it: sliding is the quick way round
    let w = r.drift ? r.drift * (0.42 + (r.steer * r.drift > 0 ? 1.85 : 0.8) * bow(r.steer) * r.drift) : bow(r.steer) * 2.4 * tight * wide - (grounded && r.spinT <= 0 && Math.abs(wrapAngle(r.yaw - o.yaw)) < 1 ? FOLLOW * o.curv * sp : 0);
    if (r.trainT > 0 || (r.rideT > 0 && !r.down)) w = rail;
    if (r.drift && inp.assist) w += (clamp(-wrapAngle(ahead - r.yaw) * 2.4, -1.6, 1.6) - w) * 0.35; // helping hand follows the bend
    if (sp < 4) w *= sp / 4;
    if (flying) w *= 0.6; if (r.stumbT > 0) w *= 0.5;
    r.yaw = wrapAngle(r.yaw - w * dt);
    // HORSE SENSE: let the reins go slack and it straightens up along the trail by itself, so you only steer when you mean to.
    if (!r.drift && grounded && r.spinT <= 0 && !r.down && r.trainT <= 0) r.yaw = wrapAngle(r.yaw + clamp(wrapAngle(ahead - r.yaw), -0.5, 0.5) * 1.1 * Math.max(0, 1 - Math.abs(steer) / 0.25) * dt);
    if (inp.assist && r.spinT <= 0) { // gentle trail-sense for phone players
      const rel = wrapAngle(ahead - r.yaw), idle = 1 - Math.min(1, Math.abs(steer) / 0.3);
      r.yaw = wrapAngle(r.yaw + clamp(rel, -0.6, 0.6) * 1.5 * idle * dt);
      const out = r.d / o.hw, heading = -wrapAngle(r.yaw - o.yaw); // + = pointing right
      if (Math.abs(out) > 0.72 && heading * out > 0) r.yaw = wrapAngle(r.yaw + Math.sign(out) * Math.min(1, (Math.abs(out) - 0.72) * 3) * Math.min(1, Math.abs(heading) * 3) * 1.1 * dt);
    }
    // ICE: a galloping horse skates straight on. Slide it, hooves dug in, and it bites.
    const slick = r.air <= 0 && T.icy(r.s, r.d);
    const grip = r.trainT > 0 ? 18 : flying ? 1.2 : slick ? (r.drift ? 6 : 1.9) : r.drift ? 7.5 : 20;
    // SIDESTEP: on firm ground the horse steps across the moment you lean, before its head has come round. That's what makes a swerve snap.
    const step = r.air > 0 || r.drift || r.down || slick || r.trainT > 0 || r.spinT > 0 || r.stumbT > 0 ? 0 : 0.11 * r.steer * Math.min(1, sp / 20);
    r.vyaw = wrapAngle(r.vyaw + wrapAngle(r.yaw - step - r.vyaw) * (1 - Math.exp(-grip * dt)));

    // Speed.
    const off = Math.abs(r.d) > o.hw + 0.3 && grounded;
    let max = TOP * (r.mult || 1) * (1 - 0.16 * r.steer * r.steer * (r.drift ? 0 : 1)) * (1 + (r.bot ? 0.045 : this.twisty) * clamp(((r.need || 0) - 18) / FAR, 0, 1)) - o.slope * 14, rate = 0.95;
    if (off && r.starT <= 0) max *= r.down ? 0.7 : 0.55;
    // RIVER: the bright water is the current and it carries you. Everywhere else you're wading.
    if (T.wet[r.idx % T.N] && r.air <= 0 && r.starT <= 0) { if (Math.abs(r.d - T.flow(r.s)) < T.FLOW) { max += 7; rate = 1.7; } else { max -= 5; rate = 1.3; } }
    // SOFT GROUND: sand drags you under and lava gives you the hot foot. Go round, or go over.
    const soft = r.air <= 0 && r.starT <= 0 && r.trainT <= 0 && T.sink.length ? T.sunk(r.s, r.d) : ''; if (soft) { if (soft === 'sand') { max *= 0.52; if (r.speed > max) rate = 3; r.drift = 0; } else if (r.invT <= 0 && !r.down) { this.stumble(r, 'lava'); r.invT = 1.4; r.vy = 8; r.y += 0.05; r.air = 0.01; } }
    // GALES shove you across the ridge. Dig in with a slide and you hold your ground; get caught in the air and you don't.
    if (T.gusty[r.idx % T.N] && r.trainT <= 0) { const g = T.gust(this.time).push * (r.drift ? 9 : r.air > 0 ? 40 : 29) * dt; r.kx -= o.tz * g; r.kz += o.tx * g; }
    if (this.rule?.rider) { const v = this.rule.rider(this, r, dt, o, T) || 0; if (v) { max += v; if (v > 0) rate = Math.max(rate, 2.4); } } // the one thing only this course does
    if (r.draft > 0.1) max += DRAFT.pull * Math.min(1, r.draft / 0.6);
    if (r.starT > 0) { max += 8; rate = 2; }
    if (r.boostT > 0) { max += r.boostV; rate = 4.5; }
    if (r.trainT > 0) { let bend = 0; for (let q = 0; q <= 56; q += 8) bend = Math.max(bend, Math.abs(T.at(r.s + q, scratch2).curv)); max = r.trainT < 0.5 || r.whoa ? TOP + 8 : TRAIN.top - 30 * clamp(bend * 20, 0, 1); rate = 3.4; }
    if (r.roped > 0) max *= 0.95; // it's about you getting there, not them slowing down
    if (r.lassoT > 0) {
      const t = r.lassoTo >= 0 ? this.racers[r.lassoTo] : null, post = r.lassoTo === -2, gap = t ? t.prog - r.prog : post ? T.delta(r.s, r.ancS) : -99;
      if ((!t && !post) || t?.finT || r.down) { r.lassoT = 0; r.lassoTo = -1; } else {
        max += 4 + 24 * r.reel; rate = 3.4; if (t) t.roped = 0.15;
        if (t && gap < 12 && gap > -1 && Math.abs(t.d - r.d) < 2.6) { const sg = r.d === t.d ? (r.d > 0 ? -1 : 1) : Math.sign(r.d - t.d), room = Math.abs(t.d + sg * 3) < o.hw - 1 ? sg : -sg; r.kx -= o.tz * room * 46 * dt; r.kz += o.tx * room * 46 * dt; } // swing out so you go past, not into the back of them
        if (gap < (t ? -0.5 : 2)) { const k = Math.min(1, r.reel + 0.25); r.lassoT = 0; r.lassoTo = -1; this.boost(r, 0.6 + 0.8 * k, 11 + 7 * k); this.emit('boost', r, { k: 'sling' }); } // past it: let go and fly
      }
    } else r.lassoTo = -1;
    if (!go && r.boostT <= 0 && r.trainT <= 0) { max = Math.min(max, COAST); rate = 1.15; }
    if (brake) { max = 6; rate = 1.8; }
    if (r.down) { max = Math.min(max, CANTER); rate = 1.6; }
    if (r.stumbT > 0) { max = Math.min(max, 22); rate = 1; }
    if (r.spinT > 0) { max = Math.min(max, 13); rate = 1.6; }
    if (r.speed > max) rate = off ? 2.4 : (r.trainT > 0 ? 4 : Math.min(rate, 1.5)) + (brake || r.spinT > 0 ? 1 : 0) - (r.down ? 0.6 : 0);
    if (r.air > 0) rate = r.speed < max ? rate * 0.3 : r.trick && r.hopped === BIG ? 0 : 0.4; // nothing slows you down up there, least of all a trick
    r.speed += (max - r.speed) * (1 - Math.exp(-rate * dt)); if (r.speed < 0) r.speed = 0;

    r.kx *= Math.exp(-5 * dt); r.kz *= Math.exp(-5 * dt);
    r.x += (Math.sin(r.vyaw) * r.speed + r.kx) * dt; r.z += (Math.cos(r.vyaw) * r.speed + r.kz) * dt;
    const oldS = r.s;
    let q = T.locate(r.x, r.z, r.idx, scratch);
    const O = this.across(T, q.near, q.s); if (O) { const p = O.locate(r.x, r.z, q.near, scratch3, 14); if (Math.abs(p.d) / p.hw < Math.abs(q.d) / q.hw - 0.04) { r.way = O.id; T = O; q = Object.assign(scratch, p); } }
    if (T.id && !T.has(q.s)) { r.way = 0; T = this.track; q = T.locate(r.x, r.z, q.near, scratch, 14); }
    if (r.way && r.open && !T.open[q.near] && (q.s - T.s0 + T.length) % T.length < T.span * T.length / 2) this.emit('fork', r, { way: r.way }); r.open = !!O; // committed
    const reach = O && Math.sign(T.open[q.near]) === Math.sign(q.d) ? Math.abs(T.open[q.near]) : 0;

    // Fences and rock walls: slide along, never stick.
    const lim = Math.max(reach, q.d > 0 ? q.wallR : q.wallL) - 0.7;
    if (Math.abs(q.d) > lim) {
      const side = Math.sign(q.d), push = Math.abs(q.d) - lim;
      r.x += q.tz * side * push; r.z -= q.tx * side * push;
      const into = -wrapAngle(r.vyaw - q.yaw) * side; // how hard we're driving into the wall
      if (r.shovT > 0 && (r.kx * q.tz - r.kz * q.tx) * -side > 3.5 && this.hit(r, 'wall', r.shovBy)) r.shovT = 0; // shoved into the fence
      if (into > 0) {
        const a = Math.min(into, 1.5);
        if (a > 0.25 && r.speed > 14) this.emit('bump', r, { v: r.speed * Math.sin(a) });
        r.speed *= 1 - 0.45 * Math.sin(a);
        const face = Math.abs(into) > Math.PI / 2 ? q.yaw : q.yaw + side * 0.05; // turned right round: point back up the trail
        r.vyaw = wrapAngle(face); r.yaw = wrapAngle(r.yaw + wrapAngle(face - r.yaw) * (into > 1.6 ? 1 : 0.35));
        const kn = 3 + r.speed * 0.08; r.kx = q.tz * side * kn; r.kz = -q.tx * side * kn;
        if (a > 0.3) { r.drift = 0; r.charge = 0; r.chain = 0; if (r.boostT > 0.1) r.boostT = 0.1; }
      }
      q = T.locate(r.x, r.z, r.idx, scratch);
    }
    r.idx = q.near; r.s = q.s; r.d = q.d; r.prog += T.delta(oldS, q.s);
    const over = this.overHole(T, r);

    // Height, ramps, landings.
    const road = q.y + q.bank * q.d, g = r.gy = r.trainT > 0 ? Math.max(T.ground(q), road) : T.ground(q); // the train lays its own track over a hole
    if (g < -50 && r.air <= 0) { r.air = 0.01; r.vy = over ? Math.max(r.vy, 8) : Math.max(0, r.vy * 0.5); if (over) r.hopped = BIG; } // nothing underneath any more
    const lift = over && r.air > 0 ? this.carry(T, r, over, q, dt) : 1e9;
    if (r.air > 0 && !over && r.y < road - 1.7) { r.dropT = 1; r.drift = 0; r.charge = 0; r.boostT = 0; r.trainT = 0; r.trick = 0; r.trickT = 0; r.chain = 0; this.emit('plunge', r); return; }
    if (r.air > 0) {
      const hang = T.hang[r.idx % T.N]; r.vy -= Math.min(lift, this.pull(r, r.vy > 0) * (r.trick && !hang ? YANK : 1)) * dt; if (r.vy < -58) r.vy = -58; r.y += r.vy * dt; r.air += dt;
      if (r.y <= g && r.vy <= 6) {
        const big = r.air > 0.34, thud = -r.vy, did = r.trick, flew = r.hopped === BIG && big; r.y = g; r.air = 0; r.vy = 0;
        if (r.trick) { const n = r.trick; r.trick = 0; r.trickT = 0; const hop = r.hopped === 1; if (!hop) this.earn(r, EARN.trick * n); if (flew) { this.boost(r, FLIGHT.trick[0] + (n - 1) * FLIGHT.more, FLIGHT.trick[1]); if (!r.down) r.speed = Math.max(r.speed, TOP + FLIGHT.trick[1] - 1); } else this.boost(r, (hop ? 0.1 : 0.6) + n * (hop ? 0.12 : 0.35), 12 + n * 1.5); this.emit('boost', r, { k: 'trick', n }); } else if (flew && !r.down) { this.boost(r, ...FLIGHT.bare); this.emit('boost', r, { k: 'air' }); }
        r.hopped = 0; if (big) { this.emit('land', r, { v: Math.round(thud), n: did }); if (did && !this.predict) this.stomp(r); }
      }
    } else {
      const climb = (g - r.y) / dt;
      if (r.vy > 3.5 && climb < r.vy - 5) { r.air = 0.01; if (!T.hang[r.idx % T.N]) r.vy = Math.min(13, r.vy * POP); const ramp = T.ramps.some((p) => { const a = (p.way | 0) !== T.id ? ELSEWHERE : T.delta(p.s, r.s); return a > -1 && a < p.len + 4 && Math.abs(r.d) < p.w + 1; }), cliff = T.glide[r.idx % T.N], hole = T.hang[r.idx % T.N]; if (hole) r.vy = Math.max(r.vy, 11.5);
        r.hopped = ramp || cliff || hole ? BIG : 0; if (ramp || cliff) { r.speed = Math.max(r.speed, Math.min(r.speed + (cliff && !hole ? BLAST : RIP), 56), hole ? 45 : 0); this.emit('rip', r, { k: hole ? 'hole' : cliff ? 'cliff' : 'ramp' }); }
        r.y += r.vy * dt; this.emit('jump', r); if (ramp) this.earn(r, EARN.ramp); }
      else { r.vy = clamp(climb, -20, 14); r.y = g; }
    }

    // Logs: hit one at a gallop and it throws you into the air. Dawdle and you trip over it.
    const passed = (s) => { const a = T.delta(oldS, s), b = T.delta(q.s, s); return a >= 0 && b < 0 && a < 8; };
    for (const h of T.hurdles) if ((h.way | 0) === T.id && passed(h.s) && Math.abs(r.d - h.d) < h.w + 0.5 && r.air <= 0) {
      if (r.speed > 25 && !r.down) { r.vy = LAUNCH; r.air = 0.01; r.drift = 0; r.charge = 0; this.emit('jump', r); this.emit('clear', r); }
      else if (r.starT <= 0 && r.trainT <= 0 && r.invT <= 0 && !r.down) this.stumble(r, 'log');
    }
    // Barrels: go round them.
    for (let c = 0; c < T.barrels.length; c++) {
      const b = T.barrels[c]; if (this.barrelT[c] > 0) continue;
      if (!this.predict && r.air < 0.03 && (b.x - r.x) ** 2 + (b.z - r.z) ** 2 < 1.9) { this.barrelT[c] = 5; this.emit('barrel', r, { c }); if (r.starT <= 0 && r.trainT <= 0) { r.speed *= 0.72; r.drift = 0; r.charge = 0; } }
    }
    // Slide tight past the inside of a bend and the slide charges faster.
    for (const k of T.corners) if (passed(k.apex) && r.drift === k.side && r.d * k.side > q.hw - 5) { this.charge(r, 0.3); this.emit('apex', r); }
    // Cattle, mine carts, the night train.
    for (let n = 0; n < this.parts.length; n++) {
      const h = this.parts[n]; if (this.swat[n] > this.time || (h.way | 0) !== T.id) continue;
      const ds = Math.abs(this.gap(h, r)); if (h.type === 'shroom') { if (r.air <= 0 && ds < 4 && r.trainT <= 0 && !r.down && (h.x - r.x) ** 2 + (h.z - r.z) ** 2 < 7.5) { r.vy = 13; r.y += 0.05; r.air = 0.01; r.hopped = BIG; r.drift = 0; r.charge = 0; this.emit('boing', r); } continue; }
      if (h.type === 'tree') { if (h.falls && ds < 1.7 && r.d > h.lo - 0.6 && r.d < h.hi + 0.6) { if (h.crush) this.hit(r, 'tree', -1, h.look); else if (r.air <= 0 && r.speed > 16 && r.trainT <= 0) { r.vy = LAUNCH; r.y += 0.05; r.air = 0.01; r.hopped = 0; r.drift = 0; r.charge = 0; this.emit('jump', r, { k: 'log' }); this.emit('clear', r); } else if (r.air <= 0) this.hit(r, 'log'); } continue; }
      if (h.type === 'log') { const near = Math.abs(r.d - h.d) < h.w + 0.5; // the horse sees it coming and jumps it, so you can trick off it. Only a dawdler trips.
        if (near && r.air <= 0 && r.speed > 16 && r.trainT <= 0 && Math.abs(this.gap(r, h)) < 1.4 + r.speed * 0.09 && this.gap(r, h) > -0.5) { r.vy = LAUNCH; r.y += 0.05; r.air = 0.01; r.hopped = 0; r.drift = 0; r.charge = 0; this.emit('jump', r, { k: 'log' }); this.emit('clear', r); }
        else if (near && ds < 1.3 && r.y - h.y < 1.1 && r.air <= 0) this.hit(r, 'log', -1, 'log', n); continue; }
      if (h.type === 'vent') { if (h.on && r.air <= 0 && ds < 4 && (h.x - r.x) ** 2 + (h.z - r.z) ** 2 < h.w * h.w) { r.vy = 14; r.air = 0.01; r.hopped = BIG; r.drift = 0; r.charge = 0; this.emit('vent', r); } continue; }
      if (h.type === 'worm') { if (ds < h.r + 0.6 && r.y - h.y < 3 && ((h.inA && Math.abs(r.d - h.dA) < h.r + 0.5) || (h.inB && Math.abs(r.d - h.dB) < h.r + 0.5))) this.hit(r, 'worm'); continue; }
      if (h.type === 'strike') { if (h.on && ds < h.r + 0.6 && (h.x - r.x) ** 2 + (h.z - r.z) ** 2 < (h.r + 0.5) ** 2 && r.y - h.y < 6) this.hit(r, 'strike', -1, h.look); continue; }
      if (ds > 6 || !h.r) continue;
      if ((h.type === 'bull' || h.type === 'cow') && r.air > 0.03) { // sail over the stampede and it pays
        if (!this.predict && (r.vaultT ?? -9) < this.time - 1 && (h.x - r.x) ** 2 + (h.z - r.z) ** 2 < (h.r + 2.2) ** 2 && r.y - h.y < 9) { r.vaultT = this.time; this.earn(r, EARN.vault); this.boost(r, 1.1, 14); this.emit('boost', r, { k: 'vault' }); }
        continue;
      }
      if (h.type === 'train') { if (h.running && ds < h.r + 0.9 && r.d < h.front + 0.8 && r.d > h.back - 0.8 && r.y - h.y < 4) this.hit(r, 'train'); }
      else if ((h.x - r.x) ** 2 + (h.z - r.z) ** 2 < (h.r + 0.7) ** 2 && r.y - h.y < 1.7) this.hit(r, h.type, -1, h.look, n);
    }

    // Boost strips and item crates.
    if (r.air <= 0) for (const p of T.pads) { const ds = this.gap(p, r); if (ds > -1 && ds < p.len && Math.abs(r.d - p.d) < p.w + 0.6 && r.spinT <= 0) { if (r.boostT < 0.5) this.emit('boost', r, { k: 'pad' }); this.boost(r, 0.95, 15); } }
    if (!this.predict && !r.finT && !(this.time - r.boxAt < 0.3)) for (let b = 0; b < T.boxes.length; b++) { // one from a row, never two
      if (this.boxT[b] > 0) continue; const c = T.boxes[b], dx = c.x - r.x, dz = c.z - r.z;
      if (dx * dx + dz * dz < CRATE.reach ** 2 && r.y - c.y < 4) { this.boxT[b] = CRATE.back; r.boxAt = this.time; this.emit('box', r, { b }); this.earn(r, EARN.box); if (!r.item && r.rollT <= 0) r.rollT = 1.25; break; }
    }
    if (r.item === ITEM.train && !this.predict && !r.finT) { r.offT = r.place === this.racers.length ? 0 : (r.offT || 0) + dt; if (r.offT > 1.5) this.swapTrain(r); } // climb out of last with one in hand and it leaves without you
    if (r.rollT > 0) {
      r.rollT -= dt;
      if (r.rollT <= 0) {
        if (this.predict) r.rollT = 0.001; else {
          r.rollT = 0; const busy = this.ents.some((e) => e.type === E.DEVIL);
          // THE GOAT. Only ever offered to whoever is dead last, and mostly once somebody has run away with it.
          const gap = Math.max(...this.racers.map((q) => (q.finT ? -1e9 : q.prog))) - r.prog, n = this.racers.length, goat = r.place === n && n > 2 && this.time > 20 && !this.ents.some((e) => e.type === E.GOAT) && this.rand() < clamp((gap - 110) / 420, 0.03, 0.6);
          r.item = goat ? ITEM.goat : pickItem(r.place, this.racers.length, this.rand, { devil: busy || this.time < 20, train: !this.trainOk(r), lasso: !this.reach(r), mine: LOCAL[this.track.def.id] }, clamp((r.need || 0) / FAR, 0, 1)); r.itemN = ITEMS[r.item].n || 1; this.emit('item', r, { item: r.item });
        }
      }
    }
    if (!this.predict) {
      const use = inp.use ?? r.useSeen;
      if (r.gatT > 0 && !r.finT) { const k = Math.floor((1.7 - r.gatT) * 11); while ((r.gatN ?? 0) <= k) { r.gatN = (r.gatN ?? 0) + 1; this.shoot(r, r.gatF, r.gatF < 0 ? -58 : r.speed + 78, this.aim(r, r.gatF, 65), 0, (this.rand() - 0.5) * 9); this.emit('gat', r, { face: r.gatF }); } }
      if (use !== r.useSeen) { r.useSeen = use; r.aft = inp.back ? 1 : 0; if (r.item && !r.down && !r.finT && !r.trail) { if (inp.held && !inp.back && TRAILS.has(ITEMS[r.item].id)) { r.trail = 1; this.emit('trail', r); } else this.use(r); } }
      else if (r.trail && !inp.held) { r.trail = 0; if (r.item && !r.down) this.use(r); }
      // Drafting
      let tail = false; if (r.speed > 25 && r.trainT <= 0 && !r.down && !r.finT) for (const t of this.racers) { if (t === r || t.finT || t.down || (t.way | 0) !== T.id) continue; const gap = t.prog - r.prog; if (gap > DRAFT.from && gap < DRAFT.to && Math.abs(t.d - r.d) < DRAFT.wide + gap * 0.03) { tail = true; break; } }
      r.draft = r.draft < 0 ? Math.min(0, r.draft + dt) : clamp(r.draft + (tail ? dt / DRAFT.fill : -dt * 1.5), 0, 1); // below zero = getting your breath back after the last one
      if (r.draft >= 1) { r.draft = -DRAFT.rest; r.speed += 3; this.boost(r, 1.05, 11); this.emit('boost', r, { k: 'draft' }); } // the same as one kick, and it costs you nothing
      // ELBOWS. Ride right alongside somebody and your kicks fill up: the scrum is the place to be.
      if (r.speed > 24 && !r.down && this.racers.some((t) => t !== r && !t.finT && (t.way | 0) === T.id && Math.abs(t.prog - r.prog) < 6 && Math.abs(t.d - r.d) < 5)) this.earn(r, dt * 0.09);
      // Unstick anyone who somehow stops dead.
      r.stuck = r.speed < 3 && r.spinT <= 0 && !brake && go ? r.stuck + dt : 0;
      if (r.stuck > 2) { const p = T.place(r.s, 0); r.x = p.x; r.z = p.z; r.y = p.y; r.yaw = r.vyaw = p.yaw; r.d = 0; r.speed = 12; r.stuck = 0; r.invT = 1.5; }
      const fin = this.laps * T.length;
      if (!r.finT && r.prog >= fin) { r.finT = this.time; r.auto = true; r.gatT = r.rideT = 0; r.item = 0; r.trail = 0; r.rollT = 0; this.rank(); this.emit('finish', r, { place: r.place }); }
      const lp = this.lap(r); if (r.lapSeen === undefined) r.lapSeen = 1; if (lp > r.lapSeen && !r.finT) { r.lapSeen = lp; this.emit('lap', r, { lap: lp, last: lp === this.laps }); }
    }
  }

  // JUMPS OVER A HOLE ALWAYS LAND. The hole you're flying over (or about to), if any.
  overHole(T, r) { for (const h of T.gaps) if (T.delta(h.s0, r.s) > -0.5 && T.delta(r.s, h.s1) > -0.5) return h; return null; }
  // Works out what it takes to touch down past the far lip from here: never slower than CROSS, only as much gravity as you can afford, and drawn back in between the rails. A good run flies as it always did.
  carry(T, r, h, q, dt) {
    if (r.speed < CROSS) r.speed = Math.min(CROSS, r.speed + 160 * dt); const turn = wrapAngle(q.yaw - r.vyaw), k = 1 - Math.exp(-5 * dt); r.vyaw = wrapAngle(r.vyaw + turn * k); r.yaw = wrapAngle(r.yaw + wrapAngle(q.yaw - r.yaw) * k * 0.6);
    const far = T.at((h.s1 + 4) % T.length, scratch2), room = Math.max(1, Math.min(q.hw, far.hw) - 2.2), out = Math.abs(q.d) - room; if (out > 0) { const m = -Math.sign(q.d) * Math.min(out, 26 * dt); r.x -= q.tz * m; r.z += q.tx * m; }
    const t = Math.max(0.05, (T.delta(r.s, h.s1) + 4) / Math.max(18, r.speed * Math.cos(turn))), need = far.y + 0.6 - r.y; let g = 2 * (r.vy * t - need) / (t * t); if (g < 4) { r.vy += Math.min((need + 2 * t * t) / t - r.vy, 150 * dt); g = 4; } return g;
  }

  // Rode off the edge or came up short on a jump: a long drop, then back on the trail past the hole with the pace gone.
  falling(r, dt) {
    const T = this.track.on(r); r.dropT -= dt; r.vy -= G * dt; r.y += r.vy * dt; r.x += Math.sin(r.vyaw) * r.speed * 0.5 * dt; r.z += Math.cos(r.vyaw) * r.speed * 0.5 * dt; r.air += dt;
    if (r.dropT > 0) return;
    let s = r.s; for (const g of T.gaps) if (T.delta(g.s0 - 14, s) > 0 && T.delta(s, g.s1 + 2) > 0) s = g.s1 + 7;
    const p = T.place(s, 0); r.prog += T.delta(r.s, p.s); Object.assign(r, { dropT: 0, x: p.x, y: p.y, z: p.z, yaw: p.yaw, vyaw: p.yaw, s: p.s, d: 0, idx: Math.round(p.s / T.ds) % T.N, air: 0, vy: 0, speed: 9, down: 0, grab: 0, spinT: 0, stumbT: 0, hopT: 0, hopped: 0, invT: 1.6, kx: 0, kz: 0 }); this.emit('back', r);
  }

  // THE RAGING BULL (id `train`, it used to be a locomotive) is for dead last and nobody else: to be given one, and to fire it. One on the trail at a time, and a long wait before the same rider gets another.
  trainOk(r) { const n = this.racers.length; return n > 1 && r.place === n && this.time > 15 && this.time > (r.railAt ?? -1e9) + TRAIN.rest && !this.racers.some((q) => q !== r && (q.trainT > 0 || q.item === ITEM.train)); }
  swapTrain(r) { r.offT = 0; r.item = pickItem(r.place, this.racers.length, this.rand, { train: true, lasso: !this.reach(r), mine: LOCAL[this.track.def.id] }, clamp((r.need || 0) / FAR, 0, 1)); r.itemN = ITEMS[r.item].n || 1; this.emit('item', r, { item: r.item }); }

  reach(r) { return this.racers.some((t) => t !== r && !t.finT && t.prog > r.prog && t.prog - r.prog < 75); } // a lasso is only handed out when there's somebody to throw it at

  use(r, aft = r.aft) {
    if (r.item === ITEM.train && r.place !== this.racers.length) { if (!this.predict) this.swapTrain(r); return; }
    const id = ITEMS[r.item].id, T = this.track.on(r), far = clamp((r.need || 0) / FAR, 0, 1); let ok = true, face = aft && BACKWARD.has(id) ? -1 : 1; const bk = face < 0, vsOf = (over) => (bk ? Math.min(-14, r.speed * 0.4 - over) : r.speed + over);
    const nextBack = () => { let best = null; for (const t of this.racers) if (t !== r && !t.finT && t.prog < r.prog && (!best || t.prog > best.prog)) best = t; return best; };
    const nextAhead = () => { let best = null; for (const t of this.racers) if (t !== r && !t.finT && t.prog > r.prog && (!best || t.prog < best.prog)) best = t; return best; };
    const spawn = (type, o) => { if (this.ents.length > 28) { const k = this.ents.findIndex((e) => e.type === E.SNAKE); this.ents.splice(Math.max(0, k), 1); } this.ents.push({ id: this.nextId = (this.nextId % 60000) + 1, type, s: r.s, d: r.d, h: 0, vs: 0, vd: 0, vh: 0, owner: r.i, target: -1, t: 0, way: r.way | 0, ...o }); };
    if (this.rule?.item === id) { ok = this.rule.use(this, r, face, spawn) !== false; }
    const head = -wrapAngle(r.vyaw - T.at(r.s, scratch2).yaw);
    if (id === 'carrot' || id === 'carrots') { this.boost(r, 1.05 + 0.7 * far, 17); this.emit('boost', r, { k: 'carrot' }); }
    else if (id === 'snake') spawn(E.SNAKE, { s: r.s - 4 });
    else if (id === 'tumbleweed') spawn(E.TUMBLE, bk ? { s: r.s - 4, vs: -18 } : { s: r.s + 4, vs: Math.max(48, r.speed + 16), vd: Math.sin(clamp(head, -0.6, 0.6)) * 48 });
    else if (id === 'horseshoe') { const t = bk ? nextBack() : nextAhead(); spawn(E.SHOE, { s: r.s + 3 * face, vs: bk ? -20 : Math.max(56, r.speed + 18), target: t ? t.i : -1 }); }
    else if (id === 'dynamite') spawn(E.TNT, bk ? { s: r.s - 2, h: 2, vs: r.speed * 0.25, vh: 8 } : { s: r.s + 2, h: 2, vs: r.speed + 15, vh: 11, vd: Math.sin(clamp(head, -0.5, 0.5)) * 30 });
    else if (id === 'rocket') { const t = this.aim(r, face, 90); spawn(E.ROCKET, { s: r.s + 3 * face, h: 1.2, vs: bk ? -46 : r.speed + 52, target: t ? t.i : -1, vd: Math.sin(clamp(head, -0.4, 0.4)) * 40 * face }); }
    else if (id === 'keg') spawn(E.KEG, bk ? { s: r.s - 4, vs: 0, t: 10 } : { s: r.s + 4, vs: r.speed + 13, vd: Math.sin(clamp(head, -0.5, 0.5)) * 30 });
    else if (id === 'gatling') { r.gatT = 1.7; r.gatF = face; r.gatN = 0; }
    else if (id === 'saddle') { r.rideT = 1.9 + 2.2 * far; r.stumbT = 0; this.boost(r, r.rideT, 21); this.emit('boost', r, { k: 'saddle' }); }
    else if (id === 'lasso') { const t = bk ? nextBack() : nextAhead(); if (bk) { if (t && r.prog - t.prog < 60 && !this.safe(t)) { this.stumble(t, 'lasso', r.i); t.invT = 1.6; this.boost(r, 1, 14); } else ok = false; } else { // whoever is ahead and in reach; nobody there? Throw it round a post up the trail and sling off that
      if (t && t.prog - r.prog < 85) { r.lassoTo = t.i; r.lassoT = 4; } else { const at = r.s + 62, o = T.at(at, scratch2), sg = o.curv > 0.002 ? -1 : o.curv < -0.002 ? 1 : r.d > 0 ? 1 : -1; r.lassoTo = -2; r.lassoT = 3.2; r.ancS = o.s; r.ancD = sg * (o.hw + 1.6); }
      r.reel = 0.3; r.drift = 0; r.charge = 0; r.stumbT = 0; } }
    else if (ROLLERS[id]) { const R = ROLLERS[id], hw = T.at(r.s, scratch2).hw; for (let k = 0; k < R.n; k++) spawn(E.ROLL, { s: r.s + 6 + k * 3.5, d: R.n > 1 ? clamp(r.d + (k - (R.n - 1) / 2) * 5.5, -hw + 2, hw - 2) : r.d, vs: Math.max(56, r.speed + 20), vd: R.n > 1 ? (k - (R.n - 1) / 2) * 3 : 0 }); }
    else if (id === 'thumper' || id === 'bouncer') { r.y += 0.1; r.vy = 14.5; r.air = 0.01; r.hopped = BIG; r.trick = 0; r.stumbT = 0; r.speed = Math.max(r.speed + 12, 48); this.boost(r, 1.2 + 0.8 * far, 17); this.emit('rip', r, { k: 'cliff' }); this.emit('vent', r); }
    else if (id === 'phantom') { r.invT = 3 + 1.5 * far; r.stumbT = 0; this.boost(r, r.invT, 13); this.emit('boost', r, { k: 'carrot' }); }
    else if (id === 'bolt') { const t = this.racers.filter((q) => q !== r && !q.finT && q.prog > r.prog && q.prog - r.prog < 220).sort((a, b) => a.prog - b.prog)[0]; if (t) spawn(E.BOLT, { s: t.s, d: t.d, target: t.i, way: t.way | 0 }); else { this.boost(r, 1.6, 18); this.emit('boost', r, { k: 'carrot' }); } }
    else if (id === 'star') { r.starT = 6.5; }
    else if (id === 'train') { r.railAt = this.time; r.trainT = clamp(2.4 + (r.need || 0) / 30, 2.4, TRAIN.t); r.drift = 0; r.charge = 0; r.stumbT = 0; r.spinT = 0; r.speed = Math.max(r.speed, 48); }
    else if (id === 'devil') spawn(E.DEVIL, { s: r.s + 5, vs: 78 });
    else if (id === 'goat') spawn(E.GOAT, { s: r.s + 4, vs: 60 });
    else if (id === 'sixshooter') { // two rounds a pull, aimed where the next rider is heading. Swerve after the bang and they miss.
      const t = this.aim(r, face, 75), vs = vsOf(78); for (const k of [0, 1]) this.shoot(r, face, vs, t, k * 4.5, k ? 1.2 : -1.2);
    } else if (id === 'shotgun') { // whoever's close ahead gets it. Nobody there? It goes off backwards and the kick throws you forward.
      const inCone = (q, f) => { const g = this.gap(r, q) * f; return g > -0.5 && g < 19 && Math.abs(q.d - r.d) < 2.2 + g * 0.32 && Math.abs((q.y ?? r.y) - r.y) < 5; }, ahead = !bk && this.racers.some((q) => q !== r && !q.finT && inCone(q, 1)); face = ahead ? 1 : -1;
      for (const q of this.racers) if (q !== r && !q.finT && inCone(q, face) && !this.safe(q)) { const c = T.at(q.s, scratch2), sg = Math.sign(q.d - r.d) || 1; q.kx -= c.tz * sg * 13; q.kz += c.tx * sg * 13; if (q.air <= 0) { q.vy = 6; q.y += 0.05; q.air = 0.01; } this.stumble(q, 'blast', r.i); q.invT = 1.6; q.shovT = 0.55; q.shovBy = r.i; }
      for (const e of this.ents) if (e.type !== E.BULLET && inCone(e, face)) { if (e.type === E.TNT || e.type === E.KEG || e.type === E.ROCKET) this.boom(e); else { const c = T.place(e.s, e.d); this.emit('poof', null, { x: c.x, y: c.y, z: c.z }); } e.dead = 1; }
      if (face < 0) { this.boost(r, 1.1, 16); this.emit('boost', r, { k: 'recoil' }); }
    }
    if (!ok) { this.emit('nope', r); return; }
    this.emit('use', r, { item: r.item, to: r.lassoTo, face });
    if (--r.itemN <= 0) { r.item = 0; r.itemN = 0; }
  }

  // Nearest rider in front (or behind) worth pointing something at, and one bullet aimed at where they'll be.
  aim(r, f, far) { let t = null, best = far; for (const q of this.racers) { const g = this.gap(r, q) * f; if (q !== r && !q.finT && q.dropT <= 0 && g > 2 && g < best) { best = g; t = q; } } return t; }
  shoot(r, f, vs, t, lag = 0, spread = 0) {
    const T = this.track.on(r), head = -wrapAngle(r.vyaw - T.at(r.s, scratch2).yaw); let vd = Math.sin(clamp(head, -0.4, 0.4)) * 60 * f;
    if (t) { const g = this.gap(r, t), eta = clamp(g / ((vs - t.speed) || 1), 0.05, 1.2), side = -Math.sin(wrapAngle(t.vyaw - T.at(t.s, scratch2).yaw)) * t.speed; vd = clamp((t.d + side * eta - r.d) / eta, -45, 45); }
    if (this.ents.length < 40) this.ents.push({ id: this.nextId = (this.nextId % 60000) + 1, type: E.BULLET, s: r.s + (2.5 - lag) * f, d: r.d, h: 1.2, vs, vd: vd + spread, vh: 0, owner: r.i, target: -1, t: 0, way: r.way | 0 });
  }
  coastEnts(dt) { for (const e of this.ents) { e.s += e.vs * dt; e.d += e.vd * dt; if (e.h > 0 || e.vh > 0) { e.vh -= G * dt; e.h = Math.max(0, e.h + e.vh * dt); } } }

  boom(e) {
    const p = this.track.on(e).place(e.s, e.d); const big = e.type === E.KEG ? 1 : 0, R = big ? 100 : e.type === E.ROCKET ? 30 : 56; this.emit('boom', null, { x: p.x, y: p.y, z: p.z, big }); e.dead = 1;
    for (const r of this.racers) { const dx = r.x - p.x, dz = r.z - p.z; if (dx * dx + dz * dz < R) this.hit(r, 'boom', e.owner); }
    for (const f of this.ents) if (f !== e && !f.dead && (f.type === E.TNT || f.type === E.KEG)) { const q = this.track.on(f).place(f.s, f.d); if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < R + 20) this.boom(f); } // one goes, they all go
  }

  stepEnts(dt) {
    for (const e of this.ents) {
      let T = this.track.on(e); if (T.open[Math.floor(e.s / T.ds) % T.N]) { const t = this.racers[e.target], O = this.across(T, Math.floor(e.s / T.ds) % T.N, e.s); if (O && t && this.gap(e, t) === ELSEWHERE && (t.way | 0) === O.id) { e.way = O.id; T = O; } } if (T.id && !T.has(e.s)) { e.way = 0; T = this.track; }
      e.t += dt; e.s += (e.vs / (T.rate ? T.rate[Math.floor(e.s / T.ds) % T.N] : 1)) * dt; e.d += e.vd * dt; e.s = ((e.s % T.length) + T.length) % T.length;
      const q = T.at(e.s, scratch), lim = (e.d > 0 ? q.wallR : q.wallL) - 1;
      if (Math.abs(e.d) > lim) { e.d = Math.sign(e.d) * lim; e.vd *= -1; }
      if (e.type === E.OWN) { this.rule?.ent?.(this, e, dt, T); continue; }
      if (e.type === E.SNAKE) { if (e.t > 45) e.dead = 1; }
      else if (e.type === E.BULLET) { if (e.t > 0.85) e.dead = 1; }
      else if (e.type === E.TUMBLE) { e.h = Math.abs(Math.sin(e.t * 7)) * 0.9; if (e.t > 5) e.dead = 1; }
      else if (e.type === E.SHOE) {
        const t = this.racers[e.target];
        if (t && !t.finT) { const gap = this.gap(e, t) * (e.vs < 0 ? -1 : 1); e.vd = clamp((t.d - e.d) * (gap < 30 ? 5 : 1.5), -26, 26); if (gap < -6) e.target = -1; } else { e.vd = -e.d * 0.4; if (e.t > 3) e.dead = 1; }
        if (e.t > 9) e.dead = 1;
      } else if (e.type === E.ROCKET) { // leans toward its mark, never turns round for it
        const t = this.racers[e.target]; if (t && !t.finT) { const gap = this.gap(e, t) * Math.sign(e.vs); if (gap > 0 && gap < 60) e.vd = clamp((t.d - e.d) * 2.2, -14, 14); else if (gap <= 0) e.target = -1; } else e.vd *= Math.exp(-3 * dt);
        if (e.t > 2.2) { this.boom(e); continue; }
      } else if (e.type === E.KEG) {
        if (e.t < 10) { e.vs *= Math.exp(-0.55 * dt); if (e.t > 1.9) { e.vs = e.vd = 0; e.t = 10; } } else if (e.t >= 14) { this.boom(e); continue; }
      } else if (e.type === E.TNT) {
        if (e.h > 0 || e.vh > 0) { e.vh -= G * dt; e.h += e.vh * dt; if (e.h <= 0) { e.h = 0; e.vh = 0; e.vs = 0; e.vd = 0; e.t = 10; } }
        else if (e.t > 11.1) { this.boom(e); e.dead = 1; }
      } else if (e.type === E.DEVIL) {
        let L = null; for (const r of this.racers) if (!r.finT && (!L || r.prog > L.prog)) L = r;
        if (!L || e.t > 40) { e.dead = 1; continue; }
        const gap = T.delta(e.s, L.s), near = gap > -8 && gap < 45; e.target = L.i;
        e.vs = near ? L.speed + 16 : 78; e.vd = near ? clamp((L.d - e.d) * 6, -30, 30) : Math.sin(e.t * 2.4) * 9;
        if (Math.abs(gap) < 2.6 && Math.abs(L.d - e.d) < 2.6) { if (this.hit(L, 'devil', e.owner) || L.starT > 0 || L.trainT > 0) e.dead = 1; continue; }
      }
      else if (e.type === E.ROLL) { // the trail's own: charges up the road, leans at whoever is next, and doesn't stop for anybody
        const R = ROLLERS[LOCAL[T.def.id]] || ROLLERS.tumblers; e.vs = Math.max(50, e.vs - 5 * dt); let t = null, best = 60; for (const r of this.racers) { const g = this.gap(e, r); if (r.i !== e.owner && !r.finT && g > 0 && g < best) { best = g; t = r; } } if (t && R.n < 2) e.vd += clamp((t.d - e.d) * 3 - e.vd, -30 * dt, 30 * dt); if (R.look === 'snowball') e.h = 0;
        if (e.t > 5) { e.dead = 1; const p = T.place(e.s, e.d); this.emit('poof', null, { x: p.x, y: p.y, z: p.z }); continue; }
        for (const r of this.racers) { if (r.i === e.owner || r.finT || r.down || r.air > 0.12 || Math.abs(this.gap(e, r)) > 2.6 || Math.abs(e.d - r.d) > R.r) continue; if (r.trail) { r.trail = 0; r.item = 0; r.itemN = 0; r.invT = Math.max(r.invT, 0.8); this.emit('block', r); continue; }
          if (this.hit(r, 'tumble', e.owner, R.look)) { const c = T.at(r.s, scratch2), sg = Math.sign(r.d - e.d) || 1; r.kx -= c.tz * sg * 12; r.kz += c.tx * sg * 12; r.shovT = 0.4; r.shovBy = e.owner; } }
        continue;
      } else if (e.type === E.BOLT) { // a mark on the ground follows you, stops, then the sky falls on it. Swerve when it stops.
        const t = this.racers[e.target]; if (!t || t.finT) { e.dead = 1; continue; } if (e.t < 0.9) { e.s = t.s; e.way = t.way | 0; e.vs = 0; e.vd = clamp((t.d - e.d) * 8, -20, 20); e.vh = t.speed; } else if (e.h === 0) { e.h = 0.01; e.s += e.vh * 0.42; e.vs = e.vd = 0; e.vh = 0; }
        if (e.t > 1.32) { e.dead = 1; const p = T.place(e.s, e.d); this.emit('zap', null, { x: p.x, y: p.y, z: p.z }); for (const r of this.racers) if (Math.abs(this.gap(e, r)) < 4 && Math.abs(r.d - e.d) < 3.2) this.hit(r, 'strike', e.owner); } continue;
      }
      else if (e.type === E.GOAT) { // runs past everybody, all the way up to first place, then commits to a line for the last few metres: swerve or jump and it's gone.
        const gone = () => { e.dead = 1; const p = T.place(e.s, e.d); this.emit('poof', null, { x: p.x, y: p.y, z: p.z }); };
        let L = e.lock ? this.racers[e.lock - 1] : null; if (!L) for (const r of this.racers) if (!r.finT && r.i !== e.owner && (!L || r.prog > L.prog)) L = r;
        if (!L || L.finT || e.t > 60) { gone(); continue; } e.target = L.i; const g = T.delta(e.s, L.s), near = g > -6 && g < 45;
        if (e.lock) { e.vd *= Math.exp(-6 * dt); if (g < -5) { gone(); continue; } } else if (g > 0 && g < 8) { e.lock = L.i + 1; e.vs = L.speed + 14; } else { e.vs = near ? L.speed + 6 + g * 0.5 : 74; e.vd = near ? clamp((L.d - e.d) * 2.5, -9, 9) : clamp((Math.sin(e.t * 1.7) * q.hw * 0.5 - e.d) * 2, -9, 9); }
        if (e.lock && Math.abs(g) < 2.6 && L.air > 0.05) { gone(); continue; } // jumped clean over it
        if (Math.abs(g) < 1.9 && (L.way | 0) === (e.way | 0) && Math.abs(L.d - e.d) < 1.5 && L.air < 0.05) { if (L.trail) { L.trail = 0; L.item = 0; L.itemN = 0; this.emit('block', L); } else this.hit(L, 'goat', e.owner); gone(); }
        continue;
      }
      if (e.dead) continue;
      const p = T.place(e.s, e.d), R = e.type === E.DEVIL ? 2.4 : e.type === E.SNAKE ? 1.7 : 1.8;
      for (const r of this.racers) {
        if (r.i === e.owner && (e.type === E.ROCKET || e.t < (e.type === E.SNAKE ? 1 : e.type === E.KEG && e.t >= 10 ? 10.8 : 0.6))) continue;
        if (e.type === E.DEVIL && (r.i === e.owner || r.i === e.target)) continue;
        if (e.type === E.TNT && e.h > 2.2) continue; if (e.type === E.BULLET && r.i === e.owner) continue;
        const dx = r.x - p.x, dz = r.z - p.z; if (dx * dx + dz * dz > R * R || r.y - p.y - e.h > 2.4) continue;
        if (e.type === E.ROCKET && r.jabT > JAB_REST - PARRY) { this.parry(r, 'rocket', 'rocket', -1); const o = this.racers[e.owner]; Object.assign(e, { target: e.owner, owner: r.i, vs: (T.delta(r.s, o ? o.s : e.s) >= 0 ? 1 : -1) * 66, t: 0 }); break; } // swat a rocket and it goes home
        if (e.type === E.TNT || e.type === E.KEG || e.type === E.ROCKET) this.boom(e);
        else if (e.type === E.DEVIL) this.hit(r, 'devil', e.owner);
        else if (r.trail && e.type !== E.SNAKE && this.gap(e, r) > -0.5) { r.trail = 0; r.item = 0; r.itemN = 0; this.emit('block', r); e.dead = 1; }
        else { if (!this.hit(r, e.type === E.SNAKE ? 'snake' : e.type === E.TUMBLE ? 'tumble' : e.type === E.BULLET ? 'shot' : 'shoe', e.owner)) this.emit('poof', null, { x: p.x, y: p.y, z: p.z }); e.dead = 1; }
        break;
      }
      if (!e.dead && (e.type === E.TUMBLE || e.type === E.SHOE || e.type === E.BULLET || e.type === E.ROCKET)) for (const f of this.ents) if (f !== e && !f.dead && (f.type === E.SNAKE || f.type === E.TNT || f.type === E.KEG) && Math.abs(this.gap(e, f)) < 1.5 && Math.abs(f.d - e.d) < 1.6) { f.dead = e.dead = 1; if (f.type === E.TNT || f.type === E.KEG) this.boom(f); else this.emit('poof', null, { x: p.x, y: p.y, z: p.z }); break; }
    }
    this.ents = this.ents.filter((e) => !e.dead);
  }

  // The bull sweeps nearly half the trail and there's no hiding from it: freshly mounted or not, you get flattened and thrown clear.
  plough() {
    const T = this.track; for (const p of this.racers) if (p.trainT > 0) {
      for (const q of this.racers) { if (q === p || q.finT || q.trainT > 0 || q.starT > 0 || q.dropT > 0 || q.y - p.y > 5 || q.y - p.y < -3) continue; const ds = this.gap(p, q), dd = q.d - p.d; if (ds < -2.5 || ds > TRAIN.long || Math.abs(dd) > TRAIN.wide || (q.mown ?? -9) > this.time - 2.5) continue;
        q.mown = this.time; q.invT = 0; q.down = 0; if (!this.hit(q, 'ram', p.i)) continue; const o = T.at(q.s, scratch2), sg = dd >= 0 ? 1 : -1; q.kx -= o.tz * sg * 24; q.kz += o.tx * sg * 24; q.speed *= 0.7; this.earn(p, 0.5); }
      for (const e of this.ents) if (e.owner !== p.i && Math.abs(this.gap(p, e)) < 6 && Math.abs(e.d - p.d) < TRAIN.wide) e.dead = 1; // snakes, dynamite, the goat: all under the wheels
    }
  }

  collide() {
    const R = this.racers; if (!this.predict) this.plough();
    for (let a = 0; a < R.length; a++) for (let b = a + 1; b < R.length; b++) {
      const p = R[a], q = R[b]; if (p.dropT > 0 || q.dropT > 0) continue; let dx = q.x - p.x, dz = q.z - p.z; const dd = dx * dx + dz * dz, min = RAD * 2;
      if (dd > min * min || Math.abs(p.y - q.y) > 2.4) continue;
      const pw = p.starT > 0 || p.trainT > 0, qw = q.starT > 0 || q.trainT > 0;
      if (pw !== qw) { if (this.hit(pw ? q : p, 'ram', (pw ? p : q).i)) continue; }
      const back = p.prog < q.prog ? p : q, front = back === p ? q : p;
      if (front.trail && front.prog - back.prog > 0.8 && this.hit(back, 'snake', front.i)) { front.trail = 0; front.item = 0; front.itemN = 0; continue; }
      const l = Math.sqrt(dd) || 0.01; dx /= l; dz /= l; const T = this.track, pen = (min - l) / 2;
      p.x -= dx * pen; p.z -= dz * pen; q.x += dx * pen; q.z += dz * pen;
      // SLAMS. No button: whoever drives harder into the other wins. Speed from a boost or the lean of a slide is what gives it weight.
      const into = (r, sg) => ((Math.sin(r.vyaw) * r.speed + r.kx) * dx + (Math.cos(r.vyaw) * r.speed + r.kz) * dz) * sg, side = Math.abs(dx * Math.cos((p.yaw + q.yaw) / 2) - dz * Math.sin((p.yaw + q.yaw) / 2)); // side 1 = shoulder to shoulder, 0 = nose to tail
      const rel = into(p, 1) + into(q, -1); if (rel <= 0) continue;
      const across = (r) => Math.max(0, Math.sin(wrapAngle(r.vyaw - this.track.on(r).yaw[r.idx % T.N])) * (r === p ? 1 : -1) * (dx * Math.cos(this.track.on(r).yaw[r.idx % T.N]) - dz * Math.sin(this.track.on(r).yaw[r.idx % T.N]))) * r.speed; // drive across the trail toward the other horse
      const power = (r) => (r.down ? 0 : across(r) * (r.boostT > 0 ? 1.7 : r.drift ? 1.25 : 1) + (r.boostT > 0 ? 2 : 0)), pp = power(p), pq = power(q), w = pp >= pq ? p : q, l2 = w === p ? q : p, edge = Math.abs(pp - pq), sg = w === p ? 1 : -1;
      const j = Math.min(9, 1.5 + rel * 0.7), extra = side > 0.45 ? Math.min(9, edge * 0.8) : 0;
      p.kx -= dx * j; p.kz -= dz * j; q.kx += dx * j; q.kz += dz * j; l2.kx += dx * sg * extra; l2.kz += dz * sg * extra; w.kx += dx * sg * j * 0.7; w.kz += dz * sg * j * 0.7;
      if (extra > 2.5 && !this.predict && !this.safe(l2)) { l2.shovT = 0.55; l2.shovBy = w.i; }
      if (w.boostT > 0 && side > 0.45 && across(w) > 6 && edge > 7 && this.hit(l2, 'slam', w.i)) { this.emit('slam', w, { j: l2.i }); continue; }
      if (rel > 2.5) this.emit('clash', p, { j: q.i, v: rel });
    }
  }

  rank() {
    const o = this.order || (this.order = this.racers.slice());
    o.sort((a, b) => (a.finT && b.finT ? a.finT - b.finT : a.finT ? -1 : b.finT ? 1 : b.prog - a.prog)); o.forEach((r, i) => { r.place = i + 1; });
  }
  finalize() { // estimate a time for anyone still out on the trail
    for (const r of this.order) r.estT = r.finT || this.time + (this.laps * this.track.length - r.prog) / (TOP * 0.95);
  }

  // ---- Bots (also drives horses whose rider finished or dropped off the network) ----
  think(r) {
    const m = r.mem, dt = DT, skill = r.bot ? m.skill : 0.6;
    if (this.phase === 'count') { if (m.go === undefined) m.go = this.rand(); return { steer: 0, go: true, drift: m.go < 0.25 + this.level * 0.2 && this.count < 0.55, use: 0 }; }
    m.t -= dt;
    if (r.down) { m.tap = (m.tap ?? 0) + dt * (3 + this.level * 1.2 + skill * 2); } // hauling itself back up
    // Two roads coming up: make your mind up early and aim for it. The further back you are the more you gamble.
    let T = this.track.on(r); if (!T.id) for (const W of this.track.ways) if (W.id) { const near = W.till(r.s); if (near < 110 && near > 2) { if (m.forkAt !== this.lap(r) * 8 + W.id) { m.forkAt = this.lap(r) * 8 + W.id; m.fork = this.rand() < (this.rule?.fancy?.(this, r, W) ?? W.spec.bot ?? 0.35) ? W.id : 0; } } if (m.fork === W.id) { if (!this.isOpen(W.id)) { if (near < 30 || W.has(r.s)) m.fork = 0; } else if (near < 45 || (W.has(r.s) && T.open[r.idx % T.N])) T = W; } }
    const here = T.at(r.s, {}), look = 9 + r.speed * 0.42;
    if (m.t <= 0) { // pick a lane a few times a second
      m.t = 0.35 + this.rand() * 0.35;
      const far = T.at(r.s + 38, {}); let lane = clamp(-far.curv * 230, -0.62, 0.62) * far.hw * (0.5 + skill * 0.4) + Math.sin(this.time * 0.35 + r.i * 2.1) * 1.8;
      if (!r.item && r.rollT <= 0) for (let b = 0; b < T.boxes.length; b++) { if ((T.boxes[b].way | 0) !== T.id) continue; const q = T.delta(r.s, T.boxes[b].s); if (q > 4 && q < 55 && this.boxT[b] <= q / 40) { const c = T.boxes[b].d; if (m.box === undefined || Math.abs(c - r.d) < Math.abs(m.box - r.d)) m.box = c; } }
      if (m.box !== undefined) { lane = m.box; m.box = undefined; }
      else for (const p of T.pads) { const q = this.gap(r, p); if (q > 5 && q < 60 && skill > 0.55) lane = p.d; }
      for (const e of this.ents) { const q = this.gap(r, e); if ((e.type === E.SNAKE || e.type === E.TNT) && q > 0 && q < 34 && Math.abs(e.d - lane) < 2.8 && this.rand() < 0.45 + skill * 0.5) lane = e.d + (e.d > lane || e.d > here.hw * 0.6 ? -4 : 4); }
      for (const t of this.racers) { const q = this.gap(r, t); if (t !== r && q > 0 && q < 9 && Math.abs(t.d - lane) < 2 && t.speed < r.speed - 1) lane += t.d > 0 ? -3.4 : 3.4; }
      for (const h of this.parts) { const q = this.gap(r, h); if (h.type !== 'train' && h.type !== 'ball' && h.type !== 'tree' && h.type !== 'shroom' && h.type !== 'worm' && h.type !== 'strike' && h.r && q > 0 && q < (h.type === 'cart' || h.type === 'bull' || h.type === 'snowball' || h.type === 'boulder' ? 62 : 42) && Math.abs(h.d - lane) < 4 && this.rand() < 0.5 + skill * 0.45) lane = h.type === 'cow' ? h.d + (Math.abs(wrapAngle(h.yaw - here.yaw + Math.PI / 2)) < 1 ? -5 : 5) : h.d + (h.d > 0 ? -5.4 : 5.4); }
      for (const h of this.parts) if (h.type === 'ball') { const q = this.gap(r, h); if (q > 4 && q < 60) { const eta = q / Math.max(r.speed, 14), hz = T.hazards.find((z) => z.type === 'ball' && z.s === h.s && (z.way | 0) === (h.way | 0)), then = T.hazardParts(hz, this.time + eta)[0]; if (this.rand() < 0.55 + skill * 0.45) lane = then.d > 0 ? -here.hw * 0.62 : here.hw * 0.62; } }
      if (T.wet[far.i] && this.rand() < 0.3 + skill * 0.7) { const f = T.flow(r.s + 34); if (!this.parts.some((h) => { const q = this.gap(r, h); return h.type === 'log' && q > 0 && q < 40 && Math.abs(h.d - f) < 4; })) lane = f; }
      for (const h of this.parts) if (h.type === 'tree') { const q = this.gap(r, h); if (q > 0 && q < 62 && this.rand() < 0.55 + skill * 0.45) lane = -h.side * here.hw * 0.6; }
      for (const h of this.parts) if (h.type === 'worm') { const q = this.gap(r, h); if (q > 0 && q < 55 && this.rand() < 0.5 + skill * 0.5) lane = clamp(lane, -3, 3); } else if (h.type === 'strike' && (h.warn || h.on)) { const q = this.gap(r, h); if (q > 0 && q < 48 && Math.abs(h.d - lane) < 4.4 && this.rand() < 0.4 + skill * 0.5) lane = h.d + (h.d > 0 ? -5.6 : 5.6); }
      for (const c of T.sink) { const a = T.delta(r.s, c.s0), b = T.delta(r.s, c.s1); if (b > 0 && a < 60 && Math.abs(lane - c.d) < c.w + 1.6 && this.rand() < 0.6 + skill * 0.4) lane = c.d - Math.sign(c.d) * (c.w + 2.6); }
      for (const b of T.barrels) { const q = this.gap(r, b); if (q > 0 && q < 50 && Math.abs(b.d - lane) < 2.2) lane = b.d > 0 ? -2 : 2; }
      // Got a run on the horse alongside? Lean on it.
      if (this.level && (r.boostT > 0.2 || this.rand() < 0.1) && !r.down) for (const t of this.racers) if (t !== r && !this.safe(t) && Math.abs(this.gap(r, t)) < 4 && Math.abs(t.d - r.d) < 6 && this.rand() < 0.3 + this.level * 0.22) { lane = t.d + Math.sign(t.d - r.d) * 4; m.t = 0.3; }
      for (const g of T.gaps) { const q = T.delta(r.s, g.s0); if (q > 0 && q < 60) lane = clamp(lane, -3, 3); }
      m.lane = clamp(lane, -here.hw + 1.4, here.hw - 1.4);
      { const q = this.rule?.steer?.(this, r); if (q && Math.abs(m.lane - q.d) < q.w + 0.8) { const lo = q.d - q.w - 1.2, hi = q.d + q.w + 1.2, R = here.hw - 1.4; m.lane = (r.d < q.d && lo > -R) || hi > R ? lo : hi; } } // something only this course has is in the way
    }
    const tg = T.at(r.s + look, {}), lane = clamp(m.lane, -tg.hw + 1.2, tg.hw - 1.2);
    const want = Math.atan2(tg.x - tg.tz * lane - r.x, tg.z + tg.tx * lane - r.z), err = -wrapAngle(want - r.yaw);
    let steer = clamp(err * 3.2, -1, 1);
    const bend = T.at(r.s + 16, {}).curv, sharp = Math.abs(bend) > 0.0125;
    let drift = r.drift ? (Math.abs(bend) > 0.005 && r.charge < 2.3 + skill * 0.4 && err * r.drift > -0.22) : sharp && Math.abs(err) > 0.12 && skill > 0.62 - this.level * 0.12 && r.hold <= 0;
    if (!r.drift && !drift && skill > 0.5 && r.hold <= 0 && Math.abs(bend) > 0.006 && this.rule?.wake?.(this, r)) drift = true; // this course pays for going sideways just here
    if (r.drift) steer = clamp(err * 3.4 - r.drift * 0.1, -1, 1);
    if (r.air > 0.12 && r.air < 0.3 && !r.trick && r.vy > 4) drift = skill > 0.6 && !r.wasDrift; else if (r.air > 0) drift = r.drift ? drift : false;
    if (r.kick >= 1 && !r.finT && Math.abs(bend) < 0.007 && r.boostT <= 0 && r.air <= 0 && !r.down) { m.kick = (m.kick ?? 2 + this.rand() * 5) - dt; if (m.kick <= 0) { m.kt = 5; m.kick = 4 + this.rand() * (9 - skill * 4); } }
    if (m.kt > 0 && !r.down) { m.kt--; drift = m.kt > 0; }
    if (r.bot && this.level && !r.down && r.jabT <= 0) { m.jabT = (m.jabT ?? 8 + this.rand() * 12) - dt; if (m.jabT <= 0) for (const t of this.racers) { const gap = t.d - r.d; if (t !== r && !t.finT && !this.safe(t) && Math.abs(this.gap(r, t)) < 3 && Math.abs(gap) > 0.8 && Math.abs(gap) < 4.6) { m.jab = ((((m.jab ?? 0) >> 1) + 1) << 1) | (gap > 0 ? 1 : 0); m.jabT = 20 - this.level * 3 + this.rand() * 14; break; } } }
    if (r.down) drift = Math.floor(m.tap * 2) % 2 === 0;
    if (r.lassoT > 0 && !r.down) drift = Math.floor(this.time * (3.4 + skill * 2.4)) % 2 === 0; // hauling in rope
    const go = !(sharp && !r.drift && Math.abs(err) > 0.3 && r.speed > 27);
    let brake = false;
    // Good riders see it coming and swat it, now and then.
    if (r.bot && this.level && !r.down && r.jabT <= 0 && (m.nerve = (m.nerve ?? 0) - dt) <= 0) for (const h of this.parts) if (h.r && ROLLING.has(h.type)) { const q = this.gap(r, h); if (q > 2 && q < 13 && Math.abs(h.d - r.d) < h.r + 0.8) { m.nerve = 3; if (this.rand() < skill * 0.12 * this.level) m.jab = ((((m.jab ?? 0) >> 1) + 1) << 1) | (h.d > r.d ? 1 : 0); break; } }
    for (const h of this.parts) if (h.type === 'train' && r.trainT <= 0 && r.starT <= 0) { const q = this.gap(r, h), eta = q / Math.max(r.speed, 8); if (q > 2 && q < 46 && (h.running ? h.back < here.hw : eta > h.warn - 0.35 && eta < h.warn + 2.6)) brake = true; }
    // Pace: difficulty plus a little elastic to keep the pack together.
    if (r.bot) {
      let h = -1e9; for (const t of this.racers) if (!t.bot && !t.finT && t.prog > h) h = t.prog;
      const gap = h > -1e8 ? r.prog - h : 0, base = [0.735, 0.845, 0.925][this.level];
      r.mult = base + (m.skill - 0.75) * 0.06 - clamp(gap / 170, -1, 1) * (gap > 0 ? [0.14, 0.12, 0.07] : [0.01, 0.04, 0.05])[this.level];
    } else r.mult = r.finT ? 0.8 : 0.93;
    // Items
    if (r.item && r.bot) {
      if (m.hold === undefined) m.hold = 0.8 + this.rand() * 4;
      m.hold -= dt;
      const id = ITEMS[r.item].id, straight = Math.abs(bend) < 0.008; let go = m.hold <= 0;
      const gapTo = (f) => this.racers.some((t) => t !== r && !t.finT && f(this.gap(r, t), t));
      if (go && id.startsWith('carrot')) go = straight;
      if (go && id === 'snake') go = gapTo((q) => q < -4 && q > -26) || m.hold < -8;
      if (go && id === 'tumbleweed') go = gapTo((q, t) => q > 6 && q < 60 && Math.abs(t.d - r.d) < 4) || m.hold < -7;
      if (go && id === 'dynamite') go = gapTo((q) => q > 12 && q < 48) || m.hold < -9;
      if (go && id === 'lasso') go = gapTo((q) => q > 14 && q < 80) || m.hold < -8;
      if (go && ROLLERS[id]) go = gapTo((q) => q > 6 && q < 60) || m.hold < -7;
      if (go && id === 'bolt') go = r.place > 1 || m.hold < -6;
      if (go && (id === 'thumper' || id === 'bouncer' || id === 'phantom')) go = straight;
      if (go && id === 'sixshooter') go = straight && gapTo((q, t) => q > 6 && q < 50 && Math.abs(t.d - r.d) < 9) || m.hold < -8;
      if (go && id === 'shotgun') go = gapTo((q, t) => q > 1 && q < 14 && Math.abs(t.d - r.d) < 3) || m.hold < -6;
      if (go && id === 'gatling') go = gapTo((q, t) => Math.abs(q) > 5 && Math.abs(q) < 45 && Math.abs(t.d - r.d) < 8) || m.hold < -8;
      if (go && id === 'rocket') go = gapTo((q) => Math.abs(q) > 6 && Math.abs(q) < 70) || m.hold < -8;
      if (go && id === 'keg') go = gapTo((q) => q > 10 && q < 40) || gapTo((q) => q < -5 && q > -30) || m.hold < -7;
      if (go && BACKWARD.has(id)) m.back = id !== 'snake' && id !== 'shotgun' && !gapTo((q) => q > 4 && q < 70) && gapTo((q) => q < -4 && q > -45); else if (go) m.back = false;
      if (go) { m.use++; m.hold = r.itemN > 1 ? 1.4 + this.rand() * 1.8 : undefined; }
    }
    return { steer: unbend(steer), drift, brake, go, use: m.use, back: !!m.back, jab: m.jab ?? 0 };
  }

  // ---- Snapshots ----
  save() {
    const n = this.racers.length, m = this.ents.length, B = this.boxT.length, a = new Float32Array(12 + n * F.length + m * EF.length);
    let mask = 0; for (let b = 0; b < B; b++) if (this.boxT[b] > 0) mask += 2 ** b;
    a.set([this.tick, ['count', 'race', 'done'].indexOf(this.phase), this.count, this.time, n, m, mask, 0, ...this.rs]);
    let k = 12; for (const r of this.racers) for (const f of F) a[k++] = r[f]; for (const e of this.ents) for (const f of EF) a[k++] = e[f];
    return a;
  }
  load(a) {
    this.tick = a[0]; this.phase = ['count', 'race', 'done'][a[1]]; this.count = a[2]; this.time = a[3];
    const n = a[4], m = a[5], mask = a[6]; for (let b = 0; b < this.boxT.length; b++) this.boxT[b] = Math.floor(mask / 2 ** b) % 2 ? 1 : 0;
    for (let i = 0; i < 4; i++) this.rs[i] = a[8 + i];
    let k = 12; for (let i = 0; i < n; i++) { const r = this.racers[i]; for (const f of F) r[f] = a[k++]; }
    const old = this.ents; this.ents = []; for (let i = 0; i < m; i++) { const e = {}; for (const f of EF) e[f] = a[k++]; const was = old.find((x) => x.id === e.id); if (was) e.view = was.view; this.ents.push(e); }
  }
}
