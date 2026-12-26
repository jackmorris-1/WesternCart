// Puts a race on screen: owns the renderer, the split-screen views, every camera, and keeps models in step with the sim.
import * as THREE from 'three';
import { Track, clamp, lerp, smooth, wrapAngle } from '../shared/track.js';
import { COUNT, DRIFT_LV, E, TOP } from '../shared/world.js';
import { ITEMS } from '../shared/items.js';
import { RIDERS } from '../shared/riders.js';
import { FX, Picture } from './fx.js';
import * as horseLib from './horse.js';
import * as props from './props.js';
import { buildEnvironment } from './environment.js';

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), dampA = (a, b, k, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-k * dt)), sp2 = (a) => (Math.random() - 0.5) * 2 * a;
const obj = (m) => (m.isObject3D ? { group: m, animate: m.userData.animate } : m);
const free = (m) => { if (m.dispose) m.dispose(); (m.group || m).removeFromParent(); };
const within = (p, ms) => Promise.race([Promise.resolve(p).catch((e) => console.warn('Stage:', e)), new Promise((r) => setTimeout(r, ms))]);
const PRE = Math.max(1.9, COUNT - 1.6); // seconds of fly-in before we settle behind the horse
const FAR = 2600, SHADOW = 44, tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), axR = new THREE.Vector3(), axU = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), WARM = new THREE.Color('#ff9a50'), focus = new THREE.Vector3(), loc = {}, loc2 = {}, loc3 = {};

export class Stage {
  constructor(canvas, { quality = 'high' } = {}) {
    this.canvas = canvas; this.low = quality === 'low'; this.stats = { fps: 0, ms: 0, ratio: 1, calls: 0, tris: 0 }; this.lost = false; this.ready = false;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.autoClear = false; r.shadowMap.type = THREE.PCFShadowMap; r.localClippingEnabled = true; r.info.autoReset = false;
    this.maxRatio = Math.min(globalThis.devicePixelRatio || 1, this.low ? 1.5 : 2); this.minRatio = this.low ? 0.6 : 0.65; this.ratio = this.maxRatio; this.ceil = this.maxRatio;
    this.onLost = (e) => { e.preventDefault(); this.lost = true; }; this.onBack = () => { this.lost = false; this.pic.clear(); this.resize(true); if (this.track) this.setSky(); };
    canvas.addEventListener('webglcontextlost', this.onLost); canvas.addEventListener('webglcontextrestored', this.onBack);
    this.scene = new THREE.Scene(); this.fx = new FX({ low: this.low }); this.scene.add(this.fx.group); this.pic = new Picture({ low: this.low });
    this.views = []; this.horses = []; this.time = 0; this.resize(true);
  }

  // ---- Loading ----
  async load(def, riders) {
    this.shotName = null; this.wide = false;
    const turn = this.turn = (this.turn || 0) + 1; await Promise.all([within(horseLib.loadRiders?.({ lite: this.low }), 30000), within(props.loadProps?.(), 30000), within(this.fx.ready, 15000)]); if (turn !== this.turn) return;
    this.ready = false; this.unload(); this.def = def; const T = this.track = new Track(def), S = this.scene;
    const env = this.env = buildEnvironment(T, { quality: this.low ? 'low' : 'high' }), th = env.theme || {}; S.add(env.group);
    for (const l of [env.sun, env.hemi]) if (l && !l.parent) env.group.add(l);
    if (env.sun?.target && !env.sun.target.parent) env.group.add(env.sun.target);
    S.fog = env.fog || null; S.background = env.background || null; this.pic.setGrade(env.grade || {}, th.night); this.exposure = (th.exposure ?? 1) * this.pic.g.exposure;
    this.skyDir = env.sunDir?.clone?.() || (env.sun ? env.sun.position.clone().sub(env.sun.target.position).normalize() : new THREE.Vector3(0.4, 0.6, 0.6));
    this.sunDir = this.skyDir.clone(); if (this.sunDir.y < 0.36) { this.sunDir.y = 0; this.sunDir.setLength(Math.sqrt(1 - 0.36 ** 2)); this.sunDir.y = 0.36; } // light a touch steeper than the drawn sun, so shadows stay long but the trail is not all shade
    if (env.sun) env.sun.position.copy(this.sunDir).multiplyScalar(170).add(env.sun.target.position);
    const theme = th.dust ? th : { ...th, dust: '#b08a62', dust2: '#5e4028' }; this.fx.setTheme(theme, env.sun, env.hemi, this.sunDir); this.fx.setFog(S.fog, THREE.ShaderLib.basic.uniforms.air); this.fx.setTrack(T);
    const old = env.group.getObjectByName('pads'); if (old) old.visible = false; // the seams are drawn by fx
    const cold = this.cold = T.surf[0] === 5 || !!env.look?.snow; props.setPropTheme?.({ dust: cold ? '#e8eef6' : theme.dust, amount: cold ? 0.6 : 0.3, light: tmp.copy(this.fx.u.uSunC.value).multiplyScalar(0.6).add(this.fx.u.uSky.value) }); this.setSky();
    this.dressing = props.createRampDressing?.(T); if (this.dressing) S.add(this.dressing.group);
    this.crates = T.boxes.map((b, i) => { const m = obj(props.createCrate()); m.group.position.set(b.x, b.y, b.z); S.add(m.group); return { m, b, k: 1, ph: i * 0.9 }; });
    this.barrels = T.barrels.map((c) => { const m = obj(props.createBarrel()), g = m.group; for (const k of g.children) k.position.y -= 0.56; g.position.set(c.x, c.y + 0.56, c.z); g.rotation.y = (c.s * 7) % 6; S.add(g); return { m, b: c, fly: 0, v: new THREE.Vector3(), w: new THREE.Vector3(), k: 1 }; });
    this.chests = (T.secrets || []).map((c) => { const m = obj(props.createSecret()); m.group.position.set(c.x, c.y, c.z); m.group.rotation.y = c.yaw + Math.PI + 0.5; S.add(m.group); return { m, b: c, k: 1 }; });
    this.wrecks = Array.from({ length: this.low ? 2 : 4 }, () => { const m = props.createWreck(); S.add(m.group); return m; }); this.nextWreck = 0;
    this.hazards = T.hazards.map((h) => ({ h, parts: T.hazardParts(h, 0).map((p) => { const m = obj(p.type === 'cow' ? props.createCow(p.skin) : p.type === 'cart' ? props.createCart() : props.createTrain(p.len)); S.add(m.group); if (p.type === 'train') this.clipTrain(m, h, p); return { m, p, trash: p.trash }; }) }));
    this.ents = new Map(); this.setRiders(riders); this.setViews(this.views.length ? this.views.map((v) => v.spec) : [{ director: true, x: 0, y: 0, w: 1, h: 1 }]);
    this.fill ||= new THREE.PointLight('#ffd9b0', 0, 17, 1.6); this.fill.intensity = th.night ? 26 : 0; if (th.night) S.add(this.fill); else this.fill.removeFromParent(); // lantern glow so riders read at night
    await within(env.ready, 20000); if (turn !== this.turn) return; this.setSky(); await within(this.warm(), 15000); if (turn !== this.turn) return;
    this.fresh = true; this.dim = 1; this.ready = true;
  }
  // Every shader and texture is used once behind the loading screen, so nothing hitches in the race.
  async warm() {
    const S = this.scene, T = this.track, cam = new THREE.PerspectiveCamera(70, 1.6, 0.25, FAR), a = T.at(T.length - 14, {}), items = (props.warmup?.() || []).map(obj); cam.position.set(a.x, a.y + 3, a.z); cam.lookAt(a.x + a.tx * 9, a.y + 1, a.z + a.tz * 9); cam.updateMatrixWorld();
    items.forEach((m, i) => { m.group.position.set(a.x + a.tx * 9 + ((i % 5) - 2) * 2, a.y, a.z + a.tz * 9 + Math.floor(i / 5) * 2); S.add(m.group); }); const h = this.horses[0], full = this.isFull(); if (h) h.m.group.position.set(a.x + a.tx * 8, a.y, a.z + a.tz * 8);
    const go = () => this.pic.draw(this.renderer, S, cam, this.fx, { full, w: 320, h: 200, time: 0, sun: this.env.sun, sunDir: this.skyDir, dark: 1, place: () => { this.renderer.setViewport(0, 0, 2, 2); } });
    try { if (this.env.sun) this.aimSun(cam.position, tmp.set(a.tx, 0, a.tz)); this.renderer.setRenderTarget(this.pic.set(320, 200, full).main); const c = this.renderer.compileAsync(S, cam); this.renderer.setRenderTarget(null); await c; if (S !== this.scene || this.track !== T) return; go(); if (h) { fade(h.m.material, 0.5); go(); fade(h.m.material, 1); } } finally { for (const m of items) free(m); this.renderer.setRenderTarget(null); this.pic.clear(); }
  }
  // Light from the map's own sky when it has one; a simple three-tone dome until then.
  setSky() {
    const e = this.env.environment, S = this.scene; if (e) { S.environment = e; S.environmentIntensity = this.env.environmentIntensity ?? 1; return; }
    const h = this.env.hemi, dome = new THREE.Scene(), top = h?.color || WARM, low = h?.groundColor || top, g = new THREE.SphereGeometry(50, 24, 12), q = g.attributes.position, c = new Float32Array(q.count * 3), d = this.sunDir, sc = this.env.sun?.color || top;
    for (let i = 0; i < q.count; i++) { const y = q.getY(i) / 50, k = smooth(y * 1.5 + 0.5), s = Math.max(0, (q.getX(i) * d.x + q.getY(i) * d.y + q.getZ(i) * d.z) / 50) ** 12 * 6; ['r', 'g', 'b'].forEach((n, j) => { c[i * 3 + j] = lerp(low[n] * 0.45, top[n], k) + sc[n] * s; }); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }); dome.add(new THREE.Mesh(g, m)); const pm = new THREE.PMREMGenerator(this.renderer); this.dome?.dispose(); this.dome = pm.fromScene(dome, 0.03); pm.dispose(); g.dispose(); m.dispose(); S.environment = this.dome.texture; S.environmentIntensity = 0.55;
  }
  unload() {
    if (!this.track) return; for (const c of [...this.crates, ...this.barrels, ...this.chests]) free(c.m); for (const w of this.wrecks) free(w); for (const z of this.hazards) for (const p of z.parts) { free(p.m); p.trash?.forEach((m) => m.dispose()); } for (const e of this.ents.values()) free(e.m); this.ents.clear();
    this.clearRiders(); this.dressing?.dispose(); this.fx.clearTrack(); this.scene.environment = null; this.env.dispose?.(); this.env.group.removeFromParent(); this.track = null;
  }
  clearRiders() { for (const h of this.horses) { free(h.m); if (h.loco) free(h.loco); h.tag.material.map.dispose(); h.tag.material.dispose(); h.tag.removeFromParent(); } this.horses = []; }
  setRiders(riders) {
    this.clearRiders(); this.riders = riders;
    this.horses = riders.map((r, i) => { const look = r.look ?? i, m = horseLib.createHorse(look), tag = nameTag(r.name || RIDERS[look].name, RIDERS[look].color); this.scene.add(m.group, tag); return { m, look, tag, ground: 0, slope: 0, bank: 0, bankR: 0, loco: null, vx: 0, vz: 0, ropeT: 0, mark: 0, trail: null, kind: 0 }; });
    this.shadowFlags();
  }
  // The night train slides out of one rock portal and into the other, so trim it at both mouths.
  clipTrain(m, h, p) {
    const rx = -Math.cos(h.yaw), rz = Math.sin(h.yaw), n = new THREE.Vector3(rx, 0, rz), c = new THREE.Vector3(h.x, 0, h.z), lim = p.span + 3, planes = [new THREE.Plane(n.clone().negate(), c.dot(n) + lim), new THREE.Plane(n.clone(), -c.dot(n) + lim)], seen = new Map();
    m.group.traverse((o) => { if (!o.material) return; const f = (x) => { if (!seen.has(x)) { const k = x.clone(); k.onBeforeCompile = x.onBeforeCompile; k.customProgramCacheKey = x.customProgramCacheKey; k.clippingPlanes = planes; seen.set(x, k); } return seen.get(x); }; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); }); p.trash = [...seen.values()];
  }

  // ---- Views ----
  isFull() { return !this.low && this.views.length <= 2; }
  setViews(list) {
    const old = this.views; this.views = list.map((s) => old.find((v) => v.spec.racer !== undefined && v.spec.racer === s.racer) || (s.director && old.find((v) => v.spec.director)) || { cam: new THREE.PerspectiveCamera(62, 1.6, 0.25, FAR), s: null }); this.views.forEach((v, i) => { v.spec = list[i]; });
    const was = old[0]; if (this.ready && !this.fresh && this.world && was?.s && !was.spec.director && list[0]?.director) { const v = this.views[0]; this.camera(v, this.world, this.poses, 0.016); v.s.from = { t: 0, pos: was.cam.position.clone(), at: was.s.at.clone(), fov: was.cam.fov }; }
    const shadows = this.isFull(), size = list.length > 1 ? 2048 : 3072; this.lite = list.length >= 5 || this.low; this.fx.dens = this.low ? 0.4 : list.length >= 5 ? 0.45 : list.length > 2 ? 0.7 : 1;
    if (this.env?.sun) { const s = this.env.sun; s.castShadow = shadows; this.renderer.shadowMap.enabled = shadows; if (shadows) { const c = s.shadow.camera; c.left = c.bottom = -SHADOW; c.right = c.top = SHADOW; c.near = 5; c.far = 330; c.updateProjectionMatrix(); if (s.shadow.mapSize.x !== size) { s.shadow.mapSize.set(size, size); s.shadow.map?.dispose(); s.shadow.map = null; } s.shadow.bias = -0.0004; s.shadow.normalBias = 0.035; s.shadow.intensity = 0.94; } }
    this.fx.shadows.material.opacity = shadows ? 0.42 : 0.8; this.shadowFlags(); this.resize(true);
  }
  shadowFlags() { for (const h of this.horses) h.m.group.traverse((k) => { if (k.isMesh) k.castShadow = true; }); }
  resize(force) {
    const w = this.canvas.clientWidth || this.canvas.width || 2, h = this.canvas.clientHeight || this.canvas.height || 2; if (!force && w === this.w && h === this.h && this.ratio === this.setR) return;
    this.pic.clear(); this.w = w; this.h = h; this.setR = this.ratio; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false);
    for (const v of this.views) { v.cam.aspect = Math.max(0.2, (v.spec.w * w) / (v.spec.h * h)); }
  }

  // ---- Set shots for the menus ----
  /** Move the camera to a named shot: 'menu' | 'trails' | 'lobby' | 'results' hold on every watching view until changed;
   *  'finish' pulls racing views out to the side-on tracking shot; 'grid' and null hand back to the automatic cameras.
   *  `dur` seconds (0.4..2.5) eased from wherever each camera is now; instant under prefers-reduced-motion. */
  cine(name, { dur = 0.8 } = {}) {
    const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; this.shotName = ['menu', 'trails', 'lobby', 'results'].includes(name) ? name : null; this.wide = name === 'finish';
    for (const v of this.views) { const s = v.s; if (!s || (v.spec.racer !== undefined && name !== 'finish')) continue; s.ct = 0; s.snap = true; s.cutT = Math.max(s.cutT || 0, 3); s.from = calm || !dur ? null : { t: 0, d: dur, pos: v.cam.position.clone(), at: (s.lookAt || s.at).clone(), fov: v.cam.fov }; }
  }
  // The held menu shots. `aside` pushes the subject across the frame to leave room for words.
  held(s, world, poses, dt) {
    const name = this.shotName, R = world.racers, lead = R.reduce((a, r) => ((r.place || 9) < (a.place || 9) ? r : a), R[0]), p = poses[lead.i]; s.ct = (s.ct || 0) + dt; s.blur = 0; s.roll = 0; s.veil = Math.max(0, (s.veil || 0) - dt * 2.2);
    let turn, dist, h, fov, aside = 0, ay = 1.7;
    if (name === 'menu') { turn = 2.35 + Math.sin(s.ct * 0.09) * 0.55; dist = 9.5; h = 1.5; fov = 44; aside = 0.36; }
    else if (name === 'results') { turn = -2.3 + s.ct * 0.07; dist = 7.5; h = 1.15; fov = 42; aside = -0.42; }
    else if (name === 'lobby') { turn = 0.9 + Math.sin(s.ct * 0.07) * 0.35; dist = 13; h = 2.6; fov = 46; }
    else { turn = s.ct * 0.045; dist = 46; h = 26; fov = 52; ay = 0; }
    s.cy = s.snap ? p.y : damp(s.cy ?? p.y, p.y, 3, dt); s.cyaw = s.snap ? p.vyaw : dampA(s.cyaw ?? p.vyaw, p.vyaw, 1.2, dt); s.snap = false;
    this.around(s.pos, { x: p.x, y: s.cy, z: p.z, yaw: s.cyaw }, turn, dist, h); if (name !== 'trails') this.clear(s.pos, lead, 0.8);
    s.at.set(p.x, s.cy + ay, p.z); if (aside) { const fx = s.at.x - s.pos.x, fz = s.at.z - s.pos.z, k = aside * Math.tan((fov * Math.PI) / 360) * 1.3; s.at.x += fz * k; s.at.z -= fx * k; }
    return fov;
  }

  // ---- Per frame ----
  update(world, poses, dt, events = []) {
    if (!this.ready || !this.track || this.lost) return; dt = Math.min(dt, 0.1); if (!Array.isArray(poses)) poses = poses.out; const t0 = performance.now();
    this.time += dt; this.dim = Math.max(0, (this.dim || 0) - dt * 1.6); this.world = world; this.poses = poses; const fx = this.fx, T = this.track; fx.update(dt); fx.beginFrame();
    for (let i = 0; i < this.horses.length; i++) if (world.racers[i]) this.syncHorse(this.horses[i], world.racers[i], poses[i], world, dt);
    this.syncProps(world, dt); for (const e of events) this.event(e, world, poses);
    for (const h of this.horses) if (h.lasso) { const a = h.lasso; fx.rope(a[0], a[1], a[2], a[3], a[4], a[5], this.time, h.ropeT / 0.28); }
    this.haze = (this.haze || 0) + dt * (this.lite ? 1.5 : 5) * (this.def.sky?.weather === 'dust' ? 3 : 1); while (this.haze > 1) { this.haze--; const v = this.views[Math.floor(Math.random() * this.views.length)], r = v && world.racers[v.spec.racer ?? v.s?.tgt ?? 0]; if (!r) continue; const o = T.along(r.path | 0, r.s, 24 + Math.random() * 75, 0, loc); if (o.kind === 2) continue; const d = sp2(o.hw + 5); fx.drift(o.x - o.tz * d, o.y + o.bank * d, o.z + o.tx * d, 2.4, -1.4, o.surf); }
    fx.endFrame(); for (const v of this.views) this.camera(v, world, poses, dt);
    this.env.update?.(world.phase === 'count' ? this.time : world.time, dt, this.views[0]?.cam, this.renderer); if (this.env.environment && this.scene.environment !== this.env.environment) this.setSky();
    const fl = this.env.flash || 0; fx.u.uFlash.value = fl; this.renderer.toneMappingExposure = this.exposure * (1 + fl * 0.5); this.fresh = false; this.cpu = performance.now() - t0; this.lastDt = dt;
  }

  syncHorse(h, r, p, world, dt) {
    const fx = this.fx, T = this.track, P = T.pathOf(r) || T, g = h.m.group, train = r.trainT > 0, o = P.locate(p.x, p.z, r.idx | 0, loc, 6), gy = P.ground(o), surf = r.surf ?? o.surf;
    h.kind = o.kind; h.ground = gy; h.bank = damp(h.bank, o.bank, 10, dt);
    const dy = wrapAngle(p.yaw - o.yaw), fwd = Math.cos(dy), side = -Math.sin(dy); const slopeF = o.slope * fwd + o.bank * side, bankR = o.bank * fwd - o.slope * side; h.slope = slopeF; h.bankR = bankR;
    const vx = h.vx = Math.sin(p.vyaw) * r.speed, vz = h.vz = Math.cos(p.vyaw) * r.speed, boost = r.boostT > 0 || r.lassoT > 0 || train, level = r.charge >= DRIFT_LV[2] ? 3 : r.charge >= DRIFT_LV[1] ? 2 : r.charge >= DRIFT_LV[0] ? 1 : 0, air = r.air > 0.02 && p.y > gy + 0.12;
    g.position.set(p.x, p.y, p.z); g.rotation.set(air ? clamp(-r.vy * 0.02, -0.3, 0.25) : -Math.atan(slopeF), p.yaw, air ? 0 : -Math.atan(bankR), 'YXZ'); // tilt with the hill; the horse adds its own lean on top
    const near = this.near(p.x, p.z), id0 = r.item ? ITEMS[r.item]?.id : null, st = h.state || (h.state = {});
    Object.assign(st, { speed: r.speed, steer: r.steer, drift: r.drift, level: r.drift ? level : 0, boost, air: r.air, trick: r.trick, spinT: r.spinT, spinK: r.spinK, stumbT: r.stumbT || 0, starT: r.starT, trainT: r.trainT, wisT: r.wisT || 0, invT: r.invT || 0, item: id0, roped: r.roped, lasso: r.lassoT > 0, finished: r.finT > 0, place: r.place, time: this.time, armed: r.armed, slide: r.slide, turn: r.turn, fly: r.fly, vy: r.vy, swerve: r.swerve, fallT: r.fallT, slip: wrapAngle(p.yaw - p.vyaw) });
    h.m.detail?.(this.views.length <= 2 && this.close(p.x, p.z) < 25); h.m.animate(st, dt); const id = r.trail ? id0 : null; if (id !== h.trail) { h.trail = id; h.m.setTrailItem?.(id); }
    if (train && !h.loco) { h.loco = obj(props.createLoco(h.look)); this.scene.add(h.loco.group); } // Iron Horse swap
    if (train !== !!h.wasTrain) { h.wasTrain = train; for (let i = fx.n(12); i--;) fx.smoke(p.x + sp2(1.5), p.y + 1 + Math.random(), p.z + sp2(1.5), vx * 0.7 + sp2(4), vz * 0.7 + sp2(4), i % 3 === 0, 1.2); }
    if (h.loco) { h.loco.group.visible = train; if (train) { h.loco.group.position.copy(g.position); h.loco.group.rotation.copy(g.rotation); h.loco.animate?.(st, dt); const f = Math.sin(p.yaw), c = Math.cos(p.yaw); if (near) { for (let i = fx.n(dt * 70); i--;) fx.smoke(p.x + f * 1.4, p.y + 3.3, p.z + c * 1.4, vx * 0.8, vz * 0.8, i % 2); fx.boost(p.x - f * 1.5, p.y, p.z - c * 1.5, vx, vz, true, surf); } } }
    g.visible = !train; const prot = r.invT > 0 && r.spinT <= 0 && !(r.starT > 0) && world.phase === 'race', glow = r.starT > 0 ? 0.22 + Math.sin(this.time * 9) * 0.08 : prot ? Math.max(0, Math.sin(this.time * 13)) * 0.16 : r.wisT > 0 ? 0.05 : 0, em = h.m.material?.emissive; if (em) em.copy(WARM).multiplyScalar(glow); // a warm pulse while nobody can touch you; the horse itself stays solid
    fx.shadow(p.x, gy, p.z, p.yaw, train ? 3.2 : 1.7, train ? 6 : 3.4, slopeF, bankR, clamp(1 - (p.y - gy) * 0.09, 0.45, 1));

    const fxX = Math.sin(p.yaw), fxZ = Math.cos(p.yaw), rx = -fxZ, rz = fxX, grounded = !air, noMark = surf === 2 || surf === 3 || surf === 4 || surf === 8, pace = r.speed / TOP;
    if (!near || train) { h.lasso = null; return; }
    if (this.cold) { const b = h.m.breath, k = b?.strength ?? 0; if (b?.left && k > 0.05) { h.puff = (h.puff || 0) + dt * 26 * k; while (h.puff > 1) { h.puff--; const n = Math.random() < 0.5 ? b.left : b.right; fx.breath(n.x, n.y, n.z, vx, vz, b.dir.x, b.dir.y, b.dir.z, k); } } }
    if (grounded && r.speed > 4 && h.m.strikes) for (let i = 0; i < 4; i++) if (h.m.strikes & (1 << i)) {
      const q = h.m.hooves[i], pw = clamp(pace, 0.3, 1.45) * (this.lite ? 0.8 : 1); fx.hoof(q.x, gy, q.z, vx, vz, pw, surf);
      if (!noMark) { const ph = P.locate(q.x, q.z, o.near, loc3, 4); fx.mark(0, q.x, P.surface(ph.s, ph.d), q.z, fxX, slopeF, fxZ, bankR, 0.27, 0.31, 14); }
    }
    if (grounded && r.speed > 12) { h.wake = (h.wake || 0) + dt * (this.lite ? 13 : 24) * fx.dens * clamp(pace, 0.4, 1.4); while (h.wake > 1) { h.wake--; const b = 1.2 + Math.random() * 0.7; fx.wake(p.x - fxX * b, gy, p.z - fxZ * b, vx, vz, rx, rz, clamp(pace, 0.6, 1.25), surf); } }
    if (r.drift && grounded) { // hooves digging a furrow and throwing dirt to the outside
      const s = -r.drift, amt = clamp(dt * 60, 0.3, 2) * 0.75; for (const b of [-1.05, 0.75]) fx.slide(p.x + fxX * b + rx * s * 0.35, gy, p.z + fxZ * b + rz * s * 0.35, vx, vz, rx * s, rz * s, level, amt * (b < 0 ? 1 : 0.55), surf);
      h.mark += r.speed * dt; if (h.mark > 0.9 && !noMark) { h.mark = 0; for (const e of [-0.35, 0.35]) fx.mark(1, p.x - fxX * 0.9 + rx * e, gy, p.z - fxZ * 0.9 + rz * e, Math.sin(p.vyaw), slopeF, Math.cos(p.vyaw), bankR, 0.3, 1.3, 11); }
    }
    // Riding a seam: its light tears off the hooves, and clings on for a moment after.
    let seam = false; if (grounded) for (const q of T.paths[r.path | 0]?.own.pads || []) { const ds = T.paths[r.path | 0].delta(q.s, r.s); if (ds > -1 && ds < (q.len || 12) && Math.abs(r.d - q.d) < q.w + 0.6) { seam = true; break; } }
    h.glint = seam ? 1 : Math.max(0, (h.glint || 0) - dt * 0.9); if (h.glint > 0 && grounded && h.m.hooves) { const k = h.glint * h.glint * (this.lite ? 0.6 : 1); h.gk = (h.gk || 0) + dt * 60; while (h.gk > 1) { h.gk--; for (let i = 0; i < 4; i++) { const q = h.m.hooves[i]; fx.stream(q.x, Math.max(gy, q.y - 0.15), q.z, vx, vz, k * 0.45); } } }
    if (r.boostT > 0 && r.spinT <= 0 && grounded) { h.bst = (h.bst || 0) + dt * 60; while (h.bst > 1) { h.bst--; fx.boost(p.x - fxX * 1.3, gy, p.z - fxZ * 1.3, vx, vz, r.boostV > 12, surf); } }
    if (r.draft > 0) for (let i = fx.n(dt * 45); i--;) fx.gust(p.x, p.y, p.z, vx, vz, rx, rz);
    if (r.starT > 0) fx.star(p.x, p.y, p.z, vx, vz);
    if (r.stumbT > 0 && grounded) fx.slide(p.x + fxX, gy, p.z + fxZ, vx, vz, rx * sp2(0.5), rz * sp2(0.5), 0, 0.7, surf);
    if (r.spinT > 0 && grounded && r.speed > 3) for (const e of [-0.4, 0.4]) fx.slide(p.x + fxX * 0.7 + rx * e, gy, p.z + fxZ * 0.7 + rz * e, vx, vz, fxX * 0.5 + rx * e, fxZ * 0.5 + rz * e, 0, 0.55, surf); // hooves braced, skidding
    const t = r.lassoT > 0 && this.poses[r.lassoTo | 0]; h.ropeT = t ? h.ropeT + dt : 0; const hd = h.m.hand?.y ? h.m.hand : tmp.set(p.x + rx * 0.35, p.y + 2.75, p.z + rz * 0.35); h.lasso = t ? [hd.x, hd.y, hd.z, t.x, t.y + 2.05, t.z] : null;
  }
  close(x, z) { let d = 1e9; for (const v of this.views) d = Math.min(d, Math.hypot(v.cam.position.x - x, v.cam.position.z - z)); return d; }
  near(x, z) { return this.fresh || this.close(x, z) < 160; }

  syncProps(world, dt) {
    const fx = this.fx, T = this.track, t = this.time;
    this.crates.forEach((c, i) => { const g = c.m.group, up = !(world.boxT[i] > 0); c.k = up ? Math.min(1, c.k + dt * 2.6) : 0; const k = c.k, far = this.close(c.b.x, c.b.z); g.visible = k > 0.01 && far < 230; if (!g.visible) return; g.scale.setScalar(smooth(k) * (k < 1 ? 1 + Math.sin(k * Math.PI) * 0.3 : 1)); g.position.y = c.b.y + 0.98 + Math.sin(t * 2 + c.ph) * 0.1; g.rotation.y = t * 0.7 + c.ph; c.m.animate?.(t, dt); if (far < 90) fx.shadow(c.b.x, c.b.y, c.b.z, 0, 1.7, 1.7, 0, 0, k * 0.9); });
    this.barrels.forEach((b, i) => { const g = b.m.group, up = !(world.barrelT[i] > 0);
      if (b.fly > 0) { b.fly -= dt; b.v.y -= 24 * dt; g.position.addScaledVector(b.v, dt); g.rotation.x += b.w.x * dt; g.rotation.z += b.w.z * dt; if (b.fly <= 0 || (g.position.y < b.b.y + 0.5 && b.v.y < 0)) { b.fly = 0; const w = this.wrecks[this.nextWreck++ % this.wrecks.length]; w.burst(g.position.x, b.b.y, g.position.z, b.v.x, b.v.z); fx.splinters(g.position.x, b.b.y, g.position.z, b.v.x, b.v.z, 26); fx.poof(g.position.x, b.b.y, g.position.z, undefined, 0.8); b.k = 0; } g.visible = b.fly > 0; return; }
      if (!up) { b.k = 0; g.visible = false; return; } if (b.k < 1) { if (b.k === 0) { g.position.set(b.b.x, b.b.y + 0.56, b.b.z); g.rotation.set(0, i, 0); } b.k = Math.min(1, b.k + dt * 3); g.scale.setScalar(Math.max(0.01, smooth(b.k))); } const far = this.close(b.b.x, b.b.z); g.visible = far < 260; if (far < 90) fx.shadow(b.b.x, b.b.y, b.b.z, 0, 1.6, 1.6, 0, 0, 1); });
    for (const w of this.wrecks) w.animate(dt);
    this.chests.forEach((c, i) => { const up = !(world.secretT?.[i] > 0), g = c.m.group; c.k = up ? Math.min(1, c.k + dt * 2) : 0; const far = this.close(c.b.x, c.b.z); g.visible = c.k > 0.01 && far < 200; if (!g.visible) return; g.scale.setScalar(smooth(c.k)); fx.shadow(c.b.x, c.b.y, c.b.z, c.b.yaw, 2.2, 1.8, 0, 0, 1); if (far < 120 && Math.random() < dt * 5) fx.star(c.b.x + sp2(0.4), c.b.y - 0.3, c.b.z + sp2(0.4), 0, 0); });
    for (const z of this.hazards) { const parts = T.hazardParts(z.h, world.time); z.parts.forEach((q, i) => { const p = parts[i], g = q.m.group;
      if (p.type === 'train') { const front = p.front < p.span ? p.front : p.back + p.len; g.visible = p.running; if (p.running) { const rx = -Math.cos(z.h.yaw), rz = Math.sin(z.h.yaw); g.position.set(z.h.x + rx * front, z.h.y, z.h.z + rz * front); g.rotation.y = p.yaw; q.m.animate?.(p, dt); if (!this.near(z.h.x, z.h.z)) return; if (Math.abs(front - 3) < p.span) for (let k = fx.n(dt * 60); k--;) fx.smoke(z.h.x + rx * (front - 2.5), z.h.y + 5, z.h.z + rz * (front - 2.5), rx * 14, rz * 14, k % 3 === 0, 1.6); for (let k = fx.n(dt * 40); k--;) { const d = p.back + Math.random() * (p.front - p.back); fx.wake(z.h.x + rx * d, z.h.y, z.h.z + rz * d, rx * 20, rz * 20, -rz, rx, 1.1, 0); } } return; }
      g.position.set(p.x, p.y, p.z); g.rotation.y = q.yaw = q.yaw === undefined ? p.yaw : dampA(q.yaw, p.yaw, 6, dt); const far = this.close(p.x, p.z), k = p.scale ?? 1; g.visible = k > 0.05 && far < 260; g.scale.setScalar(Math.max(0.05, k)); if (!g.visible) return; q.m.animate?.(p, dt); if (far > 90) return;
      fx.shadow(p.x, p.y, p.z, p.yaw, 1.9, 3.2, 0, 0, k); if (p.type === 'cart' && Math.random() < dt * 25) { const f = Math.sin(p.yaw), c = Math.cos(p.yaw); fx.sparks(p.x - f, p.y, p.z - c, f * 11, c * 11, 3); } else if (p.type === 'cow' && Math.random() < dt * 2) fx.poof(p.x, p.y - 0.4, p.z, undefined, 0.12); }); }
    const live = new Set();
    for (const e of world.ents) { live.add(e.id); let v = this.ents.get(e.id); if (!v || v.type !== e.type) { if (v) free(v.m); v = { type: e.type, m: obj(props.createEntity(e.type)), a: 0, x: 0, z: 0 }; this.scene.add(v.m.group); this.ents.set(e.id, v); }
      const Q = T.paths[e.path | 0] || T, p = Q.place(e.s, e.d), g = v.m.group, ty = p.y + e.h; if (!v.a) { v.x = p.x; v.z = p.z; } const vx = (p.x - v.x) / Math.max(dt, 0.004), vz = (p.z - v.z) / Math.max(dt, 0.004); v.a++; v.x = p.x; v.z = p.z; g.position.set(p.x, ty, p.z); const herd = e.type === E.HORDE, yaw = e.vs || e.vd ? p.yaw - Math.atan2(e.vd, Math.max(1, Math.abs(e.vs))) * (herd ? 0.4 : 1) : p.yaw, o = Q.at(e.s, loc3), surf = o.surf; g.rotation.set(herd ? -Math.atan(o.slope) : 0, yaw, 0, 'YXZ'); v.m.animate?.(e, dt); const near = this.near(p.x, p.z), S = Math.sin(yaw), C = Math.cos(yaw);
      if (herd) { for (const b of v.m.members || []) { const q = b.group.position, x = p.x + C * q.x + S * q.z, z = p.z - S * q.x + C * q.z; fx.shadow(x, p.y, z, yaw, 1.7, 3, 0, 0, 1); if (near && Math.random() < dt * 14 * fx.dens) { fx.wake(x, p.y, z, S * e.vs, C * e.vs, -C, S, 1.25, surf); fx.hoof(x, p.y, z, S * e.vs, C * e.vs, 1.2, surf); } } if (near) for (const w of this.views) if (w.s && w.cam.position.distanceTo(g.position) < 35) w.s.shake = Math.max(w.s.shake, 0.12); continue; }
      fx.shadow(p.x, p.y, p.z, p.yaw, e.type === E.DEVIL ? 4 : 1.5, e.type === E.DEVIL ? 4 : 1.5, 0, 0, 1); if (!near) continue;
      if (e.type === E.DEVIL) fx.devil(p.x, p.y, p.z, vx, vz); else if (e.type === E.TNT) fx.fuse(p.x, ty + 0.9, p.z); else if (e.type === E.TUMBLE) { if (Math.random() < 0.3) fx.poof(p.x, p.y - 0.4, p.z, undefined, 0.1); } else if (e.type === E.SHOE) fx.sparks(p.x, ty + 0.85, p.z, vx * 0.6, vz * 0.6, 1.2); }
    for (const [id, v] of this.ents) if (!live.has(id)) { free(v.m); this.ents.delete(id); }
  }

  event(e, world, poses) {
    const fx = this.fx, h = this.horses[e.i], p = poses[e.i], R = world.racers[e.i], x = p?.x ?? e.x, y = p?.y ?? e.y, z = p?.z ?? e.z, vx = h?.vx || 0, vz = h?.vz || 0, surf = R?.surf || 0, gy = h?.ground ?? y, mine = (f, who = e.i) => { for (const v of this.views) if (v.spec.racer === who && v.s) f(v.s); }, jolt = (s, k) => { s.shake = Math.max(s.shake, k); };
    const quake = (rad, k, ex = e.x, ez = e.z) => { for (const v of this.views) if (v.s) { const d = Math.hypot(v.cam.position.x - ex, v.cam.position.z - ez); if (d < rad) jolt(v.s, k * (1 - d / rad)); } }; if (h && e.i >= 0 && !this.near(x, z)) return;
    switch (e.type) {
      case 'kick': fx.blast(x - Math.sin(p.yaw), gy, z - Math.cos(p.yaw), vx, vz, 1, surf); mine((s) => { s.kick = 1; jolt(s, 0.42); s.dipV += 2.6; }); break;
      case 'boost': { const soft = e.k === 'pad' || e.k === 'clear' || e.k === 'draft' || e.k === 'sling'; fx.boostPop(x, gy, z, vx, vz, e.k === 'slide' ? e.lv || 1 : soft ? 1 : 2, surf, e.k === 'pad'); mine((s) => { s.kick = Math.max(s.kick, soft ? 0.5 : 0.85); jolt(s, 0.22); }); break; }
      case 'charge': fx.sparks(x, gy, z, vx, vz, 6 + (e.lv || 1) * 6); break;
      case 'hop': fx.poof(x, y - 0.3, z, undefined, 0.35); break;
      case 'jump': fx.land(x, gy, z, vx, vz, 0.4, surf); break;
      case 'land': { const k = clamp(e.v ?? 0.5, 0.1, 1); fx.land(x, gy, z, vx, vz, 0.55 + k * 0.9 + (e.big ? 0.35 : 0), surf); mine((s) => { s.dip = -0.4 - 0.7 * k; s.dipV = -3.5 * k; jolt(s, 0.12 + 0.28 * k); }); break; }
      case 'fall': mine((s) => jolt(s, 0.3)); if (e.k === 'river') fx.splash(x, y, z, vx, vz, 2.4); else fx.poof(x, y + 0.5, z, undefined, 1.2); break;
      case 'back': fx.poof(x, y + 0.3, z, undefined, 0.8); mine((s) => { s.init = true; s.veil = 1; }); break;
      case 'drift': fx.blast(x, gy, z, vx, vz, 0.35, surf); break;
      case 'trick': break; // style only: horse and rider carry it
      case 'clear': fx.clean(x, y + 0.4, z, vx * 0.8, vz * 0.8, surf); break;
      case 'bump': fx.impact(x, y, z, vx, vz, clamp((e.v || 8) / 18, 0.4, 1.2)); mine((s) => jolt(s, clamp((e.v || 8) / 45, 0.12, 0.5))); break;
      case 'clash': { const q = poses[e.j]; if (q) fx.impact((x + q.x) / 2, y + 0.4, (z + q.z) / 2, vx, vz, clamp((e.v || 4) / 12, 0.35, 0.9)); mine((s) => jolt(s, 0.14)); break; }
      case 'box': { const b = this.track.boxes[e.b]; if (b) fx.shatter(b.x, b.y + 0.4, b.z, vx, vz); break; }
      case 'splash': { const mud = e.k === 'mud'; fx.splash(x, gy, z, vx, vz, mud ? 1.4 : 2.2, mud); mine((s) => jolt(s, 0.12)); break; }
      case 'secret': { const c = this.track.secrets[e.k]; if (c) fx.gold(c.x, c.y, c.z, vx, vz); mine((s) => { s.kick = 1; jolt(s, 0.25); }); break; }
      case 'shot': { const g = e.k === 'shotgun', q = e.to >= 0 ? poses[e.to] : null; h?.m.shoot?.(); const m = h?.m.muzzle?.y ? h.m.muzzle : tmp.set(x, y + 1.9, z); fx.shot(m.x, m.y, m.z, q?.x ?? e.tx, q ? q.y + 1.7 : e.ty, q?.z ?? e.tz, vx, vz, { shotgun: g, hit: !!q, floor: gy }); mine((s) => { jolt(s, g ? 0.55 : 0.22); s.dipV += g ? 2 : 0.8; }); if (q) mine((s) => jolt(s, 0.3), e.to); break; }
      case 'unhorsed': fx.land(x, gy, z, vx, vz, 1.6, surf); fx.poof(x, y + 1, z, undefined, 1.4); quake(30, 0.6, x, z); mine((s) => { s.hit = 1; jolt(s, 1); s.dip = -1; }); break;
      case 'hit': quake(30, 0.5, x, z); mine((s) => { s.hit = 1; jolt(s, 0.9); }); fx.impact(x, y + 0.5, z, vx, vz, 1.6); fx.land(x, gy, z, vx * 0.5, vz * 0.5, 1.1, surf); break;
      case 'block': fx.impact(x, y, z, vx, vz, 1.3); break;
      case 'boom': fx.explode(e.x, e.y, e.z); quake(75, 1.3); break;
      case 'poof': fx.poof(e.x, e.y, e.z); break;
      case 'stumble': fx.land(x, gy, z, vx, vz, 0.8, surf); if (e.by === undefined) fx.splinters(x, y, z, vx, vz, 12); mine((s) => { jolt(s, 0.55); s.dip = -0.7; }); break;
      case 'barrel': { const b = this.barrels[e.c]; if (!b) break; fx.impact(b.b.x, b.b.y, b.b.z, vx, vz, 1); mine((s) => jolt(s, 0.35)); if (b.fly <= 0) { const a = sp2(0.5); b.fly = 0.55; b.m.group.visible = true; b.v.set(vx * 0.95 - vz * a * 0.5, 5 + Math.random() * 2, vz * 0.95 + vx * a * 0.5); b.w.set(9 + Math.random() * 6, 0, sp2(7)); } break; }
      case 'use': { const id = ITEMS[e.item]?.id; if (id === 'star') fx.boostPop(x, gy, z, vx, vz, 3, surf); else if (id && id !== 'sixshooter' && id !== 'shotgun') fx.poof(x, y + 0.5, z, undefined, 0.5); break; }
      case 'buck': fx.land(x, gy, z, 0, 0, 0.7, surf); break;
      case 'finish': fx.confetti(x + Math.sin(p?.yaw || 0) * 6, y + 1.5, z + Math.cos(p?.yaw || 0) * 6, e.place === 1 ? 150 : 70); break;
      case 'go': for (const r of world.racers) fx.land(r.x, r.y, r.z, 0, 0, 0.9, r.surf || 0); for (const v of this.views) if (v.s) v.s.shake = 0.25; break;
    }
  }

  // ---- Cameras ----
  camera(v, world, poses, dt) {
    const s = v.s || (v.s = { yaw: 0, y: 0, dist: 6, swing: 0, look: 0, fov: 62, kick: 0, shake: 0, dip: 0, dipV: 0, hit: 0, roll: 0, pitch: 0, orbit: 0, bob: 0, blur: 0, init: true, cutT: 0, pos: new THREE.Vector3(), at: new THREE.Vector3() });
    s.kick = Math.max(0, s.kick - dt * 1.3); s.shake = Math.min(1.3, s.shake * Math.exp(-5.5 * dt)); s.hit = Math.max(0, s.hit - dt * 1.4); s.dipV += (-s.dip * 170 - s.dipV * 17) * dt; s.dip += s.dipV * dt;
    const i = v.spec.racer, r = i !== undefined ? world.racers[i] : null, cam = v.cam, pos = s.pos, at = s.at; let fov = 62, roll = 0;
    let eye = pos, look = at;
    if (!r) fov = this.shotName && world.racers.length ? this.held(s, world, poses, dt) : this.director(v, s, world, poses, dt); else {
      const p = poses[i], h = this.horses[i]; this.chase(s, r, p, h, dt); fov = s.fov; roll = s.roll;
      if (r.finT || this.wide) { // the race is run: swing out from behind to a side-on tracking shot, and stay with them
        s.orbit += dt; const k = smooth(s.orbit / 3.2); s.side ||= r.d > 0 ? -1 : 1;
        this.around(tmp, p, s.side * k * (1.45 + Math.sin(s.orbit * 0.22) * 0.25), lerp(s.dist, 7.4, k), lerp(2.5, 1.45, k)); this.clear(tmp, r, 0.8); const f = Math.sin(p.yaw), c = Math.cos(p.yaw); tmp2.set(p.x + f * 1.2, p.y + 1.75, p.z + c * 1.2);
        const w = smooth(s.orbit / 0.9); pos.lerp(tmp, w); at.lerp(tmp2, w); fov = lerp(fov, 46, k); roll *= 1 - w;
      } else { s.orbit = 0; s.side = 0; if (world.phase === 'count') fov = this.intro(s, world.count, r, p, fov); else s.veil = r.fallT > 0 && r.fallT < 0.3 ? 1 - r.fallT / 0.3 : Math.max(0, (s.veil || 0) - dt * 2.4); } // a fall ends in a short dip, not a jump cut
    }
    if (s.from) { // ease from wherever the camera was (leaving the saddle, or a new menu shot) instead of jumping
      const f = s.from, d = f.d || 2.6, k = smooth((f.t += dt) / d); if (k >= 1) s.from = null; else { eye = tmp.copy(f.pos).lerp(pos, k); look = tmp2.copy(f.at).lerp(at, k); eye.y += Math.sin(k * Math.PI) * Math.min(3, d); s.veil = 0; fov = lerp(f.fov, fov, k); } }
    (s.lookAt ||= new THREE.Vector3()).copy(look);
    const a = s.shake, t = this.time, q = r && !r.finT ? s.rumble || 0 : 0; cam.position.copy(eye); if (a > 0.004) { cam.position.x += Math.sin(t * 41) * a * 0.17; cam.position.y += Math.sin(t * 47 + 1) * a * 0.2; cam.position.z += Math.sin(t * 37 + 2) * a * 0.17; }
    if (q) { cam.position.x += (Math.sin(t * 29) + Math.sin(t * 17.3)) * q * 0.5; cam.position.y += (Math.sin(t * 33 + 2) + Math.sin(t * 21.7)) * q * 0.6; }
    cam.up.set(0, 1, 0); cam.lookAt(look); cam.rotateZ(roll + Math.sin(t * 31) * a * 0.022);
    const H = 59 * (Math.PI / 180), need = (2 * Math.atan(Math.tan(H / 2) / cam.aspect) * 180) / Math.PI; cam.fov = Math.min(98, Math.max(fov, Math.min(need, 80) + (fov - 62) * 0.7)); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); s.init = false;
  }
  chase(s, r, p, h, dt) {
    const T = this.track, P = T.pathOf(r) || T, pid = r.path | 0, boost = r.boostT > 0 || r.trainT > 0 || r.starT > 0, sp = r.speed / TOP, many = Math.sqrt(this.views.length);
    if (s.init || Math.hypot(p.x - (s.px ?? p.x), p.z - (s.pz ?? p.z)) > 14) { s.yaw = p.vyaw; s.y = p.y; s.dist = 5; s.swing = s.look = s.roll = s.airK = s.hang = s.wide = 0; } s.px = p.x; s.pz = p.z;
    // How far off the ground, and whether we are at the top of a big jump. Only the picture changes; the race never slows.
    const here = P.locate(p.x, p.z, r.idx | 0, loc3, 6), high = r.air > 0 ? clamp((p.y - P.ground(here) - 0.7) / (r.fly === 2 ? 2.4 : 3.6), 0, 1) * smooth((r.air - 0.12) / 0.4) : 0;
    s.airK = damp(s.airK, high, high > s.airK ? 4.5 : 3, dt); s.hang = damp(s.hang, high * Math.exp(-((r.vy / 4.5) ** 2)), 7, dt); s.wide = damp(s.wide, r.drift ? 0.55 + 0.45 * (r.slide ?? 1) : 0, r.drift ? 3 : 2.4, dt);
    const falling = r.fallT > 0;
    s.yaw = dampA(s.yaw, r.spinT > 0 || falling ? s.yaw : p.vyaw, r.air > 0.2 ? 3 : 6.5, dt);
    if (!falling) s.y = clamp(damp(s.y, p.y, p.y < s.y ? 13 - s.hang * 9 : 9 - s.airK * 4, dt), p.y - 1.1 - s.airK * 1.2, p.y + 1.3 + s.airK * 0.6);
    const ahead = T.along(pid, r.s, 16 + r.speed * 0.45, 0, loc), far = T.along(pid, r.s, 30 + r.speed * 0.9, 0, loc2), bend = clamp(-(Math.abs(ahead.curv) > Math.abs(far.curv) * 0.6 ? ahead.curv : far.curv) * 36, -1, 1); // + = trail turns right
    s.look = damp(s.look, bend * clamp(sp, 0, 1), 2.6, dt); s.swing = damp(s.swing, -r.drift * 0.27, r.drift ? 2.8 : 3.6, dt); // drifting: the camera swings to the outside, showing the flank and the way round
    s.dist = damp(s.dist, 4.25 + clamp(sp, 0, 1.6) * 0.55 + (r.boostT > 0 ? 0.45 : 0) + (r.spinT > 0 ? 1.8 : 0) + (r.trainT > 0 ? 3.4 : 0) + s.wide * 1.25 + s.airK * 2.1 + s.hang * 0.9, boost ? 5 : 3, dt);
    s.roll = damp(s.roll, clamp(-r.steer * 0.03 - r.drift * 0.04 - (h?.bankR || 0) * 0.35, -0.11, 0.11), 3.5, dt);
    s.fov = damp(s.fov, 60 + clamp(sp, 0, 1.3) * 9.5 + (boost ? 6.5 : 0) + s.kick * 6 + s.wide * 2 + s.airK * 3 - s.hang * 3, boost || s.kick > 0.5 ? 7 : 3, dt);
    s.rumble = damp(s.rumble || 0, r.air > 0 ? 0 : (clamp((sp - 0.5) * 2, 0, 1) * 0.012 + (r.boostT > 0 ? 0.016 : 0)) / many, 5, dt);
    // Ride the stride: a share of the horse's own rise and fall, less of it in small views.
    const by = h?.m.mesh?.skeleton?.bones[0]?.position.y; if (by !== undefined) { s.byAvg = s.byAvg === undefined ? by : damp(s.byAvg, by, 1.5, dt); s.bob = damp(s.bob, r.air > 0 ? 0 : clamp((by - s.byAvg) * 0.45, -0.05, 0.05) / many, 18, dt); }
    s.blur = damp(s.blur, clamp((sp - 0.7) * 0.025, 0, 0.011) + (r.boostT > 0 ? 0.016 : 0) + s.hit * 0.025, 6, dt);
    const a = s.yaw + s.swing, sx = Math.sin(a), sz = Math.cos(a), fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), rx = -fz, rz = fx;
    const up = r.trainT > 0 ? 4.3 : 2.5 + s.wide * 0.55 + Math.abs(s.look) * 0.2 - s.airK * 0.95 + s.dip * 0.55 + s.bob, side = s.look * (0.65 + s.wide * 0.5);
    s.pos.set(p.x - sx * s.dist - rx * side, s.y + up, p.z - sz * s.dist - rz * side); if (!falling) this.clear(s.pos, r, 1.2);
    // A crest between the lens and the horse lifts the camera rather than hiding the rider.
    { const m = P.locate((s.pos.x + p.x) / 2, (s.pos.z + p.z) / 2, r.idx | 0, loc2, 10), over = P.ground(m) + 0.6 - (s.pos.y + p.y + 1.6) / 2; s.crest = damp(s.crest || 0, falling ? 0 : Math.max(0, over) * 2, over * 2 > (s.crest || 0) ? 20 : 4, dt); s.pos.y += s.crest; }
    const g = T.along(pid, r.s, 14, 0, loc2), g1 = g.y + g.bank * clamp(r.d, -8, 8), base = lerp(s.y, falling ? p.y : g1, 0.45 - s.airK * 0.15); s.pitch = s.init ? base : damp(s.pitch, base, 7, dt);
    s.at.set(p.x + fx * 9 + rx * s.look * 3.8, s.pitch + 2.15 - s.airK * 0.7 + s.dip * 0.22 + s.bob * 0.6, p.z + fz * 9 + rz * s.look * 3.8);
    if (falling) s.at.set(p.x, Math.max(p.y, s.y - 9) + 1, p.z); // held at the lip, watching them go
    else { const e = T.along(pid, r.s, 9, 0, loc2), d = (s.at.x - e.x) * -e.tz + (s.at.z - e.z) * e.tx, c = clamp(d, -e.wallL + 3.5, Math.max(-e.wallL + 3.5, e.wallR - 3.5)); s.at.x += -e.tz * (c - d) * 0.7; s.at.z += e.tx * (c - d) * 0.7; } // never stare into a wall
  }
  clear(pos, r, lift) { // keep a camera inside the walls, above the dirt and below tunnel roofs
    const T = this.track, P = T.pathOf(r) || T, o = P.locate(pos.x, pos.z, r.idx | 0, loc2, 14), pad = o.kind === 2 ? 1.6 : o.kind === 1 ? 2.6 : o.kind === 3 ? 0.7 : 1.8;
    if (Math.abs(o.over || 0) < 0.5) { const d = clamp(o.d, Math.min(0, -o.wallL + pad), Math.max(0, o.wallR - pad)); if (d !== o.d) { pos.x += -o.tz * (d - o.d); pos.z += o.tx * (d - o.d); } o.d = d; }
    const g = P.ground(o); if (pos.y < g + lift) pos.y = g + lift; if (o.kind === 2) pos.y = Math.min(pos.y, o.y + 4.2);
  }
  // A point `dist` from the horse, `turn` radians round from straight behind, `h` above its feet.
  around(out, p, turn, dist, h) { const a = p.yaw + turn; return out.set(p.x - Math.sin(a) * dist, p.y + h, p.z - Math.cos(a) * dist); }
  // Before the bell: drift across the map's landmark, go through dust to the start line, then one unbroken arc round the horse into the saddle.
  intro(s, count, r, p, fov) {
    const t = COUNT - count, T = this.track, A = PRE * 0.4, B = PRE * 0.55, e = r.d > 0 ? 1 : -1; s.blur = 0; s.roll = 0;
    s.veil = Math.max(0, 1 - Math.abs(t - A) / 0.3);
    if (t < A) { const k = t / A; if (s.shotOf !== this.world) { s.shot = this.vista(r); s.shotOf = this.world; } const q = s.shot, o = T.at(q.s + k * q.run, loc3), d = q.d; s.pos.set(o.x - o.tz * d, o.y + o.bank * d + lerp(q.h0, q.h1, smooth(k)), o.z + o.tx * d); const a = T.at(q.s + k * q.run + 34, loc2); s.at.set(lerp(a.x, q.x, 0.55), lerp(a.y + 2, q.y, 0.55), lerp(a.z, q.z, 0.55)); return 50; }
    if (t < PRE) {
      const k = smooth((t - B) / (PRE - B)), drift = clamp((t - A) / (B - A), 0, 1), chaseH = s.pos.y - p.y, turn = e * lerp(2.75 - drift * 0.3, 0, k);
      this.around(tmp, p, turn, lerp(4.3 - drift * 0.4, s.dist, k) + Math.sin(k * Math.PI) * 1.1, lerp(0.9 + drift * 0.35, chaseH, k) + Math.sin(k * Math.PI) * 0.5);
      tmp2.set(p.x, p.y + 1.85, p.z); s.pos.lerp(tmp, 1 - k ** 3); this.clear(s.pos, r, 0.7); s.at.lerp(tmp2, 1 - k * k); return lerp(48, fov, k);
    }
    return fov;
  }
  vista(r) { // each rider's screen gets a different one
    const T = this.track, L = (T.landmarks || []).filter((m) => m.type !== 'saloon'), m = L.length ? L[(r.i * 3 + (T.def.seed | 0)) % L.length] : null; let s = T.length * 0.3, x, y, z;
    if (m) { let b = 1e9; for (let i = 0; i < T.N; i += 3) { const q = (T.x[i] - m.x) ** 2 + (T.z[i] - m.z) ** 2; if (q < b) { b = q; s = i * T.ds; } } x = m.x; y = m.y + Math.min(14, (m.size || 8) * 0.35); z = m.z; }
    const from = s - 52; for (let k = 0; k < 12; k++) if (T.at(from - k * 12, loc3).kind !== 2) { s = from - k * 12; break; } if (!m) { const o = T.at(s + 90, loc3); x = o.x; y = o.y + 5; z = o.z; } const o = T.at(s, loc3); return { s, run: 17, d: o.hw * 0.35, h0: o.kind === 3 ? 4 : 1.6, h1: o.kind === 3 ? 5 : 6, x, y, z };
  }
  // Trackside coverage for the big screen when nobody needs their own view.
  director(v, s, world, poses, dt) {
    const T = this.track, R = world.racers; s.cutT -= dt; s.blur = 0; s.roll = 0; if (!R.length) return 55;
    const due = s.cutT <= 0.45 && s.tgt !== undefined && R[s.tgt]; s.veil = due ? clamp(1 - s.cutT / 0.45, 0, 1) : Math.max(0, (s.veil || 0) - dt * 2.2);
    if (s.cutT <= 0 || s.tgt === undefined || !R[s.tgt]) {
      let best = 0, bs = -1e9; for (const r of R) { let k = -r.place * 1.1 + Math.random() * 3 - (r.finT ? 6 : 0) + (r.boostT > 0 || r.item ? 1 : 0); for (const q of R) if (q !== r && Math.abs(q.prog - r.prog) < 9) k += 1.4; if (k > bs) { bs = k; best = r.i; } }
      s.tgt = best; s.n = (s.n ?? -1) + 1; s.cut = world.phase === 'count' ? 3 : [2, 3, 0, 1, 4, 2, 3][s.n % 7]; s.cutT = [6, 7, 7.5, 8, 5.5][s.cut]; s.ct = 0; const r = R[best];
      if (s.cut === 0 || s.cut === 4) { const o = T.along(r.path | 0, r.s, 26 + r.speed * 1.35, 0, {}), sd = Math.random() < 0.5 ? -1 : 1, d = sd * (sd > 0 ? o.wallR : o.wallL) * (s.cut === 4 ? 0.5 : 0.86), lo = o.kind === 2 || s.cut === 4; s.pos.set(o.x - o.tz * d, o.y + o.bank * d + (lo ? 0.8 : 2.4), o.z + o.tx * d); } s.snap = true;
    }
    s.ct += dt; const r = R[s.tgt], p = poses[s.tgt], a = p.yaw, k = s.snap ? 1 : 1 - Math.exp(-7 * dt); s.snap = false;
    s.dYaw = k === 1 ? a : dampA(s.dYaw, a, 3, dt); tmp2.set(p.x, p.y + 1.5, p.z);
    if (s.cut === 0 || s.cut === 4) { s.at.lerp(tmp2, k === 1 ? 1 : 1 - Math.exp(-14 * dt)); const d = s.pos.distanceTo(tmp2); if (s.ct > 1.5 && d > 60) s.cutT = Math.min(s.cutT, 0.45); return clamp(1500 / Math.max(d, 12), 17, 62); }
    const f = Math.sin(s.dYaw), c = Math.cos(s.dYaw), rx = -c, rz = f;
    if (s.cut === 1) tmp.set(p.x + f * 5.2 + rx * Math.sin(s.ct * 0.5) * 3, p.y + 1.2, p.z + c * 5.2 + rz * Math.sin(s.ct * 0.5) * 3); // running ahead, looking back
    else if (s.cut === 2) { const e = r.d > 0 ? -1 : 1; tmp.set(p.x + rx * e * 5 - f * 0.5, p.y + 1.1, p.z + rz * e * 5 - c * 0.5); } // alongside
    else { const w = this.time * 0.12; tmp.set(p.x - f * 15 + rx * Math.sin(w) * 9, p.y + 9, p.z - c * 15 + rz * Math.sin(w) * 9); tmp2.x += f * 9; tmp2.z += c * 9; }
    if (s.cut !== 3) this.clear(tmp, r, 0.8); else if ((T.pathOf(r) || T).at(r.s, loc).kind === 2) s.cutT = Math.min(s.cutT, 0.45); s.pos.copy(tmp); s.at.lerp(tmp2, k === 1 ? 1 : 1 - Math.exp(-16 * dt)); return s.cut === 3 ? 55 : 58;
  }

  // ---- Drawing ----
  // The shadow map covers the ground ahead of the rider and moves in whole texels, so edges never crawl.
  aimSun(at, f) {
    const sun = this.env.sun, d = this.sunDir, texel = (SHADOW * 2) / sun.shadow.mapSize.x, c = tmp2.set(at.x + f.x * 27, at.y, at.z + f.z * 27); axR.crossVectors(UP, d).normalize(); axU.crossVectors(d, axR); const a = c.dot(axR), b = c.dot(axU), e = c.dot(d), q = (v) => Math.round(v / texel) * texel;
    sun.target.position.set(0, 0, 0).addScaledVector(axR, q(a)).addScaledVector(axU, q(b)).addScaledVector(d, Math.round(e)); sun.position.copy(d).multiplyScalar(170).add(sun.target.position); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  }
  render() {
    const R = this.renderer; if (this.lost || !this.ready || !this.track || !this.poses || !this.world) return; const t0 = performance.now(); this.pace(t0); this.resize(); R.info.reset();
    const W = this.w, H = this.h, sun = this.env.sun, full = this.isFull(), pr = R.getPixelRatio(), one = this.views.length === 1;
    for (let k = 0; k < this.views.length; k++) {
      const v = this.views[k], q = v.spec, s = v.s; if (!s) continue; const gap = one ? 0 : 1, x = Math.round(q.x * W) + gap, w = Math.round((q.x + q.w) * W) - x - gap, y1 = Math.round((q.y + q.h) * H), h = y1 - Math.round(q.y * H) - gap * 2, y = H - y1 + gap; if (w < 4 || h < 4) continue; const C = v.cam.position;
      for (let i = 0; i < this.horses.length; i++) { const p = this.poses[i]; if (!p) continue; const d = Math.hypot(p.x - C.x, p.z - C.z), t = this.horses[i].tag; t.visible = !this.shotName && i !== q.racer && d < 75 && d > 6.5 && !(this.world.phase === 'count' && this.world.count > COUNT - PRE); if (t.visible) { t.position.set(p.x, p.y + 3.5 + d * 0.012, p.z); const S = 0.22 + d * 0.019; t.scale.set(S * t.userData.aspect, S, 1); t.material.opacity = clamp((75 - d) / 20, 0, 1) * clamp((d - 6.5) / 2, 0, 1) * 0.9; } }
      // A rider squarely between the lens and your horse thins out in your view only. Your own horse is always solid.
      const me = q.racer !== undefined ? this.poses[q.racer] : null, dx = me ? me.x - C.x : 0, dz = me ? me.z - C.z : 0, L = Math.hypot(dx, dz) || 1;
      for (let i = 0; i < this.horses.length; i++) { const p = this.poses[i], m = this.horses[i].m.material; if (!p || !m) continue; let o = 1; if (me && i !== q.racer) { const ax = p.x - C.x, az = p.z - C.z, al = (ax * dx + az * dz) / L, sd = Math.abs(ax * dz - az * dx) / L; if (al > -2 && al < L - 1.4) o = Math.max(0.5, smooth((sd - 0.6) / 0.7)); } fade(m, o); }
      this.fx.seamLight(me || s.at);
      if (this.fill.parent) this.fill.position.copy(C).setY(C.y + 1.6);
      if (sun?.castShadow) this.aimSun(s.at, tmp.subVectors(s.at, s.pos).setY(0).normalize());
      this.pic.draw(R, this.scene, v.cam, this.fx, { full, w: Math.max(2, Math.round(w * pr)), h: Math.max(2, Math.round(h * pr)), blur: s.blur, hit: s.hit, time: this.time, dark: Math.max(this.dim || 0, s.veil || 0), sun, sunDir: this.skyDir, focus: me ? focus.set(me.x, me.y + 1.35, me.z) : null, place: () => R.setViewport(x, y, w, h) });
    }
    const st = this.stats; st.calls = R.info.render.calls; st.tris = R.info.render.triangles; st.ms = lerp(st.ms, performance.now() - t0 + (this.cpu || 0), 0.08); st.ratio = this.ratio;
  }
  pace(now) { // trade sharpness for a steady 60
    const d = now - (this.last || now); this.last = now; if (d <= 0 || d > 250) return; this.stats.fps = lerp(this.stats.fps || 60, 1000 / d, 0.05); this.acc = (this.acc || 0) + d; if (d > 19.5) this.slow = (this.slow || 0) + 1; this.cnt = (this.cnt || 0) + 1;
    if (this.cnt < 45) return; const bad = this.slow / this.cnt; this.cnt = this.slow = this.acc = 0; if (this.locked) return;
    if (bad > 0.35) { this.ceil = Math.max(this.minRatio, this.ratio * 0.95); this.ratio = Math.max(this.minRatio, this.ratio * 0.84); this.good = 0; this.wait = 24; } else if (bad < 0.05) { this.wait = (this.wait || 0) - 1; if (this.wait < 0) this.ceil = this.maxRatio; if (++this.good > 4 && this.ratio < this.ceil) { this.ratio = Math.min(this.ceil, this.ratio * 1.08); this.good = 0; } } else this.good = 0;
  }
  // Where a rider is on the canvas, in CSS pixels.
  project(view, racer) { const v = this.views[view], p = this.poses?.[racer]; if (!v || !p) return null; tmp.set(p.x, p.y + 2, p.z).project(v.cam); const q = v.spec; return { x: (q.x + (tmp.x * 0.5 + 0.5) * q.w) * this.w, y: (q.y + (0.5 - tmp.y * 0.5) * q.h) * this.h, visible: tmp.z < 1 && Math.abs(tmp.x) < 1 && Math.abs(tmp.y) < 1 }; }
  dispose() { this.turn = (this.turn || 0) + 1; this.ready = false; this.unload(); this.dome?.dispose(); this.fx.dispose(); this.pic.dispose(); this.canvas.removeEventListener('webglcontextlost', this.onLost); this.canvas.removeEventListener('webglcontextrestored', this.onBack); this.renderer.dispose(); }
}
// Thin a horse out through the picture's own multisampling: no noise, no sorting trouble. Never used on your own horse.
const fade = (m, o) => { const h = o < 0.995; if (m.alphaToCoverage !== h) { m.alphaToCoverage = h; m.needsUpdate = true; } m.opacity = o; };

function nameTag(name, color) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), F = '700 44px "Barlow Condensed", sans-serif'; g.font = F; const w = Math.ceil(g.measureText(name).width) + 44; c.width = w; c.height = 72; const d = c.getContext('2d'); d.font = F;
  d.fillStyle = 'rgba(12,10,9,.55)'; d.fillRect(8, 8, w - 16, 46); d.fillStyle = color; d.fillRect(8, 54, w - 16, 3); d.fillStyle = '#e6ddca'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillText(name, w / 2, 29);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.userData.aspect = w / 72; s.center.set(0.5, 0); s.renderOrder = 30; return s;
}
