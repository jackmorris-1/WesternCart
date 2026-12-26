// Paint and ink thrown on top of the 3D where something lands: a sprayed splat, cracks in the dirt, a scribbled bolt, a ripped scrap of poster. Small and gone in a blink: the riders are the show.
// All of it is one sheet painted once. Red on the sheet = the rider's colour, white = paper, black = ink. The colour plate is printed a little off the line, like a bad photocopy.
import * as THREE from 'three';
export const C = { SPLAT: 0, CRACKS: 1, BOLT: 2, TORN: 3 };
const S = 512, N = 40, INK = '#000', PAPER = '#fff', COL = '#f00';

function sheet() {
  const cv = document.createElement('canvas'); cv.width = cv.height = S * 2; const g = cv.getContext('2d'); let q = 77; const rnd = (a, b) => { q = (q * 16807) % 2147483647; return a + (q / 2147483647) * (b - a); }, TAU = Math.PI * 2;
  const cell = (i, f) => { g.save(); g.translate((i % 2) * S + S / 2, Math.floor(i / 2) * S + S / 2); g.beginPath(); g.rect(-S / 2 + 3, -S / 2 + 3, S - 6, S - 6); g.clip(); f(); g.restore(); };
  const spray = (x, y, r, n, c) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), d = r * Math.pow(rnd(0, 1), 0.7) * (rnd(0, 1) < 0.12 ? 1.5 : 1), w = rnd(0.6, 3.4) * (1.3 - d / r / 2); g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, w, w * rnd(0.6, 1.5)); } }; // a can held too close: solid in the middle, grit at the edge
  const scratch = (x0, y0, x1, y1, w, c, n = 5) => { g.strokeStyle = c; for (let k = 0; k < n; k++) { const o = w * 0.7; g.lineWidth = rnd(0.7, w * 0.55); g.beginPath(); g.moveTo(x0 + rnd(-o, o), y0 + rnd(-o, o)); g.lineTo((x0 + x1) / 2 + rnd(-o, o), (y0 + y1) / 2 + rnd(-o, o)); g.lineTo(x0 + (x1 - x0) * rnd(0.7, 1.06) + rnd(-o, o), y0 + (y1 - y0) * rnd(0.7, 1.06) + rnd(-o, o)); g.stroke(); } }; // a dry nib dragged over the same line again and again
  const blot = (r, c, rough, sq = 1) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 90; i++) { const a = (i / 90) * TAU, w = r * (1 + 0.28 * Math.sin(a * 3 + 1) + 0.16 * Math.sin(a * 7 + 2) + rnd(-rough, rough)); g.lineTo(Math.cos(a) * w, Math.sin(a) * w * sq); } g.fill(); };
  const wear = (n) => { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), d = rnd(0, 215); g.fillRect(Math.cos(a) * d, Math.sin(a) * d, rnd(1, 5), rnd(1, 4)); } g.globalCompositeOperation = 'source-over'; }; // where the ink didn't take
  cell(C.SPLAT, () => {
    for (let i = 0; i < 15; i++) { const a = rnd(0, TAU), r = rnd(120, 235); scratch(Math.cos(a) * 60, Math.sin(a) * 60, Math.cos(a) * r, Math.sin(a) * r, rnd(4, 13), i % 3 ? INK : COL, 4); }
    spray(0, 0, 165, 1500, INK); blot(78, INK, 0.2); spray(-8, -6, 120, 1500, COL); blot(60, COL, 0.24);
    for (const x of [-46, -12, 9, 41]) { const l = rnd(60, 150), w = rnd(4, 9); g.fillStyle = x === 9 ? INK : COL; g.beginPath(); g.moveTo(x - w, 20); g.lineTo(x - w * 0.4, 40 + l); g.arc(x, 44 + l, w * 0.8, Math.PI, 0, true); g.lineTo(x + w, 20); g.fill(); }
    for (let i = 0; i < 5; i++) scratch(rnd(-70, 0), rnd(-60, 30), rnd(10, 80), rnd(-60, 30), 7, i % 2 ? PAPER : INK, 3); wear(420); });
  cell(C.CRACKS, () => { for (let i = 0; i < 8; i++) { let a = (i / 8) * TAU + rnd(-0.35, 0.35), x = 0, y = 0; const reach = rnd(3, 7); for (let k = 0; k < reach; k++) { const x2 = x + Math.cos(a) * rnd(22, 42), y2 = y + Math.sin(a) * rnd(22, 42), w = 13 * (1 - k / reach) + 3; scratch(x + 4, y + 5, x2 + 4, y2 + 5, w, COL, 2); scratch(x, y, x2, y2, w, INK, 6); if (rnd(0, 1) < 0.5) { const b = a + (rnd(0, 1) < 0.5 ? 0.9 : -0.9); scratch(x2, y2, x2 + Math.cos(b) * 38, y2 + Math.sin(b) * 38, w * 0.6, INK, 3); } x = x2; y = y2; a += rnd(-0.7, 0.7); } } spray(0, 0, 130, 700, INK); blot(24, INK, 0.45); });
  cell(C.BOLT, () => { for (const [c, w, o] of [[INK, 30, 0], [COL, 17, 3], [PAPER, 7, 0]]) { q = 901; let x = -20, y = -240; for (let k = 0; k < 8; k++) { const x2 = (k % 2 ? -1 : 1) * rnd(14, 62), y2 = y + rnd(40, 66); scratch(x + o, y, x2 + o, y2, w, c, 9); if (k === 3 || k === 5) scratch(x2, y2, x2 + rnd(-140, 140), y2 + 80, w * 0.5, c, 5); x = x2; y = y2; } } spray(0, 60, 180, 500, INK); });
  cell(C.TORN, () => { // half a wall poster, ripped off and stamped on
    const rip = (r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 70; i++) { const a = (i / 70) * TAU, box = 1 / Math.max(Math.abs(Math.cos(a)) / 1.25, Math.abs(Math.sin(a)) / 0.62); g.lineTo(Math.cos(a) * box * r + rnd(-9, 9), Math.sin(a) * box * r + rnd(-9, 9)); } g.fill(); };
    rip(150, INK); rip(138, PAPER); g.save(); g.globalCompositeOperation = 'source-atop'; spray(-40, 10, 120, 2200, COL); for (let i = 0; i < 7; i++) scratch(-190, -70 + i * 22, 190, -50 + i * 20 + rnd(-20, 20), rnd(5, 16), i % 3 ? INK : COL, 4); g.restore(); for (let i = 0; i < 10; i++) { const a = rnd(0, TAU); scratch(Math.cos(a) * 170, Math.sin(a) * 110, Math.cos(a) * 235, Math.sin(a) * 170, 8, INK, 3); } wear(500); });
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
let tex; const paint = () => tex || (tex = sheet());

export class Comic {
  constructor() {
    this.scene = new THREE.Scene(); this.time = 0; this.head = 0; this.until = -1; const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
    this.at = ['p', 'v', 'k', 'c'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }); for (let i = 0; i < N; i++) this.at[0].array[i * 4 + 3] = -99;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, m: { value: null } },
      // p = place + birth, v = drift + life, k = picture, size, tilt, flat on the ground? c = colour + how it moves
      vertexShader: `attribute vec4 p,v,k,c; uniform float t; varying vec2 u; varying vec3 col; varying float al; varying vec2 cell; void main(){ float age=t-p.w, q=age/v.w; col=c.rgb; cell=vec2(mod(k.x,2.0),1.0-floor(k.x/2.0)); u=position.xy+0.5; al=1.0;
        if(q<0.0||q>=1.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
        float beat=floor(t*12.0), j=fract(sin(beat*12.7+p.w*91.0)*437.0)-0.5, j2=fract(sin(beat*7.3+p.w*53.0)*917.0)-0.5; // redrawn twelve times a second, like it was animated by hand
        float pop=mix(0.75,1.0,min(1.0,q/0.12))+0.06*q, s=k.y*pop*(1.0+j*0.05), a=k.z+j2*0.09, ca=cos(a), sa=sin(a); vec2 o=mat2(ca,sa,-sa,ca)*position.xy*s; vec3 w=p.xyz+v.xyz*(1.0-exp(-3.0*age))/3.0;
        if(q>0.72) al=step(fract(q*14.0),0.5+(1.0-q)); // goes out in flickers, never a soft fade
        if(k.w>0.5){ gl_Position=projectionMatrix*viewMatrix*vec4(w+vec3(o.x,0.06,o.y),1.0); } else { vec4 e=viewMatrix*vec4(w,1.0); if(-e.z>70.0||-e.z<0.8){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; } o*=clamp(-e.z/7.0,0.45,2.4); e.xy+=o; gl_Position=projectionMatrix*e; } }`,
      fragmentShader: `uniform sampler2D m; varying vec2 u,cell; varying vec3 col; varying float al; void main(){ vec2 w=clamp(u,0.004,0.996), b=clamp(u+vec2(-0.011,0.009),0.004,0.996); vec4 a=texture2D(m,(w+cell)/2.0), z=texture2D(m,(b+cell)/2.0); float pap=a.g, tint=max(0.0,z.r-z.g)*z.a, ink=a.a*(1.0-a.r); // the colour plate sits a touch off the line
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
