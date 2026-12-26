// Builds riders away from the main thread, one per message, and hands back the points and the two pictures.
import { buildRider } from './riderBuild.js';
const pic = (cv) => createImageBitmap(cv, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
onmessage = async ({ data: look }) => {
  try { const o = buildRider(look); [o.hide, o.man] = await Promise.all([pic(o.hide), pic(o.man)]); postMessage({ look, o }, [o.index.buffer, o.hide, o.man, ...Object.values(o.at).map((a) => a.buffer)]); } catch (e) { postMessage({ look, error: String(e?.stack || e) }); }
};
