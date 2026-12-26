// node tools/portraits.js [port]: saves public/assets/riders/N.webp and big/N.webp from /dev/portraits.html. The game must be running.
import { writeFileSync, mkdirSync } from 'node:fs'; import { launch } from '../test/shot.js';
const b = await launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log(e.message)); await p.goto(`http://localhost:${process.argv[2] || 3000}/dev/portraits.html`); await p.waitForFunction('window.done', { timeout: 60000 }); mkdirSync('public/assets/riders/big', { recursive: true });
for (const [list, dir] of [['shots', ''], ['bigs', 'big/']]) (await p.evaluate(`window.${list}`)).forEach((u, i) => writeFileSync(`public/assets/riders/${dir}${i}.webp`, Buffer.from(u.split(',')[1], 'base64'))); await b.close();
