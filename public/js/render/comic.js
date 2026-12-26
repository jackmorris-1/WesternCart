// Drawn-on-top graphics: words, scribbles, splats and cracks in brush ink, slapped over the 3D the moment something lands.
// All of it is one sheet painted once. Red on the sheet = the rider's colour, white = paper, black = ink. The colour plate is printed a little off the line, like a cheap comic.
import * as THREE from 'three';
export const C = { WHAM: 0, CRACK: 1, OLE: 2, BOOT: 3, POW: 4, RIP: 5, OOF: 6, BOOM: 7, SCRIB: 8, BOLT: 9, SPLAT: 10, RAYS: 11, CRACKS: 12, DOTS: 13, STARS: 14, CROWN: 15 };
const WORDS = ['WHAM!', 'CRACK!', '¡OLÉ!', 'BOOT!', 'POW!', 'RIP!', 'OOF!', 'BOOM!'], S = 512, N = 40;
const INK = '#000', PAPER = '#fff', COL = '#f00';

function sheet() {
  const cv = document.createElement('canvas'); cv.width = cv.height = S * 4; const g = cv.getContext('2d'); let q = 77; const rnd = (a = 1, b) => { q = (q * 16807) % 2147483647; const u = q / 2147483647; return b === undefined ? (u - 0.5) * 2 * a : a + u * (b - a); };
  g.lineCap = g.lineJoin = 'round';
  // A brush stroke: thin, fat, thin, never quite straight.
  const brush = (pts, w, c = INK) => { g.fillStyle = c; const n = 26, at = (t) => { const k = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k)), f = k - i, p = (j) => pts[Math.max(0, Math.min(pts.length - 1, j))], h = (a, b, cc, d) => 0.5 * (2 * b + (cc - a) * f + (2 * a - 5 * b + 4 * cc - d) * f * f + (3 * b - a - 3 * cc + d) * f * f * f); return [0, 1].map((x) => h(p(i - 1)[x], p(i)[x], p(i + 1)[x], p(i + 2)[x])); }, L = [], R = [];
    for (let i = 0; i <= n; i++) { const t = i / n, [x, y] = at(t), [x2, y2] = at(Math.min(1, t + 0.02)), [x0, y0] = at(Math.max(0, t - 0.02)), a = Math.atan2(y2 - y0, x2 - x0), k = w * (0.12 + Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)), 0.7)) * (0.88 + rnd(0, 0.24)) / 2; L.push([x - Math.sin(a) * k, y + Math.cos(a) * k]); R.unshift([x + Math.sin(a) * k, y - Math.cos(a) * k]); }
    g.beginPath(); for (const [x, y] of [...L, ...R]) g.lineTo(x, y); g.fill(); };
  const star = (n, r0, r1, c, jit = 0.2) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI - 0.3, r = (i % 2 ? r0 : r1 * (1 - rnd(0, jit))); g.lineTo(Math.cos(a) * r * 1.12, Math.sin(a) * r * 0.86); } g.fill(); };
  const dots = (r, c, step = 22, f = (d) => 1 - d) => { g.fillStyle = c; for (let y = -r; y <= r; y += step * 0.87) for (let x = -r; x <= r; x += step) { const xx = x + (Math.round(y / (step * 0.87)) % 2 ? step / 2 : 0), d = Math.hypot(xx, y) / r; if (d < 1) { g.beginPath(); g.arc(xx, y, Math.max(0, f(d)) * step * 0.56, 0, 7); g.fill(); } } };
  const cell = (i, f) => { g.save(); g.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); g.beginPath(); g.rect(-S / 2 + 2, -S / 2 + 2, S - 4, S - 4); g.clip(); f(); g.restore(); };
  WORDS.forEach((w, i) => cell(i, () => {
    q = 101 + i * 733; star(11 + (i % 3), 136, 236, INK, 0.28); g.save(); g.scale(0.9, 0.89); q = 101 + i * 733; star(11 + (i % 3), 136, 236, i % 2 ? PAPER : COL, 0.28); g.restore();
    g.save(); g.globalCompositeOperation = 'source-atop'; g.translate(40, 50); dots(170, i % 2 ? COL : INK, 20, (d) => 0.75 - d * 0.75); g.restore();
    g.rotate(-0.13); let px = 210; do { g.font = `400 ${px}px Rye, serif`; px -= 6; } while (g.measureText(w).width > 372); g.textAlign = 'center'; g.textBaseline = 'middle'; g.miterLimit = 2;
    for (const [dx, dy, c, lw] of [[11, 13, INK, 30], [0, 0, INK, 30], [0, 0, i % 2 ? COL : PAPER, 9]]) { g.strokeStyle = c; g.lineWidth = lw; g.strokeText(w, dx, dy); } g.fillStyle = i % 2 ? COL : PAPER; g.fillText(w, 0, 0);
    for (let k = 0; k < 7; k++) { const a = rnd(3.14), r = rnd(196, 214); brush([[Math.cos(a) * r, Math.sin(a) * r * 0.85], [Math.cos(a) * (r + 34), Math.sin(a) * (r + 30) * 0.85]], 9); } }));
  cell(C.SCRIB, () => { for (const [c, w, o] of [[INK, 25, 0], [COL, 13, 3]]) { q = 9; const p = []; for (let i = 0; i < 46; i++) { const a = i * 0.86, r = 118 + Math.sin(i * 1.7) * 62; p.push([Math.cos(a) * r + (i - 23) * 1.4 + o + rnd(10), Math.sin(a) * r * 0.8 + rnd(10)]); } for (let i = 0; i < 45; i += 3) brush(p.slice(i, i + 5), w, c); } });
  cell(C.BOLT, () => { for (const [a0, s] of [[-0.5, 1], [2.2, 0.8], [4, 0.9]]) { g.save(); g.rotate(a0); g.scale(s, s); const P = [[40, -26], [130, -62], [116, -12], [220, -30], [96, 62], [120, 14], [44, 30]]; g.beginPath(); P.forEach((p) => g.lineTo(...p)); g.closePath(); g.lineWidth = 26; g.strokeStyle = INK; g.stroke(); g.fillStyle = COL; g.fill(); g.lineWidth = 6; g.strokeStyle = PAPER; g.stroke(); g.restore(); } });
  cell(C.SPLAT, () => { for (const [k, c] of [[1, INK], [0.84, COL]]) { q = 31; g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * 6.283, r = (96 + 62 * Math.pow(Math.abs(Math.sin(a * 5.5 + 1)), 5) + 26 * Math.sin(a * 3) + rnd(8)) * k; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); for (let i = 0; i < 24; i++) { const a = rnd(3.14), r = rnd(160, 236), s = rnd(3, 17) * k; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, s, 0, 7); g.fill(); } for (const x of [-52, -8, 46]) { const l = rnd(90, 150); g.fillRect(x - 7 * k, 60, 14 * k, l); g.beginPath(); g.arc(x, 60 + l, 11 * k, 0, 7); g.fill(); } } brush([[-60, -40], [-30, -66], [10, -70]], 15, PAPER); });
  cell(C.RAYS, () => { for (let i = 0; i < 34; i++) { const a = (i / 34) * 6.283 + rnd(0.07), r0 = rnd(96, 150), r1 = rnd(190, 246), p = [[Math.cos(a) * r0, Math.sin(a) * r0], [Math.cos(a) * r1, Math.sin(a) * r1]]; brush(p, rnd(9, 22), i % 3 ? INK : COL); } });
  cell(C.CRACKS, () => { for (let i = 0; i < 9; i++) { let a = (i / 9) * 6.283 + rnd(0.25), x = 0, y = 0; const p = [[0, 0]]; for (let k = 0; k < 6; k++) { x += Math.cos(a) * rnd(26, 46); y += Math.sin(a) * rnd(26, 46); a += rnd(0.75); p.push([x, y]); if (k === 2 || k === 3) brush([[x, y], [x + Math.cos(a + 0.8) * 34, y + Math.sin(a + 0.8) * 34], [x + Math.cos(a + 0.5) * 66, y + Math.sin(a + 0.5) * 66]], 8); } brush([[3, 4], ...p.slice(1)].map(([u, v]) => [u + 5, v + 6]), 15, COL); brush(p, 17); } star(8, 16, 44, INK); });
  cell(C.DOTS, () => dots(240, COL, 26));
  cell(C.STARS, () => { for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, x = Math.cos(a) * 165, y = Math.sin(a) * 120; g.save(); g.translate(x, y); g.scale(0.3, 0.34); g.rotate(i); star(5, 74, 170, INK, 0); star(5, 48, 128, i % 2 ? COL : PAPER, 0); g.restore(); } const p = []; for (let i = 0; i < 15; i++) p.push([Math.cos(i * 0.75) * i * 7, Math.sin(i * 0.75) * i * 5]); brush(p, 14); });
  cell(C.CROWN, () => { const P = [[-170, 90], [-196, -70], [-96, 10], [-6, -130], [88, 6], [196, -84], [168, 92]]; for (const [c, w] of [[INK, 34], [COL, 18]]) for (let i = 0; i < 6; i++) brush([P[i], [(P[i][0] + P[i + 1][0]) / 2 + 5, (P[i][1] + P[i + 1][1]) / 2], P[i + 1]], w, c); for (const w of [[INK, 34], [COL, 18]]) brush([[-178, 96], [0, 112], [176, 94]], w[1], w[0]); });
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
let tex; const paint = () => tex || (tex = sheet());

export class Comic {
  constructor() {
    this.scene = new THREE.Scene(); this.time = 0; this.head = 0; this.until = -1; const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
    this.at = ['p', 'v', 'k', 'c'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }); for (let i = 0; i < N; i++) this.at[0].array[i * 4 + 3] = -99;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, m: { value: null } },
      // p = place + birth, v = drift + life, k = picture, size, tilt, flat on the ground? c = colour + how it moves
      vertexShader: `attribute vec4 p,v,k,c; uniform float t; varying vec2 u; varying vec3 col; varying float al; varying vec2 cell; void main(){ float age=t-p.w, q=age/v.w; col=c.rgb; cell=vec2(mod(k.x,4.0),3.0-floor(k.x/4.0)); u=position.xy+0.5; al=1.0;
        if(q<0.0||q>=1.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
        float beat=floor(t*12.0), j=fract(sin(beat*12.7+p.w*91.0)*437.0)-0.5, j2=fract(sin(beat*7.3+p.w*53.0)*917.0)-0.5; // redrawn twelve times a second, like it was animated by hand
        float pop=q<0.12?mix(1.7,0.92,q/0.12):q<0.22?mix(0.92,1.0,(q-0.12)/0.1):1.0+0.08*q, s=k.y*pop*(1.0+j*0.05), a=k.z+j2*0.09, ca=cos(a), sa=sin(a); vec2 o=mat2(ca,sa,-sa,ca)*position.xy*s; vec3 w=p.xyz+v.xyz*(1.0-exp(-3.0*age))/3.0;
        if(q>0.72) al=step(fract(q*14.0),0.5+(1.0-q)); // goes out in flickers, never a soft fade
        if(k.w>0.5){ gl_Position=projectionMatrix*viewMatrix*vec4(w+vec3(o.x,0.06,o.y),1.0); } else { vec4 e=viewMatrix*vec4(w,1.0); if(-e.z>70.0||-e.z<0.8){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; } o*=clamp(-e.z/7.0,0.45,2.4); e.xy+=o; gl_Position=projectionMatrix*e; } }`,
      fragmentShader: `uniform sampler2D m; varying vec2 u,cell; varying vec3 col; varying float al; void main(){ vec2 w=clamp(u,0.004,0.996), b=clamp(u+vec2(-0.011,0.009),0.004,0.996); vec4 a=texture2D(m,(w+cell)/4.0), z=texture2D(m,(b+cell)/4.0); float pap=a.g, tint=max(0.0,z.r-z.g)*z.a, ink=a.a*(1.0-a.r); // the colour plate sits a touch off the line
        float A=max(a.a,tint)*al; if(A<0.06) discard; vec3 k=mix(col,vec3(1.0,0.97,0.87),pap); k=mix(k,vec3(0.05,0.015,0.05),ink); gl_FragColor=vec4(k,A); }` });
    const mesh = new THREE.Mesh(g, this.mat); mesh.frustumCulled = false; this.scene.add(mesh);
  }
  get live() { return this.time < this.until; }
  warm() { this.mat.uniforms.m.value = paint(); }
  update(dt) { this.time += dt; this.mat.uniforms.t.value = this.time; }
  // c = [r,g,b] linear, shown as screen colour
  add(pic, x, y, z, { size = 3, life = 0.55, tilt = 0, vx = 0, vy = 0, vz = 0, flat = 0, c = [1, 0.7, 0.1], late = 0 } = {}) {
    if (!this.mat.uniforms.m.value) this.warm(); const i = this.head++ % N, g = (n) => Math.pow(Math.max(0, n), 1 / 2.2);
    [[x, y, z, this.time + late], [vx, vy, vz, life], [pic, size, tilt, flat], [g(c[0]), g(c[1]), g(c[2]), 0]].forEach((q, n) => { this.at[n].array.set(q, i * 4); this.at[n].needsUpdate = true; }); this.until = Math.max(this.until, this.time + late + life);
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}
