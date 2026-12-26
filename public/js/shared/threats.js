// What's about to reach this rider, and from which side: rivals closing in, items on their way, hazards on a collision course.
// Only reads the world, so it's safe on the host, on phones (predict mode) and in tests.
import { E, JAB_REST } from './world.js';
import { LOCAL } from './items.js';
import { wrapAngle } from './track.js';

const NAME = { [E.TUMBLE]: 'tumbleweed', [E.SHOE]: 'horseshoe', [E.TNT]: 'dynamite', [E.DEVIL]: 'devil', [E.GOAT]: 'goat', [E.BULLET]: 'sixshooter', [E.ROCKET]: 'rocket', [E.KEG]: 'keg', [E.ROLL]: 'local', [E.BOLT]: 'bolt' }; // snakes just sit there, so they aren't coming for anyone
const REACH = { [E.TUMBLE]: 2.5, [E.SHOE]: 4, [E.TNT]: 1.2, [E.DEVIL]: 5, [E.GOAT]: 4, [E.BULLET]: 0.7, [E.ROCKET]: 2.2, [E.KEG]: 1.6, [E.ROLL]: 2.4, [E.BOLT]: 9 }; // seconds of warning
const RUN = { snowball: -14, boulder: -16, bull: -17, cart: -13, log: 9, cow: 0, ball: 0, tree: 0, worm: 0, strike: 0 }; // how fast each hazard comes along the trail
const NOW = 0.4, AHEAD = 1.5, G = 30, NONE = [];
const counts = new WeakMap(); // how many parts each hazard makes, so a part can be traced back to its hazard
const partsOf = (T) => { let c = counts.get(T); if (!c) counts.set(T, c = T.hazards.map((h) => T.hazardParts(h, 0).length)); return c; };
const sideOf = (dd) => (dd > 1.2 ? 1 : dd < -1.2 ? -1 : 0);

// Would part p, as it will be on arrival, hit a rider at d? Mirrors the checks in World.stepRacer. Returns the spot it comes from, or null.
function strikes(p, type, d) {
  if (type === 'tree') return p.falls && p.crush && d > p.lo - 0.6 && d < p.hi + 0.6 ? p.d : null;
  if (type === 'worm') return p.inA && Math.abs(d - p.dA) < p.r + 0.5 ? p.dA : p.inB && Math.abs(d - p.dB) < p.r + 0.5 ? p.dB : null;
  if (type === 'strike') return p.on && Math.abs(d - p.d) < p.r + 0.5 ? p.d : null;
  return p.r && Math.abs(d - p.d) < (type === 'log' ? p.w + 0.5 : p.r + 0.7) ? p.d : null;
}

// Most urgent first, three at most: { side, kind, id, gap, eta, hot, from, look }.
export function threats(world, i) {
  const R0 = world.racers[i], T = R0 ? world.track.on(R0) : world.track, r = R0, far = (o) => (o.way | 0) !== (r.way | 0); if (!r || world.phase !== 'race' || r.finT || r.down > 0 || r.dropT > 0) return NONE;
  const out = [], yaw = T.yaw[r.idx % T.N], lean = wrapAngle(r.vyaw - yaw), vs = Math.cos(lean) * r.speed, vd = -Math.sin(lean) * r.speed;
  const ready = r.jabT <= 0 && r.stumbT <= 0 && r.spinT <= 0 && r.trainT <= 0, proof = r.starT > 0 || r.trainT > 0; // ready: a side attack would work right now
  const add = (kind, id, dd, along, eta, canSwat, look) => out.push({ side: sideOf(dd), kind, id, gap: Math.abs(along), eta, hot: !!(canSwat && ready && eta < NOW), from: along < 0 ? 'behind' : 'ahead', look });

  for (const q of world.racers) {
    if (q === r || far(q) || q.finT || q.down > 0 || q.dropT > 0) continue; const x = T.delta(r.s, q.s); if (x > 1.5 || x < -25) continue;
    const dd = q.d - r.d, gain = q.speed - r.speed; if (Math.abs(dd) > 9 || Math.abs(q.y - r.y) > 4 || (x < -8 && gain < 0.5)) continue;
    const near = x > -3.8 && Math.abs(dd) > 0.2 && Math.abs(dd) < 5.4, l = -Math.sin(wrapAngle(q.vyaw - T.yaw[q.idx % T.N])) * q.speed - vd, into = -l * Math.sign(dd); // into: how fast they're coming across at you
    const swing = near && (q.boostT > 0.25 || into > 4 || q.jabT > JAB_REST - NOW);
    add('rider', q.i, dd, Math.min(x, -0.01), swing ? 0 : Math.max(0.5, Math.min(9, -x / Math.max(gain, 1))), swing);
  }

  if (!proof) for (const e of world.ents) {
    const id = e.type === E.ROLL ? LOCAL[T.def.id] : NAME[e.type]; if (!id || e.dead || far(e)) continue; const lit = (e.type === E.TNT || e.type === E.KEG) && e.t >= 10; if (e.owner === i && !lit) continue; // your own only counts once it's lying there fizzing
    const x = T.delta(r.s, e.s), dd = e.d - r.d, rel = e.vs - vs, mine = e.target === i, R = e.type === E.DEVIL ? 2.4 : e.type === E.ROLL ? 2.6 : 1.8; if (Math.abs(x) > 200) continue;
    let eta = Math.abs(x) <= R ? 0 : x * rel < 0 ? (Math.abs(x) - R) / Math.abs(rel) : 99;
    const homes = mine && (e.type === E.SHOE || e.type === E.GOAT || e.type === E.DEVIL || e.type === E.ROCKET), t = Math.min(eta, 0.6);
    let on = eta < REACH[e.type] && (homes || Math.abs(dd + (e.vd - vd) * t) < R + 0.4); if (e.type === E.TNT && e.h > 2.2 && eta < 0.2) on = false; // still sailing overhead
    if (e.type === E.TNT || e.type === E.KEG) { // or it goes off while you're beside it
      let bang = 99, at = x; const blast = e.type === E.KEG ? 10 : 7.5;
      if (lit) { bang = (e.type === E.KEG ? 14 : 11.1) - e.t; at = x - vs * bang; }
      else if (e.type === E.TNT) { const land = (e.vh + Math.sqrt(e.vh * e.vh + 2 * G * Math.max(0, e.h))) / G; bang = land + 1.1; at = x + rel * land - vs * 1.1; }
      if (bang < 1.5 && Math.abs(at) < blast && Math.abs(dd) < blast) { on = true; eta = Math.min(eta, Math.max(0, bang)); }
    }
    if (e.type === E.BOLT) { on = mine || Math.abs(x) < 25; eta = Math.max(0, 1.32 - e.t); }
    if (!on || r.invT > eta) continue;
    add('item', e.type === E.BULLET && world.racers[e.owner]?.gatT > 0 ? 'gatling' : id, dd, x, eta, e.type !== E.TNT && e.type !== E.KEG && e.type !== E.BOLT);
  }

  if (!proof && world.parts.length) {
    const n = partsOf(T); let k = 0;
    for (let a = 0; a < T.hazards.length; a++) { const base = k; k += n[a]; if (RUN[world.parts[base]?.type] === undefined) continue;
      for (let j = base; j < k; j++) {
        const h = world.parts[j]; if (!h) break; if (far(h)) continue; const type = h.type, x = T.delta(r.s, h.s); if (x > 90 || x < -30) continue;
        const rel = RUN[type] - vs, size = type === 'tree' ? 1.7 : type === 'log' ? 1.3 : (h.r || 2) + 0.7, eta = Math.abs(x) <= size ? 0 : x * rel < 0 ? (Math.abs(x) - size) / Math.abs(rel) : 99;
        if (eta > AHEAD || r.invT > eta || world.swat[j] > world.time + eta) continue;
        if ((type === 'log' && r.speed > 16) || ((type === 'bull' || type === 'cow') && r.air > 0.03)) continue; // the horse clears those by itself
        const d = r.d + vd * Math.min(eta, 0.5), cross = Math.min(0.3, (size * 2) / Math.max(8, Math.abs(rel))); let from = null;
        for (const late of [0, cross / 2, cross]) { const p = T.hazardParts(T.hazards[a], world.time + eta + late)[j - base]; if (p && (from = strikes(p, type, d)) !== null) break; }
        if (from !== null) add('hazard', type, (type === 'tree' || type === 'worm' ? from : h.d) - r.d, x, eta, true, h.look);
      }
    }
  }
  if (out.length < 2) return out;
  const rank = (t) => (t.hot ? 0 : 10) + t.eta + (t.kind === 'rider' ? 1.5 : 0); out.sort((a, b) => rank(a) - rank(b));
  return out.filter((t, k) => t.kind === 'rider' || out.findIndex((o) => o.id === t.id && o.side === t.side) === k).slice(0, 3); // a burst of bullets is one warning
}
