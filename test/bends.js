// How good is a trail to drift? Reads the shape alone, so it takes a second. node test/bends.js [id,id]
// At a gallop a slide needs about 22 m of bend for its first spark, 52 m for the second and 88 m for the third. Past 124 m it overcooks.
import { Track } from '../public/js/shared/track.js'; import { TRACKS } from '../public/js/shared/tracks.js';
const ids = process.argv[2]?.split(',');
export function bends(T) {
  const L = T.length, C = T.corners.map((c) => { const len = T.delta(c.s0, c.s1), n = Math.max(1, Math.round(len / T.ds)), i0 = Math.round(c.s0 / T.ds); let turn = 0; for (let k = 0; k < n; k++) turn += Math.abs(T.curv[(i0 + k) % T.N]) * T.ds; return { ...c, len, turn: turn * 57.3 }; }).filter((c) => c.turn > 28);
  const kind = (c) => (c.turn > 200 ? 'spiral' : c.turn > 130 ? 'hairpin' : c.len > 88 ? 'long sweeper' : c.radius < 34 ? 'tight' : c.len < 45 ? 'flick' : 'medium');
  const gaps = C.map((c, i) => (C[(i + 1) % C.length].s0 - c.s1 + L) % L), linked = gaps.filter((g, i) => g < 45 && C[i].side !== C[(i + 1) % C.length].side).length;
  return { L, list: C.map((c) => ({ at: Math.round(c.s0), side: c.side > 0 ? 'right' : 'left', kind: kind(c), len: Math.round(c.len), turn: Math.round(c.turn), radius: Math.round(c.radius) })), share: C.reduce((a, c) => a + c.len, 0) / L, linked, straight: Math.max(...gaps), kinds: new Set(C.map(kind)).size, big: C.filter((c) => c.len > 52).length };
}
if (process.argv[1].endsWith('bends.js')) for (const def of TRACKS) { if (ids && !ids.includes(def.id)) continue; const b = bends(new Track(def));
  console.log(`${def.id.padEnd(9)} ${Math.round(b.L)} m  drifting ${(b.share * 100).toFixed(0)}%  bends ${b.list.length}  long enough for two sparks ${b.big}  linked left-right ${b.linked}  kinds ${b.kinds}  longest straight ${Math.round(b.straight)} m`); if (ids) for (const c of b.list) console.log(`   ${String(c.at).padStart(5)} m  ${c.side.padEnd(5)} ${c.kind.padEnd(12)} ${c.len} m, ${c.turn}°, radius ${c.radius}`); }
