# Quest phone light and performance: the quick wins, the low-end preset, and the measure

Status: done. The card is a record of the PM order of 2026-11-29. All four phases merged at `bb541e45`. The card moves to the archive.

Merged commits: `cc65d620` card start on master, `33fa2cb4` measure method, `0180b4ef` light and day rooms, `50c5e50b` flame cap, `2eed8da4` character scale, `6be515b6` well apron and arrival, `ff1dd213` market vendor, `431bd532` dungeon re-render, `ab6c0731` Phase 2 evidence, `0d14223e` low preset and instancing, `c2a56cf8` and `7d06bd21` lite assets, `0efeeb8e` piece cap, `f6cce184` Phase 3 and Phase 4 evidence.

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

- [x] Task: Add the low-end phone preset to `src/scene/main.ts`. The preset uses a 1,024 square shadow
  map and a pixel ratio of 1. The viewer uses 4,096 and 2 now. (Astra, Chibi Quest item 3.)
  *Commit: `0d14223e`.*
  *Render: `out/quest-perf-review/after/final/market-low.png`; counters `after/final/report.json`.*
  *Check: `?phone=low` gives shadowMap 1024 and pixelRatio 1 in the browser; the default stays 4096. Two focused tests passed (`tests/phone-preset.test.ts`).*
- [x] Task: Instance the repeated static scenery in `src/scene/main.ts`. The viewer clones every piece
  now. Use `src/apk3d/stage/instanced.ts`. The animated characters stay separate. (Astra, Chibi
  Quest item 2.)
  *Commit: `0d14223e`.*
  *Renders: `out/quest-perf-review/after/final/market-low.png`, `hamlet-low.png`; clones `market-clone.png`, `hamlet-clone.png`.*
  *Check: market 976 to 355 runtime calls, hamlet 1820 to 320; 208 and 635 static pieces instanced; skinned figures, stepping stones and `?instanced=0` stay separate. The four pictures match by eye.*
- [x] Task: Rebuild the `bush`, the `wildflowers` patch, the well ring, and the `fence` with baked
  detail. The bush holds 25,618 triangles and the wildflower patch holds 28,780. The close-shot
  meshes stay. (Fable, Chibi Quest item 1; Astra, 3D asset notes.)
  *Commits: `c2a56cf8` (four sources and 90 map/generator swaps), `7d06bd21` (three remaining generators).*
  *Renders: `out/bush-lite/render.png`, `out/wildflowers-lite/render.png`, `out/fence-lite/render.png`, `out/well-lite/render.png`; in-scene `out/quest-perf-review/after/lite/meadow.png`, `after/lite/hamlet.png`.*
  *Check: bush 25,618 to 3,746 triangles; wildflowers 28,780 to 2,442; well 19,366 to 3,682 (ring rebuilt with baked joints); fence 5,072 to 1,200. Each uses a 512 px baked atlas. The close-shot sources stay in `assets/`. 25 focused tests passed.*
- [x] Task: Bring the `coral-reef`, `arena`, `palace`, and `watchtower` maps under the 320-piece cap.
  The counts now are 362, 351, 323, and 323. (Fable, Chibi Quest item 8.)
  *Commit: `0efeeb8e`.*
  *Renders: `out/quest-perf-review/after/cap/coral-reef.png`, `arena.png`, `palace.png`, `watchtower.png`.*
  *Check: 282, 320, 320, and 320 placements. The trim removes edge clutter, crowd dots and three small props; focal objects stay.*

## Phase 4: The measure after

- [x] Task: Measure the Quest maps again with the method of the baseline. Record the triangle count,
  the mesh draw count, the texture count, and the placement count for each map. The plan records the
  change from the baseline. (Fable, Chibi Quest item 1.)
  *Measure: `out/quest-perf-review/after/map-cost.json`; method `scripts/measure-map-cost.ts` (`33fa2cb4`).*
  *Check: median 1,189,984 to 1,062,180 triangles (-10.7 %); draws 593, textures 75 and placements 213 unchanged in the static method. Hamlet 2,871,486 to 1,801,088 triangles; village 2,841,770 to 2,100,430; forest 1,012,114 to 801,868. Runtime calls fall from 976 to 355 on market-square and 1820 to 320 on hamlet with instancing and the low preset.*
  *Sprouts: `LIGHT.interior` in `src/song/main.ts` is byte-for-byte the value of merge `7087a6b1`, and `scenes/maps/classroom.ts` uses none of the four replaced assets, so the Sprouts classroom result is unchanged. Outdoor Sprouts songs (meadow, grassland, lake-shore) do change with the new outdoor preset and lite nature pieces.*

## Gates

- `vitest run --changed HEAD~1`: exit 0. Three focused runs: flame lights 3 passed, phone preset 2 passed, and the lite asset swap 25 passed across 3 files.
- `pnpm test` (heavy-run, 22:00): exit 1; 13 files and 31 tests fail, 244 files and 3,688 tests pass, 30 skipped. The failures are in the Kim cast sheets, cast proportions, render options, the Workbooks picture list and a missing storytime cover brief. No changed file of this card appears in a failing test.
- `pnpm typecheck` (heavy-run): exit 2; 53 errors in pre-existing asset and test files, none in `src/scene/`, the four `*-lite` assets, the changed scene maps, or the two new test files. The baseline debt stays open.
- Renders and builds ran only through `heavy-run.sh`. The dev server ran on port 5317 inside this worktree and is stopped before the merge. No paid generation, no Thai text, no student face and no royal image was added.
