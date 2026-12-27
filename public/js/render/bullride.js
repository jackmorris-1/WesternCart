// Where everybody is while somebody rides the giant bull: it comes tearing up from behind, you leap, your horse drops back; when the ride is up your horse
// is there again at your side and the bull thunders off. The rider's own moves are in leap.js. Nothing here touches the race: world.js only knows trainT.
import * as THREE from 'three';
import { createCreature, TITAN } from './creature.js';
import { ON, OFF, LAND, THROW } from './leap.js';
import { rgb } from './fx.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const BLOOD = rgb('#7a1512'), SOOT = rgb('#2a1512'), v = new THREE.Vector3(), loc = {}, loc2 = {};
export class BullRide {
  constructor(scene) { this.scene = scene; this.bull = null; this.owner = null; }
  ready() { if (!this.bull) { this.bull = createCreature(TITAN); this.bull.group.visible = false; this.scene.add(this.bull.group); } return this.bull; } // one bull, made before it's needed: there is never more than one ride at a time
  // Works out this rider's part of the ride. Returns R for leap.js, or null when they are simply on their horse.
  step(h, r, p, g, T, o, gy, dt, cut) {
    const train = r.trainT > 0; let R = h.leap; if (!train && !R?.mode) return null; if (!R) R = h.leap = { mode: 0, t: 0, e: 1, hx: 0, hz: 0, bx: 0, bz: 0, gone: false, rock: 0, seat: new THREE.Vector3(), turn: new THREE.Quaternion(), hit: false, away: 0 };
    if (cut) { this.end(R); return null; }
    const left = o.wallL + o.d - 1.2, right = o.wallR - o.d - 1.2, bull = this.ready(); // room to either side
    if (train && (R.mode === 0 || R.mode === 3)) { R.mode = 1; R.t = 0; R.hit = false; R.gone = false; R.hx = R.hz = 0; R.e = left > right ? 1 : -1; R.bx = R.e * Math.min(7, Math.max(2, R.e > 0 ? left : right)); R.bz = -17; this.owner = h; bull.bellow(1.1); }
    else R.t += dt;
    if (this.owner !== h) { this.end(R); return null; } // somebody else has the bull now
    if (R.mode === 1 && R.t >= ON) { R.mode = 2; R.t = 0; }
    if (R.mode !== 3 && !train) { R.mode = 3; R.t = 0; if (R.gone) { R.e = left > right ? -1 : 1; R.hx = -R.e * 3.5; R.hz = -9; } R.away = R.bx; bull.bellow(1); }
    if (R.mode === 3 && R.t >= OFF) { this.end(R); return null; }
    const e = R.e, near = Math.min(3.9, Math.max(0.6, e > 0 ? right : left)); // how far out the horse can go
    if (R.mode === 1) { const from = e * Math.min(7, Math.max(2, e > 0 ? left : right)); R.bz = -17 * (1 - sst(-0.2, 0.62, R.t)); R.bx = from * (1 - sst(0.5, 1.06, R.t)); R.hx = damp(R.hx, R.t > 0.3 ? -e * near : 0, 6, dt); if (R.t > 0.75) R.hz = damp(R.hz, -20, 1.6, dt); }
    else if (R.mode === 2) { R.bx = damp(R.bx, 0, 8, dt); R.bz = 0; const back = r.trainT < 1.15; if (back && R.gone) { R.hz = Math.max(R.hz, -13); R.e = left > right ? -1 : 1; R.hx = -R.e * near; } R.hx = damp(R.hx, -R.e * near, 5, dt); R.hz = damp(R.hz, back ? 0.4 : -20, back ? 5 : 1.6, dt); }
    else { R.hx = damp(R.hx, 0, R.t > 0.3 ? 5 : 1.2, dt); R.hz = damp(R.hz, 0, 8, dt); R.bx = damp(R.bx, e * Math.min(6, Math.max(0, e > 0 ? left : right)), 3.4, dt); R.bz = 34 * R.t * R.t; }
    R.gone = R.hz < -11;
    // the bull goes by the trail, not by the rider, so it comes round the bend behind them the way it should
    const q = T.at(r.s + R.bz, loc), d = clamp(o.d - R.bx, -q.wallL + 1, q.wallR - 1), G = bull.group, k = sst(0, 5, Math.abs(R.bz)), f = Math.sin(p.yaw), c = Math.cos(p.yaw), gb = T.surface(r.s + R.bz, d);
    G.visible = R.mode !== 3 || R.t < 1.15; G.position.set(lerp(p.x + c * R.bx + f * R.bz, q.x - q.tz * d, k), lerp(g.position.y, gb, k), lerp(p.z - f * R.bx + c * R.bz, q.z + q.tx * d, k)); { const a = Math.atan2(q.tx, q.tz) - p.yaw, turn = Math.atan2(Math.sin(a), Math.cos(a)) * k; G.rotation.set(g.rotation.x, p.yaw + turn + (R.mode === 3 ? e * 0.3 * sst(0.2, 0.9, R.t) : 0), g.rotation.z, 'YXZ'); }
    R.air = (r.air || 0) > 0.05; (this.S ||= {}).speed = Math.max(r.speed, 26); this.S.steer = r.steer; this.S.air = R.air && R.mode === 2; this.S.butt = R.mode === 2 ? 0.25 : 0; if (R.mode === 1 && !R.hit && R.t >= LAND) { R.hit = true; R.slam = true; bull.slam(3.4); } else if (R.mode === 3 && !R.left && R.t > 0.12) { R.left = true; bull.slam(2.2); } if (R.mode !== 3) R.left = false;
    bull.animate(this.S, dt); bull.saddle(R.seat); bull.bones[2].getWorldQuaternion(R.turn); R.rock = clamp(-bull.bones[1].rotation.x * 4, -1, 1); return R;
  }
  end(R) { R.mode = 0; R.hx = R.hz = 0; R.gone = false; if (this.bull) this.bull.group.visible = false; }
  // Dust, breath and thunder. `near` = close enough to a camera to matter; shake(k) rattles the views around it.
  effects(h, R, T, gy, fx, dt, vx, vz, near, shake, slopeF, bankR) {
    const b = this.bull, G = b.group, x = G.position.x, y = G.position.y, z = G.position.z, f = Math.sin(G.rotation.y), c = Math.cos(G.rotation.y); if (!G.visible) return;
    fx.shadow(x, T.surface(T.locate(x, z, Math.round(h.idx || 0), loc2, 20).s, loc2.d), z, G.rotation.y, 5.4, 10, slopeF, bankR, 1); if (!near) return;
    if (b.strikes && !R.air) for (let i = 0; i < 4; i++) if (b.strikes & (1 << i)) { const q = b.hooves[i]; fx.hoof(q.x, y, q.z, vx, vz, 1.5, true); fx.land(q.x, y, q.z, vx, vz, 0.55); for (let j = fx.n(7); j--;) fx.p(1, q.x + (Math.random() - 0.5) * 1.6, y + 0.2, q.z + (Math.random() - 0.5) * 1.6, vx * 0.55 + (Math.random() - 0.5) * 11, 5 + Math.random() * 8, vz * 0.55 + (Math.random() - 0.5) * 11, 0.8, 0.16 + Math.random() * 0.22, 0.9, fx.clod, 1, 0.6, -26); shake(0.1); }
    if (Math.sin(this.S.speed * 0 + h.leap.t * 9) > 0.35) for (const s of [1, -1]) for (let i = fx.n(1.2); i--;) { b.at(v, 'head', s * 0.12, -0.32, 0.6); fx.p(0, v.x, v.y, v.z, vx * 0.75 + f * 6 + c * s * 4, -1 + Math.random() * 2, vz * 0.75 + c * 6 - f * s * 4, 0.45, 0.35, 1.8, i % 2 ? SOOT : fx.haze, 0.6, 1.8, 1.5); } // breath
    for (let i = fx.n(dt * 26); i--;) { b.at(v, 'chest', (Math.random() - 0.5) * 0.9, 0.5 + Math.random() * 0.2, -Math.random()); fx.p(1, v.x, v.y, v.z, vx * 0.6 + (Math.random() - 0.5) * 3, 1 + Math.random() * 2, vz * 0.6 + (Math.random() - 0.5) * 3, 0.9, 0.09, 0.5, BLOOD, 0.9, 1, -5); } // tufts and filth shaken loose
    if (R.slam) { R.slam = false; fx.land(x, y, z, vx, vz, 2.2); shake(0.6); }
    if (R.mode === 3 && R.t > 1.02 && !R.puff) { R.puff = true; fx.poof(x, y + 1.5, z, fx.haze, 4); } if (R.mode !== 3) R.puff = false; // gone into its own dust
  }
  // Rope from the hand to the horns: null until it leaves the hand.
  rope(R, hand, out) { if (R.mode === 3 || (R.mode === 1 && R.t < THROW)) return null; this.bull.at(v, 'head', 0, 0.16, 0.02); out[0] = hand.x; out[1] = hand.y; out[2] = hand.z; out[3] = v.x; out[4] = v.y; out[5] = v.z; return out; }
  dispose() { this.bull?.dispose(); this.bull = null; }
}
