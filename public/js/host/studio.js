// Draws the pictures of riders people have made, for the phones and for this screen. Phones can't draw them, and the pictures of the 16 stock riders are files.
//   phone -> { k: 'draw', v: look, big, shot }      here -> { k: 'pic', look, size: 'small' | 'large', u: 'data:image/webp;base64,...', shot }
// shot = the part being worked on ('head', 'weapon'... see builds.js): a large picture from close by, of stock riders too. In the lists below such a picture goes by 'look|shot'.
// Bodies are built by the workers in riderForge.js, two at a time, and nothing is drawn while a race is on screen: a picture can wait, a frame can't.
import { cleanLook, isCustom } from '../shared/builds.js';
export const MOST = 30000; // letters in one message; the server drops anything over 32,000
const CLOSE = ['head', 'body', 'back', 'mount', 'mount-head', 'mount-tail', 'weapon'], shotOf = (key) => (typeof key === 'string' && key.split('|')[1]) || null, lookOf = (key) => { if (!shotOf(key)) return key; const l = key.split('|')[0]; return cleanLook(/^\d+$/.test(l) ? +l : l); };
const SMALL = [480, 400, 7.4], LARGE = [760, 760, 0], KEPT = 60, BURST = 30, RATE = 8, LISTED = 30, BIGS = 3; // same framing as dev/portraits.html
const STEPS = [[1, 0.86], [1, 0.74], [1, 0.6], [1, 0.46], [0.8, 0.5], [0.65, 0.45], [0.5, 0.4], [0.35, 0.3]]; // size, quality: what is tried, in order, until a picture is small enough to send

// shoot(look, big) -> { small, large? }, each a function (size, quality) => promise for a data address. quiet() = nothing on screen would be held up. got(look, { small, large? }) = pictures for this screen.
export class Studio {
  constructor({ shoot = camera, send, got, quiet = () => true, now = () => performance.now() }) { Object.assign(this, { shoot, send, got, quiet, now }); this.done = new Map(); this.phones = new Map(); this.mine = new Map(); this.busy = new Map(); this.turn = 0; }
  // A phone would like a picture. The newest is always drawn first. Older big ones are what somebody was wearing a moment ago, so only the last few are kept.
  ask(pid, v, big, shot = null) {
    const l = cleanLook(v), close = big && CLOSE.includes(shot); if (l === null || (!close && !isCustom(l))) return; const look = close ? `${l}|${shot}` : l; let q = this.phones.get(pid); if (!q) this.phones.set(pid, (q = { list: new Map(), left: BURST, at: this.now() }));
    const was = q.list.get(look); q.list.delete(look); q.list.set(look, !!big || !!was); const bigs = [...q.list].filter(([, b]) => b); if (bigs.length > BIGS) q.list.delete(bigs[0][0]); if (q.list.size > LISTED) q.list.delete(q.list.keys().next().value); this.pump();
  }
  gone(pid) { this.phones.delete(pid); }
  // This screen would like one.
  want(look, big = false) { if (!isCustom(look)) return; const d = this.done.get(look); if (d && (!big || d.large)) return this.got?.(look, { small: d.small.own, ...(d.large && { large: d.large.own }) }); const was = this.mine.get(look); this.mine.delete(look); this.mine.set(look, big || !!was); this.pump(); }
  spend(q) { const t = this.now(); q.left = Math.min(BURST, q.left + ((t - q.at) / 1000) * RATE); q.at = t; return q.left >= 1; }
  // Everything that is already drawn goes out at once, even during a race. Then the next thing to draw: this screen first, then each phone in turn.
  pump() {
    clearTimeout(this.timer); let hungry = false, held = false;
    for (const [pid, q] of this.phones) for (const look of [...q.list.keys()].reverse()) { const big = q.list.get(look), d = this.done.get(look), have = d && (!big || d.large); if (!this.spend(q)) { held = true; break; } if (!have) continue; q.left--; q.list.delete(look); this.keep(look, d); if (d.small) this.send(pid, d.small.msg); if (big) this.send(pid, d.large.msg); }
    if (this.quiet()) while (this.busy.size < 2) { const job = this.next(); if (!job) break; this.draw(...job); } else hungry = this.mine.size > 0 || [...this.phones.values()].some((q) => q.list.size);
    if (held || hungry) this.timer = setTimeout(() => this.pump(), held ? 150 : 400);
  }
  next() {
    const free = (list) => [...list].reverse().find(([l, big]) => !(this.busy.get(l) >= +big)), mine = free(this.mine); if (mine) return mine;
    const all = [...this.phones.values()]; for (let k = 0; k < all.length; k++) { const q = all[(this.turn + k) % all.length], one = this.spend(q) && free(q.list); if (one) { this.turn = (this.turn + k + 1) % all.length; return one; } } return null;
  }
  keep(look, d) { this.done.delete(look); this.done.set(look, d); while (this.done.size > KEPT) this.done.delete(this.done.keys().next().value); }
  async draw(look, big) {
    this.busy.set(look, +big); let d = null; try { const l = lookOf(look), shot = shotOf(look), shots = await this.shoot(l, big, () => this.quiet(), shot); d = {}; if (!shot) d.small = await fit(l, 'small', shots.small); if (big) d.large = await fit(l, 'large', shots.large, shot); } catch (e) { console.warn('no picture of', look, e); }
    this.busy.delete(look); if (d) { this.keep(look, { ...this.done.get(look), ...d }); this.land(look); } else { this.mine.delete(look); for (const q of this.phones.values()) q.list.delete(look); } this.pump();
  }
  land(look) { if (shotOf(look)) return; const d = this.done.get(look), big = this.mine.get(look); if (this.mine.has(look) && (!big || d.large)) this.mine.delete(look); this.got?.(look, { small: d.small.own, ...(d.large && { large: d.large.own }) }); }
  // Have these ready before a race hides everything else. Never waits longer than `ms`.
  ahead(looks, ms) { looks = looks.filter(isCustom); for (const l of looks) this.want(l, true); return new Promise((r) => { const t = this.now(), look = () => (looks.every((l) => this.done.get(l)?.large) || this.now() - t > ms ? r() : setTimeout(look, 30)); look(); }); }
}
// own = the best picture, for this screen. msg = the message for a phone, with the first version of it that fits.
async function fit(look, size, enc, shot = null) { let own = null; for (const [k, q] of STEPS) { const u = await enc(k, q), msg = { k: 'pic', look, size, u, ...(shot && { shot }) }; own ||= u; if (JSON.stringify(msg).length < MOST) return { own, msg }; } throw new Error('too big to send'); }

// ---------- the real camera ----------
const frame = () => new Promise((r) => { if (document.hidden) setTimeout(r, 0); else requestAnimationFrame(() => r()); });
const address = (blob) => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(blob); });
const encoder = (cv) => async (k, q) => { let c = cv; if (k < 1) { c = document.createElement('canvas'); c.width = Math.round(cv.width * k); c.height = Math.round(cv.height * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, c.width, c.height); } return address(await new Promise((r) => c.toBlob(r, 'image/webp', q))); };
let line = Promise.resolve(); // the bodies are built side by side, but there is one camera
async function camera(look, big, quiet, shot) {
  const [{ Preview }, { gather }] = await Promise.all([import('../render/preview.js'), import('../render/riderForge.js')]), body = gather([look], false); await body.ready;
  const mine = line.then(async () => { try { return await Preview.get().still(look, shot ? [[...LARGE, shot]] : big ? [SMALL, LARGE] : [SMALL], async () => { do await frame(); while (!quiet()); }); } finally { body.off(); } }); line = mine.catch(() => {});
  const pics = await mine, [small, large] = shot ? [null, pics[0]] : pics; return { small: small && encoder(small), large: large && encoder(large) };
}
