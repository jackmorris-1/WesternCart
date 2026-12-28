// Stands in for the internet: passes everything on to another port, late. cut(ms) pulls the plug for a while.
import net from 'node:net';
export function lagged(port, to, ms, jitter = 10) {
  const pairs = new Set(); let off = false;
  const srv = net.createServer((a) => {
    if (off) return a.destroy(); const b = net.connect(to, 'localhost'), end = () => { a.destroy(); b.destroy(); pairs.delete(end); }; pairs.add(end); a.setNoDelay(true); b.setNoDelay(true);
    const way = (x, y) => { const q = []; let due = 0; x.on('data', (c) => { due = Math.max(due, performance.now() + ms + Math.random() * jitter); q.push([due, c]); }); const t = setInterval(() => { while (q.length && q[0][0] <= performance.now()) { const c = q.shift()[1]; if (y.writable) y.write(c); } }, 2); x.on('error', () => {}); x.on('close', () => setTimeout(() => { clearInterval(t); end(); }, ms + jitter + 20)); };
    way(a, b); way(b, a);
  }).listen(port);
  return { cut(t) { off = true; for (const e of [...pairs]) e(); setTimeout(() => { off = false; }, t); }, close() { off = true; for (const e of [...pairs]) e(); srv.close(); } };
}
