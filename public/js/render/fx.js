// Particles, ground marks, ropes, shadows and screen effects. Everything that flies is one instanced draw call:
// the CPU writes 16 floats at birth and the GPU does all the motion after that.
import * as THREE from 'three';

export const K = { PUFF: 0, CHUNK: 1, STREAK: 2, FIRE: 3, RING: 4, CONFETTI: 5, STAR: 6, GLOW: 7, BLAST: 8, BURST: 9 };
const rnd = (a = 1, b) => (b === undefined ? (Math.random() - 0.5) * 2 * a : a + Math.random() * (b - a));
const lin = new Map();
export const rgb = (hex) => { let c = lin.get(hex); if (!c) { const k = new THREE.Color(hex); c = [k.r, k.g, k.b]; lin.set(hex, c); } return c; };

function noiseTexture(size = 128) { // tileable-ish cloud noise for puffs
  const d = new Uint8Array(size * size * 4), lat = (n) => { const g = Array.from({ length: n * n }, Math.random); return (x, y) => { const fx = x * n, fy = y * n, ix = Math.floor(fx), iy = Math.floor(fy), s = (t) => t * t * (3 - 2 * t), tx = s(fx - ix), ty = s(fy - iy), v = (a, b) => g[(((b % n) + n) % n) * n + (((a % n) + n) % n)]; return (v(ix, iy) * (1 - tx) + v(ix + 1, iy) * tx) * (1 - ty) + (v(ix, iy + 1) * (1 - tx) + v(ix + 1, iy + 1) * tx) * ty; }; };
  const A = lat(5), B = lat(11), C = lat(24);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size, v = y / size, n = A(u, v) * 0.55 + B(u, v) * 0.3 + C(u, v) * 0.15, k = (y * size + x) * 4; d[k] = d[k + 1] = d[k + 2] = n * 255; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

const PV = /* glsl */`
attribute vec4 a0; attribute vec4 a1; attribute vec4 a2; attribute vec4 a3;
uniform float uTime; uniform vec3 uLight, uSunD, uSunG;
varying vec2 vUv; varying vec4 vCol; varying float vKind; varying float vT; varying float vSeed;
#include <fog_pars_vertex>
void main() {
  float age = uTime - a0.w, t = age / a1.w; vT = t; vUv = position.xy;
  if (t < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  #ifdef INKED
    if (a3.w < 8.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  #endif
  float kind = floor(a3.w + 0.001), alpha = clamp((a3.w - kind) * 1.0101, 0.0, 1.0); vKind = kind; vSeed = fract(a0.w * 7.31 + a0.x * 1.7 + a1.x * 3.3);
  float k = max(a3.y, 0.001), e = exp(-k * age);
  vec3 vel = a1.xyz * e + vec3(0.0, a3.z * age, 0.0);
  vec3 p = a0.xyz + a1.xyz * (1.0 - e) / k + vec3(0.0, 0.5 * a3.z * age * age, 0.0);
  float ease = 1.0 - (1.0 - t) * (1.0 - t), size = mix(a2.w, a3.x, ease);
  if (kind == 1.0) { p.y = max(p.y, a0.y - 0.06); size = a2.w; }
  vec4 mvPosition;
  if (kind == 4.0) { mvPosition = modelViewMatrix * vec4(p + vec3(position.x, 0.0, position.y) * size, 1.0); }
  else if (kind == 2.0) {
    mvPosition = modelViewMatrix * vec4(p, 1.0); vec3 vd = (modelViewMatrix * vec4(vel, 0.0)).xyz; float l = length(vd);
    vec3 dir = vd / max(l, 0.001), toEye = normalize(-mvPosition.xyz), side = normalize(cross(dir, toEye) + vec3(1e-4, 0.0, 0.0));
    mvPosition.xyz += dir * position.y * a3.x * (0.35 + 0.65 * (1.0 - t)) + side * position.x * a2.w;
  } else {
    float spin = vSeed * 6.283 + (kind == 1.0 ? age * (8.0 + vSeed * 14.0) : kind == 5.0 ? age * 3.0 * (vSeed - 0.5) : kind == 6.0 ? age * 1.5 : age * (vSeed - 0.5) * 1.1);
    float c = cos(spin), s = sin(spin); vec2 q = mat2(c, s, -s, c) * position.xy; if (kind == 5.0) q.y *= cos(age * (7.0 + vSeed * 9.0));
    mvPosition = modelViewMatrix * vec4(p, 1.0); if (kind > 7.5) size *= mix(0.22, 1.0, smoothstep(4.0, 15.0, -mvPosition.z)); /* right on the lens it stays small, so you can still see the trail */ mvPosition.xy += q * size;
  }
  vec3 col = a2.xyz; if (kind == 0.0 || kind == 1.0 || kind == 5.0) col *= uLight; if (kind == 0.0) { float g = max(0.0, dot(normalize(p - cameraPosition), uSunD)); col += uSunG * a2.xyz * (g * g * g * 0.35 + pow(g, 14.0)); } // dust between you and the sun lights up
  float near = kind == 0.0 || kind == 3.0 || kind == 8.0 ? smoothstep(0.8, 3.0, -mvPosition.z) : smoothstep(0.3, 1.2, -mvPosition.z);
  vCol = vec4(col, alpha * near);
  #include <fog_vertex>
  gl_Position = projectionMatrix * mvPosition;
}`;
const PF = /* glsl */`
uniform sampler2D uNoise; varying vec2 vUv; varying vec4 vCol; varying float vKind; varying float vT; varying float vSeed;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec2 q = vUv * 2.0; float r = length(q), a = 0.0, add = 0.0; vec3 col = vCol.rgb;
  if (vKind < 0.5) { // dust puff, billowy edge, lit from above
    float n = texture2D(uNoise, vUv * 0.55 + vec2(vSeed, vSeed * 3.7) + vT * 0.05).r;
    a = smoothstep(1.0, 0.25, r + (n - 0.5) * 1.1 + vT * 0.25) * smoothstep(1.0, 0.7, r) * vCol.a * smoothstep(0.0, 0.06, vT) * pow(1.0 - vT, 1.25);
    col *= 0.78 + n * 0.5;
  } else if (vKind < 1.5) { float d = max(abs(q.x) * 0.9 + abs(q.y) * 0.35, abs(q.y) * (0.7 + vSeed * 0.6)); if (d > 0.85) discard; a = vCol.a * (1.0 - smoothstep(0.75, 1.0, vT)); col *= 0.6 + 0.6 * step(0.0, q.y * 0.6 + q.x); }
  else if (vKind < 2.5) { a = (1.0 - abs(q.x)) * smoothstep(1.0, 0.2, abs(q.y)) * vCol.a * (1.0 - vT * vT); add = 1.0; }
  else if (vKind < 3.5) { float n = texture2D(uNoise, vUv * 0.6 + vec2(vSeed, vSeed * 2.3 - vT * 0.3)).r; a = smoothstep(1.0, 0.15, r + (n - 0.5) * 1.2 + vT * 0.3) * smoothstep(1.0, 0.7, r) * vCol.a * (1.0 - vT); add = 1.0 - vT * 0.55; col = mix(col * 1.7 + 0.12, col * vec3(0.75, 0.32, 0.2), smoothstep(0.0, 0.65, vT + r * 0.25)); }
  else if (vKind < 4.5) { float an = atan(q.y, q.x), n = texture2D(uNoise, vec2(an * 0.9 + vSeed, r * 5.0), -5.0).r, m = texture2D(uNoise, vUv * 1.3 + vSeed, -5.0).r, w = 0.05 + 0.13 * (1.0 - vT); a = step(abs(r - 0.84 + (m - 0.5) * 0.2), w * (0.35 + n)) * step(0.3 + vT * 0.35, n) * vCol.a * (1.0 - vT); add = 0.15; } // a dry brush dragged round, skipping as it goes
  else if (vKind < 5.5) { if (abs(q.x) > 0.55) discard; a = vCol.a * (1.0 - smoothstep(0.85, 1.0, vT)); }
  else if (vKind < 6.5) { float n = texture2D(uNoise, vUv * 0.9 + vec2(vSeed, vSeed * 3.1), -5.0).r, g = texture2D(uNoise, vUv * 4.0 + vSeed * 7.0, -5.0).r, e = r * 1.25 + (n - 0.5) * 1.5; if (e > 0.62 && (g < 0.56 || r > 0.9)) discard; a = vCol.a * (1.0 - smoothstep(0.7, 1.0, vT)); if (e > 0.42 && e < 0.62) col = vec3(0.02, 0.005, 0.02); } // a flick of paint
  else if (vKind < 7.5) { a = pow(max(0.0, 1.0 - r), 2.0) * vCol.a * (1.0 - vT); add = 1.0; }
  else if (vKind < 8.5) { // drawn fireball: flat steps from white hot to soot, an ink edge, and holes eaten through it at the end
    float n = texture2D(uNoise, vUv * 0.5 + vec2(vSeed, vSeed * 2.7) + vT * 0.12, -5.0).r, an = atan(q.y, q.x), R = 0.72 + 0.13 * abs(sin(an * 3.5 + vSeed * 9.0)) + (n - 0.5) * 0.22, hole = n - (vT - 0.5) * 1.7; if (r > R || (vT > 0.5 && hole < 0.12)) discard;
    float heat = 1.12 - vT * 1.75 - r / R * 0.5 + (n - 0.5) * 0.75; col = heat > 0.62 ? vec3(2.4, 2.2, 1.6) : heat > 0.3 ? vec3(1.9, 1.15, 0.14) : heat > 0.0 ? vCol.rgb * 1.5 : heat > -0.3 ? vCol.rgb * vec3(0.5, 0.2, 0.25) : vec3(0.05, 0.03, 0.045);
    if (r > R - 0.085 || (vT > 0.5 && hole < 0.19)) col = vec3(0.012, 0.003, 0.012); a = vCol.a * (1.0 - smoothstep(0.9, 1.0, vT)); }
  else { // flash: a ragged blast of spray, white in the middle, ink spat out round the edge
    float an = atan(q.y, q.x), n = texture2D(uNoise, vec2(an * 2.3 + vSeed, vSeed * 3.0), -5.0).r * 1.7 - 0.45, g = texture2D(uNoise, vUv * 3.5 + vSeed * 5.0, -5.0).r, R = 0.2 + 0.8 * clamp(n, 0.0, 1.0); if (r > R || (r > R * 0.7 && g < 0.5)) discard;
    col = r > R * 0.7 ? vec3(0.012, 0.003, 0.012) : r > R * 0.45 + g * 0.1 ? vCol.rgb * 1.5 : vec3(2.4, 2.2, 1.7); a = vCol.a * (1.0 - smoothstep(0.75, 1.0, vT)); }
  if (a < 0.004) discard; a = min(a, 1.0);
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float ff = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float ff = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    col = mix(col, fogColor * (1.0 - add), ff);
  #endif
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - add));
}`;

class Ring { // instanced quads fed by a ring buffer of `stride` floats
  constructor(n, stride) { this.n = n; this.stride = stride; this.head = 0; this.data = new Float32Array(n * stride); this.buf = new THREE.InstancedInterleavedBuffer(this.data, stride, 1).setUsage(THREE.DynamicDrawUsage); this.lo = -1;
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < stride / 4; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)); g.instanceCount = n; for (let i = 0; i < n; i++) this.data[i * stride + 3] = -1e4; }
  next() { const i = this.head; this.head = (i + 1) % this.n; if (this.lo < 0) { this.lo = i; this.count = 0; } this.count++; return i * this.stride; }
  flush() { if (this.lo < 0) return; const s = this.stride; if (this.count >= this.n) this.buf.addUpdateRange(0, this.n * s); else { const end = this.lo + this.count; this.buf.addUpdateRange(this.lo * s, (Math.min(end, this.n) - this.lo) * s); if (end > this.n) this.buf.addUpdateRange(0, (end - this.n) * s); } this.buf.needsUpdate = true; this.lo = -1; }
}

export class FX {
  constructor({ low = false } = {}) {
    this.low = low; this.time = 0; this.dens = low ? 0.45 : 1; this.group = new THREE.Group(); this.group.name = 'fx';
    this.noise = noiseTexture(); this.light = new THREE.Vector3(1, 1, 1);
    this.parts = new Ring(low ? 3200 : 12000, 16);
    this.pm = new THREE.ShaderMaterial({ vertexShader: PV, fragmentShader: PF, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uLight: { value: this.light }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uSunG: { value: new THREE.Vector3() }, uNoise: { value: this.noise } } });
    const m = new THREE.Mesh(this.parts.geo, this.pm); m.frustumCulled = false; m.renderOrder = 20; this.group.add(m);
    // Fireballs also leave their shape in the depth picture, so the ink pass outlines them instead of drawing the scenery through them. Only runs while one is burning.
    this.solid = new THREE.Mesh(this.parts.geo, new THREE.ShaderMaterial({ defines: { INKED: 1 }, vertexShader: PV, fragmentShader: PF, fog: true, side: THREE.DoubleSide, transparent: true, colorWrite: false, depthWrite: true, uniforms: this.pm.uniforms })); this.solid.frustumCulled = false; this.solid.renderOrder = 21; this.solid.visible = false; this.inkT = 0; this.group.add(this.solid);

    // Hoofprints and slide furrows pressed into the trail.
    this.marks = new Ring(low ? 400 : 1800, 12);
    this.mm = new THREE.ShaderMaterial({ fog: false, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, uniforms: { uTime: this.pm.uniforms.uTime },
      vertexShader: `attribute vec4 a0; attribute vec4 a1; attribute vec4 a2; uniform float uTime; varying vec2 vUv; varying float vA; varying float vS;
        void main(){ float t=(uTime-a0.w)/a2.w; vUv=position.xy*2.0; vS=a2.z; if(t<0.0||t>1.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; } vec3 f=normalize(a1.xyz), r=normalize(cross(vec3(0.0,1.0,0.0),f)); r.y=a1.w; vec4 mv=viewMatrix*vec4(a0.xyz+r*position.x*a2.x+f*position.y*a2.y,1.0); vA=(1.0-t)*smoothstep(90.0,40.0,-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec2 vUv; varying float vA; varying float vS; void main(){ float a; if(vS<0.5){ float r=length(vUv*vec2(1.0,0.9)); a=smoothstep(0.32,0.05,abs(r-0.62))*smoothstep(-0.75,-0.35,vUv.y)+0.35*smoothstep(0.7,0.2,r); } else a=smoothstep(1.0,0.3,abs(vUv.x))*smoothstep(1.0,0.75,abs(vUv.y)); a*=vA*0.42; if(a<0.01) discard; gl_FragColor=vec4(0.10,0.045,0.02,a); }` });
    const mk = new THREE.Mesh(this.marks.geo, this.mm); mk.frustumCulled = false; mk.renderOrder = 5; this.group.add(mk);

    // Soft contact shadows.
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.4, '#a8a8a8'); gr.addColorStop(0.75, '#2c2c2c'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.shTex = new THREE.CanvasTexture(c); this.shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1a0c06', alphaMap: this.shTex, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, fog: false }), 64);
    this.shadows.frustumCulled = false; this.shadows.renderOrder = 6; this.shadows.count = 0; this.group.add(this.shadows);

    // Ropes are chains of thin cylinders, so they read from every angle.
    this.SEG = 14; this.ropes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.055, 1, 5), new THREE.MeshLambertMaterial({ color: '#e2bd7c' }), 8 * (this.SEG + 12)); this.ropes.frustumCulled = false; this.ropes.count = 0; this.group.add(this.ropes);

    // Speed lines round the edge of the view, one draw per view.
    this.om = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uAmt: { value: 0 }, uTime: this.pm.uniforms.uTime, uAspect: { value: 1.6 }, uCol: { value: new THREE.Color('#fff') }, uHit: { value: 0 }, uC: { value: new THREE.Vector2(0, 0.08) } },
      vertexShader: 'varying vec2 vP; void main(){ vP=position.xy*2.0; gl_Position=vec4(vP,0.0,1.0); }',
      fragmentShader: `varying vec2 vP; uniform float uAmt,uTime,uAspect,uHit; uniform vec3 uCol; uniform vec2 uC;
        float h(float n){ return fract(sin(n*127.1)*43758.5453); }
        void main(){ vec2 p=(vP-uC)*vec2(uAspect,1.0); float r=length(p)/length(vec2(uAspect,1.0)), an=(atan(p.y,p.x)/6.28318+0.5), a=0.0;
          for(int i=0;i<2;i++){ float n=i==0?70.0:128.0, id=floor(an*n), f=fract(an*n)-0.5, tk=floor(uTime*(i==0?13.0:19.0)+h(id)*7.0), s=h(id+tk*17.0+float(i)*91.0);
            float inner=0.5+0.38*h(id*3.1+tk); a+=step(0.62,s)*smoothstep(0.5,0.05,abs(f)/(0.25+r*0.75))*smoothstep(inner,inner+0.45,r)*(i==0?0.6:0.45); }
          a*=uAmt; float v=smoothstep(0.55,1.05,r); vec3 c=uCol; float hit=v*uHit*0.35; float A=clamp(a+hit,0.0,0.85); c=mix(c,vec3(0.75,0.08,0.03),hit/(A+0.001)); if(A<0.004) discard; gl_FragColor=vec4(c,A); }` });
    this.overlay = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.om); this.overlay.frustumCulled = false; this.overlay.renderOrder = 100; this.lens = new THREE.Scene(); this.lens.add(this.overlay);
    this.setTheme({ dust: '#d9a066', dust2: '#8a5a34' });
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._s = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0); this._f = new THREE.Vector3(); this._e = new THREE.Euler();
  }
  setTheme(t, sun, hemi) {
    this.theme = t; this.dust = rgb(t.dust || '#d9a066'); this.clod = rgb(t.dust2 || '#8a5a34').map((c) => c * 0.55);
    this.haze = this.dust.map((c) => c + (1 - c) * 0.3); // airborne dust catches more light than the ground
    if (sun && hemi) { const s = sun.color, si = sun.intensity * 0.55 / Math.PI, h = hemi.color, hi = hemi.intensity / Math.PI; this.light.set(s.r * si + h.r * hi, s.g * si + h.g * hi, s.b * si + h.b * hi); }
  }
  sunlight(dir, c) { const u = this.pm.uniforms; if (dir) u.uSunD.value.copy(dir).normalize(); if (c) u.uSunG.value.set(c.r, c.g, c.b).multiplyScalar(1.5); else u.uSunG.value.set(0, 0, 0); }
  update(dt) { this.time += dt; this.solid.visible = !this.low && this.time < this.inkT; this.pm.uniforms.uTime.value = this.time; if (this.time > 3000) this.rebase(); }
  rebase() { const s = this.time - 100; this.time = 100; this.inkT -= s; for (const r of [this.parts, this.marks]) { for (let i = 0; i < r.n; i++) r.data[i * r.stride + 3] -= s; r.buf.addUpdateRange(0, r.data.length); r.buf.needsUpdate = true; } }
  flush() { this.parts.flush(); this.marks.flush(); }

  p(kind, x, y, z, vx, vy, vz, life, s0, s1, c, alpha, drag, grav) {
    const d = this.parts.data, k = this.parts.next(); if (kind > 7) this.inkT = Math.max(this.inkT, this.time + life + 0.2);
    d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = this.time; d[k + 4] = vx; d[k + 5] = vy; d[k + 6] = vz; d[k + 7] = life; d[k + 8] = c[0]; d[k + 9] = c[1]; d[k + 10] = c[2]; d[k + 11] = s0; d[k + 12] = s1; d[k + 13] = drag; d[k + 14] = grav; d[k + 15] = kind + Math.min(0.99, Math.max(0, alpha) * 0.99);
  }
  wait(s) { const d = this.parts.data; d[((this.parts.head - 1 + this.parts.n) % this.parts.n) * 16 + 3] += s; } // hold the last particle back a moment
  n(v) { v = Math.max(0, v * this.dens) || 0; const i = Math.floor(v); return i + (Math.random() < v - i ? 1 : 0); }
  mark(type, x, y, z, fx, fy, fz, bank, w, l, life) { const d = this.marks.data, k = this.marks.next(); d[k] = x; d[k + 1] = y + 0.09; d[k + 2] = z; d[k + 3] = this.time; d[k + 4] = fx; d[k + 5] = fy; d[k + 6] = fz; d[k + 7] = bank; d[k + 8] = w; d[k + 9] = l; d[k + 10] = type; d[k + 11] = life; }

  // vx,vz = horse velocity. Dust keeps part of it so the rider can see their own plume.
  splash(x, y, z, vx, vz, rx, rz, w) { for (const e of [-1, 1]) { for (let i = this.n(1.1 * w); i--;) this.p(K.CHUNK, x + rx * e * 0.5, y, z + rz * e * 0.5, vx * rnd(0.5, 0.85) + rx * e * rnd(3, 9), rnd(3, 8), vz * rnd(0.5, 0.85) + rz * e * rnd(3, 9), rnd(0.35, 0.7), rnd(0.1, 0.26), 0, Math.random() < 0.6 ? FLASH : this.clod, 1, 0.5, -22); if (Math.random() < 0.3 * w * this.dens) this.p(K.PUFF, x + rx * e * 0.8, y + 0.2, z + rz * e * 0.8, vx * 0.55 + rx * e * 5, 1.6, vz * 0.55 + rz * e * 5, 0.45, 0.4, 1.5, this.dust, 0.6, 2, -2); } }
  hoof(x, y, z, vx, vz, power, scrub) {
    const D = this.haze, C = scrub ? SCRUB : this.clod;
    for (let i = this.n(4.5 * power); i--;) { const k = rnd(0.62, 0.9); this.p(K.PUFF, x + rnd(0.35), y + 0.25, z + rnd(0.35), vx * k + rnd(2.4), rnd(0.7, 2.4), vz * k + rnd(2.4), rnd(0.7, 1.3), rnd(0.45, 0.8), rnd(1.9, 3.4) * (0.7 + power * 0.3), D, rnd(0.5, 0.8), 1.7, 0.5); }
    for (let i = this.n(9 * power); i--;) { const k = rnd(0.45, 0.95); this.p(K.CHUNK, x, y + 0.06, z, vx * k + rnd(2.8), rnd(2, 6.5) * (0.6 + power * 0.4), vz * k + rnd(2.8), rnd(0.4, 0.85), rnd(0.03, 0.05 + Math.random() * 0.08), 0, C, 1, 0.3, -21); }
  }
  // The cloud a galloping horse leaves behind: big, slow, billowing, hanging over the trail for the riders following.
  wake(x, y, z, vx, vz, rx, rz, power) {
    const s = rnd(1), k = rnd(0.3, 0.62), j = rnd(0.72, 0.88), D = this.haze;
    this.p(K.PUFF, x + rx * s * 0.6, y + 0.35, z + rz * s * 0.6, vx * k + rx * s * 2.4, rnd(0.8, 2), vz * k + rz * s * 2.4, rnd(1.5, 2.7), rnd(0.8, 1.2), rnd(3.6, 5.8) * power, D, rnd(0.45, 0.68), 1.5, 0.35);
    const q = s < 0 ? -1 : 1; this.p(K.PUFF, x + rx * q * 0.5, y + 0.2, z + rz * q * 0.5, vx * j + rx * q * rnd(1.5, 4), rnd(0.5, 1.7), vz * j + rz * q * rnd(1.5, 4), rnd(0.8, 1.4), rnd(0.5, 0.9), rnd(2.2, 3.6) * power, D, rnd(0.4, 0.65), 0.9, 0.3);
  }
  slide(x, y, z, vx, vz, sx, sz, level, amt) { // sx,sz = sideways direction the dirt is thrown
    const D = this.haze, L = LEVEL[level];
    for (let i = this.n(3 * amt); i--;) { const k = rnd(0.45, 0.85), o = rnd(3, 8); this.p(K.PUFF, x + rnd(0.4), y + 0.25, z + rnd(0.4), vx * k + sx * o, rnd(1.2, 3.4), vz * k + sz * o, rnd(0.6, 1.25), rnd(0.5, 0.8), rnd(2.2, 3.8), D, rnd(0.5, 0.8), 2.2, 0.4); }
    for (let i = this.n(2.4 * amt); i--;) { const k = rnd(0.55, 0.95), o = rnd(2, 9); this.p(K.CHUNK, x, y + 0.1, z, vx * k + sx * o, rnd(2.5, 6.5), vz * k + sz * o, rnd(0.45, 0.85), rnd(0.04, 0.14), 0, this.clod, 1, 0.3, -20); }
    if (level) { for (let i = this.n(2.2 * amt * (0.6 + level * 0.4)); i--;) { const k = rnd(0.75, 1.0), o = rnd(1, 7); this.p(K.STREAK, x + rnd(0.2), y + 0.12, z + rnd(0.2), vx * k + sx * o, rnd(1.5, 6 + level), vz * k + sz * o, rnd(0.18, 0.42), 0.09 + level * 0.025, rnd(0.7, 1.5), L, 1, 0.8, -14); }
      if (Math.random() < 0.75 * amt * this.dens) this.p(K.FIRE, x, y + 0.3, z, vx * 0.92 + sx * 2, rnd(0.6, 1.8), vz * 0.92 + sz * 2, rnd(0.16, 0.3), 0.55 + level * 0.12, 1.2 + level * 0.25, L, 0.55, 1, 0); }
  }
  boost(x, y, z, vx, vz, gold) {
    const F = gold ? GOLD : FLAME;
    for (let i = this.n(1.8); i--;) { const k = rnd(0.72, 0.94); this.p(K.FIRE, x + rnd(0.45), y + rnd(0.2, 0.8), z + rnd(0.45), vx * k + rnd(1), rnd(0.4, 2.2), vz * k + rnd(1), rnd(0.22, 0.45), rnd(0.5, 0.8), rnd(1.0, 1.7), F, 0.7, 1.4, 0); }
    for (let i = this.n(1.2); i--;) { const k = rnd(0.5, 0.8); this.p(K.PUFF, x + rnd(0.5), y + 0.3, z + rnd(0.5), vx * k, rnd(1, 2.5), vz * k, rnd(0.6, 1.1), 0.7, rnd(2.4, 3.6), this.dust, 0.6, 2, 0.4); }
    for (let i = this.n(1.1); i--;) this.p(K.STREAK, x + rnd(1.1), y + rnd(0.2, 1.9), z + rnd(1.1), vx * rnd(0.5, 0.8), rnd(0.5), vz * rnd(0.5, 0.8), rnd(0.2, 0.35), 0.07, rnd(2, 4), F, 0.7, 0.2, 0);
  }
  boostPop(x, y, z, vx, vz, c) { this.p(K.RING, x, y + 0.25, z, vx * 0.8, 0, vz * 0.8, 0.45, 1, 7.5, c, 0.9, 0.5, 0); this.p(K.GLOW, x, y + 0.9, z, vx * 0.95, 0, vz * 0.95, 0.2, 2, 3.6, c, 0.5, 0.2, 0); for (let i = this.n(14); i--;) { const a = Math.random() * 6.283; this.p(K.STREAK, x, y + rnd(0.3, 1.2), z, vx * 0.85 + Math.cos(a) * rnd(4, 11), rnd(1, 7), vz * 0.85 + Math.sin(a) * rnd(4, 11), rnd(0.25, 0.5), 0.1, rnd(0.8, 1.8), c, 1, 1, -10); } }
  wind(x, y, z, vx, vz, rx, rz) { const s = Math.random() < 0.5 ? -1 : 1, o = rnd(1.0, 1.9); this.p(K.STREAK, x + rx * s * o + vx * 0.07, y + rnd(0.5, 2.5), z + rz * s * o + vz * 0.07, vx * 0.74, rnd(0.4), vz * 0.74, rnd(0.2, 0.36), 0.09, rnd(2.5, 5), WIND, 0.55, 0.1, 0); }
  star(x, y, z, vx, vz, t) { const c = STARS[Math.floor(t * 9) % 4]; if (Math.random() < 0.7 * this.dens + 0.2) this.p(K.STAR, x + rnd(1.0), y + rnd(0.3, 2.6), z + rnd(1.0), vx * 0.82, rnd(0.5, 2), vz * 0.82, rnd(0.35, 0.7), rnd(0.3, 0.7), 0.1, c, 1, 0.5, 0); if (Math.random() < 0.4 * this.dens) this.p(K.FIRE, x, y + 0.9, z, vx * 0.88, 1, vz * 0.88, 0.35, 1.4, 2.1, c, 0.35, 1, 0); }
  smoke(x, y, z, vx, vz, dark) { this.p(K.PUFF, x, y, z, vx + rnd(0.5), rnd(3, 5), vz + rnd(0.5), rnd(0.9, 1.6), 0.5, rnd(2.4, 3.6), dark ? SOOT : STEAM, 0.75, 1.4, 1.2); }
  fling(x, y, z, vx, vz, sx, sz, c) { for (let i = this.n(1.4); i--;) this.p(K.STREAK, x - sx * 0.8 + rnd(0.5), y + rnd(0.3, 2.7), z + rnd(0.5), vx * 0.8 + sx * rnd(5, 12), rnd(1.5), vz * 0.8 + sz * rnd(5, 12), rnd(0.12, 0.24), 0.09, rnd(0.7, 1.7), Math.random() < 0.4 ? FLASH : c, 1, 0.6, 0); }
  // A blow lands: ink and dirt flicked the way it went. Never a cloud over the riders.
  wham(x, y, z, vx, vz, sx, sz, c, k = 1) {
    for (let i = this.n(9 * k); i--;) this.p(K.STAR, x + sx * 0.5, y + rnd(1.4, 2.2), z + sz * 0.5, vx * 0.95 + sx * rnd(3, 13), rnd(0, 6), vz * 0.95 + sz * rnd(3, 13), rnd(0.2, 0.45), rnd(0.12, 0.42), 0.12, i % 3 ? c : SOOT, 1, 1.2, -16);
    for (let i = this.n(14 * k); i--;) { const w = rnd(8, 20); this.p(K.STREAK, x + sx, y + rnd(1, 2.4), z + sz, vx * 0.7 + sx * w, rnd(0, 6), vz * 0.7 + sz * w, rnd(0.14, 0.3), 0.1, rnd(0.8, 1.7), i % 3 ? c : FLASH, 1, 1.6, -9); }
    for (let i = this.n(12 * k); i--;) this.p(K.CHUNK, x + sx, y + 0.6, z + sz, vx * 0.7 + sx * rnd(4, 11), rnd(3, 8), vz * 0.7 + sz * rnd(4, 11), rnd(0.5, 0.9), 0.17, 0, i % 2 ? c : SOOT, 1, 0.4, -22); }
  // Flash, inked fireball that pops twice, one scuffed ring, debris on arcs, a short burst of smoke. Over quickly: you still have a corner to make. k = 1 dynamite, 1.6 keg.
  explode(x, y, z, k = 1, lite = false) {
    const N = lite ? 0.6 : 1, dir = () => Math.random() * 6.283;
    for (let i = this.n(13 * k * N); i--;) { const a = dir(), s = rnd(2, 9) * k; this.p(K.PUFF, x, y + 0.8, z, Math.cos(a) * s, rnd(3, 12) * k, Math.sin(a) * s, rnd(0.8, 1.5), rnd(1, 1.6), rnd(2.8, 4.4) * k, i % 3 ? SOOT : this.dust, 0.75, 2.4, 0.9); }
    for (let i = this.n(12 * k * N); i--;) { const a = dir(), s = rnd(13, 24) * k; this.p(K.PUFF, x, y + 0.4, z, Math.cos(a) * s, rnd(0.4, 2), Math.sin(a) * s, rnd(0.7, 1.2), 0.9, rnd(2.8, 4.4) * k, this.dust, 0.8, 3.4, 0.4); } // dust skirt
    this.p(K.RING, x, y + 0.35, z, 0, 0, 0, 0.4, 2, 15 * k, FLASH, 1, 1, 0);
    const C = lite ? 5 : 9; for (let i = C; i--;) { const a = (i / C) * 6.283 + rnd(0.4), s = rnd(5, 11) * k, late = i % 3 ? 0 : rnd(0.07, 0.17); this.p(K.BLAST, x + Math.cos(a) * k * (late ? 1.3 : 0.4), y + 1.2 + (late ? k * rnd(0.4, 1.8) : 0), z + Math.sin(a) * k * (late ? 1.3 : 0.4), Math.cos(a) * s, rnd(1, 9) * k, Math.sin(a) * s, rnd(0.4, 0.7), rnd(0.9, 1.6) * k, rnd(2.8, 4.4) * k, FLAME, 1, 4.2, 2); if (late) this.wait(late); }
    this.p(K.BLAST, x, y + 1.4 * k, z, 0, 5 * k, 0, 0.6, 2 * k, 4.8 * k, FLAME, 1, 2.6, 2); this.p(K.BURST, x, y + 1.6 * k, z, 0, 0, 0, 0.12, 4 * k, 7 * k, FLAME, 1, 1, 0);
    for (let i = this.n(44 * k * N); i--;) { const a = dir(), s = rnd(4, 17) * k; this.p(K.CHUNK, x, y + 0.5, z, Math.cos(a) * s, rnd(6, 18) * (0.6 + k * 0.4), Math.sin(a) * s, rnd(0.9, 1.7), rnd(0.12, 0.42) * k, 0, k > 1.2 && i % 2 ? (i % 4 ? WOOD : WOOD2) : i % 5 ? this.clod : SOOT, 1, 0.3, -21); }
    for (let i = this.n(34 * k * N); i--;) { const a = dir(), s = rnd(12, 30) * k; this.p(K.STREAK, x, y + 1, z, Math.cos(a) * s, rnd(3, 19), Math.sin(a) * s, rnd(0.3, 0.7), 0.17, rnd(1.6, 3.4), i % 3 ? GOLD : FLAME, 1, 1.4, -12); }
  }
  // Rocket exhaust, laid along the stretch it covered this frame so it never breaks into dots.
  rocket(x, y, z, dx, dy, dz, vx, vz, rate) { const l = Math.hypot(vx, vz) || 1, bx = -vx / l, bz = -vz / l, ex = x + bx * 1.5, ez = z + bz * 1.5;
    for (let i = this.n(4 * rate); i--;) { const u = Math.random(); this.p(K.PUFF, ex - dx * u, y - dy * u, ez - dz * u, bx * 5 + rnd(1.2), rnd(0.2, 1.4), bz * 5 + rnd(1.2), rnd(0.6, 1.1), 0.35, rnd(1.4, 2.3), i % 3 ? STEAM : this.dust, 0.75, 2, 0.6); }
    for (let i = this.n(5 * rate); i--;) { const u = Math.random(); this.p(K.STREAK, ex - dx * u, y - dy * u, ez - dz * u, vx * 0.35 + rnd(7), rnd(-2, 6), vz * 0.35 + rnd(7), rnd(0.25, 0.55), 0.12, rnd(0.8, 1.7), PARTY[i % 4], 1, 1.2, -9); }
    this.p(K.FIRE, ex, y, ez, vx * 0.6, 0.3, vz * 0.6, 0.18, 0.9, 0.5, FLAME, 0.9, 1, 0); }
  // One gatling round: flash at the muzzle, a hot line down the trail, a brass shell out of the side.
  gat(x, y, z, dx, dz, vx, vz, lite, k = 1) {
    this.p(K.BURST, x + dx * 0.3, y, z + dz * 0.3, vx, 0, vz, 0.065, rnd(0.9, 1.5) * k, 1.7 * k, FLAME, 1, 0.2, 0); this.p(K.STREAK, x + dx * 3, y, z + dz * 3, vx + dx * 85, 0, vz + dz * 85, 0.16, 0.15, 5, GOLD, 1, 0.1, 0);
    this.p(K.CHUNK, x - dx * 1.2, y + 0.1, z - dz * 1.2, vx * 0.95 - dz * rnd(3, 6), rnd(3, 6), vz * 0.95 + dx * rnd(3, 6), 0.75, 0.15, 0, GOLD, 1, 0.2, -20);
    if (!lite && Math.random() < 0.5) this.p(K.PUFF, x, y, z, vx * 0.9 + dx * 5, 1, vz * 0.9 + dz * 5, 0.5, 0.3, 1.3, STEAM, 0.5, 2, 0.8); }
  // Rocket Saddle: a flame out of each side and smoke trailing off.
  jets(x, y, z, fx, fz, vx, vz, dt) { for (const e of [-0.6, 0.6]) { const jx = x - fz * e - fx * 1.15, jz = z + fx * e - fz * 1.15;
    for (let i = this.n(dt * 150); i--;) this.p(K.FIRE, jx, y, jz, vx * 0.8 - fx * 7 + rnd(0.6), rnd(-0.8, 0.6), vz * 0.8 - fz * 7 + rnd(0.6), rnd(0.14, 0.26), 0.8, 0.35, Math.random() < 0.4 ? GOLD : FLAME, 0.9, 0.6, 0);
    for (let i = this.n(dt * 60); i--;) this.p(K.PUFF, jx - fx, y - 0.2, jz - fz, vx * 0.45 + rnd(1) - fz * e * 4, rnd(0.2, 1.4), vz * 0.45 + rnd(1) + fx * e * 4, rnd(0.6, 1.1), 0.4, rnd(1.7, 2.7), i % 2 ? STEAM : SOOT, 0.55, 1.4, 0.5);
    for (let i = this.n(dt * 70); i--;) this.p(K.STREAK, jx, y, jz, vx * 0.6 - fx * 9 + rnd(4), rnd(-1, 4), vz * 0.6 - fz * 9 + rnd(4), rnd(0.2, 0.4), 0.1, rnd(0.8, 1.6), GOLD, 1, 0.8, -9); } }
  // Two side attacks meet in the middle and nobody wins.
  clang(x, y, z, vx, vz, sx, sz) { this.p(K.RING, x, y - 1.2, z, vx, 0, vz, 0.4, 0.6, 9, FLASH, 1, 0.3, 0); this.p(K.BURST, x, y, z, vx, 0, vz, 0.24, 2.6, 5, FLAME, 1, 0.2, 0);
    for (let i = this.n(54); i--;) { const e = i % 2 ? 1 : -1, w = rnd(5, 20), a = rnd(9); this.p(K.STREAK, x, y, z, vx * 0.85 + sx * e * w + sz * a, rnd(-1, 12), vz * 0.85 + sz * e * w - sx * a, rnd(0.25, 0.55), 0.13, rnd(1, 2.4), i % 3 ? GOLD : FLASH, 1, 1, -16); }
    for (let i = this.n(10); i--;) this.p(K.STAR, x, y, z, vx * 0.85 + rnd(7), rnd(0, 6), vz * 0.85 + rnd(7), rnd(0.25, 0.45), rnd(0.25, 0.6), 0.1, FLASH, 1, 1, -6); }
  // Hooves clip the river on the way over a log.
  spray(x, y, z, vx, vz, rx, rz, c) { this.p(K.RING, x, y + 0.2, z, vx * 0.2, 0, vz * 0.2, 0.6, 0.8, 6, c[0], 0.9, 1, 0); for (let i = this.n(50); i--;) { const e = rnd(1); this.p(K.CHUNK, x + rx * e, y + 0.1, z + rz * e, vx * rnd(0.35, 0.85) + rx * e * 8, rnd(3, 10), vz * rnd(0.35, 0.85) + rz * e * 8, rnd(0.45, 0.85), rnd(0.1, 0.27), 0, c[i % 4 ? 0 : 1], 1, 0.4, -22); } for (let i = this.n(12); i--;) { const e = rnd(1); this.p(K.PUFF, x + rx * e, y + 0.3, z + rz * e, vx * 0.55 + rx * e * 6, rnd(1.5, 4), vz * 0.55 + rz * e * 6, rnd(0.4, 0.7), 0.4, rnd(1.6, 2.6), c[0], 0.6, 2, -2); } }
  poof(x, y, z, c = this.dust, k = 1) { for (let i = this.n(14 * k); i--;) { const a = Math.random() * 6.283, s = rnd(1.5, 6); this.p(K.PUFF, x, y + 0.6, z, Math.cos(a) * s, rnd(0.5, 4), Math.sin(a) * s, rnd(0.5, 1), 0.7, rnd(2, 3.2), c, 0.75, 3, 0.5); } }
  land(x, y, z, vx, vz, k = 1) { this.p(K.RING, x, y + 0.15, z, vx * 0.75, 0, vz * 0.75, 0.5, 1, 7 * k, this.dust, 0.85, 1.2, 0); for (let i = this.n(22 * k); i--;) { const a = Math.random() * 6.283, s = rnd(4, 9); this.p(K.PUFF, x + Math.cos(a) * 0.6, y + 0.2, z + Math.sin(a) * 0.6, vx * rnd(0.5, 0.8) + Math.cos(a) * s, rnd(0.4, 2), vz * rnd(0.5, 0.8) + Math.sin(a) * s, rnd(0.6, 1.2), 0.7, rnd(2.2, 3.6), this.dust, 0.8, 3, 0.4); } for (let i = this.n(12 * k); i--;) this.p(K.CHUNK, x, y + 0.1, z, vx * 0.7 + rnd(6), rnd(3, 8), vz * 0.7 + rnd(6), rnd(0.5, 1), rnd(0.1, 0.24), 0, this.clod, 1, 0.3, -21); }
  impact(x, y, z, vx, vz, k = 1) { this.p(K.GLOW, x, y + 1.3, z, vx * 0.4, 0, vz * 0.4, 0.18, 2 * k, 4 * k, FLASH, 0.8, 1, 0); for (let i = this.n(10 * k); i--;) this.p(K.STREAK, x, y + 1.2, z, vx * 0.5 + rnd(9), rnd(6), vz * 0.5 + rnd(9), rnd(0.15, 0.35), 0.1, rnd(0.7, 1.4), FLASH, 1, 1.5, -8); this.poof(x, y, z, this.dust, 0.6 * k); }
  shatter(x, y, z, vx, vz) { this.p(K.GLOW, x, y + 1.2, z, vx * 0.5, 0, vz * 0.5, 0.25, 3, 5, GOLD, 0.9, 1, 0); this.p(K.RING, x, y + 0.3, z, vx * 0.4, 0, vz * 0.4, 0.4, 1, 5, GOLD, 0.8, 1, 0); for (let i = this.n(20); i--;) this.p(K.CHUNK, x + rnd(0.5), y + rnd(0.5, 1.7), z + rnd(0.5), vx * rnd(0.35, 0.95) + rnd(6), rnd(2, 9), vz * rnd(0.35, 0.95) + rnd(6), rnd(0.6, 1.2), rnd(0.14, 0.42), 0, i % 3 ? WOOD : WOOD2, 1, 0.5, -20); for (let i = this.n(8); i--;) this.p(K.STAR, x + rnd(0.8), y + rnd(0.6, 2), z + rnd(0.8), vx * 0.7 + rnd(4), rnd(1, 5), vz * 0.7 + rnd(4), rnd(0.3, 0.6), rnd(0.2, 0.5), 0.1, GOLD, 1, 1, -8); }
clean(x, y, z, vx, vz) { this.p(K.RING, x, y + 0.3, z, vx * 0.6, 0, vz * 0.6, 0.4, 1, 5, GOLD, 1, 1, 0); for (let i = this.n(14); i--;) { const a = Math.random() * 6.283; this.p(K.STAR, x, y + 0.4, z, vx * rnd(0.6, 1) + Math.cos(a) * 5, rnd(1, 5), vz * rnd(0.6, 1) + Math.sin(a) * 5, rnd(0.25, 0.5), rnd(0.15, 0.45), 0.1, GOLD, 1, 1, -12); } }
  confetti(x, y, z, n = 60) { for (let i = this.n(n); i--;) this.p(K.CONFETTI, x + rnd(1), y, z + rnd(1), rnd(9), rnd(7, 17), rnd(9), rnd(2.4, 4.4), rnd(0.18, 0.36), 0.3, PARTY[Math.floor(Math.random() * PARTY.length)], 1, 1.7, -3.2); }
  devil(x, y, z, vx, vz) { for (let i = this.n(2.5); i--;) { const a = Math.random() * 6.283, r = rnd(0.6, 2.6); this.p(K.PUFF, x + Math.cos(a) * r, y + 0.3, z + Math.sin(a) * r, vx * 0.85 - Math.sin(a) * 8, rnd(1, 7), vz * 0.85 + Math.cos(a) * 8, rnd(0.5, 1.1), 0.8, rnd(2, 3.6), this.dust, 0.7, 2, 1); } for (let i = this.n(1); i--;) { const a = Math.random() * 6.283; this.p(K.CHUNK, x + Math.cos(a) * 1.5, y + 0.3, z + Math.sin(a) * 1.5, vx - Math.sin(a) * 11, rnd(5, 12), vz + Math.cos(a) * 11, rnd(0.5, 1), rnd(0.1, 0.28), 0, this.clod, 1, 0.6, -12); } }
  fuse(x, y, z) { this.p(K.STREAK, x, y, z, rnd(4), rnd(1, 5), rnd(4), rnd(0.15, 0.3), 0.07, 0.5, GOLD, 1, 1, -8); }

  // Big faint sheets of dust drifting across the trail ahead, for haze and depth.
  drift(x, y, z, wx, wz) { this.p(K.PUFF, x, y + rnd(0.6, 2.2), z, wx + rnd(1.5), rnd(0.1, 0.6), wz + rnd(1.5), rnd(2.5, 4.5), rnd(2.5, 4), rnd(7, 12), this.dust, rnd(0.1, 0.2), 0.2, 0.05); }

  beginFrame() { this.sh = 0; this.rp = 0; }
  shadow(x, y, z, yaw, w, l, fy, bank, k = 1) { // fy = rise per metre forward, bank = rise per metre right
    if (this.sh >= 64) return; const f = this._f.set(Math.sin(yaw), fy, Math.cos(yaw)), r = this._a.set(-Math.cos(yaw), bank, Math.sin(yaw)); f.multiplyScalar(l * k); r.multiplyScalar(-w * k); this._m.makeBasis(r, this._b.set(0, 1, 0), f).setPosition(x, y + 0.1, z); this.shadows.setMatrixAt(this.sh++, this._m);
  }
  seg(ax, ay, az, bx, by, bz) { const a = this._a.set(ax, ay, az), b = this._b.set(bx, by, bz), d = this._v.subVectors(b, a), l = d.length() || 0.01; this._q.setFromUnitVectors(this._up, d.multiplyScalar(1 / l)); this._m.compose(a.add(b).multiplyScalar(0.5), this._q, this._s.set(1, l * 1.03, 1)); if (this.rp < this.ropes.instanceMatrix.count) this.ropes.setMatrixAt(this.rp++, this._m); }
  rope(ax, ay, az, bx, by, bz, t, throwK) { // throwK 0..1 while the loop is still flying out
    const N = this.SEG, dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, k = Math.min(1, throwK), tx = ax + dx * k, ty = ay + (by - ay) * k + Math.sin(k * Math.PI) * 2.5, tz = az + dz * k; let px = ax, py = ay, pz = az;
    for (let i = 1; i <= N; i++) { const q = i / N, w = Math.sin(q * 9 - t * 26) * 0.28 * Math.sin(q * Math.PI) * (1.6 - k), y = ay + (ty - ay) * q + Math.sin(q * Math.PI) * (k < 1 ? 1.2 : -0.35) + w * 0.6, x = ax + (tx - ax) * q + nx * w, z = az + (tz - az) * q + nz * w; this.seg(px, py, pz, x, y, z); px = x; py = y; pz = z; }
    const R = k < 1 ? 1.1 : 0.62, tilt = k < 1 ? 0.35 : 0.12; let ox, oy, oz; for (let i = 0; i <= 10; i++) { const a = (i / 10) * 6.283 + t * (k < 1 ? 18 : 0), x = tx + Math.cos(a) * R, z = tz + Math.sin(a) * R, y = ty + Math.sin(a) * R * tilt; if (i) this.seg(ox, oy, oz, x, y, z); ox = x; oy = y; oz = z; }
  }
  endFrame() { this.shadows.count = this.sh; this.shadows.instanceMatrix.needsUpdate = true; this.ropes.count = this.rp; this.ropes.instanceMatrix.needsUpdate = true; this.flush(); }
  dispose() { for (const o of [...this.group.children, this.overlay]) { o.geometry.dispose(); o.material.dispose(); } this.noise.dispose(); this.shTex.dispose(); }
}
export const LEVEL = [rgb('#ffffff'), rgb('#3fb4ff'), rgb('#ff7a1a'), rgb('#ffd23a')];
const FLAME = rgb('#ff7a22'), GOLD = rgb('#ffc832'), FLASH = rgb('#ffe2a0'), WIND = rgb('#a8e8ff'), SCRUB = rgb('#7d8046'), WOOD = rgb('#a8692f'), WOOD2 = rgb('#6b3d1a'), SOOT = rgb('#3a322e'), STEAM = rgb('#e8e2d8');
const STARS = ['#ffd84a', '#fff3b0', '#ff9d2e', '#7fe3ff'].map(rgb), PARTY = ['#e5382e', '#ffb81f', '#17b890', '#2f8cff', '#ff6fae', '#f7f1e3'].map(rgb);

// Lens pass: smears the edges of the frame at speed and darkens the corners. Used for one or two views.
export class Lens {
  constructor() {
    this.rt = null; this.scene = new THREE.Scene(); this.cam = new THREE.Camera();
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tex: { value: null }, amt: { value: 0 }, c: { value: new THREE.Vector2(0.5, 0.56) }, asp: { value: 1.6 }, seed: { value: 0 }, dep: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 0.25 }, far: { value: 2600 }, cell: { value: 5 }, ink: { value: 1.4 }, ...Object.fromEntries(['hz', 'hs', 'ho', 'hb', 'tint'].map((k) => [k, { value: new THREE.Color('#888') }])), hd: { value: new THREE.Vector3(100, 500, 0) }, ms: { value: new THREE.Vector3(0, 0, 30) }, sd: { value: new THREE.Vector3(0, 1, 0) }, sat: { value: 1.28 }, shade: { value: 0 }, t: { value: 0 }, cw: { value: new THREE.Matrix4() }, tn: { value: new THREE.Vector2() }, glow: { value: null }, sunC: { value: new THREE.Color() }, lo: { value: new THREE.Color(1, 1, 1) }, hi: { value: new THREE.Color(1, 1, 1) }, gk: { value: new THREE.Vector4(0, 0, 0, 0) }, on: { value: 0 }, fore: { value: 0 }, ev: { value: 1 } }, vertexShader: 'varying vec2 uv0; void main(){ uv0=position.xy+0.5; gl_Position=vec4(position.xy*2.0,0.0,1.0); }',
      fragmentShader: `varying vec2 uv0; uniform sampler2D tex; uniform vec2 c; uniform float amt,asp,seed,near,far,cell,ink; uniform sampler2D dep; uniform vec2 px, tn; uniform vec3 hz,hs,ho,hb,hd,ms,sd,tint; uniform float sat,shade,t,on,fore,ev; uniform mat4 cw; uniform sampler2D glow; uniform vec3 sunC,lo,hi; uniform vec4 gk; // gk = glow, shafts, grade, lift
        float z(vec2 q){ float d=texture2D(dep,q).x; return min(1700.0, near*far/(far-d*(far-near))); }
        float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
        void main(){ vec2 u=uv0;
          vec2 d=u-c; float r=length(d*vec2(asp*0.62,0.8)), m=smoothstep(0.2,0.62,r)*amt; vec3 col=vec3(0.0);
          if(m<0.002){ col=texture2D(tex,u).rgb; } else { float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+seed)*43758.5453); for(int i=0;i<12;i++){ float k=(float(i)+j)/12.0-0.35; col+=min(texture2D(tex,u-d*k*m).rgb,vec3(6.0)); } col/=12.0; }
          float d0=z(u), raw=texture2D(dep,u).x, fz=0.0; vec2 q=(u-0.5)*2.0; // the air: cloud shadows sliding over the land, mist lying in the low ground, and haze that swallows the distance
          if(raw<0.99999){ float zz=near*far/(far-raw*(far-near)); vec3 ray=mat3(cw)*vec3((u*2.0-1.0)*tn,-1.0), wp=cw[3].xyz+ray*zz; float len=length(ray), dist=zz*len, toSun=max(0.0,dot(ray/len,sd));
            vec2 cp=wp.xz*0.0042+vec2(t*0.012,t*0.007); float cs=nn(cp)*0.65+nn(cp*2.3+5.0)*0.35; col*=mix(1.0,1.0-shade,smoothstep(0.5,0.6,cs)*smoothstep(14.0,60.0,dist));
            fz=hd.z*(1.0-exp(-max(0.0,dist-hd.x)/hd.y))*(1.0-0.14*smoothstep(500.0,1000.0,dist)); float lie=ms.y*(1.0+0.7*pow(toSun,3.0))*exp(-max(0.0,wp.y-ms.x)/ms.z)*(1.0-exp(-max(0.0,dist-26.0)/150.0))*(0.45+0.75*nn(wp.xz*0.013+vec2(t*0.05,0.0))); fz=1.0-(1.0-fz)*(1.0-min(lie,0.8)*0.75);
            float side=dot(ray.xz,sd.xz)/(length(ray.xz)*length(sd.xz)+0.001), up=smoothstep(10.0,190.0,wp.y); vec3 air=mix(mix(ho,hz,smoothstep(-0.9,0.35,side)),hb,up*0.7); col=mix(col,mix(air,hs,pow(toSun,5.0)*0.62),fz); }
          float edge=smoothstep(0.42,1.35,length(vec2(q.x*0.95,(q.y-0.22)*0.95))); col*=mix(vec3(1.0),lo*0.45,edge*fore*(1.0-smoothstep(25.0,170.0,d0))); // the near edges of the frame fall into shade, so the trail and the distance are where the light is
          if(on>0.5){ vec4 gl=texture2D(glow,u); col+=gl.rgb*gk.x+sunC*gl.a*gk.y*(raw>0.99999?0.12:mix(0.3,1.0,smoothstep(5.0,70.0,d0))); } col*=ev;
          col*=1.0-0.26*smoothstep(0.55,1.5,length(q)); gl_FragColor=vec4(col,1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          vec3 k=gl_FragColor.rgb; float l=dot(k,vec3(0.3,0.59,0.11)); k=clamp(mix(vec3(l),k,sat),0.0,1.0); k=mix(k,k*0.8+tint*0.2,(1.0-smoothstep(0.0,0.4,l))*0.6); { float strong=max(k.r,max(k.g,k.b)); strong=(strong-min(k.r,min(k.g,k.b)))/max(strong,0.05); k=mix(k,k*mix(lo,hi,smoothstep(0.1,0.72,l)),gk.z*(1.0-0.7*smoothstep(0.35,0.8,strong))); } /* strong colours, which is to say riders and items, keep their own */ k+=lo*gk.w*(1.0-l)*(1.0-l); // shade one way, light the other: the film grade
          float open=raw<0.99999?1.0-smoothstep(60.0,420.0,d0):0.0; /* 1 = close by and drawn, 0 = far off or sky and painted: smooth, no steps, dots or lines */ float st=6.0, ql=(floor(l*st)+smoothstep(0.35,0.65,fract(l*st)))/st; k*=mix(1.0,ql/max(l,0.02),0.55*open); // flat steps of ink
          vec2 g=mat2(0.8,0.6,-0.6,0.8)*gl_FragCoord.xy/cell; float dotr=length(fract(g)-0.5), want=0.5*smoothstep(0.42,0.04,l); k=mix(k,k*0.5,(1.0-smoothstep(want-0.1,want+0.1,dotr))*step(0.02,want)*(1.0-fz)*open); if(open<1.0) k+=(hh(gl_FragCoord.xy+floor(seed*8.0))-0.5)*0.012; k*=0.988+0.024*hh(floor(gl_FragCoord.xy*0.5)+floor(seed*8.0)); // dots in the shadows
          vec2 o=px*ink*mix(0.6,1.0,1.0-smoothstep(20.0,140.0,d0)); float a=z(u+vec2(o.x,0.0)),b=z(u-vec2(o.x,0.0)),c2=z(u+vec2(0.0,o.y)),e=z(u-vec2(0.0,o.y));
          float ed=max(abs(a+b-2.0*d0),abs(c2+e-2.0*d0))/d0; float line=smoothstep(0.035,0.09,ed)*mix(1.0,0.0,smoothstep(24.0,200.0,min(d0,min(min(a,b),min(c2,e))))); k=mix(k,k*0.25+vec3(0.03,0.015,0.02),line*0.97*(1.0-fz*0.85));
          gl_FragColor=vec4(k,1.0);
        }` });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat); m.frustumCulled = false; this.scene.add(m); this.quad = m;
    // The light picture, a quarter of the size: what is bright enough to glow, and in alpha the shafts, which is how much open sky lies between here and the sun. Then softened twice.
    const V = 'varying vec2 u; void main(){ u=position.xy+0.5; gl_Position=vec4(position.xy*2.0,0.0,1.0); }', M = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms, vertexShader: V, fragmentShader });
    this.pick = M({ tex: this.mat.uniforms.tex, dep: this.mat.uniforms.dep, px: this.mat.uniforms.px, sp: { value: new THREE.Vector3() }, asp: this.mat.uniforms.asp, thr: { value: 1.5 }, seed: this.mat.uniforms.seed }, `varying vec2 u; uniform sampler2D tex, dep; uniform vec2 px; uniform vec3 sp; uniform float thr, asp, seed;
      vec3 br(vec2 p){ vec3 c=min(texture2D(tex,p).rgb,vec3(5.0)); float b=max(c.r,max(c.g,c.b)); return c*smoothstep(thr,thr*1.9,b); }
      void main(){ vec3 c=(br(u+px*vec2(1.0,1.0))+br(u+px*vec2(-1.0,1.0))+br(u+px*vec2(1.0,-1.0))+br(u-px))*0.25; if(texture2D(dep,u).x>0.99999) c*=0.4; float a=0.0;
        if(sp.z>0.001){ vec2 d=sp.xy-u; float len=length(d*vec2(asp,1.0)), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))); vec2 st=d*min(1.0,1.1/max(len,0.001))/14.0; for(int i=0;i<14;i++){ vec2 p=u+st*(float(i)+j); if(p.x>0.0&&p.x<1.0&&p.y>0.0&&p.y<1.0) a+=step(0.99999,texture2D(dep,p).x)*exp(-length((sp.xy-p)*vec2(asp,1.0))*2.6); } a=a/14.0*2.4; a=a*a/(0.35+a)*exp(-len*0.9)*sp.z*2.0; }
        gl_FragColor=vec4(c,a); }`);
    this.soft = M({ tex: { value: null }, st: { value: new THREE.Vector2() } }, 'varying vec2 u; uniform sampler2D tex; uniform vec2 st; void main(){ vec4 c=texture2D(tex,u)*0.227; c+=(texture2D(tex,u+st*1.385)+texture2D(tex,u-st*1.385))*0.316; c+=(texture2D(tex,u+st*3.231)+texture2D(tex,u-st*3.231))*0.0705; gl_FragColor=c; }');
    this.g = null; this._s = new THREE.Vector3();
  }
  look(l) { // a trail's light: see light.js. Colours keep their hue but not their weight, so the grade never dims the picture
    const u = this.mat.uniforms, even = (c, h) => { c.set(h).convertLinearToSRGB(); return c.multiplyScalar(1 / Math.max(0.05, 0.3 * c.r + 0.59 * c.g + 0.11 * c.b)); }; u.on.value = 0; u.fore.value = l ? l.fore : 0; u.gk.value.set(l ? l.glow[0] : 0, l ? l.shaft : 0, l ? l.grade * 0.8 : 0, l ? l.lift : 0); if (l) { even(u.lo.value, l.lo); even(u.hi.value, l.hi); this.pick.uniforms.thr.value = l.glow[1]; }
  }
  light(R, cam, sun) { // sun = which way it lies. Leaves the glow in uniforms.glow
    const W = Math.max(8, this.rt.width >> 2), H = Math.max(8, this.rt.height >> 2); if (!this.g) this.g = [0, 1].map(() => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false })); if (this.g[0].width !== W || this.g[0].height !== H) for (const t of this.g) t.setSize(W, H);
    const s = this._s, sp = this.pick.uniforms.sp.value, G = this.g, u = this.soft.uniforms; s.copy(sun).transformDirection(cam.matrixWorldInverse); const f = -s.z; if (f > 0.12) { s.copy(sun).multiplyScalar(1e3).add(cam.position).project(cam); sp.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, Math.min(1, (f - 0.12) * 2.2)); } else sp.set(0, 0, 0);
    this.quad.material = this.pick; R.setRenderTarget(G[0]); R.render(this.scene, this.cam); this.quad.material = this.soft; for (let w = 1; w < 3; w += 1.6) for (let k = 0; k < 2; k++) { u.tex.value = G[k].texture; u.st.value.set(k ? 0 : w / W, k ? w / H : 0); R.setRenderTarget(G[1 - k]); R.render(this.scene, this.cam); }
    this.mat.uniforms.ev.value *= 1 - 0.3 * sp.z * this.mat.uniforms.gk.value.y; /* squint: facing the sun, everything else goes a little dark against it */ this.quad.material = this.mat; this.mat.uniforms.glow.value = G[0].texture;
  }
  air(a) { const u = this.mat.uniforms; if (a) for (const k in a) u[k].value = a[k]; else { u.hd.value.set(100, 500, 0); u.ms.value.y = 0; u.shade.value = 0; u.sat.value = 1.28; } }
  target(w, h) { if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.mat.uniforms.dep.value = this.rt.depthTexture; this.mat.uniforms.tex.value = this.rt.texture; } else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h); return this.rt; }
  dispose() { this.rt?.dispose(); this.g?.forEach((t) => t.dispose()); this.mat.dispose(); this.pick.dispose(); this.soft.dispose(); }
}
