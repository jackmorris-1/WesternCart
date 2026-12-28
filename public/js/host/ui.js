// The big screen: menus, party lobby, the main loop, keyboard riders, split-screen layout, results.
import { riderOf, armOf, cleanLook, isCustom, baseOf, randomLook, presets } from '../shared/builds.js';
import { openCreator, openSaved } from '../shared/creator.js';
import { Studio } from './studio.js';
import { Preview } from '../render/preview.js';
import { CARD_SECS, quickCard } from './card.js';
import { layout, squareName } from '../shared/squares.js';
import { Session } from './session.js'; import { Online } from './online.js';
import { Stage } from '../render/stage.js';
import { forgeRiders, gather, forge } from '../render/riderForge.js';
import { Sound } from '../audio/sound.js'; import { ground, inCave } from '../audio/hooves.js';
import { Hud, clock, suffix, esc, tint } from './hud.js';
import { icon } from '../shared/icons.js';
import { TRACKS, trackById } from '../shared/tracks.js';
import { RIDERS, ARMS } from '../shared/riders.js';
import { animalName } from '../shared/parts/mount.js';
import { showRider, warmRiders, mug, pic, small, pictures, gotPicture } from '../shared/portraits.js';
import { World, DT, DRIFT_LV } from '../shared/world.js';
import { Poses } from '../shared/poses.js';
import { RACES, raceCount } from '../shared/tour.js';
import { Recap, bootSign } from './recap.js';
import qrcode from '/vendor/qrcode-generator/dist/qrcode.mjs';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ui = $('#ui'), body = document.body, wait = (ms) => new Promise((r) => setTimeout(r, ms)), frames = (n) => new Promise((r) => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); });
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('ddd.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ddd.' + k, JSON.stringify(v)); } catch {} } };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const session = new Session({ attract: false }), stage = new Stage($('#stage'), { quality: 'high' }), sound = new Sound(), hud = new Hud($('#hud'));
forgeRiders(stage.renderer); // workers build all the riders while the menus are up, so nothing has to wait for one
const pick = { look: cleanLook(store.get('look', 0)) ?? 0, mine: store.get('mine', null), track: store.get('trail', TRACKS[0].id), level: store.get('level', 1), mode: store.get('mode', 'single'), races: store.get('races', 3), picks: [] };
const LEVELS = [['Easy', 'They amble'], ['Medium', 'They race'], ['Hard', 'They bite']];

const locals = () => session.players.filter((p) => p.kind === 'keys').sort((a, b) => a.slot - b.slot);
let screen = 'boot', party = false, attract = null, racing = false, hold = false, paused = false, busy = false, views = [], endTimer = 0, tape = null, recap = null, entering = false; // tape: draws the big screen itself while a replay or a poster is up

// ---------------------------------------------------------------- pictures of riders people have made
// Drawn here, for this screen and for every phone. Never while a race is moving: a picture can wait.
const studio = new Studio({ send: (pid, m) => session.to(pid, m), got: gotPicture, quiet: () => document.hidden || !racing || paused || hold || (screen !== 'race' && screen !== 'reel') });
pictures.ask = (look, big) => studio.want(look, big); session.on('draw', ({ pid, look, big, shot }) => studio.ask(pid, look, big, shot)); session.on('gone', (pid) => studio.gone(pid));
addEventListener('picture', () => { if (screen === 'lobby') drawRiders(); });

// ---------------------------------------------------------------- picture behind the menus
async function showAttract(id) {
  if (attract?.id === id && !attract.stale) return; const my = attract = { id }; const def = trackById(id);
  const riders = [...(isCustom(pick.look) ? [pick.look] : []), ...RIDERS.keys()].map((look) => ({ name: riderOf(look).name, look })).sort((a, b) => (b.look === pick.look) - (a.look === pick.look) || Math.random() - 0.5).slice(0, 8);
  await frames(1); if (attract !== my || racing) return; // let the menu draw first
  const world = new World(def, riders.map(() => ({ bot: true })), { level: 1, laps: 99, seed: (Math.random() * 1e6) | 0, count: 0.01 });
  for (let i = 0; i < 60 * 9; i++) { world.step([]); world.events.length = 0; if (i % 45 === 44) { await frames(1); if (attract !== my || racing) return; } }
  body.classList.add('loading'); await frames(2); if (attract !== my || racing) return;
  const crew = gather(riders.map((r) => r.look).filter(isCustom)); await Promise.all([stage.prepare(def), crew.ready]); if (attract !== my || racing) return crew.off(); stage.load(def, riders); crew.off(); sound.looks = riders.map((r) => armOf(r.look)?.id);
  for (const h of stage.horses || []) h.tag.material.visible = false; // name labels would show through the logo
  stage.setViews([{ director: true, menu: true, x: 0, y: 0, w: 1, h: 1 }]); Object.assign(my, { world, poses: new Poses(8), acc: 0 }); my.poses.capture(world); body.classList.remove('loading');
}
// Building a trail's scenery stops everything for a moment, so wait until nobody has touched the menu for half a second.
let previewTimer = 0, previewId = ''; const SETTLE = 550;
const preview = (id) => { previewId = id; clearTimeout(previewTimer); previewTimer = setTimeout(() => { previewTimer = 0; if (!racing && !hold) showAttract(id); }, SETTLE); }, noPreview = () => { clearTimeout(previewTimer); previewTimer = 0; };
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (previewTimer) preview(previewId); }, { passive: true, capture: true });

// ---------------------------------------------------------------- main loop
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (busy || screen === 'creator') return; if (tape) return tape(dt);
  if (racing) {
    drive(dt);
    const still = hold || (paused && !session.far), { poses, events } = still ? { poses: lastPoses, events: [] } : session.frame(dt); if (!poses || !session.world) return; lastPoses = poses;
    stage.update(session.world, poses, paused && !session.far ? 0 : dt, events); stage.render(); hud.update(poses, dt, events); hear(session.world, poses, events);
  } else if (attract?.world) {
    const a = attract; a.acc = Math.min(a.acc + dt, 0.1); const ev = [];
    while (a.acc >= DT) { a.world.step([]); a.poses.capture(a.world); ev.push(...a.world.events); a.world.events.length = 0; a.acc -= DT; }
    const p = a.poses.at(a.acc / DT, dt); stage.update(a.world, p, dt, ev); stage.render();
  }
}
let lastPoses = null, song = '';
const play = (name) => { song = name; if (name === 'race') sound.trail = session.trackDef?.id; sound.music(name); };
const frameArg = { riders: [], hazards: [] };
function hear(w, poses, events) {
  if (song === 'race' && events.some((e) => e.type === 'lap' && e.last && (!views[0]?.director ? views.some((v) => v.racer === e.i) : true))) play('final');
  const ears = views.filter((v) => v.racer !== undefined).map((v) => v.racer), lead = w.racers.reduce((a, r) => (r.prog > a.prog ? r : a), w.racers[0]).i, listen = ears.length ? ears : [lead], own = ears.length ? 1 : 0.55;
  const near = (x, z) => { let d = 1e9; for (const i of listen) { const p = poses[i]; d = Math.min(d, Math.hypot(p.x - x, p.z - z)); } return d; }, fall = (d) => Math.max(0, 1 - d / 70) ** 2;
  for (const e of events) sound.event(e, e.i === undefined || e.i < 0 ? (e.x === undefined ? 1 : fall(near(e.x, e.z))) : listen.includes(e.i) || listen.includes(e.to) || (e.type === 'cancel' && listen.includes(e.j)) ? own : 0.45 * fall(near(poses[e.i].x, poses[e.i].z)));
  if (paused || hold) return;
  frameArg.riders = w.racers.map((r, i) => { const o = w.track; return { speed: r.speed, gain: listen.includes(i) ? own / Math.sqrt(listen.length) : 0.45 * fall(near(poses[i].x, poses[i].z)), surface: ground(o, r), cave: inCave(o, r), drift: r.drift, level: DRIFT_LV.filter((c) => r.charge >= c).length, boost: r.boostT > 0, star: r.starT > 0, train: r.trainT > 0, air: r.air > 0, draft: Math.max(0, r.draft) }; });
  frameArg.hazards = []; for (const h of w.track.hazards) for (const p of w.track.hazardParts(h, w.time)) frameArg.hazards.push({ type: h.type, look: h.look, gain: fall(near(p.x, p.z) * 0.6), warn: p.warn, running: p.running, on: p.on || p.falls || p.inA || (h.type === 'ball' && Math.abs(p.a) < 0.45) });
  sound.frame(frameArg);
}

// ---------------------------------------------------------------- keyboard riders
const down = new Set(), steer = [0, 0];
const ONE = [{ left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], brake: ['KeyS', 'ArrowDown'], go: ['KeyW', 'ArrowUp'], spur: ['Space', 'ShiftLeft', 'ShiftRight', 'Slash'], item: ['KeyE', 'Period', 'Enter'], back: ['KeyF', 'KeyL'], jab: ['KeyQ', 'KeyR'], label: { steer: ['A', 'D'], spur: 'Space', item: 'E', back: 'F', go: 'W', jab: ['Q', 'R'] } }];
const TWO = [{ left: ['KeyA'], right: ['KeyD'], brake: ['KeyS'], go: ['KeyW'], spur: ['Space', 'ShiftLeft'], item: ['KeyE'], back: ['KeyF'], jab: ['KeyQ', 'KeyR'], label: { steer: ['A', 'D'], spur: 'Space', item: 'E', back: 'F', go: 'W', jab: ['Q', 'R'] } }, { left: ['ArrowLeft'], right: ['ArrowRight'], brake: ['ArrowDown'], go: ['ArrowUp'], spur: ['Slash', 'ShiftRight'], item: ['Period', 'Enter'], back: ['KeyL'], jab: ['Comma', 'KeyM'].reverse(), label: { steer: ['←', '→'], spur: '/', item: '.', back: 'L', go: '↑', jab: ['M', ','] } }];
const keysFor = () => (locals().length > 1 ? TWO : ONE), any = (l) => l.some((c) => down.has(c));
function drive(dt) {
  const sets = keysFor(); locals().forEach((p, n) => { const k = sets[n]; if (!k) return; const want = (any(k.right) ? 1 : 0) - (any(k.left) ? 1 : 0), rate = want === 0 || want * steer[n] < 0 ? 22 : Math.abs(steer[n]) < 0.5 ? 13 : 2.8; steer[n] += Math.max(-rate * dt, Math.min(rate * dt, want - steer[n])); Object.assign(session.keys[p.slot], { steer: steer[n], drift: any(k.spur), go: any(k.go), brake: any(k.brake), held: any(k.item) && !any(k.back), assist: false }); });
}
addEventListener('blur', () => down.clear());
addEventListener('keyup', (e) => down.delete(e.code));
addEventListener('keydown', (e) => {
  if (screen === 'howto' && !e.repeat) { e.preventDefault(); return briefDone(); }
  sound.unlock(); if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (racing && !paused && !hold && screen === 'race') {
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); return pause(true); }
    if (/^(Arrow|Space|Slash|Period|Enter|Comma|Key[ADSEQWRMFL]|Shift)/.test(e.code)) e.preventDefault();
    if (!e.repeat) { down.add(e.code); locals().forEach((p, n) => { const aft = !!keysFor()[n]?.back.includes(e.code); if (aft || keysFor()[n]?.item.includes(e.code)) { session.keys[p.slot].use++; session.keys[p.slot].back = aft; session.keys[p.slot].held = !aft; } const j = keysFor()[n]?.jab.indexOf(e.code) ?? -1; if (j >= 0) session.keys[p.slot].jab = (((session.keys[p.slot].jab >> 1) + 1) << 1) | j; }); } return;
  }
  if (e.target.matches?.('input')) { if (e.target.id === 'roomcode') { if (e.code === 'Escape') title(); return; } if (e.code === 'Enter') { e.preventDefault(); $('[data-main]:not(:disabled)', ui)?.focus(); } return; }
  if (recap && ['Escape', 'Enter', 'Space'].includes(e.code) && recap.part !== 'table') { e.preventDefault(); if (!e.repeat) recap.skip(); return; }
  if (e.code === 'Escape') { const b = $('[data-back]', ui); if (b) { e.preventDefault(); b.click(); } return; }
  if (e.code === 'KeyM') return toggleMute();
  if (e.code === 'Enter' && !ui.contains(document.activeElement)) { const m = $('[data-main]:not(:disabled)', ui); if (m) { e.preventDefault(); m.click(); } return; }
  if (e.code.startsWith('Arrow')) { e.preventDefault(); move(e.code.slice(5)); }
});
function move(dir) { // arrow keys go to the nearest thing in that direction
  const all = $$('button:not(:disabled),a[href],input', ui).filter((b) => b.offsetParent), cur = document.activeElement; if (!all.includes(cur)) return ($('[data-main]:not(:disabled)', ui) || all[0])?.focus();
  const a = cur.getBoundingClientRect(), cx = a.left + a.width / 2, cy = a.top + a.height / 2; let best = null, bs = 1e9;
  for (const b of all) { if (b === cur) continue; const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy, along = { Left: -dx, Right: dx, Up: -dy, Down: dy }[dir], off = Math.abs(dir === 'Left' || dir === 'Right' ? dy : dx); if (along < 8) continue; const s = along + off * 2.2; if (s < bs) { bs = s; best = b; } }
  if (best) { best.focus(); if (best.getAttribute('role') === 'radio' && best.parentNode === cur.parentNode) best.click(); }
}

// ---------------------------------------------------------------- shared bits of markup
const kbd = (k) => `<kbd>${esc(k)}</kbd>`;
// Each trail's picture is a moment from a real race on it: assets/trails/<id>.webp, 640 x 400. The colours underneath show until it arrives, or if there isn't one yet.
// They are fetched and unpacked while the title is up, the chosen trail first, and the same pictures move from screen to screen, so the picker opens complete.
const trailPics = new Map(), faces = []; // faces: every rider's small picture, held on to so no list ever opens with gaps
function trailPic(id, tries = 3) {
  let im = trailPics.get(id); if (im) return im; trailPics.set(id, im = new Image()); im.alt = ''; im.draggable = false; im.decoding = 'async'; let left = tries;
  im.onerror = () => { im.classList.add('gone'); if (--left) setTimeout(() => { im.src = `/assets/trails/${id}.webp?again=${left}`; }, 700 * (tries - left)); }; im.onload = () => im.classList.remove('gone'); // a dropped request gets another go; until then the card shows its colours
  im.src = `/assets/trails/${id}.webp`; return im;
}
async function warmTrails() { for (const t of [...TRACKS].sort((a, b) => (b.id === pick.track) - (a.id === pick.track))) await Promise.race([trailPic(t.id).decode().catch(() => {}), wait(1500)]); RIDERS.forEach((_, i) => { const im = faces[i] ||= new Image(); im.src ||= small(i); }); }
const hang = () => $$('[data-pic]', ui).forEach((b) => b.prepend(trailPic(b.dataset.pic)));
const trackCards = () => `<div class="tracks" role="radiogroup" aria-label="Trail">${TRACKS.map((t) => `<button role="radio" class="track t-${t.theme}"${t.card ? ` style="--bg: linear-gradient(${t.card})"` : ''} data-track="${t.id}" data-pic="${t.id}"><span class="tn"><b>${esc(t.name)}</b></span></button>`).join('')}</div>`;
// One race or a Grand Prix, how many, and in what order. Tap trails to choose the order; whatever you leave out gets shuffled in.
const raceHead = () => `<div class="racehead"><div class="seg" role="radiogroup" aria-label="Kind of race"><button role="radio" data-mode="single">Single race</button><button role="radio" data-mode="cup">Grand Prix</button></div><div class="cupopts"><div class="seg" role="radiogroup" aria-label="Number of races">${RACES.map((n) => `<button role="radio" data-races="${n}">${n ? `${n} races` : `All ${TRACKS.length}`}</button>`).join('')}</div><button class="chip" data-shuffle></button></div></div>`;
const levelPick = () => `<div class="seg" role="radiogroup" aria-label="Rivals">${LEVELS.map(([n], i) => `<button role="radio" data-level="${i}">${n}</button>`).join('')}</div>`;
const mark = (sel, on) => $$(sel, ui).forEach((b) => b.setAttribute('aria-checked', on(b)));
const plan = () => (party ? session.settings : pick);
const playTrail = (id) => { song = 'race'; sound.trail = id; sound.music('race'); }; // picking a trail plays its score
function setPlan(o) { Object.assign(pick, o); pick.picks = pick.picks.slice(0, raceCount(pick.races)); store.set('mode', pick.mode); store.set('races', pick.races); if (party) session.set({ mode: pick.mode, races: pick.races, picks: pick.picks }); refresh(); }
function tapTrail(id) { const p = pick.picks, n = raceCount(pick.races); setPlan({ picks: p.includes(id) ? p.filter((x) => x !== id) : [...p.slice(0, n - 1), id] }); playTrail(id); preview(id); }
function setTrack(id) { if (pick.mode === 'cup') return tapTrail(id); pick.track = id; playTrail(id); store.set('trail', id); if (party) session.set({ track: id }); preview(id); refresh(); }
function setLevel(l) { pick.level = l; store.set('level', l); if (party) session.set({ level: l }); refresh(); }
function show(name, html, focus = '[data-main]') { maker = null; screen = name; body.dataset.screen = name; ui.innerHTML = html; hang(); refresh(); if (focus) $(focus, ui)?.focus({ preventScroll: true }); if (!calm.matches) $$('[data-in]', ui).forEach((n, i) => n.animate([{ opacity: 0, transform: n.dataset.in === 'left' ? 'translateX(-7%)' : 'translateY(5%)' }, { opacity: 1, transform: 'none' }], { duration: 340, delay: i * 45, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' })); }

// ---------------------------------------------------------------- screens
function title() {
  party = false; racing = false; hold = paused = false; hud.clear(); views = []; play('menu'); if (session.phase !== 'title') session.quit(); if (attract) attract.stale = attract.stale || !attract.world; showAttract(pick.track);
  setTimeout(warmTrails, 150); show('title', `<div class="title"><h1 data-in="left"><img src="/assets/ui/logo.webp" width="1200" height="885" alt="Dust Devil Derby"></h1><nav data-in>
<button class="btn red big" data-main data-go="solo">Ride solo</button><button class="btn gold big" data-go="party">Host a party</button><button class="btn gold big" data-go="online">Play online</button><a class="btn line" href="/join">Join on this device</a></nav></div>`);
}
function solo() {
  party = false; who = null; setTimeout(() => warmRiders(baseOf(pick.look)), 300); shelf = me().id ? 'mine' : 'stock'; show('solo', `<div class="solo">${hero('Back')}
<section class="setup" data-in>${shelves()}
${raceHead()}${trackCards()}<div class="row"><h3>Rivals</h3>${levelPick()}<button class="btn red big" data-main data-go="ride">Ride out</button></div></section></div>`);
}
// ---------- who you are: one of the 16, or one you made ----------
let who = null, shelf = 'stock', maker = null; // who = the keyboard player in the lobby being dressed, or null on the solo screen. shelf = which riders are on show. maker = the creator, while it is open
const rider = () => who && session.players.find((p) => p.id === who);
function me() { const { look, mine } = rider() || pick, saved = mine && presets.list().find((p) => p.id === mine && p.look === look); return { look, id: saved ? mine : null, name: saved ? saved.name : isCustom(look) ? 'Your rider' : RIDERS[look].name }; }
const called = ({ look, id, name }) => (id ? name : riderOf(look).name.split(' ')[0]); // what they go by in a race
function choose(look, mine = null) { const p = rider(); if (p) { p.mine = mine; session.setLook(p.id, look, called({ look, id: mine, name: presets.list().find((q) => q.id === mine)?.name || '' })); } if (!p || p.slot === 0) { Object.assign(pick, { look: p ? p.look : look, mine }); store.set('look', pick.look); store.set('mine', mine); } refresh(); }
const hero = (back) => `<section class="hero" data-in="left"><button class="back" data-back>${icon('back')} ${back}</button><div class="live"></div><div class="plate"><button data-turn="-1" aria-label="Previous rider">${icon('back')}</button><div><h2></h2><p></p><div class="make"><button data-make="edit">Edit</button><button data-make="new">Create</button><button data-make="more" aria-label="Rename, copy or delete">More</button></div></div><button data-turn="1" aria-label="Next rider">${icon('back')}</button></div></section>`;
const shelves = () => `<h3>${presets.list().length ? `<span class="seg" role="radiogroup" aria-label="Riders to choose from"><button role="radio" data-shelf="stock">Ready-made</button><button role="radio" data-shelf="mine">Yours</button></span>` : 'Rider'} <button data-look="-1" class="chip dice">Surprise me</button></h3><div class="looks" role="radiogroup" aria-label="Rider"></div>`;
function drawShelf() {
  const box = $('.looks', ui); if (!box) return; const all = presets.list(); if (!all.length) shelf = 'stock'; mark('[data-shelf]', (b) => b.dataset.shelf === shelf); const m = me(), taken = who ? session.players.filter((p) => p.id !== who).map((p) => p.look) : [];
  const html = shelf === 'mine' ? all.map((p) => `<button role="radio" data-mine="${esc(p.id)}" aria-label="${esc(p.name)}" title="${esc(p.name)}" style="--c:${riderOf(p.look).color}">${pic(p.look)}</button>`).join('') : RIDERS.map((r, i) => `<button role="radio" data-look="${i}" aria-label="${esc(r.name)}" title="${esc(r.name)}" style="--c:${r.color}"${taken.includes(i) ? ' disabled' : ''}>${pic(i)}</button>`).join('');
  const key = shelf + all.map((p) => p.id + p.name + p.look).join() + taken.join(); if (box.dataset.key !== key) { box.dataset.key = key; box.innerHTML = html; } box.dataset.n = shelf === 'mine' ? (all.length > 16 ? 12 : 8) : 8; // two rows, always
  mark('[data-mine]', (b) => b.dataset.mine === m.id); $$('.looks [data-look]', ui).forEach((b) => b.setAttribute('aria-checked', b.dataset.look === String(m.look)));
}
function drawHero() {
  const h = $('.hero', ui); if (!h) return; const m = me(); h.style.setProperty('--c', riderOf(m.look).color); $('h2', h).textContent = m.name; const mt = animalName(riderOf(m.look)); $('.plate p', h).textContent = `Rides ${/^[aeiou]/.test(mt) ? 'an' : 'a'} ${mt}`; $('[data-make=more]', h).hidden = !m.id; $('[data-make=new]', h).textContent = draft() ? 'Keep building' : 'Create'; if (h.dataset.v === String(m.look)) return;
  h.dataset.v = m.look; const b = $('.live', h); showRider(b, m.look); if (!calm.matches) b.animate([{ transform: 'translateY(5%) scale(.94)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.16,1,.3,1)' });
}
function step1(by) { const m = me(), all = shelf === 'mine' ? presets.list() : RIDERS.map((_, look) => ({ look })), taken = who ? session.players.filter((p) => p.id !== who).map((p) => p.look) : []; let i = shelf === 'mine' ? all.findIndex((p) => p.id === m.id) : baseOf(m.look); if (i < 0 && by < 0) i = 0; for (let k = 0; k < all.length; k++) { i = (i + by + all.length) % all.length; if (isCustom(all[i].look) || !taken.includes(all[i].look)) break; } choose(all[i].look, all[i].id || null); }
// Someone at the keyboard in the lobby picks their rider here. The phones carry on as they are.
function wardrobe(id) { who = id; shelf = me().id ? 'mine' : 'stock'; show('rider', `<div class="solo">${hero('Lobby')}
<section class="setup" data-in>${shelves()}<div class="row"><button class="btn red big" data-main data-go="dressed">Done</button></div></section></div>`); }
const undress = () => (who ? (rider() ? wardrobe(who) : lobby()) : solo());
// The creator, with the rider live beside it: drag to turn them, scroll to come closer. New = start from somebody at random.
// What is half built is kept, so a race started from a phone, or a reload, never loses it.
function draft() { const d = store.get('draft', null), look = cleanLook(d?.look); return look === null ? null : { look, name: String(d.name || ''), id: d.id || null }; }
function create(fresh) {
  const m = me(), half = fresh && draft(), from = half ? { ...half, unsaved: true } : fresh ? { look: Math.floor(Math.random() * RIDERS.length), name: '', id: null } : { look: m.look, name: m.id ? m.name : '', id: m.id }, over = () => { store.set('draft', null); undress(); };
  show('creator', '<div class="maker"></div>', ''); maker = openCreator($('.maker', ui), { ...from, show: (box, look, shot) => Preview.get().mount(box, look, shot), onChange: (look) => store.set('draft', { look, name: from.name, id: from.id }), onClose: over, onDone: ({ look, id, ride }) => { choose(look, id); over(); if (ride && !who && !party) startSolo(); } });
}
function more() { const m = me(), p = presets.list().find((q) => q.id === m.id); if (p) openSaved(ui, { rider: p, onDone: (id) => { const q = presets.list().find((x) => x.id === id); if (q) choose(q.look, q.id); else choose(baseOf(p.look)); undress(); } }); }
function lobby() {
  party = true; who = null; screen = 'lobby'; show('lobby', `<div class="lobby"><section class="join" data-in="left"><button class="back" data-back>${icon('back')} Leave</button>
<h2>Scan to ride</h2><div class="qr" role="img" aria-label="QR code to join"></div><p class="or">or open <b class="url"></b><br><span>and type</span></p><div class="invite"><h3>Friends join with</h3><div class="code"></div><button class="btn gold" data-go="copy">Copy invite link</button></div><p class="wifi">${icon('wifi')}<span></span></p><button class="btn line ask" data-go="invite">Invite friends online</button></section>
<section class="crew" data-in><div class="riders"></div><div class="opts"><div>${raceHead()}${trackCards()}</div>
<div class="row"><div><h3>Rivals</h3>${levelPick()}</div><div><h3>Horses in the race</h3><div class="step"><button data-step="-1" aria-label="Fewer horses">−</button><b></b><button data-step="1" aria-label="More horses">+</button></div></div>
<button class="btn red big start" data-main data-go="start"><span>Start race</span><small></small></button></div></div></section></div>`); drawCode();
}
let qrFor = ''; function drawCode() {
  const box = $('.qr', ui); if (!box) return; const far = session.far, j = session.join || {}, code = (far ? far.code : session.code) || ''; $('.lobby', ui).classList.toggle('far', !!far); $('.or span', ui).textContent = far ? `code ${session.code || '····'}` : 'and type'; $('[data-go=copy]', ui).disabled = !far?.code;
  const c = $('.code', ui); if (c.dataset.v !== code) { c.dataset.v = code; c.innerHTML = [...(code || '····')].map((l) => `<b>${esc(l)}</b>`).join(''); }
  if (j.url && (box.dataset.v !== j.url)) { box.dataset.v = j.url; const q = qrcode(0, 'M'); q.addData(j.url); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; box.innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><path d="${d}" fill="#120d0a"/></svg>`; }
  const text = (j.text || j.url || '').replace(/^https?:\/\//, ''); $('.url', ui).textContent = text; $('.wifi span', ui).textContent = /^(\d+\.){3}\d+/.test(text) ? 'Phones need to be on the same Wi-Fi as this screen' : 'Works from any network';
}
const bars = (p) => { const n = !p.connected ? 0 : !p.rtt ? 2 : p.rtt < 35 ? 3 : p.rtt < 90 ? 2 : 1; return `<i class="bars b${n}"><u></u><u></u><u></u></i>`; };
const miniScreen = (k, n) => `<svg viewBox="0 0 32 20" aria-hidden="true">${layout(n).cells.map(([x, y, w, h], i) => `<rect x="${x * 32 + 1}" y="${y * 20 + 1}" width="${w * 32 - 2}" height="${h * 20 - 2}"${i === k ? ' class="on"' : ''}/>`).join('')}</svg>`;
const cards = new Map();
// A face on a card. While a made-up rider's next picture is being drawn the last one stays up, so somebody trying things on is seen changing, never flickering.
function putFace(box, look) {
  const have = pictures.has(look), key = `${look} ${have}`; if (box.dataset.k === key) return; box.dataset.k = key; const src = small(look); if (!have && box.firstChild) return;
  const im = new Image(), put = () => { if (box.dataset.k === key) box.replaceChildren(im); }; im.className = 'pic'; im.alt = ''; im.draggable = false; im.src = src; if (box.firstChild && isCustom(look)) im.decode().then(put, put); else put();
}
function drawRiders() {
  const box = $('.riders', ui); if (!box) return; if (!box.childElementCount) cards.clear();
  const ps = [...session.players.filter((p) => p.kind !== 'bot').sort((a, b) => (a.square ?? 99) - (b.square ?? 99)), ...(session.far?.others || []).map((p) => ({ ...p, kind: 'far', connected: p.on }))], onScreen = ps.filter((p) => p.square != null).length, spot = (p) => (onScreen < 2 || p.square == null ? '' : `<div class="spot">${miniScreen(p.square, onScreen)}${onScreen > 4 ? '' : squareName(p.square, onScreen, innerWidth >= innerHeight)}</div>`), total = Math.max(session.settings.riders || 8, ps.length), keysN = ps.filter((p) => p.kind === 'keys').length;
  const want = ps.map((p) => ({ key: 'p' + p.id, p })); for (let i = ps.length; i < 8; i++) want.push({ key: 'e' + i, add: i === ps.length && keysN < 2, bot: i < total });
  const seen = new Set();
  want.forEach((w, n) => {
    seen.add(w.key); let c = cards.get(w.key); if (!c) { c = document.createElement('div'); cards.set(w.key, c); if (w.p) { c.dataset.fresh = 1; } }
    let html, cls, face = null;
    if (w.p) { const p = w.p, trying = p.trying ?? null; face = trying ?? p.look; const r = riderOf(face) || riderOf(0); cls = `rider${p.connected === false ? ' away' : ''}${p.ready ? ' ready' : ''}`; c.style.setProperty('--c', r.color);
      const sub = p.kind === 'far' ? (p.on ? `${icon('wifi')}${p.ready ? 'Ready' : 'Not ready'}` : 'Lost connection') : p.kind === 'keys' ? `${icon('keyboard')}${keysN > 1 && p === locals()[1] ? 'Arrow keys' : keysN > 1 ? 'WASD keys' : 'Keyboard'}` : p.connected === false ? 'Phone dropped, hang on' : trying !== null ? 'Changing clothes' : `${bars(p)}${!p.rtt ? 'Connecting' : p.ready ? 'Ready' : 'Not ready'}`;
      html = `${spot(p)}<div class="who"><b>${esc(p.name)}</b><span>${sub}</span></div>${p.kind === 'far' ? '' : p.kind === 'keys' ? `<div class="acts"><button data-next="${esc(p.id)}">Change rider</button>${onScreen > 1 ? `<button data-swap="${esc(p.id)}">Move square</button>` : ''}<button data-drop="${n}" data-id="${esc(p.id)}">Remove</button></div>` : `<div class="acts"><button data-kick="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">Remove</button></div>`}`; }
    else if (w.add) { cls = 'rider add'; html = `<button data-add>${icon('keyboard')}<b>Ride on this keyboard</b></button>`; }
    else { cls = `rider empty${w.bot ? '' : ' off'}`; html = `<span>${w.bot ? 'Bot' : 'Empty'}</span>`; }
    if (c.className !== cls) c.className = cls; if (c._h !== html) { c._h = html; const f = c.contains(document.activeElement); c.innerHTML = html; if (face !== null) c.prepend(c._f ||= Object.assign(document.createElement('div'), { className: 'face' })); if (f) $('button', c)?.focus(); } if (face !== null) putFace(c._f, face); if (box.children[n] !== c) box.insertBefore(c, box.children[n] || null);
    if (c.dataset.fresh) { delete c.dataset.fresh; if (screen === 'lobby') { if (!calm.matches) c.animate([{ transform: 'scale(.7) rotate(-5deg)', opacity: 0 }, { transform: 'scale(1.05) rotate(1deg)', opacity: 1, offset: 0.55 }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' }); } }
  });
  for (const [k, c] of cards) if (!seen.has(k)) { c.remove(); cards.delete(k); }
  const phones = ps.filter((p) => p.kind !== 'keys' && p.connected !== false), slow = phones.filter((p) => !p.ready).length, s = $('.start', ui); s.disabled = !ps.length; $('span', s).textContent = ps.length ? pick.mode === 'cup' ? 'Start Grand Prix' : 'Start race' : 'Waiting for riders'; $('small', s).textContent = !ps.length ? 'Scan the code to join' : slow ? `${slow} not ready yet` : ''; $('small', s).hidden = ps.length > 0 && !slow; if (!session.leads()) { s.disabled = true; $('span', s).textContent = 'Waiting for the start'; $('small', s).textContent = `${session.far.leader} starts the race`; $('small', s).hidden = false; }
  $('.step b', ui).textContent = total; $('[data-step="-1"]', ui).disabled = total <= Math.max(2, ps.length); $('[data-step="1"]', ui).disabled = total >= 8;
}
function refresh() {
  const s = plan(), cup = s.mode === 'cup', spot = (b) => s.picks.indexOf(b.dataset.track); mark('[data-track]', (b) => (cup ? spot(b) >= 0 : b.dataset.track === s.track)); $$('[data-track]', ui).forEach((b) => { b.dataset.n = cup && spot(b) >= 0 ? spot(b) + 1 : ''; });
  mark('[data-mode]', (b) => b.dataset.mode === s.mode); mark('[data-races]', (b) => +b.dataset.races === s.races); { const o = $('.cupopts', ui), c = $('[data-shuffle]', ui); if (o) { o.classList.toggle('off', !cup); const left = raceCount(s.races) - s.picks.length; c.textContent = !s.picks.length ? 'Shuffled. Or tap trails in order' : left ? `Pick ${left} more, or shuffle` : 'Shuffle instead'; c.classList.toggle('on', !!s.picks.length); } } mark('[data-level]', (b) => +b.dataset.level === s.level); drawShelf(); drawHero();
  if (screen === 'lobby') { drawCode(); drawRiders(); }
  follow();
}
// Online, one screen chooses for everybody. The others see what is chosen, and who by.
function follow() { const on = !session.leads(); body.toggleAttribute('data-follow', on); if (on) $$('.led', ui).forEach((n) => { n.textContent = `${session.far.leader} chooses what’s next`; }); }
// The briefing: five seconds, once for each new face. Anyone who has already seen it goes straight to the grid.
const briefed = new Set(); let briefT = 0;
function brief() {
  const who = session.riders.filter((r) => r.kind !== 'bot'), fresh = who.some((r) => !briefed.has(r.id + r.kind)); if (!fresh) return false; who.forEach((r) => briefed.add(r.id + r.kind));
  hold = true; hud.root.hidden = true; const keys = locals().length ? keysFor()[0].label : null;
  show('howto', quickCard({ keys, phones: who.some((r) => r.kind === 'phone'), kbd, icon })); clearTimeout(briefT); briefT = setTimeout(briefDone, CARD_SECS * 1000); return true;
}
function briefDone() { clearTimeout(briefT); if (screen === 'howto') raceScreen(); }
function pause(on) {
  if (!racing || paused === on || screen === 'results') return; paused = on; down.clear(); session.pause(on); if (!on) { sound.music(song); return raceScreen(); } sound.ui('back'); sound.music(null);
  show('paused', `<div class="card pausebox" role="dialog" aria-label="Paused" data-in><h2>Whoa there</h2><button class="btn red big" data-main data-back data-go="resume">Keep riding</button>${session.far ? '<p>The others are still riding.</p>' : ''}<button class="btn gold" data-go="restart">Restart race</button><button class="btn dark" data-go="setup">${session.cup ? 'End the Grand Prix' : party ? 'Back to the lobby' : 'Change rider or trail'}</button><button class="btn line" data-go="quit">${session.far ? 'Leave the room' : 'Quit to title'}</button></div>`);
}
function raceScreen() { hold = false; hud.root.hidden = false; screen = 'race'; body.dataset.screen = 'race'; ui.innerHTML = ''; document.activeElement?.blur(); }

// ---------------------------------------------------------------- race
const rect = ([x, y, w, h]) => ({ x, y, w, h });
function setupViews() {
  const mine = session.riders.map((r, i) => ({ r, i })).filter(({ r }) => r.kind === 'keys' || (r.kind === 'phone' && !r.view)).sort((a, b) => session.squareOf(a.r.id) - session.squareOf(b.r.id));
  const L = layout(mine.length); views = mine.length ? mine.map(({ i }, n) => ({ racer: i, ...rect(L.cells[n]) })) : [{ director: true, x: 0, y: 0, w: 1, h: 1 }];
  const keys = {}; locals().forEach((p, n) => { keys[p.id] = keysFor()[n]?.label; });
  stage.setViews(views); hud.setup({ world: session.world, riders: session.riders, views, spare: L.spare && mine.length ? rect(L.spare) : null, keys });
}
async function wipe(text, work) {
  const w = $('#wipe'); $('p', w).textContent = text; w.className = 'in'; await wait(calm.matches ? 60 : 340); try { await work(); } catch (e) { console.error(e); } await frames(3); w.className = 'out'; await wait(calm.matches ? 60 : 380); w.className = '';
}
async function enterRace(resumed) {
  stopRecap(); clearTimeout(endTimer); noPreview(); entering = true; if (resumed) session.riders.forEach((r) => briefed.add(r.id + r.kind)); busy = false; hold = true; paused = false; if (!attract?.world) attract = null; body.classList.remove('loading');
  await wipe(session.cup ? `Race ${session.cup.no + 1} of ${session.cup.order.length}: ${session.trackDef.name}` : session.trackDef.name, async () => {
    busy = true; attract = null; maker = null; ui.innerHTML = ''; await frames(1); const looks = session.riders.map((r) => r.look).filter(isCustom), crew = gather(looks); await Promise.race([Promise.all([crew.ready, studio.ahead(looks, 2500)]), wait(9000)]); /* everybody dressed, and their faces drawn, before the off */ await Promise.all([stage.prepare(session.trackDef).then(() => stage.load(session.trackDef, session.riders)), Promise.race([sound.loadScore(session.trackDef.id), new Promise((r) => setTimeout(r, 6000))])]); crew.off(); sound.looks = session.riders.map((r) => armOf(r.look)?.id); racing = true; lastPoses = new Poses(session.world.racers.length); lastPoses.capture(session.world); lastPoses = lastPoses.at(1); setupViews(); screen = 'race'; body.dataset.screen = 'race'; hud.root.hidden = false; last = performance.now(); busy = false; play('race');
  });
  entering = false; if (session.phase === 'results') { hold = false; session.cupWait(10); results(); } else if (session.phase === 'race' && (resumed || !brief())) raceScreen(); // a refresh between races comes back to the standings
}
function stopRecap() { recap?.stop(); recap = null; tape = null; }
// ---------------------------------------------------------------- Grand Prix
function standings() {
  const cup = session.cup, rows = cup.rows.slice(0, 9), t = trackById(cup.next);
  hud.clear(); views = [{ director: true, x: 0, y: 0, w: 1, h: 1 }]; stage.setViews(views); play('results');
  show('standings', `<div class="cupboard"><section><h2 class="banner" data-in="left">Race ${cup.done} of ${cup.order.length}</h2>${bootSign(rows, 'Most hits so far', esc)}<ol style="--n:${rows.length}">${rows.map((r) => `<li class="${r.kind !== 'bot' ? 'you' : ''}" data-id="${esc(r.id)}" style="${tint(r.look)};--k:${r.was - 1}"><b>${r.was}</b>${mug(r.look)}<span>${esc(r.name)}</span><i>+${r.gained}</i><em>${r.pts - r.gained}</em></li>`).join('')}</ol></section>
<aside data-in><h3>Next up</h3><div class="track t-${t.theme}" data-pic="${t.id}"><span class="tn"><b>${esc(t.name)}</b></span></div><div class="fuse"></div><button class="btn red big" data-main data-go="next">Next race</button><button class="btn line" data-go="setup">End the Grand Prix</button><p class="led"></p></aside></div>`);
  fuse(); const li = (r) => $(`[data-id="${CSS.escape(r.id)}"]`, ui), here = $('.cupboard', ui), still = () => here.isConnected; // points land first, then the places change
  setTimeout(() => { if (!still()) return; sound.ui('tap'); const t0 = performance.now(), run = (now) => { if (!still()) return; const u = calm.matches ? 1 : Math.min(1, (now - t0) / 700); for (const r of rows) li(r).querySelector('em').textContent = Math.round(r.pts - r.gained * (1 - u)); if (u < 1) requestAnimationFrame(run); }; here.classList.add('gain'); requestAnimationFrame(run); }, 700);
  setTimeout(() => { if (!still()) return; for (const r of rows) { const e = li(r); e.style.setProperty('--k', r.place - 1); e.firstChild.textContent = r.place; if (r.place < r.was) e.classList.add('rose'); else if (r.place > r.was) e.classList.add('fell'); } }, 1700);
}
// Counts down to the next race, or says why it isn't.
function fuse() { const f = $('.fuse', ui); if (!f) return; const left = (session.cupAt - performance.now()) / 1000; f.innerHTML = session.cupAt ? `<u style="animation-duration:${Math.max(1, left).toFixed(2)}s"></u>` : ''; $('.cupboard aside h3', ui).textContent = session.cupAt ? 'Next up' : 'Waiting for a phone to come back'; }
session.on('cupwait', () => { if (screen === 'standings') fuse(); });
function finale() {
  hud.clear(); views = []; play('results'); stopRecap(); recap = new Recap(session.cup, { show, esc, pic, mug, tint, stage, sound, setTape: (f) => { tape = f; }, onPodium: () => session.reveal(), hear: (g, poses, events, i) => { views = [{ racer: i, x: 0, y: 0, w: 1, h: 1 }]; hear(g, poses, events); } }); return recap.run();
}
function results() {
  if (session.cup) return session.cup.over ? finale() : standings();
  const rows = session.results || [], top = rows.slice(0, 3), order = [top[1], top[0], top[2]].filter(Boolean), nextT = TRACKS[(TRACKS.findIndex((t) => t.id === session.trackDef.id) + 1) % TRACKS.length], many = rows.some((r) => r.total !== r.points);
  hud.clear(); views = [{ director: true, x: 0, y: 0, w: 1, h: 1 }]; stage.setViews(views); play('results'); const me = rows.find((r) => r.kind === 'keys'), humans = session.riders.filter((r) => r.kind !== 'bot').length;
  const head = humans === 1 && me ? (me.place === 1 ? 'You win!' : `${me.place}${suffix(me.place)} place`) : `${rows[0]?.name.split(' ')[0]} wins!`;
  show('results', `<div class="results"><section class="podium" data-in="left" style="--c:${riderOf(rows[0]?.look ?? 0).color}"><h2>${esc(head)}</h2><div class="steps">${order.map((r) => `<div class="s${r.place}" style="${tint(r.look)}">${pic(r.look)}<b>${r.place}</b></div>`).join('')}</div></section>
<section class="sheet" data-in><table><thead><tr><th></th><th></th><th>Rider</th><th>Time</th><th>Points</th>${many ? '<th>Total</th>' : ''}</tr></thead><tbody>${rows.map((r) => `<tr class="${r.kind !== 'bot' ? 'you' : ''}" style="${tint(r.look)}"><td><b>${r.place}</b></td><td>${mug(r.look)}</td><td>${esc(r.name)}</td><td>${r.time ? clock(r.time) : ''}</td><td>+${r.points}</td>${many ? `<td><b>${r.total}</b></td>` : ''}</tr>`).join('')}</tbody></table>
<div class="row"><button class="btn red big" data-main data-next-track="${nextT.id}"><span>Next: ${esc(nextT.name)}</span></button><button class="btn gold" data-go="again">Ride again</button><button class="btn line" data-back data-go="setup">${party ? 'Lobby' : 'Change setup'}</button><p class="led"></p></div></section></div>`);
}

// ---------------------------------------------------------------- session events
session.on('change', () => {
  forge.pinned = new Set([...session.players, ...(session.far?.others || [])].map((p) => p.look).filter(isCustom)); follow(); if (screen === 'rider') { if (rider()) refresh(); else lobby(); }
  if (session.phase === 'lobby' && party && racing && screen !== 'lobby') leaveRace(lobby);
  if (screen === 'lobby') { const s = session.settings; if (s.track !== pick.track) { pick.track = s.track; playTrail(s.track); preview(s.track); } pick.level = s.level; Object.assign(pick, { mode: s.mode, races: s.races, picks: s.picks }); refresh(); }
});
session.on('race', (d) => { if (!d?.attract) enterRace(d?.resumed); });
session.on('views', () => { if (racing && screen === 'race') setupViews(); });
session.on('results', () => { clearTimeout(endTimer); if (!entering) endTimer = setTimeout(() => { if (racing) results(); }, 1900); });
session.on('notice', ({ kind, player: p, far }) => {
  if (far) { if (kind === 'joined' && screen === 'lobby') sound.ui('join'); return toast(kind === 'left' ? `${p.name} lost connection${racing ? '. The horse runs on' : ''}` : kind === 'back' ? `${p.name} is back` : `${p.name} joined`, kind === 'left' ? 'bad' : ''); }
  if (kind === 'joined' && screen === 'lobby') sound.ui('join');
  if (kind === 'left') toast(racing && session.phase === 'results' ? `${p.name}'s phone dropped. ${session.cup ? 'The points are safe.' : ''}` : racing ? `${p.name}'s phone dropped. The horse runs on until it's back.` : `${p.name}'s phone dropped`, 'bad'); else if (kind === 'back') toast(`${p.name} is back`); else if (racing) toast(`${p.name} joined and rides in the next race`);
});
session.on('skip', () => recap?.skip());
// ---------------------------------------------------------------- playing online
let lostT = 0, wasIn = false; const banner = (text) => { const b = $('#banner'); b.textContent = text || ''; b.hidden = !text; };
const WHY = { nocode: 'There’s no room with that code', phones: 'That code is for phones. Ask your friend to press Invite friends online', full: 'That room is full', busy: 'The server is full. Try again in a minute', slow: 'Too many tries. Wait a few seconds', closed: 'That room has closed', replaced: 'This room is open in another tab' };
session.on('far', ({ state, why }) => {
  clearTimeout(lostT); if (state === 'in') { wasIn = true; banner(); if (screen === 'online') lobby(); } else if (state === 'lost') lostT = setTimeout(() => { if (session.far?.state === 'lost') banner('Connection lost. Getting you back in'); }, 900);
  else if (state === 'full') toast('The room is full. Eight riders at most', 'bad'); else if (state === 'lead') toast('You choose the trails now');
  else if (state === 'over') { banner(); toast(WHY[why] || 'Couldn’t reach that room', 'bad'); if (!wasIn) { session.quit(); party = false; online(); } else refresh(); }
});
session.on('waiting', (who) => { clearTimeout(lostT); if (!who) return banner(); lostT = setTimeout(() => banner(`Waiting for ${who}’s screen`), 1200); });
const smallHands = matchMedia('(pointer: coarse)').matches && Math.min(globalThis.screen.width, globalThis.screen.height) < 600;
function online(code = '') {
  show('online', `<div class="card online" data-in><button class="back" data-back>${icon('back')} Back</button><h2>Play online</h2>${smallHands ? '<p>Open this link on a laptop. Your phone will be the controller.</p><button class="btn red big" data-main data-go="copyhere">Copy this link</button>' : `<p>Everyone needs a laptop to watch on and a phone to ride with.</p><button class="btn red big" data-main data-go="makeroom">Start a room</button><form><label for="roomcode">Or join a friend’s room</label><div><input id="roomcode" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code" value="${esc(code)}"><button class="btn gold">Join</button></div></form>`}</div>`);
}
function goOnline(o) { wasIn = false; if (!party || session.phase === 'title') { party = true; session.openLobby({ party: true }); if (o.make) session.set({ track: pick.track, level: pick.level, mode: pick.mode, races: pick.races, picks: pick.picks }); } session.far = new Online(session, o); if (o.make || o.key) { if (screen !== 'lobby') lobby(); else refresh(); } }
ui.addEventListener('submit', (e) => { e.preventDefault(); const v = ($('#roomcode', ui)?.value || '').toUpperCase().replace(/[^A-Z]/g, ''); sound.unlock(); if (v.length !== 4) return toast('A room code is four letters', 'bad'); if (!session.far) goOnline({ code: v }); });
const inviteLink = () => `${(session.join?.url || location.origin).replace(/\/[A-Z]{4}$/, '')}/?room=${session.far?.code}`;
async function copy(text) { try { await navigator.clipboard.writeText(text); toast('Link copied. Send it to your friends'); } catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); toast(ok ? 'Link copied. Send it to your friends' : text); } }
function leaveRace(to) { stopRecap(); noPreview(); clearTimeout(endTimer); racing = false; paused = hold = false; hud.clear(); views = []; lastPoses = null; attract = null; play('menu'); showAttract(pick.track); to(); }
function startSolo() {
  session.openLobby({ party: false }); for (const p of locals().slice(1)) session.removeLocal(p.slot); session.setLook(locals()[0].id, pick.look, called(me())); session.set({ track: pick.track, level: pick.level, riders: 8, mode: pick.mode, races: pick.races, picks: pick.picks }); session.start();
}
function toast(text, tone = '') { if (!text) return; const t = document.createElement('p'); t.textContent = text; t.dataset.tone = tone; const box = $('#toasts'); while (box.childElementCount > 2) box.firstChild.remove(); box.append(t); setTimeout(() => { t.classList.add('gone'); setTimeout(() => t.remove(), 250); }, 4200); }

// ---------------------------------------------------------------- clicks
const GO = {
  solo: () => solo(), ride: startSolo, start: () => session.start(), again: () => session.again(), resume: () => pause(false), saddle: () => briefDone(),
  online: () => online(), makeroom: () => { if (!session.far) goOnline({ make: true }); }, invite: () => { if (!session.far) goOnline({ make: true }); }, copy: () => copy(inviteLink()), copyhere: () => copy(location.origin + (invited ? `/?room=${invited}` : '/')),
  party: () => { party = true; session.openLobby({ party: true }); session.set({ track: pick.track, level: pick.level, mode: pick.mode, races: pick.races, picks: pick.picks }); lobby(); },
  dressed: () => lobby(), next: () => session.nextRace(), skip: () => recap?.skip(),
  restart: () => { paused = false; session.pause(false); session.restart(); }, quit: () => { banner(); session.pause(false); leaveRace(title); },
  setup: () => { session.pause(false); if (party) return session.toLobby(); session.toLobby(); leaveRace(solo); },
};
ui.addEventListener('click', (e) => {
  if (screen === 'howto') { sound.unlock(); return briefDone(); }
  const b = e.target.closest('button,a'); if (!b) return; sound.unlock(); const d = b.dataset; if (busy && d.go) return;
  if (d.go) { sound.ui(d.go === 'ride' || d.go === 'start' ? 'ready' : 'tap'); return GO[d.go]?.(); }
  if (d.back !== undefined) { sound.ui('back'); banner(); return screen === 'rider' ? lobby() : title(); }
  sound.ui('tap');
  if (screen === 'creator') return; // its buttons look after themselves
  if (!session.leads() && (d.mode || d.races !== undefined || d.shuffle !== undefined || d.track || d.level !== undefined || d.step || d.nextTrack)) return toast(`${session.far.leader} chooses the race`);
  if (d.turn) step1(+d.turn); else if (d.shelf) { shelf = d.shelf; drawShelf(); } else if (d.make) { if (d.make === 'more') more(); else create(d.make === 'new'); }
  else if (d.mine) { const p = presets.list().find((q) => q.id === d.mine); if (p) choose(p.look, p.id); }
  else if (d.look !== undefined) { if (+d.look >= 0) choose(+d.look); else if (shelf === 'mine') { const all = presets.list(), p = all[Math.floor(Math.random() * all.length)]; choose(p.look, p.id); } else step1(1 + Math.floor(Math.random() * (RIDERS.length - 1))); }
  else if (d.mode) setPlan({ mode: d.mode }); else if (d.races !== undefined) setPlan({ races: +d.races }); else if (d.shuffle !== undefined) setPlan({ picks: [] }); else if (d.track) setTrack(d.track); else if (d.level !== undefined) setLevel(+d.level);
  else if (d.step) session.set({ riders: Math.max(2, Math.min(8, (session.settings.riders || 8) + +d.step)) });
  else if (d.add !== undefined) { const slot = locals().some((p) => p.slot === 0) ? 1 : 0; session.addLocal(slot); if (!slot) { who = null; const m = me(), p = session.players.find((q) => q.id === 'k0'); if (p) { p.mine = m.id; session.setLook('k0', m.look, called(m)); } } }
  else if (d.next) wardrobe(d.next);
  else if (d.swap) { const p = session.players.find((q) => String(q.id) === d.swap), n = session.players.filter((q) => q.square != null).length; session.setSquare(p, (p.square + 1) % n); }
  else if (d.drop) session.removeLocal(+d.id.slice(1));
  else if (d.kick) { const p = session.players.find((q) => String(q.id) === d.kick); session.kick(p?.pid ?? p?.id); }
  else if (d.nextTrack) { pick.track = d.nextTrack; store.set('trail', pick.track); session.set({ track: pick.track }); session.again(); }
});
addEventListener('pointerdown', () => sound.unlock(), { once: false, passive: true });
const corner = $('#corner');
function drawCorner() { corner.innerHTML = `<button data-c="mute" aria-pressed="${sound.muted}" aria-label="${sound.muted ? 'Turn sound on' : 'Turn sound off'}">${icon(sound.muted ? 'mute' : 'sound')}</button><button data-c="full" aria-label="Full screen"><svg viewBox="0 0 64 64" class="ico"><path d="M10 24V10h14M40 10h14v14M54 40v14H40M24 54H10V40" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`; }
function toggleMute() { sound.muted = !sound.muted; drawCorner(); }
corner.addEventListener('click', (e) => { const c = e.target.closest('button')?.dataset.c; sound.unlock(); if (c === 'mute') toggleMute(); else if (c === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); } e.target.closest('button')?.blur(); });
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { stage.resize(); session.sendLobby(); if (racing && screen === 'race' && views.length) setupViews(); }, 80); });

hud.onHot = () => { sound.play('tick', 0.55, 1.7); sound.play('tick', 0.45, 1.9, 0.07); };
window.__game = { session, stage, sound, hud, layout, get state() { return { screen, racing, hold, paused, busy, views, recap }; } };
let invited = new URLSearchParams(location.search).get('room')?.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || ''; if (location.search.includes('room=')) history.replaceState(null, '', location.pathname);
drawCorner(); const farMemo = session.memory()?.far; let room = null; try { room = sessionStorage.getItem('ddd-room'); } catch {}
const back = session.memory()?.cup ? session.resume() : null; // a refresh in the middle of a Grand Prix carries on with it
if (back) { party = true; Object.assign(pick, { track: session.settings.track, level: session.settings.level, mode: session.settings.mode, races: session.settings.races, picks: session.settings.picks }); if (back === 'lobby') { showAttract(pick.track); lobby(); } }
else if (invited && farMemo?.code !== invited) { showAttract(pick.track); online(invited); if (!smallHands) goOnline({ code: invited }); } else if (room) { showAttract(pick.track); GO.party(); if (farMemo) goOnline(farMemo); } else title(); // a refresh drops you back in the same room
 requestAnimationFrame(loop);
