# Riven Lands game set

Status: planned; no task is in work. Next action: the world-asset merge, after `sdf_union_interior_20261223`. Build started 2026-12-22 by PM order. The 68 world assets do not wait for the base closeout, because they do not use the body. Builders work in the worktree `../advantage-forge-riven-set` (branch `riven-game-set`). The branch merges after the base closes. Start gate: the Primary Advantage cutover is complete (cutover 2026-10-14 to 16, last date 2026-10-20; `docs/pack-layout.md`). Owner decisions of 2026-10-09 are in `measure/riven-lands-roadmap.md`. Depends on `riven_base_character_20261009`. This plan owns execution status.

PM order (2026-12-23):

- No new Riven batch starts until the sentence panel (track `sentence_panel_20261223`) is built. Builds that already run finish.
- After the panel, one batch runs at a time. A batch is finished when its one independent review passes and its record is in. Only then does the next batch start.
- No two batches and no two phases run in parallel.
- Order after the panel:
  1. The villager face and the goblin warrior face, for the picture of 26 December.
  2. The cleric, by 10 January. Its redraw handoff is already done: see the [redrawn marks card](../redrawn_marks_release_20261223/plan.md).
  3. The world assets.
- Other equipment and characters wait.
- A review goes only to a model route that can read pictures. `opencode/iceman-free` cannot.
- Phase 3 gets one acceptance at its end, not one for each batch.

## Phase 1: Contract and scope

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

## Phase 2: Characters (21 rows)

- [x] Task: Art round on the base figure and the goblin warrior against the reference pictures, before any character or avatar piece (PM, 2026-12-22). (`a9a3f604`)
  - Carried from the closeout of `riven_base_character_20261009`: rows (a), (b), and (g) of its [follow-up list](../../archive/riven_base_character_20261009/plan.md). Base 6.5 and goblin warrior 5.0 are below the bar of 7.5. The independent judge is not from the claude family and not from a builder family.
  - Result: the art round did not pass. It had three independent reviews, and both figures are below the bar of 7.5. The `spec.md` stop rule ends the reviews.
  - Avatar base scores for rounds 1, 2, and 3: 6.0, 7.0, 7.2.
  - Goblin warrior scores for rounds 1, 2, and 3: 6.5, 7.0, 7.3.
  - Round 3 commits on branch `riven-game-set`: `9304d1ae` and `8e3d1dbb`.
  - Evidence: `measure/runs/riven_game_set_20261009/review-art-round-{1,2,3}.json`.
  - PM decision (2026-12-23): round 4 is allowed. Round 4 is the last round for the body. No round 5 occurs without the PM.
  - PM decision (2026-12-23), order of work:
    1. Body proportions: a shorter neck, a wider and larger head, relaxed shoulders and arms.
    2. Freeze the neck, the head size, and the shoulders. Then fit the leather shoulder caps and the helmet.
    3. Face.
    4. Goblin brows, lower face, and ear openings.
  - PM decision (2026-12-23), gate: one independent review occurs at the end.
    - Equipment production starts when the body, the stance, and the fit of the caps and the helmet pass. This also applies if a face is under 7.5.
    - If the body does not pass, stop. Send the PM the picture with the best proposal.
  - PM decision (2026-12-23), student view: add one picture of the avatar at 128 px and one at its size in the game.
  - Result of the round 4 review (`measure/runs/riven_game_set_20261009/review-art-round-4.json`, bar 7.5):
    - Pass: body 7.8 and stance 7.7.
    - Fail: caps and helmet fit 7.1. Only the leather caps fail.
    - Fail: avatar face 7.0 and goblin warrior 7.4.
    - Round 4 commits: `3878ae40`, `fb50db2c`, `10e71903`, `09bd16b4`, `f05aecf6` (branch `riven-art-r4`).
  - PM decision (2026-12-23), after review 4:
    - The body, the stance, and the fit points are frozen.
    - "No round 5" meant the body.
    - The leather armor correction is right.
    - It passes when the caps sit on the shoulder as one part with the chest piece.
    - It also needs a lower edge that covers the trousers and a short sleeve that shows below the cap.
    - The face and the goblin warrior go on the follow-up list.
  - Hold: the body armor and cape tasks wait until the caps pass the fit check. Pieces that do not touch the shoulders start now. The hold covers no world asset.
  - Follow-up (open findings after review 4):
    - F2, avatar face (7.0): the eyes look glossy and the mouth looks pinched.
    - F5, goblin face (7.4): the heavy brows and the soft mouth do not make the scowl of the reference.
    - F6, goblin gear: narrow, regular skirt strips differ from the broad torn panels of the reference.
    - F9, avatar arms: the bare arms look thin and the elbow contours have sharp bulges. A body edit needs PM approval.
    - F3, avatar hair (from review 3): the ridged cap, round bun, and long braid differ from Design C.
    - F4, goblin profile (from review 3): the chest leans more than in the reference.
    - Knight: review 4 had no round 4 knight render. It does not prove knight parity for round 4.
    - Armor pieces are rigid. The sleeves do not follow the arms.
      In the run clip, the belly and the thighs pass through the leather armor.
      Bendable pieces are necessary before a game shows a Riven avatar that walks or runs. No game shows one today.
  - Evidence: the fit gate passes. The leather armor scored 7.6 against a bar of 7.5 (`measure/runs/riven_game_set_20261009/review-recheck-hem-shield.json`).
  - Evidence: the caps and the sleeves passed (`measure/runs/riven_game_set_20261009/review-leather-17f667e5.json`).
  - Evidence: the body (7.8) and the stance (7.7) passed in review 4.
  - Evidence: commits `17f667e5` and `a9a3f604` (branch `riven-art-r4`).
  - The avatar face (7.0) and the goblin warrior (7.4) stay on the follow-up list.
- [ ] Task: Make the mmx mockups for the character rows.
- [ ] Task: Port the kind factories of the five game monsters to `packs/riven-lands/assets/parts/`; prove each with one monster.
- [ ] Task: Build the heroes, enemies, NPCs, and monsters (the knight and the goblin warrior come from the base track), with their clips and presets.
  - PM decision (2026-12-23): the 21 characters start on the same gate as equipment. The gate is a pass for the body, the stance, and the fit.
  - PM decision (2026-12-23): one human and one creature start first. They are the villager and the goblin warrior face.
  - PM decision (2026-12-23): send the PM the picture next to the reference.
  - PM decision (2026-12-23): the other characters start only when the faces of these two reach the bar.
  - Result (2026-12-23): the villager face is 7.0, below the bar of 7.5. The goblin warrior face is 7.5, a borderline value. These are builder ratings only.
  - Evidence: commits `03da1dfd` and `d6791d37` on branch `riven-characters`.
  - Result (2026-12-23): the independent face review passes. The villager scored 7.6 and the goblin warrior 8.1, against a bar of 7.5.
  - Evidence: `measure/runs/riven_game_set_20261009/review-faces-r3.json`.
  - Evidence: commits `e72bf5cb` and `cf76283b` on branch `riven-characters` (not merged).
  - Evidence: picture `measure/runs/riven_game_set_20261009/characters-first-two-r3.png` (local).
  - Suggested nonblocking fixes, villager: brows, lip colour, braids.
  - Suggested nonblocking fixes, goblin warrior: nose hook, brow furrows, inner ear.
  - The other characters wait by PM order: equipment and characters come after the world assets.
- [ ] Task: Independent review of the characters (bar 7.5); rework rows below the bar; stop after three reviews.
- [ ] Task: Run `./forge all <name> --pack riven-lands` and `./forge check <name> --pack riven-lands` for each accepted row; record the evidence.

## Phase 3: World assets (68 rows)

Note: the merge of branch `riven-game-set` into `master` waits until `sdf_union_interior_20261223` is archived.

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
- [ ] Task: Run `./forge all <name> --pack riven-lands` for each accepted row; record the evidence.

## Phase 4: Avatar pieces (142 pieces)

- [ ] Task: Port the pieces by slot in the order of the avatar catalog (head 25, mainhand 72, offhand 26, chest 5, hair 4, hands 3, back 3, feet 2, waist 1, shoulders 1); each fits the Riven Lands base.
  - PM decision (2026-12-23): pieces that do not touch the shoulders start now (weapons, shields, helmets, belts, boots, items).
  - PM decision (2026-12-23): body armor and capes start when the caps pass the fit check.
  - Result: the first six pieces are built on branch `riven-game-set`:
    - `short-sword` `67cb515d`
    - `round-shield` `cac836fa` and `4e7b3ad9`
    - `leather-cap` `0fc4d959`
    - `belt` `f6b7fced`
    - `boots` `34a7f861`
    - `lantern-handheld` `703895dd`
  - Result: all six pieces passed the image review (`measure/runs/riven_game_set_20261009/review-pieces1.json` and `review-recheck-hem-shield.json`).
  - Body armor and capes may start. They started on 2026-12-23.
  - Result (2026-12-23): the head pieces are built on branch `riven-game-set` (`d37629e7`). The image review is open.
  - Result (2026-12-23): the body armor and cape pieces are built on branch `riven-game-set` (`293b689d` to `f25f7faa`). The image review is open.
  - Follow-up: `shoulder-armor` must pass `forge check`. A tag in the frozen base tunic stops it now.
  - Record before deletion: the last commits of the unmerged duel branches are `duel/d-15356-b` `a520a4cf` and `duel/d-15392-b` `7e68bec7`.
  - Before the first shield or weapon port: close TD-83 ADV3-F1 (row (d) of [the base follow-ups](../riven_base_followup_20261222/plan.md)).
- [ ] Task: Run `./forge check <piece> --pack riven-lands` on every piece; fix show-through, gaps, floor, and clip clearance.
- [ ] Task: Independent review per slot batch (bar 7.0); rework pieces below the bar.
- [ ] Task: Fill `packs/riven-lands/avatar-catalog.tsv` for the ported pieces.

## Phase 5: The sunken vault

- [ ] Task: Make an mmx mockup of the sunken vault in the Riven Lands language.
- [ ] Task: Assemble `packs/riven-lands/scenes/sunken-vault.ts` with `vault-places.ts` unchanged; render overhead and three-quarter views.
- [ ] Task: Independent review of the scene (bar 7.5); rework until it reaches the bar or three reviews are done.

## Phase 6: Close

- [ ] Task: Update this plan, `packs/riven-lands/reviews.json`, the scope map (pack `riven-lands`), and the Riven Lands roadmap.
- [ ] Task: Run `./measure/generate.sh` and `./measure/doctor.sh`.
