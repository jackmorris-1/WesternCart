// The winner's moment: third, second, then the winner lands on the top step. Painted steps and the large rider pictures, so there is
// no second 3D view to build, nothing to freeze the screen when it opens and nothing to let go of afterwards.
import { riderOf } from '../shared/builds.js';
import { RIDERS } from '../shared/riders.js';
import { large, small, srcOf } from '../shared/portraits.js';

export const PODIUM_MS = 5600;
const BITS = Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;--w:${1 + (i % 3) * 0.45};--t:${2.6 + ((i * 7) % 10) / 6}s;--d:${1.5 + ((i * 11) % 13) / 9}s;--r:${(i % 2 ? 1 : -1) * (200 + ((i * 53) % 260))}deg;background:${['#d99a2b', '#b3241a', '#ece0c6', '#ece0c6', '#8f7f63'][i % 5]}"></i>`).join('');

// Have the pictures decoded before they are needed. Never waits long: a late picture is better than a late show.
export const ready = (looks, ms = 700) => Promise.race([Promise.all(looks.map((l) => { const im = new Image(); im.src = large(l); return im.decode().catch(() => {}); })), new Promise((r) => setTimeout(r, ms))]);
export function podium(rows) {
  return `<div class="bits" aria-hidden="true">${BITS}</div><div class="stand">${[1, 0, 2].map((k) => rows[k] && `<div class="p${k + 1}" style="--c:${riderOf(rows[k].look).color}"><img ${srcOf(rows[k].look, 'large')} onerror="this.onerror=null;this.src='${small(rows[k].look)}'" alt="" draggable="false"><b>${k + 1}</b></div>`).filter(Boolean).join('')}</div>`;
}
