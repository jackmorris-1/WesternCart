// Is the way clear? Builds every trail's scenery and lists each piece that reaches into the space riders use: the riding width plus a metre (or up to the rail),
// from the road up to 7 m, and 12 m over jumps, on the main trail and every second route.
//   node test/clear.js [trails] [--float] [--low] [--all]
// --float also lists pieces that touch neither the ground nor anything standing on it. --all prints every place, not just the worst.
// Runs in Node with a stand-in canvas. Exits 1 if anything is in the way.
import { registerHooks } from 'node:module';
const three = import.meta.resolve('three').replace(/build\/.*$/, ''); registerHooks({ resolve: (id, ctx, next) => next(id.startsWith('/vendor/three/') ? three + id.slice(14) : id, ctx) });
const args = process.argv.slice(2), flag = (k) => args.includes(k), ids = args.filter((a) => !a.startsWith('--')).flatMap((a) => a.split(',')), only = ids.length ? ids : null;
const blank = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : k === 'width' ? 10 : blank()), set: () => true, apply: () => blank() });
class Canvas { constructor() { this.width = this.height = 1; } getContext() { const c = this; return new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'canvas' ? c : k === 'createImageData' || k === 'getImageData' ? (a, b, w, h) => { const W = w ?? a, H = h ?? b; return { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) }; } : k === 'measureText' ? (s) => ({ width: String(s).length * 10, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 2 }) : () => blank()), set: (t, k, v) => { t[k] = v; return true; } }); } addEventListener() {} }
globalThis.document = { createElement: () => new Canvas(), createElementNS: () => new Canvas(), fonts: { add() {}, load: async () => [], ready: Promise.resolve() } };
globalThis.FontFace = class { async load() { return this; } }; globalThis.Path2D = class { constructor() { return blank(); } }; globalThis.OffscreenCanvas = Canvas; globalThis.requestAnimationFrame = () => 0; globalThis.DOMMatrix = globalThis.DOMPoint = class { constructor() { return blank(); } };

const R = new URL('../public/js/', import.meta.url).href, THREE = await import('three');
const { Track } = await import(R + 'shared/track.js'), { TRACKS } = await import(R + 'shared/tracks.js'), { Mesher } = await import(R + 'render/env/geo.js'), { buildEnvironment } = await import(R + 'render/environment.js');

const SIDE = 1, HIGH = 7, JUMP = 12, LOW = 0.4, KERB = 1, SLIP = 0.12; // SLIP: a rail may lean this far in on a bend. LOW: paint, planks and pebbles under this are the road. KERB: the same for the metre beside it, where the painted stones lie.
// Part of the ride: ramps, logs to jump, and the dangers that are built with the scenery (Scrap Heaven's crusher and magnet).
const BELONGS = /\b(ramps|hurdles|doors)\b|\[(jaws|magnet)\]/, SKIN = /^(road|pads|pools|water|halos|crossing|sky|moons|birds|sinks|beam|strip|crowd)/;

// The space over every road, as a quick question about a point.
function space(track) {
  const CELL = 6, G = new Map(), Q = [];
  for (const W of track.ways) for (let i = 0; i < track.N; i++) {
    const s = i * track.ds; if (W.id && !W.has(s)) continue;
    let top = HIGH; const y = W.y[i]; for (const r of track.ramps) if ((r.way | 0) === W.id) { const q = track.delta(r.s, s); if (q > 0 && q < 60) top = Math.max(top, Math.min(JUMP, HIGH + (60 - q) / 5)); }
    for (const g of W.gaps) { const q = track.delta(g.s0, s); const over = q - track.delta(g.s0, g.s1); if (q > -4 && over < 25) top = Math.max(top, Math.min(JUMP, HIGH + (25 - over) / 5)); }
    const o = { W, s, x: W.x[i], z: W.z[i], y, tx: W.tx[i], tz: W.tz[i], hw: W.hw[i], L: Math.min(W.hw[i] + SIDE, W.wallL[i]) - SLIP, R: Math.min(W.hw[i] + SIDE, W.wallR[i]) - SLIP, slope: W.slope[i], bank: W.bank[i], half: (W.rate ? W.rate[i] : 1) * track.ds * 0.6, top }; Q.push(o);
    const e = o.hw + SIDE; for (let a = Math.floor((o.x - e) / CELL); a <= Math.floor((o.x + e) / CELL); a++) for (let b = Math.floor((o.z - e) / CELL); b <= Math.floor((o.z + e) / CELL); b++) { const k = a * 65536 + b; let l = G.get(k); if (!l) G.set(k, l = []); l.push(o); }
  }
  // Rough distance to the nearest road, so far-off things are passed over at once.
  const S = 8, x0 = Math.min(...Q.map((q) => q.x)) - 60, z0 = Math.min(...Q.map((q) => q.z)) - 60, nx = Math.ceil((Math.max(...Q.map((q) => q.x)) + 60 - x0) / S), nz = Math.ceil((Math.max(...Q.map((q) => q.z)) + 60 - z0) / S), D = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let d = 1e9; const x = x0 + (i + 0.5) * S, z = z0 + (j + 0.5) * S; for (const q of Q) d = Math.min(d, Math.hypot(q.x - x, q.z - z) - q.hw - SIDE); D[j * nx + i] = d - S * 0.72; }
  const away = (x, z) => { const i = Math.floor((x - x0) / S), j = Math.floor((z - z0) / S); if (i >= 0 && j >= 0 && i < nx && j < nz) return D[j * nx + i]; return Math.max(x0 - x, x - x0 - nx * S, z0 - z, z - z0 - nz * S, 0) + 40; };
  const hit = (x, y, z) => { const l = G.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)); if (!l) return null; for (const o of l) { const dx = x - o.x, dz = z - o.z; const along = dx * o.tx + dz * o.tz; if (Math.abs(along) > o.half) continue; const d = dz * o.tx - dx * o.tz, a = Math.abs(d); if (a > (d > 0 ? o.R : o.L)) continue; const h = y - o.y - o.bank * d - o.slope * along; if (h > (a > o.hw - 0.2 ? KERB : LOW) && h < o.top) return { o, d, h }; } return null; };
  // Does this triangle reach in? Split it until it is certain.
  const tri = (ax, ay, az, bx, by, bz, cx, cy, cz, deep = 0) => { const x = (ax + bx + cx) / 3, y = (ay + by + cy) / 3, z = (az + bz + cz) / 3, r = Math.sqrt(Math.max((ax - x) ** 2 + (az - z) ** 2, (bx - x) ** 2 + (bz - z) ** 2, (cx - x) ** 2 + (cz - z) ** 2)); if (away(x, z) > r) return null; const h = hit(x, y, z); if (h) return h; const e = Math.max(r, Math.abs(ay - y), Math.abs(by - y), Math.abs(cy - y)); if (e < 0.22 || deep > 11) return hit(ax, ay, az) || hit(bx, by, bz) || hit(cx, cy, cz);
    // split the longest edge
    const ab = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2, bc = (bx - cx) ** 2 + (by - cy) ** 2 + (bz - cz) ** 2, ca = (cx - ax) ** 2 + (cy - ay) ** 2 + (cz - az) ** 2; if (bc >= ab && bc >= ca) return tri(bx, by, bz, cx, cy, cz, ax, ay, az, deep + 0.3) ; if (ca > ab) return tri(cx, cy, cz, ax, ay, az, bx, by, bz, deep + 0.3);
    const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2; return tri(ax, ay, az, mx, my, mz, cx, cy, cz, deep + 0.5) || tri(mx, my, mz, bx, by, bz, cx, cy, cz, deep + 0.5); };
  return { tri, away };
}

// Who drew it: the names of the functions that asked for the triangle, read off the call stack.
const seen = new Map(), parse = (l) => { let m = seen.get(l); if (m === undefined) seen.set(l, m = l.match(/at (?:(?:Object|Mesher|Module)\.)?(\S+)? ?\(?.*\/(?:env|render)\/(\w+)\.js:(\d+):(\d+)/)); return m; }; // the same few lines come up a million times
const who = () => { const f = (new Error().stack.split('\n').slice(3)).map(parse).filter((m) => m && !['geo', 'sculpt'].includes(m[2])); return f.slice(0, 4).map((m) => `${/^file|^async/.test(m[1] || 'file') ? '' : m[1].replace(/^.*\./, '') + ' '}${m[2]}:${m[3]}:${m[4]}`).join(' < '); };
let watch = null; const raw = Mesher.prototype.raw, F = Math.fround, key = (x, y, z) => Math.round(F(x) * 16) * 73856093 ^ Math.round(F(y) * 16) * 19349663 ^ Math.round(F(z) * 16) * 83492791;
Mesher.prototype.raw = function (ax, ay, az, bx, by, bz, cx, cy, cz, col, up) { if (watch) watch(up, ax, ay, az, bx, by, bz, cx, cy, cz); return raw.call(this, ax, ay, az, bx, by, bz, cx, cy, cz, col, up); };
Error.stackTraceLimit = 16;

// Pieces with nothing under them: fill small cubes, join neighbours, and see which clumps never reach the ground or something that does.
const GROUND = /^(terrain|road|pads|crossing|far|giant)/, HOLDS = /^(beasts|legs|giants|far|road|cows|heads)/, FLIES = /\[(birds|blimps|balloon|magnet|wildhorses|saucer|sharks|cable|heads|legs|motes|env|unnamed)/; // things others may stand on, and things that fly
function floating(track, list, names) {
  const V = 0.6, id = new Map(), par = [], find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, info = [];
  const K = (i, j, k) => (i + 8192) * 16384 * 4096 + (k + 8192) * 4096 + (j + 2048), H = track.heightAt;
  const put = (x, y, z, n, held) => { const i = Math.floor(x / V), j = Math.floor(y / V), k = Math.floor(z / V), q = K(i, j, k); let v = id.get(q); if (v === undefined) { v = par.length; par.push(v); info.push({ x, y, z, n, g: false }); id.set(q, v); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const w = id.get(K(i + a, j + b, k + c)); if (w !== undefined) par[find(w)] = find(v); } if (held || y < H(x, z) + 0.7) info[v].g = true; } };
  const tri = (a, b, c, n, g, d = 0) => { const e = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2, x = e(a, b), y = e(b, c), z = e(c, a), m = Math.max(x, y, z); if (m < 0.36 || d > 16) { put(...a, n, g); put(...b, n, g); put(...c, n, g); return; } if (x < m) return y === m ? tri(b, c, a, n, g, d) : tri(c, a, b, n, g, d); const M = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; tri(a, M, c, n, g, d + 1); tri(M, b, c, n, g, d + 1); };
  for (const [p, n] of list) for (let i = 0; i < p.length; i += 9) { const far = track.away(p[i], p[i + 2]); if (far < 60) tri([p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]], names.get(key(p[i], p[i + 1], p[i + 2])) || n, far > 40 || HOLDS.test(n)); } // past 40 m nobody can tell, so call it held
  const C = new Map(); info.forEach((q, i) => { const c = find(i), o = C.get(c) || { n: 0, g: false, lo: 1e9, at: q }; o.n++; o.g ||= q.g; if (q.y < o.lo) { o.lo = q.y; o.at = q; } C.set(c, o); });
  return [...C.values()].filter((c) => !c.g && c.lo - H(c.at.x, c.at.z) > 0.7);
}

let bad = 0; const FLOAT = flag('--float'), quality = flag('--low') ? 'low' : 'high';
for (const def of TRACKS) {
  if (only && !only.includes(def.id)) continue; const t0 = performance.now(), track = new Track(def), S = space(track), src = new Map(), found = new Map(), done = new Set();
  watch = (up, ...v) => { const h = S.tri(...v); if (h || (FLOAT && S.away(v[0], v[2]) < 60)) src.set(key(v[0], v[1], v[2]), (up === true ? 'soft ' : '') + who()); };
  let env; try { env = buildEnvironment(track, { quality }); } catch (e) { console.log(def.id, 'did not build:', e.stack.split('\n').slice(0, 5).join('\n')); bad++; continue; } finally { watch = null; }
  const add = (h, name) => { const place = Math.round(h.o.s / 12), k = `${h.o.W.id}|${place}|${name}`; let f = found.get(k); if (!f) found.set(k, f = { way: h.o.W.id, s: h.o.s, name, n: 0, in: -9, lo: 99, hi: 0, side: 0 }); f.n++; f.in = Math.max(f.in, h.o.hw - Math.abs(h.d)); f.lo = Math.min(f.lo, h.h); f.hi = Math.max(f.hi, h.h); f.side = h.d; };
  const v = new THREE.Vector3(), P = new Float32Array(9), solids = [], cam = new THREE.PerspectiveCamera(); cam.position.set(track.x[0], track.y[0] + 5, track.z[0]);
  const moving = (o) => o.isInstancedMesh || o.matrixAutoUpdate && !/^(terrain|road)|:/.test(o.name);
  // Grass may lean over the kerb.
  const scan = (first) => env.group.traverse((o) => {
    if (first && FLOAT && o.isMesh && GROUND.test(o.name) && !/^terrain/.test(o.name)) { o.updateWorldMatrix(true, false); const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld); solids.push([g.attributes.position.array, 'giants']); }
    if (!o.isMesh || (first ? 0 : !moving(o)) || SKIN.test(o.name) || o.material.transparent) return; for (let p = o; p; p = p.parent) if (p.visible === false || SKIN.test(p.name)) return; o.updateWorldMatrix(true, false);
    const g = o.geometry, a = g.attributes.position, ix = g.index, n = ix ? ix.count : a.count, c = o.isInstancedMesh ? o.count : 1, m = new THREE.Matrix4(), full = first && flag('--float') && !/^(terrain|giants|far)/.test(o.name) ? [] : null;
    if (!a || a.isInterleavedBufferAttribute) return; if (!g.boundingSphere) g.computeBoundingSphere(); const bs = new THREE.Sphere();
    for (let k = 0; k < c; k++) { m.copy(o.matrixWorld); if (o.isInstancedMesh) { const im = new THREE.Matrix4(); o.getMatrixAt(k, im); m.multiply(im); } bs.copy(g.boundingSphere).applyMatrix4(m); if (S.away(bs.center.x, bs.center.z) > bs.radius && !full) continue;
      for (let i = 0; i + 2 < n; i += 3) { for (let e = 0; e < 3; e++) { v.fromBufferAttribute(a, ix ? ix.getX(i + e) : i + e).applyMatrix4(m); P[e * 3] = v.x; P[e * 3 + 1] = v.y; P[e * 3 + 2] = v.z; } if (full) for (let e = 0; e < 9; e++) full.push(P[e]); const h = S.tri(...P); if (!h) continue; const s = src.get(key(P[0], P[1], P[2])), name = s ? s : `[${o.name || 'unnamed'}]`; if (BELONGS.test(name) || (/^(soft |\[fine)/.test(name) && Math.abs(h.d) > h.o.hw - 0.3 && h.h < 2.4)) continue; add(h, name); } }
    if (full?.length) solids.push([full, o.name]);
  });
  env.update(0.1, 0.016, cam, null); scan(true); for (const t of [1.7, 6.3, 14.9]) { env.update(t, 0.016, cam, null); scan(false); }
  const L = [...found.values()].sort((a, b) => b.in - a.in || b.n - a.n), by = new Map(); for (const f of L) { const k = f.name; by.set(k, [...(by.get(k) || []), f]); } bad += L.length;
  console.log(`\n${def.id}: ${L.length} places${L.length ? '' : ', clear'}  (${env.stats.triangles} triangles, ${Math.round(performance.now() - t0)} ms)`);
  for (const [n, l] of [...by].sort((a, b) => b[1].length - a[1].length)) { console.log(`  ${n}`); console.log('    ' + l.slice(0, flag('--all') ? 999 : 6).map((f) => `${f.way ? 'way ' + f.way + ' ' : ''}${Math.round(f.s)} m (${(f.s / track.length).toFixed(3)}) ${f.side > 0 ? 'R' : 'L'} in ${f.in.toFixed(1)} high ${f.lo.toFixed(1)}-${f.hi.toFixed(1)}`).join('; ') + (l.length > 6 && !flag('--all') ? `; and ${l.length - 6} more` : '')); }
  if (flag('--float')) { // grouped by the builder that drew the lowest corner, biggest gaps to look at first
    const F = floating({ heightAt: env.heightAt, away: S.away }, solids, src).filter((c) => !FLIES.test(c.at.n) && c.n > 3), T = new Map(); for (const c of F) { const k = c.at.n.replace(/ < buildEnv.*/, ''); if (!T.has(k)) T.set(k, []); T.get(k).push(c); }
    console.log(`  floating: ${F.length}`); for (const [k, l] of [...T].sort((a, b) => b[1].reduce((q, c) => q + c.n, 0) - a[1].reduce((q, c) => q + c.n, 0)).slice(0, 25)) console.log(`    ${l.length}x ${k}\n      ${l.sort((a, b) => b.n - a.n).slice(0, 5).map((c) => { const p = track.locate(c.at.x, c.at.z, -1, {}); return `${Math.round(p.s)} m d ${p.d.toFixed(0)} size ${c.n} up ${(c.lo - env.heightAt(c.at.x, c.at.z)).toFixed(1)}`; }).join('; ')}`); }
  env.dispose();
}
console.log(bad ? `\n${bad} places in the way` : '\nEvery trail is clear'); process.exit(bad ? 1 : 0);
