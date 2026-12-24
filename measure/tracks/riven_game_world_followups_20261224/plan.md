# Riven Lands game set: world follow-ups

Status: planned (`[ ]`). It starts after the world slice. Split from [riven_game_set_20261009](../riven_game_set_20261009/plan.md) on 2026-12-24. This plan owns the execution status of its slice.

The PM order of 2026-12-23 in the [game set plan](../riven_game_set_20261009/plan.md) binds this card.

At close, update this plan, `packs/riven-lands/reviews.json`, the scope map (pack `riven-lands`), and the Riven Lands roadmap. Then run `./measure/generate.sh` and `./measure/doctor.sh`.

## Phase 1: World follow-ups

- [ ] Task: Rework `brazier`, `cauldron`, and `fireplace`, with one independent review each (bar 7.0).
  - `brazier`: 7.3, on the follow-up list. Reviewer's next step: Restore the two bowl handles and the lower ring brace within the original bounds.
  - `cauldron`: 7.2, on the follow-up list. Reviewer's next step: Set the chipped hearth stones into the original square pad and restore its outer edges.
  - `fireplace`: 7.4, on the follow-up list. Reviewer's next step: Restore the shelf top at y = 1.12 m with a narrower chimney above it.
  - Evidence of the follow-up state: `packs/riven-lands/reviews.json`.
- [ ] Task: Build the 13 extra models, with one independent review per batch.
  - `avatar-base`, `bolt`, `bookcase`, `fireball`, `ghost`, `hill-slope`, `rampart`, `skeleton-mage`, `soul`, `specter`, `stained-glass-window`, `vial`, `wraith`.
  - The table with each source and budget is under "Extra models" in `packs/riven-lands/briefs/game-set.md`.
  - PM decision (2026-12-23): they join after the 68 world assets.
- [ ] Task: Build the 23 extra avatar rows (accessory 10, tool 13), with one independent review per slot batch.
  - The list is under "Avatar pieces by slot" in `packs/riven-lands/briefs/game-set.md`.
  - PM decision (2026-12-23): they join after the 68 world assets.

## Record only

The nonblocking world follow-ups stay in the Phase 3 lines of the [game set plan](../riven_game_set_20261009/plan.md).

- [ ] Review A F2 (nonblocking): `tests/riven-tunic-tags.test.ts` passes when the undershirt has no tags; add a direct assertion for expected tags.
- [ ] Phase 1 Review A F1 (nonblocking, run 17230): `packs/riven-lands/briefs/game-set.md:118` holds the changed `moss-tuft` palette (`moss-green, deep-forest, olive, stone-grey`) after commit `f1b0ccc8`; it disagrees with `recount.json` and with `recount.mjs` on `assets/moss-tuft.ts`.
- [ ] Phase 1 Review A F2 (nonblocking, run 17230): three triangle budgets in `packs/riven-lands/briefs/game-set.md` differ from the current `out/<id>/stats.json` (sarcophagus 7,614 vs 8,006, altar 4,170 vs 4,072, cleric 85,058 vs 85,104) after later source redraws.
- [ ] Phase 1 Review A F3 (nonblocking, run 17230): `measure/runs/riven_game_set_20261009/recount.mjs:279` hardcodes the spec value 28 instead of parsing it.
- [ ] Review A (127b7f8f) F6 (nonblocking, run 17218): `tests/asset-preview.test.ts:36–58` matches a full block of production source to build its negative control, so a formatting-only edit could fail it; keep the fixture behavior checks and remove the source-text dependency.
- [ ] Review C F4 (nonblocking): `scripts/character-review.mjs` reference link missing for 15 accepted world rows because assets have no `reference` field.
- [ ] Review C F5 (nonblocking): world body-name differences are 28 pairs (not 11); add explicit allowances in `packs/riven-lands/PORTING.md` and a durable check.
- [ ] Review C F6 (nonblocking): `scripts/character-review.mjs` excludes Riven game set from group buttons but still assigns the group to world rows.
- [ ] Art recheck (nonblocking): `plaster-wall-door` stone feet read as flat grey patches, not stones (recheck 7.1 at 3a9cf14e).
