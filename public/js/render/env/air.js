// The air and the paint of every trail: one tight family of colours each, thick haze to lose the distance in, and clouds the size of mountains.
// ramp = that family, darkest to lightest: all the scenery is pulled towards it (pull = how hard). Riders, items and dangers keep their own loud colours, so they stand out.
// haze = [colour, colour towards the sun, metres until it bites, metres it takes to thicken, most it can hide]. mist = [height, thickness, how deep]. bank = [how much cumulus, how tall].
import * as THREE from 'three';
const A = (top, mid, horizon, haze, ramp, o = {}) => ({ sky: { top, mid, horizon }, haze, ramp, pull: 0.6, sat: 1.12, rich: 1.16, wear: 0.72, bank: [0.6, 0.3], mist: [0, 0, 30], shade: 0.3, ...o });
// tones = three more colours for the sky to travel through: warm round the sun, a band above the horizon, and a cooler one on the far side. They tint the clouds and the far haze as well.
const TONES = { rodeo: ['#ffcf86', '#e08a6c', '#8c6c90'], river: ['#ffe0b0', '#9ccabf', '#2b4796'], sundown: ['#ffb978', '#d98a72', '#364668'], deadman: ['#fff0c4', '#a6cfbe', '#506ca8'], ghost: ['#86b89a', '#3b6f78', '#1a2250'], wonders: ['#ffd690', '#a8cfa0', '#28588f'], dunes: ['#ffcf70', '#d9603a', '#4a1c3c'], mine: ['#e89a50', '#4a3040', '#141828'], falls: ['#fff2b4', '#9fd09a', '#2b5c8a'], storm: ['#f4cf98', '#7a948c', '#2c2c56'], peak: ['#ffc090', '#dc9cb4', '#364a96'], neon: ['#dcd886', '#5a9f7c', '#1c3450'], bahia: ['#ffd08c', '#f2ac96', '#28669a'], herd: ['#ffc488', '#dc9498', '#4c5698'], scrap: ['#fbe2a4', '#8cb8ac', '#344c86'], mirror: ['#ffc89c', '#e298b2', '#5058a2'], dragon: ['#f4a04c', '#ac5c4c', '#183052'] };
export const AIR = {
  rodeo: A('#a05440', '#dc9068', '#f8dca0', ['#e0a47c', '#ffe8b0', 70, 420, 0.94], ['#24150f', '#7a4527', '#c58c4a', '#f3dca6'], { pull: 0.44, rich: 1.06, cloud: ['#cc8460', '#f0d69c'], bank: [0.25, 0.2], amt: 0.3, light: ['#ffe9b8', 3.7], hemi: ['#f0d6a0', '#8a5a34', 2], mist: [2, 0.3, 26], dust: ['#e8c88e', '#a5703c'] }),
  river: A('#174a86', '#5b93c4', '#d3e0de', ['#a4c0cf', '#fff0d0', 120, 620, 0.9], ['#18211d', '#58573a', '#b48c4c', '#f0e0b4'], { pull: 0.54, cloud: ['#a9b9c8', '#ffffff'], bank: [0.95, 0.62], amt: 0.12, light: ['#fff0d0', 4], hemi: ['#b8d2e8', '#8a7040', 1.9], wear: 0.6, dust: ['#e4cf9c', '#96743f'] }),
  sundown: A('#33474f', '#7c8c89', '#ecd2a2', ['#c8ab80', '#ffe2ac', 90, 560, 0.92], ['#261713', '#7c4229', '#c98d52', '#f0d6a2'], { cloud: ['#8d8276', '#f6dcb0'], bank: [0.8, 0.42], amt: 0.2, light: ['#ffdfa8', 3.8], hemi: ['#b8c2bc', '#9a6a40', 2], dust: ['#dcb27a', '#8e5c36'] }),
  deadman: A('#4f7a9f', '#95b4c6', '#e2e8df', ['#b4c9d2', '#fff6dc', 100, 540, 0.93], ['#222b28', '#66693f', '#b9a86c', '#f3ecd6'], { cloud: ['#a8bcc8', '#f8faf4'], bank: [0.5, 0.34], amt: 0.42, light: ['#fff4dc', 3.9], hemi: ['#c4d8e2', '#8f8454', 1.9], dust: ['#e6dab0', '#a08c58'] }),
  ghost: A('#050c0f', '#15302f', '#4f776a', ['#2b4a47', '#8fb8a4', 45, 330, 0.92], ['#060b0e', '#1f3238', '#4f686b', '#adc2b2'], { pull: 0.68, rich: 1.24, sat: 1, cloud: ['#122624', '#3f6258'], bank: [0.7, 0.4], amt: 0.4, light: ['#c0e0d2', 2.6], hemi: ['#5f8a86', '#26383a', 1.8], mist: [1, 0.75, 14], dust: ['#7f9890', '#46605c'] }),
  wonders: A('#1f6670', '#84b0a4', '#f4e2ae', ['#cdc79c', '#fff2c0', 120, 640, 0.9], ['#281c15', '#8a5a33', '#d0a162', '#f9e9bc'], { cloud: ['#a5b3a0', '#fff6da'], bank: [0.75, 0.5], amt: 0.15, light: ['#fff0c8', 3.9], hemi: ['#c4dccc', '#9a7444', 1.9], dust: ['#ecd49c', '#a57c48'] }),
  dunes: A('#2c1517', '#96452a', '#f4b45e', ['#c4753f', '#ffd68c', 80, 480, 0.92], ['#1a0c10', '#682a21', '#c46a30', '#f7cc82'], { cloud: ['#7a3624', '#e8944a'], bank: [0.45, 0.3], amt: 0.3, light: ['#ffd89a', 3.8], hemi: ['#d89a6c', '#5a2824', 2], mist: [1, 0.35, 18], dust: ['#eab070', '#90502c'] }),
  mine: A('#0b0c10', '#1a1a20', '#2c2728', ['#3b3230', '#e89a50', 40, 300, 0.85], ['#0a0b10', '#302f38', '#745f50', '#e2b87c'], { pull: 0.6, bank: [0, 0], amt: 0, light: ['#ffd9a8', 3], hemi: ['#9a98b0', '#d8703a', 4.4], shade: 0, dust: ['#a08c7c', '#584a42'] }),
  falls: A('#2b6a80', '#7cb8b4', '#eaefcb', ['#a3bfaa', '#fbffd6', 80, 470, 0.92], ['#0c1812', '#2f4d2b', '#758a45', '#e2e2b0'], { pull: 0.42, rich: 1.4, cloud: ['#8aa89c', '#f6fae0'], bank: [0.85, 0.5], amt: 0.2, light: ['#fdf6cc', 3.8], hemi: ['#d2d6c4', '#56683c', 2.1], mist: [2, 0.55, 26], dust: ['#d2cc9c', '#7a7044'] }),
  storm: A('#1c2532', '#51667a', '#c0c8c0', ['#7f919d', '#f0e6c4', 70, 430, 0.93], ['#0f141b', '#344250', '#77857a', '#d9d7c0'], { sat: 1.02, cloud: ['#2c3846', '#8b9aa4'], bank: [0.95, 0.75], amt: 0.62, light: ['#f0e8d4', 3.4], hemi: ['#9fb2c0', '#465058', 2.1], mist: [6, 0.5, 30], dust: ['#b4b6ac', '#5e686a'] }),
  peak: A('#223d66', '#7793b6', '#f6cfae', ['#aeb7c8', '#ffe0bc', 130, 700, 0.9], ['#141926', '#454e68', '#99938c', '#f9eeda'], { pull: 0.54, cloud: ['#8c98b4', '#ffeedd'], bank: [0.8, 0.45], amt: 0.15, light: ['#ffe8cc', 4.1], hemi: ['#b8c8e4', '#6c6874', 2.1], dust: ['#e6d8c8', '#827c80'] }),
  neon: A('#1b2922', '#45604c', '#93a985', ['#526a55', '#c4d69a', 35, 260, 0.94], ['#0b120e', '#2c3d31', '#66786a', '#c4cc9e'], { pull: 0.68, rich: 1.3, sat: 1.02, wear: 1, cloud: ['#24362b', '#637a62'], bank: [0.6, 0.55], amt: 0.55, light: ['#e6ecc4', 3.7], hemi: ['#a4c0a2', '#44543f', 3.1], mist: [0, 0.7, 20], glow: 0.55, dust: ['#8c9a80', '#465244'] }),
  bahia: A('#23626f', '#7fb0ad', '#f8e6ba', ['#bccbb8', '#fff2ce', 110, 560, 0.92], ['#17262a', '#7c5640', '#cdaf84', '#faf2da'], { pull: 0.55, wear: 0.95, cloud: ['#94b0ac', '#fffaea'], bank: [0.9, 0.46], amt: 0.12, light: ['#fff0cc', 3.9], hemi: ['#bcdcd8', '#8a7254', 2], dust: ['#ecdcb4', '#a5855c'] }),
  herd: A('#4c5f78', '#ab9fa2', '#fae0ba', ['#ceb6a4', '#fff0cc', 170, 820, 0.88], ['#1c141d', '#6b4a55', '#b8907a', '#f8e8ca'], { cloud: ['#a08c94', '#fdeed4'], bank: [0.9, 0.5], amt: 0.14, light: ['#ffe8c8', 3.6], hemi: ['#d0ccd0', '#7a5a5c', 2], dust: ['#e6cdb2', '#94705f'] }),
  scrap: A('#3b586e', '#88a1ae', '#e4e6d6', ['#8fa3aa', '#fbf4d8', 60, 390, 0.93], ['#0e1311', '#473d30', '#93795a', '#ddd1b2'], { wear: 1, cloud: ['#74899a', '#f0f2ea'], bank: [0.85, 0.5], amt: 0.4, light: ['#fff2d4', 3.6], hemi: ['#b0c6d0', '#5c5444', 2.1], mist: [1, 0.7, 22], dust: ['#cbbf9f', '#7a6a50'] }),
  mirror: A('#4a5f7e', '#b0afb8', '#fadcc6', ['#d0bdb8', '#fff0dc', 120, 600, 0.92], ['#1c1823', '#67545f', '#bb9a92', '#fbf0e2'], { cloud: ['#a59cab', '#fff2e6'], bank: [0.9, 0.46], amt: 0.16, light: ['#ffeedd', 3.7], hemi: ['#ccd0dc', '#84707a', 2.1], dust: ['#eedcd0', '#a58b88'] }),
  dragon: A('#0f181d', '#36474a', '#d09250', ['#6d6552', '#ffbe78', 45, 330, 0.92], ['#12100d', '#47372a', '#8f7549', '#e6cf98'], { pull: 0.55, wear: 0.95, cloud: ['#2e3634', '#a87e50'], bank: [0.7, 0.5], amt: 0.45, light: ['#ffdcaa', 3.3], hemi: ['#a0b0aa', '#66492f', 2.9], mist: [2, 0.55, 24], glow: 0.3, dust: ['#bca87c', '#6a583c'] }),
};
TONES.fair = ['#ffb47e', '#f58ac6', '#58d6c4'];
AIR.fair = A('#4f4ccf', '#c884e6', '#ffb888', ['#d49ae6', '#ffcf9e', 190, 900, 0.72], ['#2c1c50', '#7e5cae', '#e09cc0', '#fff0e2'], { pull: 0.1, sat: 1.2, rich: 1.12, wear: 0.3, cloud: ['#b48af0', '#ffe6d8'], bank: [0.75, 0.5], amt: 0.16, light: ['#ffe6c8', 3.9], hemi: ['#d2c4ff', '#b8f0cc', 2.3], shade: 0.16, glow: 0.06, dust: ['#f6dcec', '#c4a2de'] });
// rich = how much stronger than written the sky, haze and ramp come out. One number, so a trail can be warmed up or calmed down without repainting it.
const hsl = {}, deep = (h, k) => { const c = new THREE.Color(h); c.getHSL(hsl); return '#' + c.setHSL(hsl.h, Math.min(1, hsl.s * k), hsl.l).getHexString(); };
TONES.motel = ['#ffe0c8', '#e08ab0', '#3a2a68'];
AIR.motel = A('#101f48', '#2f6a88', '#f0a0bc', ['#a8749c', '#ffc8d8', 70, 420, 0.86], ['#1a1438', '#71387a', '#dc7ca2', '#ffe0dc'], { pull: 0.38, sat: 1.2, wear: 0.4, cloud: ['#33457a', '#e79ab4'], bank: [0.6, 0.34], amt: 0.2, light: ['#ffe0ea', 2.9], hemi: ['#9ad0d8', '#8a4a70', 2.6], mist: [2, 0.5, 26], glow: 0.35, dust: ['#f0b8c8', '#a8688a'] });
for (const k in AIR) { const a = AIR[k], f = (h) => deep(h, a.rich); a.tones = TONES[k].map(f); a.ramp = a.ramp.map(f); if (a.cloud) a.cloud = a.cloud.map(f); for (const q in a.sky) a.sky[q] = f(a.sky[q]); const [c, w, near, len, most] = a.haze; a.haze = [f(c), f(w), near * 1.12, len * 1.08, most - 0.03]; }
// A trail's colours with its air put on top.
export function airy(th, id) {
  const a = AIR[id]; if (!a) return th; const [hz, , near, len] = a.haze;
  return { ...th, ...a.sky, cloud: a.cloud?.[0] || th.cloud, cloudLit: a.cloud?.[1] || th.cloudLit, cloudAmt: a.amt ?? 0.3, sunColor: a.haze[1], fog: [hz, near * 1.6, near + len * 3.4], light: a.light, hemi: a.hemi, dust: a.dust[0], dust2: a.dust[1], sunSize: Math.min(th.sunSize, 0.055), sun2: undefined, air: a };
}
// Pulls one colour (straight light, not screen, values) into the family. Brightness stays, so shapes still read.
const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
export function washer(a) {
  const R = a.ramp.map((h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b, Math.sqrt(lum(c.r, c.g, c.b))]; });
  return (r, g, b, k, out, o) => {
    const l = Math.max(0.009, lum(r, g, b)), q = Math.sqrt(l); let i = 0; while (i < 2 && q > R[i + 1][3]) i++; const f = Math.min(1, Math.max(0, (q - R[i][3]) / (R[i + 1][3] - R[i][3]))), x = R[i][0] + (R[i + 1][0] - R[i][0]) * f, y = R[i][1] + (R[i + 1][1] - R[i][1]) * f, z = R[i][2] + (R[i + 1][2] - R[i][2]) * f, m = l / (lum(x, y, z) || 1e-4), n = Math.min(1.6, Math.max(0.5, m));
    out[o] = r + (x * n - r) * k; out[o + 1] = g + (y * n - g) * k; out[o + 2] = b + (z * n - b) * k;
  };
}
// Every painted piece of scenery at once. Things that glow keep more of their own colour. washing() stops for breath every so often; washAll does it in one go.
export function washAll(group, a) { for (const _ of washing(group, a)); }
export function* washing(group, a) {
  const w = washer(a), t = [0, 0, 0], seen = new Set(), all = [];
  let n = 0; const paint = (c, k) => { w(c.r, c.g, c.b, k, t, 0); c.setRGB(t[0], t[1], t[2]); };
  group.traverse((o) => all.push(o));
  for (const o of all) {
    if (!o.isMesh || /^(crowd|sky|pads|pools|signs)/.test(o.name)) continue; if (/^(rays|aurora)/.test(o.name)) for (const u of Object.values(o.material.uniforms || {})) if (u.value?.isColor) paint(u.value, 0.6);
    const moon = o.name === 'moons', G = o.geometry.attributes, k = moon ? 0.6 : /^glow/.test(o.name) || o.material?.isMeshBasicMaterial && o.name !== 'ranges' ? a.glow ?? 0.3 : a.pull;
    for (const at of [G.color, o.instanceColor, ...(moon ? [G.ca, G.cb, G.hc] : [])]) { if (!at || seen.has(at) || at.itemSize < 3) continue; seen.add(at); const p = at.array, s = at.isInterleavedBufferAttribute ? 0 : at.itemSize, M = p instanceof Uint16Array ? 65535 : p instanceof Uint8Array ? 255 : 1; if (!s) continue; let R = NaN, G2, B, r2, g2, b2; for (let i = 0; i < p.length; i += s) { const r = p[i], g = p[i + 1], b = p[i + 2]; if (r !== R || g !== G2 || b !== B) { R = r; G2 = g; B = b; w(r / M, g / M, b / M, k, t, 0); if (M === 1) { r2 = t[0]; g2 = t[1]; b2 = t[2]; } else { r2 = Math.min(M, Math.max(0, t[0] * M)); g2 = Math.min(M, Math.max(0, t[1] * M)); b2 = Math.min(M, Math.max(0, t[2] * M)); } } p[i] = r2; p[i + 1] = g2; p[i + 2] = b2; } /* corners next to each other mostly share a colour: work it out once */ at.needsUpdate = true; if ((n += p.length / s) > 60000) { n = 0; yield; } }
  }
}
// What the final picture pass needs to know (see Lens in fx.js).
export const lensAir = (a, dir) => ({ hz: new THREE.Color(a.haze[0]), hs: new THREE.Color(a.haze[1]), ho: new THREE.Color(a.haze[0]).lerp(new THREE.Color(a.tones[2]), 0.42), hb: new THREE.Color(a.haze[0]).lerp(new THREE.Color(a.tones[1]), 0.45), hd: new THREE.Vector3(a.haze[2], a.haze[3], a.haze[4]), ms: new THREE.Vector3(...a.mist), sd: dir.clone(), sat: a.sat, shade: a.shade, tint: new THREE.Color(a.ramp[1]) });
