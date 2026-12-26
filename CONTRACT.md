# Dust Devil Derby: module contract

Browser ES modules, no bundler. `three` resolves by import map to `/vendor/three/build/three.module.js`. No CDN or remote assets: it must work with no internet.
Import map for every page: `<script type="importmap">{"imports":{"three":"/vendor/three/build/three.module.js"}}</script>`
World units are metres, Y up, a horse at yaw 0 faces +Z, forward = (sin yaw, 0, cos yaw). Lane offset `d` is positive to the rider's RIGHT. steer +1 = right = yaw decreasing. A right-hand lean/roll happens for steer > 0.

## Shared (lead owns)
- `shared/track.js` Track: arrays per sample (`x z y tx tz yaw hw curv slope bank wallL wallR kind`), `N ds length`, `at(s)`, `place(s,d)`, `surface(s,d)`, `ground(o)`; lists `boxes pads ramps hurdles corners(+barrel) cuts hazards`; `hazardParts(h, time)`. kind: 0 open 1 canyon 2 tunnel 3 bridge.
- `shared/tracks.js` TRACKS, trackById. themes: sunset, noon, night. `shared/items.js` ITEMS, ITEM. `shared/riders.js` RIDERS (look = index).
- `shared/world.js` World: `racers[] ents[] boxT[] time phase('count'|'race'|'done') count events[]`. Racer fields: see `F`. drift = -1/0/1 slide direction, charge vs `DRIFT_LV` = slide level 1 to 3, boostT, spinT (+spinK 1 spin, 2 blown up, 3 bucking at the start), stumbT (stumble), invT (blink), starT, trainT, lassoT+lassoTo (racer index being roped), roped, item/itemN/rollT, trail (1 = item held behind as a shield), air (seconds airborne), trick, place, finT, draft.
  ents: `{id,type,s,d,h,vs,vd,t,owner}`, `E` = SNAKE TUMBLE SHOE TNT DEVIL.
- Events `{type, i, x, y, z, ...}`: count{n} go boost{k:start|slide|trick|pad|carrot|sling|clear|draft, lv?} charge{lv} hop jump land trick bump{v} clash{j,v} box{b} item{item} use{item,to} nope hit{k:snake|tumble|shoe|boom|devil|ram|train|cow|cart, by} block (shield absorbed a hit) boom poof stumble clear (jumped a log) barrel{c: corner index, clean: bool} (clean = hugged it in a slide, not clean = knocked it over) buck lap{lap,last} finish{place} done.
- `shared/poses.js` Poses: interpolated `{x,y,z,yaw,vyaw}` per racer.

## A. `render/horse.js`, `render/props.js`
- `createHorse(look) -> { group, animate(state, dt), hooves: [Vector3 x4 world], strikes: bitmask of hooves that hit the ground this frame, setTrailItem(itemIdString|null), dispose() }`. group origin = ground point under the horse, faces +Z. `state = { speed, steer, drift, level(0-3 slide level), boost(bool), air, trick, spinT, spinK, stumbT, starT, trainT, roped, lasso(bool), finished, place, time }`. The horse handles its own lean/pitch/rear/spin inside group children; the caller sets group position and yaw only.
- `props.js`: `createItemModel(id)` for all item ids, `createEntity(E.type)` -> `{group, animate(ent, dt)}`, `createCrate()` (mystery crate), `createBarrel()`, `createCow()` / `createCart()` -> `{group, animate(part, dt)}`, `createTrain(len)` (loco pulling cars, faces +Z, front at z=0 and extending back to z=-len) , `createLoco()` (replaces the horse during trainT, about 1.3x horse size, rider visible).

## B. `render/environment.js`
- `buildEnvironment(track, { quality:'high'|'low' }) -> { group, sun, hemi, fog, background, theme: { dust:'#hex', dust2:'#hex', exposure, night:bool }, update(time, dt, camera), dispose() }`. Everything static: sky, terrain, road, fences, corner signs, canyon walls, tunnel, trestle bridge, town, start gate, ramps, hurdles, boost strips, rail crossing + portals, scenery, crowd.

## C. `render/stage.js` (+ `render/fx.js`)
- `new Stage(canvas, { quality })`, `load(trackDef, riders:[{name,look}])`, `setViews([{ racer:int | director:true, x,y,w,h }])` (fractions, top-left origin), `update(world, poses, dt, events)`, `render()`, `resize()`, `project(viewIndex, racerIndex)`, `dispose()`, `stats`.

## D. Phone: `play.html`, `js/play/ui.js`, `js/play/tilt.js`, `css/play.css`, `lab.html`
Uses `js/play/client.js` (lead owns): `new Client({ code, name, look, token })`; events via `on(type, fn)`: `status{state:'connecting'|'joined'|'reconnecting'|'host-away'|'error'|'closed'|'replaced'|'kicked', why}`, `lobby{phase,you:{pid,name,look,ready,boss},players:[{pid,name,look,ready}],track,laps,level}`, `race{track,laps,riders,you}`, `hud{phase,count,place,lap,laps,item,itemN,rolling,trail,level,fin}`, `fx{type,...}` (events that concern this rider), `results{rows:[{place,name,look,time,points,total,you}]}`. Methods: `input = { steer, drift, brake, held, assist }` (mutate freely, sent at 60 Hz), `press()` = item button went down, `send({k:'look'|'name'|'ready'|'start'|'again'|'view'|'settings', v})`, `rtt`, `direct`, `setView(on)`; in view mode `client.world`, `client.frame(dt) -> { poses, events }`.
## E. Big screen: `index.html`, `js/host/ui.js`, `js/host/hud.js`, `css/host.css`
Uses `js/host/session.js` (lead owns): `new Session()`; `on('change'|'race'|'results'|'notice')`; state `phase('title'|'lobby'|'race'|'results') code join{url,text} players[] local[] settings{track,laps,riders,level} world trackDef riders results`; methods `openLobby({party:bool})`, `addLocal(slot 0|1)`, `removeLocal(slot)`, `setLook(id, look)`, `set(settings)`, `start()`, `again()`, `toLobby()`, `quit()`, `kick(pid)`, `pause(bool)`, `frame(dt) -> { poses, events }`; `players: [{ id, kind:'phone'|'keys'|'bot', name, look, ready, connected, rtt, direct, view, boss }]`; `world.racers[i]` lines up with `riders[i]` (each has `id, kind, name, look, view`).
## F. `audio/sound.js`, `shared/icons.js`
- `new Sound()`: `unlock()` (from a tap), `muted`, `music('menu'|'race'|'final'|'results'|null)`, `event(e, gain)`, `frame({ riders:[{ speed, gain, surface:'dirt'|'wood'|'scrub', drift, level, boost, star, train, air }], hazards:[{type,gain,warn}] })`, `ui('tap'|'join'|'ready'|'back')`. All synthesised, no files.
- `icons.js`: `icon(id, size?) -> svg string` for all item ids + `slide hop star4 crown phone keyboard wifi mute sound horse play back tilt thumb`.

## Rider attacks and character sheets
- `render/arms.js` draws each rider's own side kick (`ARMS` in `shared/riders.js`). Looks only: reach, timing and force live in `World.sideKick` and are the same for all eight. Bench: `/dev/arms.html`.
- `art/sheets/*.jpg` are the character sheets. Rebuild with `node tools/sheets.js` while the game is running.
