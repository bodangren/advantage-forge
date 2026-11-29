# Quest phone light and performance: the quick wins, the low-end preset, and the measure

Status: in progress. The card is a record of the PM order of 2026-11-29. Phase 1 starts.

Gates: light; every role model from ra-quota pick; renders and builds inside heavy-run.sh
Rules: no Thai text in scenes without Daniel's check; no student faces; no royal images

The [specification](./spec.md) owns the goal, the scope, and the acceptance list. This plan owns the
execution status.

## Phase 1: The baseline

- [x] Task: Measure the baseline of the Quest maps. Record the triangle count, the mesh draw count,
  the texture count, and the placement count for each map. The median map now holds 1.19 million
  triangles, 593 mesh draws, and 75 textures. (Fable, Chibi Quest item 1.)
  *Commit: `33fa2cb4` (method).*
  *Measure: `out/quest-perf-review/baseline/map-cost.json`; method `scripts/measure-map-cost.ts`.*
  *Check: 95 maps; median 213 placements, 1,189,984 triangles, 593 draws, 75 textures, 0 missing assets.*
  *Standalone: hamlet 663 placements, 2,871,486 triangles, 1,193 draws, 72 textures; village 455, 2,841,770, 1,150, 147.*

## Phase 2: Quick wins

- [x] Task: Raise the sky light to about 1.2 and lower the sun to about 2.0 in `src/scene/main.ts` and
  `src/song/main.ts`. Soften the shadow edge, and add a warm ground bounce colour. (Fable, Chibi Quest
  item 2.)
  *Commit: `0180b4ef`.*
  *Before: `out/quest-perf-review/before/market.png`, `before/meadow.png`.*
  *After: `out/quest-perf-review/after/market.png`, `after/meadow.png`.*
  *Check: outdoor hemisphere 1.2 with a warm `0xb49a72` ground, sun 2.0, shadow radius 2 in both light files. The song `interior` preset is unchanged.*
- [x] Task: Move the day rooms to the bright light group in `src/scene/main.ts`. The group holds
  school, bakery, general-store, library, inn, bank, guild-hall, theater, courthouse, bathhouse,
  archive, and warehouse. The sanctum, the wizard tower, and the portal chamber keep the dark
  backdrop. (Fable, Chibi Quest item 3.)
  *Commit: `0180b4ef`.*
  *Before: `out/quest-perf-review/before/school.png`.*
  *After: `out/quest-perf-review/after/school.png`.*
  *Check: 12 day rooms use the pale backdrop; `arcane-sanctum`, `wizard-tower` and `portal-chamber` stay in the dark interior group.*
- [x] Task: Add the newer ground tiles to the `FLAT` set in `src/scene/main.ts`. The set gains
  `stone-floor`, `wood-floor`, `marble-floor`, `cobble-floor`, `stone-ground`, `desert-ground`,
  `meadow-ground`, `snow-ground`, and `marsh-ground`. (Fable, quick win 6.)
  *Commit: `0180b4ef`.*
  *Render: `out/quest-perf-review/after/market.png` (cobble floor no longer casts).*
  *Check: nine names added to `FLAT`; they receive shadows but do not cast them.*
- [x] Task: Cap the flame lights at four in `addFlame` in `src/scene/main.ts`. The other flames become
  glow sprites with a painted light pool on the floor. (Fable, Chibi Quest item 9.)
  *Commit: `50c5e50b`.*
  *Before: `out/quest-perf-review/before/catacombs.png`.*
  *After: `out/quest-perf-review/after/flames/catacombs.png`, `after/flames/crypt.png`, `after/flames/report.json`.*
  *Check: catacombs 4 point lights and 62 glow sprites; crypt 4 point lights and 28 sprites. Three focused tests passed (`tests/flame-lights.test.ts`).*
- [x] Task: Set the character scale to 1.0 in the 16 map generators. The maps now scale characters
  between 0.6 and 1.7. (Fable, Chibi Quest item 6.)
  *Commit: `2eed8da4`.*
  *Before: `out/quest-perf-review/before/meadow.png`; original `docs/map-mockups/watchtower-3q.png`.*
  *After: `out/quest-perf-review/after/scale/meadow.png`, `after/scale/watchtower.png`.*
  *Check: a rigged-asset scan of all 102 places lists no scaled rigged piece in the 16 generators; the meadow note names 1.0 for characters.*
- [x] Task: Place the `well-apron` under the hamlet well in `scenes/chibi-quest.ts`. (Fable, Chibi
  Quest item 5.)
  *Commit: `6be515b6`.*
  *Before: `out/quest-perf-review/before/hamlet.png`.*
  *After: `out/quest-perf-review/after/arrival/arrival.png`.*
  *Check: the apron reads as a pale round pad under the well; hamlet status 647 pieces, no new missing asset.*
- [x] Task: Shorten the inner fence at the hamlet arrival, and offset the arrival camera. The child
  traces the bridge-to-stall route past the well. (Astra, Chibi Quest item 1.)
  *Commit: `6be515b6`.*
  *Before: `out/quest-perf-review/before/hamlet.png`.*
  *After: `out/quest-perf-review/after/arrival/arrival.png`.*
  *Check: two inner fence pieces removed; the hamlet default camera uses azimuth 22 and target (-1.2, 0.2, 3).*
- [x] Task: Put the market vendor on the lit side of the stall in `scenes/maps/market-square.ts`. The
  vendor and the fountain stay in one view. (Astra, Chibi Quest item 7.)
  *Commit: `ff1dd213`.*
  *Before: `out/quest-perf-review/before/market.png`.*
  *After: `out/quest-perf-review/after/market/market.png`.*
  *Check: the active stall's shopkeeper moves from (-5.5, -2.2) to (-4.1, -3.4), yaw 270, beside the lit aisle edge with the fountain in frame.*
- [x] Task: Render `docs/dungeon-mockups/dungeon-check-3q.png` again. The teal slab at the lower left
  is not part of the dungeon. (Fable, quick win 12.)
  *Commit: `431bd532`.*
  *Before: `out/quest-perf-review/before/dungeon.png`.*
  *After: `docs/dungeon-mockups/dungeon-check-3q.png`, `out/quest-perf-review/after/dungeon/dungeon.png`.*
  *Check: the outside adventurer at (-13.4, 0, 9.6) moves into the west cell at (-9, 0.09, 5); no figure stands beyond the walls.*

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
