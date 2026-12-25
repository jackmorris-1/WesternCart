// One canvas holds every bit of lettering in the world, so all signs draw in a single call.
import * as THREE from 'three';
const W = 1024, H = 1024;
const SMALL = ['SALOON', 'BANK', 'GENERAL STORE', 'SHERIFF', 'HOTEL', 'LIVERY', 'BARBER', 'UNDERTAKER', 'ASSAY OFFICE', 'GAZETTE', 'FEED & SEED', 'TELEGRAPH', 'GUNSMITH', 'DANCE HALL', 'SHORT CUT?', 'CATTLE XING', 'RAILROAD', 'CROSSING', 'MINE NO. 9', 'BOOT HILL', 'YEEHAW!', 'RIDE HARD', 'SNAKE OIL', 'HAY  5 CENTS'];
export const rects = {};
SMALL.forEach((s, i) => { const x = (i % 2) * 512, y = 256 + Math.floor(i / 2) * 64; rects[s] = [x + 2, y + 2, 508, 60]; });
rects.banner = [0, 0, 1024, 128]; rects.track = [0, 128, 1024, 128];
export const uvOf = (id) => { const [x, y, w, h] = rects[id]; return [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H]; };
let font; const loadFont = () => (font ||= (async () => { const f = new FontFace('RyeSign', 'url(/vendor/@fontsource/rye/files/rye-latin-400-normal.woff2)'); await f.load(); document.fonts.add(f); })().catch(() => {}));
export function signTexture(track, th) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const pal = [['#f6e2b8', '#7c1f16'], ['#24493f', '#ffe9b8'], ['#8e2419', '#ffe2a6'], ['#2b4a72', '#fff0cf'], ['#e9b13c', '#3a1c0c'], ['#4a2b1a', '#ffd98c']];
  const draw = (fam) => {
    const text = (id, s, bg, fg) => { const [x, y, w, h] = rects[id]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h); g.globalAlpha = 0.09; g.fillStyle = '#000'; for (let i = 0; i < 9; i++) g.fillRect(x, y + (h / 9) * i + ((i * 37) % 5), w, 1.5); g.globalAlpha = 1; g.strokeStyle = fg; g.lineWidth = h * 0.045; g.strokeRect(x + h * 0.08, y + h * 0.08, w - h * 0.16, h * 0.84); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = h * 0.7; g.font = `${px}px ${fam}`; const m = g.measureText(s).width; if (m > w - h * 0.7) { px *= (w - h * 0.7) / m; g.font = `${px}px ${fam}`; } g.fillText(s, x + w / 2, y + h * 0.55); g.restore(); };
    text('banner', 'DUST DEVIL DERBY', th.accent, '#fff4d8'); text('track', track.def.name.toUpperCase(), '#2a1710', '#ffcf6b');
    SMALL.forEach((s, i) => text(s, s, ...(s === 'SHORT CUT?' ? ['#3b2416', '#ffd04a'] : ['RAILROAD', 'CROSSING', 'CATTLE XING'].includes(s) ? ['#fbf3df', '#1c1512'] : pal[i % pal.length])));
    t.needsUpdate = true;
  };
  draw('Georgia, serif'); loadFont().then(() => draw('RyeSign, Georgia, serif')); return t;
}
