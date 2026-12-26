// The top three on their steps, in 3D: the real riders on their real mounts. Made when the cup ends, thrown away after.
import * as THREE from 'three';
import { Preview } from '../render/preview.js';
import { createHorse } from '../render/horse.js';
import { RIDERS } from '../shared/riders.js';
import { STUNTS } from '../shared/stunts.js';

const SPOT = [[0, 1.9, 0], [-3.7, 1.15, -0.5], [3.7, 0.65, -0.5]], TURN = [-0.35, 0.5, -0.75]; // first, second, third
export class Podium extends Preview {
  constructor(looks) {
    super(); this.blob.visible = false; this.canvas.className = 'live3d podium3d'; this.canvas.style.pointerEvents = 'none'; this.t = 0; this.parts = [];
    this.set = looks.slice(0, 3).map((look, k) => {
      const z = createHorse(look), [x, y, d] = SPOT[k], g = new THREE.BoxGeometry(3.4, y, 4.6), c = RIDERS[look].color, side = new THREE.MeshLambertMaterial({ color: '#2d1936' }), top = new THREE.MeshLambertMaterial({ color: c }), face = this.face(k + 1, y, c), m = new THREE.Mesh(g, [side, side, top, side, face, side]);
      m.position.set(x, y / 2, d); z.group.position.set(x, y, d); z.group.rotation.y = TURN[k]; this.S.add(m, z.group); this.parts.push(g, side, top, face, face.map); return { z, y, n: k, sp: 0, was: false };
    });
  }
  face(n, h, color) { // a big painted number, with a halftone fade
    const c = document.createElement('canvas'), W = 512, H = c.height = Math.round((W * h) / 3.4); c.width = W; const g = c.getContext('2d'); g.fillStyle = '#1c0f22'; g.fillRect(0, 0, W, H); g.fillStyle = color; g.globalAlpha = 0.5; for (let y = 0; y < H + 20; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < W + 16; x += 16) { const r = 7.5 * Math.max(0, 1 - y / H); if (r > 0.6) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
    g.globalAlpha = 1; g.fillStyle = ['#ffb81f', '#e6eef5', '#f39a5c'][n - 1]; g.font = `${Math.min(H * 0.92, 230)}px Rye`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, W / 2, H / 2 + 6); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t });
  }
  step(dt) {
    this.t += dt; for (const q of this.set) { const { z, n } = q, u = (this.t + n * 0.55) % (n ? 3.4 : 2.3), fly = u > 1.1 && u < 1.95 ? u - 1.1 : 0; if (fly && !q.was) z.stunt((n * 3 + Math.floor(this.t)) % STUNTS.length, 0.72); q.was = fly > 0;
      z.group.position.y = q.y + (fly ? (n ? 0.7 : 1.1) * (1 - ((fly - 0.425) / 0.425) ** 2) : 0); z.group.rotation.y = TURN[n] + Math.sin(this.t * 0.8 + n) * 0.14; z.animate({ speed: 0, steer: 0, air: fly ? fly + 0.05 : 0, trick: fly ? 1 : 0, place: n + 1, finished: true, time: this.t }, dt); }
  }
  draw(w = this.canvas.clientWidth, h = this.canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1)) {
    if (!w || !h) return; const k = `${w}x${h}`; if (k !== this.size) { this.size = k; this.R.setPixelRatio(dpr); this.R.setSize(w, h, false); } const C = this.C, a = w / h, d = Math.max(14.5, 21 / a) - Math.min(1.2, this.t * 0.35); C.aspect = a; C.fov = 30; C.position.set(0, 3.4, d); C.lookAt(0, 3.15, 0); C.updateProjectionMatrix(); this.R.render(this.S, C);
  }
  mount(box) { box.replaceChildren(this.canvas); if (!this.on) { this.on = true; this.last = performance.now(); requestAnimationFrame((t) => this.loop(t)); } }
  dispose() { this.on = false; this.canvas.remove(); for (const q of this.set) q.z.dispose?.(); for (const p of this.parts) p?.dispose?.(); this.R.dispose(); this.R.forceContextLoss(); }
}
