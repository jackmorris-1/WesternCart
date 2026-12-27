// Big sky pieces any trail can hang up: moons, stars, layered ranges, broken cloud seas, light rays, falling snow, avalanches.
// Each call gives back { object, update(time, camera) }. Everything moves in the shader, so a piece costs one draw call and nothing per frame.
import * as THREE from 'three';
import { rng, lerp } from '../../shared/track.js';
import { moonMesh, grand } from './moons.js';

const NOISE = 'float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+3.)*.15; }';
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const geo = (attrs, index) => { const g = new THREE.BufferGeometry(); for (const k in attrs) g.setAttribute(k, new THREE.Float32BufferAttribute(attrs[k][1], attrs[k][0])); if (index) g.setIndex(index); return g; };
const piece = (object, name, order, u) => { object.name = name; object.frustumCulled = false; object.renderOrder = order; return { object, update(t) { u.t.value = t; } }; };
const rgb = (c) => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; };
const V3 = (a) => new THREE.Vector3(...a);

// moons([{ dir: [x, y, z], size: 0.1, color, shade, light: [x, y], ring: '#f80', tilt, craters }]): size is the radius in radians, light says which side is lit.
export function moons(list) {
  const u = { t: { value: 0 }, amt: { value: 0 }, str: { value: new THREE.Vector2(1, 1) }, sun: { value: V3([0, 1, 0]) } };
  return piece(moonMesh(grand(list.map((m) => [m.dir, m.size, 0, m.color, m.shade || '#2a2f8a', 0.6, m.ring ? m.tilt ?? 0.35 : null, m.ring, [...(m.light || [-0.7, 0.5]), 0.42]])), u), 'moons', -9, u);
}

// stars({ n, above, color }): a scatter of pin-pricks that twinkle, thickest high up.
export function stars({ n = 420, above = 0.18, color = '#fff2d8', size = 3, seed = 3 } = {}) {
  const r = rng(seed), P = [], K = [], u = { t: { value: 0 }, c: { value: new THREE.Color(color) }, s: { value: size } }; while (K.length < n) { const y = above + r() * (1 - above), a = r() * 6.283, q = Math.sqrt(1 - y * y); if (r() > y * 1.6) continue; P.push(Math.cos(a) * q, y, Math.sin(a) * q); K.push(r()); }
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute float k; uniform float t, s; varying float a; void main(){ vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; gl_Position.z*=.999995; a=.55+.45*sin(t*(1.+k*3.)+k*50.); gl_PointSize=s*(.5+k*k*1.4); }', fragmentShader: `uniform vec3 c; varying float a; void main(){ vec2 q=abs(gl_PointCoord-.5); if(q.x+q.y>.5) discard; gl_FragColor=vec4(c,a); ${END} }` });
  return piece(new THREE.Points(geo({ position: [3, P], k: [1, K] }), m), 'stars', -9.5, u);
}

// ranges({ x, z, layers }): rings of paper-cut mountains, each { r, n, h, base, lit, dark, snow, haze, fade, line }. Far rings first. Light falls from `light` [x, z].
export function ranges({ x = 0, z = 0, light = [-0.7, -0.6], layers, seed = 9 }) {
  const P = [], Cc = [], r = rng(seed), u = { t: { value: 0 } }, tri = (a, b, c, ...k) => { [a, b, c].forEach((v, i) => { P.push(...v); Cc.push(...(k[i] || k[0])); }); };
  for (const L of layers) {
    const lit = rgb(L.lit), dark = rgb(L.dark), sn = rgb(L.snow || L.lit), sd = rgb(L.snowDark || L.dark), hz = rgb(L.haze), n = L.n, mix = (a, y) => { const f = Math.min(1, Math.max(0, L.fade + (1 - L.fade) * (1 - Math.max(0, y - L.base) / (L.h * 0.62)))); return a.map((v, i) => lerp(v, hz[i], f)); };
    for (let k = 0; k < n; k++) {
      const a = ((k + (r() - 0.5) * 0.5) / n) * 6.283, w = (6.283 / n) * (0.85 + r() * 0.75), rr = L.r * (0.95 + r() * 0.1), H = L.h * (0.5 + r() * r() * 0.75 + (L.big?.includes(k) ? 0.5 : 0)), at = (da, y, dr = 0) => [x + Math.cos(a + da) * (rr + dr), L.base + y, z + Math.sin(a + da) * (rr + dr)], lean = (r() - 0.5) * 0.5;
      const S = at(w * lean * 0.3, H), n1 = 5, side = (sg, j) => { const f = j / n1, q = sg * w * (f ** 0.86) + (j && j < n1 ? (r() - 0.5) * w * 0.12 : 0); return at(w * lean * 0.3 * (1 - f) + q, H * (1 - f) + (j && j < n1 ? (r() - 0.35) * H * 0.07 : 0)); }, l = [S], g = [S], m = [S]; for (let j = 1; j <= n1; j++) { l.push(side(-1, j)); g.push(side(1, j)); m.push(at(w * (lean * 0.3 + ((j % 2 ? 0.17 : -0.1) + lean * 0.3) * (j / n1)), H * (1 - (j / n1) * 1.02), -L.r * 0.012 * j)); }
      const left = Math.cos(a) * -light[1] + Math.sin(a) * light[0] > 0, line = L.line ?? 0.6; // which face catches the sun
      for (let j = 0; j < n1; j++) for (const [E, isL] of [[l, 1], [g, 0]]) { const on = !!isL === left, white = 1 - (j + 0.5) / n1 > line - (j % 2 ? 0.05 : 0), c = white ? (on ? sn : sd) : on ? lit : dark, q = [E[j], E[j + 1], m[j + 1], m[j]], K = q.map((v) => mix(c, v[1])); tri(q[0], q[1], q[2], K[0], K[1], K[2]); tri(q[0], q[2], q[3], K[0], K[2], K[3]);
        if (!white && 1 - (j - 0.5) / n1 > line && j) { const t = [0.32, 0.62].map((f) => E[j].map((v, i) => lerp(v, m[j][i], f))), dn = t[0].map((v, i) => lerp(v, (E[j + 1][i] + m[j + 1][i]) / 2, 0.45)), w2 = mix(on ? sn : sd, dn[1]); tri(E[j], dn, t[1], w2); } } // tongues of snow down the gullies
    }
  }
  const mt = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }), me = new THREE.Mesh(geo({ position: [3, P], color: [3, Cc] }), mt); return piece(me, 'ranges', 0, u);
}

// cloudsea({ x, z, w, y, cover(x, z) }): a broken sheet of cloud you look down on. cover gives 0 (none) to 1 (solid) at a spot. colors: [shadow, body, lit, rim].
export function cloudsea({ x = 0, z = 0, w = 3000, y = 60, cover = () => 0.6, colors = ['#5a62c8', '#a9a0e8', '#ffc9a8', '#fff3dc'], scale = 0.006, drift = 0.012, n = 56, fog = null, bump = 9 }) {
  const P = [], K = [], I = [], u = { t: { value: 0 }, sc: { value: scale }, dr: { value: drift }, bp: { value: bump }, fc: { value: new THREE.Color(fog?.[0] || '#fff') }, fr: { value: new THREE.Vector2(fog?.[1] ?? 1e5, fog?.[2] ?? 2e5) } }; colors.forEach((c, i) => { u['c' + i] = { value: new THREE.Color(c) }; });
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const e = (k) => { const q = (k / n) * 2 - 1; return Math.sign(q) * Math.abs(q) ** 1.5 * w / 2; }, X = x + e(i), Z = z + e(j); P.push(X, y, Z); K.push(cover(X, Z)); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; if (Math.max(K[a], K[a + 1], K[a + n + 1], K[a + n + 2]) > 0.02) I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: `attribute float k; varying float c; varying vec3 w; varying float z; uniform float t, sc, dr, bp; ${NOISE} void main(){ c=k; w=position; w.y+=(fb(w.xz*sc*.7+t*dr*.6)-.5)*bp*2.; vec4 p=viewMatrix*vec4(w,1.); z=-p.z; gl_Position=projectionMatrix*p; }`, fragmentShader: `varying float c; varying vec3 w; varying float z; uniform float t, sc, dr; uniform vec3 c0, c1, c2, c3, fc; uniform vec2 fr; ${NOISE}
    void main(){ vec2 p=w.xz*sc; float a=fb(p+vec2(t*dr,t*dr*.4)+fb(p*2.3-t*dr)*.5), e=a-(1.-c)*.92+.06; if(e<.0||c<.01) discard; vec3 k=mix(c0,c1,smoothstep(.0,.14,e)); k=mix(k,c2,smoothstep(.08,.28,e)); k=mix(k,c3,smoothstep(.2,.46,e)); gl_FragColor=vec4(mix(k,fc,smoothstep(fr.x,fr.y,z)),smoothstep(0.,.11,e)*(cameraPosition.y<w.y?.5:.95)*smoothstep(4.,40.,abs(cameraPosition.y-w.y)+z*.25)); ${END} }` });
  return piece(new THREE.Mesh(geo({ position: [3, P], k: [1, K] }, I), m), 'cloudsea', 1, u);
}

// rays({ from, dir, n, spread, length, width, color, strength }): shafts of light. They hang from `from`, run along `dir`, and always turn their flat side to you.
// at: [[x, y, z]...] makes them land on those very spots instead. sweep: they stand on the spots and swing about like searchlights.
export function rays({ from, dir, n = 7, spread = 120, length = 500, width = 30, color = '#ffd9a0', strength = 0.3, seed = 4, across = [1, 0, 0], at = null, sweep = 0 }) {
  const A = { position: [3, []], e: [3, []], q: [3, []] }, I = [], r = rng(seed), d = V3(dir).normalize(), X = V3(across).normalize(), u = { t: { value: 0 }, d: { value: d }, c: { value: new THREE.Color(color) }, s: { value: new THREE.Vector3(strength, at && !sweep ? 0.4 : 1.3, sweep) } }; if (at) n = at.length;
  for (let i = 0; i < n; i++) { const w = width * (0.35 + r() * (at ? 0.7 : 1.1)), o = at ? V3(at[i]) : V3(from).addScaledVector(X, ((i + 0.5) / n - 0.5) * 2 * spread + (r() - 0.5) * spread / n), l = length * (0.7 + r() * 0.5), b = i * 4, k = r() * 40; if (at && !sweep) o.addScaledVector(d, -l); for (const [s, f] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const g = sweep ? 0 : f; A.position[1].push(o.x + d.x * l * g, o.y + d.y * l * g, o.z + d.z * l * g); A.e[1].push(s * w * (0.5 + f), l * f, 0); A.q[1].push(s, f, k); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec3 e, q; varying vec3 v; varying float z; uniform vec3 d, s; uniform float t; void main(){ v=q; vec3 g=d, w=position; if(s.z>0.){ g=normalize(d+vec3(sin(t*.31+q.z),0.,cos(t*.23+q.z*2.))*s.z); w+=g*e.y; } vec3 a=normalize(cross(g,cameraPosition-w)); vec4 p=viewMatrix*vec4(w+a*e.x,1.); z=-p.z; gl_Position=projectionMatrix*p; }', fragmentShader: `varying vec3 v; varying float z; uniform float t; uniform vec3 c, s; void main(){ float a=(1.-abs(v.x)); a*=a*(3.-2.*a)*smoothstep(0.,.12,v.y)*pow(max(0.,1.-v.y),s.y)*(.55+.45*sin(t*.35+v.z))*smoothstep(10.,120.,z); gl_FragColor=vec4(c*a*s.x,1.); ${END} }` });
  return piece(new THREE.Mesh(geo(A, I), m), 'rays', 6, u);
}

// weather({ kind, n, box, lo, hi, wind, cycle }): specks all round whoever is looking, so every split screen gets its own. None below height `lo`, full above `hi`; it comes and goes every `cycle` seconds.
// zone [x, z, inner, outer] keeps it to one part of the map. near: how close to the eye a speck may come. All of it stays small and thin: the trail must read straight through it.
const SPECK = {
  snow: 'float r=length(q); if(r>.5) discard; o=vec4(c,a*smoothstep(.5,.3,r)*.92);',
  rain: 'float r=abs(q.x+q.y*sl); if(r>.03) discard; o=vec4(c,a*.6*smoothstep(.5,.2,abs(q.y)));',
  petal: 'float w=t*(.8+k*2.)+k*40.; q=mat2(cos(w),-sin(w),sin(w),cos(w))*q; q.y/=.25+.6*abs(sin(w*.7)); if(length(q)>.42) discard; o=vec4(mix(c,c2,step(.5,fract(k*9.)))*(.8+.3*step(0.,q.y)),a);',
  ember: 'float r=abs(q.x)+abs(q.y); if(r>.5) discard; o=vec4(mix(c,c2,step(r,.22))*a*(.6+.4*sin(t*9.+k*70.)),1.);',
  lantern: 'q.y+=.03; float w=.27+.1*q.y, r=max(abs(q.x)/w,abs(q.y)/.36); vec3 l=mix(c,c2,smoothstep(.5,-.2,q.y+.2))*(.85+.15*sin(t*3.+k*50.))*(.7+.3*step(.12,abs(fract(q.y*7.)-.5))); if(r>1.) discard; o=vec4(l,a);',
  wisp: 'float r=length(q*vec2(1.,1.9)); o=vec4(c*a*pow(max(0.,1.-r*2.),2.)*(.5+.5*sin(t*.4+k*40.)),1.);',
};
export function weather({ kind = 'snow', n = 1400, box = 46, lo = -1e4, hi = -9e3, wind = [5, -5, 2], cycle = 24, ebb = 0.45, color = '#ffffff', color2 = color, size = 0.17, cap = 14, near = 4, sway = 0.7, zone = null, seed = 6 } = {}) {
  const r = rng(seed), P = [], K = []; for (let i = 0; i < n; i++) { P.push(r(), r(), r()); K.push(r()); } const add = kind === 'ember' || kind === 'wisp', high = kind === 'lantern' ? 'smoothstep(9.,20.,p.y-cameraPosition.y)' : kind === 'wisp' ? 'smoothstep(4.,-1.,p.y-cameraPosition.y)' : '1.';
  const u = { t: { value: 0 }, c: { value: new THREE.Color(color) }, c2: { value: new THREE.Color(color2) }, b: { value: box }, lh: { value: new THREE.Vector2(lo, hi) }, w: { value: new THREE.Vector4(...wind, cycle) }, s: { value: new THREE.Vector4(size, ebb, cap, near) }, sw: { value: sway }, sl: { value: Math.hypot(wind[0], wind[2]) / Math.max(1, -wind[1]) }, zn: { value: new THREE.Vector4(...(zone || [0, 0, 1e6, 2e6])) } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: u, vertexShader: `attribute float k; uniform float t, b, sw; uniform vec2 lh; uniform vec4 w, s, zn; varying float a, h; void main(){ h=k; float on=smoothstep(lh.x,lh.y,cameraPosition.y)*mix(1.-s.y*2.,1.,.5+.5*sin(t*6.283/w.w))*smoothstep(zn.w,zn.z,distance(cameraPosition.xz,zn.xy)); vec3 o=position*b+w.xyz*t*(.7+k*.6)+vec3(sin(t*1.7+k*40.),0.,cos(t*1.3+k*60.))*sw; vec3 p=mod(o-cameraPosition,b)-b*.5+cameraPosition; vec4 e=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*e; float z=-e.z; a=step(k,on)*${high}*smoothstep(s.w*.3,s.w,z)*smoothstep(b*.5,b*.32,z); gl_PointSize=a>0.?min(s.z,s.x*(.5+k)*projectionMatrix[1][1]*420./max(z,.1)):0.; }`, fragmentShader: `uniform vec3 c, c2; uniform float t, sl; varying float a, h; void main(){ if(a<.01) discard; float k=h; vec2 q=gl_PointCoord-.5; vec4 o; ${SPECK[kind]} gl_FragColor=o; ${END} }` });
  return piece(new THREE.Points(geo({ position: [3, P], k: [1, K] }), m), 'weather', 7, u);
}
export const snowfall = ({ wind = [5, 0, 2], fall = 5, lo = 0, hi = 1, ...o } = {}) => weather({ ...o, lo, hi, wind: [wind[0], -fall, wind[2]] });

// rainbow({ dir, size, cycle }): hangs in the sky behind everything, and only while the shower that made it is passing.
export function rainbow({ dir, size = 0.62, cycle = 24, strength = 0.5 }) {
  const d = V3(dir).normalize(), X = V3([0, 1, 0]).cross(d).normalize().negate(), Y = X.clone().cross(d).normalize(), P = [], Q = [], u = { t: { value: 0 }, k: { value: new THREE.Vector2(cycle, strength) } }; if (Y.y < 0) Y.negate(); const s = Math.tan(size) * 1.1;
  for (const [x, y] of [[-1, -0.2], [1, -0.2], [1, 1], [-1, 1]]) { P.push(d.x + (X.x * x + Y.x * y) * s, d.y + (X.y * x + Y.y * y) * s, d.z + (X.z * x + Y.z * y) * s); Q.push(x * 1.1, y * 1.1); }
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: 'attribute vec2 q; varying vec2 v; void main(){ v=q; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww; }', fragmentShader: `varying vec2 v; uniform float t; uniform vec2 k; void main(){ float r=(length(v)-.8)/.2; if(r<0.||r>1.) discard; float b=floor(r*6.)/5.; vec3 c=b<.1?vec3(.42,.2,.85):b<.3?vec3(.1,.5,.95):b<.5?vec3(.1,.78,.5):b<.7?vec3(1.,.85,.15):b<.9?vec3(1.,.5,.1):vec3(.95,.18,.25); gl_FragColor=vec4(c,k.y*smoothstep(-.1,.5,.5+.5*sin(t*6.283/k.x))*smoothstep(-.12,.2,v.y)); ${END} }` });
  return piece(new THREE.Mesh(geo({ position: [3, P], q: [2, Q] }, [0, 1, 2, 0, 2, 3]), m), 'rainbow', -8, u);
}

// bolts({ x, z, r, y0, y1 }): lightning far off round the horizon. One fork at a time, gone in a blink, and never near the riders.
export function bolts({ x, z, r: R, y0, y1, n = 9, width = 5, every = 1.9, color = '#fff6b0', edge = '#b48aff', seed = 5 }) {
  const r = rng(seed), P = [], K = [], u = { t: { value: 0 }, e: { value: new THREE.Vector2(every, n) }, c: { value: new THREE.Color(color) }, d: { value: new THREE.Color(edge) } }; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + r() * 0.4, tx = -Math.sin(a), tz = Math.cos(a), limb = (o, ya, yb, w, m) => { let p = o, y = ya; for (let q = 1; q <= m; q++) { const p2 = p + (r() - 0.5) * 46, y2 = ya + (yb - ya) * (q / m), w1 = w * (1 - (q - 1) / m) + 0.6, w2 = w * (1 - q / m) + 0.6, V = (o2, yy) => P.push(x + Math.cos(a) * R + tx * o2, yy, z + Math.sin(a) * R + tz * o2); V(p - w1, y); V(p + w1, y); V(p2 + w2, y2); V(p - w1, y); V(p2 + w2, y2); V(p2 - w2, y2); K.push(i, -1, i, 1, i, 1, i, -1, i, 1, i, -1); if (q === 3 && m > 5) limb(p2, y2, y2 - (ya - yb) * 0.32, w * 0.5, 4); p = p2; y = y2; } }; limb(0, y1, y0, width, 8); }
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: 'attribute vec2 k; uniform float t; uniform vec2 e; varying float v, f; void main(){ v=k.y; float s=t/e.x, i=floor(s), q=fract(s); float who=floor(fract(sin(i*12.9898)*43758.5453)*e.y); f=step(abs(who-k.x),.5)*step(q,.16)*step(.25,fract(q*19.)); gl_Position=f>0.?projectionMatrix*viewMatrix*vec4(position,1.):vec4(2.,2.,2.,1.); }', fragmentShader: `uniform vec3 c, d; varying float v, f; void main(){ gl_FragColor=vec4(mix(c,d,smoothstep(.35,.6,abs(v))),1.); ${END} }` });
  return piece(new THREE.Mesh(geo({ position: [3, P], k: [2, K] }), m), 'bolts', 0, u);
}

// avalanche({ from, to, width, period }): now and then a mountainside lets go, far away, in a boil of white.
export function avalanche({ from, to, width = 40, period = 19, size = 16, n = 26, color = '#fff6ea', shade = '#8fa0e8', seed = 8 }) {
  const r = rng(seed), ico = new THREE.IcosahedronGeometry(1, 1).attributes.position, A = { position: [3, []], o: [3, []], nn: [3, []] }, u = { t: { value: 0 }, a: { value: V3(from) }, b: { value: V3(to) }, k: { value: new THREE.Vector4(width, period, size, 0) }, c: { value: new THREE.Color(color) }, d: { value: new THREE.Color(shade) } };
  for (let i = 0; i < n; i++) { const o = [r(), r() * 2 - 1, r()]; for (let j = 0; j < ico.count; j++) { A.position[1].push(ico.getX(j), ico.getY(j), ico.getZ(j)); A.o[1].push(...o); const f = Math.floor(j / 3) * 3, q = [0, 1, 2].map((e) => (ico.getComponent(f, e) + ico.getComponent(f + 1, e) + ico.getComponent(f + 2, e)) / 3); A.nn[1].push(...q); } }
  const m = new THREE.ShaderMaterial({ transparent: true, uniforms: u, vertexShader: 'attribute vec3 o, nn; uniform float t; uniform vec3 a, b; uniform vec4 k; varying float l, f; void main(){ float q=fract(t/k.y)*k.y*.16-o.x*.45, p=clamp(q,0.,1.); vec3 s=normalize(cross(b-a,vec3(0.,1.,0.))), c=mix(a,b,p*p*(1.6-.6*p))+s*o.y*k.x*(.3+p); float z=k.z*(.4+o.z*.8)*smoothstep(0.,.12,p)*(.5+p*1.3); c.y+=z*.3; vec3 w=c+position*z; l=nn.y*.6-nn.x*.4+.2; f=smoothstep(1.25,.85,q)*step(.001,q); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: `uniform vec3 c, d; varying float l, f; void main(){ if(f<.01) discard; gl_FragColor=vec4(mix(d,c,step(.12,l)),f); ${END} }` });
  return piece(new THREE.Mesh(geo(A), m), 'avalanche', 2, u);
}
