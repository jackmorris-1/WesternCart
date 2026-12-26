// Loads and shares scenery files: photo textures, scanned rocks, the foliage atlas and skies. Everything is usable at once (flat stand-ins) and sharpens as files arrive.
import * as THREE from 'three';
const ROOT = '/assets/env/', cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const bytes = (u, how) => fetch(ROOT + u).then((r) => { if (!r.ok) throw new Error(`${u} ${r.status}`); return r[how](); });
export const json = (u) => once('j' + u, () => bytes(u, 'json'));

// Average colour of every photo texture, so a map can re-tint one without guessing.
export let TEX = {}; export const texInfo = json('tex/index.json').then((j) => { TEX = j; return j; }).catch(() => ({}));
export let SKIES = {}; export const skyInfo = json('sky/index.json').then((j) => { SKIES = j; return j; }).catch(() => ({}));

const live = new Map(); // key -> { tex, users, ready }
function image(tex, url, size, opts = {}) {
  return bytes(url, 'arrayBuffer').then(async (b) => {
    const blob = new Blob([b], { type: url.endsWith('webp') ? 'image/webp' : 'image/jpeg' }), o = { imageOrientation: opts.flip === false ? 'none' : 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(size ? { resizeWidth: size[0], resizeHeight: size[1], resizeQuality: 'high' } : {}) };
    const im = await createImageBitmap(blob, o); if (tex.userData.dead) return im.close();
    tex.dispose(); tex.image = im; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.needsUpdate = true; tex.userData.loaded = true;
  }).catch((e) => console.warn('scenery file', e.message));
}
// Take a texture; hand it back with drop() when the map closes. Shared between maps and between views.
export function take(url, { srgb = false, size = null, fill = [128, 128, 255, 255], wrap = true, aniso = 8 } = {}) {
  const k = url + (size ? size[0] : ''); let e = live.get(k);
  if (!e) {
    const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.fillStyle = `rgba(${fill[0]},${fill[1]},${fill[2]},${fill[3] / 255})`; g.fillRect(0, 0, 1, 1); const t = new THREE.Texture(c); t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.needsUpdate = true;
    e = { tex: t, users: 0 }; e.ready = image(t, url, size); live.set(k, e);
  }
  e.users++; e.tex.userData.key = k; return e.tex;
}
export const wait = (t) => live.get(t.userData.key)?.ready;
export function drop(t) { const e = live.get(t.userData.key); if (!e || --e.users > 0) return; setTimeout(() => { if (e.users > 0 || live.get(t.userData.key) !== e) return; live.delete(t.userData.key); e.tex.userData.dead = true; e.tex.image?.close?.(); e.tex.dispose(); }, 4000); } // a rematch on the same map keeps them warm

// Scanned rocks and logs: { name: { size, h, lods: [BufferGeometry, BufferGeometry] } }, each about 1 m across.
export const rocks = () => once('rocks', async () => {
  const [m, b] = await Promise.all([json('meshes.json'), bytes('meshes.bin', 'arrayBuffer')]), out = {};
  for (const n in m) out[n] = { ...m[n], lods: m[n].lods.map((l) => {
    const g = new THREE.BufferGeometry(), nn = new Int8Array(b, l.n, l.v * 4), nor = new Int8Array(l.v * 4), ao = new Uint8Array(l.v * 4); for (let i = 0; i < l.v; i++) { nor[i * 4] = nn[i * 4]; nor[i * 4 + 1] = nn[i * 4 + 1]; nor[i * 4 + 2] = nn[i * 4 + 2]; const a = nn[i * 4 + 3] * 2; ao[i * 4] = ao[i * 4 + 1] = ao[i * 4 + 2] = a; ao[i * 4 + 3] = 255; }
    g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(b, l.p, l.v * 4), 4, true)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(ao, 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, l.x, l.i), 1)); g.userData.shared = true; g.computeBoundingSphere(); return g;
  }) };
  return out;
});
export const cards = () => json('foliage.json');
