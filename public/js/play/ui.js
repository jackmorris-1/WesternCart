// The phone (or second laptop): join, lobby, race controller, results.
import { Client } from './client.js';
import { Tilt, pictureRotation, screenAngle, tiltPossible } from './tilt.js';
import { icon, portrait, tint } from '../shared/icons.js';
import { Coach, useOf } from './coach.js';
import { Track } from '../shared/track.js';
import { RIDERS } from '../shared/riders.js';
import { ITEMS } from '../shared/items.js';
import { TRACKS, trackById } from '../shared/tracks.js';

const Q = new URLSearchParams(location.search), HASH = new URLSearchParams(location.hash.slice(1));
const seat = Q.get('seat') || '', KEY = 'ddd' + seat;
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(`${KEY}.${k}`)) ?? d; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(`${KEY}.${k}`, JSON.stringify(v)); } catch {} };
const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const handheld = Q.has('phone') || iOS || /Android/.test(navigator.userAgent) || (matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0);
const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);

const me = {
  code: (/^\/([A-Za-z]{4})$/.exec(location.pathname)?.[1] || Q.get('code') || '').toUpperCase().replace('JOIN', ''),
  name: Q.get('name') || HASH.get('n') || get('name', ''), look: +(Q.get('look') ?? HASH.get('l') ?? get('look', Math.floor(Math.random() * RIDERS.length))) % RIDERS.length,
  mode: handheld ? HASH.has('t') ? 'tilt' : get('steer', 'thumb') : 'keys', range: get('range', 28), assist: get('assist', handheld), view: get('view', !handheld), sound: get('sound', !handheld), flip: false,
};
if (Q.has('phone')) { me.mode = Q.get('phone') || 'tilt'; me.view = Q.get('view') === '1'; }
if (HASH.has('n')) history.replaceState(null, '', location.pathname + location.search);

const app = document.getElementById('app'), tilt = new Tilt(); tilt.range = me.range;
let client = null, lobby = null, race = null, hud = {}, deck = null, screen_ = '', needTap = false;

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'svg') e.innerHTML = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c); return e;
}
const art = (id) => h('i', { svg: icon(id), 'aria-hidden': 'true' });
const face = (look) => h('i', { svg: portrait(look), 'aria-hidden': 'true' });
const paint = (look) => { document.documentElement.style.setProperty('--c', tint(look)); };
const suffix = (n) => (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
const placeEl = (n) => h('div', { class: 'place', 'aria-label': `${n}${suffix(n)}` }, String(n), h('sup', {}, suffix(n)));
const trackName = (t) => (typeof t === 'string' ? trackById(t) : t || TRACKS[0]);
const clock = (t) => (t > 0 ? `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}` : '');

// ---------- Feel ----------
let tick; // iPhones have no vibrate(), but toggling a switch control taps the haptic engine
function buzz(p) { if (navigator.vibrate) { if (navigator.userActivation?.hasBeenActive === false) return; try { navigator.vibrate(p); } catch {} } else if (iOS) { tick ||= (() => { const l = h('label', { style: 'position:fixed;left:-99px;opacity:0', 'aria-hidden': 'true' }, h('input', { type: 'checkbox', switch: true, tabindex: '-1' })); document.body.append(l); return l; })(); tick.click(); } }
let lock = null; async function wake() { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch {} }

// ---------- Sheets ----------
function sheet(name, build) { closeDeck(); screen_ = name; app.replaceChildren(h('main', { id: 'sheet' }, build)); }
const logo = () => h('div', { class: 'logo', svg: 'Dust Devil <b>Derby</b>' });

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

function riderPicker(taken, pick) {
  const grid = h('div', { class: 'riders', role: 'group', 'aria-label': 'Riders' });
  const draw = () => grid.replaceChildren(...RIDERS.map((r, i) => h('button', { type: 'button', style: `--rc:${tint(i)}`, 'aria-pressed': String(i === me.look), 'aria-label': r.name, disabled: taken.has(i) && i !== me.look, onclick: () => { me.look = i; put('look', i); paint(i); buzz(8); draw(); pick?.(i); } }, face(i))));
  draw(); return grid;
}

function riderScreen() {
  paint(me.look); let input, title; const hero = h('div', { class: 'hero' });
  const show = () => { hero.replaceChildren(face(me.look)); title.textContent = RIDERS[me.look].name; input.placeholder = RIDERS[me.look].name.split(' ')[0]; };
  const page = h('form', { class: 'page two', onsubmit: (e) => { e.preventDefault(); me.name = input.value.trim(); put('name', me.name); input.blur(); toSteering(); } }, logo(),
    h('div', { class: 'col' }, hero, title = h('h1', { style: 'text-align:center' })),
    h('div', { class: 'col' }, riderPicker(new Set(), show),
      h('div', { class: 'name' }, h('label', { for: 'nm' }, 'Your name'), input = h('input', { id: 'nm', maxlength: 14, autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', value: me.name })),
      h('button', { class: 'go' }, 'Saddle up')), h('div', { class: 'grow' }));
  show(); sheet('rider', page);
}

function toSteering() { if (!handheld || me.mode !== 'tilt') { fullscreen(); join(); } else if (!tiltPossible() && !local) secureScreen(); else tiltScreen(); }

async function secureScreen() {
  let info = {}; try { info = await (await fetch('/api/info')).json(); } catch {}
  const host = /^\d+\.\d+\.\d+\.\d+$/.test(location.hostname) ? location.hostname : info.ips?.[0], url = info.tlsPort && host ? `https://${host}:${info.tlsPort}/${me.code}#n=${encodeURIComponent(me.name)}&l=${me.look}&t=1` : null;
  if (!url) { me.mode = 'thumb'; return join(); }
  const steps = iOS ? ['Tap Turn on tilt.', ['Safari says the connection is not private. Tap ', h('b', {}, 'Show Details'), '.'], ['Tap ', h('b', {}, 'visit this website'), ', then ', h('b', {}, 'Visit Website'), '.']]
    : ['Tap Turn on tilt.', ['Chrome says your connection is not private. Tap ', h('b', {}, 'Advanced'), '.'], ['Tap ', h('b', {}, 'Proceed to ', host), '.']];
  sheet('secure', h('div', { class: 'page two' }, h('div', { class: 'col' }, h('h1', {}, 'Steer by tilting your phone'), h('p', {}, 'Phones only share tilt with secure pages, and this game is running on a laptop in the room, so your browser will warn you once. It’s safe: nothing leaves your Wi-Fi.')),
    h('ol', { class: 'steps' }, steps.map((s) => h('li', {}, h('span', {}, ...[s].flat())))), h('div', { class: 'grow' }),
    h('a', { class: 'go', href: url, style: 'text-decoration:none', onclick: () => { put('steer', 'tilt'); } }, art('tilt'), 'Turn on tilt'),
    h('button', { class: 'alt', onclick: () => { me.mode = 'thumb'; put('steer', 'thumb'); join(); } }, art('thumb'), 'Steer with my thumb instead')));
}

function tiltScreen() {
  sheet('tilt', h('div', { class: 'page two' }, h('div', { class: 'col' }, h('h1', {}, 'Hold it sideways, like a steering wheel'), h('p', {}, 'Tip your phone left or right to steer. Left thumb jumps and slides. Right thumb kicks, and uses your item.', iOS ? ' Tap Allow if your phone asks about motion.' : '')),
    h('div', { class: 'hero glyph' }, art('tilt')), h('div', { class: 'grow' }),
    h('button', { class: 'go', onclick: async (e) => { e.currentTarget.disabled = true; const p = tilt.start(); fullscreen(); await useTilt(p); join(); } }, 'Join the race'),
    h('button', { class: 'alt', onclick: () => { me.mode = 'thumb'; put('steer', 'thumb'); fullscreen(); join(); } }, art('thumb'), 'Steer with my thumb instead')));
}
async function useTilt(p) { const r = await p; if (r === 'ok') { me.mode = 'tilt'; put('steer', 'tilt'); needTap = false; } else { me.mode = 'thumb'; me.tiltWhy = r === 'denied' ? 'Your phone said no to tilt, so you’re steering with your thumb. Close and reopen the page to be asked again.' : 'No tilt signal from this device, so you’re steering with your thumb.'; } return r === 'ok'; }
// On Android, going full screen and pinning the page stops the browser spinning round mid-corner.
function fullscreen() { if (iOS || !handheld || window.top !== window) return; document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation.lock?.('natural')).catch(() => {}); }

// ---------- Connection ----------
function join() {
  if (client) client.close?.(); lobby = race = null; put('name', me.name); put('look', me.look);
  client = new Client({ code: me.code, name: me.name || RIDERS[me.look].name.split(' ')[0], look: me.look, view: me.view, seat }); window.client = client;
  client.input.assist = me.assist; wake(); waiting('Finding the room');
  client.on('status', status); client.on('lobby', onLobby); client.on('race', onRace); client.on('hud', onHud); client.on('fx', onFx); client.on('results', onResults);
}
const waiting = (msg) => sheet('wait', h('div', { class: 'page' }, logo(), h('div', { class: 'grow' }), h('h1', { style: 'text-align:center', role: 'status' }, msg), h('div', { class: 'grow' })));

function status(s) {
  const old = document.getElementById('link'); old?.remove();
  if (s.state === 'joined') { try { sessionStorage.setItem(`${KEY}.live`, me.code); } catch {} return; }
  if (['error', 'closed', 'kicked', 'replaced'].includes(s.state)) {
    try { sessionStorage.removeItem(`${KEY}.live`); } catch {} client.close?.();
    const why = s.state === 'closed' ? 'That room has closed.' : s.state === 'kicked' ? (s.why === 'full' ? 'Every horse is taken right now.' : 'You were taken off the trail by the big screen.') : s.state === 'replaced' ? 'You’re riding from another tab now.' : { nocode: `There’s no room called ${me.code}. Check the big screen.`, full: 'Every horse is taken. Ask someone to hop off.', slow: 'Too many tries. Wait a few seconds and go again.' }[s.why] || 'Couldn’t join. Try again.';
    if (s.why === 'nocode' || s.state === 'closed') me.code = ''; return codeScreen(why);
  }
  if (s.state === 'connecting' && !lobby) return;
  releaseAll(); const away = s.state === 'host-away';
  (deck?.el || app).append(h('div', { class: 'panel', id: 'link', role: 'status' }, h('i', { class: 'wheel', svg: icon('shoe') }), h('h1', {}, away ? 'Lost the big screen' : 'Getting you back on your horse'), h('p', {}, away ? 'It’s probably reloading. Your seat is saved.' : 'Your seat is saved. Your horse keeps running until you’re back.')));
}

// ---------- Lobby ----------
function onLobby(m) {
  lobby = m; if (m.you) { if (Number.isInteger(m.you.look)) me.look = m.you.look; paint(me.look); }
  if (m.phase === 'race' && race) return; if (m.phase === 'results' && (screen_ === 'results' || race)) { if (screen_ === 'results') drawAgain(); return; }
  if (m.phase === 'race' || m.phase === 'results') return waiting(m.phase === 'race' ? 'They’re mid-race. You’re in the next one.' : 'Counting up the results');
  race = null; document.querySelector('.turn')?.remove(); lobbyScreen();
}
const mapSvg = new Map(); // the trail from the air, same drawing rules as the big screen
function trailMap(id) {
  if (mapSvg.has(id)) return mapSvg.get(id); const { map, w, h: hh, paths } = mapOf(new Track(trackById(id))); let o = '';
  for (const p of [...paths.slice(1), paths[0]]) { let d = ''; const n = p.N, st = Math.max(1, Math.round(n / (p === paths[0] ? 220 : 50))); for (let i = 0; i < n; i += st) d += `${i ? 'L' : 'M'}${map(p.x[i], p.z[i]).map((v) => v.toFixed(1)).join(' ')}`; o += `<path class="${p === paths[0] ? 'main' : p.type || 'route'}" d="${d}${p === paths[0] ? 'Z' : ''}"/>`; }
  const v = `<svg viewBox="0 0 ${w.toFixed(0)} ${hh.toFixed(0)}">${o}</svg>`; mapSvg.set(id, v); return v;
}
function mapOf(T, size = 200, pad = 12) {
  const paths = [T, ...(T.paths || []).slice(1)]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of paths) for (let i = 0; i < p.N; i++) { x0 = Math.min(x0, -p.x[i]); x1 = Math.max(x1, -p.x[i]); z0 = Math.min(z0, -p.z[i]); z1 = Math.max(z1, -p.z[i]); }
  const k = (size - pad * 2) / Math.max(x1 - x0, z1 - z0); return { paths, w: (x1 - x0) * k + pad * 2, h: (z1 - z0) * k + pad * 2, map: (x, z) => [(-x - x0) * k + pad, (-z - z0) * k + pad] };
}
const trailName = () => (lobby.mode === 'random' ? 'Random trail' : lobby.mode === 'tour' ? 'Tour of four' : trackName(lobby.track).name), trailBlurb = () => (lobby.mode === 'random' ? 'Nobody knows until the gate drops' : lobby.mode === 'tour' ? 'Four trails, most points wins' : trackName(lobby.track).blurb);
const trail = () => h('div', { class: 'trail' }, h('div', {}, h('small', {}, 'Next race'), h('b', {}, trailName())), lobby.you?.boss ? h('button', { class: 'alt', onclick: () => { buzz(12); choosing = true; client.send({ k: 'pick', v: true }); lobbyScreen(); } }, 'Change') : null);
const posse = (players, tail) => h('div', { class: 'posse' }, players.map((p) => h('div', { style: `--rc:${tint(p.look)}`, class: p.you ? 'you' : null }, face(p.look), h('span', {}, p.name), h('em', {}, ...[tail(p)].flat()))));
// A picture of the controls with the real layout, so there is nothing to work out when the race starts.
const mini = () => (me.mode === 'keys' ? h('div', { class: 'keysheet' }, ...[['A D', 'Steer'], ['W', 'Kick'], ['Space', 'Jump, hold to slide'], ['E', 'Use item']].map(([k, t]) => h('p', {}, h('kbd', {}, k), t))) : h('div', { class: `mini ${me.mode}`, role: 'img', 'aria-label': 'How the controls are laid out' }, me.mode === 'thumb' ? h('div', { class: 'm1' }, h('u', {}, art('thumb')), 'Slide to steer') : h('div', { class: 'm1' }, 'Jump', h('small', {}, 'Tip the phone to steer')), h('div', { class: 'm2' }, 'Item'), me.mode === 'thumb' ? h('div', { class: 'm3' }, 'Jump') : null, h('div', { class: 'm4' }, 'Kick')));
let picking = false, choosing = false, drawn = '';
function trailScreen() {
  const one = lobby.mode === 'single' || !lobby.mode, i = TRACKS.findIndex((x) => x.id === lobby.track), go = (v) => { buzz(12); client.send({ k: 'settings', v }); }, step = (d) => () => go({ track: TRACKS[(i + d + TRACKS.length) % TRACKS.length].id });
  return h('div', { class: 'page two pick' }, h('div', { class: 'col' }, h('div', { class: 'flip' }, h('button', { 'aria-label': 'Previous trail', onclick: step(-1), svg: icon('back') }), h('div', { class: 'chart', svg: one ? trailMap(lobby.track) : lobby.mode === 'tour' ? `<ol>${(lobby.tour || []).map((id) => `<li>${trackById(id).name}</li>`).join('')}</ol>` : icon('horse') }), h('button', { 'aria-label': 'Next trail', onclick: step(1), svg: icon('back') }))),
    h('div', { class: 'col' }, h('h1', {}, trailName()), h('p', {}, trailBlurb()), h('div', { class: 'opts' }, h('button', { class: 'alt', 'aria-pressed': String(lobby.mode === 'random'), onclick: () => go({ mode: 'random' }) }, 'Random'), h('button', { class: 'alt', 'aria-pressed': String(lobby.mode === 'tour'), onclick: () => go({ mode: 'tour' }) }, 'Tour of four')),
      h('button', { class: 'go', onclick: () => { buzz(20); choosing = false; client.send({ k: 'pick', v: false }); lobbyScreen(); } }, lobby.mode === 'tour' ? 'Take this tour' : lobby.mode === 'random' ? 'Take my chances' : 'Take this trail')));
}
function lobbyScreen() {
  if (choosing && (!lobby.you?.boss || lobby.picking === false && drawn === 'open')) choosing = false; drawn = choosing && lobby.picking ? 'open' : '';
  const you = lobby.you || {}, taken = new Set(lobby.players.filter((p) => p.pid !== you.pid).map((p) => p.look)), others = lobby.players.filter((p) => p.pid !== you.pid), waitingOn = others.filter((p) => !p.ready).length;
  const key = JSON.stringify([you, lobby.players, lobby.track, lobby.mode, lobby.tour, picking, choosing, me.mode, me.tiltWhy]); if (screen_ === 'lobby' && key === lobbyScreen.key && document.getElementById('sheet')) return; lobbyScreen.key = key; // redrawing under a finger would swallow the tap
  const page = choosing ? trailScreen() : picking ? h('div', { class: 'page two' }, h('div', { class: 'col fill' }, h('h1', {}, 'Pick your rider'), riderPicker(taken, (v) => client.send({ k: 'look', v }))), h('div', { class: 'col' }, h('div', { class: 'hero' }, face(you.look ?? me.look)), h('button', { class: 'go', onclick: () => { picking = false; lobbyScreen(); } }, 'That’s me')))
    : h('div', { class: 'page two' }, h('div', { class: 'col' }, h('h1', {}, `You’re in, ${you.name || me.name}`), trail(), mini(), me.mode === 'tilt' ? h('div', { class: 'try' }, h('u', {})) : null, me.tiltWhy ? h('p', { class: 'note' }, me.tiltWhy) : null,
      h('div', { class: 'opts' }, h('button', { class: 'alt', onclick: () => { picking = true; lobbyScreen(); } }, 'Change rider'), h('button', { class: 'alt', onclick: () => controls(app) }, 'Controls'))),
      h('div', { class: 'col fill' }, posse(lobby.players, (p) => (p.ready ? 'Ready' : 'Not ready')), h('div', { class: 'grow' }), handheld ? h('p', { class: 'sideways' }, art('turn'), 'Hold your phone sideways to race') : null,
        you.boss ? h('button', { class: 'go', onclick: () => { buzz(30); client.send({ k: 'start' }); } }, waitingOn ? 'Start anyway' : 'Start the race')
          : h('button', { class: `go${you.ready ? ' on' : ''}`, onclick: () => { buzz(20); client.send({ k: 'ready', v: !you.ready }); } }, you.ready ? 'Ready. Waiting for the start' : 'I’m ready')));
  const top = document.getElementById('sheet')?.scrollTop, panel = app.querySelector(':scope > .panel'); sheet('lobby', page); if (top) document.getElementById('sheet').scrollTop = top; if (panel) app.append(panel);
}

// ---------- Controls panel (lobby and mid-race) ----------
function controls(host) {
  host.querySelector('.panel.ctl')?.remove(); releaseAll();
  const again = () => { p.remove(); controls(host); }, b = (label, on, fn, cls = '') => h('button', { class: `alt ${cls}`, 'aria-pressed': on == null ? null : String(on), onclick: fn }, label);
  const p = h('div', { class: 'panel ctl', 'data-z': 'free' }, h('div', { class: 'switches' },
    handheld ? [b('Tilt to steer', me.mode === 'tilt', async () => { if (!tiltPossible()) { if (!deck) { p.remove(); secureScreen(); } else shout('Tilt needs a fresh join', 'Leave and choose Turn on tilt'); return; } if (!(await useTilt(tilt.start()))) shout('No tilt signal'); remode(); again(); }), b('Thumb to steer', me.mode === 'thumb', () => { me.mode = 'thumb'; me.tiltWhy = null; put('steer', 'thumb'); remode(); again(); })] : null,
    me.mode === 'tilt' ? [h('label', { class: 'sens wide' }, 'Gentle', h('input', { type: 'range', min: 14, max: 46, value: 60 - me.range, 'aria-label': 'Steering sensitivity', oninput: (e) => { tilt.range = me.range = 60 - e.target.value; put('range', me.range); } }), 'Twitchy'), b('This is straight ahead', null, () => { tilt.recentre(rot); buzz(15); again(); }, 'wide')] : null,
    b(handheld ? 'Race on this phone' : 'Race on this screen', me.view, () => { me.view = !me.view; put('view', me.view); client?.setView(me.view); remode(); again(); }),
    b(`Steering help: ${me.assist ? 'on' : 'off'}`, me.assist, () => { me.assist = !me.assist; put('assist', me.assist); if (client) client.input.assist = me.assist; again(); }),
    me.view ? b(`Sound: ${me.sound ? 'on' : 'off'}`, me.sound, () => { me.sound = !me.sound; put('sound', me.sound); if (snd) snd.muted = !me.sound; startSound(); again(); }) : null,
    handheld ? b('Flip the picture', null, () => { me.flip = !me.flip; layout(); }) : null,
    h('button', { class: 'go on wide', onclick: () => { p.remove(); if (!deck && lobby?.phase === 'lobby') { lobbyScreen.key = ''; lobbyScreen(); } } }, 'Back to it')));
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
let steerFrom = 0, thumbSteer = 0;
const zoneEl = { spur: '.pad.spur', kick: '.pad.kick', item: '.pad.item', brake: '.brake' };
function setZone(z, on) {
  if (!client || !deck) return; const i = client.input;
  if (z === 'spur') i.drift = on; else if (z === 'kick') i.kick = on; else if (z === 'brake') i.brake = on; else if (z === 'item') { i.held = on; if (on) client.press(); }
  if (zoneEl[z]) deck.el.querySelector(zoneEl[z])?.classList.toggle('down', on);
  if (on && z !== 'steer') buzz(z === 'item' && !hud.item ? 6 : z === 'kick' ? ((hud.kick ?? 3) >= 1 ? 35 : 8) : 22);
  if (z === 'steer' && !on) { thumbSteer = 0; nub(); }
}
function releaseAll() { for (const z of holds.values()) setZone(z, false); holds.clear(); for (const z of keysDown) setZone(z, false); keysDown.clear(); if (client) { client.input.drift = client.input.kick = client.input.brake = client.input.held = false; client.input.steer = 0; } deck?.el.querySelectorAll('.down').forEach((e) => e.classList.remove('down')); }
const along = (e) => ({ 0: e.clientX, 90: e.clientY, 180: -e.clientX, 270: -e.clientY })[deck.turn];
const nub = () => { const n = deck?.el.querySelector('.nub'); if (n) n.style.transform = `translateX(${thumbSteer * (n.parentElement.clientWidth - n.offsetWidth) / 2}px)`; };
function down(e) {
  if (needTap) { needTap = false; useTilt(tilt.start()).then(remode); }
  const z = e.target.closest?.('[data-z]')?.dataset.z; if (!z || z === 'free') return; e.preventDefault();
  if (z === 'gear') return controls(deck.el); if ([...holds.values()].includes(z)) return;
  try { deck.el.setPointerCapture(e.pointerId); } catch {} holds.set(e.pointerId, z); if (z === 'steer') steerFrom = along(e); setZone(z, true);
}
function move(e) { if (holds.get(e.pointerId) !== 'steer') return; const reach = Math.min(125, deck.w * 0.15), q = (along(e) - steerFrom) / reach; if (Math.abs(q) > 1.25) steerFrom = along(e) - Math.sign(q) * 1.25 * reach; const v = Math.max(-1, Math.min(1, q)); thumbSteer = Math.sign(v) * Math.max(0, Math.abs(v) - 0.06) / 0.94; client.input.steer = Math.sign(thumbSteer) * Math.abs(thumbSteer) ** 1.2; nub(); }
function up(e) { const z = holds.get(e.pointerId); if (!z) return; holds.delete(e.pointerId); if (z === 'steer') client.input.steer = 0; setZone(z, false); }

const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'spur', ShiftLeft: 'spur', ShiftRight: 'spur', KeyW: 'kick', ArrowUp: 'kick', KeyE: 'item', Enter: 'item', KeyX: 'item', ArrowDown: 'brake', KeyS: 'brake' }, keysDown = new Set();
addEventListener('keydown', (e) => { const z = KEYS[e.code]; if (e.code === 'Escape' && deck) { const p = deck.el.querySelector('.panel.ctl'); if (p) p.remove(); else controls(deck.el); return; } if (!z || !deck || deck.finish || e.repeat || e.target.closest?.('.panel')) return z && deck && !deck.finish && !e.target.closest?.('.panel') ? e.preventDefault() : undefined; e.preventDefault(); if (keysDown.has(z)) return; keysDown.add(z); if (z !== 'left' && z !== 'right') setZone(z, true); });
addEventListener('keyup', (e) => { const z = KEYS[e.code]; if (z && keysDown.delete(z) && z !== 'left' && z !== 'right') setZone(z, false); });
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); else if (client) wake(); });
for (const ev of ['blur', 'pagehide']) addEventListener(ev, releaseAll);
for (const ev of ['gesturestart', 'contextmenu', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(ev, (e) => { if (!e.target.closest?.('input')) e.preventDefault(); });
document.addEventListener('touchmove', (e) => { if (deck && !e.target.closest?.('input')) e.preventDefault(); }, { passive: false });
for (const ev of ['resize', 'orientationchange']) addEventListener(ev, () => { layout(); setTimeout(layout, 250); });
screen.orientation?.addEventListener?.('change', layout);

function openDeck() {
  closeDeck(); screen_ = 'race'; const thumb = me.mode === 'thumb';
  const pad = (z, a, title, sub) => h('div', { class: `pad ${z}`, 'data-z': z, role: 'button', 'aria-label': title }, h('div', { class: 'face' }), z === 'spur' ? h('div', { class: 'heat' }) : null, h('div', { class: 'art' }, art(a), h('b', {}, title), h('small', {}, sub), z === 'item' ? h('div', { class: 'count' }) : null));
  const el = h('div', { id: 'deck', class: `${me.mode}${me.view ? ' view' : ''}`, 'data-level': 0 }, me.view ? h('canvas', { class: 'world' }) : null,
    thumb ? h('div', { class: 'steerzone', 'data-z': 'steer' }, h('div', { class: 'rail' }, h('div', { class: 'nub', svg: icon('thumb') }))) : null,
    pad('spur', 'hop', 'Jump', 'Hold to slide'), pad('kick', 'spur', 'Kick', ''), pad('item', 'crate', '', ''), me.view ? h('canvas', { class: 'map', width: 200, height: 200 }) : null,
    h('div', { class: 'mid' }, placeEl(1), h('div', { class: 'lap' }), h('div', { class: 'level' }, h('u', {}))),
    h('div', { class: 'small brake', 'data-z': 'brake', role: 'button' }, 'Brake'), h('div', { class: 'small gear', 'data-z': 'gear', role: 'button', 'aria-label': 'Menu', svg: icon('menu') }),
    h('div', { class: 'bars', 'data-q': 3 }, art('wifi'), 'Weak signal'), h('div', { class: 'coach', role: 'status' }), h('div', { class: 'shout', role: 'status' }, h('b', {}), h('small', {})));
  el.querySelector('.kick small').append(h('u', {}), h('u', {}), h('u', {}));
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, up);
  app.replaceChildren(el); deck = { el, lastPlace: 0 }; layout(); drawHud(); if (me.view) openView();
}
// The picture is always drawn for a phone held sideways. If it's still upright as the race loads, say so, the right way up.
function turnHint() { document.querySelector('.turn')?.remove(); if (!handheld || innerWidth >= innerHeight) return; const t = h('div', { class: 'turn', role: 'status' }, art('turn'), 'Turn your phone sideways'); app.append(t); const off = () => { t.remove(); removeEventListener('resize', off); }; addEventListener('resize', off); setTimeout(off, 5000); }
function closeDeck() { if (!deck) return; releaseAll(); deck.stage?.dispose?.(); snd?.music?.(null); deck = null; }
function remode() { if (deck && race && screen_ === 'race') openDeck(); else if (screen_ === 'lobby') { /* redrawn when the panel closes */ } }

function shout(text, sub, dur = 0.9) { const s = deck?.el.querySelector('.shout'); if (!s) return; s.firstChild.textContent = text; s.classList.toggle('long', text.length > 11); s.onanimationend = () => s.classList.remove('show'); s.lastChild.textContent = sub || ''; s.style.setProperty('--dur', `${dur}s`); s.classList.remove('show'); void s.offsetWidth; s.classList.add('show'); }

function onRace(m) { race = m; hud = {}; paint(m.riders?.[m.you]?.look ?? me.look); wake(); choosing = false; coach.reset(); openDeck(); turnHint(); }
function onHud(m) { const was = hud; hud = m; if (!deck || deck.finish) return;
  if (m.phase === 'count') { const n = Math.ceil(m.count); if (n !== deck.n && n <= 3 && n > 0) { deck.n = n; shout(String(n), n > 1 ? 'Hold Jump when you see 1' : 'Hold Jump now', 1); buzz(30); } } else if (was.phase === 'count' && m.phase === 'race') { shout('Ride!', null, 0.8); buzz(90); }
  if (m.fin && !was.fin) { releaseAll(); deck.el.classList.add('done'); shout(`${m.place}${suffix(m.place)}`, 'Across the line. Waiting for the rest', 60); }
  deck.el.classList.toggle('counting', m.phase === 'count' && m.count <= 3); drawHud(was); }
// First-race coaching: one plain instruction at a time, the control it means is ringed, gone once you've done it.
const WORDS = { thumb: { steer: 'Slide your left thumb to steer', item: 'Tap here to use it', kick: 'Tap Kick to go faster', jump: 'Tap Jump now', slide: 'In a bend, steer and hold Jump' }, tilt: { steer: 'Tip the phone to steer' }, keys: { steer: 'Hold A or D to steer', item: 'Press E to use it', kick: 'Press W to go faster', jump: 'Tap Space to jump', slide: 'In a bend, steer and hold Space' } };
const coach = new Coach({ known: get('learned', {}), save: (k) => put('learned', k), words: (id, s) => { const w = WORDS[me.mode][id] || WORDS.thumb[id]; return id === 'item' ? `${ITEMS[s.item].name}. ${w.replace('here', 'the item button')}` : id === 'slide' && s.level > 0 ? 'Now let go for a burst' : id === 'slide' && s.drift ? 'Keep holding round the bend' : id === 'jump' ? `${s.cue === 'log' ? 'Log' : 'Barrels'} ahead. ${w}` : w; } });
function teach(dt) {
  const c = deck?.el.querySelector('.coach'); if (!c || deck.finish) return;
  const t = coach.update(dt, { racing: hud.phase === 'race' && !hud.fin && !deck.el.querySelector('.panel'), steer: client.input.steer, item: hud.trail ? 0 : hud.item, cue: hud.cue, drift: hud.slide, level: hud.level }), id = t && t !== 'Good' ? coach.id : '';
  if (deck.teach !== id) { deck.teach = id; deck.el.dataset.teach = id; if (id) buzz(12); } if (deck.tip !== t) { deck.tip = t; if (t) c.textContent = t; c.classList.toggle('on', !!t); c.classList.toggle('good', t === 'Good'); }
}
const learn = (k) => coach.did(k);
let rollI = 0;
function drawHud(was = {}) {
  if (!deck) return; const $ = (s) => deck.el.querySelector(s), it = ITEMS[hud.item || 0], item = $('.pad.item');
  if (hud.place && hud.place !== deck.lastPlace) { const p = placeEl(hud.place); if (deck.lastPlace > hud.place) p.classList.add('up'); $('.place').replaceWith(p); deck.lastPlace = hud.place; }
  $('.place').style.visibility = hud.place ? '' : 'hidden'; $('.lap').textContent = hud.lap ? (hud.lap === hud.laps ? 'Last lap' : `Lap ${hud.lap} of ${hud.laps}`) : 'Get set';
  deck.el.dataset.level = hud.slide ? hud.level || 0 : 0; const jt = hud.slide ? (hud.level > 2 ? 'Let go' : 'Sliding') : 'Jump'; if (jt !== deck.jt) { deck.jt = jt; $('.pad.spur b').textContent = jt; $('.pad.spur i').innerHTML = icon(hud.slide ? 'slide' : 'hop'); $('.pad.spur small').style.visibility = hud.slide ? 'hidden' : ''; }
  { const n = Math.floor(hud.kick ?? 3), k = $('.pad.kick'); if (k && n !== deck.kicks) { deck.kicks = n; k.classList.toggle('empty', !n); k.querySelectorAll('small u').forEach((u, i) => u.classList.toggle('on', i < n)); } }
  const key = `${hud.item}|${hud.itemN}|${!!hud.rolling}|${hud.trail}`; if (key === deck.itemKey) return; deck.itemKey = key;
  item.classList.toggle('empty', !it && !hud.rolling); item.classList.toggle('rolling', !!hud.rolling);
  const face = it || (hud.rolling ? ITEMS[1 + (rollI = (rollI + 3) % (ITEMS.length - 1))] : null); $('.pad.item i').innerHTML = icon(face?.id || 'crate'); $('.pad.item b').textContent = hud.rolling ? 'Wait for it' : it ? it.name : 'No item'; $('.pad.item small').textContent = hud.trail ? 'Guarding your back. Let go to throw' : hud.rolling ? '' : it ? useOf(hud.item) : 'Ride through a crate';
  $('.count').textContent = it && hud.itemN > 1 ? `×${hud.itemN}` : ''; item.setAttribute('aria-label', it ? `Use ${it.name}` : 'No item');
  if (it && it !== ITEMS[was.item || 0]) { item.classList.remove('got'); void item.offsetWidth; item.classList.add('got'); buzz([25, 40, 45]); }
}
const HITS = { snake: 'Snakebit!', tumble: 'Tripped!', shoe: 'Horseshoe!', boom: 'Blown up!', devil: 'Dust devil!', ram: 'Trampled!', train: 'Hit by the train!', cow: 'Holy cow!', cart: 'Mine cart!', six: 'Shot!', shot: 'Shot!', shotgun: 'Blasted!', horde: 'Stampede!', buffalo: 'Trampled!', rock: 'Boulder!' };
const jolt = () => { deck.el.classList.remove('hit'); void deck.el.offsetWidth; deck.el.classList.add('hit'); };
function onFx(e) {
  if (!deck || deck.finish) return; const mine = e.i === race?.you, who = (i) => race?.riders?.[i]?.name || '', t = e.type; if (deck.sound && !deck.stage) snd?.event(e, 1);
  if (!mine) { if (t === 'unhorsed' && e.by === race?.you) { shout('Clean off!', `You got ${who(e.i)}`, 1.4); buzz([30, 30, 30, 30, 80]); } else if (t === 'hit' && e.by === race?.you) { shout(`Got ${who(e.i)}!`, null, 0.8); buzz([20, 30, 50]); } else if (t === 'shot' && e.to === race?.you) buzz(60); return; }
  if (t === 'boost' && e.k === 'slide') learn('slide'); if (t === 'use') learn('item'); if (t === 'kick') learn('kick'); if (t === 'clear') learn('jump');
  if (t === 'unhorsed') { deck.off = performance.now(); shout('Knocked clean off!', e.by >= 0 && who(e.by) ? `by ${who(e.by)}` : '', 1.5); jolt(); buzz([140, 50, 90, 50, 200]); }
  else if (t === 'hit') { if (performance.now() - (deck.off || 0) > 600) shout(HITS[e.k] || 'Oof!', null, 1); jolt(); buzz([110, 40, 160]); }
  else if (t === 'boost') buzz(e.k === 'pad' ? 45 : [25, 20, 90]); else if (t === 'charge') buzz(15 + e.lv * 15); else if (t === 'stumble') { shout(e.by >= 0 ? 'Winged!' : 'Tripped!', null, 0.7); buzz(100); } else if (t === 'clear') { shout('Cleared it!', null, 0.6); buzz([15, 25, 40]); } else if (t === 'barrel') { shout('Jump them!', null, 0.7); buzz(70); } else if (t === 'apex') { shout('Tight line!', null, 0.6); buzz([15, 20, 40]); } else if (t === 'kick') buzz([45, 20, 70]);
  else if (t === 'shot') buzz([50, 20, 25]); else if (t === 'splash') buzz([12, 18, 12, 18, 12]); else if (t === 'secret') { shout('You found a secret!', null, 1.5); buzz([30, 40, 30, 40, 120]); } else if (t === 'land') buzz(35);
  else if (t === 'block') { shout('Blocked it!', null, 0.8); buzz(60); } else if (t === 'nope') { shout('Nobody close', null, 0.6); buzz(12); } else if (t === 'buck') { shout('Too early!', null, 1); buzz([80, 40, 80]); } else if (t === 'lap' && e.last) { shout('Last lap!', null, 1.2); buzz([60, 40, 60, 40, 60]); }
}

// ---------- The race drawn on this device ----------
let snd = null, StageClass = null; const songOf = () => (race?.song && race.song !== 'own' ? race.song : race?.track);
async function startSound() { if (!me.sound || snd) return; try { const { Sound } = await import('../audio/sound.js'); snd = new Sound(); snd.unlock?.(); snd.muted = false; if (deck?.stage) snd.music('race', songOf()); } catch (e) { console.warn('No sound', e.message); } }
async function openView() {
  const mine = deck; startSound();
  try { StageClass ||= (await import('../render/stage.js')).Stage; if (mine !== deck) return; const st = new StageClass(mine.el.querySelector('canvas.world'), { quality: handheld ? 'low' : 'high' }); await st.load(trackName(race.track), race.riders); if (mine !== deck) return st.dispose?.(); st.setViews([{ racer: race.you, x: 0, y: 0, w: 1, h: 1 }]); st.resize(); mine.stage = st; mine.sound = true; snd?.music?.('race', songOf()); drawMapBase(mine); }
  catch (e) { console.error(e); if (mine !== deck) return; me.view = false; client.setView(false); openDeck(); shout('3D won’t run here', 'Watch the big screen', 2); }
}
function drawMapBase(d) {
  const T = client.world?.track; if (!T) return; const { map, paths, w, h: hh } = mapOf(T, 200, 14), ox = (200 - w) / 2, oz = (200 - hh) / 2; d.map = (x, z) => { const q = map(x, z); return [q[0] + ox, q[1] + oz]; };
  const c = document.createElement('canvas'); c.width = c.height = 200; const g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round';
  const line = (p, w, col, dash = []) => { g.beginPath(); for (let i = 0; i < p.N; i += 2) g.lineTo(...d.map(p.x[i], p.z[i])); if (p === T) g.closePath(); g.lineWidth = w; g.strokeStyle = col; g.setLineDash(dash); g.stroke(); };
  const side = paths.slice(1); for (const p of side) if (p.type !== 'secret') line(p, 11, 'rgba(12,8,5,.8)'); line(T, 15, 'rgba(12,8,5,.8)'); for (const p of side) p.type === 'secret' ? line(p, 3, 'rgba(233,220,192,.7)', [0.1, 6]) : line(p, 5, '#c79a5c', p.type === 'shortcut' ? [5, 8] : []); line(T, 7, '#e9dcc0'); d.mapBase = c;
}
function drawMap(d, poses) {
  if (!d.mapBase) return drawMapBase(d); const g = (d.mg ||= d.el.querySelector('.map').getContext('2d')); g.clearRect(0, 0, 200, 200); g.drawImage(d.mapBase, 0, 0);
  const dot = (i) => { const [x, y] = d.map(poses[i].x, poses[i].z), you = i === race.you; g.beginPath(); g.arc(x, y, you ? 11 : 7, 0, 7); g.fillStyle = you ? '#f0a02c' : tint(race.riders[i].look); g.fill(); g.lineWidth = you ? 5 : 3; g.strokeStyle = you ? '#fff6e2' : '#120d09'; g.stroke(); };
  poses.forEach((_, i) => { if (i !== race.you) dot(i); }); dot(race.you);
}

// ---------- Results ----------
let last = null;
const againBtn = () => (lobby?.you?.boss !== false ? h('button', { class: 'go', onclick: (e) => { buzz(20); e.currentTarget.disabled = true; client.send({ k: 'again' }); } }, last?.tour && !last.tour.over ? 'Next trail' : last?.tour ? 'New tour' : 'Ride again') : h('button', { class: `go${lobby.you.ready ? ' on' : ''}`, onclick: () => client.send({ k: 'ready', v: !lobby.you.ready }) }, lobby.you.ready ? 'Waiting for the start' : 'Ready for another'));
const drawAgain = () => { const b = deck?.el.querySelector('.finish .go'); if (b) b.replaceWith(againBtn()); };
function onResults(m) {
  last = m; const mine = m.rows.find((r) => r.you); openResults(); race = null; if (lobby?.you?.ready && !lobby.you.boss) { lobby.you.ready = false; client.send({ k: 'ready', v: false }); }
  deck.el.append(h('div', { class: 'finish' }, h('div', { class: 'me' }, mine ? placeEl(mine.place) : h('h1', {}, 'Race over'), m.tour ? h('p', {}, m.tour.over ? 'Tour finished' : `Trail ${m.tour.n} of ${m.tour.of}`) : null, againBtn(), lobby?.you?.boss ? h('button', { class: 'alt', onclick: () => client.send({ k: 'lobby' }) }, 'Back to the lobby') : null), posse(m.rows, (r) => [h('span', { class: 't' }, clock(r.time)), h('span', { class: 'n' }, r.total != null ? `${r.total} pts` : '')])));
  if (mine?.place === 1) buzz([60, 40, 60, 40, 160]);
}
function openResults() { closeDeck(); screen_ = 'results'; const el = h('div', { id: 'deck' }); app.replaceChildren(el); deck = { el, finish: true }; layout(); }

// ---------- Every frame ----------
tilt.onsample = () => { if (me.mode === 'tilt' && deck && !deck.finish && client && !deck.el.querySelector('.panel')) client.input.steer = tilt.steer(rot); };
let prev = performance.now(), slow = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
  if (tilt.live && handheld) layout();
  const bar = screen_ === 'lobby' && app.querySelector('.try u'); if (bar) bar.style.transform = `translateX(${tilt.steer(rot ?? 90) * (bar.parentElement.clientWidth - 52) / 2}px)`;
  if (!deck || deck.finish || !client) return;
  if (me.mode === 'keys') { const want = (keysDown.has('right') ? 1 : 0) - (keysDown.has('left') ? 1 : 0), i = client.input; i.steer += Math.max(-dt * 9, Math.min(dt * 9, want - i.steer)); }
  const lv = me.mode === 'tilt' && (deck.lv ||= deck.el.querySelector('.level u')); if (lv) lv.style.transform = `rotate(${Math.max(-50, Math.min(50, tilt.angle(rot)))}deg)`;
  if ((slow += dt) > 0.2) { teach(slow); slow = 0; const q = client.rtt < 45 ? 3 : client.rtt < 110 ? 2 : 1; deck.el.querySelector('.bars').dataset.q = Number.isFinite(client.rtt) ? q : 3; if (hud.rolling) { deck.itemKey = null; drawHud(hud); } }
  if (deck.stage && client.world) {
    const { poses, events } = client.frame(dt), w = client.world; deck.stage.update(w, poses, dt, events); deck.stage.render(); if ((deck.odd = !deck.odd)) drawMap(deck, poses);
    { const q = w.racers[race.you], on = q?.path || 0; if (on !== (deck.path || 0)) { deck.path = on; const b = w.track.paths?.[on]; if (on && b) shout(b.type === 'secret' ? 'A hidden trail!' : b.name || 'Side trail', b.type === 'shortcut' ? 'Shortcut' : '', 1.3); } }
    if (snd && me.sound) { const m = w.racers[race.you]; for (const e of events) { const d = e.x == null || e.i === race.you ? 0 : Math.hypot(e.x - m.x, e.z - m.z), g = 1 / (1 + (d / 18) ** 2); if (g > 0.03) snd.event(e, g); }
      snd.frame({ riders: w.racers.map((r) => ({ speed: r.speed, gain: 1 / (1 + (Math.hypot(r.x - m.x, r.z - m.z) / 10) ** 2), surf: (w.track.paths?.[r.path || 0] || w.track).surf?.[Math.floor(r.idx)], surface: ((P) => (P.kind[Math.floor(r.idx)] === 3 ? 'wood' : Math.abs(r.d) > P.hw[Math.floor(r.idx)] ? 'scrub' : 'dirt'))(w.track.paths?.[r.path || 0] || w.track), drift: r.drift, level: hud.level || 0, boost: r.boostT > 0, star: r.starT > 0, train: r.trainT > 0, air: r.air > 0 })), hazards: [] }); }
  }
}
requestAnimationFrame(frame);
addEventListener('message', (e) => { if (e.origin === location.origin && typeof e.data?.tilt === 'number') { const a = e.data.tilt * Math.PI / 180, r = (rot ?? screenAngle()) * Math.PI / 180, x = -Math.sin(a), y = Math.cos(a); tilt.up = [x * Math.cos(r) + y * Math.sin(r), -x * Math.sin(r) + y * Math.cos(r), 0]; tilt.live = true; tilt.onsample(); } }); // the test lab's tilt slider

// ---------- Start ----------
paint(me.look);
let live = null; try { live = sessionStorage.getItem(`${KEY}.live`); } catch {}
if (Q.has('auto') || (me.code && live === me.code)) { join(); if (me.mode === 'tilt' && handheld && !Q.has('phone')) { if (!tiltPossible()) me.mode = 'thumb'; else tilt.start().then((r) => { if (r !== 'ok') needTap = true; }); } }
else if (me.code && HASH.has('n')) toSteering(); else if (me.code) riderScreen(); else codeScreen();
