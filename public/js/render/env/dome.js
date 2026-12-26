// The sky of one planet: photographed clouds lit to suit each map, two small suns and one enormous ringed world behind them.
// Also bakes the light the sky gives to everything.
import * as THREE from 'three';
import { take, drop, wait, skyInfo, SKIES } from './assets.js';

// Sky without suns or planet; the water mirrors it too. skQ: photo brightness, cloud contrast, cloud strength, how fast the horizon colour gives way. skP: how much of the photo's own colour, its gain, saturation.
export const SKY = `uniform sampler2D tS; uniform vec3 skTop, skHor, skTint, under, skP; uniform vec4 skQ; uniform float rot;
  vec3 skyBase(vec3 d, float lod, out float l){ float y = max(d.y, 0.), el = degrees(asin(clamp(d.y, -1., 1.))); vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + .5 + rot, 1. - (90. - max(el, .6)) / 101.25); vec3 e = pow(textureLod(tS, uv, lod).rgb, vec3(2.2)), k = e / .55, c = min(k / max(vec3(.06), 1. - .55 * k), vec3(8.)); float a = dot(c, vec3(.3, .59, .11)); l = a / skQ.x;
    vec3 g = mix(skHor, skTop, 1. - exp(-y * skQ.w)) * mix(1., clamp(pow(max(l, .02), skQ.y), .2, 2.8), skQ.z * smoothstep(0., .12, y)); vec3 p = max(vec3(0.), mix(vec3(a), c, skP.z)) * skTint * skP.y; return mix(g, p, skP.x) + under * exp(-y * 5.5); }`;

export function buildDome(L, dir, hi, planetDir) {
  const S = L.sky, tex = take(`sky/${S.tex}.jpg`, { wrap: false, aniso: 1, size: hi ? null : [2048, 576], fill: [90, 95, 105, 255] }); tex.wrapS = THREE.RepeatWrapping;
  const v3 = (a) => ({ value: new THREE.Vector3(...a) }), pl = S.planet || {}, side = Math.sign(new THREE.Vector3().crossVectors(planetDir, new THREE.Vector3(0, 1, 0)).dot(dir)) || 1, tint = new THREE.Color(S.tint || '#ffffff');
  const U = { tS: { value: tex }, skTop: v3(S.top || [0.2, 0.25, 0.35]), skHor: v3(S.hor || [0.6, 0.6, 0.6]), skTint: v3([tint.r, tint.g, tint.b]), skP: v3([S.photo ?? 1, S.gain ?? 1, S.sat ?? 1]), skQ: { value: new THREE.Vector4(0.45, S.puff ?? 0.9, S.cloud ?? 0.75, S.fall ?? 3.2) }, rot: { value: 0 }, dir: { value: dir }, stars: { value: S.stars || 0 }, under: v3(S.under || [0, 0, 0]), flash: { value: 0 }, fdir: v3([1, 0.3, 0]), t: { value: 0 }, haze: { value: new THREE.Vector4(...(L.air.col || [0.5, 0.5, 0.5]), 0) }, glow: v3(L.air.glow), ground: { value: new THREE.Color(L.ground.base[1]) }, bake: { value: 0 }, sunC: { value: new THREE.Color(L.sun.col) }, sunK: v3([S.sun ?? 1, S.smear ?? 1, 0]),
    pD: { value: planetDir }, pQ: { value: new THREE.Vector4(Math.tan(pl.r ?? 0.22), pl.tilt ?? 0.42, pl.open ?? 0.2, pl.k ?? 1) }, pC: v3(pl.col || [0.62, 0.55, 0.47]), pL: { value: new THREE.Vector3(side * (pl.lx ?? 0.78), pl.ly ?? 0.42, pl.lz ?? 0.32).normalize() } };
  const place = () => { const i = SKIES[S.tex]; if (i) { U.rot.value = i.sun[0] - (Math.atan2(dir.z, dir.x) / 6.2831853 + 0.5); U.skQ.value.x = i.mean[0] * 0.3 + i.mean[1] * 0.59 + i.mean[2] * 0.11; } }; place(); const ready = Promise.all([skyInfo.then(place), wait(tex)]);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: U, vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 v; uniform vec3 dir, fdir, glow, ground, sunC, sunK, pD, pC, pL; uniform vec4 haze, pQ; uniform float stars, flash, t, bake; ${SKY}
    float h(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y), mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
    float ringA(float r){ float a = smoothstep(1.28, 1.36, r) * smoothstep(2.36, 2.28, r); a *= .35 + .65 * smoothstep(.25, .75, n3(vec3(r * 21., 1.5, 4.))); a *= .55 + .45 * n3(vec3(r * 70., 3.5, 9.)); a *= 1. - .92 * smoothstep(.035, .012, abs(r - 1.93)); a *= mix(.45, 1., smoothstep(1.42, 1.62, r)); return a; }
    void main(){ vec3 d = normalize(v); float l; vec3 c = skyBase(d, 0., l); float s = max(0., dot(d, dir)), low = exp(-max(0., d.y) * 9.);
      if (bake < .5) {
        float cover = clamp(smoothstep(1.2, 2.8, l) * skQ.z, 0., .92), hid = 0.;
        vec3 Z = pD, X = normalize(cross(Z, vec3(0., 1., 0.))), Y = cross(X, Z); float f = dot(d, Z);
        if (f > .2 && pQ.w > 0.) { vec2 p = vec2(dot(d, X), dot(d, Y)) / f / pQ.x; float r = length(p), aa = max(fwidth(r) * 1.5, .003); float ct = cos(pQ.y), st = sin(pQ.y); vec2 q = vec2(p.x * ct + p.y * st, -p.x * st + p.y * ct); float so = pQ.z, co = sqrt(1. - so * so); vec3 A = vec3(-st * co, ct * co, so), Rx = vec3(ct, st, 0.), Ry = cross(Rx, A);
          float disc = smoothstep(1. + aa, 1. - aa, r); vec3 body = vec3(0.);
          if (r < 1.02) { vec3 n = vec3(p, sqrt(max(0., 1. - r * r))); float lat = dot(n, A), lon = atan(dot(n, Rx), dot(n, Ry)); float w = n3(vec3(lat * 9., lon * 1.4, 2.)) - .5, b = n3(vec3(lat * 13. + w * 1.1, 1., 7.)) * .6 + n3(vec3(lat * 37. + w * 2.4, lon * .6, 3.)) * .4; float li = dot(n, pL), dl = smoothstep(-.06, .75, li); vec3 pc = pC * mix(.62, 1.28, b);
            float tr = dot(-n, A) / dot(pL, A), sh = tr > 0. ? ringA(length(n + pL * tr)) : 0.; body = pc * dl * (1. - sh * .7) * (.6 + .4 * smoothstep(1., .55, r)) + pC * pow(smoothstep(.75, 1., r), 2.) * smoothstep(-.15, .5, li) * .22; }
          float ry = q.y / so, rr = length(vec2(q.x, ry)); vec3 R3 = Rx * q.x + Ry * -ry; float bl = dot(R3, pL), shd = bl < 0. ? smoothstep(.97, 1.03, length(R3 - pL * bl)) : 1.; float ra = ringA(rr) * (q.y < 0. ? 1. : 1. - disc); vec3 rc = pC * 1.15 * (.6 + .5 * n3(vec3(rr * 40., 2., 2.))) * mix(.05, 1., shd);
          // it hangs behind the air: the sky's own light stays in front of it, clouds cover it
          float T = pQ.w * (1. - low * .8) * (1. - cover); c = mix(c, c * .72 + body, disc * T); c = mix(c, c * .8 + rc * .85, ra * T * .8); hid = max(disc, ra); }
        if (stars > 0.) { vec3 g = d * 210., i = floor(g); float s0 = h(i), q0 = length(fract(g) - .5); c += stars * step(.991, s0) * smoothstep(.32, .0, q0) * (.6 + 3. * fract(s0 * 517.)) * (.8 + .2 * sin(t * (2. + s0 * 5.) + s0 * 90.)) * (1. - cover) * smoothstep(.03, .3, d.y) * (1. - hid); }
        vec3 d2 = normalize(dir + cross(dir, vec3(0., 1., 0.)) * .115 + vec3(0., .05, 0.)); float r1 = acos(min(1., s)), r2 = acos(min(1., dot(d, d2))); c += sunC * sunK.x * (1. - cover * .5) * (smoothstep(.021, .017, r1) * 16. + smoothstep(.0085, .0065, r2) * 9.) + sunC * sunK.y * (.55 * exp(-r1 * 13.) + .16 * exp(-r1 * 4.)); }
      float fl = pow(max(0., dot(d, normalize(fdir))), 3.); c += vec3(.8, .87, 1.) * flash * (.10 + 1.2 * fl * (.2 + min(l, 2.) * .5));
      vec3 hz = haze.rgb + glow * (pow(s, 5.) * .45 + pow(s, 28.) * .55); c = mix(c, hz, haze.w * low * smoothstep(-.4, 0., d.y + .4));
      if (d.y < 0.) c = mix(c, bake > .5 ? ground * (sunC * max(.12, dir.y) * 1.2 + haze.rgb * .6) * .8 : hz, smoothstep(0., -.05, d.y));
      gl_FragColor = vec4(c, 1.);\n #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.name = 'sky'; mesh.matrixAutoUpdate = false; let R = null, map = null, baked = 0, warm = false; ready.then(() => (warm = true)).catch(() => {});
  mesh.onBeforeRender = (r) => { R = r; };
  return { mesh, U, tex, ready,
    // Light for shiny and shaded things, baked once the photo has arrived. Runs between frames, never inside one.
    bake() { if (!R || baked === (warm ? 2 : 1)) return map?.texture || null; const pm = new THREE.PMREMGenerator(R), sc = new THREE.Scene(), me = new THREE.Mesh(mesh.geometry, m), a = R.toneMapping, old = map, rt = R.getRenderTarget(), sci = R.getScissorTest(); me.frustumCulled = false; sc.add(me); R.toneMapping = THREE.NoToneMapping; R.setScissorTest(false); U.bake.value = 1; const fl = U.flash.value; U.flash.value = 0; map = pm.fromScene(sc, 0.02, 0.1, 10); U.bake.value = 0; U.flash.value = fl; R.toneMapping = a; R.setRenderTarget(rt); R.setScissorTest(sci); pm.dispose(); old?.dispose(); baked = warm ? 2 : 1; return map.texture; },
    dispose() { map?.dispose(); mesh.geometry.dispose(); m.dispose(); drop(tex); } };
}
