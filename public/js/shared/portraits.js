// Pictures of the riders, so no menu ever has to build a 3D model. Two sizes: a small one for buttons and lists, and a large
// standing one for the rider you're looking at. Everything here is safe on a phone: no WebGL, no three.js.
import { RIDERS } from './riders.js';
export const small = (look) => `/assets/riders/${look}.webp`, large = (look) => `/assets/riders/big/${look}.webp`;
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
