// Cloaks, tails, shawls and serapes: real cloth. A small net of points does the physics (air pushing on the face of the cloth, weight, collisions);
// a finer sheet is laid smoothly through it, with pleats that travel when it snaps. Two layers per rider, each moving on its own.
import { rowOf } from '../shared/builds.js';
import * as THREE from '/vendor/three/build/three.module.js'; // by its full name, so workers can load it too
import { hit, setVolumes } from './sculpt.js';
import { coatVolumes, castOf } from './people.js';
import { clothTexture } from './peoplePaint.js';
import { palette } from './motifs.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const NU = 8, NV = 9, FU = 3, FV = 3, RU = (NU - 1) * FU + 1, RV = (NV - 1) * FV + 1; // net, and the sheet drawn through it
// at: y it hangs from on the coat, arc: how far round it reaches (radians each side of the spine), len, flare: hem width against top, hem, pleats, amp: how deep, split: open up the back, heavy: weight
const G = {
  capote: { at: 2.17, arc: 1.25, len: 1.5, flare: 2.3, hem: 'scallop', pleats: 7, amp: 0.035, heavy: 1.15 }, cape: { at: 2.18, arc: 1.15, len: 1.62, flare: 1.9, hem: 'straight', pleats: 9, amp: 0.036, heavy: 1 }, shroud: { at: 2.18, arc: 1.2, len: 1.75, flare: 1.9, hem: 'tatter', pleats: 8, amp: 0.04, heavy: 0.8 },
  shawl: { at: 2.16, arc: 1.35, len: 1.25, flare: 1.9, hem: 'fringe', pleats: 8, amp: 0.03, heavy: 0.95 }, pelisse: { at: 2.17, arc: 1.2, len: 1.35, flare: 1.8, hem: 'fur', pleats: 7, amp: 0.03, heavy: 1.2 }, muleta: { at: 2.12, arc: 1.15, len: 1.3, flare: 1.9, hem: 'tatter', pleats: 7, amp: 0.034, heavy: 1 },
  tails: { at: 1.74, arc: 1.5, len: 1.25, flare: 1.55, hem: 'straight', pleats: 8, amp: 0.03, split: 1, heavy: 1.05 }, serape: { at: 1.76, arc: 1.45, len: 1.2, flare: 1.7, hem: 'fringe', pleats: 7, amp: 0.028, heavy: 1.15 }, rags: { at: 1.76, arc: 1.45, len: 1.35, flare: 1.8, hem: 'tatter', pleats: 8, amp: 0.036, heavy: 0.85 }, spikes: { at: 1.76, arc: 1.45, len: 1.2, flare: 1.7, hem: 'spikes', pleats: 7, amp: 0.03, heavy: 1 },
  under: { at: 1.68, arc: 1.3, len: 1.3, flare: 1.6, hem: 'tatter', pleats: 9, amp: 0.03, heavy: 0.8, kind: 'under' }, skirt: { at: 1.66, arc: 1.35, len: 1.1, flare: 1.7, hem: 'fringe', pleats: 9, amp: 0.028, heavy: 0.9, kind: 'under' },
};
export const WORN = [['capote', 'under'], ['cape', 'under'], ['tails', 'under'], ['rags', 'skirt'], ['serape', 'under'], ['shroud', 'under'], ['shawl', 'skirt'], ['spikes', 'under'], ['muleta', 'skirt'], ['serape', 'under'], ['serape', 'under'], ['shroud', 'skirt'], ['rags', 'under'], ['pelisse', 'skirt'], ['shroud', 'skirt'], ['tails', 'under']];
const LINING = ['#ffc531', '#8a1024', '#123c36', '#d8c39a', '#ff3f8e', '#17151d', '#fff0dc', '#2a2f1a', '#ffd23a', '#fff6ea', '#7a1c1c', '#7d0f2a', '#33240f', '#e8483a', '#2b2550', '#1a0e14'];
// smoothing weights through the net, worked out once: which four points, and how much of each
const W = (n, f) => { const N = (n - 1) * f + 1, ix = new Uint8Array(N * 4), w = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const s = Math.min(n - 2, Math.floor(i / f)), t = i / f - s, t2 = t * t, t3 = t2 * t; [-t3 + 2 * t2 - t, 3 * t3 - 5 * t2 + 2, -3 * t3 + 4 * t2 + t, t3 - t2].forEach((v, k) => { ix[i * 4 + k] = clamp(s + k - 1, 0, n - 1); w[i * 4 + k] = v / 2; }); } return [ix, w]; };
const [UI, UW] = W(NU, FU), [VI, VW] = W(NV, FV), mid = new Float32Array(RV * NU * 3), tmp = new Float32Array(RU * RV * 3);

class Sheet {
  constructor(look, name) {
    const o = (this.o = G[name]), n = NU * NV, N = RU * RV; this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.t = Math.random() * 9; this.fresh = true; this.low = o.at < 1.9; const K = castOf(look);
    setVolumes(coatVolumes(K)); this.pins = Array.from({ length: NU }, (_, k) => { const a = ((k / (NU - 1)) * 2 - 1) * o.arc, p = hit([0, o.at, -0.06], [Math.sin(a), 0, -Math.cos(a)]), s = o.kind ? 0.965 : 1.03; return [p[0] * s, o.at - (this.low ? 0 : Math.abs(a) * 0.03), -0.06 + (p[2] + 0.06) * s]; }); this.pin = new Float32Array(NU * 3); // where it is sewn on, in the rest pose
    this.top = new Float32Array(NU - 1); let wide = 0; for (let k = 0; k < NU - 1; k++) { const a = this.pins[k], b = this.pins[k + 1]; wide += this.top[k] = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); } this.step1 = o.len / (NV - 1); this.across = wide / (NU - 1);
    const g = (this.g = new THREE.BufferGeometry()), uv = new Float32Array(N * 2), pl = new Float32Array(N), ix = []; for (let j = 0; j < RV; j++) for (let i = 0; i < RU; i++) { const k = i + j * RU; uv[k * 2] = 1 - i / (RU - 1); uv[k * 2 + 1] = 1 - j / (RV - 1); pl[k] = (i / (RU - 1)) * o.pleats; if (i < RU - 1 && j < RV - 1 && !(o.split && j > 5 && i === (RU - 1) / 2)) ix.push(k, k + 1, k + RU, k + 1, k + RU + 1, k + RU); }
    const A = (nm, a, s) => { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(nm, b); return b; }; this.pos = A('position', new Float32Array(N * 3), 3); this.nor = A('normal', new Float32Array(N * 3), 3); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('pleat', new THREE.BufferAttribute(pl, 1)); g.setIndex(ix);
    const q = palette(look), mat = (this.mat = new THREE.MeshStandardMaterial({ map: clothTexture(look, o.kind || 'main', o.hem), roughness: 0.95, side: THREE.DoubleSide, transparent: true, forceSinglePass: true })), lin = new THREE.Color(o.kind ? q.d : rowOf(look, 'lining', LINING)), rim = new THREE.Color(q.p);
    mat.onBeforeCompile = (sh) => { sh.uniforms.lin = { value: lin }; sh.uniforms.rim = { value: rim };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float pleat; varying float vPl; varying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPl = pleat; vC = uv;');
      sh.fragmentShader = `#undef OPAQUE\n${sh.fragmentShader}`.replace('#include <common>', '#include <common>\nvarying float vPl; varying vec2 vC; uniform vec3 lin, rim;').replace('#include <map_fragment>', `vec4 art = texture2D(map, vC); if (art.a < 0.5) discard; diffuseColor.rgb = art.rgb;
        if (gl_FrontFacing == false) { float s = step(0.5, fract(vC.x * 11.0)); diffuseColor.rgb = lin * mix(0.75, 1.0, s) * (0.65 + 0.35 * vC.y); if (vC.y < 0.16) diffuseColor.rgb = rim; }
        float d = abs(fract(vPl + 0.5) - 0.5), e = max(fwidth(vPl), 0.0005), h = 1.0 - vC.y, id = floor(vPl + 0.5); // brush lines down the bottoms of the folds, each a different length and weight
        float on = smoothstep(0.02, 0.12, h) * (1.0 - smoothstep(0.62, 0.97, h + 0.3 * sin(id * 2.7))) , wd = (0.035 + 0.03 * sin(h * 9.0 + id * 1.9)) * on; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.006, 0.014), (1.0 - smoothstep(wd, wd + e, d)) * step(0.004, wd) * 0.92);
        float half1 = abs(fract(vPl) - 0.5); diffuseColor.rgb *= mix(0.62, 1.12, smoothstep(0.5, 0.18, half1)); // the fold's shaded side, flat
        float ht = step(0.5, fract((vC.x * 1.0 + vC.y * 1.25) * 58.0)); diffuseColor.rgb *= 1.0 - 0.35 * ht * smoothstep(0.36, 0.44, half1) * smoothstep(0.05, 0.3, h);`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float nv = abs(dot(normal, normalize(vViewPosition))), px = nv / max(fwidth(nv), 0.0004); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.004, 0.01), (1.0 - smoothstep(1.0, 2.2, px)) * smoothstep(0.4, 0.25, nv)); }'); };
    mat.customProgramCacheKey = () => 'cloth'; this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
  }
  // body = [ax, ay, az, bx, by, bz, radius] * 3: the coat, the animal's back, the skirt over the saddle. air = wind past us in the horse's own space
  step(dt, body, sp, turn, vy, bounce, far = false) { // far: too small on screen to tell, so a fraction of the work
    const p = this.p, q = this.q, o = this.o, pin = this.pin, n = NU * NV; let jump = this.fresh; for (let k = 0; k < NU * 3 && !jump; k += 7) if (Math.abs(pin[k] - p[k]) > 1.5) jump = true; this.fresh = false; this.t += dt; const t = this.t, S = this.step1;
    if (jump) for (let r = 0; r < NV; r++) for (let k = 0; k < NU; k++) { const i = (r * NU + k) * 3; p[i] = q[i] = pin[k * 3] * (1 + (r / NV) * (o.flare - 1) * 0.5); p[i + 1] = q[i + 1] = pin[k * 3 + 1] - r * S * 0.75; p[i + 2] = q[i + 2] = pin[k * 3 + 2] - r * S * 0.55; }
    const sub = far ? 1 : clamp(Math.ceil(dt / 0.011), 1, 3), tight = far ? 2 : 4, h = Math.min(dt, 0.045) / sub, h2 = h * h, wz = -Math.min(sp, 56) * 0.42, fast = clamp(sp / 34, 0, 1.4), lift = 0.1 + clamp(-vy - 3, 0, 8) * 0.1; // never blown up over the hat, unless they're dropping
    for (let s = 0; s < sub; s++) {
      for (let r = 1; r < NV; r++) for (let k = 0; k < NU; k++) { // air presses on the face of the cloth, so it fills, lifts and snaps rather than just trailing
        const i = (r * NU + k) * 3, u = k > 0 ? i - 3 : i, v = k < NU - 1 ? i + 3 : i, a = i - NU * 3, b = r < NV - 1 ? i + NU * 3 : i, ux = p[v] - p[u], uy = p[v + 1] - p[u + 1], uz = p[v + 2] - p[u + 2], vx = p[b] - p[a], vyy = p[b + 1] - p[a + 1], vz = p[b + 2] - p[a + 2]; let nx = uy * vz - uz * vyy, ny = uz * vx - ux * vz, nz = ux * vyy - uy * vx; const L = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= L; ny /= L; nz /= L;
        const f = r / (NV - 1), wave = Math.sin(t * 11.5 - r * 0.85 + k * 0.35) + 0.6 * Math.sin(t * 7.3 - r * 0.5 - k * 0.8), Vx = (p[i] - q[i]) / h, Vy = (p[i + 1] - q[i + 1]) / h, Vz = (p[i + 2] - q[i + 2]) / h;
        const ax = turn * sp * 0.16 * f + Math.sin(t * 2.1 + r * 0.4) * 0.25 - Vx, ay = -vy * 0.8 + wave * sp * 0.055 * f + fast * 1.2 - Vy, az = wz - Vz, m = (nx * ax + ny * ay + nz * az) * 2.6 / o.heavy, D = 0.55;
        const X = nx * m + ax * D + (k - (NU - 1) / 2) * fast * 1.3, Y = ny * m + ay * D - 12.5, Z = nz * m + az * D; for (let d = 0; d < 3; d++) { const w = p[i + d] - q[i + d]; q[i + d] = p[i + d]; p[i + d] += clamp(w * 0.985, -0.14, 0.14) + clamp(d === 0 ? X : d === 1 ? Y : Z, -90, 90) * h2; } }
      for (let it = 0; it < tight; it++) { p.set(pin); for (let r = 1; r < NV; r++) { const w = lerp(1, o.flare, r / (NV - 1)); for (let k = 0; k < NU; k++) { const i = r * NU + k; this.link(i - NU, i, S, r === 1); if (k && !(o.split && r > 1 && k === NU / 2)) this.link(i - 1, i, lerp(this.top[k - 1], this.across, r / 4 > 1 ? 1 : r / 4) * w, false); } }
        for (let i = NU; i < n; i++) { const j = i * 3; if (p[j + 1] < 0.07) p[j + 1] = 0.07; { const top = pin[(i % NU) * 3 + 1] + lift; if (p[j + 1] > top) { p[j + 1] = top + (p[j + 1] - top) * 0.45; q[j + 1] = Math.max(q[j + 1], p[j + 1]); } } for (let c = 0; c < body.length; c += 7) { const ax = body[c], ay = body[c + 1], az = body[c + 2], bx = body[c + 3] - ax, by = body[c + 4] - ay, bz = body[c + 5] - az, R = body[c + 6]; let u = ((p[j] - ax) * bx + (p[j + 1] - ay) * by + (p[j + 2] - az) * bz) / (bx * bx + by * by + bz * bz + 1e-6); u = u < 0 ? 0 : u > 1 ? 1 : u; const dx = p[j] - ax - bx * u, dy = p[j + 1] - ay - by * u, dz = p[j + 2] - az - bz * u, L = Math.sqrt(dx * dx + dy * dy + dz * dz); if (L < R && L > 1e-4) { const m = R / L; p[j] = ax + bx * u + dx * m; p[j + 1] = ay + by * u + dy * m; p[j + 2] = az + bz * u + dz * m; } } } }
    }
    this.lay(t, fast);
  }
  link(a, b, len, pinned) { const p = this.p; a *= 3; b *= 3; const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], L = Math.sqrt(x * x + y * y + z * z) || 1e-4, m = ((L - len) / L) * (pinned ? 1 : 0.5); if (!pinned) { p[a] += x * m; p[a + 1] += y * m; p[a + 2] += z * m; } p[b] -= x * m; p[b + 1] -= y * m; p[b + 2] -= z * m; }
  // the fine sheet: smooth through the net, then push the pleats in and out along the normal
  lay(t, fast) {
    const p = this.p, o = this.o, P = this.pos.array, N = this.nor.array; for (let j = 0; j < RV; j++) for (let k = 0; k < NU; k++) for (let d = 0; d < 3; d++) { let v = 0; for (let e = 0; e < 4; e++) v += p[(VI[j * 4 + e] * NU + k) * 3 + d] * VW[j * 4 + e]; mid[(j * NU + k) * 3 + d] = v; }
    for (let j = 0; j < RV; j++) for (let i = 0; i < RU; i++) for (let d = 0; d < 3; d++) { let v = 0; for (let e = 0; e < 4; e++) v += mid[(j * NU + UI[i * 4 + e]) * 3 + d] * UW[i * 4 + e]; tmp[(j * RU + i) * 3 + d] = v; }
    norm(tmp, N); for (let j = 0; j < RV; j++) { const f = j / (RV - 1), am = o.amp * (0.25 + 1.0 * f) * (1 - 0.25 * fast), rip = Math.sin(t * 15 - j * 0.55) * 0.018 * fast * f; for (let i = 0; i < RU; i++) { const k = (j * RU + i) * 3, u = i / (RU - 1), a = -Math.cos(u * o.pleats * 6.2832) * am + rip * Math.sin(u * 9 + t * 5); P[k] = tmp[k] + N[k] * a; P[k + 1] = tmp[k + 1] + N[k + 1] * a; P[k + 2] = tmp[k + 2] + N[k + 2] * a; } }
    norm(P, N); this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}
function norm(P, N) { for (let j = 0; j < RV; j++) for (let i = 0; i < RU; i++) { const k = (j * RU + i) * 3, a = (j * RU + (i ? i - 1 : 0)) * 3, b = (j * RU + (i < RU - 1 ? i + 1 : i)) * 3, c = ((j ? j - 1 : 0) * RU + i) * 3, d = ((j < RV - 1 ? j + 1 : j) * RU + i) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2]; const x = uz * vy - uy * vz, y = ux * vz - uz * vx, z = uy * vx - ux * vy, L = Math.sqrt(x * x + y * y + z * z) || 1; N[k] = -x / L; N[k + 1] = -y / L; N[k + 2] = -z / L; } }

export class Cloak {
  constructor(look) { this.sheets = rowOf(look, 'worn', WORN).map((n) => new Sheet(look, n)); this.group = new THREE.Group(); for (const s of this.sheets) this.group.add(s.mesh); this.body = new Float32Array(21); this.bulk = castOf(look).bulk; }
  set fresh(v) { for (const s of this.sheets) s.fresh = v; }
  look(opacity, depth) { for (const s of this.sheets) { s.mat.opacity = opacity; s.mat.depthWrite = depth; s.mat.transparent = opacity < 0.999; } }
  dispose() { for (const s of this.sheets) { s.g.dispose(); s.mat.dispose(); } }
}
