// Builds riders away from the main thread, one per message, and hands back the points, the two pictures, and for a rider somebody made, the paintings for their cloak.
import { buildRider } from './riderBuild.js';
import { isCustom } from '../shared/builds.js';
import { Cloak } from './cloth.js'; import { cloths } from './peoplePaint.js';
const pic = (cv) => createImageBitmap(cv, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
onmessage = async ({ data: look }) => {
  try {
    const o = buildRider(look); o.cloth = []; if (isCustom(look)) { cloths.clear(); const c = new Cloak(look); for (const [k, t] of cloths) o.cloth.push([k, await pic(t.image)]); c.dispose(); cloths.clear(); }
    [o.hide, o.man] = await Promise.all([pic(o.hide), pic(o.man)]); postMessage({ look, o }, [o.index.buffer, o.hide, o.man, ...o.cloth.map((c) => c[1]), ...Object.values(o.at).map((a) => a.buffer)]);
  } catch (e) { postMessage({ look, error: String(e?.stack || e) }); }
};
