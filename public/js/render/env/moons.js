// Moons and planets, painted the way a real one looks by day: huge, soft, the dark side lost in the sky and the foot of it lost in the haze. No outlines. They sit in the sky dome behind every hill. One draw call.
import * as THREE from 'three';
// [direction, size in radians, kind (0 craters, 1 banded giant, 2 broken, 3 bone face), light colour, dark colour, how full 0..1, ring tilt or null]
export const MOONS = {
  rodeo: [[[-0.62, 0.42, 0.62], 0.13, 3, '#ffe6b8', '#7a1a2a', 0.75], [[0.9, 0.34, -0.1], 0.075, 2, '#ff9a4a', '#5a0c2a', 0.6], [[-0.5, 0.3, -0.8], 0.17, 1, '#ff7a3a', '#5c0f2c', 0.45, 0.35], [[0.35, 0.5, -0.75], 0.045, 0, '#fff0c0', '#8a2430', 0.8]],
  river: [[[-0.7, 0.4, 0.35], 0.12, 0, '#f4fbff', '#5fb4c8', 0.55], [[-0.38, 0.52, 0.72], 0.045, 0, '#ffe9c0', '#58a8bc', 0.6], [[0.3, 0.34, -0.9], 0.1, 1, '#ffe2c0', '#4c9cb8', 0.5, -0.4]],
  wonders: [[[-0.45, 0.36, 0.8], 0.15, 1, '#fff0c8', '#3f8fc0', 0.55, 0.42], [[0.6, 0.34, -0.7], 0.07, 0, '#fff6e0', '#3a8abf', 0.5], [[-0.85, 0.3, -0.35], 0.045, 2, '#ffe0b0', '#3a86ba', 0.7]],
  dunes: [[[-0.8, 0.34, 0.1], 0.19, 1, '#ffc46a', '#8a1f70', 0.5, 0.3], [[0.75, 0.42, -0.4], 0.08, 2, '#ffe0a0', '#7a1a6a', 0.65], [[-0.1, 0.36, -0.9], 0.12, 0, '#ff9ac0', '#6a1a70', 0.4]],
  falls: [[[-0.75, 0.38, 0.45], 0.14, 0, '#fdfff0', '#46b0a4', 0.5], [[0.2, 0.42, -0.85], 0.16, 1, '#fff0b8', '#2f9a98', 0.45, -0.3], [[0.92, 0.36, -0.1], 0.05, 0, '#ffd8e8', '#3aa49c', 0.7]],
  storm: [[[0.55, 0.34, 0.72], 0.16, 2, '#ffd8c0', '#4a2a8a', 0.6], [[0.7, 0.42, -0.5], 0.07, 0, '#ffe9a0', '#3f2478', 0.45], [[-0.5, 0.36, -0.75], 0.12, 1, '#ff9ab8', '#3c2274', 0.5, 0.5]],
  sundown: [[[-0.55, 0.38, 0.7], 0.12, 0, '#ffe8c8', '#c04a68', 0.5], [[-0.85, 0.3, -0.2], 0.055, 0, '#ffd0a0', '#b0406a', 0.65], [[0.3, 0.36, -0.86], 0.15, 1, '#ffbc8a', '#94366c', 0.42, 0.28]],
  deadman: [[[-0.7, 0.36, 0.55], 0.12, 0, '#ffffff', '#86bfee', 0.5], [[0.35, 0.33, -0.85], 0.14, 1, '#fdf4e4', '#7ab4e6', 0.42, 0.35], [[-0.3, 0.52, -0.6], 0.04, 0, '#ffffff', '#7ab6ea', 0.7]],
  ghost: [[[0.5, 0.4, 0.75], 0.1, 3, '#e8fff4', '#2a5a7a', 0.7], [[0.7, 0.32, -0.55], 0.13, 2, '#ffb870', '#4a2a4a', 0.5], [[-0.75, 0.36, -0.5], 0.06, 0, '#c8dcff', '#24407a', 0.35]],
};
// list: as above, plus an optional ring colour, and which way the light falls [x, y, z] when it isn't simply the sun. u: the sky's own uniforms, so clouds pass in front.
export function moonMesh(L, u) {
  const P = [], Q = [], A = [], B = [], K = [], R = [], O = [], I = [], sun = u.sun.value, c = new THREE.Color(), x = new THREE.Vector3(), y = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  L.forEach(([dir, size, kind, a, b, full, ring, hoop, light], i) => { const d = new THREE.Vector3(...dir).normalize(), e = ring != null ? 2.35 : 1.5; x.crossVectors(d, up).normalize(); y.crossVectors(x, d); const an = Math.atan2(sun.dot(y), sun.dot(x));
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const s = Math.tan(size) * e; P.push(d.x + (x.x * u + y.x * v) * s, d.y + (x.y * u + y.y * v) * s, d.z + (x.z * u + y.z * v) * s); Q.push(u * e, v * e); c.set(a); A.push(c.r, c.g, c.b); c.set(b); B.push(c.r, c.g, c.b); K.push(kind, i * 7.3 + 1.7, ring ?? 9, hoop ? 0 : 1); if (light) R.push(...light); else R.push(Math.cos(an), Math.sin(an), full * 2.4 - 1.3); c.set(hoop || a); O.push(c.r, c.g, c.b); } const o = i * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const g = new THREE.BufferGeometry(), at = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); at('position', P, 3); at('q', Q, 2); at('ca', A, 3); at('cb', B, 3); at('k', K, 4); at('l', R, 3); at('hc', O, 3); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: u.t, amt: u.amt, str: u.str },
    vertexShader: 'attribute vec2 q; attribute vec3 ca, cb, l, hc; attribute vec4 k; varying vec2 p; varying vec3 A, B, L, d, H; varying vec4 K; void main(){ p = q; H = hc; A = ca; B = cb; L = normalize(l); K = k; d = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww; }',
    fragmentShader: `varying vec2 p; varying vec3 A, B, L, d, H; varying vec4 K; uniform float t, amt; uniform vec2 str;
      float h(vec2 q){ q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
      float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 q){ return n(q)*.5 + n(q*2.1+7.)*.27 + n(q*4.3+3.)*.15 + n(q*8.9)*.08; }
      void main(){
        float r = length(p), w = fwidth(r) * 1.5, z = sqrt(max(0., 1. - r * r)), disc = smoothstep(1. + w, 1. - w * 1.5, r), S = K.y; vec2 s = p / (.6 + .4 * z); vec3 c; float lit = dot(vec3(p, z), L);
        if (K.x > .5 && K.x < 1.5) { float y = p.y * 3.4 + p.x * .5, wob = fbm(vec2(s.x * 1.1 + t * .004, p.y * 5. + S)); float b = fbm(vec2(y * 1.5 + wob * .7, S)), f = fbm(vec2(s.x * 2.2 + wob * 2., y * 5. + S)); c = mix(A, mix(A, B, .62), smoothstep(.28, .72, b)); c = mix(c, mix(A, vec3(1), .35), smoothstep(.55, .8, f) * .45); vec2 o = (p - vec2(.28, -.24)) * vec2(2.4, 5.2); c = mix(c, mix(A, B, .7), exp(-dot(o, o) * 1.6) * .6); } // a gas giant: soft bands, one old storm
        else { float sea = fbm(s * 1.5 + S), dust = fbm(s * 5.5 + S), pit = fbm(s * 14. + S); c = mix(A, mix(A, B, .5), smoothstep(.4, .66, sea) * .85); c *= .9 + .2 * dust; c = mix(c, mix(A, vec3(1), .3), smoothstep(.62, .8, dust) * .35); lit += (pit - .5) * .16 * (1. - z * .5); } // dry seas and rough ground
        float day = smoothstep(-.18, .62, lit); c = mix(mix(B, A, .15) * .55, c, day); c = mix(c, A, pow(1. - z, 3.) * .3 * day); float al = disc * mix(.1, .93, day);
        if (K.z < 5.) { float a = K.z; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * p, e = vec2(q.x, q.y / .2); float R = length(e), band = smoothstep(1.28, 1.42, R) * smoothstep(2.2, 2.05, R) * (.35 + .65 * fbm(vec2(R * 9., S))) * (1. - .8 * exp(-pow((R - 1.78) * 16., 2.))), front = q.y < 0. ? 1. : 1. - disc, k = band * front * .7 * mix(.35, 1., smoothstep(-1.4, .8, dot(p, L.xy))); c = mix(c, mix(H, vec3(1), .15), k / max(k + al * (1. - k), .001)); al = max(al, k); }
        vec3 v = normalize(d); vec2 q = v.xz / (v.y + .13) * str * 1.25 + vec2(t * .004, 0.); float f = fbm(q + fbm(q * .7) * .8), e = 1. - amt, cl = smoothstep(e, e + .13, f) * smoothstep(.015, .13, v.y) * (1. - smoothstep(.55, .95, v.y) * .5);
        float halo = (1. - al) * exp(-max(0., r - 1.) * 4.) * .09 * smoothstep(1.46, 1.02, r); al = al * (1. - cl * .3) * smoothstep(.03, .42, v.y) * .82; if (al + halo < .004) discard; gl_FragColor = vec4(mix(A, c, al / (al + halo)), al + halo * smoothstep(.02, .14, v.y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const me = new THREE.Mesh(g, m); me.name = 'moons'; me.renderOrder = -9; me.frustumCulled = false; return me;
}
// One giant and one small companion, however many a trail lists: a sky full of little discs looks like a sticker sheet. The biggest becomes the giant.
export const grand = (L) => { const [a, b] = [...L].sort((p, q) => q[1] - p[1]), up = (m, size, y) => { const d = [...m[0]]; d[1] = y; return [d, size, m[2] === 1 ? 1 : 0, ...m.slice(3)]; }; return [b && up(b, Math.min(0.05, b[1]), Math.max(0.5, b[0][1])), a && up(a, 0.3, 0.42)].filter(Boolean); };
export const buildMoons = (id, sky) => (MOONS[id] ? moonMesh(grand(MOONS[id]), sky.userData.u) : null);
