// The character creator, for phones and for the laptop's solo screen. Plain page elements, no three.js: whoever opens it says how the rider is drawn.
//   const c = openCreator(box, { look, name, id, onChange(look), onDone({ look, name, id }), onClose(), show(box, look, shot), buzz(ms) })
// box = an empty positioned element it fills (needs /css/creator.css). name and id = the saved rider being changed, if it is one. show = put this look's picture (or live model) in `box`; called again on every change,
// and it must be quick to return. shot = the part of the rider being worked on ('head', 'back'... see builds.js), or null for all of them. unsaved = this was half built already, so leaving asks first even if nothing more is changed. onDone's id and name are null when it wasn't saved. Gives back { look, name, id, close() }: close() takes it off the page without calling anything.
//   openSaved(box, { rider, onDone(id), buzz }) is the small panel to rename, copy or delete a saved rider. id = the saved rider to show next, or null after a delete.
// Three screens: the hub (Rider, Animal, Weapon), one screen per step, and naming it. Steps and pieces come from the parts lists, so a new part shows up here by itself.
import { GROUPS, decode, encode, withPick, randomLook, riderOf, armOf, isCustom, baseOf, presets } from './builds.js';
import { RIDERS } from './riders.js'; import { COLUMNS, PALETTE } from './parts/palette.js'; import { textOn } from './portraits.js';

// onDone also gets ride: true when the button they pressed says "ride".
const DOORS = [{ id: 'rider', name: 'Rider', groups: ['rider', 'gear'], order: ['Face', 'Hat', 'Coat', 'Cloak', 'Bags and gear', 'Colours'] }, { id: 'mount', name: 'Animal', groups: ['mount'], order: ['Animal', 'Head', 'Horns', 'Mane and tail', 'Coat', 'Paint'] }, { id: 'weapon', name: 'Weapon', groups: ['weapon'], order: ['Weapon', 'Finish', 'Charm'] }];
const rank = (d, s) => { const i = d.order.indexOf(s); return i < 0 ? 99 : i; };
// Every screen in order: { door, name, no, of, pieces }. A piece = { id, name, pick: its part or null, colours: the parts that colour it }.
const STEPS = DOORS.flatMap((d) => {
  const parts = GROUPS.filter((g) => d.groups.includes(g.id)).flatMap((g) => g.parts), names = [...new Set(parts.map((p) => p.step))].sort((a, b) => rank(d, a) - rank(d, b));
  return names.map((name, i) => { const mine = parts.filter((p) => p.step === name), pieces = mine.filter((p) => p.kind === 'pick' || !mine.some((q) => q.id === p.of && q !== p)).map((p) => ({ id: p.id, name: p.name, pick: p.kind === 'pick' ? p : null, colours: p.kind === 'pick' ? mine.filter((q) => q.of === p.id) : [p] })); return { door: d, name, no: i + 1, of: names.length, pieces, parts: mine }; });
});
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); } for (const c of kids.flat()) if (c != null && c !== false) e.append(c); return e; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1), btn = (cls, label, onclick, more = {}) => h('button', { type: 'button', class: cls, onclick, ...more }, label);
const arrow = (way) => h('i', { class: `cr-arrow ${way}`, 'aria-hidden': 'true' });
// Little pictures of the options may not have been made yet. One is tried first, so a part without any costs one missed file, not sixty.
const tried = new Map(), little = (part, opt) => `/assets/parts/${part.id}/${opt.id}.webp`;
const hasPics = (part) => { if (!tried.has(part.id)) tried.set(part.id, new Promise((ok) => { const im = new Image(); im.onload = () => ok(true); im.onerror = () => ok(false); im.src = little(part, part.options[1] || part.options[0]); })); return tried.get(part.id); };
// A list that scrolls inside itself says so: it fades out on the side where there is more.
function scroller(el) { const see = () => { const x = el.scrollWidth - el.clientWidth, y = el.scrollHeight - el.clientHeight; el.dataset.more = [x > 4 && el.scrollLeft > 4 && 'l', x > 4 && el.scrollLeft < x - 4 && 'r', y > 4 && el.scrollTop > 4 && 'u', y > 4 && el.scrollTop < y - 4 && 'd'].filter(Boolean).join(' '); }; el.addEventListener('scroll', see, { passive: true }); new ResizeObserver(see).observe(el); requestAnimationFrame(see); el.see = see; return el; }
// Brings something into view inside its own list only. scrollIntoView would move the whole page as well.
const centre = (list, el) => { if (!el) return; const a = list.getBoundingClientRect(), b = el.getBoundingClientRect(); list.scrollLeft += b.left - a.left - (a.width - b.width) / 2; list.scrollTop += b.top - a.top - (a.height - b.height) / 2; };
export { scroller, centre };

export function openCreator(box, { look = 0, name = '', id = null, unsaved = false, onChange, onDone, onClose, show, buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} } }) {
  const first = unsaved ? null : look, past = []; let at = 'hub', step = null, piece = null, tint = null, from = 'hub', shown = null; // tint = the colour part on show, or null for the shapes
  const root = h('div', { class: 'cr', role: 'dialog', 'aria-label': 'Build a rider' }), head = h('div', { class: 'cr-head' }), tools = h('div', { class: 'cr-tools' }), done = h('div', { class: 'cr-done' }), view = h('div', { class: 'cr-show' }), nav = h('div', { class: 'cr-nav' }), work = h('div', { class: 'cr-work' });
  root.append(h('div', { class: 'cr-in' }, head, tools, done, view, nav, work)); box.replaceChildren(root);
  root.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); up(); } }); // the page behind has keys of its own

  const n = (part) => decode(look).picks[part.id] || 0, api = { get look() { return look; }, get name() { return name; }, get id() { return id; }, close() { root.remove(); } };
  const draw = () => { const shot = at === 'step' ? (tint || piece?.pick)?.shot : null, now = `${look} ${shot}`; if (shown === now) return; shown = now; root.style.setProperty('--rc', riderOf(look).color); root.style.setProperty('--on', textOn(look)); show?.(view, look, shot || null); };
  // Every change goes through here. keep = this is still the same drag, so one Undo takes all of it back.
  function set(to, { keep } = {}) { if (to === look) return; if (!keep) past.push(look); if (past.length > 60) past.shift(); look = to; buzz(8); draw(); onChange?.(look); marks(); }
  let marks = () => {};

  // ---------- the frame every screen shares ----------
  function frame(where, { title, sub, back, backLabel, end }) {
    at = where; root.dataset.at = where; const t = h('h1', { tabindex: -1 }, title);
    head.replaceChildren(h('button', { type: 'button', class: 'cr-back', 'aria-label': backLabel, onclick: back }, arrow('left')), h('div', {}, t, sub ? h('small', {}, sub) : null)); done.replaceChildren(...[end].filter(Boolean)); tools.replaceChildren(); nav.replaceChildren(); work.replaceChildren(); marks = () => {}; t.focus({ preventScroll: true });
  }
  const finish = () => btn('cr-main', 'Done', () => { buzz(12); if (id ? look === first : !isCustom(look)) return onDone?.({ look, name: id ? name : null, id }); naming(); });
  const up = () => (at === 'step' ? hub() : at === 'save' ? (from === 'step' ? open(step) : hub()) : leave());
  function leave() {
    if (look === first) return onClose?.();
    const ask = panel(root, `Leave without saving?`, 'What you changed will be lost.', [btn('cr-main', 'Keep building', () => ask.remove()), btn('cr-quiet', 'Leave', () => onClose?.())]);
  }

  // ---------- the hub ----------
  function hub() {
    frame('hub', { title: id ? name : 'Your rider', sub: id ? 'Change what you like' : 'Change what you like', back: leave, backLabel: 'Close', end: finish() }); step = null; draw();
    const undo = btn('cr-tool', 'Undo', back1), clear = btn('cr-tool', 'Start over', () => set(baseOf(look))), base = h('span', {}); tools.append(undo, clear, btn('cr-tool', 'Surprise me', () => set(randomLook())));
    const turn = (d) => () => { const { base: b, picks } = decode(look); set(encode({ base: (b + d + RIDERS.length) % RIDERS.length, picks })); };
    nav.append(h('button', { type: 'button', class: 'cr-turn', 'aria-label': 'Start from the rider before', onclick: turn(-1) }, arrow('left')), base, h('button', { type: 'button', class: 'cr-turn', 'aria-label': 'Start from the next rider', onclick: turn(1) }, arrow('right')));
    const doors = DOORS.filter((d) => STEPS.some((s) => s.door === d)).map((d) => { const what = h('span', {}); return { d, what, el: h('button', { type: 'button', class: 'cr-door', onclick: () => { buzz(8); open(STEPS.find((s) => s.door === d)); } }, h('b', {}, d.name), what, arrow('right')) }; });
    work.append(h('div', { class: 'cr-doors' }, doors.map((x) => x.el)));
    marks = () => { undo.disabled = !past.length; clear.disabled = !isCustom(look); base.replaceChildren(h('small', {}, 'Starts from'), RIDERS[baseOf(look)].name); for (const { d, what } of doors) what.textContent = said(d); }; marks();
  }
  // What's behind a door, in a few words.
  function said(d) {
    if (d.id === 'weapon') return armOf(look).name; const got = STEPS.filter((s) => s.door === d).flatMap((s) => s.pieces).filter((p) => p.pick && n(p.pick)).map((p) => p.pick.options[n(p.pick)].name), count = STEPS.filter((s) => s.door === d).flatMap((s) => s.parts).filter((p) => n(p)).length;
    if (d.id === 'mount') { const kind = cap(riderOf(look).mount), rest = count - (got.includes(kind) ? 1 : 0); return rest > 0 ? `${kind}, ${rest} ${rest === 1 ? 'change' : 'changes'}` : kind; }
    return got.length ? got.join(', ') : count ? `${count} ${count === 1 ? 'colour' : 'colours'} changed` : `As ${RIDERS[baseOf(look)].name}`;
  }
  const back1 = () => { if (!past.length) return; look = past.pop(); buzz(8); draw(); onChange?.(look); marks(); };

  // ---------- one step ----------
  function open(s) {
    step = s; const i = STEPS.indexOf(s), next = STEPS[i + 1], prev = i && STEPS[i - 1].door === s.door ? STEPS[i - 1] : null; piece = s.pieces[0]; tint = piece.pick ? null : piece.colours[0];
    frame('step', { title: s.name, sub: s.of > 1 ? `${s.no} of ${s.of}` : s.door.name === s.name ? null : s.door.name, back: hub, backLabel: 'All parts', end: finish() });
    const undo = btn('cr-tool', 'Undo', back1), clear = btn('cr-tool', 'Reset', () => { let to = look; for (const p of [piece.pick, ...piece.colours]) if (p) to = withPick(to, p.id, 0); set(to); });
    tools.append(undo, clear, btn('cr-tool', 'Surprise me', () => { let to = look; for (const p of s.parts) to = withPick(to, p.id, Math.random() < 0.75 ? Math.floor(Math.random() * p.options.length) : 0); set(to); }));
    nav.append(btn('cr-prev', 'Back', () => { buzz(8); prev ? open(prev) : hub(); }), h('button', { type: 'button', class: 'cr-next', onclick: () => { buzz(8); if (next) return open(next); done.firstChild.click(); } }, h('span', {}, next ? 'Next' : 'Finish'), next ? h('small', {}, next.door === s.door ? next.name : next.door.name) : null));
    const chips = scroller(h('div', { class: 'cr-chips', role: 'group', 'aria-label': 'Pieces' })), own = btn('cr-own', 'Original', () => set(withPick(look, tint.id, 0))), row = h('div', { class: 'cr-row' }, chips, own), area = h('div', { class: 'cr-area' }); work.append(row, area);
    let mark = () => {};
    // The pieces of this step. The one you're on has its colours right beside it.
    const chipRow = () => {
      const from = chips.scrollLeft; chips.replaceChildren(...s.pieces.flatMap((p) => { const on = p === piece; return [p.pick || !on ? btn('cr-chip', p.name, () => { buzz(6); piece = p; tint = p.pick ? null : p.colours[0]; fill(); }, { 'aria-pressed': String(on && !tint) }) : null, ...(on ? p.colours.map((c) => h('button', { type: 'button', class: 'cr-chip dye', 'aria-pressed': String(tint === c), 'data-part': c.id, onclick: () => { buzz(6); tint = c; fill(); } }, h('i', { class: 'cr-dot' }), p.pick ? short(c, p) : c.name)) : [])].filter(Boolean); }));
      chips.scrollLeft = from; const on = chips.querySelector('[aria-pressed=true]'); if (on) { const a = chips.getBoundingClientRect(), b = on.getBoundingClientRect(); if (b.left < a.left + 20 || b.right > a.right - 20) centre(chips, on); } chips.see();
    };
    const fill = () => { draw(); chipRow(); own.hidden = !tint; row.hidden = s.pieces.length === 1 && !(piece.pick && piece.colours.length) && !tint; const part = tint || piece.pick; const made = tint && isChart(tint) ? chart(tint) : tiles(part); area.replaceChildren(made.el); mark = made.mark; marks(); made.ready?.(); };
    marks = () => { undo.disabled = !past.length; clear.disabled = ![piece.pick, ...piece.colours].some((p) => p && n(p)); if (tint) own.setAttribute('aria-pressed', String(!n(tint))); for (const b of chips.querySelectorAll('.dye')) { const p = piece.colours.find((c) => c.id === b.dataset.part), c = p?.options[n(p)]?.c; b.firstChild.style.background = c || ''; b.firstChild.classList.toggle('none', !c); } mark(); };
    fill();
  }
  const short = (c, p) => { const s = c.name.toLowerCase().startsWith(p.name.toLowerCase()) ? c.name.slice(p.name.length).trim() : c.name; return cap(s || 'Colour'); };
  const isChart = (part) => part.options.length === PALETTE.length + 1 && part.options[1]?.c === PALETTE[0].c;

  function tiles(part) {
    const el = scroller(h('div', { class: 'cr-tiles', role: 'group', 'aria-label': part.name })), all = part.options.map((o, i) => h('button', { type: 'button', class: `cr-tile${o.c ? ' dyed' : ''}`, 'aria-pressed': 'false', style: o.c ? `--dye:${o.c}` : null, onclick: () => { set(withPick(look, part.id, i)); marks(); } }, h('span', {}, o.name)));
    el.append(...all); if (part.kind === 'pick' && part.options.length > 1) hasPics(part).then((yes) => { if (yes) part.options.forEach((o, i) => { const im = new Image(); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.draggable = false; im.onload = () => all[i].classList.add('seen'); im.onerror = () => im.remove(); im.src = little(part, o); all[i].prepend(im); }); });
    return { el, mark: () => { const on = n(part); all.forEach((b, i) => b.setAttribute('aria-pressed', String(i === on))); }, ready: () => centre(el, all[n(part)]) };
  }
  // The colour chart. Tap, or keep your finger down and slide: the colour under it shows above your finger, and the rider follows.
  function chart(part) {
    const cells = part.options.slice(1).map((o, i) => h('button', { type: 'button', class: 'cr-cell', style: `background:${o.c}`, 'aria-label': o.name, 'aria-pressed': 'false', onclick: (e) => { if (e.detail === 0) set(withPick(look, part.id, i + 1)); } })), glass = h('div', { class: 'cr-glass', hidden: true }), grid = h('div', { class: 'cr-chart', style: `--cols:${COLUMNS}`, role: 'group', 'aria-label': part.name }, cells, glass); let down = null;
    const rows = Math.ceil(cells.length / COLUMNS), cellAt = (e) => { const r = grid.getBoundingClientRect(), c = Math.floor((e.clientX - r.left) / r.width * COLUMNS), y = Math.floor((e.clientY - r.top) / r.height * rows); return Math.max(0, Math.min(rows - 1, y)) * COLUMNS + Math.max(0, Math.min(COLUMNS - 1, c)); };
    const go = (e) => { const i = cellAt(e), o = part.options[i + 1]; if (!o) return; const c = cells[i]; glass.hidden = false; glass.style.background = o.c; glass.style.left = `${c.offsetLeft + c.offsetWidth / 2}px`; glass.style.top = `${c.offsetTop}px`; const to = withPick(look, part.id, i + 1); set(to, { keep: true }); };
    grid.addEventListener('pointerdown', (e) => { if (down !== null || e.button) return; down = e.pointerId; past.push(look); grid.setPointerCapture(down); go(e); }); // the whole slide is one Undo
    grid.addEventListener('pointermove', (e) => { if (e.pointerId === down) go(e); });
    const end = (e) => { if (e.pointerId !== down) return; down = null; glass.hidden = true; if (past.at(-1) === look) past.pop(); marks(); }; grid.addEventListener('pointerup', end); grid.addEventListener('pointercancel', end);
    return { el: grid, mark: () => { const on = n(part) - 1; cells.forEach((b, i) => b.setAttribute('aria-pressed', String(i === on))); } };
  }

  // ---------- giving it a name ----------
  function naming() {
    from = at; frame('save', { title: 'Name your rider', back: up, backLabel: 'Back to building' });
    const input = h('input', { type: 'text', maxlength: 20, value: name || '', placeholder: 'My rider', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Name' }), note = h('p', { class: 'cr-note', role: 'status' }), full = presets.list().length >= 24;
    const keep = (over) => { const p = presets.save({ id: over ? id : undefined, name: input.value, look }); if (!p) { note.textContent = full ? 'You have 24 saved riders, and that’s all there’s room for. Delete one first, or ride without saving.' : 'This browser won’t save riders. You can still ride this one.'; return buzz(30); } buzz(20); onDone?.({ look: p.look, name: p.name, id: p.id, ride: true }); };
    const main = btn('cr-main', 'Save and ride', () => keep(!!id)), again = btn('cr-second', 'Save as a new rider', () => keep(false)), skip = btn('cr-quiet', 'Ride without saving', () => onDone?.({ look, name: null, id: null, ride: true }));
    if (full) { again.disabled = true; if (!id) { main.disabled = true; } note.textContent = 'You have 24 saved riders, and that’s all there’s room for. Delete one first, or ride without saving.'; }
    work.append(h('form', { class: 'cr-save', onsubmit: (e) => { e.preventDefault(); input.blur(); } }, h('div', { class: 'cr-name' }, input), main, h('div', { class: 'cr-pair' }, id ? again : null, skip), note));
  }

  draw(); hub(); return api;
}
const panel = (root, title, text, buttons, focus = 0) => { const p = h('div', { class: 'cr-ask', role: 'alertdialog', 'aria-label': title }, h('div', {}, h('h1', {}, title), text ? h('p', {}, text) : null, h('div', { class: 'cr-pair' }, buttons))); root.append(p); buttons[focus].focus({ preventScroll: true }); return p; };

export function openSaved(box, { rider, onDone, buzz = () => {} }) {
  const host = h('div', { class: 'cr-over' }); box.append(host); host.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') end(rider.id); });
  const end = (id) => { host.remove(); onDone?.(id); }, stop = () => btn('cr-quiet', 'Cancel', () => end(rider.id)), clear = () => host.replaceChildren();
  const rename = () => { clear(); const input = h('input', { type: 'text', maxlength: 20, value: rider.name, autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Name' }), ok = () => { presets.save({ ...rider, name: input.value }); buzz(12); end(rider.id); }; host.append(h('form', { class: 'cr-ask', onsubmit: (e) => { e.preventDefault(); ok(); } }, h('div', {}, h('div', { class: 'cr-name' }, input), h('div', { class: 'cr-pair' }, btn('cr-main', 'Rename', ok), stop())))); input.focus(); input.select(); };
  const copy = () => { const p = presets.save({ name: `${rider.name.slice(0, 15)} copy`, look: rider.look }); if (p) { buzz(12); return end(p.id); } clear(); panel(host, 'No room for a copy', 'You have 24 saved riders. Delete one first.', [btn('cr-main', 'OK', () => end(rider.id))]); };
  const drop = () => { clear(); panel(host, `Delete ${rider.name}?`, 'You can’t get it back.', [btn('cr-main', 'Delete', () => { presets.remove(rider.id); buzz(20); end(null); }), btn('cr-quiet', 'Keep it', () => end(rider.id))], 1); };
  panel(host, rider.name, null, [btn('cr-second', 'Rename', rename), btn('cr-second', 'Copy', copy), btn('cr-second', 'Delete', drop), stop()]);
  return { close: () => host.remove() };
}
