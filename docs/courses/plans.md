# Six new trails for Dust Devil Derby

The same content as `plans.html`, as text, plus the tested layouts for whoever builds them. The owner picks which ones get built.

| Trail | Feeling | What keeps the pack together | Build risk |
|---|---|---|---|
| Neon Gallows (my pick) | Loud, wet, fast | A wave of green light starts behind last place and carries riders up to the leader | medium |
| Bahía Tres Lunas | Warm, proud, reckless | The leader rings a bell, the tide goes out, and everyone behind gets a shorter road | medium |
| Deadwax | Sweaty, noisy, silly | The closer together you ride on the record, the faster everyone goes | low |
| The Last Herd | Huge, strange, tipping | The whole trail tips and slides everybody into the same few metres | high |
| Splash Page (my pick) | Bright, cheeky, quick | The rider in front leaves wet ink, and riding in somebody else's ink is faster | medium |
| Scrap Heaven | Hot, rusty, rude | A giant magnet drags leaders back and stragglers forward | low |

## Work all six share

- **Real forks.** The branch these pitches were checked against can widen one side of a trail but cannot split it in two. An older version of the game on the main branch has working forks to borrow from. All six pitches need them.
- **More moons.** The sky draws one sun or moon, plus one spare. It needs a short list, each with its own size, colour and cracks.
- **A graffiti sheet.** One shared picture that holds every tag, poster and stencil, stuck on walls the way signs are now. Built once, used on every new map.
- **One catch-up system, not two.** Catch-up help for riders left behind is already being added to the whole game. Each trail rule here has to be tuned together with it, or the back of the pack gets helped twice.
- **Teaching the bots.** They need to pick a fork, chase the green wave, sit in wet ink and hop the magnet.

## What has been tested

The main loop of every trail was run through this branch's `Track` and `World` with 8 medium bots, 2 seeds, 3 laps, twice over: once on commit 48a9b6c, and once on a copy of the unfinished jump and pack changes in the folder on 26 December. Every race finished. Bots clear the gaps: 1 fall in 480 on the commit (Splash Page), 4 in 480 on the unfinished version (3 at Bahía's big jump, 1 at Scrap Heaven's). Lap times are the winner's average, shown as unfinished version to commit. The Last Herd comes out at 37 s on the unfinished version, so it may need about 100 m more trail. Hazards were stood in for by the existing types named below.

Not tested: second routes, shortcuts, the six new rules, trail-only items, edges without rails, and anything to do with how it looks at speed. Every number given for a rule is a first guess.

How to read a layout:
- `points` are `[x, z, height, halfWidth]`, drawn full size, so use `raw: true`. They can be pasted into `worlds.js`.
- Every other place is given in control points (4.5 is halfway between points 4 and 5), the way `byPoint()` in `worlds.js` expects.
- `second route` and `shortcut` list where they leave and rejoin the main loop, and the points in between. They need forks, which this branch does not have yet.
- `wide` marks the brawling stretches.
- Stand-in hazards show the existing type to copy and a name for the new look.
- In the pictures in `plans.html`, map right is `-x`, so a right-hand bend on the map is a right-hand bend in the game.

---

## Neon Gallows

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

## Deadwax

**You are ten centimetres tall and the record is already spinning.** A punk gig seen from the floor. Sweat, noise and elbows.

1677 m round, 40 to 43 s a lap, 3 laps. Lowest 5 m, highest 36 m. Build risk: **low**.

### One lap

1. **The Fretboard.** The start, up the neck of a guitar 30 m wide. The strings hum when you ride over them.
2. **The Headstock.** Right, round the tuning pegs. The road splits here: up the amps, or behind them.
3. **Amp Mountain.** A staircase of speaker stacks climbing to 36 m. Flame jets go off on the beat.
4. **Stage Dive.** The big jump. Off the top amp, 20 m down, on to a record the size of a stadium.
5. **The Mosh Pit.** Half a lap of the record, 34 m wide. This is where the race happens. Loose cymbals roll the wrong way round the groove.
6. **The Needle.** Off the edge of the record, past the tone arm. The road shuts down from 34 m to 25 m, so whoever wins the last shove gets the corner.
7. **Drum Alley.** Four drumsticks come down across half the road, left then right. Once they are down you can jump them.
8. **The Lead.** A fast run along the guitar cable, back on to the neck.

- **Second route, Behind the Amps.** Skip the climb and the jump. A flat back alley of cables and hot valves, about 68 m shorter. Narrow, and you miss the boost for a clean landing.
- **Shortcut, Across the Label.** Straight across the label at beat 5. Saves about 70 m, but you leave the pack, you lose the pit speed, and the needle comes round.
- **Up and down.** Stage at 6 m, top amp at 36 m, record at 8 m.

### The rule only this trail has: The Mosh Pit

On the record, every other rider within 14 m of you adds 1.5 m/s, up to 6. Ride alone and you get nothing. The groove under you glows brighter with every rider in the bunch.

It pays you to be in the fight. A lone leader is slowly eaten by the pack behind. Shove somebody out of the bunch and they lose the speed, so the elbows never stop. Hold a clean line on the inside and you still come out first.

Build: count the riders near you, add a number. Nothing new to send to phones. The record turns as a picture only. The road under you does not move.

### Dangers and item

- **Rolling cymbals.** Three of them, on edge, coming at you round the record. Swat one for a very good noise. Uses the boulder code.
- **Drumsticks.** They lift, they wait, they slam. Uses the falling tree code.
- **Flame jets.** Stage fire on Amp Mountain, on the beat, one side at a time. Uses the steam vent code.
- **Item only on this trail: Power Chord.** One strum. A ring of sound shoves everybody within 12 m sideways and flattens any hazard it touches.

### Look and sound

- **Colours.** `#17101a` `#8f1230` `#ff5a1f` `#ffd21f` `#fbe9c6` `#7a3cff`
- **Sky and light.** Black and dark red, like a cellar with no roof. The main moon is a mirror ball that throws moving spots over everything. A small sore pink moon sits behind it. Stage lights sweep the pack.
- **New things to model.** Guitar neck with humming strings; Speaker stack cliffs; Spinning record with a label; Tone arm like a crane; Drum kit; Mixing desk with moving sliders; Crowd of black hands; Mirror ball moon.
- **On the walls.** Gig posters pasted ten deep, band stickers, a set list taped to the floor that is really the lap order. SIDE B, NO ENCORES. Someone has scratched the riders' names into the record.
- **Music.** Three-chord punk at full tilt. On the record it drops to bass and crowd noise, then slams back in.

### Building it

Everything here is a circle, a box or a cylinder, the land is flat, and the main idea is a few lines. The cheapest of the six and the quickest to try.

New work: The Mosh Pit speed rule; A crowd that jumps in time, drawn as one cheap strip; Spinning record picture.

```js
id: 'deadwax', laps: 3, raw: true
points: [
  [0, -150, 6, 15], [0, -80, 6, 15], [0, -10, 6, 15], [0, 60, 7, 14], [-18, 124, 9, 12.5], [-70, 160, 12, 12.5], [-126, 136, 16, 12.5],
  [-180, 150, 20, 12.5], [-236, 176, 24, 12.5], [-290, 146, 28, 12.5], [-292, 84, 32, 12.5], [-284, 34, 34, 13], [-282, 8, 34, 13], [-284, -30, 10, 16],
  [-314, -84, 8, 17], [-374, -94, 8, 17], [-426, -128, 8, 17], [-446, -188, 8, 17], [-422, -248, 8, 17], [-366, -280, 8, 17], [-304, -270, 8, 16],
  [-244, -234, 7, 13], [-184, -244, 6, 12.5], [-140, -296, 5, 12.5], [-76, -310, 5, 12.5], [-20, -280, 5, 13], [0, -216, 6, 14.5],
]
gaps:  [[12.16,12.84]]   // measured: 26 m across, drop 20 m
ramps: [{"u":11.7,"h":2.8,"w":1.06}]
boxes: [1.6,7.4,14.6,22]
wide:  [[0,3],[13,20.4]]
hazard stand-ins: [{"type":"trees","look":"stick","at":[22.4,23.2,24,24.8]},{"type":"boulders","look":"cymbal","from":15,"to":19.6},{"type":"vents","look":"pyro","u":9.3}]
second route: leaves 5, rejoins 14, via [[-92, 96, 9, 9], [-140, 50, 8, 9], [-200, 66, 8, 9], [-222, 10, 8, 9], [-232, -52, 8, 9]]   // 458 m against 526 m on the main trail
shortcut: leaves 15, rejoins 19, via [[-370,-186]]   // 186 m against 258 m
beats: [1.2,5,8,12.5,15.6,20.6,23.6,26]
```

---

## The Last Herd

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

## Splash Page

**You are racing across the comic while somebody is still drawing it.** Bright, cheeky and quick. Every few seconds the rules of the picture change.

1688 m round, 39 to 42 s a lap, 3 laps. Lowest 8 m, highest 40 m. Build risk: **medium**.

### One lap

1. **Panel One.** The start, on clean white paper 30 m wide. The colour floods in as the pack goes over it.
2. **Blue Night.** Big dots, big moon, a bend round a flat blue mesa. The Margin leaves the page here.
3. **First Gutter.** The white gap between two panels. Jump it. The picture changes in mid-air.
4. **The Red Panel.** An explosion that never ends. A rubber stamp the size of a barn bangs down: WANTED, WANTED, WANTED.
5. **The Woodcut.** Second gutter, then black ink and one colour, up to 40 m at the top corner of the page.
6. **The Page Turn.** The big jump. The page lifts and you ride off the edge, 23 m down on to the next one.
7. **The Pencil Page.** Landing on rough pencil lines, 30 m wide. An eraser rolls through, rubbing things out. Good place to fight.
8. **Last Panel.** Over the last gutter. Giant letters fall across the road, KRAK, BOOM, NEIGH, on the way to the line.

- **Second route, The Margin.** Out of the panels and up the edge of the page, past the artist's notes. About 36 m longer, with no gutters to jump and nobody in your way. Has a crate row to itself.
- **Shortcut, Under the Fold.** Under the Fold at beat 5, a narrow dark crease where the page bends. Saves about 30 m.
- **Up and down.** The page is propped up at one corner: 8 m at the bottom, 40 m at the top.

### The rule only this trail has: Wet Ink

Every rider paints a stripe of their own colour behind them. It stays wet for two and a half seconds. Ride in someone else's wet stripe and you go 5 m/s faster. Your own does nothing.

The leader is on dry paper. Everybody within about 95 m has a fast line drawn for them, and it leads right up to the leader's tail. The leader can weave to spoil it. The more riders ahead, the more stripes, so the back of the pack always has something to use. And it is painted on the road, so anyone can read it.

Build: keep the last 2.5 seconds of each rider's path and check whether you are on one. It is a longer, visible version of the slipstream already in the game. The speed goes through the boost phones already know about.

### Dangers and item

- **The WANTED stamp.** A shadow shows where it will land. Dodge or swat. Leaves your poster on the road. Uses the lightning strike code.
- **The eraser.** A pink rubber the size of a truck, tumbling at you. Uses the boulder code.
- **Falling letters.** Sound effects that come true. Down across half the road, then jumpable. Uses the falling tree code.
- **Item only on this trail: White-Out.** Flick it and a strip of road up ahead goes blank. Wet ink on it is gone, and it is as slippery as ice until it dries.

### Look and sound

- **Colours.** `#fff8e6` `#14101c` `#00a6e0` `#f0287a` `#ffd800` `#ff4a2a`
- **Sky and light.** Each panel has its own. Blue dots with a badly printed yellow moon, a red blast, a black and pink woodcut with two moons, bare pencil. The edge of the page is always in view, with a desk lamp for a sun.
- **New things to model.** Panel frames you ride through; Flat cut-out mesas and clouds; Giant pen that inks the road ahead; Rubber stamp; Page edge that curls; Letters as buildings; Coffee ring and paper clip; Speech bubbles for the crowd.
- **On the walls.** The artist's own notes in red pencil, and somebody answering back in spray paint. FIX THE LEGS?? NO. TOO MANY MOONS. KEEP. Riders' tags get bigger each lap until they fill the margin.
- **Music.** A small, tight garage band. Each panel swaps one instrument, so the tune is redrawn as you ride.

### Building it

Very little to model, because most of it is flat. The risk is the look: changing the paint style from panel to panel, in split screen, without the road getting lost.

New work: Wet Ink stripes; A paint style per panel; Paper page as the ground, with real edges; Lettering as solid objects.

```js
id: 'splash', laps: 3, raw: true
points: [
  [0, -150, 10, 15], [0, -85, 10, 15], [0, -20, 10, 15], [4, 46, 12, 14], [34, 104, 15, 13], [10, 164, 18, 13], [-48, 180, 21, 13],
  [-78, 186, 22, 13], [-118, 180, 22, 13], [-164, 142, 25, 13], [-222, 146, 28, 13], [-258, 194, 31, 13], [-288, 210, 32, 13], [-330, 214, 32, 13],
  [-392, 196, 35, 13], [-424, 142, 37, 13], [-420, 90, 38, 13.5], [-415, 58, 38, 13.5], [-408, 19, 12, 15], [-398, -48, 11, 15], [-420, -114, 10, 13],
  [-394, -168, 9, 13], [-334, -178, 8, 13], [-300, -184, 8, 13], [-258, -184, 8, 13], [-206, -154, 8, 13], [-152, -178, 8, 13], [-122, -232, 9, 13],
  [-62, -252, 10, 13], [-14, -216, 10, 14.5],
]
gaps:  [[7.32,7.74],[12.34,12.76],[17.16,17.86],[23.28,23.74]]   // measured: 17 m across, drop 0 m; 18 m across, drop 0 m; 27 m across, drop 23 m; 19 m across, drop 0 m
ramps: [{"u":7.02,"h":2.6,"w":1.06},{"u":12.08,"h":2.6,"w":1.06},{"u":16.7,"h":2.8,"w":1.06},{"u":23,"h":2.6,"w":1.06}]
boxes: [1.6,9.4,14.4,21.4]
wide:  [[0,3],[18,19.6]]
hazard stand-ins: [{"type":"strikes","look":"stamp","from":8.6,"to":11.2},{"type":"boulders","look":"eraser","from":19.6,"to":21.8},{"type":"trees","look":"letters","at":[24.7,25.6,26.5,27.4]}]
second route: leaves 4, rejoins 14, via [[44, 172, 18, 9], [0, 226, 21, 9], [-66, 238, 23, 9], [-132, 232, 26, 9], [-198, 244, 29, 9], [-262, 252, 32, 9], [-322, 252, 34, 9]]   // 601 m against 565 m on the main trail
shortcut: leaves 13, rejoins 16, via [[-372,150]]   // 153 m against 182 m
beats: [1.2,4.6,7.5,10.2,14.8,17.5,19.4,25.6]
```

---

## Scrap Heaven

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
