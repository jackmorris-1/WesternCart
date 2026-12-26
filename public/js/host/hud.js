// Race HUD. One block per split-screen view. Text and classes are only written when the value changes,
// and everything that moves each frame moves by transform.
import { icon } from '../shared/icons.js';
import { ITEMS } from '../shared/items.js';
import { RIDERS } from '../shared/riders.js';
import { DRIFT_LV, OVERCOOK, E } from '../shared/world.js';
import { wrapAngle } from '../shared/track.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const suffix = (n) => (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
export const clock = (t) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${(Math.floor(s * 10) / 10).toFixed(1)}`; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Head-and-shoulders poster portrait, drawn from the rider's colours.
export function portrait(look) {
  const r = RIDERS[look] || RIDERS[0], ink = '#1c0f22';
  return `<svg viewBox="0 0 100 100" class="portrait" aria-hidden="true">
<path d="M8 104c2-22 18-31 42-31s40 9 42 31z" fill="${r.shirt}"/><path d="M40 74l10 14 10-14 8 3-18 27-18-27z" fill="#fff" opacity=".18"/>
<path d="M27 42c-2 14-2 26 3 33l8 2V44zM73 42c2 14 2 26-3 33l-8 2V44z" fill="${r.hair}"/>
<path d="M31 38h38v18c0 13-9 21-19 21s-19-8-19-21z" fill="${r.skin}"/><path d="M50 40h19v16c0 13-9 21-19 21z" fill="${ink}" opacity=".12"/>
<path d="M36 49l9 2M64 49l-9 2" stroke="${ink}" stroke-width="3" stroke-linecap="round"/><circle cx="41" cy="55" r="2.6" fill="${ink}"/><circle cx="59" cy="55" r="2.6" fill="${ink}"/>
<path d="M28 63c14 5 30 5 44 0-1 13-9 22-22 27-13-5-21-14-22-27z" fill="${r.color}"/><path d="M50 67c8 0 15-1 22-4-1 13-9 22-22 27z" fill="${ink}" opacity=".16"/>
<path d="M4 37c5 9 24 12 46 12s41-3 46-12c1-3-2-5-5-3-6 4-12 5-17 4C72 20 68 9 61 9c-5 0-7 4-11 4s-6-4-11-4c-7 0-11 11-13 29-5 1-11 0-17-4-3-2-6 0-5 3z" fill="${r.hat}"/>
<path d="M26.5 34c14 4 33 4 47 0l.8 5c-15 4-33.6 4-48.600 0z" fill="${r.color}"/><path d="M37 13c3 6 3 12 1 19" stroke="${ink}" stroke-width="2.5" fill="none" opacity=".25" stroke-linecap="round"/></svg>`;
}

// Track outline in a 0..1 box, start line at the bottom of the main straight like you'd see it from the air.
const maps = new Map();
export function trackMap(track) {
  const id = track.def.id; if (maps.has(id)) return maps.get(id);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < track.N; i++) { x0 = Math.min(x0, -track.x[i]); x1 = Math.max(x1, -track.x[i]); z0 = Math.min(z0, -track.z[i]); z1 = Math.max(z1, -track.z[i]); }
  const pad = 26, w = x1 - x0 + pad * 2, h = z1 - z0 + pad * 2; let d = '';
  for (let i = 0; i < track.N; i += 3) d += `${i ? 'L' : 'M'}${(-track.x[i] - x0 + pad).toFixed(1)} ${(-track.z[i] - z0 + pad).toFixed(1)}`;
  const a = track.place(0, -17), b = track.place(0, 17), P = (p) => `${(-p.x - x0 + pad).toFixed(1)} ${(-p.z - z0 + pad).toFixed(1)}`;
  const m = { w, h, X: (x) => (-x - x0 + pad) / w, Y: (z) => (-z - z0 + pad) / h,
    svg: `<svg viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}" class="map-svg" aria-hidden="true"><path class="map-edge" d="${d}Z"/><path class="map-road" d="${d}Z"/><path class="map-start" d="M${P(a)}L${P(b)}"/></svg>` };
  maps.set(id, m); return m;
}

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const play = (node, frames, opt) => { node._a?.cancel(); node._a = node.animate(calm.matches ? [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: frames.at(-1).opacity ?? 1 }] : frames, opt); return node._a; };
const OUT = 'cubic-bezier(.16,1,.3,1)';
const HIT = { snake: 'Snakebit!', tumble: 'Tumbleweed!', shoe: 'Horseshoe!', boom: 'Kaboom!', devil: 'Dust devil!', ram: 'Trampled!', train: 'Hit by the train!', cow: 'Holy cow!', cart: 'Mine cart!', goat: 'Goated!', bull: 'Bull!', ball: 'Wrecked!', wall: 'Splat!', kick: 'Kicked off!', slam: 'Slammed!' };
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
<div class="v-item"><div class="slot"><div class="reel"></div><div class="got"></div><b class="qty"></b></div>${keys ? `<kbd>${esc(keys.item)}</kbd>` : ''}</div>
<div class="v-info"><div class="lap"><span>Lap</span> <b>1</b><i>/${hud.world.laps}</i></div><div class="time">0:00.0</div></div>
${opt.tag ? `<div class="v-tag">${esc(rider.name)}</div>` : ''}
<div class="v-place"><b></b><sup></sup></div>
<div class="v-map"></div>
<div class="v-count"></div><div class="v-banner"><b></b><span></span></div><div class="v-call"></div>
<div class="v-wrong">Wrong way! Turn around</div>
<div class="v-warn"><i></i><span></span></div><div class="v-ahead"><i></i><span></span></div>
<div class="v-slide"><div class="bar"><u><i></i></u><u><i></i></u><u><i></i></u></div><span></span></div>
<div class="v-chain"></div><div class="v-kick"><span>${keys ? `Tap ${esc(keys.spur)} to kick` : 'Kick'}</span><u></u><u></u><u></u></div><div class="v-tap"><b>${keys ? `Tap ${esc(keys.spur)}!` : 'Tap! Tap! Tap!'}</b><div><i></i></div></div>
<div class="v-rev"><div class="gauge"><u></u><i></i></div><span></span></div></section>`);
    const q = (s) => this.el.querySelector(s);
    Object.assign(this, { slot: q('.slot'), got: q('.got'), qty: q('.qty'), lap: q('.lap b'), time: q('.time'), place: q('.v-place'), placeN: q('.v-place b'), placeS: q('.v-place sup'), count: q('.v-count'), banner: q('.v-banner'), call: q('.v-call'), wrong: q('.v-wrong'), warn: q('.v-warn'), ahead: q('.v-ahead'), slide: q('.v-slide'), segs: [...this.el.querySelectorAll('.v-slide .bar i')], slideTx: q('.v-slide span'), rev: q('.v-rev'), revI: q('.gauge i'), revTx: q('.v-rev span') });
    q('.reel').innerHTML = `<div>${[...ITEMS.slice(1), ITEMS[1]].map((it) => icon(it.id)).join('')}</div>`;
    hud.root.append(this.el);
    if (opt.map) this.map = new Map2(q('.v-map'), hud.world.track, hud.riders, this.i);
  }
  is(k, v) { if (this.c[k] === v) return false; this.c[k] = v; return true; }
  flag(node, name, on) { if (this.is(node.className.split(' ')[0] + name, on)) node.classList.toggle(name, on); }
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
    if (e.type === 'hit' && !me && e.by === this.i) return this.say(`Got ${name(e.i)}!`);
    if (!me) return;
    switch (e.type) {
      case 'hit': return this.say(e.by >= 0 && e.by !== this.i && e.k !== 'goat' ? `${HIT[e.k] || 'Ouch!'} ${name(e.by)} did that` : HIT[e.k] || 'Ouch!', 'bad');
      case 'apex': return this.say('Tight line!');
      case 'barrel': return this.say('Barrel!', 'bad');
      case 'jabhit': return this.say(`Booted ${name(e.j)}!`);
      case 'plunge': return this.say('Mind the gap!', 'bad');
      case 'mount': return this.say('Back in the saddle!');
      case 'clear': return;
      case 'stumble': return this.say({ snake: 'Snake bite!', shoe: 'Clanged!', tumble: 'Tumbleweed!', overcook: 'Held it too long!', goat: 'Goated!', kick: 'Booted!' }[e.k] || 'Tripped! Hit logs at a gallop', 'bad');
      case 'block': return this.say('Blocked!');
      case 'nope': return this.say('Nobody in range', 'bad');
      case 'buck': return this.say('Too early!', 'bad');
      case 'boost': { const t = { start: 'Flying start!', vault: 'Over the bulls!', trick: ['', 'Nice!', 'Double!', 'Triple!'][e.n] || 'Trick!', sling: 'Slingshot!' }[e.k] || (e.k === 'slide' && e.chain > 2 ? `Chain x${e.chain}!` : e.k === 'slide' && e.lv === 3 ? 'Perfect drift!' : ''); if (t) this.say(t); return; }
      case 'item': return play(this.slot, [{ transform: 'scale(1.35) rotate(-6deg)' }, { transform: 'scale(1)' }], { duration: 320, easing: OUT });
      case 'lap': return e.last ? this.big('Final lap', 'Give it everything') : this.say(`Lap ${e.lap}`);
      case 'finish': { const p = e.place || this.hud.world.racers[this.i].place; this.done = true; return this.big(p === 1 ? 'You win!' : `${p}${suffix(p)} place`, clock(this.hud.world.racers[this.i].finT), 1e4); }
    }
  }
  update(dt) {
    const w = this.hud.world, r = w.racers[this.i], T = w.track; if (!r) return;
    const counting = w.phase === 'count';
    if (this.is('place', r.place)) {
      const was = this.shown || r.place, up = r.place < was; this.shown = r.place; this.placeN.textContent = r.place; this.placeS.textContent = suffix(r.place); this.place.dataset.p = r.place < 4 ? r.place : 'n';
      if (was !== r.place) play(this.place, up ? [{ transform: 'scale(1.7) rotate(-9deg)' }, { transform: 'scale(.94) rotate(2deg)', offset: 0.5 }, { transform: 'none' }] : [{ transform: 'translateY(22%) scale(.8)' }, { transform: 'none' }], { duration: up ? 420 : 260, easing: OUT });
    }
    const lap = w.lap(r); if (this.is('lap', lap)) this.lap.textContent = lap;
    const t = clock(counting ? 0 : r.finT || w.time); if (this.is('time', t)) this.time.textContent = t;
    // Item slot
    const roll = r.rollT > 0; if (this.is('roll', roll)) this.slot.classList.toggle('rolling', roll);
    if (this.is('item', r.item)) { this.got.innerHTML = r.item ? icon(ITEMS[r.item].id) : ''; this.slot.classList.toggle('full', !!r.item); }
    if (this.is('qty', r.itemN)) this.qty.textContent = r.itemN > 1 ? r.itemN : '';
    if (this.is('trail', !!r.trail)) this.slot.classList.toggle('trailing', !!r.trail);
    const dn = r.down > 0 && r.spinT <= 0; if (this.is('down', dn)) this.el.querySelector('.v-tap').classList.toggle('on', dn);
    if (dn) { const f = Math.min(1, Math.round(r.grab * 30) / 30); if (this.is('grab', f)) this.el.querySelector('.v-tap i').style.transform = `scaleX(${f})`; }
    const kn = Math.floor(r.kick + 0.001), kk = r.down ? -1 : kn; if (this.is('kick', kk)) { const el = this.el.querySelector('.v-kick'); el.classList.toggle('off', kk < 0); el.querySelectorAll('u').forEach((u, i) => u.classList.toggle('on', i < kn)); }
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
    // Trouble from behind
    let kind = '', dist = 1e9;
    if (!r.finT) for (const e of w.ents) { if (e.owner === r.i) continue; const hunting = (e.type === E.SHOE && e.target === r.i) || (e.type === E.GOAT && e.target === r.i) || (e.type === E.DEVIL && (r.place === 1 || e.target === r.i)); if (!hunting) continue; const g = T.delta(e.s, r.s); if (e.type === E.DEVIL || (g > -4 && g < 160)) { const m = g < 0 ? g + T.length : g; if (m < dist) { dist = m; kind = e.type === E.SHOE ? 'horseshoe' : e.type === E.GOAT ? 'goat' : 'devil'; } } }
    if (this.is('warn', kind)) { this.warn.classList.toggle('on', !!kind); if (kind) { this.warn.firstChild.innerHTML = icon(kind); } }
    if (kind) { const m = Math.max(5, Math.round(dist / 5) * 5), near = dist < 45; if (this.is('warnm', kind + m)) this.warn.lastChild.textContent = `${kind === 'devil' ? 'Dust devil' : kind === 'goat' ? 'Goat! Swerve!' : 'Horseshoe'} ${m} m`; if (this.is('near', near)) this.warn.classList.toggle('near', near); }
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
