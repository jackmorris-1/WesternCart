# Punk characters: to be continued

The design for all eight riders is in [ART_PLAN.md](../../ART_PLAN.md). First up is Violet Riot and her horse, Feedback.

**Done**
- `kit.py`: shared Blender helpers and the game's exact skeleton.
- `base.py`: fits a sculpted horse to that skeleton, with skin weights, so gallops, drifts and tricks should carry over.
- `art/blender/feedback-and-violet-wip.blend`: the fitted horse, and an unposed body for Violet. Open this to carry on by hand.

**Not started**
- The ink and print look in the game.
- Violet's pose, clothes, mask and hat. Feedback's mane, tack and amp.
- The painted patterns.
- Loading Blender models in the game. Riders are still built in code in `public/js/render/horse.js`.

**Known problems**
- Feedback's ears are too long and the head could be bigger.
- Nothing here has been animated or seen in the game yet.

**Where the bodies come from**
- Horse: ["Bay Horse" by vinish.dev](https://vinish.dev/free-3d-models/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: fewer triangles, reshaped, new skeleton. Keep this credit.
- Body: [Blender Studio Human Base Meshes](https://www.blender.org/download/demo-files/), CC0.
