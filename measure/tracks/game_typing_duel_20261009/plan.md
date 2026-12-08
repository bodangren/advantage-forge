# Typing Duel: a typing game for saved words and sentences

Status: in_progress. The plan records execution state.
The spec records design detail and owns every constant.
This plan was revised on 2026-12-06 after the failed spec review of 2026-12-06.
Review record: `measure/runs/game_typing_duel_20261009/spec-review-71dc9ff6.json`.

## Phase 1: Design, look pick, and notes

- [x] Task: Write `docs/game-typing-duel.md` from spec.md: the loop, the fallback cue, keyboard and touch input, the cosmetic combo, enemy steps and courage, the evidence and the worked example, the phone layout, `needs { vocabulary: 4 }`, and the three look options. The commits are a6f5a4c7 and a52a9c7f. Latest commit be006ea
  - Commit a6f5a4c796974ba693fdd6a17d4d316a62504112.
  - C1 heading check: the nine required headings match, and the heading count of the current document stands in the Green log `measure/runs/game_typing_duel_20261009/jr-green-p1-be006eab.log`.
  - C2 cited-path scan: exit 0, no missing path.
  - F18: the doc cites `playerBody` in `src/apk3d/stage/avatar.ts` and `roleHero` in `src/apk3d/avatar/launch.ts`; the spec Reuse row holds the same split.
  - F19: the doc states the ground surface rule, that the view reads the ground surface y at load from the bounding box of the placed ground object, so a look change changes no constant. The measured values 0.0022 m, 0.0658 m, and 0.0858 m are informative only. The spec Scene section holds the same rule.
  - F20: the intermediate Green tasks of Phase 2 and Phase 3 read "run the tests of the implemented files green".
  - F21: the spec Files exception clause names `measure/game-roadmap.md` and the plan file of this track.
  - F22: the spec I-12 row and the TD-I06 row allow fewer distractors when the alphabet outside the word letter set holds fewer than 3 letters.
  - C6: `./measure/doctor.sh --structural-only` exits 0 with no structural error, and `node measure/tools/generate.mjs --check` exits 0 with current facts. The Green log `measure/runs/game_typing_duel_20261009/jr-green-p1-63c8f640.log` holds the run and its exit codes.
  - Review round of 2026-12-07: review-a F1, F2, F3, and F5 and review-c F1, F2, and F3 are fixed in `docs/game-typing-duel.md` and in the spec. review-a F4 is fixed in the task 2 line of this plan, and review-a F6 is fixed by the C6 line above.
  - Fix commit a52a9c7f185e532d2708149f0dc28256f6b271dc holds the nine finding fixes in the design, the spec, and this plan.
  - The Green log `measure/runs/game_typing_duel_20261009/jr-green-p1-a52a9c7f.log` holds the check results of this round.
  - Review round 2 of 2026-12-07 at the commit c44563d2: review-a F7, F8, and F9 and review-c F4 and F5 are fixed. The transition table of section 3 of the design and of the spec now holds a row for every input of every input state, with the next state, the effect on the attempts and on the enemy step, and the effect on the tiles. The doc and the spec hold the same table.
  - review-a F7 and review-c F4: the tile rows hold the right tile paths of the keyboard letter, the wrong distractor tile, the wrong in-set tile, and the used or unknown tile. The TD-I08 row and the TD-B02 row cover them.
  - review-a F8: the C1 line above cites the Green log instead of a fixed heading count.
  - review-a F9: the spec I-12 row names the three `p` letters of `puppy`.
  - review-c F5: the design and the spec give the classification order, the repeated start rejection, and the mode from the sim options.
  - Fix commit be006eab658e611142bbdfcb95f573d5ec4d4b2e holds the five finding fixes in the design, the spec, and this plan.
  - Plan evidence commit 0e9bce214a1074d48d90daf6c80b36769987da2b holds the task line SHA, the C1 line, the C6 line, the round 2 record, and the generated status fact.
  - Run-record commit 55f3e489e64a62bb8b5f080e9be5305000976269 holds the four review artifacts of 2026-12-07 and the Green log `measure/runs/game_typing_duel_20261009/jr-green-p1-be006eab.log`.
  - Plan SHA commit 5df341647e33dad67a97f64c0d099dc9e32ac00a gives every task line of Phase 1 a 7-character SHA at its end.
  - Every task line of Phase 1 ends with a 7-character commit SHA, so the plan parse of the measure-guard reads a commit on each line.
  - C6 of this round: `./measure/doctor.sh --structural-only` exits 0 with no structural error, and `node measure/tools/generate.mjs --check` exits 0 with current facts. The Green log `measure/runs/game_typing_duel_20261009/jr-green-p1-be006eab.log` holds the run and its exit codes.
- [x] Task: Make the three look mockups with the free Forge pipeline from existing assets only (Option A meadow, Option B forest, Option C vault as in the spec Scene table); write them under `out/typing-duel-looks/`; record the orchestrator pick and its date in `docs/game-typing-duel.md` and in this plan; the default is Option A if no pick lands before Phase 3; the PM can reverse the pick before the end of Phase 3. The commits are a6f5a4c7, 7e69d988, and a52a9c7f. Latest commit a52a9c7
  - Pick: Option B forest (orchestrator 2026-12-07); the PM can reverse before the end of Phase 3.
  - Commit a6f5a4c796974ba693fdd6a17d4d316a62504112 for the pick line in `docs/game-typing-duel.md`.
  - `out/typing-duel-looks/option-a-meadow.png`, 415862 bytes, sha256 4012824bf35a9dd07371aefc0c47e4168dff4f6a150a1aa45b17c5b8998c1e96.
  - `out/typing-duel-looks/option-b-forest.png`, 362611 bytes, sha256 ecf49e796d7ac7f4173e91c92e312f3617459f042a38fca0ddfe870cfea73855.
  - `out/typing-duel-looks/option-c-vault.png`, 357863 bytes, sha256 d6aae8f6c01d77163b66b9ab627d27e7010734d9e3fb2a79f073d620a37ec9a9.
  - Render command: `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'DISPLAY=:0 XAUTHORITY=/run/user/1001/.mutter-Xwaylandauth.2YV1Z3 node /tmp/opencode/typing-duel-look/shot.mjs <a|b|c>'`, exit 0 for each option, no lock wait.
  - C3: exit 0, three digest lines, no missing or empty file.
  - Note for Phase 3, a visual observation from the mockup and not a spec requirement: the flat brown ground of Option B needs a textured forest floor surface from the existing assets.
- [x] Task: Fix the family count in `docs/apk-2d3d-program.md`: the Phase D sentence says five families and the table lists six; write six existing families and Typing Duel as the seventh family (as `measure/game-roadmap.md` already calls it). Commit a6f5a4c
  - Commit a6f5a4c796974ba693fdd6a17d4d316a62504112.
  - C4: `grep -in 'five families' docs/apk-2d3d-program.md` prints no line, exit 1; `grep -in 'typing duel' docs/apk-2d3d-program.md` prints line 159, exit 0.
  - The Phase D table holds a row 7 for the new family.
- [x] Task: Add one request note in `docs/apk-port.md` for the PM: the follow-up memory field track after the monorepo adds `memory`, the monorepo port with `port-game.mjs` after the freeze, and the `qc/run.mjs` ALL-list entry for `typing-duel`; this track creates no monorepo task and no contract change. Commit a6f5a4c
  - Commit a6f5a4c796974ba693fdd6a17d4d316a62504112.
  - C5: `grep -n 'typing-duel' docs/apk-port.md` prints lines 352, 354, and 356, exit 0.
  - The note names the memory follow-up, the `port-game.mjs` port after the freeze, and the `qc/run.mjs` ALL-list entry.

## Phase 2: Core, Red then Green

- [x] Task (Red): Write `tests/games/typing-duel/helpers.ts` with the FIXTURE of spec.md, and write the failing tests TD-R01 to TD-R12 in `rules.test.ts`, TD-I01 to TD-I12 in `input.test.ts`, TD-P01 to TD-P03 in `replay.test.ts`, and TD-B01 to TD-B03 in `bot.test.ts`; the TD-I06 row also covers the F22 edge: a term with 24 or more distinct letters gives fewer than 3 distractors; run the targeted suite and record the red result in this plan. Commit 33907e21
  - Evidence: `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/games/typing-duel'`, exit=1. `Test Files  4 failed (4)`. `Tests  30 failed (30)`. failing_row_ids=30. module_missing_lines=60. table_data_rows=33.
  - Evidence: the 30 failing ids are TD-B01, TD-B02, TD-B03, TD-I01 to TD-I12, TD-P01 to TD-P03, and TD-R01 to TD-R12. Each row fails at the guarded import. No file fails at collection.
  - Evidence: SHA-256 helpers.ts c523f527567d33c8e2c3af4bd3429f4e4d7d2fa99eeff7ac36b7204db5969950. rules.test.ts 0900989c1dd93fb97531b3309233f614ddf770b43ac3c860fd43d1f521d32bcd.
  - Evidence: SHA-256 input.test.ts 09c4cf2154055def1f08688485935974ecc1bb76c6ab8c5405648c5c92a47e89. replay.test.ts cbca082ae700e44f8bad548b5a846aafc5d7748ffeb1c5a893de10bf62f405e5. bot.test.ts 4bed5655932d39e17e6f613052ce0cebf8350ba04da5da7588716b0d14138cd2.
  - Evidence: TYPECHECK_COMMAND `node node_modules/typescript/bin/tsc --noEmit --pretty false` through heavy-run, exit=2 at the baseline. owned_ts_errors=0. total_ts_errors=53.
  - Evidence: `./measure/generate.sh` exit=0. `./measure/doctor.sh --structural-only` exit=0. `node measure/tools/generate.mjs --check` exit=0. Test commit a813de5750b936bb1c6a0987c25027b1e675d52b.
  - Evidence (round 2): the six solve loops now capture `startIndex` before the loop. Each loop stops when `itemIndex` moves. No row id, assertion, or other line changed in rules.test.ts, input.test.ts, or replay.test.ts.
  - Evidence (round 2): `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/games/typing-duel'`, exit=0. `Test Files  4 passed (4)`. `Tests  30 passed (30)`. No row fails.
  - Evidence (round 2): red_freeze_sha: 8557c90452a45d73d62a794eb52c06e6535d5db0 (round 2)
  - Evidence (round 3): Review A caeccf0b F2 adds a TD-R04 case at distance 4. The right word asserts distance 5 in the event and in the state. F3 asserts the returned `evidence.practice` field in TD-R11 and TD-B01.
  - Evidence (round 3): F5 adds TD-I08 sub-cases (g) and (h) with a partial prefix. Each sub-case asserts the cleared prefix, the restored tiles, attempts, distance, and the recovery solve. F6 adds a used-tile rejection to the TD-P01 recorder script.
  - Evidence (round 3): F8 adds TD-P04. A touch-created recorder run replays with the touch initial mode. Events, snapshot, and evidence agree. A keyboard-mode replay gives a different first record.
  - Evidence (round 3): `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/games/typing-duel'`, exit=0. `Test Files  4 passed (4)`. `Tests  31 passed (31)`. No row fails on the real code.
  - Evidence (round 3): mutation proof on a temporary copy under /tmp/opencode (src/ untouched). M05 reset-to-start makes TD-R04 fail. `practice: []` makes TD-R11 fail. Labels-as-practice makes TD-B01 fail. TYPECHECK_COMMAND: owned_ts_errors=0, total_ts_errors=53.
  - Evidence (round 3): red_freeze_sha: 33907e21f635f3913d906fe461a8d6ec09051736 (round 3)
- [x] Task (Green): Implement `src/games/typing-duel/core/types.ts`, `content.ts`, `input.ts`, `sim.ts`, `evidence.ts`, and `index.ts` to the spec exports, constants, commands, events, and event order; run the tests of the implemented files green. Commit d5e3a9a. Round 3 1c2cf53.
  - Evidence: phase_base_sha 83c825c7252490684f7b68006f6f8652f10121c0. red_freeze_sha: 33907e21f635f3913d906fe461a8d6ec09051736 (round 3). Green role_base_sha 2e0fb33f2efb7e56e58f85abce55c643f1c60151.
  - Evidence: implementation commits 41f26491 (the six core files) and d5e3a9a3 (TUNING moved to types.ts and re-exported from sim.ts, so content.ts and sim.ts import each other in no cycle).
  - Evidence: `GREEN_CORE_COMMAND` (the heavy-run vitest command on rules.test.ts, input.test.ts, replay.test.ts): exit=0. `Test Files  3 passed (3)`. `Tests  27 passed (27)`.
  - Evidence: round 1 of Green (before the Red round 2 loop fix) ended at `Tests  7 failed | 23 passed (30)` on the old loops. The Red round 2 commit 8557c904 changed only the six loop lines. The full `GREEN_TEST_COMMAND` after the fix: exit=0, `Test Files  4 passed (4)`, `Tests  30 passed (30)` (the bot file passes because qc/bot.ts from task 2 is in place).
  - Evidence: test freeze: sha256sum of the five test files equals the plan values of the Red task (round 2). `git diff --name-only 8557c904..HEAD -- tests/games/typing-duel` prints nothing.
  - Evidence: section 23 scans: scan 1, scan 2, and scan 3 print nothing. `outside_paths=0`.
  - Evidence (round 3): F1 (review-a Blocker, review-c Nit) fixed in the text, no code change (orchestrator decision 2026-12-08): spec.md `CurrentItem` lists no `mode`; the live mode is `state.mode`, and the mode at item start is in `records`. `docs/game-typing-duel.md` did not repeat the `mode` field. F8 doc half: the design document says that a replay needs the seed, the ordered commands, and the initial mode (`options.mode`), as TD-P04 tests. Commit 1c2cf532.
  - Evidence (round 3): F4 typecheck by file and error code, duplicates kept (test-strategy.md section 22). Base: `git worktree add --detach /tmp/opencode/td-base 83c825c7252490684f7b68006f6f8652f10121c0`, node_modules symlinked, `TYPECHECK_COMMAND` through heavy-run in that worktree: exit=2. Head fea23c46 plus the doc commit: exit=2. Both outputs reduced to sorted `file<TAB>code` lines with the section 22 `norm` command. `base_count=53`. `head_count=53`. `diff` of the two lists prints nothing (identical). `comm -13` gives no `NEW_ERROR` line. `comm -23` gives no removed error. `owned_ts_errors=0`. The worktree was removed and pruned.
  - Evidence (round 3): `GREEN_TEST_COMMAND`: exit=0. `Test Files  4 passed (4)`. `Tests  31 passed (31)`. The five test SHA-256 values equal the plan values of the Red round 3 freeze 33907e21. `git diff --name-only 33907e21..HEAD -- tests/games/typing-duel` prints nothing.
  - Evidence (round 3): `./measure/generate.sh` exit=0. `./measure/doctor.sh --structural-only` exit=0. `node measure/tools/generate.mjs --check` exit=0. Log `measure/runs/game_typing_duel_20261009/jr-green-p2-r3-1c2cf532.log`.
- [x] Task (Green): Implement `src/games/typing-duel/qc/bot.ts` (`nextCommand`); run the tests of the implemented files green and `pnpm typecheck` green. Commit 1ce4b3b.
  - Evidence: `GREEN_TEST_COMMAND` (`HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/games/typing-duel'`): exit=0. `Test Files  4 passed (4)`. `Tests  30 passed (30)`. N equals the N of the Red log (30). The line has no failed, skipped, or todo word.
  - Evidence: `TYPECHECK_COMMAND` (`node node_modules/typescript/bin/tsc --noEmit --pretty false` through heavy-run): exit=2 (pre-existing errors in assets/ and other tests). `total_ts_errors=53`. `owned_ts_errors=0`. No `NEW_ERROR` line: the comparison used the total count (53, equal to the Red baseline) because no per-file baseline log exists. No typing-duel file appears in the error list.
  - Evidence: test freeze: the five test file SHA-256 values equal the Red round 2 values in this plan. `git diff --name-only 8557c904..HEAD -- tests/games/typing-duel` prints nothing. `outside_paths=0`.
  - Evidence: `./measure/generate.sh` exit=0. `node measure/tools/generate.mjs --check` exit=0. `./measure/doctor.sh --structural-only` exit=0. `grep -n typing-duel measure/generated/routes.md` reads `no cartridge entrypoint; not registered by the host`.
  - Evidence: bot commit 1ce4b3b9 (`qc/bot.ts`). Core commits 41f26491 and d5e3a9a3. Green log `measure/runs/game_typing_duel_20261009/jr-green-p2-r2-351a59a0.log`.

## Phase 3: Views, manifest, and registry, Red then Green

- [ ] Task (Red): Write the failing tests TD-M01 to TD-M05 in `tests/games/typing-duel/manifest.test.ts`, TD-D01 to TD-D03 in `driver.test.ts`, TD-S01 to TD-S02 in `scene.test.ts`, and TD-V01 to TD-V03 in `views.test.ts`; add the `typing-duel` import block and case in `tests/apk3d/pack-bindings.test.ts`; if the Phase 1 pick is Option B or C, write the TD-M01 to TD-M03 lists for that option row; run the targeted suite and record the red result in this plan.
- [ ] Task (Red): Write the failing row TD-D04 in `tests/games/typing-duel/driver.test.ts` and its 2D parity row TD-V04 in `tests/games/typing-duel/views.test.ts` for the empty round (review-c F6 of round 3, `measure/runs/game_typing_duel_20261009/review-c-6080ff91.json`). An empty round starts in `victory` with `current: null` and gives no `victory` event. Default path: after Start, the player calls `complete` once with the `resultsOf` values of the empty round and shows no empty HUD. The driver Green task and the 2D Green task below implement this path. Record the red result in this plan.
- [ ] Task (Green): Implement `src/games/typing-duel/manifest.ts`, `briefing.ts`, and `strings.en.ts` (English only) to the spec Manifest table and string keys; implement `src/games/typing-duel/index.ts` with `turnCoverBelow: 380`; add the registry entry in `src/host/registry.ts` (icon `⌨️`, tint `['#38bdf8', '#1e3a5f']`) and the `GAME_LOADS['typing-duel']` entry in `src/apk3d/contracts/model-pack.ts`; run the tests of the implemented files green.
- [ ] Task (Green): Implement the 3D view: `src/games/typing-duel/view/scene.ts`, `driver.ts`, `hud.ts`, `layout.ts`, `game.ts`, and `typing-duel.css` on the own scene (no `src/games/shared/battle/` import), with the student's avatar, the window keydown wiring, the tiles, and the mode buttons; run the tests of the implemented files green.
- [ ] Task (Green): Generate `background.typing-duel` and `src/games/typing-duel/view2d/projection.gen.ts` with `scripts/apk2d-pack.ts`; implement the 2D view in `src/games/typing-duel/view2d/scene2d.ts`, `game.ts`, `turn-cover.ts` (380 px), and `typing-duel-2d.css`; confirm every `FILES_2D` id exists in the 2D pack; run the tests of the implemented files green.
- [ ] Task (Green): Add `playTypingDuel` to `scripts/apk3d-shot.ts` and register it in `BOTS` and in `BOTS_2D`; the player starts the game, presses one wrong key (and one wrong tile in touch mode), types and taps to the victory, and screenshots the briefing, the first item, a tile tray, a setback, and the results; run the tests of the implemented files green and `pnpm typecheck` green.

## Phase 4: Verification and waits

- [ ] Task: Run the targeted suite `node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/games/typing-duel tests/apk3d/contracts.test.ts tests/apk3d/pack-bindings.test.ts tests/apk3d/budget.test.ts`, then `pnpm typecheck`, then the full suite `node node_modules/vitest/vitest.mjs run --maxWorkers=1`; record the results in this plan.
- [ ] Task: Run Forge QC: `node --import tsx scripts/apk3d-shot.ts both --game typing-duel`, `node --import tsx scripts/apk3d-shot.ts touch-landscape --game typing-duel`, `node --import tsx scripts/apk3d-shot.ts both --game typing-duel --2d`, and `node --import tsx scripts/apk3d-shot.ts touch-landscape --game typing-duel --2d`; fix every page error and legacy-model load; record the shot folders in this plan.
- [b] deferred:reading-advantage-monorepo Task TD-PORT: The monorepo session ports Typing Duel and adds `typing-duel` to the `qc/run.mjs` ALL list after the Primary Advantage deployment; the one request note in `docs/apk-port.md` (Phase 1) sends this work to the PM for routing; this Forge track does not write to the monorepo.
- [b] deferred:thai Task TD-THAI: Write the Thai catalog `src/games/typing-duel/strings.th.ts` after Daniel approves the Thai UI text; the track closes without it (Decision D8).
- [ ] Task TD-PHONE: Record the phone evidence under the PM emulated-phone waiver of 2026-11-27 (orchestrator decision, 2026-12-06: the waiver covers this game); the touch-landscape and keyboard runs of `scripts/apk3d-shot.ts` from the QC task above are that evidence; no real phone check runs in this track.
- [ ] Task: Run `./measure/generate.sh` and `./measure/doctor.sh` (exit 0); update the Typing Duel row in `measure/game-roadmap.md` and the status lines of this plan and spec.md.
