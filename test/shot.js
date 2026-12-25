// node test/shot.js <url> <out.png> [--w 1280] [--h 800] [--wait 1500] [--js "code run in page before the shot"] [--mobile] [--scale 1] [--n 1 --every 300]
import puppeteer from 'puppeteer-core';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
export const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const launch = (extra = []) => puppeteer.launch({ executablePath: CHROME, headless: true, acceptInsecureCerts: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...extra] });
if (process.argv[1].endsWith('shot.js')) {
  const b = await launch(), p = await b.newPage(); await p.setViewport({ width: +opt('w', 1280), height: +opt('h', 800), deviceScaleFactor: +opt('scale', 1), isMobile: a.includes('--mobile'), hasTouch: a.includes('--mobile') });
  p.on('console', (m) => { if (['error', 'warn'].includes(m.type()) || a.includes('--log')) console.log(`[${m.type()}]`, m.text()); }); p.on('pageerror', (e) => console.log('[pageerror]', e.stack || e.message)); p.on('requestfailed', (r) => console.log('[failed]', r.url()));
  await p.goto(a[0], { waitUntil: 'load' }); await new Promise((r) => setTimeout(r, +opt('wait', 1500)));
  if (opt('js')) { const v = await p.evaluate(opt('js')); if (v !== undefined) console.log(JSON.stringify(v)); await new Promise((r) => setTimeout(r, +opt('after', 300))); }
  const n = +opt('n', 1); for (let i = 0; i < n; i++) { await p.screenshot({ path: n > 1 ? a[1].replace(/(\.\w+)$/, `${i}$1`) : a[1] }); if (n > 1) await new Promise((r) => setTimeout(r, +opt('every', 300))); }
  await b.close();
}
