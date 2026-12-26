// Shared tools for the big maps: placing things by lap fraction, causeways that carry the trail, halls, arches, and living surfaces.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../shared/track.js';
import { C, shade, mixc, mat } from './geo.js';

export const INK = '#160a12', BONE = '#f6e6c4', GOLD = '#ffc21e';
export function kit(track, land) {
  const L = track.length;
  const P = (u, d, y = 0) => { const o = track.at(u * L, {}); return [o.x - o.tz * d, o.y + o.bank * clamp(d, -o.wallL, o.wallR) + y, o.z + o.tx * d]; };
  const F = (u, d = 0, y = 0, turn = 0, k = 1) => { const p = P(u, d, y); return mat(...p, track.at(u * L, {}).yaw + turn, k); }; // +z is the way we're riding, +x is the rider's left
  const beside = (u, sg, out, k = 1, turn = 0, sink = 0.6) => { const o = track.at(u * L, {}), d = sg * ((sg > 0 ? o.wallR : o.wallL) + out), x = o.x - o.tz * d, z = o.z + o.tx * d; return mat(x, land.heightAt(x, z) - sink, z, o.yaw + sg * Math.PI / 2 + turn, k); }; // on the ground, facing the trail
  const free = (us, out, room) => { for (const u of us) for (const sg of [1, -1]) { const e = beside(u, sg, out).elements; if (land.clearance(e[12], e[14]) > (room ?? out * 0.75)) return [u, sg]; } return null; };
  return { L, P, F, beside, free, step: (m) => m / L };
}
export const quad2 = (M, a, b, c, d, col) => { M.quad(a, b, c, d, col); M.quad(d, c, b, a, col); };
export const loft = (M, rings, col, closed = true) => { for (let i = 0; i < rings.length - 1; i++) { const n = rings[i].length; for (let k = 0; k < (closed ? n : n - 1); k++) { const q = (k + 1) % n; M.quad(rings[i][k], rings[i][q], rings[i + 1][q], rings[i + 1][k], typeof col === 'function' ? col(i, k, rings[i][k]) : col); } } };
export const blob = (M, T, m, x, y, z, sx, sy, sz, c, i = 0) => M.template(T.big[i % 3], m.clone().multiply(mat(x, y, z, i * 1.7, sx, sy, sz)), (v) => shade(c, 0.62 + clamp(v[1] * 0.4 + 0.35, 0, 0.62)));

// One bay of a wall with a round-topped opening in it, from ground point A to ground point B.
export function bay(M, A, B, y0, y1, c, dark, back) {
  const w = 0.24, top = lerp(y0, y1, 0.86), spring = lerp(y0, y1, 0.5), X = (f, y, q = 0) => [lerp(A[0], B[0], f) + back[0] * q, y, lerp(A[2], B[2], f) + back[1] * q], n = 5, k2 = shade(c, 0.86);
  quad2(M, X(0, y0), X(w, y0), X(w, y1), X(0, y1), c); quad2(M, X(1 - w, y0), X(1, y0), X(1, y1), X(1 - w, y1), c);
  for (let i = 0; i < n; i++) { const a = Math.PI * (1 - i / n), b = Math.PI * (1 - (i + 1) / n), h = 0.5 - w, fa = 0.5 + Math.cos(a) * h, fb = 0.5 + Math.cos(b) * h, ya = spring + Math.sin(a) * (top - spring), yb = spring + Math.sin(b) * (top - spring); quad2(M, X(fa, ya), X(fb, yb), X(fb, y1), X(fa, y1), c); quad2(M, X(fa, ya), X(fb, yb), X(fb, yb, 1.3), X(fa, ya, 1.3), k2); }
  quad2(M, X(w, y0, 1.3), X(1 - w, y0, 1.3), X(1 - w, y1, 1.3), X(w, y1, 1.3), dark); quad2(M, X(w, y0), X(w, spring), X(w, spring, 1.3), X(w, y0, 1.3), k2);
}

// The trail itself, wherever it leaves the ground. side(s, k, o) returns [out, down, colour][] going down one flank; top(s, f) colours the deck.
export function causeway(M, track, b, { top, side, lip = 0.8, caps = true }) {
  const N = track.N, a = Math.floor(b.from * N) - 1, n = Math.ceil((b.to - b.from) * N) + 3, W = [-1, -0.62, -0.22, 0.22, 0.62, 1], hole = (i) => track.gap[((i % N) + N) % N], row = (q) => { const s = (a + q) * track.ds, o = track.at(s, {}), P = (d, y) => [o.x - o.tz * d, o.y + o.bank * clamp(d, -o.hw - 1, o.hw + 1) + y, o.z + o.tx * d], w = o.hw + lip; return { s, o, P, w, deck: W.map((f) => P(f * w, 0.01)), f: [-1, 1].map((sg) => [[0, 0, null], ...side(s, sg, o)].map(([out, dn, c]) => ({ p: P(sg * (w + out), -dn), c }))) }; };
  let A = row(0); for (let q = 0; q < n; q++) { const B = row(q + 1); if (!hole(a + q)) {
    for (let k = 0; k < W.length - 1; k++) M.quad(A.deck[k], A.deck[k + 1], B.deck[k + 1], B.deck[k], top(A.s, k, A.o));
    for (const e of [0, 1]) for (let k = 0; k < A.f[e].length - 1; k++) { const p = A.f[e][k].p, r = A.f[e][k + 1].p, t = B.f[e][k + 1].p, v = B.f[e][k].p, c = A.f[e][k + 1].c; if (e) M.quad(p, r, t, v, c); else M.quad(v, t, r, p, c); }
    if (caps) for (const [R, on] of [[A, hole(a + q - 1) || q === 0], [B, hole(a + q + 1) || q === n - 1]]) if (on) for (let k = 0; k < R.f[0].length - 1; k++) quad2(M, R.f[0][k].p, R.f[1][k].p, R.f[1][k + 1].p, R.f[0][k + 1].p, shade(R.f[0][k + 1].c, 0.7)); } A = B; }
}

// A straight-sided stone hall round the trail: painted walls, a flat roof, a pillar every few strides.
export function hall(M, glow, lamps, track, t, { w = 2.2, h = 11, wall, trim, paint, every = 9 }) {
  const N = track.N, a = Math.floor(t.from * N), n = Math.floor((t.to - t.from) * N), P = (i, d, y) => { const k = ((i % N) + N) % N; return [track.x[k] - track.tz[k] * d, track.y[k] + y, track.z[k] + track.tx[k] * d]; };
  for (let q = 0; q < n; q += 2) { const i = a + q, W = track.hw[i % N] + w, W2 = track.hw[(i + 2) % N] + w;
    for (const sg of [-1, 1]) { const bands = [[-1, 2.2, wall, 0.5], [2.2, 2.7, trim, 0.7], [2.7, 6.4, paint, 0.62], [6.4, 6.9, trim, 0.7], [6.9, h, wall, 0.42]]; bands.forEach(([y0, y1, c, k], j) => { const cc = j === 2 ? shade(((q / 2) % 3 === 0 ? trim : (q / 2) % 3 === 1 ? wall : c), k) : shade(c, k * (0.9 + ((q * 7 + j * 3) % 5) * 0.05)); if (sg > 0) M.quad(P(i, W, y0), P(i, W, y1), P(i + 2, W2, y1), P(i + 2, W2, y0), cc); else M.quad(P(i + 2, -W2, y0), P(i + 2, -W2, y1), P(i, -W, y1), P(i, -W, y0), cc); }); }
    M.quad(P(i, -W, h), P(i + 2, -W2, h), P(i + 2, W2, h), P(i, W, h), shade((q / 2) % 2 ? wall : paint, 0.32));
    if (q % (every * 2) === 0) for (const sg of [-1, 1]) { const k = i % N, m = mat(...P(i, sg * (W - 0.5), 0), track.at(k * track.ds, {}).yaw); M.box(m, 0, -1, 0, 1.7, 1.8, 1.7, shade(trim, 0.8)); M.tube([[0, 0.8, 0], [0, 4, 0], [0, 8.4, 0], [0, 9.6, 0], [0, h, 0]].map((v) => M.v(m, ...v)), [0.62, 0.56, 0.6, 1.1, 1.2], 8, (r2, z) => shade(r2 === 1 ? paint : r2 === 3 ? trim : wall, z % 2 ? 0.8 : 0.95)); const lp = P(i + 4, sg * (W - 0.4), 4.6); glow.push(lp); lamps.push({ s: ((i + 4) % N) * track.ds, d: sg * (W - 3), r: 7 }); }
  }
}

const NOISE = 'float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+3.)*.15; }';
const LOOK = {
  lava: 'vec2 p=w.xz*.075; float a=fb(p+vec2(fb(p*1.4+t*.05)*1.5,t*.035)), e=abs(a-.5); vec3 c=mix(vec3(.17,.03,.08),vec3(.42,.06,.07),step(.4,fb(p*3.))); c=mix(c,vec3(1.,.24,.02),smoothstep(.1,.085,e)); c=mix(c,vec3(1.,.62,.06),smoothstep(.05,.04,e)); c=mix(c,vec3(1.,.96,.55),smoothstep(.018,.012,e)); c*=1.+.15*sin(t*2.+a*20.); float al=1.;',
  cloud: 'vec2 p=w.xz*.0085; float a=fb(p+vec2(t*.012,0.)+fb(p*2.2-t*.01)*.55); vec3 c=mix(vec3(.24,.17,.48),vec3(.55,.34,.68),smoothstep(.34,.36,a)); c=mix(c,vec3(.95,.55,.68),smoothstep(.5,.52,a)); c=mix(c,vec3(1.,.86,.8),smoothstep(.64,.66,a)); float al=.96;',
  mist: 'vec2 p=w.xz*.012; float a=fb(p+vec2(t*.02,t*.01)+fb(p*2.-t*.02)*.6); vec3 c=mix(vec3(.42,.86,.78),vec3(.92,1.,.92),smoothstep(.4,.6,a)); float al=smoothstep(.22,.55,a)*.9;',
};
// A flat living sheet over a big rectangle: a lava lake, a sea of cloud.
export function sea(kind, x0, z0, x1, z1, y, time, th) {
  const m = new THREE.ShaderMaterial({ transparent: kind !== 'lava', depthWrite: kind === 'lava', side: THREE.DoubleSide, uniforms: { t: time, fc: { value: new THREE.Color(th.fog[0]) }, fr: { value: new THREE.Vector2(th.fog[1], th.fog[2] * (kind === 'lava' ? 2 : 1)) } }, vertexShader: 'varying vec3 w; varying float z; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; vec4 p=viewMatrix*vec4(w,1.); z=-p.z; gl_Position=projectionMatrix*p; }', fragmentShader: `varying vec3 w; varying float z; uniform float t; uniform vec3 fc; uniform vec2 fr; ${NOISE} void main(){ ${LOOK[kind]} gl_FragColor=vec4(mix(c,fc,smoothstep(fr.x,fr.y,z)),al);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); const me = new THREE.Mesh(g, m); me.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); me.name = kind; me.renderOrder = 1; return me;
}
// Soft spots on the trail: a slow whirl of sand, or a bright pool of lava, with a painted rim so you can see it coming.
export function sinks(track, time) {
  const P = [], U = [], K = [], I = []; for (const c of track.sink) { const s = (c.s0 + c.s1) / 2, h = (c.s1 - c.s0) / 2, b = P.length / 3, R = 7, A = 30; for (let i = 0; i <= R; i++) for (let j = 0; j <= A; j++) { const a = (j / A) * 6.283, q = i / R, sx = s + Math.cos(a) * q * h, o = track.at(sx, {}), d = clamp(c.d + Math.sin(a) * q * c.w, -o.wallL, o.wallR); P.push(o.x - o.tz * d, o.y + o.bank * d + 0.07, o.z + o.tx * d); U.push(Math.cos(a) * q, Math.sin(a) * q); K.push(c.k === 'lava' ? 1 : 0); } for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const q = b + i * (A + 1) + j; I.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { t: time }, vertexShader: 'attribute float k; varying float f; varying vec2 v; void main(){ v=uv; f=k; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying float f; varying vec2 v; uniform float t; ${NOISE} void main(){ float r=length(v), a=atan(v.y,v.x), e=r+(n(v*5.)-.5)*.14; vec3 c; if(f>.5){ float q=fb(v*3.+vec2(t*.2,-t*.13)); c=mix(vec3(1.,.2,.02),vec3(1.,.72,.1),smoothstep(.45,.5,q)); c=mix(c,vec3(1.,.97,.6),smoothstep(.62,.66,q)); c=mix(c,vec3(.12,.03,.06),smoothstep(.8,.84,e)); } else { float q=fract(a*3./6.283+log(r+.05)*1.5+t*.55); c=mix(vec3(.55,.2,.24),vec3(.96,.6,.22),step(.5,q)); c=mix(c,vec3(.17,.05,.13),smoothstep(.34,.12,r)); c=mix(c,vec3(1.,.9,.55),smoothstep(.8,.84,e)); } gl_FragColor=vec4(c,smoothstep(1.02,.97,e));\n#include <colorspace_fragment>\n}` });
  const me = new THREE.Mesh(g, m); me.name = 'sinks'; me.renderOrder = 2; return me;
}
// A shaft of light, as a soft additive cone.
export function beam(x, z, y0, y1, r0, r1, color) {
  const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, 28, 1, true), m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 v; varying vec3 q; varying vec3 e; void main(){ v=uv; q=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec2 v; varying vec3 q; varying vec3 e; uniform vec3 c; void main(){ float f=pow(abs(dot(normalize(q),normalize(e))),1.6); gl_FragColor=vec4(c*f*mix(.02,.34,v.y),1.); }' });
  const me = new THREE.Mesh(g, m); me.position.set(x, (y0 + y1) / 2, z); me.name = 'beam'; me.renderOrder = 6; return me;
}
export { C, shade, mixc, mat, lerp, clamp, smooth };
