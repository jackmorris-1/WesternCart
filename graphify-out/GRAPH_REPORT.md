# Graph Report - scratch-2026-12-25-c80114  (2026-12-25)

## Corpus Check
- 49 files · ~107,439 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 906 nodes · 2301 edges · 35 communities (31 shown, 4 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 100 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Session
- play/ui.js
- structures.js
- props.js
- sound.js
- FX
- build.py
- host/ui.js
- Client
- Rooms
- gait.js
- stage.js
- horse.js
- package.json
- World
- index.js
- tilt.js
- esc
- Link
- refresh
- enterRace
- View
- Mesher
- Track
- shot.js
- hud.js
- gait.test.js
- buildGeometry
- net-util.js
- Dust Devil Derby: the big build. Shared rulebook for everyone working on it
- Dust Devil Derby
- net.test.js
- scripts
- trackById
- Lens

## God Nodes (most connected - your core abstractions)
1. `Session` - 55 edges
2. `FX` - 35 edges
3. `World` - 31 edges
4. `lerp()` - 29 edges
5. `clamp()` - 28 edges
6. `Sound` - 27 edges
7. `Client` - 27 edges
8. `C()` - 27 edges
9. `buildEnvironment()` - 27 edges
10. `Stage` - 27 edges

## Surprising Connections (you probably didn't know these)
- `Track data (WORLD provides it, SCENERY and PROPS draw it)` --references--> `World`  [INFERRED]
  MAPS.md → public/js/shared/world.js
- `A. `render/horse.js`, `render/props.js`` --references--> `createCrate()`  [INFERRED]
  CONTRACT.md → public/js/render/props.js
- `A. `render/horse.js`, `render/props.js`` --references--> `createBarrel()`  [INFERRED]
  CONTRACT.md → public/js/render/props.js
- `A. `render/horse.js`, `render/props.js`` --references--> `createCow()`  [INFERRED]
  CONTRACT.md → public/js/render/props.js
- `A. `render/horse.js`, `render/props.js`` --references--> `createCart()`  [INFERRED]
  CONTRACT.md → public/js/render/props.js

## Import Cycles
- None detected.

## Communities (35 total, 4 thin omitted)

### Community 0 - "Session"
Cohesion: 0.07
Nodes (18): E. Big screen: `index.html`, `js/host/ui.js`, `js/host/hud.js`, `css/host.css`, first(), idle(), POINTS, r2(), Session, tidy(), Poses (+10 more)

### Community 1 - "play/ui.js"
Cohesion: 0.08
Nodes (73): tiltPossible(), againBtn(), along(), app, art(), buzz(), clock(), closeDeck() (+65 more)

### Community 2 - "structures.js"
Cohesion: 0.12
Nodes (56): C(), local(), mat(), mixc(), noise2(), shade(), templates(), tmpC (+48 more)

### Community 3 - "props.js"
Cohesion: 0.08
Nodes (40): A. `render/horse.js`, `render/props.js`, rgb(), ball(), box(), cache, carrot(), col, cone() (+32 more)

### Community 4 - "sound.js"
Cohesion: 0.07
Nodes (33): B. `render/environment.js`, C. `render/stage.js` (+ `render/fx.js`), D. Phone: `play.html`, `js/play/ui.js`, `js/play/tilt.js`, `css/play.css`, `lab.html`, Dust Devil Derby: module contract, F. `audio/sound.js`, `shared/icons.js`, Shared (lead owns), BANK, BEATS (+25 more)

### Community 5 - "FX"
Cohesion: 0.08
Nodes (18): FLAME, FLASH, FX, GOLD, K, LEVEL, lin, noiseTexture() (+10 more)

### Community 6 - "build.py"
Cohesion: 0.08
Nodes (23): add(), apply(), back(), drape(), fen(), grid(), hit(), loop() (+15 more)

### Community 7 - "host/ui.js"
Cohesion: 0.07
Nodes (29): calm, cards, corner, down, drawCorner(), frameArg, GO, hear() (+21 more)

### Community 8 - "Client"
Cohesion: 0.13
Nodes (3): Direct, Client, decodeSnap()

### Community 9 - "Rooms"
Cohesion: 0.14
Nodes (9): cleanIP(), Conn, isKey(), isLoop(), isRoom(), readToken(), Rooms, seatToken() (+1 more)

### Community 10 - "gait.js"
Cohesion: 0.11
Nodes (27): chooseLead(), clamp(), FB, FL, FORE, FREQ, gait(), HB (+19 more)

### Community 11 - "stage.js"
Cohesion: 0.11
Nodes (22): loc, loc2, PRE, tmp, tmp2, WHITE, ITEM, ITEMS (+14 more)

### Community 12 - "horse.js"
Cohesion: 0.10
Nodes (21): B, BLACK, body(), BONES, cache, clamp(), EXTRA, GALLOP (+13 more)

### Community 13 - "package.json"
Cohesion: 0.11
Nodes (22): dependencies, @fontsource/barlow-condensed@^6.0.0, @fontsource/rye@^6.0.0, qrcode-generator@^2.0.4, selfsigned@^5.5.0, three@^0.188.0, ws@^8.23.4, description (+14 more)

### Community 14 - "World"
Cohesion: 0.24
Nodes (5): showAttract(), wrapAngle(), World, race(), run()

### Community 15 - "index.js"
Cohesion: 0.13
Nodes (17): argv, attachWS(), cache, certificate(), handler(), json(), lanIPs(), MIME (+9 more)

### Community 16 - "tilt.js"
Cohesion: 0.20
Nodes (12): axes(), clamp(), norm(), pictureRotation(), screenAngle(), steerCurve(), Tilt, uprightness() (+4 more)

### Community 17 - "esc"
Cohesion: 0.20
Nodes (6): Board, el(), esc(), Hud, Map2, trackMap()

### Community 19 - "refresh"
Cohesion: 0.17
Nodes (16): portrait(), bars(), drawCode(), drawRiders(), levelPick(), lobby(), mark(), pause() (+8 more)

### Community 20 - "enterRace"
Cohesion: 0.22
Nodes (14): drive(), enterRace(), frames(), howRows(), howto(), kbd(), keysFor(), layout() (+6 more)

### Community 21 - "View"
Cohesion: 0.35
Nodes (5): clock(), play(), suffix(), View, results()

### Community 24 - "shot.js"
Cohesion: 0.20
Nodes (5): info, kinds, a, CHROME, launch()

### Community 25 - "hud.js"
Cohesion: 0.20
Nodes (7): calm, HIT, maps, short(), ART, ICONS, RIDERS

### Community 26 - "gait.test.js"
Cohesion: 0.22
Nodes (6): advance(), createPose(), mkLeg(), SCALE, createHorse(), SPEEDS

### Community 27 - "buildGeometry"
Cohesion: 0.33
Nodes (5): Builder, buildGeometry(), C(), lerp(), mul()

### Community 28 - "net-util.js"
Cohesion: 0.38
Nodes (7): badWifi(), browserish(), root, run(), serve(), until(), wait()

### Community 29 - "Dust Devil Derby: the big build. Shared rulebook for everyone working on it"
Cohesion: 0.22
Nodes (8): Abilities (no new buttons; controls are steer, Jump/Slide, Kick, Item), Assets, Dust Devil Derby: the big build. Shared rulebook for everyone working on it, Manners, Pace, The twelve maps (`TRACKS`, in this order; `id` is also the theme id and the song id), Track data (WORLD provides it, SCENERY and PROPS draw it), Who owns which files (never edit someone else's; ask them with SendMessage, or tell the lead)

### Community 30 - "Dust Devil Derby"
Cohesion: 0.25
Nodes (7): Dust Devil Derby, How it fits together, How to ride, If phones can't connect, Play, Testing, Tilt steering (optional)

### Community 31 - "net.test.js"
Cohesion: 0.29
Nodes (3): root, until(), wait()

### Community 32 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, fake-phones, online, start, test

### Community 33 - "trackById"
Cohesion: 0.50
Nodes (3): trackById(), TRACKS, def

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Session` connect `Session` to `host/ui.js`, `net-util.js`, `net.test.js`?**
  _High betweenness centrality (0.108) - this node is a cross-community bridge._
- **Should `Session` be split into smaller, more focused modules?**
  _Cohesion score 0.0727036676403765 - nodes in this community are weakly interconnected._
- **Why does `three` connect `structures.js` to `props.js`, `FX`, `stage.js`, `horse.js`, `package.json`?**
  _High betweenness centrality (0.098) - this node is a cross-community bridge._
- **Should `play/ui.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08216216216216216 - nodes in this community are weakly interconnected._
- **Why does `FX` connect `FX` to `props.js`, `stage.js`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Should `structures.js` be split into smaller, more focused modules?**
  _Cohesion score 0.11676909569798069 - nodes in this community are weakly interconnected._
- **Should `props.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07972027972027972 - nodes in this community are weakly interconnected._