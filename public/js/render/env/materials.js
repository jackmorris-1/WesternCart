// Shaders for the land, rock, timber and plants, plus the air between them (fog that glows towards the sun and pools in low ground).
import * as THREE from 'three';
import { take, drop, TEX } from './assets.js';

// ---- Air. One shared set of numbers read by every built-in material (horses and props too), so the whole scene sits in the same light. ----
export const AIR = { dir: new THREE.Vector3(0, 1, 0), col: new THREE.Color(0, 0, 0), glow: new THREE.Color(0, 0, 0), p: new THREE.Vector4(0, 0, 0, 0), q: new THREE.Vector4(0, 0, 0, 0) }; // p: start, density, low-fog height, falloff; q: low-fog amount, on, clearest it gets
{
  const S = THREE.ShaderChunk;
  S.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogW;\n#endif';
  S.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vFogW = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;\n#endif';
  S.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogW;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear; uniform float fogFar;
  #endif
  struct Air { vec3 dir; vec3 col; vec3 glow; vec4 p; vec4 q; }; uniform Air air;
  vec4 airAt(vec3 w) { float D = length(w); vec3 v = w / max(D, .001); float f = 1. - exp(-pow(max(0., D - air.p.x) * air.p.y, 1.25)); f = min(f, air.q.z);
    float k = air.p.w, hy = w.y * k; float od = air.q.x * D * exp(clamp(-(cameraPosition.y - air.p.z) * k, -8., 3.)) * (abs(hy) > .001 ? (1. - exp(clamp(-hy, -8., 8.))) / hy : 1.); f = 1. - (1. - f) * exp(-od);
    float s = max(0., dot(v, air.dir)); return vec4(air.col + air.glow * (pow(s, 5.) * .45 + pow(s, 28.) * .55), f); }
  vec3 airOut(vec3 c) {
    #ifdef TONE_MAPPING
      c = toneMapping(c);
    #endif
    return linearToOutputTexel(vec4(c, 1.)).rgb; }
#endif`;
  S.fog_fragment = `#ifdef USE_FOG
  if (air.q.y > .5) { vec4 a_ = airAt(vFogW); gl_FragColor.rgb = mix(gl_FragColor.rgb, airOut(a_.rgb), a_.a); }
  else {
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
    float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor); }
#endif`;
  for (const k in THREE.ShaderLib) { const u = THREE.ShaderLib[k].uniforms; if (u?.fogColor && !u.air) u.air = { value: AIR }; }
}
export const fogUniforms = () => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), air: { value: AIR } });

export const G = { t: { value: 0 }, flick: { value: 1 }, dim: { value: 1 }, wind: { value: new THREE.Vector2(1, 0.4) }, wet: { value: 0 }, sunC: { value: new THREE.Color(1, 1, 1) } }; // shared clocks and dials

const NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ return vn(p)*.55 + vn(p*2.13+7.3)*.3 + vn(p*4.7+3.1)*.15; }`;

// Every scenery surface carries aLit: rgb = lamplight baked in, a = how much sky it sees (0 deep in a mine).
export function lit(m, { vert = '', vbody = '', frag = '', map = null, normal = null, rough = null, uniforms = {}, key, after = '' }) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { uFlick: G.flick, uDim: G.dim, uT: G.t });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aLit; varying vec4 vLit; varying vec3 vWP, vWN; uniform float uT;\n${vert}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n vLit = aLit;`)
      .replace('#include <project_vertex>', `${vbody}\n { vec4 q_ = vec4(transformed, 1.); vec3 n_ = objectNormal;\n#ifdef USE_INSTANCING\n q_ = instanceMatrix * q_; n_ = mat3(instanceMatrix) * n_;\n#endif\n vWP = (modelMatrix * q_).xyz; vWN = mat3(modelMatrix) * n_; }\n#include <project_vertex>`);
    let L = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= smoothstep(.25, .75, vLit.a);').replace('getSunLightInfo( sunLight, directLight );', 'getSunLightInfo( sunLight, directLight ); directLight.color *= smoothstep(.25, .75, vLit.a);');
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vLit; varying vec3 vWP, vWN; uniform float uFlick, uDim, uT;\n${NOISE}\n${frag}`).replace('#include <lights_fragment_begin>', L)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n { float o_ = min(1., vLit.a / max(uDim, .05)); reflectedLight.indirectDiffuse *= o_; reflectedLight.indirectSpecular *= o_ * o_; reflectedLight.indirectDiffuse += material.diffuseColor * vLit.rgb * uFlick; }\n${after}`);
    if (map) f = f.replace('#include <map_fragment>', map); if (normal) f = f.replace('#include <normal_fragment_maps>', normal); if (rough) f = f.replace('#include <roughnessmap_fragment>', rough); s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => key; return m;
}

// A map's own set of materials. `L` is the look (see themes.js).
export class Palette {
  constructor(L, hi) { this.L = L; this.hi = hi; this.held = []; this.mats = []; this.size = hi ? null : [512, 512]; this.U = []; }
  tex(n, srgb, opts = {}) { const t = take(`tex/${n}${srgb ? '' : '_n'}.jpg`, { srgb, size: this.size, aniso: this.hi ? 8 : 4, fill: srgb ? [150, 130, 110, 255] : [128, 128, 128, 255], ...opts }); this.held.push(t); return { value: t }; }
  // Tint uniform: multiplies a photo texture so its average lands on the wanted colour (k = how far to push it).
  tint(n, hex, k = 1) { const u = { value: new THREE.Color(1, 1, 1) }, set = () => { const a = TEX[n]?.avg; if (!a || !hex) return; const c = new THREE.Color(hex); u.value.setRGB(1 + (c.r / a[0] - 1) * k, 1 + (c.g / a[1] - 1) * k, 1 + (c.b / a[2] - 1) * k); }; set(); this.U.push(set); return u; }
  settle() { for (const f of this.U) f(); }
  keep(m) { this.mats.push(m); return m; }
  dispose() { for (const t of this.held) drop(t); for (const m of this.mats) m.dispose(); }

  // Land and trail together. aMix: road, extra surface (mud), rock, second ground. aRoad: side offset (m), half width, ruts strength, puddle depth. aDir: the way right across the trail.
  ground() {
    const L = this.L, g = L.ground, U = { tA: this.tex(g.base[0], 1), nA: this.tex(g.base[0]), tB: this.tex(g.alt[0], 1), nB: this.tex(g.alt[0]), tD: this.tex(g.road[0], 1), nD: this.tex(g.road[0]), tM: this.tex(g.mud[0], 1), nM: this.tex(g.mud[0]), tR: this.tex(g.rock[0], 1), nR: this.tex(g.rock[0]),
      cA: this.tint(...g.base), cB: this.tint(...g.alt), cD: this.tint(...g.road), cM: this.tint(...g.mud), cR: this.tint(...g.rock), sc: { value: new THREE.Vector4(1 / (g.scale || 3.6), 1 / (g.roadScale || 3.2), 1 / (g.rockScale || 7), 0) }, wet: { value: new THREE.Vector4(L.wet?.road ?? 0, L.wet?.land ?? 0, L.wet?.mud ?? 0.75, L.wet?.pools ?? 0) }, ice: { value: new THREE.Color(L.ice || '#9fc4d4') }, snow: { value: L.snow || 0 }, rutK: { value: g.ruts ?? 1 } };
    this.groundU = U; const m = this.keep(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }));
    return lit(m, { key: 'land4' + this.hi, uniforms: U, vert: 'attribute vec4 aMix; attribute vec4 aRoad; attribute vec3 aDir; varying vec4 vMix; varying vec4 vRoad; varying vec3 vDir;', vbody: 'vMix = aMix; vRoad = aRoad; vDir = aDir;',
      frag: `varying vec4 vMix; varying vec4 vRoad; varying vec3 vDir; uniform sampler2D tA, nA, tB, nB, tD, nD, tM, nM, tR, nR; uniform vec3 cA, cB, cD, cM, cR, ice; uniform vec4 sc, wet; uniform float snow, rutK; vec3 gN; float gR; float gAO;
      vec2 rot(vec2 p){ return vec2(p.x * .8 - p.y * .6, p.x * .6 + p.y * .8); }
      void lay(sampler2D t, sampler2D n, vec2 uv, float far, vec3 c, out vec3 a, out vec3 nh){ vec2 u2 = rot(uv) * .31 + .37; vec3 a1 = texture2D(t, uv).rgb, a2 = texture2D(t, u2).rgb; a = mix(a1, a2, .38 + far * .5) * c; vec3 n1 = texture2D(n, uv).rgb, n2 = texture2D(n, u2).rgb; nh = vec3((n1.xy - .5) * 2. * (1. - far * .75) + (n2.xy - .5) * vec2(.9), mix(n1.z, n2.z, .35)); }`,
      map: `
      vec2 P = vWP.xz; float cd = length(vWP - cameraPosition), far = smoothstep(18., 130., cd); vec3 wn0 = normalize(vWN);
      float big = fb(P * .021), mid = fb(P * .13 + 9.), fine = vn(P * .9);
      vec3 aA, hA, aB, hB, aD, hD, aM, hM; lay(tA, nA, P * sc.x, far, cA, aA, hA); lay(tB, nB, rot(P) * sc.x * .9, far, cB, aB, hB);
      float d = vRoad.x, hw = max(vRoad.y, 1.), u = d / hw, conf = vRoad.z; vec2 along = vec2(-vDir.y, vDir.x);
      // soft, wandering trail edge
      float road = clamp(vMix.x + ((mid - .5) * 1.1 + (hA.z - .5) * .5) * (1. - abs(vMix.x * 2. - 1.)), 0., 1.); road = smoothstep(.3, .72, road);
      vec3 c = aA, h = hA; float wB = clamp(vMix.w + (big - .5) * 1.3 + (mid - .5) * .7, 0., 1.); wB = smoothstep(.42 - .12, .58 + .12, wB + (hB.z - hA.z) * .35); c = mix(aA, aB, wB); h = mix(hA, hB, wB);
      float wet_ = wet.y * smoothstep(.35, .75, big + .15);
      gAO = 1.;
      if (road > .01) { lay(tD, nD, P * sc.y, far, cD, aD, hD);
        float rut = (exp(-pow((abs(abs(u) - .27) - .0) * hw / .55, 2.)) + .7 * exp(-pow((abs(u + .06) - .62) * hw / .5, 2.))) * conf * rutK * (.55 + .6 * mid), churn = exp(-pow(u * 2.1, 2.)) * conf;
        float rl = smoothstep(.0, 1., road + (hD.z - h.z) * .45 * (1. - road)); aD *= 1. + (mid - .5) * .34 + (big - .5) * .22; aD *= 1. - rut * .34; aD *= 1. + churn * .06;
        c = mix(c, aD, rl); h = mix(h, vec3(hD.xy * (1. + churn * .9), hD.z), rl);
        // wheel ruts bend the light
        float dr = dFdx(rut) * dFdx(d) + dFdy(rut) * dFdy(d), gg = dFdx(d) * dFdx(d) + dFdy(d) * dFdy(d) + 1e-5; h.xy += vDir.xy * clamp(dr / gg * .16, -.6, .6) * (1. - far) * rl; h.z -= rut * .35 * rl;
        // tufts and stones creeping in from the side and along the crown
        wet_ = mix(wet_, wet.x * (.55 + rut * .8 + (mid - .5)), rl); }
      float mud = smoothstep(.25, .7, vMix.y + (mid - .5) * .7 * (1. - abs(vMix.y * 2. - 1.)));
      if (mud > .01) { lay(tM, nM, P * sc.y * .8, far, cM, aM, hM); c = mix(c, aM * (.8 + mid * .4), mud); h = mix(h, vec3(hM.xy * 1.3, hM.z), mud); wet_ = mix(wet_, wet.z * (1.15 - hM.z * .5), mud); }
      // rock shows on steep ground
      float rk = clamp(vMix.z + smoothstep(.80, .58, wn0.y + (mid - .5) * .22), 0., 1.); rk = smoothstep(.2, .75, rk + (h.z - .5) * -.2);
      if (rk > .01) { vec3 b = abs(wn0); b = b * b * b; b /= b.x + b.y + b.z; vec3 rx = texture2D(tR, vWP.zy * sc.z).rgb, ry = texture2D(tR, P * sc.z).rgb, rz = texture2D(tR, vWP.xy * sc.z).rgb; vec3 rc = (rx * b.x + ry * b.y + rz * b.z) * cR; rc *= .8 + .4 * vn(vec2(vWP.y * .8 + big * 5., big * 3.));
        vec3 qx = texture2D(nR, vWP.zy * sc.z).rgb, qy = texture2D(nR, P * sc.z).rgb, qz = texture2D(nR, vWP.xy * sc.z).rgb; vec3 rn = vec3((qz.x * 2. - 1.) * b.z + (qy.x * 2. - 1.) * b.y, (qx.x * 2. - 1.) * b.x + (qy.y * 2. - 1.) * b.y, qx.z * b.x + qy.z * b.y + qz.z * b.z); c = mix(c, rc, rk); h = mix(h, vec3(rn.xy * 1.1, rn.z), rk); wet_ *= 1. - rk * .6; }
      // snow caps the flats
      if (snow > .001) { float sn = smoothstep(.45, .8, wn0.y + (mid - .5) * .4 + (h.z - .5) * .25) * snow * (1. - road * .55); c = mix(c, vec3(.72, .78, .88) * (.9 + .15 * mid), sn); h.xy *= 1. - sn * .5; }
      c *= .78 + .44 * big; c *= .82 + .26 * smoothstep(.0, .75, h.z); gAO = .6 + .4 * smoothstep(0., .5, h.z);
      gR = .96 - .12 * h.z;
      // damp soil darkens, hollows fill with water and mirror the sky
      wet_ = clamp(wet_, 0., 1.); float pool = vRoad.w > 0. ? smoothstep(.34, .5, vRoad.w + (mid - .5) * .5 + (.5 - h.z) * .34) : 0.; pool = max(pool, smoothstep(.62, .8, wet_ * wet.w * 1.25 + (.5 - h.z) * .55 + (mid - .5) * .5) * step(.01, wet.w) * (1. - rk));
      float damp_ = max(max(wet_, pool), vRoad.w > 0. ? smoothstep(.0, .4, vRoad.w) * .8 : 0.); c *= mix(1., .42, damp_); gR = mix(gR, .34 + .3 * h.z, damp_);
      float iceK = vDir.z; if (iceK > .01) { float cr = fb(P * .35), ck = smoothstep(.035, .0, abs(fb(P * .22 + 3.) - .5)) + .6 * smoothstep(.03, 0., abs(fb(P * .6 + 13.) - .47)); vec3 ic = mix(ice * .5, ice * 1.15, cr) + ck * .22; float fr = smoothstep(.45, .7, fb(P * .5 + 21.)); ic = mix(ic, vec3(.7, .77, .86), fr * .7); c = mix(c, ic, iceK); h.xy = mix(h.xy, h.xy * (.1 + fr * .4), iceK); gR = mix(gR, mix(.07, .75, fr), iceK); }
      c = mix(c, c * .35 + vec3(.012, .011, .009), pool); h.xy *= 1. - pool * .985; gR = mix(gR, .035, pool); gAO = mix(gAO, 1., pool);
      gN = normalize(mix(vec3(wn0.x + h.x * .55, wn0.y, wn0.z - h.y * .55), vec3(0., 1., 0.), pool)); diffuseColor.rgb = c;`,
      normal: 'normal = normalize((viewMatrix * vec4(gN, 0.)).xyz);', rough: 'float roughnessFactor = clamp(gR, .03, 1.);', after: 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO;' });
  }

  // Cliffs, walls and boulders: photo rock pressed on from three sides, layered colour, grit gathering on ledges. Vertex colour = shade in the cracks.
  rock({ tex = this.L.rock.tex, tint = this.L.rock.tint, tint2 = this.L.rock.tint2, scale = this.L.rock.scale || 6, cover = this.L.rock.cover ?? 0.6, bands = this.L.rock.bands ?? 0.6, streak = this.L.rock.streak ?? 0.5, wet = this.L.rock.wet || 0, side = THREE.FrontSide, coverTex = this.L.ground.base, rough = 0.9 } = {}) {
    const t2 = this.L.rock.tex2 || tex, U = { tR: this.tex(tex, 1), nR: this.tex(tex), tR2: this.tex(t2, 1), nR2: this.tex(t2), c3: this.tint(t2, tint), tC: this.tex(coverTex[0], 1), cC: this.tint(...coverTex), c1: this.tint(tex, tint), c2: this.tint(tex, tint2 || tint), rk: { value: new THREE.Vector4(1 / scale, cover, bands, streak) }, rq: { value: new THREE.Vector4(wet, this.L.snow || 0, rough, this.L.gold || 0) } };
    const m = this.keep(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, vertexColors: true, side }));
    return lit(m, { key: 'rock4' + side, uniforms: U, frag: `uniform sampler2D tR, nR, tR2, nR2, tC; uniform vec3 cC, c1, c2, c3; uniform vec4 rk, rq; vec3 gN; float gR;`,
      map: `
      vec3 wn = normalize(vWN) * (gl_FrontFacing ? 1. : -1.), P = vWP; vec3 b = pow(abs(wn), vec3(5.)); b /= b.x + b.y + b.z; float cd = length(vWP - cameraPosition), far = smoothstep(40., 260., cd);
      float lo = fb(P.xz * .037 + P.y * .021), mid = fb(vec2(P.x + P.z, P.y) * .31); vec3 Q = P * rk.x;
      vec3 a = texture2D(tR, Q.zy).rgb * b.x + texture2D(tR, Q.xz).rgb * b.y + texture2D(tR, Q.xy).rgb * b.z; vec3 a2 = (texture2D(tR2, Q.zy * .23 + .3).rgb * b.x + texture2D(tR2, Q.xz * .23 + .3).rgb * b.y + texture2D(tR2, Q.xy * .23 + .3).rgb * b.z) * c3 / max(c1, vec3(.05)); a = mix(a, a2, clamp(.25 + .5 * smoothstep(.35, .65, mid) + far * .4, 0., .95));
      vec3 nx = texture2D(nR, Q.zy).rgb, ny = texture2D(nR, Q.xz).rgb, nz = texture2D(nR, Q.xy).rgb, mx = texture2D(nR2, Q.zy * .23 + .3).rgb, mz = texture2D(nR2, Q.xy * .23 + .3).rgb; float hh = nx.z * b.x + ny.z * b.y + nz.z * b.z, h2 = mx.z * b.x + ny.z * b.y + mz.z * b.z;
      vec2 ax = (nx.xy - .5) * 2. * (1. - far * .6) + (mx.xy - .5) * 1.5, ay = (ny.xy - .5) * 2., az = (nz.xy - .5) * 2. * (1. - far * .6) + (mz.xy - .5) * 1.5; gN = normalize(wn + vec3(0., ax.y, ax.x) * b.x + vec3(ay.x, 0., -ay.y) * b.y + vec3(az.x, az.y, 0.) * b.z);
      float yy = P.y + (lo - .5) * 9. + (mid - .5) * 1.2, band = mix(vn(vec2(yy * .33, 3.)), vn(vec2(yy * 1.15, 9.)), .4); vec3 tn = mix(c1, c2, smoothstep(.35, .65, band) * rk.z); vec3 c = a * tn * (1. - rk.z * .35 * smoothstep(.62, .8, vn(vec2(yy * .55 + 40., 1.))));
      float st = fb(vec2((P.x + P.z) * .55 + mid, P.y * .045)); c *= 1. - rk.w * smoothstep(.5, .78, st) * (1. - abs(wn.y)) * .75; // desert varnish running down the face
      c *= .45 + .75 * smoothstep(.05, .7, mix(hh, h2, .5)); c *= .8 + .4 * lo;
      float cv = smoothstep(.52, .8, wn.y + (hh - .5) * .5 + (mid - .5) * .35) * rk.y; vec3 cc = texture2D(tC, P.xz * .27).rgb * cC; c = mix(c, cc * (.75 + .4 * mid), cv); gR = mix(rq.z, .97, cv); gN = normalize(mix(gN, wn, cv * .6));
      if (rq.y > 0.) { float sn = smoothstep(.38, .62, wn.y + (hh - .5) * .5 + (mid - .5) * .35) * rq.y; c = mix(c, vec3(.74, .8, .9), sn); gR = mix(gR, .85, sn); gN = normalize(mix(gN, wn, sn * .7)); }
      if (rq.w > 0.) { float v1 = 1. - smoothstep(.0, .05, abs(fb(vec2(P.x + P.z, P.y * 1.6) * .16) - .52)), gl = step(.6, vn(P.zy * 9.) * vn(P.xy * 7.) * 2.) * v1 * rq.w; c = mix(c, vec3(1., .62, .16) * 1.1, gl * .9); gR = mix(gR, .22, gl); totalEmissiveRadiance += vec3(1., .5, .1) * gl * .10; }
      float wt = rq.x * smoothstep(.35, .7, fb(vec2((P.x + P.z) * .3, P.y * .06) + 4.)); c *= 1. - wt * .45; gR = mix(gR, .22, wt * .85); diffuseColor.rgb = c;`,
      normal: 'normal = normalize((viewMatrix * vec4(gN, 0.)).xyz);', rough: 'float roughnessFactor = clamp(gR, .05, 1.);' });
  }

  // Timber, iron, cloth: uv-mapped photo texture, painted by vertex colour, grimed towards the ground (uv in metres / scale).
  stuff(n, { tint = null, k = 1, metal = 0, rough = 0.85, side = THREE.FrontSide, bump = 1, wear = 0.35, sand = 0 } = {}) {
    const U = { tW: this.tex(n, 1), nW: this.tex(n), cW: this.tint(n, tint, k), sw: { value: new THREE.Vector4(rough, bump, wear, this.L.snow || 0) }, wetK: { value: this.L.wet?.built || 0 }, dustK: { value: sand }, cDust: { value: new THREE.Color(this.L.ground.base[1]) } }, m = this.keep(new THREE.MeshStandardMaterial({ roughness: 1, metalness: metal, vertexColors: true, side }));
    return lit(m, { key: 'stuff4' + side, uniforms: U, vert: 'varying vec2 vU;', vbody: 'vU = uv;', frag: 'varying vec2 vU; uniform sampler2D tW, nW; uniform vec3 cW; uniform vec4 sw; uniform float wetK, dustK; uniform vec3 cDust; float gH; vec3 gT;',
      map: `vec3 a = texture2D(tW, vU).rgb * cW; gT = texture2D(nW, vU).rgb; gH = gT.z; float gm = fb(vec2(vWP.x + vWP.z, vWP.y * 1.7) * .9), gb = fb(vec2(vWP.x - vWP.z, vWP.y) * .23 + 5.); a *= 1. - sw.z * smoothstep(.45, .75, gm); a *= .82 + .36 * gb; a *= .62 + .5 * smoothstep(.0, .6, gH); a *= 1. - wetK * .4; float wny = normalize(vWN).y; if (dustK > 0.) { float gl = fb(vec2(vWP.x + vWP.z, vWP.y) * .06 + 2.); a *= .55 + .9 * gl; float st_ = fb(vec2((vWP.x + vWP.z) * .8, vWP.y * .07)); a *= 1. - .5 * smoothstep(.5, .75, st_) * (1. - abs(wny)); a = mix(a, cDust * (.7 + .5 * gm), smoothstep(.35, .8, wny * (gl_FrontFacing ? 1. : -1.) + (gH - .5) * .4 + (gb - .5) * .5) * dustK * .85); } if (sw.w > 0.) a = mix(a, vec3(.74, .8, .9), smoothstep(.55, .85, wny + (gm - .5) * .5) * sw.w); diffuseColor.rgb = a;`,
      normal: `{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vU), s1 = dFdy(vU); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0), T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float dt_ = max(dot(T, T), dot(B, B)), iv = dt_ == 0. ? 0. : inversesqrt(dt_); vec2 t2 = (gT.xy - .5) * 2. * sw.y; normal = normalize(T * (t2.x * iv) + B * (t2.y * iv) + normal); }`,
      rough: 'float roughnessFactor = clamp(sw.x + (gm - .5) * .3 - wetK * .45, .08, 1.);' });
  }

  // Leaves, grass, moss: atlas cards that sway and let the sun through.
  leaf(atlas, { sway = 1, bark = false } = {}) {
    const U = { tF: { value: atlas }, uW: G.wind, sunC: G.sunC, sunD: { value: AIR.dir }, sy: { value: sway }, fs: { value: this.L.snow || 0 } }, m = this.keep(new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.4 }));
    return lit(m, { key: 'leaf3', uniforms: U, vert: 'attribute float aSway; varying vec2 vU; uniform vec2 uW; uniform float sy;',
      vbody: `vU = uv; { vec3 o = vec3(0.);\n#ifdef USE_INSTANCING\n o = instanceMatrix[3].xyz; float is = length(instanceMatrix[1].xyz);\n#else\n float is = 1.;\n#endif\n float g = sin(uT * 1.3 + o.x * .05 + o.z * .04) * .5 + sin(uT * 2.7 + o.x * .31 + position.y) * .3 + .55; float fl = sin(uT * 7. + position.x * 5. + position.z * 4. + o.x) * .16; vec3 w = vec3(uW.x, 0., uW.y) * (g + fl) * aSway * sy;\n#ifdef USE_INSTANCING\n w = (vec4(w, 0.) * instanceMatrix).xyz / (is * is);\n#endif\n transformed += w; }`,
      frag: 'varying vec2 vU; uniform sampler2D tF; uniform vec3 sunC, sunD; uniform float fs;',
      map: `vec4 t_ = texture2D(tF, vU); vec2 tx = vU * 2048.; float lod = max(0., .5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx))))); t_.a *= 1. + lod * .32; diffuseColor = vec4(t_.rgb, t_.a); if (fs > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .78, .88), smoothstep(.1, .7, normalize(vWN).y + vn(vWP.xz * 3. + vWP.y * 2.) - .55) * fs * .9);`,
      normal: 'normal = normalize((viewMatrix * vec4(normalize(vWN), 0.)).xyz);',
      after: '{ vec3 v_ = normalize(vWP - cameraPosition); float bk = pow(max(0., dot(v_, sunD)), 3.) * .55 + .12; reflectedLight.directDiffuse += diffuseColor.rgb * sunC * bk * vec3(1.15, 1.05, .6) * smoothstep(.2, .8, vLit.a) * .32; }' });
  }
}
