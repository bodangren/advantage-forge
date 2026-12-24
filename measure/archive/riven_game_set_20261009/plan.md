# Riven Lands game set

Status: done, archived 2026-12-25. World slice of the Riven Lands game set. The merge of the world assets is done. The textured builds of the 65 accepted rows are done. All 68 world rows are built and reviewed: 65 pass and 3 (`brazier`, `cauldron`, `fireplace`) are on the follow-ups card. The Phase 6 record tasks are done (2026-12-25). Final acceptance passed at `0ec41ddf` (run 17313). The track is closed. Build started 2026-12-22 by PM order. The 68 world assets do not wait for the base closeout, because they do not use the body. Start gate: the Primary Advantage cutover is complete (cutover 2026-10-14 to 16, last date 2026-10-20; `docs/pack-layout.md`). Owner decisions of 2026-10-09 are in `measure/riven-lands-roadmap.md`. Depends on `riven_base_character_20261009`. This plan owns the execution status of the world slice.

PM order (2026-12-23):

- No new Riven batch starts until the sentence panel (track `sentence_panel_20261223`) is built. Builds that already run finish.
- After the panel, one batch runs at a time. A batch is finished when its one independent review passes and its record is in. Only then does the next batch start.
- No two batches and no two phases run in parallel.
- Order after the panel:
  1. The villager face and the goblin warrior face, for the picture of 26 December.
  2. The cleric, by 10 January. Its redraw handoff is already done: see the [redrawn marks card](../../archive/redrawn_marks_release_20261223/plan.md).
  3. The world assets.
- Other equipment and characters wait.
- A review goes only to a model route that can read pictures. `opencode/iceman-free` cannot.
- Phase 3 gets one acceptance at its end, not one for each batch.

Card split (PM rule, 2026-12-24): a card has at most four open tasks, so each slice has its own card.

- This card: the 68 world assets (Phase 3) and its close (Phase 6).
- [Characters](../../tracks/riven_game_characters_20261224/plan.md): the former Phase 2.
- [Avatar pieces](../../tracks/riven_game_avatar_pieces_20261224/plan.md): the former Phase 4.
- [Sunken vault](../../tracks/riven_game_sunken_vault_20261224/plan.md): the former Phase 5.
- [World follow-ups](../../tracks/riven_game_world_followups_20261224/plan.md): three follow-up assets, 13 extra models, and 23 extra avatar rows.

The PM order above binds all five cards.

Branch heads at the merge (2026-12-24). The branches are local and not pushed.

- `riven-game-set` `6f4e0e85`: merged into `master` as one squash commit, `46d455e8`.
- Do not merge `riven-game-set` into `master` again. Older raw copies were also in the run folder; they are removed from the current tree and remain in git history.
- `riven-characters` `cf76283b`: not merged. The characters card owns it.
- Unmerged duel branches: `duel/d-15356-b` `a520a4cf` and `duel/d-15392-b` `7e68bec7`.

## Phase 1: Contract and scope [phase_base_sha: 1db35ee06b3d523078de7e36c81fef9fad12c281]

- [x] Task: Confirm that `riven_base_character_20261009` is accepted; read `packs/riven-lands/PORTING.md` and `packs/riven-lands/fit.md`. (`7d053852`)
  - Result: PM decision (2026-12-23): the base is accepted.
  - Evidence: `measure/archive/riven_base_character_20261009/plan.md` (status done, archived 2026-12-22, closeout commit `7d053852`).
  - Evidence: final acceptance passed at `8dfa3db5` (`measure/runs/riven_base_character_20261009/final-acceptance-8dfa3db.json`).
  - The closeout records that gate G5 did not pass: base 6.5 and goblin warrior 5.0, against a bar of 7.5.
  - Later art rounds: body 7.8 and stance 7.7 pass (`measure/runs/riven_game_set_20261009/review-art-round-4.json`). The leather armor fit passes at 7.6 (`review-recheck-hem-shield.json`).
  - The avatar face (7.0) and the goblin warrior (7.4) stay below the bar.
  - Read on 2026-12-23: `packs/riven-lands/PORTING.md` and `packs/riven-lands/fit.md`.
- [x] Task: Recount the game rows, the 2D actors and presets, and the ready avatar pieces from their sources; record any change in the scope table. (`3d743291`)
  - Evidence: `measure/runs/riven_game_set_20261009/game-set-draft.md` and `recount-report.md` (recount of 2026-12-22, commit `3d743291`).
  - Game rows: 89 in the spec. The 30 game manifests load 99 distinct models: 86 are in the spec, and 13 are not.
  - The spec says 28 games. The other 3 rows of the 89 are heroes for the 2D pack only.
  - 2D pack: 435 files, 32 actor names, 21 presets on 7 actors.
  - Avatar catalog: 165 ready rows. The spec slot table holds 142. The extra 23 are accessory (10) and tool (13) rows.
  - PM decision (2026-12-23): the 13 extra models and the 23 extra avatar rows join after the 68 world assets. The note is under the scope table of `spec.md`.
- [x] Task: Write `packs/riven-lands/briefs/game-set.md`: each row with its Chibi Quest source path, its kind, its palette, and its triangle budget; the kinds to port and their order. (`c70b032b`)
  - Evidence: `packs/riven-lands/briefs/game-set.md` (21 characters, 68 world assets, 13 extra models, 165 avatar rows by slot).
  - Result of Phase 1 Review A (`measure/runs/riven_game_set_20261009/review-a-p1-e9fee904.json`, run 17230, at `e9fee904`): pass, no blocking finding. The three nonblocking notes are on the follow-ups card.

## Phase 3: World assets (68 rows) [phase_base_sha: 8dfa3db503192d5444af303900f62922d23ccb38]

- [x] Task: Make the mmx mockups for the world rows. (`6f4e0e85`)
  - All world mockups exist. The `moss-tuft` mockup, made on 2026-12-24, replaces the crop.
  - Evidence: commit `6f4e0e85` on branch `riven-game-set`.
- [x] Task: Build the props, architecture, nature pieces, and the lantern in batches of 5 to 12. (`65a4b5c4`)
  - Progress on 2026-12-23: 20 of 68 world assets passed review. The `round-table` re-check passed.
  - Result of batch 9 (`measure/runs/riven_game_set_20261009/review-batch9.json`, bar 7.0): `door` 7.2, `farm-field` 7.2, `barn` 7.4, `gate` 7.5, `pillar` 7.1, and `plaster-wall` 7.3 pass. The joint re-checks of `dirt-ground`, `forest-ground`, and `fence` pass. 35 of 68 assets passed. `cottage` was not part of this result (see batch 11). The `reviews.json` rows of batch 9 are added when branch `riven-game-set` is merged.
  - Note: commit `6f8deed1` (branch `duel/d-15394-b`) is the other record of the batch 9 step. It was not merged.
  - Follow-up: 3 assets (`brazier`, `cauldron`, `fireplace`).
  - Evidence: `measure/runs/riven_game_set_20261009/review-batch6.json`; `packs/riven-lands/reviews.json` on branch `riven-game-set` for the earlier batches.
  - Result: batches 6 and 7 are reviewed (`measure/runs/riven_game_set_20261009/review-batch6.json` and `review-batch7.json`). 24 of 68 assets passed.
  - Result: `altar` is fixed (`af1afdfa`) and passed the batch 8 review.
  - Result: `hanging-cage` is built and waits for review.
  - Result: 3 assets are on follow-up.
  - Result: the branch is merged to `master` as `e0d1fcbf`. The merge holds the branch through `1e317a70` only.
  - Result of batch 8 (`measure/runs/riven_game_set_20261009/review-batch8.json`): `hanging-cage` and `altar` pass. 26 of 68 assets passed.
  - Batch 8 failures: `dirt-ground`, `forest-ground`, and `fence` failed on the joint. The fix is done and the joint re-checks passed in batch 9.
  - Result (2026-12-23): six flat tiles are built on branch `riven-game-set` (`0650440a` to `48dce976`).
  - Result of batch 10 (2026-12-23, bar 7.0): all six flat tiles pass the independent review. 41 of 68 assets passed.
  - Batch 10 scores: `grass-ground` 7.5, `river-straight` 8.0, `wood-floor` 8.0, `floor` 7.5, `walkway` 7.5, and `floor-cracked` 7.5.
  - `floor-cracked` first scored 6.5, because a corner motif repeated as a grid. Commit `ac776e3e` on branch `riven-game-set` fixes it.
  - Evidence: `measure/runs/riven_game_set_20261009/review-batch10.json` and `review-batch10-cracked.json`.
  - The `reviews.json` rows of batch 10 are added when branch `riven-game-set` is merged.
  - Follow-up (nonblocking): three tiles print a surface-check warning on the vertex-color `check` mesh only.
  - Follow-up (nonblocking): `floor-cracked` no longer has the broken corner of its reference.
  - Result of batch 11 (2026-12-23, bar 7.0): `stairs` 7.4, `wall-corner` 7.5, `wall` 7.4, `well` 7.8, and `cottage` 8.0 pass the independent review. 46 of 68 assets passed.
  - Evidence: `measure/runs/riven_game_set_20261009/review-batch11.json`; commits `dccb3dab`, `d4d282f6`, `5d6441d3`, `98e8d521`, `3dbfbd92` on branch `riven-game-set`.
  - The `reviews.json` rows of batch 11 are added when branch `riven-game-set` is merged.
  - Follow-up (nonblocking): the stone pieces and `cottage` are above the Chibi Quest triangle counts. They are within the 1.2 times limit of this track.
  - Follow-up (nonblocking): `well` side support and rope.
  - Result of batch 12 (2026-12-23 to 24, bar 7.0): `cell-bars` 7.6, `plaster-wall-door` 7.4, `plaster-wall-window` 7.5, `boulder` 7.2, `dead-tree` 7.6, `crystal-cluster` 7.4, `fern` 7.2, and `bush` 7.8 pass the independent review. 54 of 68 assets passed.
  - The three wall pieces passed review 1, `boulder` and `dead-tree` review 2, `crystal-cluster` and `fern` review 3, and `bush` review 4.
  - The fourth review of `bush` went past the three-review limit of the review task, on the orchestrator's own decision.
  - This is reported to the PM, who can reverse it: then `bush` moves to the follow-up list and the count is 53 of 68.
  - PM decision (2026-12-24): the PM keeps the pass of `bush` (7.8), so the count stays 54 of 68.
  - PM decision (2026-12-24): from now on, the three-review limit holds. After the third review, an asset goes to the follow-up list, and work moves to the next one.
  - Evidence: `measure/runs/riven_game_set_20261009/review-batch12.json`, `review-batch12-r2.json`, `review-batch12-r3.json`, and `review-batch12-r4.json`.
  - Evidence: commits `0b13ffc5` (`cell-bars`), `30196072` (`plaster-wall-door`), and `1b5915e2` (`plaster-wall-window`) on branch `riven-game-set`.
  - Evidence: last commits `b7e82afe` (`boulder`), `1480355f` (`dead-tree`), `c3afee3a` (`crystal-cluster`), `290303d5` (`fern`), and `efc10207` (`bush`) on the same branch.
  - The `reviews.json` rows of batch 12 are added when branch `riven-game-set` is merged.
  - Follow-up (nonblocking): the four review files of batch 12 list the open nonblocking items of each asset.
  - Batch 13, art review 1 (run 16297, bar 7.0): 4 of 11 pass: `mushroom`, `rock-cluster`, `mushroom-cluster`, and `lantern`.
  - Below 7.0 after review 1: `oak-tree`, `pine-tree`, `ancient-oak`, `tall-grass`, `wildflowers`, `moss-tuft`, and `tree-stump`.
  - Evidence: `measure/runs/riven_game_set_20261009/review-batch13.json`; builder commits `d910519a`, `400b2b05`, `ce641f9e`, `20a2e7d3` on branch `riven-game-set`.
  - Round 1 scores of the passed assets: `mushroom` 7.1, `rock-cluster` 7.1, `mushroom-cluster` 7.0, and `lantern` 7.8.
  - Batch 13, art review 2 (run 16344, bar 7.0): `oak-tree` 7.8, `pine-tree` 8.0, `ancient-oak` 7.7, `tall-grass` 7.9, `wildflowers` 8.2, `moss-tuft` 7.3, and `tree-stump` 7.6 pass.
  - All 11 assets of batch 13 pass. 65 of 68 assets passed. `brazier`, `cauldron`, and `fireplace` are on the follow-up list.
  - Evidence: `measure/runs/riven_game_set_20261009/review-batch13.json` and `review-batch13-r2.json`; commits `d910519a`, `400b2b05`, `ce641f9e`, `20a2e7d3`, `65a4b5c4` on branch `riven-game-set`.
  - The `reviews.json` rows of batch 13 are added when branch `riven-game-set` is merged.
  - Follow-up (nonblocking): the two review files of batch 13 list the open items of each asset.
  - Follow-up (nonblocking): the Chibi Quest `dirt-ground` and `forest-ground` tiles have the same joint step as the first Riven versions.
  - Note (nonblocking): 11 world assets differ from their Chibi Quest sources in body names. No code reads the missing names.
  - The 11 assets: `barrel`, `bottle`, `cauldron`, `chains`, `chandelier`, `counter`, `crate`, `fireplace`, `pumpkin`, `stool`, `workbench`.
- [x] Task: Independent review of each batch (bar 7.0), one batch at a time; rework rows below the bar; stop after three reviews. Phase 3 gets one acceptance at its end, not one for each batch. (`65a4b5c4`)
  - Result: 65 of 68 assets passed. `brazier`, `cauldron`, and `fireplace` are on the follow-up list.
  - Evidence: the batch review files in `measure/runs/riven_game_set_20261009/`; the last are `review-batch13.json` and `review-batch13-r2.json`.
  - Evidence: commits `d910519a`, `400b2b05`, `ce641f9e`, `20a2e7d3`, `65a4b5c4` on branch `riven-game-set`.
- [x] Task: Run `./forge all <name> --pack riven-lands` for each accepted row; record the evidence. (`51e9f369`)
  - Closed (2026-12-24): `6f5bcf30` sets the `door` hinge budget to 780; `door` has 5,814 triangles (1.198 times), so no row is over 1.2 times its budget. The fast render of `barn` still closes the browser.
  - Result (2026-12-24): 65 of 65 rows have a textured-build run that exits 0, a GLB, and sprites.
  - First run: 63 rows built with no warning. `barn` and `farm-field` failed, because one body was too large to unwrap.
  - Fix (`51e9f369`): `barn` raises the `trim` budget to 3600 triangles. `farm-field` sets the `frame` cell size to 0.01. Both then built with no warning.
  - `wildflowers` has a 1024x1024 texture atlas (base color, normal, occlusion/roughness/metal) after `e8485895` (small textured SDF mound plus mesh tufts; GLB has 3 embedded images/textures). Earlier build had vertex colors only.
  - `./forge check treasure-chest --pack riven-lands`: exit 0. It is the only row with clips, and no row is an equipment piece.
  - Full suite with the fix: 384 files passed and 4 skipped; 6081 tests passed, 15 expected fail, 29 skipped.
  - Before that fix, `door` had 5,994 triangles against a budget of 4,854 (1.23 times); the batch 9 review recorded 5,646.
  - Follow-up (nonblocking): `./forge render barn --pack riven-lands --fast` closes the browser at the render step. Six bodies keep the full-resolution mesh (2,326,066 triangles). The textured build is good.
  - Evidence: `measure/runs/riven_game_set_20261009/jr-green-builds-51e9f369.log`.
  - The accepted rows are the 65 rows with group `Riven game set` and verdict `pass` in `packs/riven-lands/reviews.json`.
  - Merge (2026-12-24): commit `46d455e8` holds branch `riven-game-set` at `6f4e0e85` as one squash.
  - The merge paints the crossbar off the two hinges in the `plaster-wall-door` reference picture. The source and the model have no crossbar.
  - Review rows of batches 9 to 13: commit `019832af`. The file holds 68 world rows: 65 `pass` and 3 `follow-up`.
- [x] Task: Run the one Phase 3 acceptance for the 68 world rows. (`4f34eed5`)
  - Result (2026-12-25): final acceptance passed at `0ec41ddf` (run 17313). Evidence: `measure/runs/riven_game_set_20261009/final-acceptance-0ec41ddf.json` and `final-acceptance-0ec41ddf.log` (commit `4f34eed5`).
  - Full suite at `019832af` (2026-12-24): 6080 passed, 1 failed, 15 expected fail, 29 skipped. Typecheck: the 53 known errors, none in a Riven file.
  - Failed: `ADV3-22e` in `tests/riven-phase3-adversarial.test.ts`. The live hidden contact count of `iron-helmet` is 28. The text in `fit.md` states 29.
  - Cause: the union fix of `sdf_union_interior_20261223` (`src/sdf/core.ts`) changes the count. The test passes at `6f4e0e85` and fails there with the new `core.ts`.
  - `ADV3-22c` pinned the text "29 points", so a change of `fit.md` alone could not pass.
  - Closed (2026-12-24): commit `b3bcb697` changed the test and `fit.md` (29 to 28 points). Commit `2f42c297` added only the run log.
  - Result: `./forge check iron-helmet --pack riven-lands` gives `result ok`. The test file gives 71 passed and 5 expected fail.
  - The Red role gate failed on one item only. Red changed `packs/riven-lands/fit.md`, a non-test file that a test pins, as the brief of the orchestrator told it to.
  - Note: Phase 3 starts at 8dfa3db5, the parent of the first world asset commit (4e53f208). The first value, 32afc63f, left the world asset code that entered `master` with e0d1fcbf out of the code review range. Review A and Review B read that range before the acceptance.
  - Result of the Phase 3 code reviews (recorded 2026-12-25): review A passes at `127b7f8f` (`review-a-127b7f8f.json`, run 17218), review B passes at `1588428a` (`review-b-1588428a.json`, run 17154), and review C passes at `3a9cf14e` (`review-c-3a9cf14e.json`, run 17210). Each has no blocking finding.
  - Result of the art recheck (`review-art-recheck-3a9cf14e.json`, run 17208): `wildflowers` 8.2 pass and `plaster-wall-door` 7.1 pass, both above the 7.0 bar. The 68 rows in `packs/riven-lands/reviews.json` match these scores and the batch records: 65 pass, 3 follow-up.
  - Result of Phase 1 Review A (`review-a-p1-e9fee904.json`, run 17230): pass at `e9fee904`, with three nonblocking notes (F1, F2, F3) on the follow-ups card.

## Phase 6: Close [phase_base_sha: 127b7f8f55fae495ce9dbdd10b17452129bcb380]

- [x] Task: Update this plan, `packs/riven-lands/reviews.json`, the scope map (pack `riven-lands`), and the Riven Lands roadmap. (`ce58422d`)
  - Note: Phase 6 starts at 127b7f8f, the last Phase 3 commit. The first value, 997520eb, counted the Phase 3 review fixes (e8485895, 3a9cf14e, 127b7f8f) as Phase 6 code.
  - Result (2026-12-25): the 68 world rows of `packs/riven-lands/reviews.json` match the batch review records and the art recheck (`wildflowers` 8.2, `plaster-wall-door` 7.1): 65 `pass`, 3 `follow-up` (`brazier`, `cauldron`, `fireplace`). No row was wrong, so the file is unchanged.
  - Result (2026-12-25): the scope map is `measure/scope-map.tsv`. It holds 956 rows, all with pack `chibi-quest`, and no row for pack `riven-lands`. The doctor requires exact coverage only for the default pack, so nothing is wrong for pack `riven-lands` and the file is unchanged.
  - Result (2026-12-25): the roadmap line and the follow-ups card lines are added. The follow-ups card holds the three Phase 1 Review A notes and the F6 test maintenance note.
- [x] Task: Run `./measure/generate.sh` and `./measure/doctor.sh`. (`ce58422d`)
  - Result (2026-12-25): `./measure/generate.sh` regenerated 4 Measure facts, and `./measure/doctor.sh` reported no structural errors at `ce58422d`.
  - Result (2026-12-25): after the mark commit `d90141c4`, `./measure/generate.sh` reports the facts current and `./measure/doctor.sh` reports no structural errors.
