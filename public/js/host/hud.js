// Race HUD. One block per split-screen view. Text and classes are only written when the value changes,
// and everything that moves each frame moves by transform.
import { icon, portrait, tint } from '../shared/icons.js';
import { ITEMS } from '../shared/items.js';
import { DRIFT_LV, E } from '../shared/world.js';
import { wrapAngle } from '../shared/track.js';
import { Coach, cueFor, useOf } from '../play/coach.js';
export { portrait, tint };

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const suffix = (n) => (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
export const clock = (t) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${(Math.floor(s * 10) / 10).toFixed(1)}`; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const branches = (track) => (track.paths || []).slice(1).filter((p) => p && p.x && p.N);

// The trail from the air, drawn in a box whose longer side is 100 units, start line marked. Other ways round are drawn
// thinner, shortcuts dashed. Secret trails are only a faint trace with no name: worth wondering about, not given away.
const maps = new Map();
export function trackMap(track) {
  const id = track.def.id, old = maps.get(id); if (old && old.N === track.N) return old;
  const extra = branches(track); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of [track, ...extra]) for (let i = 0; i < p.N; i++) { x0 = Math.min(x0, -p.x[i]); x1 = Math.max(x1, -p.x[i]); z0 = Math.min(z0, -p.z[i]); z1 = Math.max(z1, -p.z[i]); }
  const k = 90 / Math.max(x1 - x0, z1 - z0), pad = 5, w = (x1 - x0) * k + pad * 2, h = (z1 - z0) * k + pad * 2, X = (x) => (-x - x0) * k + pad, Y = (z) => (-z - z0) * k + pad;
  const line = (p, loop) => { const step = Math.max(1, Math.round(p.N / (loop ? 260 : 60))); let d = ''; for (let i = 0; i < p.N; i += step) d += `${i ? 'L' : 'M'}${X(p.x[i]).toFixed(1)} ${Y(p.z[i]).toFixed(1)}`; if (!loop) d += `L${X(p.x[p.N - 1]).toFixed(1)} ${Y(p.z[p.N - 1]).toFixed(1)}`; return loop ? d + 'Z' : d; };
  const d = line(track, true), more = extra.map((p) => ({ d: line(p, false), kind: p.type === 'shortcut' ? 'cut' : p.type === 'secret' ? 'secret' : 'way' })), tx = track.tx[0], tz = track.tz[0], sx = X(track.x[0]), sy = Y(track.z[0]), t = 5; // the start line runs across the trail
  const m = { N: track.N, w, h, X: (x) => X(x) / w, Y: (z) => Y(z) / h, routes: extra.filter((p) => p.type === 'route'), cuts: extra.filter((p) => p.type === 'shortcut'),
    svg: `<svg viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}" class="map-svg" aria-hidden="true">${more.map((b) => `<path class="map-edge b ${b.kind}" d="${b.d}"/>`).join('')}<path class="map-edge" d="${d}"/>${more.map((b) => `<path class="map-road ${b.kind}" d="${b.d}"/>`).join('')}<path class="map-road" d="${d}"/><path class="map-start" d="M${(sx - tz * t).toFixed(1)} ${(sy + tx * t).toFixed(1)}L${(sx + tz * t).toFixed(1)} ${(sy - tx * t).toFixed(1)}"/></svg>` };
  maps.set(id, m); return m;
}

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const play = (node, frames, opt) => { node._a?.cancel(); node._a = node.animate(calm.matches ? [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: frames.at(-1).opacity ?? 1 }] : frames, opt); return node._a; };
const OUT = 'cubic-bezier(.16,1,.3,1)';
export const HIT = { snake: 'Snakebit', tumble: 'Tripped by a tumbleweed', shoe: 'Hit by a horseshoe', boom: 'Blown up', devil: 'Caught by the dust devil', ram: 'Trampled', train: 'Hit by the train', cow: 'You hit a cow', cart: 'Hit by a mine cart', six: 'You got shot', shot: 'You got shot', sixshooter: 'You got shot', gun: 'You got shot', shotgun: 'Blasted', horde: 'Trampled by longhorns', stampede: 'Trampled by longhorns', buffalo: 'Trampled by buffalo', rock: 'Hit by a boulder', log: 'Hit by a log' };
export const BOOST = { start: 'Flying start', draft: 'Slipstream', trick: 'Trick boost', sling: 'Slingshot' };
const short = (n) => String(n || '').split(' ')[0];

class Map2 {
  constructor(host, track, riders, you) {
    this.m = trackMap(track); this.el = el(`<div class="map" style="aspect-ratio:${this.m.w}/${this.m.h}">${this.m.svg}</div>`);
    this.dots = riders.map((r, i) => el(`<i class="dot${i === you ? ' you' : ''}" style="--c:${tint(r.look)}"></i>`));
    this.dots.forEach((d, i) => { if (i !== you) this.el.append(d); }); if (this.dots[you]) this.el.append(this.dots[you]);
    host.append(this.el); this.size();
  }
  size() { this.W = this.el.clientWidth; this.H = this.el.clientHeight; }
  update(poses) { for (let i = 0; i < this.dots.length; i++) { const p = poses[i]; if (p) this.dots[i].style.transform = `translate(${(this.m.X(p.x) * this.W).toFixed(1)}px,${(this.m.Y(p.z) * this.H).toFixed(1)}px)`; } }
}

class Board { // running order, rows slide to their new spot
  constructor(host, riders) {
    this.el = el('<div class="board"><ol></ol></div>'); const ol = this.el.lastChild; ol.style.setProperty('--n', riders.length);
    this.rows = riders.map((r) => { const li = el(`<li style="--c:${tint(r.look)}"><b></b>${portrait(r.look)}<span>${esc(r.name)}</span><em></em></li>`); ol.append(li); return { li, n: li.children[0], t: li.children[3], place: 0, txt: '' }; });
    host.append(this.el);
  }
  update(world) { world.racers.forEach((r, i) => { const w = this.rows[i]; if (!w) return; if (w.place !== r.place) { w.place = r.place; w.n.textContent = r.place; w.li.style.transform = `translateY(${(r.place - 1) * 100}%)`; } const t = r.finT ? clock(r.finT) : `Lap ${world.lap(r)}`; if (t !== w.txt) { w.txt = t; w.t.textContent = t; } }); }
}

class View {
  constructor(hud, v, opt) {
    this.hud = hud; this.i = v.racer; this.c = {}; this.wrongT = 0; this.opt = opt; this.path = 0; this.wet = 0;
    const rider = hud.riders[this.i], keys = opt.keys, bars = '<u><i></i></u><u><i></i></u><u><i></i></u>';
    this.el = el(`<section class="view" style="left:${v.x * 100}%;top:${v.y * 100}%;width:${v.w * 100}%;height:${v.h * 100}%;--c:${tint(rider.look)}">
<div class="v-item"><div class="slot"><div class="reel"></div><div class="got"></div><b class="qty"></b></div><div class="v-use">${keys ? `<kbd>${esc(keys.item)}</kbd>` : ''}<p><b></b><span></span></p></div></div>
<div class="v-info"><div class="lap">Lap <b>1</b> of ${hud.world.laps}</div><div class="time">0:00.0</div></div>
${opt.tag ? `<div class="v-tag">${esc(rider.name)}</div>` : ''}
<div class="v-low"><div class="v-place"><b></b><sup></sup></div><div class="v-kick"><span>${keys ? `<kbd>${esc(keys.kick)}</kbd> ` : ''}Kick</span><div>${bars}</div></div></div>
<div class="v-map"></div>
<div class="v-count"></div><div class="v-banner"><b></b><span></span></div>
<div class="v-top"><div class="v-wrong">Wrong way. Turn around</div><div class="v-ahead"><span></span></div><div class="v-sign"><i>${icon('back')}</i><p><b></b><span></span></p></div><div class="v-coach" role="status"><p></p></div></div>
<div class="v-call"><b></b></div>
<div class="v-warn"><i></i><span></span></div>
<div class="v-slide"><span></span><div class="bar">${bars}</div></div>
<div class="v-rev"><span></span><div class="gauge"><u></u><i></i></div></div></section>`);
    const q = (s) => this.el.querySelector(s);
    Object.assign(this, { slot: q('.slot'), got: q('.got'), qty: q('.qty'), useEl: q('.v-use'), useN: q('.v-use p b'), useT: q('.v-use p span'), lap: q('.lap b'), time: q('.time'), place: q('.v-place'), placeN: q('.v-place b'), placeS: q('.v-place sup'), count: q('.v-count'), banner: q('.v-banner'), call: q('.v-call'), callT: q('.v-call b'), wrong: q('.v-wrong'), warn: q('.v-warn'), ahead: q('.v-ahead'), sign: q('.v-sign'), signN: q('.v-sign p b'), signT: q('.v-sign p span'), slide: q('.v-slide'), segs: [...this.el.querySelectorAll('.v-slide .bar i')], slideTx: q('.v-slide span'), kick: q('.v-kick'), kicks: [...this.el.querySelectorAll('.v-kick i')], rev: q('.v-rev'), revI: q('.gauge i'), revTx: q('.v-rev span'), coachEl: q('.v-coach'), coachT: q('.v-coach p') });
    q('.reel').innerHTML = `<div>${[...ITEMS.slice(1), ITEMS[1]].map((it) => icon(it.id)).join('')}</div>`; this.slot.style.setProperty('--n', ITEMS.length - 1);
    hud.root.append(this.el);
    if (opt.map) this.map = new Map2(q('.v-map'), hud.world.track, hud.riders, this.i);
    if (keys && opt.lessons) { const [l, r] = keys.steer, J = keys.spur; this.coach = new Coach({ known: opt.lessons.known, save: opt.lessons.save, words: (id, s) => ({ steer: `Hold [${l}] or [${r}] to steer. Your horse runs by itself`, item: `Press [${keys.item}] to use your ${ITEMS[s.item].name.toLowerCase()}`, jump: `${s.cue === 'log' ? 'Log' : 'Barrels'} ahead. Tap [${J}] to jump`, kick: `Press [${keys.kick}] to kick your horse and go faster`, slide: s.level > 0 ? `Now let go of [${J}] for a burst` : s.drift ? `Keep holding [${J}] round the bend` : `In a bend, steer and hold [${J}] to slide` })[id] }); }
  }
  is(k, v) { if (this.c[k] === v) return false; this.c[k] = v; return true; }
  say(text, tone = 'good') {
    this.callT.textContent = text; this.call.dataset.tone = tone;
    play(this.call, [{ opacity: 0, transform: 'translateX(-50%) scale(1.25)' }, { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.09 }, { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.86 }, { opacity: 0, transform: 'translateX(-50%) scale(1)' }], { duration: tone === 'big' ? 2300 : 1500, easing: 'linear' });
  }
  big(text, sub, ms = 2200) {
    this.call._a?.cancel(); this.banner.firstChild.textContent = text; this.banner.lastChild.textContent = sub || '';
    play(this.banner, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(1.35)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.08, easing: 'linear' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.03)', offset: 0.88 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.03)' }], { duration: ms, easing: OUT, fill: ms > 9e3 ? 'forwards' : 'none' });
  }
  num(text, go) {
    this.count.textContent = text; this.count.classList.toggle('go', !!go);
    play(this.count, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(1.9)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.16, easing: 'linear' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(.97)', offset: 0.72 }, { opacity: 0, transform: `translate(-50%,-50%) scale(${go ? 1.3 : 0.85})` }], { duration: go ? 1100 : 950, easing: OUT });
  }
  event(e) {
    if (this.done) return; const me = e.i === this.i, name = (k) => short(this.hud.riders[k]?.name);
    if (e.type === 'count') return this.num(e.n); if (e.type === 'go') return this.num('Ride!', true);
    if (!me) {
      if (e.type === 'use' && e.to === this.i && ITEMS[e.item]?.id === 'lasso') return this.say(`Roped by ${name(e.i)}`, 'bad');
      if (e.type === 'unhorsed' && e.by === this.i) return this.say(`Knocked ${name(e.i)} clean off!`, 'big');
      if (e.type === 'stumble' && e.by === this.i) return this.say(`You winged ${name(e.i)}`);
      if (e.type === 'hit' && e.by === this.i) return this.say(`You got ${name(e.i)}`);
      return;
    }
    const from = e.by >= 0 && e.by !== this.i ? name(e.by) : '';
    switch (e.type) {
      case 'unhorsed': this.offT = 0.6; return this.say(from ? `Knocked clean off by ${from}!` : 'Knocked clean off!', 'bad');
      case 'hit': if (!(this.offT > 0)) this.say((HIT[e.k] || 'Ouch') + (from && /^(shot|six|sixshooter|gun|shotgun)$/.test(e.k) ? ` by ${from}` : ''), 'bad'); return;
      case 'apex': return this.say('Tight line');
      case 'barrel': return this.say('Jump over the barrels', 'bad');
      case 'clear': this.coach?.did('jump'); return this.say('Cleared it');
      case 'stumble': return this.say(from ? `${from} winged you` : 'Tripped. Jump the logs', 'bad');
      case 'block': return this.say('Blocked it');
      case 'nope': return this.say('Nobody close enough', 'bad');
      case 'buck': return this.say('Held too early. He bucked', 'bad');
      case 'kick': this.coach?.did('kick'); return play(this.kick, [{ transform: 'scale(1.16)' }, { transform: 'none' }], { duration: 220, easing: OUT });
      case 'use': this.coach?.did('item'); return;
      case 'splash': if (this.wet <= 0) { this.wet = 12; this.say(e.k === 'mud' ? 'Mud!' : 'Splash!'); } return;
      case 'secret': return this.say('You found a secret!', 'big');
      case 'boost': { if (e.k === 'slide') this.coach?.did('slide'); const t = BOOST[e.k] || (e.k === 'slide' && e.lv === 3 ? 'Perfect slide' : ''); if (t) this.say(t); return; }
      case 'item': this.freshT = 5; return play(this.slot, [{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 260, easing: OUT });
      case 'lap': return e.last ? this.big('Last lap', 'Give it everything') : this.say(`Lap ${e.lap}`);
      case 'finish': { const p = e.place || this.hud.world.racers[this.i].place; this.done = true; this.el.classList.add('fin'); return this.big(p === 1 ? 'You win' : `${p}${suffix(p)} place`, clock(this.hud.world.racers[this.i].finT), 1e4); }
    }
  }
  update(dt) {
    const w = this.hud.world, r = w.racers[this.i], T = w.track; if (!r) return;
    const counting = w.phase === 'count', racing = w.phase === 'race' && !r.finT, P = T.paths?.[r.path || 0] || T; this.wet -= dt; this.offT = (this.offT || 0) - dt;
    if (this.is('place', r.place)) {
      const was = this.shown || r.place, up = r.place < was; this.shown = r.place; this.placeN.textContent = r.place; this.placeS.textContent = suffix(r.place); this.place.dataset.p = r.place === 1 ? 1 : 'n';
      if (was !== r.place) play(this.place, up ? [{ transform: 'scale(1.4)' }, { transform: 'none' }] : [{ transform: 'translateY(18%) scale(.85)' }, { transform: 'none' }], { duration: up ? 300 : 220, easing: OUT });
    }
    const lap = w.lap(r); if (this.is('lap', lap)) this.lap.textContent = lap;
    const t = clock(counting ? 0 : r.finT || w.time); if (this.is('time', t)) this.time.textContent = t;
    // Item: the picture always, the words only while it is new
    const roll = r.rollT > 0; if (this.is('roll', roll)) this.slot.classList.toggle('rolling', roll);
    if (this.is('item', r.item)) { this.got.innerHTML = r.item ? icon(ITEMS[r.item].id) : ''; this.slot.classList.toggle('full', !!r.item); if (r.item) { this.useN.textContent = ITEMS[r.item].name; this.useT.textContent = useOf(r.item); if (!(this.freshT > 0)) this.freshT = 5; } }
    this.freshT = (this.freshT || 0) - dt; const u = !r.item ? 0 : this.freshT > 0 ? 2 : 1; if (this.is('use', u)) this.useEl.dataset.on = u;
    if (this.is('qty', r.itemN)) this.qty.textContent = r.itemN > 1 ? r.itemN : '';
    if (this.is('trail', !!r.trail)) this.slot.classList.toggle('trailing', !!r.trail);
    // Kicks left in the horse
    for (let k = 0; k < 3; k++) { const f = Math.round(Math.max(0, Math.min(1, r.kick - k)) * 30) / 30; if (this.is('kick' + k, f)) { this.kicks[k].style.transform = `scaleX(${f})`; this.kicks[k].classList.toggle('full', f === 1); } }
    // Slide charge: three segments, each a bigger burst
    const sliding = r.drift !== 0; if (this.is('sliding', sliding)) this.slide.classList.toggle('on', sliding);
    const lv = !sliding ? 0 : r.charge >= DRIFT_LV[2] ? 3 : r.charge >= DRIFT_LV[1] ? 2 : r.charge >= DRIFT_LV[0] ? 1 : 0;
    if (sliding) {
      for (let k = 0; k < 3; k++) { const a = k ? DRIFT_LV[k - 1] : 0, f = Math.round(Math.max(0, Math.min(1, (r.charge - a) / (DRIFT_LV[k] - a))) * 50) / 50; if (this.is('seg' + k, f)) this.segs[k].style.transform = `scaleX(${f})`; }
      if (this.is('lv', lv)) { this.slide.dataset.lv = lv; if (lv) play(this.slide, [{ transform: 'translateX(-50%) scale(1.16)' }, { transform: 'translateX(-50%) scale(1)' }], { duration: 200, easing: OUT }); this.slideTx.textContent = lv === 3 ? 'Let go' : ''; }
    } else this.c.lv = undefined;
    // Flying start: good if Jump is held for the last second before the off
    const rev = counting && w.count < 3.1; if (this.is('rev', rev)) this.rev.classList.toggle('on', rev);
    if (rev) {
      const at = r.hold > 0 ? r.hold + w.count : 0, st = !r.hold ? 'wait' : at < 1.15 ? 'good' : at > 2.2 ? 'bad' : 'early';
      if (this.is('revst', st)) { this.rev.dataset.st = st; this.revTx.textContent = { wait: `Hold ${this.opt.keys ? this.opt.keys.spur : 'Jump'} when you see 1`, good: 'Perfect. Keep holding', early: 'A touch early', bad: 'Too early. Let go' }[st]; }
      const f = Math.round(Math.min(1, r.hold / 2.4) * 60) / 60; if (this.is('revf', f)) this.revI.style.transform = `scaleX(${f})`;
    }
    // ---- The strip at the top: one message at a time, most urgent wins ----
    const back = racing && r.spinT <= 0 && P.yaw && Math.abs(wrapAngle(r.vyaw - P.yaw[Math.min(P.N - 1, (r.idx || 0) % P.N)])) > 1.9; this.wrongT = back ? this.wrongT + dt : 0;
    let ah = ''; if (racing) for (const p of this.hud.trains) { if ((p.path || 0) !== (r.path || 0)) continue; const g = T.delta(r.s, p.s); if (g > 0 && g < 170 && (p.running ? p.back < 14 : p.warn < 3.2)) ah = p.running ? 'Train on the crossing' : 'Train coming'; }
    let fork = null, fd = 130; if (racing && !r.path) for (const m of this.hud.forks) { const g = T.delta(r.s, m.s); if (g > 0 && g < fd) { fd = g; fork = m; } }
    const cue = this.coach && !this.coach.finished ? cueFor(w, r) : '', tip = this.coach ? this.coach.update(dt, { racing, steer: r.steer, item: r.item && !r.trail ? r.item : 0, cue, drift: r.drift, level: lv }) : '';
    const top = this.wrongT > 0.7 ? 'wrong' : ah ? 'ahead' : tip ? 'coach' : fork ? 'sign' : '';
    if (this.is('top', top)) for (const k of ['wrong', 'ahead', 'sign']) this[k].classList.toggle('on', k === top);
    if (ah && this.is('ah', ah)) this.ahead.lastChild.textContent = ah;
    if (this.is('tipOn', top === 'coach')) this.coachEl.classList.toggle('on', top === 'coach');
    if (tip && this.is('tip', tip)) { this.coachT.innerHTML = esc(tip).replace(/\[([^\]]+)\]/g, '<kbd>$1</kbd>'); this.coachEl.classList.toggle('good', tip === 'Good'); }
    if (fork && this.is('fork', fork)) { this.sign.dataset.side = fork.side; this.signN.textContent = fork.name; this.signT.textContent = `${fork.cut ? 'Shortcut' : 'Other way round'} on the ${fork.side > 0 ? 'right' : 'left'}`; }
    // Took a side trail
    if ((r.path || 0) !== this.path) { this.path = r.path || 0; const b = T.paths?.[this.path]; if (this.path && racing && b) this.say(b.type === 'secret' ? 'A hidden trail!' : b.name || 'Side trail', 'big'); }
    // Trouble from behind
    let kind = '', dist = 1e9;
    if (racing) for (const e of w.ents) { if (e.owner === r.i || (e.path || 0) !== (r.path || 0)) continue; const hunting = (e.type === E.SHOE && e.target === r.i) || (e.type === E.DEVIL && (r.place === 1 || e.target === r.i)); if (!hunting) continue; const g = T.delta(e.s, r.s); if (e.type === E.DEVIL || (g > -4 && g < 160)) { const m = g < 0 ? g + T.length : g; if (m < dist) { dist = m; kind = e.type === E.SHOE ? 'horseshoe' : 'devil'; } } }
    if (this.is('warn', kind)) { this.warn.classList.toggle('on', !!kind); if (kind) { this.warn.firstChild.innerHTML = icon(kind); } }
    if (kind) { const m = Math.max(5, Math.round(dist / 5) * 5), near = dist < 45; if (this.is('warnm', m)) this.warn.lastChild.textContent = `${kind === 'devil' ? 'Dust devil' : 'Horseshoe'} ${m} m behind`; if (this.is('near', near)) this.warn.classList.toggle('near', near); }
  }
}

export class Hud {
  constructor(root) { this.root = root; this.views = []; addEventListener('resize', () => this.resize()); }
  setup({ world, riders, views, spare, keys, lessons }) {
    this.clear(); this.world = world; this.riders = riders; this.trains = [];
    const T = world.track, list = T.paths || []; this.forks = (T.mouths || []).filter((m) => m.kind === 'in').map((m) => { const p = typeof m.path === 'object' ? m.path : list[m.path]; return { s: m.s, side: m.side ?? p?.side ?? 1, name: p?.name || 'Side trail', type: p?.type, cut: p?.type === 'shortcut' }; }).filter((m) => m.type !== 'secret');
    const n = views.length, watch = views[0]?.director; this.root.dataset.n = n; this.root.classList.toggle('many', n > 2);
    if (watch) { this.board = new Board(this.root, riders); this.board.el.classList.add('side'); const h = el('<div class="solo-map"></div>'); this.root.append(h); this.map = new Map2(h, T, riders, -1); this.dir = el('<div class="v-count"></div>'); this.root.append(this.dir); return; }
    this.views = views.map((v) => { const id = riders[v.racer].id; return new View(this, v, { map: !spare, tag: n > 1, keys: keys?.[id], lessons: lessons?.[id] }); });
    if (spare) { const c = el(`<div class="spare" style="left:${spare.x * 100}%;top:${spare.y * 100}%;width:${spare.w * 100}%;height:${spare.h * 100}%"><div class="solo-map"></div></div>`); this.root.append(c); this.map = new Map2(c.firstChild, T, riders, -1); this.board = new Board(c, riders); }
    for (const v of views) { if (v.x > 0.001) this.root.append(el(`<i class="cut v" style="left:${v.x * 100}%;top:${v.y * 100}%;height:${v.h * 100}%"></i>`)); if (v.y > 0.001) this.root.append(el(`<i class="cut h" style="left:${v.x * 100}%;top:${v.y * 100}%;width:${v.w * 100}%"></i>`)); }
    this.resize();
  }
  resize() { this.map?.size(); for (const v of this.views) v.map?.size(); }
  update(poses, dt, events) {
    if (!this.world) return; const w = this.world, intro = w.phase === 'count' && w.count > 3.4; if (intro !== this.intro) { this.intro = intro; this.root.classList.toggle('intro', intro); }
    this.trains.length = 0; for (const h of w.track.hazards) if (h.type === 'train') this.trains.push(...w.track.hazardParts(h, w.time));
    for (const e of events || []) { for (const v of this.views) v.event(e); if (this.dir && (e.type === 'count' || e.type === 'go')) { const go = e.type === 'go'; this.dir.textContent = go ? 'Ride!' : e.n; play(this.dir, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(2)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.18 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.8)' }], { duration: 950, easing: OUT }); } }
    for (const v of this.views) { v.update(dt); v.map?.update(poses); }
    this.map?.update(poses); if ((this.tick = (this.tick || 0) + 1) % 6 === 0) this.board?.update(w);
  }
  clear() { this.root.textContent = ''; this.views = []; this.map = this.board = this.dir = this.world = null; this.intro = undefined; }
}
