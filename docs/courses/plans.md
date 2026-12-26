# New trails for Dust Devil Derby

The same content as `plans.html`, as text, plus the tested layouts for whoever builds them.

| Trail | Where it is | Status |
|---|---|---|
| Devil’s Mirror | A flooded salt lake that mirrors the sky | **Needs a yes or no** |
| Paper Dragon | A mountain town in autumn, on lantern night | **Needs a yes or no** |
| Neon Gallows | A neon city in the rain | Approved, being built |
| Bahía Tres Lunas | A white harbour town at sunset | Approved, being built |
| The Last Herd | On the backs of walking giants | Approved, being built |
| Scrap Heaven | A valley of dead spaceships | Approved, being built |

Deadwax and Splash Page are gone. Paper Dragon and Devil’s Mirror take their places.

**To answer:** say "yes" or "no" to Devil’s Mirror and to Paper Dragon, by name.

## Work they share

- **Real forks.** The branch these pitches were checked against can widen one side of a trail but cannot split it in two. An older version of the game on the main branch has working forks to borrow from. Every trail here needs them; the two new ones need one each, for the slow road round the jump.
- **More moons.** The sky draws one sun or moon, plus one spare. It needs a short list, each with its own size, colour and cracks.
- **A graffiti sheet.** One shared picture that holds every tag, poster and stencil, stuck on walls the way signs are now. Built once, used on every new map.
- **One catch-up system, not two.** Catch-up help for riders left behind is already being added to the whole game. Each trail rule here has to be tuned together with it, or the back of the pack gets helped twice.
- **Teaching the bots.** They need to pick a fork, chase the green wave and hop the magnet.

## What has been tested

The two new trails were tested on their own, on the current jump rules; their numbers are in their sections. The rest of this part is about the four approved ones, tested earlier. The main loop of every trail was run through this branch's `Track` and `World` with 8 medium bots, 2 seeds, 3 laps, twice over: once on commit 48a9b6c, and once on a copy of the unfinished jump and pack changes in the folder on 26 December. Every race finished. Bots clear the gaps: no falls on the commit, 4 on the unfinished version (3 at Bahía's big jump, 1 at Scrap Heaven's). Lap times are the winner's average, shown as unfinished version to commit. The Last Herd comes out at 37 s on the unfinished version, so it may need about 100 m more trail. Hazards were stood in for by the existing types named below.

Not tested: second routes, shortcuts, the new rules, trail-only items, edges without rails, and anything to do with how it looks at speed. Every number given for a rule is a first guess.

How to read a layout:
- `points` are `[x, z, height, halfWidth]`, drawn full size, so use `raw: true`. They can be pasted into `worlds.js`.
- Every other place is given in control points (4.5 is halfway between points 4 and 5), the way `byPoint()` in `worlds.js` expects.
- `second route` and `shortcut` list where they leave and rejoin the main loop, and the points in between. They need forks, which this branch does not have yet.
- `wide` marks the brawling stretches.
- Stand-in hazards show the existing type to copy and a name for the new look.
- In the pictures in `plans.html`, map right is `-x`, so a right-hand bend on the map is a right-hand bend in the game.

---

## Devil’s Mirror

**Waiting for a yes or no.** Instead of Splash Page.

**A salt lake after rain, flat as glass, at dusk.**

2.3 km round, about 56 s a lap, 3 laps. The jump saves about 5 s. 22 m drop, 30 m across. Lowest 3 m, highest 36 m. Build risk: **medium**.

- **The sight.** The whole sky is under your hooves. Stars, a huge ringed moon and every rider, upside down in the water.
- **The big jump: Devil’s Tongue.** Climb the pink cactus island and leap off its tip. A 22 m drop on to open water, then a wide bend to use the speed. The slow road winds down the back of the island.
- **Only here: thin crust.** The salt cracks where the pack rides. Next lap those cracks are open blue pools. The busy line turns into the bad line.
- **Its item: Mirror Twin.** A copy of you rides alongside. The next hit lands on the copy, not on you.
- **Grunge and swag.** Stranded party buses with speakers on the roof. LOOK DOWN is painted upside down on the rock, so it only reads right in the water.
- **Why it rides differently.** Sandworm Sea is all humps and worms. This is flat, wide and fast, one long drift into the next. Riders leave bright wakes, and a rival’s fresh wake is the quick water.
- **Colours.** `#2a1266` `#e0347c` `#ff4f8b` `#ffb06a` `#ffe6a8` `#38e0d0`

### Building it

- Pools that open where riders have been. Keep a count of riders for each patch of road; the numbers go in the snapshot so phones agree.
- Wakes: check whether a rider is on the last couple of seconds of a rival’s path, and use the boost phones already know about.
- The mirror. Do not draw the whole scene twice. Flip cheap copies of the sky, moon, island and riders, and measure it in split screen.
- Mirror Twin item.

Tested in the game code with 8 bots, 4 races each way: 2337 m, 56.2 s a lap (winner, average). Slow road 205 m longer and 5.3 s slower. 1 fall in 96 jumps. `trees` stand in for the pools. The real thing is new.

```js
id: 'mirror', laps: 3, raw: true
points: [
  [0, -150, 3, 16], [0, -75, 3, 16], [0, 0, 3, 16], [6, 75, 3, 16], [50, 140, 3, 15], [122, 160, 4, 14], [185, 120, 6, 13],
  [205, 55, 9, 13], [250, -5, 13, 13], [315, -10, 18, 13], [362, 38, 24, 13], [368, 105, 29, 13], [350, 165, 33, 13], [338, 198, 34, 13],
  [322, 240, 6, 16], [298, 305, 4, 17], [238, 352, 3, 17], [160, 350, 3, 17], [95, 300, 3, 16], [20, 285, 3, 15], [-40, 330, 3, 15],
  [-115, 325, 3, 15], [-160, 262, 3, 15], [-130, 190, 3, 15], [-170, 120, 3, 15], [-150, 45, 3, 15], [-185, -30, 3, 15], [-150, -110, 3, 15],
  [-175, -185, 3, 15], [-125, -245, 3, 15], [-50, -250, 3, 15], [-8, -210, 3, 16],
]
gaps:  [[13.16, 13.84]]
ramps: [{"u": 12.66, "h": 2.8, "w": 1.06}]
boxes: [1.6, 7.5, 15.4, 24.5]
wide:  [[0, 4], [14, 18]]
hazard stand-ins: [{"type": "trees", "look": "crust", "at": [19.6, 21.6, 25, 27]}]
slow road: leaves 12, rejoins 17, via [[402, 212, 28, 10], [432, 280, 20, 10], [405, 355, 12, 10], [325, 405, 6, 11], [235, 408, 3, 12]]
```

---

## Paper Dragon

**Waiting for a yes or no.** Instead of Deadwax.

**A mountain town of red towers and red maple trees, on lantern night.**

1.9 km round, about 45 s a lap, 3 laps. The jump saves about 5 s. 16 m drop, 27 m across. Lowest 6 m, highest 44 m. Build risk: **medium**.

- **The sight.** Thousands of paper lanterns lift off at once and light the whole valley. It happens on the last lap.
- **The big jump: Top Roof.** Climb through the town, ride out along the highest roof and leap the gorge. A 16 m drop, with a long road to use the speed. The slow road goes round by the old red bridge.
- **Only here: the dragon.** A paper dragon a hundred metres long winds down the road ahead of the pack. Weave through its loops. The gaps keep moving.
- **Its item: Dragon Head.** Put it on and charge for three seconds. Anyone in front gets shoved out of your way.
- **Grunge and swag.** The dragon is stitched from old tarps, flags and road signs. NO SLEEP TILL SUNRISE across the tower. Every rider’s tag is on a lantern. Big drums through broken speakers.
- **Why it rides differently.** Bulls and carts elsewhere are past you in a moment. The dragon stays in the race, and you ride through it. The first half is all climbing bends through town. The second half is downhill, weaving in and out of the dragon.
- **Colours.** `#141a5e` `#1fa3a8` `#e5382e` `#ff7a1a` `#ffd84a` `#19c08a`

### Building it

- The dragon: one long bendy body that follows the road and sways side to side. Its place comes from the clock, so nothing extra goes to phones.
- Teaching bots to pick a gap in the loops.
- Lanterns drawn as one instanced batch.
- Tower, roof and bridge shapes; Dragon Head item.

Tested in the game code with 8 bots, 4 races each way: 1946 m, 44.7 s a lap (winner, average). Slow road 164 m longer and 5.0 s slower. 4 falls in 96 jumps, so the lip may want a little more ramp. `bulls` stand in for the dragon. The real one moves forward and is much longer.

```js
id: 'dragon', laps: 3, raw: true
points: [
  [0, -150, 6, 15], [0, -75, 6, 15], [0, 0, 7, 15], [-6, 70, 9, 14], [-50, 120, 12, 13], [-118, 112, 15, 13], [-172, 165, 19, 13],
  [-125, 224, 23, 13], [-55, 224, 26, 13], [5, 274, 30, 13], [-45, 336, 34, 13], [-125, 340, 38, 13], [-195, 328, 41, 13], [-235, 300, 42, 13],
  [-262, 272, 43, 13], [-300, 232, 17, 15], [-352, 178, 14, 15], [-380, 110, 13, 14], [-350, 45, 12, 14], [-285, 20, 11, 14], [-245, -40, 10, 14],
  [-285, -105, 9, 14], [-255, -180, 8, 14], [-190, -200, 7, 14], [-135, -172, 7, 14], [-88, -212, 6, 14], [-40, -250, 6, 14], [-8, -215, 6, 15],
]
gaps:  [[14.2, 14.7]]
ramps: [{"u": 13.75, "h": 2.8, "w": 1.06}]
boxes: [1.6, 7.5, 16.3, 24.5]
wide:  [[0, 3], [15, 23]]
hazard stand-ins: [{"type": "bulls", "look": "dragon", "from": 18.4, "to": 22.4}]
slow road: leaves 12, rejoins 17, via [[-262, 350, 38, 11], [-335, 358, 32, 11], [-402, 322, 26, 11], [-436, 252, 20, 11], [-422, 172, 15, 12]]
```

---

## Neon Gallows

**Approved, being built.**

**A city stacked ten streets high, and the only law is the traffic light.** Loud, wet and fast. Like being chased through an arcade in the rain.

2107 m round, 47 to 53 s a lap, 3 laps. Lowest 0 m, highest 42 m. Build risk: **medium**.

### One lap

1. **Low Street.** The start. A flooded neon street 30 m wide, room for all eight riders side by side. First crates, first fists.
2. **Noodle Market.** A right-hander between food stalls. Hang left for the clean line, or cut the corner through the kitchen and duck the steam.
3. **The Corkscrew.** A multi-storey car park, one and a half turns, climbing about 28 m. One long slide if you hold your nerve. Drones drop shock nets here.
4. **The Dead Freeway.** Out into the open, 40 m up, moons ahead. Straight and wide enough to line up beside somebody.
5. **The Gallows.** The big jump. The freeway is snapped off right above the start. You drop about 10 m over the street you just rode and slam down on the rooftops.
6. **Rooftop Row.** Water tanks, washing, billboards. The high road: longer, open, good for passing. The Drain is the other way down.
7. **Tram Alley.** The rooftops spill into a sloping alley with driverless trams rolling up it at you.
8. **Payday Bend.** The alley opens out to 28 m or more for the last corner and the line. The last chance to boot somebody.

- **Second route, The Drain.** A storm sewer under the rooftops. About 108 m shorter, but narrow, twisty and ankle deep, so the water has to cost you most of that. Glowing arrows point to the way in.
- **Shortcut, Noodle Kitchen.** Through the kitchen at beat 2. Saves about 35 m. A swinging door shuts it for part of every few seconds.
- **Up and down.** Street level up to 42 m, then back down in two steps.

### The rule only this trail has: The Green Wave

Once a lap every light in the city flips green, and a 45 m strip of lit road starts 60 m behind last place and runs forward at 48 m/s. Ride inside it and you go 6 m/s faster. It dies the moment it reaches the leader.

Last place gets the longest ride, worth up to about 65 m. Second place gets a taste. The leader gets nothing. Everybody riding it is squeezed into the same 45 m, so they fight over it, and a boot knocks you off the back. A good rider can still stay ahead of it.

Build: two numbers in the race state (where the wave is, whether it is on) and one line where top speed is worked out. The numbers must go in the snapshot so phones agree.

### Dangers and item

- **Shock drones.** A ring on the road shows where the net will land. Move, or swat it. Uses the lightning strike code.
- **Runaway trams.** Three trams roll at you, one lane each. Parry one and it spins into the wall. Uses the boulder code.
- **The broken sign.** A two-ton neon boot swings across the market on its cable. Uses the wrecking ball code.
- **Item only on this trail: Spray Can.** Sprays the road behind you for three seconds. Anyone who touches the paint skids a little and wears your colours until the end of the lap.

### Look and sound

- **Colours.** `#0d0a1f` `#2b1660` `#ff2e88` `#3dff8a` `#ffb02e` `#38c6ff`
- **Sky and light.** Night, thin rain, purple smog lit from below. One huge moon with a crack down it and a small cold blue one. Searchlights sweep between the towers.
- **New things to model.** Stacked towers with lit windows; Car park corkscrew; Snapped freeway with bent steel; Neon signs on brackets; Noodle stalls with steam; Driverless trams; Water tanks and washing lines; The hanged neon cowboy.
- **On the walls.** The game's most painted map. Every rider has a tag and their own wall. NO GODS NO BRAKES. STILL HERE. After each race the winner's face goes up on the wall by the start.
- **Music.** Dirty bass, breakbeat drums and one twanging surf guitar played through a broken amp.

### Building it

The city is mostly boxes and light, which the engine does well. The work is making thousands of lit windows cheap on a phone, and keeping the road the clearest thing on a busy screen.

New work: The Green Wave; Graffiti sheet and wall decals; A window shader for the towers; The road crossing over itself in the corkscrew.

```js
id: 'neon', laps: 3, raw: true
points: [
  [0, -150, 0, 15], [0, -75, 0, 15], [0, 0, 0, 15], [0, 75, 0, 14], [-24, 138, 1, 12.5], [-84, 164, 3, 12.5], [-150, 152, 6, 12.5],
  [-235, 149, 9, 12.5], [-273, 133, 11.4, 12.5], [-289, 95, 13.8, 12.5], [-273, 57, 16.3, 12.5], [-235, 41, 18.7, 12.5], [-197, 57, 21.1, 12.5], [-181, 95, 23.5, 12.5],
  [-197, 133, 25.9, 12.5], [-235, 149, 28.3, 12.5], [-273, 133, 30.8, 12.5], [-289, 95, 33.2, 12.5], [-273, 57, 35.6, 12.5], [-235, 41, 38, 12.5], [-170, 42, 39, 12.5],
  [-105, 45, 40, 13], [-50, 45, 41, 13], [-20, 45, 41, 13], [19, 45, 28, 14], [85, 45, 27, 14], [145, 64, 25, 12.5], [200, 34, 22, 12.5],
  [212, -30, 19, 12.5], [170, -78, 16, 12.5], [186, -140, 12, 12.5], [236, -186, 8, 12.5], [218, -246, 4, 12.5], [155, -270, 1.5, 13], [90, -262, 0, 13],
  [34, -258, 0, 14], [4, -215, 0, 15],
]
gaps:  [[23.2,23.82]]   // measured: 23 m across, drop 10 m
ramps: [{"u":22.72,"h":3,"w":1.06}]
boxes: [1.6,6.2,20.4,31.6]
wide:  [[0,3],[33,36]]
hazard stand-ins: [{"type":"ball","look":"sign","u":5.2},{"type":"strikes","look":"drone","from":10,"to":17},{"type":"boulders","look":"tram","from":26.5,"to":30.5}]
second route: leaves 25, rejoins 33, via [[128, -6, 18, 9], [84, -44, 12, 9], [116, -100, 7, 9], [70, -150, 4, 9], [104, -206, 2, 9]]   // 466 m against 574 m on the main trail
shortcut: leaves 3, rejoins 6, via [[-72,110]]   // 169 m against 202 m
beats: [1.2,4.6,9.2,20.4,23.5,26.6,30.6,34.2]
```

---

## Bahía Tres Lunas

**Approved, being built.**

**A white harbour town under three moons, and the sea keeps leaving.** Warm evening, music in the street, then a cliff. A holiday that turns into a fight.

1802 m round, 42 to 47 s a lap, 3 laps. Lowest 3 m, highest 43 m. Build risk: **medium**.

### One lap

1. **Paseo del Puerto.** The start, on a sea-front road 30 m wide. Palms on one side, fishing robots on the other. A proper brawl to the first corner.
2. **Tile Steps.** Left and up into the old town. Blue and yellow tiles, balconies, wine barrels bouncing down at you.
3. **The Zigzag.** Tight white streets climbing to 33 m. Laundry Lane cuts straight up the middle under the washing.
4. **Plaza de las Tres Lunas.** The church square, 43 m up. It opens out and you see the whole bay and all three moons at once.
5. **El Mirador.** The big jump. Straight off the lookout, over the rooftops, down 24 m on to the harbour wall. Short, steep and hard.
6. **The Breakwater.** A long curve with sea on both sides. Swordfish leap across it from left to right.
7. **The Bell Gate.** The road splits. The first rider through rings the bell. The sea wall stays open. The harbour floor opens for everybody else.
8. **Lonja.** Both roads meet at the fish market and run flat out to the line.

- **Second route, Harbour Floor.** A road across the wet seabed between stranded boats. About 23 m shorter, with two boost pads. Together that is worth about 1.5 seconds.
- **Shortcut, Laundry Lane.** Laundry Lane at beat 3. Saves about 65 m, but it is steep, one horse wide, and the sheets hide the way out.
- **Up and down.** The quay is at 3 m, the lookout at 43 m, the harbour floor about 8 m below the quay.

### The rule only this trail has: Low Tide

When the leader passes the Bell Gate a bell rings. Three seconds later the harbour drains, and the lower road is open for the next twelve seconds. Then the sea comes back.

The leader is always just too early. If second place is within three seconds, both must take the wall and fight for it. Everyone further back gets the quick road. Bell, falling water and a row of lamps that turn from red to green all say the same thing, so nobody has to guess.

Build: one time in the race state (when the bell rang) and a road that can open and close. The water is a flat sheet that moves up and down. Riders caught by the tide are washed out of the far end, never drowned.

### Dangers and item

- **Runaway barrels.** Wine barrels bounce down the steps. Dodge, jump or swat. Uses the boulder code.
- **Swordfish.** They leap from one side of the breakwater to the other, always with a shadow first. Uses the sandworm code.
- **Crab crane.** A harbour crane shaped like a crab swings its claw across the sea wall. Uses the wrecking ball code.
- **Item only on this trail: Fishing Net.** Throw it up the trail. It opens half the road wide and ties up to three riders together for two seconds. They keep riding, but they swing as one.

### Look and sound

- **Colours.** `#173a86` `#fff3dc` `#e2582f` `#ffb24a` `#17a79a` `#e0347c`
- **Sky and light.** The last ten minutes of sunset. Blue at the top, orange at the sea. A big cream moon, a small red one, and a pale blue one low on the water. Lamps come on lap by lap.
- **New things to model.** White town stacked up the hill; Church with a tiled dome and a halo aerial; Lookout deck on leaning struts; Lighthouse with a sky lift on a cable; Solar sailing boats; Crab crane; Stranded boats and seabed; Tiled sea wall.
- **On the walls.** One long mural on the sea wall, painted by the town: an octopus in a cowboy hat, arm-wrestling eight riders. LA MAREA NO PIDE PERMISO, the tide does not ask permission. Little cats hidden in the tiles.
- **Music.** Hand claps, fast Spanish guitar and trumpets over a fat synth bass. The church bell is part of the tune.

### Building it

The town is new shapes but simple ones. The risk is the road that opens and closes, which needs real forks and a bot that knows when to take one.

New work: Low Tide and its gate; Water that rises and falls; A house builder that stacks the town up the hill; Tile patterns in the paint shader.

```js
id: 'bahia', laps: 3, raw: true
points: [
  [0, -150, 3, 15], [0, -85, 3, 15], [0, -20, 3, 15], [6, 45, 3.5, 14], [42, 98, 6, 12.5], [104, 104, 10, 12.5], [150, 62, 14, 12.5],
  [212, 62, 19, 12.5], [238, 120, 24, 12.5], [196, 166, 29, 12.5], [132, 164, 33, 12.5], [82, 204, 37, 12.5], [16, 222, 40, 13], [-60, 212, 41, 13],
  [-88, 204, 41, 13], [-128, 190, 13, 14], [-200, 158, 10, 13], [-262, 140, 7, 13], [-312, 98, 5, 13], [-322, 34, 4, 13], [-298, -30, 4, 13],
  [-312, -94, 4, 12.5], [-290, -154, 4, 12.5], [-232, -180, 4, 12.5], [-196, -232, 4, 12.5], [-134, -254, 4, 13], [-70, -256, 3, 13], [-16, -222, 3, 14],
]
gaps:  [[14.16,14.86]]   // measured: 29 m across, drop 24 m
ramps: [{"u":13.7,"h":2.6,"w":1.06}]
boxes: [1.7,7.5,16.2,25.4]
wide:  [[0,3],[15,17]]
hazard stand-ins: [{"type":"boulders","look":"barrel","from":6,"to":10.5},{"type":"worms","look":"marlin","at":[17.4,18.4,19.3]},{"type":"ball","look":"claw","u":22}]
second route: leaves 20, rejoins 25, via [[-240, -62, -3, 13], [-190, -88, -5, 14], [-166, -140, -5, 14], [-150, -200, -2, 12]]   // 349 m against 372 m on the main trail
shortcut: leaves 7, rejoins 10, via [[182,116]]   // 131 m against 195 m
beats: [1,4.5,8,11.9,14.5,18.8,21,26]
```

---

## The Last Herd

**Approved, being built.**

**The trail is on the backs of giants, and the giants are walking.** Huge, calm and wrong. Then everything leans.

1641 m round, 37 to 42 s a lap, 3 laps. Lowest 29 m, highest 64 m. Build risk: **high**.

### One lap

1. **Tailtown.** The start, on a plank street 30 m wide, on the back of the biggest beast. Chimneys, chickens, washing. The desert slides past 40 m below.
2. **First Step.** A short hop to the next beast. Easy, but it wakes you up.
3. **The Long Back.** A bumpy ride over its ribs. The tail of the one in front sweeps the road.
4. **The Horns.** Up the neck and on to the head of the lead beast, 64 m up. The best view in the game.
5. **Off the Horn.** The big jump. Run down the horn and rip off the end, 25 m down on to the next back.
6. **The Flank.** Coming home down the other line. Rope rails, open drops, and flies the size of horses.
7. **Saddle Bridge.** Short bridges between packs and bags. The rigging under the belly is the other way through.
8. **Cargo Deck.** Loose crates slide with every lean. One last tip decides who gets the inside line home.

- **Second route, Belly Rigging.** Nets and planks slung under the beasts, close to the legs. About 28 m shorter and 10 m lower. The lean is weaker down here, but there is no rail.
- **Shortcut, Between the Horns.** A plank between the horns at beat 4. Saves about 40 m. Miss it and you fall back on to the neck.
- **Up and down.** 29 m to 64 m, and every metre of it feels like more, because the ground is moving.

### The rule only this trail has: The Lean

About every ten seconds a horn sounds and the herd shifts its weight. For two and a half seconds the whole trail tips one way and everybody slides to the low side. Next time it tips the other way.

Eight riders in eight lanes become eight riders in one lane, about four times a lap. Loose crates and boost pick-ups slide to the low side too, so it is worth going there. Slide into the lean to hold your ground, just as you do in the gales on Thunderhead Pass.

Build: the push is the gale code with a horn. The trail itself stays still. The camera, the land and the sky tip instead, and the desert scrolls past below. Nothing new to send to phones.

### Dangers and item

- **The Tail.** A tail like a fallen tree swings across the road. Uses the wrecking ball code.
- **Giant flies.** They buzz straight at you at head height. Swat them. That is what parrying is for. Uses the bull code.
- **Loose cargo.** Crates slide up and down the deck. Uses the mine cart code.
- **Item only on this trail: Cowbell.** Ring it and the herd leans right now, the way you choose. Best kept for when everyone else is next to an edge.

### Look and sound

- **Colours.** `#6fc3bf` `#fff1d6` `#ffc49a` `#ff7a5c` `#8a5a8c` `#3a1f4a`
- **Sky and light.** First light. Mint at the top, peach at the bottom. A ringed world fills a quarter of the sky, with three small moons. The herd's shadows run for miles. Long dust trails catch the sun.
- **New things to model.** Walking beasts with moving legs; Plank town on a back; Head, horns and blinking eye; Rope bridges that sag; Belly nets and lanterns; The rest of the herd, far off; Tiny wild horses below; The ringed world.
- **On the walls.** Travellers have written on the beasts for a hundred years. MIND THE LEG. ARE WE THERE YET. Old cattle brands ten metres wide, and small painted hands for luck.
- **Music.** Slow, heavy drums in time with the footsteps, a droning choir, then a gallop of fiddles on top.

### Building it

The most striking of the six and the hardest. The walking legs, a world that scrolls, and a camera that tips without making anyone feel sick all need testing early, on a phone and in split screen.

New work: Scrolling land under a still trail; Camera and world tip; Beasts big enough to ride, with a walk; A setting to soften the tip.

```js
id: 'herd', laps: 3, raw: true
points: [
  [0, -150, 40, 15], [0, -90, 41, 15], [0, -30, 40, 14], [0, 16, 38, 14], [-2, 60, 36, 13.5], [26, 116, 39, 13.5], [20, 176, 42, 13],
  [-14, 226, 46, 13], [-6, 284, 52, 12.5], [-46, 330, 57, 12.5], [-106, 326, 60, 12.5], [-150, 288, 62, 13], [-170, 258, 62, 13], [-184, 222, 33, 15],
  [-198, 158, 29, 15], [-180, 96, 29, 13.5], [-202, 40, 31, 13], [-250, 6, 32, 13], [-262, -56, 33, 13], [-216, -98, 35, 13], [-206, -156, 37, 13],
  [-248, -204, 39, 13], [-232, -264, 40, 13], [-172, -288, 41, 13], [-116, -256, 41, 13], [-62, -282, 41, 13], [-10, -256, 40, 13.5], [0, -206, 40, 14.5],
]
gaps:  [[2.62,3.02],[12.16,12.86]]   // measured: 18 m across, drop 1 m; 26 m across, drop 25 m
ramps: [{"u":2.38,"h":2.6,"w":1.06},{"u":11.66,"h":2.8,"w":1.06}]
boxes: [1.4,6.4,13.8,23.6]
wide:  [[0,2.3],[13,14.6]]
hazard stand-ins: [{"type":"ball","look":"tail","u":4.3},{"type":"bulls","look":"fly","from":16,"to":19.5},{"type":"carts","look":"crate","from":23,"to":26}]
second route: leaves 15, rejoins 22, via [[-142, 46, 23, 9], [-156, -12, 20, 9], [-138, -72, 20, 9], [-150, -134, 24, 9], [-182, -204, 31, 9]]   // 454 m against 482 m on the main trail
shortcut: leaves 8, rejoins 11, via [[-78,282]]   // 144 m against 183 m
beats: [0.9,2.9,5.6,9.4,12.5,16.4,20.6,24.6]
```

---

## Scrap Heaven

**Approved, being built.**

**Where spaceships come to die, and every horse is wearing iron shoes.** Hot, rusty and rude. A junkyard with a grudge.

1721 m round, 40 to 43 s a lap, 3 laps. Lowest 4 m, highest 48 m. Build risk: **low**.

### One lap

1. **The Weighbridge.** The start, between two walls of crushed ships, 30 m wide. Honk if you are heavy.
2. **Rust Gully.** Left and up, over bent wing panels that boom under the hooves.
3. **Turbine Alley.** Climbing. Loose engine wheels roll down at you, and there is always a gap.
4. **Inside the Liner.** Up through the belly of a dead passenger ship, past rows of empty seats, to 48 m. A crane hook swings through the hole in its side.
5. **Out the Exhaust.** The big jump. You burst out of the engine and drop 25 m into the valley.
6. **The Magnet Yard.** A wide yellow floor, up to 30 m across, with the big magnet running overhead. The main fight of the lap.
7. **The Pinch.** Two hulls lean together and the road snakes between them. The Crusher starts here.
8. **Spark Row.** Cut cables spit across the road, one side then the other. Then wide open to the line.

- **Second route, The Crusher.** A gap between two crushing walls that close and open. About 55 m shorter. Closed walls never hurt you. They just make you wait.
- **Shortcut, The Cockpit.** Through a broken cockpit at beat 6. Saves about 70 m. There is one way in, a hop over the nose.
- **Up and down.** 4 m to 48 m inside the ship, then all of it back in one jump.

### The rule only this trail has: The Big Magnet

A red horseshoe magnet runs on a rail above the Magnet Yard, right over the middle of the pack. It clunks on for two and a half seconds, then off for four. While it is on, riders behind it are pulled up to 5 m/s faster and riders ahead are held back by up to 4.

It does the bunching out in the open, and everybody can see it. It is also the easiest of the six to beat: hop just as it clunks and your shoes are off the ground, so it lets you go. Good leaders will. Tired ones will not.

Build: find the middle of the riders in the yard, add or take a little speed. Nothing new to send to phones, because it is worked out from where the riders already are.

### Dangers and item

- **Rolling turbines.** Engine wheels coming down the hill. Swat one and it goes back up. Uses the boulder code.
- **The hook.** A crane hook with half a car on it, swinging inside the ship. Uses the wrecking ball code.
- **Cut cables.** They twitch, then spark. One side at a time. Uses the steam vent code.
- **Item only on this trail: Pocket Magnet.** Steals the item from the nearest rider ahead of you. If they have none, it pulls you up to them.

### Look and sound

- **Colours.** `#0f6a6b` `#f7d52a` `#ff7a1a` `#b5401f` `#8fb3ad` `#1c1512`
- **Sky and light.** Teal running down to a sick yellow. The main moon has been smashed and its pieces trail right across the sky. A hot orange moon and a tiny green one. Now and then a new wreck falls, far off, and lands with a thump you feel.
- **New things to model.** The dead liner, inside and out; Engine you jump from; Rail gantry and horseshoe magnet; Walls of crushed ships; Crusher walls; Turbine wheels; Broken moon and its trail; Far wrecks standing like mesas.
- **On the walls.** Every ship has been renamed by whoever sleeps in it. NOT DEAD, PARKED. ONE CAREFUL OWNER. Hazard stripes turned into teeth, and arrows that lie.
- **Music.** Slide guitar and clanging metal for drums. When the magnet comes on, the whole tune bends down a note.

### Building it

Rust and hull plates suit the way scenery is built now, and the rule is small. Rodeo Ring already has some junk towers, so this must go for whole ships, not scrap piles, to feel new.

New work: The magnet pull; Ship hull builder, inside and out; A moon in pieces; Crusher walls on the second route.

```js
id: 'scrap', laps: 3, raw: true
points: [
  [0, -150, 4, 15], [0, -80, 4, 15], [0, -10, 5, 14.5], [14, 54, 8, 13], [70, 84, 12, 12.5], [126, 60, 16, 12.5], [184, 84, 20, 12.5],
  [196, 146, 25, 12.5], [150, 192, 30, 12.5], [86, 180, 35, 12.5], [26, 204, 40, 12.5], [-44, 202, 45, 12.5], [-76, 192, 46, 13], [-112, 177, 17, 15],
  [-184, 142, 12, 15], [-250, 140, 10, 14], [-304, 104, 8, 13], [-296, 44, 7, 13], [-240, 22, 6, 13], [-186, -14, 5, 13], [-194, -72, 4, 13],
  [-240, -116, 4, 13], [-226, -176, 4, 13], [-168, -196, 4, 13], [-116, -240, 4, 13], [-52, -256, 4, 13.5], [-8, -216, 4, 14.5],
]
gaps:  [[12.16,12.86]]   // measured: 26 m across, drop 25 m
ramps: [{"u":11.68,"h":2.8,"w":1.06}]
boxes: [1.6,8.2,14.6,20.6]
wide:  [[0,3],[13,20]]
hazard stand-ins: [{"type":"boulders","look":"turbine","from":5,"to":8.6},{"type":"ball","look":"hook","u":10.2},{"type":"vents","look":"cable","u":22.6}]
second route: leaves 19, rejoins 25, via [[-126, -34, 4, 9], [-76, -72, 4, 9], [-96, -128, 4, 9], [-64, -186, 4, 9]]   // 372 m against 427 m on the main trail
shortcut: leaves 15, rejoins 18, via [[-250,84]]   // 119 m against 190 m
beats: [1.2,4.8,7.4,10.8,12.5,14.4,18.6,23.4]
```
