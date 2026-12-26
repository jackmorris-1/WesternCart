// The big screen: menus, party lobby, the main loop, keyboard riders, split-screen layout, results.
import { Session, drawTour } from './session.js';
import { Stage } from '../render/stage.js';
import { Sound } from '../audio/sound.js';
import { Hud, portrait, tint, trackMap, clock, suffix, esc } from './hud.js';
import { icon } from '../shared/icons.js';
import { TRACKS, trackById } from '../shared/tracks.js';
import { Track } from '../shared/track.js';
import { RIDERS } from '../shared/riders.js';
import { World, DT } from '../shared/world.js';
import { Poses } from '../shared/poses.js';
import qrcode from '/vendor/qrcode-generator/dist/qrcode.mjs';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ui = $('#ui'), body = document.body, wait = (ms) => new Promise((r) => setTimeout(r, ms)), frames = (n) => new Promise((r) => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); });
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('ddd.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ddd.' + k, JSON.stringify(v)); } catch {} } };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const session = new Session({ attract: false }), stage = new Stage($('#stage'), { quality: 'high' }), sound = new Sound(), hud = new Hud($('#hud'));
const pick = { look: store.get('look', 0), track: trackById(store.get('track', TRACKS[0].id)).id, level: store.get('level', 1), song: store.get('song', 'own'), mode: 'single', tour: null };
const LEVELS = ['Easy', 'Medium', 'Hard'], ROUGH = ['Easy going', 'Fair', 'Rough'];
const tracks = new Map(), trackOf = (id) => { if (!tracks.has(id)) tracks.set(id, new Track(trackById(id))); return tracks.get(id); };

const locals = () => session.players.filter((p) => p.kind === 'keys').sort((a, b) => a.slot - b.slot);
let screen = 'boot', party = false, attract = null, racing = false, hold = false, paused = false, busy = false, views = [], endTimer = 0;

// ---------------------------------------------------------------- picture behind the menus
// Choosing a trail must feel instant, but building one takes a moment. So its shape, drawn from the real trail, goes up
// at once, and the living scene takes over when you rest on it.
const still = $('#still');
function cover(id) {
  still.className = 'on'; if (still.dataset.id === id) return; still.dataset.id = id;
  const m = trackMap(trackOf(id)); still.innerHTML = `<div><svg viewBox="0 0 ${m.w} ${m.h}" width="100%" height="100%">${m.svg.slice(m.svg.indexOf('>') + 1)}</div>`;
}
const uncover = () => { still.className = ''; };
async function showAttract(id) {
  if (attract?.id === id && !attract.stale) { if (attract.world) uncover(); return; } const my = attract = { id }; const def = trackById(id); cover(id); await frames(3); if (attract !== my || racing) return;
  const riders = RIDERS.map((r, look) => ({ name: r.name, look }));
  const world = new World(def, riders.map(() => ({ bot: true })), { level: 1, laps: 99, seed: (Math.random() * 1e6) | 0, count: 0.01 });
  for (let i = 0; i < 60 * 9; i++) { world.step([]); world.events.length = 0; }
  await frames(2); if (attract !== my || racing) return;
  await stage.load(def, riders); if (attract !== my) return;
  for (const h of stage.horses || []) h.tag.material.visible = false; // name labels would show through the title
  stage.setViews([{ director: true, x: 0, y: 0, w: 1, h: 1 }]); cine(0); Object.assign(my, { world, poses: new Poses(8), acc: 0 }); my.poses.capture(world); await frames(4); if (attract === my) uncover();
}
let previewTimer; const preview = (id) => { clearTimeout(previewTimer); if (attract?.id === id && attract.world) return uncover(); if (attract) attract = { id: '', stale: true }; cover(id); previewTimer = setTimeout(() => { if (!racing) showAttract(id); }, 650); };

// ---------------------------------------------------------------- songs. Each trail has its own; you may overrule it.
const songs = () => { const l = sound.songs; return (Array.isArray(l) ? l : l instanceof Map ? [...l].map(([id, v]) => ({ id, ...(typeof v === 'string' ? { name: v } : v) })) : l ? Object.entries(l).map(([id, v]) => ({ id, ...(typeof v === 'string' ? { name: v } : v) })) : []).map((s) => (typeof s === 'string' ? { id: s, name: s } : { ...s, name: s.name || s.title || s.id })); };
const songId = (track, want) => (want && want !== 'own' && songs().some((s) => s.id === want) ? want : track), songName = (id) => songs().find((s) => s.id === id)?.name || '';
let songTimer; function hearTrail() { clearTimeout(songTimer); if (!sound.preview || screen !== 'trails') return; songTimer = setTimeout(() => { const p = plan(); if (screen === 'trails' && !racing) { if (p.mode === 'single' || p.song !== 'own') sound.preview(songId(p.track, p.song)); } }, 700); }
const best = () => store.get('best', {});

// ---------------------------------------------------------------- main loop
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (busy) return;
  if (racing) {
    drive(dt);
    const { poses, events } = hold || paused ? { poses: lastPoses, events: [] } : session.frame(dt); if (!poses || !session.world) return; lastPoses = poses;
    stage.update(session.world, poses, paused ? 0 : dt, events); stage.render(); hud.update(poses, dt, events); hear(session.world, poses, events);
  } else if (attract?.world) {
    const a = attract; a.acc = Math.min(a.acc + dt, 0.1); const ev = [];
    while (a.acc >= DT) { a.world.step([]); a.poses.capture(a.world); ev.push(...a.world.events); a.world.events.length = 0; a.acc -= DT; }
    const p = a.poses.at(a.acc / DT, dt); stage.update(a.world, p, dt, ev); stage.render();
  }
}
let lastPoses = null, song = '';
const play = (name) => { song = name; clearTimeout(songTimer); sound.music(name, racing || name === 'race' || name === 'final' ? songId(session.trackDef?.id, session.settings.song) : undefined); };
const frameArg = { riders: [], hazards: [] };
function hear(w, poses, events) {
  if (song === 'race' && events.some((e) => e.type === 'lap' && e.last && (!views[0]?.director ? views.some((v) => v.racer === e.i) : true))) play('final');
  const ears = views.filter((v) => v.racer !== undefined).map((v) => v.racer), lead = w.racers.reduce((a, r) => (r.prog > a.prog ? r : a), w.racers[0]).i, listen = ears.length ? ears : [lead], own = ears.length ? 1 : 0.55;
  const near = (x, z) => { let d = 1e9; for (const i of listen) { const p = poses[i]; d = Math.min(d, Math.hypot(p.x - x, p.z - z)); } return d; }, fall = (d) => Math.max(0, 1 - d / 70) ** 2;
  for (const e of events) sound.event(e, e.i === undefined || e.i < 0 ? (e.x === undefined ? 1 : fall(near(e.x, e.z))) : listen.includes(e.i) || listen.includes(e.to) ? own : 0.45 * fall(near(poses[e.i].x, poses[e.i].z)));
  if (paused || hold) return;
  frameArg.riders = w.racers.map((r, i) => { const o = w.track.paths?.[r.path || 0] || w.track, i0 = (r.idx || 0) % o.N, k = o.kind[i0], sf = o.surf?.[i0]; return { surf: sf, speed: r.speed, gain: listen.includes(i) ? own / Math.sqrt(listen.length) : 0.45 * fall(near(poses[i].x, poses[i].z)), surface: k >= 2 || sf === 4 ? 'wood' : Math.abs(r.d) > o.hw[i0] + 0.3 ? 'scrub' : 'dirt', drift: r.drift, level: r.charge >= 2 ? 3 : r.charge >= 1.15 ? 2 : r.charge >= 0.5 ? 1 : 0, boost: r.boostT > 0, star: r.starT > 0, train: r.trainT > 0, air: r.air > 0 }; });
  frameArg.hazards = []; for (const h of w.track.hazards) for (const p of w.track.hazardParts(h, w.time)) frameArg.hazards.push({ type: h.type, gain: fall(near(p.x, p.z) * 0.6), warn: p.warn, running: p.running });
  sound.frame(frameArg);
}

// ---------------------------------------------------------------- keyboard riders
const down = new Set(), steer = [0, 0];
const ONE = [{ left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], act: ['Space', 'ShiftLeft', 'ShiftRight', 'Slash'], item: ['KeyE', 'KeyQ', 'Period', 'Enter'], label: { steer: ['A', 'D'], act: 'Space', item: 'E' } }];
const TWO = [{ left: ['KeyA'], right: ['KeyD'], act: ['Space', 'ShiftLeft'], item: ['KeyE', 'KeyQ'], label: { steer: ['A', 'D'], act: 'Space', item: 'E' } }, { left: ['ArrowLeft'], right: ['ArrowRight'], act: ['Slash', 'ShiftRight'], item: ['Period', 'Enter'], label: { steer: ['←', '→'], act: '/', item: '.' } }];
const keysFor = () => (locals().length > 1 ? TWO : ONE), any = (l) => l.some((c) => down.has(c));
function drive(dt) {
  const sets = keysFor(); locals().forEach((p, n) => { const k = sets[n]; if (!k) return; const want = (any(k.right) ? 1 : 0) - (any(k.left) ? 1 : 0), rate = want === 0 || want * steer[n] < 0 ? 12 : 7; steer[n] += Math.max(-rate * dt, Math.min(rate * dt, want - steer[n])); Object.assign(session.keys[p.slot], { steer: steer[n], drift: any(k.act), held: any(k.item), assist: false }); });
}
addEventListener('blur', () => down.clear());
addEventListener('keyup', (e) => down.delete(e.code));
addEventListener('keydown', (e) => {
  sound.unlock(); if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (racing && !paused && !hold && screen === 'race') {
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); return pause(true); }
    if (/^(Arrow|Space|Slash|Period|Enter|Key[ADEQ]|Shift)/.test(e.code)) e.preventDefault();
    if (!e.repeat) { down.add(e.code); locals().forEach((p, n) => { if (keysFor()[n]?.item.includes(e.code)) { session.keys[p.slot].use++; session.keys[p.slot].held = true; } }); } return;
  }
  if (e.target.matches?.('input')) { if (e.code === 'Enter') { e.preventDefault(); $('[data-main]:not(:disabled)', ui)?.focus(); } return; }
  if (e.code === 'Escape') { const b = $('[data-back]', ui); if (b) { e.preventDefault(); b.click(); } return; }
  if (e.code === 'KeyM') return toggleMute();
  if (screen === 'howto') { const id = howKey(e.code); if (id) { e.preventDefault(); $$(`[data-try="${id}"]`, ui).forEach((n) => n.classList.add('ok')); return; } }
  if (e.code === 'Enter' && !ui.contains(document.activeElement)) { const m = $('[data-main]:not(:disabled)', ui); if (m) { e.preventDefault(); m.click(); } return; }
  if (e.code.startsWith('Arrow')) { e.preventDefault(); move(e.code.slice(5)); }
});
function move(dir) { // arrow keys go to the nearest thing in that direction
  const all = $$('button:not(:disabled),a[href],input', ui).filter((b) => b.offsetParent), cur = document.activeElement; if (!all.includes(cur)) return ($('[data-main]:not(:disabled)', ui) || all[0])?.focus();
  const a = cur.getBoundingClientRect(), cx = a.left + a.width / 2, cy = a.top + a.height / 2; let best = null, bs = 1e9;
  for (const b of all) { if (b === cur) continue; const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy, along = { Left: -dx, Right: dx, Up: -dy, Down: dy }[dir], off = Math.abs(dir === 'Left' || dir === 'Right' ? dy : dx); if (along < 8) continue; const s = along + off * 2.2; if (s < bs) { bs = s; best = b; } }
  if (best) { best.focus({ preventScroll: false }); if (best.getAttribute('role') === 'radio' && best.parentNode === cur.parentNode) best.click(); }
}

// ---------------------------------------------------------------- shared bits of markup
const kbd = (k) => `<kbd>${esc(k)}</kbd>`;
const levelPick = () => `<div class="seg" role="radiogroup" aria-label="Rivals">${LEVELS.map((n, i) => `<button role="radio" data-level="${i}">${n}</button>`).join('')}</div>`;
const mark = (sel, on) => $$(sel, ui).forEach((b) => b.setAttribute('aria-checked', on(b)));
const plan = () => (party ? session.settings : pick);
function choose(o) { // { track } or { mode }
  if (o.track) { pick.track = o.track; pick.mode = 'single'; store.set('track', o.track); preview(o.track); } if (o.mode) { pick.mode = o.mode; if (o.mode === 'tour') pick.tour = o.tour || drawTour(); }
  if (party) session.set(o.track ? { track: o.track } : { mode: o.mode, tour: pick.tour }); refresh(); hearTrail();
}
function setLevel(l) { pick.level = l; store.set('level', l); if (party) session.set({ level: l }); refresh(); }
function setSong(step) { const ids = ['own', ...songs().map((s) => s.id)], i = Math.max(0, ids.indexOf(plan().song)); pick.song = ids[(i + step + ids.length) % ids.length]; store.set('song', pick.song); if (party) session.set({ song: pick.song }); refresh(); hearTrail(); }
// The camera for each menu screen. load() puts the stage back to automatic, so this is asked again after a load.
const SHOT = { title: 'menu', rider: 'menu', trails: 'trails', lobby: 'lobby', results: 'results' };
const cine = (dur) => { if (SHOT[screen]) stage.cine?.(SHOT[screen], { dur: dur ?? (screen === 'results' ? 2 : 0.8) }); };
function ghost(from, ms = 420) { // never blocks: it takes no clicks, and a newer one replaces it
  for (const g of $$('.ghost', body)) g.remove(); if (calm.matches || !from.childElementCount) return;
  const g = document.createElement('div'); g.className = 'ghost'; g.inert = true; g.append(...from.childNodes); body.append(g);
  g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease', fill: 'forwards' }).onfinish = () => g.remove();
}
function show(name, html, focus = '[data-main]') {
  const changed = name !== screen; if (changed) ghost(ui); screen = name; body.dataset.screen = name; ui.innerHTML = html; refresh(); if (focus) $(focus, ui)?.focus({ preventScroll: true });
  if (changed) cine();
  if (changed && !calm.matches) $$('[data-in]', ui).forEach((n, i) => n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 120 + i * 90, easing: 'ease', fill: 'backwards' }));
}
const back = (to, label = 'Back') => `<button class="back" data-back="${to}">${icon('back')}<span>${label}</span></button>`;

// How hard a trail rides: WORLD's own rating if the trail has one, else how much of it is tight bends and hazards.
const rough = new Map(); function roughness(id) {
  if (rough.has(id)) return rough.get(id); const d = trackById(id).difficulty; let v = 1;
  if (typeof d === 'number') v = Math.max(0, Math.min(2, Math.round(d) - 1)); else if (typeof d === 'string') v = /easy|gentle/i.test(d) ? 0 : /hard|rough|expert/i.test(d) ? 2 : 1;
  else { const T = trackOf(id); let n = 0; for (let i = 0; i < T.N; i++) if (Math.abs(T.curv[i]) > 0.0125) n++; const q = n / T.N + (T.hazards?.length || 0) * 0.05; v = q > 0.275 ? 2 : q > 0.15 ? 1 : 0; }
  rough.set(id, v); return v;
}

// ---------------------------------------------------------------- screens
function title() {
  party = false; racing = false; hold = paused = false; hud.clear(); views = []; play('menu'); if (session.phase !== 'title') session.quit(); clearTimeout(previewTimer); if (attract) attract.stale = attract.stale || !attract.world; showAttract(pick.track);
  show('title', `<div class="title"><h1 data-in="left"><span>Dust Devil</span><strong>Derby</strong></h1><nav class="menu" data-in>
<button data-main data-go="solo"><b>Ride solo</b><small>On this keyboard, against seven rivals</small></button><button data-go="party"><b>Host a party</b><small>Everyone rides with their phone</small></button><a href="/join"><b>Join a party</b><small>Ride from this device</small></a><button data-go="help"><b>How to ride</b><small>Three things to know</small></button></nav></div>`);
}
function rider() {
  party = false; pick.mode = 'single'; show('rider', `<div class="pickrider"><section class="hero" data-in="left"><div class="bust"></div><h2></h2></section>
<section class="setup" data-in>${back('title')}<h2>Who’s riding?</h2><div class="looks" role="radiogroup" aria-label="Rider">${RIDERS.map((r, i) => `<button role="radio" data-look="${i}" aria-label="${esc(r.name)}" style="--c:${tint(i)}">${portrait(i)}</button>`).join('')}</div>
<button class="btn blood big" data-main data-go="trails">Pick a trail</button></section></div>`, `[data-look="${pick.look}"]`);
}
function trails() {
  if (!racing) preview(plan().track);
  show('trails', `<div class="trails"><section class="list" data-in="left">${back(party ? 'lobby' : 'rider')}<h2>Pick a trail</h2>
<div class="names" role="radiogroup" aria-label="Trail">${TRACKS.map((t) => `<button role="radio" data-track="${esc(t.id)}">${esc(t.name)}</button>`).join('')}<button role="radio" class="odd" data-mode="random">Random trail</button><button role="radio" class="odd" data-mode="tour">Tour of four</button></div></section>
<section class="about" data-in><div class="sheetmap"></div><div class="words"><h1></h1><p class="blurb"></p><dl></dl></div>
<div class="bar"><div class="field"><h3>Rivals</h3>${levelPick()}</div><div class="field songs"><h3>Song</h3><div class="step"><button data-song="-1" aria-label="Previous song">${icon('back')}</button><b></b><button data-song="1" aria-label="Next song">${icon('back')}</button></div></div><button class="btn blood big" data-main data-go="${party ? 'picked' : 'ride'}">${party ? 'Take this trail' : 'Ride out'}</button></div></section></div>`, '.names [aria-checked=true]'); hearTrail();
}
function drawTrail() {
  const p = plan(), box = $('.about', ui); if (!box) return; const key = [p.mode, p.track, p.song, (p.tour || []).join(), songs().length].join('|'); if (box.dataset.v === key) return; box.dataset.v = key;
  const t = trackById(p.track), one = p.mode === 'single', b = best()[t.id], m = one && trackMap(trackOf(t.id));
  $('h1', box).textContent = one ? t.name : p.mode === 'random' ? 'Random trail' : 'Tour of four'; $('.blurb', box).textContent = one ? t.blurb || '' : p.mode === 'random' ? 'The trail is picked at the start.' : 'Four trails, one after another. Points add up, and the most points wins.';
  $('dl', box).innerHTML = one ? `<div><dt>Going</dt><dd class="r${roughness(t.id)}"><i></i><i></i><i></i>${ROUGH[roughness(t.id)]}</dd></div><div><dt>Best time</dt><dd>${b ? `${clock(b.t)}, ${esc(b.name)}` : 'Nobody yet'}</dd></div>` : '';
  const map = $('.sheetmap', box); map.hidden = p.mode === 'random'; map.className = `sheetmap${one ? '' : ' tour'}`;
  map.innerHTML = one ? `<div class="m" style="aspect-ratio:${m.w}/${m.h}">${m.svg}</div>${m.routes.length || m.cuts.length ? `<ul>${m.routes.length ? '<li class="way">Other way round</li>' : ''}${m.cuts.length ? '<li class="cut">Shortcut</li>' : ''}</ul>` : ''}` : p.mode === 'tour' ? `<ol>${(p.tour || []).map((id) => `<li>${esc(trackById(id).name)}</li>`).join('')}</ol><button data-mode="tour" data-deal>Deal four more</button>` : '';
  $('.songs', box).hidden = !songs().length; $('.songs b', box).textContent = p.song === 'own' || !songName(p.song) ? 'Trail’s own song' : songName(p.song);
  const on = $('.names [aria-checked=true]', ui); if (on) { const l = on.parentNode, a = on.offsetTop, h = on.offsetHeight; if (a < l.scrollTop + h) l.scrollTop = a - h; else if (a + h * 2 > l.scrollTop + l.clientHeight) l.scrollTop = a + h * 2 - l.clientHeight; }
}
function lobby() {
  party = true; preview(session.settings.track); show('lobby', `<div class="lobby"><section class="join" data-in="left">${back('title', 'Close the room')}
<div class="poster"><h2>Scan to ride</h2><div class="qr" role="img" aria-label="QR code to join"></div><p class="or">or open <b class="url"></b><br>and type</p><div class="code"></div></div><p class="wifi">${icon('wifi')}<span></span></p></section>
<section class="crew" data-in><div class="riders"></div>
<div class="bar"><button class="trailcard" data-go="trails"><span class="m"></span><span><b></b><small>Change trail</small></span></button><div class="field"><h3>Rivals</h3>${levelPick()}</div><div class="field"><h3>Horses</h3><div class="step"><button data-step="-1" aria-label="Fewer horses">−</button><b></b><button data-step="1" aria-label="More horses">+</button></div></div>
<button class="btn blood big start" data-main data-go="start"><span>Start the race</span><small></small></button></div></section></div>`); drawCode();
}
let qrFor = ''; function drawCode() {
  const box = $('.qr', ui); if (!box) return; const j = session.join || {}, code = session.code || '';
  const c = $('.code', ui); if (c.dataset.v !== code) { c.dataset.v = code; c.innerHTML = [...(code || '····')].map((l) => `<b>${esc(l)}</b>`).join(''); }
  if (j.url && (box.dataset.v !== j.url)) { box.dataset.v = j.url; const q = qrcode(0, 'M'); q.addData(j.url); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; box.innerHTML = `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" shape-rendering="crispEdges"><path d="${d}" fill="#0b0a09"/></svg>`; }
  const text = (j.text || j.url || '').replace(/^https?:\/\//, ''); $('.url', ui).textContent = text; $('.wifi span', ui).textContent = /^(\d+\.){3}\d+/.test(text) ? 'Phones need the same Wi-Fi as this screen' : 'Works from any network';
}
const bars = (p) => { const n = !p.connected ? 0 : !p.rtt ? 2 : p.rtt < 35 ? 3 : p.rtt < 90 ? 2 : 1; return `<i class="bars b${n}"><u></u><u></u><u></u></i>`; };
const cards = new Map();
function drawRiders() {
  const box = $('.riders', ui); if (!box) return; if (!box.childElementCount) cards.clear();
  const ps = session.players.filter((p) => p.kind !== 'bot'), total = Math.max(session.settings.riders || 8, ps.length), keysN = ps.filter((p) => p.kind === 'keys').length;
  const want = ps.map((p) => ({ key: 'p' + p.id, p })); for (let i = ps.length; i < 8; i++) want.push({ key: 'e' + i, add: i === ps.length && keysN < 2, bot: i < total });
  const seen = new Set();
  want.forEach((w, n) => {
    seen.add(w.key); let c = cards.get(w.key); if (!c) { c = document.createElement('div'); cards.set(w.key, c); if (w.p) { c.dataset.fresh = 1; } }
    let html, cls;
    if (w.p) { const p = w.p; cls = `rider${p.connected === false ? ' away' : ''}${p.ready ? ' ready' : ''}`; c.style.setProperty('--c', tint(p.look));
      const sub = p.kind === 'keys' ? `${icon('keyboard')} ${keysN > 1 && p === locals()[1] ? 'Arrows, / and .' : keysN > 1 ? 'A D, Space, E' : 'This keyboard'}` : p.connected === false ? 'Phone dropped, hang on' : p.rtt ? `${bars(p)}${p.rtt < 35 ? 'Strong signal' : p.rtt < 90 ? 'Fair signal' : 'Weak signal'}` : `${bars(p)}Connecting`;
      html = `<div class="face">${portrait(p.look)}</div><div class="who"><b>${esc(p.name)}</b><span>${sub}</span></div>${p.kind === 'keys' ? `<div class="acts"><button data-next="${esc(p.id)}">Change</button><button data-drop="${n}" data-id="${esc(p.id)}">Remove</button></div>` : `<div class="acts">${p.ready ? '<em>Ready</em>' : p.connected === false ? '<i></i>' : '<span>Not ready</span>'}<button data-kick="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">Remove</button></div>`}`; }
    else if (w.add) { cls = 'rider add'; html = `<button data-add>${icon('keyboard')}<b>Ride on this keyboard</b></button>`; }
    else { cls = `rider empty${w.bot ? '' : ' off'}`; html = `<span>${w.bot ? 'Rival' : 'Empty'}</span>`; }
    if (c.className !== cls) c.className = cls; if (c._h !== html) { c._h = html; const f = c.contains(document.activeElement); c.innerHTML = html; if (f) $('button', c)?.focus(); } if (box.children[n] !== c) box.insertBefore(c, box.children[n] || null);
    if (c.dataset.fresh) { delete c.dataset.fresh; if (screen === 'lobby') { if (!calm.matches) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'ease' }); } }
  });
  for (const [k, c] of cards) if (!seen.has(k)) { c.remove(); cards.delete(k); }
  const phones = ps.filter((p) => p.kind === 'phone' && p.connected !== false), slow = phones.filter((p) => !p.ready).length, s = $('.start', ui); s.disabled = !ps.length; $('span', s).textContent = ps.length ? 'Start the race' : 'Waiting for riders'; $('small', s).textContent = slow ? `${slow} not ready yet` : ''; $('small', s).hidden = !slow;
  $('.field .step b', ui).textContent = total; $('[data-step="-1"]', ui).disabled = total <= Math.max(2, ps.length); $('[data-step="1"]', ui).disabled = total >= 8;
  const g = session.settings, tc = $('.trailcard', ui), key = `${g.mode}|${g.track}`; if (tc.dataset.v !== key) { tc.dataset.v = key; const one = g.mode === 'single', m = one && trackMap(trackOf(g.track)); $('.m', tc).innerHTML = one ? m.svg : icon('horse'); $('b', tc).textContent = one ? trackById(g.track).name : g.mode === 'random' ? 'Random trail' : 'Tour of four'; }
}
function refresh() {
  const s = plan(); mark('[data-track]', (b) => s.mode === 'single' && b.dataset.track === s.track); mark('[data-mode]', (b) => b.dataset.mode === s.mode); mark('[data-level]', (b) => +b.dataset.level === s.level); mark('[data-look]', (b) => +b.dataset.look === pick.look);
  const h = $('.hero', ui); if (h) { h.style.setProperty('--c', tint(pick.look)); if (h.dataset.v !== String(pick.look)) { h.dataset.v = pick.look; const b = $('.bust', h); b.innerHTML = portrait(pick.look); $('h2', h).textContent = RIDERS[pick.look].name; if (!calm.matches) b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease' }); } }
  if (screen === 'lobby') { drawCode(); drawRiders(); } if (screen === 'trails') drawTrail();
}
// Three things to learn. Pressing a key marks it off, so nobody leaves unsure.
const howCard = (k) => [['steer', k.steer, 'Steer', 'Your horse runs by itself'], ['act', [k.act], 'Drift and jump', 'Hold in a bend to drift, then let go for a burst of speed. Press at a log or gap to jump'], ['item', [k.item], 'Use your item', 'Ride through a crate to get one']].map(([id, keys, name, text]) => `<li data-try="${id}"><p>${keys.map(kbd).join('')}</p><b>${name}</b><span>${text}</span></li>`).join('');
const howKey = (code) => { const sets = locals().length > 1 ? TWO : ONE; for (const k of sets) { if (code === 'Enter') return ''; if (k.left.includes(code) || k.right.includes(code)) return 'steer'; for (const z of ['act', 'item']) if (k[z].includes(code)) return z; } return ''; };
function howto(from) {
  const ks = keysFor().slice(0, Math.max(1, locals().length)); if (from !== 'title') { hold = true; hud.root.hidden = true; }
  show('howto', `<div class="how${ks.length > 1 ? ' two' : ''}" role="dialog" aria-label="How to ride" data-in><h2>How to ride</h2>${ks.map((k, i) => `${ks.length > 1 ? `<h3>${esc(locals()[i].name)}</h3>` : ''}<ul>${howCard(k.label)}</ul>`).join('')}<div class="foot"><p>Try the keys now. They light up.</p><button class="btn blood big" data-main ${from === 'title' ? 'data-back="title"' : 'data-go="saddle"'}>${from === 'title' ? 'Got it' : 'Start'} ${kbd('Enter')}</button></div></div>`);
}
function pause(on) {
  if (!racing || paused === on || screen === 'results') return; paused = on; down.clear(); session.pause(on); if (!on) { play(song); return raceScreen(); } sound.ui('back'); sound.music(null);
  show('paused', `<div class="pausebox" role="dialog" aria-label="Paused" data-in="left"><h2>Paused</h2><nav class="menu"><button data-main data-back data-go="resume"><b>Keep riding</b></button><button data-go="restart"><b>Restart the race</b></button><button data-go="setup"><b>${party ? 'Back to the lobby' : 'Change trail'}</b></button><button data-go="quit"><b>Quit to title</b></button></nav></div>`);
}
function raceScreen() { hold = false; hud.root.hidden = false; ghost(ui); screen = 'race'; body.dataset.screen = 'race'; ui.innerHTML = ''; document.activeElement?.blur(); }

// ---------------------------------------------------------------- race
export function layout(n, wide = innerWidth >= innerHeight) {
  if (n <= 1) return { cells: [[0, 0, 1, 1]], spare: null };
  if (n === 2) return { cells: wide ? [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]] : [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]], spare: null };
  const c = n <= 4 ? 2 : n <= 6 ? 3 : 4, cells = []; for (let i = 0; i < c * 2; i++) cells.push([(i % c) / c, i < c ? 0 : 0.5, 1 / c, 0.5]);
  return { cells: cells.slice(0, n), spare: n < c * 2 ? cells[n] : null };
}
const rect = ([x, y, w, h]) => ({ x, y, w, h });
function setupViews() {
  const mine = session.riders.map((r, i) => ({ r, i })).filter(({ r }) => r.kind === 'keys' || (r.kind === 'phone' && !r.view));
  const L = layout(mine.length); views = mine.length ? mine.map(({ i }, n) => ({ racer: i, ...rect(L.cells[n]) })) : [{ director: true, x: 0, y: 0, w: 1, h: 1 }];
  const keys = {}, lessons = {}; locals().forEach((p, n) => { const k = n ? 'taught2' : 'taught'; keys[p.id] = keysFor()[n]?.label; lessons[p.id] = { known: store.get(k, {}), save: (v) => store.set(k, v) }; });
  stage.setViews(views); hud.setup({ world: session.world, riders: session.riders, views, spare: L.spare && mine.length ? rect(L.spare) : null, keys, lessons });
}
async function wipe(text, sub, work) {
  const w = $('#wipe'); $('p', w).textContent = text; $('small', w).textContent = sub || ''; w.className = 'in'; await wait(calm.matches ? 30 : 440); try { await work(); } catch (e) { console.error(e); } await frames(3); w.className = 'out'; await wait(calm.matches ? 30 : 620); w.className = '';
}
async function enterRace() {
  clearTimeout(endTimer); clearTimeout(previewTimer); busy = false; hold = true; paused = false; const tour = session.tourInfo();
  await wipe(session.trackDef.name, tour ? `Trail ${tour.n} of ${tour.of}` : session.trackDef.blurb, async () => {
    busy = true; attract = null; uncover(); ui.innerHTML = ''; await frames(1); await stage.load(session.trackDef, session.riders); racing = true; lastPoses = new Poses(session.world.racers.length); lastPoses.capture(session.world); lastPoses = lastPoses.at(1); setupViews(); for (const g of $$('.ghost', body)) g.remove(); screen = 'race'; body.dataset.screen = 'race'; hud.root.hidden = false; last = performance.now(); busy = false; play('race');
  });
  if (locals().length && !store.get('howto', false)) howto(); else raceScreen();
}
function results() {
  const tour = session.tourInfo(), raw = session.results || [], rows = tour?.over ? [...raw].sort((a, b) => b.total - a.total).map((r, i) => ({ ...r, place: i + 1 })) : raw, id = session.trackDef.id, nextT = TRACKS[(TRACKS.findIndex((t) => t.id === id) + 1) % TRACKS.length], many = !!tour || raw.some((r) => r.total !== r.points);
  let record = false; for (const r of raw) if (r.kind !== 'bot' && r.finished) { const all = best(); if (!all[id] || r.time < all[id].t) { all[id] = { t: r.time, name: r.name }; store.set('best', all); record = r; } }
  ghost(hud.root, 700); hud.clear(); views = [{ director: true, x: 0, y: 0, w: 1, h: 1 }]; stage.setViews(views); play('results'); const me = rows.find((r) => r.kind === 'keys'), humans = session.riders.filter((r) => r.kind !== 'bot').length, win = rows[0], won = tour?.over ? ' the tour' : '';
  const head = humans === 1 && me ? (me.place === 1 ? `You win${won}` : `You came ${me.place}${suffix(me.place)}`) : `${win?.name.split(' ')[0]} wins${won}`;
  const main = tour && !tour.over ? ['again', `Next trail: ${trackById(tour.next).name}`] : tour ? ['again', 'Ride a new tour'] : session.settings.mode === 'random' ? ['again', 'Another random trail'] : null;
  show('results', `<div class="results"><section class="winner" data-in="left" style="--c:${tint(win?.look ?? 0)}"><div><h3>${esc(win?.name)}</h3><p>${tour?.over ? `${win.total} points` : clock(win?.time || 0)}</p></div></section>
<section class="sheet" data-in><p class="where">${tour ? `Trail ${tour.n} of ${tour.of}, ` : ''}${esc(session.trackDef.name)}</p><h2>${esc(head)}</h2>${record ? `<p class="record">New best time: ${clock(record.time)}, ${esc(record.name)}</p>` : ''}<table><thead><tr><th></th><th></th><th>Rider</th><th>Time</th><th>Points</th>${many ? '<th>Total</th>' : ''}</tr></thead><tbody>${rows.map((r) => `<tr class="${r.kind !== 'bot' ? 'you' : ''}" style="--c:${tint(r.look)}"><td><b>${r.place}</b></td><td>${portrait(r.look)}</td><td>${esc(r.name)}</td><td>${r.time ? clock(r.time) : ''}</td><td>+${r.points}</td>${many ? `<td><b>${r.total}</b></td>` : ''}</tr>`).join('')}</tbody></table>
<div class="row">${main ? `<button class="btn blood big" data-main data-go="${main[0]}">${esc(main[1])}</button>` : `<button class="btn blood big" data-main data-next-track="${nextT.id}">Next: ${esc(nextT.name)}</button><button class="btn hide" data-go="again">Ride it again</button>`}<button class="btn hide" data-back data-go="setup">${party ? 'Lobby' : 'Pick a trail'}</button></div></section></div>`);
}

// ---------------------------------------------------------------- session events
session.on('change', () => {
  if (session.phase === 'lobby' && party && racing && screen !== 'lobby') leaveRace(lobby);
  if (!party || racing) return; const s = session.settings; if ((screen === 'lobby' || screen === 'trails') && s.track !== pick.track) { pick.track = s.track; preview(s.track); hearTrail(); } pick.level = s.level; pick.mode = s.mode; pick.tour = s.tour;
  if (session.picking && screen === 'lobby') return trails(); if (!session.picking && screen === 'trails') { play('menu'); return lobby(); } if (screen === 'lobby' || screen === 'trails') refresh();
});
session.on('race', (d) => { if (!d?.attract) enterRace(); });
session.on('views', () => { if (racing && screen === 'race') setupViews(); });
session.on('results', () => { clearTimeout(endTimer); endTimer = setTimeout(() => { if (racing) results(); }, 1900); });
session.on('notice', ({ kind, player: p }) => {
  if (kind === 'joined' && screen === 'lobby') sound.ui('join');
  if (kind === 'left') toast(racing ? `${p.name}'s phone dropped. The horse runs on until it's back.` : `${p.name}'s phone dropped`, 'bad'); else if (kind === 'back') toast(`${p.name} is back`); else if (racing) toast(`${p.name} joined and rides in the next race`);
});
function leaveRace(to) { clearTimeout(endTimer); racing = false; paused = hold = false; hud.clear(); views = []; lastPoses = null; attract = null; play('menu'); showAttract(pick.track); to(); }
function startSolo() {
  pick.look = Math.max(0, pick.look); store.set('look', pick.look); session.openLobby({ party: false }); for (const p of locals().slice(1)) session.removeLocal(p.slot); session.setLook(locals()[0].id, pick.look); session.set({ track: pick.track, mode: pick.mode, tour: pick.tour, song: pick.song, level: pick.level, riders: 8 }); session.start();
}
function toast(text, tone = '') { if (!text) return; const t = document.createElement('p'); t.textContent = text; t.dataset.tone = tone; const box = $('#toasts'); while (box.childElementCount > 2) box.firstChild.remove(); box.append(t); setTimeout(() => { t.classList.add('gone'); setTimeout(() => t.remove(), 250); }, 4200); }

// ---------------------------------------------------------------- clicks
const GO = {
  solo: () => rider(), help: () => howto('title'), trails: () => { if (party) return session.setPicking(true); trails(); }, picked: () => session.setPicking(false), ride: startSolo, start: () => session.start(), again: () => session.again(), resume: () => pause(false), saddle: () => { store.set('howto', true); raceScreen(); },
  party: () => { party = true; session.openLobby({ party: true }); session.set({ track: pick.track, level: pick.level, song: pick.song }); lobby(); },
  restart: () => { paused = false; session.pause(false); session.again(); }, quit: () => { session.pause(false); leaveRace(title); },
  setup: () => { session.pause(false); if (party) return session.toLobby(); session.toLobby(); leaveRace(trails); },
};
ui.addEventListener('click', (e) => {
  const b = e.target.closest('button,a'); if (!b) return; sound.unlock(); const d = b.dataset; if (busy && d.go) return;
  if (d.go) { sound.ui(d.go === 'ride' || d.go === 'start' ? 'ready' : 'tap'); return GO[d.go]?.(); }
  if (d.back !== undefined) { sound.ui('back'); if (d.back === 'lobby') return session.setPicking(false); if (d.back === 'rider') { play('menu'); return rider(); } return title(); }
  sound.ui('tap');
  const go = e.detail === 0 && b.getAttribute('aria-checked') === 'true' && !b.closest('.seg'); // Enter on the line you're already on moves you along
  if (go) return $('[data-main]:not(:disabled)', ui)?.click();
  if (d.look !== undefined) { pick.look = +d.look; store.set('look', pick.look); refresh(); }
  else if (d.track) choose({ track: d.track }); else if (d.mode) choose({ mode: d.mode }); else if (d.song) setSong(+d.song); else if (d.level !== undefined) setLevel(+d.level);
  else if (d.step) session.set({ riders: Math.max(2, Math.min(8, (session.settings.riders || 8) + +d.step)) });
  else if (d.add !== undefined) { const slot = locals().some((p) => p.slot === 0) ? 1 : 0; session.addLocal(slot); if (!slot) session.setLook('k0', pick.look); }
  else if (d.next) { const taken = session.players.filter((p) => p.kind !== 'bot').map((p) => p.look), p = session.players.find((q) => String(q.id) === d.next); let l = p.look; for (let i = 0; i < 8; i++) { l = (l + 1) % 8; if (!taken.includes(l)) break; } session.setLook(p.id, l); }
  else if (d.drop) session.removeLocal(+d.id.slice(1));
  else if (d.kick) { const p = session.players.find((q) => String(q.id) === d.kick); session.kick(p?.pid ?? p?.id); }
  else if (d.nextTrack) { pick.mode = 'single'; pick.track = d.nextTrack; store.set('track', pick.track); session.set({ track: pick.track }); session.again(); }
});
ui.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') e.target.closest('.menu > *')?.focus({ preventScroll: true }); });
addEventListener('pointerdown', () => sound.unlock(), { once: false, passive: true });
const corner = $('#corner');
function drawCorner() { corner.innerHTML = `<button data-c="mute" aria-pressed="${sound.muted}" aria-label="${sound.muted ? 'Turn sound on' : 'Turn sound off'}">${icon(sound.muted ? 'mute' : 'sound')}</button><button data-c="full" aria-label="Full screen">${icon('full')}</button>`; }
function toggleMute() { sound.muted = !sound.muted; drawCorner(); }
corner.addEventListener('click', (e) => { const c = e.target.closest('button')?.dataset.c; sound.unlock(); if (c === 'mute') toggleMute(); else if (c === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); } e.target.closest('button')?.blur(); });
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { stage.resize(); if (racing && screen === 'race' && views.length) setupViews(); }, 80); });

window.__game = { session, stage, sound, hud, layout, get state() { return { screen, racing, hold, paused, busy, views }; } };
drawCorner(); let room = null; try { room = sessionStorage.getItem('ddd-room'); } catch {}
const shot = new URLSearchParams(location.search).get('still');
if (shot) { screen = body.dataset.screen = 'still'; showAttract(shot); } else if (room) { showAttract(pick.track); GO.party(); } else title(); // a refresh drops you back in the same room
 requestAnimationFrame(loop);
