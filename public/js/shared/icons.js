// Woodcut icon set. Items are printed like a cheap wanted poster: a few flat inks laid slightly off register under a heavy
// black line, with hatching on the shadow side (light comes from the upper left). They are drawn to sit on paper.
// Interface glyphs are one solid ink in the text colour, so they work on any ground.
import { RIDERS } from './riders.js';
const K = '#17100b', BONE = '#e9dcc0', TAN = '#b48b55', BLOOD = '#9c2a1c', AMBER = '#d98c28', IRON = '#5f564c', STEEL = '#a1988a', WOOD = '#7b5130', MOSS = '#7c7a3c', DUST = '#c3a273';
const c = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
// [fill, path] = printed shape with its outline. [null, path, width] = ink line only. ['#', path] = solid ink.
const carrot = (x, y, r, s = 1) => ({ t: `translate(${x} ${y}) rotate(${r}) scale(${s})`, a: [
  [MOSS, 'M-2-13C-12-17-15-25-11-32-6-28-2-23-1-19-3-27 0-34 4-36 7-30 6-23 3-18 8-25 13-27 18-24 16-17 11-13 3-12Z'],
  [AMBER, 'M0-15C9-16 13-9 11-2 9 9 5 20 0 30-5 20-9 9-11-2-13-9-9-15 0-15Z'],
  [null, 'M10-7 4-6M10-3 3-2M9 1 3 2M8 5 2 6M6.500 9 2 10M5 13 1 14M4 17 1 18M-10-4-5-3M-7 7-3 8', 1.5]] });
const ITEMS_ART = {
  carrot: [carrot(27, 35, 28, 1.02)],
  carrots: [carrot(17, 35, 20, 0.82), carrot(47, 35, -20, 0.82), carrot(32, 37, 0, 0.92), [BLOOD, 'M19 21Q32 28 45 21L44 28Q32 35 20 28Z'], [null, 'M36 28 37 32M40 26 41 30M32 28.500V33', 1.4]],
  horseshoe: [[STEEL, 'M11 7H26V31C26 41 38 41 38 31V7H53V32C53 64 11 64 11 32Z'], [null, 'M48 12V32C48 46 42 53 32 53.500 21 53 16 46 16 32V12', 1.500], ['#', c(18.5, 18, 2) + c(18.5, 28, 2) + c(22, 39, 2) + c(45.5, 18, 2) + c(45.5, 28, 2) + c(42, 39, 2)],
    [null, 'M49 22H53M49 26H53M48.500 30H53M48 34H53M47.500 38H52M46 42H51M44 46H49M41 49H46M37 52H42', 1.400]],
  tumbleweed: [[TAN, c(35, 33, 23)], [null, 'M17 24C28 12 46 18 49 32 51 45 36 51 27 44 18 37 23 25 33 27 42 29 41 40 33 39M13 40C24 53 45 51 54 38M22 16C37 10 54 21 55 35M30 11C19 22 17 41 26 54M41 11C50 22 47 45 38 55M14 30C24 20 38 14 52 20M18 47C30 40 46 44 52 46', 1.700], [null, 'M8 19H1M7 33H0M10 47H4', 2.600]],
  snake: [[MOSS, 'M10 49C10 40 19 37 32 37S55 40 55 49 46 60 32 60 10 58 10 49Z'], [MOSS, 'M16 39C16 31 23 28 33 28S49 31 49 39 42 47 32 47 16 46 16 39Z'], [MOSS, 'M28 36C26 28 31 24 31 18 31 8 38 3 46 4 55 5 60 11 58 17 56 23 49 24 43 23 41 28 43 32 42 37Z'],
    [BONE, c(46, 12, 3.4)], ['#', 'M45 9.500H47V14.500H45Z'], [null, 'M57 17 63 15M57 17 62 21', 2], [BONE, 'M15 45C7 41 5 34 7 28L3 21 8 13 15 19 13 27C13 32 15 35 20 38Z'], [null, 'M5 20 13 20M7 26 13 26', 1.500],
    [null, 'M22 53 27 48 32 53 37 48 42 53 47 48M23 39 28 34 33 39 38 34M34 24 38 27M33 29 38 32M35 18 39 20M52 50 53 55M49 52 50 57M46 54 47 58', 1.700]],
  dynamite: [{ t: 'rotate(20 30 38)', a: [[BLOOD, 'M10 18H23V59H10Z'], [BLOOD, 'M37 18H50V59H37Z'], [BLOOD, 'M23 14H37V62H23Z'], [BONE, 'M10 18H23V24H10ZM37 18H50V24H37ZM23 14H37V21H23Z'], [WOOD, 'M7 33H53V43H7Z'], [null, 'M10 36.500H50M10 40H50M33 24V32M35 24V32M33 45V60M35 45V60M46 26V32M48 26V32M46 45V57M48 45V57M20 45V57', 1.300]] },
    [null, 'M40 13C43 6 49 5 53 8', 2.600], [AMBER, 'M55 0 57 6 63 4 60 10 64 15 57 14 54 20 52 14 46 14 50 9 47 4 53 6Z']],
  lasso: [[null, 'M36 30C38 42 30 46 22 47 12 49 8 55 13 62', 9], [TAN, '', 0], ['line', 'M36 30C38 42 30 46 22 47 12 49 8 55 13 62', 5, DUST], [null, 'M34.200 6.500C47 6.500 58 12 58 19S47 31.500 34.200 31.500 11 26 11 19 21.500 6.500 34.200 6.500Z', 9.500], ['line', 'M34.200 6.500C47 6.500 58 12 58 19S47 31.500 34.200 31.500 11 26 11 19 21.500 6.500 34.200 6.500Z', 5.500, DUST],
    [null, 'M15 11 18 15M23 6.500 26 10.500M33 4.500 35 9M43 5.500 43 10M52 9.500 50 13.500M60 17 55 18M56 25 52 22.500M47 31 45 27M36 33.500 35 29M25 32.500 27 28M14 27.500 17 24M9.500 20H14M35 36 40 37M31 43 34 46M22 45 23 49M12 51 16 53', 1.600], [BONE, 'M29 27H42V37H29Z'], [null, 'M33 28V36M36 28V36M39 28V36', 1.500]],
  star: [[AMBER, 'M32 5 40 21.500 58 24 45 36.500 48 55 32 46.500 16 55 19 36.500 6 24 24 21.500Z'], [AMBER, c(32, 5.5, 4.2) + c(57, 24, 4.2) + c(48, 55, 4.2) + c(16, 55, 4.2) + c(7, 24, 4.2)], [null, 'M39 23 33 30M55 26 42 30M44 37 38 35M46 52 36 39M42 48.500 34 41M50 30 42 32M42 43 36 37', 1.500], [BONE, c(32, 32, 8.5)], ['#', 'M32 26 33.900 30 38 30.500 35 33.400 35.700 37.500 32 35.500 28.300 37.500 29 33.400 26 30.500 30.100 30Z']],
  devil: [[DUST, 'M6 11C6 3 58 3 58 11 58 17 52 19 48 21 53 24 51 29 44 31 48 35 44 39 40 41 43 45 40 48 37 50 39 55 34 62 29 62 27 57 29 53 27 50 20 48 20 44 24 41 16 39 15 34 20 31 11 29 10 24 15 21 11 19 6 17 6 11Z'], ['#', 'M14 11C20 7 44 7 50 11 44 14 20 14 14 11Z'],
    [null, 'M16 21C26 25 40 25 48 21M21 31.500C28 34 38 34 44 31M25 41C30 43 36 43 40 41M28 50.500 37 50M50 14 46 18M54 13 50 18M47 23 42 28M50 24 45 29M44 33 39 38M41 33 37 38M38 43 35 47M36 52 33 57', 1.600], ['#', 'M21 24 31 29 23 31ZM43 24 33 29 41 31Z'], [null, 'M5 39 11 37M3 50 12 47M59 38 55 36M61 49 52 47', 2.200]],
  train: [[IRON, 'M6 13H28V20H6Z'], [BLOOD, 'M9 20H25V46H9Z'], [BONE, 'M13 25H21V33H13Z'], [IRON, 'M25 27H51V46H25Z'], [STEEL, 'M40 27 37 12H51L48 27Z'], [IRON, 'M35 8H53V14H35Z'], [AMBER, 'M28 21H35V27H28Z'], [AMBER, c(51, 35, 4.6)], [BLOOD, 'M48 46H55L63 58H48Z'], [IRON, 'M6 45H51V50H6Z'], [STEEL, c(17, 53, 8.5) + c(35, 55, 6.3) + c(47, 55.5, 5.5)], ['#', c(17, 53, 2) + c(35, 55, 1.8) + c(47, 55.5, 1.6)],
    [null, 'M17 53 35 55 47 55.500M28 31H45M28 34H45M28 40H46M28 43H46M22 36V44M19 36V44M53 49 57 57M51 49 53 57', 1.500], [BONE, 'M41 5C37 0 31 2 32 5 27 3 23 6 25 9 29 11 38 9 41 5Z']],
  sixshooter: [[WOOD, 'M12 27C17 28 22 31 24 35L17 58C13 62 5 60 2 55L8 37C6 33 7 29 12 27Z'], [IRON, 'M10 17 3 9 8 7 16 16Z'], [IRON, 'M9 17H30V37H23C17 35 11 31 8 27Z'], [STEEL, 'M41 15H63V23H41Z'], [IRON, 'M58 15V11H61V15Z'], [IRON, 'M41 24H55V29H41Z'], [STEEL, 'M25 13H42V34H25Z'], [null, 'M23 37C24 47 37 46 37 34M30 36C31 40 30 42 28 43', 2.600],
    [null, 'M27 19.500H39M27 27H39M30 15.500H39M30 23.500H39M30 31H39M44 20.500H61M46 18.500H61M11 38 20 41M10 42 19 45M9 46 17.500 49M8 50 16 53', 1.500]],
  shotgun: [{ t: 'rotate(-26 32 34)', a: [[WOOD, 'M-3 37 17 28H27V38L17 40 3 51C-1 50-4 43-3 37Z'], [STEEL, 'M27 25H67V31H27Z'], [STEEL, 'M27 31H67V37H27Z'], [WOOD, 'M34 36H52C52 40 50 43 46 43H37Z'], [IRON, 'M19 27H31V38H19Z'], [null, 'M18 39C18 47 29 47 30 38M25 39 24 43M22 27 18 22', 2.400], [null, 'M36 34.500H65M40 28.500H65M38 40H48M1 44 12 38M3 47 14 40M-1 41 9 35M22 31H28M22 34H28', 1.400]] }],
  whiskey: [[AMBER, 'M27 9H37V21C46 24 49 28 49 34V58C49 61 47 63 44 63H20C17 63 15 61 15 58V34C15 28 18 24 27 21Z'], [WOOD, 'M27 1H37V9H27Z'], [BONE, 'M15 35H49V53H15Z'], [null, 'M20 39 26 49M26 39 20 49M29 39 35 49M35 39 29 49M38 39 44 49M44 39 38 49', 2.400], [null, 'M40 25 45 30M37 25 46 33.500M34 25 42 33M31 13H35M31 16H35M44 56V61M41 56V61M38 56V61M31 3V7M34 3V7M20 28V33', 1.500]],
  horde: [[BONE, 'M25 23C13 24 4 18 1 5 9 13 18 14 27 14ZM39 23C51 24 60 18 63 5 55 13 46 14 37 14Z'], [WOOD, 'M21 24 8 26 19 33ZM43 24 56 26 45 33Z'], [WOOD, 'M23 15C28 11 36 11 41 15L45 30 39 52C37 58 27 58 25 52L19 30Z'], [BONE, 'M25 47C29 43 35 43 39 47L39 55C36 61 28 61 25 55Z'], [BONE, 'M32 15 36 23 32 34 28 23Z'], ['#', 'M22 30 29 32 24 35ZM42 30 35 32 40 35Z' + c(28.5, 53, 1.6) + c(35.5, 53, 1.6)],
    [null, 'M40 18 36 20M41 21 37 23M42 25 37 27M38 37 42 38M37 40 41 41M37 43 40 44M57 12 54 18M53 14 50 20M49 15 46 21M9 12 11 17M6 60 14 58M58 60 50 58M2 52 10 51M62 52 54 51', 1.500]],
  crate: [[WOOD, 'M8 12H56V56H8Z'], [TAN, 'M8 12H56V20H8ZM8 48H56V56H8Z'], [TAN, 'M10 48 48 20H54V21L17 48Z'], [null, 'M8 29H56M8 39H56M46 23V46M50 23V46M42 26V46', 1.500]],
};
const G = (d, w = 6) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="square" stroke-linejoin="miter"/>`, S = (d) => `<path d="${d}" fill="currentColor" fill-rule="evenodd"/>`;
const GLYPH = {
  slide: S('M4 56C26 55 38 42 40 25H28L47 5 62 27H51C49 48 31 62 4 63Z') + G('M5 44C15 43 23 38 26 30M5 33C10 32 14 29 16 25', 4),
  hop: G('M6 44C8 12 44 4 54 26', 6) + S('M63 21 57 42 41 28Z') + S('M20 40C26 37 38 37 44 40V61C38 64 26 64 20 61ZM18 46H46V49H18ZM18 54H46V57H18Z'),
  spur: S('M23 2H44L42 27C46 34 60 34 62 43V52H45L40 47V52H25V40C21 28 23 14 23 2ZM26 8V12H41V8ZM24 40 14 43V48L24 47Z') + S('M10 35 12 41 18 39 15 45 20 50 13 50 11 57 8 50 1 51 6 45 2 39 8 41Z'),
  phone: S('M16 2H48V62H16ZM21 9V50H43V9ZM29 54V58H35V54Z'), turn: `<g opacity=".45">${S('M4 6H28V46H4ZM8 11V37H24V11Z')}</g>` + S('M22 34H62V58H22ZM28 38V54H53V38Z') + G('M36 9C46 9 52 15 53 23', 5) + S('M44 21H62L53 32Z'),
  keyboard: S('M3 14H61V50H3ZM10 21V27H16V21ZM21 21V27H27V21ZM32 21V27H38V21ZM43 21V27H54V21ZM10 31V37H16V31ZM21 31V37H27V31ZM32 31V37H38V31ZM43 31V37H54V31ZM18 41V45H46V41Z'),
  wifi: G('M6 25C21 11 43 11 58 25M17 37C26 29 38 29 47 37', 6) + S(c(32, 50, 6)), sound: S('M4 23H16L33 8V56L16 41H4Z') + G('M42 23C46 28 46 36 42 41M49 14C59 24 59 40 49 50', 5), mute: S('M4 23H16L33 8V56L16 41H4Z') + G('M42 24 58 40M58 24 42 40', 6),
  horse: S('M20 62C18 49 24 42 29 37 22 39 17 44 11 44 5 44 1 38 5 32L20 14 23 3 32 10C49 9 60 24 60 42 60 51 57 58 55 62ZM22 20 19 25 25 26Z'), play: S('M12 6 58 32 12 58Z'), back: S('M31 6V22H59V42H31V58L4 32Z'), menu: S('M6 12H58V20H6ZM6 28H58V36H6ZM6 44H58V52H6Z'), full: G('M10 24V10H24M40 10H54V24M54 40V54H40M24 54H10V40', 7),
  tilt: `<g transform="rotate(-16 32 34)">${S('M6 20H58V48H6ZM13 25V43H49V25Z')}</g>` + G('M50 5C56 8 60 13 61 18M14 63C8 60 4 55 3 50', 5), thumb: S('M22 62C14 55 9 48 7 40 6 33 13 31 17 36L21 41V11C21 3 33 3 33 11V28L50 32C56 33 58 37 57 43L53 62Z') + G('M10 6 3 13 10 20M46 6 53 13 46 20', 5),
  crown: S('M5 16 19 29 32 7 45 29 59 16 54 46H10ZM10 50H54V57H10Z'), star4: S('M32 2C34 23 41 30 62 32 41 34 34 41 32 62 30 41 23 34 2 32 23 30 30 23 32 2Z'), shoe: S('M9 5H25V31C25 41 39 41 39 31V5H55V32C55 66 9 66 9 32ZM15 14V19H19V14ZM45 14V19H49V14ZM15 27V32H19V27ZM45 27V32H49V27Z'),
};
export const ICONS = [...Object.keys(ITEMS_ART), ...Object.keys(GLYPH)];
const draw = (l) => (l.a ? `<g transform="${l.t}">${l.a.map(draw).join('')}</g>` : l[0] === null ? `<path d="${l[1]}" fill="none" stroke-width="${l[2]}"/>` : l[0] === '#' ? `<path d="${l[1]}" fill="${K}" stroke="none"/>` : l[0] === 'line' ? `<path d="${l[1]}" fill="none" stroke="${l[3]}" stroke-width="${l[2]}"/>`
  : l[1] ? `<path d="${l[1]}" fill="${l[0]}" stroke="none" transform="translate(1.300 1.100)"/><path d="${l[1]}" fill="${l[0]}" fill-opacity=".55"/>` : '');
const done = new Map();
export function icon(id, size) {
  const wh = size ? ` width="${size}" height="${size}"` : ''; let a = done.get(id);
  if (a === undefined) { const art = ITEMS_ART[id]; a = art ? `<g stroke="${K}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${art.map(draw).join('')}</g>` : GLYPH[id] || (id ? icon('crate') : ''); done.set(id, a); }
  if (a.startsWith('<svg')) return a;
  return `<svg class="ico ico-${id}" viewBox="-1 -1 66 66"${wh} xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${a}</svg>`;
}

// ---- Riders, cut in wood: hat pulled low, coat collar up, one colour that is theirs ----
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
// Each rider's own colour, as it would look printed on old paper. Still easy to tell apart on a map.
export const tint = (look) => mix(RIDERS[look]?.color || RIDERS[0].color, '#4a3018', 0.3);
const HATS = [
  ['M3 37C9 45 26 48 50 48S91 45 97 37C98 33 94 32 91 34 84 38 78 39 72 38 71 22 67 9 60 9 56 9 54 13 50 13S44 9 40 9C33 9 29 22 28 38 22 39 16 38 9 34 6 32 2 33 3 37Z', 'M27.500 32C41 36 59 36 72.500 32L73 38.500C59 42 41 42 27 38.500Z', 'M62 13 66 18M61 18 68 25M61 23 70 31M62 28 69 34M78 42 88 38M70 44 80 41M39 12C42 18 42 24 40 30'],
  ['M5 38H95C97 42 90 46 50 46S3 42 5 38ZM30 38 33 14H67L70 38Z', 'M31 30H69L70 38H30Z', 'M60 17 66 22M59 21 67 28M62 40 72 44M72 40 82 43M80 40 88 42M36 17H56'],
  ['M2 42C14 38 22 37 28 36 30 24 32 10 38 8 44 12 47 17 51 16 56 14 60 8 65 12 70 18 71 28 72 35 80 36 90 33 98 30 95 40 76 47 50 48S8 48 2 42Z', 'M28 31C42 35 58 34 71.500 30L72 37C58 40 42 41 27.500 38Z', 'M61 15 67 21M59 19 69 28M80 38 90 34M72 41 84 38M62 44 74 42M51 16C50 21 48 25 45 28'],
];
const CUT = [{ h: 0, long: 1 }, { h: 2, face: 'tache' }, { h: 1, long: 1, face: 'mask' }, { h: 0, face: 'stubble' }, { h: 1, long: 1 }, { h: 2, face: 'mask' }, { h: 0, long: 1, face: 'mask' }, { h: 2, face: 'beard' }];
const portraits = new Map();
export function portrait(look) {
  if (portraits.has(look)) return portraits.get(look); const r = RIDERS[look] || RIDERS[0], v = CUT[look % CUT.length] || CUT[0], [hat, band, cuts] = HATS[v.h];
  const old = (h, t) => mix(h || '#6b4a2c', '#3a2616', t), coat = old(r.shirt, 0.5), skin = mix(r.skin || '#c98f66', '#a88458', 0.4), hair = old(r.hair, 0.4), felt = old(r.hat, 0.35), col = tint(look), P = (f, d, x = '') => `<path d="${d}" fill="${f}" ${x}/>`, L = (d, w = 1.5) => `<path d="${d}" fill="none" stroke-width="${w}"/>`;
  const svg = `<svg viewBox="0 0 100 100" class="portrait" aria-hidden="true"><g stroke="${K}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round">
${P(coat, 'M3 106C5 82 20 72 50 72S95 82 97 106Z')}${P(old(r.shirt, 0.75), 'M22 77 34 70 50 100 36 106ZM78 77 66 70 50 100 64 106Z')}${L('M72 84 80 100M77 83 85 100M82 84 90 99M67 88 73 101M28 83 34 92M25 87 31 96')}
${v.long ? P(hair, 'M29 40C24 56 25 70 20 82 30 84 36 80 38 74V42ZM71 40C76 56 75 70 80 82 70 84 64 80 62 74V42Z') + L('M28 52C27 62 27 70 25 79M73 52C74 62 74 70 76 79M69 50C70 62 70 70 71 79') : P(hair, 'M30 42C28 50 29 57 32 62L37 60V42ZM70 42C72 50 71 57 68 62L63 60V42Z')}
${P(skin, 'M32 40H68V57C68 69 60 78 50 78S32 69 32 57Z')}${P(K, 'M31 40H69V52C60 49 56 53 51 53S40 49 31 52Z', 'stroke="none" opacity=".94"')}${P(K, 'M57 50C66 48 68 50 68 57 68 69 60 78 51 78 59 70 60 60 57 50Z', 'stroke="none" opacity=".78"')}
${P(BONE, 'M38.500 50.500 45 51.500 39 53ZM61.500 50.500 55 51.500 61 53Z', 'stroke="none"')}${L('M50 54 48 61 51 62M45 68 53 68', 1.7)}
${v.face === 'beard' ? P(hair, 'M31 53C34 61 40 61 45 60 48 59 52 59 55 60 60 61 66 61 69 53 72 74 62 88 50 90 38 88 28 74 31 53Z') + L('M38 66 40 78M44 68 45 83M50 68V85M56 68 55 83M62 66 60 78M45 64H55') : v.face === 'tache' ? P(hair, 'M34 69C36 62 45 60 50 64 55 60 64 62 66 69 60 70 54 69 50 67 46 69 40 70 34 69Z') : v.face === 'stubble' ? L('M38 66 39 67M42 71 43 72M46 74 47 75M39 71 40 72M44 65 45 66M51 73 52 74', 1.6) : ''}
${v.face === 'mask' ? P(col, 'M31 56C38 53 44 57 50 56S62 53 69 56L67 74 50 96 33 74Z') + L('M62 60 66 57M59 65 67 60M57 71 67 65M55 77 66 70M53 83 62 76M52 89 58 82M37 60 40 72M43 60 44 76') : P(col, 'M27 71C40 79 60 79 73 71 72 82 62 90 50 98 38 90 28 82 27 71Z') + L('M60 78 71 75M57 82 70 79M55 87 65 83M53 92 60 88M36 77 41 86M43 79 46 88')}
${P(felt, hat)}${P(col, band)}${L(cuts, 1.7)}</g></svg>`;
  portraits.set(look, svg); return svg;
}
