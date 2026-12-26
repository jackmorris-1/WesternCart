// The five-second briefing on the big screen before the first race: four moving pictures, hardly any words, any key to skip.
export const CARD_SECS = 5;
const horse = '<g transform="scale(1.55)"><ellipse rx="9" ry="17" fill="#8a4a24" stroke="#1c0f22" stroke-width="3"/><circle cy="-2" r="7" fill="#e5382e" stroke="#1c0f22" stroke-width="3"/><path d="M-4-17 0-26 4-17Z" fill="#8a4a24" stroke="#1c0f22" stroke-width="3" stroke-linejoin="round"/></g>';
const foe = (x, y, c = '') => `<g transform="translate(${x} ${y})"><g class="${c}"><g transform="scale(1.55)"><ellipse rx="9" ry="17" fill="#5b3a72" stroke="#1c0f22" stroke-width="3"/><circle cy="-2" r="7" fill="#17b8a6" stroke="#1c0f22" stroke-width="3"/></g></g></g>`;
const svg = (body) => `<svg viewBox="0 0 240 150" aria-hidden="true">${body}</svg>`;
const road = '<path d="M120 170V-20" stroke="#e0a45a" stroke-width="112" fill="none"/>';
const ART = {
  ride: svg(`${road}<g class="qsway" transform-origin="120 92"><g transform="translate(120 92)">${horse}</g></g>`),
  drift: svg(`<path d="M52 170V112Q52 48 122 48H260" stroke="#e0a45a" stroke-width="66" fill="none"/><path class="qtrail" pathLength="100" d="M56 150V112Q54 52 122 50H150" stroke="#ffb81f" stroke-width="9" stroke-linecap="round" fill="none"/><path class="qburst" pathLength="100" d="M150 50H232" stroke="#e5382e" stroke-width="14" stroke-linecap="round" fill="none"/><g class="qdrift">${horse}</g>`),
  item: svg(`${road}<g transform="translate(120 78)">${horse}</g><g class="qup"><path d="M120 38V10M106 22 120 8 134 22" stroke="#e5382e" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g><g class="qdown"><path d="M120 114V142M106 130 120 144 134 130" stroke="#17b8a6" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`),
  kick: svg(`${road}<g transform="translate(92 82)"><g class="qjab">${horse}</g></g>${foe(150, 82, 'qhit')}<path class="qpow" d="M125 58l5 14 14-6-6 14 14 6-15 4 5 14-13-8-8 13-2-15-15 2 11-10-10-11 15 2Z" fill="#ffb81f" stroke="#1c0f22" stroke-width="3" stroke-linejoin="round"/>`),
};
const thumb = (cls, txt) => `<i class="qt ${cls}"></i><em>${txt}</em>`;
// keys: the label set of the first keyboard rider, or null. phones: is anybody riding with a phone?
export function quickCard({ keys, phones, tilt, kbd }) {
  const how = (k, p) => `<p>${[keys && k(keys), phones && `<span class="qp">${p}</span>`].filter(Boolean).join('<u></u>')}</p>`;
  const panel = (art, name, line, k, p) => `<li>${ART[art]}<b>${name}</b><span>${line}</span>${how(k, p)}</li>`;
  return `<div class="quick" role="dialog" aria-label="Controls" data-go="saddle"><ul>
${panel('ride', 'Ride', 'Hold to gallop, lean to steer', (k) => kbd(k.go) + k.steer.map(kbd).join(''), tilt ? 'Hold left, tip to steer' : thumb('side', 'Left thumb: hold and slide'))}
${panel('drift', 'Drift', 'Hold through the bend, let go for a burst', (k) => `${kbd(k.spur)}<em>hold</em>`, thumb('hold', 'Right thumb: hold'))}
${panel('item', 'Use your item', 'Ahead of you, or behind you', (k) => `${kbd(k.item)}<em>ahead</em>${k.back ? `${kbd(k.back)}<em>behind</em>` : ''}`, thumb('updown', 'Swipe up or down'))}
${panel('kick', 'Hit and block', 'Hit rivals, swat whatever is about to hit you', (k) => k.jab.map(kbd).join(''), thumb('side', 'Swipe left or right'))}
</ul><footer><span>Fell off? ${keys ? `Tap ${kbd(keys.spur)}` : 'Tap right'} fast. Your horse keeps running.</span><i class="qbar"></i></footer></div>`;
}
