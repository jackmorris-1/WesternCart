// Pictures of the riders, so no menu ever has to build a 3D model. Two sizes: a small one for buttons and lists, and a large
// standing one for the rider you're looking at. Everything here is safe on a phone: no WebGL, no three.js.
import { riderOf, baseOf, isCustom } from './builds.js';
import { RIDERS } from './riders.js';
// A rider somebody made has no file: the big screen draws them (host/studio.js) and hands the picture over with gotPicture(). Until it comes, they are shown as the rider they were made from.
const drawn = new Map(), wanted = new Map(), shown = new Set(), AGAIN = 6000; let ask = null; // wanted: look + size -> when it was last asked for. A request can get lost, so it is made again if it is still wanted a while later
export const pictures = { set ask(f) { ask = f; for (const k of wanted.keys()) { const [l, big] = k.split(' '); f(l, !!big); } }, has: (look, size = 'small') => !isCustom(look) || !!drawn.get(look)?.[size] }; // ask(look, big) is called for each picture that is missing
const own = (look, size) => {
  const d = drawn.get(look), k = look + (size === 'large' ? ' big' : ''), now = performance.now(); if (d) { drawn.delete(look); drawn.set(look, d); } // the ones in use are the last to go
  if (!d?.[size] && !(now - wanted.get(k) < AGAIN)) { wanted.set(k, now); ask?.(look, size === 'large'); } return d?.[size] || d?.small || (size === 'small' && d?.large);
};
export const small = (look) => (isCustom(look) && own(look, 'small')) || `/assets/riders/${baseOf(look)}.webp`, large = (look) => (isCustom(look) && own(look, 'large')) || `/assets/riders/big/${baseOf(look)}.webp`;
// urls: { small, large? }. Pictures made with mug(), pic() and showRider() change by themselves; anything else that shows this rider listens for 'picture' on window.
export function gotPicture(look, urls) {
  const d = { ...drawn.get(look), ...urls }; drawn.delete(look); drawn.set(look, d); for (const [k, s] of [[look, d.small], [`${look} big`, d.large]]) if (s) wanted.delete(k); if (urls.large) ready.delete(look); if (drawn.size > 80) drawn.delete(drawn.keys().next().value);
  for (const n of document.querySelectorAll(`[data-rider="${look}"]`)) { const u = n.dataset.size === 'large' ? d.large || d.small : d.small || d.large; if (n.tagName === 'IMG') n.src = u; else n.style.backgroundImage = `url(${u})`; }
  for (const box of shown) if (!box.isConnected) shown.delete(box); else if (box.dataset.look === look) paint(box, look);
  dispatchEvent(new CustomEvent('picture', { detail: look }));
}
const tag = (look, size) => (isCustom(look) ? ` data-rider="${look}" data-size="${size}"` : '');
// Just the head and shoulders, cut out of the small picture by the .mug style, for lists and name plates.
export const mug = (look) => `<i class="mug"${tag(look, 'small')} style="background-image:url(${small(look)})" aria-hidden="true"></i>`;
export const srcOf = (look, size = 'small') => `src="${size === 'large' ? large(look) : small(look)}"${tag(look, size)}`; // for an <img>
export const pic = (look, size = 'small') => `<img class="pic" ${srcOf(look, size)} alt="" draggable="false">`;
// What to write in on top of a rider's colour: ink, or bone on the dark ones.
const lum = (hex) => [1, 3, 5].reduce((a, i, k) => a + [0.2126, 0.7152, 0.0722][k] * (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2, 0);
export const textOn = (look) => (lum(riderOf(look)?.color || '#ffffff') < 0.14 ? '#ece0c6' : '#120d0a');
const ready = new Map(); // look -> promise for the decoded large picture. Kept, so a rider you've seen comes back at once.
const fetchLarge = (look) => { if (!ready.has(look)) { if (ready.size > 60) for (const k of ready.keys()) if (isCustom(k)) { ready.delete(k); break; } const im = new Image(); im.decoding = 'async'; im.className = 'pic'; im.alt = ''; im.draggable = false; im.src = large(look); ready.set(look, im.decode().then(() => im, () => { ready.delete(look); return null; })); } return ready.get(look); };

// Shows a rider in `box`: the small picture straight away (it's already on the buttons), the large one as soon as it is ready.
// A made-up rider whose picture is still being drawn: whatever is in the box stays until it comes, so changing clothes never flashes back to the rider they started from.
export function showRider(box, look) { if (box.dataset.look === String(look) && box.firstChild) return; box.dataset.look = look; if (isCustom(look)) { if (shown.size > 20) for (const b of shown) if (!b.isConnected) shown.delete(b); shown.add(box); } return paint(box, look); }
function paint(box, look) {
  let done = false; const here = () => box.dataset.look === String(look), wait = isCustom(look) && !drawn.has(look); if (wait) { large(look); if (box.firstChild) return Promise.resolve(); }
  const first = wait || !pictures.has(look, 'large') ? (large(look), Promise.resolve()) : fetchLarge(look).then((im) => { if (!im || !here()) return; done = true; box.replaceChildren(im); });
  // A picture that is already decoded lands before this timer, so there is no flash of the small one.
  setTimeout(() => { if (done || !here()) return; const im = new Image(); im.className = 'pic stand-in'; im.alt = ''; im.src = small(look); const put = () => { if (!done && here()) box.replaceChildren(im); }; if (box.firstChild && isCustom(look)) im.decode().then(put, put); else put(); }, 0);
  return first;
}
// Fetch the rest quietly, nearest first and one at a time, so they never get in the way of anything the player does.
export async function warmRiders(from = 0) { for (let i = 0; i < RIDERS.length; i++) { await fetchLarge((from + i) % RIDERS.length); await new Promise((r) => setTimeout(r, 30)); } }
