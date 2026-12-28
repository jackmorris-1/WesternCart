# Handover: start here

## PICK UP HERE (27 December 2026)

Work on branch `handling` only (the inked, grungy version). `main` is the older realistic one: leave it alone. Half-finished work from several helpers is on branch `handling-wip`, which is `handling` plus one commit. Look through that commit and bring over what is good, piece by piece.

**Newest: online play (Dec 27)**
- Several laptops share one race, each with its own phones. Phones still pair with their own laptop; nothing about them changed.
- The race runs on the server (`server/online.js`, which reuses `host/session.js` without a screen). Each laptop mirrors it and runs a moment ahead for its own riders (`host/online.js`), so lag doesn't show in the steering. Everything the room decides goes through `session.far`.
- Two kinds of four-letter code: one pairs phones with a laptop, one brings laptops into a room (`/?room=CODE`). Typing the wrong kind says so.
- The first laptop chooses trails; if it leaves, the next one does. A refresh, a dropped connection or a restarted server all get people back in.
- Tests: `test/online.test.js` (real server, 100 ms of delay, a 3 second outage) and `test/online-cup.test.js` (a Grand Prix, junk messages, full rooms). `test/lag.js` delays any port.
- **Next: put it on a real host.** The owner has to make the account. One small always-on Node server with WebSockets is enough: `node server/index.js` with `PORT` set, HTTPS in front. One race takes 1 to 4% of a core and about 25 KB a second to each laptop. Keep it to one server: rooms live in its memory.
- Not done: strangers' quick match, highlight reel after an online Grand Prix, a real test between two homes.

**Rider maker and two dream trails (Dec 27)**
- Make your own rider: 100 things to change (outfit, cloaks, bags, auras, animal, weapon), Edit and Create on phone and laptop, up to 24 saved riders with names (kept in that browser). A made-up rider is a short code (`shared/builds.js`); never index a table by `look`, use `baseOf`, `riderOf`, `armOf` and so on.
- Lists are in `shared/parts/`. **Only add options at the end of a list**, or saved riders change. After adding or changing a piece run `node tools/parts.js <port> <part>` to redraw its tile. See pieces at `/dev/parts.html?parts=hat` and `/dev/builds.html`.
- Phones never load three.js: they ask the laptop for a picture of the rider.
- New trails Motel Nowhere (`motel`: ride through the lit door, the pool fills and drains) and Lullaby Fair (`fair`: the Eye's light puts riders to sleep, cloud bridges come and go).
- Not checked: real phones, Safari, a full Grand Prix with people, split screen on the new trails, and nobody has listened to their music and sounds. Shaggy coats partly hide thin necklaces and belts.

**Done and on `handling`**
- Raging Bull and mountain goat. Drafting (`DRAFT` in `shared/world.js`): tuck in behind a horse for a pull, then a slingshot worth one kick.
- New title, menus and phone screens: New Rocker lettering, dry-brush buttons, torn black panels. Art in `public/assets/ui`, styles at the end of `css/host.css` and `css/play.css`.
- Jumps over holes: `overHole` and `carry` in `shared/world.js` give each rider just enough speed and lift to land past the far lip. `node test/jumps.js [trails]` rides every hole hundreds of ways and counts falls ("HOLE" = missed the jump, "side" = rode off the edge).

**Also done (Dec 26, night)**
- Menus and phone screens cleaned: no speckle, flecks or scratches; solid paint. Colour about a fifth richer on every trail. Podium, standings, awards and results redone.
- Skyfall Jungle's islands widened, with open edges only in the middles. Catch-up is stronger on bendy trails.
- `node test/clear.js [trails] [--float]`: nothing reaches into the ride on any of the 17 trails, second routes included. Builders ask `land.blocks` / `crosses` / `flight` before placing anything. Run it after touching scenery.
- Trails build in slices, so changing trail in the menu pauses 0.1 to 0.4 s, not over a second. Three and four views draw 15 to 30% quicker.
- All hits, falls, landings and hooves made anew in code. Listen, old against new, at `/dev/sounds.html`.

**To do, in this order**
1. The owner has not heard the new sounds yet. Fix what they dislike. `docs/sounds.md` lists 25 free recordings; **download none until the owner approves them**.
2. A new Western song for each trail (`tools/score`, `public/assets/music`).
3. Try it on real phones, and play a full Grand Prix with people. Only a shortened solo one has been run.
4. Lighting extras (rim light, shafts) were tried with a louder look the owner turned down; the code is on `swarm2/light-look`. Dead Man's Pass tunnel is still dark. Show the owner before adding any.
5. Small: `clear.js --float` still lists a few tiny loose pieces at Neon Gallows (1036 and 1751 m), Bahía (1610 and 1819 m), Paper Dragon's tower roofs and some leaves; none show from the saddle in the spots photographed. Its other entries (boats, birds, blimps, lanterns, Devil's Mirror's buses and cacti standing in water, Skyfall's floating islands) are meant to be there. About three textures leak on each trail change.

Dust Devil Derby, comic-ink version. **Work on branch `handling`.** Never the realistic scenery on `main`. Everything finished so far is joined here.

Run: `npm install`, then `PORT=3001 TLS_PORT=3444 node server/index.js`, open http://localhost:3001. Tests: `node test/sim.test.js`, `node test/net.test.js` (fixed ports, one at a time), `node --test test/*.test.js`. Measuring: `test/air.js` (jumps), `test/pack.js` (pack closeness), `test/lasso.js`. Pictures: `test/shot.js` exports `launch()`; dev pages in `public/dev/`.

## Done on `handling`
- Goat and wolf replace the hedgehog, 15 renamed riders, "?" for a random rider.
- Jumps: surge off ramps and cliffs, heavy gravity, slam landings, landing a trick shoves rivals nearby (`world.js`: RIP, BLAST, HANG, YANK, `stomp`).
- Close racing: `gaps()` sets `r.need` (metres behind the fight). Speed, item odds, train length and remounting scale with it. The leader is never slowed.
- Lasso: tap to reel yourself past the rider you roped; with nobody in range it slings off a post; mostly handed out when someone is in reach.
- An item for each trail (`LOCAL`, `ROLLERS` in `items.js`). Rules tested; each was fired once in a real race. Sounds not heard; icons, balance, and the bull, wave, cart and herd models not looked at up close. `avalanche` is ready for the mountain but not assigned: add the mountain's id to `LOCAL`.
- Hit graphics (`render/comic.js`, `Lens` and the `om` overlay in `render/fx.js`). **The owner wants these redone, see below.**

## Where it stands (Dec 26, evening)
`handling` has it all: 16 riders, Grand Prix, drift, hits, the mountain, and 17 trails including the six new courses. The `swarm/*` branches and `art-riders`, `grand-prix`, `mountain`, `worlds`, `drift-anim` are joined or out of date.

The six new courses (Neon Gallows, Bahia Tres Lunas, The Last Herd, Scrap Heaven, Devil's Mirror, Paper Dragon) each have a path, a second way round, a rule, an item, dangers, scenery, sounds and music. Where to look:
- Path, rule and item: `public/js/shared/courses/<id>.js`. `guard` lets an item soak up a hit, `steer` tells bots what to keep out of.
- Scenery and what the rule looks like: `public/js/render/env/<id>.js`, built from `env/courseKit.js` (plots clear of the road, houses, signs, water, lots-of-one-shape movers).
- Dangers and dropped items: `MAKE` and `OWNS` in `render/perils.js`. Music: `tools/score/scores.py`, then `python tools/score/render.py <id>` (needs numpy and scipy).
- How riders sit, lean, fall off and climb back: `render/ride.js` (`createRide` = seat, stirrups, reins, spare arm; `createUnseat` = fall and vault). Drifts: `render/slide.js`. Drawing only: never change handling to suit an animation. Rider size is `SIZE` and `HEAD` in ride.js. No bare faces: each rider's `veil` in the `CAST` list of `render/people.js` says what covers them. Check poses at `/dev/slide.html`.
- To look at a trail: `/dev/env.html?t=dragon&us=0.1,0.5,0.9&cols=3&rows=1&h=4.2`; to watch bots race it: `/dev/stage.html?track=dragon`.

Not checked: real phones on the new courses, the new sounds and music by ear, and balance with people (bots win in 1:55 to 2:15).
Known: changing trails freezes 0.6 s or more; the camera behind the title screen can sit against a rider. Run the Wi-Fi test alone, it fails on a busy machine.

## Latest word on the look (Dec 26, evening): it wins over anything below
Keep the look as it is, a bit more saturated: "keep it closer to what we have now, just making it a bit more saturated, not a whole ton." The menus lose what reads as dirty (dark speckles, flecks and scratches inside letters and buttons), nothing else. A louder redesign was shown and turned down. Show the owner any bigger change of look before building it.

## What the owner asked for and still wants
1. **Hits: grungier.** "Too comic booky and not grungy and abrasive enough." Drop the neat stars, balloons, Rye lettering and tidy dots. Use scratchy ink, spray paint and drips, torn paper, dirty photocopy grain, scratched film, harsher glitches. Keep words clear of the message line.
2. **Riders.** Thick layered coats that hide the blocky bodies: moose, wolf, goat, bear fur and so on, with cyberpunk backpacks, straps, gear and accessories, undercoats, flowing hems. Patterns painted on the fur too.
3. **Line work on every animal and rider**, hand-drawn, varied line weight, dense detail in the spirit of Kim Jung Gi (original art). Spanish history gone punk, a custom pattern for each animal.
4. **Faces.** Some European moustaches (not everyone), masks, goggles; Europeans and Western cowboys; an original Black cowboy hero with a Django kind of cool.
5. **Drift.** More lean and swagger, good from the front, thick dust at the feet to hide the ground contact.
6. **Mountain race.** Start at the bottom, up over the summit, back down; vast views, several moons.
7. **Grand Prix.** Choose the number of races, standings, most boots, short funny recap that teases bad riders.
8. **Trails.** Street graffiti, several moons, vast moving worlds, passing weather such as light snow, light rays that bring out the patterns.
9. **New courses.** The owner approved six: Neon Gallows, Bahía Tres Lunas, The Last Herd, Scrap Heaven, Devil's Mirror and Paper Dragon. Designs are in `docs/courses/plans.md`. **Deadwax is rejected.** Every course is beautiful nature or a beautiful city, with grunge and swag. The owner wants each path to be unique, interesting and challenging, with drifting first: `node test/bends.js <id>` measures it. Targets: 62% of the lap in bends, no straight over 220 m, 5 linked left-rights, 5 kinds of bend, 7 bends long enough for two sparks. Each must pass `geometry is raceable` (the first layouts did not).

House style: short, plain, sentence-case words on screen; uncluttered menus that fit a short browser window without scrolling. After changing models, rerun `node tools/portraits.js 3001`.

## Speed and feel rules (Dec 26, from the owner)
- **Phones never load three.js.** Rider pickers show pictures (`public/js/shared/portraits.js`, small ones plus `riders/big/`). After changing any model run `node tools/portraits.js <port>`; new riders need both sizes.
- The trail behind the menu is kept for the race (`Stage.load` with the same trail). Capes behind every camera don't move, distant ones do half the work (`Stage.far`). Don't make throwaway arrays or objects in per-frame loops.
- **Hits show the riders, not effects.** The weapon winds up and connects on the exact beat the sim lands the blow (`HIT_AT` in arms.js = `SWING` in world.js). Nothing full-screen: no rays, words, flashes or tearing over the riders. One small splat at the point of contact.
- **A big jump with a trick is the quick way round**, better than a perfect drift, by speed that lasts (`FLIGHT` in world.js) rather than a higher top speed. Little log hops stay as they are.
- Far behind, one kick slowly grows back (`REFILL`).
- Not done: picking another trail in the menu still freezes the big screen while the scenery is built (`buildEnvironment`, 0.6 s on an idle laptop).

## Air, giants and grime (how the worlds are made to feel huge and old)

- `render/env/air.js`: one entry per trail in `AIR`: sky, haze, a four-colour `ramp`, clouds, ground mist, light. `washAll` pulls every painted piece of scenery into that ramp when the trail is built, so scenery files can use any colours and still match. Riders, items and dangers are not washed, on purpose: they must stand out. To retune a trail, change its line there. `pull` is how hard, `wear` how dirty, `haze` how soon the distance fades.
- `render/env/colossus.js`: the giants on each horizon. `sights()` finds spots straight ahead of the straightest stretches and well clear of the road. Each trail picks its builders in the table at the bottom.
- `render/env/grime.js`: pipes, air-con boxes, shutters, tin, posters, balconies, roof junk and cables for the front of any building. Used by neon, bahia, dragon and the western towns, high quality only. Keep cables 15 m above the road or they hide what is ahead.
- `render/env/ink.js`: `WEAR` paints streaks, damp and rust on props; the `mega` material does the same at giant scale. `render/env/sky.js` has the cumulus.
- `Lens` in `render/fx.js`: distance haze, ground mist, drifting cloud shadows and paper grain (high quality only; low quality uses plain fog).
- Menu card colours at the end of `host.css` are copied from `AIR`. Change both.

### Close-up detail

- `render/env/detail.js`: leaves, fir boughs, roots, spines, scrub, chips and cliff ledges. They sit in a separate layer (`M.fine`, null on low quality) in 48 m tiles; `stage.js` draws only tiles near each camera, fewer in split screen, none above four views. It has its own random numbers, so changing it moves nothing else.
- Adding a tree? Call `M.fine?.leaves(matrix, count, size, colour)` or `M.fine?.boughs(...)`, and set `M.tag = 16000` while drawing the canopy so the shader draws foliage on it (32000 = plaster over brick, 48000 = planks, 65535 = plain). Always put the tag back.
- `ink.js` `hatch()` is the pen shading on faces turned from the sun. `PEN` lowers surface drawing in split screen.
- Speed, 1600x900 on the build Mac: one view 9 to 10 ms a frame; four views 16 to 20 ms; eight views 25 to 28 ms at reduced resolution.

### Weapons, skies and crates (latest)

- **Side attacks:** every rider swings a real weapon, listed in `ARMS` (`shared/riders.js`), modelled and animated in `render/arms.js`. The owner finds joke weapons (boot, guitar, pan, cactus) silly and stretched weapons too big: keep them life size. The rider's lean and the slash cover the distance. Reach lives in `landKick` (`world.js`): 5.4 m sideways, 3.8 m ahead or behind. The owner likes that hit area, so leave it. Sounds go by weapon id. In code the attack is still called `kick` or `jab`; on screen it says hit or swing.
- **Skies:** `render/env/sky.js` is painted, not inked: long gradients, clouds that shrink to the horizon, thunderheads. `TONES` in `air.js` gives each trail a warm side, a band and a cool side, used by the clouds and far haze too. `grand()` in `moons.js` cuts any list of moons to one giant and one small one.
- **Distance:** in `Lens` (`fx.js`) ink lines fade out between 24 and 200 m, and dots and flat colour steps between 60 and 420 m. The sky never gets them. Pen shading (`hatch`) stops by 210 m.
- **Crates:** `CRATE` in `world.js` sets reach (2.75 m) and time to come back (1.2 s). One crate from a row, never two.
- **Race picker:** `trackCards` in `host/ui.js`, styles at the end of `host.css`. Six cards across, each filled by `assets/trails/<id>.webp` (640 x 400, a moment from a real race). A new trail needs one; without it the card shows its colours. The lobby's riders sit in one slim row so the cards get the room.
- **Tests:** run `net.test.js` on its own. It checks timing and can fail when the other suites share the machine.

### Rocks, the bull and the goat (latest)

- **Scenery shapes:** `render/env/sculpt.js` carves cliffs, mesas, boulders and trees instead of stacking simple solids. Use it for anything new; no plain cones, boxes or balls in the landscape.
- **Raging Bull** (item id is still `train`, it used to be a locomotive): the race only knows `trainT`. `render/bullride.js` decides where the bull, the horse and the rider are, `render/leap.js` holds the rider's poses (`GETON`, `GETOFF`: seconds, then angles). One bull per screen, built when the trail loads. The leap on is 1.42 s, the jump down and vault back 1.45 s (`vaultT` in `world.js`, nothing can touch you until you're seated).
- **Bull and goat bodies:** negative looks in `render/mounts.js` (`TITAN`, `WILD`), built by the same workers as the riders' animals, moved by `render/creature.js` (`SIZE` is how big). Look at them at `/dev/beasts.html?look=-1` or `-2`. The owner wants the bull to feel massive.
- Reins come first in a body's triangle list so they can be left out while the rider is off the horse.
