// Widowmaker River: running water, falls, timber country, the snow line, and the two locals who live there.
import * as THREE from 'three';
import { rng, lerp, clamp, smooth } from '../../shared/track.js';
import { C, shade, mixc, mat } from './geo.js';

const INK = '#160a12', PINES = ['#0f6b52', '#1b8a56', '#0b5560', '#4a9a3a'], LEAF = ['#c8d22a', '#f0a81e', '#2fae6a', '#e8562a'], SNOW = '#f4f8ff', SHADE = '#8fb4e8';

export function pine(M, m, h, white, r, seg = 7) {
  const c = C(PINES[Math.floor(r() * PINES.length)], 0.85 + r() * 0.35), tag = M.tag, P = (x, y, z) => M.v(m, x, y, z), R = h * 0.24; M.tube([P(0, -0.8, 0), P(0, h * 0.3, 0)], [h * 0.035, h * 0.026], 5, C('#5a2c1c')); M.tag = 16000;
  for (let t = 0; t < 4; t++) { const y = h * (0.17 + t * 0.19), rr = R * (1 - t * 0.21), top = P(0, y + h * 0.31, 0), o = r() * 6; for (let k = 0; k < seg; k++) { const a = o + (k / seg) * 6.283, b = o + ((k + 1) / seg) * 6.283, mid = (a + b) / 2, A = P(Math.cos(a) * rr * 0.72, y + h * 0.045, Math.sin(a) * rr * 0.72), B = P(Math.cos(b) * rr * 0.72, y + h * 0.045, Math.sin(b) * rr * 0.72), T = P(Math.cos(mid) * rr * 1.08, y - h * 0.035, Math.sin(mid) * rr * 1.08), k2 = 0.72 + (k % 2) * 0.32; const f = white ? mixc(c, C(SNOW), 0.86) : shade(c, 1.3), e = shade(c, k2); M.tri(A, top, T, [e, f, e]); M.tri(T, top, B, [e, f, e]); } }
  M.tag = tag; if (M.fine) { M.fine.boughs(m, h, R * 1.12, 6, c, white); M.fine.trunk(m, h * 0.3, h * 0.035); }
}
export function broad(M, T, m, h, r) { const c = C(LEAF[Math.floor(r() * LEAF.length)]), P = (x, y, z) => M.v(m, x, y, z); M.tube([P(0, -0.6, 0), P(0.2, h * 0.35, 0), P(0, h * 0.6, 0.2)], [h * 0.045, h * 0.035, h * 0.02], 5, C('#efe2c4')); M.tag = 16000; for (let k = 0; k < 3; k++) { const a = r() * 6.28, q = k ? h * 0.17 : 0, s = h * (k ? 0.17 : 0.24), n = m.clone().multiply(mat(Math.cos(a) * q, h * (0.62 + k * 0.08), Math.sin(a) * q, a, s)); M.template(T.big[k], n, (v) => shade(c, 0.62 + clamp(v[1] * 0.5 + 0.4, 0, 0.75))); M.fine?.leaves(n, k ? 46 : 80, 0.9, c); } M.tag = 65535; M.fine?.trunk(m, h * 0.5, h * 0.045); }
export function toadstool(M, m, s, cap) { const P = (x, y, z) => M.v(m, x * s, y * s, z * s), c = C(cap); M.tube([P(0, -0.2, 0), P(0.05, 0.6, 0), P(0, 1.1, 0)], [0.22 * s, 0.17 * s, 0.2 * s], 6, C('#f6e6be')); M.tube([P(0, 0.95, 0), P(0, 1.15, 0), P(0, 1.45, 0), P(0, 1.65, 0)], [0.55 * s, 0.68 * s, 0.42 * s, 0], 9, (i, k) => (i && (k + i) % 3 === 0 ? C('#fff6df') : c)); }
function shards(M, m, r) { for (let k = 0; k < 4; k++) { const a = r() * 6.28, l = 1.2 + r() * 2.8, t = 0.15 + r() * 0.45, P = (q, y) => M.v(m, Math.cos(a) * q, y, Math.sin(a) * q); M.tube([P(0.2, -0.4), P(0.4 + t * l * 0.6, l * 0.75), P(0.5 + t * l, l)], [0.34, 0.26, 0], 5, (i, q) => (q % 2 ? C('#8fe8ff') : C('#3aa6e0'))); } }

export function peak(M, x, z, base, R, h, nz, sd, line, segs) { // jagged, faceted, white above a ragged snow line
  const rock = ['#5b4a86', '#7a5ea0', '#463a72', '#a0688c'].map((q) => C(q)), w1 = C(SNOW), w2 = C(SHADE), rings = [], lv = 7;
  for (let i = 0; i < lv; i++) { const f = i / lv, o = []; for (let k = 0; k < segs; k++) { const a = (k / segs) * 6.283, ridge = 0.72 + 0.5 * nz.fbm(Math.cos(a) * 1.9 + sd, Math.sin(a) * 1.9 + sd, 3) + (k % 2 ? 0.13 : -0.13), rr = R * (1 - f) ** 1.25 * ridge * (1 + 0.1 * (nz(k * 1.3 + sd, i * 2.1) - 0.5)); o.push([x + Math.cos(a + f * 0.5) * rr, base + (i ? h * f * (0.9 + nz(k * 0.7 + sd, i) * 0.22) : -14), z + Math.sin(a + f * 0.5) * rr]); } rings.push(o); }
  const tip = [x, base + h, z], col = (i, k) => { const s = i / lv + (nz(k * 1.7 + sd, i * 0.9) - 0.5) * 0.24 > line; return s ? (k % 2 ? w1 : w2) : shade(rock[(i + (k % 2) * 2) % 4], 0.8 + nz(k + sd, i * 3) * 0.5); };
  for (let i = 0; i < lv - 1; i++) for (let k = 0; k < segs; k++) { const n = (k + 1) % segs; M.quad(rings[i][k], rings[i + 1][k], rings[i + 1][n], rings[i][n], col(i, k)); }
  for (let k = 0; k < segs; k++) M.tri(rings[lv - 1][k], tip, rings[lv - 1][(k + 1) % segs], k % 2 ? w1 : w2);
}

function beast(M, Gl, T, m, k, fur, belly, hat, eye) { // forty feet of local colour, arms up
  const c = C(fur), d = shade(c, 0.7), b = C(belly), P = (x, y, z) => M.v(m, x * k, y * k, z * k), blob = (x, y, z, sx, sy, sz, q) => M.template(T.big[1], m.clone().multiply(mat(x * k, y * k, z * k, 0.7, sx * k, sy * k, sz * k)), (v, u) => shade(q, 0.7 + clamp(v[1] * 0.35 + 0.3, 0, 0.5) + (u[0] > 0 ? 0.06 : 0)));
  blob(0, 3.2, 0, 2.5, 3.6, 2.1, c); blob(0, 2.9, 0.95, 1.7, 2.5, 1.5, b); blob(0, 6.6, 0.2, 1.55, 1.7, 1.45, c); blob(0, 6.2, 1.35, 0.8, 0.62, 0.8, b); blob(0, 6.45, 2, 0.28, 0.24, 0.24, C(INK));
  for (const s of [-1, 1]) { M.tube([P(s * 1.7, 4.8, 0), P(s * 3.1, 5.9, 0.4), P(s * 3.3, 7.9, 0.9), P(s * 3.2, 8.7, 1)], [0.95 * k, 0.8 * k, 0.72 * k, 0.5 * k], 8, (i, q) => (q % 2 ? c : d)); blob(s * 1.2, 0.5, 0.6, 1.1, 0.9, 1.6, d); blob(s * 1.05, 8, 0, 0.45, 0.5, 0.3, d); for (let q = -1; q < 2; q++) M.tube([P(s * 3.2 + q * 0.35, 8.8, 1.2), P(s * 3.2 + q * 0.45, 9.4, 1.7)], [0.14 * k, 0], 4, C('#f6e6be')); Gl.tube([P(s * 0.55, 6.95, 1.3), P(s * 0.55, 6.95, 1.55), P(s * 0.55, 6.95, 1.6)], [0.24 * k, 0.2 * k, 0], 8, C(eye)); M.box(m, s * 0.3 * k, 5.72 * k, 1.95 * k, 0.16 * k, 0.36 * k, 0.12 * k, C(SNOW)); }
  if (hat) { M.tube([P(0, 7.75, 0.1), P(0, 7.9, 0.1)], [2.5 * k, 2.6 * k], 14, C(hat)); M.tube([P(0, 7.8, 0.1), P(0, 9.3, 0.05), P(0, 9.35, 0.05)], [1.35 * k, 1.05 * k, 0], 10, (i, q) => shade(C(hat), q % 2 ? 1 : 0.8)); M.tube([P(0, 7.9, 0.1), P(0, 8.3, 0.1)], [1.42 * k, 1.36 * k], 10, C('#f5b81c')); }
}

export function wild(M, Gl, Rk, Far, track, th, land, T, hi, { locals = true, range = true } = {}) {
  const r = rng(track.def.seed * 91), L = track.length, N = track.N, nz = land.nz, inStream = land.stream, clear = (x, z, m) => land.clearance(x, z) > m && inStream(x, z) > 3;
  const flowers = ['#ff5aa8', '#ffd23a', '#fff6df', '#a55bff'].map((q) => C(q)), fern = ['#4fc05a', '#2f9d5a', '#a8d83a'].map((q) => C(q)), pick = (a) => a[Math.floor(r() * a.length)];
  const plant = (x, z, y, gr, sn, near) => { const t = r(), yaw = r() * 6.28;
    if (sn > 0.5) { if (t < 0.62) pine(M, mat(x, y, z, yaw), 6 + r() * 9, true, r); else if (t < 0.76) shards(M, mat(x, y, z, yaw, 0.8 + r() * 0.9), r); else M.template(pick(T.big), mat(x, y - 0.3, z, yaw, 0.8 + r() * 2, 0.6 + r() * 1.3), (v) => (v[1] > 0.15 ? C(SNOW) : C(SHADE, 0.85))); }
    else if (t < 0.6) pine(M, mat(x, y, z, yaw), 8 + r() * 12, false, r); else if (t < 0.84) broad(M, T, mat(x, y, z, yaw), 7 + r() * 7, r); else toadstool(M, mat(x, y, z, yaw), near ? 1 + r() * 1.6 : 2 + r() * 3.4, pick(['#e8302a', '#ff7a1a', '#a03ad0'])); };
  for (let i = 0; i < N; i++) for (const sg of [-1, 1]) {
    const gr = track.bio.green[i], sn = track.bio.snow[i]; if (gr + sn < 0.35 || track.kind[i] === 3) continue; const hw = track.hw[i], W = sg > 0 ? track.wallR[i] : track.wallL[i], s = i * track.ds;
    for (let q = 0; q < (hi ? 3 : 1); q++) { const d = sg * (hw + 1 + r() * (W - hw + 5)), o = track.at(s + r() * 2, {}), x = o.x - o.tz * d, z = o.z + o.tx * d, y = land.besideY(o.s, d); if (track.wet[i] && Math.abs(d) < W) continue; if (sn > gr) M.template(pick(T.rocks), mat(x, y, z, r() * 6, 0.35 + r() * 0.5, 0.2 + r() * 0.25), () => C(SNOW)); else { M.template(pick(T.grass), mat(x, y - 0.03, z, r() * 6, 0.8 + r() * 0.9), (a) => shade(pick(fern), 0.5 + clamp(a[1], 0, 1) * 0.6), true); if (r() < 0.3) M.template(pick(T.rocks), mat(x + 0.3, y + 0.4, z, r() * 6, 0.16), () => pick(flowers)); } }
    if (r() < (hi ? 0.8 : 0.4)) { const out = 5 + r() * r() * 34, d = sg * (W + out), o = track.at(s, {}), x = o.x - o.tz * d, z = o.z + o.tx * d; if (clear(x, z, 4)) plant(x, z, land.heightAt(x, z) - 0.1, gr, sn, true); }
  }
  const x0 = Math.min(...track.x) - 230, x1 = Math.max(...track.x) + 230, z0 = Math.min(...track.z) - 230, z1 = Math.max(...track.z) + 230;
  for (let q = 0; q < (hi ? 2600 : 900); q++) { const x = lerp(x0, x1, r()), z = lerp(z0, z1, r()), [gr, sn] = land.bio(x, z); if (gr + sn < 0.5 || !clear(x, z, 15)) continue; plant(x, z, land.heightAt(x, z) - 0.2, gr, sn, false); }

  // Mountains: big ones standing right over the snow, a full range on the horizon.
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, put = [];
  for (let q = 0; q < 500 && put.length < (hi ? 11 : 6); q++) { const x = lerp(x0 - 120, x1 + 120, r()), z = lerp(z0 - 160, z0 + 330, r()), R = 44 + r() * 46; if (land.clearance(x, z) < R * 1.12 || inStream(x, z) < R * 0.9 || land.bio(x, z)[1] < 0.45 || put.some((p) => Math.hypot(p[0] - x, p[1] - z) < (p[2] + R) * 0.8)) continue; put.push([x, z, R]); peak(Rk, x, z, land.heightAt(x, z) - 6, R, 60 + r() * 80, nz, r() * 90, 0.24, hi ? 14 : 10); }
  if (range) for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283 + r() * 0.15, D = 640 + r() * 220, x = cx + Math.cos(a) * D, z = cz + Math.sin(a) * D; peak(Far, x, z, land.heightAt(x, z) - 20, 120 + r() * 90, 150 + r() * 170, nz, r() * 90, z < cz ? 0.3 : 0.56, 11); }

  const by = (u, sg, out, k, turn = 0) => { const o = track.at(u * L, {}), d = sg * ((sg > 0 ? o.wallR : o.wallL) + out), x = o.x - o.tz * d, z = o.z + o.tx * d; return mat(x, land.heightAt(x, z) - 0.6, z, o.yaw + (sg > 0 ? 1 : -1) * Math.PI * 0.72 + turn, k); };
  const free = (us, out, fn) => { for (const u of us) for (const sg of [1, -1]) { const m = by(u, sg, out, 1), e = m.elements; if (land.clearance(e[12], e[14]) > out * 0.7 && inStream(e[12], e[14]) > 8) return fn(m); } };
  if (locals) free([0.49, 0.6, 0.55, 0.58], 15, (m) => beast(M, Gl, T, m, 1.9, '#8a4a26', '#e0a868', '#3a1f16', '#ffd23a')); if (locals) free([0.848, 0.84, 0.82, 0.875], 15, (m) => beast(M, Gl, T, m, 2.1, '#e6f0ff', '#8fc4f0', null, '#ff3a2a'));

  // Ice: glassy sheets with cracks scored across them
  for (const c of track.ice) for (let s = c.s0; s < c.s1 - 0.1; s += 2) for (let k = 0; k < 6; k++) { const e = (q) => c.w * clamp(Math.min((q - c.s0) / 9, (c.s1 - q) / 9), 0.05, 1), P = (q, f) => { const o = track.at(q, {}), d = c.d + (f / 3 - 1) * e(q) * (0.94 + nz(q * 0.4, f) * 0.12); return [o.x - o.tz * d, o.y + o.bank * d + 0.05, o.z + o.tx * d]; }, v = nz(s * 0.22 + k * 0.7, k * 0.5 - s * 0.05), q = mixc(C('#48c6f0'), C('#c8f6ff'), v > 0.55 ? 1 : v > 0.42 ? 0.45 : 0); Gl.quad(P(s, k), P(s, k + 1), P(s + 2, k + 1), P(s + 2, k), k === 0 || k === 5 ? C('#e8fcff') : q); }
}

// Every scrap of moving water in one mesh: the river you ride, side streams, and the falls.
export function water(track, land, time, th, { drops = [], pools = [] } = {}) { // drops: [x, bottom, top, z, yaw, half width], pools: { x, z, y, r }
  const P = [], U = [], F = [], I = [], grid = (nu, nv, fn) => { const b = P.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = fn(i, j); P.push(...q.p); U.push(q.d, q.s); F.push(q.flow, q.edge, q.steep); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = b + i * (nv + 1) + j; I.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); } };
  for (const w of track.def.river || []) { const a = Math.floor(w.from * track.N), n = Math.floor((w.to - w.from) * track.N); grid(n, 16, (i, j) => { const k = a + i, s = k * track.ds, l = -track.wallL[k] - 1.6, e = track.wallR[k] + 1.6, d = lerp(l, e, j / 16), end = Math.min(1, i / 6, (n - i) / 9), fl = Math.max(0, -track.slope[k] - 0.1); return { p: [track.x[k] - track.tz[k] * d, track.y[k] + lerp(-0.35, 0.2, end) + fl * 0.5, track.z[k] + track.tx[k] * d], d, s, flow: d - track.flow(s), edge: Math.min(d - l, e - d), steep: clamp(fl * 3, 0, 1) }; }); }
  const falls = (x, y0, y1, z, yaw, w) => { const c = Math.cos(yaw), q = Math.sin(yaw); grid(7, 8, (i, j) => { const f = i / 7, d = (j / 4 - 1) * w * (1 + f * 0.25), o = Math.sqrt(f) * 2.4; return { p: [x + c * d + q * o, lerp(y1, y0, f * f), z - q * d + c * o], d, s: f * (y1 - y0), flow: 99, edge: Math.min(3, w - Math.abs(d) + 0.6), steep: 1 }; }); };
  for (const st of track.def.streams || []) { const Q = st.line; let s = 0; grid(Q.length - 1, 6, (i, j) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, d = (j / 3 - 1) * (st.w + 1.5); if (i && !j) s += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); return { p: [Q[i][0] + nx * d, Q[i][2] + 0.2, Q[i][1] + nz * d], d, s, flow: 99, edge: st.w + 1.5 - Math.abs(d), steep: 0 }; }); if (st.deep) falls(Q[0][0] + 2, Q[0][2] - 0.4, land.heightAt(Q[0][0] + 22, Q[0][1]) + 1, Q[0][1], -Math.PI / 2, st.w * 0.8); }
  for (const d of drops) falls(...d); for (const p of pools) grid(10, 24, (i, j) => { const a = (j / 24) * 6.283, q = (i / 10) * p.r, x = Math.cos(a) * q, z = Math.sin(a) * q; return { p: [p.x + x, p.y, p.z + z], d: x, s: z * 0.6, flow: 99, edge: p.r - q, steep: 0 }; });
  { const w = track.def.river?.[0]; if (w && track.def.id === 'river') for (const sg of [-1, 1]) { const o = track.at(w.from * track.length + 18, {}), d = sg * ((sg > 0 ? o.wallR : o.wallL) + 3.6); falls(o.x - o.tz * d, o.y - 0.4, o.y + 17, o.z + o.tx * d, o.yaw + (sg > 0 ? Math.PI / 2 : -Math.PI / 2), 6); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('k', new THREE.Float32BufferAttribute(F, 3)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { t: time, fc: { value: new THREE.Color(th.fog[0]) }, fr: { value: new THREE.Vector2(th.fog[1], th.fog[2]) } }, vertexShader: 'attribute vec3 k; varying vec3 q; varying vec2 v; varying float z; void main(){ q=k; v=uv; vec4 p=modelViewMatrix*vec4(position,1.); z=-p.z; gl_Position=projectionMatrix*p; }', fragmentShader: `
    varying vec3 q; varying vec2 v; varying float z; uniform float t; uniform vec3 fc; uniform vec2 fr;
    float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    void main(){ float run=mix(9.,20.,q.z), far=exp(-z/150.); float cur=smoothstep(3.3,2.7,abs(q.x));
      float a=n(vec2(v.x*.55+n(vec2(v.x*.3,v.y*.12))*2., (v.y-t*run)*.16)), b=n(vec2(v.x*1.3,(v.y-t*run*1.35)*.22)+7.);
      vec3 deep=vec3(.0,.17,.24), mid=vec3(.01,.36,.40), lit=vec3(.10,.68,.62), foam=vec3(.93,1.,.95), ink=vec3(.02,.06,.12);
      vec3 c=mix(deep,mid,step(.4,a)); c=mix(c,lit,step(.62,a)*.8); float ln=smoothstep(.05,.0,abs(a-.52))*far; c=mix(c,ink,ln*.35);
      c=mix(c,foam,smoothstep(.76,.8,a*.5+b*.5)*(.4+.6*far));
      if(cur>0.){ float f=fract((v.y-t*24.+abs(q.x)*1.5)/9.), ch=smoothstep(0.,.05,f)*smoothstep(.17,.13,f); vec3 cc=mix(vec3(.02,.62,.70),vec3(.16,.88,.78),step(.5,b)); cc=mix(cc,foam,ch); c=mix(c,cc,cur*.92); c=mix(c,ink,smoothstep(.28,.0,abs(abs(q.x)-3.))*.5*far); }
      float e=q.y+(n(vec2(v.y*.7-t*2.,v.x))-.5)*2.4; c=mix(c,foam,smoothstep(1.2,1.,e)); 
      float str=n(vec2(v.x*2.4,(v.y-t*22.)*.1)); c=mix(c,mix(vec3(.25,.78,.84),foam,step(.42,str)),q.z*step(.22,str+.1));
      gl_FragColor=vec4(mix(c,fc,smoothstep(fr.x,fr.y,z)),.93);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const me = new THREE.Mesh(g, m); me.name = 'water'; me.frustumCulled = false; me.renderOrder = 1; return me;
}
