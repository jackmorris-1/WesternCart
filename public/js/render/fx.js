// Dust, dirt, splashes, sparks, ground marks, ropes and the picture finish (soft dust pass, bloom, sun rays, film grade).
// Particles are written once at birth; the GPU does all the motion after that.
import * as THREE from 'three';

const DIR = '/assets/props/', TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a), S = (a) => (Math.random() - 0.5) * 2 * a;
const lin = new Map();
export const rgb = (hex) => { let c = lin.get(hex); if (!c) { const k = new THREE.Color(hex); c = [k.r, k.g, k.b]; lin.set(hex, c); } return c; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const AIR = { DUST: 0, FIRE: 1, SMOKE: 2, MIST: 3 }; // soft clouds
export const BIT = { DIRT: 0, WET: 1, WOOD: 2, GOLD: 3, SNOW: 4 }; // solid lumps
const LINE = { SPARK: 0, GLOW: 1, TRACER: 2, GRIT: 3 }; // bright or thin things

// Ring buffer of instances. Written backwards so newer particles draw first and the older ones, nearer the chase camera, land on top.
class Ring {
  constructor(n, stride, base) {
    this.n = n; this.stride = stride; this.head = n; this.data = new Float32Array(n * stride); this.buf = new THREE.InstancedInterleavedBuffer(this.data, stride, 1).setUsage(THREE.DynamicDrawUsage); this.count = 0; this.hi = 0;
    const g = this.geo = new THREE.InstancedBufferGeometry(); if (base) { g.setAttribute('position', base.attributes.position); if (base.attributes.normal) g.setAttribute('normal', base.attributes.normal); if (base.index) g.setIndex(base.index); } else { g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); }
    for (let i = 0; i < stride / 4; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)); g.instanceCount = n; for (let i = 0; i < n; i++) this.data[i * stride + 3] = -1e4;
  }
  next() { if (--this.head < 0) this.head = this.n - 1; if (!this.count) this.hi = this.head; this.count++; return this.head * this.stride; }
  flush() {
    if (!this.count) return; const s = this.stride, b = this.buf; if (this.count >= this.n) b.addUpdateRange(0, this.n * s); else { const lo = this.hi - this.count + 1; if (lo >= 0) b.addUpdateRange(lo * s, this.count * s); else { b.addUpdateRange(0, (this.hi + 1) * s); b.addUpdateRange((lo + this.n) * s, -lo * s); } }
    b.needsUpdate = true; this.count = 0;
  }
  shift(t) { for (let i = 0; i < this.n; i++) this.data[i * this.stride + 3] -= t; this.buf.addUpdateRange(0, this.data.length); this.buf.needsUpdate = true; }
}

// ---- Soft clouds. Each sprite holds how much light gets through from six sides, so the sun and sky light it like a real volume. ----
const AV = /* glsl */`
attribute vec4 a0, a1, a2, a3, a4; // pos+birth, vel+life, colour+alpha, size0 size1 drag rise, kind seed churn floor
uniform float uTime; uniform vec3 uSun, uWind; varying vec2 vNdc;
#ifdef SHADED
uniform mat4 uShadowM; uniform highp sampler2DShadow uShadow;
#endif
varying vec2 vUv; varying vec4 vCol; varying float vT, vKind, vLit, vSize, vZ; varying vec3 vSun, vUp; varying float vPhase, vH, vG;
uniform vec4 uGlint[4];
#include <fog_pars_vertex>
void main() {
  float age = uTime - a0.w, t = age / a1.w; vT = t; vKind = a4.x; if (t < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float k = max(a3.z, 0.001), e = 1.0 - exp(-k * age), sd = a4.y; vec3 p = a0.xyz + a1.xyz * e / k; p.y += a3.w * age; p += uWind * (age - e / k) * 0.8;
  p += vec3(sin(age * 1.7 + sd * 40.0), 0.5 * sin(age * 1.3 + sd * 70.0), cos(age * 1.5 + sd * 55.0)) * a4.z * min(age, 2.0) * 0.4;
  float size = mix(a3.x, a3.y, 1.0 - pow(1.0 - t, 2.2)); p.y = max(p.y, a4.w + size * 0.22);
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); float roll = sd * 6.283 + age * (fract(sd * 13.7) - 0.5) * 0.9, c = cos(roll), s = sin(roll); mat2 M = mat2(c, s, -s, c);
  vec2 q = position.xy; if (fract(sd * 7.0) > 0.5) q.x = -q.x; mvPosition.xy += M * position.xy * size;
  vec2 cell = vec2(mod(floor(sd * 16.0), 4.0), floor(floor(sd * 16.0) / 4.0)); vUv = (cell + 0.5 + q * 0.96) * 0.25;
  float fl = q.x == position.x ? 1.0 : -1.0; vec3 L = normalize((viewMatrix * vec4(uSun, 0.0)).xyz), U = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vSun = vec3(M[0][0] * L.x + M[0][1] * L.y, M[1][0] * L.x + M[1][1] * L.y, L.z); vUp = vec3(M[0][0] * U.x + M[0][1] * U.y, M[1][0] * U.x + M[1][1] * U.y, U.z); vSun.x *= fl; vUp.x *= fl;
  vPhase = pow(max(dot(normalize(mvPosition.xyz), L), 0.0), 5.0); vLit = 1.0;
  #ifdef SHADED
  { vec4 sc = uShadowM * vec4(p + vec3(0.0, size * 0.15, 0.0), 1.0); sc.xyz /= sc.w; if (all(greaterThan(sc.xyz, vec3(0.01))) && all(lessThan(sc.xyz, vec3(0.99)))) vLit = 0.12 + 0.88 * texture(uShadow, vec3(sc.xy, sc.z - 0.002)); }
  #endif
  // Keep the way ahead readable: clouds melt when they reach the lens, and thin out where they would sit between you and the road beyond your horse.
  float z = -mvPosition.z, a = a2.w; a *= smoothstep(0.4, 1.8 + size * 0.3, z);
  vG = 0.0; for (int i = 0; i < 4; i++) { vec3 gd = p - uGlint[i].xyz; float q = dot(gd, gd) / max(uGlint[i].w * uGlint[i].w, 0.01); if (q < 1.0) vG += (1.0 - q) * (1.0 - q); }
  vCol = vec4(a2.rgb, a); vSize = size; vZ = z; vH = clamp((p.y - a4.w) / 3.0, 0.0, 1.0);
  #include <fog_vertex>
  gl_Position = projectionMatrix * mvPosition; vNdc = gl_Position.xy / max(gl_Position.w, 0.1);
}`;
const AF = /* glsl */`
uniform sampler2D tA, tB; uniform vec3 uSunC, uSky, uGround; uniform float uFlash, uClear, uGap; uniform vec4 uFocus; varying vec2 vNdc;
#ifdef SOFT
uniform sampler2D tDepth; uniform vec2 uRes; uniform vec4 uProj;
#endif
varying vec2 vUv; varying vec4 vCol; varying float vT, vKind, vLit, vSize, vZ; varying vec3 vSun, vUp; varying float vPhase, vH, vG;
#include <common>
#include <fog_pars_fragment>
void main() {
  if (vCol.a < 0.004) discard; vec4 A = texture2D(tA, vUv); vec3 B = texture2D(tB, vUv).rgb; // Dust never swallows your own horse, and stays thin over the road just ahead of it.
  float keep = 1.0 - uClear * smoothstep(1.35, 0.55, length((vNdc - uFocus.xy) / uFocus.zw)) * smoothstep(uGap + 2.0, uGap - 1.0, vZ); keep *= 1.0 - uClear * 0.75 * smoothstep(0.42, 0.08, length((vNdc - vec2(0.0, 0.12)) * vec2(0.8, 1.5))); keep *= 1.0 - uClear * 0.42 * smoothstep(uGap + 2.0, uGap + 14.0, vZ);
  float er = vT * vT * 0.42, a = max(0.0, A.a - er) / (1.0 - er);
  a *= vCol.a * keep * smoothstep(0.0, 0.05, vT) * (1.0 - smoothstep(0.55, 1.0, vT)); float add = 0.0; vec3 col;
  #ifdef SOFT
  { float d = texture2D(tDepth, gl_FragCoord.xy / uRes).r * 2.0 - 1.0, sz = uProj.y / (d + uProj.x); float df = sz - vZ + vSize * 0.12; a *= clamp(df / (0.22 + vSize * 0.3), 0.0, 1.0); }
  #endif
  if (a < 0.004) discard;
  vec3 s2 = vSun * vSun, u2 = vUp * vUp, sp = max(sign(vSun), 0.0), up = max(sign(vUp), 0.0);
  float sun = dot(s2, mix(B, A.rgb, sp)), sky = dot(u2, mix(B, A.rgb, up)), low = dot(u2, mix(A.rgb, B, up));
  vec3 light = uSunC * vLit * (pow(sun, 1.35) * 1.15 + vPhase * (1.0 - A.a * 0.6) * 1.15) + uSky * (0.35 + sky * 0.75) + uGround * low * 0.4 + uFlash * vec3(1.6, 1.8, 2.3) * sky;
  if (vKind < 0.5 || vKind > 1.5) col = vCol.rgb * light * (0.8 + 0.2 * vH);
  else { float h = clamp(A.a * 1.25 * (1.0 - vT * 1.05) + 0.1, 0.0, 1.0); col = vCol.rgb * mix(vec3(0.05, 0.02, 0.012), vec3(1.0), smoothstep(0.15, 0.7, h)) * (1.0 + 3.2 * h * h * h); col += light * vec3(0.05, 0.04, 0.035) * vT; add = 0.55 * (1.0 - vT); }
  col += vec3(0.08, 0.32, 0.8) * min(vG, 1.2) * (0.15 + A.a * 0.5);
  a = min(a, 0.97);
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - add));
}`;

// ---- Solid lumps: real little rocks, clods, splinters and nuggets, spinning and coming to rest on the ground ----
const BV = /* glsl */`
attribute vec4 a0, a1, a2, a3; // pos+birth, vel+life, colour+kind, size gravity ground stretch
uniform float uTime; varying vec3 vN, vC, vW; varying float vK;
#include <fog_pars_vertex>
mat3 turn(vec3 a, float r) { float s = sin(r), c = cos(r), o = 1.0 - c; return mat3(o * a.x * a.x + c, o * a.x * a.y + a.z * s, o * a.z * a.x - a.y * s, o * a.x * a.y - a.z * s, o * a.y * a.y + c, o * a.y * a.z + a.x * s, o * a.z * a.x + a.y * s, o * a.y * a.z - a.x * s, o * a.z * a.z + c); }
void main() {
  float age = uTime - a0.w, t = age / a1.w; if (t < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } float g = a3.y, h0 = max(a0.y - a3.z, 0.0), land = (a1.y + sqrt(max(a1.y * a1.y + 2.0 * g * h0, 0.0))) / g, fly = min(age, land), after = max(age - land, 0.0), sd = fract(a0.w * 7.31 + a1.x * 3.3 + a1.z);
  float hop = land * 0.32, ht = min(after, hop), slide = (1.0 - exp(-after * 5.0)) / 5.0; vec3 p = a0.xyz + vec3(a1.x, 0.0, a1.z) * (fly + slide * 0.7); p.y = after > 0.0 ? a3.z + max(0.0, 0.5 * g * hop * ht - 0.5 * g * ht * ht) : a0.y + a1.y * fly - 0.5 * g * fly * fly;
  vec3 ax = normalize(vec3(sd - 0.5, fract(sd * 9.0) - 0.4, fract(sd * 27.0) - 0.5)); mat3 M = turn(ax, sd * 6.0 + (fly + min(after, hop) * 0.6) * (6.0 + sd * 16.0)); float s = a3.x * (1.0 - smoothstep(0.8, 1.0, t)) * smoothstep(0.6, 3.6, distance(p, cameraPosition)); vec3 q = position * vec3(0.8 + sd * 0.4, 0.65 + fract(sd * 5.0) * 0.5, a3.w); vec4 mvPosition = viewMatrix * vec4(p + M * q * s, 1.0); if (-mvPosition.z < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vN = M * normalize(normal / vec3(1.0, 1.0, a3.w)); vC = a2.rgb * (0.75 + 0.5 * fract(sd * 3.0)); vK = a2.w; vW = cameraPosition - p;
  #include <fog_vertex>
  gl_Position = projectionMatrix * mvPosition;
}`;
const BF = /* glsl */`
uniform vec3 uSun, uSunC, uSky, uGround; varying vec3 vN, vC, vW; varying float vK;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec3 n = normalize(vN), v = normalize(vW), h = normalize(v + uSun); float d = max(dot(n, uSun), 0.0), wet = vK == 1.0 ? 1.0 : vK == 3.0 ? 3.0 : 0.0; vec3 amb = mix(uGround, uSky, n.y * 0.5 + 0.5);
  vec3 c = vC * (uSunC * d + amb); if (wet > 0.0) c += (wet > 2.0 ? vC * 2.0 : vec3(0.6)) * (uSunC * pow(max(dot(n, h), 0.0), 40.0) * 3.0 + amb * pow(1.0 - max(dot(n, v), 0.0), 3.0)); gl_FragColor = vec4(c, 1.0);
  #include <fog_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ---- Thin bright things: sparks, tracers, glints, grit in the wind ----
const LV = /* glsl */`
attribute vec4 a0, a1, a2, a3; // pos+birth, vel+life, colour+alpha, width length gravity kind
uniform float uTime; varying vec2 vUv; varying vec4 vCol; varying float vK, vT;
#include <fog_pars_vertex>
void main() {
  float age = uTime - a0.w, t = age / a1.w; vT = t; vUv = position.xy * 2.0; vK = a3.w; if (t < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vec3 vel = a1.xyz + vec3(0.0, a3.z * age, 0.0), p = a0.xyz + a1.xyz * age + vec3(0.0, 0.5 * a3.z * age * age, 0.0); vec4 mvPosition = viewMatrix * vec4(p, 1.0);
  if (vK == 1.0) mvPosition.xy += position.xy * mix(a3.x, a3.y, t);
  else { vec3 vd = (viewMatrix * vec4(vel, 0.0)).xyz, dir = normalize(vd + vec3(1e-4)), side = normalize(cross(dir, normalize(-mvPosition.xyz)) + vec3(1e-5, 0.0, 0.0)); float w = max(a3.x, -mvPosition.z * 0.0011); mvPosition.xyz += dir * position.y * a3.y + side * position.x * w; }
  vCol = a2; vCol.a *= smoothstep(0.4, 1.6, -mvPosition.z);
  #include <fog_vertex>
  gl_Position = projectionMatrix * mvPosition;
}`;
const LF = /* glsl */`
varying vec2 vUv; varying vec4 vCol; varying float vK, vT;
#include <common>
#include <fog_pars_fragment>
void main() {
  float a, add = 1.0; if (vK == 1.0) a = pow(max(0.0, 1.0 - length(vUv)), 2.2) * (1.0 - vT); else if (vK == 3.0) { a = (1.0 - abs(vUv.x)) * smoothstep(1.0, 0.3, abs(vUv.y)) * sin(vT * 3.1416); add = 0.0; } else a = (1.0 - vUv.x * vUv.x) * smoothstep(-1.0, 0.7, vUv.y) * smoothstep(1.0, 0.9, vUv.y) * (1.0 - vT * vT);
  a *= vCol.a; if (a < 0.004) discard; gl_FragColor = vec4(vCol.rgb * mix(1.0, 1.3 - vT * 0.6, add), 1.0);
  #include <fog_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - add));
}`;

// ---- Prints: a height profile is drawn into the ground and lit by the sun, so hooves look pressed in ----
const MV = `attribute vec4 a0, a1, a2; uniform float uTime; varying vec2 vUv; varying vec3 vF, vR; varying float vA, vK, vS, vL; void main() { float t = (uTime - a0.w) / a2.w; vUv = position.xy * 2.0; vK = a2.z; vS = fract(a0.w * 3.7 + a0.x); vL = a2.y / a2.x; if (t < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vec3 f = normalize(a1.xyz), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)); r.y = a1.w; vF = f; vR = r; vec4 mv = viewMatrix * vec4(a0.xyz + r * position.x * a2.x + f * position.y * a2.y, 1.0); vA = (1.0 - t * t) * smoothstep(70.0, 30.0, -mv.z); gl_Position = projectionMatrix * mv; }`;
const MF = /* glsl */`uniform vec3 uSun, uSunC, uSky, uSoil; uniform float uDeep; varying vec2 vUv; varying vec3 vF, vR; varying float vA, vK, vS, vL;
  float nz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 k = fract(sin(vec4(dot(i, vec2(12.9, 78.2)), dot(i + vec2(1, 0), vec2(12.9, 78.2)), dot(i + vec2(0, 1), vec2(12.9, 78.2)), dot(i + 1.0, vec2(12.9, 78.2)))) * 43758.5); return mix(mix(k.x, k.y, f.x), mix(k.z, k.w, f.x), f.y); }
  float H(vec2 p) { float n = nz(p * 5.0 + vS * 50.0) - 0.5;
    if (vK < 0.5) { float r = length(p * vec2(1.08, 0.95 - p.y * 0.1)) + n * 0.07, sole = smoothstep(0.66, 0.4, r), frog = smoothstep(0.3, 0.05, length((p + vec2(0.0, 0.25)) * vec2(1.7, 0.9))) * 0.5, rim = smoothstep(0.2, 0.0, abs(r - 0.74)) * 0.35, scuff = smoothstep(0.4, 0.0, length((p - vec2(0.0, 0.72)) * vec2(0.9, 1.6))) * 0.4; return rim + scuff + frog * sole - sole + n * 0.22; }
    float x = abs(p.x) + n * 0.12; return smoothstep(0.25, 0.0, abs(x - 0.66)) * 0.7 - smoothstep(0.55, 0.15, x) + n * 0.3; }
  void main() { float e = 0.07, h = H(vUv), hx = H(vUv + vec2(e, 0.0)) - h, hy = H(vUv + vec2(0.0, e)) - h; float edge = vK < 0.5 ? smoothstep(1.0, 0.8, length(vUv)) : smoothstep(1.0, 0.75, abs(vUv.x)) * smoothstep(1.0, 0.8, abs(vUv.y)); vec3 up = normalize(cross(vF, vR)); up *= sign(up.y); vec3 n = normalize(up * 1.05 - vR * hx * uDeep - vF * hy * uDeep); float flat0 = max(dot(up, uSun), 0.05), l = max(dot(n, uSun), 0.0) / flat0; float shade = clamp((1.0 - l) * 0.75 + max(0.0, -h) * 0.4, 0.0, 0.62), lit = clamp((l - 1.0) * 0.3, 0.0, 0.22) * step(0.0, h + 0.3); float A = vA * edge; vec3 c = uSoil * (uSunC * flat0 * 1.5 + uSky) * lit; float a = max(shade, 0.0) * A; if (a + lit * A < 0.01) discard; gl_FragColor = vec4(c * A, a); }`;

export const LEVEL = [rgb('#c8b8a0'), rgb('#ffd9a0'), rgb('#ff8a2a'), rgb('#ffb02a')]; // what flies off the hooves at each slide level: grit, sparks, embers, hot embers
const SOOT = rgb('#2a2623'), STEAM = rgb('#cfc9c0'), FLAME = [1, 0.36, 0.08], HOT = [2, 0.6, 0.1], GOLDC = [2.4, 1.5, 0.4], WOOD = rgb('#8a5a32'), WOOD2 = rgb('#5a3820'), NUG = rgb('#e8a32c'), FOAM = rgb('#dfe8ea'), POWDER = rgb('#eef3fa');
// How each kind of ground behaves underfoot: cloud amount, lumps, colour shift, spray. Order matches track.surf.
const GROUND = [
  { dust: 1, bits: 1 }, { dust: 0.12, bits: 1.5, wet: 1 }, { dust: 0, bits: 0, water: 1 }, { dust: 0.42, bits: 0.35, spark: 1, noMark: 1 }, { dust: 0.14, bits: 0.12, noMark: 1 }, { dust: 0.85, bits: 0.9, snow: 1 }, { dust: 0.4, bits: 0.75, grass: 1 }, { dust: 0.65, bits: 0.5, pale: 1 }, { dust: 0.22, bits: 0.4, snow: 1, spark: 0.4, noMark: 1 },
];


// ---- Glint seams: a jagged crack in the trail lit cold blue-white from below, its light on the ground, and motes rising out of it ----
export const GLINT = [0.55, 1.6, 3.2], GLINT_HOT = [1.4, 3.2, 5.5];
const GV = /* glsl */`
attribute vec4 g; // across -1..1, metres along, fade, kind (0 crack, 1 spill of light on the ground)
varying vec4 vG; varying float vSee;
#include <fog_pars_vertex>
attribute vec3 side;
void main() {
  vG = g; vec4 w = modelMatrix * vec4(position, 1.0); vec3 v = normalize(cameraPosition - w.xyz); vSee = dot(v, side) / max(v.y, 0.18);
  vec4 mvPosition = viewMatrix * w;
  #include <fog_vertex>
  gl_Position = projectionMatrix * mvPosition;
}`;
const GF = /* glsl */`
uniform float uTime; varying vec4 vG; varying float vSee;
#include <common>
#include <fog_pars_fragment>
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
void main() {
  float x = vG.x, y = vG.y, fade = vG.z; float flow = n(vec2(y * 0.9 - uTime * 2.6, x * 2.0)), fine = n(vec2(y * 4.0 - uTime * 6.0, x * 7.0)), beat = 0.85 + 0.15 * sin(uTime * 3.1 - y * 0.8);
  vec3 col; float a, add;
  if (vG.w > 0.5) { // light spilling over the dirt
    float q = 1.0 - abs(x); a = q * q * q * fade * beat * (0.7 + 0.6 * flow); col = vec3(0.07, 0.3, 0.85) * a; a = 0.0; gl_FragColor = vec4(col, 1.0);
    #include <fog_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * (fade * q * q * q), 0.0); return;
  }
  float deep = clamp(x + vSee * 0.42, -1.6, 1.6); // the glow sits well below the lips, so it shifts as you pass
  float core = smoothstep(0.46, 0.03, abs(deep)), wall = smoothstep(0.76, 0.34, abs(deep)), lip = smoothstep(1.0, 0.82, abs(x));
  float rim = smoothstep(0.55, 0.7, abs(x)) * smoothstep(0.82, 0.7, abs(x));
  col = vec3(0.012, 0.016, 0.024) + vec3(0.05, 0.22, 0.55) * wall * (0.6 + fine) + vec3(0.35, 1.25, 2.9) * core * (0.15 + 1.3 * flow * flow + fine * fine * 0.8) * beat + vec3(0.12, 0.45, 0.85) * rim * (0.4 + flow);
  a = lip * smoothstep(0.0, 0.3, fade + fine * 0.25 - 0.1);
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;
const MoV = /* glsl */`
attribute vec4 m0, m1; uniform float uTime; varying vec2 vUv; varying float vA;
#include <fog_pars_vertex>
void main() {
  float t = fract(uTime * m1.x + m1.y); vec3 p = m0.xyz + vec3(sin(t * 6.0 + m1.y * 40.0) * 0.25 * t, t * m1.z, cos(t * 5.0 + m1.y * 23.0) * 0.25 * t); vUv = position.xy * 2.0;
  vec4 mvPosition = viewMatrix * vec4(p, 1.0); float d = -mvPosition.z; mvPosition.xy += position.xy * max(m0.w * (1.0 - t * 0.6), d * 0.0022);
  vA = smoothstep(0.0, 0.12, t) * (1.0 - t) * smoothstep(0.6, 2.5, d) * smoothstep(150.0, 90.0, d) * (0.6 + 0.4 * sin(uTime * 9.0 + m1.y * 90.0));
  #include <fog_vertex>
  gl_Position = projectionMatrix * mvPosition;
}`;
const MoF = /* glsl */`
varying vec2 vUv; varying float vA;
#include <common>
#include <fog_pars_fragment>
void main() {
  float a = pow(max(0.0, 1.0 - length(vUv)), 1.6) * vA; if (a < 0.01) discard; gl_FragColor = vec4(1.2, 3.0, 5.6, 1.0);
  #include <fog_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, 0.0);
}`;
// Geometry for every seam on the map, following its path and the ground under it.
function seamGeometry(T, low) {
  const P = [], G = [], S = [], I = [], M0 = [], M1 = [], marks = []; let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, o = {};
  for (const pad of T.pads) {
    const Q = T.paths[pad.path | 0] || T, len = pad.len || 12, n = Math.ceil(len / 0.4), mid = [];
    const at = (s, d) => { Q.at(s, o); o.d = d; return [o.x - o.tz * d, Q.ground(o) + 0.035, o.z + o.tx * d, -o.tz, o.tx]; };
    let j = 0;
    for (let k = 0; k <= n; k++) { const t = k / n; j = clamp1(j * 0.55 + (r() - 0.5) * 0.75, 0.55); mid.push([pad.s + t * len, pad.d + j * Math.sin(Math.min(1, t * 3, (1 - t) * 3) * 1.5708), t]); }
    const ribbon = (pts, half, kind, lift, fadeOf) => { const b = P.length / 3; pts.forEach(([s, d, t], k) => { const w = half(k, t); for (const e of [-1, 0, 1]) { const q = at(s, d + e * w); P.push(q[0], q[1] + lift, q[2]); S.push(q[3], 0, q[4]); G.push(e, s - pad.s, fadeOf(t), kind); } }); for (let k = 0; k < pts.length - 1; k++) for (let e = 0; e < 2; e++) { const q = b + k * 3 + e; I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } };
    const ends = (t) => Math.max(0, Math.min(1, t * 4, (1 - t) * 4));
    ribbon(mid.filter((_, k) => k % 3 === 0 || k === n), () => 2.6, 1, 0.01, ends);
    ribbon(mid, (k, t) => (0.16 + 0.52 * Math.sin(Math.PI * t) ** 0.55) * (0.5 + r() * 0.9), 0, 0.02, ends);
    for (let b = 0; b < 9; b++) { // side fissures running off the main crack
      const k = 2 + Math.floor(r() * (n - 6)), side = b % 2 ? 1 : -1, pts = [], L = 3 + Math.floor(r() * 4); let [s, d] = mid[k];
      for (let q = 0; q <= L; q++) { pts.push([s, d, q / L]); s += 0.2 + r() * 0.45; d += side * (0.12 + r() * 0.42); }
      ribbon(pts, (q, t) => 0.24 * (1 - t) + 0.02, 0, 0.018, (t) => 0.9 - t * 0.7);
    }
    for (let k = low ? 14 : 44; k--;) { const [s, d] = mid[Math.floor(r() * (n + 1))], q = at(s, d + (r() - 0.5) * 0.5); M0.push(q[0], q[1], q[2], 0.028 + r() * r() * 0.07); M1.push(0.22 + r() * 0.4, r(), 0.5 + r() * r() * 2.4, 0); }
    const pts = []; for (let k = 0; k <= n; k += 4) { const q = at(mid[k][0], mid[k][1]); pts.push([q[0], q[1], q[2]]); } marks.push({ pad, pts, mid: pts[pts.length >> 1] });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('g', new THREE.Float32BufferAttribute(G, 4)); g.setAttribute('side', new THREE.Float32BufferAttribute(S, 3)); g.setIndex(I);
  const m = new THREE.InstancedBufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); m.setIndex([0, 1, 2, 0, 2, 3]); m.setAttribute('m0', new THREE.InstancedBufferAttribute(new Float32Array(M0), 4)); m.setAttribute('m1', new THREE.InstancedBufferAttribute(new Float32Array(M1), 4)); m.instanceCount = M0.length / 4;
  return { g, m, marks };
}
const clamp1 = (v, k) => Math.max(-k, Math.min(k, v));

export class FX {
  constructor({ low = false } = {}) {
    this.low = low; this.time = 0; this.dens = low ? 0.4 : 1; this.group = new THREE.Group(); this.group.name = 'fx'; this.airScene = new THREE.Scene(); this.airScene.name = 'air';
    const px = new THREE.DataTexture(new Uint8Array([140, 140, 140, 0]), 1, 1); px.needsUpdate = true; const U = this.u = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0.5, 0.6, 0.4).normalize() }, uSunC: { value: new THREE.Vector3(1, 0.9, 0.75) }, uSky: { value: new THREE.Vector3(0.3, 0.33, 0.4) }, uGround: { value: new THREE.Vector3(0.2, 0.15, 0.1) }, uFlash: { value: 0 }, uFocus: { value: new THREE.Vector4(0, 0, 1, 1) }, uGap: { value: 5 }, uClear: { value: 0 }, uWind: { value: new THREE.Vector3(1.2, 0, -0.7) }, tA: { value: px }, tB: { value: px }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uProj: { value: new THREE.Vector4() }, uShadowM: { value: new THREE.Matrix4() }, uShadow: { value: null }, uGlint: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, 0)) }, uSoil: { value: new THREE.Vector3(0.3, 0.2, 0.12) }, uDeep: { value: 1.1 } };
    const fogU = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog), pre = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation }, own = (o) => Object.assign(fogU(), o);
    const airM = (soft, shaded) => new THREE.ShaderMaterial({ ...pre, fog: true, depthTest: !soft, vertexShader: AV, fragmentShader: AF, defines: { ...(soft && { SOFT: 1 }), ...(shaded && { SHADED: 1 }) }, uniforms: own(U) });
    this.air = new Ring(low ? 1100 : 4200, 20); this.airMats = { plain: airM(0, 0), soft: airM(1, 0), shaded: airM(1, 1) }; this.airMesh = new THREE.Mesh(this.air.geo, this.airMats.plain); this.airMesh.frustumCulled = false; this.airScene.add(this.airMesh);
    const rock = new THREE.IcosahedronGeometry(1, 0); this.bits = new Ring(low ? 500 : 2600, 16, rock); this.bitM = new THREE.ShaderMaterial({ fog: true, vertexShader: BV, fragmentShader: BF, uniforms: own(U) }); const bm = new THREE.Mesh(this.bits.geo, this.bitM); bm.frustumCulled = false; this.group.add(bm);
    this.lines = new Ring(low ? 500 : 2400, 16); this.lineM = new THREE.ShaderMaterial({ ...pre, fog: true, side: THREE.DoubleSide, vertexShader: LV, fragmentShader: LF, uniforms: own(U) }); const lm = new THREE.Mesh(this.lines.geo, this.lineM); lm.frustumCulled = false; lm.renderOrder = 21; this.group.add(lm);
    this.marks = new Ring(low ? 300 : 1800, 12); this.markM = new THREE.ShaderMaterial({ ...pre, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, vertexShader: MV, fragmentShader: MF, uniforms: U }); const mk = new THREE.Mesh(this.marks.geo, this.markM); mk.frustumCulled = false; mk.renderOrder = 5; this.group.add(mk);

    // Soft contact shade, under the true sun shadow.
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.4, '#a8a8a8'); gr.addColorStop(0.75, '#2c2c2c'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.shTex = new THREE.CanvasTexture(c); this.shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0c0705', alphaMap: this.shTex, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, fog: false }), 96);
    this.shadows.frustumCulled = false; this.shadows.renderOrder = 6; this.shadows.count = 0; this.group.add(this.shadows);
    this.SEG = 16; this.ropes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), new THREE.MeshStandardMaterial({ color: '#a98550', roughness: 0.95 }), 8 * (this.SEG + 14)); this.ropes.frustumCulled = false; this.ropes.castShadow = true; this.ropes.count = 0; this.group.add(this.ropes);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._s = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0); this._f = new THREE.Vector3();
    this.setTheme({ dust: '#b08a62', dust2: '#5e4028' });
    this.near_ = [0, 1, 2, 3].map(() => ({ e: 0, p: null })); this.marks_ = []; if (!low) { this.lamp = new THREE.PointLight('#8fcaff', 0, 11, 1.6); this.group.add(this.lamp); }
    const load = async (f) => { const i = new Image(); i.src = DIR + f; await i.decode(); const t = new THREE.Texture(i); t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
    this.ready = Promise.all([load('dust_a.png'), load('dust_b.jpg')]).then(([a, b]) => { a.premultiplyAlpha = false; U.tA.value = a; U.tB.value = b; }).catch((e) => console.warn('Dust textures failed', e));
  }
  setTheme(t, sun, hemi, dir) {
    this.theme = t; const d = rgb(t.dust || '#b08a62'), g = (d[0] + d[1] + d[2]) / 3; this.dust = mixc(d, [g, g, g], 0.12); this.clod = mul(mixc(rgb(t.dust2 || '#5e4028'), d, 0.3), 0.85); this.mud = mul(mixc(this.clod, [0.05, 0.035, 0.025], 0.45), 0.9); this.pale = mixc(d, [0.8, 0.76, 0.68], 0.45); this.grass = rgb('#5d6034');
    const U = this.u; if (dir) U.uSun.value.copy(dir); if (sun) U.uSunC.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity / Math.PI); if (hemi) { const k = hemi.intensity / Math.PI, h = hemi.color, q = hemi.groundColor || h; U.uSky.value.set(h.r, h.g, h.b).multiplyScalar(k); U.uGround.value.set(q.r, q.g, q.b).multiplyScalar(k); } U.uSoil.value.set(...d);
  }
  /** Adopt the map's own fog and its shared uniforms. */
  setFog(fog, extra) { this.airScene.fog = fog; this.air_ = extra; for (const m of [...Object.values(this.airMats), this.bitM, this.lineM]) { if (extra) m.uniforms.air = extra; m.needsUpdate = true; } }
  /** Builds this map's glint seams (call once per track, before compiling shaders). */
  setTrack(T) {
    this.clearTrack(); if (!T.pads?.length) return;
    const { g, m, marks } = seamGeometry(T, this.low), fu = () => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: this.u.uTime }), pre = { transparent: true, depthWrite: false, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
    const gm = new THREE.ShaderMaterial({ ...pre, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: GV, fragmentShader: GF, uniforms: fu() }), mm = new THREE.ShaderMaterial({ ...pre, vertexShader: MoV, fragmentShader: MoF, uniforms: fu() });
    if (this.air_) { gm.uniforms.air = mm.uniforms.air = this.air_; }
    const a = new THREE.Mesh(g, gm), b = new THREE.Mesh(m, mm); a.name = 'seams'; a.renderOrder = 3; b.renderOrder = 22; a.frustumCulled = b.frustumCulled = false; this.group.add(a, b); this.seams = [a, b]; this.marks_ = marks;
  }
  clearTrack() { for (const o of this.seams || []) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } this.seams = null; this.marks_ = []; for (const v of this.u.uGlint.value) v.set(0, -999, 0, 0); if (this.lamp) this.lamp.intensity = 0; }
  /** Point the seam light at whatever seam is nearest this view's rider (or camera). */
  seamLight(at) {
    const list = this.marks_ || [], U = this.u.uGlint.value; let n = 0;
    for (const s of list) { const q = s.mid, d = (q[0] - at.x) ** 2 + (q[2] - at.z) ** 2; if (d > 70 * 70) continue; for (const k of [0.2, 0.5, 0.8]) { const p = s.pts[Math.floor(k * (s.pts.length - 1))], e = (p[0] - at.x) ** 2 + (p[2] - at.z) ** 2; let i = n; while (i > 0 && this.near_[i - 1].e > e) i--; if (i < 4) { for (let j = Math.min(n, 3); j > i; j--) Object.assign(this.near_[j], this.near_[j - 1]); this.near_[i].e = e; this.near_[i].p = p; n = Math.min(4, n + 1); } } }
    for (let i = 0; i < 4; i++) { if (i < n) { const p = this.near_[i].p; U[i].set(p[0], p[1] + 0.4, p[2], 5.5); } else U[i].set(0, -999, 0, 0); }
    if (!this.lamp) return; let best = 144, bp = null; for (const s of list) for (const p of s.pts) { const d = (p[0] - at.x) ** 2 + (p[2] - at.z) ** 2; if (d < best) { best = d; bp = p; } }
    if (bp) { this.lamp.position.set(bp[0], bp[1] + 0.55, bp[2]); this.lamp.intensity = 14 * (1 - Math.sqrt(best) / 12); } else this.lamp.intensity = 0;
  }
  /** Light torn off a seam and streaming back from the hooves. fx,fz = the way the horse faces. */
  stream(x, y, z, vx, vz, k = 1) {
    for (let i = this.n(2.4 * k); i--;) { const q = R(0.55, 0.85); this.line(LINE.SPARK, x + S(0.35), y + R(0.03, 0.5), z + S(0.35), vx * q + S(0.7), R(0.1, 1.6), vz * q + S(0.7), R(0.18, 0.5), R(0.012, 0.035), R(0.5, 1.7) * (0.5 + k * 0.5), GLINT_HOT, R(0.5, 0.95), -1); }
    if (Math.random() < 0.5 * k * this.dens) this.line(LINE.GLOW, x, y + 0.12, z, vx * 0.9, 0.2, vz * 0.9, R(0.08, 0.16), 0.75, 0.25, GLINT, 0.5 * Math.min(1, k));
  }
  update(dt) { this.time += dt; this.u.uTime.value = this.time; if (this.time > 3000) { const s = this.time - 100; this.time = 100; for (const r of [this.air, this.bits, this.lines, this.marks]) r.shift(s); } }

  // ---- Births ----
  cloud(kind, x, y, z, vx, vy, vz, life, s0, s1, c, alpha, drag = 1.6, rise = 0.3, churn = 0.5, floor = y - 0.3) { const d = this.air.data, k = this.air.next(); d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = this.time; d[k + 4] = vx; d[k + 5] = vy; d[k + 6] = vz; d[k + 7] = life; d[k + 8] = c[0]; d[k + 9] = c[1]; d[k + 10] = c[2]; d[k + 11] = alpha; d[k + 12] = s0; d[k + 13] = s1; d[k + 14] = drag; d[k + 15] = rise; d[k + 16] = kind; d[k + 17] = Math.random() * 0.999; d[k + 18] = churn; d[k + 19] = floor; }
  bit(kind, x, y, z, vx, vy, vz, life, size, c, floor = y - 0.1, stretch = 1, grav = 20) { const d = this.bits.data, k = this.bits.next(); d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = this.time; d[k + 4] = vx; d[k + 5] = vy; d[k + 6] = vz; d[k + 7] = life; d[k + 8] = c[0]; d[k + 9] = c[1]; d[k + 10] = c[2]; d[k + 11] = kind; d[k + 12] = size; d[k + 13] = grav; d[k + 14] = floor; d[k + 15] = stretch; }
  line(kind, x, y, z, vx, vy, vz, life, w, l, c, alpha = 1, grav = 0) { const d = this.lines.data, k = this.lines.next(); d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = this.time; d[k + 4] = vx; d[k + 5] = vy; d[k + 6] = vz; d[k + 7] = life; d[k + 8] = c[0]; d[k + 9] = c[1]; d[k + 10] = c[2]; d[k + 11] = alpha; d[k + 12] = w; d[k + 13] = l; d[k + 14] = grav; d[k + 15] = kind; }
  n(v) { v *= this.dens; const i = Math.floor(v); return i + (Math.random() < v - i ? 1 : 0); }
  mark(type, x, y, z, fx, fy, fz, bank, w, l, life) { const d = this.marks.data, k = this.marks.next(); d[k] = x; d[k + 1] = y + 0.045; d[k + 2] = z; d[k + 3] = this.time; d[k + 4] = fx; d[k + 5] = fy; d[k + 6] = fz; d[k + 7] = bank; d[k + 8] = w; d[k + 9] = l; d[k + 10] = type; d[k + 11] = life; }
  ground(surf) { const g = GROUND[surf | 0] || GROUND[0]; return g; }
  cloudCol(g) { return g.snow ? POWDER : g.pale ? this.pale : g.grass ? mixc(this.dust, this.grass, 0.25) : this.dust; }
  bitCol(g) { return g.wet ? this.mud : g.snow ? POWDER : g.grass ? (Math.random() < 0.55 ? this.grass : this.clod) : g.pale ? mul(this.pale, 0.7) : this.clod; }
  sparks(x, y, z, vx, vz, n, c = HOT, sx = 0, sz = 0) { for (let i = this.n(n); i--;) { const k = R(0.55, 0.95); this.line(LINE.SPARK, x + S(0.15), y + 0.05, z + S(0.15), vx * k + sx * R(1, 7) + S(2.5), R(1, 6), vz * k + sz * R(1, 7) + S(2.5), R(0.15, 0.5), 0.022, R(0.15, 0.45), c, 1, -16); } }

  // ---- Riding ----
  /** One hoof striking. vx,vz = horse velocity; the clods keep part of it and are thrown up and back. */
  hoof(x, y, z, vx, vz, power, surf = 0) {
    const g = this.ground(surf), C = this.cloudCol(g); if (g.water) { this.splash(x, y, z, vx, vz, power * 0.5); return; }
    for (let i = this.n(2.2 * power * g.dust); i--;) { const k = R(0.25, 0.6); this.cloud(AIR.DUST, x + S(0.25), y + 0.12, z + S(0.25), vx * k + S(1.6), R(0.5, 2.2), vz * k + S(1.6), R(0.7, 1.5), R(0.5, 0.9), R(1.6, 2.9) * (0.7 + power * 0.3), C, R(0.4, 0.7), 2.4, 0.25, 0.7, y); }
    for (let i = this.n(5.5 * power * g.bits); i--;) { const k = R(0.15, 0.62), big = Math.random() < 0.08; this.bit(g.wet ? BIT.WET : BIT.DIRT, x + S(0.08), y + 0.05, z + S(0.08), vx * k + S(2.2), R(2, big ? 5 : 7.5) * (0.55 + power * 0.4), vz * k + S(2.2), R(0.7, 1.6), big ? R(0.04, 0.075) : R(0.01, 0.03), this.bitCol(g), y); }
    if (g.spark && Math.random() < 0.35 * g.spark) this.sparks(x, y, z, vx, vz, 4);
  }
  /** The cloud a galloping horse drags along: low rolling billows that lift, spread and hang over the trail. */
  wake(x, y, z, vx, vz, rx, rz, power, surf = 0) {
    const g = this.ground(surf); if (g.dust < 0.05) return; const C = this.cloudCol(g), q = Math.random() < 0.5 ? -1 : 1, a = Math.min(1, 0.35 + g.dust * 0.65);
    let k = R(0.1, 0.3); this.cloud(AIR.DUST, x + rx * S(0.6), y + 0.4, z + rz * S(0.6), vx * k + rx * q * R(0.2, 1.6), R(0.4, 1.4), vz * k + rz * q * R(0.2, 1.6), R(3.8, 6.5), R(1, 1.7), R(5, 8.5) * power, C, R(0.3, 0.52) * a, 1.3, R(0.1, 0.34), 0.7, y);
    if (Math.random() < 0.6) { k = R(0.45, 0.7); this.cloud(AIR.DUST, x + rx * q * 0.4, y + 0.15, z + rz * q * 0.4, vx * k + rx * q * R(1.5, 4), R(0.3, 1.1), vz * k + rz * q * R(1.5, 4), R(1.1, 2), R(0.6, 1), R(2.2, 3.8) * power, C, R(0.4, 0.65) * a, 1.9, 0.15, 0.8, y); }
  }
  /** Hooves ploughing sideways: a wall of dirt to the outside. sx,sz = the way it is thrown. */
  slide(x, y, z, vx, vz, sx, sz, level, amt, surf = 0) {
    const g = this.ground(surf), C = this.cloudCol(g); if (g.water) { if (Math.random() < 0.5) this.splash(x, y, z, vx + sx * 5, vz + sz * 5, 0.5 * amt); return; }
    for (let i = this.n(1.6 * amt * g.dust); i--;) { const k = R(0.3, 0.7), o = R(3, 9); this.cloud(AIR.DUST, x + S(0.3), y + 0.2, z + S(0.3), vx * k + sx * o, R(1, 3.6), vz * k + sz * o, R(1, 2.2), R(0.6, 1), R(2.4, 4.4), C, R(0.45, 0.75), 2.1, 0.3, 0.9, y); }
    for (let i = this.n(2.6 * amt * g.bits); i--;) { const k = R(0.4, 0.85), o = R(2, 10); this.bit(g.wet ? BIT.WET : BIT.DIRT, x, y + 0.08, z, vx * k + sx * o + S(1), R(2, 7), vz * k + sz * o + S(1), R(0.8, 1.7), Math.random() < 0.2 ? R(0.05, 0.1) : R(0.015, 0.045), this.bitCol(g), y); }
    if (g.dust > 0.3 || g.bits > 0.7) { const G = this.lit(mixc(C, [1, 0.86, 0.66], 0.2)); for (let i = this.n(5 * amt); i--;) { const k = R(0.55, 0.9), o = R(4, 12); this.line(LINE.GRIT, x + S(0.25), y + R(0.05, 0.3), z + S(0.25), vx * k + sx * o, R(0.8, 4.2), vz * k + sz * o, R(0.2, 0.55), R(0.012, 0.035), R(0.25, 0.8), G, R(0.6, 0.95), -11); } }
    if (level || g.spark) this.sparks(x, y, z, vx, vz, amt * (level * 1.1 + (g.spark ? 1 : 0)), mul(LEVEL[Math.max(1, level)], 2.4), sx, sz);
    if (level === 3 && Math.random() < 0.3 * amt * this.dens) this.cloud(AIR.FIRE, x, y + 0.15, z, vx * 0.8 + sx * 3, R(0.4, 1.4), vz * 0.8 + sz * 3, R(0.18, 0.32), 0.35, 0.9, FLAME, 0.5, 1.4, 0.6, 0.3, y);
  }
  /** Running hard on a boost: dirt torn up behind, embers streaming off, no glow trail. */
  boost(x, y, z, vx, vz, strong, surf = 0) {
    const g = this.ground(surf), C = this.cloudCol(g); if (g.water) this.splash(x, y, z, vx, vz, 0.25);
    for (let i = this.n(0.8 * Math.max(0.25, g.dust)); i--;) { const k = R(0.25, 0.55); this.cloud(AIR.DUST, x + S(0.5), y + 0.25, z + S(0.5), vx * k + S(1.4), R(1, 3), vz * k + S(1.4), R(0.9, 1.8), 0.8, R(2.6, 4), C, 0.6, 2, 0.4, 1, y); }
    for (let i = this.n(1.1 * g.bits); i--;) { const k = R(0.2, 0.6); this.bit(g.wet ? BIT.WET : BIT.DIRT, x + S(0.4), y + 0.1, z + S(0.4), vx * k + S(3), R(3, 9), vz * k + S(3), R(0.8, 1.6), R(0.015, 0.06), this.bitCol(g), y); }
    if (Math.random() < (strong ? 0.4 : 0.16) * this.dens) { const k = R(0.55, 0.85); this.line(LINE.SPARK, x + S(0.8), y + R(0.1, 1.2), z + S(0.8), vx * k + S(1.5), R(0.3, 2.6), vz * k + S(1.5), R(0.3, 0.8), 0.024, R(0.1, 0.3), HOT, 0.9, -1.5); }
  }
  blast(x, y, z, vx, vz, k = 1, surf = 0) { // dirt thrown outward along the ground from a sudden surge
    const g = this.ground(surf), C = this.cloudCol(g); if (g.water) return this.splash(x, y, z, vx, vz, 2 * k);
    for (let i = this.n(20 * k * Math.max(0.3, g.dust)); i--;) { const a = Math.random() * TAU, s = R(3, 10); this.cloud(AIR.DUST, x + Math.cos(a) * 0.5, y + 0.2, z + Math.sin(a) * 0.5, vx * R(0.35, 0.95) + Math.cos(a) * s, R(0.4, 2.6), vz * R(0.35, 0.95) + Math.sin(a) * s, R(0.9, 2), R(0.7, 1.1), R(2.4, 4.4), C, R(0.45, 0.7), 2.8, 0.3, 0.9, y); }
    for (let i = this.n(26 * k * g.bits); i--;) { const a = Math.random() * TAU, s = R(1, 8), q = R(0.3, 0.9); this.bit(g.wet ? BIT.WET : BIT.DIRT, x, y + 0.1, z, vx * q + Math.cos(a) * s, R(3, 10), vz * q + Math.sin(a) * s, R(0.9, 1.9), Math.random() < 0.2 ? R(0.04, 0.085) : R(0.012, 0.038), this.bitCol(g), y); }
  }
  boostPop(x, y, z, vx, vz, level = 2, surf = 0, glint = false) { this.blast(x, y, z, vx, vz, 0.6 + level * 0.15, surf); this.sparks(x, y, z, vx, vz, 8 + level * 8, glint ? GLINT_HOT : mul(LEVEL[Math.min(3, Math.max(1, level))], 2.2)); if (glint) this.line(LINE.GLOW, x, y + 0.3, z, vx * 0.8, 0.5, vz * 0.8, 0.22, 1.2, 3.2, GLINT, 0.8); }
  gust(x, y, z, vx, vz, rx, rz) { const s = Math.random() < 0.5 ? -1 : 1, o = R(0.9, 2.2); this.line(LINE.GRIT, x + rx * s * o + vx * 0.12, y + R(0.2, 2.4), z + rz * s * o + vz * 0.12, vx * 0.45, S(0.5), vz * 0.45, R(0.18, 0.35), 0.016, R(0.5, 1.5), this.lit(this.pale), 0.5); }
  lit(c) { const s = this.u.uSunC.value, k = this.u.uSky.value; return [c[0] * (s.x * 0.6 + k.x), c[1] * (s.y * 0.6 + k.y), c[2] * (s.z * 0.6 + k.z)]; }
  /** Sheriff's star: gold dust and glints pouring off the rider. */
  star(x, y, z, vx, vz) { if (Math.random() < 0.4 * this.dens) { const k = R(0.7, 0.9); this.line(LINE.SPARK, x + S(0.7), y + R(0.3, 2.3), z + S(0.7), vx * k + S(0.6), R(-0.3, 0.9), vz * k + S(0.6), R(0.25, 0.6), 0.016, R(0.04, 0.14), GOLDC, 0.7, -2.5); } }
  smoke(x, y, z, vx, vz, dark, k = 1) { this.cloud(AIR.SMOKE, x, y, z, vx + S(0.6), R(2.5, 5), vz + S(0.6), R(1.8, 3.4), 0.5 * k, R(2.6, 4.4) * k, dark ? SOOT : STEAM, dark ? 0.85 : 0.55, 1.1, 0.8, 0.8, y - 9); }

  /** A horse's breath hanging white in cold air. */
  breath(x, y, z, vx, vz, dx, dy, dz, k = 1) { if (Math.random() > this.dens) return; const q = R(0.55, 0.8), o = R(1, 2.6) * (0.5 + k * 0.5); this.cloud(AIR.MIST, x + S(0.04), y + S(0.03), z + S(0.04), vx * q + dx * o + S(0.25), dy * o + S(0.2), vz * q + dz * o + S(0.25), R(0.5, 1), 0.1, R(0.6, 1.1) * (0.6 + k * 0.4), POWDER, R(0.25, 0.45) * Math.min(1, 0.4 + k), 2.4, 0.15, 0.3, y - 3); }

  // ---- Water, mud ----
  splash(x, y, z, vx, vz, k = 1, mud = false) {
    const c = mud ? this.mud : FOAM; for (let i = this.n((mud ? 26 : 22) * k); i--;) { const a = Math.random() * TAU, s = R(1, 5.5) * (0.6 + k * 0.4), q = R(0.25, 0.8), up = R(2, mud ? 6 : 7.5) * (0.6 + Math.min(k, 2) * 0.4); if (mud) this.bit(BIT.WET, x, y + 0.05, z, vx * q + Math.cos(a) * s, up, vz * q + Math.sin(a) * s, R(0.8, 1.7), R(0.02, 0.09), c, y, R(1, 1.8)); else this.bit(BIT.WET, x, y + 0.05, z, vx * q + Math.cos(a) * s, up, vz * q + Math.sin(a) * s, R(0.4, 0.9), R(0.012, 0.045), c, y - 0.2, R(1.2, 3), 15); }
    if (!mud) for (let i = this.n(5 * k); i--;) { const a = Math.random() * TAU, q = R(0.35, 0.75); this.cloud(AIR.MIST, x + S(0.3), y + 0.2, z + S(0.3), vx * q + Math.cos(a) * R(1, 4), R(1.5, 4.5), vz * q + Math.sin(a) * R(1, 4), R(0.45, 0.95), 0.4, R(1.4, 2.6), FOAM, R(0.3, 0.55), 2.2, -0.9, 0.3, y); }
  }

  // ---- Bangs and knocks ----
  explode(x, y, z) {
    this.line(LINE.GLOW, x, y + 1.4, z, 0, 0, 0, 0.16, 20, 11, [3.5, 1.8, 0.6], 1); for (let i = this.n(26); i--;) { const a = Math.random() * TAU, u = Math.random(), s = R(4, 15); this.cloud(AIR.FIRE, x, y + 0.7, z, Math.cos(a) * s * (1 - u * 0.6), u * s, Math.sin(a) * s * (1 - u * 0.6), R(0.45, 1), R(1.2, 2), R(3, 5.4), FLAME, 0.95, 4, 2, 1, y); }
    for (let i = this.n(24); i--;) { const a = Math.random() * TAU, s = R(1, 8); this.cloud(AIR.SMOKE, x, y + 1, z, Math.cos(a) * s, R(2, 11), Math.sin(a) * s, R(2.6, 5), R(1.4, 2.2), R(5, 9), i % 3 ? SOOT : this.dust, 0.85, 1.9, 1.2, 1.2, y); }
    for (let i = this.n(30); i--;) { const a = Math.random() * TAU, s = R(8, 20); this.cloud(AIR.DUST, x, y + 0.3, z, Math.cos(a) * s, R(0.3, 2.4), Math.sin(a) * s, R(1.6, 3), R(1, 1.6), R(3.6, 6), this.dust, 0.7, 2.4, 0.3, 1, y); }
    for (let i = this.n(70); i--;) { const a = Math.random() * TAU, s = R(3, 17); this.bit(BIT.DIRT, x, y + 0.3, z, Math.cos(a) * s, R(5, 18), Math.sin(a) * s, R(1.6, 3), Math.random() < 0.3 ? R(0.12, 0.26) : R(0.03, 0.09), this.clod, y); }
    for (let i = this.n(60); i--;) { const a = Math.random() * TAU, s = R(8, 30); this.line(LINE.SPARK, x, y + 0.8, z, Math.cos(a) * s, R(3, 20), Math.sin(a) * s, R(0.4, 1.1), 0.045, R(0.4, 1.3), HOT, 1, -16); }
  }
  poof(x, y, z, c = this.dust, k = 1) { for (let i = this.n(11 * k); i--;) { const a = Math.random() * TAU, s = R(1, 6); this.cloud(AIR.DUST, x, y + 0.5, z, Math.cos(a) * s, R(0.4, 3.6), Math.sin(a) * s, R(0.8, 1.7), 0.7, R(2.2, 3.6), c, 0.65, 2.8, 0.4, 0.9, y); } }
  land(x, y, z, vx, vz, k = 1, surf = 0) {
    this.blast(x, y, z, vx * 1.3, vz * 1.3, 0.95 * k, surf); const g = this.ground(surf); if (g.water || g.dust < 0.2) return; const C = this.cloudCol(g);
    for (let i = this.n(9 * k); i--;) { const a = Math.random() * TAU, s = R(2.5, 6) * k; this.cloud(AIR.DUST, x + Math.cos(a), y + 0.25, z + Math.sin(a), vx * 0.25 + Math.cos(a) * s, R(0.2, 1.2), vz * 0.25 + Math.sin(a) * s, R(2.2, 4), 1, R(4, 7) * Math.min(1.3, k), C, R(0.35, 0.55), 1.8, 0.2, 0.7, y); }
    if (g.spark) this.sparks(x, y, z, vx, vz, 18 * k);
  }
  impact(x, y, z, vx, vz, k = 1) { this.poof(x, y, z, this.dust, 0.8 * k); for (let i = this.n(12 * k); i--;) this.bit(BIT.DIRT, x + S(0.3), y + R(0.4, 1.3), z + S(0.3), vx * R(0.2, 0.7) + S(5), R(1, 6), vz * R(0.2, 0.7) + S(5), R(0.6, 1.3), R(0.015, 0.05), Math.random() < 0.3 ? WOOD2 : this.clod, y); }
  splinters(x, y, z, vx, vz, n = 24, big = 1) { for (let i = this.n(n); i--;) this.bit(BIT.WOOD, x + S(0.4), y + R(0.2, 1.1), z + S(0.4), vx * R(0.25, 0.9) + S(6), R(1.5, 8), vz * R(0.25, 0.9) + S(6), R(1, 2.2), R(0.018, 0.05) * big, i % 3 ? WOOD : WOOD2, y, R(2.5, 6)); }
  shatter(x, y, z, vx, vz) { this.splinters(x, y, z, vx, vz, 40, 1.25); this.poof(x, y, z, this.dust, 0.7); this.line(LINE.GLOW, x, y + 1, z, vx * 0.3, 0, vz * 0.3, 0.2, 3.4, 1.4, [2.4, 1.2, 0.35], 0.8); for (let i = this.n(16); i--;) this.line(LINE.SPARK, x + S(0.5), y + R(0.4, 1.4), z + S(0.5), vx * R(0.5, 0.95) + S(4), R(1, 6), vz * R(0.5, 0.95) + S(4), R(0.35, 0.8), 0.028, R(0.08, 0.25), GOLDC, 1, -9); }
  clean(x, y, z, vx, vz, surf = 0) { this.sparks(x, y - 0.3, z, vx, vz, 5); this.blast(x, y - 0.4, z, vx, vz, 0.3, surf); }
  /** A small flag of dirt and torn paper when someone wins. */
  confetti(x, y, z, n = 60) { for (let i = this.n(n); i--;) this.bit(BIT.WOOD, x + S(1), y, z + S(1), S(7), R(6, 14), S(7), R(3, 5), R(0.035, 0.07), PARTY[Math.floor(Math.random() * PARTY.length)], y - 1.5, 0.12, 7); }
  devil(x, y, z, vx, vz) {
    for (let i = this.n(1.6); i--;) { const a = Math.random() * TAU, r = R(0.4, 2.2), s = R(6, 10); this.cloud(AIR.DUST, x + Math.cos(a) * r, y + R(0.1, 1), z + Math.sin(a) * r, vx * 0.95 - Math.sin(a) * s, R(1, 7), vz * 0.95 + Math.cos(a) * s, R(0.7, 1.7), 0.8, R(2.4, 4.2), this.dust, 0.62, 1.8, 1, 1.4, y); }
    for (let i = this.n(1.3); i--;) { const a = Math.random() * TAU; this.bit(i % 2 ? BIT.WOOD : BIT.DIRT, x + Math.cos(a) * 1.3, y + 0.3, z + Math.sin(a) * 1.3, vx - Math.sin(a) * 9, R(5, 12), vz + Math.cos(a) * 9, R(0.8, 1.6), R(0.02, 0.09), i % 2 ? WOOD2 : this.clod, y, R(1, 4), 13); }
  }
  fuse(x, y, z) { for (let i = this.n(1.4); i--;) this.line(LINE.SPARK, x, y, z, S(3.5), R(0.5, 4.5), S(3.5), R(0.12, 0.3), 0.02, 0.12, HOT, 1, -9); if (Math.random() < 0.25) this.cloud(AIR.SMOKE, x, y, z, S(0.4), 1.2, S(0.4), 0.9, 0.15, 0.9, STEAM, 0.35, 1, 0.6, 0.6, y - 3); }
  /** Gunfire: flash, smoke hanging where it was fired, a tracer, and sparks and grit where it lands. */
  shot(mx, my, mz, tx, ty, tz, vx, vz, { shotgun = false, hit = false, floor = my - 2 } = {}) {
    const dx = tx - mx, dy = ty - my, dz = tz - mz, L = Math.hypot(dx, dy, dz) || 1, ux = dx / L, uy = dy / L, uz = dz / L, k = shotgun ? 1.8 : 1;
    this.line(LINE.GLOW, mx + ux * 0.2, my + uy * 0.2, mz + uz * 0.2, vx, 0, vz, 0.07, 1.6 * k, 0.8 * k, [8, 4, 1.2], 1); for (let i = 3 + (shotgun ? 3 : 0); i--;) this.cloud(AIR.FIRE, mx + ux * 0.15 * i, my + uy * 0.15 * i, mz + uz * 0.15 * i, vx + ux * 6, uy * 6, vz + uz * 6, 0.09, 0.22 * k, 0.55 * k, [1, 0.5, 0.14], 1, 5, 0, 0, floor);
    for (let i = this.n(5 * k); i--;) this.cloud(AIR.SMOKE, mx + ux * R(0.1, 0.8), my, mz + uz * R(0.1, 0.8), vx * 0.55 + ux * R(1, 6) + S(0.6), R(0.2, 1.2), vz * 0.55 + uz * R(1, 6) + S(0.6), R(0.9, 1.9), 0.25 * k, R(1.1, 1.9) * k, STEAM, 0.42, 2.6, 0.5, 0.8, floor);
    for (let q = shotgun ? 9 : 1; q--;) { const sp = shotgun ? 0.1 : 0.004, v = 230, ax = ux + S(sp), ay = uy + S(sp * 0.5), az = uz + S(sp), l = shotgun ? Math.min(L, R(9, 16)) : L; this.line(LINE.TRACER, mx + ax * 2, my + ay * 2, mz + az * 2, ax * v, ay * v, az * v, Math.max(0.03, l / v), 0.03, shotgun ? 2 : 5, [5, 3, 1.2], shotgun ? 0.7 : 1); }
    if (shotgun && !hit) return; for (let i = this.n(10); i--;) this.line(LINE.SPARK, tx, ty, tz, -ux * R(1, 7) + S(5) + (hit ? vx * 0.8 : 0), R(1, 6), -uz * R(1, 7) + S(5) + (hit ? vz * 0.8 : 0), R(0.15, 0.45), 0.02, R(0.12, 0.4), HOT, 1, -14); if (hit) this.cloud(AIR.DUST, tx, ty, tz, vx * 0.8, 0.6, vz * 0.8, 0.7, 0.3, 1.4, this.dust, 0.6, 2, 0.3, 0.6, floor); else for (let i = this.n(4); i--;) this.cloud(AIR.DUST, tx, floor + 0.2, tz, S(1), R(1, 3), S(1), R(0.6, 1.2), 0.3, R(1, 1.8), this.dust, 0.6, 2.5, 0.3, 0.6, floor);
  }
  gold(x, y, z, vx, vz) { this.line(LINE.GLOW, x, y + 1, z, 0, 0, 0, 0.45, 2, 7, [3, 1.8, 0.5], 0.9); for (let i = this.n(70); i--;) { const a = Math.random() * TAU, s = R(1, 7); this.bit(BIT.GOLD, x, y + 0.7, z, vx * R(0.2, 0.8) + Math.cos(a) * s, R(4, 13), vz * R(0.2, 0.8) + Math.sin(a) * s, R(1.4, 2.8), R(0.025, 0.08), NUG, y, R(0.4, 1.4)); } for (let i = this.n(40); i--;) { const a = Math.random() * TAU; this.line(LINE.SPARK, x, y + 0.8, z, vx * R(0.3, 0.9) + Math.cos(a) * R(1, 7), R(2, 9), vz * R(0.3, 0.9) + Math.sin(a) * R(1, 7), R(0.5, 1.2), 0.03, R(0.08, 0.25), GOLDC, 1, -7); } this.poof(x, y, z, this.dust, 1); }
  /** Thin sheets of dust crossing the trail ahead. */
  drift(x, y, z, wx, wz, surf = 0) { const g = this.ground(surf); if (g.dust < 0.2) return; this.cloud(AIR.DUST, x, y + R(0.3, 1.4), z, wx + S(1), R(0, 0.3), wz + S(1), R(3, 5.5), R(2, 3.5), R(6, 11), this.cloudCol(g), R(0.05, 0.14), 0.15, 0.03, 0.6, y - 0.4); }

  // ---- Per frame: contact shade and ropes ----
  beginFrame() { this.sh = 0; this.rp = 0; }
  shadow(x, y, z, yaw, w, l, fy, bank, k = 1) { if (this.sh >= 96) return; const f = this._f.set(Math.sin(yaw), fy, Math.cos(yaw)).multiplyScalar(l * k), r = this._a.set(-Math.cos(yaw), bank, Math.sin(yaw)).multiplyScalar(-w * k); this._m.makeBasis(r, this._b.set(0, 1, 0), f).setPosition(x, y + 0.07, z); this.shadows.setMatrixAt(this.sh++, this._m); } // fy = rise per metre forward, bank = rise per metre right
  seg(ax, ay, az, bx, by, bz) { const a = this._a.set(ax, ay, az), b = this._b.set(bx, by, bz), d = this._v.subVectors(b, a), l = d.length() || 0.01; this._q.setFromUnitVectors(this._up, d.multiplyScalar(1 / l)); this._m.compose(a.add(b).multiplyScalar(0.5), this._q, this._s.set(1, l * 1.03, 1)); if (this.rp < this.ropes.instanceMatrix.count) this.ropes.setMatrixAt(this.rp++, this._m); }
  rope(ax, ay, az, bx, by, bz, t, throwK) { // throwK 0..1 while the loop is still flying out
    const N = this.SEG, dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, k = Math.min(1, throwK), tx = ax + dx * k, ty = ay + (by - ay) * k + Math.sin(k * Math.PI) * 2.5, tz = az + dz * k; let px = ax, py = ay, pz = az;
    for (let i = 1; i <= N; i++) { const q = i / N, w = Math.sin(q * 9 - t * 26) * 0.22 * Math.sin(q * Math.PI) * (1.6 - k), y = ay + (ty - ay) * q + Math.sin(q * Math.PI) * (k < 1 ? 1.2 : -0.35) + w * 0.6, x = ax + (tx - ax) * q + nx * w, z = az + (tz - az) * q + nz * w; this.seg(px, py, pz, x, y, z); px = x; py = y; pz = z; }
    const rad = k < 1 ? 1.1 : 0.62, tilt = k < 1 ? 0.35 : 0.12; let ox, oy, oz; for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU + t * (k < 1 ? 18 : 0), x = tx + Math.cos(a) * rad, z = tz + Math.sin(a) * rad, y = ty + Math.sin(a) * rad * tilt; if (i) this.seg(ox, oy, oz, x, y, z); ox = x; oy = y; oz = z; }
  }
  endFrame() { this.shadows.count = this.sh; this.shadows.instanceMatrix.needsUpdate = true; this.ropes.count = this.rp; this.ropes.instanceMatrix.needsUpdate = true; for (const r of [this.air, this.bits, this.lines, this.marks]) r.flush(); }
  dispose() { this.clearTrack(); this.lamp?.removeFromParent(); for (const o of this.group.children) { o.geometry.dispose(); o.material.dispose(); } this.air.geo.dispose(); for (const m of Object.values(this.airMats)) m.dispose(); this.shTex.dispose(); this.u.tA.value?.dispose(); this.u.tB.value?.dispose(); }
}
const PARTY = ['#b9ad97', '#8d8475', '#d6ccb6', '#6e5a43', '#8a4a2a'].map(rgb);

// ---- The picture: scene in HDR, dust at half size with soft edges, bloom, sun rays, then one finishing pass ----
const QV = 'varying vec2 u; void main(){ u = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const AO = /* glsl */`varying vec2 u; uniform sampler2D tDepth; uniform vec4 P; uniform vec2 F, px; float lz(vec2 q){ return P.y / (texture2D(tDepth, q).r * 2.0 - 1.0 + P.x); } vec3 at(vec2 q){ float z = lz(q); return vec3((q * 2.0 - 1.0) * F * z, -z); }
  void main(){ vec2 w = (floor(u / px) + 0.5) * px; float d0 = lz(w); if (d0 > 70.0) { gl_FragColor = vec4(1.0); return; } vec3 p = at(w), r = at(w + vec2(px.x, 0.0)) - p, l = p - at(w - vec2(px.x, 0.0)), t = at(w + vec2(0.0, px.y)) - p, b = p - at(w - vec2(0.0, px.y)); vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b)); float ph = 6.283 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))), rad = clamp(0.55 / d0 / F.y, 0.004, 0.12), o = 0.0;
    for (int i = 0; i < 9; i++) { float k = (float(i) + 0.6) / 9.0, a = ph + float(i) * 2.4; vec3 v = at((floor((w + vec2(cos(a) * F.y / F.x, sin(a)) * rad * k) / px) + 0.5) * px) - p; float q = dot(v, v); o += max(0.0, dot(n, v) / sqrt(q + 1e-4) - 0.12) / (1.0 + q * 2.2); } gl_FragColor = vec4(vec3(clamp(1.0 - o * 0.26, 0.0, 1.0)), 1.0); }`;
const PRE = /* glsl */`varying vec2 u; uniform sampler2D tS, tA; uniform vec2 px; uniform float thr; void main(){ vec3 c = vec3(0.0); float w = 0.0; for (int i = 0; i < 4; i++) { vec2 q = u + px * (vec2(float(i & 1), float(i >> 1)) * 2.0 - 1.0); vec4 a = texture2D(tA, q); vec3 s = min(texture2D(tS, q).rgb, vec3(24.0)) * (1.0 - a.a) + a.rgb; float l = max(s.r, max(s.g, s.b)), k = 1.0 / (1.0 + l); c += s * smoothstep(thr * 0.75, thr * 1.6, l) * k; w += k; } gl_FragColor = vec4(c / w, 1.0); }`;
const DOWN = 'varying vec2 u; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, u).rgb * 4.0; for (int i = 0; i < 4; i++) c += texture2D(t, u + px * (vec2(float(i & 1), float(i >> 1)) * 2.0 - 1.0)).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }';
const UP = 'varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec2 d = vec2(float(i & 1), float(i >> 1)) * 2.0 - 1.0; c += texture2D(t, u + px * d).rgb * 2.0 + texture2D(t, u + px * 2.0 * (i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : vec2(0, -1))).rgb; } gl_FragColor = vec4(c / 12.0 * k, 1.0); }';
const RAYS = /* glsl */`varying vec2 u; uniform sampler2D tS, tDepth, tA; uniform vec2 sun; uniform float asp; void main(){ vec2 d = (sun - u) / 26.0; d *= min(1.0, 0.75 / max(length(d * 26.0 * vec2(asp, 1.0)), 0.001)); float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))); vec3 c = vec3(0.0); float w = 1.0; vec2 q = u + d * j; for (int i = 0; i < 26; i++) { if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0 && texture2D(tDepth, q).r > 0.99999) { vec3 s = min(texture2D(tS, q).rgb, vec3(6.0)) * (1.0 - texture2D(tA, q).a); c += s * w * smoothstep(0.5, 0.0, length((q - sun) * vec2(asp, 1.0))); } w *= 0.96; q += d; } gl_FragColor = vec4(c / 26.0, 1.0); }`;
const FIN = /* glsl */`varying vec2 u; uniform sampler2D tS, tA, tB, tL, tO, tR, tDepth; uniform vec2 res, px, c0, lpx; uniform vec4 P; uniform float blur, asp, time, bloom, ao, rays, con, sat, split, vig, grain, hit, dark; uniform vec3 shC, hiC;
  float lz(vec2 q){ return P.y / (texture2D(tDepth, q).r * 2.0 - 1.0 + P.x); }
  #ifdef FULL
  vec4 air(vec2 q, float z){ vec2 g = q / px - 0.5, f = fract(g); g = (floor(g) + 0.5) * px; vec4 s = vec4(0.0); float w = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i & 1), float(i >> 1)), r = g + o * px; float b = mix(1.0 - f.x, f.x, o.x) * mix(1.0 - f.y, f.y, o.y), k = b / (0.02 + abs(lz(r) - z) / z) + 1e-5; s += texture2D(tA, r) * k; w += k; } return s / w; }
  vec3 pic(vec2 q){ float z = lz(q); vec4 a = air(q, z); float o = mix(1.0, (texture2D(tO, q).r + texture2D(tO, q + px * vec2(1.3, 0.6)).r + texture2D(tO, q + px * vec2(-0.6, 1.3)).r + texture2D(tO, q + px * vec2(-1.3, -0.6)).r + texture2D(tO, q + px * vec2(0.6, -1.3)).r) * 0.2, ao); return texture2D(tS, q).rgb * o * (1.0 - a.a) + a.rgb; }
  vec3 rough(vec2 q){ vec4 a = texture2D(tA, q); return min(texture2D(tS, q).rgb, vec3(8.0)) * (1.0 - a.a) + a.rgb; }
  #endif
  void main(){ vec3 col;
    #ifdef FULL
    vec2 d = u - c0; float r = length(d * vec2(asp * 0.55, 1.0)), m = smoothstep(0.36, 0.72, r) * blur; if (m > 0.0004) m *= smoothstep(14.0, 32.0, lz(u)); // only the far scenery streaks; riders and the ground near them stay sharp
    col = pic(u); if (m > 0.0004) { float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)) + time * 7.0)); vec3 s = vec3(0.0); for (int i = 0; i < 8; i++) s += rough(u - d * ((float(i) + j) / 8.0) * m); col = mix(col, s / 8.0, smoothstep(0.0004, 0.004, m)); }
    // the lens: a little softness toward the edges, and bright things smear sideways like anamorphic glass
    { float soft = smoothstep(0.62, 1.15, length((u - 0.5) * vec2(1.7, 2.0))); if (soft > 0.01) { vec2 o = (u - 0.5) * 0.007 * soft; vec3 s = rough(u - o) + rough(u + o) + rough(u + vec2(-o.y, o.x) * 0.7) + rough(u - vec2(-o.y, o.x) * 0.7); col = mix(col, s * 0.25, soft * 0.85); } }
    float near0 = mix(0.3, 1.0, smoothstep(6.0, 30.0, lz(u)));
    col += (texture2D(tB, u).rgb * bloom + texture2D(tR, u).rgb * rays) * near0;
    { vec3 k = vec3(0.0); float w = 0.0; for (int i = -5; i <= 5; i++) { float f = 1.0 - abs(float(i)) / 6.0; k += texture2D(tL, u + vec2(float(i) * lpx.x * 2.2, 0.0)).rgb * f; w += f; } k /= w; float l = dot(k, vec3(0.3, 0.59, 0.11)); col += k * smoothstep(0.08, 0.9, l) * vec3(0.55, 0.72, 1.0) * bloom * 0.55; }
    #else
    col = texture2D(tS, u).rgb;
    #endif
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    col = gl_FragColor.rgb; col = sqrt(max(col, 0.0)); float l = dot(col, vec3(0.3, 0.59, 0.11)); col = mix(vec3(l), col, sat); // grade in a roughly even-stepped space
    col = mix(col, col * col * (3.0 - 2.0 * col), (con - 1.0) * 2.2); vec3 tone = mix(shC, hiC, smoothstep(0.1, 0.8, l)); col *= mix(vec3(1.0), tone, split); col = mix(col, col + (shC - 1.0) * 0.05, split * (1.0 - smoothstep(0.0, 0.35, l)));
    col = col * 0.978 + mix(vec3(0.018), vec3(0.018) * shC, 0.5); // shadows stay deep but never a flat black hole
    vec2 q = (u - 0.5) * 2.0; float v = smoothstep(0.45, 1.55, length(q * vec2(0.92, 1.0))); col *= 1.0 - (vig + hit * 0.5) * v; col = mix(col, vec3(l * 0.55, l * 0.12, l * 0.08), hit * v * 0.7); col *= 1.0 - dark;
    float g = fract(sin(dot(floor(gl_FragCoord.xy / max(1.0, res.y / 1100.0)) + fract(time) * 517.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; col += g * grain * (1.0 - l * 0.6); col = max(col, 0.0); gl_FragColor = vec4(col * col, 1.0);
    #include <colorspace_fragment>
  }`;
const tone = (hex) => { const c = new THREE.Color(hex), v = new THREE.Vector3(c.r, c.g, c.b).addScalar(0.02), l = v.x * 0.3 + v.y * 0.59 + v.z * 0.11; return v.multiplyScalar(1 / l).clampScalar(0.4, 1.9); };

export class Picture {
  constructor({ low = false } = {}) {
    this.low = low; this.sets = new Map(); this.cam = new THREE.Camera(); this.scene = new THREE.Scene(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.quad = new THREE.Mesh(g, null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const M = (f, u, defines) => new THREE.ShaderMaterial({ vertexShader: QV, fragmentShader: f, depthTest: false, depthWrite: false, defines: defines || {}, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])) }), v2 = () => new THREE.Vector2(), v4 = () => new THREE.Vector4();
    const fin = () => ({ tS: null, tA: null, tB: null, tL: null, lpx: v2(), tO: null, tR: null, tDepth: null, res: v2(), px: v2(), c0: new THREE.Vector2(0.5, 0.55), P: v4(), blur: 0, asp: 1.6, time: 0, bloom: 0.5, ao: 0.8, rays: 0, con: 1.08, sat: 0.95, split: 0.25, vig: 0.35, grain: 0.05, hit: 0, dark: 0, shC: new THREE.Vector3(1, 1, 1), hiC: new THREE.Vector3(1, 1, 1) });
    this.full = M(FIN, fin(), { FULL: 1 }); this.lite = M(FIN, fin()); this.aoM = M(AO, { tDepth: null, P: v4(), F: v2(), px: v2() }); this.pre = M(PRE, { tS: null, tA: null, px: v2(), thr: 1.1 }); this.down = M(DOWN, { t: null, px: v2() }); this.up = M(UP, { t: null, px: v2(), k: 1 }); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true; this.rays = M(RAYS, { tS: null, tA: null, tDepth: null, sun: v2(), asp: 1.6 });
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); this.black.needsUpdate = true; this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true; this.v = new THREE.Vector3(); this.setGrade();
  }
  setGrade(g = {}, night = false) {
    this.g = { exposure: 1, contrast: 1.1, saturation: 0.94, split: 0.3, bloom: 0.45, threshold: 1.1, shafts: night ? 0.2 : 0.32, vignette: 0.42, grain: this.low ? 0 : 0.045, ao: 0.85, shadows: night ? '#5a6c96' : '#6f7884', highlights: '#c9ad84', ...g };
    for (const m of [this.full, this.lite]) { const u = m.uniforms, q = this.g; u.con.value = q.contrast; u.sat.value = q.saturation; u.split.value = q.split * 0.55; u.vig.value = this.low ? q.vignette * 0.6 : q.vignette; u.grain.value = this.low ? 0 : q.grain; u.shC.value = tone(q.shadows); u.hiC.value = tone(q.highlights); } this.pre.uniforms.thr.value = Math.max(1.25, this.g.threshold + 0.3); // only fire, lamps, glint and the sun itself bloom
  }
  // One set of buffers per view size, so a mixed split screen never reallocates.
  set(w, h, full) {
    const key = w + 'x' + h + (full ? 'f' : 'l'); let s = this.sets.get(key); if (s) { s.used = performance.now(); return s; }
    if (this.sets.size > 8) { let old = null; for (const [k, v] of this.sets) if (!old || v.used < old[1].used) old = [k, v]; this.drop(old[0]); }
    const H = THREE.HalfFloatType, rt = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(a)), Math.max(1, Math.round(b)), { type: H, depthBuffer: false, ...o }); s = { used: performance.now(), all: [] };
    s.main = rt(w, h, { depthBuffer: true, samples: this.low ? 2 : 4 }); if (full) { const d = s.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; s.air = rt(w / 2, h / 2); s.ao = rt(w / 2, h / 2, { type: THREE.UnsignedByteType }); s.rays = rt(w / 4, h / 4); s.b = [4, 8, 16, 32, 64].map((k) => rt(w / k, h / k)); }
    s.all = [s.main, s.air, s.ao, s.rays, ...(s.b || [])].filter(Boolean); this.sets.set(key, s); return s;
  }
  drop(k) { const s = this.sets.get(k); if (!s) return; for (const t of s.all) { t.depthTexture?.dispose(); t.dispose(); } this.sets.delete(k); }
  clear() { for (const k of [...this.sets.keys()]) this.drop(k); }
  pass(R, m, target) { this.quad.material = m; R.setRenderTarget(target); R.render(this.scene, this.cam); }
  /** Draws one view. `o`: { full, w, h (device pixels), blur, hit, time, sunDir, sunVisible, place() -> sets the canvas viewport }. */
  draw(R, scene, cam, fx, o) {
    const s = this.set(o.w, o.h, o.full), n = cam.near, f = cam.far, P = [-(f + n) / (f - n), -2 * f * n / (f - n)], fin = o.full ? this.full : this.lite, u = fin.uniforms, g = this.g, fu = fx.u; fu.uClear.value = o.focus ? 0.88 : 0; if (o.focus) { const v = this.v.copy(o.focus).applyMatrix4(cam.matrixWorldInverse), z = Math.max(1, -v.z), k = cam.projectionMatrix.elements[5] / z; fu.uGap.value = z; v.applyMatrix4(cam.projectionMatrix); fu.uFocus.value.set(v.x, v.y, (1.7 * k) / cam.aspect, 1.9 * k); }
    R.setRenderTarget(s.main); R.clear(); R.render(scene, cam);
    if (o.full) {
      const px = 1 / s.air.width, py = 1 / s.air.height, d = s.main.depthTexture; fu.tDepth.value = d; fu.uRes.value.set(s.air.width, s.air.height); fu.uProj.value.set(P[0], P[1], 0, 0);
      const sh = o.sun?.castShadow && o.sun.shadow?.map?.depthTexture; if (sh && sh.compareFunction) { fu.uShadow.value = sh; fu.uShadowM.value.copy(o.sun.shadow.matrix); fx.airMesh.material = fx.airMats.shaded; } else fx.airMesh.material = fx.airMats.soft;
      R.setRenderTarget(s.air); R.setClearColor(0x000000, 0); R.clear(); R.render(fx.airScene, cam);
      if (g.ao > 0) { const a = this.aoM.uniforms, t = Math.tan((cam.fov * Math.PI) / 360); a.tDepth.value = d; a.P.value.set(P[0], P[1], 0, 0); a.F.value.set(t * cam.aspect, t); a.px.value.set(1 / o.w, 1 / o.h); this.pass(R, this.aoM, s.ao); }
      const pu = this.pre.uniforms; pu.tS.value = s.main.texture; pu.tA.value = s.air.texture; pu.px.value.set(1 / o.w, 1 / o.h); this.pass(R, this.pre, s.b[0]); for (let i = 1; i < s.b.length; i++) { const q = this.down.uniforms; q.t.value = s.b[i - 1].texture; q.px.value.set(1 / s.b[i - 1].width, 1 / s.b[i - 1].height); this.pass(R, this.down, s.b[i]); }
      const ac = R.autoClear; R.autoClear = false; for (let i = s.b.length - 1; i > 0; i--) { const q = this.up.uniforms; q.t.value = s.b[i].texture; q.px.value.set(0.8 / s.b[i].width, 0.45 / s.b[i].height); q.k.value = 0.85; this.pass(R, this.up, s.b[i - 1]); } R.autoClear = ac;
      let ray = 0; if (g.shafts > 0 && o.sunDir) { const v = this.v.copy(cam.position).addScaledVector(o.sunDir, 1000).project(cam); if (v.z < 1 && Math.abs(v.x) < 1.6 && Math.abs(v.y) < 1.6) { ray = g.shafts * THREE.MathUtils.smoothstep(1.6 - Math.max(Math.abs(v.x), Math.abs(v.y)), 0, 0.6); const r = this.rays.uniforms; r.tS.value = s.main.texture; r.tA.value = s.air.texture; r.tDepth.value = d; r.sun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); r.asp.value = cam.aspect; this.pass(R, this.rays, s.rays); } }
      u.tA.value = s.air.texture; u.tB.value = s.b[0].texture; u.tL.value = s.b[2].texture; u.lpx.value.set(1 / s.b[2].width, 1 / s.b[2].height); u.tO.value = g.ao > 0 ? s.ao.texture : this.white; u.tR.value = ray ? s.rays.texture : this.black; u.tDepth.value = d; u.rays.value = ray; u.ao.value = g.ao; u.bloom.value = g.bloom * 0.3; u.P.value.set(P[0], P[1], 0, 0); u.px.value.set(px, py); u.blur.value = o.blur || 0;
    } else { fx.airMesh.material = fx.airMats.plain; R.render(fx.airScene, cam); }
    u.tS.value = s.main.texture; u.res.value.set(o.w, o.h); u.asp.value = cam.aspect; u.time.value = o.time % 61; u.hit.value = o.hit || 0; u.dark.value = o.dark || 0; this.quad.material = fin; R.setRenderTarget(null); o.place(); R.render(this.scene, this.cam);
  }
  dispose() { this.clear(); for (const m of [this.full, this.lite, this.aoM, this.pre, this.down, this.up, this.rays]) m.dispose(); this.quad.geometry.dispose(); this.black.dispose(); this.white.dispose(); }
}
