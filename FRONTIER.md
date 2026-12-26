# FRONTIER: the direction for this build. It overrides MAPS.md wherever they disagree.

## What the players said (Jack and Henry)
1. Drifting always starts with a hop: "really weird". Kick feels gimmicky. Go back to ONE button: tap = jump, hold = drift, straight into the drift with no hop.
2. The horse looks realistic but the running is "chopped, robotic, rocky, a lot of weight going forward and backward". Wants a fluid, dynamic, almost mystical gallop, and a rider who reacts to the horse.
3. Too many straights. Wants hard turns, bridges, big jumps, more interesting trails.
4. A dark, grungy, cinematic sci-fi Western: "straight out of an alien planet full of Western cowboys", desert-epic mood, not cartoony. The UI is too cartoony and "a bit much".
5. Speed boosts and jumps should be part of the terrain, not "arrows in the ground".

## The world
A dead mining planet on the edge of settled space. Homesteaders came for GLINT, a mineral that glows a cold blue-white under the crust and makes horses run like ghosts. The machines that brought them are half buried and rusting; people live in their ribs with timber, rope, canvas and lanterns. Horses, hats, dusters and revolvers are real and worn. Technology is huge, old, silent and broken, never sleek, never neon city.
Invent our own shapes. Do not copy designs, names or logos from any film, book or game.

**Look:** scale first. One colossal silhouette in every view (hull ribs, a dead walker, a ring arch, a mile-high dune). Low hard light, deep shadow, haze that swallows distance, dust always moving. Rough stone, sand, oxidised iron, bleached timber, stained canvas.
**Colour:** each map is almost one colour plus black, with small lights. Charcoal, bone, rust, ash, ochre, oil. Saturation low. GLINT blue-white is the ONLY cool glow and always means speed. Lantern amber means people. Danger is dull red. No pastel, no candy stripes, no bunting, no red-white arrow boards, no purple-pink sunset, no flat-shaded blocks, no waving toy crowds.
**Sky:** a huge pale ringed planet or two small suns; same sky family across all maps so it is one planet.
**Readable at speed:** the trail always separates from the land by value. Bends are announced by terrain, lantern posts, cairns, leaning iron pylons with one lamp, not arrow signs.

## The twelve maps (ids, order and rough character stay; names may change in tracks.js)
| id | becomes |
|---|---|
| sundown | THE FLAGSHIP. Red-black dune sea and rock; frontier town built inside a crashed hull's ribs; a canyon; a leap through a broken ring |
| redriver | A wide shallow river, black sand banks, mist, half-sunk barges, a long covered bridge |
| deadman | Cliff road round a dead walker the size of a mountain; trestle over the void with a missing span to jump |
| snakegulch | Tight slot canyons, light shafts, enormous fossil spine overhead |
| blacktimber | Petrified forest in cold fog, logging machines, mud, log flume |
| ghost | Abandoned settlement at night under the ringed planet; the night freight train |
| widowspeak | Ash-snow mountain switchbacks, frozen lake with something under the ice, rope bridge |
| hangman | Oil bayou, boardwalks, drowned pylons, drifting lights |
| boomtown | Refinery on fire, embers, pipes to ride, burning street |
| boneflats | White salt, ribcages of giants, a wall of dust coming |
| thunder | Black grass plain, lightning striking iron masts, a herd |
| goldfever | Vast mine under the crust lit by glint and lanterns, then blinding daylight |

## Riding: one button
- Inputs are steer, one ACTION button, item. Kick is gone everywhere: input, protocol, bots, HUD, lessons, tests.
- **Tap = jump. Hold = drift.** Press arms the button. Released within about 0.16 s: jump. Held longer while steering: drift starts at once with hooves on the ground, NO hop, no lost speed on entry. If already steering hard, drift may begin after about 0.08 s.
- **Jump only when it is wanted, but never late:** if a log, barrel, gap or lip is close ahead on your line and you are not steering hard, the press jumps at once instead of waiting for release.
- Holding on a straight does nothing until you steer; then the drift starts. Landing with the button held while steering goes into a drift.
- Letting go of a drift bursts (three levels, as now). Leaning away straightens the slide. Air trick: tap again in the air off a big jump.
- What kick gave (extra speed) comes from terrain: glint seams, clean landings on down-slopes, drifts, slipstream.

## Track data added (TRACKS writes it, RIDE simulates it, WORLD and FX draw it)
Everything in MAPS.md "Track data" still holds. New or changed:
- `track.pads` stay as data (same fields RIDE already uses) but each has `style: 'seam'`: a crack of glowing glint in the trail, about 10 to 16 m long (`len`), following the racing line, never an arrow. FX draws it.
- `track.ramps` each have `style`: `'dune'` (a natural crest), `'ledge'` (rock lip), `'wreck'` (hull plate to ride up), `'span'` (broken bridge end). The rise is in the ground height itself, smooth on the way up, sharp at the lip. `big: true` marks the 1.2 to 2 s jumps. FX dresses the lip for `wreck` and `span`; WORLD's ground shows `dune` and `ledge`.
- `track.gaps`: `[{ path, from, to, floor, kind:'void'|'river'|'canyon' }]`, metres along the path, no trail there. RIDE: rider flies it; falling below the trail edge puts them back on the far side after about 1 s, slow but in the race. Bots always clear them at normal speed; a non-boosting player at cruising speed clears them too.
- Banked bends: `track.bank` is used properly, up to about 0.35 rad on the big sweepers.

## Track rules
2 laps, winner in very roughly 2 minutes. No straight longer than about 170 m (start straight 200). At least 9 real bends a lap, at least 3 of them hard (radius 28 to 45 m, wide enough to drift), one S or chicane, one hairpin or spiral, one bank, real height change, 1 bridge, 2+ big jumps per map (at least one over a gap). A decision about every 3 seconds. Hard bends are visible 2 s ahead.

## Owners. Edit only your own files. Need a change elsewhere? SendMessage that owner by name.
| Agent name | Files |
|---|---|
| ride | `public/js/shared/world.js`, `items.js`, `protocol.js`, `poses.js`, `public/js/net/*`, `public/js/play/client.js`, `test/*` except sections of sim.test.js about geometry |
| tracks | `public/js/shared/track.js`, `tracks.js`, `test/trails.js`, geometry rules in `test/sim.test.js` |
| motion | `public/js/render/horse.js`, `gait.js`, `public/dev/horse.html`, `gait.html`, `test/gait.test.js`, `tools/models/*`, `public/assets/models/*`, `riders.js` |
| scenery | `public/js/render/environment.js`, `public/js/render/env/*`, `public/dev/env.html`, `public/assets/env/*` |
| effects | `public/js/render/fx.js`, `props.js`, `stage.js`, `public/dev/stage.html`, `public/assets/props/*` |
| screens | `public/js/host/*`, `public/js/play/ui.js`, `coach.js`, `public/css/*`, `public/*.html`, `icons.js` |
Lead (`main`) owns everything else and puts it together.

## Manners
- Work ONLY in this `swarm` folder. Its server is http://localhost:3200 (never cached); don't start another, don't stop it. Ports 3000 and 3100 belong to the user. No git, nothing published or sent anywhere.
- The game must load at all times. Save a file only when it is complete; add new things beside the old, then switch over. Usage can run out without warning, so land the most valuable part first, working, then improve in small complete steps.
- 60 fps on the laptop with 8 horses; phones pass `quality: 'low'`. No internet at play time. New assets only from Poly Haven or ambientCG (CC0), 1K JPG, listed in `public/assets/CREDITS.md`.
- Same input, same result in world.js, track.js: phones predict with it. A snapshot must fit one packet.
- Look at your work with `node test/shot.js` (read its header; put pictures in your scratchpad), at most one browser at a time, close what you open. Judge it like a harsh art director: if it looks like a cheap demo, keep going. For motion, look at sequences of frames, not one still.
- Finish with a short report: what changed, what you checked and how, what is still weak.

# UPDATE 1, from the players. This wins over everything above.

**Reference pictures:** /private/tmp/claude-501/s/537033243778/scratchpad/refs/1.png to 6.png. Open them. They set the bar for light, material and mood. Match those qualities, don't copy the places, characters or HUD, and never put the pictures in the project.
1. Low sun behind trees: land and rider nearly black, all colour in the haze. 2. Overcast with one break of light, mountain layers fading, tall dry grass in front. 3. Snow: bright and cold, horses' breath, heavy wool coats, soft background. 4. Sick green fog, sun as a smear, world gone after 60 m. 5. Chase view: rider upright, wheel ruts winding through grass to one great pale rock. 6. Red desert at midday: two enormous sandstone towers, real blue sky, tiny riders.

**What changes**
- **A real place first, alien second.** Everything near the camera is believable: real stone, soil, grass, timber, wool, leather. The sci-fi is what is strange in that real landscape: the ringed planet through cloud, a hull the size of a mesa, a dead walker in the fog. Quiet and huge. That contrast is the magic.
- **Not all dark, not all one colour.** Replaces "each map is almost one colour plus black". Each map gets ONE strong natural light from the six pictures (backlit sunset, broken overcast, cold bright snow, green fog, storm light, hard midday) and natural colours under it. Dark comes from light and shadow, not from a filter. Neighbouring maps must differ clearly.
- **Living ground:** dense wind-blown dry grass, scrub and brush at the trail edge, trees where they fit, wheel ruts and hoof-worn earth on the trail, stones that sit in the soil. Mountain or rock layers fading into air.
- **Real textures:** scanned stone, cliff, sand, soil, bark and plank textures with normal and roughness maps, from Poly Haven or ambientCG only (CC0). Cliffs are weathered and cracked with fallen rock at the foot; blend by slope and height so nothing visibly repeats or stretches.
- **Nothing silly.** Before adding any motion or object ask: would a real horse, a real rider, this real place do that? Removed: the full 360 spin trick in the air. No horse ever spins, flips or cartwheels, in tricks or when hit. An air trick becomes style: horse stretches long over the jump, rider rises in the stirrups or tips the hat, then a clean landing. Being hit means a stumble, a skid, a swerve, a shy or a rider half out of the saddle. Items follow the same test: keep what they do, make how they look and act believable in this world.
- **Transitions.** Nothing pops or snaps. Horse: idle, walk, trot, canter, gallop, lead changes, drift in and out, take-off, flight, landing, stumble and recovery all flow into each other with weight, including when interrupted half way. Screens and camera: menu to map, map to start line, countdown to race, finish to results are camera moves, fades through dust or dark, never hard cuts of UI.
- **Rider:** upright and readable as in 5, hat and shoulders clear against the land, long coat; leaning forward at speed but never folded flat.

# UPDATE 2: the button (replaces "Tap = jump")
One button, as in the old controls. Hold while steering = drift, straight in, no hop; let go = burst. A press jumps ONLY when something to jump is close ahead (log, barrel, gap, lip, ground hazard), once per obstacle. On open ground a tap does nothing, so jump can't be spammed. Ramps launch by themselves. Lessons and help say: "Hold to drift. Press at a log or gap to jump."
