// Race HUD. One block per split-screen view. Text and classes are only written when the value changes,
// and everything that moves each frame moves by transform.
import { STUNTS } from '../shared/stunts.js';
import { icon, ICONS } from '../shared/icons.js';
import { ITEMS, BACKWARD } from '../shared/items.js';
import { threats } from '../shared/threats.js';
import { RIDERS, ARMS } from '../shared/riders.js';
import { DRIFT_LV, OVERCOOK } from '../shared/world.js';
import { wrapAngle } from '../shared/track.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const suffix = (n) => (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
export const clock = (t) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${(Math.floor(s * 10) / 10).toFixed(1)}`; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Head-and-shoulders poster portrait, drawn from the rider's colours.
const GLOW = ['#ff4a2a', '#ffd23a', '#3affc0', '#4ab8ff', '#c86aff', '#ff3a2a', '#ff6ac8', '#b8ff3a'];
const EYES = ['<path d="M30 50H70V58H30z"/>', '<path d="M32 46l14 9-3 5-13-6zM68 46l-14 9 3 5 13-6zM38 68l4 8 4-8zM46 68l4 8 4-8zM54 68l4 8 4-8z"/>', '<circle cx="50" cy="55" r="11"/>', '<path d="M37 44h7v26h-7zM56 44h7v26h-7z"/>', '<path d="M30 47l4-4 13 13-4 4zM43 43l4 4-13 13-4-4zM53 47l4-4 13 13-4 4zM66 43l4 4-13 13-4-4z"/>', '<path d="M32 47l14 3-2 11-12-2zM68 47l-14 3 2 11 12-2z"/>', '<path d="M30 44l20 13 20-13v9L50 67 30 53z"/>', '<path d="M36 43l5 5-5 5-5-5zM64 43l5 5-5 5-5-5zM50 52l5 5-5 5-5-5zM41 64l5 5-5 5-5-5zM59 64l5 5-5 5-5-5z"/>'];
const TOPS = { hat: (r) => `<path d="M2 33c14 7 30 9 48 9s34-2 48-9c-9 14-28 17-48 17S11 47 2 33z" fill="#160a12"/><path d="M29 38c1-19 5-29 21-29s20 10 21 29c-14 3-28 3-42 0z" fill="#160a12"/><path d="M29 33c14 3 28 3 42 0l.4 6c-14 3-28.400 3-42.800 0z" fill="${r.color}"/>` };
const HORNS = { 1: '<path d="M27 28C12 26 6 14 12 2c3 11 10 14 21 16zM73 28C88 26 94 14 88 2c-3 11-10 14-21 16z" fill="#f0dfb8"/>', 2: '<path d="M48 18L50-1l2 19z" fill="#3affc0"/>', 4: '<path d="M27 26L22-1l19 17zM73 26L78-1 59 16z" fill="#160a12"/>', 5: '<path d="M30 21l1-16 10 10zM45 14l5-15 5 15zM70 21L69 5 59 15z" fill="#f0dfb8"/>', 7: '<path d="M46 16L50-1l4 17zM33 22l-3-14 12 8zM67 22l3-14-12 8z" fill="#b8ff3a"/>' };
export function portrait(look) { // hood, mask, cloak: the same figure you ride as
  const i = RIDERS[look] ? look : 0, r = RIDERS[i], ink = '#160a12', kit = r.kit;
  return `<svg viewBox="0 0 100 100" class="portrait" aria-hidden="true">${HORNS[kit] || ''}
<path d="M4 104c2-20 14-29 26-33h40c12 4 24 13 26 33z" fill="${r.color}"/><path d="M4 104c2-20 14-29 26-33l8 33zM96 104c-2-20-14-29-26-33l-8 33z" fill="${ink}" opacity=".3"/><path d="M27 73l8 9 7-7 8 11 8-11 7 7 8-9-8-6H35z" fill="${ink}"/>
<path d="M50 12c21 0 30 17 29 38-1 16-11 30-29 34-18-4-28-18-29-34-1-21 8-38 29-38z" fill="${r.color}"/><path d="M50 12c21 0 30 17 29 38-1 16-11 30-29 34z" fill="${ink}" opacity=".22"/>
<path d="M50 26c15 0 22 11 22 25 0 13-8 24-22 28-14-4-22-15-22-28 0-14 7-25 22-25z" fill="${kit === 5 ? '#e8e2d4' : '#120a14'}"/><g fill="${GLOW[kit]}">${EYES[kit]}</g>${[0, 3, 6].includes(kit) ? TOPS.hat(r) : ''}</svg>`;
}

// Track outline in a 0..1 box, start line at the bottom of the main straight like you'd see it from the air.
const maps = new Map();
export function trackMap(track) {
  const id = track.def.id; if (maps.has(id)) return maps.get(id);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < track.N; i++) { x0 = Math.min(x0, -track.x[i]); x1 = Math.max(x1, -track.x[i]); z0 = Math.min(z0, -track.z[i]); z1 = Math.max(z1, -track.z[i]); }
  const pad = 26, w = x1 - x0 + pad * 2, h = z1 - z0 + pad * 2; let d = '';
  for (let i = 0; i < track.N; i += 3) d += `${i ? 'L' : 'M'}${(-track.x[i] - x0 + pad).toFixed(1)} ${(-track.z[i] - z0 + pad).toFixed(1)}`;
  let d2 = ''; for (const W of (track.ways || []).slice(1)) { const i0 = Math.round(W.s0 / track.ds), n = Math.round(W.span * track.N); for (let k = 0; k <= n; k += 3) { const i = (i0 + k) % track.N; d2 += `${k ? 'L' : 'M'}${(-W.x[i] - x0 + pad).toFixed(1)} ${(-W.z[i] - z0 + pad).toFixed(1)}`; } }
  const a = track.place(0, -17), b = track.place(0, 17), P = (p) => `${(-p.x - x0 + pad).toFixed(1)} ${(-p.z - z0 + pad).toFixed(1)}`;
  const m = { w, h, X: (x) => (-x - x0 + pad) / w, Y: (z) => (-z - z0 + pad) / h,
    svg: `<svg viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}" class="map-svg" aria-hidden="true"><path class="map-edge" d="${d}Z${d2}"/><path class="map-road" d="${d}Z${d2}"/><path class="map-start" d="M${P(a)}L${P(b)}"/></svg>` };
  maps.set(id, m); return m;
}

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const play = (node, frames, opt) => { node._a?.cancel(); node._a = node.animate(calm.matches ? [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: frames.at(-1).opacity ?? 1 }] : frames, opt); return node._a; };
const OUT = 'cubic-bezier(.16,1,.3,1)';
// The first time each big danger is coming up, say what to do about it.
const WARN = { sign: 'Mind the big sign!', drone: 'Shock nets! Stay off the rings!', tram: 'Runaway trams!', barrel: 'Runaway barrels!', claw: 'Mind the claw!', marlin: 'Swordfish! Stay off the red ring!', turbine: 'Loose engine wheels!', hook: 'Mind the hook!', cable: 'Live cables!', geyser: 'Geysers! Ride one for a lift!', flare: 'Salt spouts! Stay off the rings!', drum: 'Runaway drums!', lamp: 'Mind the big lantern!', axe: 'Time the axes!', chariot: 'Chariots! Dodge or jump!', moai: 'The heads fall over!', chomp: 'Dodge the snapping plants!', ballbug: 'Dodge the rolling bugs!', rock: 'Rolling rocks!', worm: 'Worms! Stay off the red ring!', bolt: 'Lightning! Stay off the rings!', stalactite: 'Falling rock! Stay off the rings!' };
const HIT = { snake: 'Snakebit!', tumble: 'Tumbleweed!', shoe: 'Horseshoe!', boom: 'Kaboom!', devil: 'Dust devil!', ram: 'Flattened!', train: 'Hit by the train!', cow: 'Holy cow!', cart: 'Mine cart!', goat: 'The goat got you!', bull: 'Bull!', ball: 'Wrecked!', wall: 'Splat!', kick: 'Knocked off!', slam: 'Slammed!', tree: 'Timber!', snowball: 'Snowballed!', boulder: 'Bowled over!', flood: 'Washed out!', axe: 'Chopped!', chariot: 'Run over!', moai: 'Head butted!', chomp: 'Chomped!', ballbug: 'Bug bowled!', rock: 'Rocked!', stalactite: 'Skewered!', bolt: 'Zapped!', worm: 'Wormed!', sign: 'Hit by the sign!', drone: 'Shock net!', tram: 'Hit by a tram!', barrel: 'Barrelled!', claw: 'Clawed!', marlin: 'Speared!', turbine: 'Hit by an engine!', hook: 'Hooked!', cable: 'Live wire!', flare: 'Salted!', drum: 'Drummed!', lamp: 'Lights out!', dragon: 'The dragon got you!' };
// Name tags for whatever is about to reach you. Hazards have no item art, so these are drawn here in the same thick ink.
const HAZ = { ball: '<circle cx="32" cy="34" r="22" fill="#9a8fa6"/><path d="M20 26l10 6-4 9M44 22l-6 9 8 8" fill="none"/>', beast: '<path d="M14 24C4 22 2 10 8 4c4 9 12 11 24 11S52 13 56 4c6 6 4 18-6 20l-4 22-14 14-14-14z" fill="#b5532a"/><path d="M22 28l6 4M42 28l-6 4M27 48h10" fill="none"/>', drop: '<path d="M38 3L12 36h16l-6 25 30-36H35z" fill="#ffe14a"/>', tree: '<path d="M32 3L54 42H10z" fill="#3f9a4a"/><path d="M27 42h10v18H27z" fill="#8a4a24"/>' };
const HAZ_AS = { snowball: 'ball', boulder: 'ball', ball: 'ball', bull: 'beast', cow: 'beast', cart: 'beast', worm: 'beast', strike: 'drop', tree: 'tree', log: 'tree' };
const CALLED = { devil: 'Dust devil', sixshooter: 'Bullets', gatling: 'Bullets', horseshoe: 'Horseshoe', tumbleweed: 'Tumbleweed', dynamite: 'Dynamite', goat: 'Goat', rocket: 'Rocket', keg: 'Powder keg', bullrun: 'Loose bull', flood: 'Flood', idol: 'Rolling idol', orecart: 'Runaway cart', tumblers: 'Tumbleweeds', stampede: 'Stampede', bolt: 'Lightning', avalanche: 'Avalanche', snowball: 'Snowball', boulder: 'Boulder', bull: 'Bull', cow: 'Cow', cart: 'Mine cart', ball: 'Wrecking ball', log: 'Log', tree: 'Falling tree', worm: 'Sandworm', strike: 'Lightning', axe: 'Axe', chariot: 'Chariot', moai: 'Stone head', chomp: 'Snapping plant', ballbug: 'Rolling bug', rock: 'Rolling rock', stalactite: 'Falling rock' };
const hazIcon = (id) => (ICONS.includes(id) ? icon(id) : `<svg class="ico" viewBox="-1 -1 66 66" aria-hidden="true"><g stroke="#24130c" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">${HAZ[HAZ_AS[id]] || HAZ.ball}</g></svg>`);
const short = (n) => String(n || '').split(' ')[0];

class Map2 {
  constructor(host, track, riders, you) {
    this.m = trackMap(track); this.el = el(`<div class="map" style="aspect-ratio:${this.m.w}/${this.m.h}">${this.m.svg}</div>`);
    this.dots = riders.map((r, i) => { const d = el(`<i class="dot${i === you ? ' you' : ''}" style="--c:${RIDERS[r.look]?.color}"></i>`); return d; });
    this.dots.forEach((d, i) => { if (i !== you) this.el.append(d); }); if (this.dots[you]) this.el.append(this.dots[you]);
    host.append(this.el); this.size();
  }
  size() { this.W = this.el.clientWidth; this.H = this.el.clientHeight; }
  update(poses) { for (let i = 0; i < this.dots.length; i++) { const p = poses[i]; if (p) this.dots[i].style.transform = `translate(${(this.m.X(p.x) * this.W).toFixed(1)}px,${(this.m.Y(p.z) * this.H).toFixed(1)}px)`; } }
}

class Board { // running order, rows slide to their new spot
  constructor(host, riders, title) {
    this.el = el(`<div class="board"><h3>${esc(title)}</h3><ol></ol></div>`); const ol = this.el.lastChild; ol.style.setProperty('--n', riders.length);
    this.rows = riders.map((r) => { const li = el(`<li style="--c:${RIDERS[r.look]?.color}"><b></b>${portrait(r.look)}<span>${esc(r.name)}</span><em></em></li>`); ol.append(li); return { li, n: li.children[0], t: li.children[3], place: 0, txt: '' }; });
    host.append(this.el);
  }
  update(world) { world.racers.forEach((r, i) => { const w = this.rows[i]; if (!w) return; if (w.place !== r.place) { w.place = r.place; w.n.textContent = r.place; w.li.style.transform = `translateY(${(r.place - 1) * 100}%)`; } const t = r.finT ? clock(r.finT) : `Lap ${world.lap(r)}`; if (t !== w.txt) { w.txt = t; w.t.textContent = t; } }); }
}

class View {
  constructor(hud, v, opt) {
    this.hud = hud; this.i = v.racer; this.c = {}; this.wrongT = 0; this.opt = opt;
    const rider = hud.riders[this.i], keys = opt.keys;
    this.el = el(`<section class="view" style="left:${v.x * 100}%;top:${v.y * 100}%;width:${v.w * 100}%;height:${v.h * 100}%;--c:${RIDERS[rider.look]?.color}">
<div class="v-item"><div class="slot"><div class="reel"></div><div class="got"></div><b class="qty"></b></div><div class="use">${[['up', 'item', 'ahead'], ['dn', 'back', 'behind']].map(([way, k, word]) => `<p class="${way}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${way === 'up' ? 'M12 21V5M5 11l7-7 7 7' : 'M12 3v16M5 13l7 7 7-7'}"/></svg>${keys ? `<kbd>${esc(keys[k])}</kbd>${word}` : `Swipe ${way === 'up' ? 'up' : 'down'}`}</p>`).join('')}</div></div>
<div class="v-info"><div class="lap"><span>Lap</span> <b>1</b><i>/${hud.world.laps}</i></div><div class="time">0:00.0</div></div>
${opt.tag ? `<div class="v-tag">${portrait(rider.look)}<b>${esc(rider.name)}</b></div>` : ''}
<div class="v-place"><b></b><sup></sup></div>
<div class="v-map"></div>
<div class="v-count"></div><div class="v-banner"><b></b><span></span></div><div class="v-call"></div>
<div class="v-wrong">Wrong way! Turn around</div>
${['left', 'mid', 'right'].map((k) => `<div class="v-warn ${k}"><i></i><b></b><span></span></div>`).join('')}<div class="v-ahead"><i></i><span></span></div>
<div class="v-slide"><div class="bar"><u><i></i></u><u><i></i></u><u><i></i></u></div><span></span></div>
<div class="v-chain"></div><div class="v-kick"><span>${keys ? `Tap ${esc(keys.spur)} to kick` : 'Kick'}</span><u><i></i></u><u><i></i></u><u><i></i></u></div><div class="v-tap"><b></b><div><i></i></div></div>
<div class="v-rev"><div class="gauge"><u></u><i></i></div><span></span></div></section>`);
    const q = (s) => this.el.querySelector(s);
    Object.assign(this, { slot: q('.slot'), got: q('.got'), qty: q('.qty'), lap: q('.lap b'), time: q('.time'), place: q('.v-place'), placeN: q('.v-place b'), placeS: q('.v-place sup'), count: q('.v-count'), banner: q('.v-banner'), call: q('.v-call'), wrong: q('.v-wrong'), tags: [...this.el.querySelectorAll('.v-warn')].map((node) => ({ node, pic: node.children[0], name: node.children[1], far: node.children[2], c: {}, until: 0 })), ahead: q('.v-ahead'), slide: q('.v-slide'), kicks: [...this.el.querySelectorAll('.v-kick i')], segs: [...this.el.querySelectorAll('.v-slide .bar i')], slideTx: q('.v-slide span'), rev: q('.v-rev'), revI: q('.gauge i'), revTx: q('.v-rev span') });
    q('.reel').innerHTML = `<div>${[...ITEMS.slice(1), ITEMS[1]].map((it) => icon(it.id)).join('')}</div>`;
    hud.root.append(this.el);
    if (opt.map) this.map = new Map2(q('.v-map'), hud.world.track, hud.riders, this.i);
  }
  is(k, v) { if (this.c[k] === v) return false; this.c[k] = v; return true; }
  flag(node, name, on) { if (this.is(node.className.split(' ')[0] + name, on)) node.classList.toggle(name, on); }
  near(T, r) { // the next danger within a few strides, if it's one that needs explaining
    for (const h of T.hazards) { const w = WARN[h.look || (h.type === 'worms' ? 'worm' : '')]; if (!w) continue; const a = h.at ? h.at[0] * T.length : h.s0 ?? h.s, b = h.at ? h.at[h.at.length - 1] * T.length : h.s1 ?? a, q = T.delta(r.s, a); if ((q > 0 && q < 75) || (q <= 0 && T.delta(r.s, b) > 0)) return w; }
    return '';
  }
  say(text, tone = 'good') {
    this.call.textContent = text; this.call.dataset.tone = tone;
    play(this.call, [{ opacity: 0, transform: 'translate(-50%,60%) scale(.6) rotate(-3deg)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1.08) rotate(-3deg)', offset: 0.12 }, { opacity: 1, transform: 'translate(-50%,0) scale(1) rotate(-3deg)', offset: 0.2 }, { opacity: 1, transform: 'translate(-50%,-10%) scale(1) rotate(-3deg)', offset: 0.78 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.96) rotate(-3deg)' }], { duration: 1500, easing: 'linear' });
  }
  big(text, sub, ms = 2200) {
    this.call._a?.cancel();
    this.banner.firstChild.textContent = text; this.banner.lastChild.textContent = sub || '';
    play(this.banner, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(1.7) rotate(-4deg)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1) rotate(-4deg)', offset: 0.1, easing: 'linear' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.04) rotate(-4deg)', offset: 0.86 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.04) rotate(-4deg)' }], { duration: ms, easing: OUT, fill: ms > 9e3 ? 'forwards' : 'none' });
  }
  num(text, go) {
    this.count.textContent = text; this.count.classList.toggle('go', !!go);
    play(this.count, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(2.1)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.18, easing: 'linear' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(.96)', offset: 0.7 }, { opacity: 0, transform: `translate(-50%,-50%) scale(${go ? 1.5 : 0.7})` }], { duration: go ? 1100 : 950, easing: OUT });
  }
  event(e) {
    if (this.done) return; const me = e.i === this.i, name = (k) => short(this.hud.riders[k]?.name);
    if (e.type === 'count') return this.num(e.n);
    if (e.type === 'go') return this.num('Go!', true);
    if (e.type === 'use' && e.to === this.i && !me && ITEMS[e.item]?.id === 'lasso') return this.say(`Roped by ${name(e.i)}`, 'bad');
    if (e.type === 'cancel' && (me || e.j === this.i)) return this.say('Blocked!');
    if (e.type === 'hit' && !me && e.by === this.i) return this.say(`Got ${name(e.i)}!`);
    if (e.type === 'stumble' && !me && e.by === this.i && e.k !== 'kick') return this.say(`Got ${name(e.i)}!`);
    if (!me) return;
    switch (e.type) {
      case 'hit': return this.say(e.by >= 0 && e.by !== this.i ? `${HIT[e.k] || 'Ouch!'} ${name(e.by)} did that` : HIT[e.k] || 'Ouch!', 'bad');
      case 'parry': return this.say('Parried!');
      case 'boing': return this.say('Boing!');
      case 'apex': return this.say('Tight line!');
      case 'trick': return this.say(STUNTS[e.k]?.name || 'Trick!');
      case 'barrel': return this.say('Barrel!', 'bad');
      case 'jabhit': return this.say(`${ARMS[this.hud.riders[this.i]?.look]?.did || 'Hit'} ${name(e.j)}!`);
      case 'plunge': return this.say('Mind the gap!', 'bad');
      case 'mount': return this.say('Back in the saddle!');
      case 'clear': return;
      case 'stumble': if (e.k === 'kick' && e.by >= 0) return this.say(`${ARMS[this.hud.riders[e.by]?.look]?.did || 'Hit'} by ${name(e.by)}!`, 'bad'); return this.say({ snake: 'Snake bite!', shoe: 'Clanged!', tumble: 'Tumbleweed!', overcook: 'Held it too long!', shot: 'Shot up!', blast: 'Blasted!', kick: 'Booted!', lasso: 'Roped back!', lava: 'Hot hooves!', slam: 'Slammed!' }[e.k] || (e.k !== 'log' && HIT[e.k]) || 'Tripped! Hit logs at a gallop', 'bad');
      case 'twin': return this.say('Your twin took that one!');
      case 'netted': return this.say('Netted!', 'bad');
      case 'splash': if (e.k === 'pool') return this.say('Broken crust!', 'bad'); return;
      case 'spur': return this.gotKick(e.n);
      case 'dry': return this.say('No kicks! Drift to earn one', 'bad');
      case 'shot': return this.say('Under fire! Swerve!', 'bad');
      case 'block': return this.say('Blocked!');
      case 'nope': return this.say('Nobody in range', 'bad');
      case 'buck': return this.say('Too early!', 'bad');
      case 'boost': { const t = { start: 'Flying start!', vault: 'Over the bulls!', trick: ['', '', 'Double trick!', 'Triple trick!'][e.n] || '', sling: 'Slingshot!', draft: 'Slipstream!', recoil: 'Kaboom, go!' }[e.k] || (e.k === 'slide' && e.chain > 2 ? `Chain x${e.chain}!` : e.k === 'slide' && e.lv === 3 ? 'Perfect drift!' : ''); if (t) this.say(t); return; }
      case 'item': return play(this.slot, [{ transform: 'scale(1.35) rotate(-6deg)' }, { transform: 'scale(1)' }], { duration: 320, easing: OUT });
      case 'lap': return e.last ? this.big('Final lap', 'Give it everything') : this.say(`Lap ${e.lap}`);
      case 'finish': { const p = e.place || this.hud.world.racers[this.i].place; this.done = true; return this.big(p === 1 ? 'You win!' : `${p}${suffix(p)} place`, clock(this.hud.world.racers[this.i].finT), 1e4); }
    }
  }
  // A tag lingers a moment after its threat goes, so it never flickers. Everything is bucketed, so it only touches the page when it changes.
  tag(g, t, now) {
    const c = g.c, put = (k, v) => c[k] !== v && ((c[k] = v), true); if (g.until > now + 1) g.until = 0;
    if (!t) { if (now > g.until && put('on', false)) { g.node.classList.remove('on', 'hot'); c.hot = c.what = undefined; } return; } g.until = now + 0.22;
    const rider = t.kind === 'rider', who = rider ? this.hud.riders[t.id] : null, id = rider ? t.id : t.look || t.id;
    if (put('what', t.kind + id)) { g.pic.innerHTML = rider ? portrait(who?.look) : t.kind === 'item' ? icon(t.id) : hazIcon(t.id); g.node.style.setProperty('--tc', rider ? RIDERS[who?.look]?.color || '#fffaf2' : 'var(--red)'); g.node.classList.toggle('thing', !rider); c.txt = undefined; }
    const k = this.opt.keys?.jab, key = k ? ` ${t.side < 0 ? k[0] : t.side > 0 ? k[1] : k.join(' or ')}` : '', bang = t.id === 'bolt' || t.id === 'dynamite' || t.id === 'keg';
    const txt = t.hot ? `${rider ? 'Hit back!' : 'Swat it!'}${key}` : bang && t.eta < (t.id === 'bolt' ? 0.45 : 0.9) ? 'Get clear!' : rider ? short(who?.name) : CALLED[id] || CALLED[t.id] || 'Look out!'; if (put('txt', txt)) g.name.textContent = txt;
    const m = Math.round(t.gap), far = t.hot || m < 3 ? '' : `${m > 20 ? Math.round(m / 5) * 5 : m} m`; if (put('far', far)) g.far.textContent = far;
    const f = rider ? 1 - t.gap / 25 : 1 - t.eta / 2, size = t.hot ? 1.3 : 0.8 + Math.round(Math.max(0, Math.min(1, f)) * 8) * 0.05; if (put('size', size)) g.node.style.setProperty('--z', size.toFixed(2));
    if (put('hot', t.hot)) { g.node.classList.toggle('hot', t.hot); if (t.hot) this.hud.onHot?.(); } if (put('on', true)) g.node.classList.add('on');
  }
  gotKick(n) { const u = this.el.querySelectorAll('.v-kick u')[n - 1]; if (u) play(u, [{ scale: '1' }, { scale: '2.1' }, { scale: '1' }], { duration: 420, easing: OUT }); }
  update(dt) {
    const w = this.hud.world, r = w.racers[this.i], T = w.track; if (!r) return;
    const counting = w.phase === 'count';
    if (this.is('counting', counting)) this.el.classList.toggle('counting', counting);
    if (this.is('place', r.place)) {
      const was = this.shown || r.place, up = r.place < was; this.shown = r.place; this.placeN.textContent = r.place; this.placeS.textContent = suffix(r.place); this.place.dataset.p = r.place < 4 ? r.place : 'n';
      if (was !== r.place) play(this.place, up ? [{ transform: 'scale(1.7) rotate(-9deg)' }, { transform: 'scale(.94) rotate(2deg)', offset: 0.5 }, { transform: 'none' }] : [{ transform: 'translateY(22%) scale(.8)' }, { transform: 'none' }], { duration: up ? 420 : 260, easing: OUT });
    }
    // First time into new country, one line on how to ride it.
    if (!counting && !r.finT && T.gusty[r.idx % T.N] && this.seen?.has('Big wind! Drift to hold your line')) { const g = T.gust(w.time), n = Math.floor(w.time / 5.4); if (g.warn && this.gustN !== n) { this.gustN = n; this.say(g.side > 0 ? 'Wind blowing right!' : 'Wind blowing left!'); } }
    { const q = counting || r.finT ? '' : w.rule?.say?.(w, r) || ''; if (q && q !== this.ruled) this.say(q); this.ruled = q; } // what this course's own rule wants to tell you
    if (!counting && !r.finT && r.prog > 0 && r.air <= 0) { const z = T.wet[r.idx % T.N] ? 'Stay in the bright water!' : T.gusty[r.idx % T.N] ? 'Big wind! Drift to hold your line' : T.icy(r.s, r.d) ? 'Ice! Drift to grip' : T.bio.green[r.idx % T.N] > 0.8 && T.def.id === 'river' ? 'Dodge the falling trees!' : (this.near(T, r) || ''); if (z && !(this.seen ||= new Set()).has(z)) { this.seen.add(z); this.say(z); } }
    const lap = w.lap(r); if (this.is('lap', lap)) this.lap.textContent = lap;
    const t = clock(counting ? 0 : r.finT || w.time); if (this.is('time', t)) this.time.textContent = t;
    // Item slot
    const roll = r.rollT > 0; if (this.is('roll', roll)) this.slot.classList.toggle('rolling', roll);
    if (this.is('item', r.item)) { this.got.innerHTML = r.item ? icon(ITEMS[r.item].id) : ''; this.slot.classList.toggle('full', !!r.item); }
    if (this.is('aft', r.item > 0 && BACKWARD.has(ITEMS[r.item]?.id))) this.slot.parentNode.classList.toggle('two', this.c.aft);
    if (this.is('qty', r.itemN)) this.qty.textContent = r.itemN > 1 ? r.itemN : '';
    if (this.is('trail', !!r.trail)) this.slot.classList.toggle('trailing', !!r.trail);
    const dn = r.down > 0 && r.spinT <= 0 ? 1 : r.lassoT > 0 ? 2 : 0; if (this.is('down', dn)) { const v = this.el.querySelector('.v-tap'), k = this.opt.keys ? ` ${this.opt.keys.spur}` : ''; v.classList.toggle('on', !!dn); v.classList.toggle('reel', dn > 1); if (dn) v.firstChild.textContent = dn > 1 ? `Tap${k} to reel in!` : `Tap${k} to climb back on!`; }
    if (dn) { const f = Math.min(1, Math.round((dn > 1 ? r.reel : r.grab) * 30) / 30); if (this.is('grab', f)) this.el.querySelector('.v-tap i').style.transform = `scaleX(${f})`; }
    const kn = Math.floor(r.kick + 0.001), kk = r.down ? -1 : kn; if (this.is('kick', kk)) { const el = this.el.querySelector('.v-kick'); el.classList.toggle('off', kk < 0); el.querySelectorAll('u').forEach((u, i) => u.classList.toggle('on', i < kn)); }
    { const f = Math.round(r.kick * 20) / 20; if (this.is('kickf', f)) this.kicks.forEach((n, i) => { n.style.transform = `scaleX(${Math.max(0, Math.min(1, f - i))})`; }); }
    const ch = r.chain > 1 ? `x${r.chain}` : ''; if (this.is('chain', ch)) this.el.querySelector('.v-chain').textContent = ch;
    // Slide charge: three segments, each a boost level
    const sliding = r.drift !== 0; if (this.is('sliding', sliding)) this.slide.classList.toggle('on', sliding);
    if (sliding) {
      const lv = r.charge >= DRIFT_LV[2] ? 3 : r.charge >= DRIFT_LV[1] ? 2 : r.charge >= DRIFT_LV[0] ? 1 : 0;
      for (let k = 0; k < 3; k++) { const a = k ? DRIFT_LV[k - 1] : 0, f = Math.round(Math.max(0, Math.min(1, (r.charge - a) / (DRIFT_LV[k] - a))) * 50) / 50; if (this.is('seg' + k, f)) this.segs[k].style.transform = `scaleX(${f})`; }
      if (this.is('lv', lv)) { this.slide.dataset.lv = lv; if (lv) play(this.slide, [{ transform: 'translateX(-50%) scale(1.22)' }, { transform: 'translateX(-50%) scale(1)' }], { duration: 240, easing: OUT }); this.slideTx.textContent = lv === 3 ? 'Let go!' : ''; } { const hot = r.charge > OVERCOOK - 0.4; if (this.is('hot', hot)) this.slide.classList.toggle('hot', hot); }
    } else this.c.lv = undefined;
    // Start charge: good if spurs are held for the last second before the off
    const rev = counting && w.count < 3.1; if (this.is('rev', rev)) this.rev.classList.toggle('on', rev);
    if (rev) {
      const at = r.hold > 0 ? r.hold + w.count : 0, st = !r.hold ? 'wait' : at < 1.15 ? 'good' : at > 2.2 ? 'bad' : 'early';
      if (this.is('revst', st)) { this.rev.dataset.st = st; this.revTx.textContent = { wait: `Hold ${this.opt.keys ? this.opt.keys.spur : 'Slide'} as 1 shows`, good: 'Perfect, keep holding!', early: 'A touch early', bad: 'Too early! Let go' }[st]; }
      const f = Math.round(Math.min(1, r.hold / 2.4) * 60) / 60; if (this.is('revf', f)) this.revI.style.transform = `scaleX(${f})`;
    }
    // Wrong way
    const back = w.phase === 'race' && !r.finT && r.spinT <= 0 && Math.abs(wrapAngle(r.vyaw - T.yaw[r.idx % T.N])) > 1.9; this.wrongT = back ? this.wrongT + dt : 0;
    const wr = this.wrongT > 0.7; if (this.is('wr', wr)) this.wrong.classList.toggle('on', wr);
    // Trouble closing in: one tag each for left, right and dead behind (or dead ahead)
    const near = threats(w, this.i), now = w.time; this.tag(this.tags[0], near.find((t) => t.side < 0), now); this.tag(this.tags[1], near.find((t) => !t.side), now); this.tag(this.tags[2], near.find((t) => t.side > 0), now);
    let ah = ''; if (w.phase === 'race' && !r.finT) for (const p of this.hud.trains) { const g = T.delta(r.s, p.s); if (g > 0 && g < 170 && (p.running ? p.back < 14 : p.warn < 3.2)) ah = p.running ? 'Train crossing!' : 'Train coming!'; }
    if (this.is('ahead', ah)) { this.ahead.classList.toggle('on', !!ah); if (ah) this.ahead.lastChild.textContent = ah; }
  }
}

export class Hud {
  constructor(root) { this.root = root; this.views = []; addEventListener('resize', () => this.resize()); }
  setup({ world, riders, views, spare, keys }) {
    this.clear(); this.world = world; this.riders = riders; this.trains = [];
    const n = views.length, watch = views[0]?.director; this.root.dataset.n = n; this.root.classList.toggle('many', n > 2);
    if (watch) { this.board = new Board(this.root, riders, 'Running order'); this.board.el.classList.add('side'); const h = el('<div class="solo-map"></div>'); this.root.append(h); this.map = new Map2(h, world.track, riders, -1); this.dir = el('<div class="v-count"></div>'); this.root.append(this.dir); return; }
    this.views = views.map((v) => new View(this, v, { map: !spare, tag: n > 1, keys: keys?.[riders[v.racer].id] }));
    if (spare) { const c = el(`<div class="spare" style="left:${spare.x * 100}%;top:${spare.y * 100}%;width:${spare.w * 100}%;height:${spare.h * 100}%"><div class="solo-map"></div></div>`); this.root.append(c); this.map = new Map2(c.firstChild, world.track, riders, -1); this.board = new Board(c, riders, 'Running order'); }
    for (const v of views) { if (v.x > 0.001) this.root.append(el(`<i class="cut v" style="left:${v.x * 100}%;top:${v.y * 100}%;height:${v.h * 100}%"></i>`)); if (v.y > 0.001) this.root.append(el(`<i class="cut h" style="left:${v.x * 100}%;top:${v.y * 100}%;width:${v.w * 100}%"></i>`)); }
    this.resize();
  }
  resize() { this.map?.size(); for (const v of this.views) v.map?.size(); }
  update(poses, dt, events) {
    if (!this.world) return; const w = this.world, intro = w.phase === 'count' && w.count > 3.4; if (intro !== this.intro) { this.intro = intro; this.root.classList.toggle('intro', intro); }
    this.trains.length = 0; for (const h of w.track.hazards) if (h.type === 'train') this.trains.push(...w.track.hazardParts(h, w.time));
    for (const e of events || []) { for (const v of this.views) v.event(e); if (this.dir && (e.type === 'count' || e.type === 'go')) { const go = e.type === 'go'; this.dir.textContent = go ? 'Go!' : e.n; play(this.dir, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(2)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.18 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.8)' }], { duration: 950, easing: OUT }); } }
    for (const v of this.views) { v.update(dt); v.map?.update(poses); }
    this.map?.update(poses); if ((this.tick = (this.tick || 0) + 1) % 6 === 0) this.board?.update(w);
  }
  clear() { this.root.textContent = ''; this.views = []; this.map = this.board = this.dir = this.world = null; }
}
