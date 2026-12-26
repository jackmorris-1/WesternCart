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
uniform float uTime; uniform vec3 uLight;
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
  vec3 col = a2.xyz; if (kind == 0.0 || kind == 1.0 || kind == 5.0) col *= uLight;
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
  else if (vKind < 4.5) { float n = texture2D(uNoise, vUv * 1.3 + vSeed).r, w = 0.10 + 0.22 * (1.0 - vT); a = smoothstep(w, 0.0, abs(r - 0.86 + (n - 0.5) * 0.16)) * vCol.a * (1.0 - vT); add = 0.35; }
  else if (vKind < 5.5) { if (abs(q.x) > 0.55) discard; a = vCol.a * (1.0 - smoothstep(0.85, 1.0, vT)); }
  else if (vKind < 6.5) { float s = max(0.0, 1.0 - r); a = (pow(s, 3.0) + 0.05 * s / (abs(q.x * q.y) * 14.0 + 0.05)) * vCol.a * sin(vT * 3.1416); add = 1.0; }
  else if (vKind < 7.5) { a = pow(max(0.0, 1.0 - r), 2.0) * vCol.a * (1.0 - vT); add = 1.0; }
  else if (vKind < 8.5) { // drawn fireball: flat steps from white hot to soot, an ink edge, and holes eaten through it at the end
    float n = texture2D(uNoise, vUv * 0.5 + vec2(vSeed, vSeed * 2.7) + vT * 0.12).r, an = atan(q.y, q.x), R = 0.72 + 0.13 * abs(sin(an * 3.5 + vSeed * 9.0)) + (n - 0.5) * 0.22, hole = n - (vT - 0.5) * 1.7; if (r > R || (vT > 0.5 && hole < 0.12)) discard;
    float heat = 1.12 - vT * 1.75 - r / R * 0.5 + (n - 0.5) * 0.75; col = heat > 0.62 ? vec3(2.4, 2.2, 1.6) : heat > 0.3 ? vec3(1.9, 1.15, 0.14) : heat > 0.0 ? vCol.rgb * 1.5 : heat > -0.3 ? vCol.rgb * vec3(0.5, 0.2, 0.25) : vec3(0.05, 0.03, 0.045);
    if (r > R - 0.085 || (vT > 0.5 && hole < 0.19)) col = vec3(0.012, 0.003, 0.012); a = vCol.a * (1.0 - smoothstep(0.9, 1.0, vT)); }
  else { // comic flash: a jagged star, ink outside, white inside
    float w = fract((atan(q.y, q.x) / 6.28318 + 0.5) * 12.0), id = floor((atan(q.y, q.x) / 6.28318 + 0.5) * 12.0), R = 0.4 + 0.58 * (1.0 - 2.0 * abs(w - 0.5)) * (0.55 + 0.45 * fract(sin(id * 91.7 + vSeed * 40.0) * 437.5)); if (r > R) discard;
    col = r > R * 0.86 ? vec3(0.012, 0.003, 0.012) : r > R * 0.62 ? vCol.rgb * 1.5 : r > R * 0.4 ? vec3(1.9, 1.3, 0.2) : vec3(2.4, 2.3, 2.0); a = vCol.a * (1.0 - smoothstep(0.75, 1.0, vT)); }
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
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uLight: { value: this.light }, uNoise: { value: this.noise } } });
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

    // Full-screen speed lines, one draw per view.
    this.om = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uAmt: { value: 0 }, uTime: this.pm.uniforms.uTime, uAspect: { value: 1.6 }, uCol: { value: new THREE.Color('#fff') }, uHit: { value: 0 }, uImp: { value: new THREE.Vector4(9, 0, 0, 0) }, uIC: { value: new THREE.Vector2() }, uArm: { value: 0 }, uICol: { value: new THREE.Color('#fff') }, uFlash: { value: 0 }, uC: { value: new THREE.Vector2(0, 0.08) } },
      vertexShader: 'varying vec2 vP; void main(){ vP=position.xy*2.0; gl_Position=vec4(vP,0.0,1.0); }',
      fragmentShader: `varying vec2 vP; uniform float uAmt,uTime,uAspect,uHit,uFlash,uArm; /* uArm: 0 plain hit, 1 a weapon (stay out of its way), 2 a blade */ uniform vec3 uCol,uICol; uniform vec2 uC,uIC; uniform vec4 uImp; // uImp: age, strength, seed, direction
        float h(float n){ return fract(sin(n*127.1)*43758.5453); }
        // A comic-book hit: ink and colour wedges rushing out of the contact point, a jagged star, and one hard slash along the blow.
        vec4 over(vec4 a, vec4 b){ float A=b.a+a.a*(1.0-b.a); return vec4((b.rgb*b.a+a.rgb*a.a*(1.0-b.a))/max(A,0.001),A); }
        vec4 impact(){ float age=uImp.x, k=uImp.y, sd=uImp.z; if(age>0.5||k<=0.0) return vec4(0.0);
          vec2 q=(vP-uIC)*vec2(uAspect,1.0); float r=length(q), an=atan(q.y,q.x)/6.28318+0.5; vec4 o=vec4(0.0); vec3 ink=vec3(0.03,0.01,0.03), pale=vec3(1.0,0.97,0.88), hot=mix(uICol,vec3(1.0,0.62,0.05),0.25);
          float tk=floor(age*24.0), life=1.0-smoothstep(0.2,0.44,age);
          for(int i=0;i<2;i++){ float n=i==0?34.0:61.0, id=floor(an*n), f=abs(fract(an*n)-0.5), s=h(id+sd*13.0+tk*3.0+float(i)*51.0), inner=mix(0.3,1.15,smoothstep(0.0,0.4,age))+0.55*h(id*2.3+sd)+(uArm>0.5?0.42:0.0), w=mix(0.05,0.5,smoothstep(inner,inner+1.5,r));
            float a=step(1.0-0.62*min(1.0,k),s)*smoothstep(w,w-0.08,f)*step(inner,r)*life; vec3 c=s>0.86?pale:s>0.66?hot:ink; o=over(o,vec4(c,a*min(1.0,k+0.15))); }
          float pop=1.0-pow(1.0-clamp(age/0.08,0.0,1.0),3.0), shut=1.0-smoothstep(0.15,0.27,age), n=13.0, a0=an+sd*0.37+age*0.12, id=floor(a0*n), tooth=1.0-2.0*abs(fract(a0*n)-0.5), len=0.62+0.6*h(id+sd), R=(uArm>0.5?0.27:0.5)*k*pop*shut*(0.42+0.58*tooth*len);
          if(R>0.005){ o=over(o,vec4(ink,smoothstep(R*1.16+0.012,R*1.16,r))); o=over(o,vec4(hot,smoothstep(R+0.006,R,r))); o=over(o,vec4(1.0,0.82,0.16,smoothstep(R*0.78+0.006,R*0.78,r))); o=over(o,vec4(pale,smoothstep(R*0.55+0.006,R*0.55,r))); }
          vec2 dir=vec2(cos(uImp.w),sin(uImp.w)), nn=vec2(-dir.y,dir.x); float al=dot(q,dir), pr=abs(dot(q,nn)+0.05*al*al), L=1.9*k*pop, wd=(uArm>1.5?0.034:uArm>0.5?0.0:0.075)*k*(1.0-smoothstep(0.06,0.24,age))*max(0.0,1.0-abs(al)/L);
          if(wd>0.002){ o=over(o,vec4(ink,smoothstep(wd*1.7+0.004,wd*1.7,pr))); o=over(o,vec4(pale,smoothstep(wd+0.004,wd,pr))); }
          return o; }
        void main(){ vec2 p=(vP-uC)*vec2(uAspect,1.0); float r=length(p)/length(vec2(uAspect,1.0)), an=(atan(p.y,p.x)/6.28318+0.5), a=0.0;
          for(int i=0;i<2;i++){ float n=i==0?70.0:128.0, id=floor(an*n), f=fract(an*n)-0.5, tk=floor(uTime*(i==0?13.0:19.0)+h(id)*7.0), s=h(id+tk*17.0+float(i)*91.0);
            float inner=0.5+0.38*h(id*3.1+tk); a+=step(0.62,s)*smoothstep(0.5,0.05,abs(f)/(0.25+r*0.75))*smoothstep(inner,inner+0.45,r)*(i==0?0.6:0.45); }
          a*=uAmt; float v=smoothstep(0.55,1.05,r); vec3 c=uCol; float hit=v*uHit*0.55; float A=clamp(a+hit,0.0,0.85); c=mix(c,vec3(0.75,0.08,0.03),hit/(A+0.001)); vec4 o=over(vec4(c,A),impact()); o=over(vec4(1.0,0.95,0.82,uFlash),o); if(o.a<0.004) discard; gl_FragColor=o; }` });
    this.overlay = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.om); this.overlay.frustumCulled = false; this.overlay.renderOrder = 100; this.lens = new THREE.Scene(); this.lens.add(this.overlay);
    this.setTheme({ dust: '#d9a066', dust2: '#8a5a34' });
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._s = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0); this._f = new THREE.Vector3(); this._e = new THREE.Euler();
  }
  setTheme(t, sun, hemi) {
    this.theme = t; this.dust = rgb(t.dust || '#d9a066'); this.clod = rgb(t.dust2 || '#8a5a34').map((c) => c * 0.55);
    this.haze = this.dust.map((c) => c + (1 - c) * 0.3); // airborne dust catches more light than the ground
    if (sun && hemi) { const s = sun.color, si = sun.intensity * 0.55 / Math.PI, h = hemi.color, hi = hemi.intensity / Math.PI; this.light.set(s.r * si + h.r * hi, s.g * si + h.g * hi, s.b * si + h.b * hi); }
  }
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
  boostPop(x, y, z, vx, vz, c) { this.p(K.RING, x, y + 0.25, z, vx * 0.8, 0, vz * 0.8, 0.45, 1, 7.5, c, 0.9, 0.5, 0); this.p(K.GLOW, x, y + 0.9, z, vx * 0.95, 0, vz * 0.95, 0.25, 3, 6, c, 0.7, 0.2, 0); for (let i = this.n(14); i--;) { const a = Math.random() * 6.283; this.p(K.STREAK, x, y + rnd(0.3, 1.2), z, vx * 0.85 + Math.cos(a) * rnd(4, 11), rnd(1, 7), vz * 0.85 + Math.sin(a) * rnd(4, 11), rnd(0.25, 0.5), 0.1, rnd(0.8, 1.8), c, 1, 1, -10); } }
  wind(x, y, z, vx, vz, rx, rz) { const s = Math.random() < 0.5 ? -1 : 1, o = rnd(1.0, 1.9); this.p(K.STREAK, x + rx * s * o + vx * 0.07, y + rnd(0.5, 2.5), z + rz * s * o + vz * 0.07, vx * 0.74, rnd(0.4), vz * 0.74, rnd(0.2, 0.36), 0.09, rnd(2.5, 5), WIND, 0.55, 0.1, 0); }
  star(x, y, z, vx, vz, t) { const c = STARS[Math.floor(t * 9) % 4]; if (Math.random() < 0.7 * this.dens + 0.2) this.p(K.STAR, x + rnd(1.0), y + rnd(0.3, 2.6), z + rnd(1.0), vx * 0.82, rnd(0.5, 2), vz * 0.82, rnd(0.35, 0.7), rnd(0.5, 1.1), 0.2, c, 1, 0.5, 0); if (Math.random() < 0.4 * this.dens) this.p(K.FIRE, x, y + 0.9, z, vx * 0.88, 1, vz * 0.88, 0.35, 1.4, 2.1, c, 0.35, 1, 0); }
  smoke(x, y, z, vx, vz, dark) { this.p(K.PUFF, x, y, z, vx + rnd(0.5), rnd(3, 5), vz + rnd(0.5), rnd(0.9, 1.6), 0.5, rnd(2.4, 3.6), dark ? SOOT : STEAM, 0.75, 1.4, 1.2); }
  fling(x, y, z, vx, vz, sx, sz, c) { for (let i = this.n(9); i--;) this.p(K.STREAK, x + rnd(0.5), y + rnd(0.3, 2.7), z + rnd(0.5), vx * 0.8 + sx * rnd(5, 12), rnd(1.5), vz * 0.8 + sz * rnd(5, 12), rnd(0.16, 0.34), 0.12, rnd(1.6, 3.4), Math.random() < 0.4 ? FLASH : c, 1, 0.6, 0); }
  // A blow lands: a ball of light, long shards thrown along the blow, two shock rings and a bank of dust.
  wham(x, y, z, vx, vz, sx, sz, c, k = 1) {
    this.p(K.GLOW, x, y + 1.4, z, vx, 0, vz, 0.22, 3 * k, 7 * k, FLASH, 1, 0.4, 0); this.p(K.STAR, x, y + 1.5, z, vx, 0, vz, 0.26, 7 * k, 2, FLASH, 1, 0.4, 0);
    for (const [t, a, b, q] of [[0.32, 0.6, 9, FLASH], [0.5, 0.4, 13, c]]) this.p(K.RING, x, y + 0.3, z, vx * 0.7, 0, vz * 0.7, t, a, b * k, q, 1, 0.4, 0);
    for (let i = this.n(46 * k); i--;) { const w = rnd(4, 20), a = Math.random() * 6.283; this.p(K.STREAK, x, y + rnd(0.7, 2), z, vx * 0.7 + sx * w + Math.cos(a) * 6, rnd(-1, 9), vz * 0.7 + sz * w + Math.sin(a) * 6, rnd(0.2, 0.5), 0.13, rnd(1.1, 2.6), i % 3 ? c : FLASH, 1, 1.6, -9); }
    for (let i = this.n(16 * k); i--;) this.p(K.CHUNK, x, y + 0.5, z, vx * 0.6 + sx * rnd(2, 9) + rnd(4), rnd(4, 10), vz * 0.6 + sz * rnd(2, 9) + rnd(4), rnd(0.6, 1), 0.2, 0, i % 2 ? c : SOOT, 1, 0.4, -22); this.poof(x, y, z, this.dust, 0.9 * k); }
  // Flash, inked fireball that pops twice, shock ring along the ground, debris on arcs, then a column of smoke. k = 1 dynamite, 1.6 keg.
  explode(x, y, z, k = 1, lite = false) {
    const N = lite ? 0.6 : 1, dir = () => Math.random() * 6.283;
    for (let i = this.n(26 * k * N); i--;) { const a = dir(), s = rnd(2, 9) * k; this.p(K.PUFF, x, y + 0.8, z, Math.cos(a) * s, rnd(3, 12) * k, Math.sin(a) * s, rnd(1.4, 2.6), rnd(1.2, 2), rnd(4, 6.5) * k, i % 3 ? SOOT : this.dust, 0.75, 2.4, 0.9); }
    for (let i = this.n(20 * k * N); i--;) { const a = dir(), s = rnd(13, 24) * k; this.p(K.PUFF, x, y + 0.4, z, Math.cos(a) * s, rnd(0.4, 2), Math.sin(a) * s, rnd(0.7, 1.2), 0.9, rnd(2.8, 4.4) * k, this.dust, 0.8, 3.4, 0.4); } // dust skirt
    this.p(K.RING, x, y + 0.35, z, 0, 0, 0, 0.55, 2, 25 * k, FLASH, 1, 1, 0); this.p(K.RING, x, y + 0.45, z, 0, 0, 0, 0.8, 1, 17 * k, FLAME, 1, 1, 0); this.p(K.GLOW, x, y + 1.6, z, 0, 0, 0, 0.3, 15 * k, 24 * k, FLASH, 0.9, 1, 0);
    const C = lite ? 5 : 9; for (let i = C; i--;) { const a = (i / C) * 6.283 + rnd(0.4), s = rnd(5, 11) * k, late = i % 3 ? 0 : rnd(0.07, 0.17); this.p(K.BLAST, x + Math.cos(a) * k * (late ? 1.3 : 0.4), y + 1.2 + (late ? k * rnd(0.4, 1.8) : 0), z + Math.sin(a) * k * (late ? 1.3 : 0.4), Math.cos(a) * s, rnd(1, 9) * k, Math.sin(a) * s, rnd(0.55, 0.95), rnd(1, 1.8) * k, rnd(3.6, 5.6) * k, FLAME, 1, 4.2, 2); if (late) this.wait(late); }
    this.p(K.BLAST, x, y + 1.4 * k, z, 0, 5 * k, 0, 0.8, 2.4 * k, 6.6 * k, FLAME, 1, 2.6, 2); this.p(K.BURST, x, y + 1.6 * k, z, 0, 0, 0, 0.17, 6 * k, 11 * k, FLAME, 1, 1, 0);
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
    for (let i = this.n(10); i--;) this.p(K.STAR, x, y, z, vx * 0.85 + rnd(7), rnd(0, 6), vz * 0.85 + rnd(7), rnd(0.35, 0.6), rnd(0.7, 1.2), 0.2, FLASH, 1, 1, -6); }
  // Hooves clip the river on the way over a log.
  spray(x, y, z, vx, vz, rx, rz, c) { this.p(K.RING, x, y + 0.2, z, vx * 0.2, 0, vz * 0.2, 0.6, 0.8, 6, c[0], 0.9, 1, 0); for (let i = this.n(50); i--;) { const e = rnd(1); this.p(K.CHUNK, x + rx * e, y + 0.1, z + rz * e, vx * rnd(0.35, 0.85) + rx * e * 8, rnd(3, 10), vz * rnd(0.35, 0.85) + rz * e * 8, rnd(0.45, 0.85), rnd(0.1, 0.27), 0, c[i % 4 ? 0 : 1], 1, 0.4, -22); } for (let i = this.n(12); i--;) { const e = rnd(1); this.p(K.PUFF, x + rx * e, y + 0.3, z + rz * e, vx * 0.55 + rx * e * 6, rnd(1.5, 4), vz * 0.55 + rz * e * 6, rnd(0.4, 0.7), 0.4, rnd(1.6, 2.6), c[0], 0.6, 2, -2); } }
  poof(x, y, z, c = this.dust, k = 1) { for (let i = this.n(14 * k); i--;) { const a = Math.random() * 6.283, s = rnd(1.5, 6); this.p(K.PUFF, x, y + 0.6, z, Math.cos(a) * s, rnd(0.5, 4), Math.sin(a) * s, rnd(0.5, 1), 0.7, rnd(2, 3.2), c, 0.75, 3, 0.5); } }
  land(x, y, z, vx, vz, k = 1) { this.p(K.RING, x, y + 0.15, z, vx * 0.75, 0, vz * 0.75, 0.5, 1, 7 * k, this.dust, 0.85, 1.2, 0); for (let i = this.n(22 * k); i--;) { const a = Math.random() * 6.283, s = rnd(4, 9); this.p(K.PUFF, x + Math.cos(a) * 0.6, y + 0.2, z + Math.sin(a) * 0.6, vx * rnd(0.5, 0.8) + Math.cos(a) * s, rnd(0.4, 2), vz * rnd(0.5, 0.8) + Math.sin(a) * s, rnd(0.6, 1.2), 0.7, rnd(2.2, 3.6), this.dust, 0.8, 3, 0.4); } for (let i = this.n(12 * k); i--;) this.p(K.CHUNK, x, y + 0.1, z, vx * 0.7 + rnd(6), rnd(3, 8), vz * 0.7 + rnd(6), rnd(0.5, 1), rnd(0.1, 0.24), 0, this.clod, 1, 0.3, -21); }
  impact(x, y, z, vx, vz, k = 1) { this.p(K.GLOW, x, y + 1.3, z, vx * 0.4, 0, vz * 0.4, 0.18, 2 * k, 4 * k, FLASH, 0.8, 1, 0); for (let i = this.n(10 * k); i--;) this.p(K.STREAK, x, y + 1.2, z, vx * 0.5 + rnd(9), rnd(6), vz * 0.5 + rnd(9), rnd(0.15, 0.35), 0.1, rnd(0.7, 1.4), FLASH, 1, 1.5, -8); this.poof(x, y, z, this.dust, 0.6 * k); }
  shatter(x, y, z, vx, vz) { this.p(K.GLOW, x, y + 1.2, z, vx * 0.5, 0, vz * 0.5, 0.25, 3, 5, GOLD, 0.9, 1, 0); this.p(K.RING, x, y + 0.3, z, vx * 0.4, 0, vz * 0.4, 0.4, 1, 5, GOLD, 0.8, 1, 0); for (let i = this.n(20); i--;) this.p(K.CHUNK, x + rnd(0.5), y + rnd(0.5, 1.7), z + rnd(0.5), vx * rnd(0.35, 0.95) + rnd(6), rnd(2, 9), vz * rnd(0.35, 0.95) + rnd(6), rnd(0.6, 1.2), rnd(0.14, 0.42), 0, i % 3 ? WOOD : WOOD2, 1, 0.5, -20); for (let i = this.n(8); i--;) this.p(K.STAR, x + rnd(0.8), y + rnd(0.6, 2), z + rnd(0.8), vx * 0.7 + rnd(4), rnd(1, 5), vz * 0.7 + rnd(4), rnd(0.4, 0.8), rnd(0.6, 1.1), 0.2, GOLD, 1, 1, -4); }
  clean(x, y, z, vx, vz) { this.p(K.RING, x, y + 0.3, z, 0, 0, 0, 0.55, 1, 7, GOLD, 1, 1, 0); this.p(K.GLOW, x, y + 1, z, 0, 0, 0, 0.35, 4, 6, GOLD, 0.9, 1, 0); for (let i = this.n(16); i--;) { const a = Math.random() * 6.283; this.p(K.STAR, x, y + 1, z, vx * rnd(0.3, 0.9) + Math.cos(a) * 5, rnd(2, 7), vz * rnd(0.3, 0.9) + Math.sin(a) * 5, rnd(0.4, 0.9), rnd(0.5, 1.2), 0.2, GOLD, 1, 1, -6); } }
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
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tex: { value: null }, amt: { value: 0 }, c: { value: new THREE.Vector2(0.5, 0.56) }, asp: { value: 1.6 }, seed: { value: 0 }, dep: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 0.25 }, far: { value: 2600 }, cell: { value: 5 }, ink: { value: 1.4 }, imp: { value: new THREE.Vector4(0, 0, 9, 0) }, duo: { value: 0 }, icol: { value: new THREE.Color('#fff') }, tear: { value: 0 } }, vertexShader: 'varying vec2 uv0; void main(){ uv0=position.xy+0.5; gl_Position=vec4(position.xy*2.0,0.0,1.0); }',
      fragmentShader: `varying vec2 uv0; uniform sampler2D tex; uniform vec2 c; uniform float amt,asp,seed,near,far,cell,ink; uniform sampler2D dep; uniform vec2 px; uniform vec4 imp; uniform float duo,tear; uniform vec3 icol; // imp: centre, age, strength of a blow
        float z(vec2 q){ float d=texture2D(dep,q).x; return min(700.0, near*far/(far-d*(far-near))); }
        float hs(float n){ return fract(sin(n*91.345)*47453.5); }
        void main(){ vec2 u=uv0; float band=0.0, tk=floor(seed*14.0); // the glitch is redrawn fourteen times a second, not every frame
          if(tear>0.01){ float row=floor(uv0.y*(9.0+hs(tk)*16.0)), h=hs(row+tk*3.1); u.x+=step(1.0-tear*0.42,h)*(hs(row*7.0+tk)-0.5)*0.13*tear; }
          if( imp.z<0.45&&imp.w>0.0){ vec2 e=(uv0-imp.xy)*vec2(asp,1.0); float rr=length(e), R=imp.z*3.4+0.04; band=exp(-pow((rr-R)/0.085,2.0))*imp.w*(1.0-imp.z/0.45); u-=normalize(e+1e-5)/vec2(asp,1.0)*band*0.075; }
          vec2 d=u-c; float r=length(d*vec2(asp*0.62,0.8)), m=smoothstep(0.2,0.62,r)*amt; vec3 col=vec3(0.0);
          if(m<0.002){ col=texture2D(tex,u).rgb; if(band>0.02){ vec2 sp=d*band*0.09; col.r=texture2D(tex,u+sp).r; col.b=texture2D(tex,u-sp).b; } } else { float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+seed)*43758.5453); for(int i=0;i<12;i++){ float k=(float(i)+j)/12.0-0.35; col+=min(texture2D(tex,u-d*k*m).rgb,vec3(6.0)); } col/=12.0; }
          vec2 q=(u-0.5)*2.0; col*=1.0-0.26*smoothstep(0.55,1.5,length(q)); gl_FragColor=vec4(col,1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          vec3 k=gl_FragColor.rgb; float l=dot(k,vec3(0.3,0.59,0.11)); k=clamp(mix(vec3(l),k,1.28),0.0,1.0);
          float st=6.0, ql=(floor(l*st)+smoothstep(0.35,0.65,fract(l*st)))/st; k*=mix(1.0,ql/max(l,0.02),0.55); // flat steps of ink
          vec2 g=mat2(0.8,0.6,-0.6,0.8)*gl_FragCoord.xy/cell; float dotr=length(fract(g)-0.5), want=0.5*smoothstep(0.42,0.04,l); k=mix(k,k*0.5,(1.0-smoothstep(want-0.1,want+0.1,dotr))*step(0.02,want)); // dots in the shadows
          float d0=z(u); vec2 o=px*ink; float a=z(u+vec2(o.x,0.0)),b=z(u-vec2(o.x,0.0)),c2=z(u+vec2(0.0,o.y)),e=z(u-vec2(0.0,o.y));
          float ed=max(abs(a+b-2.0*d0),abs(c2+e-2.0*d0))/d0; float line=smoothstep(0.035,0.09,ed)*(1.0-smoothstep(180.0,420.0,min(d0,min(min(a,b),min(c2,e))))); k=mix(k,vec3(0.06,0.02,0.05),line*0.95);
          if(tear>0.01){ // colours come off the drawing like a badly lined up print, and dots of the attacker's colour spread from the blow
            vec2 sp=vec2(0.0065,-0.0035)*tear; vec3 A=texture2D(tex,u+sp).rgb, B=texture2D(tex,u-sp).rgb; float la=clamp(dot(A,vec3(0.4)),0.0,1.0), lb=clamp(dot(B,vec3(0.4)),0.0,1.0), l0=dot(k,vec3(0.3,0.59,0.11)); k.r+=(la-l0)*0.62*tear; k.gb+=(lb-l0)*0.55*tear; k=clamp(k,0.0,1.0);
            float away=length((uv0-imp.xy)*vec2(asp,1.0)), sz=clamp(tear*1.15-away*0.85,0.0,0.62); vec2 g2=mat2(0.94,0.34,-0.34,0.94)*gl_FragCoord.xy/(cell*2.6); float dd=length(fract(g2)-0.5); vec3 pc=pow(icol,vec3(0.4545)); k=mix(k,mix(k*pc*1.5,pc,0.45),(1.0-smoothstep(sz-0.06,sz+0.06,dd))*step(0.03,sz)*0.85);
            vec2 e2=(uv0-imp.xy)*vec2(asp,1.0); float an=atan(e2.y,e2.x)*22.0, w=hs(floor(an)+tk), f=abs(fract(an)-0.5); float ray=step(0.62,w)*step(f,0.05+0.3*w*smoothstep(0.25,1.0,away))*smoothstep(0.34+w*0.2,0.5+w*0.2,away)*step(0.35,tear); k=mix(k,w>0.85?vec3(1.0,0.96,0.86):vec3(0.05,0.015,0.05),ray*0.8); }
          if(duo>0.0){ float hz=dot(k,vec3(0.3,0.59,0.11)); vec3 two=mix(vec3(1.0,0.96,0.85),mix(icol*0.55,vec3(0.05,0.0,0.05),step(0.3,1.0-hz)*0.75),smoothstep(0.36,0.4,hz)); two=mix(two,icol,line); k=mix(k,two,duo); } // the impact frame: one beat of ink and one colour
          gl_FragColor=vec4(k,1.0);
        }` });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat); m.frustumCulled = false; this.scene.add(m);
  }
  target(w, h) { if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.mat.uniforms.dep.value = this.rt.depthTexture; this.mat.uniforms.tex.value = this.rt.texture; } else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h); return this.rt; }
  dispose() { this.rt?.dispose(); this.mat.dispose(); }
}
