// Saves the character sheets into art/sheets. Start the game first, then: node tools/sheets.js [http://localhost:3100]
import { mkdirSync, writeFileSync } from 'node:fs'; import { launch } from '../test/shot.js'; import { RIDERS } from '../public/js/shared/riders.js';
const url = process.argv[2] || 'http://localhost:3100', out = new URL('../art/sheets/', import.meta.url); mkdirSync(out, { recursive: true });
const b = await launch(), jobs = [['0-the-cast', 'all'], ...RIDERS.map((r, i) => [`${i + 1}-${r.name.toLowerCase().replace(/ /g, '-')}`, `look=${i}`])];
await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift());) { const p = await b.newPage(); p.on('pageerror', (e) => console.log(j[0], e.message)); await p.goto(`${url}/dev/sheet.html?${j[1]}`); await p.waitForFunction('window.done', { timeout: 60000 }); const d = await p.evaluate('sheet()'); writeFileSync(new URL(`${j[0]}.jpg`, out), Buffer.from(d.split(',')[1], 'base64')); await p.close(); } }));
await b.close();
