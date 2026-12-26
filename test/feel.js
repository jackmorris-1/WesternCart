// node test/feel.js [folder of another copy to compare]: how fast a horse answers the thumb, and how far it swerves.
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
const load = async (dir) => ({ ...(await import(pathToFileURL(resolve(dir, 'public/js/shared/world.js')))), ...(await import(pathToFileURL(resolve(dir, 'public/js/shared/tracks.js')))) });
const now = { full: 125, pow: 1 }, was = { full: 190, pow: 1.3 };
function feel({ World, trackById }, thumb) {
  const mk = () => { const w = new World(trackById('sundown'), [{}], { count: 0.01, seed: 4 }), T = w.track; w.step([{ steer: 0 }]); w.step([{ steer: 0 }]); let best = 0, at = 0; for (let i = 0; i < T.N; i++) { let k = 0; while (k < T.N && Math.abs(T.curv[(i + k) % T.N]) < 0.002) k++; if (k > best) { best = k; at = i; } } const p = T.place(at * T.ds + 3, 0), r = w.racers[0]; Object.assign(r, { x: p.x, y: p.y, z: p.z, s: p.s, d: 0, yaw: p.yaw, vyaw: p.yaw, speed: 38, idx: Math.round(p.s / T.ds) % T.N, invT: 9 }); return { w, r }; };
  const st = (px) => { const q = Math.max(-1, Math.min(1, px / thumb.full)), a = Math.max(0, Math.abs(q) - 0.04) / 0.96; return Math.sign(q) * a ** thumb.pow; };
  const run = (n, px) => { const { w, r } = mk(), out = []; for (let k = 0; k < n; k++) { w.step([{ steer: st(px(k / 60)), go: true }]); w.events.length = 0; out.push(r.d); } return out; };
  const flick = run(36, (t) => Math.min(100, t * 1000)), half = 0.35, weave = run(126, (t) => 80 * Math.sin((Math.PI * t) / half + 0)), tail = weave.slice(42); let sw = 0; for (let i = 42; i < tail.length; i++) sw = Math.max(sw, Math.max(...tail.slice(i - 42, i)) - Math.min(...tail.slice(i - 42, i)));
  let k1 = flick.findIndex((d) => Math.abs(d) > 1); return { 'ms to move 1 m': Math.round((k1 * 1000) / 60), 'm across in 0.3 s': +flick[17].toFixed(2), 'm across in 0.6 s': +flick[35].toFixed(2), 'swerve width, quick side to side (m)': +sw.toFixed(2) };
}
const rows = {}; if (process.argv[2]) rows.before = feel(await load(process.argv[2]), was); rows.now = feel(await load('.'), now); console.table(rows);
