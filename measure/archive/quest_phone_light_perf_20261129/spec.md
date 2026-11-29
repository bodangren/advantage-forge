# Quest phone light and performance: the quick wins, the low-end preset, and the measure

## Goal

The Chibi Quest maps get a lighter phone scene. The work covers the light, the day rooms, and the
cost of repeated scenery. The card also measures the maps before and after with the same method.

The card is a light lane record. It holds the scope and the acceptance list. The plan holds the
execution status.

## Sources

- `~/Desktop/handoff/forge-scene-review-2026-11-29/fable-review.md`, Chibi Quest items 1 to 10, the
  top 5 additions, and the quick wins.
- `~/Desktop/handoff/forge-scene-review-2026-11-29/astra-review.md`, Chibi Quest items 1 to 10 and the
  quick wins.
- `src/scene/main.ts` and `src/song/main.ts` hold the light values and the viewer.
- `docs/hamlet-assembly-notes.md` holds the hamlet notes.

## Scope

- The baseline. The median map holds 1.19 million triangles, 593 mesh draws, and 75 textures. The
  hamlet holds 663 placements and 2.87 million triangles. The baseline records the triangle count,
  the draw count, the texture count, and the placement count per map.
- The outdoor light. The sky light rises to about 1.2, and the sun falls to about 2.0, in
  `src/scene/main.ts` and `src/song/main.ts`. The shadow edge softens. A warm ground bounce colour
  joins the light.
- The day rooms. The school, bakery, general-store, library, inn, bank, guild-hall, theater,
  courthouse, bathhouse, archive, and warehouse join the bright light group. The sanctum, the wizard
  tower, and the portal chamber keep the dark backdrop.
- The flat ground. The newer ground tiles join the `FLAT` set: `stone-floor`, `wood-floor`,
  `marble-floor`, `cobble-floor`, `stone-ground`, `desert-ground`, `meadow-ground`, `snow-ground`,
  and `marsh-ground`.
- The flame lights. `addFlame` keeps four live lights at most, the nearest to the hero. The other
  flames become glow sprites with a painted light pool on the floor.
- The character scale. The 16 map generators set the character scale to 1.0. The size comes from the
  camera, not from the map.
- The hamlet arrival. The `well-apron` sits under the hamlet well. The inner fence at the arrival
  grows shorter, and the arrival camera moves aside. The child traces the bridge-to-stall route past
  the well.
- The market stall. The vendor stands on the lit side of the stall. The vendor and the fountain sit
  in one view.
- The dungeon check render. `docs/dungeon-mockups/dungeon-check-3q.png` renders again. The teal slab
  at the lower left is not part of the dungeon.
- The low-end phone preset. The preset uses a 1,024 square shadow map and a pixel ratio of 1.
- The instancing. The repeated static scenery instances by geometry and material. The viewer clones
  every piece today. The animated characters stay separate.
- The heavy pieces. The `bush`, the `wildflowers` patch, the well ring, and the `fence` rebuild with
  baked detail. The close-shot meshes stay.
- The piece cap. The `coral-reef`, `arena`, `palace`, and `watchtower` maps come under the 320-piece
  cap. The counts now are 362, 351, 323, and 323.
- The measure after. The maps measure again with the method of the baseline. The plan records the
  change.

The review recommends a cap of 150,000 triangles for the standard edition and 60,000 for the lite
edition. The PM sets no cap in this card. The measure records the numbers.

## Out of scope

- The new Quest places. They belong to `scene_additions_20261129`.
- The game stages. The 16 games that list one dark stage keep their stages.
- The Sprouts classroom. It belongs to `sprouts_classroom_thai_20261129`.
- Any new paid image call.
- The monorepo and the APK packages.

## Acceptance

- The baseline records the triangle count, the draw count, the texture count, and the placement count
  per map.
- The sky light reads about 1.2, and the sun reads about 2.0, in both light files.
- The day rooms use the bright light group, and the three dark rooms keep the dark backdrop.
- The nine newer ground tiles sit in the `FLAT` set.
- `addFlame` keeps four live lights at most.
- The 16 map generators set the character scale to 1.0.
- The `well-apron` sits under the hamlet well.
- The inner fence at the hamlet arrival is shorter than it is now.
- The market vendor stands on the lit side of the stall.
- `docs/dungeon-mockups/dungeon-check-3q.png` holds no teal slab.
- The low-end preset uses a 1,024 square shadow map and a pixel ratio of 1.
- The repeated static scenery instances by geometry and material.
- The `bush`, the `wildflowers` patch, the well ring, and the `fence` hold baked detail.
- The `coral-reef`, `arena`, `palace`, and `watchtower` maps hold 320 pieces or fewer.
- The measure after uses the method of the baseline, and the plan records the change.
