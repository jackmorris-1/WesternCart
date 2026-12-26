# Courses with a rule

Each file exports a trail definition (places in control points, like `worlds.js`) and a rule.

    rule = {
      item: 'spraycan',                 // its own item, listed in items.js
      step(world, dt)                   // once a tick. Keep shared state in world.rs (four numbers, sent to every phone)
      rider(world, r, dt, at, path)     // once a tick for each rider. Return extra top speed in m/s. May push with r.kx, r.kz
      open(world, way)                  // is second route `way` open to enter now
      fancy(world, r, way)              // 0..1, how much this bot wants the second route
      use(world, r, face, spawn)        // the item. spawn(E type number, {...}). Return false if nothing happened
      ent(world, e, dt, path)           // steps anything spawned with type 12 (OWN). Set e.dead = 1 to remove it
    }

Phones run the same code to guess ahead, so `step` and `rider` may only use what is in the snapshot: the fields in `F` in world.js
(`r.aux` and `r.auxT` are free for the rule; count `auxT` down yourself), `world.time` and `world.rs`. No Math.random. Wrap hits, emits and spawns in `if (!world.predict)`.

`ways` in a trail definition are second routes. See `makeWay` in track.js. Use `world.gap(a, b)` for distance between riders, and `world.track.on(r)` for the road a rider is on.
