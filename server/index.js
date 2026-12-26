// Dust Devil Derby server: serves the game, hands out room codes, introduces phones to the laptop
// (WebRTC), and relays messages whenever a direct link isn't possible. The race itself runs on the laptop's page.
import http from 'node:http'; import https from 'node:https'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import zlib from 'node:zlib';
import { createHash } from 'node:crypto'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws'; import selfsigned from 'selfsigned';
import { Rooms, viaTunnel } from './rooms.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +(process.env.PORT || 3000), TLS_PORT = +(process.env.TLS_PORT || 3443);
const argv = process.argv.slice(2);
const PUBLIC = path.join(ROOT, 'public'), VENDOR = path.join(ROOT, 'node_modules');
const VENDOR_OK = ['three/build/', 'qrcode-generator/dist/', '@fontsource/'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.m4a': 'audio/mp4', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
let publicUrl = process.env.PUBLIC_URL || null;

function lanIPs() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254')) out.push({ name, ip: a.address });
  const rank = (n) => (/^(en|eth|wl|wi-?fi)/i.test(n.name) ? 0 : /^(utun|tun|tap|docker|br-|bridge|vmnet|veth|vEthernet)/i.test(n.name) ? 2 : 1);
  return out.sort((a, b) => rank(a) - rank(b)).map((x) => x.ip);
}
const rooms = new Rooms({ lanIP: () => lanIPs()[0], hostGrace: +(process.env.HOST_GRACE || 60e3) });

const cache = new Map();
// A page is many small files that each ask for the next. Naming them all up front lets a phone fetch them in one go instead of step by step.
const IMPORT = /(?:^|[;\n])\s*(?:import|export)\s[^'"()]*?from\s*['"](\.[^'"]+)['"]|(?:^|[;\n])\s*import\s*['"](\.[^'"]+)['"]/g;
function modules(entry, seen = new Set()) { const f = path.join(PUBLIC, entry); if (seen.has(entry) || !fs.existsSync(f)) return seen; seen.add(entry); for (const m of fs.readFileSync(f, 'utf8').matchAll(IMPORT)) modules(path.posix.join(path.posix.dirname(entry), m[1] || m[2]), seen); return seen; }
function servePage(req, res, file) {
  let html = fs.readFileSync(file, 'utf8'); const src = /<script type="module" src="([^"]+)"/.exec(html)?.[1]; if (src) html = html.replace('</head>', [...modules(src)].map((m) => `<link rel="modulepreload" href="${m}">`).join('') + '\n</head>');
  const etag = `"${createHash('sha1').update(html).digest('base64url')}"`; if (req.headers['if-none-match'] === etag) { res.writeHead(304); return res.end(); }
  const gz = /gzip/.test(req.headers['accept-encoding'] || ''), h = { 'content-type': MIME['.html'], etag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }; if (gz) h['content-encoding'] = 'gzip';
  res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : gz ? zlib.gzipSync(html) : html);
}
function serveFile(req, res, file) {
  let st; try { st = fs.statSync(file); } catch { res.writeHead(404); return res.end('Not found'); }
  if (!st.isFile()) { res.writeHead(404); return res.end('Not found'); }
  const etag = `"${st.size}-${st.mtimeMs | 0}"`;
  if (req.headers['if-none-match'] === etag) { res.writeHead(304); return res.end(); }
  const ext = path.extname(file), gz = /\.(m?js|css|html|svg|json)$/.test(file) && /gzip/.test(req.headers['accept-encoding'] || '');
  const key = file + etag + gz; let body = cache.get(key);
  if (!body) { body = fs.readFileSync(file); if (gz) body = zlib.gzipSync(body); if (cache.size > 200) cache.clear(); cache.set(key, body); }
  const h = { 'content-type': MIME[ext] || 'application/octet-stream', etag, 'cache-control': file.startsWith(VENDOR) ? 'public, max-age=604800' : /\.(webp|png|m4a|woff2)$/.test(file) ? 'public, max-age=300, stale-while-revalidate=86400' : 'no-cache', 'x-content-type-options': 'nosniff' }; if (gz) h['content-encoding'] = 'gzip'; // code is always checked, pictures and libraries hardly ever change
  res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : body);
}
const json = (res, o, code = 200) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };

// Other websites open in the same browser must not be able to talk to the game.
function sameSite(req) { const o = req.headers.origin; if (!o) return true; try { const h = new URL(o).host; return h === req.headers.host || (publicUrl && h === new URL(publicUrl).host); } catch { return false; } }

function handler(req, res) {
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
  const outside = viaTunnel(req); // people arriving over the internet never see this network's addresses or the test pages
  if (p === '/api/info') return json(res, outside ? { ips: [], port: null, tlsPort: null, publicUrl } : { ips: lanIPs(), port: PORT, tlsPort: tls ? TLS_PORT : null, publicUrl });
  if (outside && /^\/(dev|lab)(\/|\.|$)/.test(p)) { res.writeHead(404); return res.end('Not found'); }
  if (p.startsWith('/api/') && !sameSite(req)) return json(res, {}, 403);
  if (p.startsWith('/api/')) return rooms.http(req, res, p);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  if (p === '/') return servePage(req, res, path.join(PUBLIC, 'index.html'));
  if (p === '/lab') return serveFile(req, res, path.join(PUBLIC, 'lab.html'));
  if (p === '/join' || /^\/[A-Za-z]{4}$/.test(p)) return servePage(req, res, path.join(PUBLIC, 'play.html'));
  const vendor = p.startsWith('/vendor/'), base = vendor ? VENDOR : PUBLIC, rel = path.normalize(vendor ? p.slice(8) : p.slice(1)), file = path.join(base, rel);
  if (!file.startsWith(base + path.sep) || (vendor && !VENDOR_OK.some((v) => rel.startsWith(path.normalize(v))))) { res.writeHead(404); return res.end('Not found'); }
  serveFile(req, res, file);
}

async function certificate() {
  const dir = process.env.CERT_DIR || path.join(ROOT, '.cert'), f = path.join(dir, 'cert.json'), ips = lanIPs(), want = JSON.stringify(ips);
  try { const c = JSON.parse(fs.readFileSync(f, 'utf8')); if (c.for === want && c.until > Date.now() + 864e5) return c; } catch {}
  const until = new Date(Date.now() + 365 * 864e5);
  const pem = await selfsigned.generate([{ name: 'commonName', value: 'Dust Devil Derby (your laptop)' }], {
    keySize: 2048, algorithm: 'sha256', notAfterDate: until,
    extensions: [{ name: 'basicConstraints', cA: false }, { name: 'keyUsage', digitalSignature: true, keyEncipherment: true }, { name: 'extKeyUsage', serverAuth: true },
      { name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }, ...['127.0.0.1', ...ips].map((ip) => ({ type: 7, ip }))] }],
  });
  const c = { for: want, until: +until, key: pem.private, cert: pem.cert }; fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, JSON.stringify(c), { mode: 0o600 }); return c;
}

function attachWS(server) {
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024, perMessageDeflate: false, verifyClient: ({ req }) => sameSite(req) });
  wss.on('connection', (ws, req) => rooms.socket(ws, req)); wss.on('error', () => {});
}
const listen = (srv, port) => new Promise((ok, bad) => { srv.once('error', bad); srv.listen(port, '0.0.0.0', () => { srv.off('error', bad); ok(); }); });

let tls = null;
const plain = http.createServer(handler); attachWS(plain);
try { await listen(plain, PORT); } catch (e) {
  console.error(e.code === 'EADDRINUSE' ? `\n  Port ${PORT} is busy. The game may already be running, or try: PORT=3100 TLS_PORT=3543 npm start\n` : e); process.exit(1);
}
try { const c = await certificate(); const s = https.createServer({ key: c.key, cert: c.cert }, handler); attachWS(s); await listen(s, TLS_PORT); tls = s;
  // Moved to another Wi-Fi: the certificate has to name the new address.
  let seen = JSON.stringify(lanIPs()); setInterval(async () => { const now = JSON.stringify(lanIPs()); if (now === seen) return; seen = now; try { const n = await certificate(); s.setSecureContext({ key: n.key, cert: n.cert }); console.log(`  Network changed. Phones: http://${lanIPs()[0] || '(no Wi-Fi)'}:${PORT}/join`); } catch (e) { console.warn('  Could not refresh the certificate:', e.message); } }, 10e3).unref(); } catch (e) { console.warn(`  (Secure port ${TLS_PORT} unavailable, phones will steer by thumb instead of tilt: ${e.message})`); }

const ip = lanIPs()[0];
console.log(`\n  🌵  DUST DEVIL DERBY\n\n  Big screen:  http://localhost:${PORT}\n  Phones:      scan the QR code on the big screen${ip ? `, or go to http://${ip}:${PORT}/join` : ' (no Wi-Fi found!)'}\n  Test lab:    http://localhost:${PORT}/lab\n`);

if (argv.includes('--tunnel')) {
  const cf = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  const see = (b) => { const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(b.toString()); if (m && publicUrl !== m[0]) { publicUrl = m[0]; console.log(`  Online link: ${publicUrl}/join  (works from anywhere, no phone warnings)\n`); } };
  cf.stdout.on('data', see); cf.stderr.on('data', see);
  cf.on('error', () => console.log('  Online mode needs cloudflared. Install it with:  brew install cloudflared\n  Carrying on in local Wi-Fi mode.\n'));
  cf.on('exit', () => { publicUrl = process.env.PUBLIC_URL || null; });
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { cf.kill(); process.exit(0); });
}
