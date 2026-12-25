// The whole race simulation. No DOM, no rendering, so it runs the same on the host, on phones
// (to predict ahead of the network) and in Node tests.
import { Track, clamp, lerp, wrapAngle, rng } from './track.js';
import { ITEM, ITEMS, pickItem } from './items.js';

export const DT = 1 / 60;
export const TOP = 36;            // m/s flat out
export const MAX_RACERS = 8;
export const COUNT = 4;           // seconds from grid to GO
export const DRIFT_LV = [0.5, 1.15, 2];
const G = 30, RAD = 1.15, HOP = 4, JUMP = 9.2;
export const KICKS = 3, KICK_REST = 5; // kicks in the horse, seconds to earn one back
const TRAILS = new Set(['snake', 'horseshoe', 'tumbleweed', 'dynamite']); // items you can hold behind you as a shield

// Every field here is copied into network snapshots, in this order.
export const F = ['x', 'y', 'z', 'vy', 'yaw', 'vyaw', 'speed', 'steer', 'drift', 'charge', 'boostT', 'boostV', 'spinT', 'spinK', 'invT', 'starT', 'trainT',
  'lassoT', 'lassoTo', 'roped', 'item', 'itemN', 'rollT', 'prog', 'idx', 's', 'd', 'kx', 'kz', 'air', 'trick', 'finT', 'place', 'flags', 'mult', 'draft', 'hold', 'wasDrift', 'stumbT', 'trail', 'kick', 'wasKick'];
const EF = ['id', 'type', 's', 'd', 'h', 'vs', 'vd', 'vh', 'owner', 'target', 't'];
export const E = { SNAKE: 1, TUMBLE: 2, SHOE: 3, TNT: 4, DEVIL: 5 };

const scratch = {}, scratch2 = {};

export class World {
  constructor(def, riders, opts = {}) {
    this.track = new Track(def);
    this.laps = opts.laps || def.laps; this.predict = !!opts.predict; this.level = opts.level ?? 1;
    this.rand = rng(opts.seed ?? 1);
    this.tick = 0; this.time = 0; this.count = opts.count ?? COUNT; this.phase = 'count'; this.endT = 0;
    this.boxT = new Float32Array(this.track.boxes.length); this.barrelT = new Float32Array(this.track.barrels.length); this.parts = [];
    this.ents = []; this.nextId = 1; this.events = [];
    this.racers = riders.map((r, i) => {
      const row = Math.floor(i / 4), col = i % 4, p = this.track.place(-(7 + row * 6 + col * 1.6), (col - 1.5) * 4.2);
      const o = {}; for (const f of F) o[f] = 0;
      Object.assign(o, { i, bot: !!r.bot, auto: false, x: p.x, y: p.y, z: p.z, yaw: p.yaw, vyaw: p.yaw, s: p.s, d: p.d, prog: p.s - this.track.length, idx: Math.round(p.s / this.track.ds) % this.track.N, lassoTo: -1, place: i + 1, mult: 1, kick: KICKS, useSeen: 0, stuck: 0, mem: { lane: p.d, t: 0, use: 0, skill: 0.5 + this.rand() * 0.5 } });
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
        const inp = this.input(r, inputs); r.hold = inp.drift ? r.hold + dt : 0; r.steer = lerp(r.steer, inp.steer, 0.2);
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
    if (this.predict) { const i = inputs[r.i]; return i || { steer: r.steer, drift: !!(r.flags & 1), brake: !!(r.flags & 2), assist: !!(r.flags & 4), held: !!(r.flags & 8), kick: !!(r.flags & 16) }; }
    if (r.bot || r.auto || r.finT) return this.think(r);
    return inputs[r.i] || { steer: 0 };
  }

  boost(r, t, v) { if (t > r.boostT || v > r.boostV) { r.boostT = Math.max(r.boostT, t); r.boostV = Math.max(v, r.boostT > 0 ? r.boostV : 0); } }

  hit(r, kind, by = -1) {
    if (r.invT > 0 || r.starT > 0 || r.trainT > 0 || r.spinT > 0 || this.predict) return false;
    const big = kind === 'boom' || kind === 'devil' || kind === 'train';
    if (r.trail) { r.trail = 0; r.item = 0; r.itemN = 0; } r.stumbT = 0;
    r.spinT = big ? 1.7 : 1.2; r.spinK = big ? 2 : 1; r.invT = r.spinT + 2; r.speed *= 0.3; r.drift = 0; r.charge = 0; r.boostT = 0; r.lassoT = 0; r.lassoTo = -1;
    if (big) { r.vy = 11; r.air = 0.01; }
    this.emit('hit', r, { k: kind, by });
    return true;
  }

  charge(r, q) { const was = r.charge; r.charge += q; for (let l = 0; l < 3; l++) if (was < DRIFT_LV[l] && r.charge >= DRIFT_LV[l]) this.emit('charge', r, { lv: l + 1 }); }

  stepRacer(r, inp, dt, lead) {
    const T = this.track;
    for (const k of ['boostT', 'spinT', 'invT', 'starT', 'trainT', 'lassoT', 'roped', 'stumbT']) if (r[k] > 0) r[k] = Math.max(0, r[k] - dt);
    if (r.boostT <= 0) r.boostV = 0;
    let steer = clamp(inp.steer || 0, -1, 1), drift = !!inp.drift, brake = !!inp.brake;
    r.flags = (drift ? 1 : 0) | (brake ? 2 : 0) | (inp.assist ? 4 : 0) | (inp.held ? 8 : 0) | (inp.kick ? 16 : 0);
    const grounded = r.air <= 0, o = T.at(r.s, scratch);
    const ahead = T.yaw[(r.idx + Math.round(3 + r.speed * 0.16)) % T.N];

    if (r.trainT > 0) { // autopilot down the middle
      const tgt = T.at(r.s + 14, scratch2), want = Math.atan2(tgt.x - r.x, tgt.z - r.z);
      steer = clamp(-wrapAngle(want - r.yaw) * 4, -1, 1); drift = false; brake = false;
    }
    if (r.spinT > 0) { steer = 0; drift = false; }
    r.steer += clamp(steer - r.steer, -dt * 11, dt * 11);

    // KICK. Heels in: a hard surge. Three in the horse, and they come back with time, clean slides and jumps.
    r.kick = Math.min(KICKS, r.kick + dt / KICK_REST);
    if (inp.kick && !r.wasKick && r.kick >= 1 && r.spinT <= 0 && r.stumbT <= 0) { r.kick -= 1; r.speed += 2.5; this.boost(r, 1.05, 10); this.emit('kick', r); }
    r.wasKick = inp.kick ? 1 : 0;

    // JUMP / SLIDE. On a straight it's a proper jump. Turning into a bend it's a small hop that drops into a slide: hold, then let go to burst out.
    const press = drift && !r.wasDrift, able = r.spinT <= 0 && r.stumbT <= 0;
    if (press && able && grounded) { r.vy = Math.abs(r.steer) > 0.3 && Math.abs(o.curv) > 0.006 ? HOP : JUMP; r.air = 0.01; this.emit('hop', r); }
    else if (press && able && r.air > 0.1 && !r.trick && r.y - T.ground(Object.assign(o, { d: r.d })) > 0.9) { r.trick = 1; this.emit('trick', r); }
    if (drift && !r.drift && able && !r.trick && Math.abs(r.steer) > 0.2 && r.speed > 15 && r.air < 0.35 && r.vy <= HOP) { r.drift = Math.sign(r.steer); r.charge = 0; }
    if (r.drift && (!drift || r.speed < 11)) {
      const lv = r.charge >= DRIFT_LV[2] ? 3 : r.charge >= DRIFT_LV[1] ? 2 : r.charge >= DRIFT_LV[0] ? 1 : 0;
      if (lv && !drift) { r.kick = Math.min(KICKS, r.kick + 0.3 * lv); this.boost(r, [0, 0.7, 1.2, 1.9][lv], [0, 13, 15, 17][lv]); this.emit('boost', r, { k: 'slide', lv }); }
      r.drift = 0; r.charge = 0;
    }
    if (r.drift && r.air <= 0) this.charge(r, dt * (0.7 + 0.75 * Math.max(0, r.steer * r.drift)));
    r.wasDrift = drift ? 1 : 0;
    const flying = r.air > 0 && !r.drift && r.y - r.gy > 0.6;

    // Turning. Positive steer = right = decreasing yaw.
    const sp = r.speed, tight = sp < 24 ? 1 + (24 - sp) / 40 : 1;
    // In a slide the thumb still decides the line: neutral drifts gently in, full lean is a touch tighter than normal, leaning away runs straight.
    let w = r.drift ? r.drift * Math.max(0, 0.32 + 1.3 * r.steer * r.drift) : r.steer * 1.4 * tight;
    if (r.drift && inp.assist) w += (clamp(-wrapAngle(ahead - r.yaw) * 2.4, -1.6, 1.6) - w) * 0.35; // helping hand follows the bend
    if (sp < 4) w *= sp / 4;
    if (flying) w *= 0.6; if (r.stumbT > 0) w *= 0.5;
    r.yaw = wrapAngle(r.yaw - w * dt);
    if (inp.assist && r.spinT <= 0) { // gentle trail-sense for phone players
      const rel = wrapAngle(ahead - r.yaw), idle = 1 - Math.min(1, Math.abs(steer) / 0.3);
      r.yaw = wrapAngle(r.yaw + clamp(rel, -0.6, 0.6) * 1.5 * idle * dt);
      const out = r.d / o.hw, heading = -wrapAngle(r.yaw - o.yaw); // + = pointing right
      if (Math.abs(out) > 0.72 && heading * out > 0) r.yaw = wrapAngle(r.yaw + Math.sign(out) * Math.min(1, (Math.abs(out) - 0.72) * 3) * Math.min(1, Math.abs(heading) * 3) * 1.1 * dt);
    }
    const grip = flying ? 1.2 : r.drift ? 6 : 9;
    r.vyaw = wrapAngle(r.vyaw + wrapAngle(r.yaw - r.vyaw) * (1 - Math.exp(-grip * dt)));

    // Speed.
    const off = Math.abs(r.d) > o.hw + 0.3 && grounded;
    let max = TOP * (r.mult || 1) * (1 - 0.06 * Math.abs(r.steer) * (r.drift ? 0 : 1)) * (1 + 0.045 * clamp((lead - r.prog) / 260, 0, 1)) - o.slope * 14, rate = 0.95;
    if (off && r.boostT <= 0 && r.starT <= 0) max *= 0.55;
    if (r.draft > 0.15) max += 2.5;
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
    if (r.stumbT > 0) { max = Math.min(max, 17); rate = 1; }
    if (r.spinT > 0) { max = 5; rate = 1.5; }
    if (r.speed > max) rate = off ? 2.4 : Math.min(rate, 1.5) + (brake || r.spinT > 0 ? 1 : 0);
    if (r.air > 0 && r.speed < max) rate *= 0.3;
    r.speed += (max - r.speed) * (1 - Math.exp(-rate * dt)); if (r.speed < 0) r.speed = 0;

    r.kx *= Math.exp(-5 * dt); r.kz *= Math.exp(-5 * dt);
    r.x += (Math.sin(r.vyaw) * r.speed + r.kx) * dt; r.z += (Math.cos(r.vyaw) * r.speed + r.kz) * dt;
    const oldS = r.s;
    let q = T.locate(r.x, r.z, r.idx, scratch);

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
      q = T.locate(r.x, r.z, r.idx, scratch);
    }
    r.idx = q.near; r.s = q.s; r.d = q.d; r.prog += T.delta(oldS, q.s);

    // Height, ramps, landings.
    const g = r.gy = T.ground(q);
    if (r.air > 0) {
      r.vy -= G * dt; r.y += r.vy * dt; r.air += dt;
      if (r.y <= g && r.vy <= 6) {
        const big = r.air > 0.45; r.y = g; r.air = 0; r.vy = 0;
        if (r.trick) { this.boost(r, 0.9, 14); this.emit('boost', r, { k: 'trick' }); r.trick = 0; }
        if (big) this.emit('land', r);
      }
    } else {
      const climb = (g - r.y) / dt;
      if (r.vy > 3.5 && climb < r.vy - 5) { r.air = 0.01; r.y += r.vy * dt; this.emit('jump', r); }
      else { r.vy = clamp(climb, -20, 14); r.y = g; }
    }

    // Logs: hop them for a burst, clip them and stumble.
    const passed = (s) => { const a = T.delta(oldS, s), b = T.delta(q.s, s); return a >= 0 && b < 0 && a < 8; };
    for (const h of T.hurdles) if (passed(h.s) && Math.abs(r.d - h.d) < h.w + 0.5) {
      if (r.air > 0) { this.boost(r, 0.55, 12); r.kick = Math.min(KICKS, r.kick + 0.4); this.emit('clear', r); this.emit('boost', r, { k: 'clear' }); }
      else if (r.starT <= 0 && r.trainT <= 0 && r.invT <= 0) { r.stumbT = 0.7; r.speed *= 0.55; r.drift = 0; r.charge = 0; r.boostT = 0; r.vy = 3; r.air = 0.01; this.emit('stumble', r); }
    }
    // Barrels: jump them for a burst, clip one and it goes flying while you lose a little pace.
    for (let c = 0; c < T.barrels.length; c++) {
      const b = T.barrels[c]; if (this.barrelT[c] > 0) continue;
      if (passed(b.s) && r.air > 0.03 && Math.abs(b.d - r.d) < 1.9) { this.boost(r, 0.55, 12); r.kick = Math.min(KICKS, r.kick + 0.4); this.emit('clear', r); this.emit('boost', r, { k: 'clear' }); }
      else if (!this.predict && r.air < 0.03 && (b.x - r.x) ** 2 + (b.z - r.z) ** 2 < 1.9) { this.barrelT[c] = 5; this.emit('barrel', r, { c }); if (r.starT <= 0 && r.trainT <= 0) r.speed *= 0.86; }
    }
    // Slide tight past the inside of a bend and the slide charges faster.
    for (const k of T.corners) if (passed(k.apex) && r.drift === k.side && r.d * k.side > q.hw - 6) { this.charge(r, 0.6); this.emit('apex', r); }
    // Cattle, mine carts, the night train.
    for (const h of this.parts) {
      const ds = Math.abs(T.delta(h.s, r.s)); if (ds > 6 || !h.r) continue;
      if (h.type === 'train') { if (h.running && ds < h.r + 0.9 && r.d < h.front + 0.8 && r.d > h.back - 0.8 && r.y - h.y < 4) this.hit(r, 'train'); }
      else if ((h.x - r.x) ** 2 + (h.z - r.z) ** 2 < (h.r + 0.7) ** 2 && r.y - h.y < 1.7) this.hit(r, h.type);
    }

    // Boost strips and item crates.
    if (r.air <= 0) for (const p of T.pads) { const ds = T.delta(p.s, r.s); if (ds > -1 && ds < p.len && Math.abs(r.d - p.d) < p.w + 0.6 && r.spinT <= 0) { if (r.boostT < 0.5) this.emit('boost', r, { k: 'pad' }); this.boost(r, 0.95, 15); } }
    if (!this.predict && !r.finT) for (let b = 0; b < T.boxes.length; b++) {
      if (this.boxT[b] > 0) continue; const c = T.boxes[b], dx = c.x - r.x, dz = c.z - r.z;
      if (dx * dx + dz * dz < 4.6 && r.y - c.y < 4) { this.boxT[b] = 3; this.emit('box', r, { b }); if (!r.item && r.rollT <= 0) r.rollT = 1.25; }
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
      if (use !== r.useSeen) { r.useSeen = use; if (r.item && r.spinT <= 0 && !r.finT && !r.trail) { if (inp.held && TRAILS.has(ITEMS[r.item].id)) { r.trail = 1; this.emit('trail', r); } else this.use(r); } }
      else if (r.trail && !inp.held) { r.trail = 0; if (r.item && r.spinT <= 0) this.use(r); }
      // Drafting
      let tail = false; if (r.speed > 25) for (const t of this.racers) { if (t === r) continue; const gap = t.prog - r.prog; if (gap > 2.5 && gap < 13 && Math.abs(t.d - r.d) < 1.7) { tail = true; break; } }
      r.draft = clamp(r.draft + (tail ? dt : -dt * 1.5), 0, 2); if (r.draft > 1.25) { r.draft = 0; this.boost(r, 0.9, 13); this.emit('boost', r, { k: 'draft' }); }
      // Unstick anyone who somehow stops dead.
      r.stuck = r.speed < 3 && r.spinT <= 0 && !brake ? r.stuck + dt : 0;
      if (r.stuck > 2) { const p = T.place(r.s, 0); r.x = p.x; r.z = p.z; r.y = p.y; r.yaw = r.vyaw = p.yaw; r.d = 0; r.speed = 12; r.stuck = 0; r.invT = 1.5; }
      const fin = this.laps * T.length;
      if (!r.finT && r.prog >= fin) { r.finT = this.time; r.auto = true; r.item = 0; r.trail = 0; r.rollT = 0; this.rank(); this.emit('finish', r, { place: r.place }); }
      const lp = this.lap(r); if (r.lapSeen === undefined) r.lapSeen = 1; if (lp > r.lapSeen && !r.finT) { r.lapSeen = lp; this.emit('lap', r, { lap: lp, last: lp === this.laps }); }
    }
  }

  use(r) {
    const id = ITEMS[r.item].id, T = this.track; let ok = true;
    const nextAhead = () => { let best = null; for (const t of this.racers) if (t !== r && !t.finT && t.prog > r.prog && (!best || t.prog < best.prog)) best = t; return best; };
    const spawn = (type, o) => { if (this.ents.length > 28) { const k = this.ents.findIndex((e) => e.type === E.SNAKE); this.ents.splice(Math.max(0, k), 1); } this.ents.push({ id: this.nextId = (this.nextId % 60000) + 1, type, s: r.s, d: r.d, h: 0, vs: 0, vd: 0, vh: 0, owner: r.i, target: -1, t: 0, ...o }); };
    const head = -wrapAngle(r.vyaw - T.at(r.s, scratch2).yaw);
    if (id === 'carrot' || id === 'carrots') { this.boost(r, 1.25, 17); this.emit('boost', r, { k: 'carrot' }); }
    else if (id === 'snake') spawn(E.SNAKE, { s: r.s - 4 });
    else if (id === 'tumbleweed') spawn(E.TUMBLE, { s: r.s + 4, vs: Math.max(48, r.speed + 16), vd: Math.sin(clamp(head, -0.6, 0.6)) * 48 });
    else if (id === 'horseshoe') { const t = nextAhead(); spawn(E.SHOE, { s: r.s + 3, vs: Math.max(56, r.speed + 18), target: t ? t.i : -1 }); }
    else if (id === 'dynamite') spawn(E.TNT, { s: r.s + 2, h: 2, vs: r.speed + 15, vh: 11, vd: Math.sin(clamp(head, -0.5, 0.5)) * 30 });
    else if (id === 'lasso') { const t = nextAhead(); if (t && t.prog - r.prog < 85) { r.lassoTo = t.i; r.lassoT = 2.6; } else ok = false; }
    else if (id === 'star') { r.starT = 6.5; }
    else if (id === 'train') { r.trainT = 5; r.drift = 0; }
    else if (id === 'devil') spawn(E.DEVIL, { s: r.s + 5, vs: 78 });
    if (!ok) { this.emit('nope', r); return; }
    this.emit('use', r, { item: r.item, to: r.lassoTo });
    if (--r.itemN <= 0) { r.item = 0; r.itemN = 0; }
  }

  coastEnts(dt) { for (const e of this.ents) { e.s += e.vs * dt; e.d += e.vd * dt; if (e.h > 0 || e.vh > 0) { e.vh -= G * dt; e.h = Math.max(0, e.h + e.vh * dt); } } }

  boom(e) {
    const p = this.track.place(e.s, e.d); this.emit('boom', null, { x: p.x, y: p.y, z: p.z });
    for (const r of this.racers) { const dx = r.x - p.x, dz = r.z - p.z; if (dx * dx + dz * dz < 56) this.hit(r, 'boom', e.owner); }
  }

  stepEnts(dt) {
    const T = this.track;
    for (const e of this.ents) {
      e.t += dt; e.s += e.vs * dt; e.d += e.vd * dt; e.s = ((e.s % T.length) + T.length) % T.length;
      const q = T.at(e.s, scratch), lim = (e.d > 0 ? q.wallR : q.wallL) - 1;
      if (Math.abs(e.d) > lim) { e.d = Math.sign(e.d) * lim; e.vd *= -1; }
      if (e.type === E.SNAKE) { if (e.t > 45) e.dead = 1; }
      else if (e.type === E.TUMBLE) { e.h = Math.abs(Math.sin(e.t * 7)) * 0.9; if (e.t > 5) e.dead = 1; }
      else if (e.type === E.SHOE) {
        const t = this.racers[e.target];
        if (t && !t.finT) { const gap = T.delta(e.s, t.s); e.vd = clamp((t.d - e.d) * (gap < 30 ? 5 : 1.5), -26, 26); if (gap < -6) e.target = -1; } else { e.vd = -e.d * 0.4; if (e.t > 3) e.dead = 1; }
        if (e.t > 9) e.dead = 1;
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
      if (e.dead) continue;
      const p = T.place(e.s, e.d), R = e.type === E.DEVIL ? 2.4 : e.type === E.SNAKE ? 1.7 : 1.8;
      for (const r of this.racers) {
        if (r.i === e.owner && e.t < (e.type === E.SNAKE ? 1 : 0.6)) continue;
        if (e.type === E.DEVIL && (r.i === e.owner || r.i === e.target)) continue;
        if (e.type === E.TNT && e.h > 2.2) continue;
        const dx = r.x - p.x, dz = r.z - p.z; if (dx * dx + dz * dz > R * R || r.y - p.y - e.h > 2.4) continue;
        if (e.type === E.TNT) { this.boom(e); e.dead = 1; }
        else if (e.type === E.DEVIL) this.hit(r, 'devil', e.owner);
        else if (r.trail && e.type !== E.SNAKE && T.delta(e.s, r.s) > -0.5) { r.trail = 0; r.item = 0; r.itemN = 0; this.emit('block', r); e.dead = 1; }
        else { if (!this.hit(r, e.type === E.SNAKE ? 'snake' : e.type === E.TUMBLE ? 'tumble' : 'shoe', e.owner)) this.emit('poof', null, { x: p.x, y: p.y, z: p.z }); e.dead = 1; }
        break;
      }
      if (!e.dead && (e.type === E.TUMBLE || e.type === E.SHOE)) for (const f of this.ents) if (f !== e && !f.dead && (f.type === E.SNAKE || f.type === E.TNT) && Math.abs(T.delta(e.s, f.s)) < 1.5 && Math.abs(f.d - e.d) < 1.6) { f.dead = e.dead = 1; if (f.type === E.TNT) this.boom(f); else this.emit('poof', null, { x: p.x, y: p.y, z: p.z }); break; }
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
    const here = T.at(r.s, {}), look = 9 + r.speed * 0.42;
    if (m.t <= 0) { // pick a lane a few times a second
      m.t = 0.35 + this.rand() * 0.35;
      const far = T.at(r.s + 38, {}); let lane = clamp(-far.curv * 230, -0.62, 0.62) * far.hw * (0.5 + skill * 0.4) + Math.sin(this.time * 0.35 + r.i * 2.1) * 1.8;
      if (!r.item && r.rollT <= 0) for (let b = 0; b < T.boxes.length; b++) { const q = T.delta(r.s, T.boxes[b].s); if (q > 4 && q < 55 && this.boxT[b] <= q / 40) { const c = T.boxes[b].d; if (m.box === undefined || Math.abs(c - r.d) < Math.abs(m.box - r.d)) m.box = c; } }
      if (m.box !== undefined) { lane = m.box; m.box = undefined; }
      else for (const p of T.pads) { const q = T.delta(r.s, p.s); if (q > 5 && q < 60 && skill > 0.55) lane = p.d; }
      for (const e of this.ents) { const q = T.delta(r.s, e.s); if ((e.type === E.SNAKE || e.type === E.TNT) && q > 0 && q < 34 && Math.abs(e.d - lane) < 2.8 && this.rand() < 0.45 + skill * 0.5) lane = e.d + (e.d > lane || e.d > here.hw * 0.6 ? -4 : 4); }
      for (const t of this.racers) { const q = T.delta(r.s, t.s); if (t !== r && q > 0 && q < 9 && Math.abs(t.d - lane) < 2 && t.speed < r.speed - 1) lane += t.d > 0 ? -3.4 : 3.4; }
      for (const h of this.parts) { const q = T.delta(r.s, h.s); if (h.type !== 'train' && h.r && q > 0 && q < (h.type === 'cart' ? 62 : 42) && Math.abs(h.d - lane) < 4 && this.rand() < 0.5 + skill * 0.45) lane = h.type === 'cow' ? h.d + (Math.abs(wrapAngle(h.yaw - here.yaw + Math.PI / 2)) < 1 ? -5 : 5) : h.d + (h.d > 0 ? -5.4 : 5.4); }
      for (const b of T.barrels) { const q = T.delta(r.s, b.s); if (q > 0 && q < 50 && Math.abs(b.d - lane) < 2.2) lane = b.d > 0 ? -2 : 2; }
      m.lane = clamp(lane, -here.hw + 1.4, here.hw - 1.4);
    }
    const tg = T.at(r.s + look, {}), lane = clamp(m.lane, -tg.hw + 1.2, tg.hw - 1.2);
    const want = Math.atan2(tg.x - tg.tz * lane - r.x, tg.z + tg.tx * lane - r.z), err = -wrapAngle(want - r.yaw);
    let steer = clamp(err * 3.2, -1, 1);
    const bend = T.at(r.s + 16, {}).curv, sharp = Math.abs(bend) > 0.0125;
    let drift = r.drift ? (Math.abs(bend) > 0.005 && r.charge < 2.9 && err * r.drift > -0.22) : sharp && Math.abs(err) > 0.12 && skill > 0.62 - this.level * 0.12;
    if (r.drift) steer = clamp(err * 3.4 - r.drift * 0.1, -1, 1);
    if (r.air > 0.2 && !r.trick && r.y - (r.gy ?? r.y) > 1) drift = skill > 0.6 && !r.wasDrift;
    for (const h of [...T.hurdles, ...T.barrels]) { const q = T.delta(r.s, h.s); if (q > 0 && q < r.speed * 0.17 && Math.abs(r.d - h.d) < (h.w || 1) + 0.8 && r.air <= 0) { if (m.hop !== h) { m.hop = h; m.jump = this.rand() < 0.35 + skill * 0.6; } drift = m.jump && !r.wasDrift; } }
    let brake = false;
    for (const h of this.parts) if (h.type === 'train' && r.trainT <= 0 && r.starT <= 0) { const q = T.delta(r.s, h.s), eta = q / Math.max(r.speed, 8); if (q > 2 && q < 46 && (h.running ? h.back < here.hw : eta > h.warn - 0.35 && eta < h.warn + 2.6)) brake = true; }
    // Pace: difficulty plus a little elastic to keep the pack together.
    if (r.bot) {
      let h = -1e9; for (const t of this.racers) if (!t.bot && !t.finT && t.prog > h) h = t.prog;
      const gap = h > -1e8 ? r.prog - h : 0, base = [0.87, 0.945, 1.0][this.level];
      r.mult = base + (m.skill - 0.75) * 0.06 - clamp(gap / 170, -1, 1) * (gap > 0 ? 0.07 : 0.05);
    } else r.mult = r.finT ? 0.8 : 0.93;
    // Items
    if (r.item && r.bot) {
      if (m.hold === undefined) m.hold = 0.8 + this.rand() * 4;
      m.hold -= dt;
      const id = ITEMS[r.item].id, straight = Math.abs(bend) < 0.008; let go = m.hold <= 0;
      const gapTo = (f) => this.racers.some((t) => t !== r && !t.finT && f(T.delta(r.s, t.s), t));
      if (go && id.startsWith('carrot')) go = straight;
      if (go && id === 'snake') go = gapTo((q) => q < -4 && q > -26) || m.hold < -8;
      if (go && id === 'tumbleweed') go = gapTo((q, t) => q > 6 && q < 60 && Math.abs(t.d - r.d) < 4) || m.hold < -7;
      if (go && id === 'dynamite') go = gapTo((q) => q > 12 && q < 48) || m.hold < -9;
      if (go && id === 'lasso') go = gapTo((q) => q > 14 && q < 80);
      if (go) { m.use++; m.hold = r.itemN > 1 ? 1 + this.rand() * 1.6 : undefined; }
    }
    // Heels in on open ground, not into a bend.
    let kick = false; if (r.bot && r.kick >= 1 && Math.abs(bend) < 0.007 && r.boostT <= 0 && !r.wasKick) { m.kick = (m.kick ?? 1 + this.rand() * 3) - dt; if (m.kick <= 0) { kick = true; m.kick = 2 + this.rand() * (6 - skill * 4); } }
    return { steer, drift, brake, kick, use: m.use };
  }

  // ---- Snapshots ----
  save() {
    const n = this.racers.length, m = this.ents.length, B = this.boxT.length, a = new Float32Array(8 + n * F.length + m * EF.length);
    let mask = 0; for (let b = 0; b < B; b++) if (this.boxT[b] > 0) mask += 2 ** b;
    a.set([this.tick, ['count', 'race', 'done'].indexOf(this.phase), this.count, this.time, n, m, mask, 0]);
    let k = 8; for (const r of this.racers) for (const f of F) a[k++] = r[f]; for (const e of this.ents) for (const f of EF) a[k++] = e[f];
    return a;
  }
  load(a) {
    this.tick = a[0]; this.phase = ['count', 'race', 'done'][a[1]]; this.count = a[2]; this.time = a[3];
    const n = a[4], m = a[5], mask = a[6]; for (let b = 0; b < this.boxT.length; b++) this.boxT[b] = Math.floor(mask / 2 ** b) % 2 ? 1 : 0;
    let k = 8; for (let i = 0; i < n; i++) { const r = this.racers[i]; for (const f of F) r[f] = a[k++]; }
    const old = this.ents; this.ents = []; for (let i = 0; i < m; i++) { const e = {}; for (const f of EF) e[f] = a[k++]; const was = old.find((x) => x.id === e.id); if (was) e.view = was.view; this.ents.push(e); }
  }
}
