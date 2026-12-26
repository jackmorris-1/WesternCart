import * as THREE from 'three';
export function buildSky(th) {
  const u = { top: { value: new THREE.Color(th.top) }, mid: { value: new THREE.Color(th.mid) }, hor: { value: new THREE.Color(th.horizon) }, sunC: { value: new THREE.Color(th.sunColor) }, cl: { value: new THREE.Color(th.cloud) }, clL: { value: new THREE.Color(th.cloudLit) }, sun: { value: new THREE.Vector3(...th.sunDir).normalize() }, s2: { value: new THREE.Vector3(...(th.sun2 || [0, -1, 0])).normalize() }, size: { value: th.sunSize }, amt: { value: th.cloudAmt }, str: { value: new THREE.Vector2(...th.cloudStretch) }, t: { value: 0 }, hz: { value: new THREE.Color(th.fog[0]) }, bank: { value: new THREE.Vector2(...(th.air?.bank || [0, 0])) } };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: true, defines: th.night ? { NIGHT: 1 } : {}, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }', fragmentShader: `
    varying vec3 d; uniform vec3 top, mid, hor, sunC, cl, clL, sun, s2; uniform float size, amt, t; uniform vec2 str, bank; uniform vec3 hz;
    float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ return n(p)*.5 + n(p*2.1+7.)*.27 + n(p*4.3+3.)*.15 + n(p*8.9)*.08; }
    // Cumulus: heaps of round puffs piled up from the horizon, each one lit from the sun's side. x = round the sky in cells (n of them), y = up.
    vec4 heap(vec2 p, float n0, float top, float sd){ vec2 id = floor(p), f = fract(p); vec4 o = vec4(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), k = id + g, w = vec2(mod(k.x, n0), k.y) + sd; vec2 c = g + .5 + (vec2(h(w), h(w + 7.7)) - .5) * .7; float H = top * smoothstep(.62 - bank.x * .3, 1.02, n(vec2(mod(k.x, n0) * 5.6 / n0 + sd, sd)) * .65 + h(vec2(floor(mod(k.x, n0) * 14. / n0), sd)) * .5), r = .5 + .42 * h(w + 3.1); if (k.y + .5 > H) continue; r *= mix(1., .7, (k.y + .5) / max(H, .5)); vec2 d = f - c; float z = r * r - dot(d, d); if (z > 0.) { z = sqrt(z) + .12 * h(w + 5.); if (z > o.z) o = vec4(d / r, z, 1.); } } return o; }
    vec3 bankOf(vec3 c, vec3 v, float az, float n0, float tall, float sd, float far){ vec2 p = vec2(az * n0, v.y / tall * n0 * .16); p += (vec2(n(p * 2.3 + sd), n(p * 2.3 + 9.)) - .5) * .34; float top = n0 * .16 * (.55 + bank.x * .55); vec4 a = heap(p, n0, top, sd); vec4 b = heap(p * 2. + .3, n0 * 2., top * 2.05, sd + 4.); if (b.w > 0. && (a.w < .5 || b.z * .5 > a.z * .8)) a = vec4(mix(a.xy, b.xy, .75), b.z, 1.); if (a.w < .5) return c;
      float saz = atan(sun.x, sun.z) / 6.2832, side = sin((saz - az) * 6.2832), q = dot(a.xy, normalize(vec2(side * 1.2, .75))) * .5 + .5; q += (n(p * 5.) - .5) * .16; float up = clamp(p.y / max(top, 1.), 0., 1.); q = q * .72 + up * .3;
      vec3 k = mix(cl * .86, cl, smoothstep(.27, .31, q)); k = mix(k, mix(cl, clL, .62), smoothstep(.46, .5, q)); k = mix(k, clL, smoothstep(.66, .7, q)); return mix(c, mix(k, mix(hor, hz, .4), far + (1. - far) * (1. - smoothstep(0., .5, up))), .97); }
    void main(){
      vec3 v = normalize(d); float y = max(v.y, 0.); float cs = dot(v, sun), ang = acos(clamp(cs, -1., 1.));
      vec3 c = mix(hor, mid, smoothstep(0.0, 0.3, y)); c = mix(c, top, smoothstep(0.16, 0.78, y));
      #ifdef NIGHT
        vec2 sp = v.xz / (v.y + .35) * 46.; vec2 id = floor(sp); float st = h(id); vec2 q = fract(sp) - .5 - (vec2(h(id+3.), h(id+9.)) - .5) * .6;
        float tw = .65 + .35 * sin(t * (1. + st * 3.) + st * 40.); c += step(.86, st) * smoothstep(.11 * (st - .8) * 5., 0., length(q)) * tw * smoothstep(.02, .3, v.y) * vec3(.8, .9, 1.2);
        float band = exp(-pow(dot(v, normalize(vec3(.7, .45, -.55))) * 3.2, 2.)); c += band * fbm(v.xz * 5. + v.y * 3.) * vec3(.07, .09, .2);
        float moon = smoothstep(size, size - .004, ang); vec3 rt = normalize(cross(sun, vec3(0,1,0))), up2 = cross(rt, sun); vec2 mp = vec2(dot(v, rt), dot(v, up2)) / size;
        float cr = fbm(mp * 2.2 + 4.); c = mix(c, sunC * (.78 + .5 * smoothstep(.35, .7, cr)), moon); c += sunC * (exp(-ang * 11.) * .42 + exp(-ang * 3.2) * .16) * (1. - moon) * vec3(.62, .78, 1.1);
      #else
        c += sunC * (exp(-ang * 9.) * .55 + exp(-ang * 2.6) * .2); c = mix(c, sunC * 1.5, smoothstep(size, size - .005, ang)); if (s2.y > 0.) { float a2 = acos(clamp(dot(v, s2), -1., 1.)), r2 = size * .55; c = mix(c, vec3(.72, .95, .1) * 1.2, smoothstep(r2, r2 - .005, a2)); }
      #endif
      if (v.y > .015) {
        vec2 p = v.xz / (v.y + .13) * str * 1.25 + vec2(t * .004, 0.); float f = fbm(p + fbm(p * .7) * .8), e = 1. - amt;
        float a = smoothstep(e, e + .13, f) * smoothstep(.015, .13, v.y) * (1. - smoothstep(.55, .95, v.y) * .5);
        float lit = clamp((fbm(p + sun.xz * .22) - f) * -3.2 + .45, 0., 1.);
        vec3 cc = mix(cl, clL, lit) + sunC * exp(-ang * 4.) * .3;
        c = mix(c, cc, a * .86);
      }
      if (bank.x > 0. && v.y > -.02 && v.y < bank.y) { float az = atan(v.x, v.z) / 6.2832 + .5; c = bankOf(c, v, fract(az + t * .00012), 52., bank.y * .5, 3., .5); c = bankOf(c, v, fract(az + t * .0002), 30., bank.y * .85, 11., .1); }
      c = mix(c, hz, exp(-max(v.y, 0.) * 17.) * .85);
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10; s.name = 'sky'; s.userData.u = u; return s;
}
