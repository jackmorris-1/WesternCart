// Smooth, render-ready positions. The sim ticks at 60 Hz; screens may not. Also hides network corrections.
import { lerp, wrapAngle } from './track.js';
const K = ['x', 'y', 'z', 'yaw', 'vyaw'];
export class Poses {
  constructor(n) { this.prev = []; this.cur = []; this.err = []; this.out = []; for (let i = 0; i < n; i++) for (const a of [this.prev, this.cur, this.err, this.out]) a.push({ x: 0, y: 0, z: 0, yaw: 0, vyaw: 0 }); this.fresh = true; }
  capture(world) { world.racers.forEach((r, i) => { for (const k of K) { this.prev[i][k] = this.fresh ? r[k] : this.cur[i][k]; this.cur[i][k] = r[k]; } }); this.fresh = false; }
  // After a network correction: remember how far each horse jumped so the picture can glide there instead.
  corrected(world) { world.racers.forEach((r, i) => { const e = this.err[i], c = this.cur[i]; for (const k of K) { const d = k.includes('yaw') ? wrapAngle(c[k] - r[k]) : c[k] - r[k]; e[k] += d; c[k] = r[k]; this.prev[i][k] -= d; } if (Math.hypot(e.x, e.z) > 9) for (const k of K) e[k] = 0; }); }
  at(alpha, dt = 0) { const f = Math.exp(-9 * dt); for (let i = 0; i < this.out.length; i++) { const o = this.out[i], p = this.prev[i], c = this.cur[i], e = this.err[i]; for (const k of K) { e[k] *= f; o[k] = (k.includes('yaw') ? p[k] + wrapAngle(c[k] - p[k]) * alpha : lerp(p[k], c[k], alpha)) + e[k]; } } return this.out; }
}
