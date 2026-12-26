import * as THREE from 'three';
export function buildSky(th) {
  const u = { top: { value: new THREE.Color(th.top) }, mid: { value: new THREE.Color(th.mid) }, hor: { value: new THREE.Color(th.horizon) }, sunC: { value: new THREE.Color(th.sunColor) }, cl: { value: new THREE.Color(th.cloud) }, clL: { value: new THREE.Color(th.cloudLit) }, sun: { value: new THREE.Vector3(...th.sunDir).normalize() }, s2: { value: new THREE.Vector3(...(th.sun2 || [0, -1, 0])).normalize() }, size: { value: th.sunSize }, amt: { value: th.cloudAmt }, str: { value: new THREE.Vector2(...th.cloudStretch) }, t: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: true, defines: th.night ? { NIGHT: 1 } : {}, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }', fragmentShader: `
    varying vec3 d; uniform vec3 top, mid, hor, sunC, cl, clL, sun, s2; uniform float size, amt, t; uniform vec2 str;
    float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ return n(p)*.5 + n(p*2.1+7.)*.27 + n(p*4.3+3.)*.15 + n(p*8.9)*.08; }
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
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10; s.name = 'sky'; s.userData.u = u; return s;
}
