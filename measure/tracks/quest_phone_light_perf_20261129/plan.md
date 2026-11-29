# Quest phone light and performance: the quick wins, the low-end preset, and the measure

Status: in progress. The card is a record of the PM order of 2026-11-29. Phase 1 starts.

Gates: light; every role model from ra-quota pick; renders and builds inside heavy-run.sh
Rules: no Thai text in scenes without Daniel's check; no student faces; no royal images

The [specification](./spec.md) owns the goal, the scope, and the acceptance list. This plan owns the
execution status.

## Phase 1: The baseline

- [~] Task: Measure the baseline of the Quest maps. Record the triangle count, the mesh draw count,
  the texture count, and the placement count for each map. The median map now holds 1.19 million
  triangles, 593 mesh draws, and 75 textures. (Fable, Chibi Quest item 1.)

## Phase 2: Quick wins

- [ ] Task: Raise the sky light to about 1.2 and lower the sun to about 2.0 in `src/scene/main.ts` and
  `src/song/main.ts`. Soften the shadow edge, and add a warm ground bounce colour. (Fable, Chibi Quest
  item 2.)
- [ ] Task: Move the day rooms to the bright light group in `src/scene/main.ts`. The group holds
  school, bakery, general-store, library, inn, bank, guild-hall, theater, courthouse, bathhouse,
  archive, and warehouse. The sanctum, the wizard tower, and the portal chamber keep the dark
  backdrop. (Fable, Chibi Quest item 3.)
- [ ] Task: Add the newer ground tiles to the `FLAT` set in `src/scene/main.ts`. The set gains
  `stone-floor`, `wood-floor`, `marble-floor`, `cobble-floor`, `stone-ground`, `desert-ground`,
  `meadow-ground`, `snow-ground`, and `marsh-ground`. (Fable, quick win 6.)
- [ ] Task: Cap the flame lights at four in `addFlame` in `src/scene/main.ts`. The other flames become
  glow sprites with a painted light pool on the floor. (Fable, Chibi Quest item 9.)
- [ ] Task: Set the character scale to 1.0 in the 16 map generators. The maps now scale characters
  between 0.6 and 1.7. (Fable, Chibi Quest item 6.)
- [ ] Task: Place the `well-apron` under the hamlet well in `scenes/chibi-quest.ts`. (Fable, Chibi
  Quest item 5.)
- [ ] Task: Shorten the inner fence at the hamlet arrival, and offset the arrival camera. The child
  traces the bridge-to-stall route past the well. (Astra, Chibi Quest item 1.)
- [ ] Task: Put the market vendor on the lit side of the stall in `scenes/maps/market-square.ts`. The
  vendor and the fountain stay in one view. (Astra, Chibi Quest item 7.)
- [ ] Task: Render `docs/dungeon-mockups/dungeon-check-3q.png` again. The teal slab at the lower left
  is not part of the dungeon. (Fable, quick win 12.)

## Phase 3: The low-end phone preset

- [ ] Task: Add the low-end phone preset to `src/scene/main.ts`. The preset uses a 1,024 square shadow
  map and a pixel ratio of 1. The viewer uses 4,096 and 2 now. (Astra, Chibi Quest item 3.)
- [ ] Task: Instance the repeated static scenery in `src/scene/main.ts`. The viewer clones every piece
  now. Use `src/apk3d/stage/instanced.ts`. The animated characters stay separate. (Astra, Chibi
  Quest item 2.)
- [ ] Task: Rebuild the `bush`, the `wildflowers` patch, the well ring, and the `fence` with baked
  detail. The bush holds 25,618 triangles and the wildflower patch holds 28,780. The close-shot
  meshes stay. (Fable, Chibi Quest item 1; Astra, 3D asset notes.)
- [ ] Task: Bring the `coral-reef`, `arena`, `palace`, and `watchtower` maps under the 320-piece cap.
  The counts now are 362, 351, 323, and 323. (Fable, Chibi Quest item 8.)

## Phase 4: The measure after

- [ ] Task: Measure the Quest maps again with the method of the baseline. Record the triangle count,
  the mesh draw count, the texture count, and the placement count for each map. The plan records the
  change from the baseline. (Fable, Chibi Quest item 1.)
