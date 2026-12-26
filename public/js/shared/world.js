// The whole race simulation. No DOM, no rendering, so it runs the same on the host, on phones
// (to predict ahead of the network) and in Node tests.
import { Track, SURF, clamp, lerp, smooth, wrapAngle, rng } from './track.js';
import { ITEM, ITEMS, pickItem } from './items.js';

export const DT = 1 / 60;
export const TOP = 38;            // m/s flat out
export const MAX_RACERS = 8;
export const COUNT = 4;           // seconds from grid to GO
export const DRIFT_LV = [0.5, 1.15, 2];
const G = 30, FLOAT = 17, RAD = 1.15, JUMP = 9.2; // big air hangs: lighter gravity from lip to landing
const REACH = 0.6; // seconds ahead that a press will jump something
export const HIT_T = 1, KNOCK_T = 1.4, FALL_T = 1, TRICK_T = 0.7; // stumble and skid, down to the knees and up, out of a gap, stretch in the air
const TRAILS = new Set(['snake', 'horseshoe', 'tumbleweed', 'dynamite']); // items you can hold behind you as a shield

// Every field here is copied into network snapshots, in this order.
export const F = ['x', 'y', 'z', 'vy', 'yaw', 'vyaw', 'speed', 'steer', 'drift', 'charge', 'boostT', 'boostV', 'spinT', 'spinK', 'invT', 'starT', 'trainT',
  'lassoT', 'lassoTo', 'roped', 'item', 'itemN', 'rollT', 'prog', 'idx', 's', 'd', 'kx', 'kz', 'air', 'trick', 'finT', 'place', 'flags', 'mult', 'draft', 'hold', 'wasDrift', 'stumbT', 'trail', 'path', 'wisT',
  'armed', 'slide', 'turn', 'fly', 'fallT', 'slow', 'swerve'];
// armed 1 = pressed on the way up to a lip: gathering for a higher leap. slide 0..1 = how far into the slide. turn = yaw rate. fly 1 = off a ramp, 2 = big air. slow = m/s still to be lost.
const EF = ['id', 'type', 's', 'd', 'h', 'vs', 'vd', 'vh', 'owner', 'target', 't', 'path'];
export const E = { SNAKE: 1, TUMBLE: 2, SHOE: 3, TNT: 4, DEVIL: 5, HORDE: 6 };
// What each surface does (dirt, mud, water, rock, planks, snow, grass, sand, ice): top speed and how well hooves bite.
export const PACE = [1, 0.88, 0.92, 1, 1, 0.98, 0.99, 1, 1], GRIP = [1, 0.7, 0.85, 1, 1, 0.8, 0.95, 0.88, 0.36];
const HEAD = 12, BITS = 24; // snapshot header; 32-bit floats hold 24 whole bits exactly

const scratch = {}, scratch2 = {}, scratch3 = {};

export class World {
  constructor(def, riders, opts = {}) {
    this.track = new Track(def);
    this.laps = opts.laps || def.laps; this.predict = !!opts.predict; this.level = opts.level ?? 1;
    this.rand = rng(opts.seed ?? 1);
    this.tick = 0; this.time = 0; this.count = opts.count ?? COUNT; this.phase = 'count'; this.endT = 0;
    this.boxT = new Float32Array(this.track.boxes.length); this.barrelT = new Float32Array(this.track.barrels.length); this.secretT = new Float32Array(this.track.secrets.length); this.parts = [];
    this.ents = []; this.nextId = 1; this.events = [];
    this.racers = riders.map((r, i) => {
      const row = Math.floor(i / 4), col = i % 4, p = this.track.place(-(7 + row * 6 + col * 1.6), (col - 1.5) * 4.2);
      const o = {}; for (const f of F) o[f] = 0;
      Object.assign(o, { i, bot: !!r.bot, auto: false, x: p.x, y: p.y, z: p.z, yaw: p.yaw, vyaw: p.yaw, s: p.s, d: p.d, prog: p.s - this.track.length, idx: Math.round(p.s / this.track.ds) % this.track.N, lassoTo: -1, place: i + 1, mult: 1, useSeen: 0, stuck: 0, safeT: 0, hurtT: 0, fireT: 0, aimT: 0, surf: 0, wet: 0, mem: { lane: p.d, t: 0, use: 0, skill: 0.5 + this.rand() * 0.5 } });
      return o;
    });
  }
  emit(type, r, extra) { if (!this.predict) this.events.push({ type, i: r ? r.i : -1, x: r?.x, y: r?.y, z: r?.z, ...extra }); }
  lap(r) { return clamp(Math.floor(r.prog / this.track.length) + 1, 1, this.laps); }

  step(inputs) {
    const dt = DT, T = this.track;
    this.tick++;
    if (this.phase === 'count') {
      const before = Math.ceil(this.count); this.count -= dt;
      const now = Math.ceil(this.count); if (now !== before && now > 0 && now <= 3) this.emit('count', null, { n: now });
      for (const r of this.racers) {
        const inp = this.input(r, inputs); r.hold = inp.drift ? r.hold + dt : 0; r.flags = inp.drift ? 1 : 0; r.steer = lerp(r.steer, inp.steer || 0, 0.2);
        r.useSeen = inp.use ?? 0;
      }
      if (this.count <= 0) {
        this.phase = 'race'; this.time = 0; this.emit('go', null);
        for (const r of this.racers) {
          if (r.hold > 0.1 && r.hold < 1.15) { this.boost(r, 1.3, 16); this.emit('boost', r, { k: 'start' }); }
          else if (r.hold > 2.2) { r.spinT = 0.9; r.spinK = 3; this.emit('buck', r); }
          r.hold = 0; r.armed = 0; r.wasDrift = r.flags & 1;
        }
      }
      return;
    }
    this.time += dt;
    for (let b = 0; b < this.boxT.length; b++) if (this.boxT[b] > 0) this.boxT[b] -= dt;
    for (let b = 0; b < this.barrelT.length; b++) if (this.barrelT[b] > 0) this.barrelT[b] -= dt;
    for (let b = 0; b < this.secretT.length; b++) if (this.secretT[b] > 0) this.secretT[b] -= dt;
    this.parts = []; for (const h of T.hazards) this.parts.push(...T.hazardParts(h, this.time));
    let lead = -1e9; for (const r of this.racers) if (!r.finT && r.prog > lead) lead = r.prog;
    for (const r of this.racers) this.stepRacer(r, this.input(r, inputs), dt, lead);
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
    if (this.predict) { const i = inputs[r.i]; return i || { steer: r.steer, drift: !!(r.flags & 1), brake: !!(r.flags & 2), assist: !!(r.flags & 4), held: !!(r.flags & 8) }; }
    if (r.bot || r.auto || r.finT) return this.think(r);
    return inputs[r.i] || { steer: 0 };
  }

  boost(r, t, v) { if (t > r.boostT || v > r.boostV) { r.boostT = Math.max(r.boostT, t); r.boostV = Math.max(v, r.boostT > 0 ? r.boostV : 0); } }

  lose(r, part) { r.slow = Math.max(r.slow, r.speed * part); } // bleed speed off over a few hoofbeats instead of all at once

  hit(r, kind, by = -1) {
    if (r.fallT > 0 || r.invT > 0 || r.starT > 0 || r.trainT > 0 || r.spinT > 0 || this.predict) return false;
    const big = kind === 'boom' || kind === 'devil' || kind === 'train';
    if (r.trail) { r.trail = 0; r.item = 0; r.itemN = 0; } r.stumbT = 0;
    r.spinT = big ? KNOCK_T : HIT_T; r.spinK = big ? 2 : 1; r.invT = r.spinT + 2; this.lose(r, 0.42); r.swerve = r.d * (r.steer || 1) > 0 ? -Math.sign(r.d) : Math.sign(r.d) || 1; r.armed = 0; r.drift = 0; r.charge = 0; r.boostT = 0; r.lassoT = 0; r.lassoTo = -1;
    this.emit('hit', r, { k: kind, by });
    return true;
  }

  // Knocked out of the saddle: tumbles, hangs on alongside, swings back up. Never twice within 6 s.
  unhorse(r, by) {
    if (r.fallT > 0 || r.safeT > 0 || r.invT > 0 || r.starT > 0 || r.trainT > 0 || r.spinT > 0 || r.finT || this.predict) return false;
    if (r.trail) { r.trail = 0; r.item = 0; r.itemN = 0; }
    r.spinT = 1.6; r.spinK = 4; r.invT = 3.6; r.safeT = 6; r.hurtT = 0; r.stumbT = 0; this.lose(r, 0.5); r.swerve = r.d > 0 ? -0.6 : 0.6; r.armed = 0; r.drift = 0; r.charge = 0; r.boostT = 0; r.lassoT = 0; r.lassoTo = -1; r.aimT = 0;
    this.emit('unhorsed', r, { by }); return true;
  }
  // One bullet's worth of trouble. The second inside a moment takes the rider off.
  wing(r, by) {
    if (r.invT > 0 || r.starT > 0 || r.trainT > 0 || r.spinT > 0 || r.wisT > 0 || r.safeT > 0) return;
    if (r.hurtT > 0) { this.unhorse(r, by); return; }
    r.hurtT = 1.2; r.stumbT = Math.max(r.stumbT, 0.3); this.lose(r, 0.14); this.emit('stumble', r, { by });
  }
  target(r, reach, wide, back) { // nearest rider in the line of fire
    let best = null, bd = reach; const yaw = back ? r.yaw + Math.PI : r.yaw;
    for (const t of this.racers) { if (t === r || t.finT || t.gone) continue; const dx = t.x - r.x, dz = t.z - r.z, l = Math.hypot(dx, dz); if (l > bd || Math.abs(t.y - r.y) > 5) continue; const a = wrapAngle(Math.atan2(dx, dz) - yaw); if (Math.abs(a) > 1.2 || Math.abs(Math.sin(a)) * l > wide(l) || !this.track.clear(r.path, r.idx, r.x, r.z, t.x, t.z)) continue; best = t; bd = l; }
    return best;
  }
  shot(r, t, yaw, l, k) { const x = t ? t.x : r.x + Math.sin(yaw) * l, z = t ? t.z : r.z + Math.cos(yaw) * l; this.emit('shot', r, { k, to: t ? t.i : -1, y: r.y + 1.9, tx: x, ty: (t ? t.y : r.y) + 1.7, tz: z }); }
  spend(r) { if (--r.itemN <= 0) { r.item = 0; r.itemN = 0; } }
  fire(r) { // sixshooter: one round, straight ahead with a little help
    r.fireT = 0.26; let t = this.target(r, 52, (l) => 1.7 + l * 0.055); const lucky = !r.bot || this.rand() < 0.42 + this.level * 0.12, yaw = r.yaw + (lucky ? 0 : (this.rand() - 0.5) * 0.12); if (!lucky) t = null;
    this.shot(r, t, yaw, 45, 'six'); this.spend(r);
    if (t) { if (t.trail && t.prog > r.prog) { t.trail = 0; t.item = 0; t.itemN = 0; this.emit('block', t); } else this.wing(t, r.i); }
  }
  blast(r, back) { // shotgun: everything close in front, or behind if the button was held
    r.aimT = 0; const yaw = back ? r.yaw + Math.PI : r.yaw; let first = null;
    for (const t of this.racers) { if (t === r || t.finT || t.gone) continue; const dx = t.x - r.x, dz = t.z - r.z, l = Math.hypot(dx, dz); if (l > 17 || Math.abs(t.y - r.y) > 4 || Math.abs(wrapAngle(Math.atan2(dx, dz) - yaw)) > 0.6 + (l < 5 ? 0.5 : 0)) continue; first ||= t; if (!back && t.trail) { t.trail = 0; t.item = 0; t.itemN = 0; this.emit('block', t); } else if (l < 13) this.unhorse(t, r.i); else this.wing(t, r.i); }
    this.shot(r, first, yaw, 14, 'shotgun'); if (back) this.boost(r, 0.45, 9); this.spend(r);
  }

  // Which road is this horse on? Where two overlap it belongs to the one it is deeper inside, so changing over never moves it.
  road(r, q) {
    const T = this.track, P = T.paths[r.path]; let best = P.inside(q) + 0.5, to = -1, out = q;
    for (const k of P.links) {
      if (P.loop ? P.delta(k.s0, q.s) < 0 || P.delta(q.s, k.s1) < 0 : q.s < k.s0 || q.s > k.s1) continue;
      const O = T.paths[k.to], o = O.locate(r.x, r.z, k.hint(q.s), scratch3, 14); if (Math.abs(o.y - q.y) > 5) continue;
      const m = O.inside(o); if (m > best || (q.over && m > -1)) { best = m; to = k.to; out = Object.assign(scratch2, o); }
    }
    if (to >= 0) { r.path = to; r.idx = out.near; } return out;
  }

  charge(r, q) { const was = r.charge; r.charge += q; for (let l = 0; l < 3; l++) if (was < DRIFT_LV[l] && r.charge >= DRIFT_LV[l]) this.emit('charge', r, { lv: l + 1 }); }

  // Seconds until the nearest thing on this horse's line that a press would jump, or 0. The only time the button jumps.
  toJump(r) {
    const P = this.track.paths[r.path], sp = Math.max(r.speed, 8), far = sp * REACH, side = -Math.sin(wrapAngle(r.vyaw - P.yaw[r.idx])); let best = far;
    const look = (s, d, w) => { const q = P.delta(r.s, s); if (q > 0.8 && q < best && Math.abs(r.d + side * q - d) < w + 0.9) best = q; };
    for (const h of P.own.hurdles) look(h.s, h.d, h.w);
    for (const b of P.own.barrels) if (!(this.barrelT[b.i] > 0)) look(b.s, b.d, 1.3);
    for (const e of this.ents) if (e.path === r.path && (e.type === E.SNAKE || (e.type === E.TNT && e.h <= 0)) && !(e.owner === r.i && e.t < 1 && e.type === E.SNAKE)) look(e.s, e.d, 1.5);
    return best < far ? best / sp : 0;
  }
  lipAhead(r, P) { return P.own.ramps.some((p) => { const q = P.delta(r.s, p.lip); return q > 0 && q < Math.max(r.speed, 8) * REACH; }); }
  cue(r) { return this.phase === 'race' && r.air <= 0 && !r.drift && r.spinT <= 0 && r.stumbT <= 0 && !(r.fallT > 0) && Math.abs(r.steer) < 0.6 && this.toJump(r) > 0; } // would a press jump right now?
  jump(r, t) { r.armed = 0; r.vy = Math.max(JUMP, (t + 0.16) * G / 2); r.air = 0.01; r.fly = 0; this.emit('hop', r); } // always enough to reach the far side of it

  // Let go of a slide. `paid` false = it was broken off, no burst.
  letGo(r, paid) {
    const lv = r.charge >= DRIFT_LV[2] ? 3 : r.charge >= DRIFT_LV[1] ? 2 : r.charge >= DRIFT_LV[0] ? 1 : 0;
    if (lv && paid) { this.boost(r, [0, 0.8, 1.35, 2.1][lv], [0, 13, 15, 17][lv]); this.emit('boost', r, { k: 'slide', lv }); }
    else if (paid && r.charge < 0.25) r.slow = Math.max(r.slow, 0.07); // fluttering the button in a turn gains nothing
    r.drift = 0; r.charge = 0;
  }
  // Over the lip. Speed and slope decide the flight; over a gap there is always enough to clear it at a canter.
  launch(r, ramp, gap) {
    const big = ramp.big || gap; let vy = clamp(r.vy, big ? 9 : 4, 14); if (r.air > 0) vy = Math.max(vy, Math.min(r.vy + 5, 11)); if (r.armed) vy += 1.8; // gathered for it
    if (gap) vy = Math.max(vy, Math.min(15.5, (gap.to - gap.from + 7) / Math.max(r.speed, 8) * FLOAT / 2));
    if (r.drift) this.letGo(r, true); r.armed = 0; r.vy = vy; r.air = 0.01; r.fly = big ? 2 : 1; r.trick = 0; this.emit('jump', r, { big: !!big });
  }
  touch(r, P, q) { // hooves down
    const hard = clamp(-r.vy / 15, 0, 1), big = r.fly === 2, was = r.fly, slip = Math.abs(wrapAngle(r.yaw - r.vyaw)), clean = was > 0 && r.spinT <= 0 && q.slope < -0.04 && slip < 0.35, long = r.air > 0.45;
    r.air = 0; r.fly = 0; r.vy = 0;
    if (r.trick && r.trick >= TRICK_T * 0.65 && r.spinT <= 0) { this.boost(r, 0.8, 13); this.emit('boost', r, { k: 'trick' }); }
    else if (clean) { this.boost(r, big ? 0.7 : 0.4, 10); this.emit('boost', r, { k: 'land' }); }
    r.trick = 0; if (long) this.emit('land', r, { v: hard, big, clean });
  }
  // Down in a gap: drops out of sight, then is put back on the far side, slow but in the race.
  falling(r, dt) {
    const T = this.track, P = T.paths[r.path], g = P.gapAt(r.s); r.fallT = Math.max(0, r.fallT - dt); r.vy -= G * dt; r.y = Math.max(g ? g.floor : r.y - 30, r.y + r.vy * dt); r.air += dt; r.speed *= Math.exp(-0.9 * dt); r.turn *= Math.exp(-6 * dt);
    if (g && P.delta(r.s, g.to) > r.speed * dt + 1.5) { r.s = P.wrap(r.s + r.speed * dt); r.prog += r.speed * dt * (r.path ? P.gain ? (T.mainS(r.path, Math.min(P.length, r.s + 1)) - T.mainS(r.path, r.s)) : 1 : 1); const p = P.place(r.s, r.d); r.x = p.x; r.z = p.z; r.idx = P.ix(Math.round(r.s / P.ds)); } else r.speed *= 0.8;
    if (r.fallT > 0) return;
    const to = g ? P.wrap(g.to + 5) : r.s, o = P.at(to, {}), p = P.place(to, clamp(r.d, -o.hw + 2.5, o.hw - 2.5)); r.prog += T.delta(T.mainS(r.path, r.s), T.mainS(r.path, to));
    r.x = p.x; r.y = p.y; r.z = p.z; r.gy = p.y; r.yaw = r.vyaw = p.yaw; r.s = to; r.d = p.d; r.idx = P.ix(Math.round(to / P.ds)); r.air = 0; r.vy = 0; r.fly = 0; r.trick = 0; r.turn = 0; r.slide = 0; r.kx = r.kz = 0; r.slow = 0; r.speed = 15; r.invT = Math.max(r.invT, 1.6); this.emit('back', r);
  }

  stepRacer(r, inp, dt, lead) {
    const T = this.track; let P = T.paths[r.path];
    for (const k of ['boostT', 'spinT', 'invT', 'starT', 'trainT', 'lassoT', 'roped', 'stumbT', 'wisT', 'safeT', 'hurtT', 'fireT']) if (r[k] > 0) r[k] = Math.max(0, r[k] - dt);
    if (r.boostT <= 0) r.boostV = 0;
    let steer = clamp(inp.steer || 0, -1, 1), drift = !!inp.drift, brake = !!inp.brake;
    r.flags = (drift ? 1 : 0) | (brake ? 2 : 0) | (inp.assist ? 4 : 0) | (inp.held ? 8 : 0);
    if (r.fallT > 0) { r.wasDrift = drift ? 1 : 0; r.hold = 0; r.armed = 0; r.useSeen = inp.use ?? r.useSeen; this.falling(r, dt); return; }
    const grounded = r.air <= 0, o = P.at(r.s, scratch), open = r.d > 0 ? o.openR : o.openL;
    const ahead = T.heading(r.path, r.idx, Math.round(3 + r.speed * 0.16));
    let surf = o.surf; for (const p of P.own.puddles) if ((p.x - r.x) ** 2 + (p.z - r.z) ** 2 < p.r * p.r) surf = SURF.WATER;

    if (r.trainT > 0) { // autopilot down the middle
      const tgt = T.along(r.path, r.s, 14, 0, scratch2), want = Math.atan2(tgt.x - r.x, tgt.z - r.z);
      steer = clamp(-wrapAngle(want - r.yaw) * 4, -1, 1); drift = false; brake = false;
    }
    if (r.spinT > 0) { steer *= smooth(1 - r.spinT / 0.45); drift = false; } // the reins come back in the last moment
    r.steer += clamp(steer - r.steer, -dt * 13, dt * 13);

    // ONE BUTTON: hold and steer = slide, at once, hooves on the ground. It only jumps when there is something to jump. Otherwise a press does nothing.
    let press = drift && !r.wasDrift; const able = r.spinT <= 0 && r.stumbT <= 0, lean = Math.abs(r.steer);
    if (inp.taps !== undefined) { const n = (inp.taps - (r.tapSeen ?? inp.taps)) & 7; r.tapSeen = inp.taps; if (n === 1 && !drift && !r.wasDrift) press = true; } // the whole tap fell between two packets
    if (press && able) {
      if (r.air > 0) { if (r.fly && r.air > 0.1 && !r.trick && r.y - r.gy > 0.9) { r.trick = 0.001; this.emit('trick', r); } }
      else if (lean < 0.6) { const t = this.toJump(r); if (t) this.jump(r, t); else if (this.lipAhead(r, P)) r.armed = 1; }
    }
    if (r.armed && (r.air > 0 || !able || !this.lipAhead(r, P))) r.armed = 0;
    r.hold = drift ? r.hold + dt : 0;
    if (drift && !r.drift && able && r.air <= 0 && lean > 0.2 && r.speed > 15) { r.drift = Math.sign(r.steer); r.charge = 0; r.armed = 0; this.emit('drift', r); }
    if (r.drift && (!drift || r.speed < 11)) this.letGo(r, !drift);
    const into = r.steer * r.drift; // 1 = leaning into the slide, -1 = leaning out of it
    if (r.drift && r.air <= 0) this.charge(r, dt * (into < 0 ? 0.25 : 0.7 + 0.75 * into) * (0.4 + 0.6 * clamp(-o.curv * r.drift / 0.012, 0, 1))); // real bends pay, wiggling on a straight doesn't
    if (r.trick) r.trick += dt;
    r.wasDrift = drift ? 1 : 0;
    const flying = r.air > 0 && !r.drift && r.y - r.gy > 0.6;

    // Turning. Positive steer = right = decreasing yaw.
    const sp = r.speed, tight = sp < 24 ? 1 + (24 - sp) / 40 : 1, held = o.bank * o.curv > 0 && grounded ? Math.min(1, Math.abs(o.bank) / 0.3) : 0;
    // Upright, a horse at full gallop needs 31 m of radius. In a slide the thumb still decides the line: neutral drifts gently in, full lean is much tighter, leaning away runs straight.
    const deep0 = smooth(r.slide); r.slide = clamp(r.slide + (r.drift ? dt / 0.24 : -dt / 0.26), 0, 1); const deep = smooth(r.slide), side = r.drift || Math.sign(r.turn) || 1;
    let w = r.steer * 1.25 * tight; if (r.slide > 0) w = lerp(w, r.drift ? side * Math.max(0, 0.32 + 1.3 * r.steer * side) * clamp(sp / 38, 1, 1.18) : w, deep);
    if (held && r.spinT <= 0) w += -o.curv * sp * 0.42 * held * (1 - Math.min(1, Math.max(0, r.steer * Math.sign(o.curv)))); // a banked bend carries you round
    if (r.drift && inp.assist) w += (clamp(-wrapAngle(ahead - r.yaw) * 2.4, -1.6, 1.6) - w) * 0.35; // helping hand follows the bend
    if (flying) w *= r.fly === 2 ? 0.7 : 0.6; if (r.stumbT > 0) w *= 0.5;
    if (r.spinT > 0 && r.spinK !== 3) w += r.swerve * Math.sin(Math.PI * 2 * (1 - r.spinT / (r.spinK === 4 ? 1.6 : r.spinK === 2 ? KNOCK_T : HIT_T))) * 1.3; // swerves out and gathers itself again
    if (inp.assist && r.spinT <= 0) { // gentle trail-sense for phone players
      const rel = wrapAngle(ahead - r.yaw), idle = 1 - Math.min(1, Math.abs(steer) / 0.3);
      w -= clamp(rel, -0.6, 0.6) * 1.5 * idle;
      const out = r.d / o.hw, heading = -wrapAngle(r.yaw - o.yaw); // + = pointing right
      if (!open && Math.abs(out) > 0.72 && heading * out > 0) w -= Math.sign(out) * Math.min(1, (Math.abs(out) - 0.72) * 3) * Math.min(1, Math.abs(heading) * 3) * 1.1;
    }
    if (sp < 4) w *= sp / 4;
    r.turn += (w - r.turn) * (1 - Math.exp(-22 * dt)); // the turn itself always eases, whatever state we go into or out of
    // The body swings out as the hooves let go and lines up again as they bite; the path underneath stays smooth.
    const loose = (k) => lerp(9, 4.1, k), swing = 1 / loose(deep) - 1 / loose(deep0);
    r.yaw = wrapAngle(r.yaw - r.turn * (dt + swing));
    const grip = flying ? (r.fly === 2 ? 2.4 : 1.2) : (r.spinT > 0 ? 4 : loose(deep)) * (grounded ? GRIP[surf] : 1);
    r.vyaw = wrapAngle(r.vyaw + wrapAngle(r.yaw - r.vyaw) * (1 - Math.exp(-grip * dt)));

    // Speed.
    const off = Math.abs(r.d) > o.hw + 0.3 && grounded && !open;
    let max = TOP * (r.mult || 1) * (1 - (r.drift ? 0.09 * Math.max(0, -into) + 0.16 * clamp((r.charge - 3.4) / 1.6, 0, 1) : 0) - 0.1 * lean * lean * (1 - held) * (r.drift ? clamp((0.45 - r.charge) / 0.2, 0, 1) : 1)) * (1 + 0.045 * clamp((lead - r.prog) / 260, 0, 1)) - o.slope * 14, rate = 0.95;
    if (off && r.boostT <= 0 && r.starT <= 0) max *= 0.55;
    if (grounded && r.starT <= 0) max *= r.boostT > 0 ? (1 + PACE[surf]) / 2 : PACE[surf];
    if (r.draft > 0.15) max += 2.5;
    if (r.wisT > 0) max += 4;
    if (r.starT > 0) { max += 8; rate = 2; }
    if (r.boostT > 0) { max += r.boostV; rate = 4.5; }
    if (r.trainT > 0) { max = 54; rate = 3; }
    if (r.roped > 0) max *= 0.72;
    if (r.lassoT > 0) {
      const t = this.racers[r.lassoTo];
      if (!t || t.finT) { r.lassoT = 0; r.lassoTo = -1; } else {
        max += 13; rate = 3; t.roped = 0.15;
        if (t.prog - r.prog < 4.5) { r.lassoT = 0; r.lassoTo = -1; this.boost(r, 0.7, 12); this.emit('boost', r, { k: 'sling' }); }
      }
    } else r.lassoTo = -1;
    if (brake) { max = 6; rate = 1.8; }
    if (r.stumbT > 0) { max = Math.min(max, 18); rate = 1; }
    if (r.spinT > 0) { max = r.spinK === 3 ? 5 : r.spinK === 2 ? 11 : 15; rate = 1.6; }
    if (r.speed > max) rate = off ? 2.4 : Math.min(rate, 1.5) + (brake || r.spinT > 0 ? 1 : 0);
    if (r.air > 0) rate *= 0.3;
    if (r.slow > 0) { const q = Math.min(r.slow, 45 * dt); r.speed -= q; r.slow -= q; }
    r.speed += (max - r.speed) * (1 - Math.exp(-rate * dt)); if (r.speed < 0) r.speed = 0;

    r.kx *= Math.exp(-5 * dt); r.kz *= Math.exp(-5 * dt);
    r.x += (Math.sin(r.vyaw) * r.speed + r.kx) * dt; r.z += (Math.cos(r.vyaw) * r.speed + r.kz) * dt;
    let oldS = r.s; const from = T.mainS(r.path, r.s), was = r.path;
    let q = this.road(r, P.locate(r.x, r.z, r.idx, scratch)); if (r.path !== was) { P = T.paths[r.path]; oldS = q.s; }

    // Fences and rock walls: slide along, never stick.
    const lim = (q.d > 0 ? q.wallR : q.wallL) - 0.7;
    if (Math.abs(q.d) > lim) {
      const side = Math.sign(q.d), push = Math.abs(q.d) - lim;
      r.x += q.tz * side * push; r.z -= q.tx * side * push;
      const into = -wrapAngle(r.vyaw - q.yaw) * side; // how hard we're driving into the wall
      if (into > 0) {
        const a = Math.min(into, 1.5);
        if (a > 0.25 && r.speed > 14) this.emit('bump', r, { v: r.speed * Math.sin(a) });
        r.speed *= 1 - 0.45 * Math.sin(a);
        const face = Math.abs(into) > Math.PI / 2 ? q.yaw : q.yaw + side * 0.05; // turned right round: point back up the trail
        r.vyaw = wrapAngle(face); r.yaw = wrapAngle(r.yaw + wrapAngle(face - r.yaw) * (into > 1.6 ? 1 : 0.35));
        const kn = 3 + r.speed * 0.08; r.kx = q.tz * side * kn; r.kz = -q.tx * side * kn;
        if (r.drift && a > 0.5) { r.drift = 0; r.charge = 0; }
      }
      q = P.locate(r.x, r.z, q.near, scratch);
    }
    r.idx = q.near; r.s = q.s; r.d = q.d; r.prog += T.delta(from, T.mainS(r.path, q.s));

    // Height, ramps, landings.
    const gap = P.gapAt(q.s), lip = r.fly ? null : P.own.ramps.find((p) => { const e = p.lip ?? p.s + p.len, a = P.delta(oldS, e); return a >= 0 && a < 8 && P.delta(q.s, e) < 0; });
    const g = P.ground(q); r.gy = gap ? gap.floor : g; if (r.path !== was && r.air <= 0) r.y = g - r.vy * dt; // same ground, new road
    if (lip && (r.air <= 0 || r.y - g < 2)) { const over = P.gapAt(lip.lip + 1.5); if (r.speed > (over ? 16 : 9)) this.launch(r, lip, over); }
    if (gap && r.air <= 0) { r.air = 0.01; r.vy = Math.min(r.vy, 0); }
    if (r.air > 0) {
      r.vy -= (r.fly === 2 ? FLOAT : G) * dt; r.y += r.vy * dt; r.air += dt;
      if (gap) { if (r.y < g - 1.4 && r.vy < 0) { r.fallT = FALL_T; r.drift = 0; r.charge = 0; r.boostT = 0; r.trick = 0; r.trainT = 0; r.lassoT = 0; r.spinT = 0; r.stumbT = 0; r.armed = 0; this.emit('fall', r, { k: gap.kind }); return; } }
      else if (r.y <= g && r.vy <= 6) { this.touch(r, P, q); r.y = Math.min(g, r.y + 20 * dt); }
    } else {
      const climb = (g - r.y) / dt;
      if (r.vy > 3.5 && climb < r.vy - 5) { r.air = 0.01; r.fly = 0; r.y += r.vy * dt; this.emit('jump', r); }
      else { r.vy = clamp(climb, -20, 14); r.y = climb > 20 ? r.y + 20 * dt : g; }
    }

    const wet = r.air <= 0 && (surf === SURF.WATER || surf === SURF.MUD) ? surf : 0; if (wet && wet !== r.wet && r.speed > 6) this.emit('splash', r, { k: wet === SURF.WATER ? 'water' : 'mud' }); r.wet = wet; r.surf = surf;

    // Logs: hop them for a burst, clip them and stumble.
    const passed = (s) => { const a = P.delta(oldS, s), b = P.delta(q.s, s); return a >= 0 && b < 0 && a < 8; };
    for (const h of P.own.hurdles) if (passed(h.s) && Math.abs(r.d - h.d) < h.w + 0.5) {
      if (r.air > 0) { this.boost(r, 0.7, 12); this.emit('clear', r); this.emit('boost', r, { k: 'clear' }); }
      else if (r.starT <= 0 && r.trainT <= 0 && r.invT <= 0 && r.wisT <= 0) { r.stumbT = 0.7; this.lose(r, 0.42); r.armed = 0; r.drift = 0; r.charge = 0; r.boostT = 0; this.emit('stumble', r); }
    }
    // Barrels: jump them for a burst, clip one and it goes flying while you lose a little pace.
    for (const b of P.own.barrels) {
      const c = b.i; if (this.barrelT[c] > 0) continue;
      if (passed(b.s) && r.air > 0.03 && Math.abs(b.d - r.d) < 1.9) { this.boost(r, 0.7, 12); this.emit('clear', r); this.emit('boost', r, { k: 'clear' }); }
      else if (!this.predict && r.air < 0.03 && (b.x - r.x) ** 2 + (b.z - r.z) ** 2 < 1.9) { this.barrelT[c] = 5; this.emit('barrel', r, { c }); if (r.starT <= 0 && r.trainT <= 0 && r.wisT <= 0) this.lose(r, 0.14); }
    }
    // Slide tight past the inside of a bend and the slide charges faster.
    for (const k of P.own.corners) if (passed(k.apex) && r.drift === k.side && r.d * k.side > q.hw - 6) { this.charge(r, 0.6); this.emit('apex', r); }
    // Cattle, mine carts, the night train.
    for (const h of this.parts) {
      if (h.path !== r.path || !h.r) continue; const ds = Math.abs(P.delta(h.s, r.s)); if (ds > 6) continue;
      if (h.type === 'train') { if (h.running && ds < h.r + 0.9 && r.d < h.front + 0.8 && r.d > h.back - 0.8 && r.y - h.y < 4) this.hit(r, 'train'); }
      else if ((h.x - r.x) ** 2 + (h.z - r.z) ** 2 < (h.r + 0.7) ** 2 && r.y - h.y < 1.7) this.hit(r, h.type);
    }

    // Boost strips and item crates.
    if (r.air <= 0) for (const p of P.own.pads) { const ds = P.delta(p.s, r.s); if (ds > -1 && ds < p.len && Math.abs(r.d - p.d) < p.w + 0.6 && r.spinT <= 0) { if (r.boostT < 0.5) this.emit('boost', r, { k: 'pad' }); this.boost(r, 0.95, 15); } }
    if (!this.predict && !r.finT) for (const c of P.own.boxes) {
      const b = c.i; if (this.boxT[b] > 0) continue; const dx = c.x - r.x, dz = c.z - r.z;
      if (dx * dx + dz * dz < 4.6 && r.y - c.y < 4) { this.boxT[b] = 3; this.emit('box', r, { b }); if (!r.item && r.rollT <= 0) r.rollT = 1.25; }
    }
    if (!this.predict && !r.finT) for (const c of P.own.secrets) if (this.secretT[c.i] <= 0 && (c.x - r.x) ** 2 + (c.z - r.z) ** 2 < 22 && r.y - c.y < 4) { // buried gold: fresh horse, a head start and something good
      this.secretT[c.i] = 12; this.boost(r, 2, 16); this.emit('secret', r, { k: c.i }); if (!r.item) { r.rollT = 0; r.item = pickItem(this.racers.length, this.racers.length, this.rand, { devil: true, train: this.time < 15 }); r.itemN = ITEMS[r.item].n || 1; this.emit('item', r, { item: r.item }); }
    }
    if (r.rollT > 0) {
      r.rollT -= dt;
      if (r.rollT <= 0) {
        if (this.predict) r.rollT = 0.001; else {
          r.rollT = 0; const busy = this.ents.some((e) => e.type === E.DEVIL);
          r.item = pickItem(r.place, this.racers.length, this.rand, { devil: busy || this.time < 20, train: this.time < 15 }); r.itemN = ITEMS[r.item].n || 1; this.emit('item', r, { item: r.item });
        }
      }
    }
    if (!this.predict) {
      const use = inp.use ?? r.useSeen;
      if (use !== r.useSeen) { r.useSeen = use; if (r.item && r.spinT <= 0 && !r.finT && !r.trail) { if (r.item === ITEM.sixshooter) this.fire(r); else if (r.item === ITEM.shotgun) r.aimT = 0.001; else if (inp.held && TRAILS.has(ITEMS[r.item].id)) { r.trail = 1; this.emit('trail', r); } else this.use(r); } }
      else if (r.item === ITEM.sixshooter && inp.held && r.fireT <= 0 && r.spinT <= 0 && !r.finT) this.fire(r);
      else if (r.trail && !inp.held) { r.trail = 0; if (r.item && r.spinT <= 0) this.use(r); }
      if (r.aimT > 0) { if (r.item !== ITEM.shotgun || r.spinT > 0) r.aimT = 0; else if (!inp.held) this.blast(r, false); else if ((r.aimT += dt) > 0.28) this.blast(r, true); }
      // Drafting
      let tail = false; if (r.speed > 25) for (const t of this.racers) { if (t === r) continue; const gap = t.prog - r.prog; if (gap > 2.5 && gap < 13 && t.path === r.path && Math.abs(t.d - r.d) < 1.7) { tail = true; break; } }
      r.draft = clamp(r.draft + (tail ? dt : -dt * 1.5), 0, 2); if (r.draft > 1.25) { r.draft = 0; this.boost(r, 0.9, 13); this.emit('boost', r, { k: 'draft' }); }
      // Unstick anyone who somehow stops dead.
      r.stuck = r.speed < 3 && r.spinT <= 0 && !brake ? r.stuck + dt : 0;
      if (r.stuck > 2) { const p = P.place(r.s, 0); r.x = p.x; r.z = p.z; r.y = p.y; r.yaw = r.vyaw = p.yaw; r.d = 0; r.speed = 12; r.stuck = 0; r.invT = 1.5; }
      const fin = this.laps * T.length;
      if (!r.finT && r.prog >= fin) { r.finT = this.time; r.auto = true; r.item = 0; r.trail = 0; r.rollT = 0; this.rank(); this.emit('finish', r, { place: r.place }); }
      const lp = this.lap(r); if (r.lapSeen === undefined) r.lapSeen = 1; if (lp > r.lapSeen && !r.finT) { r.lapSeen = lp; this.emit('lap', r, { lap: lp, last: lp === this.laps }); }
    }
  }

  use(r) {
    const id = ITEMS[r.item].id, T = this.track, P = T.paths[r.path]; let ok = true;
    const nextAhead = (near) => { let best = null; for (const t of this.racers) if (t !== r && (!near || t.path === r.path || Math.hypot(t.x - r.x, t.z - r.z) < 45) && !t.finT && t.prog > r.prog && (!best || t.prog < best.prog)) best = t; return best; };
    const spawn = (type, o) => { if (this.ents.length > 28) { const k = this.ents.findIndex((e) => e.type === E.SNAKE); this.ents.splice(Math.max(0, k), 1); } this.ents.push({ id: this.nextId = (this.nextId % 60000) + 1, type, s: r.s, d: r.d, h: 0, vs: 0, vd: 0, vh: 0, owner: r.i, target: -1, t: 0, path: r.path, ...o }); };
    const head = -wrapAngle(r.vyaw - P.at(r.s, scratch2).yaw);
    if (id === 'carrot' || id === 'carrots') { this.boost(r, 1.25, 17); this.emit('boost', r, { k: 'carrot' }); }
    else if (id === 'snake') spawn(E.SNAKE, { s: r.s - 4 });
    else if (id === 'tumbleweed') spawn(E.TUMBLE, { s: r.s + 4, vs: Math.max(48, r.speed + 16), vd: Math.sin(clamp(head, -0.6, 0.6)) * 48 });
    else if (id === 'horseshoe') { const t = nextAhead(); spawn(E.SHOE, { s: r.s + 3, vs: Math.max(56, r.speed + 18), target: t ? t.i : -1 }); }
    else if (id === 'dynamite') spawn(E.TNT, { s: r.s + 2, h: 2, vs: r.speed + 15, vh: 11, vd: Math.sin(clamp(head, -0.5, 0.5)) * 30 });
    else if (id === 'lasso') { const t = nextAhead(true); if (t && t.prog - r.prog < 85) { r.lassoTo = t.i; r.lassoT = 2.6; } else ok = false; }
    else if (id === 'whiskey') { r.wisT = 5; r.stumbT = 0; this.boost(r, 0.8, 9); }
    else if (id === 'horde') spawn(E.HORDE, { s: r.s + 9, d: 0, vs: Math.max(50, r.speed + 12) });
    else if (id === 'star') { r.starT = 6.5; }
    else if (id === 'train') { r.trainT = 5; r.drift = 0; }
    else if (id === 'devil') spawn(E.DEVIL, { s: r.s + 5, vs: 78 });
    if (!ok) { this.emit('nope', r); return; }
    this.emit('use', r, { item: r.item, to: r.lassoTo });
    if (--r.itemN <= 0) { r.item = 0; r.itemN = 0; }
  }

  coastEnts(dt) { for (const e of this.ents) { e.s += e.vs * dt; e.d += e.vd * dt; if (e.h > 0 || e.vh > 0) { e.vh -= G * dt; e.h = Math.max(0, e.h + e.vh * dt); } } }

  boom(e) {
    const p = this.track.paths[e.path].place(e.s, e.d); this.emit('boom', null, { x: p.x, y: p.y, z: p.z });
    for (const r of this.racers) { const dx = r.x - p.x, dz = r.z - p.z; if (dx * dx + dz * dz < 56 && Math.abs(r.y - p.y) < 6) this.hit(r, 'boom', e.owner); }
  }

  move(e, path, x, z, hint) { const o = this.track.paths[path].locate(x, z, Math.max(0, hint), scratch3, 20); e.path = path; e.s = o.s; e.d = o.d; } // same place, other road

  stepEnts(dt) {
    const T = this.track;
    for (const e of this.ents) {
      e.t += dt; e.s += e.vs * dt; e.d += e.vd * dt; let P = T.paths[e.path];
      if (P.loop) e.s = P.wrap(e.s); else if (e.s > P.length || e.s < 0) { const over = e.s < 0 ? e.s : e.s - P.length, w = P.place(e.s, e.d); this.move(e, 0, w.x + Math.sin(w.yaw) * over, w.z + Math.cos(w.yaw) * over, (e.s < 0 ? P.from : P.to) / T.ds); P = T; }
      const aim = this.racers[e.target]; if (aim && aim.path && !e.path && (e.type === E.SHOE || e.type === E.DEVIL)) { const B = T.paths[aim.path], a = T.delta(B.from, e.s); if (a >= 0 && a < B.nose) { const w = P.place(e.s, e.d); this.move(e, aim.path, w.x, w.z, a / B.ds); P = B; } }
      const q = P.at(e.s, scratch), lim = (e.d > 0 ? q.wallR : q.wallL) - 1;
      if (Math.abs(e.d) > lim) { e.d = Math.sign(e.d) * lim; e.vd *= -1; }
      if (e.type === E.SNAKE) { if (e.t > 45) e.dead = 1; }
      else if (e.type === E.TUMBLE) { e.h = Math.abs(Math.sin(e.t * 7)) * 0.9; if (e.t > 5) e.dead = 1; }
      else if (e.type === E.SHOE) {
        const t = this.racers[e.target];
        if (t && !t.finT) { const gap = T.delta(T.mainS(e.path, e.s), T.mainS(t.path, t.s)); e.vd = clamp(((t.path === e.path ? t.d : t.path ? T.paths[t.path].side * q.hw * 0.5 : 0) - e.d) * (gap < 30 ? 5 : 1.5), -26, 26); if (gap < -6) e.target = -1; } else { e.vd = -e.d * 0.4; if (e.t > 3) e.dead = 1; }
        if (e.t > 9) e.dead = 1;
      } else if (e.type === E.TNT) {
        if (e.h > 0 || e.vh > 0) { e.vh -= G * dt; e.h += e.vh * dt; if (e.h <= 0) { e.h = 0; e.vh = 0; e.vs = 0; e.vd = 0; e.t = 10; } }
        else if (e.t > 11.1) { this.boom(e); e.dead = 1; }
      } else if (e.type === E.DEVIL) {
        let L = null; for (const r of this.racers) if (!r.finT && (!L || r.prog > L.prog)) L = r;
        if (!L || e.t > 40) { e.dead = 1; continue; }
        const gap = T.delta(T.mainS(e.path, e.s), T.mainS(L.path, L.s)), same = L.path === e.path, near = gap > -30 && gap < 45; e.target = L.i;
        e.vs = near ? Math.max(8, L.speed + (same && gap > -8 ? 16 : gap - 14)) : 78; e.vd = near && same ? clamp((L.d - e.d) * 6, -30, 30) : Math.sin(e.t * 2.4) * 9;
        if (same && Math.abs(gap) < 2.6 && Math.abs(L.d - e.d) < 2.6) { if (this.hit(L, 'devil', e.owner) || L.starT > 0 || L.trainT > 0) e.dead = 1; continue; }
      } else if (e.type === E.HORDE) {
        e.vd = clamp((Math.sin(e.t * 1.1 + e.owner) * q.hw * 0.4 - e.d) * 3, -14, 14); if (e.t > 5.5) e.dead = 1;
        for (const r of this.racers) if (r.i !== e.owner && r.path === e.path && Math.abs(P.delta(e.s, r.s)) < 6.5 && Math.abs(r.d - e.d) < 3.4 && r.y - q.y < 2.6) this.hit(r, 'cow', e.owner);
        continue;
      }
      if (e.dead) continue;
      const p = P.place(e.s, e.d), R = e.type === E.DEVIL ? 2.4 : e.type === E.SNAKE ? 1.7 : 1.8;
      for (const r of this.racers) {
        if (r.i === e.owner && e.t < (e.type === E.SNAKE ? 1 : 0.6)) continue;
        if (e.type === E.DEVIL && (r.i === e.owner || r.i === e.target)) continue;
        if (e.type === E.TNT && e.h > 2.2) continue;
        if (r.air > 0 && e.h <= 0 && r.y - p.y > 0.5 && (e.type === E.SNAKE || e.type === E.TNT)) continue; // jumped it
        const dx = r.x - p.x, dz = r.z - p.z; if (dx * dx + dz * dz > R * R || r.y - p.y - e.h > 2.4 || r.y - p.y < -4) continue;
        if (e.type === E.TNT) { this.boom(e); e.dead = 1; }
        else if (e.type === E.DEVIL) this.hit(r, 'devil', e.owner);
        else if (r.trail && e.type !== E.SNAKE && (r.path !== e.path || P.delta(e.s, r.s) > -0.5)) { r.trail = 0; r.item = 0; r.itemN = 0; this.emit('block', r); e.dead = 1; }
        else { if (!this.hit(r, e.type === E.SNAKE ? 'snake' : e.type === E.TUMBLE ? 'tumble' : 'shoe', e.owner)) this.emit('poof', null, { x: p.x, y: p.y, z: p.z }); e.dead = 1; }
        break;
      }
      if (!e.dead && (e.type === E.TUMBLE || e.type === E.SHOE)) for (const f of this.ents) if (f !== e && !f.dead && f.path === e.path && (f.type === E.SNAKE || f.type === E.TNT) && Math.abs(P.delta(e.s, f.s)) < 1.5 && Math.abs(f.d - e.d) < 1.6) { f.dead = e.dead = 1; if (f.type === E.TNT) this.boom(f); else this.emit('poof', null, { x: p.x, y: p.y, z: p.z }); break; }
    }
    this.ents = this.ents.filter((e) => !e.dead);
  }

  collide() {
    const R = this.racers;
    for (let a = 0; a < R.length; a++) for (let b = a + 1; b < R.length; b++) {
      const p = R[a], q = R[b]; let dx = q.x - p.x, dz = q.z - p.z; const dd = dx * dx + dz * dz, min = RAD * 2;
      if (dd > min * min || Math.abs(p.y - q.y) > 2.4) continue;
      const pw = p.starT > 0 || p.trainT > 0, qw = q.starT > 0 || q.trainT > 0;
      if (pw !== qw) { if (this.hit(pw ? q : p, 'ram', (pw ? p : q).i)) continue; }
      const back = p.prog < q.prog ? p : q, front = back === p ? q : p;
      if (front.trail && front.prog - back.prog > 0.8 && this.hit(back, 'snake', front.i)) { front.trail = 0; front.item = 0; front.itemN = 0; continue; }
      const l = Math.sqrt(dd) || 0.01; dx /= l; dz /= l; const pen = (min - l) / 2;
      p.x -= dx * pen; p.z -= dz * pen; q.x += dx * pen; q.z += dz * pen;
      const rel = (Math.sin(p.vyaw) * p.speed + p.kx - Math.sin(q.vyaw) * q.speed - q.kx) * dx + (Math.cos(p.vyaw) * p.speed + p.kz - Math.cos(q.vyaw) * q.speed - q.kz) * dz;
      if (rel > 0) { const j = Math.min(9, 1.5 + rel * 0.7); p.kx -= dx * j; p.kz -= dz * j; q.kx += dx * j; q.kz += dz * j; if (rel > 2.5) this.emit('clash', p, { j: q.i, v: rel }); }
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
    const T = this.track, m = r.mem, dt = DT, skill = r.bot ? m.skill : 0.6;
    if (this.phase === 'count') { if (m.go === undefined) m.go = this.rand(); return { steer: 0, drift: m.go < 0.25 + this.level * 0.2 && this.count < 0.55, use: 0 }; }
    m.t -= dt;
    const P = T.paths[r.path], here = P.at(r.s, {}), look = 9 + r.speed * 0.42;
    // Pick a way round as each fork comes into view: riders spread out, better ones dare the shortcuts.
    if (r.path) m.plan = 0;
    else {
      if (m.plan && T.delta(T.paths[m.plan].from, r.s) > T.paths[m.plan].nose + 8) m.plan = 0;
      if (!m.plan) for (const B of T.paths) { if (!B.id) continue; const q = T.delta(r.s, B.from); if (q < 0 || q > 130) continue; const key = B.id + this.lap(r) * 8; if (m.seen === key) continue; m.seen = key; const roll = this.rand(), odds = B.type === 'route' ? 0.5 : B.type === 'shortcut' ? (skill > 0.6 ? 0.2 + skill * 0.4 : 0.1) : r.item ? 0.03 : 0.12; if (m.force !== undefined ? B.id === m.force : r.bot && roll < odds) { m.plan = B.id; break; } }
    }
    const plan = m.plan || 0, dist = (t) => T.ahead(r.path, r.s, t, plan);
    if (m.t <= 0) { // pick a lane a few times a second
      m.t = 0.35 + this.rand() * 0.35;
      const far = T.along(r.path, r.s, 38, plan, {}); let lane = clamp(-far.curv * 230, -0.62, 0.62) * far.hw * (0.5 + skill * 0.4) + Math.sin(this.time * 0.35 + r.i * 2.1) * 1.8;
      if (!r.item && r.rollT <= 0) for (let b = 0; b < T.boxes.length; b++) { const q = dist(T.boxes[b]); if (q > 4 && q < 55 && this.boxT[b] <= q / 40) { const c = T.boxes[b].d; if (m.box === undefined || Math.abs(c - r.d) < Math.abs(m.box - r.d)) m.box = c; } }
      if (m.box !== undefined) { lane = m.box; m.box = undefined; }
      else for (const p of T.pads) { const q = dist(p); if (q > 5 && q < 60 && skill > 0.55) lane = p.d; }
      for (const e of this.ents) { const q = dist(e); if ((e.type === E.SNAKE || e.type === E.TNT) && q > 0 && q < 34 && Math.abs(e.d - lane) < 2.8 && this.rand() < 0.45 + skill * 0.5) lane = e.d + (e.d > lane || e.d > here.hw * 0.6 ? -4 : 4); }
      for (const t of this.racers) { const q = dist(t); if (t !== r && q > 0 && q < 9 && Math.abs(t.d - lane) < 2 && t.speed < r.speed - 1) lane += t.d > 0 ? -3.4 : 3.4; }
      for (const h of this.parts) { const q = dist(h); if (h.type !== 'train' && h.r && q > 0 && q < (h.type === 'cart' ? 62 : 42) && Math.abs(h.d - lane) < 4 && this.rand() < 0.5 + skill * 0.45) lane = h.type === 'cow' ? h.d + (Math.abs(wrapAngle(h.yaw - here.yaw + Math.PI / 2)) < 1 ? -5 : 5) : h.d + (h.d > 0 ? -5.4 : 5.4); }
      for (const b of T.barrels) { const q = dist(b); if (q > 0 && q < 50 && Math.abs(b.d - lane) < 2.2) lane = b.d > 0 ? -2 : 2; }
      if (!r.path) for (const B of T.paths) if (B.id && B.id !== plan) { const a = T.delta(B.from, r.s); if (a > -40 && a < B.nose + 20 && lane * B.side > here.hw * 0.3) lane = B.side * here.hw * 0.3; } // not my turning: keep clear of it
      m.lane = clamp(lane, -here.hw + 1.4, here.hw - 1.4);
    }
    const tg = T.along(r.path, r.s, look, plan, {}), lane = clamp(m.lane, -tg.hw + 1.2, tg.hw - 1.2);
    const want = Math.atan2(tg.x - tg.tz * lane - r.x, tg.z + tg.tx * lane - r.z), err = -wrapAngle(want - r.yaw);
    let steer = clamp(err * 3.2, -1, 1);
    const bend = T.along(r.path, r.s, 16, plan, scratch3).curv, sharp = Math.abs(bend) > 0.0125;
    // Hard bends are always slid.
    let drift = r.drift ? (Math.abs(bend) > 0.005 && r.charge < 3 && err * r.drift > -0.22) : sharp && Math.abs(err) > 0.12 && (Math.abs(bend) > 0.02 || skill > 0.62 - this.level * 0.12);
    m.press = Math.max(0, (m.press || 0) - dt); if (drift && !r.wasDrift) m.press = 0.24; if (m.press > 0) drift = true; // once down, down for a moment: no fluttering
    if (r.drift) steer = clamp(err * 3.4 - r.drift * 0.1, -1, 1);
    if (r.air > 0) { m.press = 0; drift = r.fly === 2 && r.air > 0.25 && r.air < 0.55 && !r.trick && skill > 0.6 && !r.wasDrift; }
    for (const l of [P.own.hurdles, P.own.barrels]) for (const h of l) { const q = P.delta(r.s, h.s); if (q > 0 && q < r.speed * 0.32 && Math.abs(r.d - h.d) < (h.w || 1) + 0.8 && r.air <= 0) { if (m.hop !== h) { m.hop = h; m.jump = this.rand() < 0.35 + skill * 0.6; } drift = m.jump && !r.wasDrift; m.press = 0; if (m.jump) steer = clamp(steer, -0.5, 0.5); } }
    for (const e of this.ents) if (r.air <= 0 && !r.drift && e.path === r.path && (e.type === E.SNAKE || (e.type === E.TNT && e.h <= 0))) { const q = P.delta(r.s, e.s); if (q > 0 && q < r.speed * 0.32 && Math.abs(r.d - e.d) < 2) { if (m.hop !== e.id) { m.hop = e.id; m.jump = this.rand() < 0.15 + skill * 0.5; } if (m.jump) { drift = !r.wasDrift; m.press = 0; } } }
    let brake = false;
    for (const h of this.parts) if (h.type === 'train' && h.path === r.path && r.trainT <= 0 && r.starT <= 0) { const q = P.delta(r.s, h.s), eta = q / Math.max(r.speed, 8); if (q > 2 && q < 46 && (h.running ? h.back < here.hw : eta > h.warn - 0.35 && eta < h.warn + 2.6)) brake = true; }
    // Pace: difficulty plus a little elastic to keep the pack together.
    if (r.bot) {
      let h = -1e9; for (const t of this.racers) if (!t.bot && !t.finT && t.prog > h) h = t.prog;
      const gap = h > -1e8 ? r.prog - h : 0, base = [0.87, 0.945, 1.0][this.level];
      r.mult = base + (m.skill - 0.75) * 0.06 - clamp(gap / 170, -1, 1) * (gap > 0 ? 0.07 : 0.05);
    } else r.mult = r.finT ? 0.8 : 0.93;
    // Items
    let held = false;
    if (r.item && r.bot) {
      if (m.hold === undefined) m.hold = 0.8 + this.rand() * 4;
      m.hold -= dt;
      const id = ITEMS[r.item].id, straight = Math.abs(bend) < 0.008; let go = m.hold <= 0;
      const gapTo = (f) => this.racers.some((t) => t !== r && !t.finT && t.path === r.path && f(P.delta(r.s, t.s), t));
      if (go && id.startsWith('carrot')) go = straight;
      if (go && id === 'snake') go = gapTo((q) => q < -4 && q > -26) || m.hold < -8;
      if (go && id === 'tumbleweed') go = gapTo((q, t) => q > 6 && q < 60 && Math.abs(t.d - r.d) < 4) || m.hold < -7;
      if (go && id === 'sixshooter') go = gapTo((q, t) => q > 5 && q < 42 && t.invT <= 0 && Math.abs(t.d - r.d) < 3.5) || m.hold < -8;
      if (go && id === 'shotgun') { if (gapTo((q, t) => q < -2 && q > -11 && t.invT <= 0 && Math.abs(t.d - r.d) < 4)) m.back = 0.4; else go = gapTo((q, t) => q > 2 && q < 12 && t.invT <= 0 && Math.abs(t.d - r.d) < 4) || m.hold < -12; }
      if (go && id === 'whiskey') go = straight;
      if (go && id === 'horde') go = gapTo((q) => q > 14 && q < 110) || m.hold < -8;
      if (go && id === 'dynamite') go = gapTo((q) => q > 12 && q < 48) || m.hold < -9;
      if (go && id === 'lasso') go = gapTo((q) => q > 14 && q < 80);
      if (go) { m.use++; m.hold = r.itemN > 1 ? (id === 'sixshooter' ? 0.35 + this.rand() * 0.5 : 1 + this.rand() * 1.6) : undefined; }
    }
    if (m.back > 0) { m.back -= dt; held = true; }
    return { steer, drift, brake, held, use: m.use };
  }

  // ---- Snapshots ----
  // Header: tick, phase, count, time, racers, ents, crates taken (3 x 24 bits), barrels down, secrets taken, spare.
  save() {
    const n = this.racers.length, m = this.ents.length, a = new Float32Array(HEAD + n * F.length + m * EF.length), bits = (A, from) => { let q = 0; for (let b = 0; b < BITS && from + b < A.length; b++) if (A[from + b] > 0) q += 2 ** b; return q; };
    a.set([this.tick, ['count', 'race', 'done'].indexOf(this.phase), this.count, this.time, n, m, bits(this.boxT, 0), bits(this.boxT, BITS), bits(this.boxT, BITS * 2), bits(this.barrelT, 0), bits(this.secretT, 0), 0]);
    let k = HEAD; for (const r of this.racers) for (const f of F) a[k++] = r[f]; for (const e of this.ents) for (const f of EF) a[k++] = e[f];
    return a;
  }
  load(a) {
    this.tick = a[0]; this.phase = ['count', 'race', 'done'][a[1]]; this.count = a[2]; this.time = a[3];
    const n = a[4], m = a[5], bits = (A, w, from) => { for (let b = 0; b < BITS && from + b < A.length; b++) A[from + b] = Math.floor(w / 2 ** b) % 2 ? 1 : 0; };
    bits(this.boxT, a[6], 0); bits(this.boxT, a[7], BITS); bits(this.boxT, a[8], BITS * 2); bits(this.barrelT, a[9], 0); bits(this.secretT, a[10], 0);
    let k = HEAD; for (let i = 0; i < n; i++) { const r = this.racers[i]; for (const f of F) r[f] = a[k++]; }
    const old = this.ents; this.ents = []; for (let i = 0; i < m; i++) { const e = {}; for (const f of EF) e[f] = a[k++]; const was = old.find((x) => x.id === e.id); if (was) e.view = was.view; this.ents.push(e); }
  }
}
