// Puts one map's land, rock, timber, plants, water, sky and weather together.
import * as THREE from 'three';
import { clamp, rng } from '../../shared/track.js';
import { AIR, G, Palette } from './materials.js';
import { cards, drop, rocks, take, texInfo, wait } from './assets.js';
import { Batch, C, Herd, local, mat } from './mesh.js';
import { Field } from './field.js';
import { buildGround } from './land.js';
import { aim, lookOf } from './looks.js';
import { buildDome } from './dome.js';
import { buildWater } from './water.js';
import { buildWeather } from './weather.js';
import { buildKinds, buildTurf, plant, scatter } from './flora.js';
import { arch, butte, canyons, cavern, portal, skyline, stoneBridge, tunnels } from './rock.js';
import { Works } from './build.js';
import { buildMats } from './mats.js';
import { loadKit } from './kit.js';
import { standRocks } from './stand.js';
import { Letters } from './lettering.js';
import { dressMap } from './places.js';
import { spinners } from './extras.js';

export function buildWorld(track, { quality = 'high' } = {}) {
  const t0 = performance.now(), hi = quality !== 'low', L = lookOf(track.def.id), group = new THREE.Group(), times = {}, lap = (n) => { times[n] = Math.round(performance.now() - t0); }; group.name = 'environment'; let dead = false;
  const sd = track.def.sky?.sunDir || [0.4, 0.4, 0.5], v3 = (a) => new THREE.Vector3(...a).normalize(), dir = L.sun.az === undefined ? v3([sd[0], Math.hypot(sd[0], sd[2]) * Math.tan((L.sun.el * Math.PI) / 180), sd[2]]) : v3(aim(track, L.sun.az, L.sun.el)), far = L.sky.planet, planet = v3(aim(track, far.az, far.el)), F = new Field(track, L), pal = new Palette(L, hi), letters = new Letters(track, L), cav = !!(track.cavern || []).length; lap('field');

  // Lamplight baked into corners of every mesh
  const grid = new Map(), CELL = 16; let lamps = null; const lit4 = [0, 0, 0, 1];
  const index = () => { lamps = true; for (const l of W.lamps) for (let a = Math.floor((l.x - l.r) / CELL); a <= (l.x + l.r) / CELL; a++) for (let b = Math.floor((l.z - l.r) / CELL); b <= (l.z + l.r) / CELL; b++) { const k = a * 8192 + b; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(l); } }, gain = L.night || cav ? 1 : 0.55;
  const light = (x, y, z, nx, ny, nz, sky = 1) => { let r = 0, g = 0, b = 0; const c = lamps && grid.get(Math.floor(x / CELL) * 8192 + Math.floor(z / CELL)); if (c) for (const l of c) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l.r * l.r) continue; const d = Math.sqrt(d2) + 1e-3, f = 1 - d2 / (l.r * l.r), q = (l.k * gain * f * f * (0.22 + 0.78 * Math.max(0, (nx * dx + ny * dy + nz * dz) / d)) * 5.5) / (3.2 + d2 * 0.22); r += l.c[0] * q; g += l.c[1] * q; b += l.c[2] * q; }
    if (cav && sky < 0.9) { const k = (1 - sky) * 0.05; r += k * 1.2; g += k * 0.85; b += k * 0.6; } lit4[0] = r; lit4[1] = g; lit4[2] = b; lit4[3] = sky; return lit4; };

  const B = new Batch(light, 170), W = new Works(B, F, L, letters, hi); const caveMouths = [];
  tunnels(B, F, L, hi, caveMouths); cavern(B, F, L, hi); for (const m of caveMouths) portal(B, F, m, hi); lap('caves');
  canyons(B, F, L, hi); lap('canyons');
  W.gate(); W.mouths(); W.town(); W.bridges(); W.railroad(); dressMap(W, { arch: (...a) => arch(B, F, ...a, hi), butte: (...a) => butte(B, F, ...a, hi), rng }); W.fences(); W.ramps(); W.hurdles(); W.timberSets(); for (const m of caveMouths) if (!cav) W.mineMouth(m); W.trailLamps(); lap('works');
  for (const [P, run] of W.stone || []) stoneBridge(B, F, P, run[0] - 1, run[run.length - 1] + 1);
  for (const u of track.def.arches || []) { const o = track.at(u * track.length, {}); arch(B, F, o.x - o.tz * (o.wallR - o.wallL) / 2, o.y, o.z + o.tx * (o.wallR - o.wallL) / 2, o.yaw, (o.wallL + o.wallR) / 2 + 1.5, 13, 9, hi); }
  for (const [h, sg] of W.rockPortal || []) { const e = local(mat(h.x, h.y, h.z, h.yaw), sg * 53, 0, 0), y = h.yaw + (sg > 0 ? Math.PI / 2 : -Math.PI / 2), c = Batch.at(e, 0, 0, 0); arch(B, F, c[0] + Math.sin(y) * 4, c[1], c[2] + Math.cos(y) * 4, y, 3.6, 6.4, 13, hi); }
  skyline(B, F, L, hi); lap('rock');
  if (L.weather.beams) { const r = rng(9); F.paths.forEach((P, p) => { for (let s = 0; s < P.length; s += 13) { const o = P.at(s, {}); if (o.kind !== 1) continue; const d = (r() - 0.5) * 9; W.beams.push({ p: [o.x - o.tz * d, o.y - 0.5, o.z + o.tx * d], d: [dir.x * 0.6 + (r() - 0.5) * 0.1, dir.y, dir.z * 0.6], w: 1.5 + r() * 3, h: 24 }); } }); }
  if (cav) for (const m of caveMouths) W.beams.push({ p: [m.x, m.y - 1, m.z], d: [m.path.tx[m.i] * m.out, 0.55, m.path.tz[m.i] * m.out], w: 9, h: 20 });
  index();

  // Materials
  const letterTex = letters.texture(), mats = buildMats(pal, L, letterTex);
  let tris = B.tris; for (const m of B.build(mats)) group.add(m); lap('batch');
  const land = buildGround(F, light, L, hi), gm = pal.ground(); tris += land.tris; for (const g of land.geos) { const m = new THREE.Mesh(g, gm); m.name = 'land'; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; group.add(m); } lap('land');
  const dome = buildDome(L, dir, hi, planet); group.add(dome.mesh); const water = buildWater(F, L, dome, pal, hi); if (water) { group.add(water); tris += water.userData.tris; } lap('water');
  const weather = buildWeather(L, F, W, pal, hi, dome); group.add(weather.group);
  const spin = spinners(W, pal, mats); for (const s of spin) group.add(s);

  // Plants and loose rock need their files, so they arrive a moment later
  const herd = new Herd(); group.add(herd); if (!hi) herd.scale1 = 0.62; const atlas = take('foliage.webp', { srgb: true, wrap: false, size: hi ? null : [1024, 1024], fill: [90, 90, 60, 0], aniso: 4 }); let turf = null; const planted = Promise.all([rocks(), cards(), texInfo, wait(atlas), loadKit().catch(() => null)]).then(([R, at, , , kit]) => { if (dead) return; const t1 = performance.now(); info.kit = kit ? standRocks(kit, F, L, W, herd, mats.rock, light, hi) : [];
    const leaf = pal.leaf(atlas); leaf.userData.map = atlas; const { K, depth } = buildKinds(at, R, { ...mats, leaf, rock: pal.rock({ scale: L.rock.scale * 0.6, bands: L.rock.bands * 0.4 }) }, hi); pal.keep(depth); const S = scatter(F, L, hi, light, (x, z, r) => W.busy(x, z, r)), r = rng(17), M = (x, y, z, a, s, sy = s) => mat(x, y, z, a, s, sy, s), put = (k, it) => (S.out[k] || (S.out[k] = [])).push(it);
    for (const [x, y, z, s, yaw] of W.rockLine || []) { const q = light(x, y + 0.4, z, 0, 1, 0, 1).slice(); if (yaw !== undefined) put('log', { m: local(M(x, y - 0.1, z, yaw + Math.PI / 2, s * 1.25), 0, 0, 0), lit: q, tint: [0.9, 0.85, 0.8] }); else put(['boulder_a', 'boulder_b', 'stone_2', 'stone_4', 'blocks_a'][Math.floor(r() * 5)], { m: M(x, y - s * 0.15, z, r() * 6.28, s, s * (0.8 + r() * 0.5)), lit: q, tint: [1, 1, 1] }); }
    for (const p of W.plants || []) put(p.k, { m: M(p.x, p.y, p.z, p.a ?? r() * 6.28, p.s), lit: light(p.x, p.y + p.s * 0.5, p.z, 0, 1, 0, 1).slice(), tint: p.tint || [1, 1, 1] });
    for (const c of caveMouths) for (const e of [-1, 1]) for (let k = 0; k < 4; k++) { const P = c.path, d = e * (c.W + 2.5 + r() * 5), f = c.out * (1 + r() * 9), x = c.x - P.tz[c.i] * d + P.tx[c.i] * f, z = c.z + P.tx[c.i] * d + P.tz[c.i] * f; if (F.gapAt(x, z) < 1.4) continue; const s = 1.4 + r() * 3; put('boulder_b', { m: M(x, F.heightAt(x, z) - s * 0.15, z, r() * 6, s), lit: [0, 0, 0, 1], tint: [1, 1, 1] }); }
    plant(herd, K, S.out); if (S.turf.length) { turf = buildTurf(S.turf, at, leaf, hi ? 78 : 40); group.add(turf); } info.plants = Object.values(S.out).reduce((a, l) => a + l.length, 0); info.tufts = S.turf.length; times.plants = Math.round(performance.now() - t1); });

  // Air and light
  const A = L.air, air0 = { col: new THREE.Color(...A.col || [0.4, 0.4, 0.4]), glow: new THREE.Color(...A.glow) }; const setAir = () => { AIR.dir.copy(dir); AIR.col.copy(air0.col); AIR.glow.copy(air0.glow); AIR.p.set(A.start, 1 / A.reach, A.top, A.fall); AIR.q.set(A.low, 1, A.max, 0); G.wind.value.set(L.wind[0] * 0.5, L.wind[1] * 0.5); G.sunC.value.set(L.sun.col).multiplyScalar(L.sun.k); }; setAir(); dome.U.haze.value.w = clamp(260 / A.reach, 0.25, 0.95);
  const sun = new THREE.DirectionalLight(L.sun.col, L.sun.k); sun.position.copy(dir).multiplyScalar(160); sun.userData.dir = dir; const hemi = new THREE.HemisphereLight(...L.hemi), fogC = air0.col.clone(), fog = new THREE.Fog(fogC, 60, A.reach * 1.6), info = {};
  // In a mine the open-air light falls away, per view, just before that view is drawn
  const o = {}, dark = air0.col.clone(); let scene = null; if (cav || F.info.some((i) => i.roof.some((v) => v))) herd.before.push((cam) => { const e = cam.matrixWorld.elements; let k = 1; const n = F.near(e[12], e[14]); for (let q = 0; q < n; q++) { const c = F.c[q], I = F.info[c.p]; if (c.roof && c.gap < I.cw[c.i] && e[13] < c.y + I.ch[c.i] + 4) k = Math.min(k, I.sky[c.i]); } k = Math.max(k, 0.0); const env = 0.16 + 0.84 * k; G.dim.value = env; hemi.intensity = L.hemi[2] * (0.3 + 0.7 * k); scene = herd.parent?.parent; if (scene?.isScene) scene.environmentIntensity = env; const dc = L.cavern || [0.012, 0.01, 0.009]; AIR.col.setRGB(dc[0] + (air0.col.r - dc[0]) * k, dc[1] + (air0.col.g - dc[1]) * k, dc[2] + (air0.col.b - dc[2]) * k); AIR.glow.copy(air0.glow).multiplyScalar(k); });
  const env = {
    group, sun, hemi, fog, background: fogC.clone(), sunDir: dir, heightAt: (x, z) => F.heightAt(x, z), environment: null, flash: 0, grade: L.grade, look: L, ready: null, info, field: F, works: W, herd,
    theme: { dust: L.dust, dust2: L.dust2, exposure: L.exposure, night: L.night }, stats: { get triangles() { return Math.round(tris + (turf?.tris || 0)); }, times, meshes: () => { let n = 0; group.traverse((o) => { if (o.isMesh || o.isPoints) n++; }); return n; } },
    update(t, dt) { setAir(); env.environment = dome.bake(); G.t.value += dt; const T = G.t.value; dome.U.t.value = T; G.flick.value = 0.92 + 0.05 * Math.sin(T * 9.1) + 0.04 * Math.sin(T * 23.7) + 0.03 * Math.sin(T * 14.3 + 2); weather.update(dt); env.flash = weather.flash; for (const s of spin) s.userData.tick(dt, t, track); },
    dispose() { if (dead) return; dead = true; if (scene?.isScene) scene.environmentIntensity = 1; group.traverse((m) => { if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }); herd.dispose(); pal.dispose(); letterTex.dispose(); drop(atlas); dome.dispose(); group.removeFromParent(); AIR.q.y = 0; },
  };
  env.ready = Promise.all([planted, dome.ready, texInfo.then(() => pal.settle()), ...pal.held.map((t) => wait(t))]).then(() => env).catch((e) => { console.warn('scenery', e); return env; }); lap('total'); return env;
}
