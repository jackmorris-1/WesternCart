// One icon set: flat single-ink shapes on a 64 grid, drawn in the text colour. Items and interface glyphs share it.
import { RIDERS } from './riders.js';
const L = (d, w = 5) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const S = (d) => `<path d="${d}" fill="currentColor" fill-rule="evenodd"/>`;
const C = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const carrot = (t) => `<g transform="${t}">${S('M22 22C28 17 36 17 42 22L32 58Z')}${L('M32 18V6M27 17 20 9M37 17 44 9', 4)}</g>`;
const GLYPH = {
  // items
  carrot: carrot('rotate(35 32 32)'),
  carrots: carrot('translate(-13 3) rotate(-14 32 32) scale(.92)') + carrot('translate(13 3) rotate(14 32 32) scale(.92)') + carrot('translate(0 -1)'),
  horseshoe: S('M9 7H22V32C22 46 42 46 42 32V7H55V33C55 64 9 64 9 33ZM13.500 14V19H17.500V14ZM46.500 14V19H50.500V14ZM13.500 28V33H17.500V28ZM46.500 28V33H50.500V28Z'),
  tumbleweed: L(C(34, 32, 22), 4) + L('M18 26C28 14 46 20 47 34S30 48 26 38 33 24 40 32M15 40C28 54 46 50 53 38M24 14C36 20 40 40 34 54', 3.5) + L('M2 22H8M2 34H6M4 46H10', 3.5),
  snake: L('M50 14C36 8 20 14 22 23S46 28 44 38 24 40 16 46 18 58 34 56 52 50 56 54', 7) + S('M44 8C52 6 60 11 60 17S52 22 44 18Z') + L('M59 18 62 24', 2.5),
  dynamite: `<g transform="rotate(18 32 36)">${S('M12 20H23V58H12ZM26.500 20H37.500V58H26.500ZM41 20H52V58H41Z')}</g>` + L('M37 17C38 8 46 6 49 11', 3.5) + S('M52 4 54 10 61 11 55 15 56 22 51 17 46 20 48 13Z'),
  lasso: L('M34 6C48 6 58 12 58 19S48 32 34 32 10 26 10 19 20 6 34 6Z', 5) + L('M34 32C36 44 26 44 18 48S10 56 14 60', 5) + S(C(34, 32, 5)),
  star: L('M32 6 39 23 58 25 44 37 48 56 32 46 16 56 20 37 6 25 25 23Z', 5) + S(C(32, 33, 6)),
  devil: L('M8 10H56M13 19H52M19 28H49M20 37H42M26 46H41M27 55H35', 5),
  train: S('M8 12H28V46H8ZM13 18V30H23V18ZM28 28H52V46H28ZM40 28V14H36V8H54V14H50V28ZM52 40 62 54H46V46Z') + S(C(18, 52, 8) + C(36, 54, 6)),
  sixshooter: S('M4 17H62V26H36V34L30 36H26L20 58H8L14 36C8 33 6 28 10 22L6 14L10 13L15 17Z') + L('M30 36C32 46 42 44 40 34', 3.5),
  shotgun: `<g transform="rotate(-28 32 32)">${S('M24 27H64V30.500H24ZM24 33H64V36.500H24ZM24 26V39L14 39 1 49V36L18 26Z')}${L('M20 40C20 46 28 46 28 40', 3)}</g>`,
  whiskey: S('M26 4H38V10H36V20C44 23 48 27 48 34V60H16V34C16 27 20 23 28 20V10H26ZM22 36V50H42V36Z'),
  horde: S('M24 22C12 24 4 18 2 6C10 14 18 15 27 15ZM40 22C52 24 60 18 62 6C54 14 46 15 37 15ZM22 17H42L44 30 38 56H26L20 30ZM23 29 30 33 24 35ZM41 29 34 33 40 35Z'),
  crate: L('M11 11H53V53H11ZM11 11 53 53M53 11 11 53', 4.5),
  // interface
  hop: L('M8 42C14 14 42 8 54 28', 5) + S('M62 20 58 40 42 30Z') + S('M14 52H50V58H14Z'),
  slide: L('M6 52C28 52 40 42 42 24', 5) + S('M42 6 55 28H29Z') + L('M8 40C18 38 24 34 28 26', 3.5),
  thumb: L('M4 32H60', 4) + S('M15 20 3 32 15 44ZM49 20 61 32 49 44Z') + S(C(32, 32, 10)),
  tilt: `<g transform="rotate(-16 32 32)">${L('M8 20H56V44H8Z', 4.5)}</g>` + L('M46 5C54 8 59 14 61 22M18 59C10 56 5 50 3 42', 4),
  turn: L('M8 8H28V44H8ZM26 36H60V56H26Z', 4) + L('M36 10C46 10 52 16 53 26', 4) + S('M46 22H60L53 32Z'),
  phone: L('M17 4H47V60H17ZM28 52H36', 4.5),
  keyboard: L('M4 16H60V48H4Z', 4) + L('M13 25H15M23 25H25M33 25H35M43 25H51M13 34H15M23 34H25M33 34H35M43 34H51M19 41H45', 3.5),
  wifi: L('M7 25C21 12 43 12 57 25M17 37C26 29 38 29 47 37') + S(C(32, 49, 5)),
  sound: S('M6 23H18L34 10V54L18 41H6Z') + L('M43 23C48 28 48 36 43 41M50 15C60 24 60 40 50 49', 4),
  mute: S('M6 23H18L34 10V54L18 41H6Z') + L('M43 25 57 39M57 25 43 39', 4),
  full: L('M10 22V10H22M42 10H54V22M54 42V54H42M22 54H10V42'),
  back: L('M38 12 18 32 38 52'), play: S('M16 10 54 32 16 54Z'), menu: L('M10 18H54M10 32H54M10 46H54'), close: L('M14 14 50 50M50 14 14 50'),
  horse: S('M20 62C18 49 24 42 29 37 22 39 17 44 11 44 5 44 1 38 5 32L20 14 23 3 32 10C49 9 60 24 60 42 60 51 57 58 55 62Z'),
  shoe: S('M9 7H22V32C22 46 42 46 42 32V7H55V33C55 64 9 64 9 33Z'),
};
export const ICONS = Object.keys(GLYPH);
export function icon(id, size) {
  const wh = size ? ` width="${size}" height="${size}"` : '', a = GLYPH[id] || (id ? GLYPH.crate : '');
  return `<svg class="ico ico-${id}" viewBox="-1 -1 66 66"${wh} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${a}</svg>`;
}

// ---- Riders: a silhouette against low light. Hat, shoulders, and a scarf in the one colour that is theirs. ----
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
// Each rider's own colour, weathered a little. Still easy to tell apart on a map.
export const tint = (look) => mix(RIDERS[look]?.color || RIDERS[0].color, '#8a7f6e', 0.22);
const HATS = [
  'M10 40C20 46 36 44 36 38C36 24 40 16 46 17L50 19L54 17C60 16 64 24 64 38C64 44 80 46 90 40C86 50 68 52 50 52S14 50 10 40Z', // creased crown
  'M8 42H35L38 18H62L65 42H92C86 49 68 50 50 50S14 49 8 42Z', // flat top
  'M6 46C18 42 30 42 34 40C35 26 40 12 46 12L50 17L56 11C62 13 66 28 66 40C76 42 86 38 94 33C90 46 70 52 50 52S14 52 6 46Z', // high and bent
];
const CUT = [{ h: 0, hair: 1 }, { h: 2 }, { h: 1, hair: 1, veil: 1 }, { h: 0 }, { h: 1, hair: 1 }, { h: 2, veil: 1 }, { h: 0, hair: 1, veil: 1 }, { h: 2, beard: 1 }];
const portraits = new Map();
export function portrait(look) {
  if (portraits.has(look)) return portraits.get(look);
  const v = CUT[look % CUT.length] || CUT[0], col = tint(look), dark = '#0d0c0b', body = mix(col, dark, 0.82), P = (f, d) => `<path fill="${f}" d="${d}"/>`;
  const svg = `<svg viewBox="0 0 100 100" class="portrait" aria-hidden="true">${P(mix(col, '#14120f', 0.62), 'M0 0H100V100H0Z')}
${v.hair ? P(dark, 'M32 44C26 60 28 74 18 86H42L36 60ZM68 44C74 60 72 74 82 86H58L64 60Z') : ''}
${P(body, 'M6 100C8 82 24 76 36 72L50 80L64 72C76 76 92 82 94 100Z')}${P(dark, 'M34 46H66V60C66 70 58 80 50 80S34 70 34 60Z')}
${v.beard ? P(dark, 'M34 58C40 64 60 64 66 58C68 78 58 90 50 92C42 90 32 78 34 58Z') : ''}
${v.veil ? P(col, 'M33 60C42 56 58 56 67 60L62 76 50 92 38 76Z') : P(col, 'M32 72C42 80 58 80 68 72C66 82 58 88 50 94C42 88 34 82 32 72Z')}
${P(mix(col, '#f2e6d0', 0.45), 'M66 50V60C66 66 63 71 59 75C62 68 63 60 62 50Z')}${P(dark, HATS[v.h])}
<path d="${HATS[v.h]}" fill="none" stroke="${mix(col, '#f2e6d0', 0.35)}" stroke-width="1" opacity=".55"/></svg>`;
  portraits.set(look, svg); return svg;
}
