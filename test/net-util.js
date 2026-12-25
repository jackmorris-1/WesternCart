// Shared by the network tests: real server on its own port, browser globals for Node, and a bad-Wi-Fi simulator.
import { spawn } from 'node:child_process'; import path from 'node:path'; import os from 'node:os'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const until = async (f, ms, what) => { const t = Date.now(); for (;;) { const v = await f(); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + what); await wait(15); } };
export function browserish(port) {
  globalThis.location = { protocol: 'http:', host: `localhost:${port}`, hostname: 'localhost', search: '' }; globalThis.document = { hidden: false };
  const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, k, { value: store(), configurable: true, writable: true });
  const real = fetch; globalThis.fetch = (u, o) => real(typeof u === 'string' && u.startsWith('/') ? `http://localhost:${port}${u}` : u, o);
  return { store };
}
export async function serve(port, env = {}) {
  const start = async () => { const p = spawn(process.execPath, ['server/index.js'], { cwd: root, env: { ...process.env, PORT: port, TLS_PORT: port + 1, CERT_DIR: dir, ...env }, stdio: ['ignore', 'ignore', 'pipe'] }); s.err = ''; p.stderr.on('data', (d) => { s.err += d; }); s.proc = p; for (let i = 0; i < 80; i++) { try { await fetch('/api/info'); return; } catch { await wait(80); } } throw new Error('server did not start ' + s.err); };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ddd-cert-')), stop = () => new Promise((r) => { if (s.proc.exitCode !== null) return r(); s.proc.once('exit', r); s.proc.kill(); }); const s = { start, stop }; await start(); return s;
}
export const run = (s, clients, each) => { let last = performance.now(); const h = setInterval(() => { const n = performance.now(), dt = (n - last) / 1000; last = n; s()?.frame(dt); for (const c of clients) if (c.view && c.world) { const f = c.frame(dt); each?.(c, f, dt); } }, 8); return () => clearInterval(h); };
// One-way delay + jitter + loss on the realtime path only, both directions.
export function badWifi(c, { delay, jitter, loss }) { const lag = (f) => { if (Math.random() >= loss) setTimeout(f, delay + Math.random() * jitter); }, out = c.link.sendBin.bind(c.link); c.link.sendBin = (u) => lag(() => out(u)); c.link.onBin = (b) => { const k = b.slice(); lag(() => c.bin(k, false)); }; }
