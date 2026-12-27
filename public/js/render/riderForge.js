// One copy of each rider's body and paintings, shared by every horse that wears it. Built by workers while the menus are up, so the page never stops for one.
// Without forgeRiders() (dev pages, pictures) a rider is simply built on the spot.
import * as THREE from '/vendor/three/build/three.module.js';
import { buildRider } from './riderBuild.js';
import { texture } from './hides.js';
import { RIDERS } from '../shared/riders.js';
import { isCustom } from '../shared/builds.js';
import { TITAN, WILD } from './mounts.js';
const SIZE = { position: 3, normal: 3, color: 3, auv: 3, skinWeight: 4, skinIndex: 4, rough: 1 }, KEEP = 8; // paintings of riders nobody is using that stay on the graphics card
const made = new Map(), due = new Map(), idle = [], uploads = [], CREW = Math.max(1, Math.min(3, (globalThis.navigator?.hardwareConcurrency || 4) - 2)); let hands = 0; let queue = [], card = null, clock = 0, pumping = false;

function wrap(look, o) {
  const g = new THREE.BufferGeometry(); for (const k in o.at) g.setAttribute(k, new THREE.BufferAttribute(o.at[k], SIZE[k])); g.setIndex(new THREE.BufferAttribute(o.index, 1)); g.setDrawRange(...o.parts[0]);
  const m = { look, g, parts: o.parts, tex: { hide: texture(o.hide), man: texture(o.man) }, users: 0, on: false, used: 0 }; made.set(look, m); return m;
}
const settle = (look, m) => { const d = due.get(look); due.delete(look); d?.done(m); };
function next() { while (idle.length && queue.length) { const w = idle.pop(), look = queue.shift(); w.busy = look; w.postMessage(look); } }
function hire() {
  const w = new Worker(new URL('./riderWorker.js', import.meta.url), { type: 'module' }); w.busy = null; hands++;
  w.onmessage = ({ data: { look, o, error } }) => { if (error) console.warn('rider', look, error); w.busy = null; idle.push(w); settle(look, made.get(look) || (o ? wrap(look, o) : wrap(look, buildRider(look)))); next(); if (!queue.length && !due.size) for (const x of idle.splice(0)) { x.terminate(); hands--; } };
  w.onerror = () => { const l = w.busy; w.onerror = null; w.terminate(); hands--; if (idle.includes(w)) idle.splice(idle.indexOf(w), 1); if (l !== null) settle(l, made.get(l) || wrap(l, buildRider(l))); else while (queue.length && !idle.length) { const q = queue.shift(); settle(q, wrap(q, buildRider(q))); } }; // no workers here: the old way
  idle.push(w);
}
// Call once, as soon as the menus are up. gl = the big screen's renderer, so paintings can be sent to it one a frame.
export function forgeRiders(gl) {
  card = gl; if (typeof Worker === 'undefined' || queue.length || due.size) return;
  [...RIDERS.keys(), TITAN, WILD].forEach((look) => { if (made.has(look)) return; let done; const p = new Promise((r) => { done = r; }); due.set(look, { p, done }); queue.push(look); });
  if (!queue.length) return; for (let i = CREW; i--;) hire(); next();
}
// A body to wear: now if it is ready, otherwise as soon as it is. Never makes the page wait once forgeRiders() has been called.
export function claim(look, wear) {
  if (card && isCustom(look) && !made.has(look) && !due.has(look) && typeof Worker !== 'undefined') { let done; const p = new Promise((r) => { done = r; }); due.set(look, { p, done }); queue.unshift(look); if (!idle.length && hands < CREW) hire(); next(); } // somebody's own rider, seen for the first time
  let off = false, m = null; const go = (x) => { if (off) return; m = x; m.users++; send(m, () => { if (!off) wear(m); }); }, d = made.has(look) ? null : due.get(look);
  if (d) { const k = queue.indexOf(look); if (k > 0) queue.unshift(queue.splice(k, 1)[0]); d.p.then(go); } else go(made.get(look) || wrap(look, buildRider(look)));
  return () => { off = true; if (m) { m.users--; m.used = ++clock; m = null; trim(); } };
}
function send(m, done) { if (!card || m.on) return done(); m.used = ++clock; uploads.push([m.tex.hide], [m.tex.man, () => { m.on = true; done(); }]); if (!pumping) { pumping = true; requestAnimationFrame(pump); } }
function pump() { const u = uploads.shift(); if (!u) { pumping = false; return; } card.initTexture(u[0]); u[1]?.(); requestAnimationFrame(pump); }
function trim() { for (const m of [...made.values()].filter((q) => isCustom(q.look) && !q.users).sort((a, b) => b.used - a.used).slice(6)) { m.g.dispose(); m.tex.hide.dispose(); m.tex.man.dispose(); made.delete(m.look); } const spare = [...made.values()].filter((m) => m.on && !m.users).sort((a, b) => b.used - a.used); for (const m of spare.slice(KEEP)) { m.tex.hide.dispose(); m.tex.man.dispose(); m.on = false; } }
