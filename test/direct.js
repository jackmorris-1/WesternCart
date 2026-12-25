// Checks the direct (WebRTC) link in real Chrome: phones on http and on the self-signed https address.
import { launch } from './shot.js';
const info = await (await fetch('http://localhost:3000/api/info')).json(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), b = await launch();
const h = await b.newPage(); await h.goto('http://localhost:3000/dev/net.html?host'); await h.waitForFunction('window.s?.code'); const code = await h.evaluate('s.code');
const kinds = [`http://${info.ips[0]}:${info.port}`, `https://${info.ips[0]}:${info.tlsPort}`, `http://${info.ips[0]}:${info.port}`, `https://${info.ips[0]}:${info.tlsPort}`];
const pages = await Promise.all(kinds.map(async (base, i) => { const ctx = await b.createBrowserContext(), p = await ctx.newPage(); p.on('pageerror', (e) => console.log(e.message)); await p.goto(`${base}/dev/net.html?code=${code}&name=P${i}&seat=${i}`); return p; }));
await wait(4000);
console.log(JSON.stringify(await h.evaluate('s.players.map(p=>({name:p.name,direct:p.direct,rtt:p.rtt}))')));
console.log('secure contexts:', await Promise.all(pages.map((p) => p.evaluate('isSecureContext'))));
const ok = await h.evaluate('s.players.length===4&&s.players.every(p=>p.direct)'); await b.close(); console.log(ok ? 'PASS direct link on every phone' : 'FAIL'); process.exit(ok ? 0 : 1);
