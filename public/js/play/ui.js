// The phone (or second laptop): join, lobby, race controller, results.
import { riderOf, armOf, baseOf, isCustom, cleanLook, presets } from '../shared/builds.js';
import { openCreator, openSaved, scroller, centre } from '../shared/creator.js';
import { layout as screenCells, squareName } from '../shared/squares.js';
import { Client } from './client.js';
import { Tilt, pictureRotation, screenAngle, tiltPossible } from './tilt.js';
import { icon, ICONS } from '../shared/icons.js';
import { RIDERS, ARMS } from '../shared/riders.js';
import { ITEMS, ITEM, BACKWARD } from '../shared/items.js';
import { TRACKS, trackById } from '../shared/tracks.js';
import { showRider, warmRiders, textOn, small, large, pictures, gotPicture } from '../shared/portraits.js';

const Q = new URLSearchParams(location.search), HASH = new URLSearchParams(location.hash.slice(1));
const seat = Q.get('seat') || '', KEY = 'ddd' + seat;
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(`${KEY}.${k}`)) ?? d; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(`${KEY}.${k}`, JSON.stringify(v)); } catch {} };
const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const handheld = Q.has('phone') || iOS || /Android/.test(navigator.userAgent) || (matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0);
const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);

const startLook = (v) => cleanLook(/^\d+$/.test(v) ? +v % RIDERS.length : v) ?? Math.floor(Math.random() * RIDERS.length); // a number, or the code of a rider somebody made
const me = {
  code: (/^\/([A-Za-z]{4})$/.exec(location.pathname)?.[1] || Q.get('code') || '').toUpperCase().replace('JOIN', ''),
  name: Q.get('name') || HASH.get('n') || get('name', ''), look: startLook(Q.get('look') ?? HASH.get('l') ?? get('look', null)),
  mode: handheld ? HASH.has('t') ? 'tilt' : get('steer', 'thumb') : 'keys', saved: get('saved', null), range: get('range', 23), assist: get('help', false), view: get('view', !handheld), sound: get('sound', !handheld), flip: false,
};
if (Q.has('phone')) { me.mode = Q.get('phone') || 'tilt'; me.view = Q.get('view') === '1'; }
if (HASH.has('r')) try { const have = presets.list(), ids = new Set(have.map((p) => p.id)); presets.put([...have, ...JSON.parse(HASH.get('r')).filter((p) => !ids.has(p.id))]); } catch {} // saved riders come along to the secure page, which can't see what this one keeps
if (HASH.has('n')) history.replaceState(null, '', location.pathname + location.search);

const app = document.getElementById('app'), tilt = new Tilt(); tilt.range = me.range;
let client = null, lobby = null, race = null, hud = {}, deck = null, screen_ = '', needTap = false;

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'svg') e.innerHTML = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c); return e;
}
const art = (id) => h('i', { svg: icon(id), 'aria-hidden': 'true' });
const face = (look) => h('i', { class: 'mug', 'data-look': look, style: `background-image:url(${small(look)})`, 'aria-hidden': 'true' }); // head and shoulders, for lists and small buttons
const tint = (look) => `--rc:${riderOf(look)?.color || '#ece0c6'};--on:${textOn(look)}`; // a rider's colour, and what to write in on top of it
const paint = (look) => { const s = document.documentElement.style; s.setProperty('--c', riderOf(look).color); s.setProperty('--on', textOn(look)); };
const suffix = (n) => (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
const placeEl = (n) => h('div', { class: 'place', 'aria-label': `${n}${suffix(n)}` }, String(n), h('sup', {}, suffix(n)));
const trackName = (t) => (typeof t === 'string' ? trackById(t) : t || TRACKS[0]);
const clock = (t) => (t > 0 ? `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}` : '');

// ---------- Feel ----------
let tick; // iPhones have no vibrate(), but toggling a switch control taps the haptic engine
function buzz(p) { if (navigator.vibrate) { if (navigator.userActivation?.hasBeenActive === false) return; try { navigator.vibrate(p); } catch {} } else if (iOS) { tick ||= (() => { const l = h('label', { style: 'position:fixed;left:-99px;opacity:0', 'aria-hidden': 'true' }, h('input', { type: 'checkbox', switch: true, tabindex: '-1' })); document.body.append(l); return l; })(); tick.click(); } }
let lock = null; async function wake() { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch {} }

// ---------- Sheets ----------
function sheet(name, build) { closeDeck(); screen_ = name; app.replaceChildren(h('main', { id: 'sheet' }, h('div', { class: 'rays' }), build)); }
const logo = () => h('div', { class: 'logo', svg: '<img src="/assets/ui/logo.webp" width="1200" height="885" alt="Dust Devil Derby">' });

function codeScreen(problem) {
  paint(me.look); let input;
  const next = () => { const c = input.value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 4) return input.focus(); me.code = c; history.replaceState(null, '', `/${c}${location.search}`); riderScreen(); };
  sheet('code', h('form', { class: 'page entry', onsubmit: (e) => { e.preventDefault(); next(); } }, logo(),
    problem ? h('p', { class: 'note', role: 'alert' }, problem) : null, h('h1', {}, 'What’s the room code?'), h('p', {}, 'Four letters, on the big screen.'),
    h('div', { class: 'code' }, input = h('input', { maxlength: 4, autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go', placeholder: 'ABCD', 'aria-label': 'Room code', value: '' })),
    h('button', { class: 'go' }, 'Join the room')));
  input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z]/g, ''); });
  if (!handheld) input.focus();
}

// ---------- Pictures of made-up riders: the laptop draws them ----------
const drawnBig = new Set(); let asking = 0; const canDraw = () => client?.seated && !client.hostAway;
const near = new Map(), nearKey = (look, shot) => `${look}|${shot}`; // close-ups of the part being worked on
const askBig = (look, shot) => { clearTimeout(asking); asking = setTimeout(() => { if (canDraw()) client.send({ k: 'draw', v: look, big: true, ...(shot && { shot }) }); }, 120); }; // when you've stopped tapping. The newest wins.
const askAgain = () => { pictures.ask = (look) => { if (canDraw()) client.send({ k: 'draw', v: look, big: false }); }; for (const b of document.querySelectorAll('.drawing')) askBig(b.dataset.want, b.dataset.shot); }; // setting `ask` asks for everything still missing
// Your rider, large. A made-up one keeps the picture that's there until the new one lands. If the laptop is busy or gone, you see the rider it was made from.
function stand(box, look, shot = null) {
  if (shot) { box.dataset.want = look; box.dataset.shot = shot; clearTimeout(box.late); box.classList.remove('late'); const u = near.get(nearKey(look, shot)); box.classList.toggle('drawing', !u); if (u) return land(box, look, u); if (!box.querySelector('.pic')) showRider(box, baseOf(look)); askBig(look, shot); box.late = setTimeout(() => { if (box.classList.contains('drawing')) box.classList.add('late'); }, 1800); return; }
  if (box.dataset.shot) { delete box.dataset.shot; delete box.dataset.look; }
  if (box.dataset.want === String(look) && box.firstChild) return;
  box.dataset.want = look; clearTimeout(box.late); box.classList.remove('late'); const made = isCustom(look) && !drawnBig.has(look); box.classList.toggle('drawing', made);
  if (!isCustom(look)) return showRider(box, look); if (!made) return land(box, look); if (!box.querySelector('.pic')) showRider(box, baseOf(look)); askBig(look);
  box.late = setTimeout(() => { if (!box.classList.contains('drawing')) return; const now = box.dataset.look; if (baseOf(/^\d+$/.test(now) ? +now : now) !== baseOf(look)) showRider(box, baseOf(look)); box.classList.add('late'); }, 1800);
}
function land(box, look, u = large(look)) { const shot = box.dataset.shot; const im = new Image(); im.className = shot ? 'pic near' : 'pic'; im.alt = ''; im.draggable = false; im.src = u; im.decode().then(() => { if (box.dataset.want !== String(look) || box.dataset.shot !== shot) return; clearTimeout(box.late); box.classList.remove('drawing', 'late'); box.dataset.look = look; box.replaceChildren(im); }, () => {}); }
function onPic(m) { const look = cleanLook(m.look);
  if (m.shot && look !== null && typeof m.u === 'string' && m.u.startsWith('data:image/')) { const k = nearKey(look, m.shot); near.set(k, m.u); if (near.size > 40) near.delete(near.keys().next().value); for (const b of document.querySelectorAll('.drawing')) if (b.dataset.shot && nearKey(b.dataset.want, b.dataset.shot) === k) land(b, look, m.u); return; }
  if (!isCustom(look) || typeof m.u !== 'string' || !m.u.startsWith('data:image/')) return; if (m.size === 'large') { drawnBig.add(look); if (drawnBig.size > 60) drawnBig.delete(drawnBig.values().next().value); } gotPicture(look, { [m.size === 'large' ? 'large' : 'small']: m.u }); }
addEventListener('picture', ({ detail: look }) => { for (const i of document.querySelectorAll('.mug[data-look]')) if (i.dataset.look === look) i.style.backgroundImage = `url(${small(look)})`; if (drawnBig.has(look)) for (const b of document.querySelectorAll('.drawing')) if (b.dataset.want === look && !b.dataset.shot) land(b, look); });

// ---------- Your rider: ride as they are, pick another, or go and build one ----------
const savedNow = () => presets.list().find((p) => p.id === me.saved && p.look === me.look), riderName = (look, saved) => saved?.name || (isCustom(look) ? 'Your own rider' : riderOf(look).name);
const inRoom = () => !!client && !client.over && client.seated && !!lobby; let maker = null, hopOn = false, ended = null, entered = false; // entered = has been past the rider screen. hopOn = say "ready" as soon as we're in. ended = the room went away while you were building
function choose(look, id = null) { me.look = look; me.saved = id; put('look', look); put('saved', id); paint(look); if (inRoom()) client.send({ k: 'look', v: look }); }

function riderScreen() {
  paint(me.look); const room = inRoom() && entered, hero = h('div', { class: 'hero' }), title = h('h1', {}), more = h('button', { type: 'button', class: 'mini', onclick: () => openSaved(app, { rider: savedNow(), buzz, onDone: (id) => { const p = presets.list().find((x) => x.id === id); if (p) choose(p.look, p.id); else { me.saved = null; put('saved', null); } riderScreen(); } }) }, 'More');
  const input = room ? null : h('input', { id: 'nm', maxlength: 14, autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', value: me.name, oninput: () => { me.name = input.value.trim(); } }), taken = () => new Set((lobby?.players || []).filter((p) => p.pid !== lobby.you?.pid).map((p) => p.look));
  const list = presets.list(), odd = isCustom(me.look) && !savedNow() ? [{ id: null, name: 'Not saved', look: me.look }] : [], mine = [...odd, ...list], draft = get('draft', null);
  const own = mine.map((p) => h('button', { type: 'button', style: tint(p.look), onclick: () => pick(p.look, p.id) }, face(p.look), h('span', {}, p.name))), stock = RIDERS.map((r, i) => h('button', { type: 'button', style: `--rc:${r.color}`, 'aria-label': r.name, onclick: () => pick(i, null) }, face(i)));
  const pick = (look, id) => { if (look === me.look && id === me.saved) return; choose(look, id); buzz(8); show(); };
  // Built once. Tapping only moves the highlight, so nothing is redrawn or decoded again.
  const mark = () => { const t = taken(), now = savedNow(); mine.forEach((p, i) => own[i].setAttribute('aria-pressed', String(p.look === me.look && (p.id === (now?.id ?? null))))); stock.forEach((b, i) => { b.setAttribute('aria-pressed', String(i === me.look && !now)); b.disabled = t.has(i) && i !== me.look; }); };
  const show = () => { const p = savedNow(); stand(hero, me.look); title.textContent = riderName(me.look, p); more.hidden = !p; if (input) input.placeholder = riderOf(me.look).name.split(' ')[0]; mark(); };
  const strip = mine.length ? scroller(h('div', { class: 'mine', role: 'group', 'aria-label': 'Your riders' }, own)) : null;
  const page = h('form', { class: `stable${mine.length ? '' : ' none'}`, onsubmit: (e) => { e.preventDefault(); if (input) { me.name = input.value.trim(); put('name', me.name); input.blur(); } buzz(12); ride(); } },
    h('div', { class: 'shown' }, hero, title, h('div', { class: 'minis' }, h('button', { type: 'button', class: 'mini', onclick: () => build({ look: me.look, name: savedNow()?.name || '', id: savedNow()?.id || null }) }, 'Edit'), h('button', { type: 'button', class: 'mini', onclick: () => { if (draft) return build({ ...draft, unsaved: true }); const free = RIDERS.map((_, i) => i).filter((i) => i !== me.look && !taken().has(i)); build({ look: free[Math.floor(Math.random() * free.length)] ?? 0, name: '', id: null }); } }, draft ? 'Keep building' : 'Create'), more)),
    h('div', { class: 'pickers' }, strip ? h('h2', {}, 'Your riders') : null, strip, h('h2', {}, 'Ready-made'), h('div', { class: 'riders', role: 'group', 'aria-label': 'Ready-made riders' }, stock)),
    h('div', { class: 'off' }, input ? h('div', { class: 'name' }, h('label', { for: 'nm' }, 'Your name'), input) : null, h('button', { class: 'go' }, !room ? 'Ride' : lobby.you?.boss || lobby.phase !== 'lobby' ? 'Ride this one' : 'Ready')));
  sheet('rider', page); page.mark = mark; show(); if (strip) requestAnimationFrame(() => centre(strip, own.find((b) => b.getAttribute('aria-pressed') === 'true'))); setTimeout(() => warmRiders(baseOf(me.look)), 300);
}
// The big button. Straight into the room, and already marked ready: nobody who just wants to race has to press anything twice.
function ride() { hopOn = true; if (inRoom() && entered) return enter(); toSteering(); }
function enter() { client.send({ k: 'look', v: me.look }); if (me.name && lobby.you && me.name !== lobby.you.name) client.send({ k: 'name', v: me.name }); screen_ = ''; if (lobby.you) lobby.you.look = me.look; onLobby(lobby); if (client.state !== 'joined') status({ state: client.state }); }

// The creator. The laptop draws the pictures, so take a seat first if we haven't got one. What you're building is kept as you go: a race starting, or a reload, never loses it.
function build(from) {
  if (me.code && (!client || client.over)) join(true);
  closeDeck(); screen_ = 'creator'; const box = h('main', { id: 'maker' }), keep = (look) => put('draft', { look, name: maker?.name ?? from.name, id: maker?.id ?? from.id }), over = () => { put('draft', null); maker = null; if (canDraw()) client.send({ k: 'edit', v: null }); /* the laptop stops showing it half built */ if (ended) { const e = ended; ended = null; return status(e); } riderScreen(); };
  const look = cleanLook(from.look) ?? 0; app.replaceChildren(box); paint(look); maker = openCreator(box, { look, name: String(from.name || ''), id: from.id || null, unsaved: from.unsaved, show: stand, buzz, onChange: (v) => { paint(v); keep(v); }, onClose: over, onDone: ({ look: v, id, ride: off }) => { choose(v, id); if (isCustom(v) && canDraw()) client.send({ k: 'draw', v, big: false }); over(); if (off && screen_ === 'rider') ride(); } });
}

function toSteering() { if (!handheld || me.mode !== 'tilt') { fullscreen(); join(); } else if (!tiltPossible() && !local) secureScreen(); else tiltScreen(); }

async function secureScreen() {
  let info = {}; try { info = await (await fetch('/api/info')).json(); } catch {}
  const host = /^\d+\.\d+\.\d+\.\d+$/.test(location.hostname) ? location.hostname : info.ips?.[0], url = info.tlsPort && host ? `https://${host}:${info.tlsPort}/${me.code}#n=${encodeURIComponent(me.name)}&l=${me.look}&t=1&r=${encodeURIComponent(JSON.stringify(presets.list()))}` : null;
  if (!url) { me.mode = 'thumb'; return join(); }
  const steps = iOS ? ['Tap Turn on tilt.', ['Safari says the connection is not private. Tap ', h('b', {}, 'Show Details'), '.'], ['Tap ', h('b', {}, 'visit this website'), ', then ', h('b', {}, 'Visit Website'), '.']]
    : ['Tap Turn on tilt.', ['Chrome says your connection is not private. Tap ', h('b', {}, 'Advanced'), '.'], ['Tap ', h('b', {}, 'Proceed to ', host), '.']];
  sheet('secure', h('div', { class: 'page two' }, h('div', { class: 'col' }, h('h1', {}, 'Steer by tilting your phone'), h('p', {}, 'Phones only share tilt with secure pages, and this game is running on a laptop in the room, so your browser will warn you once. It’s safe: nothing leaves your Wi-Fi.')),
    h('ol', { class: 'steps' }, steps.map((s) => h('li', {}, h('span', {}, ...[s].flat())))), h('div', { class: 'grow' }),
    h('a', { class: 'go', href: url, style: 'text-decoration:none', onclick: () => { put('steer', 'tilt'); } }, art('tilt'), 'Turn on tilt'),
    h('button', { class: 'alt', onclick: () => { me.mode = 'thumb'; put('steer', 'thumb'); join(); } }, art('thumb'), 'Steer with my thumb instead')));
}

function tiltScreen() {
  sheet('tilt', h('div', { class: 'page two' }, h('div', { class: 'col' }, h('h1', {}, 'Hold it sideways, like a steering wheel'), h('p', {}, 'Tip your phone to steer. Hold your left thumb down to gallop. Hold your right thumb to drift, tap it to kick, swipe it left or right to hit a rival, up to throw your item ahead or down to throw it behind.', iOS ? ' Tap Allow if your phone asks about motion.' : '')),
    h('div', { class: 'hero', style: `--coat:var(--ink)` }, art('tilt')), h('div', { class: 'grow' }),
    h('button', { class: 'go', onclick: async (e) => { e.currentTarget.disabled = true; const p = tilt.start(); fullscreen(); await useTilt(p); join(); } }, 'Join the race'),
    h('button', { class: 'alt', onclick: () => { me.mode = 'thumb'; put('steer', 'thumb'); fullscreen(); join(); } }, art('thumb'), 'Steer with my thumb instead')));
}
async function useTilt(p) { const r = await p; if (r === 'ok') { me.mode = 'tilt'; put('steer', 'tilt'); needTap = false; } else { me.mode = 'thumb'; me.tiltWhy = r === 'denied' ? 'Your phone said no to tilt, so you’re steering with your thumb. Close and reopen the page to be asked again.' : 'No tilt signal from this device, so you’re steering with your thumb.'; } return r === 'ok'; }
// On Android, going full screen and pinning the page stops the browser spinning round mid-corner.
function fullscreen() { if (iOS || !handheld || window.top !== window) return; document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation.lock?.('natural')).catch(() => {}); }

// ---------- Connection ----------
function join(quiet) { // quiet = take the seat, but stay on the screen you're on
  put('name', me.name); put('look', me.look); if (!quiet && inRoom()) return enter(); if (client) client.close?.(); lobby = race = null;
  client = new Client({ code: me.code, name: me.name || riderOf(me.look).name.split(' ')[0], look: me.look, view: me.view, seat }); window.client = client;
  client.input.assist = me.assist; wake(); if (!quiet) waiting('Finding the room');
  client.on('status', status); client.on('lobby', onLobby); client.on('race', onRace); client.on('hud', onHud); client.on('fx', onFx); client.on('results', onResults); client.on('pic', onPic);
}
const waiting = (msg, build) => sheet('wait', h('div', { class: 'page' }, logo(), h('div', { class: 'grow' }), h('h1', { style: 'text-align:center', role: 'status' }, msg), build ? h('button', { class: 'alt', onclick: riderScreen }, 'Change rider') : null, h('div', { class: 'grow' })));
const busy = () => !!maker || screen_ === 'rider'; // choosing or building a rider: news from the room waits until you're done

function status(s) {
  const old = document.getElementById('link'); old?.remove();
  if (s.state === 'joined') { try { sessionStorage.setItem(`${KEY}.live`, me.code); } catch {} askAgain(); return; }
  if (maker && ['error', 'closed', 'kicked', 'replaced'].includes(s.state)) { ended = s; return client.close?.(); }
  if (['error', 'closed', 'kicked', 'replaced'].includes(s.state)) {
    try { sessionStorage.removeItem(`${KEY}.live`); } catch {} client.close?.();
    const why = s.state === 'closed' ? 'That room has closed.' : s.state === 'kicked' ? (s.why === 'full' ? 'Every horse is taken right now.' : 'You were taken off the trail by the big screen.') : s.state === 'replaced' ? 'You’re riding from another tab now.' : { nocode: `There’s no room called ${me.code}. Check the big screen.`, full: 'Every horse is taken. Ask someone to hop off.', screens: 'That code is for laptops. Scan the code on your own big screen.', slow: 'Too many tries. Wait a few seconds and go again.' }[s.why] || 'Couldn’t join. Try again.';
    if (s.why === 'nocode' || s.why === 'screens' || s.state === 'closed') me.code = ''; return codeScreen(why);
  }
  if (busy() || (s.state === 'connecting' && !lobby)) return;
  releaseAll(); const away = s.state === 'host-away';
  (deck?.el || app).append(h('div', { class: 'panel', id: 'link', role: 'status' }, h('i', { class: 'wheel', svg: icon('horseshoe') }), h('h1', {}, away ? 'Lost the big screen' : 'Getting you back on your horse'), h('p', {}, away ? 'It’s probably reloading. Your seat is saved.' : 'Your seat is saved. Your horse keeps running until you’re back.')));
}

// ---------- Lobby ----------
function onLobby(m) {
  const was = lobby?.phase; lobby = m; if (was && was !== m.phase && m.phase === 'lobby') askAgain(); if (busy()) return app.querySelector('.stable')?.mark();
  if (hopOn && m.you) { hopOn = false; if (!m.you.boss && !m.you.ready && m.phase === 'lobby') { m.you.ready = true; client.send({ k: 'ready', v: true }); } }
  if (m.you) { if (cleanLook(m.you.look) !== null) me.look = m.you.look; paint(me.look); }
  if (m.phase === 'race' && race) return; if (m.phase === 'results' && (screen_ === 'results' || race)) { if (screen_ === 'results') drawAgain(); return; }
  if (m.phase === 'race' || m.phase === 'results') return waiting(m.phase === 'race' ? 'They’re mid-race. You’re in the next one.' : 'Counting up the results', true);
  race = null; lobbyScreen();
}
// One race or a Grand Prix. The boss phone chooses; everyone else just reads it.
const CUPS = [3, 5, 0], cupName = (n) => (n ? `${n} races` : `All ${TRACKS.length} trails`);
function trackPicker() {
  const boss = lobby.you?.boss, cup = lobby.mode === 'cup', set = (v) => { buzz(8); client.send({ k: 'settings', v }); }; if (!cup && !boss) return trailBox();
  const kinds = boss ? h('div', { class: 'kinds', role: 'group', 'aria-label': 'Kind of race' }, [['single', 'Single race'], ['cup', 'Grand Prix']].map(([m, t]) => h('button', { type: 'button', 'aria-pressed': String(lobby.mode === m), onclick: () => set({ mode: m }) }, t))) : null;
  if (!cup) return h('div', { class: 'what' }, kinds, trailBox()); const i = Math.max(0, CUPS.indexOf(lobby.races)), step = (d) => () => set({ races: CUPS[(i + d + 3) % 3] });
  return h('div', { class: 'what' }, kinds, h('div', { class: 'trail' }, boss ? h('button', { 'aria-label': 'Fewer races', onclick: step(-1), svg: icon('back') }) : null, h('div', {}, h('b', {}, boss ? cupName(lobby.races) : `Grand Prix, ${cupName(lobby.races).toLowerCase()}`), lobby.picks ? 'Trails picked on the big screen' : 'Trails shuffled'), boss ? h('button', { 'aria-label': 'More races', onclick: step(1), svg: icon('back') }) : null));
}
function trailBox() {
  const t = trackName(lobby.track), i = TRACKS.findIndex((x) => x.id === t.id), step = (d) => () => { buzz(8); client.send({ k: 'settings', v: { track: TRACKS[(i + d + TRACKS.length) % TRACKS.length].id } }); };
  return h('div', { class: 'trail' }, lobby.you?.boss ? h('button', { 'aria-label': 'Previous trail', onclick: step(-1), svg: icon('back') }) : null, h('div', {}, h('b', {}, t.name), t.blurb), lobby.you?.boss ? h('button', { 'aria-label': 'Next trail', onclick: step(1), svg: icon('back') }) : null);
}
const posse = (players, tail) => h('div', { class: 'posse' }, players.map((p) => h('div', { style: tint(p.look), class: p.you ? 'you' : null }, face(p.look), h('span', {}, p.name), h('em', {}, ...[tail(p)].flat()))));
// Pick your square on the big screen. Tap one, or step left and right. Whoever was there takes yours.
function squarePicker() {
  const q = lobby?.squares, you = lobby?.you; if (!q || !you) return null; const n = q.who.length, k = q.who.findIndex((w) => w.pid === you.pid); if (n < 2 || k < 0) return null;
  const go = (v) => { if (v === k) return; buzz(12); client.send({ k: 'square', v }); }, { cells } = screenCells(n, q.wide);
  return h('div', { class: 'squares' }, h('p', {}, 'Your square on the big screen: ', h('b', {}, squareName(k, n, q.wide))),
    h('div', { class: 'pickrow' }, h('button', { type: 'button', class: 'step', 'aria-label': 'Previous square', svg: icon('back'), onclick: () => go((k + n - 1) % n) }),
      h('div', { class: 'bigscreen', style: `aspect-ratio:${q.wide ? '16/9' : '9/12'}`, role: 'group', 'aria-label': 'Squares' }, cells.map(([x, y, w, hh], i) => { const p = q.who[i]; return h('button', { type: 'button', class: i === k ? 'you' : null, 'aria-pressed': String(i === k), 'aria-label': `${squareName(i, n, q.wide)}, ${i === k ? 'you' : p.name}`, style: `${tint(p.look)};left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${hh * 100}%`, onclick: () => go(i) }, h('b', {}, p.name), i === k ? h('small', {}, 'You') : null); })),
      h('button', { type: 'button', class: 'step next', 'aria-label': 'Next square', svg: icon('back'), onclick: () => go((k + 1) % n) })));
}
function lobbyScreen() {
  entered = true;  const you = lobby.you || {}, others = lobby.players.filter((p) => p.pid !== you.pid), waitingOn = others.filter((p) => !p.ready).length;
  const page = h('div', { class: `page two lobbypage${lobby.players.length > 2 ? ' crowd' : ''}` }, h('div', { class: 'col' }, h('h1', {}, `You’re in, ${you.name || me.name}`), trackPicker(), me.mode === 'tilt' ? h('div', { class: 'col', style: 'gap:6px' }, h('p', {}, 'Turn your phone sideways and tip it to try the steering.'), h('div', { class: 'try' }, h('u', {}))) : h('p', { class: me.tiltWhy ? 'note' : 'how' }, me.tiltWhy || (me.mode === 'keys' ? 'Hold W to gallop. A and D steer. Hold Space in bends to drift, tap it to kick your horse or do tricks in the air. Q and R hit rivals. E throws your item ahead, F throws it behind.' : 'Turn your phone sideways. Left thumb: hold to gallop, slide to steer. Right thumb: tap to kick, hold to drift, swipe sideways to hit a rival, up to throw your item ahead, down to throw it behind.')),
      h('div', { class: 'opts', style: 'width:auto' }, h('button', { class: 'alt', onclick: riderScreen }, 'Change rider'), h('button', { class: 'alt', onclick: () => controls(app) }, 'Controls'))),
      h('div', { class: 'col fill' }, squarePicker(), posse(lobby.players, (p) => (p.ready ? 'Ready' : 'Not ready')), h('div', { class: 'grow' }),
        you.boss ? h('button', { class: 'go', onclick: () => { buzz(20); client.send({ k: 'start' }); } }, waitingOn ? 'Start anyway' : lobby.mode === 'cup' ? 'Start the Grand Prix' : 'Start the race')
          : h('button', { class: `go${you.ready ? ' on' : ''}`, onclick: () => { buzz(12); client.send({ k: 'ready', v: !you.ready }); } }, you.ready ? (lobby.led ? `Ready. Waiting for ${lobby.led}` : 'Ready. Waiting for the start') : 'I’m ready')));
  const top = document.getElementById('sheet')?.scrollTop, panel = app.querySelector(':scope > .panel'); sheet('lobby', page); if (top) document.getElementById('sheet').scrollTop = top; if (panel) app.append(panel);
}

// ---------- Controls panel (lobby and mid-race) ----------
function controls(host) {
  host.querySelector('.panel.ctl')?.remove(); releaseAll();
  const again = () => { p.remove(); controls(host); }, b = (label, on, fn, cls = '') => h('button', { class: `alt ${cls}`, 'aria-pressed': on == null ? null : String(on), onclick: fn }, label);
  const p = h('div', { class: 'panel ctl', 'data-z': 'free' }, h('div', { class: 'opts' },
    handheld ? [b('Tilt to steer', me.mode === 'tilt', async () => { if (!tiltPossible()) { if (!deck) { p.remove(); secureScreen(); } else shout('Tilt needs a fresh join', 'Leave and choose Turn on tilt'); return; } if (!(await useTilt(tilt.start()))) shout('No tilt signal'); remode(); again(); }), b('Thumb to steer', me.mode === 'thumb', () => { me.mode = 'thumb'; me.tiltWhy = null; put('steer', 'thumb'); remode(); again(); })] : null,
    me.mode === 'tilt' ? [h('label', { class: 'sens wide' }, 'Gentle', h('input', { type: 'range', min: 14, max: 46, value: 60 - me.range, 'aria-label': 'Steering sensitivity', oninput: (e) => { tilt.range = me.range = 60 - e.target.value; put('range', me.range); } }), 'Twitchy'), b('This is straight ahead', null, () => { tilt.recentre(rot); buzz(15); again(); }, 'wide')] : null,
    b(handheld ? 'Race on this phone' : 'Race on this screen', me.view, () => { me.view = !me.view; put('view', me.view); client?.setView(me.view); remode(); again(); }),
    b(`Steering help: ${me.assist ? 'on' : 'off'}`, me.assist, () => { me.assist = !me.assist; put('help', me.assist); if (client) client.input.assist = me.assist; again(); }),
    me.view ? b(`Sound: ${me.sound ? 'on' : 'off'}`, me.sound, () => { me.sound = !me.sound; put('sound', me.sound); if (snd) snd.muted = !me.sound; startSound(); again(); }) : null,
    handheld ? b('Flip the picture', null, () => { me.flip = !me.flip; layout(); }) : null,
    h('button', { class: 'go on wide', onclick: () => { p.remove(); if (!deck && lobby?.phase === 'lobby') lobbyScreen(); } }, 'Back to it')));
  host.append(p);
}

// ---------- Deck ----------
let rot = null; // rotation of the picture relative to the phone body
function layout() {
  const W = innerWidth, H = innerHeight, sa = screenAngle(), wide = W >= H; if (!handheld) { rot = sa; } else rot = pictureRotation({ screenAngle: sa, wide, current: rot, up: tilt.live && !me.flip ? tilt.up : null });
  if (!deck) return; const turn = ((rot - sa + (me.flip ? 180 : 0)) % 360 + 360) % 360, side = turn % 180 !== 0, w = side ? H : W, hh = side ? W : H, s = deck.el.style; // turn: clockwise css rotation
  if (deck.turn === turn && deck.w === w && deck.h === hh) return; Object.assign(deck, { turn, w, h: hh });
  s.width = `${w}px`; s.height = `${hh}px`; s.transform = `translate(-50%, -50%) rotate(${turn}deg)`; s.containerType = 'size';
  const e = ['t', 'r', 'b', 'l'], k = turn / 90; e.forEach((n, i) => s.setProperty(`--p${n}`, `var(--s${e[(i + k) % 4]})`)); // notch follows the glass, not the picture
  deck.stage?.resize();
}

const holds = new Map(); // pointerId -> zone
// A tap on a key is a nudge; hold it and the horse leans all the way in.
const keyRate = (now, want) => (want * now < 0 || !want ? 20 : Math.abs(now) < 0.5 ? 13 : 2.8);
let steerFrom = 0, thumbSteer = 0;
function setZone(z, on) {
  if (!client || !deck) return; const i = client.input;
  if (z === 'act') i.drift = on; else if (z === 'steer' || z === 'go') i.go = on; else if (z === 'brake') i.brake = on; else if (z === 'item' && on) client.press(); else if (z === 'back' && on) client.press(canBack()); else if (on && (z === 'jabL' || z === 'jabR')) client.jab(z === 'jabR' ? 1 : -1);
  deck.el.querySelector(`[data-z="${z}"]`)?.classList.toggle('down', on);
  if (on && z === 'act') buzz(hud.down || hud.reel ? 14 : 8);
  if (z === 'steer' && !on) { thumbSteer = 0; nub(); }
}
function releaseAll() { for (const z of holds.values()) setZone(z, false); holds.clear(); for (const z of keysDown) setZone(z, false); keysDown.clear(); if (client) { client.input.drift = client.input.go = client.input.brake = client.input.held = false; client.input.steer = 0; } deck?.el.querySelectorAll('.down').forEach((e) => e.classList.remove('down')); }
const along = (e) => ({ 0: e.clientX, 90: e.clientY, 180: -e.clientX, 270: -e.clientY })[deck.turn];
// Which way is up for the person holding the phone, whatever way round it is.
const upward = (e) => ({ 0: -e.clientY, 90: e.clientX, 180: e.clientY, 270: -e.clientX })[deck.turn];
const canBack = () => BACKWARD.has(ITEMS[hud.item || 0]?.id); // everything else just goes off as usual
let flick = null;
const nub = () => { const n = deck?.el.querySelector('.nub'); if (n) n.style.transform = `translateX(${thumbSteer * (n.parentElement.clientWidth - n.offsetWidth) / 2}px)`; };
function down(e) {
  if (needTap) { needTap = false; useTilt(tilt.start()).then(remode); }
  const z = e.target.closest?.('[data-z]')?.dataset.z; if (!z || z === 'free') return; e.preventDefault();
  if (z === 'gear') return controls(deck.el); if ([...holds.values()].includes(z)) return;
  try { deck.el.setPointerCapture(e.pointerId); } catch {} holds.set(e.pointerId, z); if (z === 'steer') steerFrom = along(e); if (z === 'act') flick = { x: along(e), y: upward(e), t: e.timeStamp, from: e.timeStamp, done: false }; setZone(z, true);
}
// Swipes anywhere on the right side: up throws your item ahead, down throws it behind, sideways boots the rider on that side. Measured over the last fifth of a second,
// so a thumb that drifts slowly while holding a slide never sets one off. The clearer direction wins.
function swipe(e) {
  if (!flick) return; const x = along(e), y = upward(e), now = e.timeStamp;
  if (now - flick.t > 200) { Object.assign(flick, { x: flick.lx ?? x, y: flick.ly ?? y, t: now }); if (now - (flick.at || 0) > 280) flick.done = false; } flick.lx = x; flick.ly = y;
  if (flick.done) return; const dx = x - flick.x, dy = y - flick.y, far = Math.min(44, deck.h * 0.12), up = dy > far && dy > Math.abs(dx) * 1.1, sag = now - flick.from > 300 ? 1.5 : 1, back = -dy > far * sag && -dy > Math.abs(dx) * 1.1 * sag, sideways = Math.abs(dx) > far && Math.abs(dx) > Math.abs(dy) * 1.1; if (!up && !back && !sideways) return; // a thumb holding a slide sags downwards, so mid-slide a throw behind has to be a real flick
  flick.done = true; flick.at = now; if (up || back) { client.press(back && canBack()); buzz(hud.item ? [10, 20, 30] : 5); } else { client.jab(dx); buzz(25); }
  const el = deck.el.querySelector('.act'); el?.animate?.([{ filter: 'brightness(1.6)', translate: up ? '0 -10px' : back ? '0 10px' : `${Math.sign(dx) * 14}px 0` }, { filter: 'none', translate: '0 0' }], 220);
}
function move(e) { const z = holds.get(e.pointerId); if (z === 'act') return swipe(e); if (z !== 'steer') return; // Long travel for fine control. A thumb that lands near the edge of the phone gets a shorter throw that way, so full lock is always in reach.
  const full = Math.min(125, deck.w * 0.16), wall = deck.turn >= 180 ? -deck.w : 0, off = along(e) - steerFrom, reach = off < 0 ? Math.max(50, Math.min(full, steerFrom - wall - 14)) : full, q = off / reach; if (Math.abs(q) > 1.04) steerFrom = along(e) - Math.sign(q) * 1.04 * reach; const v = Math.max(-1, Math.min(1, q)); thumbSteer = Math.sign(v) * Math.max(0, Math.abs(v) - 0.04) / 0.96; client.input.steer = thumbSteer; nub(); }
function up(e) { const z = holds.get(e.pointerId); if (!z) return; holds.delete(e.pointerId); if (z === 'steer') client.input.steer = 0; setZone(z, false); }

const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'act', ShiftLeft: 'act', ShiftRight: 'act', KeyW: 'go', ArrowUp: 'go', KeyE: 'item', KeyF: 'back', KeyQ: 'jabL', KeyR: 'jabR', Enter: 'item', KeyX: 'item', ArrowDown: 'brake', KeyS: 'brake' }, keysDown = new Set();
addEventListener('keydown', (e) => { const z = KEYS[e.code]; if (e.code === 'Escape' && deck) { const p = deck.el.querySelector('.panel.ctl'); if (p) p.remove(); else controls(deck.el); return; } if (!z || !deck || deck.finish || e.repeat || e.target.closest?.('.panel')) return z && deck && !deck.finish && !e.target.closest?.('.panel') ? e.preventDefault() : undefined; e.preventDefault(); if (keysDown.has(z)) return; keysDown.add(z); if (z !== 'left' && z !== 'right') setZone(z, true); });
addEventListener('keyup', (e) => { const z = KEYS[e.code]; if (z && keysDown.delete(z) && z !== 'left' && z !== 'right') setZone(z, false); });
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); else if (client) wake(); });
for (const ev of ['blur', 'pagehide']) addEventListener(ev, releaseAll);
for (const ev of ['gesturestart', 'contextmenu', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(ev, (e) => { if (!e.target.closest?.('input')) e.preventDefault(); });
document.addEventListener('touchmove', (e) => { if (deck && !e.target.closest?.('input')) e.preventDefault(); }, { passive: false });
for (const ev of ['resize', 'orientationchange']) addEventListener(ev, () => { layout(); setTimeout(layout, 250); });
screen.orientation?.addEventListener?.('change', layout);

const chevron = (way, d) => h('u', { class: way, 'aria-hidden': 'true' }, h('span', { svg: `<svg viewBox="0 0 24 14"><path d="${d}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>` }), way);
function openDeck() {
  closeDeck(); screen_ = 'race'; const thumb = me.mode === 'thumb';
  const el = h('div', { id: 'deck', class: `${me.mode}${me.view ? ' view' : ''}`, 'data-level': 0 }, h('div', { class: 'rays' }), me.view ? h('canvas', { class: 'world' }) : null,
    thumb ? h('div', { class: 'steerzone', 'data-z': 'steer' }, h('div', { class: 'rail' }, h('div', { class: 'nub', svg: icon('thumb') }))) : h('div', { class: 'gozone', 'data-z': 'go' }, h('b', {}, 'Hold to gallop'), h('small', {}, 'Tip to steer')),
    h('div', { class: 'act', 'data-z': 'act', role: 'button', 'aria-label': 'Hold to drift, tap to kick or do tricks, swipe up to throw your item ahead, down to throw it behind, sideways to hit a rival' }, h('div', { class: 'heat' }),
      h('div', { class: 'held' }, h('span', { class: 'pic' }, h('i', { svg: icon('horseshoe') }), chevron('ahead', 'M3 11 12 3 21 11'), chevron('behind', 'M3 3 12 11 21 3')), h('div', {}, h('b', {}, 'No item'), h('small', {}, 'Ride through a crate'))),
      h('div', { class: 'verb' }, h('b', {}, 'Hold to drift'), h('small', {}, 'Tap to kick')), h('div', { class: 'grab' }, h('u')), h('div', { class: 'sides', 'aria-hidden': 'true' }, h('b', {}, '‹ Attack'), h('b', {}, 'Attack ›'))), me.view ? h('canvas', { class: 'map', width: 200, height: 200 }) : null,
    h('div', { class: 'mid' }, placeEl(1), h('div', { class: 'lap' }), h('div', { class: 'level' }, h('u', {}))),
    h('div', { class: 'bars', 'data-q': 3 }, h('s'), h('s'), h('s')), h('div', { class: 'small gear', 'data-z': 'gear', role: 'button', 'aria-label': 'Controls', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 4h20v3.4H2zM2 10.3h20v3.4H2zM2 16.6h20V20H2z"/></svg>' }), h('div', { class: 'warns', 'aria-hidden': 'true' }, ['left', 'low', 'right'].map((s) => h('div', { class: `warn ${s}` }))), h('div', { class: 'coach', role: 'status' }), h('div', { class: 'shout', role: 'status' }));
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, up);
  app.replaceChildren(el); deck = { el, lastPlace: 0 }; layout(); drawHud(); if (me.view) openView();
}
function closeDeck() { if (!deck) return; releaseAll(); deck.stage?.dispose?.(); snd?.music?.(null); deck = null; }
function remode() { if (deck && race && screen_ === 'race') openDeck(); else if (screen_ === 'lobby') { /* redrawn when the panel closes */ } }

function shout(text, sub, dur = 0.9) { const s = deck?.el.querySelector('.shout'); if (!s) return; s.replaceChildren(text, ...(sub ? [h('small', {}, sub)] : [])); s.style.setProperty('--dur', `${dur}s`); s.classList.remove('show'); void s.offsetWidth; s.classList.add('show'); }

function onRace(m) { if (noView) { noView = false; me.view = true; client.setView(true); } maker?.close(); maker = null; race = m; hud = {}; paint(m.riders?.[m.you]?.look ?? me.look); wake(); openDeck(); if (m.square && m.square.n > 1 && !me.view) { const { k, n, wide, name } = m.square; deck.el.append(h('div', { class: 'where' }, h('div', { class: 'bigscreen', style: `aspect-ratio:${wide ? '16/9' : '9/12'}` }, screenCells(n, wide).cells.map(([x, y, w, hh], i) => h('i', { class: i === k ? 'you' : null, style: `left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${hh * 100}%` }))), h('p', {}, 'You’re ', h('b', {}, name.toLowerCase())))); } }
function onHud(m) { const was = hud; hud = m; if (!deck || deck.finish) return;
  if (m.phase === 'count') { const n = Math.ceil(m.count); if (n !== deck.n && n <= 3 && n > 0) { deck.n = n; shout(String(n), `Hold ${me.mode === 'keys' ? 'Space' : 'right thumb'} ${n > 1 ? 'on 1' : 'now!'}`, 1); buzz(20); } } else if (was.phase === 'count' && m.phase === 'race') { shout('Ride!', null, 0.8); buzz(60); }
  if (m.fin && !was.fin) { releaseAll(); shout(`${m.place}${suffix(m.place)}`, 'Across the line. Waiting for the rest', 60); }
  deck.el.classList.toggle('counting', m.phase === 'count' && m.count <= 3); deck.el.classList.toggle('lineup', m.phase === 'count' && m.count > 3); drawHud(was); }
// First-race coaching: one plain instruction at a time, gone once you've done it.
const learned = get('learned', {}); let slid = 0;
function coach() {
  const c = deck?.el.querySelector('.coach'); if (!c || deck.finish) return; const i = client.input; let t = '';
  if (hud.phase === 'race' && !hud.fin) {
    if (hud.down || hud.reel) t = ''; else if (!learned.go) { if (i.go) slid += 0.25; if (slid > 1.5) learn('go'); t = me.mode === 'keys' ? 'Hold W to gallop, A and D to steer' : me.mode === 'thumb' ? 'Keep your left thumb down to gallop. Slide it to steer' : 'Keep your left thumb down to gallop. Tip to steer'; }
    else if (!learned.item && hud.item && !(!learned.back && canBack())) t = me.mode === 'keys' ? 'Press E to use your item' : 'Swipe up on the right to use your item';
    else if (!learned.back && canBack()) { deck.taught = true; t = me.mode === 'keys' ? 'Press E to throw ahead, F to throw behind' : 'Swipe up to throw ahead, down to throw behind'; }
    else if (!learned.slide) t = hud.level > 1 ? 'Now let go for a burst' : i.drift ? 'Keep holding and steer into the bend' : me.mode === 'keys' ? 'In a bend, hold Space and steer' : 'In a bend, hold your right thumb and steer';
    else if (!learned.kick && !hud.kick) t = 'Long drifts, ramps and crates earn you kicks'; else if (!learned.kick) t = me.mode === 'keys' ? 'You earned a kick. Tap Space to use it' : 'You earned a kick. Tap right to use it';
    else if (!learned.jab) t = me.mode === 'keys' ? 'Q and R swing at the rider beside you' : 'Swipe left or right to swing at the rider beside you';
    else if (!learned.parry) t = me.mode === 'keys' ? 'Q or R just before a hazard hits: parry it' : 'Swipe sideways just before a hazard hits to parry it';
    else if (!learned.trick) t = me.mode === 'keys' ? 'Tap Space in the air for a trick' : 'Tap right in the air for a trick';
  }
  if (c.textContent !== t) { c.textContent = t; c.classList.toggle('on', !!t); }
}
function learn(k) { if (!learned[k]) { learned[k] = 1; put('learned', learned); } }
// Who or what is about to reach you, on the side it's coming from. The laptop sends the most urgent first; one tag a side is plenty.
const HAZ = { ball: 'Wrecking ball', boulder: 'Boulder', bull: 'Bull', cart: 'Mine cart', cow: 'Cow', log: 'Log', snowball: 'Snowball', strike: 'Lightning', train: 'Train', tree: 'Tree', vent: 'Steam', worm: 'Sandworm' }, buzzed = new Map();
const arrow = (way) => h('i', { class: 'way', svg: `<svg viewBox="0 0 40 40"><path d="${way < 0 ? 'M22 3 4 20 22 37V26H37V14H22Z' : 'M18 3 36 20 18 37V26H3V14H18Z'}" fill="#fff" stroke="#1a0e0a" stroke-width="4" stroke-linejoin="round"/></svg>` });
function threat(kind, id) {
  if (kind === 'rider') { const r = race?.riders?.[id]; return r && { name: r.name, color: riderOf(r.look)?.color, on: textOn(r.look), pic: riderOf(r.look) ? face(r.look) : null }; }
  const it = kind === 'item' ? ITEMS[ITEM[id]] : null, pic = [id, `${id}s`].find((k) => ICONS.includes(k)); return { name: it?.name || HAZ[id] || 'Look out', color: '#ffe32e', pic: pic ? art(pic) : h('b', { class: 'bang' }, '!') };
}
function drawWarn() {
  if (!deck.el.querySelector('.warn')) return; const now = performance.now(), on = hud.phase === 'race' && !hud.fin && !hud.down && Array.isArray(hud.th) ? hud.th : [], seen = {};
  for (const t of on) if (Array.isArray(t)) seen[Math.sign(t[0]) || 0] ||= t;
  for (const [side, cls] of [[-1, 'left'], [0, 'low'], [1, 'right']]) {
    const el = deck.el.querySelector(`.warn.${cls}`), t = seen[side], info = t && threat(t[1], t[2]); if (!el) continue; const key = info ? `${t[1]}|${t[2]}|${t[4] ? 1 : 0}` : '';
    if (el.dataset.k !== key) { el.dataset.k = key; el.classList.toggle('on', !!info); el.classList.toggle('hot', !!info && !!t[4]); // the old tag stays put while it fades
      if (info) { el.style.setProperty('--rc', info.color || '#ffe32e'); el.style.setProperty('--on', info.on || '#120d0a'); el.replaceChildren(h('div', { class: 'tag' }, t[4] && side < 1 ? arrow(-1) : null, info.pic, side || t[1] !== 'item' ? h('span', {}, side ? info.name : info.name.split(' ')[0]) : null, t[4] && side > -1 ? arrow(1) : null)); } }
    if (info) el.style.setProperty('--near', (1.2 - Math.min(1, Math.max(0, (t[3] - 1) / 14)) * 0.45).toFixed(2));
  }
  for (const t of on) if (Array.isArray(t) && t[4]) { const k = `${t[1]}|${t[2]}`; if (!(now - buzzed.get(k) < 1500)) buzz([14, 22, 14, 22, 14]); buzzed.set(k, now); } // once per threat, however many updates it lasts
}
let rollI = 0;
function drawHud(was = {}) {
  if (!deck) return; drawWarn(); const $ = (s) => deck.el.querySelector(s), it = ITEMS[hud.item || 0], item = $('.held');
  if (hud.place && hud.place !== deck.lastPlace) { const p = placeEl(hud.place); if (deck.lastPlace > hud.place) p.classList.add('up'); $('.place').replaceWith(p); deck.lastPlace = hud.place; }
  $('.place').style.visibility = hud.place ? '' : 'hidden'; $('.lap').textContent = hud.lap ? (hud.lap === hud.laps ? 'Last lap' : `Lap ${hud.lap} of ${hud.laps}`) : 'Get set';
  deck.el.dataset.level = hud.level || 0; deck.el.classList.toggle('dragged', !!hud.down || !!hud.reel); $('.grab u').style.transform = `scaleX(${hud.grab || 0})`; { const v = hud.down || hud.reel ? me.mode === 'keys' ? 'Tap tap tap Space' : 'Tap tap tap' : hud.level > 2 ? 'Let go!' : hud.chain > 1 ? `Chain x${hud.chain}` : 'Hold to drift'; const vk = v + hud.kick + !!hud.reel; if (vk !== deck.verb) { deck.verb = vk; $('.verb b').textContent = v; $('.verb small').textContent = hud.down ? 'to climb back on' : hud.reel ? 'to reel yourself in' : hud.level > 2 ? 'Too long and you lose it' : `Tap to kick ${'●'.repeat(hud.kick || 0)}${'○'.repeat(Math.max(0, 3 - (hud.kick || 0)))}`; } } const key = `${hud.item}|${hud.itemN}|${!!hud.rolling}|${hud.trail}`; if (key === deck.itemKey) return; deck.itemKey = key;
  item.classList.toggle('ready', !!it && !hud.rolling); item.classList.toggle('both', canBack()); item.classList.toggle('empty', !it && !hud.rolling); item.classList.toggle('rolling', !!hud.rolling);
  const face = it || (hud.rolling ? ITEMS[1 + (rollI = (rollI + 3) % (ITEMS.length - 1))] : null); $('.held i').innerHTML = icon(face?.id || 'crate'); $('.held b').textContent = hud.rolling ? 'Wait for it' : it ? it.name : 'No item'; $('.held small').textContent = hud.rolling ? '' : it ? canBack() ? me.mode === 'keys' ? 'E ahead, F behind' : '' : me.mode === 'keys' ? 'Press E' : '' : 'Ride through a crate';
  if (it && it !== ITEMS[was.item || 0]) { item.classList.remove('got'); void item.offsetWidth; item.classList.add('got'); buzz([12, 40, 24]); }
}
const did = (i) => armOf(race?.riders?.[i]?.look)?.did || 'Hit';
const HITS = { snake: 'Snakebit!', tumble: 'Tumbled!', shoe: 'Horseshoed!', boom: 'Kaboom!', devil: 'Twisted!', ram: 'Flattened!', train: 'Train!', cow: 'Moo!', cart: 'Mine cart!', goat: 'The goat!', bull: 'Bull!', ball: 'Wrecked!', wall: 'Splat!', kick: 'Knocked off!', slam: 'Slammed!', tree: 'Timber!', rocket: 'Rocketed!', keg: 'Kaboom!', snowball: 'Snowballed!', boulder: 'Bowled over!', flood: 'Washed out!', axe: 'Chopped!', chariot: 'Run over!', moai: 'Head butted!', chomp: 'Chomped!', ballbug: 'Bug bowled!', rock: 'Rocked!', stalactite: 'Skewered!', bolt: 'Zapped!', worm: 'Wormed!' };
Object.assign(HITS, { carousel: 'Trampled!', teacup: 'Teacup!', chairs: 'Swing chairs!' });
function onFx(e) {
  if (snd && race?.riders) snd.looks = race.riders.map((r) => armOf(r.look)?.id);
  if (!deck || deck.finish) return; if (e.i === race?.you) { if (e.type === 'boost' && e.k === 'slide') learn('slide'); if (e.type === 'use') { learn('item'); if (deck.taught) learn('back'); } if (e.type === 'boost' && e.k === 'trick') learn('trick'); } if (deck.sound && !deck.stage) snd?.event(e, 1);
  if (e.type === 'hit') { shout(HITS[e.k] || 'Oof!', null, 0.8); deck.el.classList.remove('hit'); void deck.el.offsetWidth; deck.el.classList.add('hit'); buzz([80, 40, 120]); }
  else if (e.type === 'parry') { if (e.i === race?.you) { learn('parry'); shout('Parried!', null, 0.8); buzz([25, 15, 120]); } }
  else if (e.type === 'cancel') { learn('jab'); shout('Blocked!', null, 0.8); buzz([40, 25, 90]); }
  else if (e.type === 'jabhit') { learn('jab'); if (e.i === race?.you) { shout(`${did(e.i)}!`, null, 0.6); buzz([70, 20, 110]); } else buzz([140, 30, 90]); } else if (e.type === 'jab') buzz(25);
  else if (e.type === 'spur') { shout('+1 kick', null, 0.6); buzz([15, 25, 35]); } else if (e.type === 'dry') { shout('No kicks!', 'Drift to earn one', 0.7); buzz(8); } else if (e.type === 'shot') { shout('Under fire!', 'Swerve!', 0.6); buzz([25, 15, 25]); }
  else if (e.type === 'kick') { learn('kick'); buzz([30, 20, 50]); }
  else if (e.type === 'boost' && e.k === 'draft') { shout('Slipstream!', null, 0.6); buzz([15, 15, 40]); } else if (e.type === 'boost') buzz(e.k === 'pad' ? 30 : [20, 20, 60]); else if (e.type === 'charge') buzz(10 + e.lv * 8); else if (e.type === 'stumble') { shout(e.k === 'kick' && e.by >= 0 ? `${did(e.by)}!` : { snake: 'Snake bite!', shoe: 'Clanged!', tumble: 'Tumbleweed!', overcook: 'Held too long!', shot: 'Shot up!', blast: 'Blasted!', kick: 'Booted!' }[e.k] || 'Tripped!', null, 0.8); buzz(70); } else if (e.type === 'clear') buzz(18); else if (e.type === 'barrel') { shout('Barrel!', null, 0.6); buzz(45); } else if (e.type === 'apex') { shout('Tight line!', null, 0.6); buzz([10, 20, 30]); } else if (e.type === 'slam') { shout('Slam!', null, 0.8); buzz([60, 20, 90]); } else if (e.type === 'mount') { shout('Back on!', null, 0.6); buzz([20, 20, 20]); } else if (e.type === 'plunge') { shout('Whoops!', null, 1); buzz(160); } else if (e.type === 'vent') buzz(60);
  else if (e.type === 'block') { shout('Blocked!', null, 0.8); buzz(40); } else if (e.type === 'nope') { shout('Nobody in reach', null, 0.6); buzz(8); } else if (e.type === 'buck') shout('Too eager!', null, 1); else if (e.type === 'lap' && e.last) { shout('Last lap!', null, 1.2); buzz([40, 40, 40]); }
}

// ---------- The race drawn on this device ----------
let snd = null, StageClass = null;
async function startSound() { if (!me.sound || snd) return; try { const { Sound } = await import('../audio/sound.js'); snd = new Sound(); snd.unlock?.(); snd.muted = false; if (deck?.stage) { snd.trail = race.track; snd.music('race'); } } catch (e) { console.warn('No sound', e.message); } }
// A dropped download is tried again a few times before giving up on drawing the race here, and once more at the next race.
let noView = false;
async function fetchStage() { for (let n = 0; ; n++) try { return (await import(`../render/stage.js${n ? `?again=${n}` : ''}`)).Stage; } catch (e) { if (n >= 3) throw e; await new Promise((r) => setTimeout(r, 500 * 2 ** n)); } }
async function openView() {
  const mine = deck; startSound();
  try { StageClass ||= await fetchStage(); if (mine !== deck) return; const st = new StageClass(mine.el.querySelector('canvas.world'), { quality: handheld ? 'low' : 'high' }); await st.load(trackName(race.track), race.riders); if (mine !== deck) return st.dispose?.(); st.setViews([{ racer: race.you, x: 0, y: 0, w: 1, h: 1 }]); st.resize(); mine.stage = st; mine.sound = true; snd && (snd.trail = race.track); if (snd) snd.trail = race.track; snd?.music?.('race'); drawMapBase(mine); }
  catch (e) { console.error(e); if (mine !== deck) return; me.view = false; noView = true; client.setView(false); openDeck(); shout('3D won’t run here', 'Watch the big screen', 2); }
}
function drawMapBase(d) {
  const T = client.world?.track; if (!T) return; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.N; i++) { x0 = Math.min(x0, -T.x[i]); x1 = Math.max(x1, -T.x[i]); z0 = Math.min(z0, -T.z[i]); z1 = Math.max(z1, -T.z[i]); }
  const k = 176 / Math.max(x1 - x0, z1 - z0), ox = 100 - ((x0 + x1) / 2) * k, oz = 100 - ((z0 + z1) / 2) * k; d.map = (x, z) => [ox - x * k, oz - z * k];
  const c = document.createElement('canvas'); c.width = c.height = 200; const g = c.getContext('2d'); g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= T.N; i++) g.lineTo(...d.map(T.x[i % T.N], T.z[i % T.N])); g.lineWidth = 13; g.strokeStyle = '#1a0e0a'; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#fff'; g.stroke(); d.mapBase = c;
}
function drawMap(d, poses) {
  if (!d.mapBase) return drawMapBase(d); const g = (d.mg ||= d.el.querySelector('.map').getContext('2d')); g.clearRect(0, 0, 200, 200); g.drawImage(d.mapBase, 0, 0);
  const dot = (i) => { const [x, y] = d.map(poses[i].x, poses[i].z), you = i === race.you; g.beginPath(); g.arc(x, y, you ? 11 : 7, 0, 7); g.fillStyle = riderOf(race.riders[i].look)?.color || '#fff'; g.fill(); g.lineWidth = you ? 5 : 3; g.strokeStyle = '#1a0e0a'; g.stroke(); };
  poses.forEach((_, i) => { if (i !== race.you) dot(i); }); dot(race.you);
}

// ---------- Results ----------
const sendBtn = (label, k) => h('button', { class: 'go', onclick: (e) => { buzz(20); e.currentTarget.disabled = true; client.send({ k }); } }, label);
const againBtn = () => (lobby?.you?.boss !== false ? h('button', { class: 'go', onclick: (e) => { buzz(20); e.currentTarget.disabled = true; client.send({ k: 'again' }); } }, 'Ride again') : h('button', { class: `go${lobby.you.ready ? ' on' : ''}`, onclick: () => client.send({ k: 'ready', v: !lobby.you.ready }) }, lobby.you.ready ? 'Waiting for the start' : 'Ready for another'));
const drawAgain = () => { if (deck?.cup) { if (deck.boss !== !!lobby?.you?.boss) { const m = deck.cup; onResults(m); deck.boss = !!lobby?.you?.boss; } return; } const b = deck?.el.querySelector('.finish .go'); if (b) b.replaceWith(againBtn()); const c = deck?.el.querySelector('.finish .sq'); if (c) c.replaceChildren(...[squarePicker()].filter(Boolean)); };
function onCup(m) { // between races: where you stand. At the end: nothing until the podium has been on the big screen, then your prize.
  const c = m.cup, race1 = m.rows.find((r) => r.you), boss = lobby?.you?.boss, mine = c.me; openResults(); race = null; deck.cup = m; deck.boss = !!boss; const box = (...k) => deck.el.append(h('div', { class: `finish cup${c.told ? ' end' : ''}` }, ...k));
  if (c.over && !c.told) return box(h('div', { class: 'me' }, race1 ? placeEl(race1.place) : null, h('h1', {}, race1 ? 'in the last race' : 'That’s the Grand Prix'), h('p', { class: 'nxt' }, 'Look up for the podium'), boss ? sendBtn('Skip to the awards', 'skip') : null));
  const list = h('div', { class: 'posse' }, c.rows.slice(0, 8).map((r) => h('div', { style: tint(r.look), class: r.you ? 'you' : null }, h('b', { class: 'pl' }, String(r.place)), face(r.look), h('span', {}, r.name), h('em', {}, h('span', { class: 't' }, c.over ? '' : `+${r.gained}`), h('span', { class: 'n' }, String(r.pts))))));
  box(h('div', { class: 'me' }, mine ? placeEl(mine.place) : h('h1', {}, 'Grand Prix'), mine ? h('p', { class: 'pts' }, h('b', {}, `${mine.pts} points`), c.over ? '' : `Race ${c.no} of ${c.of}`) : null, c.award ? h('div', { class: 'award' }, h('b', {}, c.award.title), h('span', {}, c.award.note)) : null,
    c.over ? (boss ? h('div', { class: 'pair' }, sendBtn('Race again', 'again'), sendBtn('Lobby', 'lobby')) : null) : boss ? sendBtn('Next race', 'next') : h('p', { class: 'nxt' }, `Next: ${c.next}`)), list);
  if (c.told ? mine?.place === 1 : race1?.place === 1) buzz([60, 40, 60, 40, 160]); else if (c.told) buzz(60);
}
function onResults(m) {
  if (busy()) return;
  if (m.cup) return onCup(m);
  const mine = m.rows.find((r) => r.you); openResults(); race = null; if (lobby?.you?.ready && !lobby.you.boss) { lobby.you.ready = false; client.send({ k: 'ready', v: false }); }
  deck.el.append(h('div', { class: 'finish' }, h('div', { class: 'me' }, mine ? placeEl(mine.place) : h('h1', {}, 'Race over'), h('div', { class: 'sq', 'data-z': 'free' }, squarePicker()), againBtn()), posse(m.rows, (r) => [h('span', { class: 't' }, clock(r.time)), h('span', { class: 'n' }, r.total != null ? `${r.total} pts` : '')])));
  if (mine?.place === 1) buzz([60, 40, 60, 40, 160]);
}
function openResults() { closeDeck(); screen_ = 'results'; const el = h('div', { id: 'deck' }, h('div', { class: 'rays' })); app.replaceChildren(el); deck = { el, finish: true }; layout(); }

// ---------- Every frame ----------
tilt.onsample = () => { if (me.mode === 'tilt' && deck && !deck.finish && client && !deck.el.querySelector('.panel')) client.input.steer = tilt.steer(rot); };
let last = performance.now(), slow = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (tilt.live && handheld) layout();
  const bar = screen_ === 'lobby' && app.querySelector('.try u'); if (bar) bar.style.transform = `translateX(${tilt.steer(rot ?? 90) * (bar.parentElement.clientWidth - 52) / 2}px)`;
  if (!deck || deck.finish || !client) return;
  if (me.mode === 'keys') { const want = (keysDown.has('right') ? 1 : 0) - (keysDown.has('left') ? 1 : 0), i = client.input; const r = keyRate(i.steer, want) * dt; i.steer += Math.max(-r, Math.min(r, want - i.steer)); }
  const lv = me.mode === 'tilt' && (deck.lv ||= deck.el.querySelector('.level u')); if (lv) lv.style.transform = `rotate(${Math.max(-50, Math.min(50, tilt.angle(rot)))}deg)`;
  if ((slow += dt) > 0.25) { slow = 0; coach(); const q = client.rtt < 45 ? 3 : client.rtt < 110 ? 2 : 1; deck.el.querySelector('.bars').dataset.q = Number.isFinite(client.rtt) ? q : 3; if (hud.rolling) { deck.itemKey = null; drawHud(hud); } }
  if (deck.stage && client.world) {
    const { poses, events } = client.frame(dt), w = client.world; deck.stage.update(w, poses, dt, events); deck.stage.render(); drawMap(deck, poses);
    if (snd && me.sound) { const m = w.racers[race.you]; for (const e of events) { const d = e.x == null || e.i === race.you ? 0 : Math.hypot(e.x - m.x, e.z - m.z), g = 1 / (1 + (d / 18) ** 2); if (g > 0.03) snd.event(e, g); }
      snd.frame({ riders: w.racers.map((r) => ({ speed: r.speed, gain: 1 / (1 + (Math.hypot(r.x - m.x, r.z - m.z) / 10) ** 2), surface: w.track.kind[Math.floor(r.idx)] === 3 ? 'wood' : Math.abs(r.d) > w.track.hw[Math.floor(r.idx)] ? 'scrub' : 'dirt', drift: r.drift, level: hud.level || 0, boost: r.boostT > 0, star: r.starT > 0, train: r.trainT > 0, air: r.air > 0, draft: Math.max(0, r.draft) })), hazards: [] }); }
  }
}
requestAnimationFrame(frame);
addEventListener('message', (e) => { if (e.origin === location.origin && typeof e.data?.tilt === 'number') { const a = e.data.tilt * Math.PI / 180, r = (rot ?? screenAngle()) * Math.PI / 180, x = -Math.sin(a), y = Math.cos(a); tilt.up = [x * Math.cos(r) + y * Math.sin(r), -x * Math.sin(r) + y * Math.cos(r), 0]; tilt.live = true; tilt.onsample(); } }); // the test lab's tilt slider

// ---------- Start ----------
paint(me.look);
let live = null; try { live = sessionStorage.getItem(`${KEY}.live`); } catch {}
if (Q.has('auto') || (me.code && live === me.code)) { join(); if (me.mode === 'tilt' && handheld && !Q.has('phone')) { if (!tiltPossible()) me.mode = 'thumb'; else tilt.start().then((r) => { if (r !== 'ok') needTap = true; }); } }
else if (me.code && HASH.has('n')) toSteering(); else if (me.code) riderScreen(); else codeScreen();
