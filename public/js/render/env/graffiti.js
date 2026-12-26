// Street art for flat walls, and the mountain's own pieces. Same alphabet (glyphs.js) and same weathered paint (tags.js) as every other trail. One canvas, so every mural in a world is one draw call.
//   const G = graffiti(['goat', 'nobrakes']); G.quad('goat', bl, br, tr, tl); G.strip('nobrakes', (u, v) => [x, y, z], 12, 2); scene.add(G.build());
// u runs left to right as you look at the wall, v runs bottom to top. To add a piece: one entry in ART, [width, height, draw(g, w, h, r)].
import * as THREE from 'three';
import { rng } from '../../shared/track.js';
import { lay, run, drip as runDown } from './glyphs.js';
import { paintMat } from './tags.js';

const INK = '#140b1e', BONE = '#fff3d8', HOT = '#ff3d6e', TANG = '#ff8a1f', SUN = '#ffd72e', MINT = '#2ef2c0', SKY = '#39b6ff', VIO = '#8a4dff', BLOOD = '#d81e2c';
const path = (g, pts, close) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); if (close) g.closePath(); };
const shape = (g, pts, fill, w = 0, line = INK) => { path(g, pts, true); if (w) { g.lineWidth = w * 2; g.strokeStyle = line; g.stroke(); } g.fillStyle = fill; g.fill(); };
const disc = (g, x, y, r, fill, w = 0, sy = 1, line = INK) => { g.beginPath(); g.ellipse(x, y, r, r * sy, 0, 0, 7); if (w) { g.lineWidth = w * 2; g.strokeStyle = line; g.stroke(); } g.fillStyle = fill; g.fill(); };
// A line of fat throw-up letters: halo, ink, a two-colour fill, a wet highlight, and paint running down off it.
function throwup(g, text, x, y, w, h, [c1, c2], r, { halo = BONE, fat = 2.3 } = {}) {
  const L = lay(text, x + w * 0.02, y, w * 0.96, h, r, { gap: 2.7, bounce: 0.7, tilt: 0.09, tall: 2 }), k = L.k, st = L.st; g.save(); g.lineCap = g.lineJoin = 'round';
  if (halo) { g.strokeStyle = halo; run(g, L, fat + 2.3); } g.strokeStyle = INK; for (let e = 4; e >= 0; e--) run(g, L, fat + 1.2, e * k * 0.18, e * k * 0.2);
  const G = g.createLinearGradient(0, 0, 0, 10); G.addColorStop(0.46, c1); G.addColorStop(0.54, c2); g.strokeStyle = G; run(g, L, fat);
  g.strokeStyle = '#ffffff'; g.setLineDash([2.6, 1, 0.5, 40]); run(g, L, 0.34, -k * 0.5, -k * 0.5); g.restore();
  for (const l of L) if (r() < 0.6) { const q = l.m.transformPoint(new DOMPoint(l.wd * (0.15 + r() * 0.7), 10)); runDown(g, q.x, q.y, k * 10 * st * (0.12 + r() * 0.26), k * 0.5, c2); }
}
const splat = (g, x, y, R, c, r, n = 26) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = R * r() ** 0.6, s = R * 0.09 * (1 - d / R / 1.2) * (0.4 + r()); g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.max(1, s), 0, 7); g.fill(); } };
const cloud = (g, x, y, w, h, c, r) => { for (let i = 0; i < 26; i++) { const a = r() * 6.28, q = r() ** 0.5; g.globalAlpha = 0.85; disc(g, x + Math.cos(a) * w * q * 0.42, y + Math.sin(a) * h * q * 0.36, h * (0.13 + r() * 0.13), c); } g.globalAlpha = 1; };
const dots = (g, x, y, w, h, c, s) => { g.fillStyle = c; for (let j = 0; j * s < h; j++) for (let i = 0; i * s < w; i++) { const k = 1 - j * s / h; g.beginPath(); g.arc(x + (i + (j % 2) / 2) * s, y + j * s, s * 0.42 * k, 0, 7); g.fill(); } };
function skull(g, x, y, s, r, hat = true) { // a cheerful one, with a proper moustache
  g.lineJoin = g.lineCap = 'round'; const P = (a) => a.map(([u, v]) => [x + u * s, y + v * s]); shape(g, P([[-0.62, -0.35], [-0.42, -0.72], [0, -0.86], [0.42, -0.72], [0.62, -0.35], [0.6, 0.1], [0.38, 0.3], [0.34, 0.72], [-0.34, 0.72], [-0.38, 0.3], [-0.6, 0.1]]), BONE, s * 0.07);
  for (const e of [-1, 1]) { disc(g, x + e * 0.28 * s, y - 0.12 * s, s * 0.19, INK); for (let i = 0; i < 8; i++) { const a = i * 0.785; disc(g, x + e * 0.28 * s + Math.cos(a) * s * 0.22, y - 0.12 * s + Math.sin(a) * s * 0.22, s * 0.05, [HOT, SUN][i % 2]); } disc(g, x + e * 0.28 * s, y - 0.12 * s, s * 0.06, MINT); }
  shape(g, P([[0, 0.02], [0.08, 0.18], [-0.08, 0.18]]), INK); g.strokeStyle = INK; g.lineWidth = s * 0.03; for (let i = -2; i < 3; i++) { path(g, P([[i * 0.12, 0.46], [i * 0.12, 0.7]])); g.stroke(); }
  for (const e of [-1, 1]) shape(g, P([[0, 0.22], [e * 0.3, 0.2], [e * 0.62, 0.34], [e * 0.86, 0.12], [e * 0.8, 0.4], [e * 0.5, 0.52], [e * 0.2, 0.42], [0, 0.34]]), '#3a1a10', s * 0.025);
  if (hat) { shape(g, P([[-1.3, -0.62], [-0.9, -0.5], [0, -0.44], [0.9, -0.5], [1.3, -0.62], [1.1, -0.36], [0, -0.26], [-1.1, -0.36]]), BLOOD, s * 0.06); shape(g, P([[-0.5, -0.5], [-0.32, -1.3], [0, -1.42], [0.32, -1.3], [0.5, -0.5]]), BLOOD, s * 0.06); shape(g, P([[-0.5, -0.5], [-0.46, -0.68], [0.46, -0.68], [0.5, -0.5]]), SUN); for (let i = -4; i < 5; i++) disc(g, x + i * 0.26 * s, y + (-0.36 - Math.abs(i) * 0.03) * s, s * 0.05, SUN); }
}
function goat(g, x, y, s) { // sunglasses, crown, no regrets
  g.lineJoin = g.lineCap = 'round'; const P = (a) => a.map(([u, v]) => [x + u * s, y + v * s]); for (const e of [-1, 1]) { g.strokeStyle = INK; g.lineWidth = s * 0.34; const h = P([[e * 0.24, -0.62], [e * 0.5, -1.05], [e * 0.95, -1.1], [e * 1.16, -0.72], [e * 1, -0.42]]); path(g, h); g.stroke(); g.strokeStyle = TANG; g.lineWidth = s * 0.22; path(g, h); g.stroke(); shape(g, P([[e * 0.4, -0.42], [e * 1.02, -0.2], [e * 0.82, 0.02], [e * 0.4, -0.12]]), BONE, s * 0.05); }
  shape(g, P([[-0.46, -0.6], [0, -0.74], [0.46, -0.6], [0.48, -0.1], [0.3, 0.55], [0.2, 0.8], [-0.2, 0.8], [-0.3, 0.55], [-0.48, -0.1]]), BONE, s * 0.06); shape(g, P([[-0.18, 0.78], [0.18, 0.78], [0.08, 1.3], [0, 1.42], [-0.08, 1.3]]), '#cfe0ff', s * 0.05);
  shape(g, P([[-0.62, -0.34], [0.62, -0.34], [0.56, 0.02], [0.14, 0.04], [0.04, -0.18], [-0.04, -0.18], [-0.14, 0.04], [-0.56, 0.02]]), INK, s * 0.03); g.strokeStyle = MINT; g.lineWidth = s * 0.05; for (const e of [-0.44, 0.2]) { path(g, P([[e, -0.06], [e + 0.18, -0.26]])); g.stroke(); }
  for (const e of [-1, 1]) disc(g, x + e * 0.09 * s, y + 0.58 * s, s * 0.04, INK); g.strokeStyle = INK; g.lineWidth = s * 0.04; path(g, P([[-0.14, 0.7], [0.02, 0.73], [0.17, 0.64]])); g.stroke();
  shape(g, P([[-0.46, -0.78], [-0.54, -1.36], [-0.24, -1.08], [0, -1.48], [0.24, -1.08], [0.54, -1.36], [0.46, -0.78]]), SUN, s * 0.06); disc(g, x, y - 0.96 * s, s * 0.07, HOT);
}
function wolf(g, x, y, s) { const P = (a) => a.map(([u, v]) => [x + u * s, y + v * s]); shape(g, P([[-0.9, 1], [-0.7, 0.2], [-0.3, -0.2], [-0.32, -0.62], [-0.08, -0.4], [0.5, -1.16], [0.62, -1.06], [0.44, -0.6], [0.66, -0.76], [0.7, -0.64], [0.38, -0.2], [0.34, 0.2], [0.6, 1]]), SKY, s * 0.07); shape(g, P([[-0.5, 1], [-0.2, 0.2], [0.2, -0.1], [0.24, 0.3], [0.3, 1]]), BONE); disc(g, x + 0.12 * s, y - 0.5 * s, s * 0.05, INK); }
const moonface = (g, x, y, R, c, mood) => { disc(g, x, y, R, c, R * 0.09); g.globalAlpha = 0.25; disc(g, x + R * 0.4, y + R * 0.45, R * 0.24, INK); disc(g, x - R * 0.55, y - R * 0.3, R * 0.16, INK); g.globalAlpha = 1; g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = R * 0.1; for (const e of [-1, 1]) { path(g, [[x + e * R * 0.5, y - R * 0.12], [x + e * R * 0.2, y - R * (mood ? 0.2 : 0.02)]]); g.stroke(); } g.beginPath(); if (mood) g.arc(x, y + R * 0.42, R * 0.18, 0, 7); else g.arc(x, y + R * 0.1, R * 0.4, 0.4, 2.7); g.stroke(); };
const bolt = (g, x, y, s, c) => shape(g, [[0.2, -1], [-0.5, 0.15], [-0.05, 0.1], [-0.3, 1], [0.5, -0.25], [0.05, -0.2], [0.45, -1]].map(([u, v]) => [x + u * s, y + v * s]), c, s * 0.09);

export const ART = {
  goat: [1024, 512, (g, w, h, r) => { cloud(g, w * 0.5, h * 0.5, w, h, VIO, r); dots(g, 40, 60, w - 80, h * 0.8, HOT, 26); goat(g, w * 0.2, h * 0.52, h * 0.27); throwup(g, 'THE GOAT', w * 0.37, h * 0.16, w * 0.6, h * 0.28, [SUN, TANG], r); throwup(g, 'WAS HERE', w * 0.4, h * 0.6, w * 0.54, h * 0.2, [MINT, SKY], r); }],
  wins: [1024, 512, (g, w, h, r) => { cloud(g, w * 0.5, h * 0.52, w * 1.05, h, '#1b2a8a', r); dots(g, 60, 40, w - 120, h * 0.9, SKY, 24); skull(g, w * 0.5, h * 0.62, h * 0.31, r); throwup(g, 'MOUNTAIN', w * 0.04, h * 0.12, w * 0.4, h * 0.18, [HOT, BLOOD], r); throwup(g, '7', w * 0.68, h * 0.1, w * 0.1, h * 0.24, [SUN, TANG], r); throwup(g, 'YOU 0', w * 0.72, h * 0.5, w * 0.24, h * 0.2, [MINT, SKY], r); }],
  howl: [1024, 512, (g, w, h, r) => { cloud(g, w * 0.5, h * 0.5, w, h, '#24104e', r); wolf(g, w * 0.14, h * 0.62, h * 0.36); moonface(g, w * 0.4, h * 0.25, h * 0.19, SUN, 0); moonface(g, w * 0.62, h * 0.2, h * 0.13, MINT, 1); moonface(g, w * 0.82, h * 0.28, h * 0.17, HOT, 0); throwup(g, 'HOWL AT ALL 3', w * 0.27, h * 0.62, w * 0.7, h * 0.2, [BONE, SKY], r, { halo: HOT }); }],
  widow: [1024, 512, (g, w, h, r) => { cloud(g, w * 0.5, h * 0.5, w, h, BLOOD, r); dots(g, 40, 30, w - 80, h, TANG, 28); for (let i = 0; i < 9; i++) { const a = -2.9 + i * 0.33; shape(g, [[w * 0.2, h * 0.5], [w * 0.2 + Math.cos(a) * h * 0.46, h * 0.5 + Math.sin(a) * h * 0.46], [w * 0.2 + Math.cos(a + 0.25) * h * 0.46, h * 0.5 + Math.sin(a + 0.25) * h * 0.46]], INK); } skull(g, w * 0.2, h * 0.56, h * 0.3, r, false); for (let i = 0; i < 5; i++) { const x = w * 0.2 + (i - 2) * h * 0.13, y = h * (0.3 + Math.abs(i - 2) * 0.03); for (let q = 0; q < 5; q++) disc(g, x + Math.cos(q * 1.26) * 13, y + Math.sin(q * 1.26) * 13, 12, [HOT, SUN][i % 2]); disc(g, x, y, 8, BONE); } throwup(g, 'LA VIUDA', w * 0.39, h * 0.16, w * 0.57, h * 0.27, [BONE, HOT], r, { halo: INK }); throwup(g, 'TE ESPERA', w * 0.41, h * 0.6, w * 0.54, h * 0.2, [SUN, TANG], r); }],
  hooves: [1024, 512, (g, w, h, r) => { cloud(g, w * 0.5, h * 0.5, w, h, '#0e6a78', r); g.lineCap = 'round'; for (const [c, l] of [[INK, 74], [SUN, 50]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.arc(w * 0.17, h * 0.44, h * 0.24, 2.4, 7.1); g.stroke(); } for (let i = 0; i < 7; i++) { const a = 2.6 + i * 0.7; disc(g, w * 0.17 + Math.cos(a) * h * 0.24, h * 0.44 + Math.sin(a) * h * 0.24, 9, INK); } throwup(g, 'COLD HOOVES', w * 0.34, h * 0.17, w * 0.63, h * 0.24, [SKY, VIO], r); throwup(g, 'HOT HEADS', w * 0.38, h * 0.58, w * 0.55, h * 0.24, [SUN, HOT], r); }],
  hold: [1024, 512, (g, w, h, r) => { splat(g, w * 0.5, h * 0.5, w * 0.46, HOT, r, 60); throwup(g, 'HOLD YOUR', w * 0.08, h * 0.08, w * 0.74, h * 0.32, [MINT, SKY], r); throwup(g, 'HORSES', w * 0.2, h * 0.52, w * 0.76, h * 0.34, [HOT, TANG], r); bolt(g, w * 0.1, h * 0.72, h * 0.2, SUN); }],
  nobrakes: [1024, 256, (g, w, h, r) => { splat(g, w * 0.5, h * 0.5, w * 0.44, MINT, r, 40); throwup(g, 'NO BRAKES', w * 0.05, h * 0.2, w * 0.9, h * 0.52, [HOT, TANG], r); }],
  sendit: [512, 256, (g, w, h, r) => { splat(g, w * 0.5, h * 0.5, w * 0.44, VIO, r); throwup(g, 'SEND IT', w * 0.06, h * 0.22, w * 0.88, h * 0.48, [SUN, TANG], r); }],
  yeehaw: [512, 256, (g, w, h, r) => { splat(g, w * 0.5, h * 0.5, w * 0.44, SKY, r); throwup(g, 'YEEHAW!', w * 0.05, h * 0.22, w * 0.9, h * 0.46, [HOT, VIO], r); }],
  regret: [512, 256, (g, w, h, r) => { throwup(g, '^ REGRETS ^', w * 0.04, h * 0.28, w * 0.92, h * 0.38, [BONE, SKY], r, { halo: BLOOD }); }],
  toolate: [512, 256, (g, w, h, r) => { throwup(g, 'BRAKE NOW', w * 0.05, h * 0.1, w * 0.9, h * 0.28, [SUN, TANG], r); throwup(g, 'TOO LATE', w * 0.12, h * 0.56, w * 0.8, h * 0.26, [HOT, BLOOD], r); }],
  hat: [512, 256, (g, w, h, r) => { throwup(g, 'R.I.P.', w * 0.04, h * 0.1, w * 0.42, h * 0.3, [BONE, SKY], r); throwup(g, 'MY HAT', w * 0.05, h * 0.56, w * 0.5, h * 0.26, [MINT, SKY], r); const X = w * 0.76, Y = h * 0.44; shape(g, [[X - 76, Y + 24], [X + 76, Y + 24], [X + 50, Y + 42], [X - 50, Y + 42]], TANG, 7); shape(g, [[X - 36, Y + 26], [X - 28, Y - 44], [X, Y - 32], [X + 28, Y - 44], [X + 36, Y + 26]], TANG, 7); }],
  bolt: [256, 256, (g, w, h, r) => { splat(g, w / 2, h / 2, w * 0.46, HOT, r); bolt(g, w / 2, h / 2, h * 0.4, SUN); }],
  skull: [256, 256, (g, w, h, r) => { splat(g, w / 2, h / 2, w * 0.48, MINT, r); skull(g, w / 2, h * 0.62, h * 0.3, r); }],
  moon: [256, 256, (g, w, h, r) => { splat(g, w / 2, h / 2, w * 0.48, VIO, r); moonface(g, w / 2, h / 2, h * 0.34, SUN, 1); }],
  crown: [256, 256, (g, w, h) => { shape(g, [[0.12, 0.8], [0.06, 0.28], [0.32, 0.54], [0.5, 0.14], [0.68, 0.54], [0.94, 0.28], [0.88, 0.8]].map(([a, b]) => [a * w, b * h]), SUN, 9); disc(g, w / 2, h * 0.64, 13, HOT); }],
};

export function graffiti(ids = Object.keys(ART), { seed = 5, scale = 1 } = {}) {
  const P = [], N = [], U = [], I = [], at = {}, W = 2048; let x = 0, y = 0, row = 0; // shelf-pack, tallest first
  for (const id of [...ids].sort((a, b) => ART[b][1] - ART[a][1] || ART[b][0] - ART[a][0])) { const [w, h] = ART[id]; if (x + w > W) { x = 0; y += row; row = 0; } at[id] = [x, y, w, h]; x += w; row = Math.max(row, h); } const H = 2 ** Math.ceil(Math.log2(y + row));
  const api = {
    // Paint a piece on to any surface: fn(u, v) gives the spot on the wall.
    strip(id, fn, nu = 8, nv = 1) { const [ax, ay, aw, ah] = at[id], b = P.length / 3, m = 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(...fn(i / nu, j / nv)); U.push((ax + m + (aw - 2 * m) * (i / nu)) / W, 1 - (ay + ah - m - (ah - 2 * m) * (j / nv)) / H); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = b + i * (nv + 1) + j; I.push(a, a + nv + 1, a + nv + 2, a, a + nv + 2, a + 1); } return api; },
    quad(id, bl, br, tr, tl) { const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t); return api.strip(id, (u, v) => mix(mix(bl, br, u), mix(tl, tr, u), v), 2, 1); },
    ratio: (id) => ART[id][0] / ART[id][1],
    build() {
      const cv = document.createElement('canvas'); cv.width = W * scale; cv.height = H * scale; const g = cv.getContext('2d'), r = rng(seed); g.scale(scale, scale);
      for (const id in at) { const [ax, ay, aw, ah] = at[id]; g.save(); g.beginPath(); g.rect(ax, ay, aw, ah); g.clip(); g.translate(ax, ay); ART[id][2](g, aw, ah, r); g.restore(); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals();
      const m = paintMat(cv, 0.22), me = new THREE.Mesh(geo, m); me.name = 'graffiti'; me.receiveShadow = true; me.userData.dispose = () => { m.map.dispose(); m.dispose(); }; return me;
    },
  };
  return api;
}
