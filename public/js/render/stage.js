// Puts a race on screen: owns the renderer, the split-screen views, every camera, and keeps models in step with the sim.
import { riderOf, armOf, baseOf } from '../shared/builds.js';
import * as THREE from 'three';
import { PEN } from './env/ink.js';
import { clamp, lerp, smooth, wrapAngle } from '../shared/track.js';
import { Track } from '../shared/track.js';
import { COUNT, DRIFT_LV, E, JAB_REST, SWING, TOP } from '../shared/world.js';
import { ITEMS, LOCAL, ROLLERS } from '../shared/items.js';
import { RIDERS, ARMS } from '../shared/riders.js';
import { FX, LEVEL, Lens, rgb } from './fx.js';
import { Comic, C } from './comic.js';
import { skid } from './skid.js';
import { createPeril, createOwn } from './perils.js';
import { createHorse } from './horse.js';
import * as props from './props.js';
import { BullRide } from './bullride.js';
import { ON, THROW } from './leap.js';
import { buildEnvironment, buildSteps } from './environment.js';

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), dampA = (a, b, k, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-k * dt));
const obj = (m) => (m.isObject3D ? { group: m, animate: m.userData.animate } : m);
const free = (m) => { if (m.dispose) m.dispose(); (m.group || m).removeFromParent(); };
const PRE = Math.max(1.9, COUNT - 1.6); // seconds of fly-in before we settle behind the horse
const CALM = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; // asked for less motion: the view never tips
const FAR = 2600, tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), loc = {}, loc2 = {};
const DOORWOOD = [[0.1, 0.3, 0.5], [0.94, 0.82, 0.88], [0.75, 0.3, 0.5]];

export class Stage {
  constructor(canvas, { quality = 'high' } = {}) {
    this.canvas = canvas; this.low = quality === 'low'; this.stats = { fps: 0, ms: 0, ratio: 1, calls: 0, tris: 0 }; this.lost = false;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.autoClear = false; r.shadowMap.type = THREE.PCFShadowMap; r.localClippingEnabled = true; r.info.autoReset = false;
    this.maxRatio = Math.min(globalThis.devicePixelRatio || 1, this.low ? 1.5 : 2); this.minRatio = this.low ? 0.6 : 0.65; this.ratio = this.maxRatio; this.ceil = this.maxRatio;
    this.onLost = (e) => { e.preventDefault(); this.lost = true; }; this.onBack = () => { this.lost = false; this.resize(true); };
    canvas.addEventListener('webglcontextlost', this.onLost); canvas.addEventListener('webglcontextrestored', this.onBack);
    this.scene = new THREE.Scene(); this.fx = new FX({ low: this.low }); this.scene.add(this.fx.group); this.comic = new Comic(); setTimeout(() => this.comic.warm(), 300); this.lens = this.low ? null : new Lens();
    this.views = []; this.cameos = []; this.horses = []; this.time = 0; this.resize(true);
  }

  // ---- Loading ----
  // Builds the next trail's scenery a slice at a time, with the old one still running, so the screen never locks up. Wait for it, then call load, which swaps it in. Asking for another trail drops this one.
  prepare(def) {
    if (this.track && this.def === def) { this.next = null; return Promise.resolve(true); } if (this.next?.def === def) return this.next.done;
    const job = this.next = { def, track: null, env: null, done: null }; job.done = (async () => { const T = new Track(def), g = buildSteps(T, { quality: this.low ? 'low' : 'high' }); let t = performance.now(), s;
      while (!(s = g.next()).done) if (performance.now() - t > 7) { await new Promise((r) => setTimeout(r, 0)); if (this.next !== job) return false; t = performance.now(); }
      job.track = T; job.env = s.value; return true; })(); return job.done;
  }
  load(def, riders) {
    const same = this.track && this.def === def, ready = !same && this.next?.def === def && this.next.env ? this.next : null; this.next = null; this.unload(same); this.def = def; const S = this.scene, T = same ? this.track : (this.track = ready ? ready.track : new Track(def)); // the trail behind the menu is the one you're about to ride: keep it
    const env = same ? this.env : (this.env = ready ? ready.env : buildEnvironment(T, { quality: this.low ? 'low' : 'high' })); S.add(env.group);
    for (const l of [env.sun, env.hemi]) if (l && !l.parent) env.group.add(l);
    if (env.sun?.target && !env.sun.target.parent) env.group.add(env.sun.target);
    S.fog = env.fog || null; S.background = env.background || null; this.renderer.toneMappingExposure = env.theme?.exposure ?? 1; this.lens?.air(env.air);
    if (env.sun) this.sunDir = env.sun.position.clone().sub(env.sun.target.position).normalize(); if (this.sunDir && this.sunDir.y < 0.5) { this.sunDir.y = 0; this.sunDir.setLength(0.866); this.sunDir.y = 0.5; } // light a little steeper than the drawn sun, so shadows stay long but readable
    if (env.sun) env.sun.position.copy(this.sunDir).multiplyScalar(150).add(env.sun.target.position);
    this.fx.setTheme(env.theme || { dust: '#d9a066', dust2: '#8a5a34' }, env.sun, env.hemi);
    this.crates = T.boxes.map((b, i) => { const m = obj(props.createCrate()); m.group.position.set(b.x, b.y, b.z); S.add(m.group); return { m, b, k: 1, ph: i * 0.9 }; });
    this.barrels = T.barrels.map((c) => { const m = obj(props.createBarrel()); m.group.position.set(c.x, c.y, c.z); S.add(m.group); return { m, b: c, down: 0, v: new THREE.Vector3(), w: new THREE.Vector3(), k: 1 }; });
    this.hazards = T.hazards.map((h) => ({ h, parts: T.hazardParts(h, 0).map((p) => { const m = obj(createPeril(p.type, p.look) || (p.type === 'cow' ? props.createCow(p.i) : p.type === 'cart' ? props.createCart() : p.type === 'bull' ? props.createBull() : p.type === 'ball' ? props.createBall() : p.type === 'vent' ? props.createVent() : p.type === 'log' ? props.createLog() : p.type === 'tree' ? props.createTree() : p.type === 'snowball' ? props.createSnowball() : p.type === 'shroom' ? props.createShroom() : props.createTrain(p.len))); S.add(m.group); if (p.type === 'train') this.clipTrain(m, h, p); return { m, p }; }) }));
    this.ents = new Map(); this.setRiders(riders); this.setViews(this.views.length ? this.views.map((v) => v.spec) : [{ director: true, x: 0, y: 0, w: 1, h: 1 }]);
    this.fill ||= new THREE.PointLight('#ffd9b0', 0, 17, 1.6); this.fill.intensity = env.theme?.night ? 26 : 0; if (env.theme?.night) S.add(this.fill); else this.fill.removeFromParent(); // lantern glow so riders read at night
    this.fresh = true;
  }
  unload(keep) { // keep = leave the scenery standing
    if (!this.track) return; for (const c of [...this.crates, ...this.barrels]) free(c.m); for (const z of this.hazards) for (const p of z.parts) free(p.m); for (const e of this.ents.values()) free(e.m); this.ents.clear(); for (const c of this.cameos) free(c.m); this.cameos.length = 0;
    this.clearRiders(); if (keep) return; this.hold(); this.env.dispose?.(); this.env.group.removeFromParent(); this.track = null;
  }
  // Shaders are the same on every trail but thrown out with the scenery, and making them again stops everything. Count ourselves in as a user so they stay. (Ones that start with a number are one-offs and get a new number each time.)
  hold() { for (const p of this.renderer.info.programs || []) if (!p.held && !/^\d/.test(p.cacheKey)) { p.held = true; p.usedTimes++; } }
  clearRiders() { for (const h of this.horses) { free(h.m); h.tag.material.map.dispose(); h.tag.material.dispose(); h.tag.removeFromParent(); } this.horses = []; if (this.ride) { this.ride.owner = null; if (this.ride.bull) this.ride.bull.group.visible = false; } }
  setRiders(riders) {
    this.clearRiders(); this.riders = riders;
    this.horses = riders.map((r, i) => { const look = r.look ?? i, m = createHorse(look); m.material.transparent = true; m.material.forceSinglePass = true; const tag = nameTag(r.name || riderOf(look).name, riderOf(look).color); this.scene.add(m.group, tag); return { m, look, tag, ground: 0, slope: 0, bank: 0, leap: null, rope: [0, 0, 0, 0, 0, 0], vx: 0, vz: 0, ropeT: 0, mark: 0, star: false, wasBoost: false, trail: null, kind: 0 }; });
    this.shadowFlags(); (this.ride ||= new BullRide(this.scene)).ready();
  }
  // The night train slides out of one rock portal and into the other, so trim it at both mouths.
  clipTrain(m, h, p) {
    const rx = -Math.cos(h.yaw), rz = Math.sin(h.yaw), n = new THREE.Vector3(rx, 0, rz), c = new THREE.Vector3(h.x, 0, h.z), lim = p.span + 3, planes = [new THREE.Plane(n.clone().negate(), c.dot(n) + lim), new THREE.Plane(n.clone(), -c.dot(n) + lim)], seen = new Map();
    m.group.traverse((o) => { if (!o.material) return; const f = (x) => { if (!seen.has(x)) { const k = x.clone(); k.onBeforeCompile = x.onBeforeCompile; k.customProgramCacheKey = x.customProgramCacheKey; k.clippingPlanes = planes; seen.set(x, k); } return seen.get(x); }; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); });
  }

  // ---- Views ----
  setViews(list) {
    const old = this.views; this.views = list.map((s) => old.find((v) => v.spec.racer !== undefined && v.spec.racer === s.racer) || (s.director && old.find((v) => v.spec.director)) || { cam: new THREE.PerspectiveCamera(62, 1.6, 0.25, FAR), s: null }); this.views.forEach((v, i) => { v.spec = list[i]; });
    const many = list.length > 2 || this.low, shadows = !many; this.lite = list.length >= 5 || this.low; this.fx.dens = this.low ? 0.25 : list.length > 2 ? 0.3 : 0.4; // keep the trail readable
    if (this.env?.sun) { const s = this.env.sun; s.castShadow = shadows; this.renderer.shadowMap.enabled = shadows; if (shadows) { const c = s.shadow.camera; c.left = c.bottom = -46; c.right = c.top = 46; c.near = 96; c.far = 260; c.updateProjectionMatrix(); s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.06; s.shadow.intensity = 0.85; } }
    this.fx.shadows.material.opacity = shadows ? 0.6 : 0.85; this.shadowFlags(); this.resize(true);
  }
  shadowFlags() { for (const o of [...this.horses.map((h) => h.m.group), ...(this.crates || []).map((c) => c.m.group), ...(this.barrels || []).map((c) => c.m.group), ...(this.hazards || []).flatMap((z) => z.parts.map((p) => p.m.group))]) o.traverse((k) => { if (k.isMesh) { k.castShadow = true; } }); }
  resize(force) {
    const w = this.canvas.clientWidth || this.canvas.width || 2, h = this.canvas.clientHeight || this.canvas.height || 2; if (!force && w === this.w && h === this.h && this.ratio === this.setR) return;
    this.w = w; this.h = h; this.setR = this.ratio; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false);
    for (const v of this.views) { v.cam.aspect = Math.max(0.2, (v.spec.w * w) / (v.spec.h * h)); }
  }

  // ---- Per frame ----
  update(world, poses, dt, events = []) {
    if (!this.track || this.lost) return; dt = clamp(dt, 0, 0.1); if (!Array.isArray(poses)) poses = poses.out; const t0 = performance.now();
    this.time += dt; this.world = world; this.poses = poses; const fx = this.fx, T = this.track; fx.update(dt); this.comic.update(dt); fx.beginFrame();
    for (let i = 0; i < this.horses.length; i++) if (world.racers[i]) this.syncHorse(this.horses[i], world.racers[i], poses[i], world, dt);
    this.syncProps(world, dt); for (const e of events) this.event(e, world, poses);
    for (const h of this.horses) if (h.lasso) { const a = h.lasso; fx.rope(a[0], a[1], a[2], a[3], a[4], a[5], this.time, h.ropeT / 0.28); }
    this.haze = (this.haze || 0) + dt * (this.lite ? 0.5 : 1.2); while (this.haze > 1) { this.haze--; const v = this.views[Math.floor(Math.random() * this.views.length)], r = v && world.racers[v.spec.racer ?? v.s?.tgt ?? 0]; if (!r) continue; const q = r.s + 24 + Math.random() * 75, o = T.at(q, loc); if (o.kind === 2) continue; const p = T.place(q, (Math.random() - 0.5) * 2 * (o.hw + 5)); fx.drift(p.x, p.y, p.z, 2.4, -1.4); }
    this.wind(world, poses, dt); fx.endFrame(); for (const v of this.views) this.camera(v, world, poses, dt);
    this.env.update?.(world.phase === 'count' ? this.time : world.time, dt, this.views[0]?.cam, world); this.fresh = false; this.cpu = performance.now() - t0; this.lastDt = dt;
  }

  syncHorse(h, r, p, world, dt) {
    const hold = h.hold > 0; h.hold = Math.max(0, (h.hold || 0) - dt); // a blow freezes the pair of them for a beat
    const fx = this.fx, T = this.track.on(r), g = h.m.group, train = r.trainT > 0, o = T.locate(p.x, p.z, r.idx | 0, loc, 6), gy = T.ground(o);
    h.kind = o.kind; h.ground = gy; h.bank = damp(h.bank, o.bank, 10, dt);
    const fwd = Math.cos(wrapAngle(p.yaw - o.yaw)), side = -Math.sin(wrapAngle(p.yaw - o.yaw)); let ramp = 0; for (const q of T.ramps) { const ds = T.delta(q.s, o.s); if (ds > 0 && ds < q.len && Math.abs(o.d) < q.w) ramp = (q.h / q.len) * 1.1; }
    const slopeF = (o.slope + ramp) * fwd + o.bank * side, bankR = o.bank * fwd - o.slope * side; h.slope = slopeF; h.bankR = bankR;
    const vx = h.vx = Math.sin(p.vyaw) * r.speed, vz = h.vz = Math.cos(p.vyaw) * r.speed, boost = r.boostT > 0 || r.lassoT > 0 || train, level = r.charge >= DRIFT_LV[2] ? 3 : r.charge >= DRIFT_LV[1] ? 2 : r.charge >= DRIFT_LV[0] ? 1 : 0, air = r.air > 0.02 && p.y > gy + 0.12;
    const hill = -Math.atan(slopeF), tx = air ? clamp(-r.vy * 0.02, -0.3, 0.25) : hill, tz = air ? 0 : -Math.atan(bankR); if (air !== h.flying) { h.flying = air; h.ex = (h.px ?? tx) - tx; h.ez = (h.pz ?? tz) - tz; } { const k = Math.exp(-15 * dt); h.ex *= k; h.ez *= k; } h.px = tx + h.ex; h.pz = tz + h.ez; // take-off and landing ease from one tilt to the other
    g.position.set(p.x, p.y + Math.max(0, Math.abs(Math.sin(h.px - hill)) - Math.max(0, p.y - gy)), p.z); g.rotation.set(h.px, p.yaw, h.pz, 'YXZ'); // tilt with the hill, front or back feet touching first; the horse adds its own lean on top
    const st = h.state || (h.state = {}); Object.assign(st, { speed: r.speed, steer: r.steer, drift: r.drift, level: r.drift ? level : 0, boost, air: r.air, left: air ? world.airLeft(r) : 0, trick: r.trick, spinT: r.spinT, spinK: r.spinK, stumbT: r.stumbT || 0, starT: r.starT, trainT: r.trainT, roped: r.roped, lasso: r.lassoT > 0, down: r.down > 0, grab: r.grab, hopT: r.hopT, gatT: r.gatT, gatF: r.gatF, rideT: r.rideT, jabT: r.jabT, jabS: r.jabS, finished: r.finT > 0, place: r.place, time: this.time });
    this.swing(h, r, p, st, world);
    { const f = h.fling; st.hurt = f ? f.sg * Math.sin(Math.min(1, f.t / 0.06) * Math.PI / 2) * (1 - smooth((f.t - 0.25) / 0.3)) : 0; if (f) { f.t += dt; const u = f.t / 0.55; if (u >= 1) { h.fling = null; g.scale.set(1, 1, 1); } else { const w = Math.sin(Math.min(1, u * 3.2) * Math.PI / 2) * (1 - smooth((u - 0.3) / 0.7)), sq = f.t < 0.09 ? 1 : 0; // squash on contact, then thrown over sideways and stretched along the flight
      g.rotation.z += f.sg * 0.62 * f.k * w; g.position.y += 0.35 * w * f.k; g.scale.set(sq ? 0.72 : 1 + 0.26 * w, sq ? 1.2 : 1 - 0.12 * w, 1); if (f.t > 0.05 && f.t < 0.3) fx.fling(p.x, p.y, p.z, vx, vz, Math.cos(p.yaw) * f.sg, -Math.sin(p.yaw) * f.sg, f.c); } } }
    if (h.flat > 0) { h.flat -= dt; const u = h.flat, k = u > 0.35 ? 1 : Math.sin((u / 0.35) * 7.8) * 0.35 * (u / 0.35) + smooth(u / 0.35) * 0.5; g.scale.set(1 + 0.55 * k, 1 - 0.8 * k, 1 + 0.3 * k); if (h.flat <= 0) g.scale.set(1, 1, 1); } // run over: flat as a tortilla, then it pops back up
    const R = this.ride.step(h, r, p, g, T, o, gy, hold ? 0 : dt, r.dropT > 0 || world.phase !== 'race'); st.ride = R; if (R?.mode === 1 && R.t < THROW) st.lasso = true;
    st.far = this.far(p.x, p.z); h.m.animate(st, hold ? 0 : dt); const id = r.trail && r.item ? ITEMS[r.item].id : null; if (id !== h.trail) { h.trail = id; h.m.setTrailItem?.(id); }
    if (h.ghost) { if (r.invT <= 0) h.ghost = false; else if (this.near(p.x, p.z)) for (let i = fx.n(dt * 60); i--;) fx.p(3, p.x + (Math.random() - 0.5) * 1.4, p.y + 0.4 + Math.random() * 2, p.z + (Math.random() - 0.5) * 1.4, vx * 0.75, 0.6 + Math.random(), vz * 0.75, 0.4, 0.7, 0.2, GHOUL, 0.5, 1, 0); } // Ghost Ride: half here, trailing cold fire
    g.visible = !(r.invT > 0 && !h.ghost && !R && r.spinT <= 0 && !(r.starT > 0) && world.phase === 'race' && Math.floor(this.time * 14) % 6 === 0);
    { const c = Math.cos(p.yaw), f = Math.sin(p.yaw), hx = R ? R.hx : 0, hz = R ? R.hz : 0; if (!R?.gone) fx.shadow(p.x + c * hx + f * hz, gy, p.z - f * hx + c * hz, p.yaw, 1.7, 3.4, slopeF, bankR, clamp(1 - (p.y - gy) * 0.09, 0.45, 1)); }

    const fxX = Math.sin(p.yaw), fxZ = Math.cos(p.yaw), rx = -fxZ, rz = fxX, grounded = !air, near = this.near(p.x, p.z), wood = o.kind === 3;
    if (R) this.ride.effects(h, R, T, r.idx | 0, fx, dt, vx, vz, near, (k) => this.thump(this.ride.bull.group.position.x, this.ride.bull.group.position.z, k), slopeF, bankR);
    if (!near || train) { h.lasso = R && near ? this.ride.rope(R, h.m.hand, h.rope) : null; if (R?.mode === 1) h.ropeT = (R.t - THROW) * 1.9; return; }
    // Water and snow kick up their own colours.
    const wet = T.wet[o.i], white = T.bio.snow[o.i] > 0.5; if (!fx.home) fx.home = [fx.dust, fx.clod]; [fx.dust, fx.clod] = wet ? FOAM : white ? POWDER : T.bio.green[o.i] > 0.5 ? MULCH : fx.home; if (wet && grounded && r.speed > 5) fx.splash(p.x, gy + 0.2, p.z, vx, vz, rx, rz, clamp(r.speed / TOP, 0.4, 1.4) * dt * 60);
    if (grounded && r.speed > 4 && h.m.strikes) for (let i = 0; i < 4; i++) if (h.m.strikes & (1 << i)) {
      const q = h.m.hooves[i], pw = clamp(r.speed / TOP, 0.3, 1.45) * (this.lite ? 0.8 : 1) * (wood ? 0.35 : 1);
      fx.hoof(q.x, gy, q.z, vx, vz, pw, Math.abs(o.d) > o.hw); if (!wood) fx.mark(0, q.x, T.surface(o.s, o.d + (q.x - p.x) * rx + (q.z - p.z) * rz), q.z, fxX, slopeF, fxZ, -bankR, 0.34, 0.4, 9);
    }
    if (grounded && !wood && !wet && r.speed > 12 && !r.down) { h.wake = (h.wake || 0) + dt * (this.lite ? 26 : 34) * fx.dens * clamp(r.speed / TOP, 0.4, 1.4); while (h.wake > 1) { h.wake--; const b = 1.1 + Math.random() * 0.5; fx.wake(p.x - fxX * b, gy, p.z - fxZ * b, vx, vz, rx, rz, clamp(r.speed / TOP, 0.6, 1.25)); } }
    if (r.drift && grounded) { // hooves digging a furrow and throwing dirt to the outside
      skid(fx, h.m, st, dt, { x: p.x, y: gy, z: p.z, vx, vz, rx, rz, sf: slopeF, br: bankR, hard: wood, wet });
      h.mark += r.speed * dt; if (h.mark > 0.9 && !wood) { h.mark = 0; for (const e of [-0.35, 0.35]) fx.mark(1, p.x - fxX * 0.9 + rx * e, gy, p.z - fxZ * 0.9 + rz * e, Math.sin(p.vyaw), slopeF, Math.cos(p.vyaw), -bankR, 0.24, 1.25, 7); }
    }
    if (r.boostT > 0 && r.spinT <= 0) { for (let i = Math.max(1, Math.round(dt * 60)); i--;) fx.boost(p.x - fxX * 1.3, p.y, p.z - fxZ * 1.3, vx, vz, r.boostV > 15.5); }
    if (r.rideT > 0 && !r.down) fx.jets(p.x, p.y + 1.6, p.z, fxX, fxZ, vx, vz, dt * (this.lite ? 0.6 : 1));
    if (h.m.thud && grounded && this.near(p.x, p.z)) fx.poof(p.x - fxX * 1.9, gy + 0.3, p.z - fxZ * 1.9, wood ? rgb('#c9a06a') : fx.haze, 1.5); // the rider hits the dirt
    if (r.down > 0 && grounded && !wood && r.speed > 6) { const b = 2.9 - (r.grab || 0) * 1.1; for (let i = fx.n(dt * 40); i--;) fx.p(i % 2 ? 1 : 0, p.x - fxX * b + (Math.random() - 0.5), gy + 0.15, p.z - fxZ * b + (Math.random() - 0.5), vx * 0.5 + (Math.random() - 0.5) * 5, 1 + Math.random() * 3, vz * 0.5 + (Math.random() - 0.5) * 5, 0.55, i % 2 ? 0.13 : 0.4, 1.4, i % 2 ? fx.clod : fx.haze, 0.55, 1.5, i % 2 ? -18 : 0.4); } // the rider's own little furrow
    if (r.draft > 0.05) for (let i = fx.n(dt * (40 + 150 * r.draft)); i--;) fx.wind(p.x, p.y, p.z, vx, vz, rx, rz);
    if (r.starT > 0) fx.star(p.x, p.y, p.z, vx, vz, this.time);
    if (r.stumbT > 0 && grounded) fx.slide(p.x + fxX, gy, p.z + fxZ, vx, vz, rx * (Math.random() - 0.5), rz * (Math.random() - 0.5), 0, 0.7);
    if (r.spinT > 0 && !r.down && grounded && r.speed > 5) fx.slide(p.x, gy, p.z, vx, vz, Math.sin(this.time * 14), Math.cos(this.time * 14), 0, 0.6);
    const post = r.lassoT > 0 && r.lassoTo === -2, t = post ? this.post(h, r) : r.lassoT > 0 && r.lassoTo >= 0 && this.poses[r.lassoTo | 0]; if (h.post) h.post.visible = !!post; h.ropeT = t ? h.ropeT + dt : 0; const hd = h.m.hand?.y ? h.m.hand : tmp.set(p.x + rx * 0.35, p.y + 2.75, p.z + rz * 0.35); h.lasso = t ? [hd.x, hd.y, hd.z, t.x, t.y + 2.05, t.z] : r.down > 0 && h.m.hand?.y ? [p.x - fxX * 0.4, p.y + 1.75, p.z - fxZ * 0.4, h.m.hand.x, h.m.hand.y, h.m.hand.z] : null; if (r.down > 0) h.ropeT = 1;
  }
  // Who a side attack is about to land on, and where they are from the saddle, so the weapon meets them and not the air beside them. Same pick as landKick in world.js.
  swing(h, r, p, st, world) {
    const t = st.aim || (st.aim = { on: false, x: 0, y: 0, z: 0 }), left = r.jabT - (JAB_REST - SWING); if (r.jabT <= 0) { h.armed = false; t.on = false; return; }
    if (left > 0) { h.armed = true; let best = 5.4, k = -1; for (let i = 0; i < this.horses.length; i++) { const o = world.racers[i]; if (!o || o === r || o.finT || Math.abs(this.track.delta(r.s, o.s)) > 3.8 || Math.abs(o.y - r.y) > 2.4) continue; const side = (o.d - r.d) * r.jabS; if (side > 0.2 && side < best) { best = side; k = i; } } h.aimed = k; }
    const q = h.aimed >= 0 ? this.poses[h.aimed] : null, o = this.horses[h.aimed]; if (left > -0.03) { t.on = !!q; if (q) { const bones = o.m.bones, e = o.m.mesh.skeleton.bones[bones.ribs].matrixWorld.elements, c = Math.cos(p.yaw), f = Math.sin(p.yaw), g = o.m.group.position, dx = q.x - p.x + e[12] - g.x, dz = q.z - p.z + e[14] - g.z; t.x = dx * c - dz * f; t.z = dx * f + dz * c; t.y = q.y - p.y + e[13] - g.y; } }
    if (h.armed && left <= 0) { h.armed = false; this.discharge(h, r, p); }
  }
  discharge(h, r, p) { // the sawn-off goes off, hit or miss, on the beat it lands
    if (armOf(h.look)?.id !== 'gun') return; const fx = this.fx, vx = h.vx, vz = h.vz, sx = -Math.cos(p.yaw) * r.jabS, sz = Math.sin(p.yaw) * r.jabS, L = 1.9, mx = p.x + sx * L, mz = p.z + sz * L, y = p.y + 2.15;
    fx.p(9, mx, y, mz, vx, 0, vz, 0.1, 1.1, 2, LEVEL[2], 1, 0.2, 0); for (let i = fx.n(18); i--;) { const w = 10 + Math.random() * 26, b = (Math.random() - 0.5) * 9; fx.p(2, mx, y, mz, vx + sx * w + sz * b, (Math.random() - 0.4) * 8, vz + sz * w - sx * b, 0.1 + Math.random() * 0.14, 0.09, 1.6, LEVEL[3], 1, 1, 0); }
    for (let i = fx.n(6); i--;) fx.p(0, mx, y + 0.3, mz, vx * 0.9 - sx * 2 * Math.random(), 2 + Math.random() * 2, vz * 0.9 - sz * 2 * Math.random(), 0.5, 0.3, 1.2, rgb('#e8e2d8'), 0.6, 2, 0.5);
    for (const v of this.views) if (v.s && v.spec.racer === r.i) v.s.shake = Math.max(v.s.shake, 0.35);
  }
  // Nobody to rope? A hitching post stands just off the trail for as long as you are hanging on to it.
  post(h, r) {
    if (!h.post) { const g = h.post = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: '#7a4a26' }), hot = new THREE.MeshLambertMaterial({ color: '#ffb81f', emissive: '#ff7a10', emissiveIntensity: 0.6 }); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 5.4, 7), wood), b = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 7), hot), c = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.4, 0.4), wood); a.position.y = 1.7; b.position.y = 3.2; c.position.y = 3.9; g.add(a, b, c); this.scene.add(g); }
    const T = this.track, o = T.at(r.ancS, loc2), g = h.post; g.position.set(o.x - o.tz * r.ancD, T.surface(r.ancS, clamp(r.ancD, -o.hw, o.hw)), o.z + o.tx * r.ancD); g.rotation.y = Math.atan2(o.tx, o.tz); return tmp2.set(g.position.x, g.position.y + 0.9, g.position.z);
  }
  // The trail's own special: the same animals and rocks you meet as hazards, sent on purpose.
  roller(id) {
    const L = (ROLLERS[LOCAL[this.track.def.id]] || ROLLERS.tumblers).look, g = new THREE.Group(), spin = new THREE.Group(), p = { walk: 0, size: 1, roll: 0 }; g.add(spin); let ball = 0;
    const m = obj(L === 'bull' ? props.createBull() : L === 'cow' ? props.createCow(id) : L === 'cart' ? props.createCart() : L === 'flood' ? props.createWave() : (ball = L === 'snowball' ? 2.5 : L === 'boulder' ? 2.2 : 1.6, L === 'snowball' ? props.createSnowball() : L === 'boulder' ? createPeril('boulder', 'idol') : props.createThicket()));
    spin.add(m.group); if (ball) { m.group.scale.setScalar(ball); spin.position.y = ball; if (L === 'snowball') m.group.position.y = -ball * 0.92; }
    return { group: g, animate: (e, dt) => { const t = e?.t || 0; if (ball) { spin.rotation.x += (dt || 0) * 38 / ball * 0.6; if (L === 'tumble') spin.position.y = ball + Math.abs(Math.sin(t * 6 + id)) * 0.9; } else if (L === 'bull' || L === 'cow') { p.walk = t * 1.25 + id; spin.position.y = Math.abs(Math.sin(p.walk * 14)) * 0.3; spin.rotation.x = Math.sin(p.walk * 14) * 0.1; m.animate?.(p, dt); } else m.animate?.(p, dt); }, dispose: () => m.dispose?.() };
  }
  // A thing that turns up for a moment and goes: the worm that answers the call, the mushroom under your hooves.
  cameo(m, x, y, z, yaw, life, move) { m = obj(m); m.group.position.set(x, y, z); m.group.rotation.y = yaw; this.scene.add(m.group); this.cameos.push({ m, t: 0, life, move }); }
  // 0 = close enough to see every fold of the cape, 1 = in the distance, 2 = behind every camera, so not worth moving at all.
  far(x, z) {
    if (this.fresh || this.views.some((v) => v.spec.director)) return 0; let k = 2; const many = this.views.length > 2 ? 22 : 38;
    for (const v of this.views) { const c = v.cam.position, e = v.cam.matrixWorld.elements, dx = x - c.x, dz = z - c.z, d = Math.sqrt(dx * dx + dz * dz); if (d < 9 || (d < 260 && -(dx * e[8] + dz * e[10]) > -4)) k = Math.min(k, d < many ? 0 : 1); if (!k) break; }
    return k;
  }
  near(x, z) { for (const v of this.views) { const dx = v.cam.position.x - x, dz = v.cam.position.z - z; if (dx * dx + dz * dz < 26000) return true; } return this.fresh; }

  syncProps(world, dt) {
    const fx = this.fx, T = this.track, t = this.time;
    this.crates.forEach((c, i) => { const up = !(world.boxT[i] > 0); c.k = up ? Math.min(1, c.k + dt * 2.6) : 0; const g = c.m.group, k = c.k; g.visible = k > 0.01; if (!g.visible) return; const pop = k < 1 ? 1 + Math.sin(k * Math.PI) * 0.35 : 1; g.scale.setScalar(smooth(k) * pop * 1.15); g.position.set(c.b.x, c.b.y + 0.35 + Math.sin(t * 2.4 + c.ph) * 0.14, c.b.z); g.rotation.y = t * 1.1 + c.ph; c.m.animate?.(t, dt); fx.shadow(c.b.x, c.b.y, c.b.z, 0, 1.6, 1.6, 0, 0, k * 0.9); });
    for (const b of this.barrels) { const g = b.m.group; if (b.down > 0) { b.down -= dt; b.v.y -= 24 * dt; g.position.addScaledVector(b.v, dt); g.rotation.x += b.w.x * dt; g.rotation.z += b.w.z * dt; if (g.position.y < b.b.y + 0.35 && b.v.y < 0) { g.position.y = b.b.y + 0.35; b.v.y *= -0.4; b.v.x *= 0.7; b.v.z *= 0.7; b.w.multiplyScalar(0.8); } if (b.down <= 0) { g.position.set(b.b.x, b.b.y, b.b.z); g.rotation.set(0, 0, 0); b.k = 0; } } if (b.k < 1) { b.k = Math.min(1, b.k + dt * 3); g.scale.setScalar(smooth(b.k) * (1 + Math.sin(b.k * Math.PI) * 0.25)); } if (b.down <= 0) fx.shadow(b.b.x, b.b.y, b.b.z, 0, 1.5, 1.5, 0, 0, 1); }
    for (const z of this.hazards) { const parts = T.hazardParts(z.h, world.time); z.parts.forEach((q, i) => { const p = parts[i], g = q.m.group; q.p = p;
      if (p.type === 'train') { const front = p.front < p.span ? p.front : p.back + p.len; g.visible = p.running; if (p.running) { const rx = -Math.cos(z.h.yaw), rz = Math.sin(z.h.yaw); g.position.set(z.h.x + rx * front, z.h.y, z.h.z + rz * front); g.rotation.y = p.yaw; if (Math.abs(front - 3) < p.span) for (let k = fx.n(dt * 60); k--;) fx.smoke(z.h.x + rx * (front - 2.5), z.h.y + 5, z.h.z + rz * (front - 2.5), rx * 14, rz * 14, k % 3 === 0); if (this.near(g.position.x, g.position.z)) for (let k = fx.n(dt * 50); k--;) { const d = p.back + Math.random() * (p.front - p.back); fx.p(0, z.h.x + rx * d, z.h.y + 0.3, z.h.z + rz * d, rx * 9 + (Math.random() - 0.5) * 9, 1 + Math.random() * 2, rz * 9 + (Math.random() - 0.5) * 9, 1, 0.8, 3, fx.dust, 0.6, 2, 0.4); } } }
      else if (p.type === 'ball') { const o = T.on(z.h).at(z.h.s, loc); g.position.set(o.x, o.y + 14.6, o.z); g.rotation.set(0, o.yaw, p.a * 0.98); fx.shadow(p.x, o.y, p.z, 0, 4, 4, 0, 0, 1); }
      else if (p.type === 'vent') { g.position.set(p.x, p.y, p.z); if (p.on && this.near(p.x, p.z)) for (let k = fx.n(dt * 70); k--;) fx.p(3, p.x + (Math.random() - 0.5) * 3, p.y + 0.3, p.z + (Math.random() - 0.5) * 3, 0, 14 + Math.random() * 9, 0, 0.5, 1.3, 0.4, p.look === 'geyser' ? rgb(k % 3 ? '#8ff0ff' : '#ffffff') : rgb('#ff9a1c'), 1, 0.6, 0); else if (p.warn) g.position.y += Math.random() * 0.12; }
      else if (p.type === 'tree') { g.position.set(p.x, p.y - 0.2, p.z); g.rotation.y = p.yaw; if (p.k > 0.95 && !(q.was > 0.95) && this.near(p.x, p.z)) { const c = Math.cos(p.yaw) * p.side, b = -Math.sin(p.yaw) * p.side; for (let k = 2; k < 14; k += 3) fx.poof(p.x + c * k, p.y, p.z + b * k, fx.dust, 0.7); for (const v of this.views) if (v.s && Math.hypot(v.cam.position.x - p.x, v.cam.position.z - p.z) < 55) v.s.shake = Math.max(v.s.shake, 0.45); } q.was = p.k; if (p.warn && this.near(p.x, p.z)) for (let k = fx.n(dt * 24); k--;) fx.p(1, p.x + (Math.random() - 0.5) * 4, p.y + 5 + Math.random() * 6, p.z + (Math.random() - 0.5) * 4, 0, 0, 0, 1, 0.22, 0, rgb('#a8d83a'), 1, 0.5, -9); }
      else if (p.type === 'worm') { g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; if (this.near(p.x, p.z)) { const at = p.warn || (p.inA && p.k < 0.3) ? [p.ax, p.az] : p.inB ? [p.bx, p.bz] : null; if (at) for (let k = fx.n(dt * (p.warn ? 45 : 80)); k--;) fx.p(k % 3 ? 1 : 0, at[0] + (Math.random() - 0.5) * 5, p.y + 0.4, at[1] + (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 6, 3 + Math.random() * 8, (Math.random() - 0.5) * 6, 0.9, 0.35, k % 3 ? 0.2 : 2.4, fx.dust, 0.9, 1, -14); if (p.inA && !q.was) this.thump(p.x, p.z, 0.4); } q.was = p.inA; fx.shadow(p.x, p.y, p.z, p.yaw, 6, 2, 0, 0, p.k > 0 && p.k < 1 ? 1 : 0); }
      else if (p.type === 'strike') { g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; if (p.on && q.was !== p.n && this.near(p.x, p.z)) { q.was = p.n; this.thump(p.x, p.z, p.look === 'bolt' ? 0.55 : 0.4); for (let k = fx.n(p.look === 'bolt' ? 26 : 34); k--;) { const a = Math.random() * 6.28, v = 4 + Math.random() * 13; fx.p(p.look === 'bolt' ? 2 : 1, p.x, p.y + 0.5, p.z, Math.cos(a) * v, 3 + Math.random() * 11, Math.sin(a) * v, 0.7, p.look === 'bolt' ? 0.14 : 0.4, p.look === 'bolt' ? 2.2 : 0.2, p.look === 'bolt' ? LEVEL[3] : fx.clod, 1, 0.5, -20); } } }
      else { g.position.set(p.x, p.y, p.z); g.rotation.y = q.yaw = q.yaw === undefined ? p.yaw : dampA(q.yaw, p.yaw, 6, dt); g.visible = (p.scale ?? 1) > 0.05; g.scale.setScalar(Math.max(0.05, p.scale ?? 1)); if (g.visible) fx.shadow(p.x, p.y, p.z, p.yaw, 1.7, 3, 0, 0, p.scale ?? 1); }
      if (q.fly > 0) { q.fly -= dt; const u = 1.5 - q.fly, sx = -Math.cos(p.yaw + Math.PI) * q.fs, sz = Math.sin(p.yaw + Math.PI) * q.fs; if (q.burst || q.fly < 0.25) g.visible = false; else { g.position.x += sx * 20 * u; g.position.z += sz * 20 * u; g.position.y += 15 * u - 13 * u * u; g.rotation.z = q.fs * u * 7; } q.flew = 1; } else if (q.flew) { q.flew = 0; g.visible = true; g.rotation.z = 0; }
      q.m.animate?.(p, dt); }); }
    for (let i = this.cameos.length; i--;) { const c = this.cameos[i]; c.t += dt; if (c.t >= c.life) { free(c.m); this.cameos.splice(i, 1); } else c.move(c.m, c.t / c.life, dt); }
    const live = new Set();
    for (const e of world.ents) { live.add(e.id); let v = this.ents.get(e.id); if (!v || v.type !== e.type) { if (v) free(v.m); v = { type: e.type, m: obj(e.type === E.ROLL ? this.roller(e.id) : e.type === E.OWN ? createOwn(T.def.id) || props.createEntity(E.SHOE) : props.createEntity(e.type)), a: 0, x: 0, z: 0 }; this.scene.add(v.m.group); this.ents.set(e.id, v); }
      const p = T.on(e).place(e.s, e.d), g = v.m.group, ty = p.y + e.h; if (!v.a) { v.x = p.x; v.z = p.z; } const mx = p.x - v.x, mz = p.z - v.z, my = v.a ? ty - v.y : 0, vx = mx / Math.max(dt, 0.004), vz = mz / Math.max(dt, 0.004); v.a++; v.y = ty; v.x = p.x; v.z = p.z; g.position.set(p.x, ty, p.z); g.rotation.y = e.vs || e.vd ? p.yaw - Math.atan2(e.vd, e.vs < -1 ? e.vs : Math.max(1, e.vs)) : p.yaw; v.m.animate?.(e, dt); fx.shadow(p.x, p.y, p.z, p.yaw, e.type === E.DEVIL ? 4 : 1.5, e.type === E.DEVIL ? 4 : 1.5, 0, 0, 1); if (!this.near(p.x, p.z)) continue;
      if (e.type === E.ROLL) { const wet = ROLLERS[LOCAL[T.def.id]]?.look === 'flood'; for (let k = fx.n(dt * (wet ? 150 : 60)); k--;) { const w = (Math.random() - 0.5) * (wet ? 13 : 3); fx.p(k % 3 ? 0 : 1, p.x + Math.cos(p.yaw) * w, p.y + 0.3 + (wet ? Math.random() * 3 : 0), p.z - Math.sin(p.yaw) * w, vx * 0.6 + (Math.random() - 0.5) * 6, 2 + Math.random() * 6, vz * 0.6 + (Math.random() - 0.5) * 6, 0.8, k % 3 ? 0.7 : 0.25, k % 3 ? 2.6 : 0, wet ? FOAM : fx.dust, 0.8, 1.5, k % 3 ? 0 : -16); } this.thump(p.x, p.z, 0.12); }
      else if (e.type === E.BOLT) { if (dt > 0) { fx.p(4, p.x, p.y + 0.25, p.z, 0, 0, 0, 0.16, 5 - e.t * 2.4, 3.4 - e.t * 1.6, e.h ? LEVEL[2] : LEVEL[1], 1, 0.1, 0); if (Math.random() < 0.6) fx.p(2, p.x + (Math.random() - 0.5) * 5, p.y + 9, p.z + (Math.random() - 0.5) * 5, 0, -40, 0, 0.2, 0.1, 3, LEVEL[1], 1, 0.1, 0); } }
      else if (e.type === E.DEVIL) fx.devil(p.x, p.y, p.z, vx, vz); else if (e.type === E.TNT) fx.fuse(p.x, ty + 1, p.z); else if (e.type === E.ROCKET) { if (dt > 0 && v.a > 1) fx.rocket(p.x, ty, p.z, mx, my, mz, vx, vz, clamp(dt * 60, 0.3, 2.5) * (this.lite ? 0.6 : 1)); }
      else if (e.type === E.KEG) { if (dt > 0) { tmp.copy(v.m.fuse); g.updateMatrixWorld(true); g.children[0].children[0].localToWorld(tmp); if (Math.random() < 0.7) fx.fuse(tmp.x, tmp.y, tmp.z); if (Math.abs(e.vs) > 6 && Math.random() < fx.dens) fx.p(0, p.x, p.y + 0.2, p.z, vx * 0.5, 1.4, vz * 0.5, 0.7, 0.5, 2, fx.dust, 0.6, 2, 0.3); else if (e.t > 13 && Math.random() < 0.4) fx.smoke(tmp.x, tmp.y, tmp.z, 0, 0, true); } }
      else if (e.type === E.TUMBLE && Math.random() < 0.6) fx.p(0, p.x, p.y + 0.2, p.z, vx * 0.5, 1.5, vz * 0.5, 0.7, 0.5, 1.9, fx.dust, 0.6, 2, 0.3); else if (e.type === E.SHOE) { fx.p(2, p.x, ty + 0.9, p.z, vx * 0.6, 0, vz * 0.6, 0.3, 0.14, 3.4, LEVEL[3], 0.9, 0.2, 0); if (Math.random() < 0.5) fx.p(6, p.x, ty + 0.9, p.z, vx * 0.4, 1, vz * 0.4, 0.4, 0.9, 0.2, LEVEL[3], 1, 1, 0); } }
    for (const [id, v] of this.ents) if (!live.has(id)) { free(v.m); this.ents.delete(id); }
  }

  wind(world, poses, dt) { // gusts: a few thin streaks while one winds up, then a wall of them going the way it will push you
    const T = world.track, fx = this.fx, o = {}; for (const v of this.views) { const p = poses[v.spec.racer], r = world.racers[v.spec.racer]; if (!p || !r || !T.gusty[r.idx % T.N]) continue; const g = T.gust(world.time), k = Math.abs(g.push); if (!g.warn && k < 0.1) continue; T.at(r.s + 14, o);
      for (let n = fx.n(dt * (g.warn ? 160 : 520)); n--;) { const a = Math.random() ** 1.5 * 44 - 12, l = -g.side * (2 + Math.random() * 17), sp = g.side * (g.warn ? 20 : 44) * (0.7 + Math.random() * 0.6), t = n % 3, y = o.y + 0.3 + Math.random() ** 2 * 6; fx.p(t === 0 ? 0 : t === 1 ? 1 : 2, o.x + o.tx * a - o.tz * l, y, o.z + o.tz * a + o.tx * l, -o.tz * sp, t === 1 ? 2 : 0.3, o.tx * sp, 0.75, t === 0 ? 0.8 : t === 1 ? 0.13 + Math.random() * 0.14 : 0.12, t === 0 ? 3.8 : t === 1 ? 0.1 : 3.4, t === 2 ? POWDER[0] : t ? GRIT : GALE, t === 0 ? 0.8 : 1, 0.1, t === 1 ? -2 : 0); } }
  }
  thump(x, z, k) { for (const v of this.views) if (v.s && Math.hypot(v.cam.position.x - x, v.cam.position.z - z) < 60) v.s.shake = Math.max(v.s.shake, k); }

  // A blow the whole screen feels. The riders in it get the full treatment; anyone close by sees a smaller one.
  // sg = which way the victim flies (1 = to their right), by = racer whose colour paints it.
  strike(poses, a, b, { sg = 1, k = 1, col, by = a } = {}) {
    const q = poses[b], p = poses[a] ?? q; if (!q) return; const h = this.horses[b], c = col || rgb(riderOf(this.horses[by]?.look ?? 0).color), rx = -Math.cos(q.yaw) * sg, rz = Math.sin(q.yaw) * sg;
    const x = lerp(p.x, q.x, 0.6), y = Math.max(p.y, q.y), z = lerp(p.z, q.z, 0.6); this.fx.wham(x, y, z, (h?.vx || 0) * 0.8, (h?.vz || 0) * 0.8, rx, rz, c, k);
    this.scrawl(x, y, z, h, c, k, sg);
    if (h) h.fling = { t: 0, sg, k: k * 1.25, c }; if (k > 0.7) for (const i of new Set([a, b])) if (this.horses[i]) this.horses[i].hold = 0.1; // both of them freeze on contact, weapon still out, so you see who hit whom
    for (const v of this.views) { const s = v.s; if (!s) continue; const me = v.spec.racer, inIt = me === a || me === b, d = Math.hypot(v.cam.position.x - x, v.cam.position.z - z); if (!inIt && d > 42) continue; const w = inIt ? k : k * 0.5 * (1 - d / 60);
      if (inIt) { if (me === a && a !== b) s.wide = Math.max(s.wide || 0, k); else s.punch = k * 0.5; // your own hit: the lens opens so you see them go. Taking one: it lurches in
        s.shake = Math.max(s.shake, (me === b ? 0.6 : 0.22) * k); // felt through the camera. Nothing is drawn over the riders
        s.knock = (me === b ? 0.2 : -0.09) * k * sg; } else s.shake = Math.max(s.shake, 0.12 * w); }
  }

  // One small splat of paint where the blow lands, gone in a blink, and cracks underfoot for a big one. The swing and the fall are the show.
  scrawl(x, y, z, h, c, k, sg) {
    if (!this.near(x, z)) return; const m = this.comic, vx = (h?.vx || 0) * 1.75, vz = (h?.vz || 0) * 1.75, l = Math.hypot(vx, vz) || 1, sx = (-vz / l) * sg, sz = (vx / l) * sg, r = Math.random, o = { vx, vz, c };
    m.add(C.SPLAT, x + sx * 1.2, y + 2, z + sz * 1.2, { ...o, size: 0.95 * Math.min(1.2, k), life: 0.2, tilt: r() * 6 }); if (k > 1.2) m.add(C.CRACKS, x, y, z, { ...o, vx: 0, vz: 0, size: 4.5, life: 0.8, flat: 1, tilt: r() * 6 });
  }

  event(e, world, poses) {
    const fx = this.fx, h = this.horses[e.i], p = poses[e.i], x = p?.x ?? e.x, y = p?.y ?? e.y, z = p?.z ?? e.z, vx = h?.vx || 0, vz = h?.vz || 0, mine = (f) => { for (const v of this.views) if (v.spec.racer === e.i && v.s) f(v.s); };
    const quake = (R, k, ex = e.x, ez = e.z) => { for (const v of this.views) if (v.s) { const d = Math.hypot(v.cam.position.x - ex, v.cam.position.z - ez); if (d < R) v.s.shake = Math.max(v.s.shake, k * (1 - d / R)); } };
    switch (e.type) {
      case 'boost': { const c = e.k === 'slide' ? LEVEL[e.lv || 1] : e.k === 'start' || e.k === 'carrot' ? LEVEL[2] : e.k === 'draft' ? rgb('#a8e8ff') : LEVEL[3]; fx.boostPop(x, y, z, vx, vz, c); mine((s) => { s.kick = Math.max(s.kick, e.k === 'pad' || e.k === 'clear' || e.k === 'draft' ? 0.55 : 1); s.shake = Math.max(s.shake, 0.22); s.tint.setRGB(...c).lerp(WHITE, 0.55); }); break; }
      case 'charge': fx.p(4, x, y + 0.25, z, vx, 0, vz, 0.3, 4.5, 1.2, LEVEL[e.lv], 1, 0.1, 0); fx.p(7, x, y + 0.5, z, vx, 0, vz, 0.2, 2.5, 4, LEVEL[e.lv], 0.8, 0.1, 0); break;
      case 'hop': fx.poof(x, y - 0.3, z, fx.dust, 0.35); break;
      case 'reel': mine((s) => { s.kick = Math.max(s.kick, 0.18 + e.p * 0.045); s.shake = Math.max(s.shake, 0.1); s.dip = 0.12; }); if (h?.m.hand?.y) fx.p(7, h.m.hand.x, h.m.hand.y, h.m.hand.z, vx, 0, vz, 0.14, 0.8, 1.8 + e.p * 0.12, LEVEL[e.p > 6 ? 3 : 2], 1, 0.2, 0); break;
      case 'jump': if (e.k === 'log') { const a = p?.yaw || 0; fx.spray(x, y, z, vx, vz, -Math.cos(a), Math.sin(a), FOAM); } else fx.land(x, y, z, vx, vz, 0.45); break;
      case 'rip': { const c = rgb(riderOf(h?.look ?? 0).color), big = e.k !== 'ramp'; fx.boostPop(x, y, z, vx, vz, big ? LEVEL[3] : LEVEL[2]); fx.land(x, y, z, vx * 0.6, vz * 0.6, 0.9); mine((s) => { s.rip = big ? 1 : 0.7; s.kick = Math.max(s.kick, big ? 1.1 : 0.8); s.shake = Math.max(s.shake, big ? 0.55 : 0.32); s.tint.setRGB(...c).lerp(WHITE, 0.4); });
        break; }
      case 'stomp': { const c = rgb(riderOf(h?.look ?? 0).color); if (this.near(x, z)) this.comic.add(C.TORN, x, y, z, { size: 4.2, life: 0.55, flat: 1, tilt: Math.random() * 6, c }); fx.boostPop(x, y, z, vx * 0.5, vz * 0.5, LEVEL[3]); quake(24, 0.5, x, z); break; }
      case 'land': { const k = clamp((e.v || 18) / 26, 0.5, 1.8); fx.land(x, y, z, vx, vz, k); if (k > 0.8 && this.near(x, z)) this.comic.add(C.CRACKS, x, y, z, { size: 5.5 * k, life: 1, flat: 1, tilt: Math.random() * 6, c: rgb(riderOf(h?.look ?? 0).color) }); mine((s) => { s.dip = -0.9 - k * 0.45; s.dipV = -k * 5; s.shake = Math.max(s.shake, 0.28 + k * 0.3); s.punch = Math.max(s.punch || 0, k * 0.3); s.rip = 0; }); break; }
      case 'trick': h?.m.stunt(e.k, e.t); // falls through
      case 'clear': fx.clean(x, y + 0.4, z, vx * 0.8, vz * 0.8); break;
      case 'bump': fx.impact(x, y, z, vx, vz, clamp((e.v || 8) / 18, 0.4, 1.2)); mine((s) => { s.shake = Math.max(s.shake, clamp((e.v || 8) / 45, 0.12, 0.5)); }); break;
      case 'clash': { const q = poses[e.j]; if (q) fx.impact((x + q.x) / 2, y + 0.4, (z + q.z) / 2, vx, vz, clamp((e.v || 4) / 12, 0.35, 0.9)); mine((s) => { s.shake = Math.max(s.shake, 0.14); }); break; }
      case 'box': { const b = this.track.boxes[e.b]; if (b) fx.shatter(b.x, b.y, b.z, vx, vz); break; }
      case 'hit': quake(30, 0.5, x, z); if (e.k === 'ram' && this.horses[e.i]) this.horses[e.i].flat = 0.6; mine((s) => { s.hit = 0.25; s.shake = Math.max(s.shake, 0.45); }); if (e.k !== 'slam' && e.k !== 'kick') this.strike(poses, e.by >= 0 && poses[e.by] && e.k === 'ram' ? e.by : e.i, e.i, { sg: Math.random() < 0.5 ? -1 : 1, k: e.k === 'ram' ? 1.5 : 1, by: e.by >= 0 ? e.by : e.i }); fx.impact(x, y + 0.5, z, vx, vz, 0.7); fx.land(x, y, z, vx * 0.5, vz * 0.5, 0.35); break;
      case 'block': fx.impact(x, y, z, vx, vz, 1.3); break;
      case 'boom': { const k = e.big ? 1.6 : 1; fx.explode(e.x, e.y, e.z, k, this.lite); if (this.near(e.x, e.z)) { this.comic.add(C.CRACKS, e.x, e.y, e.z, { size: 8 * k, life: 1, flat: 1, c: LEVEL[3] }); } quake(75 * k, e.big ? 1.7 : 1.2); for (const v of this.views) if (v.s) { const d = Math.hypot(v.cam.position.x - e.x, v.cam.position.z - e.z), n = 1 - d / (34 * k); if (n > 0) v.s.punch = Math.max(v.s.punch || 0, 0.7 * n); } break; }
      case 'gat': { const f = e.face < 0 ? -1 : 1, dx = Math.sin(p?.yaw || 0) * f, dz = Math.cos(p?.yaw || 0) * f, hd = h?.m.hand; if (!this.near(x, z)) break; fx.gat((hd?.y ? hd.x : x) + dx * 1.6, hd?.y ? hd.y + 0.18 : y + 2, (hd?.y ? hd.z : z) + dz * 1.6, dx, dz, vx, vz, this.lite, f < 0 ? 0.55 : 1); mine((s) => { s.shake = Math.max(s.shake, 0.14); }); break; }
      case 'cancel': { const q = poses[e.j], o = this.horses[e.j]; if (!p || !q) break; fx.clang((x + q.x) / 2, Math.max(y, q.y) + 1.7, (z + q.z) / 2, vx, vz, -Math.cos(p.yaw) * e.sg, Math.sin(p.yaw) * e.sg);
        for (const [k, sg] of [[h, -e.sg], [o, e.sg]]) if (k) { k.fling = { t: 0, sg, k: 0.5, c: LEVEL[3] }; k.hold = 0.06; } for (const v of this.views) if (v.s && (v.spec.racer === e.i || v.spec.racer === e.j)) { v.s.shake = Math.max(v.s.shake, 0.55); v.s.punch = Math.max(v.s.punch || 0, 0.5); } break; }
      case 'zap': { for (let k = 0, x0 = e.x, z0 = e.z; k < 9; k++) { const c = LEVEL[k % 2 ? 1 : 3]; fx.p(2, x0, e.y + 2 + k * 4, z0, (Math.random() - 0.5) * 14, 60, (Math.random() - 0.5) * 14, 0.28, 0.7, 7, c, 1, 0.1, 0); } fx.explode(e.x, e.y, e.z, 0.7, true); quake(80, 1.1); if (this.near(e.x, e.z)) { this.comic.add(C.BOLT, e.x, e.y + 5, e.z, { size: 9, life: 0.3, c: LEVEL[1] }); this.comic.add(C.CRACKS, e.x, e.y, e.z, { size: 6.5, life: 1, flat: 1, c: LEVEL[3] }); } break; }
      case 'poof': fx.poof(e.x, e.y, e.z); break;
      case 'door': if (e.k === 'lit') { fx.boostPop(x, y, z, vx, vz, LEVEL[2]); mine((s) => { s.kick = 1; }); } else { for (let k = fx.n(22); k--;) fx.p(1, x + (Math.random() - 0.5) * 4, y + Math.random() * 4.4, z + (Math.random() - 0.5) * 4, vx * (0.5 + Math.random() * 0.5) + (Math.random() - 0.5) * 9, 2 + Math.random() * 7, vz * (0.5 + Math.random() * 0.5) + (Math.random() - 0.5) * 9, 0.9, 0.3 + Math.random() * 0.3, 0.2, DOORWOOD[k % 3], 1, 0.4, -20); quake(16, 0.3, x, z); mine((s) => { s.shake = Math.max(s.shake, 0.3); }); } break; // Motel Nowhere's doors
      case 'alarm': quake(22, 0.28); break;
      case 'stumble': fx.land(x, y, z, vx, vz, 0.8); for (let i = fx.n(12); i--;) fx.p(1, x, y + 0.4, z, vx * 0.6 + (Math.random() - 0.5) * 9, 3 + Math.random() * 5, vz * 0.6 + (Math.random() - 0.5) * 9, 0.9, 0.22, 0, rgb('#8a5a2c'), 1, 0.4, -20); if (e.by >= 0 && e.k !== 'kick') this.strike(poses, e.i, e.i, { sg: Math.random() < 0.5 ? -1 : 1, k: e.k === 'blast' ? 1.15 : 0.75, by: e.by }); mine((s) => { s.shake = Math.max(s.shake, 0.55); s.dip = -0.7; }); break;
      case 'barrel': { const b = this.barrels[e.c]; if (!b) break; { fx.impact(b.b.x, b.b.y, b.b.z, vx, vz, 1); if (b.down <= 0) { b.down = 3.2; const a = Math.random() - 0.5; b.v.set(vx * 0.75 - vz * a * 0.4, 8 + Math.random() * 3, vz * 0.75 + vx * a * 0.4); b.w.set(9 + Math.random() * 6, 0, (Math.random() - 0.5) * 14); } } break; }
      case 'use': { const id = ITEMS[e.item]?.id; if (id === 'sixshooter' || id === 'shotgun') h?.m.act(id, e.face || 1); else if (THROWN.has(id)) { const f = e.face < 0 || id === 'snake' ? -1 : 1, dx = Math.sin(p?.yaw || 0) * f, dz = Math.cos(p?.yaw || 0) * f; h?.m.act('toss', f); // a puff and a few lines the way it went
          for (let i = fx.n(16); i--;) fx.p(2, x + dx * 2, y + 1.6 + Math.random(), z + dz * 2, vx + dx * (10 + Math.random() * 20), Math.random() * 3, vz + dz * (10 + Math.random() * 20), 0.2, 0.1, 2.2, LEVEL[3], 0.9, 1, 0); for (let i = fx.n(id === 'rocket' ? 26 : 9); i--;) fx.p(0, x + dx * 2, y + 1.5, z + dz * 2, vx * 0.85 - (id === 'rocket' ? dx * 9 * Math.random() : 0) + (Math.random() - 0.5) * 5, 1 + Math.random() * 2, vz * 0.85 - (id === 'rocket' ? dz * 9 * Math.random() : 0) + (Math.random() - 0.5) * 5, 0.7, 0.5, 2.2, rgb('#e8e2d8'), 0.6, 2, 0.5);
          if (id === 'rocket') { fx.p(9, x + dx * 2.4, y + 1.6, z + dz * 2.4, vx, 0, vz, 0.12, 2, 3.4, LEVEL[2], 1, 0.2, 0); mine((s) => { s.shake = Math.max(s.shake, 0.3); }); } break; }
        if (id === 'thumper' || id === 'bouncer') { const yaw = p?.yaw || 0; if (this.near(x, z)) { if (id === 'bouncer') { const s = props.createShroom(); s.boing(); this.cameo(s, x, h.ground, z, yaw, 0.9, (m, u, d) => { m.group.scale.setScalar(Math.max(0.01, Math.min(1, u * 9) * (1 - smooth((u - 0.7) / 0.3)) * 1.25)); m.animate(null, d); }); } else { const q = { span: 7, side: baseOf(h.look) % 2 ? 1 : -1, k: 0, inA: true }; this.cameo(createPeril('worm', ''), x + Math.sin(yaw) * 26, h.ground, z + Math.cos(yaw) * 26, yaw, 1.5, (m, u, d) => { q.k = Math.min(0.999, 0.12 + u * 0.88); m.animate(q, d); }); } } fx.land(x, y, z, vx * 0.3, vz * 0.3, 1.3); break; }
        if (id === 'phantom') h.ghost = true;
        if (id === 'gatling') break; if (id === 'saddle') { fx.boostPop(x, y, z, vx, vz, LEVEL[2]); mine((s) => { s.punch = 0.6; s.shake = Math.max(s.shake, 0.5); }); break; }
        if (id === 'sixshooter' || id === 'shotgun') { const f = e.face || 1, big = id === 'shotgun', dx = Math.sin(p?.yaw || 0) * f, dz = Math.cos(p?.yaw || 0) * f, mx = x + dx * 2.2, mz = z + dz * 2.2;
        fx.p(7, mx, y + 2, mz, vx, 0, vz, 0.12, big ? 5 : 2.6, 1, LEVEL[3], 1, 0.2, 0); fx.p(3, mx, y + 2, mz, vx + dx * 9, 0.5, vz + dz * 9, 0.22, 0.8, big ? 3.4 : 1.8, LEVEL[2], 1, 2, 0); for (let i = fx.n(big ? 60 : 18); i--;) { const a = (Math.random() - 0.5) * (big ? 0.75 : 0.25), ca = Math.cos(a), sa = Math.sin(a), w = 14 + Math.random() * (big ? 46 : 30); fx.p(2, mx, y + 2, mz, vx + (dx * ca - dz * sa) * w, (Math.random() - 0.4) * 7, vz + (dz * ca + dx * sa) * w, 0.12 + Math.random() * 0.2, 0.11, 2.4, LEVEL[3], 1, 1, 0); } for (let i = fx.n(big ? 14 : 5); i--;) fx.p(0, mx, y + 2, mz, vx * 0.8 + dx * 6 * Math.random(), 1 + Math.random(), vz * 0.8 + dz * 6 * Math.random(), 0.8, 0.5, big ? 3 : 1.6, rgb('#e8e2d8'), 0.6, 2, 0.5);
        mine((s) => { s.shake = Math.max(s.shake, big ? 0.85 : 0.35); s.punch = big ? 0.8 : 0.3; s.dip = big ? 0.9 : 0.3; }); break; } }
        if (ITEMS[e.item]?.id === 'star') fx.boostPop(x, y, z, vx, vz, LEVEL[3]); else if (e.item) fx.poof(x, y + 0.5, z, fx.dust, 0.5); break;
      case 'buck': fx.land(x, y, z, 0, 0, 0.7); break;
      case 'kick': fx.boostPop(x, y, z, vx, vz, LEVEL[2]); mine((s) => { s.kick = Math.max(s.kick, 0.8); }); break;
      case 'parry': { // steel on stone: sparks, a ring, and the thing goes flying
        const sx = -Math.cos(p?.yaw || 0) * e.sg, sz = Math.sin(p?.yaw || 0) * e.sg, fx1 = x + Math.sin(p?.yaw || 0) * 2.4 + sx, fz1 = z + Math.cos(p?.yaw || 0) * 2.4 + sz, q = e.n >= 0 ? this.hazards.flatMap((z) => z.parts)[e.n] : null;
        fx.impact(fx1, y + 0.6, fz1, vx, vz, 0.8);
        for (let i = fx.n(34); i--;) { const a = Math.random() * 6.28, v = 8 + Math.random() * 22; fx.p(2, fx1, y + 2, fz1, vx * 0.6 + Math.cos(a) * v, 2 + Math.random() * 12, vz * 0.6 + Math.sin(a) * v, 0.25 + Math.random() * 0.3, 0.12, 2.4, LEVEL[3], 1, 0.8, -14); }
        if (q) { q.fly = 1.5; q.fs = e.sg; const soft = q.p?.type === 'snowball', hard = q.p?.type === 'boulder'; if (soft || hard) { q.burst = 1; for (let i = fx.n(30); i--;) fx.p(1, fx1, y + 1 + Math.random() * 2, fz1, vx * 0.5 + (Math.random() - 0.5) * 24, 3 + Math.random() * 11, vz * 0.5 + (Math.random() - 0.5) * 24, 1, 0.3 + Math.random() * 0.4, 0, soft ? rgb('#f4fbff') : fx.clod, 1, 0.3, -22); } else q.burst = 0; }
        quake(40, 0.4, x, z); mine((s) => { s.kick = 1; s.punch = 0.6; s.shake = Math.max(s.shake, 0.5); }); break; }
      case 'jabhit': this.strike(poses, e.i, e.j, { sg: e.sg, k: e.hard ? 1.35 : 1 }); quake(30, 0.4, x, z); mine((s) => { s.kick = 0.8; }); break;
      case 'slam': { const q = poses[e.j], sg = q && (q.x - x) * -Math.cos(p.yaw) + (q.z - z) * Math.sin(p.yaw) < 0 ? -1 : 1; this.strike(poses, e.i, e.j, { sg, k: 1.35 }); quake(40, 0.6, x, z); mine((s) => { s.kick = 1; }); break; }
      case 'shot': this.strike(poses, e.i, e.i, { sg: Math.random() < 0.5 ? -1 : 1, k: 0.5, by: e.by >= 0 ? e.by : e.i }); break;
      case 'mount': fx.poof(x, y, z, fx.dust, 0.25); fx.boostPop(x, y, z, vx, vz, LEVEL[2]); mine((s) => { s.kick = Math.max(s.kick, 0.5); }); break; case 'boing': { let b = null, bd = 1e9; for (const z of this.hazards) for (const q of z.parts) if (q.m.boing) { const d = Math.hypot(q.m.group.position.x - x, q.m.group.position.z - p.z); if (d < bd) { bd = d; b = q; } } b?.m.boing(); fx.boostPop(x, y, z, vx, vz, rgb('#ff6ac8')); mine((s) => { s.punch = 0.3; }); break; }
      case 'vent': fx.boostPop(x, y, z, vx, vz, LEVEL[2]); break; case 'back': fx.poof(x, y + 1, z, fx.dust, 1.4); break;
      case 'plunge': mine((s) => { s.hit = 0.7; }); break;
      case 'finish': fx.confetti(x + Math.sin(p?.yaw || 0) * 6, y + 1.5, z + Math.cos(p?.yaw || 0) * 6, e.place === 1 ? 150 : 70); break;
      case 'go': for (const r of world.racers) fx.land(r.x, r.y, r.z, 0, 0, 0.9); for (const v of this.views) if (v.s) v.s.shake = 0.25; break;
    }
  }

  // ---- Cameras ----
  camera(v, world, poses, dt) {
    const s = v.s || (v.s = { yaw: 0, y: 0, dist: 6, swing: 0, look: 0, fov: 62, kick: 0, shake: 0, dip: 0, dipV: 0, hit: 0, roll: 0, pitch: 0, lines: 0, orbit: 0, bob: 0, blur: 0, init: true, tint: new THREE.Color('#fff'), cut: -1, cutT: 0, pos: new THREE.Vector3(), at: new THREE.Vector3() });
    s.wide = Math.max(0, (s.wide || 0) - dt * 2.4); s.rip = Math.max(0, (s.rip || 0) - dt * 1.1); s.punch = Math.max(0, (s.punch || 0) - dt * 3.2); s.knock = (s.knock || 0) * Math.exp(-7 * dt);
    s.kick = Math.max(0, s.kick - dt * 1.1); s.shake *= Math.exp(-5.5 * dt); s.hit = Math.max(0, s.hit - dt * 1.4); s.dipV += (-s.dip * 170 - s.dipV * 17) * dt; s.dip += s.dipV * dt;
    const i = v.spec.racer, r = i !== undefined ? world.racers[i] : null, cam = v.cam; let pos = s.pos, at = s.at, fov = 62, roll = 0;
    if (!r) fov = this.director(v, s, world, poses, dt); else {
      const p = poses[i], h = this.horses[i];
      this.chase(s, r, p, h, dt); fov = s.fov; roll = s.roll;
      if (r.finT) { // slow orbit once the race is run
        s.orbit += dt; const k = smooth(s.orbit / 1.6), a = p.yaw + Math.PI + s.orbit * 0.55, d = 6.6; tmp.set(p.x + Math.sin(a) * d, p.y + 1.9 + Math.sin(s.orbit * 0.4) * 0.5, p.z + Math.cos(a) * d); this.clear(tmp, r.idx, 0.8, this.track.on(r)); tmp2.set(p.x, p.y + 1.7, p.z); pos.lerp(tmp, k); at.lerp(tmp2, k); fov = lerp(fov, 52, k); roll *= 1 - k;
      } else { s.orbit = 0; if (world.phase === 'count') fov = this.intro(s, world.count, r, p, fov); }
    }
    const a = s.shake, t = this.time; cam.position.copy(pos); if (a > 0.004) { cam.position.x += Math.sin(t * 71) * a * 0.3; cam.position.y += Math.sin(t * 83 + 1) * a * 0.34; cam.position.z += Math.sin(t * 67 + 2) * a * 0.3; }
    cam.up.set(0, 1, 0); cam.lookAt(at); fov += 9 * s.wide * (2 - s.wide) - 13 * s.punch * s.punch; cam.rotateZ(roll + (CALM ? 0 : world.rule?.tilt?.(world) || 0) + s.knock + Math.sin(t * 59) * a * 0.03);
    const asp = cam.aspect, H = 59 * (Math.PI / 180); const need = (2 * Math.atan(Math.tan(H / 2) / asp) * 180) / Math.PI; cam.fov = Math.min(96, Math.max(fov, Math.min(need, 80) + (fov - 62) * 0.7)); cam.updateProjectionMatrix(); s.init = false;
  }
  chase(s, r, p, h, dt) {
    const T = this.track.on(r), boost = r.boostT > 0 || r.trainT > 0 || r.starT > 0, sp = r.speed / TOP;
    if (s.init || Math.hypot(p.x - (s.px ?? p.x), p.z - (s.pz ?? p.z)) > 14) { s.yaw = p.vyaw; s.y = p.y; s.dist = 6; s.swing = s.look = s.roll = 0; } s.px = p.x; s.pz = p.z;
    s.yaw = dampA(s.yaw, r.spinT > 0 ? s.yaw : p.vyaw, r.air > 0.2 ? 3.5 : 6.5, dt);
    s.y = damp(s.y, p.y, p.y < s.y ? 13 : 9, dt); s.y = clamp(s.y, p.y - 1.1, p.y + 1.3);
    const ahead = T.at(r.s + 16 + r.speed * 0.35, loc), bend = clamp(-ahead.curv * 34, -1, 1); // + = trail turns right
    s.look = damp(s.look, bend * clamp(sp, 0, 1), 3, dt); s.swing = damp(s.swing, r.drift * 0.3, r.drift ? 3.2 : 5, dt);
    s.dist = damp(s.dist, 4.75 + clamp(sp, 0, 1.6) * 0.35 + (r.boostT > 0 ? 0.55 : 0) + (r.spinT > 0 ? 0.7 : 0) + (r.down > 0 ? 1.9 : 0) + (r.trainT > 0 ? 7.4 : 0) + (h?.leap?.mode === 3 ? 1.6 : 0), r.down > 0 ? 4 : boost ? 5 : 2.6, dt);
    // Off the edge: the horse tears away from you, the lens goes wide, and the nose tips over to show you the drop.
    const fly = r.air > 0.06 && !r.down ? clamp(s.rip * 1.4, 0, 1) : 0, plunge = r.air > 0.12 ? clamp((-r.vy - 4) / 26, 0, 1) : 0; s.tipT = damp(s.tipT || 0, plunge, 9, dt); s.fly = damp(s.fly || 0, fly, 12, dt); s.dist += s.fly * dt * 5;
    s.roll = damp(s.roll, clamp(-r.steer * 0.035 - r.drift * 0.045 - (h?.bankR || 0) * 0.45, -0.13, 0.13), 4.5, dt);
    s.fov = damp(s.fov, 60 + clamp(sp, 0, 1.2) * 7 + (boost ? 10 : 0) + s.kick * 9 + s.fly * 11 + s.tipT * 5, boost || s.fly > 0.1 ? 11 : 3.5, dt);
    if (r.boostT > 0) s.shake = Math.max(s.shake, 0.045);
    // Ride the stride: a small share of the horse's own rise and fall, less of it in small views.
    const by = h?.m.mesh?.skeleton?.bones[0]?.position.y; if (by !== undefined) { s.byAvg = s.byAvg === undefined ? by : damp(s.byAvg, by, 1.5, dt); s.bob = damp(s.bob, r.air > 0 ? 0 : clamp((by - s.byAvg) * 0.55, -0.055, 0.055) / Math.sqrt(this.views.length), 24, dt); }
    s.blur = damp(s.blur, clamp((sp - 0.7) * 0.05, 0, 0.02) + (r.boostT > 0 ? 0.03 : 0) + s.hit * 0.05, 6, dt);
    s.lines = damp(s.lines, (r.boostT > 0 || r.trainT > 0 ? 0.55 : r.starT > 0 ? 0.6 : r.draft > 0.1 ? 0.2 + 0.3 * Math.min(1, r.draft) : clamp((sp - 0.96) * 2, 0, 0.12)) + s.fly * 0.45 + s.tipT * 0.3, 9, dt); if (r.boostT <= 0) s.tint.lerp(WHITE, 1 - Math.exp(-3 * dt));
    const a = s.yaw + s.swing + (s.side || 0), sx = Math.sin(a), sz = Math.cos(a), fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), rx = -fz, rz = fx, L = h?.leap?.mode ? h.leap : null, jump = L && (L.mode === 1 ? 1 - smooth((L.t - 0.85) / 0.6) : L.mode === 3 ? 1 - smooth((L.t - 0.8) / 0.6) : 0) || 0; s.up = damp(s.up ?? 3.3, r.trainT > 0 ? 9.8 : L ? 4.2 : 3.3, r.trainT > 0 ? 4 : 3, dt); s.side = damp(s.side || 0, jump * (L ? L.e : 0) * (L?.mode === 3 ? -0.4 : 0.45), 5, dt); s.watch = damp(s.watch || 0, r.trainT > 0 ? 1.5 + jump * 1.6 : 0, 5, dt); const up = s.up + s.dip * 0.45 + s.bob;
    s.pos.set(p.x - sx * s.dist, s.y + up, p.z - sz * s.dist); const cg = this.clear(s.pos, r.idx, 1.5, T, r.trainT > 0);
    const g1 = T.surface(r.s + 13, clamp(r.d, -8, 8)), base = lerp(s.y, g1, 0.42); s.pitch = s.init ? base : damp(s.pitch, base, 7, dt);
    s.at.set(p.x + fx * 8.5 + rx * s.look * 3.4, s.pitch + 2.15 + s.dip * 0.25 + s.bob * 0.6 - s.tipT * 1.7 + s.watch, p.z + fz * 8.5 + rz * s.look * 3.4);
    { const e = T.at(r.s + 8.5, loc2), d = (s.at.x - e.x) * -e.tz + (s.at.z - e.z) * e.tx, c = clamp(d, -e.wallL + 3.5, e.wallR - 3.5); s.at.x += -e.tz * (c - d) * 0.7; s.at.z += e.tx * (c - d) * 0.7; } // never stare into a wall
  }
  clear(pos, idx, lift, T = this.track, big = false) { // keep a camera inside the walls, above the dirt and below tunnel roofs
    const o = T.locate(pos.x, pos.z, idx | 0, loc2, 14), pad = o.kind === 2 ? 1.6 : o.kind === 1 ? 3 : o.kind === 3 ? 0.7 : 2.2, open = T.open[o.near], L = Math.max(o.wallL, -open) - pad, R = Math.max(o.wallR, open) - pad;
    const d = clamp(o.d, -L, R); if (d !== o.d) { pos.x += -o.tz * (d - o.d); pos.z += o.tx * (d - o.d); } o.d = d; const g = T.ground(o); if (pos.y < g + lift) pos.y = g + lift; if (o.kind === 2) pos.y = Math.min(pos.y, o.y + 4.2 + (lift === 1.5 && big ? 1.2 : 0)); return g;
  }
  intro(s, count, r, p, fov) { // hero shot, side shot, then swing in behind before the bell
    const t = COUNT - count, a = PRE * 0.36, b = PRE * 0.68, f = Math.sin(p.yaw), c = Math.cos(p.yaw), rx = -c, rz = f;
    if (t < a) { const k = t / a; s.pos.set(p.x + f * (3.7 - k * 0.5) + rx * (0.9 - k * 1.5), p.y + 1.15 + k * 0.25, p.z + c * (3.7 - k * 0.5) + rz * (0.9 - k * 1.5)); s.at.set(p.x, p.y + 1.95, p.z); s.lines = s.blur = 0; return 58; }
    if (t < b) { const k = (t - a) / (b - a), e = r.d > 0 ? 1 : -1; s.pos.set(p.x + rx * e * 5.2 + f * (1.6 - k * 1.8), p.y + 1.5, p.z + rz * e * 5.2 + c * (1.6 - k * 1.8)); s.at.set(p.x + f * 0.2, p.y + 1.6, p.z + c * 0.2); s.lines = s.blur = 0; return 50; }
    if (t < PRE) { const k = smooth((t - b) / (PRE - b)), e = r.d > 0 ? 1 : -1, w = (1 - k) * (1 - k); s.pos.x += (rx * e * 4 - f * 3) * w; s.pos.z += (rz * e * 4 - c * 3) * w; s.pos.y += w * 4.5; return fov - w * 6; } return fov;
  }
  // Trackside coverage for the big screen when nobody needs their own view.
  director(v, s, world, poses, dt) {
    const T = this.track, R = world.racers; s.cutT -= dt; s.lines = 0; s.blur = 0; s.roll = 0; if (!R.length) return 55;
    if (s.cutT <= 0 || s.tgt === undefined || !R[s.tgt]) {
      let best = 0, bs = -1e9; for (const r of R) { let k = -r.place * 1.1 + Math.random() * 3 - (r.finT ? 6 : 0) + (r.boostT > 0 || r.item ? 1 : 0); if (v.spec.menu && T.ramps.some((q) => { const g = (q.s - r.s + T.length) % T.length; return g < 170 || g > T.length - 25; })) k -= 20; for (const q of R) if (q !== r && Math.abs(q.prog - r.prog) < 9) k += 1.4; if (k > bs) { bs = k; best = r.i; } }
      s.tgt = best; s.n = (s.n ?? -1) + 1; s.cut = world.phase === 'count' ? 3 : [0, 1, 2, 4, 1, 0, 3][s.n % 7]; s.cutT = [4.6, 5, 4.2, 5.5, 4][s.cut]; s.ct = 0; const r = R[best];
      if (s.cut === 0 || s.cut === 4) { const lead = 26 + r.speed * 1.35, o = T.at(r.s + lead, {}), sd = Math.random() < 0.5 ? -1 : 1, d = sd * (sd > 0 ? o.wallR : o.wallL) * (s.cut === 4 ? 0.5 : 0.86), lo = o.kind === 2 || s.cut === 4; s.spot = T.place(r.s + lead, d); s.pos.set(s.spot.x, T.surface(r.s + lead, d) + (lo ? 0.9 : 2.6), s.spot.z); } s.snap = true;
    }
    s.ct += dt; const r = R[s.tgt], p = poses[s.tgt], a = p.yaw, k = s.snap ? 1 : 1 - Math.exp(-7 * dt); s.snap = false;
    s.dYaw = k === 1 ? a : dampA(s.dYaw, a, 3, dt); tmp2.set(p.x, p.y + 1.5, p.z);
    if (!v.spec.menu && (s.cut === 0 || s.cut === 4)) { s.at.lerp(tmp2, k === 1 ? 1 : 1 - Math.exp(-14 * dt)); const d = s.pos.distanceTo(tmp2); if (s.ct > 1.5 && d > 60) s.cutT = 0; return clamp(1500 / Math.max(d, 12), 17, 62); }
    const f = Math.sin(s.dYaw), c = Math.cos(s.dYaw), rx = -c, rz = f;
    // Behind the menus: well ahead of the pack and above it, with the riders in full on the right, clear of the title.
    if (v.spec.menu) { tmp.set(p.x + f * 13 + rx * 2, p.y + 7.4, p.z + c * 13 + rz * 2); tmp2.x += rx * 4.2; tmp2.z += rz * 4.2; } else if (s.cut === 1) tmp.set(p.x + f * 5.2 + rx * Math.sin(s.ct * 0.5) * 3, p.y + 1.3, p.z + c * 5.2 + rz * Math.sin(s.ct * 0.5) * 3); // running ahead, looking back
    else if (s.cut === 2) { const e = r.d > 0 ? -1 : 1; tmp.set(p.x + rx * e * 5 - f * 0.5, p.y + 1.2, p.z + rz * e * 5 - c * 0.5); } // alongside
    else { const w = this.time * 0.12; tmp.set(p.x - f * 15 + rx * Math.sin(w) * 9, p.y + 9, p.z - c * 15 + rz * Math.sin(w) * 9); tmp2.x += f * 9; tmp2.z += c * 9; }
    if (s.cut !== 3 || v.spec.menu) this.clear(tmp, r.idx, 0.8, this.track.on(r)); else if (T.at(r.s, loc).kind === 2) s.cutT = 0; s.pos.copy(tmp); s.at.lerp(tmp2, k === 1 ? 1 : 1 - Math.exp(-16 * dt)); return s.cut === 3 ? 55 : 60;
  }

  // ---- Drawing ----
  render() {
    const R = this.renderer; if (this.lost || !this.track) return; const t0 = performance.now(); this.pace(t0); this.resize(); R.info.reset();
    const W = this.w, H = this.h, om = this.fx.om.uniforms, sun = this.env.sun; R.setScissorTest(true);
    PEN.value = this.views.length > 4 ? 0 : this.views.length > 2 ? 1 : 2;
    for (let k = 0; k < this.views.length; k++) {
      const v = this.views[k], q = v.spec, s = v.s; if (!s) continue; const gap = this.views.length > 1 ? 1 : 0, x = Math.round(q.x * W) + gap, w = Math.round((q.x + q.w) * W) - x - gap, y1 = Math.round((q.y + q.h) * H), h = y1 - Math.round(q.y * H) - gap * 2, y = H - y1 + gap; if (w < 4 || h < 4) continue;
      R.setViewport(x, y, w, h); R.setScissor(x, y, w, h);
      for (let i = 0; i < this.horses.length; i++) { const hz = this.horses[i], p = this.poses?.[i]; if (!p) continue; const d = Math.hypot(p.x - v.cam.position.x, p.z - v.cam.position.z), t = hz.tag; t.visible = i !== q.racer && d < 75 && d > 6.5 && !(this.world.phase === 'count' && this.world.count > COUNT - PRE); if (t.visible) { t.position.set(p.x, p.y + 3.7 + d * 0.012, p.z); const S = 0.26 + d * 0.021; t.scale.set(S * t.userData.aspect, S, 1); t.material.opacity = clamp((75 - d) / 20, 0, 1) * clamp((d - 6.5) / 2, 0, 1) * 0.92; } }
      // Anyone riding right between the lens and your horse goes see-through in your view only.
      const me = q.racer !== undefined ? this.poses?.[q.racer] : null; if (me) { const cx = v.cam.position.x, cz = v.cam.position.z, dx = me.x - cx, dz = me.z - cz, L = Math.hypot(dx, dz) || 1; for (let i = 0; i < this.horses.length; i++) { const p = this.poses[i]; if (!p) continue; let o = this.horses[i].ghost ? 0.65 : 1; if (i !== q.racer) { const ax = p.x - cx, az = p.z - cz, al = (ax * dx + az * dz) / L, sd = Math.abs(ax * dz - az * dx) / L; if (al > -2.5 && al < L - 0.9) o = Math.min(o, Math.max(0.14, smooth((sd - 0.9) / 0.9))); } const m = this.horses[i].m.material; m.opacity = o; m.depthWrite = o > 0.6; m.transparent = o < 0.999; /* solid riders are drawn first and hide what is behind them, which is much cheaper */ } } else for (const z of this.horses) { z.m.material.opacity = 1; z.m.material.depthWrite = true; z.m.material.transparent = false; }
      if (this.fill.parent) this.fill.position.copy(v.cam.position).setY(v.cam.position.y + 1.6);
      om.uAmt.value = s.lines; om.uHit.value = s.hit; om.uAspect.value = w / h; om.uCol.value.copy(s.tint);
      this.fx.overlay.visible = s.lines > 0.02 || s.hit > 0.02;
      if (sun?.castShadow) { const c = s.at, f = tmp.subVectors(s.at, s.pos).setY(0).normalize(), tx = Math.round((c.x + f.x * 22) * 4) / 4, tz = Math.round((c.z + f.z * 22) * 4) / 4; sun.target.position.set(tx, c.y, tz); sun.position.copy(this.sunDir).multiplyScalar(150).add(sun.target.position); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); }
      { const F = this.env.fine, c = v.cam.position, R2 = this.views.length > 4 ? -1e3 : this.views.length > 2 ? 34 : 68; for (let i = 0; i < F.length; i++) { const b = F[i].geometry.boundingSphere, dx = b.center.x - c.x, dz = b.center.z - c.z, k = R2 + b.radius; F[i].visible = k > 0 && dx * dx + dz * dz < k * k; } } // leaves, spines and chips: only near this camera
      if (this.lens && this.views.length <= 4) {
        const pr = R.getPixelRatio(), L = this.lens, u = L.mat.uniforms, rt = L.target(Math.round((q.w * W - gap * 2) * pr), Math.round((q.h * H - gap * 2) * pr), this.views.length > 2 ? 0 : 4); /* one size for every view: a pixel's difference used to rebuild it several times a frame */ u.aa.value = rt.samples ? 0 : 1; u.amt.value = s.blur || 0; u.asp.value = w / h; u.seed.value = this.time % 7; u.px.value.set(1 / rt.width, 1 / rt.height); u.near.value = v.cam.near; u.far.value = v.cam.far; u.cell.value = Math.max(3.2, rt.height / 190); u.ink.value = Math.max(1, rt.height / 620); u.t.value = this.time; u.cw.value.copy(v.cam.matrixWorld); u.tn.value.set(1 / v.cam.projectionMatrix.elements[0], 1 / v.cam.projectionMatrix.elements[5]);
        R.setRenderTarget(rt); R.clear(); R.render(this.scene, v.cam); R.setRenderTarget(null); R.setViewport(x, y, w, h); R.setScissor(x, y, w, h); R.render(L.scene, L.cam);
      } else { R.clear(); R.render(this.scene, v.cam); }
      if (this.comic.live) R.render(this.comic.scene, v.cam);
      if (this.fx.overlay.visible) R.render(this.fx.lens, v.cam);
    }
    R.setScissorTest(false); const st = this.stats; st.calls = R.info.render.calls; st.tris = R.info.render.triangles; st.ms = lerp(st.ms, performance.now() - t0 + (this.cpu || 0), 0.08); st.ratio = this.ratio;
  }
  pace(now) { // trade sharpness for a steady 60
    const d = now - (this.last || now); this.last = now; if (d <= 0 || d > 250) return; this.stats.fps = lerp(this.stats.fps || 60, 1000 / d, 0.05); this.acc = (this.acc || 0) + d; if (d > 19.5) this.slow = (this.slow || 0) + 1; this.cnt = (this.cnt || 0) + 1;
    if (this.cnt < 45) return; const bad = this.slow / this.cnt; this.cnt = this.slow = this.acc = 0; if (this.locked) return;
    if (bad > 0.35) { this.ceil = Math.max(this.minRatio, this.ratio * 0.95); this.ratio = Math.max(this.minRatio, this.ratio * 0.84); this.good = 0; this.wait = 24; } else if (bad < 0.05) { this.wait = (this.wait || 0) - 1; if (this.wait < 0) this.ceil = this.maxRatio; if (++this.good > 4 && this.ratio < this.ceil) { this.ratio = Math.min(this.ceil, this.ratio * 1.08); this.good = 0; } } else this.good = 0;
  }
  // Where a rider is on the canvas, in CSS pixels.
  project(view, racer) { const v = this.views[view], p = this.poses?.[racer]; if (!v || !p) return null; tmp.set(p.x, p.y + 2, p.z).project(v.cam); const q = v.spec; return { x: (q.x + (tmp.x * 0.5 + 0.5) * q.w) * this.w, y: (q.y + (0.5 - tmp.y * 0.5) * q.h) * this.h, visible: tmp.z < 1 && Math.abs(tmp.x) < 1 && Math.abs(tmp.y) < 1 }; }
  dispose() { this.unload(); this.fx.dispose(); this.comic.dispose(); this.lens?.dispose(); this.canvas.removeEventListener('webglcontextlost', this.onLost); this.canvas.removeEventListener('webglcontextrestored', this.onBack); this.renderer.dispose(); }
}
const THROWN = new Set(['snake', 'horseshoe', 'tumbleweed', 'dynamite', 'rocket', 'keg']);
const GALE = rgb('#7a58d8'), GRIT = rgb('#2a1048'), GHOUL = rgb('#6ff4ff'), FOAM = [rgb('#d8fff6'), rgb('#2fb8b8')], POWDER = [rgb('#f4f8ff'), rgb('#c8dcff')], MULCH = [rgb('#b89a5a'), rgb('#4a5a24')];
const WHITE = new THREE.Color('#ffffff');

function nameTag(name, color) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), F = '700 44px "Barlow Condensed", sans-serif'; g.font = F; const w = Math.ceil(g.measureText(name).width) + 44; c.width = w; c.height = 72; const d = c.getContext('2d'); d.font = F;
  d.fillStyle = 'rgba(28,12,8,.78)'; d.beginPath(); d.roundRect(2, 4, w - 4, 54, 12); d.fill(); d.fillStyle = color; d.beginPath(); d.roundRect(2, 50, w - 4, 8, 4); d.fill(); d.beginPath(); d.moveTo(w / 2 - 9, 57); d.lineTo(w / 2 + 9, 57); d.lineTo(w / 2, 70); d.fill(); d.fillStyle = '#fff7e6'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillText(name, w / 2, 29);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.userData.aspect = w / 72; s.center.set(0.5, 0); s.renderOrder = 30; return s;
}
