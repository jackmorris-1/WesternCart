// Hand-drawn icon set. One hand throughout: 64-unit grid, thick dark outline, flat fill, one shade, one highlight.
const K = '#24130c';
// Item art. `<g>` below supplies the outline; shapes that shouldn't have one say stroke="none".
const carrot = (x, y, r, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">
<path d="M-3-13C-12-17-14-25-11-31-5-29-2-24-1-19-3-27 0-33 4-35 7-30 6-23 3-18 8-24 13-26 17-24 16-17 11-13 4-12Z" fill="#4fae3a"/>
<path d="M0-15C9-15 13-9 11-2 9 9 5 20 0 29-5 20-9 9-11-2-13-9-9-15 0-15Z" fill="#ff8a1f"/>
<path d="M4-14C11-12 12-7 11-2 9 9 5 20 0 29 3 14 6 0 4-14Z" fill="#dc5f0c" stroke="none"/>
<path d="M-10-3H-3M10 4H4M-6 10H-1" fill="none" stroke-width="2.6"/></g>`;
const ART = {
  goat: `<path d="M18 22C10 18 6 9 12 4 14 12 20 15 26 17ZM46 22C54 18 58 9 52 4 50 12 44 15 38 17Z" fill="#c9a35c"/><path d="M20 18C26 13 38 13 44 18L47 34C46 45 40 53 32 55 24 53 18 45 17 34Z" fill="#f4ead8"/><path d="M27 52 32 63 37 52Z" fill="#d8c8a8"/><path d="M20 24 30 28M44 24 34 28" stroke-width="4.200"/><circle cx="26" cy="32" r="3" fill="#e5281c"/><circle cx="38" cy="32" r="3" fill="#e5281c"/><path d="M25 45H39" fill="none"/>`,
  crate: `<path d="M8 12H56V56H8Z" fill="#c98436"/><path d="M8 12 56 56M56 12 8 56M8 12H56V56H8Z" fill="none" stroke-width="5"/>`,
  carrot: carrot(30, 35, 32),
  carrots: carrot(18, 34, 20, 0.84) + carrot(46, 34, -20, 0.84) + carrot(32, 36, 0, 0.92) + '<path d="M20 22Q32 28 44 22L43 28Q32 34 21 28Z" fill="#e5382e"/>',
  horseshoe: `<path d="M13 9H25V31C25 40 39 40 39 31V9H51V32C51 63 13 63 13 32Z" fill="#ffc63a"/>
<path d="M45 9H51V32C51 47 42 55 32 55.300 41 51 45 42 45 32Z" fill="#d88c12" stroke="none"/><path d="M13 9H25V31C25 40 39 40 39 31V9H51V32C51 63 13 63 13 32Z" fill="none"/>
<path d="M10 7H28V15H10ZM36 7H54V15H36Z" fill="#ffdf7d"/><g fill="${K}" stroke="none"><circle cx="19" cy="23" r="2.300"/><circle cx="19.500" cy="33" r="2.300"/><circle cx="24" cy="43" r="2.300"/><circle cx="45" cy="23" r="2.300"/><circle cx="44.500" cy="33" r="2.300"/><circle cx="40" cy="43" r="2.300"/></g>`,
  tumbleweed: `<circle cx="34" cy="33" r="22" fill="#c98f45"/><path d="M52 21C60 38 50 55 33 55 21 55 14 48 12.500 38 26 50 46 44 52 21Z" fill="#96602a" stroke="none"/>
<path d="M17 24C28 14 45 20 48 33 50 44 36 50 27 43 19 37 24 26 33 28 41 30 40 39 33 38M14 40C24 52 44 50 52 38M22 17C36 12 52 22 53 34M30 12C20 22 18 40 26 53M40 12C48 22 46 44 38 54" fill="none" stroke-width="2.500"/>
<circle cx="34" cy="33" r="22" fill="none"/><path d="M8 20H2M7 33H1M9 46H4" fill="none"/>`,
  snake: `<path d="M12 48C12 40 20 37 32 37S53 40 53 48 45 58 32 58 12 56 12 48Z" fill="#7fae3a"/><path d="M17 39C17 32 23 29 33 29S48 32 48 39 42 46 32 46 17 45 17 39Z" fill="#94c549"/>
<path d="M29 36C27 28 31 25 31 19 31 9 38 5 45 6 53 7 57 12 56 17 55 22 49 23 43 22 41 27 42 31 42 37Z" fill="#a9d85a"/>
<path d="M56 16 62 15M56 16 61 20" fill="none" stroke="#e5382e" stroke-width="2.600"/><circle cx="46" cy="13" r="3.400" fill="#ffe14a" stroke-width="2.400"/>
<path d="M22 52 27 47 32 52 37 47 42 52M23 38 27 34 31 38" fill="none" stroke-width="2.600"/><path d="M15 43C8 40 6 34 8 28L4 22 9 15 15 21 13 28C13 32 15 34 19 36Z" fill="#e9c878"/><path d="M6 23 13 25" fill="none" stroke-width="2.400"/>`,
  dynamite: `<path d="M41 17C43 9 50 7 55 11" fill="none"/><path d="M55 1 57.500 7 63 5.500 60 11 63.500 16 57.500 15.500 55 21 52.500 15 47 15 50.500 10.500 47.500 5 53 7Z" fill="#ffd23a" stroke-width="2.400"/>
<g transform="rotate(24 30 38)"><path d="M12 18H23V57H12Z" fill="#d62c22"/><path d="M37 18H48V57H37Z" fill="#a81b16"/><path d="M23 14H37V60H23Z" fill="#ef4132"/><path d="M12 18H23V23H12ZM37 18H48V23H37ZM23 14H37V20H23Z" fill="#f7dca6"/><path d="M9 33H51V43H9Z" fill="#3b2a22"/><path d="M13 36.500H30" stroke="#8b6a55" stroke-width="2.200"/></g>`,
  lasso: `<path d="M36 30C38 42 30 46 22 47 12 49 8 55 13 60" fill="none" stroke-width="10"/><path d="M36 30C38 42 30 46 22 47 12 49 8 55 13 60" fill="none" stroke="#dca652" stroke-width="4.600"/>
<ellipse cx="35" cy="19" rx="23" ry="12" fill="none" stroke-width="11"/><ellipse cx="35" cy="19" rx="23" ry="12" fill="none" stroke="#dca652" stroke-width="5.400"/>
<path d="M17 14 21 9M31 5 35 9M48 8 51 13M55 20 58 24M42 29 45 32M23 27 26 31M13 21 16 25" stroke="#9a6524" stroke-width="2.200"/><path d="M29 28H42V37H29Z" fill="#f0c678"/><path d="M33.500 29V36M37.500 29V36" stroke-width="2.200"/>`,
  star: `<path d="M32 6 39.500 21.500 56.500 24 44.500 36.500 47.500 54 32 46 16.500 54 19.500 36.500 7.500 24 24.500 21.500Z" fill="#ffcb3d"/><path d="M32 6 39.500 21.500 56.500 24 44.500 36.500 47.500 54 32 46Z" fill="#e79a18" stroke="none"/><path d="M32 6 39.500 21.500 56.500 24 44.500 36.500 47.500 54 32 46 16.500 54 19.500 36.500 7.500 24 24.500 21.500Z" fill="none"/>
<g fill="#ffe58f"><circle cx="32" cy="6.500" r="4.500"/><circle cx="56" cy="24" r="4.500"/><circle cx="47" cy="54" r="4.500"/><circle cx="17" cy="54" r="4.500"/><circle cx="8" cy="24" r="4.500"/></g><circle cx="32" cy="32" r="9" fill="#fff0b8" stroke-width="2.800"/><path d="M32 26.500 33.800 30.200 37.800 30.700 34.900 33.500 35.600 37.500 32 35.600 28.400 37.500 29.100 33.500 26.200 30.700 30.200 30.200Z" fill="${K}" stroke="none"/>`,
  devil: `<path d="M7 11C7 4 57 4 57 11 57 17 51 19 48 21 52 24 50 29 44 31 47 35 44 39 40 41 42 45 40 48 37 50 39 54 34 60 29 60 27 56 29 53 27 50 21 48 21 44 24 41 17 39 16 34 20 31 12 29 11 24 15 21 11 19 7 17 7 11Z" fill="#e2b06a"/>
<path d="M57 11C57 17 51 19 48 21 52 24 50 29 44 31 47 35 44 39 40 41 42 45 40 48 37 50 39 54 34 60 29 60 35 46 34 28 40 17Z" fill="#b87a35" stroke="none"/>
<path d="M16 21C26 25 40 25 48 21M21 31.500C28 34 38 34 44 31M25 41C30 43 36 43 40 41M28 50.500 37 50" fill="none" stroke-width="2.800"/><ellipse cx="32" cy="10.500" rx="17" ry="2.600" fill="#7d4c1c" stroke="none"/>
<path d="M22 24 30 28 23 30ZM42 24 34 28 41 30Z" fill="#fff" stroke-width="2"/><path d="M5 40 10 38M4 50 13 47M58 38 54 36M60 49 52 47" fill="none"/><path d="M57 11C57 4 7 4 7 11 7 17 11 19 15 21M48 21C51 19 57 17 57 11" fill="none"/>`,
  train: `<path d="M7 15H27V21H7Z" fill="#e5382e"/><path d="M10 21H25V46H10Z" fill="#c9302a"/><path d="M14 25H21V33H14Z" fill="#ffe7a6"/><path d="M25 28H50V46H25Z" fill="#3d4652"/><path d="M25 28H50V33H25Z" fill="#6b7887" stroke="none"/><path d="M25 28H50V46H25Z" fill="none"/>
<path d="M40 28 38 14H50L47 28Z" fill="#59636f"/><path d="M36 9H52V15H36Z" fill="#ffc63a"/><path d="M29 22H35V28H29Z" fill="#ffc63a"/><circle cx="50" cy="35" r="5" fill="#ffe14a"/><path d="M48 46H54L62 57H48Z" fill="#e5382e"/><path d="M7 45H51V50H7Z" fill="#8a2018"/>
<circle cx="17" cy="52" r="8" fill="#ffc63a"/><circle cx="35" cy="54" r="6" fill="#ffc63a"/><circle cx="47" cy="54" r="5" fill="#ffc63a"/><circle cx="17" cy="52" r="2" fill="${K}"/><path d="M17 52 35 54" stroke-width="3"/><path d="M42 5C38 0 32 3 33 6 28 4 25 7 27 10" fill="#fff" stroke-width="2.600"/>`,
  // ---- interface glyphs ----
  slide: `<path d="M6 50C22 52 38 44 44 27L36 25 52 8 60 31 52 29C47 50 28 61 6 58Z" fill="#ffb81f"/><path d="M4 40C14 40 22 36 27 29M5 30C11 30 16 27 19 23" fill="none" stroke-width="4.500"/>`,
  hop: `<path d="M8 40C14 14 42 8 51 28L58 24 56 45 38 36 44 32C37 20 20 24 16 42Z" fill="#39c6a4"/><path d="M8 51H56V59H8Z" fill="#a5692f"/><path d="M16 55H28M36 55H46" stroke-width="2.400"/>`,
  star4: `<path d="M32 4C34 22 42 30 60 32 42 34 34 42 32 60 30 42 22 34 4 32 22 30 30 22 32 4Z" fill="#ffe14a"/><path d="M32 4C34 22 42 30 60 32 42 34 34 42 32 60Z" fill="#ffb81f" stroke="none"/><path d="M32 4C34 22 42 30 60 32 42 34 34 42 32 60 30 42 22 34 4 32 22 30 30 22 32 4Z" fill="none"/>`,
  crown: `<path d="M8 18 20 30 32 10 44 30 56 18 52 50H12Z" fill="#ffc63a"/><path d="M12 43H52L51 53H13Z" fill="#e5382e"/><g fill="#ffe58f"><circle cx="8" cy="17" r="4.500"/><circle cx="32" cy="9" r="5"/><circle cx="56" cy="17" r="4.500"/></g>`,
  phone: `<rect x="17" y="4" width="30" height="56" rx="6" fill="#39424e"/><path d="M21 12H43V49H21Z" fill="#6fd3ff"/><path d="M21 40 43 18V49H21Z" fill="#2f9fe0" stroke="none"/><path d="M21 12H43V49H21Z" fill="none"/><path d="M29 54.500H35" stroke="#fff" stroke-width="2.600"/>`,
  keyboard: `<rect x="4" y="15" width="56" height="34" rx="5" fill="#f3e4c2"/><g fill="${K}" stroke="none"><rect x="11" y="22" width="6" height="6" rx="1"/><rect x="20" y="22" width="6" height="6" rx="1"/><rect x="29" y="22" width="6" height="6" rx="1"/><rect x="38" y="22" width="6" height="6" rx="1"/><rect x="47" y="22" width="6" height="6" rx="1"/><rect x="11" y="31" width="6" height="6" rx="1"/><rect x="20" y="31" width="6" height="6" rx="1"/><rect x="29" y="31" width="6" height="6" rx="1"/><rect x="38" y="31" width="6" height="6" rx="1"/><rect x="47" y="31" width="6" height="6" rx="1"/></g><rect x="19" y="39.500" width="26" height="4.500" rx="1.500" fill="#e5382e" stroke="none"/>`,
  wifi: `<g fill="none" stroke-width="11"><path d="M7 26C21 12 43 12 57 26M17 38C26 29 38 29 47 38"/></g><g fill="none" stroke="#39c6a4" stroke-width="5"><path d="M7 26C21 12 43 12 57 26M17 38C26 29 38 29 47 38"/></g><circle cx="32" cy="51" r="6" fill="#39c6a4"/>`,
  sound: `<path d="M6 23H17L32 9V55L17 41H6Z" fill="#ffb81f"/><path d="M41 23C46 28 46 36 41 41M48 14C59 24 59 40 48 50" fill="none" stroke-width="5.500"/>`,
  mute: `<path d="M6 23H17L32 9V55L17 41H6Z" fill="#a99a88"/><path d="M42 24 58 40M58 24 42 40" fill="none" stroke-width="10"/><path d="M42 24 58 40M58 24 42 40" fill="none" stroke="#e5382e" stroke-width="5"/>`,
  horse: `<path d="M22 60C20 48 25 42 29 37 22 39 17 43 11 43 6 43 3 38 6 33L21 15 23 5 31 12C47 11 57 25 57 42 57 50 55 56 53 60Z" fill="#a4602c"/><path d="M31 12C47 11 57 25 57 42 57 50 55 56 53 60H43C47 44 43 26 27 17Z" fill="#3a1f16"/><circle cx="23.500" cy="24" r="2.600" fill="${K}" stroke="none"/><path d="M9 36 12 37" stroke-width="2.600"/><path d="M14 25 29 37M12 41 17 29" stroke="#e5382e" stroke-width="2.800" fill="none"/>`,
  play: `<path d="M14 8 55 32 14 56Z" fill="#39c6a4"/><path d="M14 38 40 23 55 32 14 56Z" fill="#17917a" stroke="none"/><path d="M14 8 55 32 14 56Z" fill="none"/>`,
  back: `<path d="M30 8V23H57V41H30V56L6 32Z" fill="#ffb81f"/>`,
  tilt: `<g transform="rotate(-18 32 36)"><rect x="9" y="23" width="46" height="26" rx="5" fill="#39424e"/><path d="M16 27H48V45H16Z" fill="#6fd3ff"/></g><path d="M50 6C57 9 61 15 61 22L64 21 58 30 52 21 56 22C55 17 52 13 47 11Z" fill="#ffb81f" stroke-width="2.600"/><path d="M14 63C7 60 3 54 3 47L0 48 6 39 12 48 8 47C9 52 12 56 17 58Z" fill="#ffb81f" stroke-width="2.600"/>`,
  thumb: `<path d="M24 60C16 54 12 47 10 40 9 35 14 33 17 37L22 43V13C22 6 32 6 32 13V30L48 33C53 34 55 38 54 43L51 60Z" fill="#f2c08e"/><path d="M10 9 3 15 10 21M44 9 51 15 44 21" fill="none" stroke-width="4.500"/><path d="M35 40V46M43 41V47" stroke-width="2.600"/>`,
};
export const ICONS = Object.keys(ART);
export function icon(id, size) {
  const a = ART[id] || ''; const wh = size ? ` width="${size}" height="${size}"` : '';
  return `<svg class="ico ico-${id}" viewBox="-1 -1 66 66"${wh} xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g stroke="${K}" stroke-width="3.400" stroke-linejoin="round" stroke-linecap="round">${a}</g></svg>`;
}
