// The five-second briefing on the big screen before the first race: four moving pictures, hardly any words, any key to skip.
export const CARD_SECS = 5;
const horse = '<g transform="scale(1.55)"><ellipse rx="9" ry="17" fill="#8a4a24" stroke="#1c0f22" stroke-width="3"/><circle cy="-2" r="7" fill="#e5382e" stroke="#1c0f22" stroke-width="3"/><path d="M-4-17 0-26 4-17Z" fill="#8a4a24" stroke="#1c0f22" stroke-width="3" stroke-linejoin="round"/></g>';
const foe = (x, y, c = '') => `<g transform="translate(${x} ${y})"><g class="${c}"><g transform="scale(1.55)"><ellipse rx="9" ry="17" fill="#5b3a72" stroke="#1c0f22" stroke-width="3"/><circle cy="-2" r="7" fill="#17b8a6" stroke="#1c0f22" stroke-width="3"/></g></g></g>`;
const svg = (body) => `<svg viewBox="0 0 240 150" aria-hidden="true">${body}</svg>`;
const road = '<path d="M120 170V-20" stroke="#cdb48a" stroke-width="112" fill="none"/>';
const ART = {
  ride: svg(`${road}<g class="qsway" transform-origin="120 92"><g transform="translate(120 92)">${horse}</g></g>`),
  drift: svg(`<path d="M52 170V112Q52 48 122 48H260" stroke="#cdb48a" stroke-width="66" fill="none"/><path class="qtrail" pathLength="100" d="M56 150V112Q54 52 122 50H150" stroke="#ffb81f" stroke-width="9" stroke-linecap="round" fill="none"/><path class="qburst" pathLength="100" d="M150 50H232" stroke="#e5382e" stroke-width="14" stroke-linecap="round" fill="none"/><g class="qdrift">${horse}</g>`),
  item: svg(`${road}<g transform="translate(120 78)">${horse}</g><g class="qup"><path d="M120 38V10M106 22 120 8 134 22" stroke="#e5382e" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g><g class="qdown"><path d="M120 114V142M106 130 120 144 134 130" stroke="#17b8a6" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`),
  kick: svg(`${road}<g transform="translate(92 82)"><g class="qjab">${horse}</g></g>${foe(150, 82, 'qhit')}<path class="qpow" d="M125 58l5 14 14-6-6 14 14 6-15 4 5 14-13-8-8 13-2-15-15 2 11-10-10-11 15 2Z" fill="#ffb81f" stroke="#1c0f22" stroke-width="3" stroke-linejoin="round"/>`),
};
const THUMB = '<svg viewBox="0 0 100 230" aria-hidden="true"><path d="M50 6C78 6 90 30 90 62L94 240H6L10 62C10 30 22 6 50 6Z" fill="#ece0c6" stroke="#120d0a" stroke-width="7"/><path d="M28 48C28 26 36 18 50 18S72 26 72 48V60C72 74 28 74 28 60Z" fill="#fffaf0" stroke="#120d0a" stroke-width="5"/></svg>';
const chev = (d) => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${{ up: 'M7 27 20 12 33 27', down: 'M7 13 20 28 33 13', left: 'M27 7 12 20 27 33', right: 'M13 7 28 20 13 33' }[d]}" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// A copy of the phone in your hands, with two thumbs working it: steer, drift, throw ahead, throw behind, attack left, attack right.
const phone = (icon) => `<div class="pm"><div class="pl"><div class="prail"><i class="pnub">${chev('left')}${chev('right')}</i></div><b>Hold and slide</b></div>
<div class="pr"><p class="pg up">${chev('up')}<b>Throw ahead</b></p><p class="pg left">${chev('left')}<b>Attack</b></p><p class="pg mid"><b>Hold to<br>drift</b><i></i></p><p class="pg right"><b>Attack</b>${chev('right')}</p><p class="pg down"><b>Throw behind</b>${chev('down')}</p>
<i class="pshot a">${icon('rocket')}</i><i class="pshot b">${icon('keg')}</i></div><i class="pth l">${THUMB}</i><i class="pth r">${THUMB}</i></div>`;
// keys: the label set of the first keyboard rider, or null. phones: is anybody riding with a phone?
export function quickCard({ keys, phones, kbd, icon }) {
  const step = (n, art, name, line, k) => `<li class="qk${n}">${ART[art]}<div><b>${name}</b><span>${line}</span>${keys ? `<p>${k(keys)}</p>` : ''}</div></li>`;
  return `<div class="quick${phones ? ' phone' : ''}" role="dialog" aria-label="Controls" data-go="saddle">${phones ? phone(icon) : ''}<ul>
${step(1, 'ride', 'Steer', phones ? 'Left thumb: hold to gallop, slide to steer' : 'Hold to gallop, lean to steer', (k) => kbd(k.go) + k.steer.map(kbd).join(''))}
${step(2, 'drift', 'Drift', 'Hold through a bend, let go for a burst', (k) => `${kbd(k.spur)}<em>hold</em>`)}
${step(3, 'item', 'Throw', phones ? 'Swipe up to throw ahead, down for behind' : 'Use your item ahead or behind you', (k) => `<u>${kbd(k.item)}<em>ahead</em></u><u>${kbd(k.back)}<em>behind</em></u>`)}
${step(4, 'kick', 'Attack and block', phones ? 'Swipe at a rival, or at whatever is about to hit you' : 'Hit rivals, swat whatever is about to hit you', (k) => k.jab.map(kbd).join(''))}
</ul><footer><span>Fell off? Tap ${keys ? kbd(keys.spur) : 'your right thumb'} fast to climb back on.</span><i class="qbar"></i></footer></div>`;
}
