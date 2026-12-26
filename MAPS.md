# The ten maps in the game now

| id | Name | What makes it its own ride |
|---|---|---|
| rodeo | Rodeo Ring | Crosses over itself, bulls run the wrong way |
| river | Widowmaker River | Ride the current, falling timber, snow and ice |
| wonders | Eight Wonders | Swinging axes in a pyramid, chariots round an arena, a jump on the Great Wall, toppling stone heads |
| dunes | Sandworm Sea | Worms leap over the trail, quicksand, rolling bugs, a gallop through a skeleton |
| mine | The Motherlode | All underground: spiral trestle, lava pools, falling rock, crystal garden with bouncy mushrooms |
| falls | Skyfall Jungle | Off a waterfall and across floating islands, then through a hollow tree past snapping plants |
| storm | Thunderhead Pass | Side winds on a ridge, a long glide off the summit, lightning |
| sundown, deadman, ghost | Sundown Mesa, Dead Man's Pass, Ghost Town Midnight | The first three maps |

Where things live: courses in `public/js/shared/worlds.js`, colours in `render/env/themes.js`, scenery in `render/env/desert.js` (wonders, dunes), `depths.js` (mine) and `heights.js` (falls, storm), shared tools in `big.js`, new dangers in `render/perils.js`. To add a map: a course, a theme, one entry in `BIG` in `render/environment.js`, and a `.t-<theme>` colour in `host.css`.

The rest of this page is an older plan, kept for reference.

# Dust Devil Derby: the big build. Shared rulebook for everyone working on it

**Look:** Red Dead Redemption made playful. Grounded, dirty, cinematic, high contrast, real textures, long shadows, dust and weather in the air. Stylised motion and silly power-ups stay. Nothing pastel, plastic or flat-shaded.
**Feel:** fast but readable. The player always sees the next decision 2 to 3 seconds ahead. Nothing unavoidable sits on a racing line.
**Runs on:** a laptop at 60 fps in one view with 8 horses, still playable in 4-way split; phones use `quality: 'low'`. No internet at play time: every asset is saved in `public/assets/`.

## Who owns which files (never edit someone else's; ask them with SendMessage, or tell the lead)
| Owner | Files |
|---|---|
| WORLD | `public/js/shared/*` except riders.js and icons.js, `test/sim.test.js`, `test/balance.js`, `test/pace.js` |
| SCENERY | `public/js/render/environment.js`, `public/js/render/env/*`, `public/assets/env/*`, `public/dev/env*` |
| PROPS+FX | `public/js/render/props.js`, `fx.js`, `stage.js`, `public/assets/props/*` |
| MUSIC | `public/js/audio/*`, `public/dev/sound*` |
| SCREENS | `public/js/host/*`, `public/js/play/*`, `public/css/*`, `public/js/shared/icons.js`, `public/*.html` |
| LEAD | `public/js/render/horse.js`, `gait.js`, `tools/models/*`, `public/assets/models/*`, `riders.js`, README, CONTRACT |

## The twelve maps (`TRACKS`, in this order; `id` is also the theme id and the song id)
| id | name | place | light and weather | must have |
|---|---|---|---|---|
| sundown | Sundown Mesa | red canyon country, frontier town | burning low sunset | cattle, rock arch, canyon |
| redriver | Red River Crossing | wide river valley, cottonwoods | gold early morning mist | two fords through water, covered bridge, ferry landing |
| deadman | Dead Man's Pass | cliff road, mine, high trestle | hard light under storm cloud | trestle bridge, mine carts, long drops |
| snakegulch | Rattlesnake Gulch | tight slot canyons, dry wash | overhead noon shafts in the slots | slot canyon route, fallen boulders, natural bridge |
| blacktimber | Black Timber | pine forest, logging camp | cold fog, god rays | mud, log flume, sawmill, creek |
| ghost | Ghost Town Midnight | dead town, graveyard, railway | huge moon, lanterns | the night train, church, graveyard route |
| widowspeak | Widow's Peak | snowy mountain switchbacks | blizzard at blue dusk | snow, frozen lake route, rope bridge |
| hangman | Hangman's Bayou | swamp, cypress, boardwalks | green moonlit fog, fireflies | puddles, mud, boardwalk bridges, shacks |
| boomtown | Boomtown Blaze | oil and mining town on fire | night lit by flames, embers | derricks, burning street, rooftop or alley route |
| boneflats | Bone Flats | white salt pan, giant skeletons | bleached light, dust wall coming | huge open width, rib-cage tunnel |
| thunder | Thunder Prairie | endless grass, river, buffalo | storm, rain, lightning | rain puddles, buffalo herd, washed-out bridge |
| goldfever | Gold Fever | huge underground mine, then daylight | torch-lit gold, then blinding sun | underground lake, mine carts, waterfall exit |

## Pace
2 laps. At Medium, the winning bot finishes the **whole race in 130 s, allowed 125 to 135**, on every map (`test/pace.js`, several seeds, 8 bots). Get there by map length, not by changing horse speed.

## Track data (WORLD provides it, SCENERY and PROPS draw it)
`new Track(def)` keeps everything it has today for the main loop (`x z y hw tx tz yaw curv wallL wallR bank slope kind`, `at place locate ground surface delta`, `boxes pads ramps hurdles barrels corners cuts hazards`). New:
- `track.paths`: `[main, ...branches]`. Every path has the same arrays plus `id`, `N`, `length`, `ds`, `loop` (false for branches), `at(s,o)`, `place(s,d)`. Main is the track itself, id 0.
- Branch extras: `from`, `to` (metres along main where it leaves and rejoins), `side` (1 right, -1 left), `name`, `type`: `'route'` (a full second way round, 15 to 35% of the lap, every map has at least one; equal on average, different in character: e.g. short and dangerous vs long and fast), `'shortcut'` (narrow, risky, saves about 1 to 2 s if ridden well), or `'secret'` (hidden entrance, holds a reward). Each map: 1+ route, 1+ shortcut, 1+ secret. Old `cuts` may stay as extra width.
- Walls open where a branch joins: `wallL/wallR` of both paths already include the mouth. `track.mouths`: `[{ path, s, side, kind:'in'|'out', x, y, z, yaw, w }]` for signs and gateposts.
- `surf` (Uint8 per sample, on every path): 0 dirt, 1 mud, 2 shallow water, 3 rock, 4 planks, 5 snow, 6 grass, 7 sand/salt, 8 ice. `kind` as before: 0 open, 1 canyon, 2 tunnel, 3 bridge.
- `track.puddles`: `[{ x, y, z, r, path, s, d }]`. `track.water`: `[{ type:'river', pts:[[x,z,halfWidth]...], y } | { type:'lake', x, z, rx, rz, y, frozen }]`. Rivers must really cross under bridges and through fords.
- `track.secrets`: `[{ x, y, z, path, s, d, reward:'gold' }]`; picking one up emits `{type:'secret', i, k}`.
- `track.landmarks`: `[{ type, x, y, z, yaw, size }]`, free-form type names agreed between WORLD and SCENERY.
- A racer has `path` (0 = main), and `idx`, `s`, `d` are on that path. `prog` is always main-loop progress. Entities and hazards carry `path` too (default 0). Helper: `track.pathOf(r)`, `track.mainS(path, s)`.
- `def.sky`: `{ sunDir, time, weather:'clear'|'fog'|'snow'|'rain'|'storm'|'dust'|'embers' }`.
Determinism matters: phones predict with the same `World`. Same inputs, same result. A snapshot must still fit one packet (`test/net.test.js` checks it).

## Abilities (no new buttons; controls are steer, Jump/Slide, Kick, Item)
Existing items stay. New ones, all fired with the Item button: `sixshooter` (6 quick shots straight ahead with light aim help; 1 hit staggers, 2 quick hits knocks the rider off), `shotgun` (one close wide blast, also behind if holding), `whiskey` (steady: immune to staggers and a mild speed burst), `horde` (stampede of longhorns charges up the trail ahead of you). Slapstick, no blood. "Knocked off" (`spinK` 4): rider tumbles off, dangles or runs alongside, swings back on; about 1.6 s; then 2 s of protection. Events: `{type:'shot', i, to?, x,y,z, tx,ty,tz}`, `{type:'unhorsed', i, by}`. Nobody can be unhorsed twice within 6 s. Keep the total choice small: retire or merge items that feel alike.

## Assets
Free downloads only from Poly Haven or ambientCG (both CC0) unless the lead agrees. Download into a new empty folder in the scratchpad first, check it is what it claims, shrink it (1K textures, JPG; low-poly models), then copy into `public/assets/`. Never run anything that came in a download. Total for `public/assets` under 60 MB. List every asset in `public/assets/CREDITS.md` (append your own section).

## Manners
The game server already runs on http://localhost:3000 (static files are never cached). Don't start another on that port, and don't stop it: the user may be playing. Don't leave browsers or loops running. Keep each test about a minute; run independent ones side by side but never more than two browsers at once per person. Never delete files you did not make. No git, no publishing, nothing sent anywhere. Look at your own work in screenshots (`test/shot.js`) and be a harsh critic: if it looks like a cheap demo, it is not done. The game must load at all times: finish a file before you save it.
