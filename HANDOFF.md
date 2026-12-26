# Handoff: pick up from here

Written 25 December 2026, part-way through a big rebuild. Read this, then `MAPS.md` (goals, file owners, data interface), then `CONTRACT.md` (original module contract). `graphify-out/GRAPH_REPORT.md` maps the code as it was before the rebuild.

## What the game is
A Western horse-racing party game in the spirit of Mario Kart. The laptop runs the race (`public/index.html`), phones join with a room code and steer (`public/play.html`), and one player can also race bots on the laptop. Plain browser modules, Three.js 0.188, a small Node server, no build step. It must work without internet.

    npm install
    node server/index.js        # http://localhost:3000, phones use the https address it prints (port 3443)

## What the player asked for (still the brief)
- Red Dead Redemption look: dark, gritty, cinematic, realistic dust, real rock and water textures, strong lighting. Still playful. Earlier graphics were called "mid" and "AI, sloppy".
- 12 maps that feel different, each with two routes, shortcuts and secrets; rivers, bridges, mountains, mud, puddles.
- A race of roughly 2:10 for the winner. **Only an estimate: 1:55 to 2:30 is fine, don't spend time tuning it.**
- Guns and new abilities without new buttons. A different song per map. Solid horse animation.
- Phone controls, settled: big left thumb slider (default, not tilt), Item top right, Jump/Slide and a bigger Kick bottom right.
- Slides must be controllable: leaning away from the slide straightens it. Barrels: few, visible early, never at corners, jumpable.
- The player says the new horse and rider models look great. Keep them.

## State of each part
| Part | State | Files |
|---|---|---|
| Horse and rider | Done and approved | `render/horse.js`, `assets/models/`, `tools/models/build.py`, `detail.py` |
| Kick, jumping, slides, wider trails | Done, not tried on a real phone since the layout changed | `shared/world.js`, `play/ui.js` |
| 12 maps, routes, guns (rules) | All 12 load. 5 pass the geometry test; 7 fail: snakegulch, ghost, widowspeak, boomtown, boneflats, thunder, goldfever | `shared/tracks.js`, `track.js`, `world.js`, `items.js`, `test/pace.js`, `test/trails.js` |
| Realistic scenery | In progress and **not switched on**. New modules sit beside the old ones; `environment.js` still draws the old look | `render/env/{assets,materials,mesh,land,rock,flora,field,water,dome,looks}.js`, `assets/env/` |
| Dust, props, camera, picture | New versions are in and load; still being tuned | `render/fx.js`, `props.js`, `stage.js` |
| 12 songs | In progress. Nobody has listened to them | `audio/*.js`, `test/sound-render.js` |
| Map picker, HUD, phone screens | In progress | `host/*`, `play/*`, `css/*`, `shared/icons.js` |

## Next steps, in order
1. Check the new `stage.js` against this list: awaits `loadRiders({ lite })` and `env.ready`; sets `scene.environment` from the env; passes the renderer as the 4th argument of `env.update`; calls `m.detail(false)` on horses beyond about 25 m and in split screen; calls `m.shoot()` on `shot` events; passes `spinK`, `spinT`, `wisT`, `invT` from `world.racers` into `animate`; uses `track.paths[r.path]` for every position. The player's own horse is never see-through, and radial blur stays light.
2. Fix the 7 maps that fail `node --test test/sim.test.js`; the failure text names the rule.
3. Finish the new scenery and switch `environment.js` over, `sundown` first, then map by map. Look at screenshots from the rider's camera.
4. Finish the songs, map picker, HUD and item icons (sixshooter, shotgun, whiskey, horde).
5. Put it together: play every map and both routes, 1 player and 4-way split, real phones over Wi-Fi, and hold 60 fps.
6. Refresh the code map: `pip install graphifyy`, then `graphify update .`

## Checking your work
    node --test test/sim.test.js              # rules and map geometry
    node --test test/tilt.test.js test/gait.test.js
    node --test test/net.test.js              # passes, but its process does not exit by itself
    node test/pace.js                         # winner's time per map
    node test/shot.js "http://localhost:3000/dev/stage.html?track=sundown" out.png --wait 5000
    node test/shot.js "http://localhost:3000/dev/horse.html?mode=cycle&cam=side" out.png --w 1800 --h 900 --wait 5000

`dev/horse.html` modes: `cycle` (gallop), `poses`, `off` (shot off the horse), with `cam=side|rear|q` and `look=0..7`. Screenshots use the installed Google Chrome.

## Rebuilding the horse and rider
Only needed to change the model. Uses Blender 5.3 plus two downloads that are not in this repo: `bay-horse.glb` ("Bay Horse" by vinish.dev, https://vinish.dev/free-3d-models/, CC BY 4.0) and the Human Base Meshes bundle v1.4.1 from blender.org.

    blender -b --factory-startup --python tools/models/build.py -- bay-horse.glb human_base_meshes_bundle.blend out/

Copy `rider.bin` and `rider-lite.bin` into `public/assets/models/`. The bone order in `build.py` must match `ORDER` in `horse.js`. The build caches the horse in `out/horse.pickle`; delete that file if you change the horse stage.

## Traps
- Phones predict with the same `World` as the laptop. Same input must give the same result, and a snapshot must fit in one packet.
- Yaw 0 faces +Z, lane `d` positive is the rider's right, steer +1 is right.
- The horse's gait is still authored on the old, simple leg chain; `animate()` hands the feet to the real legs at the end. Don't edit `gait.js` to match the new skeleton.
- Keep the CC BY credit for the horse (`README.md`, `public/assets/CREDITS.md`).
