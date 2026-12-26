// Rodeo Ring's own nonsense: a skull you ride through, grandstands of the dead, junkyard towers, and a UFO rustling cattle.
import * as THREE from 'three';
import { lerp } from '../../shared/track.js';
import { C, shade, mat } from './geo.js';
import { createCow } from '../props.js';

const BONE = '#f3e2b8', INK = '#160a12', RED = '#d3201c', GOLD = '#f5b81c', TOXIC = '#b6f02c';

function skull(M, Gl, m, k) { // a bull skull big enough to gallop through. m sits on the trail facing the riders, k is half the gap
  const c = C(BONE), d = shade(c, 0.78), P = (x, y, z = 0) => M.v(m, x * k, y * k, z * k);
  for (const s of [-1, 1]) {
    M.tube([P(s * 1.12, -0.15, 0), P(s * 1.2, 0.35, 0), P(s * 1.05, 0.8, 0), P(s * 0.62, 1.02, 0.05)], [0.2 * k, 0.23 * k, 0.26 * k, 0.3 * k], 7, (i, q) => (q % 2 ? c : d)); // jaw and cheek
    M.tube([P(s * 0.75, 1.42, 0), P(s * 1.35, 1.5, 0), P(s * 1.95, 1.75, 0.05), P(s * 2.2, 2.25, 0.12), P(s * 2.05, 2.75, 0.2)], [0.22 * k, 0.2 * k, 0.15 * k, 0.09 * k, 0], 7, (i, q) => (i > 1 ? C(INK) : q % 2 ? d : c)); // horns
    const e = M.v(m, s * 0.5 * k, 1.32 * k, 0.4 * k), dir = M.v(m, s * 0.5 * k, 1.32 * k, 0.62 * k); M.tube([e, dir], [0.2 * k, 0.17 * k], 8, C(INK)); Gl.tube([M.v(m, s * 0.5 * k, 1.32 * k, 0.6 * k), M.v(m, s * 0.5 * k, 1.32 * k, 0.68 * k), M.v(m, s * 0.5 * k, 1.32 * k, 0.72 * k)], [0.09 * k, 0.08 * k, 0], 7, C(TOXIC));
    for (let t = 0; t < 4; t++) M.tube([P(s * (0.2 + t * 0.2), 0.98, 0.1), P(s * (0.2 + t * 0.2), 0.78, 0.12), P(s * (0.2 + t * 0.2), 0.74, 0.12)], [0.09 * k, 0.07 * k, 0], 5, t % 3 === 1 ? C(GOLD) : c); // teeth overhead
  }
  M.tube([P(0, 1.95, -0.1), P(0, 1.6, 0), P(0, 1.2, 0.05), P(0, 0.98, 0.1)], [0.5 * k, 0.78 * k, 0.72 * k, 0.6 * k], 10, (i, q) => (q % 2 ? c : d)); M.tube([P(0, 1.12, 0.6), P(0, 1.2, 0.78)], [0.13 * k, 0.05 * k], 3, C(INK));
}

function stand(M, m, people, r) { // rickety bleachers, packed
  const W = 26, rows = 5, cols = [RED, GOLD, BONE]; for (let k = 0; k < rows; k++) { M.box(m, 0, k * 1.5, -k * 2, W, 0.35, 2, C(cols[k % 3])); for (let x = -W / 2; x <= W / 2; x += 6.5) M.box(m, x, -4, -k * 2, 0.4, 4 + k * 1.5, 0.4, C('#3a1c18')); for (let x = -W / 2 + 1; x < W / 2; x += 1.35) if (r() < 0.72) { const p = M.v(m, x + r() * 0.4, k * 1.5 + 0.35, -k * 2); people.push({ x: p[0], y: p[1], z: p[2], yaw: Math.atan2(m.elements[8], m.elements[10]) }); } }
  for (const s of [-1, 1]) { M.box(m, s * W * 0.5, 0, -8, 0.6, 14, 0.6, C(INK)); const a = M.v(m, s * W * 0.5, 14, -8), b = M.v(m, s * W * 0.5 - s * 5, 13, -8), c2 = M.v(m, s * W * 0.5, 11.6, -8); M.tri(a, b, c2, C(RED)); M.tri(a, c2, b, C(RED)); }
}

function boot(M, m) { const c = C(RED), g = C(GOLD), P = (x, y, z) => M.v(m, x, y, z); M.tube([P(0, 24, 0), P(0, 14, 0), P(0, 7, 0.4), P(0, 3.5, 2), P(0, 2.4, 7), P(0, 2, 11), P(0, 2, 13)], [5, 4.2, 3.6, 3.7, 2.8, 2, 0], 10, (i, k) => (i === 0 ? g : k % 2 ? c : shade(c, 0.75))); M.box(m, 0, -1, -1.6, 4, 3, 4, C(INK)); M.box(m, 0, -0.4, 5, 5, 1.2, 14, C(INK)); }
function bottle(M, Gl, m) { const P = (y) => M.v(m, 0, y, 0); M.tube([P(-1), P(13), P(16), P(23), P(24)], [4.4, 4.4, 1.6, 1.4, 1.7], 9, (i, k) => shade(C('#3b7a2c'), k % 2 ? 1 : 0.7)); Gl.tube([P(3), P(9)], [4.5, 4.5], 9, C(TOXIC)); M.tube([P(24), P(26.5), P(26.6)], [1.3, 1.2, 0], 7, C('#c98a4a')); }

export function rodeo(M, Gl, track, th, land, people, r) {
  const L = track.length, near = (s, d, turn = 0, k = 1) => { const o = track.at(s, {}), x = o.x - o.tz * d, z = o.z + o.tx * d; return { m: mat(x, land.heightAt(x, z), z, o.yaw + turn, k), ok: land.clearance(x, z) > 3 }; };
  { const o = track.at(0.41 * L, {}); skull(M, Gl, mat(o.x, o.y, o.z, o.yaw + Math.PI), o.hw + 2.6); }
  for (const [u, sg] of [[0.02, -1], [0.02, 1], [0.05, 1], [0.05, -1], [0.965, 1], [0.985, -1]]) { const o = track.at(u * L, {}), p = near(u * L, sg * ((sg > 0 ? o.wallR : o.wallL) + 6), sg > 0 ? Math.PI / 2 : -Math.PI / 2); if (p.ok) stand(M, p.m, people, r); }
  let n = 0; for (const [u, d] of [[0.19, 44], [0.36, 40], [0.63, -46], [0.77, 42], [0.84, 40], [0.95, 46], [0.28, -46], [0.7, 44]]) { const p = near(u * L, d, n * 2.1); if (!p.ok) continue; n++ % 2 ? bottle(M, Gl, p.m) : boot(M, p.m); }
  // Hazard paint on the open decks: no rail, so the edge has to shout.
  for (const e of track.def.edges || []) for (let s = e.from * L, k = 0; s < e.to * L; s += 2.4, k++) { if (track.gap[Math.floor(s / track.ds) % track.N]) continue; const P = (q, d) => { const o = track.at(q, {}); return [o.x - o.tz * d, o.y + o.bank * d + 0.09, o.z + o.tx * d]; }, w = track.at(s, {}).hw; for (const g of [-1, 1]) { const a = g > 0 ? w - 1.1 : -w - 0.3, b = g > 0 ? w + 0.3 : -w + 1.1; M.quad(P(s, a), P(s, b), P(s + 2.4, b), P(s + 2.4, a), C(k % 2 ? INK : GOLD)); } }
  // Gallows that the wrecking balls hang from
  for (const h of track.hazards) if (h.type === 'ball') { const o = track.at(h.s, {}), w = h.hw + 3, P = (d, y) => [o.x - o.tz * d, o.y + y, o.z + o.tx * d]; for (const g of [-1, 1]) { M.beam(P(g * w, -8), P(g * w, 15), 0.9, C(RED)); M.beam(P(g * w, 10), P(g * (w - 5), 14.6), 0.5, C(INK)); } M.beam(P(-w - 1, 14.6), P(w + 1, 14.6), 0.9, C(RED)); }
}

// Things that move: a saucer beaming up cows over the infield.
export function saucer(track) {
  const g = new THREE.Group(), std = (c, e = '#000000') => new THREE.MeshLambertMaterial({ color: c, emissive: e, flatShading: true }), hull = new THREE.Mesh(new THREE.CylinderGeometry(3, 9, 2.6, 14), std('#7d8a86')), rim = new THREE.Mesh(new THREE.TorusGeometry(9, 0.7, 6, 14), std(RED)), dome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 10, 6, 0, 6.3, 0, 1.6), std(TOXIC, '#5a8a10')), beam = new THREE.Mesh(new THREE.CylinderGeometry(3, 8.5, 34, 14, 1, true), new THREE.MeshBasicMaterial({ color: TOXIC, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide })), cow = createCow();
  rim.rotation.x = Math.PI / 2; rim.position.y = -1.2; dome.position.y = 1.3; beam.position.y = -18; g.add(hull, rim, dome, beam, cow.group); cow.group.scale.setScalar(2.2); g.name = 'saucer';
  const a = track.at(track.length * 0.2, {}), b = track.at(track.length * 0.66, {});
  return { group: g, update(t) { const k = 0.5 + 0.5 * Math.sin(t * 0.13); g.position.set(lerp(a.x * 0.55, b.x * 0.55, k), 48 + Math.sin(t * 0.9) * 2, lerp(a.z * 0.6, b.z * 0.6, k)); g.rotation.set(Math.sin(t * 0.7) * 0.1, t * 0.5, Math.cos(t * 0.8) * 0.1); const q = (t * 0.16) % 1; cow.group.position.y = -36 + q * 33; cow.group.rotation.set(t, t * 1.3, 0); cow.animate({ walk: t * 2 }, 0.016); } };
}
