// Big sky pieces any trail can hang up: moons, stars, layered ranges, broken cloud seas, light rays, falling snow, avalanches.
// Each call gives back { object, update(time, camera) }. Everything moves in the shader, so a piece costs one draw call and nothing per frame.
import * as THREE from 'three';
import { rng, lerp } from '../../shared/track.js';

const NOISE = 'float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+3.)*.15; }';
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const geo = (attrs, index) => { const g = new THREE.BufferGeometry(); for (const k in attrs) g.setAttribute(k, new THREE.Float32BufferAttribute(attrs[k][1], attrs[k][0])); if (index) g.setIndex(index); return g; };
const piece = (object, name, order, u) => { object.name = name; object.frustumCulled = false; object.renderOrder = order; return { object, update(t) { u.t.value = t; } }; };
const rgb = (c) => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; };
const V3 = (a) => new THREE.Vector3(...a);

// moons([{ dir: [x, y, z], size: 0.1, color, shade, light: [x, y], ring: '#f80', tilt, craters }]): size is the radius in radians, light says which side is lit.
export function moons(list) {
  const A = { position: [3, []], q: [2, []], col: [3, []], shd: [3, []], lit: [4, []], rng: [4, []] }, I = [], u = { t: { value: 0 } };
  list.forEach((m, k) => {
    const d = V3(m.dir).normalize(), R = V3([0, 1, 0]).cross(d).normalize().negate(), U = R.clone().cross(d).normalize(), pad = m.ring ? 2.3 : 1.7, b = k * 4; if (U.y < 0) U.negate();
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = d.clone().addScaledVector(R, x * pad * Math.tan(m.size)).addScaledVector(U, y * pad * Math.tan(m.size)); A.position[1].push(p.x, p.y, p.z); A.q[1].push(x * pad, y * pad); A.col[1].push(...rgb(m.color)); A.shd[1].push(...rgb(m.shade || '#2a2f8a')); const [lx, ly] = m.light || [-0.7, 0.5]; A.lit[1].push(lx, ly, k * 13.7, m.craters ?? 1); A.rng[1].push(...(m.ring ? rgb(m.ring) : [0, 0, 0]), m.ring ? m.tilt ?? 0.35 : 9); }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: 'attribute vec2 q; attribute vec3 col, shd; attribute vec4 lit, rng; varying vec2 v; varying vec3 a, b; varying vec4 l, r; void main(){ v=q; a=col; b=shd; l=lit; r=rng; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; gl_Position.z*=.99999; }', fragmentShader: `varying vec2 v; varying vec3 a, b; varying vec4 l, r; uniform float t; ${NOISE}
    void main(){ float d=length(v), e=fwidth(d); vec4 o=vec4(a,(pow(max(0.,1.-(d-1.)/.7),3.)*.28)*step(1.,d));
      if(d<1.){ vec3 N=vec3(v,sqrt(1.-d*d)); float s=dot(N,normalize(vec3(l.xy,.42))); vec2 p=v/(1.+N.z)*2.6+l.z; float ma=fb(p*1.3), cr=0.; for(int i=0;i<3;i++){ vec2 g=p*(1.3+float(i)*1.1)+float(i)*5.; vec2 c=floor(g), f=fract(g)-.5-(vec2(h(c),h(c+3.))-.5)*.5; float R=.13+.2*h(c+7.), q=length(f); cr=max(cr,step(q,R)*step(.35,h(c+11.))*(.55+.45*step(0.,dot(f,l.xy)))); }
        vec3 c=mix(a,mix(a,b,.42),step(.5,ma)*.7*l.w); c=mix(c,mix(a,b,.62),cr*l.w); vec2 g=fract(mat2(.7,-.7,.7,.7)*v*15.)-.5; float ht=length(g); // dark side comes in as halftone, like cheap print
        c=mix(c,b,1.-smoothstep(-.02,.02,ht-(.12-s)*1.25)); c=mix(c,b*.35,smoothstep(.955-e,.955+e,d)); o=vec4(c,smoothstep(1.,1.-e*1.5,d)); }
      if(r.w<8.){ float cs=cos(.4), sn=sin(.4); vec2 q=mat2(cs,-sn,sn,cs)*v; q.y/=r.w; float R=length(q), k=smoothstep(1.35,1.38,R)*smoothstep(2.12,2.09,R)*(1.-smoothstep(1.66,1.68,R)*smoothstep(1.75,1.73,R)); bool front=q.y<0.||d>1.; if(k>.01&&front){ vec3 c=r.rgb*(.72+.4*step(.45,n(vec2(R*26.,1.)))); o=vec4(mix(o.rgb*step(.01,o.a),c,k),max(o.a,k)); } }
      if(o.a<.004) discard; gl_FragColor=o; ${END} }` });
  return piece(new THREE.Mesh(geo(A, I), mat), 'moons', -9, u);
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
    void main(){ vec2 p=w.xz*sc; float a=fb(p+vec2(t*dr,t*dr*.4)+fb(p*2.3-t*dr)*.5), e=a-(1.-c)*.92+.06; if(e<.0||c<.01) discard; vec3 k=mix(c0,c1,smoothstep(.05,.07,e)); k=mix(k,c2,smoothstep(.17,.19,e)); k=mix(k,c3,smoothstep(.31,.33,e)); gl_FragColor=vec4(mix(k,fc,smoothstep(fr.x,fr.y,z)),smoothstep(0.,.035,e)*(cameraPosition.y<w.y?.5:.95)*smoothstep(4.,40.,abs(cameraPosition.y-w.y)+z*.25)); ${END} }` });
  return piece(new THREE.Mesh(geo({ position: [3, P], k: [1, K] }, I), m), 'cloudsea', 1, u);
}

// rays({ from, dir, n, spread, length, width, color, strength }): shafts of light. They hang from `from`, run along `dir`, and always turn their flat side to you.
export function rays({ from, dir, n = 7, spread = 120, length = 500, width = 30, color = '#ffd9a0', strength = 0.3, seed = 4, across = [1, 0, 0] }) {
  const A = { position: [3, []], e: [3, []], q: [3, []] }, I = [], r = rng(seed), d = V3(dir).normalize(), X = V3(across).normalize(), u = { t: { value: 0 }, d: { value: d }, c: { value: new THREE.Color(color) }, s: { value: strength } };
  for (let i = 0; i < n; i++) { const o = V3(from).addScaledVector(X, ((i + 0.5) / n - 0.5) * 2 * spread + (r() - 0.5) * spread / n), w = width * (0.35 + r() * 1.1), l = length * (0.7 + r() * 0.5), b = i * 4, k = r() * 40; for (const [s, f] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { A.position[1].push(o.x + d.x * l * f, o.y + d.y * l * f, o.z + d.z * l * f); A.e[1].push(s * w * (0.5 + f), 0, 0); A.q[1].push(s, f, k); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec3 e, q; varying vec3 v; varying float z; uniform vec3 d; void main(){ v=q; vec3 s=normalize(cross(d,cameraPosition-position)); vec4 p=viewMatrix*vec4(position+s*e.x,1.); z=-p.z; gl_Position=projectionMatrix*p; }', fragmentShader: `varying vec3 v; varying float z; uniform float t, s; uniform vec3 c; void main(){ float a=(1.-abs(v.x)); a*=a*(3.-2.*a)*smoothstep(0.,.12,v.y)*pow(1.-v.y,1.3)*(.55+.45*sin(t*.35+v.z))*smoothstep(10.,120.,z); gl_FragColor=vec4(c*a*s,1.); ${END} }` });
  return piece(new THREE.Mesh(geo(A, I), m), 'rays', 6, u);
}

// snowfall({ n, box, lo, hi, wind, cycle }): snow all round whoever is looking. None below height `lo`, full above `hi`, and it comes and goes every `cycle` seconds.
export function snowfall({ n = 1400, box = 46, lo = 0, hi = 1, wind = [5, 0, 2], fall = 5, cycle = 24, ebb = 0.45, color = '#ffffff', size = 0.17, seed = 6 } = {}) {
  const r = rng(seed), P = [], K = []; for (let i = 0; i < n; i++) { P.push(r(), r(), r()); K.push(r()); }
  const u = { t: { value: 0 }, c: { value: new THREE.Color(color) }, b: { value: box }, lh: { value: new THREE.Vector2(lo, hi) }, w: { value: new THREE.Vector4(wind[0], -fall, wind[2], cycle) }, s: { value: new THREE.Vector2(size, ebb) } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute float k; uniform float t, b; uniform vec2 lh, s; uniform vec4 w; varying float a; void main(){ float on=smoothstep(lh.x,lh.y,cameraPosition.y)*mix(1.-s.y*2.,1.,.5+.5*sin(t*6.283/w.w)); vec3 o=position*b+w.xyz*t*(.7+k*.6)+vec3(sin(t*1.7+k*40.),0.,cos(t*1.3+k*60.))*.7; vec3 p=mod(o-cameraPosition,b)-b*.5+cameraPosition; vec4 e=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*e; float z=-e.z; a=step(k,on)*smoothstep(1.2,4.,z)*smoothstep(b*.5,b*.32,z); gl_PointSize=a>0.?min(14.,s.x*(.5+k)*projectionMatrix[1][1]*420./max(z,.1)):0.; }', fragmentShader: `uniform vec3 c; varying float a; void main(){ float r=length(gl_PointCoord-.5); if(a<.01||r>.5) discard; gl_FragColor=vec4(c,a*smoothstep(.5,.3,r)*.92); ${END} }` });
  return piece(new THREE.Points(geo({ position: [3, P], k: [1, K] }), m), 'snowfall', 7, u);
}

// avalanche({ from, to, width, period }): now and then a mountainside lets go, far away, in a boil of white.
export function avalanche({ from, to, width = 40, period = 19, size = 16, n = 26, color = '#fff6ea', shade = '#8fa0e8', seed = 8 }) {
  const r = rng(seed), ico = new THREE.IcosahedronGeometry(1, 1).attributes.position, A = { position: [3, []], o: [3, []], nn: [3, []] }, u = { t: { value: 0 }, a: { value: V3(from) }, b: { value: V3(to) }, k: { value: new THREE.Vector4(width, period, size, 0) }, c: { value: new THREE.Color(color) }, d: { value: new THREE.Color(shade) } };
  for (let i = 0; i < n; i++) { const o = [r(), r() * 2 - 1, r()]; for (let j = 0; j < ico.count; j++) { A.position[1].push(ico.getX(j), ico.getY(j), ico.getZ(j)); A.o[1].push(...o); const f = Math.floor(j / 3) * 3, q = [0, 1, 2].map((e) => (ico.getComponent(f, e) + ico.getComponent(f + 1, e) + ico.getComponent(f + 2, e)) / 3); A.nn[1].push(...q); } }
  const m = new THREE.ShaderMaterial({ transparent: true, uniforms: u, vertexShader: 'attribute vec3 o, nn; uniform float t; uniform vec3 a, b; uniform vec4 k; varying float l, f; void main(){ float q=fract(t/k.y)*k.y*.16-o.x*.45, p=clamp(q,0.,1.); vec3 s=normalize(cross(b-a,vec3(0.,1.,0.))), c=mix(a,b,p*p*(1.6-.6*p))+s*o.y*k.x*(.3+p); float z=k.z*(.4+o.z*.8)*smoothstep(0.,.12,p)*(.5+p*1.3); c.y+=z*.3; vec3 w=c+position*z; l=nn.y*.6-nn.x*.4+.2; f=smoothstep(1.25,.85,q)*step(.001,q); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: `uniform vec3 c, d; varying float l, f; void main(){ if(f<.01) discard; gl_FragColor=vec4(mix(d,c,step(.12,l)),f); ${END} }` });
  return piece(new THREE.Mesh(geo(A), m), 'avalanche', 2, u);
}
