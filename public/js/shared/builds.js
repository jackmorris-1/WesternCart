// Riders people make for themselves. A `look` is either a number, one of the 16 riders in riders.js, or a short code such as "cb-0a2-7-31-2": a stock rider with some parts changed.
// The code is all there is: it is what gets saved, sent to phones and painted from, so nothing has to be registered anywhere. None of it changes how you ride.
//   c  b      -  0a2         -  7           -  31           -  2
//      base      rider picks    gear picks      mount picks     weapon picks     one letter for each part, in the order the parts are listed. 0, or left off the end = as the base rider has it.
// So parts and options may be ADDED AT THE END of their lists, never moved or taken out: that would change riders people have saved.
//
// A part (parts/*.js) is { id, name, step, kind: 'pick' | 'colour', shot, of, options }. of = the part whose piece this colours. step = the screen it is chosen on. options[0] is always "Original" and changes nothing.
// An option is { id, name, c?: '#hex' for a swatch, ...patches }. A patch is keyed by the table it changes: rider (RIDERS row), arm (ARMS row), cast, worn, lining, extra (tables in render/).
// A patch object is laid over the row, a function gets the row so far and returns what to lay over it, and an array or string replaces the row.
import { RIDERS, ARMS } from './riders.js';
import { RIDER } from './parts/rider.js'; import { GEAR } from './parts/gear.js'; import { MOUNT } from './parts/mount.js'; import { WEAPON } from './parts/weapon.js';
export const GROUPS = [{ id: 'rider', name: 'Rider', parts: RIDER }, { id: 'gear', name: 'Bags and gear', parts: GEAR }, { id: 'mount', name: 'Animal', parts: MOUNT }, { id: 'weapon', name: 'Weapon', parts: WEAPON }];
export const PARTS = GROUPS.flatMap((g) => g.parts);
const ABC = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', CODE = /^c[0-9a-f](-[0-9a-zA-Z]{0,40}){0,4}$/;

// ---------- codes ----------
// { base, picks: { partId: option number } } -> a look. No changes left = just the stock rider's number.
export function encode({ base = 0, picks = {} }) {
  const s = GROUPS.map((g) => g.parts.map((p) => ABC[picks[p.id] | 0] || '0').join('').replace(/0+$/, '')); while (s.length && !s[s.length - 1]) s.pop();
  return s.length ? ['c' + base.toString(16), ...s].join('-') : base;
}
const read = new Map();
export function decode(look) {
  if (typeof look !== 'string') return { base: look, picks: {} }; let d = read.get(look); if (d) return { base: d.base, picks: { ...d.picks } };
  d = { base: parseInt(look[1], 16) || 0, picks: {} }; const s = look.split('-').slice(1); GROUPS.forEach((g, i) => g.parts.forEach((p, k) => { const n = ABC.indexOf(s[i]?.[k] || '0'); if (n > 0 && n < p.options.length) d.picks[p.id] = n; }));
  if (read.size > 500) read.clear(); read.set(look, d); return { base: d.base, picks: { ...d.picks } };
}
// Looks come from strangers' phones: this gives back a look that is safe to use anywhere, or null.
export const cleanLook = (v) => (Number.isInteger(v) ? (v >= 0 && v < RIDERS.length ? v : null) : typeof v === 'string' && v.length < 180 && CODE.test(v) ? encode(decode(v)) : null);
export const isCustom = (look) => typeof look === 'string', baseOf = (look) => (isCustom(look) ? decode(look).base : look);
export const withPick = (look, part, n) => { const b = decode(look); b.picks[part] = n; return encode(b); };
// Made up at random, but dressed: three colours that sit well together, a pale or dark one and a metal, used over and over. parts = only change these, on top of `from`.
export function randomLook(rnd = Math.random, { from = null, parts = PARTS } = {}) {
  const any = (n) => Math.floor(rnd() * n), hue = any(11), other = (hue + [5, 6, 4, 7, 1, 2][any(6)]) % 11, tone = (row, col) => row * 12 + col + 1, plain = tone([0, 3, 4, 2][any(4)], 11);
  const main = tone(1 + any(2), hue), second = tone(2 + any(2), other), scheme = [main, main, second, second, tone(3 + any(2), hue), plain, plain, tone(any(2), 2)];
  const b = from === null ? { base: any(RIDERS.length), picks: {} } : decode(from); const busy = new Set(GEAR); for (const p of parts) { if (rnd() < (busy.has(p) && p.kind === 'pick' && !p.id.startsWith('cloak') ? 0.6 : 0.2)) { delete b.picks[p.id]; continue; } b.picks[p.id] = p.kind === 'colour' && p.options.length > 60 ? p.id === 'colour' ? main : scheme[any(scheme.length)] : any(p.options.length); }
  return encode(b);
}

// ---------- what a look comes out as ----------
const rows = new Map(), over = (row, p) => { if (typeof p === 'function') p = p(row); return p && typeof p === 'object' && !Array.isArray(p) ? { ...row, ...p } : p ?? row; };
// The row for a look in any table with one row for each stock rider, with the look's own changes laid over it.
export function rowOf(look, key, table) {
  if (!isCustom(look)) return table[look]; const id = `${key} ${look}`; if (rows.has(id)) return rows.get(id);
  const { base, picks } = decode(look); let row = table[base]; for (const p of PARTS) { const o = p.options[picks[p.id] || 0]; if (o && picks[p.id] && key in o) row = over(row, o[key]); }
  if (rows.size > 2000) rows.clear(); rows.set(id, row); return row;
}
export const riderOf = (look) => rowOf(look, 'rider', RIDERS), armOf = (look) => rowOf(look, 'arm', ARMS);
// Which of the 16 sets of printed patterns (motifs.js) and paint jobs (hides.js) a look wears.
export const motifOf = (look) => riderOf(look)?.motif ?? baseOf(look), jobOf = (look) => riderOf(look)?.job ?? baseOf(look);

// ---------- your saved riders ----------
const KEY = 'ddd.riders', MOST = 24, name20 = (s) => String(s ?? '').replace(/[\p{C}<>&"]/gu, '').trim().slice(0, 20);
export const presets = {
  list() { try { return (JSON.parse(localStorage.getItem(KEY)) || []).map((p) => ({ id: String(p.id), name: name20(p.name) || 'My rider', look: cleanLook(p.look) })).filter((p) => p.look !== null).slice(0, MOST); } catch { return []; } },
  put(all) { try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch { return false; } },
  // Saves a new rider, or changes the one with this id. Gives back the saved rider, or null when there is no room.
  save({ id, name, look }) { const all = this.list(), i = all.findIndex((p) => p.id === id), p = { id: i < 0 ? Date.now().toString(36) + Math.random().toString(36).slice(2, 6) : id, name: name20(name) || 'My rider', look: cleanLook(look) ?? 0 }; if (i < 0) { if (all.length >= MOST) return null; all.unshift(p); } else all[i] = p; return this.put(all) ? p : null; },
  remove(id) { return this.put(this.list().filter((p) => p.id !== id)); },
};
