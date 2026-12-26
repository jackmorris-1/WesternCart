// node tools/portraits.js [port]: saves public/assets/riders/N.webp from /dev/portraits.html. The game must be running.
import { writeFileSync, mkdirSync } from 'node:fs'; import { launch } from '../test/shot.js';
const b = await launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log(e.message)); await p.goto(`http://localhost:${process.argv[2] || 3000}/dev/portraits.html`); await p.waitForFunction('window.done', { timeout: 60000 }); mkdirSync('public/assets/riders', { recursive: true });
(await p.evaluate('window.shots')).forEach((u, i) => writeFileSync(`public/assets/riders/${i}.webp`, Buffer.from(u.split(',')[1], 'base64'))); await b.close();
