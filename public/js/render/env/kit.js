// The modelled kit: one manifest (assets/env/kit/kit.json), a few binary packs, decoded once and shared by every map and view.
// kit.get(id) -> { id, foot, box, h, tris, lods: [[{ geo, mat }]] } in metres, standing on y = 0. A missing or broken asset gives null, and whoever asked goes without it.
import * as THREE from 'three';
const ROOT = '/assets/env/kit/'; let once = null;
const grab = async (f, how) => { const r = await fetch(ROOT + f); if (!r.ok) throw new Error(`${f} ${r.status}`); return r[how](); };
function decode(b, size, q) {
  const g = new THREE.BufferGeometry(), P = new Int16Array(b, q.p, q.v * 4), pos = new Float32Array(q.v * 3), k = size / 32767; for (let i = 0; i < q.v; i++) { pos[i * 3] = P[i * 4] * k; pos[i * 3 + 1] = P[i * 4 + 1] * k; pos[i * 3 + 2] = P[i * 4 + 2] * k; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, q.n, q.v * 4), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b, q.c, q.v * 4), 4, true));
  if (q.u !== undefined) { const U = new Int16Array(b, q.u, q.v * 2), uv = new Float32Array(q.v * 2), m = q.us / 32767; for (let i = 0; i < uv.length; i++) uv[i] = U[i] * m; g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  if (q.s !== undefined) g.setAttribute('aSway', new THREE.BufferAttribute(new Uint8Array(b, q.s, q.v), 1, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, q.x, q.i), 1)); g.computeBoundingSphere(); g.userData.shared = true; return g;
}
export const loadKit = () => (once ||= (async () => {
  const man = await grab('kit.json', 'json').catch((e) => { console.warn('kit', e.message); return {}; }), files = [...new Set(Object.values(man).map((a) => a.file))], bins = {}, made = new Map();
  await Promise.all(files.map(async (f) => { bins[f] = await grab(f + '.bin', 'arrayBuffer').catch((e) => { console.warn('kit', e.message); return null; }); }));
  return { man, ids: Object.keys(man), has: (id) => !!man[id] && !!bins[man[id].file],
    get(id) { if (made.has(id)) return made.get(id); const a = man[id], b = a && bins[a.file]; let o = null; if (b) { try { o = { id, foot: a.foot, box: a.box, h: a.box[1][1], tris: a.tris, tags: a.tags, lods: a.lods.map((L) => L.map((q) => ({ geo: decode(b, a.size, q), mat: q.mat }))) }; } catch (e) { console.warn('kit', id, e.message); } } else console.warn('kit has no', id); made.set(id, o); return o; } };
})());
