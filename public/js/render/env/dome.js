// The sky: a real photographed one, re-lit per map, with stars, moon, storm flashes and firelight underneath. Also bakes the light it gives to everything.
import * as THREE from 'three';
import { take, drop, wait, skyInfo, SKIES } from './assets.js';

export function buildDome(L, dir, hi) {
  const S = L.sky, tex = take(`sky/${S.tex}.jpg`, { wrap: false, aniso: 1, size: hi ? null : [2048, 576], fill: [90, 95, 105, 255] }); tex.wrapS = THREE.RepeatWrapping;
  const c = new THREE.Color(S.tint), U = { tS: { value: tex }, tint: { value: new THREE.Vector3(c.r, c.g, c.b).multiplyScalar(S.gain) }, sat: { value: S.sat }, rot: { value: 0 }, dir: { value: dir }, stars: { value: S.stars || 0 }, moon: { value: S.moon || 0 }, moonC: { value: new THREE.Color(S.moonCol || '#eaf0ff') }, under: { value: new THREE.Vector3(...(S.under || [0, 0, 0])) }, flash: { value: 0 }, fdir: { value: new THREE.Vector3(1, 0.3, 0) }, t: { value: 0 }, haze: { value: new THREE.Vector4(...(L.air.col || [0.5, 0.5, 0.5]), 0) }, glow: { value: new THREE.Vector3(...L.air.glow) }, ground: { value: new THREE.Color(L.ground.base[1]) }, bake: { value: 0 }, sunC: { value: new THREE.Color(L.sun.col) } };
  const place = () => { const i = SKIES[S.tex]; if (i) U.rot.value = i.sun[0] - (Math.atan2(dir.z, dir.x) / 6.2831853 + 0.5); }; place(); const ready = Promise.all([skyInfo.then(place), wait(tex)]);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: U, vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 v; uniform sampler2D tS; uniform vec3 tint, dir, under, fdir, glow, moonC, ground, sunC; uniform vec4 haze; uniform float sat, rot, stars, moon, flash, t, bake;
    float h(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y), mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
    void main(){ vec3 d = normalize(v); float el = degrees(asin(clamp(d.y, -1., 1.))); vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + .5 + rot, 1. - (90. - max(el, .4)) / 101.25);
      vec3 e = pow(textureLod(tS, uv, 0.).rgb, vec3(2.2)), k = e / .55; vec3 c = min(k / max(vec3(.06), 1. - .55 * k), vec3(14.)); float l = dot(c, vec3(.3, .59, .11)); c = max(vec3(0.), mix(vec3(l), c, sat)) * tint;
      float up = max(d.y, 0.); c += under * exp(-up * 5.5) * (.6 + .5 * n3(d * 5. + vec3(0., t * .02, 0.))) + under * .16 * l;
      if (stars > 0.) { float clear = smoothstep(.62, .30, l) * smoothstep(.04, .3, d.y); vec3 g = d * 210., i = floor(g); float s = h(i), q = length(fract(g) - .5); c += stars * step(.9925, s) * smoothstep(.34, .0, q) * (1. + 3.5 * fract(s * 517.)) * (.7 + .3 * sin(t * (2. + s * 5.) + s * 90.)) * clear * vec3(.8, .9, 1.1); }
      if (moon > 0.) { vec3 z = dir, x = normalize(cross(vec3(0., 1., 0.), z)), y = cross(z, x); vec2 p = vec2(dot(d, x), dot(d, y)) / moon; float r = length(p), f = step(0., dot(d, z)); float sh = n3(vec3(p * 1.7, 3.)) * .6 + n3(vec3(p * 4.1, 8.)) * .3 + n3(vec3(p * 11., 2.)) * .15; vec3 mc = moonC * (1.55 - .95 * smoothstep(.38, .7, sh)) * (.72 + .28 * sqrt(max(0., 1. - r * r))); float disc = smoothstep(1., .97, r) * f; c = mix(c, mc * 1.5 + c * .4, disc); c += moonC * f * (.16 * exp(-max(0., r - 1.) * 1.1) + .05 * exp(-max(0., r - 1.) * .28)) * (1. - disc); }
      float fl = pow(max(0., dot(d, normalize(fdir))), 3.); c += vec3(.75, .85, 1.1) * flash * (.12 + 1.3 * fl * (.25 + l * 1.6));
      float s = max(0., dot(d, dir)); vec3 hz = haze.rgb + glow * (pow(s, 5.) * .45 + pow(s, 28.) * .55); c = mix(c, hz, haze.w * exp(-max(0., d.y) * 9.) * smoothstep(-.4, 0., d.y + .4));
      if (d.y < 0.) c = mix(c, bake > .5 ? ground * (sunC * max(.12, dir.y) * 1.2 + tint * .5) * .8 : hz, smoothstep(0., -.05, d.y));
      gl_FragColor = vec4(c, 1.);\n #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.name = 'sky'; mesh.matrixAutoUpdate = false; let R = null, map = null, baked = 0, warm = false; ready.then(() => (warm = true)).catch(() => {});
  mesh.onBeforeRender = (r) => { R = r; };
  return { mesh, U, tex, ready,
    // Light for shiny and shaded things, baked once the photo has arrived. Runs between frames, never inside one.
    bake() { if (!R || baked === (warm ? 2 : 1)) return map?.texture || null; const pm = new THREE.PMREMGenerator(R), sc = new THREE.Scene(), me = new THREE.Mesh(mesh.geometry, m), a = R.toneMapping, mo = U.moon.value, st = U.stars.value, old = map, rt = R.getRenderTarget(), sci = R.getScissorTest(); me.frustumCulled = false; sc.add(me); R.toneMapping = THREE.NoToneMapping; R.setScissorTest(false); U.moon.value = 0; U.stars.value = 0; U.bake.value = 1; const fl = U.flash.value; U.flash.value = 0; map = pm.fromScene(sc, 0.02, 0.1, 10); U.bake.value = 0; U.moon.value = mo; U.stars.value = st; U.flash.value = fl; R.toneMapping = a; R.setRenderTarget(rt); R.setScissorTest(sci); pm.dispose(); old?.dispose(); baked = warm ? 2 : 1; return map.texture; },
    dispose() { map?.dispose(); mesh.geometry.dispose(); m.dispose(); drop(tex); } };
}
