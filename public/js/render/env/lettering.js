// Hand-painted boards: one canvas holds every sign in the map, weathered to match its light.
import * as THREE from 'three';
export const SHOPS = ['SALOON', 'BANK', 'GENERAL STORE', 'SHERIFF', 'HOTEL', 'LIVERY', 'BARBER', 'UNDERTAKER', 'ASSAY OFFICE', 'GAZETTE', 'FEED & SEED', 'TELEGRAPH', 'GUNSMITH', 'DANCE HALL'];
let font; const load = () => (font ||= (async () => { const f = new FontFace('RyeSign', 'url(/vendor/@fontsource/rye/files/rye-latin-400-normal.woff2)'); await f.load(); document.fonts.add(f); })().catch(() => {}));
export class Letters {
  constructor(track, L) { this.L = L; this.rects = {}; this.list = []; const ids = [...new Set([...SHOPS, 'SHORT CUT', 'CATTLE XING', 'RAILROAD', 'MINE No. 9', 'BOOT HILL', 'RIDE HARD', 'SNAKE OIL', 'WANTED', 'DANGER', 'SAWMILL', 'NO TRESPASSING', ...(track.paths || []).slice(1).map((p) => (p.name || '').toUpperCase())].filter(Boolean))]; ids.forEach((s, i) => { this.rects[s] = [(i % 2) * 512 + 3, 260 + (i >> 1) * 42 + 2, 506, 38]; this.list.push(s); }); this.rects.banner = [0, 0, 1024, 128]; this.rects.track = [0, 130, 1024, 126]; this.name = track.def.name; }
  uv(id) { const [x, y, w, h] = this.rects[id] || this.rects['RIDE HARD']; return [x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024]; }
  texture() {
    const S = 2, cv = document.createElement('canvas'); cv.width = cv.height = 1024 * S; const g = cv.getContext('2d'), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; g.scale(S, S);
    const pal = [['#b9a78a', '#4d1c14'], ['#2c3a34', '#c9b88e'], ['#5b211a', '#cfb98c'], ['#8d7a5c', '#1f1712'], ['#3a2a1e', '#c7a767'], ['#a39781', '#26313a']];
    let seed = 5; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const draw = (fam) => { seed = 5; const text = (id, s, bg, fg, k = 0.68) => { const [x, y, w, h] = this.rects[id]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h);
        for (let i = 0; i < w * 0.5; i++) { g.globalAlpha = 0.05 + R() * 0.1; g.fillStyle = R() < 0.6 ? '#1a120c' : '#d8c8a8'; const l = 20 + R() * 120; g.fillRect(x + R() * w, y + R() * h, l, 0.4 + R() * 0.9); } g.globalAlpha = 0.5; g.fillStyle = '#120c08'; for (let i = 1; i < 3; i++) g.fillRect(x, y + (h * i) / 3, w, 0.8); g.globalAlpha = 1;
        g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = h * k; g.font = `${px}px ${fam}`; const m = g.measureText(s).width; if (m > w * 0.88) { px *= (w * 0.88) / m; g.font = `${px}px ${fam}`; } g.fillText(s, x + w / 2, y + h * 0.55); g.globalAlpha = 0.6; g.strokeStyle = fg; g.lineWidth = h * 0.03; g.strokeRect(x + h * 0.1, y + h * 0.1, w - h * 0.2, h * 0.8);
        g.globalAlpha = 1; for (let i = 0; i < w * 0.7; i++) { g.globalAlpha = 0.25 + R() * 0.5; g.fillStyle = bg; const a = 0.4 + R() * 2.2; g.fillRect(x + R() * w, y + R() * h, a * (1 + R() * 5), a * 0.6); } const v = g.createLinearGradient(0, y, 0, y + h); v.addColorStop(0, 'rgba(0,0,0,.28)'); v.addColorStop(0.35, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,6,2,.4)'); g.globalAlpha = 1; g.fillStyle = v; g.fillRect(x, y, w, h); g.restore(); };
      text('banner', 'DUST DEVIL DERBY', '#4a1812', '#d9c08c', 0.62); text('track', this.name.toUpperCase(), '#241912', '#c89f52', 0.6); this.list.forEach((s, i) => text(s, s, ...(s === 'SHORT CUT' ? ['#6b5238', '#e6cfa0'] : pal[i % pal.length]))); t.needsUpdate = true; };
    draw('Georgia, serif'); load().then(() => draw('RyeSign, Georgia, serif')); return t;
  }
}
