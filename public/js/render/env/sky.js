import * as THREE from 'three';
export function buildSky(th) {
  const u = { top: { value: new THREE.Color(th.top) }, mid: { value: new THREE.Color(th.mid) }, hor: { value: new THREE.Color(th.horizon) }, sunC: { value: new THREE.Color(th.sunColor) }, cl: { value: new THREE.Color(th.cloud) }, clL: { value: new THREE.Color(th.cloudLit) }, sun: { value: new THREE.Vector3(...th.sunDir).normalize() }, s2: { value: new THREE.Vector3(...(th.sun2 || [0, -1, 0])).normalize() }, size: { value: th.sunSize }, amt: { value: th.cloudAmt }, str: { value: new THREE.Vector2(...th.cloudStretch) }, t: { value: 0 }, hz: { value: new THREE.Color(th.fog[0]) }, bank: { value: new THREE.Vector2(...(th.air?.bank || [0, 0])) }, ...Object.fromEntries(['tw', 'tb', 'tc'].map((k, i) => [k, { value: new THREE.Color(th.air?.tones[i] || [th.sunColor, th.horizon, th.top][i]) }])) };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: true, defines: th.night ? { NIGHT: 1 } : {}, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }', fragmentShader: `
    varying vec3 d; uniform vec3 tw, tb, tc, top, mid, hor, sunC, cl, clL, sun, s2; uniform float size, amt, t; uniform vec2 str, bank; uniform vec3 hz;
    float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ return n(p)*.5 + n(p*2.1+7.)*.27 + n(p*4.3+3.)*.15 + n(p*8.9)*.08; }
    float h3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
    // Thunderheads standing on the horizon. A soft billowing thickness rather than drawn puffs: q = the way you look, flattened on to a drum. ROUGH = how many sizes of billow.
    float puff(vec3 q){ float a = 0., g = .5; for (int i = 0; i < 5; i++) { a += g * (1. - abs(n3(q) * 2. - 1.)); q = q * 2.07 + 5.3; g *= .52; } return a; }
    float heap(vec3 q, float up, float sd){ float crown = smoothstep(.42 - bank.x * .2, .8, n3(vec3(q.xz * 1.7, sd)) * .72 + n3(vec3(q.xz * 5., sd + 3.)) * .28); return crown * 1.25 - up * 1.15 + (puff(q * 5.5 + sd) - .56) * 1.15 * smoothstep(-.1, .35, crown); }
    // Fair weather cumulus: a flat floor of cloud overhead that runs away to the horizon and gets small there, which is what makes a sky look big.
    float field(vec2 p){ return fbm(p + vec2(n(p * .5), n(p * .5 + 9.)) * .9); }
    void main(){
      vec3 v = normalize(d); float y = max(v.y, 0.); float cs = dot(v, sun), ang = acos(clamp(cs, -1., 1.));
      float away = 1. - cs * .5 - .5, fall = pow(y, .62); // long, slow gradients: pale at the edge of the world, deep overhead, deeper still away from the sun
float sunny = .5 + .5 * dot(normalize(v.xz + 1e-5), normalize(sun.xz + 1e-5)), drift = fbm(v.xz * 1.3 + 4.) - .5; float g = clamp(fall + drift * .16, 0., 1.);
      vec3 low = mix(mix(hor, tc, .34), mix(hor, tw, .7), smoothstep(.1, .95, sunny)), belt = mix(mix(tb, tc, .45), mix(tb, tw, .25), sunny); // each height has a warm side and a cool side
      vec3 c = mix(low, mix(mid, belt, .62), smoothstep(.04, .4, g)); c = mix(c, mix(mid, tc, .22), smoothstep(.3, .66, g)); c = mix(c, mix(mix(top, tc, .6), top, sunny), smoothstep(.55, 1., g)); c = mix(c, mix(hz, sunC, .45), exp(-y * 5.) * pow(max(cs, 0.), 3.) * .6);
      #ifdef NIGHT
        vec2 sp = v.xz / (v.y + .35) * 46.; vec2 id = floor(sp); float st = h(id); vec2 q = fract(sp) - .5 - (vec2(h(id+3.), h(id+9.)) - .5) * .6;
        float wink = .65 + .35 * sin(t * (1. + st * 3.) + st * 40.); c += step(.86, st) * smoothstep(.11 * (st - .8) * 5., 0., length(q)) * wink * smoothstep(.02, .3, v.y) * vec3(.8, .9, 1.2);
        float band = exp(-pow(dot(v, normalize(vec3(.7, .45, -.55))) * 3.2, 2.)); c += band * fbm(v.xz * 5. + v.y * 3.) * vec3(.07, .09, .2);
        float moon = smoothstep(size, size - .004, ang); vec3 rt = normalize(cross(sun, vec3(0,1,0))), up2 = cross(rt, sun); vec2 mp = vec2(dot(v, rt), dot(v, up2)) / size;
        float cr = fbm(mp * 2.2 + 4.); c = mix(c, sunC * (.78 + .5 * smoothstep(.35, .7, cr)), moon); c += sunC * (exp(-ang * 11.) * .42 + exp(-ang * 3.2) * .16) * (1. - moon) * vec3(.62, .78, 1.1);
      #else
        c += sunC * (exp(-ang * 14.) * .5 + exp(-ang * 4.) * .22 + exp(-ang * 1.6) * .1); c = mix(c, sunC * 1.7, smoothstep(size * .8, size * .5, ang)); if (s2.y > 0.) { float a2 = acos(clamp(dot(v, s2), -1., 1.)), r2 = size * .55; c = mix(c, vec3(.72, .95, .1) * 1.2, smoothstep(r2, r2 - .005, a2)); }
      #endif
      vec3 lift = mix(clL, mix(clL, tw, .6), smoothstep(.35, 1., sunny)) + sunC * (exp(-ang * 3.) * .35), belly = mix(cl, mix(tb, tc, .55), .5), air = mix(low, hz, .4);
      if (v.y > .01) {
        vec2 w = v.xz / (v.y + .2); float ci = fbm(vec2(dot(w, vec2(.8, .6)) * .55, dot(w, vec2(-.6, .8)) * 2.6) * str.yx + vec2(t * .002, 3.)); // high thin streaks
        c = mix(c, mix(mid, lift, .7), smoothstep(.42, .85, ci) * .42 * smoothstep(.06, .4, v.y));
        vec2 p = v.xz / (v.y + .055) * .62 + vec2(t * .004, 0.); float f = field(p), e = .69 - amt * .38, a = smoothstep(e, e + .2, f) * smoothstep(.02, .13, v.y);
        if (a > .002) { float thick = smoothstep(e, e + .34, f), sh = clamp((f - field(p + normalize(sun.xz + 1e-4) * .16)) * 3.6 + .56, 0., 1.); // lit edge towards the sun, grey belly
          vec3 k = mix(belly, lift, sh * (1. - thick * .42)); k = mix(k, air, exp(-v.y * 7.) * .8); c = mix(c, k, a * mix(.9, .72, smoothstep(.4, .95, v.y))); }
      }
      if (bank.x > 0. && v.y > -.02 && v.y < bank.y * 1.15) for (int L = 0; L < 2; L++) { float near = float(L), H = bank.y * mix(.62, 1., near), up = max(v.y, 0.) / H, sd = 3. + near * 14., tt = t * mix(.0009, .0016, near); if (up > 1.3) continue;
        vec2 az = normalize(v.xz); az = mat2(cos(tt), -sin(tt), sin(tt), cos(tt)) * az; vec3 q = vec3(az.x, v.y * 1.5, az.y) * mix(1.5, 1., near); float f = heap(q, up, sd); if (f <= 0.) continue;
        vec2 s0 = mat2(cos(tt), -sin(tt), sin(tt), cos(tt)) * normalize(sun.xz + 1e-4); vec3 to = normalize(vec3(s0.x, max(sun.y, .35) * 1.4, s0.y)); float g = heap(q + to * .05, up + .07, sd), lit = clamp((f - g) * 1.9 + .3 + up * .28, 0., 1.);
        vec3 k = mix(mix(belly, tc, .2), mix(cl, tb, .45), smoothstep(0., .45, lit)); k = mix(k, lift, smoothstep(.3, .95, lit)); k += sunC * pow(max(cs, 0.), 6.) * (1. - smoothstep(0., .3, f)) * .4; // bright rim against the sun
        k = mix(k, air, mix(.62, .3, near) * (1. - up * .45)); k = mix(k, air, 1. - smoothstep(0., .42, up)); c = mix(c, k, smoothstep(0., .16, f) * .97); }
      c = mix(c, hz, exp(-max(v.y, 0.) * 13.) * .9);
      #ifndef NIGHT
        if (size > .01) { c += sunC * exp(-ang * 7.) * .3; c = mix(c, sunC * 2.6, smoothstep(size * .85, size * .45, ang) * .92); } // a low sun burns through whatever is in front of it
      #endif
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10; s.name = 'sky'; s.userData.u = u; return s;
}
