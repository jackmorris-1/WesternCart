// The rider you are about to pick, in 3D: turns slowly, drag to spin, stands a moment, gallops, throws in a trick. One WebGL context, moved to whichever box asks for it.
import * as THREE from 'three';
import { createHorse } from './horse.js';
import { claim, elsewhere } from './riderForge.js';
import { armModel, droop } from './armory.js';
import { isCustom, armOf, riderOf } from '../shared/builds.js';
import { STUNTS } from '../shared/stunts.js';
let one = null;
// Where to look for each part of a rider: height and how far forward, in the animal's own space, how near, which way they stand, and how far to the right (a share of the distance). Riders only draw a weapon to swing it, so on that step it is held up large on the left, by itself.
const WHOLE = [1.72, 0.1, 8.5, null, 0], SHOT = { head: [2.72, 0, 3.4, -0.5], body: [2.3, 0, 4.8, -0.6], back: [2.0, -0.4, 5.6, 2.55], mount: [2.0, 0.1, 8.4, -0.95], 'mount-head': [2.3, 1.7, 4.2, -0.75], 'mount-tail': [1.6, -0.7, 5, 2.2], weapon: [2.0, 0.1, 9.4, -0.55, 0.13] };
export const SHOTS = Object.keys(SHOT);
export class Preview {
  static get() { return (one ||= new Preview()); }
  constructor() {
    const cv = this.canvas = document.createElement('canvas'); cv.className = 'live3d'; const R = this.R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setClearColor(0, 0); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    const S = this.S = new THREE.Scene(); S.add(new THREE.HemisphereLight('#fff4e4', '#8a5a5a', 2.5)); const sun = new THREE.DirectionalLight('#fff2dc', 3.6), rim = new THREE.DirectionalLight('#ffd9a0', 2.6); sun.position.set(-4, 7, 6); rim.position.set(5, 5, -7); S.add(sun, rim);
    const g = document.createElement('canvas'); g.width = g.height = 128; const x = g.getContext('2d'), q = x.createRadialGradient(64, 64, 8, 64, 64, 62); q.addColorStop(0, 'rgba(20,8,16,.62)'); q.addColorStop(1, 'rgba(20,8,16,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128);
    const blob = this.blob = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(g), transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.01; S.add(blob);
    this.C = new THREE.PerspectiveCamera(30, 1, 0.1, 60); S.add(this.C); this.arm = null; this.up = 0; this.t = 0; this.yaw = -0.65; this.spin = 0; this.n = 0; this.zoom = 1; this.shot = null; this.eye = [...WHOLE]; this.swing = 0; this.look = -1; this.last = 0;
    let px = null; cv.addEventListener('pointerdown', (e) => { px = e.clientX; cv.setPointerCapture?.(e.pointerId); }); cv.addEventListener('pointermove', (e) => { if (px === null) return; this.face = null; this.yaw += (e.clientX - px) * 0.012; this.spin = -2; px = e.clientX; }); cv.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom = Math.max(0.45, Math.min(1.25, this.zoom * Math.exp(e.deltaY * 0.0015))); }, { passive: false }); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => { px = null; });
  }
  // Whoever is on show stays until the next one is ready, so there is never an empty stage. When changes come faster than riders can be built, the one being built is still shown on the way to the newest; those in between are skipped.
  show(look) {
    if (look === this.want) return; this.want = look; const no = (this.asked = (this.asked || 0) + 1), w = { no, off: null }, wait = (this.waits ||= []); while (wait.length > 1) wait.pop().off?.(); wait.push(w);
    const done = (x) => { const k = wait.indexOf(x); if (k >= 0) wait.splice(k, 1); x.off?.(); };
    w.off = elsewhere(() => claim(look, () => {
      if (no < (this.shownNo || 0)) return done(w); const old = this.z; this.z = elsewhere(() => createHorse(look)); this.S.add(this.z.group); old?.dispose(); this.shownNo = no; this.look = look; this.t = old && isCustom(look) ? 0 : 1.6; /* while somebody is changing clothes they mostly stand */
      for (const x of [...wait]) if (x.no <= no) done(x); w.done = true;
    })); if (w.done) w.off();
  }
  // The weapon a look carries, on its own in front of the camera. Quick to make, so it changes the moment something is picked.
  weapon(look) {
    const key = JSON.stringify([armOf(look), riderOf(look).color]); if (this.arm?.key === key) return this.arm; const m = armModel(look), turn = new THREE.Group(), o = new THREE.Group(), box = new THREE.Box3(); turn.add(m.group); m.group.rotation.y = Math.PI / 2; o.add(turn); o.rotation.z = 0.24; o.updateMatrixWorld(true); box.setFromObject(o, true);
    const mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), hold = new THREE.Group(); o.position.copy(mid).negate(); hold.add(o); this.drop(); return (this.arm = { key, m, turn, hold, size });
  }
  drop() { if (!this.arm) return; this.arm.hold.removeFromParent(); this.arm.m.dispose(); this.arm = null; }
  // Still pictures of somebody else, without disturbing whoever is on show. sizes = [[w, h, close, shot], ...]; gives back a canvas for each. `breathe` is waited for between the heavier steps.
  async still(look, sizes, breathe = async () => {}) {
    let off; await new Promise((r) => { off = elsewhere(() => claim(look, r)); }); await breathe(); const z = elsewhere(() => createHorse(look)); off(); this.sat?.dispose(); this.sat = z; // the last one is kept so its shaders are too
    for (let k = 0; k < 50; k++) { z.animate({ speed: 0, place: 1 }, 1 / 60); if (k % 10 === 9) await breathe(); }
    const out = [];
    for (const [w, h, close, shot] of sizes) { const to = SHOT[shot]; z.group.rotation.y = to ? to[3] : -0.72; const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), live = this.z; if (live) live.group.visible = false; this.blob.visible = false; this.S.add(z.group); z.group.updateMatrixWorld(true);
      try { this.draw(w, h, 1, close, to && { eye: to, yaw: to[3], hop: 0, arm: shot === 'weapon' ? look : null, up: 1, turn: 0.35 }); x.drawImage(this.canvas, 0, 0); } finally { z.group.removeFromParent(); this.blob.visible = true; if (live) live.group.visible = true; if (this.on && live) this.live(); } out.push(cv); await breathe(); }
    return out;
  }
  // shot = which part to come close to, or null to see all of them. Drag turns them, the wheel comes closer.
  mount(box, look, shot = null) { if (shot !== this.shot) { this.shot = shot; this.zoom = 1; this.face = SHOT[shot]?.[3] ?? null; this.spin = shot ? -9 : 0; } if (this.canvas.parentNode !== box) box.replaceChildren(this.canvas); this.show(look); if (!this.on) { this.on = true; this.last = performance.now(); requestAnimationFrame((t) => this.loop(t)); } }
  loop(now) { if (!this.canvas.isConnected) { this.on = false; return; } requestAnimationFrame((t) => this.loop(t)); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.step(dt); this.live(); }
  live() { this.draw(undefined, undefined, undefined, 0, { eye: this.eye, yaw: this.yaw, hop: Math.max(0, this.z?.group.position.y || 0) * 0.5, arm: this.up > 0.01 ? this.want : null, up: this.up, turn: this.turn || 0 }); }
  step(dt) {
    const z = this.z; if (!z) return; { const k = 1 - Math.exp(-7 * dt), to = SHOT[this.shot] || WHOLE; for (const i of [0, 1, 2, 4]) this.eye[i] += ((to[i] || 0) * (i === 2 ? this.zoom : 1) - this.eye[i]) * k; this.up += ((this.shot === 'weapon' ? 1 : 0) - this.up) * k; this.turn = 0.7 * Math.sin((this.sway = (this.sway || 0) + dt) * 0.9); if (this.face !== null && this.face !== undefined) { const d = Math.atan2(Math.sin(this.face - this.yaw), Math.cos(this.face - this.yaw)); this.yaw += d * k; if (Math.abs(d) < 0.01) this.face = null; } }
    if (this.shot) this.t = Math.min(this.t + dt, 2.3); else this.t += dt; /* close up they stand still */ this.spin += dt; this.swing = this.shot === 'weapon' ? (this.swing + dt) % 4.5 : 0; if (this.spin > 0) this.yaw += dt * 0.42; const L = 8.4, u = this.t % L, fly = u > 5.6 && u < 6.45 ? u - 5.6 : 0, gallop = u > 2.4 && u < 7.4;
    if (fly && !this.was) z.stunt(this.n++ % STUNTS.length, 0.72); this.was = fly > 0; z.group.position.y = fly ? 1.15 * (1 - ((fly - 0.425) / 0.425) ** 2) : 0; this.sp = (this.sp || 0) + ((gallop ? 34 : 0) - (this.sp || 0)) * (1 - Math.exp(-3.5 * dt));
    z.group.rotation.y = this.yaw; this.blob.rotation.z = this.yaw; this.blob.material.opacity = 1 - z.group.position.y * 0.4; z.animate({ speed: this.sp, steer: 0, air: fly ? fly + 0.05 : 0, trick: fly ? 1 : 0, place: 1, time: this.t, ...(this.swing > 1 && this.swing < 1.8 && { jabT: 1.8 - this.swing, jabS: 1 }) }, dt);
  }
  draw(w = this.canvas.clientWidth, h = this.canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), close = 0, view = null) {
    if (!w || !h) return; const k = `${w}x${h}x${dpr}`; if (k !== this.size) { this.size = k; this.R.setPixelRatio(dpr); this.R.setSize(w, h, false); }
    const a = w / h, C = this.C; C.aspect = a; C.fov = 30; const d = Math.max(9.6, 8.6 / Math.min(1.2, a)); C.position.set(0, 2.5 + d * 0.06, d); C.lookAt(0, 1.98, 0); if (close) { C.position.set(0.15, 3, close); C.lookAt(0.15, 2.12, 0); } if (view) { const [y, z, near, , side = 0] = view.eye, D = near / Math.min(1, a * 0.95), fx = Math.sin(view.yaw) * z - side * D * Math.min(1, a), py = view.hop; C.position.set(fx, y + D * 0.09 + py, D + Math.cos(view.yaw) * z * 0.5); C.lookAt(fx, y + py, 0); }
    if (view?.arm !== null && view?.arm !== undefined) { const A = this.weapon(view.arm), D = 4, H = 2 * D * Math.tan(Math.PI / 12), W = H * a, k = Math.min((H * 0.88) / A.size.y, (W * 0.5) / A.size.x); A.hold.scale.setScalar(k); A.hold.position.set(-W * (0.2 + (1 - view.up) * 0.7), 0, -D); A.turn.rotation.y = view.turn; if (A.hold.parent !== C) C.add(A.hold); C.updateMatrixWorld(true); droop(A.m); } else this.arm?.hold.removeFromParent();
    C.updateProjectionMatrix(); this.R.render(this.S, C);
  }
}
