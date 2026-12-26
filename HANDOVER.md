# Handover: start here

Dust Devil Derby, comic-ink version. **Work on branch `handling`.** Never the realistic scenery on `main`. Five more branches hold unfinished pieces; each started from `48a9b6c` and needs merging into `handling`.

Run: `npm install`, then `PORT=3001 TLS_PORT=3444 node server/index.js`, open http://localhost:3001. Tests: `node test/sim.test.js`, `node test/net.test.js` (fixed ports, one at a time), `node --test test/*.test.js`. Measuring: `test/air.js` (jumps), `test/pack.js` (pack closeness), `test/lasso.js`. Pictures: `test/shot.js` exports `launch()`; dev pages in `public/dev/`.

## Done on `handling`
- Goat and wolf replace the hedgehog, 15 renamed riders, "?" for a random rider.
- Jumps: surge off ramps and cliffs, heavy gravity, slam landings, landing a trick shoves rivals nearby (`world.js`: RIP, BLAST, HANG, YANK, `stomp`).
- Close racing: `gaps()` sets `r.need` (metres behind the fight). Speed, item odds, train length and remounting scale with it. The leader is never slowed.
- Lasso: tap to reel yourself past the rider you roped; with nobody in range it slings off a post; mostly handed out when someone is in reach.
- An item for each trail (`LOCAL`, `ROLLERS` in `items.js`). Rules tested; each was fired once in a real race. Sounds not heard; icons, balance, and the bull, wave, cart and herd models not looked at up close. `avalanche` is ready for the mountain but not assigned: add the mountain's id to `LOCAL`.
- Hit graphics (`render/comic.js`, `Lens` and the `om` overlay in `render/fx.js`). **The owner wants these redone, see below.**

## Where the big build stands (Dec 26, afternoon)
`handling` is still the newest version that is good to play. `swarm-base` has the riders, Grand Prix, drift and pitches joined on top; not yet looked at in a browser as one game.
Still to join into `swarm-base`: `swarm/trails`, `swarm/mountain`, `swarm/hits`, then `swarm/courses` and one branch per course (`swarm/neon`, `swarm/bahia`, `swarm/herd`, `swarm/scrap`). `swarm/courses` holds split trails (`ways`), course rules (`shared/courses/README.md`) and first layouts for all six. Expect clashes in `env/ground.js`, `env/structures.js` and `environment.js`.
Mirror and Dragon are first layouts only: no rule, no real item, no scenery. Neon once drew fully black apart from the HUD; not explained. `backup/*` are snapshots of unfinished work and can go once their `swarm/*` branch is joined.
Known: changing trails freezes 0.6 s or more (`buildEnvironment`); the bull's nose dips on a boost; nothing here has been tried on a real phone. Run the Wi-Fi test alone, it fails on a busy machine.

## Unfinished branches (stopped mid-work, not reviewed, not tested)
| Branch | What | State |
|---|---|---|
| `art-riders` | Riders and animals: drawn line work, patterns, coats, faces | New painting, cloth and people files; being wired into `horse.js`. Fur coats and gear may not be started |
| `grand-prix` | Cup of 3, 5 or every trail, standings, stats, replay recap, awards | Furthest along; has `test/tour.test.js`. Last seen fixing the replay camera's look-at point |
| `mountain` | Up-and-over mountain trail, moons, rays, graffiti helpers, music | Graffiti sheet drawn. `env/peak.js` has a syntax error at line 121, so the branch may not load |
| `worlds` | Graffiti, moons, far scenery, weather, light rays for the ten trails | New files only, not connected to any trail |
| `drift-anim` | New drift pose with planted feet, hoof dust (`slide.js`, `skid.js`, `dev/slide.html`) | Foot placement just started working; looks not judged |

Expect merge clashes in `horse.js` (`art-riders` and `drift-anim`), `stage.js` (`drift-anim` and `handling`), `host/ui.js`, `play/ui.js`, `host/session.js`, and graffiti/moon helpers written twice (`mountain` and `worlds`).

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
