// Building blocks the six city and landscape courses share: plots of land clear of every road, buildings, signs that glow, water, things that move.
import * as THREE from 'three';
import { C, shade, mixc, mat, Mesher } from './geo.js';
import { quad2, clamp, lerp, smooth } from './big.js';
import { rng } from '../../shared/track.js';
export { THREE, C, shade, mixc, mat, Mesher, quad2, clamp, lerp, smooth, rng };

export const I0 = mat(0, 0, 0);
export function courseKit({ M, Gl, track, land, hi, r }) {
  const L = track.length, U = (u) => u * L;
  const at = (s, d, y = 0, T = track) => { const o = T.at(s, {}); return [o.x - o.tz * d, o.y + o.bank * clamp(d, -o.hw, o.hw) + y, o.z + o.tx * d]; };
  const frame = (s, d = 0, y = 0, turn = 0, k = 1, T = track) => mat(...at(s, d, y, T), T.at(s, {}).yaw + turn, k); // +z is the way we ride, +x is the rider's left
  // A spot beside the trail, on the ground, facing it. null where another road, a drop or a building is in the way.
  const taken = []; const claim = (x, z, R) => { for (const q of taken) if (Math.hypot(q[0] - x, q[1] - z) < q[2] + R) return false; taken.push([x, z, R]); return true; };
  const beside = (s, sg, out, room, sink = 0.6, turn = 0) => { const o = track.at(s, {}), D = sg * ((sg > 0 ? o.wallR : o.wallL) + out), x = o.x - o.tz * D, z = o.z + o.tx * D; if (land.clearance(x, z) < room || track.open[o.i] || !claim(x, z, room * 0.8)) return null; return { m: mat(x, land.heightAt(x, z) - sink, z, o.yaw + sg * Math.PI / 2 + turn), x, z, y: land.heightAt(x, z) - sink, road: o.y, o }; };
  // Every free plot on a grid over the whole map, nearest the road first.
  const plots = (step, room, far, jitter = 0.35) => { const xs = [...track.x], zs = [...track.z], a = Math.min(...xs) - far, b = Math.max(...xs) + far, c = Math.min(...zs) - far, d = Math.max(...zs) + far, out = []; for (let x = a; x < b; x += step) for (let z = c; z < d; z += step) { const X = x + (r() - 0.5) * step * jitter, Z = z + (r() - 0.5) * step * jitter, g = land.clearance(X, Z); if (g > room && g < far) { const p = land.probe ? land.probe(X, Z) : null, i = p ? p.i : 0; out.push({ x: X, z: Z, g, y: land.heightAt(X, Z), i, road: track.y[i], yaw: track.yaw[i], u: i / track.N }); } } return out.sort((p, q) => p.g - q.g); };
  const line = (a, b, sag, n, f, w = 0.12, col = C('#1a1024')) => { let p = a; for (let i = 1; i <= n; i++) { const t = i / n, q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, lerp(a[2], b[2], t)]; M.beam(p, q, w, col); if (i < n) f?.(q, i, t); p = q; } };
  // Is this spot off every road? Then a pole can stand there, from the ground up to p.
  const free = (x, z, m = 1.2) => { for (const T of track.ways) for (let i = 0; i < track.N; i++) if ((!T.id || T.has(i * track.ds)) && Math.hypot(T.x[i] - x, T.z[i] - z) < T.hw[i] + m) return false; return true; };
  const pole = (p, up = 0.5, col = C('#1a1024')) => { const g = land.heightAt(p[0], p[2]); if (p[1] > g) M.beam([p[0], g - 1, p[2]], [p[0], p[1] + up, p[2]], 0.36, col); };
  // Can a slack cable run from p to q? Its far end gets a pole, and it has to clear every road it goes over.
  const wire = (p, q, sag = 3) => { if (!free(q[0], q[2])) return false; for (let k = 1; k < 24; k++) { const t = k / 24, x = lerp(p[0], q[0], t), z = lerp(p[2], q[2], t), y = lerp(p[1], q[1], t) - Math.sin(t * Math.PI) * sag * 1.4; for (const T of track.ways) for (let i = 0; i < track.N; i += 2) if ((!T.id || T.has(i * track.ds)) && Math.hypot(T.x[i] - x, T.z[i] - z) < T.hw[i] + 2 && y < T.y[i] + 8 && y > T.y[i] - 3) return false; } pole(q, 1); return true; };
  // Across the road from side to side, hung high enough to ride under, off a pole at each end (none if `out` is negative: something else holds it up).
  const across = (s, h, sag, n, f, out = 4, w, col) => { const o = track.at(s, {}), a = at(s, -o.hw - out, h), b = at(s, o.hw + out, h); if (track.open[o.i]) return; if (out > 0) { if (!free(a[0], a[2]) || !free(b[0], b[2])) return; pole(a); pole(b); } line(a, b, sag, n, (q, i, t) => f?.(q, i, o.yaw, t), w, col); };
  const inU = (u, [a, b]) => (a <= b ? u >= a && u <= b : u >= a || u <= b);
  return { L, U, at, frame, beside, plots, line, across, claim, inU, free, pole, wire };
}

// Lots of one shape that move. place(o, i, t, world) sets the position, turn and size of each; return false to hide it.
export function movers(name, F, n, place, { lit = false, cast = false, tint = null, dispose } = {}) {
  const g = F.build(null)[0].geometry, m = new THREE.InstancedMesh(g, lit ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true }), n), o = new THREE.Object3D(); o.rotation.order = 'YXZ'; m.name = name; m.frustumCulled = false; m.castShadow = cast;
  if (tint) for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(tint(i)));
  const put = (t, w) => { for (let i = 0; i < n; i++) { o.scale.set(1, 1, 1); o.rotation.set(0, 0, 0); if (place(o, i, t, w) === false) o.scale.setScalar(0.0001); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; }; put(0, null);
  return { object: m, update(t, cam, w) { put(t, w); } };
}
export const shape = (f) => { const F = new Mesher(Infinity); f(F, I0); return F; };

// Flat water with drawn ripples. level(t, world) moves it up and down. glint: how much of the sky's colour lies on it.
export function water({ x = 0, z = 0, w = 3000, y = 0, colors, foam = '#ffffff', fog, level = null, scale = 0.05, sun = [0.4, 0.3, 0.8], sunColor = '#ffe6a8' }) {
  const c = colors.map((q) => ({ value: new THREE.Color(q) })), u = { t: { value: 0 }, c0: c[0], c1: c[1], c2: c[2], fm: { value: new THREE.Color(foam) }, fc: { value: new THREE.Color(fog[0]) }, fr: { value: new THREE.Vector2(fog[1], fog[2]) }, sc: { value: scale }, sd: { value: new THREE.Vector3(...sun).normalize() }, su: { value: new THREE.Color(sunColor) } };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 w; varying float d; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; vec4 p=viewMatrix*vec4(w,1.); d=-p.z; gl_Position=projectionMatrix*p; }',
    fragmentShader: `varying vec3 w; varying float d; uniform float t, sc; uniform vec3 c0, c1, c2, fm, fc, sd, su; uniform vec2 fr; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    void main(){ vec2 p=w.xz*sc; float a=n(p+vec2(t*.13,t*.07))*.6+n(p*2.3-vec2(t*.2,t*.05))*.4, near=exp(-d/260.); vec3 k=mix(c0,c1,smoothstep(.42,.44,a+.12*(1.-near))); k=mix(k,c2,smoothstep(.6,.62,a)*near); float line=smoothstep(.03,.0,abs(fract(a*5.)-.5)-.02)*near; k=mix(k,c0*.55,line*.45);
    vec3 v=normalize(w-cameraPosition), r=reflect(v,normalize(vec3((a-.5)*.5,1.,(n(p*1.7+9.)-.5)*.5))); float g=pow(max(0.,dot(r,sd)),60.); k=mix(k,su,smoothstep(.25,.5,g)*.9); k=mix(k,fm,smoothstep(.8,.82,n(p*6.+vec2(t*.4,0.)))*near*.5);
    gl_FragColor=vec4(mix(k,fc,smoothstep(fr.x,fr.y,d)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
  const g = new THREE.PlaneGeometry(w, w); g.rotateX(-Math.PI / 2); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.name = 'water'; o.frustumCulled = false; return { object: o, update(t, cam, W) { u.t.value = t; if (level) o.position.y = level(t, W); } };
}
// Glowing tube drawn along a line of [x, y] points standing on frame m: neon.
export const neon = (Gl, m, pts, col, w = 0.28, z = 0) => { for (let i = 0; i < pts.length - 1; i++) { const a = Gl.v(m, pts[i][0], pts[i][1], z), b = Gl.v(m, pts[i + 1][0], pts[i + 1][1], z), k = (w * 0.4) / (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1), d = [0, 1, 2].map((q) => (b[q] - a[q]) * k); Gl.beam([a[0] - d[0], a[1] - d[1], a[2] - d[2]], [b[0] + d[0], b[1] + d[1], b[2] + d[2]], w, col); } }; // each run laps a little over the next, so corners close
export const arc = (x, y, R, a0, a1, n = 10, sy = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x + Math.cos(a) * R, y + Math.sin(a) * R * sy]; });
// A strip of road that lights up: from metre a to metre b, w wide, set each frame.
export function roadStrip(track, { n = 24, vert = 'v=uv;', frag, uniforms = {}, side = 0.9, order = 3, blend = THREE.AdditiveBlending }) {
  const P = new Float32Array((n + 1) * 2 * 3), UV = [], I = []; for (let i = 0; i <= n; i++) { UV.push(0, i / n, 1, i / n); if (i < n) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(), A = new THREE.BufferAttribute(P, 3); g.setAttribute('position', A); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  const u = { t: { value: 0 }, ...uniforms }, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: blend, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: u, vertexShader: `varying vec2 v; void main(){ ${vert} gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `varying vec2 v; uniform float t; ${frag}` }), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.visible = false; const q = {};
  return { object: o, u, set(a, b, y = 0.1) { for (let i = 0; i <= n; i++) { track.at(a + ((b - a) * i) / n, q); for (const e of [0, 1]) { const d = (e ? 1 : -1) * q.hw * side, k = (i * 2 + e) * 3; P[k] = q.x - q.tz * d; P[k + 1] = q.y + q.bank * d + y; P[k + 2] = q.z + q.tx * d; } } A.needsUpdate = true; o.visible = true; }, hide() { o.visible = false; } };
}
