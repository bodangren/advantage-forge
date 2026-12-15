# Riven Lands base character and fit contract

Status: new. Start gate: the Primary Advantage cutover is complete (cutover 2026-10-14 to 16, last date 2026-10-20; `docs/pack-layout.md`). Owner decisions of 2026-10-09 are in `measure/riven-lands-roadmap.md`. Depends on `riven_pack_layout_20261009`. This plan owns execution status.

## Phase 1: Contract

- [x] Task: Make three base mockups with mmx (front, three-quarter, side, back) at 1.6 m and 5 heads in the Riven Lands language; the owner picks one or asks for a round two. e4c42f08
  Result: Designs A (wiry scout), B (sturdy villager), and C (tall wanderer) made with mmx. Brief and prompts: `docs/riven-base-mockups.md`. Images: 9 of 16 cap (`reference-designs/riven-base-mockups-20261216/`, README with pixels, bytes, sha256). Source JPEGs, costs, contact sheets, and key: `out/riven-base-mockups/` (`contact-sheet-1.png`, `contact-sheet-2.png`, `contact-sheet-3.png`). 3 calls failed with an invalid ratio and made 0 images; no per-call quota value; auth status general interval 95% to 86%. Contact sheets ready; the orchestrator looks and sends them to the owner for the pick.
  Default pick (orchestrator, 2026-12-16): design C, four-view sheet try 1 (reference-designs/riven-base-mockups-20261216/c-sheet-try1.png), because its views are consistent, its clothes are plain, and its head is the largest of the three (closest to the 5-head brief). Next best: design B try 1. Owner: Daniel can reverse this pick or ask for a round 2 (prompt change: head about one fifth of the body height; about 8 images, inside the MiniMax Token Plan). A reversal after Task 2 re-opens Task 2.
  Proportion note: none of the three mockups is exactly 5 heads (the image model does not keep a head count); Task 2 writes the proportion table from the 1.6 m and 5-head brief of the roadmap, using the chosen mockup for style, not for measures.
- [ ] Task: Write the proportion table (head, torso, limb lengths, joint positions) from the chosen mockup into `packs/riven-lands/fit.md` before any build.
- [ ] Task: Write the test for the skeleton contract: the Riven Lands base exports the same bone, clip, and socket names as the chibi base (`tests/riven-skeleton.test.ts`).

## Phase 2: Build the base

- [ ] Task: Build `packs/riven-lands/parts/humanoid-kind.ts` and `packs/riven-lands/assets/avatar-base.ts`; iterate with `./forge render avatar-base --pack riven-lands --fast` until the silhouette matches the mockup in front, side, and back.
- [ ] Task: Retarget every shared clip; review each strip and GIF; fix sinking feet and self-intersection.
- [ ] Task: Add the color slots and muted presets; build textured once with `./forge all`; check the tint mask and the presets in the GLB.
- [ ] Task: Render the 128 px sprites in 8 directions and check `sprites/preview.png`.

## Phase 3: Fit contract and porting recipe

- [ ] Task: Complete `packs/riven-lands/fit.md`: the display scale and anchor table for chest, robes, head, boots, gloves, belts, weapons, and shields on the new measures.
- [ ] Task: Port one chest piece and one helmet from the Chibi Quest equipment as the fit proof; `./forge check <piece> --pack riven-lands` ends with `result ok`.
- [ ] Task: Write `packs/riven-lands/PORTING.md` with the recipe and the transfer table; prove it on the knight (`scripts/part-check.mjs --pack riven-lands`).

## Phase 4: Style proofs and review

- [ ] Task: Build the knight on the base and the goblin warrior from its turnaround (`reference-designs/riven-goblin-warrior-20260925/`), with their clips and presets.
- [ ] Task: Independent review of the base, the knight, and the goblin warrior (bar 7.5); rework until each reaches the bar or three reviews are done.
- [ ] Task: Dress the base in the avatar composer from a local Riven Lands avatar pack; record any composer change needed for `riven_game_skin_20261009`.

## Phase 5: Close

- [ ] Task: Record the measures, the ratings, and the evidence paths in this plan and in `packs/riven-lands/reviews.json`; update the Riven Lands roadmap.
- [ ] Task: Run `./measure/generate.sh` and `./measure/doctor.sh`.
