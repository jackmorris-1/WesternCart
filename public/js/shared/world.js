// The whole race simulation. No DOM, no rendering, so it runs the same on the host, on phones
// (to predict ahead of the network) and in Node tests.
import { Track, clamp, lerp, wrapAngle, rng } from './track.js';
import { ITEM, ITEMS, pickItem } from './items.js';

export const DT = 1 / 60;
export const TOP = 38;            // m/s flat out
export const MAX_RACERS = 8;
export const COUNT = 4;           // seconds from grid to GO
export const DRIFT_LV = [0.55, 1.3, 2.2];
export const OVERCOOK = 3.1;      // hold a slide past this and the whole charge is lost
export const TRICK_T = 0.4;       // gap between tricks. They can't be failed: tap in the air for more speed, or don't
export const KICKS = 3, KICK_REST = 7, TAP = 0.2, HOP_WAIT = 0.6, JAB_REST = 0.8; // kicks in the horse, seconds to earn one back, and how quick a press counts as a tap
const G = 30, RAD = 1.15, COAST = 15;
export const LAUNCH = 9.4;
const TRAILS = new Set(['snake', 'horseshoe', 'tumbleweed', 'dynamite']); // items you can hold behind you as a shield

// Every field here is copied into network snapshots, in this order.
export const F = ['x', 'y', 'z', 'vy', 'yaw', 'vyaw', 'speed', 'steer', 'drift', 'charge', 'boostT', 'boostV', 'spinT', 'spinK', 'invT', 'starT', 'trainT',
  'lassoT', 'lassoTo', 'roped', 'item', 'itemN', 'rollT', 'prog', 'idx', 's', 'd', 'kx', 'kz', 'air', 'trick', 'finT', 'place', 'flags', 'mult', 'draft', 'hold', 'wasDrift', 'stumbT', 'trail', 'down', 'grab', 'tapT', 'chain', 'chainT', 'trickT', 'dropT', 'shovT', 'kick', 'pressT', 'hopT', 'hopped', 'jabT', 'jabS'];
const EF = ['id', 'type', 's', 'd', 'h', 'vs', 'vd', 'vh', 'owner', 'target', 't'];
export const E = { SNAKE: 1, TUMBLE: 2, SHOE: 3, TNT: 4, DEVIL: 5, GOAT: 6 };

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
      Object.assign(o, { i, bot: !!r.bot, auto: false, x: p.x, y: p.y, z: p.z, yaw: p.yaw, vyaw: p.yaw, s: p.s, d: p.d, prog: p.s - this.track.length, idx: Math.round(p.s / this.track.ds) % this.track.N, lassoTo: -1, place: i + 1, mult: 1, kick: KICKS, shovBy: -1, useSeen: 0, stuck: 0, mem: { lane: p.d, t: 0, use: 0, skill: 0.5 + this.rand() * 0.5 } });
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
    if (this.predict) { const i = inputs[r.i]; return i || { steer: r.steer, drift: !!(r.flags & 1), brake: !!(r.flags & 2), assist: !!(r.flags & 4), held: !!(r.flags & 8), go: !!(r.flags & 16) }; }
    if (r.bot || r.auto || r.finT) return this.think(r);
    return inputs[r.i] || { steer: 0 };
  }

  boost(r, t, v) { if (t > r.boostT || v > r.boostV) { r.boostT = Math.max(r.boostT, t); r.boostV = Math.max(v, r.boostT > 0 ? r.boostV : 0); } }

  safe(r) { return r.invT > 0 || r.starT > 0 || r.trainT > 0 || r.down > 0 || r.dropT > 0; }
  // Knocked clean out of the saddle: a tumble, then hanging on to the rope until you climb back up.
  hit(r, kind, by = -1) {
    if (this.safe(r) || this.predict) return false;
    if (kind === 'goat' || kind === 'snake' || kind === 'shoe' || kind === 'tumble') { this.stumble(r, kind, by); r.invT = 1.6; return true; } // small stuff staggers you; it takes something big to unseat you
    const big = kind === 'boom' || kind === 'devil' || kind === 'train' || kind === 'ball';
    if (r.trail) { r.trail = 0; r.item = 0; r.itemN = 0; }
    Object.assign(r, { stumbT: 0, spinT: big ? 0.95 : 0.6, spinK: big ? 2 : 1, down: 1, grab: 0, tapT: 0, drift: 0, charge: 0, chain: 0, chainT: 0, boostT: 0, lassoT: 0, lassoTo: -1, trick: 0, trickT: 0 }); r.speed *= 0.45;
    if (big) { r.vy = 10; r.air = 0.01; }
    this.emit('hit', r, { k: kind, by });
    return true;
  }
  stumble(r, k, by = -1) { r.stumbT = 0.75; r.speed *= 0.6; r.drift = 0; r.charge = 0; r.chain = 0; r.chainT = 0; r.boostT = 0; this.emit('stumble', r, { k, by }); }

  sideKick(r, sg) {
    this.emit('jab', r, { sg }); if (this.predict) return;
    const T = this.track; let t = null, best = 5.4;
    for (const o of this.racers) { if (o === r || o.finT || Math.abs(T.delta(r.s, o.s)) > 3.8 || Math.abs(o.y - r.y) > 2.4) continue; const side = (o.d - r.d) * sg; if (side > 0.2 && side < best) { best = side; t = o; } }
    if (!t) { r.speed *= 0.94; return; }
    const o = T.at(t.s, scratch2), push = r.boostT > 0 ? 15 : 11; if (t.trainT > 0 || t.starT > 0) return;
    t.kx -= o.tz * sg * push; t.kz += o.tx * sg * push; t.shovT = 0.55; t.shovBy = r.i; r.kick = Math.min(KICKS, r.kick + 0.5);
    this.emit('jabhit', r, { j: t.i, sg });
    if (this.safe(t)) return;
    if (t.stumbT > 0 || r.boostT > 0.25) this.hit(t, 'kick', r.i); else { this.stumble(t, 'kick', r.i); t.shovT = 0.55; } // one boot staggers, a boosted or second one unseats
  }

  charge(r, q) { const was = r.charge; r.charge += q; for (let l = 0; l < 3; l++) if (was < DRIFT_LV[l] && r.charge >= DRIFT_LV[l]) this.emit('charge', r, { lv: l + 1 }); }

  stepRacer(r, inp, dt, lead) {
    const T = this.track;
    for (const k of ['boostT', 'spinT', 'invT', 'starT', 'trainT', 'lassoT', 'roped', 'stumbT', 'tapT', 'chainT', 'trickT', 'shovT']) if (r[k] > 0) r[k] = Math.max(0, r[k] - dt);
    if (r.boostT <= 0) r.boostV = 0; if (r.chainT <= 0 && !r.drift) r.chain = 0;
    if (r.dropT > 0) return this.falling(r, dt);
    let steer = clamp(inp.steer || 0, -1, 1), drift = !!inp.drift, brake = !!inp.brake, go = !!inp.go; const tap = drift && !r.wasDrift;
    r.flags = (drift ? 1 : 0) | (brake ? 2 : 0) | (inp.assist ? 4 : 0) | (inp.held ? 8 : 0) | (go ? 16 : 0);
    const grounded = r.air <= 0, o = T.at(r.s, scratch);
    const ahead = T.yaw[(r.idx + Math.round(3 + r.speed * 0.16)) % T.N];

    let rail = 0;
    if (r.trainT > 0) { // the train follows the trail by itself; your thumb slides it from side to side
      const tgt = T.at(r.s + 5 + r.speed * 0.16, scratch2), lane = steer * Math.max(0, tgt.hw - 2.5), want = Math.atan2(tgt.x - tgt.tz * lane - r.x, tgt.z + tgt.tx * lane - r.z);
      rail = clamp(-wrapAngle(want - r.yaw) * 7, -4, 4); steer = clamp(rail / 2, -1, 1); drift = false; brake = false; go = true;
    }
    if (r.spinT > 0) steer *= 0.3;
    r.steer += clamp(steer - r.steer, -dt * 14, dt * 14);

    // DRAGGED. You still race and still steer; tap fast to haul yourself back into the saddle.
    if (r.down) {
      if (r.spinT <= 0) { r.grab += dt * 0.17; if (tap && r.tapT <= 0) { r.grab += 0.17; r.tapT = 0.07; this.emit('grab', r); } }
      if (r.grab >= 1 && r.air <= 0) { r.down = 0; r.grab = 0; r.invT = 3.5; this.boost(r, 0.6, 9); this.emit('mount', r); }
    }
    const able = r.spinT <= 0 && r.stumbT <= 0 && !r.down;
    // KICK. Same thumb: a quick tap on the ground puts the heels in. Three in the horse; time, good slides, tricks and big jumps earn them back.
    r.kick = Math.min(KICKS, r.kick + dt / KICK_REST);
    if (tap) r.pressT = able && r.air <= 0.05 && r.trainT <= 0 ? 0.001 : 0; else if (drift && r.pressT > 0) r.pressT += dt;
    // SIDE KICK. Swipe left or right: a boot into whoever is alongside. Miss and you lose a step.
    if (r.jabT > 0) r.jabT = Math.max(0, r.jabT - dt); if (r.hopT > 0) r.hopT = Math.max(0, r.hopT - dt);
    if (inp.jab !== undefined && inp.jab !== r.jabPrev) { const first = r.jabPrev === undefined; r.jabPrev = inp.jab; r.pressT = 0; if (!first && able && r.jabT <= 0 && r.trainT <= 0 && !r.finT) { r.jabT = JAB_REST; r.jabS = inp.jab & 1 ? 1 : -1; this.sideKick(r, r.jabS); } }
    // JUMP. Only straight after a kick, so there's no hopping along on the spot.
    if (tap && able && r.hopT > 0 && r.air <= 0 && r.trainT <= 0) { r.hopT = 0; r.pressT = 0; r.vy = 8.8; r.y += 0.05; r.air = 0.01; r.hopped = 1; r.drift = 0; r.charge = 0; this.emit('jump', r, { k: 'kick' }); }
    if (inp.use !== undefined && inp.use !== r.usePrev) { r.usePrev = inp.use; r.pressT = 0; } // that press was a swipe for the item
    if (!drift && r.pressT > 0) { if (r.pressT < TAP && r.kick >= 1 && able) { r.kick -= 1; r.hopT = HOP_WAIT; r.speed += 3; this.boost(r, 1.05, 11); this.emit('kick', r); } else if (r.pressT < TAP && r.kick < 1 && able && r.invT < 2.5) { r.kick = 0; r.speed *= 0.95; } r.pressT = 0; } // nag an empty horse and it sulks: the recharge starts over
    // TRICKS. Only in the air, always landed. More tricks, more speed.
    if (tap && able && r.air > 0.05 && r.trickT <= 0 && r.trick < 3) { r.trick++; r.trickT = TRICK_T; this.emit('trick', r, { n: r.trick }); }
    // DRIFT. No hop: hold and turn, and you're straight in. Let go for the burst. Greed loses the lot.
    if (drift && !r.drift && able && grounded && Math.abs(r.steer) > 0.25 && r.speed > 17 && r.hold <= 0) { r.drift = Math.sign(r.steer); r.charge = 0; }
    r.hold = drift ? r.hold : 0;
    if (r.drift && r.charge >= OVERCOOK) { this.stumble(r, 'overcook'); r.hold = 1; }
    if (r.drift && (!drift || r.speed < 13)) {
      const lv = r.charge >= DRIFT_LV[2] ? 3 : r.charge >= DRIFT_LV[1] ? 2 : r.charge >= DRIFT_LV[0] ? 1 : 0;
      if (lv && !drift) { r.chain = Math.min(5, r.chain + 1); r.chainT = 2.4; const c = r.chain - 1; r.kick = Math.min(KICKS, r.kick + 0.25 * lv); this.boost(r, [0, 0.6, 1.1, 1.8][lv] + c * 0.1, [0, 11, 14, 17][lv] + c * 0.6); this.emit('boost', r, { k: 'slide', lv, chain: r.chain }); }
      r.drift = 0; r.charge = 0;
    }
    // Only a real bend winds up the charge, so wiggling down a straight earns next to nothing.
    if (r.drift && r.air <= 0) { const bend = clamp(-o.curv * r.drift * 55, 0, 1); this.charge(r, dt * (0.12 + bend * (0.62 + 0.55 * Math.max(0, r.steer * r.drift))) * (1 + 0.13 * r.chain)); }
    r.wasDrift = drift ? 1 : 0;
    const flying = r.air > 0 && !r.drift && r.y - r.gy > 0.6;

    // Turning. Positive steer = right = decreasing yaw.
    const sp = r.speed, tight = sp < 24 ? 1 + (24 - sp) / 40 : 1;
    // In a slide the thumb still decides the line: neutral drifts gently in, full lean is a touch tighter than normal, leaning away runs straight.
    const wide = 1 - 0.14 * clamp((sp - 25) / 15, 0, 1); // hooves alone will hold a bend, but they scrub off pace doing it: sliding is the quick way round
    let w = r.drift ? r.drift * Math.max(0, 0.42 + 1.58 * r.steer * r.drift) : r.steer * 1.8 * tight * wide;
    if (r.down) w *= 0.8;
    if (r.trainT > 0) w = rail;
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
    const grip = r.trainT > 0 ? 18 : flying ? 1.2 : r.drift ? 7.5 : 12;
    r.vyaw = wrapAngle(r.vyaw + wrapAngle(r.yaw - r.vyaw) * (1 - Math.exp(-grip * dt)));

    // Speed.
    const off = Math.abs(r.d) > o.hw + 0.3 && grounded;
    let max = TOP * (r.mult || 1) * (1 - 0.16 * r.steer * r.steer * (r.drift ? 0 : 1)) * (1 + 0.045 * clamp((lead - r.prog) / 260, 0, 1)) - o.slope * 14, rate = 0.95;
    if (off && r.starT <= 0) max *= 0.55;
    if (r.draft > 0.15) max += 2.5;
    if (r.starT > 0) { max += 8; rate = 2; }
    if (r.boostT > 0) { max += r.boostV; rate = 4.5; }
    if (r.trainT > 0) { max = r.trainT < 0.6 ? TOP : 54 - 12 * clamp(Math.abs(T.at(r.s + 16, scratch2).curv) * 22, 0, 1); rate = 3; }
    if (r.roped > 0) max *= 0.72;
    if (r.lassoT > 0) {
      const t = this.racers[r.lassoTo];
      if (!t || t.finT) { r.lassoT = 0; r.lassoTo = -1; } else {
        max += 13; rate = 3; t.roped = 0.15;
        if (t.prog - r.prog < 4.5) { r.lassoT = 0; r.lassoTo = -1; this.boost(r, 0.7, 12); this.emit('boost', r, { k: 'sling' }); }
      }
    } else r.lassoTo = -1;
    if (!go && r.boostT <= 0 && r.trainT <= 0) { max = Math.min(max, COAST); rate = 1.15; }
    if (brake) { max = 6; rate = 1.8; }
    if (r.down) { max = Math.min(max, 19); rate = 1.3; }
    if (r.stumbT > 0) { max = Math.min(max, 17); rate = 1; }
    if (r.spinT > 0) { max = Math.min(max, 13); rate = 1.6; }
    if (r.speed > max) rate = off ? 2.4 : (r.trainT > 0 ? 4 : Math.min(rate, 1.5)) + (brake || r.spinT > 0 ? 1 : 0);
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

    // Height, ramps, landings.
    const g = r.gy = T.ground(q), road = q.y + q.bank * q.d;
    if (g < -50 && r.air <= 0) { r.air = 0.01; r.vy = Math.max(0, r.vy * 0.5); } // nothing underneath any more
    if (r.air > 0 && r.y < road - 1.7) { r.dropT = 1; r.drift = 0; r.charge = 0; r.boostT = 0; r.trainT = 0; r.trick = 0; r.trickT = 0; r.chain = 0; this.emit('plunge', r); return; }
    if (r.air > 0) {
      r.vy -= G * dt; r.y += r.vy * dt; r.air += dt;
      if (r.y <= g && r.vy <= 6) {
        const big = r.air > 0.45; r.y = g; r.air = 0; r.vy = 0;
        if (r.trick) { const n = r.trick; r.trick = 0; r.trickT = 0; if (!r.hopped) r.kick = Math.min(KICKS, r.kick + 0.3 * n); this.boost(r, (r.hopped ? 0.1 : 0.6) + n * (r.hopped ? 0.12 : 0.35), 12 + n * 1.5); this.emit('boost', r, { k: 'trick', n }); }
        r.hopped = 0; if (big) this.emit('land', r);
      }
    } else {
      const climb = (g - r.y) / dt;
      if (r.vy > 3.5 && climb < r.vy - 5) { r.air = 0.01; r.y += r.vy * dt; this.emit('jump', r); }
      else { r.vy = clamp(climb, -20, 14); r.y = g; }
    }

    // Logs: hit one at a gallop and it throws you into the air. Dawdle and you trip over it.
    const passed = (s) => { const a = T.delta(oldS, s), b = T.delta(q.s, s); return a >= 0 && b < 0 && a < 8; };
    for (const h of T.hurdles) if (passed(h.s) && Math.abs(r.d - h.d) < h.w + 0.5 && r.air <= 0) {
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
    for (const h of this.parts) {
      const ds = Math.abs(T.delta(h.s, r.s)); if (h.type === 'vent') { if (h.on && r.air <= 0 && ds < 4 && (h.x - r.x) ** 2 + (h.z - r.z) ** 2 < h.w * h.w) { r.vy = 14; r.air = 0.01; r.drift = 0; r.charge = 0; this.emit('vent', r); } continue; }
      if (ds > 6 || !h.r) continue;
      if ((h.type === 'bull' || h.type === 'cow') && r.air > 0.03) { // sail over the stampede and it pays
        if (!this.predict && (r.vaultT ?? -9) < this.time - 1 && (h.x - r.x) ** 2 + (h.z - r.z) ** 2 < (h.r + 2.2) ** 2 && r.y - h.y < 9) { r.vaultT = this.time; r.kick = Math.min(KICKS, r.kick + 0.5); this.boost(r, 1.1, 14); this.emit('boost', r, { k: 'vault' }); }
        continue;
      }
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
          r.item = pickItem(r.place, this.racers.length, this.rand, { devil: busy || this.time < 20, train: this.time < 15, goat: this.ents.some((e) => e.type === E.GOAT) }); r.itemN = ITEMS[r.item].n || 1; this.emit('item', r, { item: r.item });
        }
      }
    }
    if (!this.predict) {
      const use = inp.use ?? r.useSeen;
      if (use !== r.useSeen) { r.useSeen = use; if (r.item && !r.down && !r.finT && !r.trail) { if (inp.held && TRAILS.has(ITEMS[r.item].id)) { r.trail = 1; this.emit('trail', r); } else this.use(r); } }
      else if (r.trail && !inp.held) { r.trail = 0; if (r.item && !r.down) this.use(r); }
      // Drafting
      let tail = false; if (r.speed > 25) for (const t of this.racers) { if (t === r) continue; const gap = t.prog - r.prog; if (gap > 2.5 && gap < 13 && Math.abs(t.d - r.d) < 1.7) { tail = true; break; } }
      r.draft = clamp(r.draft + (tail ? dt : -dt * 1.5), 0, 2); if (r.draft > 1.25) { r.draft = 0; this.boost(r, 0.9, 13); this.emit('boost', r, { k: 'draft' }); }
      // Unstick anyone who somehow stops dead.
      r.stuck = r.speed < 3 && r.spinT <= 0 && !brake && go ? r.stuck + dt : 0;
      if (r.stuck > 2) { const p = T.place(r.s, 0); r.x = p.x; r.z = p.z; r.y = p.y; r.yaw = r.vyaw = p.yaw; r.d = 0; r.speed = 12; r.stuck = 0; r.invT = 1.5; }
      const fin = this.laps * T.length;
      if (!r.finT && r.prog >= fin) { r.finT = this.time; r.auto = true; r.item = 0; r.trail = 0; r.rollT = 0; this.rank(); this.emit('finish', r, { place: r.place }); }
      const lp = this.lap(r); if (r.lapSeen === undefined) r.lapSeen = 1; if (lp > r.lapSeen && !r.finT) { r.lapSeen = lp; this.emit('lap', r, { lap: lp, last: lp === this.laps }); }
    }
  }

  // Rode off the edge or came up short on a jump: a long drop, then back on the trail past the hole with the pace gone.
  falling(r, dt) {
    const T = this.track; r.dropT -= dt; r.vy -= G * dt; r.y += r.vy * dt; r.x += Math.sin(r.vyaw) * r.speed * 0.5 * dt; r.z += Math.cos(r.vyaw) * r.speed * 0.5 * dt; r.air += dt;
    if (r.dropT > 0) return;
    let s = r.s; for (const g of T.gaps) if (T.delta(g.s0 - 14, s) > 0 && T.delta(s, g.s1 + 2) > 0) s = g.s1 + 7;
    const p = T.place(s, 0); r.prog += T.delta(r.s, p.s); Object.assign(r, { dropT: 0, x: p.x, y: p.y, z: p.z, yaw: p.yaw, vyaw: p.yaw, s: p.s, d: 0, idx: Math.round(p.s / T.ds) % T.N, air: 0, vy: 0, speed: 9, down: 0, grab: 0, spinT: 0, stumbT: 0, hopT: 0, hopped: 0, invT: 1.6, kx: 0, kz: 0 }); this.emit('back', r);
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
    else if (id === 'goat') spawn(E.GOAT, { s: r.s + 3, vs: r.speed + 12, vh: 7 });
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
      if (e.type === E.SNAKE) { for (const f of this.ents) if (f.type === E.GOAT && !f.dead && Math.abs(T.delta(e.s, f.s)) < 1.6 && Math.abs(f.d - e.d) < 1.6) { f.dead = e.dead = 1; const p = T.place(e.s, e.d); this.emit('poof', null, { x: p.x, y: p.y, z: p.z }); } if (e.t > 45) e.dead = 1; }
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
      else if (e.type === E.GOAT) { // runs down the closest rider, then commits to a line for the last few metres: swerve or jump and it sails past.
        e.n ??= 0; e.rest = (e.rest ?? 0) - dt; if (e.h > 0 || e.vh > 0) { e.vh -= G * dt; e.h = Math.max(0, e.h + e.vh * dt); if (!e.h) e.vh = 0; }
        let L = null, bg = 1e9; for (const r of this.racers) { if (r.finT || this.safe(r) || r.i === e.last || r.i === e.owner) continue; const g = Math.abs(T.delta(e.s, r.s)); if (g < bg) { bg = g; L = r; } }
        if (e.t > 9 || e.n >= 1 || (e.lock && T.delta(e.s, this.racers[e.lock - 1].s) < -5)) { e.dead = 1; const p = T.place(e.s, e.d); this.emit('poof', null, { x: p.x, y: p.y, z: p.z }); continue; }
        e.target = L ? L.i : -1; if (!L || e.rest > 0) { e.vs *= Math.exp(-2 * dt); e.vd *= Math.exp(-4 * dt); continue; }
        let g = T.delta(e.s, L.s); if (!e.lock) e.vs += (L.speed + clamp(g * 1.6, -26, 20) - e.vs) * (1 - Math.exp(-4 * dt)); if (e.lock) L = this.racers[e.lock - 1]; else if (Math.abs(g) < 7) { e.lock = L.i + 1; e.vs = L.speed + 13 * Math.sign(g || 1); } e.vd = e.lock ? e.vd * Math.exp(-6 * dt) : clamp((L.d - e.d) * 2, -5, 5); if (e.lock) e.target = L.i;
        g = T.delta(e.s, L.s); if (Math.abs(g) < 1.8 && Math.abs(L.d - e.d) < 1.4 && L.air < 0.05) { if (this.hit(L, 'goat', e.owner)) { e.n++; e.last = L.i; e.rest = 1.2; e.vh = 6; } }
        continue;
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
      const across = (r) => Math.max(0, Math.sin(wrapAngle(r.vyaw - T.yaw[r.idx % T.N])) * (r === p ? 1 : -1) * (dx * Math.cos(T.yaw[r.idx % T.N]) - dz * Math.sin(T.yaw[r.idx % T.N]))) * r.speed; // drive across the trail toward the other horse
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
    const T = this.track, m = r.mem, dt = DT, skill = r.bot ? m.skill : 0.6;
    if (this.phase === 'count') { if (m.go === undefined) m.go = this.rand(); return { steer: 0, go: true, drift: m.go < 0.25 + this.level * 0.2 && this.count < 0.55, use: 0 }; }
    m.t -= dt;
    if (r.down) { m.tap = (m.tap ?? 0) + dt * (3 + this.level * 1.2 + skill * 2); } // hauling itself back up
    const here = T.at(r.s, {}), look = 9 + r.speed * 0.42;
    if (m.t <= 0) { // pick a lane a few times a second
      m.t = 0.35 + this.rand() * 0.35;
      const far = T.at(r.s + 38, {}); let lane = clamp(-far.curv * 230, -0.62, 0.62) * far.hw * (0.5 + skill * 0.4) + Math.sin(this.time * 0.35 + r.i * 2.1) * 1.8;
      if (!r.item && r.rollT <= 0) for (let b = 0; b < T.boxes.length; b++) { const q = T.delta(r.s, T.boxes[b].s); if (q > 4 && q < 55 && this.boxT[b] <= q / 40) { const c = T.boxes[b].d; if (m.box === undefined || Math.abs(c - r.d) < Math.abs(m.box - r.d)) m.box = c; } }
      if (m.box !== undefined) { lane = m.box; m.box = undefined; }
      else for (const p of T.pads) { const q = T.delta(r.s, p.s); if (q > 5 && q < 60 && skill > 0.55) lane = p.d; }
      for (const e of this.ents) { const q = T.delta(r.s, e.s); if ((e.type === E.SNAKE || e.type === E.TNT) && q > 0 && q < 34 && Math.abs(e.d - lane) < 2.8 && this.rand() < 0.45 + skill * 0.5) lane = e.d + (e.d > lane || e.d > here.hw * 0.6 ? -4 : 4); }
      for (const t of this.racers) { const q = T.delta(r.s, t.s); if (t !== r && q > 0 && q < 9 && Math.abs(t.d - lane) < 2 && t.speed < r.speed - 1) lane += t.d > 0 ? -3.4 : 3.4; }
      for (const h of this.parts) { const q = T.delta(r.s, h.s); if (h.type !== 'train' && h.type !== 'ball' && h.r && q > 0 && q < (h.type === 'cart' || h.type === 'bull' ? 62 : 42) && Math.abs(h.d - lane) < 4 && this.rand() < 0.5 + skill * 0.45) lane = h.type === 'cow' ? h.d + (Math.abs(wrapAngle(h.yaw - here.yaw + Math.PI / 2)) < 1 ? -5 : 5) : h.d + (h.d > 0 ? -5.4 : 5.4); }
      for (const h of this.parts) if (h.type === 'ball') { const q = T.delta(r.s, h.s); if (q > 4 && q < 60) { const eta = q / Math.max(r.speed, 14), hz = T.hazards.find((z) => z.type === 'ball' && z.s === h.s), then = T.hazardParts(hz, this.time + eta)[0]; if (this.rand() < 0.55 + skill * 0.45) lane = then.d > 0 ? -here.hw * 0.62 : here.hw * 0.62; } }
      for (const b of T.barrels) { const q = T.delta(r.s, b.s); if (q > 0 && q < 50 && Math.abs(b.d - lane) < 2.2) lane = b.d > 0 ? -2 : 2; }
      // Got a run on the horse alongside? Lean on it.
      if (this.level && (r.boostT > 0.2 || this.rand() < 0.1) && !r.down) for (const t of this.racers) if (t !== r && !this.safe(t) && Math.abs(T.delta(r.s, t.s)) < 4 && Math.abs(t.d - r.d) < 6 && this.rand() < 0.3 + this.level * 0.22) { lane = t.d + Math.sign(t.d - r.d) * 4; m.t = 0.3; }
      for (const g of T.gaps) { const q = T.delta(r.s, g.s0); if (q > 0 && q < 60) lane = clamp(lane, -3, 3); }
      m.lane = clamp(lane, -here.hw + 1.4, here.hw - 1.4);
    }
    const tg = T.at(r.s + look, {}), lane = clamp(m.lane, -tg.hw + 1.2, tg.hw - 1.2);
    const want = Math.atan2(tg.x - tg.tz * lane - r.x, tg.z + tg.tx * lane - r.z), err = -wrapAngle(want - r.yaw);
    let steer = clamp(err * 3.2, -1, 1);
    const bend = T.at(r.s + 16, {}).curv, sharp = Math.abs(bend) > 0.0125;
    let drift = r.drift ? (Math.abs(bend) > 0.005 && r.charge < 2.3 + skill * 0.4 && err * r.drift > -0.22) : sharp && Math.abs(err) > 0.12 && skill > 0.62 - this.level * 0.12 && r.hold <= 0;
    if (r.drift) steer = clamp(err * 3.4 - r.drift * 0.1, -1, 1);
    if (r.air > 0.12 && r.air < 0.3 && !r.trick && r.vy > 4) drift = skill > 0.6 && !r.wasDrift; else if (r.air > 0) drift = r.drift ? drift : false;
    if (r.kick >= 1 && !r.finT && Math.abs(bend) < 0.007 && r.boostT <= 0 && r.air <= 0 && !r.down) { m.kick = (m.kick ?? 2 + this.rand() * 5) - dt; if (m.kick <= 0) { m.kt = 5; m.kick = 4 + this.rand() * (9 - skill * 4); } }
    if (m.kt > 0 && !r.down) { m.kt--; drift = m.kt > 0; }
    if (r.bot && this.level && !r.down && r.jabT <= 0) { m.jabT = (m.jabT ?? 8 + this.rand() * 12) - dt; if (m.jabT <= 0) for (const t of this.racers) { const gap = t.d - r.d; if (t !== r && !t.finT && !this.safe(t) && Math.abs(T.delta(r.s, t.s)) < 3 && Math.abs(gap) > 0.8 && Math.abs(gap) < 4.6) { m.jab = ((((m.jab ?? 0) >> 1) + 1) << 1) | (gap > 0 ? 1 : 0); m.jabT = 20 - this.level * 3 + this.rand() * 14; break; } } }
    if (r.down) drift = Math.floor(m.tap * 2) % 2 === 0;
    const go = !(sharp && !r.drift && Math.abs(err) > 0.3 && r.speed > 27);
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
    return { steer, drift, brake, go, use: m.use, jab: m.jab ?? 0 };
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
