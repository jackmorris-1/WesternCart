// Things worth painting on, left lying about beside the trail: box cars, adobe walls, hoardings and water tanks.
import { C, shade, mat, local } from './geo.js';
const face = (m, M, x, y, z, w, id, lean = 0) => { const p = M.v(m, x, y, z), q = M.v(m, x, y, z + 1); return { p, n: [q[0] - p[0], q[1] - p[1], q[2] - p[2]], id, w, lean }; };
const KIT = {
  boxcar(M, m, w, a, r) { // an old wagon off its rails
    const L = 13, H = 4.3, D = 3.4, k = shade(w, 0.5), iron = C('#2a2228'); M.box(m, 0, 1, 0, L, H, D, a, true); M.box(m, 0, 1 + H, 0, L + 0.5, 0.3, D + 0.6, k); M.box(m, 0, 0.75, 0, L + 0.6, 0.35, D + 0.2, iron, true); for (const x of [-L / 2, -L / 6, L / 6, L / 2]) M.box(m, x, 0.95, D / 2 + 0.07, 0.24, H + 0.1, 0.16, k); M.box(m, 0, 1 + H - 0.24, D / 2 + 0.07, L, 0.24, 0.18, k); M.box(m, 0, 1, D / 2 + 0.07, L, 0.24, 0.18, k);
    for (const x of [-4.4, -3, 3, 4.4]) for (const s of [-1, 1]) M.tube([[x, 0.5, s * 1.2], [x, 0.5, s * 1.45]].map((q) => M.v(m, ...q)), [0.62, 0.62], 8, iron); return { w: 11.6, h: H - 0.7, y: 1 + H / 2, z: D / 2 + 0.02 }; },
  wall(M, m, w, a, r) { // what is left of an adobe house, bricks showing at the broken top
    const n = 9, L = 15, bw = L / n, st = C('#e8c890'); for (let i = 0; i < n; i++) { const h = 6.6 - Math.abs(i - 4) * 0.22 - r() * 1.3 - (i === 0 || i === n - 1 ? 1.6 : 0), c = shade(a, 0.95 + r() * 0.1), x = (i - (n - 1) / 2) * bw; M.box(m, x, -1, 0, bw + 0.01, h + 1, 0.9, c); M.box(m, x + (r() - 0.5) * 0.4, h, 0, bw * 0.55, 0.5, 0.82, shade(st, 0.7 + r() * 0.3)); if (i % 3 === 1) M.box(m, x, 5.1, 0, 0.3, 0.3, 2.6, w); } M.box(m, 4.6, -0.2, 1.3, 1.5, 0.8, 1.1, shade(a, 0.8)); M.box(m, 5.4, -0.2, 1.7, 0.9, 0.5, 0.8, shade(st, 0.8)); return { w: 10.6, h: 5.3, y: 2.9, z: 0.45 }; },
  hoard(M, m, w, a, r) { // a big plank hoarding on props
    const L = 12, H = 5.6, n = 8; for (let i = 0; i < n; i++) M.box(m, (r() - 0.5) * 0.3, 1.5 + (i * H) / n, 0, L + (r() - 0.5) * 0.7, H / n - 0.05, 0.22, shade(a, 0.86 + r() * 0.22), true); for (const x of [-4.6, 0, 4.6]) { M.box(m, x, -0.6, -0.35, 0.42, H + 2.4, 0.42, shade(w, 0.75)); M.beam(M.v(m, x, -0.4, -3.2), M.v(m, x, 5, -0.5), 0.3, shade(w, 0.6)); } return { w: 10.8, h: H, y: 1.5 + H / 2, z: 0.12 }; },
  tank(M, m, w, a, r) { // a water tank on legs; the picture goes on a flat plate bolted to the front
    for (const x of [-2, 2]) for (const z of [-2, 2]) M.beam(M.v(m, x * 1.25, -0.8, z * 1.25), M.v(m, x, 5.2, z), 0.4, w); for (const s of [-1, 1]) { M.beam(M.v(m, -2.4, 0.6, s * 2.3), M.v(m, 2, 4.8, s * 2), 0.2, w); M.beam(M.v(m, 2.4, 0.6, s * 2.3), M.v(m, -2, 4.8, s * 2), 0.2, w); } M.box(m, 0, 5.1, 0, 6.4, 0.35, 6.4, w, true); const P = (y) => M.v(m, 0, y, 0), k = shade(a, 0.78); M.tube([P(5.4), P(10.6), P(10.8), P(12.8)], [2.95, 2.8, 3.3, 0], 14, (i, q) => (i > 0 ? shade(w, 0.8) : q % 2 ? a : k)); M.box(m, 0, 5.7, 2.7, 4.9, 4.9, 0.3, shade(a, 1.1), true); return { w: 4.6, h: 4.6, y: 8.15, z: 2.86 }; },
};
// list: [u, side, gap from the fence, kind, colour, pictures, extra turn]. Turned a little to face the riders coming.
export function wrecks(M, track, th, land, list, r) {
  const out = [], o = {}, wood = C(th.wood[0]);
  for (const [u, sg, gap, kind, col, ids, turn = 0.45] of list) {
    track.at(u * track.length, o); const d = sg * ((sg > 0 ? o.wallR : o.wallL) + gap), x = o.x - o.tz * d, z = o.z + o.tx * d, yaw = Math.atan2(sg * o.tz, -sg * o.tx) + sg * turn; if (land.clearance(x, z) < gap * 0.7) { out.skip = (out.skip || []).concat([[u, kind]]); continue; }
    const y = Math.max(land.besideY(o.s, d), land.heightAt(x, z)) - (kind === 'boxcar' ? 0.1 : 0.2), m = local(mat(x, y, z, yaw), 0, 0, 0, 0, 0, kind === 'boxcar' ? (r() - 0.5) * 0.07 : 0), f = KIT[kind](M, m, wood, C(col), r);
    if (ids.length === 1) { const id = ids[0], w = Math.min(f.w, f.h * (id[0] === 'w' ? 2 : id[0] === 't' ? 2.5 : id[0] === 'p' ? 0.75 : 1)); out.push(face(m, M, 0, f.y, f.z, w, id)); } else ids.forEach((id, i) => { const rt = id[0] === 'w' ? 2 : id[0] === 't' ? 2.5 : id[0] === 'p' ? 0.75 : 1, cell = f.w / ids.length, w = Math.min(cell * 0.98, f.h * rt); out.push(face(m, M, (i - (ids.length - 1) / 2) * cell, f.y + (id[0] === 't' ? (i % 2 ? 0.5 : -0.4) : 0), f.z, w, id, (r() - 0.5) * 0.08)); });
  }
  return out;
}
