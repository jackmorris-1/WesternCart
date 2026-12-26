// Where the great modelled rocks stand: inside the bends the track asks for, then around the country beside the trail.
// A rock's widest reach always stays clear of every trail, building and river.
import { clamp, rng } from '../../shared/track.js';
import { mat } from './mesh.js';
const TOWERS = ['tower_a', 'tower_d', 'tower_b', 'tower_c'];
export function standRocks(kit, F, L, W, herd, rock, light, hi) {
  const out = {}, placed = [], o = {}, r = rng((F.track.def.seed || 1) * 13 + 7), reach = (a) => Math.max(...a.box.flatMap((p) => [Math.abs(p[0]), Math.abs(p[2])])) * 1.05;
  const put = (id, x, z, yaw, s, sy) => { const a = kit.get(id); if (!a) return false; const R = reach(a) * s; let y = 1e9; for (let k = 0; k < 8; k++) y = Math.min(y, F.heightAt(x + Math.cos(k * 0.785) * R * 0.6, z + Math.sin(k * 0.785) * R * 0.6)); y = Math.min(y, F.heightAt(x, z)); (out[id] ||= []).push({ m: mat(x, y - 1.5, z, yaw, s, sy, s), lit: light(x, y + 10, z, 0, 1, 0, 1).slice(), tint: [1, 1, 1] }); W.block(x, z, R * 0.85); placed.push({ id, x, z, R }); return true; };
  let n = 0; for (const m of F.track.landmarks || []) if (m.type === 'rock_tower' || m.type === 'butte') { const id = TOWERS[n++ % 4], a = kit.get(id); if (!a) continue; const R = Math.min(m.r || 40, F.gapAt(m.x, m.z) - 1.5); if (R < 5) continue; const s = R / reach(a); put(id, m.x, m.z, m.yaw || 0, s, clamp((m.size || a.h * s) / a.h, s * 0.8, s * 1.7)); }
  const soft = L.land?.swamp !== undefined, want = soft ? 0 : L.skyline?.type === 'mesa' ? 16 : 7, main = F.track; for (let k = 0, t = 0; k < want && t < want * 14; t++) {
    const p = main.at(r() * main.length, {}), sd = r() < 0.5 ? -1 : 1, d = sd * (60 + r() * 230), x = p.x - p.tz * d + p.tx * 60, z = p.z + p.tx * d + p.tz * 60, id = [...TOWERS, 'mesa_a', 'arch_a'][Math.floor(r() * 6)], a = kit.get(id); if (!a) continue; const s = (id === 'arch_a' ? 0.7 : 0.45) + r() * 0.55, R = reach(a) * s; F.at(x, z, o);
    if (F.gapAt(x, z) < R + 6 || o.river < R + 6 || W.busy(x, z, R) || placed.some((q) => Math.hypot(q.x - x, q.z - z) < (q.R + R) * 1.1)) continue; if (put(id, x, z, r() * 6.28, s, s)) k++; }
  for (const id in out) { const a = kit.get(id), rad = Math.hypot(reach(a), a.h); herd.add([{ parts: [{ geo: a.lods[0][0].geo, mat: rock }], far: hi ? 240 : 110 }, { parts: [{ geo: a.lods[a.lods.length - 1][0].geo, mat: rock }], far: 2600 }], out[id], { radius: rad / 1, cast: 1, name: id }); }
  return placed;
}
