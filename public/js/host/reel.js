// Plays the highlight reel through the real Stage: sets up the trail, feeds it a Ghost, slows down at the good bit, and picks the camera.
import { Track, clamp, lerp, smooth, wrapAngle } from '../shared/track.js';
import { trackById } from '../shared/tracks.js';
import { Ghost } from '../shared/tape.js';

const SLOW = 0.26; // how slow the key instant plays
export class Reel {
  constructor(stage) { this.stage = stage; this.ghost = null; this.loads = []; }
  // Sets up a clip. Blocks for a moment if it's a new trail, so call it behind a title card.
  open(m) {
    const S = this.stage, c = m.clip, t0 = performance.now(); this.m = m; if (S.def?.id !== c.track || !S.track) S.load(trackById(c.track), c.riders); else S.setRiders(c.riders);
    S.setViews([{ racer: m.hero, x: 0, y: 0, w: 1, h: 1 }]); const v = S.views[0]; v.s = null; this.ghost = new Ghost(c, S.track || new Track(trackById(c.track))); this.t = c.t0; this.hit = false; this.cut = 0; this.spin = 0; this.yaw = null;
    const at = this.where(m.key); this.post = this.trackside(m.cam === 'line' ? { ...at, s: 3, d: 0, idx: 0 } : at, m); this.ghost.last = c.t0; this.ghost.go(c.t0); S.update(this.ghost, this.ghost.poses, 0, []); this.lens(0); this.loads.push(Math.round(performance.now() - t0)); return this;
  }
  where(t) { this.ghost.go(t); const r = this.ghost.racers[this.m.hero]; return { s: r.s, d: r.d, idx: r.idx, x: r.x, y: r.y, z: r.z }; }
  trackside(at, m) { // a camera on a post, a few strides past where it happens
    const T = this.ghost.track, s = at.s + (m.cam === 'line' ? 4 : 7), o = T.at(s, {}), side = at.d > 0 ? -1 : 1, d = side * Math.min((side > 0 ? o.wallR : o.wallL) - 2.4, o.hw * 0.75), p = T.place(s, d); return { x: p.x, y: Math.max(T.surface(s, d), at.y - 1.5) + 1.25, z: p.z, idx: o.i ?? at.idx };
  }
  // Full speed, then slow for the key instant, then back up.
  rate() { const u = this.t - this.m.key; return u < -0.35 ? 1 : u < -0.05 ? lerp(1, SLOW, smooth((u + 0.35) / 0.3)) : u < 0.3 ? SLOW : lerp(SLOW, 0.9, smooth((u - 0.3) / 0.3)); }
  frame(dt) {
    const g = this.ghost, m = this.m, v = dt * this.rate(); this.t += v; const events = g.go(this.t), S = this.stage; S.update(g, g.poses, v, events); try { this.lens(dt); } catch (e) { if (!this.moaned) console.warn('reel camera', e); this.moaned = true; } S.render();
    const now = !this.hit && this.t >= m.key; if (now) this.hit = true; return { ghost: g, poses: g.poses, events, burst: now, over: this.t >= m.clip.t1 - 0.05 };
  }
  // Rides along behind for the build-up, then cuts to a better seat just before it happens. Moves the camera after the Stage has placed it.
  lens(dt) {
    const m = this.m; if (m.cam === 'chase' || this.t < m.key - 1.15) return; const S = this.stage, v = S.views[0], r = this.ghost.racers[m.hero], p = this.ghost.poses[m.hero], f = m.foe >= 0 ? this.ghost.poses[m.foe] : null, cam = v.cam, s = v.s; if (!s) return;
    const snap = !this.cut; this.cut = 1; this.spin += dt; const near = f && Math.hypot(f.x - p.x, f.z - p.z) < 9 ? 0.4 : 0, x = lerp(p.x, f?.x ?? p.x, near), y = lerp(p.y, f?.y ?? p.y, near) + 1.7, z = lerp(p.z, f?.z ?? p.z, near); let fov = 50;
    if (m.cam === 'post' || m.cam === 'line') { const q = this.post; s.pos.set(q.x, q.y, q.z); fov = clamp(820 / Math.max(8, Math.hypot(q.x - x, q.z - z)), 24, 62); }
    else { this.yaw = this.yaw === null ? p.vyaw : this.yaw + wrapAngle(p.vyaw - this.yaw) * (1 - Math.exp(-5 * dt)); const a = this.yaw + 0.55 - this.spin * 0.22, d = 6.4 + near * 3; s.pos.set(x + Math.sin(a) * d, p.y + 1.7, z + Math.cos(a) * d); S.clear?.(s.pos, r.idx, 0.9); }
    this.at ||= s.at.clone(); if (snap) this.at.set(x, y, z); else this.at.lerp(tmp(s.at, x, y, z), 1 - Math.exp(-(m.cam === 'front' ? 40 : 18) * dt)); // our own look point: the Stage moves its one every frame
     const k = Math.min(0.5, s.shake || 0), t = this.spin; cam.position.copy(s.pos); cam.position.x += Math.sin(t * 71) * k * 0.2; cam.position.y += Math.sin(t * 83) * k * 0.2; cam.up.set(0, 1, 0); cam.lookAt(this.at); cam.fov = fov; cam.updateProjectionMatrix(); s.lines = Math.min(s.lines, 0.15);
  }
}
let hold = null; const tmp = (like, x, y, z) => (hold ||= like.clone()).set(x, y, z);
