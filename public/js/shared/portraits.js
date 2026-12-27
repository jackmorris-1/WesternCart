// Pictures of the riders, so no menu ever has to build a 3D model. Two sizes: a small one for buttons and lists, and a large
// standing one for the rider you're looking at. Everything here is safe on a phone: no WebGL, no three.js.
import { riderOf, baseOf, isCustom } from './builds.js';
import { RIDERS } from './riders.js';
// A rider somebody made has no file: the big screen draws them (host/studio.js) and hands the picture over with gotPicture(). Until it comes, they are shown as the rider they were made from.
const drawn = new Map(), wanted = new Set(); let ask = null;
export const pictures = { set ask(f) { ask = f; for (const l of wanted) f(l); }, has: (look) => !isCustom(look) || drawn.has(look) }; // ask(look) is called once for each picture that is missing
const own = (look, size) => { const d = drawn.get(look); if (!d && !wanted.has(look)) { wanted.add(look); ask?.(look); } return d?.[size] || d?.small; };
export const small = (look) => (isCustom(look) && own(look, 'small')) || `/assets/riders/${baseOf(look)}.webp`, large = (look) => (isCustom(look) && own(look, 'large')) || `/assets/riders/big/${baseOf(look)}.webp`;
// urls: { small, large? }. Everything on the page that shows this rider listens for 'picture' on window and draws itself again.
export function gotPicture(look, urls) { drawn.set(look, { ...drawn.get(look), ...urls }); wanted.delete(look); ready.delete(look); if (drawn.size > 80) drawn.delete(drawn.keys().next().value); dispatchEvent(new CustomEvent('picture', { detail: look })); }
// Just the head and shoulders, cut out of the small picture by the .mug style, for lists and name plates.
export const mug = (look) => `<i class="mug" style="background-image:url(${small(look)})" aria-hidden="true"></i>`;
// What to write in on top of a rider's colour: ink, or bone on the dark ones.
const lum = (hex) => [1, 3, 5].reduce((a, i, k) => a + [0.2126, 0.7152, 0.0722][k] * (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2, 0);
export const textOn = (look) => (lum(riderOf(look)?.color || '#ffffff') < 0.14 ? '#ece0c6' : '#120d0a');
const ready = new Map(); // look -> promise for the decoded large picture. Kept, so a rider you've seen comes back at once.
const fetchLarge = (look) => { if (!ready.has(look)) { const im = new Image(); im.decoding = 'async'; im.className = 'pic'; im.alt = ''; im.draggable = false; im.src = large(look); ready.set(look, im.decode().then(() => im, () => { ready.delete(look); return null; })); } return ready.get(look); };

// Shows a rider in `box`: the small picture straight away (it's already on the buttons), the large one as soon as it is ready.
export function showRider(box, look) {
  if (box.dataset.look === String(look) && box.firstChild) return; box.dataset.look = look; let done = false;
  const first = fetchLarge(look).then((im) => { if (!im || box.dataset.look !== String(look)) return; done = true; box.replaceChildren(im); });
  // A picture that is already decoded lands before this timer, so there is no flash of the small one.
  setTimeout(() => { if (done || box.dataset.look !== String(look)) return; const im = new Image(); im.className = 'pic stand-in'; im.alt = ''; im.src = small(look); box.replaceChildren(im); }, 0);
  return first;
}
// Fetch the rest quietly, nearest first and one at a time, so they never get in the way of anything the player does.
export async function warmRiders(from = 0) { for (let i = 0; i < RIDERS.length; i++) { await fetchLarge((from + i) % RIDERS.length); await new Promise((r) => setTimeout(r, 30)); } }
