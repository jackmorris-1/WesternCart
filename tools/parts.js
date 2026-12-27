// The little picture of every option in the rider maker, saved to public/assets/parts/<part>/<option>.webp from /dev/parts.html. The game must be running.
//   node tools/parts.js [port] [part or shot ...] [--missing] [--secs 50] [--of 1/3]     no names = every part
// A name is a part ('armcharm') or a whole close-up ('weapon', 'mount-head'). It stops by itself after --secs and says what is left: run it again with --missing to carry on from there.
// To share the work, run 1/3, 2/3 and 3/3 side by side. After changing how a piece looks, run its part again without --missing.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { launch } from '../test/shot.js';
const args = process.argv.slice(2), flag = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args.splice(i, 2)[1]; }, secs = +flag('secs', 50), [share, of] = flag('of', '1/1').split('/').map(Number), missing = args.includes('--missing'), port = /^\d+$/.test(args[0]) ? args[0] : 3000, names = args.filter((a) => !/^(\d+|--.*)$/.test(a)), OUT = new URL('../public/assets/parts/', import.meta.url).pathname.replace(/%20/g, ' ');
const t0 = Date.now(), b = await launch(); try {
  const p = await b.newPage(); p.on('pageerror', (e) => console.log(e.message)); await p.goto(`http://localhost:${port}/dev/parts.html`); await p.waitForFunction('window.ready', { timeout: 30000 }); const jobs = await p.evaluate('window.jobs');
  for (const n of names) if (!jobs.some((j) => j.id === n || j.shot === n)) console.log(`No part or close-up called ${n}`);
  const todo = jobs.filter((j) => !names.length || names.includes(j.id) || names.includes(j.shot)).flatMap((j) => j.options.map((o, n) => ({ id: j.id, o, n })).slice(1)).filter((_, i) => i % of === share - 1).filter((w) => !missing || !existsSync(`${OUT}${w.id}/${w.o}.webp`)); let made = 0, bytes = 0, bad = 0;
  for (const w of todo) { if ((Date.now() - t0) / 1000 > secs) break; try { const f = Buffer.from((await p.evaluate(`draw(${JSON.stringify(w.id)}, ${w.n})`)).split(',')[1], 'base64'); mkdirSync(OUT + w.id, { recursive: true }); writeFileSync(`${OUT}${w.id}/${w.o}.webp`, f); bytes += f.length; } catch (e) { bad++; console.log(`${w.id}/${w.o}: ${e.message}`); } made++; }
  const left = todo.slice(made); console.log(`${made - bad} pictures, ${(bytes / 1024 / (made - bad || 1)).toFixed(1)} kB each, ${((Date.now() - t0) / 1000).toFixed(0)} s.${left.length ? ` ${left.length} left, from ${left[0].id}: run again with --missing.` : ' All done.'}`); if (bad) process.exitCode = 1;
} finally { await b.close(); }
