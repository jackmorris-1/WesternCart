// Builds a whole race world from a Track. Static scenery is baked into a few big meshes; see env/ for the parts.
import * as THREE from 'three';
import { rng } from '../shared/track.js';
import { THEMES } from './env/themes.js';
import { Mesher, C, templates } from './env/geo.js';
import { buildSky } from './env/sky.js';
import { buildLand, dirtTexture } from './env/ground.js';
import { wild as wilds, water } from './env/wild.js';
import { inked } from './env/ink.js';
import { signTexture } from './env/signs.js';
import * as nature from './env/scenery.js';
import * as built from './env/structures.js';
import { rodeo, saucer } from './env/rodeo.js';
import { sea, sinks, beam } from './env/big.js';
import { wonders, dunes, duneLand } from './env/desert.js';
import { mine, cavern } from './env/depths.js';
import { jungle, storm, abyss, crag } from './env/heights.js';
import { peakland, massif } from './env/peak.js';
import { show } from './env/shows.js';
import { graffiti } from './env/tags.js';
import { SPOTS } from './env/spots.js';
import { airy, washAll, lensAir } from './env/air.js';
import { lightFor } from './light.js';
import { giants } from './env/colossus.js';
import { finery } from './env/detail.js';
import { buildMoons } from './env/moons.js';
import * as neon from './env/neon.js';
import * as bahia from './env/bahia.js';
import * as herd from './env/herd.js';
import * as scrap from './env/scrap.js';
import * as mirror from './env/mirror.js';
import * as dragon from './env/dragon.js';
Object.assign(THEMES, { neon: neon.theme, bahia: bahia.theme, herd: herd.theme, scrap: scrap.theme, mirror: mirror.theme, dragon: dragon.theme });

// The big maps: how each one shapes its land, what gets built on it, and which stock scenery it keeps.
const BIG = { wonders: { build: wonders, mesas: true, wild: { locals: false, range: false } }, dunes: { build: dunes, land: duneLand }, mine: { build: mine, land: cavern }, falls: { build: jungle, land: abyss }, storm: { build: storm, land: crag, wild: { locals: false, range: false } }, peak: { build: peakland, land: massif, cell: 330 }, neon: neon.big, bahia: bahia.big, herd: herd.big, scrap: scrap.big, mirror: mirror.big, dragon: dragon.big };

export { THEMES };

// The sun goes down through the last part of the race. Call it with 0..1; the shadows stay where they are, so nothing crawls.
function dusk(lit, dir, sun, sky) {
  const c0 = sun.color.clone(), w0 = sky.tw.value.clone(), s0 = sky.sunC.value.clone(), c1 = new THREE.Color(lit.late[0]), low = new THREE.Vector3(dir.x, dir.y * lit.late[1], dir.z).normalize(); let hs = null, of = null;
  return (k, lens) => { sky.sun.value.lerpVectors(dir, low, k).normalize(); sky.sunC.value.lerpColors(s0, c1, k * 0.7); sky.tw.value.lerpColors(w0, c1, k * 0.7); sun.color.lerpColors(c0, c1, k * 0.55); if (!lens) return; if (of !== lens.hs.value) { of = lens.hs.value; hs = of.clone(); } of.lerpColors(hs, c1, k * 0.6); lens.sd.value.copy(sky.sun.value); };
}

export function buildEnvironment(track, { quality = 'high' } = {}) {
  const th = airy(THEMES[track.def.theme] || THEMES.sunset, track.def.id), lit = lightFor(track), hi = quality !== 'low', group = new THREE.Group(), trash = [], keep = (o) => { trash.push(o); return o; }, r = rng(track.def.seed * 13 + 1); group.name = 'environment'; if (lit) th.sunDir = lit.dir;
  const T = templates(track.def.seed), M = new Mesher(BIG[track.def.id]?.cell || 190), Far = new Mesher(700), Rk = new Mesher(BIG[track.def.id]?.cell || 230), ink = (m, k) => (hi ? inked(m, k, { inkA: new THREE.Color(th.paint), inkB: new THREE.Color(th.accent), wear: th.air?.wear, sun: new THREE.Vector3(...th.sunDir).normalize() }) : m), Sg = new Mesher(Infinity), Gl = new Mesher(Infinity), glow = [], lamps = [], people = [], blades = [], rails = track.hazards.filter((h) => h.type === 'train');
  const big = BIG[track.def.id], live = [], drops = [], pools = [], land = buildLand(track, th, hi, big?.land?.(track)), fine = hi ? finery(track, land, T) : null;
  if (fine) { M.fine = Rk.fine = fine; Rk.kitT = T; }

  const river = track.def.id === 'river'; if (!big || big.mesas) nature.mesas(Rk, Far, track, th, land, hi, river ? (x, z, R) => land.bio(x, z).every((v) => v < 0.2) && land.stream(x, z) > R * 1.8 : null); if (river) wilds(M, Gl, Rk, Far, track, th, land, T, hi); if (big?.wild) wilds(M, Gl, Rk, Far, track, th, land, T, hi, big.wild); nature.canyons(Rk, track, th, land, hi); nature.tunnels(Rk, glow, track, th, land, hi, lamps);
  const wild = track.def.id === 'rodeo'; if (wild) rodeo(M, Gl, track, th, land, people, r);
  (wild ? [] : track.def.arches || []).forEach((u, i) => (th.night ? built.timberArch(M, Sg, track, th, land, u, glow, 'BOOT HILL') : nature.rockArch(Rk, track, th, land, u)));
  for (const t of track.def.tunnels || []) if (!t.style) built.timberArch(M, Sg, track, th, land, t.from - 0.004, glow, 'MINE NO. 9');
  built.fences(M, track, th, land, r, T, hi); built.corners(M, Sg, track, th, land); built.ramps(M, track, th); built.hurdles(M, track, th); built.gate(M, Sg, track, th, land);
  built.town(M, Sg, Gl, track, th, land, r, people); built.bridge(M, track, th, land); built.railroad(M, Sg, Gl, track, th, land, T, lamps); built.landmarks(M, Sg, track, th, land, r, blades, people, !!big); const extra = big?.build({ M, Gl, Rk, Far, track, th, land, T, hi, r, people, glow, lamps, live, drops, pools }) || {};
  const colossi = th.air ? giants({ track, th, land, hi, Gl }) : null; extra.live = [...(extra.live || []), ...show({ track, th: lit ? { ...th, sunDir: [lit.dir[0], Math.max(0.55, lit.dir[1]), lit.dir[2]] } : th, land, T, hi, Gl, Far, M }), ...(colossi?.live || [])];
  if (th.night) built.lanternPosts(M, track, th, land, glow, lamps, r);
  nature.scatter(M, track, th, land, T, hi, rails);
  for (const p of glow) { const m = new THREE.Matrix4().setPosition(...p); Gl.box(m, 0, -0.18, 0, 0.26, 0.36, 0.26, C('#ffd27a'), true); }

  const solid = keep(ink(new THREE.MeshLambertMaterial({ vertexColors: true }), 'prop')), rockMat = keep(ink(new THREE.MeshLambertMaterial({ vertexColors: true }), 'rock')), add = (m) => { group.add(m); return m; };
  let tris = M.tris + Rk.tris + Far.tris + Sg.tris + Gl.tris;
  for (const m of M.build(solid, { name: 'props' })) add(m); for (const m of Rk.build(rockMat, { name: 'rock' })) add(m); for (const m of Far.build(rockMat, { cast: false, receive: false, name: 'far' })) add(m);
  const near = []; if (fine) { const m = keep(ink(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'prop')); for (const o of fine.build(m, { cast: false, name: 'fine' })) near.push(add(o)); }
  const tex = keep(signTexture(track, th)), signMat = keep(new THREE.MeshLambertMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: th.night ? 0.3 : 0.08 })); for (const m of Sg.build(signMat, { cast: false, name: 'signs' })) add(m);
  if (colossi) { const m = keep(ink(new THREE.MeshLambertMaterial({ vertexColors: true }), 'mega')); for (const o of colossi.mesh.build(m, { cast: false, receive: false, name: 'giants' })) add(o); tris += colossi.mesh.tris; }
  const glowMat = keep(new THREE.MeshBasicMaterial({ vertexColors: true, fog: true })); for (const m of Gl.build(glowMat, { cast: false, receive: false, name: 'glow' })) add(m);

  if (SPOTS[track.def.id]) extra.live.push(graffiti(track.def.id, th, hi, group.children.filter((m) => /^(rock|props|far)/.test(m.name)), SPOTS[track.def.id]));
  const groundMat = keep(ink(new THREE.MeshLambertMaterial({ vertexColors: true, map: dirtTexture('land', hi) }), 'ground')), roadMat = keep(ink(new THREE.MeshLambertMaterial({ vertexColors: true, map: dirtTexture('road', hi) }), 'road'));
  for (const g of land.terrain) { const m = add(new THREE.Mesh(g, groundMat)); m.name = 'terrain'; m.receiveShadow = true; tris += g.index.count / 3; }
  for (const g of land.road) { const m = add(new THREE.Mesh(g, roadMat)); m.name = 'road'; m.receiveShadow = true; tris += g.index.count / 3; }

  const time = { value: 0 }, fogC = new THREE.Color(th.fog[0]);
  if (river || track.def.river?.length || drops.length || pools.length) { const w = add(water(track, land, time, th, { drops, pools })); trash.push(w.material); tris += w.geometry.index.count / 3; }
  if (track.sink.length) trash.push(add(sinks(track, time)).material);
  if (extra.lava) trash.push(add(sea('lava', ...extra.lava, time, th)).material); if (extra.beam) trash.push(add(beam(...extra.beam, '#ffe0a8')).material);
  if (big && (track.def.id === 'storm' || track.def.id === 'falls')) { const x = track.x.reduce((a, b) => a + b) / track.N, z = track.z.reduce((a, b) => a + b) / track.N; trash.push(add(track.def.id === 'storm' ? sea('cloud', x - 1700, z - 1700, x + 1700, z + 1700, 14, time, th) : sea('mist', x - 420, z - 420, x + 420, z + 420, -9, time, th)).material); }
  for (const p of extra.live) { add(p.object); trash.push(p.object.material); if (p.dispose) trash.push(p); const g = p.object.geometry; tris += (g.index ? g.index.count : p.object.isPoints ? 0 : g.attributes.position?.count || 0) / 3 * (p.object.count || 1); } // moving pieces a map brings with it: { object, update(time, camera) }
  // Boost strips: running chevrons that glow
  if (track.pads.length) {
    const P = [], U = [], I = []; for (const p of track.pads) { const n = 9, b = P.length / 3; for (let k = 0; k <= n; k++) for (const e of [-1, 1]) { const s = p.s + (k / n) * p.len, d = p.d + e * p.w, o = track.on(p).at(s, {}); P.push(o.x - o.tz * d, o.y + o.bank * d + 0.07, o.z + o.tx * d); U.push((e + 1) / 2, (k / n) * p.len); } for (let k = 0; k < n; k++) { const q = b + k * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const m = keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { t: time, a: { value: new THREE.Color(th.night ? '#ff6a10' : '#f4420c') }, b: { value: new THREE.Color('#ffc81e') } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 v; uniform float t; uniform vec3 a, b; void main(){ float x = abs(v.x - .5) * 2.; float q = fract((v.y - t * 7. + x * 1.7) / 2.25); float c = smoothstep(.0, .06, q) * smoothstep(.56, .5, q); float edge = smoothstep(.84, .9, x); float fade = smoothstep(0., .7, v.y) * smoothstep(9., 8.3, v.y); vec3 col = mix(a, b, max(c, edge)) * (.95 + .2 * c); gl_FragColor = vec4(col, max(max(c, edge), .6) * fade);\n #include <colorspace_fragment>\n }` }));
    const me = add(new THREE.Mesh(g, m)); me.name = 'pads'; me.renderOrder = 2; tris += I.length / 3;
  }
  // Pools of lantern light on the ground, and halos around the flames
  const hot = new THREE.Color('#ff9a36');
  if (lamps.length) {
    const P = [], U = [], I = []; for (const l of lamps) { const b = P.length / 3, n = 4; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const s = l.s + (i / n - 0.5) * 2 * l.r, o = track.at(s, {}), lim = track.at(s, {}), dd = Math.max(-lim.wallL - 1, Math.min(lim.wallR + 1, l.d + (j / n - 0.5) * 2 * l.r)); P.push(o.x - o.tz * dd, o.y + o.bank * dd + 0.09, o.z + o.tx * dd); U.push(i / n, (dd - l.d) / (2 * l.r) + 0.5); } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = b + i * (n + 1) + j; I.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const m = keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { t: time, c: { value: hot } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform vec3 c; uniform float t; void main(){ float r = length(v - .5) * 2.; float f = pow(max(0., 1. - r), 1.7) * (.93 + .07 * sin(t * 9. + v.x)); gl_FragColor = vec4(c * f * .62, 1.);\n #include <colorspace_fragment>\n }' }));
    const me = add(new THREE.Mesh(g, m)); me.name = 'pools'; me.renderOrder = 1; tris += I.length / 3;
  }
  const dots = (pts, size, color, name) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); const m = keep(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, size: { value: size }, k: { value: 1 } }, vertexShader: 'uniform float size; varying float f; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = min(220., size * projectionMatrix[1][1] * 420. / -p.z); f = exp(p.z * .006); }', fragmentShader: 'uniform vec3 c; uniform float k; varying float f; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - r), 2.6); gl_FragColor = vec4(c * a * f * k, 1.);\n #include <colorspace_fragment>\n }' })); const p = add(new THREE.Points(g, m)); p.name = name; p.renderOrder = 5; return p; };
  if (glow.length) dots(glow, 2.6, '#ff9a3c', 'halos').material.uniforms.k.value = th.night ? 1 : 0.4;
  let cross = null; if (lamps.cross) cross = [0, 1].map((s) => dots(lamps.cross.filter((l) => l.side === s).map((l) => l.p), 2.6, '#ff2a1a', 'crossing'));

  if (!hi) for (let i = people.length - 1; i >= 0; i -= 2) people.splice(i, 1);
  // The crowd: one instanced figure that bounces and waves in the vertex shader
  if (people.length) {
    const F = new Mesher(Infinity), I4 = new THREE.Matrix4(), w = [1, 1, 1], dk = [0.32, 0.28, 0.3], sk = [0.99, 0.98, 0.97]; // colours near white are swapped for shirt / skin tints
    F.tube([[0, 0, 0], [0, 0.75, 0], [0, 1.35, 0]], [0.2, 0.24, 0.17], 5, (i) => (i ? w : dk)); F.tube([[0, 1.32, 0], [0, 1.52, 0], [0, 1.74, 0]], [0.09, 0.15, 0.1], 5, sk); F.tube([[0, 1.68, 0], [0, 1.71, 0]], [0.32, 0.3], 7, dk); F.tube([[0, 1.7, 0], [0, 1.92, 0], [0, 1.93, 0]], [0.17, 0.13, 0], 5, dk); for (const s of [-1, 1]) F.tube([[s * 0.2, 1.28, 0], [s * 0.42, 1.55, 0.05], [s * 0.36, 1.95, 0.08]], [0.07, 0.06, 0.05], 4, w);
    const g = F.build(null)[0].geometry, mt = keep(new THREE.MeshLambertMaterial({ vertexColors: true, ...(th.night ? { emissive: '#3f8fd0', emissiveIntensity: 0.55, transparent: true, opacity: 0.72 } : {}) }));
    mt.onBeforeCompile = (s) => { s.uniforms.uT = time; s.vertexShader = `uniform float uT;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n float ph = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][2] * 2.3; float hop = abs(sin(uT * (5. + sin(ph) * 1.4) + ph)); transformed.y += hop * ${th.night ? '.34' : '.2'}; if (position.y > 1.3 && abs(position.x) > .19) transformed.x += sin(uT * 9. + ph) * .13 * (position.y - 1.2);`).replace('#include <color_vertex>', `#include <color_vertex>\n float cq = fract(instanceMatrix[3][0] * 3.17 + instanceMatrix[3][2] * 5.31); if (color.r < .995) vColor.rgb = ${th.night ? 'vec3(.5, .72, .95) * (color.r > .5 ? 1.2 : .55)' : 'color.r > .5 ? mix(vec3(.87, .5, .3), vec3(.3, .14, .07), cq * cq) : mix(vec3(.05, .03, .025), vec3(.5, .33, .17), step(.55, cq) * cq)'};`); };
    const im = new THREE.InstancedMesh(g, mt, people.length), o = new THREE.Object3D(), shirts = th.night ? ['#8fd0ff', '#b8e4ff', '#7db4ff'] : ['#e5382e', '#f6e3c2', '#2f7fc4', '#ffb81f', '#2f9d78', '#8a4a9e', '#ef7f3a', '#5b83a8'], c = new THREE.Color();
    people.forEach((p, i) => { if (p.s !== undefined) { const q = track.at(p.s, {}); o.position.set(q.x - q.tz * p.d, land.besideY(p.s, p.d), q.z + q.tx * p.d); o.rotation.y = q.yaw + (p.d > 0 ? Math.PI / 2 : -Math.PI / 2) + (r() - 0.5) * 0.7; } else { o.position.set(p.x, p.y, p.z); o.rotation.y = p.yaw + (r() - 0.5) * 0.4; } o.scale.setScalar(1 + r() * 0.2); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(shirts[Math.floor(r() * shirts.length)])); });
    im.name = 'crowd'; im.computeBoundingSphere(); im.castShadow = !th.night; add(im); tris += (people.length * g.attributes.position.count) / 3;
  }
  // Windmill wheel
  const spin = []; for (const b of blades) { const F = new Mesher(Infinity), c = C(th.night ? '#9fb0cc' : '#efe5d0'), a2 = C(th.accent); for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283, q = (rr, t, z) => [Math.cos(a + t) * rr, Math.sin(a + t) * rr, z], col = k % 7 === 0 ? a2 : c; F.quad(q(0.7, -0.09, 0.1), q(2.7, -0.13, 0.22), q(2.7, 0.13, -0.05), q(0.7, 0.09, -0.02), col); F.quad(q(0.7, 0.09, -0.02), q(2.7, 0.13, -0.05), q(2.7, -0.13, 0.22), q(0.7, -0.09, 0.1), col); } F.tube([[0, 0, -0.2], [0, 0, 0.3], [0, 0, 0.45]], [0.4, 0.35, 0], 6, a2); const m = F.build(solid)[0]; m.matrixAutoUpdate = true; m.position.set(...b.p); m.rotation.set(0, b.yaw, 0, 'YXZ'); spin.push(add(m)); }
  // Vultures (bats by night) wheeling overhead
  const birds = new THREE.Group(); if (!th.cave) { const F = new Mesher(Infinity), c = C(th.night ? '#0c1024' : '#2a1a18'); for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283 + (k % 3) * 0.3, R = 22 + (k % 3) * 9, x = Math.cos(a) * R, y = (k % 4) * 4, z = Math.sin(a) * R, t = [-Math.sin(a), Math.cos(a)], o = [Math.cos(a), Math.sin(a)], s = th.night ? 0.9 : 1.6, P = (f, l, h) => [x + (t[0] * f + o[0] * l) * s, y + h * s, z + (t[1] * f + o[1] * l) * s]; for (const e of [-1, 1]) for (const fl of [0, 1]) { const q = [P(0.4, 0, 0), P(-0.35, 0, 0), P(-0.25, e * 1.2, 0.34), P(0.35, e * 1.1, 0.36)], w = [P(0.35, e * 1.1, 0.36), P(-0.25, e * 1.2, 0.34), P(-0.35, e * 2.3, 0.12)]; if (fl) { F.quad(...q, c); F.tri(...w, c); } else { F.quad(...q.reverse(), c); F.tri(...w.reverse(), c); } } F.tri(P(0.9, 0, 0), P(-0.8, 0.14, 0), P(-0.8, -0.14, 0.02), c); } for (const m of F.build(solid, { cast: false, receive: false })) birds.add(m); const o = track.at(track.length * 0.32, {}); birds.position.set(o.x + 20, o.y + 46, o.z + 10); birds.name = 'birds'; group.add(birds); }

  if (th.air) washAll(group, th.air);
  const ufo = wild ? saucer(track) : null; if (ufo) group.add(ufo.group);
  const sky = add(buildSky(th)), moons = buildMoons(track.def.id, sky), dir = new THREE.Vector3(...th.sunDir).normalize(), sun = new THREE.DirectionalLight(th.light[0], th.light[1] * (lit?.key || 1)); sun.position.copy(dir).multiplyScalar(160); sun.userData.dir = dir; const hemi = new THREE.HemisphereLight(...th.hemi); if (lit?.cool) { hemi.color.lerp(new THREE.Color(lit.cool[0]), 0.6); hemi.intensity *= lit.cool[1]; }
  if (moons) { if (th.air) washAll(moons, th.air); trash.push(add(moons).material); }
  const fog = new THREE.Fog(fogC, th.fog[1], th.fog[2]);

  return {
    group, sun, hemi, fog, fine: near, air: th.air && lensAir(th.air, dir), light: lit, mood: lit?.late ? dusk(lit, dir, sun, sky.userData.u) : null, sites: colossi?.sites || [], background: fogC.clone(), sunDir: dir, heightAt: land.heightAt,
    theme: { dust: th.dust, dust2: th.dust2, exposure: th.exposure, night: th.night },
    stats: { triangles: Math.round(tris), meshes: () => { let n = 0; group.traverse((o) => { if (o.isMesh || o.isPoints) n++; }); return n; } },
    update(t, dt, cam, world) {
      time.value += dt; for (const p of extra.live) p.update(time.value, cam, world); ufo?.update(time.value); sky.userData.u.t.value = time.value; for (const b of spin) b.rotation.z += dt * 1.1; birds.rotation.y -= dt * 0.16;
      if (cross) { const p = track.hazardParts(lamps.crossHazard, t)[0], on = p.running || p.warn < 3.5, f = Math.floor(time.value * 4) % 2; cross.forEach((c, i) => { c.material.uniforms.k.value = on ? (i === f ? 1.6 : 0.1) : 0.12; }); }
    },
    dispose() { group.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); for (const t of trash) t.dispose(); group.removeFromParent(); },
  };
}
