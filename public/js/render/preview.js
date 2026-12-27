// The rider you are about to pick, in 3D: turns slowly, drag to spin, stands a moment, gallops, throws in a trick. One WebGL context, moved to whichever box asks for it.
import * as THREE from 'three';
import { createHorse } from './horse.js';
import { claim, elsewhere } from './riderForge.js';
import { isCustom } from '../shared/builds.js';
import { STUNTS } from '../shared/stunts.js';
let one = null;
export class Preview {
  static get() { return (one ||= new Preview()); }
  constructor() {
    const cv = this.canvas = document.createElement('canvas'); cv.className = 'live3d'; const R = this.R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setClearColor(0, 0); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    const S = this.S = new THREE.Scene(); S.add(new THREE.HemisphereLight('#fff4e4', '#8a5a5a', 2.5)); const sun = new THREE.DirectionalLight('#fff2dc', 3.6), rim = new THREE.DirectionalLight('#ffd9a0', 2.6); sun.position.set(-4, 7, 6); rim.position.set(5, 5, -7); S.add(sun, rim);
    const g = document.createElement('canvas'); g.width = g.height = 128; const x = g.getContext('2d'), q = x.createRadialGradient(64, 64, 8, 64, 64, 62); q.addColorStop(0, 'rgba(20,8,16,.62)'); q.addColorStop(1, 'rgba(20,8,16,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128);
    const blob = this.blob = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(g), transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.01; S.add(blob);
    this.C = new THREE.PerspectiveCamera(30, 1, 0.1, 60); this.t = 0; this.yaw = -0.65; this.spin = 0; this.n = 0; this.look = -1; this.last = 0;
    let px = null; cv.addEventListener('pointerdown', (e) => { px = e.clientX; cv.setPointerCapture?.(e.pointerId); }); cv.addEventListener('pointermove', (e) => { if (px === null) return; this.yaw += (e.clientX - px) * 0.012; this.spin = -2; px = e.clientX; }); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => { px = null; });
  }
  // Whoever is on show stays until the next one is ready, so there is never an empty stage. Only the last one asked for ever arrives.
  show(look) {
    if (look === this.want) return; this.want = look; this.wait?.(); this.wait = null; let here = false;
    const off = elsewhere(() => claim(look, () => { here = true; if (this.want !== look) return; const old = this.z; this.z = elsewhere(() => createHorse(look)); this.S.add(this.z.group); old?.dispose(); this.look = look; this.t = old && isCustom(look) ? 0 : 1.6; /* while somebody is changing clothes they mostly stand */ this.onShow?.(look); this.wait?.(); this.wait = null; }));
    if (here) off(); else this.wait = off;
  }
  // Still pictures of somebody else, without disturbing whoever is on show. sizes = [[w, h, close], ...]; gives back a canvas for each. `breathe` is waited for between the heavier steps.
  async still(look, sizes, breathe = async () => {}) {
    let off; await new Promise((r) => { off = elsewhere(() => claim(look, r)); }); await breathe(); const z = elsewhere(() => createHorse(look)); off(); this.sat?.dispose(); this.sat = z; // the last one is kept so its shaders are too
    for (let k = 0; k < 50; k++) { z.animate({ speed: 0, place: 1 }, 1 / 60); if (k % 10 === 9) await breathe(); }
    z.group.rotation.y = -0.72; const out = [];
    for (const [w, h, close] of sizes) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), live = this.z; if (live) live.group.visible = false; this.blob.visible = false; this.S.add(z.group); z.group.updateMatrixWorld(true);
      try { this.draw(w, h, 1, close); x.drawImage(this.canvas, 0, 0); } finally { z.group.removeFromParent(); this.blob.visible = true; if (live) live.group.visible = true; if (this.on && live) this.draw(); } out.push(cv); await breathe(); }
    return out;
  }
  mount(box, look) { if (this.canvas.parentNode !== box) box.replaceChildren(this.canvas); this.show(look); if (!this.on) { this.on = true; this.last = performance.now(); requestAnimationFrame((t) => this.loop(t)); } }
  loop(now) { if (!this.canvas.isConnected) { this.on = false; return; } requestAnimationFrame((t) => this.loop(t)); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.step(dt); this.draw(); }
  step(dt) {
    const z = this.z; if (!z) return; this.t += dt; this.spin += dt; if (this.spin > 0) this.yaw += dt * 0.42; const L = 8.4, u = this.t % L, fly = u > 5.6 && u < 6.45 ? u - 5.6 : 0, gallop = u > 2.4 && u < 7.4;
    if (fly && !this.was) z.stunt(this.n++ % STUNTS.length, 0.72); this.was = fly > 0; z.group.position.y = fly ? 1.15 * (1 - ((fly - 0.425) / 0.425) ** 2) : 0; this.sp = (this.sp || 0) + ((gallop ? 34 : 0) - (this.sp || 0)) * (1 - Math.exp(-3.5 * dt));
    z.group.rotation.y = this.yaw; this.blob.rotation.z = this.yaw; this.blob.material.opacity = 1 - z.group.position.y * 0.4; z.animate({ speed: this.sp, steer: 0, air: fly ? fly + 0.05 : 0, trick: fly ? 1 : 0, place: 1, time: this.t }, dt);
  }
  draw(w = this.canvas.clientWidth, h = this.canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), close = 0) {
    if (!w || !h) return; const k = `${w}x${h}x${dpr}`; if (k !== this.size) { this.size = k; this.R.setPixelRatio(dpr); this.R.setSize(w, h, false); }
    const a = w / h, C = this.C; C.aspect = a; C.fov = 30; const d = Math.max(9.6, 8.6 / Math.min(1.2, a)); C.position.set(0, 2.5 + d * 0.06, d); C.lookAt(0, 1.98, 0); if (close) { C.position.set(0.15, 3, close); C.lookAt(0.15, 2.12, 0); } C.updateProjectionMatrix(); this.R.render(this.S, C);
  }
}
