// One copy of each rider's body and paintings, shared by every horse that wears it. Built by workers while the menus are up, so the page never stops for one.
// Without forgeRiders() (dev pages, pictures) a rider is simply built on the spot.
// Riders people make are built as they are asked for and thrown out again when nobody wears them, however many changes somebody goes through.
import * as THREE from '/vendor/three/build/three.module.js';
import { buildRider } from './riderBuild.js';
import { texture } from './hides.js';
import { cloths, dropCloth } from './peoplePaint.js';
import { RIDERS } from '../shared/riders.js';
import { isCustom, baseOf } from '../shared/builds.js';
import { TITAN, WILD } from './mounts.js';
const SIZE = { position: 3, normal: 3, color: 3, auv: 3, skinWeight: 4, skinIndex: 4, rough: 1 }, KEEP = 8; // paintings of riders nobody is using that stay on the graphics card
const SPARE = 4, TIRED = 40, REST = 12e3; // made-up riders kept after the last one wearing them has gone; builds before a worker is replaced (it remembers every coat it has cut); how long idle workers wait for more
const made = new Map(), due = new Map(), idle = [], uploads = [], CREW = Math.max(1, Math.min(3, (globalThis.navigator?.hardwareConcurrency || 4) - 2)); let hands = 0; let queue = [], card = null, clock = 0, pumping = false, resting = 0, apart = false;
export const forge = { made, due, cloths, pinned: new Set(), get hands() { return hands; } }; // pinned: looks that stay ready even while nobody wears them (everyone in the lobby)

function wrap(look, o) {
  const g = new THREE.BufferGeometry(); for (const k in o.at) g.setAttribute(k, new THREE.BufferAttribute(o.at[k], SIZE[k])); g.setIndex(new THREE.BufferAttribute(o.index, 1)); g.setDrawRange(...o.parts[0]);
  for (const [k, bmp] of o.cloth || []) { if (cloths.has(k)) bmp.close(); else cloths.set(k, Object.assign(texture(bmp), { worn: 0 })); cloths.get(k).worn++; } // two riders can share a cloth; a body holds on to its own
  const m = { look, g, parts: o.parts, tex: { hide: texture(o.hide), man: texture(o.man) }, cloth: (o.cloth || []).map((c) => cloths.get(c[0])), users: 0, on: false, used: ++clock }; made.set(look, m); return m;
}
// Here and now. If a made-up rider won't build, their stand-in is the rider they were made from: never an empty saddle.
const spot = (look) => { let o; try { o = buildRider(look); } catch (e) { if (!isCustom(look)) throw e; console.warn('rider', look, e); o = buildRider(baseOf(look)); } return wrap(look, o); };
const settle = (look, m) => { const d = due.get(look); due.delete(look); d?.done(m); };
const enter = (look, first) => { let done; const p = new Promise((r) => { done = r; }), d = { p, done, n: 0 }; due.set(look, d); if (first) queue.unshift(look); else queue.push(look); return d; };
const sack = (w) => { w.onerror = w.onmessage = null; w.terminate(); hands--; };
function next() { while (idle.length && queue.length) { const w = idle.pop(), look = queue.shift(); w.busy = look; w.n = (w.n || 0) + 1; w.postMessage(look); } }
function wake() { clearTimeout(resting); if (!idle.length && hands < CREW) hire(); next(); }
function rest() { clearTimeout(resting); if (!queue.length && !due.size) resting = setTimeout(() => { for (const w of idle.splice(0)) sack(w); }, REST); }
function hire() {
  const w = new Worker(new URL('./riderWorker.js', import.meta.url), { type: 'module' }); w.busy = null; hands++;
  w.onmessage = ({ data: { look, o, error } }) => { if (error) console.warn('rider', look, error); w.busy = null; if (w.n >= TIRED) { sack(w); if (queue.length) hire(); } else idle.push(w); settle(look, made.get(look) || (o ? wrap(look, o) : spot(look))); next(); trim(); rest(); };
  w.onerror = () => { const l = w.busy; sack(w); if (idle.includes(w)) idle.splice(idle.indexOf(w), 1); if (l !== null) settle(l, made.get(l) || spot(l)); else while (queue.length && !idle.length) { const q = queue.shift(); settle(q, spot(q)); } }; // no workers here: the old way
  idle.push(w);
}
// Call once, as soon as the menus are up. gl = the big screen's renderer, so paintings can be sent to it one a frame.
export function forgeRiders(gl) {
  card = gl; if (typeof Worker === 'undefined' || queue.length || due.size) return;
  for (const look of [...RIDERS.keys(), TITAN, WILD]) if (!made.has(look)) enter(look);
  if (!queue.length) return; for (let i = CREW; i--;) hire(); next();
}
// Horses made inside f() are for another canvas (the preview, the pictures): don't send their paintings to the big screen.
export function elsewhere(f) { const was = apart; apart = true; try { return f(); } finally { apart = was; } }
// A body to wear: now if it is ready, otherwise as soon as it is. Never makes the page wait once forgeRiders() has been called.
// Gives back a function to let go of it. Letting go before it is built takes it off the list, if nobody else is waiting, so flicking through changes never leaves a queue behind.
export function claim(look, wear) {
  let off = false, m = null; const here = !apart, go = (x) => { if (off) return; m = x; m.users++; m.used = ++clock; if (here) send(m, () => { if (!off) wear(m); }); else wear(m); };
  if (made.has(look)) go(made.get(look));
  else {
    let d = due.get(look); if (!d && card && isCustom(look) && typeof Worker !== 'undefined') { d = enter(look, true); wake(); } // somebody's own rider, seen for the first time
    if (!d) go(spot(look)); else { d.n++; const k = queue.indexOf(look); if (k > 0) queue.unshift(queue.splice(k, 1)[0]); d.p.then(go); }
  }
  return () => {
    if (off) return; off = true; if (m) { m.users--; m.used = ++clock; m = null; return trim(); }
    const d = due.get(look); if (d && --d.n <= 0 && isCustom(look)) { const k = queue.indexOf(look); if (k >= 0) { queue.splice(k, 1); due.delete(look); } }
  };
}
// Resolves when these bodies are built, so a race can start with everybody in the saddle. They stay put until let go of: await ready, then make the horses, then call off(). here = they are for the big screen.
export function gather(looks, here = true) { const offs = [], ask = () => Promise.all(looks.map((l) => new Promise((r) => { offs.push(claim(l, r)); }))), ready = here ? ask() : elsewhere(ask); return { ready, off: () => offs.forEach((f) => f()) }; }
function send(m, done) { if (!card || m.on) return done(); uploads.push([m, 'hide'], [m, 'man', () => { m.on = true; done(); }]); if (!pumping) { pumping = true; requestAnimationFrame(pump); } }
function pump() { const u = uploads.shift(); if (!u) { pumping = false; return; } if (made.get(u[0].look) === u[0]) card.initTexture(u[0].tex[u[1]]); u[2]?.(); requestAnimationFrame(pump); }
function scrap(m) { m.g.dispose(); for (const t of [m.tex.hide, m.tex.man]) { t?.dispose(); t?.image?.close?.(); } for (const t of m.cloth) dropCloth(t); made.delete(m.look); }
function trim() {
  const old = [...made.values()].filter((m) => !m.users).sort((a, b) => b.used - a.used); for (const m of old.filter((q) => isCustom(q.look) && !forge.pinned.has(q.look)).slice(SPARE)) scrap(m);
  for (const m of old.filter((q) => q.on && made.has(q.look)).slice(KEEP)) { m.tex.hide.dispose(); m.tex.man.dispose(); m.on = false; }
}
