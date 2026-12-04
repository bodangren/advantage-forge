# Rebuild Paladin's Twin Soul as a chapel shooter

Status: reopened 2026-12-02 (PM order); Phase 2 is open. The track started on 2026-10-29. The [specification](./spec.md) owns the scope and the acceptance gates.
Look pick 2026-11-27, owner PM (a PM decision, not a Daniel gate): mockup c2,
`out/a28-mockups/2-paladins-twin-soul-c2.png` (higher camera, raised above the hero's head and
looking slightly down). Phase 2 is open. The earlier readiness note named 2026-11-07, with the look
pick due by 2026-10-31. This record replaces that gate.

## Method and ownership

- Primary owner: the Measure orchestrator for this track. Red writes the tests. Green changes the
  core, the bot, and the views.
- The `measure-strategy` role writes `test-strategy.md` in this folder before Phase 1 starts.
- Owned source path: `src/games/paladins-twin-soul/`.
- Owned test path: `tests/games/paladins-twin-soul/`.
- Owned design path: `docs/game-paladins-twin-soul-3d.md` (Phase 2).
- Owned planning path: this folder, `measure/archive/game_paladins_twin_soul_rebuild_20261029/` (moved from
  `measure/tracks/` at the 2026-12-04 closeout).
- Shared paths, owned only for the part of this game: `scripts/apk3d-shot.ts` (a QC player for this
  game), `src/apk3d/contracts/model-pack.ts` and `scripts/demo-models.ts` (the models of the look),
  and the 2D scripts `scripts/apk2d-sprites.ts`, `scripts/apk2d-bake.ts`, and
  `scripts/apk2d-pack.ts`. Other sessions can work in these files. Stage and commit explicit paths.
- Do not change `src/games/shared/battle/`. Monster Encounters and RPG Battle use it.
- Do not change `src/games/rune-match/`, `src/games/rpg-battle/`, or
  `src/games/monster-encounters/`.
- Do not change `measure/tracks.md` or `measure/generated/*`. Another session owns those paths.
  The registry entry and the generator run are closeout items. `metadata.json` records them.
- Run every build, render, test, vite, or Chrome run with one command:
  `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`.
- Exit code 75 means hold. Record `lock wait over 600 s` and stop the run.
- The machine has 7.1 GB of RAM. One heavy job runs at a time.
- No session writes in the monorepo. The PM routes the cartridge sync.
- The rating is G. No paid generation runs in this track.

### Gate commands

- `RED_TEST_COMMAND` (Phase 1): `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout
  -k 30 300 node_modules/.bin/vitest run tests/games/paladins-twin-soul --maxWorkers=1'`
- `GREEN_TEST_COMMAND` (Phase 1): the same command. It must exit 0.
- `VIEW_TEST_COMMAND` (Phase 2): `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout
  -k 30 600 node_modules/.bin/vitest run tests/games/paladins-twin-soul
  tests/apk3d/pack-bindings.test.ts tests/apk3d/budget.test.ts --maxWorkers=1'`
- `TYPE_CHECK_COMMAND`: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30
  600 node node_modules/typescript/bin/tsc --noEmit'`. The strategy role records the baseline error
  count. The owned errors must be 0. The total must not be above the baseline.
- Frame command: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 600 node
  --import tsx scripts/apk3d-shot.ts both --game paladins-twin-soul --first'`, then the same command
  with `--2d`.
- QC run command: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 900 node
  --import tsx scripts/apk3d-shot.ts both --game paladins-twin-soul'`, then the same command with
  `--2d`.

## Phase 1: Rules core

Starts 2026-10-29. This phase does not depend on the look. Roles: Red writes the failing tests and
records the failing run. Green changes the core and the bot and runs the tests again.

The old views stay on the battle stage in this phase. Green makes only the smallest view edits that
keep the type check clean. No sync goes to the monorepo before Phase 2 ends.

- [x] Task: Write the failing chapel shooter tests (Red). Test commit: `f823e87b`.
  Owned paths: `tests/games/paladins-twin-soul/rules.test.ts`, `replay.test.ts`, `bot.test.ts`,
  `driver.test.ts`, and `helpers.ts` in that folder.
  Test these rows: the state has no monster and the core emits no `monsterAppeared`,
  `monsterDefeated`, or `heroStrike` event; one wave per word with six shades (four in Helper mode)
  and one captor; each shade has a kind from `specter`, `wraith`, and `ghost`; a right strike frees
  the soul, adds one twin, scatters the other shades, and starts the next wave; a wrong strike fades
  the shade, makes one standing shade dive, and takes one courage; the rest at 0 courage returns 3;
  the evidence per word stays as today; the same seed and commands give the same events; the bot
  plays a full run to `victory`; the driver plays every new core event.
  Run `RED_TEST_COMMAND`. Record the command, the exit code, and the number of failures.
  Commit the tests alone, by explicit paths.
  - Red evidence (2026-10-29, measure-mid-red). Phase base: `4007148a`. Role base: `9c0b400e`.
    Test commit: `f823e87b` (the five owned test files only). No file in
    `src/games/paladins-twin-soul/` changed.
  - Command: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300
    node_modules/.bin/vitest run tests/games/paladins-twin-soul --maxWorkers=1'`.
    Log: `measure/runs/game_paladins_twin_soul_rebuild_20261029/red-vitest.log`. Lock wait: under 600 s.
  - Red exit code: 1. Red test files failed: 4. Red test files passed: 1 (`manifest.test.ts`).
    Red failed: 126. Red passed: 27. Red total: 153.
  - Every failure is an `AssertionError`. No suite failed to load. No `TypeError` occurred.
  - Failing rows by name: T1 (9 tests: state keys, event list, exports, start events, mixed run);
    T2 (3); T3 (2); T4 (36: 30 seeds, the place spread, 5 lone-captor runs); T5 (6); T6 (4 of 5);
    T7 (2); T8 (5 of 7); T9 (3 of 4); T10 (3); T12 (1); T13 (3 of 4); T14 (48 of 49); T15 (1).
  - Pass at Red, with the mutation that each row catches: the 5 kept content rows; T6 captor
    places (M24); T11 (14 tests: M35, M36); T13 rejected strike (M40, M42); T8 kept rows (2:
    target order, deep copy); T9 destroy row; T14 null row; `manifest.test.ts` (2, not a Red path).
  - Defaults in force, marked "assumption" in the test names: Q1 (T4, T8), Q2 (T6, T10), Q3 (T5, T8).
  - Contract names: the defaults of test-strategy section 5. The driver test adds the
    `Presentation` methods `bolt(shade)`, `shadeFaded(shade)`, and `shadeDived(shade)`. It removes
    the six monster methods. The header comment of `driver.test.ts` lists the full method set.
  - Type check: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 600 node
    node_modules/typescript/bin/tsc --noEmit'`. Log: `red-tsc.log` in the same folder.
    Exit code: 2. Total errors: 88. Owned errors: 0 (`src/` and `tests/` of this game).
    The rise from 31 comes from the Red tests of other sessions:
    `tests/games/castle-defense/` (51, track `game_castle_defense_rebuild_20261029`) and
    `tests/games/magic-defense/helpers.ts` (6, track `game_magic_defense_rebuild_20261029`).
- [x] Task: Remove the battle monsters and add the dive to the core (Green). Commit: `527be9bc7ef628658f6be3d6444a6a19b062aad1`.
  Owned path: `src/games/paladins-twin-soul/core/`.
  Keep the waves, the shades, the captor, and the soul count. Remove the monsters and the hero turn
  order. Add the shade kinds and the dive. Update the event order note at the top of `core/sim.ts`.
- [x] Task: Update the QC bot for the new core (Green). Commit: `527be9bc7ef628658f6be3d6444a6a19b062aad1`.
  Owned path: `src/games/paladins-twin-soul/qc/bot.ts`.
  The bot strikes the captor of each wave from the state alone.
- [x] Task: Keep the old views compiling and run the gates (Green). Commit: `527be9bc7ef628658f6be3d6444a6a19b062aad1`.
  Owned paths: `src/games/paladins-twin-soul/view/driver.ts`, and the smallest edits in `view/` and
  `view2d/` that the type check needs.
  Run `GREEN_TEST_COMMAND` and `TYPE_CHECK_COMMAND`. Record the exit codes, the test counts, the
  owned errors, and the total errors.
  - Green stopped on 2026-10-29 for a Mid Red retry. At this stop, no Green task was complete.
    The immutable test `driver.test.ts:138` removed seven characters from `faded:<shade>`.
    The prefix `faded:` has six characters. The assertion therefore compares different shade ids.
  - Red rerun exit: 1. Failed: 126. Passed: 27. Total: 153.
    Log: `measure/runs/game_paladins_twin_soul_rebuild_20261029/green-red-rerun.log`.
  - Green attempt exit: 1. Failed: 1. Passed: 152. Total: 153.
    Failure: expected `w1s2` to equal `1s2` at `driver.test.ts:138`.
    Log: `measure/runs/game_paladins_twin_soul_rebuild_20261029/green-vitest.log`.
    The implementation stayed uncommitted. The Red tests stayed unchanged.
    The type check and later gates did not run after this failure.
  - Mid Red corrected the prefix assertion in `e13b835b`. Green inspected this commit.
    It changes only the prefix lengths in `driver.test.ts:138`.
  - The next Green attempt stopped with `lock wait over 600 s`.
    The shell tool stopped the foreground call after 1200 s. The tests did not start.
    The lock holder ran the Guild Vale language-acts tests in `advantage-mmorpg`.
    Log: `measure/runs/game_paladins_twin_soul_rebuild_20261029/green-vitest-fixed-red.log`.
    No Paladin test process remained. The implementation stayed uncommitted.
    At this stop, the type check, mutations, and later gates remained pending.
  - The orchestrator authorized continued lock waits on 2026-10-29.
    Green resumed the gates through `heavy-run.sh`, with separate logs for each attempt.
  - Final Green evidence (2026-10-29, measure-jr-green).
    Phase base: `4007148a8794c33992c218f84a2f99e6aacef6fe`.
    Role base: `5e8582e0efaa941b38c6b57f6cf73ec19d96c702`.
    Red commits `f823e87b` and `e13b835b` are inside the phase range.
    Green changed no Red test. The implementation commit contains nine source files only.
  - Core: the balanced kind list and the dive use the run RNG.
    A wrong strike fades one shade, draws a standing diver, and reduces courage by one.
    The diver keeps its place. The captor stays in the draw. The event order note matches these events.
  - Bot: `nextStrike` reads the target id from the state and selects the standing captor.
    Driver: each accepted strike plays the bolt first. The driver plays the fade and the dive in event order.
    Each `ask` shade has only `id`, `term`, and `kind`. The driver calls `captured()` without an argument.
    The views retain the old stage in Phase 1. Phase 2 adds the scene and the bolt and dive animations.
  - Green command: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run tests/games/paladins-twin-soul --maxWorkers=1'`.
    Exit code: 0. Passed: 153. Failed: 0. Test files passed: 5.
    Log: `measure/runs/game_paladins_twin_soul_rebuild_20261029/green-resume-vitest-1.log`.
    The log records `lock wait over 600 s`. Green continued waiting under the orchestrator's instruction.
  - Type command: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 600 node node_modules/typescript/bin/tsc --noEmit'`.
    Exit code: 2. Total errors: 99. Owned errors: 0, in both the source and test paths.
    Log: `measure/runs/game_paladins_twin_soul_rebuild_20261029/green-tsc-1.log`.
    The Castle Defense track owns 68 errors in `tests/games/castle-defense/`.
    Counts: `driver.test.ts` 17, `bot.test.ts` 3, `replay.test.ts` 3, `rules.test.ts` 41, and `helpers.ts` 4.
    The remaining 31 errors match the strategy baseline.
    Baseline paths: `assets/airship.ts` 7, `assets/rowboat.ts` 8, `assets/plank.ts` 6, and `assets/mushroom-cap.ts` 3.
    Other baseline paths: `assets/waterskin.ts` 3, `assets/longship.ts` 1, `assets/merchant-cart.ts` 1, `assets/wool.ts` 1, and `tests/part.test.ts` 1.
    The baseline belongs to asset debt TD-01. No external source or test received a fix from Green.
  - Mutation command: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 1800 python3 /tmp/opencode/paladin-green-mutations.py'`.
    Exit code: 0. Mutations run: 45. Mutations killed: 45. Survivors: 0.
    The runner used an isolated source copy at `/tmp/opencode/paladin-p1-mutations`.
    It copied the Red tests without edits. Each mutation changed one source file, then restored that file.
    Each targeted command used `heavy-run.sh`. Each mutation exited 1 with failed test rows.
    M44 failed the bot rows with `Error: Missing currentTargetId`. No test suite failed to load.
    Logs: `measure/runs/game_paladins_twin_soul_rebuild_20261029/green-mutation-M01.log` through `green-mutation-M45.log` in the same folder.
    Each log contains the diff, the command, the exit code, and `Restored: True`.
    Summary: `green-mutations-summary.json`. Runner copy: `green-mutation-runner.py`.
    Run log: `green-mutation-python3-1.log`. These files share the same run folder.
    The isolated baseline and restored suite each exited 0 with 153 passed and 0 failed.
    Logs: `green-mutation-baseline.log` and `green-mutation-restored.log` in the same folder.
    The first launcher exited 127 because `python` does not exist. No mutation ran in that attempt.
    Log: `green-mutation-run-1.log`. The retry used `python3`.
  - Static evidence: the core search found no forbidden name. `git diff --check` exited 0.
    Log: `measure/runs/game_paladins_twin_soul_rebuild_20261029/green-static.log`.
    Core imports use only local rules, APK contracts, and the seeded simulation helpers.
    The shared phase range contains commits from other sessions. The implementation commit touches only the assigned source paths.
    Log: `green-shared-phase-paths.log` in the same run folder. No graph database exists, so graph-aware work was skipped.
  - Doctor command: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 600 bash measure/doctor.sh'`.
    Exit code: 1. Errors: 15.
    Log: `measure/runs/game_paladins_twin_soul_rebuild_20261029/green-doctor-1.log`.
    Six track metadata records still say `new`. Five tracks lack registry links, including this track.
    The memory file exceeds its line limit. Three generated files are stale.
    Green did not edit metadata, the registry, the memory file, or generated facts.
    The closeout steward owns those changes. The generator remains deferred to that owner, as this plan requires.
    The strategy's Phase 1 live gate passed in Node. This result does not clear the doctor errors or verify either renderer.
  - No task moved to `[b]`. Phase 2 still waits for Daniel's look selection.
- [x] Task: Close Review A findings RA-PT-1 and RA-PT-4 (Red). Test commit: `cb6609a6`.
  Owned path: `tests/games/paladins-twin-soul/rules.test.ts`. No other test file changed.
  - Evidence (2026-10-30, measure-mid-red r2, model `deepseek/deepseek-flash#high`).
    Phase base: `4007148a8794c33992c218f84a2f99e6aacef6fe`. Role base: `45d96193c254dda63bb870f800cce912531c5596`.
    No file in `src/` changed. The change adds 18 lines and removes 1 line.
  - RA-PT-1 (blocking): the T4 lone-captor row at `rules.test.ts:265` had an unbounded
    `while (wrongShade(sim))` loop. The row now has a limit of 10 wrong strikes for a five-shade
    wave. When the limit is reached, the row throws an error that names M9.
  - RA-PT-4 (low): the T2 victory row at `rules.test.ts:195` had an unbounded
    `while (last.state.phase === 'playing')` loop. The row now has a limit of
    `SHORT_STORY.vocabulary.length + 5` right strikes. When the limit is reached, the row throws an
    error that names the phase.
  - Probe: `probe/sim-mutant.ts` copies the rules core with the M9 fault (`shade.fallen = false`).
    `probe/index-mutant.ts` is the core barrel with that copy. `probe/vitest.config.ts` aliases the
    core index of the tests to the copy. `probe/vitest-control.config.ts` keeps the alias pattern
    and points it at the real core. These files are not committed. Log: `probe-run-r2.log`.
  - Probe command: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300
    node_modules/.bin/vitest run --config measure/runs/game_paladins_twin_soul_rebuild_20261029/probe/vitest.config.ts --maxWorkers=1'`.
    Exit code: 1. Not 124. Tests failed: 16. Tests passed: 137. Tests total: 153. Duration: 4.01 s.
    The lock line `lock wait over 600 s` appeared once. The tests then ran.
    Failing rows: T2 (1), T3 (2), T4 standing-dive (5 seeds), T4 lone-captor (5 seeds),
    T7 (1), T13 (1), and T9 driver (1). The T4 lone-captor row stops inside the bounded loop in
    1 to 2 ms. It does not hang.
  - Control command: the same command with `probe/vitest-control.config.ts`.
    Exit code: 0. Tests failed: 0. Tests passed: 153. Duration: 3.53 s.
    The control shows that the 16 failures come from the M9 copy.
  - Real suite command: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300
    node_modules/.bin/vitest run tests/games/paladins-twin-soul --maxWorkers=1'`.
    Exit code: 0. Tests failed: 0. Tests passed: 153. Test files passed: 5. Duration: 3.76 s.
  - Review A owner for the next step: Green runs M9 against the full rules suite.
- [x] Task: Rerun M9 against the full rules suite on the bounded loops and the gates (Green). Commit: `1690fc6c5b3c7c0dc14c0dedf3fa6cd272f5c728`.
  Implementation commit under test: `527be9bc7ef628658f6be3d6444a6a19b062aad1`. Red r2 test commit: `cb6609a6`.
  Owned path: `measure/runs/game_paladins_twin_soul_rebuild_20261029/green-mutation-runner.py`.
  Remove the `-t 'T3|T13'` scope from M9, so M9 runs the whole rules file. Run M9 against the full
  rules suite. Record the exit code, the failing rows, and the duration. Run `GREEN_TEST_COMMAND`
  and `TYPE_CHECK_COMMAND` again.
  - Green r2 (after Red r2 RA-PT-1), 2026-10-30. Model: `minimax-cn-coding-plan/MiniMax-M3.1-Flash`.
    Phase base: `4007148a8794c33992c218f84a2f99e6aacef6fe`.
    Role base: `ebbec2f3e5ebc9743b68697f60a52aad8b0103e7`.
    The Red r2 commits `cb6609a6` and `db52e1de` are inside the phase range.
    The core needed no change. No file in `src/` or `tests/` changed in this round.
  - Runner change: the lines at `green-mutation-runner.py:109` and `green-mutation-runner.py:110`
    were removed. They added `-t 'T3|T13'` to M9 alone. No other line of the runner changed.
    The runner file stays untracked with the other run files.
  - Runner safety: `gate()` calls `heavy-run.sh` for each run at `green-mutation-runner.py:80`.
    The outer call used plain `python3`. The lock was never nested.
    The runner copies `src/`, the Red tests, and the fixtures into `/tmp/opencode/paladin-p1-mutations`
    at lines 91 to 93. It writes each mutation only to that copy at line 120. It restores the copy
    at line 123. Lines 136 to 138 assert that the checkout sources match their first contents.
    The runner exited 0, so those assertions held.
  - Mutation command: `python3 measure/runs/game_paladins_twin_soul_rebuild_20261029/green-mutation-runner.py`.
    Exit code: 0. Mutations run: 45. Mutations killed: 45. Survivors: 0.
    Log: `measure/runs/game_paladins_twin_soul_rebuild_20261029/green-mutation-python3-r2.log`.
    Each mutation log records `Exit code: 1` after one attempt and `Restored: True`.
    No mutation log records exit 124. No mutation log records `lock wait over 600 s`.
    The isolated baseline exited 0 with 153 passed. The restored suite exited 0 with 153 passed.
    Logs: `green-mutation-baseline.log` and `green-mutation-restored.log` in the same folder.
    Summary: `green-mutations-summary.json` in the same folder.
  - M9 on the full rules file: the command was
    `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run tests/games/paladins-twin-soul/rules.test.ts --maxWorkers=1'`.
    It ran in the isolated root. Exit code: 1. Not 124.
    Tests failed: 15. Tests passed: 73. Test files: 1 failed. Duration: 1.29 s.
    Log: `measure/runs/game_paladins_twin_soul_rebuild_20261029/green-mutation-M09.log`.
    The failing rows are T2 (1), T3 (2), T4 Q1 standing-dive (5 seeds), T4 Q1 lone-captor (5 seeds),
    T7 (1), and T13 (1).
    The T4 rows failed at `rules.test.ts:252` and `rules.test.ts:287`. They stopped at the assertion.
    They did not reach the Red r2 loop limit. The run did not hang.
    The T2 victory row passed. Its Red r2 limit did not fire.
  - Other mutations: M1 to M8 and M10 to M45 each exited 1 with at least one failed row.
    Failed rows per mutation: M1 4, M2 6, M3 2, M4 5, M5 2, M6 2, M7 1, M8 2, M10 3, M11 15, M12 41,
    M13 36, M14 1, M15 43, M16 29, M17 6, M18 7, M19 6, M20 1, M21 5, M22 4, M23 4, M24 1, M25 4,
    M26 2, M27 3, M28 3, M29 3, M30 2, M31 6, M32 2, M33 3, M34 3, M35 1, M36 17, M37 1, M38 4,
    M39 1, M40 2, M41 10, M42 1, M43 48, M44 49, M45 1.
    M44 failed through the error `Missing currentTargetId`. No suite failed to load.
  - Green command: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run tests/games/paladins-twin-soul --maxWorkers=1'`.
    Exit code: 0. Passed: 153. Failed: 0. Test files passed: 5. Duration: 4.46 s.
    Log: `measure/runs/game_paladins_twin_soul_rebuild_20261029/green-gate-r2.log`.
  - Type command: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 600 node node_modules/typescript/bin/tsc --noEmit'`.
    Exit code: 2. Total errors: 31. Owned errors: 0.
    The total equals the baseline of 31 in test-strategy.md section 3.
    The error paths belong to other sessions: `assets/airship.ts` 7, `assets/rowboat.ts` 8,
    `assets/plank.ts` 6, `assets/mushroom-cap.ts` 3, `assets/waterskin.ts` 3, `assets/longship.ts` 1,
    `assets/merchant-cart.ts` 1, `assets/wool.ts` 1, and `tests/part.test.ts` 1.
    Log: `measure/runs/game_paladins_twin_soul_rebuild_20261029/green-typecheck-r2.log`.
    Green did not fix those paths. Their owners hold them.
  - Models: Red r1 `claude-code/claude-opus-5-5[1m]#high`, Red r2 `deepseek/deepseek-flash#high`,
    Green r1 `openai/gpt-6.1-sol#high`, Review A r1 and r2 `opencode-go/muse-spark-1.3-contributor#high`,
    Green r2 `minimax-cn-coding-plan/MiniMax-M3.1-Flash`. No coder delegation occurred.
  - No task changed to `[b]`. Phase 2 still waits for Daniel's look selection.
    The registry, the metadata, and the generated files stay with the closeout steward.

### Phase 1 closing evidence (after adversarial testing)

- Adversarial test commit: `569d6c68` adds `tests/games/paladins-twin-soul/rules.adversarial.test.ts` (+520 lines). It changed no production source.
- Gate command: `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run tests/games/paladins-twin-soul --maxWorkers=1'`.
- Gate exit code: 0.
- Exact gate summary:
  ```
   Test Files  6 passed (6)
        Tests  198 passed (198)
  ```
- Open nonblocking items carried to Phase 2:
  - RA-PT-1 — bounded the T4 lone-captor loop; closed by `cb6609a6`.
  - RA-PT-2 — replace the shared battle stages and update the manifest, battle test, and QC player; Green, Phase 2 (already assigned in Phase 2 tasks).
  - RA-PT-3 — resolve the recorded doctor errors, stale generated files, and registry and metadata gaps; closeout steward, Phase 2.
  - RA-PT-4 — bounded the T2 victory loop; closed by `cb6609a6`.
  - Review C NB-1 — include the changed event set and removed monster state in the cartridge-sync status line; Green, Phase 2.
  - Review C NB-2 — handle null commands in both QC hooks without a TypeError; Green, Phase 2.
  - Review C NB-3 — remove old battle-stage sets and monster names from the manifest and strings; Green, Phase 2 (already assigned by FR-11 to FR-13).
  - ADV-PT-1 — check captor position and id in ask payloads; closed by `569d6c68`.
  - ADV-PT-2 — prove rejected commands, unknown commands, and ticks do not draw randomness; closed by `569d6c68`.
  - ADV-PT-3 — strengthen wave ids, strict shade-id matching, and retry score checks; closed by `569d6c68`.
  - ADV-PT-4 — reject a null command in QC hooks; Green, Phase 2.
  - ADV-PT-5 — correct the `strikeRejected` comment for post-victory commands; Green, Phase 2.

## Phase 2: Views

Status: open from 2026-11-27. The PM picked mockup c2,
`out/a28-mockups/2-paladins-twin-soul-c2.png` (higher camera, raised above the hero's head and
looking slightly down). The PM owns the look pick as a PM decision, not a Daniel gate. The A-28
mockups stay outside git in `out/a28-mockups/`. Phase 1 is closed, so the first task below is ready
for Red.

Roles: Red writes the failing view tests. Green builds both views, runs the QC bot, renders the
frames, updates the design, and sends the report.

### Orchestrator decisions before Red (2026-12-02)

- Phase base: `d724661f709a38c3c4cb6f61661a340e045cd5e8`. That commit stacks the Paladin branch
  on the shared kit of `game-md-views`. It answers strategy finding P0-1. The role base of this
  strategy is `4b73211c4fd376a5fe7c8a6637197848851b2ed3`. It predates the phase base.
- The mockup read (Red, 2026-12-03, Read tool on
  `out/a28-mockups/2-paladins-twin-soul-c2.png`, 1280 x 720): the inside of a gothic chapel.
  Tall arched stained-glass windows in teal and gold fill the back wall. Stone columns stand
  under arches between the windows. A dark ribbed vault closes the top. Wall sconces hold lit
  candles. Dark wooden pews stand at the lower left and the lower right. The camera stands
  raised above the hero's head and looks slightly down. The paladin stands at the bottom centre
  in the foreground. The shades float above him, and one large face sits at the top centre.
- The c2 model list (`C2_MODELS_3D` in `tests/games/paladins-twin-soul/layout-spec.ts`):
  `avatar-base`, `specter`, `wraith`, `ghost`, `wall`, `floor`, `pillar`, `arch`,
  `stained-glass-window`, `torch-sconce`, `candle-cluster`, `altar`.
- The camera rule (Q-V6) stays the written one: above the head, looking down, 0 to 35 degrees.
  `PALADIN_HEAD_M` is 1 world meter, the Red contract number for the head height.

### Layout spec (test-strategy section 13, orchestrator decision 2026-12-02)

Sizes are CSS px viewports. Text scale 100 and 150 percent apply where listed. One column serves
every playable class: the HUD on top, the scene in the middle, the prompt card at the bottom.
There is no side rail and no side column.

**Constants.** One test module, `tests/games/paladins-twin-soul/layout-spec.ts`, exports every
number below. Every test imports its numbers from this module. No test holds a private copy.

| Name | Value |
| --- | --- |
| `PLAY_HEIGHT` | viewport height minus the rendered HUD height |
| `SCENE_SHARE` | scene height is at least 0.55 of `PLAY_HEIGHT` |
| `HUD_MAX_PX` | 56 at 100 percent; 100 at 150 percent (two rows allowed) |
| `CARD_MAX_SHARE` | rendered card height is at most 0.45 of `PLAY_HEIGHT` |
| `CARD_MAX_WIDTH` | min(viewport width minus 16, 560), centered |
| `TARGET_PX` | 44 by 44 for every control and every shade button; tolerance 0.5 |
| `SHADE_MIN_PX` | 40 on the short side of the visible shade sprite |
| `PALADIN_MIN_PX` | 56 visible height |
| `SOUL_MIN_PX` | 20 visible height; the capacity `N` is the largest vocabulary of the eight demo stories (Red computes it; about 15) |
| `TAG_FONT_PX` | English word: at least 14 at 100 percent, never below 12 at any scale |
| `THAI_FONT_PX` | Thai meaning: at least 16 at 100 percent, never below 11 at any scale |
| `HUD_FONT_PX` | at least 12 |
| `ASSOC_OVERLAP` | a shade button covers at least 0.70 of the smaller of its own button and sprite boxes |
| `ASPECT_DRIFT` | 2D canvas CSS aspect equals the rendering aspect within 0.01 |
| `COVER_BELOW` | a landscape viewport (width > height) with height below 480 shows the cover |
| `RECT_TOL_PX` | 1 (rendered rect against the `computeLayout` rect) |

**Zones (3D and 2D, every playable class).**

| Zone | Rule |
| --- | --- |
| HUD band | Top, full width. Holds courage, twins, place, Story, and Sound. Each control meets `TARGET_PX`. Controls have 0 px² overlap with each other and stay inside the viewport. |
| Scene rect | Below the HUD, above the card, full width. Height meets `SCENE_SHARE`. |
| Prompt card | Bottom strip, `CARD_MAX_WIDTH`. Shows the find label and the Thai meaning. Height meets `CARD_MAX_SHARE`. The whole meaning shows: `scrollHeight` is at most `clientHeight` plus 1. The card has 0 px² overlap with the scene content, the HUD, and every shade button. |
| Formation | Six shades (four in Helper mode) fully inside the scene rect and the viewport. Shade buttons have 0 px² overlap with each other. Tag boxes have 0 px² overlap with each other and with other shade buttons. |
| Shade | Visible sprite meets `SHADE_MIN_PX`. One native button meets `TARGET_PX`, centered on its own shade. The button name is the English word. |
| Tag | The whole English word shows: no ellipsis, no clip, no mid-word break. Font meets `TAG_FONT_PX`. |
| Paladin | Visible height meets `PALADIN_MIN_PX`. Inside the scene rect. Center within the middle 40 percent of the scene width. Lower on screen than the center of every shade. |
| Souls | One soul actor for each free soul, up to `N`. Visible height meets `SOUL_MIN_PX`. Inside the scene rect. Each soul center is within 0.45 of the scene width from the paladin center. 0 px² overlap with the HUD, the card, and every shade button. |
| Bolt and dive | At every sampled frame, the bolt and the diver stay inside the scene rect. After the dive settles, the diver box returns to its pre-dive box within `RECT_TOL_PX`. |
| Cover | Landscape and height below `COVER_BELOW`, in both renderers. See rule C below. |

**Size matrix.** Every size is a case in the first Red round. No other size is in scope.

| Class | Sizes (text scale) |
| --- | --- |
| Portrait phone | 320x568 (100, 150), 360x640 (100), 390x844 (100, 150) |
| Portrait tablet | 768x1024 (100) |
| Wide | 800x480 (100), 1024x768 (100), 1280x720 (100, 150) |
| Cover | 568x320, 844x390, 932x430, 800x479 |
| Helper mode (four shades) | 320x568 (150) and 1280x720 (100) |

- The matrix drops 320x480. The orchestrator can add it as a documented case (Q-V3).
- Boundary pair: 800x479 shows the cover and 800x480 plays. A square viewport is not landscape.
- Rule C (cover). The cover fills the viewport within `RECT_TOL_PX`. It has an accessible name. The
  game layers are inert: Tab never reaches a game control. A tap on the cover sends no command:
  `courage`, `twins`, and the fallen set stay equal. On return to a playable size, the cover hides
  and the same wave stays: the same shade ids, words, fallen flags, and prompt.
- The 3D view and the 2D view use the same threshold. This game starts at 480 in both.

**Stress fixtures.** Red builds three fixtures and states them in the header of the file that uses
them. (1) The longest English term of the eight demo stories (`comes near`), and a 14 letter
synthetic term. (2) The longest Thai meaning of the demo stories (`การทำงานเป็นทีม`), and the same
meaning repeated three times with slashes. (3) The story with the largest vocabulary
(`pip-sees-colors`, 15 words), played to the last soul, for the souls capacity.

### Round plan, late-finding rule, spec freeze, and fallbacks (test-strategy section 20)

**Round plan for Phase 2.**

- Red r1 holds the full contract: rows V1 to V15, the live chains A to E, the teardown contract, and
  the shared test edits. No later Red round adds coverage that r1 omitted by plan.
- Green r1 builds both views and runs Gate B.
- Round 1: Review A, Review B (narrow), Review C, and the UX browser review run in parallel on one
  HEAD.
- Round 2: adversarial testing (section 17) runs on the same HEAD, before any fix. All findings of
  rounds 1 and 2 go to one remediation: one Red pin task, then one Green task. That is fix round 1.
- Round 3: one re-review on the new HEAD (A, C, and the UX browser review). Its new findings are
  late.
- The contract Round limit stays: after the second remediation round for this base track, the open
  findings go to the user. A third round needs an `escalation` key in `metadata.json`.

**Late-finding rule (written now).** After round 2, each new finding goes to
`measure/tech-debt.md`. The wrong-result exception allows exactly one fix round. A finding meets it
only when it names a product file that Phase 2 delivers and states the wrong output a user sees.
The plan records each call in the exact line form
`- Late finding <id>: <tech-debt|one-fix-round> (<reason>)`.
- Late finding A-F12/C-F3: one-fix-round (the question card hides the 3D paladin's legs and shoes in view/game.ts placement; students see a figure cut at the belt at 390x844)

**Spec freeze.** A finding that needs a size, a text scale, a device, or a state outside the layout
spec above is not a defect. It is a spec amendment. The orchestrator alone decides an amendment
before Red r1. After that, the finding goes to `measure/tech-debt.md` with the cause class "outside
the written spec".

**Pre-agreed fallbacks.** The orchestrator may apply one of these without asking again. Each is
recorded as a dated decision. Green and Red never apply one.

- F1: raise `COVER_BELOW` from 480 to 520 in both renderers, when the wide class at 800x480 cannot
  meet the zone rules after fix round 1.
- F2: move the 150 percent floor from 320x568 to 360x640. The 100 percent cases at 320x568 stay.

**Gap-closing rounds.** A Red round that only closes gaps declares `red_kind: gap_closing`, the
gaps, and the breakage proof for each new test. It never edits a committed Red test.

- [x] Task: Write the failing view tests (Red r1, full contract V1 to V15). Test commit `3ad090da`.
  Test commit: `3ad090da`. Plan commit: `0888065b`.
  Owned paths: `tests/games/paladins-twin-soul/` (`manifest.test.ts` edit, new
  `scene.test.ts`, `views-layout.test.ts`, `views-qc.test.ts`,
  `views-browser-teardown.test.ts`, `views-3d-layout.browser.test.ts`,
  `views-3d-play.browser.test.ts`, `views-2d-layout.browser.test.ts`,
  `views-2d-play.browser.test.ts`, helpers `layout-spec.ts`, `live-geometry.ts`,
  `browser-harness.ts`, `browser-teardown.ts`, `stress-stories.ts`, `views-zone.ts`),
  shared edits `tests/games/shared/battle.test.ts` (Paladin entry only) and
  `tests/apk3d/pack-bindings.test.ts` (Paladin entry and the V3 load row only).
  Test these rows: V1 to V15 of test-strategy.md section 16, with the mutations of
  section 17. No file in `src/games/paladins-twin-soul/` imports
  `src/games/shared/battle/stage3d.ts` or `src/games/shared/battle/stage2d.ts`; `MODELS_3D` and
  `FILES_2D` list the models and the sprites of the picked look; they do not list `dragon-fire`,
  `mimic`, `skeleton`, or `background.monster-encounters`.
  Run the unit-only command of test-strategy.md section 18 as `RED_TEST_COMMAND`, then each of
  the four browser files alone as Gate B. Record exit codes and counts per file in this plan and
  in `measure/runs/game_paladins_twin_soul_rebuild_20261029/red-p2.log`.
  Record the expected-green guards that pass today. Commit the tests alone, by explicit paths.
  - Red evidence (2026-12-03, measure-mid-red, model
    `minimax-cn-coding-plan/MiniMax-M3.1-Flash`). Phase base:
    `d724661f709a38c3c4cb6f61661a340e045cd5e8`. Role base:
    `d724661f709a38c3c4cb6f61661a340e045cd5e8`. HEAD at the start of the role:
    `d724661f709a38c3c4cb6f61661a340e045cd5e8`.
    No file in `src/games/paladins-twin-soul/` changed. No file in `src/` changed.
  - Dirty path classification at the start of the role: `plan.md` and the test paths below are
    relevant and owned. `measure/runs/` is generated and ignored by the commit. No unrelated user
    work was found.
  - The six Phase 1 test files were reverted with `git restore`: `bot.test.ts`, `driver.test.ts`,
    `helpers.ts`, `replay.test.ts`, `rules.adversarial.test.ts`, `rules.test.ts`. The earlier
    uncommitted change in them was Prettier reflow only, with no assertion change. Section 16
    allows a change to a Phase 1 file only in `manifest.test.ts`. Nothing was kept from the six.
    `manifest.test.ts` was kept: it gained the V2 rows and lost its `ENEMY_CLIPS_2D` assertion, as
    section 16 names.
  - Failing-first table. Every failure in every run is an `AssertionError`. No suite failed to
    load. No `TypeError` occurred. No collection error occurred. No run timed out.
    | Command | Exit code | Counts | Duration |
    | --- | --- | --- | --- |
    | Unit-only (section 18) | 1 | 4 files failed, 6 passed; 21 failed, 222 passed, 243 total | 2.74 s |
    | `views-3d-layout.browser.test.ts` alone | 1 | 8 failed, 8 total | 168.86 s |
    | `views-2d-layout.browser.test.ts` alone | 1 | 8 failed, 8 total | 133.87 s |
    | `views-3d-play.browser.test.ts` alone | 1 | 6 failed, 6 total | 109.99 s |
    | `views-2d-play.browser.test.ts` alone | 1 | 6 failed, 6 total | 132.05 s |
    | Packs and budget (section 18) | 1 | 2 failed, 116 passed, 118 total | 1.06 s |
    | `TYPE_CHECK_COMMAND` | 2 | Total errors: 53. Owned errors: 0 | 23 s |
  - The type-check total of 53 equals the baseline of test-strategy section 19. The errors sit in
    `assets/airship.ts`, `assets/rowboat.ts`, `assets/plank.ts`, `assets/waterskin.ts`,
    `assets/storytime-nut.ts`, `assets/mushroom-cap.ts`, `assets/wool.ts`,
    `assets/merchant-cart.ts`, `assets/longship.ts`, `assets/storytime-picture-book.ts`,
    `assets/storytime-crayon-box.ts`, `tests/storytime-faces-r2-guards.test.ts`,
    `tests/primary-covers-muse.test.ts`,
    `tests/games/castle-defense/rules.adversarial.test.ts`, and `tests/part.test.ts`. Their owners
    hold them. Red changed none of them.
  - The unit failures by row: V2 (4 rows in `manifest.test.ts`), V1 (1), V5 (5), V14 (1), V4 (4),
    V13 (6). The browser failures are the 28 cases of V6, V7, V8, V9, V10, V11, and V12 in the two
    renderers. Every one names the missing contract, such as "view/scene.ts exists" and "the chapel
    scene hook is missing".
  - Row V15 passes at Red. It checks the teardown helper and the source of the four browser files,
    which Red wrote. Its mutation is P2-M24: a helper that skips `Stage3D.pause()` breaks the step
    order test.
  - The guards that pass today: the 198 Phase 1 tests of `tests/games/paladins-twin-soul/`, the
    `budget.test.ts`, `imports.test.ts`, and `tests/games/shared/battle.test.ts` rows for the other
    games, and the V15 teardown rows.
  - The 3D layout browser file ran 168.86 s. That is above the 150 s soft budget of section 15
    rule 8, and under the 300 s hard stop. The cause is the mount: the current manifest still
    lists five packs, so every case loads them. Green re-measures with the chapel manifest.
  - The Red commit holds test files only. The plan lines are a second commit.
- [x] Task: Correct the Red view tests that cannot pass as written (Red r2, test-correction round C1-C3). Test commit: `b316eb91`. Plan commit: `c6cd2e19`.
  Owned paths: `tests/games/paladins-twin-soul/views-layout.test.ts` (C1),
  `tests/games/paladins-twin-soul/browser-harness.ts` (C2 start hook, C3 canvas rect),
  `tests/games/paladins-twin-soul/views-3d-play.browser.test.ts` and
  `tests/games/paladins-twin-soul/views-2d-play.browser.test.ts` (C2 request window),
  `tests/games/paladins-twin-soul/views-zone.ts`,
  `tests/games/paladins-twin-soul/browser-teardown.ts`,
  `tests/games/paladins-twin-soul/views-3d-layout.browser.test.ts`, and
  `tests/games/paladins-twin-soul/views-2d-layout.browser.test.ts` (C3 selectors).
  No file in `src/` changes.
  - Red evidence (2026-12-03, measure-mid-red, model
    `opencode-go/muse-spark-1.3-contributor#high`). Phase base:
    `d724661f709a38c3c4cb6f61661a340e045cd5e8`. Role base:
    `11c8569220673b656128d8e84ed2671a113bfb92`. Test commit: `b316eb91`.
    No file in `src/` changed.
  - C1 (layout tiling): `views-layout.test.ts` no longer asserts the area tile.
    The HUD, scene, and card bands stack vertically: the scene starts where the
    HUD ends, the card starts where the scene ends and ends at the viewport
    bottom within 1 px, the card stays centered, and the three heights sum to
    the viewport height within 1 px. The CARD_MAX_WIDTH cap test and every size
    floor are unchanged. plan.md's layout spec already describes vertical bands
    (HUD band on top, scene below the HUD and above the card, card as the
    bottom strip), so no spec wording change was needed. The "tile" wording
    lived only in the test (fixed here) and in test-strategy.md section 16 row
    V4, which this round does not edit.
  - C2 (hero models): both V12 avatar tests now attach the `.glb` request
    listener in a new `onStarted` hook of `mountPaladin`, which runs right after
    the briefing Start click. The host lobby loads knight, wizard, and cleric at
    boot (`src/host/main.ts`, `src/host/lobby.ts`), so the old window recorded
    them. The game-loads rule stays: the tests also assert no request names
    `monster-encounters`, `dragon-fire`, `mimic`, `skeleton`, or `giant-bat`.
  - C3 (selectors): the host mounts the game on `.game-layer` (`src/host/main.ts`:
    `canvas.stage` outside it, the Phaser canvas inside it) and has no `.game`
    class. Fixed: `canvasRect` in `browser-harness.ts` reads
    `.game-layer canvas` with a `canvas.stage` fallback; the 2D geometry check in
    `views-zone.ts` and the Phaser-destroy check in `browser-teardown.ts` read
    `.game-layer canvas`; the mount checks in `browser-teardown.ts` and the Tab
    checks in both layout files read `.game-layer.on`. Magic Defense browser
    tests also select a bare `canvas`, matching this fix.
  - Failing-first table. Every failure in every run is an `AssertionError` for
    missing implementation (the scene hook, `view/layout.ts`, `view/scene.ts`,
    `view2d/scene2d.ts`). No selector or tiling contradiction remains. No
    `TypeError` occurred. No suite failed to load. No run timed out.
    | Command | Exit code | Counts |
    | --- | --- | --- |
    | Unit-only (section 18) | 1 | 4 files failed, 6 passed; 21 failed, 222 passed, 243 total |
    | `views-3d-layout.browser.test.ts` alone | 1 | 8 failed, 8 total |
    | `views-2d-layout.browser.test.ts` alone | 1 | 8 failed, 8 total |
    | `views-3d-play.browser.test.ts` alone | 1 | 6 failed, 6 total |
    | `views-2d-play.browser.test.ts` alone | 1 | 6 failed, 6 total |
  - The V12 avatar tests still fail at `requireScene` (the scene hook is
    missing), before the request-window assertions. That is the intended Red
    failure. The remaining Chrome processes belong to other sessions (dashboard,
    advantage-mmorpg); this role's browsers closed (each `afterAll` asserts 0
    open pages and none failed).
  - Role gate (mid-red, baseline `11c85692`): `PASS: mid-red gate passed`.
- [x] Task: Build the 3D view on the picked look (Green). Implementation commit `c1aa437a`.
  Owned paths: `src/games/paladins-twin-soul/view/`, `manifest.ts`, `briefing.ts`, and
  `strings.en.ts`.
  Show the chapel and the shades with their words.
  Show the bolt, the dive, the free souls beside the paladin, and the student's avatar as the
  paladin. Do not mark the captor before a right strike. Register every new model in the manifest
  and in a pack.
  - Green r3 evidence (2026-12-03). Implementation commit `c1aa437a` (fixes `b0eb7d40`, `063b91b1`).
    Gate B, each file alone, `timeout -k 10 300`, `--maxWorkers=1`, through `heavy-run.sh`:
    | File | Exit | Counts | Duration | Log |
    | --- | --- | --- | --- | --- |
    | `views-3d-layout.browser.test.ts` | 0 | 8 passed | 275.60 s | `green-gateb-3d-layout.log` |
    | `views-3d-play.browser.test.ts` | 0 | 6 passed | 253.97 s | `green-gateb-3d-play.log` |
    The 3D layout file is over the 150 s soft budget of section 15 rule 8 and under the 300 s hard stop.
    The machine load average was 8 to 14 (`uptime` in the log). The same file ran 148.3 s in round 2 on a
    lighter machine, with 2 of 8 failing early. No file timed out, so no rerun of an unchanged command.
    Unit-only exit 0 (243 passed, `green-r3-unit.log`). Packs, budget, imports, battle, sprite-parity,
    model-pack, and the Magic Defense guard exit 0 (247 passed, `green-r3-packs2.log`). `tsc`: Total errors
    53, Owned errors 0 (`green-r3-tsc2.log`). The shared kit is unchanged, so no Magic Defense path moved.
- [x] Task: Build the Phaser 2D view on the same core (Green). Implementation commit `c1aa437a`.
  Owned path: `src/games/paladins-twin-soul/view2d/`.
  Show the same scene from the same core. Add the 2D sprites and the baked background of the picked
  look to the 2D pack.
  - Green r2 evidence (2026-12-02, jr-green, `claude-agent/sonnet#high`). Implementation commit
    `c1aa437a`. Phase base `d724661f709a38c3c4cb6f61661a340e045cd5e8`. Role base
    `ec4371ca57cd59cdbfe42b05c61bee605094b336`. Both view tasks stayed `[ ]` in round 2 (closed by the round 3 evidence): Gate B was blocked by
    four defects in committed Red helper code (below). Log: `green-p2.log`.
  - Passing: unit-only exit 0 (10 files, 243 passed). Packs, budget, imports, battle, sprite parity and
    model-pack: exit 0. Magic Defense guard `views-live-2d-narrowing` exit 0 (3 passed). `tsc`: Total
    errors 53, Owned errors 0. Paladin 3D load: 2.21 MB. No shared kit file changed.
  - Browser files, run on a copy of the Red files with one fix (diagnostic only, not a gate; copies
    deleted): 3D layout 7 of 8 pass (walk of 12 sizes, chains A, B, C, D, boundary, cover). 2D layout 8 of
    8 expected after the fix to settle (4 failed before it, now fixed). 3D play 4 of 6 and 2D play 2 of 6.
    Every remaining failure is one of the four defects below. The unmodified 3D layout file ran 148.3 s
    (soft budget 150 s); a later run on a loaded machine took 202 to 236 s.
  - Red defects (the next Mid Red round fixes them; Green cannot):
    C4 `views-zone.ts` `layoutRects` calls `import()` inside `page.evaluate`. Vitest rewrites it to
    `__vite_ssr_dynamic_import__`, so the page throws and the function returns null. It breaks every
    `checkPlaySize` call. Magic Defense keeps native `import()` inside a string for this reason.
    C5 `checkPlaySize` runs for `390x844` (V9 phone in both renderers, V11 scaled, chain E step 1) with no
    `setViewport`. The page keeps the Playwright default 1280x720, so the HUD controls sit at x 1184
    against a 390 px layout.
    C6 V11 Tab order: after `blur()`, the first Tab lands on `<body>` (the briefing Start button left the
    DOM), so `tabbed` is `['', 'w1s1', ...]` against `order`. Both renderers.
    C7 V12 in 2D: the first case filters `.glb` requests, and 2D loads `.png`, so it can pass only with
    `paladin.fallback` true. The second case aborts `**/*avatar-base*`, which does not match
    `sprites/avatar-base/idle.png` (the glob needs the last path segment to match).
  - Green r3 evidence (2026-12-03). Implementation commit `c1aa437a`; the baked chapel was rebaked in
    `063b91b1` (2D pack 1.5.1). Gate B after that commit, each file alone:
    | File | Exit | Counts | Duration | Log |
    | --- | --- | --- | --- | --- |
    | `views-2d-layout.browser.test.ts` | 0 | 8 passed | 194.60 s | `green-gateb-2d-layout-final.log` |
    | `views-2d-play.browser.test.ts` | 0 | 6 passed | 151.16 s | `green-gateb-2d-play-final.log` |
    The first pass (before the rebake) gave 176.29 s and 131.34 s, both exit 0. Authored 2D
    files: `view2d/scene2d.ts`, `view2d/game.ts`; pack files for `specter`, `wraith`, `bolt`, `soul`,
    `stained-glass-window`, and the baked background `background.paladins-twin-soul`.
- [x] Task: Fix the four Red helper defects that block Gate B (Red r3, test-correction round C4-C7). Test commit: `c88cea35`.
  Owned paths: `tests/games/paladins-twin-soul/views-zone.ts` (C4 Node-side oracle),
  `tests/games/paladins-twin-soul/views-3d-play.browser.test.ts` and
  `tests/games/paladins-twin-soul/views-2d-play.browser.test.ts` (C5 viewports, C6 Tab start, C7 request filter),
  `tests/games/paladins-twin-soul/views-3d-layout.browser.test.ts` and
  `tests/games/paladins-twin-soul/views-2d-layout.browser.test.ts` (C5 chain E viewport).
  No file in `src/` changes.
  - Red evidence (2026-12-03, measure-mid-red, model
    `opencode-go/muse-spark-1.3-contributor#high`). Phase base:
    `d724661f709a38c3c4cb6f61661a340e045cd5e8`. Role base:
    `8283053423077cc58f97b258c4d8d28b80ba8cb6`. Test commit: `c88cea35`.
    Proved against the Green implementation at HEAD (`c1aa437a`). No file in
    `src/` changed.
  - C4 (layout oracle): `layoutRects` in `views-zone.ts` no longer calls
    `import()` inside `page.evaluate`. It imports `view/layout.js` in Node and
    computes the expected rects there; only data crosses into the page. The
    oracle stays independent of the drawn boxes: it reads the viewport size,
    the text scale, and the measured card height, never a product-placed box.
  - C5 (viewports): `setViewport` (with its settle) now runs before every
    `checkPlaySize` at 390x844: the V9 phone check and the V11 scaled check in
    both play files, and chain E step 1 in both layout files.
  - C6 (Tab start): the V11 Tab loop in both play files skips body entries and
    collects from the first focusable game control; the order assertion and the
    44 px rule are unchanged.
  - C7 (2D request filter): the 2D V12 avatar case filters sprite `.png` and
    pack `.json` requests instead of `.glb`, with the same no-preset-hero and
    no-old-battle-model rules; the 2D fallback case aborts
    `**/avatar-base/**`, which matches `sprites/avatar-base/idle.png`.
  - Per-file results against the Green implementation (each file alone through
    heavy-run, `--maxWorkers=1`):
    | File | Exit code | Counts |
    | --- | --- | --- |
    | Unit-only (section 18) | 0 | 10 files passed, 243 passed |
    | `views-3d-layout.browser.test.ts` alone | 0 | 8 passed (270.21 s) |
    | `views-2d-layout.browser.test.ts` alone | 0 | 8 passed (201.45 s) |
    | `views-3d-play.browser.test.ts` alone | 0 | 6 passed (292.04 s) |
    | `views-2d-play.browser.test.ts` alone | 0 | 6 passed (171.47 s) |
  - No remaining failure: every C4-C7 defect is fixed in the tests, and no real
    implementation defect surfaced. No implementation defect is left for Green.
    This role's browsers are stopped (0 stray Chromium profiles).
  - Gate: skipped. Every browser file exits 0, so no file still fails for an
    implementation reason and the mid-red gate (which needs RED_TEST_COMMAND to
    fail) has nothing to run on. Reported as instructed instead of gating.
- [x] Task: Run the QC bot in 3D and in 2D (Green). Commit `b0eb7d40`.
  Add a QC player for this game to `scripts/apk3d-shot.ts` when it has none.
  Run the QC run command in 3D and in 2D. Record the exit codes, the page errors, and the
  diagnostics. Run `VIEW_TEST_COMMAND` and `TYPE_CHECK_COMMAND` again and record the results.
  - Green r3 evidence (2026-12-03), commit `b0eb7d40`. The player `playPaladinsTwinSoul` is in `scripts/apk3d-shot.ts` (3D
    and 2D tables). Two script defects showed in the first runs and were fixed: the player read the twins in
    the same turn as `dispatch` (`green-qc-3d-r1-script-bug.log`, exit 1), and the 844x390 layout shows the
    turn cover by design (`green-qc-3d-r2-cover.log`, exit 1). The player now records the cover and turns the
    phone upright. Final runs, each with portrait, landscape, and touch-landscape:
    | Command | Exit | Page errors | Diagnostics | Log |
    | --- | --- | --- | --- | --- |
    | `apk3d-shot.ts both --game paladins-twin-soul` | 0 | none | none | `green-qc-3d.log` |
    | `apk3d-shot.ts both --game paladins-twin-soul --2d` | 0 | none | none | `green-qc-2d.log` |
    Each layout logs `wrong strike done, captor strike done`. `VIEW_TEST_COMMAND` parts and `TYPE_CHECK_COMMAND`
    are in the evidence of the 3D view task above.
- [x] Task: Render one frame of the game and compare it across games (Green). Commit `063b91b1`.
  Run the frame command in 3D and in 2D. Look at each frame.
  Put each frame beside one frame of each other rebuild game and of Monster Encounters. Record that
  the scenes differ, the three largest differences from the picked mockup, and each path with its
  SHA-256.
  - Green r3 evidence (2026-12-03), at commit `063b91b1`. Frame command `apk3d-shot.ts both --game paladins-twin-soul --first`
    with and without `--2d`, both exit 0, `diagnostics none`, `errors none` (`green-frame-3d.log`,
    `green-frame-2d.log`). I looked at each frame with the Read tool. Files are in
    `measure/runs/game_paladins_twin_soul_rebuild_20261029/frames/`, listed in `SHA256.txt` (written last):
    `paladin-3d-1280x720.png` `4104c6b7981ee91da34e465f330a6807607373825670f9e21c79d57e3b36b854`;
    `paladin-2d-1280x720.png` `bd8c50a2c92c590516cd51c399e5be8605632f4a8e9ceef152528ba1e4e0f89b`;
    `paladin-3d-390x844.png` `1b0d7b432afbdc5fd7cbae5589db5ab8a4fbbb4e54dfb6277226e0073a6c79c2`;
    `paladin-2d-390x844.png` `870771ee77d26692bacbb03c8efaf434ca657e0288dc5c9774813667526b684d`.
    Beside them (same folder): `magic-defense-3d-1280x720.png` `cf5a8813...f4d208`, `magic-defense-2d-1280x720.png`
    `077a35e4...b0d`, `monster-encounters-3d-1280x720.png` `382c5555...ce46`, `castle-defense-3d-1280x720.png`
    `4db8befa...4df`, `archers-revenge-3d-1280x720.png` `55a92803...2d`, and the sheet `compare-games.png`
    `bb10a584ca873caab573ada9d7ae64f9651e99d6eccf9f577032bc6665abba1b`. Full hashes are in `SHA256.txt`.
    Castle Defense and Archer's Revenge are still `in_progress` rebuilds, so their frames show the shared
    vault stage. The Paladin scenes differ from all five: a lit chapel with stained glass, against a sunset
    plain (Magic Defense), a vault with party and monsters (Monster Encounters, and the two stage games).
    The three largest differences from mockup c2: (1) light and color: the mockup is warm candle gold and red
    with bright teal glass and soft depth; the frame is cool grey-blue and flat; (2) architecture: the mockup
    has tall columns, tall arched windows, and a vault that fill the frame; the frame has a low wall, short
    windows, and a stone floor grid that fills the lower half, with no vault and no pews or candelabra;
    (3) the shades and the paladin: the mockup has pale translucent bubble creatures and one large face at the
    top center, and an armored paladin with a sword; the frame has hooded shades with ring buttons and word
    tags, and the student's avatar without armor.
- [x] Task: Update the design document (Green). Commit `5ac4b3f5`.
  Owned path: `docs/game-paladins-twin-soul-3d.md`.
  Describe the rebuilt scene, the rules, the commands, the events, the evidence, and the screens.
  - Green r3 evidence (2026-12-03). `docs/game-paladins-twin-soul-3d.md` rewritten in commit `5ac4b3f5`:
    the scene, the rules, the commands, the events, the layout, the models and packs, the hooks, the QC
    commands, the evidence, and the screens.
- [x] Task: Pin the review fix round 1 rows (Red, fix round 1 of 2, plan round plan). Test commit `882d4c38`.
  Owned paths: `tests/games/paladins-twin-soul/` (new `views-review-fix1.test.ts` and
  `views-review-fix1.browser.test.ts`, edits `layout-spec.ts` and `browser-harness.ts`) and this plan.
  No file in `src/`, `scripts/`, or `assets/` changes.
  Findings pinned: Review A F1-F6, Review B F1, Review C F1-F3 (F4 is a contract gap, F5 goes to the
  PM-report task text below).
  Spec amendment (orchestrator decision recorded here before Red, from Review A F2):
  souls at the 15-soul capacity stay visibly separate in both renderers at every playable size
  including 320 px wide: the minimum pairwise soul-box gap is `SOUL_MIN_GAP_PX = 4` CSS px
  (`layout-spec.ts`). The 800x479/800x480 boundary, every size floor, oracle, and teardown rule stay.
  QC opt-in (named here for Green): the URL query flag `qc=1`. Without it, `window.__apk3dGame.test`
  (3D) and `window.__apk3dView2d` (2D) stay absent after mount; with it, both exist. The shared
  browser harness (`browser-harness.ts`) opts in by default (`qc: true`), so every existing browser
  test keeps the hooks; the new pin tests pass `qc: false` to prove absence. `scripts/apk3d-shot.ts`
  QC keeps the flag on.
  Hook shape named for Green (A-F5): the 3D hook reports the paladin/shade/soul boxes from the live
  projected world box each check (no cached fit dimensions); the 2D hook reports each sprite's
  displayed bounds (`displayWidth`/`displayHeight` or `getBounds`), not stored center/scale estimates.
  - Red evidence (2026-12-03, measure-mid-red, model
    `opencode-go/muse-spark-1.3-contributor#high`). Phase base:
    `d724661f709a38c3c4cb6f61661a340e045cd5e8`. Role base:
    `8153347b7d1525445df1031df99624d66a311d17`. Test commit: `882d4c38`.
    No file in `src/`, `scripts/`, or `assets/` changed.
  - Dirty path classification at the start of the role: owned test paths, `plan.md`, and the
    harness/layout helpers relevant and owned; `measure/runs/` generated and ignored by the commit.
    No unrelated user work was found.
  - Failing-first table. Every new failure is an `AssertionError` for the intended reason. No suite
    failed to load. No `TypeError` occurred. No run timed out (`timeout -k 10 300` per browser file).
    | Command | Exit code | Counts | Duration |
    | --- | --- | --- | --- |
    | Unit-only (section 18) | 1 | 1 file failed, 10 passed; 9 failed, 271 passed, 280 total | 2.7 s |
    | `views-fix1-qc.browser.test.ts` alone | 1 | 2 failed, 1 passed | 101.54 s |
    | `views-fix1-avatar.browser.test.ts` alone | 1 | 2 failed | 32.57 s |
    | `views-fix1-flight.browser.test.ts` alone | 1 | 2 failed, 2 passed | 110.85 s |
    | `views-fix1-capacity-3d.browser.test.ts` alone | 1 | 2 failed, 2 passed | 127.34 s |
    | `views-fix1-capacity-2d.browser.test.ts` alone | 1 | 1 failed, 2 passed | 81.73 s |
    | `TYPE_CHECK_COMMAND` | 2 | Total errors: 53. Owned errors: 0 | ~25 s |
  - The unit failures by row: soul-gap cap (both views), 2D launch avatar, ellipse fallback, QC
    opt-in guard (both views), driver soul-release order, live-extent hooks (both views), floor
    placement. The `SOUL_MIN_GAP_PX`/`FLOOR_TOL_PX` amendment row passes (contract record).
  - The browser failures: QC absent (3D+2D hooks install unconditionally); avatar names
    `avatar-base` for `?avatar=knight` with no avatar-pack request; fallback names `neutral`;
    first soul box ~340 px from the captor (3D) and ~335 px (2D) against the 150 px start bound;
    worst soul pair gap -29.2 px (3D) and -26 px (2D) against the 4 px floor; 3D paladin bottom
    614.1 px against floor line 589.3 px at 1280x720.
  - Pass at Red, with the mutation each row catches: qc-present (hooks exist with the opt-in;
    catches a guard that hides hooks even when opted in); diver oracles 3D+2D (the actual diver
    returns to its pre-dive box; catches P2-M21, the diver staying at the paladin); chain D
    dive-wait 3D+2D (settles clean, later strike works; catches P2-M23, a resize stranding the
    diver); extent checks (catch P2-M9/M11 layout regressions through projected floors).
  - A-F6 split: the four browser files became eight (`-a`: V6 walk + chains A-B / V9 + V10;
    `-b`: chains C-E + V8 / V11 + V12). Every case kept; no oracle, floor, or teardown rule
    changed. V15 passes on all 13 files (count updated 4 to 13). The eight split files are not
    individually run in this role; their cases passed as four files at Green HEAD (`green-gateb-*`
    logs in this plan) and the split regroups them verbatim. Timing proof of each split file
    alone is pending for Gate B.
  - Prettier passes on each new or edited test file. This role's browsers are stopped (no stray
    Chromium profiles of this role; the remaining Chrome processes belong to the
    advantage-mmorpg session).
  - The Red commit holds test files only (`browser-harness.ts`, `layout-spec.ts`, split files,
    new pin files, V15 count). The plan lines are a second commit.
- [x] Task: Fix the review findings of round 1 (Green, fix round 1 of 2). Commits `41be7b54` (views) and `770aff37` (QC player).
  Owned paths: `src/games/paladins-twin-soul/view/`, `view2d/`, `scripts/apk3d-shot.ts`. No shared kit file, host file, or
  Red test changed. Log: `green-p2-fix1.log`. Base `f5951264`.
  - Fixed: B-F1 (the window hooks install only with `?qc=1`; verified by hand on a real demo story in both renderers:
    6 shade buttons, both hooks absent), A-F1 and C-F1 (2D uses `playerFigure`; model `figure:<class>`; a missing
    asset shows the kit neutral figure, `neutral-figure`), A-F2 (distinct soul slots: three columns and three rows
    on each side, pitch 31 px; worst gap at 15 souls and 320 px passes the 4 px floor), A-F3 and C-F2 (the soul pops
    out at its captor, holds, flies to its slot; the driver plays `soulFreed` before it counts the twin; the event
    play stays busy until it lands), C-F3 (the 3D feet stand on the ground point under the scene band), A-F5 (3D
    `boxOf` measures the meshes and the live root transform at each call; 2D `Piece2D.box` uses `displayWidth` and
    `displayHeight` times the measured pixel content), A-F7 (the QC loop fails on an early exit, a vanished hook,
    a 90 s busy state, or results before the victory), A-F8 and C-F4 (3D projection reads the live canvas
    `getBoundingClientRect`). Also fixed: the overlay now relayouts when the card content height changes (a font
    loads), not only on a resize.
  - Per-file results (each alone, `timeout -k 10 300`, `--maxWorkers=1`, through `heavy-run.sh`; budget 150 s):
    | File | Exit | Counts | Seconds |
    | --- | --- | --- | --- |
    | `views-2d-layout-a` | 0 | 3 passed | 77.00 |
    | `views-2d-layout-b` | 0 | 5 passed | 98.91 |
    | `views-2d-play-a` | 0 | 3 passed | 80.30 |
    | `views-2d-play-b` | 0 | 3 passed | 59.73 |
    | `views-3d-layout-a` | 0 | 3 passed | 118.23 |
    | `views-3d-layout-b` | 0 | 5 passed | 121.08 |
    | `views-3d-play-a` | 0 | 3 passed | 189.11 (over budget; under load, the 13 strike bot run) |
    | `views-3d-play-b` | 0 | 3 passed | 69.73 |
    | `views-fix1-avatar` | 0 | 2 passed | 33.01 |
    | `views-fix1-flight` | 0 | 4 passed | 75.41 |
    | `views-fix1-capacity-2d` | 0 | 3 passed | 77.18 |
    | `views-fix1-capacity-3d` | 0 | 4 passed | 145.44 |
    | `views-fix1-qc` | 1 | 1 passed, 2 failed | 107.97 |
  - Blocked pins (Red defects, evidence in the log): C8 `views-fix1-qc` cases "3D mount without qc=1 has no test hook"
    and "2D mount without qc=1 has no test hook": `mountPaladin(qc:false)` fails at `page.click('[data-story="pip-is-brave"]')`
    (30 s timeout) because `src/host/main.ts` reads the fixture stories only with `?qc=1&stories=fixtures`. The game never
    mounts. Green cannot change the host. C9 (tech debt, not blocking): `live-geometry.ts` `worldToCss` reads matrix row 2
    (the z row, `m8..m11`) as w; the w row is `m12..m15`. The oracle stretches the projection by about 4.7 percent about the
    canvas center. Green kept the standard 4x4 and raised the feet by `floorMargin` so the oracle floor and band checks pass.
  - Other gates: unit-only exit 0 (280 passed); packs, budget, imports, battle, sprite-parity, and the Magic Defense guard
    exit 0 (229 passed); `tsc` Total errors 53, Owned errors 0; prettier clean on the owned files. QC 3D and `--2d` over all
    three layouts: exit 0, `errors none`, `diagnostics none` (`green-fix1-qc-3d.log`, `green-fix1-qc-2d.log`).
  - Frames (looked at; paladin whole on the floor, seven souls separate), `frames-fix1/SHA256.txt` written last:
    `paladin-3d-1280x720.png` `a5d001e4147cf1580ee8f9f468ce980ab31544d285a975c87b55a9eb5bed32f8`;
    `paladin-3d-390x844.png` `cb70c81c754e73d0184ec54faf2e58447663644eac1196aeafae381d9d193fdb`;
    `paladin-2d-1280x720.png` `4c98c74172ddbfd6c0fd8cc77a96d344a1f9e83269c87291657a0af55ec628e3`;
    `paladin-2d-390x844.png` `b755732c079884bdcbbfa53007b53411b953db08fa9662e92465b4168a797817`;
    with souls: `paladin-souls-3d-1280x720.png` `781e7e05...1856`, `paladin-souls-3d-390x844.png` `b4410902...1b94`,
    `paladin-souls-2d-1280x720.png` `97937035...3733`, `paladin-souls-2d-390x844.png` `557b3e40...0ca4`.
- [x] Task: Correct the Red fix round 1 tests C8 and C9 (Red correction, no Green fix round consumed). Test commit `925a1d31`.
  Owned paths: `tests/games/paladins-twin-soul/views-fix1-qc.browser.test.ts` (C8),
  `tests/games/paladins-twin-soul/live-geometry.ts` (C9), and this plan. No file in
  `src/`, `scripts/`, or `assets/` changes.
  - Red evidence (2026-12-03, measure-mid-red, model
    `opencode-go/muse-spark-1.3-contributor#high`). Phase base:
    `d724661f709a38c3c4cb6f61661a340e045cd5e8`. Role base:
    `03ecf84ee3f699ea6939e29fb08ced952b27b085`. Test commit: `925a1d31`.
    No file in `src/` changed.
  - C8 (qc-off mount): the two `qc: false` cases now mount the demo story
    `mia-is-a-big-bear`, which the host lists without qc (demo index holds four
    stories; fixture stories need `?qc=1&stories=fixtures` in `src/host/main.ts`).
    The oracle is unchanged: hooks absent without qc, and the mount is proved by
    the shade buttons (`expect.poll` above 0). The qc-on case is unchanged.
  - C9 (projection w row): `worldToCss` in `live-geometry.ts` now reads w from
    the fourth row (`m12..m15`), matching the hook's row-major 4x4
    (`view/game.ts` `rowMajor`, line 90). The unused `m8..m11` bindings are gone.
    `FLOOR_TOL_PX` stays 2; no floor was loosened.
  - Per-file results, each alone through `heavy-run.sh` (`--maxWorkers=1`):
    | Command | Exit | Counts | Duration |
    | --- | --- | --- | --- |
    | Unit-only (section 18) | 0 | 11 files, 280 passed | 2.53 s |
    | `views-fix1-qc` | 0 | 3 passed | 61.09 s |
    | `views-fix1-capacity-3d` | 0 | 4 passed | 131.01 s |
    | `views-3d-layout-a` | 0 | 3 passed | 131.55 s |
    | `views-3d-layout-b` | 0 | 5 passed | 126.85 s |
    | `views-3d-play-a` attempt 1 | 1 | 2 passed, 1 failed (V10 victory, `TestTimeoutError` at 150 s; load average 22 to 24; that test uses no projection code) | 241.11 s |
    | `views-3d-play-a` retry | 0 | 3 passed | 198.95 s |
    | `views-3d-play-b` | 0 | 3 passed | 112.65 s |
  - The corrected floor check passes: no paladin float above the floor, so no
    Red failure is left for Green. Every browser this role started is stopped
    (the remaining Chrome processes are the desktop session's).
  - Prettier passes on both edited test files. The test commit holds test files
    only. This plan line is a second commit.
- [x] Task: Pin the paladin on the rendered chapel floor surface (Red, fix round 2 of 2, last). Test commit: `637f7d80`. Plan commit: `69c00233`.
  Gate: `PASS: mid-red gate passed` (role base `91736c5c`).
  Owned paths: `tests/games/paladins-twin-soul/` (new `views-fix2-floor.test.ts`,
  edits `layout-spec.ts` and `views-fix1-capacity-3d.browser.test.ts`) and this plan.
  No file in `src/`, `scripts/`, or `assets/` changes.
  Findings pinned: Review A F9 = Review C F3 (the blocker; the 3D paladin feet
  sit at y = 0 under the visible floor, so the frames show head and torso
  only). A-F5, A-F6, A-F10, A-F11, C-F6, C-F7 go to tech debt at closeout; not
  pinned here.
  Spec amendment (Reviews A and C round 2): `FLOOR_SURFACE_Y = 0.16` m in
  `layout-spec.ts`. The floor tile tops are flush at TOP 0.08
  (`assets/floor.ts:28`) and the chapel lays each tile at scale 2 at y = 0
  (`view/scene.ts:87`), so the rendered walking surface is 0.08 x 2 = 0.16 m,
  not y = 0. World tolerance `FLOOR_TOL_M = 0.02` m; `FLOOR_TOL_PX = 2` stays.
  Only the paladin stands: spec.md floats the shades above him and the souls
  "stay beside the paladin" with no standing claim, and the layout souls row
  has no floor rule, so no other actor gets the surface pin.
  - Red evidence (2026-12-03, measure-mid-red, model
    `opencode-go/muse-spark-1.3-contributor#high`). Phase base:
    `d724661f709a38c3c4cb6f61661a340e045cd5e8`. Role base:
    `91736c5c816b89ec06723ff0b3a2b4315e1cdfd7` (HEAD confirmed at role start).
    Test commit: `637f7d80`. No file in `src/`, `scripts/`, or `assets/`
    changed.
  - Dirty path classification at the start of the role: owned test paths and
    `plan.md` relevant and owned; `measure/runs/` generated and ignored by the
    commit. No unrelated user work was found. `plan.md` still holds this task
    `[~]` during the gate.
  - Failing-first table. Every new failure is an `AssertionError` for the
    intended reason. No suite failed to load. No `TypeError` occurred.
    | Command | Exit code | Counts | Duration |
    | --- | --- | --- | --- |
    | Unit-only (section 18) | 1 | 1 file failed, 11 passed; 1 failed, 282 passed, 283 total | 4.14 s |
    | `views-fix1-capacity-3d.browser.test.ts` alone | 1 | 1 failed, 3 passed, 4 total | 170.35 s |
  - The unit failure: the new `const floorY = 0;` pin in
    `views-fix2-floor.test.ts` (the 3D view still pins the feet below the
    rendered surface). The two amendment rows pass as contract record
    (FLOOR_SURFACE_Y 0.16, TOP 0.08 x scale 2).
  - The browser failure: the floor case at 1280x720,
    `labeled paladin feet on the 0.16 m surface: expected -0.16000000000000011
    to be >= -0.02` (about 0.16 m too low). The soul-separation, capacity, and
    chain-D cases pass. The frame `frames-fix1/paladin-3d-1280x720.png` shows
    head and torso only, confirming the wrong result.
  - Prettier passes on each new or edited test file. This role's browsers are
    stopped (the remaining Chrome processes belong to the advantage-mmorpg
    session).
  - The Red commit holds test files only. The plan lines are a second commit.
- [x] Task: Fix the review round 2 blocker, the paladin floor surface (Green, fix round 2 of 2). Commit `2aadf2ea`.
  Owned paths: `src/games/paladins-twin-soul/view/scene.ts` and `view/game.ts`. No Red test, no 2D file, no kit or
  host file changed. Base `e94f8ecb`. Log: `green-p2-fix2.log`.
  - Fixed: `FLOOR_SURFACE_Y` in `view/scene.ts` is the floor tile top (0.08 m, `TOP` in `assets/floor.ts`) times the
    scale of the floor pieces beside it (2): 0.16 m. `placePaladin` unprojects the feet onto that plane and places the
    root so the world box bottom is on it. The `floorMargin` workaround is gone: with the corrected oracle a 4 px margin
    (`FLOOR_MARGIN_PX`) keeps the whole figure in the scene band.
  - Per-file results (each alone, `timeout -k 10 300`, `--maxWorkers=1`, through `heavy-run.sh`; budget 150 s):
    | File | Exit | Counts | Seconds |
    | --- | --- | --- | --- |
    | `views-fix1-capacity-3d` | 0 | 4 passed | 109.67 |
    | `views-3d-layout-a` | 0 | 3 passed | 120.06 |
    | `views-3d-layout-b` | 0 | 5 passed | 117.87 |
    | `views-3d-play-a` | 0 | 3 passed | 164.44 (over budget under load) |
    | `views-3d-play-b` | 0 | 3 passed | 67.70 |
    | `views-fix1-flight` | 0 | 4 passed | 70.58 |
    | `views-fix1-qc` | 0 | 3 passed | 66.53 |
  - Other gates: unit-only exit 0 (283 passed); `tsc` Total errors 53, Owned errors 0; prettier clean on the owned files;
    QC 3D exit 0 over three layouts, `errors none`, `diagnostics none` (`green-fix2-qc-3d.log`). The 2D files did not change.
  - Frames (looked at: legs and feet stand on the tiles, seven souls separate), `frames-fix2/SHA256.txt` written last:
    `paladin-3d-1280x720.png` `fa09d27e4138ba12eb6da4c3008fbb26ae7db1ef2fda164c951b4f6f0f70f670`;
    `paladin-3d-390x844.png` `3f612bddbf6918ae956e7316f7d7a29e575dc0208c79756edcf7f5b48b00508f`;
    `paladin-souls-3d-1280x720.png` `2588b88800de3215e440a3463e90de4407b8c79bf1a009bb0c2b6fcc50e18ffe`;
    `paladin-souls-3d-390x844.png` `7e78499d655227381f2b5591ade6aa1399a6af58c4d5735d6cac56b3634c5600`;
- [x] Task: Fix the escalated round 3 finding, the paladin against the question card (Green, fix round 3). Commit `d5548c91`.
  Owned path: `src/games/paladins-twin-soul/view/game.ts` (`placePaladin`). No Red test, 2D file, kit file, or host file
  changed. Base `4df1dad0`. Log: `green-p2-fix3.log`.
  - Fixed: `placePaladin` places the feet on `FLOOR_SURFACE_Y`, projects the near-side bottom corners of the live world
    box (half a width in front of the center), and moves the screen target up until the whole figure clears the card top
    (the scene band bottom) by `CARD_CLEARANCE_PX` plus 1 px. It runs on every layout refresh, so a resize or a card
    relayout re-places it. The floor, `PALADIN_MIN_PX`, and the scene band checks hold at the same time (all pass).
  - Per-file results (each alone, `timeout -k 10 300`, `--maxWorkers=1`, through `heavy-run.sh`; budget 150 s; the load
    average was above 18 during the later files, one load hold in the log):
    | File | Exit | Counts | Seconds |
    | --- | --- | --- | --- |
    | `views-fix3-card` | 0 | 3 passed | 53.53 |
    | `views-fix1-capacity-3d` | 0 | 4 passed | 129.03 |
    | `views-3d-layout-a` | 0 | 3 passed | 159.08 (over budget under load) |
    | `views-3d-layout-b` | 0 | 5 passed | 160.82 (over budget under load) |
    | `views-3d-play-a` | 0 | 3 passed | 191.55 (over budget under load) |
    | `views-3d-play-b` | 0 | 3 passed | 118.17 |
    | `views-fix1-flight` | 0 | 4 passed | 114.78 |
    | `views-fix1-qc` | 0 | 3 passed | 64.04 |
  - Other gates: unit-only exit 0 (289 passed); `tsc` Total errors 53, Owned errors 0; prettier clean; QC 3D exit 0 over
    three layouts, `errors none`, `diagnostics none` (`green-fix3-qc-3d.log`).
  - Frames (looked at: shoes whole, tile between the feet and the card, seven souls separate), `frames-fix3/SHA256.txt`
    written last:
    `paladin-3d-1280x720.png` `18906c75c2642d66ba0e8885487058f4dba2ec1d51bd7e8bfe3090a06c4ddbbc`;
    `paladin-3d-390x844.png` `ebf437bec3466f91147b64c93dc2def63a2fb5a97caa55fa24a8ba9eb008d1a4`;
    `paladin-souls-3d-1280x720.png` `7334bbccc4a5a82bf7b94839d5b4aa5088ef161dd34eaf4860f3e7a27490ccba`;
    `paladin-souls-3d-390x844.png` `47cd4d023ad5d1f75fd849bea17db94213bc7f51b5b87e6a92c19cbfb9ec7491`;
- [x] Task: Acceptance remediation PA-1, the catalog scan of `tests/apk3d/i18n.test.ts` (Green). Commit `22e4d47d`.
  Cause: the overlay took an already hud-scoped `t`, so the scanner saw no scope call in `overlay.ts` and resolved the keys
  against the game root. Fix: `OverlayOptions` takes the game-scoped `i18n` and `overlay.ts` calls `i18n.scope('hud').t`
  (the pattern of Magic Defense); both callers (`view/game.ts`, `view2d/game.ts`) pass it. No catalog key added, no test
  changed, no student text changed. Base `2ad4922a`. Log: `green-p2-pa1.log`.
  - Results (each alone through `heavy-run.sh`): `tests/apk3d/i18n.test.ts` exit 0, 12 passed; unit-only exit 0, 297 passed;
    shared (pack-bindings, budget, imports, battle) exit 0, 120 passed; `views-3d-play-b` exit 0, 3 passed, 76.00 s;
    `views-2d-play-b` exit 0, 3 passed, 54.71 s; `tsc` Total errors 53, Owned errors 0; prettier clean.
- [x] Task: Send the report to the PM (Green). Handoff for Forge commit `c642d8f9`.
  Run `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node --import tsx
  scripts/apk-release.ts --check'`. When it lists stale models, run it with `--commit`.
  Run `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node --import tsx
  scripts/monorepo-handoff.ts --target <branch>'`. The PM names the branch.
  Send one status line to the PM. It names the Forge commit, the frames with SHA-256, and the
  handoff file. The PR session then rebuilds the game video, and the PM routes the cartridge sync.
  The handoff names the changed TwinSoulEvent set (gained `boltFired`, `shadeFaded`, `shadeDived`,
  `soulFreed`, `shadesScattered`; lost the monster events) and the removed monster fields
  (`monster`, `monsterIndex`, `heroTurn`, `MONSTER_KINDS`).
  - Green evidence (2026-12-03). HEAD `1e114727`. Logs: `green-pm-apk-release-check.log`,
    `green-pm-apk-release-commit.log`, `green-pm-handoff.log`.
  - Step 1, `apk-release.ts --check`: exit 0. It listed stale models "3D and 2D: bolt soul" and "2D only: (none)". Run with
    `--commit`: exit 0, "release of 1e11472: rebuilt 2 3D models, rendered 0 more 2D models", "wrote 11 packs; no version
    changed", `primary-chibi-2d` unchanged at 1.5.1, 0 changed output files, so the release committed nothing. The pack,
    sprite-parity, pack-bindings, and loader tests in the release worktree passed (26 files, 338 tests). The check also
    reported 72 stale RPG skin files (`rpg-skin.ts`, only built with `--skin`); this task did not build them.
  - Step 2, `monorepo-handoff.ts --target apk3d-port`: refused, exit 65. Exact text: `heavy-run: refused: PM rule 11-10 03:20: no
    local Primary Next build on this machine (tower)`. I did not work around it. No handoff file exists.
  - Status line for the PM: Paladin's Twin Soul Phase 2 accepted. Forge commit 1e114727edcee879ace3635647ec4ca8b55f1981 (branch game-paladin-views). Frames (frames-fix3/): paladin-3d-1280x720.png sha256 18906c75c2642d66ba0e8885487058f4dba2ec1d51bd7e8bfe3090a06c4ddbbc; paladin-3d-390x844.png sha256 ebf437bec3466f91147b64c93dc2def63a2fb5a97caa55fa24a8ba9eb008d1a4; paladin-souls-3d-1280x720.png sha256 7334bbccc4a5a82bf7b94839d5b4aa5088ef161dd34eaf4860f3e7a27490ccba; paladin-souls-3d-390x844.png sha256 47cd4d023ad5d1f75fd849bea17db94213bc7f51b5b87e6a92c19cbfb9ec7491. Handoff file: none (monorepo-handoff.ts to apk3d-port was refused by heavy-run.sh). TwinSoulEvent set gained boltFired, shadeFaded, shadeDived, soulFreed, shadesScattered and lost the monster events; removed monster fields: monster, monsterIndex, heroTurn, MONSTER_KINDS. PR session: rebuild the game video; PM: route the cartridge sync.
  - Green evidence 2 (2026-12-03, after the PM decision of 12:45 to run the script directly). Logs:
    `green-pm-handoff-run.log`, `green-pm-handoff-run2.log`. HEAD before the run `246c34e0`. The script ran without heavy-run
    and wrote nothing (no handoff file, no change in the monorepo).
  - Run 1, `node --import tsx scripts/monorepo-handoff.ts --target apk3d-port`: exit 1. Exact error: `Error: no monorepo checkout at
    /home/daniebo/Desktop/forge-worktrees/reading-advantage-monorepo-3d` (the default of `defaultMonorepo` in
    `scripts/monorepo-paths.ts`; that folder does not exist).
  - Run 2, with the documented option `--monorepo /home/daniebo/Desktop/reading-advantage-monorepo` (the only monorepo checkout):
    exit 1. Exact error: `fatal: ambiguous argument 'apk3d-games-port': unknown revision or path not in the working tree.`
    (from `git log -n 2000 --format=%h%x09%s apk3d-games-port`, `syncLog`, line 399). `git branch -a --list '*apk3d*'` in that
    checkout lists no branch, and `git log apk3d-port` fails the same way. The port branch is not in the checkout, so the handoff
    cannot read the last sync. I stopped there.
  - Needed from the owner: the monorepo checkout of the port branch (`$MONOREPO_WORKTREE`, default
    `../reading-advantage-monorepo-3d`) and its branch name for `--branch` (default `apk3d-games-port`).
  - Release result recorded before: `apk-release.ts --commit` exit 0, "rebuilt 2 3D models" (bolt, soul), no version changed,
    `primary-chibi-2d` unchanged at 1.5.1, 0 changed output files.
  - Status line for the PM: Paladin's Twin Soul Phase 2 accepted. Forge commit 1e114727edcee879ace3635647ec4ca8b55f1981 (branch
    game-paladin-views). Frames (`frames-fix3/`, `SHA256.txt`): paladin-3d-1280x720.png sha256
    18906c75c2642d66ba0e8885487058f4dba2ec1d51bd7e8bfe3090a06c4ddbbc; paladin-3d-390x844.png sha256
    ebf437bec3466f91147b64c93dc2def63a2fb5a97caa55fa24a8ba9eb008d1a4; paladin-souls-3d-1280x720.png sha256
    7334bbccc4a5a82bf7b94839d5b4aa5088ef161dd34eaf4860f3e7a27490ccba; paladin-souls-3d-390x844.png sha256
    47cd4d023ad5d1f75fd849bea17db94213bc7f51b5b87e6a92c19cbfb9ec7491. Handoff file: none yet (the monorepo checkout of the port
    branch is missing, see run 2). Release: no pack version changed, primary-chibi-2d 1.5.1. TwinSoulEvent set gained boltFired,
    shadeFaded, shadeDived, soulFreed, shadesScattered and lost the monster events; removed monster fields: monster,
    monsterIndex, heroTurn, MONSTER_KINDS.
  - Green evidence 3 (2026-12-03, PM decision of 13:40). HEAD `c642d8f9` at the start. Run without heavy-run, nothing written
    in the monorepo: `node --import tsx scripts/monorepo-handoff.ts --monorepo /home/daniebo/Desktop/reading-advantage-monorepo
    --branch forge/filled-shelves-sync --target master --forge-commit c642d8f9139637381bc85bbf38d2585f20b060d5`. Exit 0. Output
    log: `green-pm-handoff-run3.log` (197 lines). It wrote `out/monorepo-sync/handoff-c642d8f9.md` (ignored by git); the copy
    `measure/runs/game_paladins_twin_soul_rebuild_20261029/handoff-c642d8f9.md` is untracked.
  - What the handoff says: last sync `e840d9d54` ("sync from Forge 623e7b5d"); 111 Forge commits since, in classes 37 fix, 11
    feature, 2 release, 61 other (the 11 feature commits include `c1aa437a`; the handoff asks the owner during a freeze); 3D
    pack `chapel` new 1.0.0 (bolt, soul, specter, stained-glass-window, wraith); 2D pack `primary-chibi-2d` 1.3.0 -> 1.5.1;
    `missile-defense` new 1.0.0; the Paladin game is in the games to check. Warning inside the handoff: its embedded read-only
    `monorepo-sync.ts --check` printed a stack trace (`monorepo-sync.ts:228`) after extracting `/tmp/forge-sync-F5r5mO`, so that
    check has no result; the handoff text is complete otherwise.
  - Release result recorded before: `apk-release.ts --commit` exit 0, rebuilt 2 3D models (bolt, soul), no pack version changed,
    `primary-chibi-2d` unchanged at 1.5.1, 0 changed output files.
  - Frames: `frames-fix3/` with `SHA256.txt` (hashes in the status line).
  - Status line for the PM: Paladin's Twin Soul Phase 2 accepted. Forge commit c642d8f9139637381bc85bbf38d2585f20b060d5 (branch game-paladin-views). Handoff file: out/monorepo-sync/handoff-c642d8f9.md (copy: measure/runs/game_paladins_twin_soul_rebuild_20261029/handoff-c642d8f9.md). Frames (frames-fix3/, SHA256.txt): paladin-3d-1280x720.png sha256 18906c75c2642d66ba0e8885487058f4dba2ec1d51bd7e8bfe3090a06c4ddbbc; paladin-3d-390x844.png sha256 ebf437bec3466f91147b64c93dc2def63a2fb5a97caa55fa24a8ba9eb008d1a4; paladin-souls-3d-1280x720.png sha256 7334bbccc4a5a82bf7b94839d5b4aa5088ef161dd34eaf4860f3e7a27490ccba; paladin-souls-3d-390x844.png sha256 47cd4d023ad5d1f75fd849bea17db94213bc7f51b5b87e6a92c19cbfb9ec7491. Release: no pack version changed in the Forge release, primary-chibi-2d 1.5.1. TwinSoulEvent set gained boltFired, shadeFaded, shadeDived, soulFreed, shadesScattered and lost the monster events; removed monster fields: monster, monsterIndex, heroTurn, MONSTER_KINDS. PR session: rebuild the game video; PM: route the cartridge sync.
- [x] Task: Pin the 3D paladin clear of the question card (Red, fix round 3 of 1, wrong-result exception for A-F12/C-F3). Test commit: `d70b52ef`. Plan commit: (this commit, `0500fd06`).
  Owned paths: `tests/games/paladins-twin-soul/` (new `views-fix3-card.test.ts`, new `views-fix3-card.browser.test.ts`, edits `layout-spec.ts` and `live-geometry.ts`) and this plan. No file in `src/`, `scripts/`, or `assets/` changes.
  Findings pinned: Review A F12 = Review C F3 remainder (the blocker; the 4 px margin in `view/game.ts` places the feet at the scene band bottom at the box centre depth, and the projected box check samples four corners at that one depth, so the near side of the shoes projects lower than the test sees; the frames show the shoe bottoms cut flat at the card top at 1280x720 and the figure cut at the belt at 390x844). A-F5, A-F6, A-F10, A-F11, C-F6, C-F7 stay debt as directed and are not pinned here.
  Spec amendment (Reviews A and C round 3): `CARD_CLEARANCE_PX = 4` in `layout-spec.ts`. The projected paladin bottom stays above the live question card top by at least this clearance, in CSS px, at every playable size in the 3D renderer. The card overlap check uses the full-box extent, not the center-depth box.
  - Red evidence (2026-12-03, measure-mid-red, model `muse-spark-1.3-contributor`). Phase base: `d724661f709a38c3c4cb6f61661a340e045cd5e8`. Role base: `ea6f6971e0d518e62a3a21dd39945b2805682747` (HEAD confirmed at role start). Test commit: `d70b52ef`. No file in `src/`, `scripts/`, or `assets/` changed.
  - Dirty path classification at the start of the role: owned test paths, `plan.md`, and the harness/layout helpers relevant and owned; `measure/runs/` generated and ignored by the commit. No unrelated user work was found. `plan.md` held this task `[~]` during the gate.
  - Failing-first table. Every new failure is an `AssertionError` naming the overlap in px. No suite failed to load. No `TypeError` occurred. No run timed out (`timeout -k 10 300` for the browser file).
    | Command | Exit code | Counts | Duration | Log |
    | --- | --- | --- | --- | --- |
    | Unit-only (section 18, browser files excluded) | 0 | 13 files passed, 289 passed | ~3 s | `red-p2-fix3-unit.log` |
    | `views-fix3-card.browser.test.ts` alone | 1 | 3 failed, 3 total | 60.46 s | `red-p2-fix3-card-browser.log` |
  - The browser failures (all at the clearance assertion, line 137): 1280x720 overlap 23.3 px (bottom 667.3 px against card top 644.0 px); 390x844 overlap 23.1 px (bottom 791.1 px against card top 768.0 px); 320x568 overlap 20.0 px (bottom 512.0 px against card top 492.0 px). Each names the overlap in px against the 4 px floor.
  - The kept checks all hold at every size: feet on `FLOOR_SURFACE_Y` within `FLOOR_TOL_M` (world and projected line), `PALADIN_MIN_PX`, and the scene band on the center-depth extent. The three hold at 320x568 too, so no stop-and-report was needed.
  - Pass at Red, with the mutation each row catches: the full-box unit rows (affine equality, perspective widening; catch a helper that still samples one depth); the teardown count 13 to 14 and the bounded card-mount poll (catch a browser file that skips the V15 contract).
  - Prettier passes on each new or edited test file. This role's browsers are stopped (0 stray Chromium profiles after the run).
  - The Red commit holds test files only. The plan and metadata lines are a second commit.

- [x] Task: Run the Phase 2 adversarial mutation pass (adversarial testing). Test commit: `b26db2c3`. Plan commit: (this commit).
  Owned paths: `tests/games/paladins-twin-soul/` (new `views-qc.adversarial.test.ts`, new
  `views-stress.adversarial.browser.test.ts`, edit `views-browser-teardown.test.ts`) and this plan.
  No file in `src/`, `scripts/`, or `assets/` changes.
  Method: test-strategy.md section 17. One mutation at a time on an isolated worktree
  (`/home/daniebo/Desktop/forge-worktrees/paladin-adv`, detached at `8e80aea8`). Each run goes through
  `heavy-run.sh` with `HEAVY_MIN_AVAIL_MB=1500`. The mutated file is restored with `git checkout`
  after each run. The main worktree was never mutated. Browser files ran alone with
  `timeout -k 10 300` and `--maxWorkers=1`.
  - Mutation table (28 of 29 mutations run; P2-M15 skipped with a reason). A mapped row turned red
    (19 distinct mutations):
    P2-M1, P2-M2 (V1), P2-M3, P2-M4, P2-M5 (V2), P2-M6 (V3), P2-M7, P2-M8 (V5), P2-M9, P2-M10 (V4),
    P2-M12 (V6), P2-M14 (V9), P2-M16 (V9), P2-M20 (V10), P2-M22 (V10), P2-M27 (V11 live), P2-M28
    (V14), P2-M29 (V12), P2-M24 (V15).
  - Survivors. No mapped row turned red. The table names the new pin and the result.
    | Mutation | Row | Why no row caught it | New pin | Result |
    | --- | --- | --- | --- | --- |
    | P2-M11 the layout ignores the text scale | V4, V6, V7 | the HUD cap is checked with `<=`, so a HUD band that never grows at 150 percent passes | `views-qc.adversarial.test.ts` | red under the mutation |
    | P2-M13 the shade tag clips with an ellipsis | V6 | the live row reads the tag font size only | `views-stress.adversarial.browser.test.ts` | red under the mutation |
    | P2-M17 a shade button has no accessible name | V9, V11 | the row reads `aria-label ?? textContent`, so the visible tag serves as the name | `views-stress.adversarial.browser.test.ts` | red under the mutation |
    | P2-M19 resume rebuilds the wave | V7, V8 | the row compares the shade ids only; a rebuilt wave keeps the ids but loses the faded state | `views-stress.adversarial.browser.test.ts` | not proven: the pin fails on elapsed time only (debt A-F13) |
    | P2-M23 the shade actors are not re-placed on a refresh | V7 | the zone rule only asks the projected content to lie inside the scene rect | `views-stress.adversarial.browser.test.ts` | red under the mutation at the formation-slot assertion (349.19 px against the 8 px tolerance) |
    | P2-M25 the term enters the DOM through `innerHTML` | V11 | the demo stories hold plain words, so the innerHTML sink creates no element | `views-stress.adversarial.browser.test.ts` | red under the mutation |
    | P2-M26 the QC player logs the wrong strike | V13 | the row scans the player body for two `throw` calls and for the words `wrong` and `captor` | `views-qc.adversarial.test.ts` | red under the mutation |
    | P2-M27 `dispatch(null)` throws a `TypeError` | V13 | the V13 unit file never calls `dispatch`; only the live V11 file does | `views-qc.adversarial.test.ts` | red under the mutation |
    | P2-M18 the cover does not block the pointer | V8 | the cover has two guards: the cover element takes the pointer and the game pauses under it (`src/apk3d/factory/mount.ts` `apply()`). Removing one guard leaves the behaviour unchanged | none | not a product defect |
    | P2-M21 the diver stays at the paladin | V10 | the product restores the diver twice (the tween end and the final position copy), and the next refresh places the shades again. The V10 row compares the faded shade, not the diving shade | the new dive case in `views-stress.adversarial.browser.test.ts` pins the visible return | green (two guards) |
  - The two survivor pins of the resize storm were confirmed one at a time on a fresh isolated worktree
    at `aea9451a`, each with `vitest -t "ten resizes inside one second"` alone (`timeout -k 10 300`,
    `--maxWorkers=1`, through `heavy-run.sh`), each mutation applied alone:
    | Mutation | Exit | Assertion that failed | Seconds |
    | --- | --- | --- | --- |
    | P2-M19 | 1 | the elapsed-time assertion (`labeled ten resizes take under two seconds`, 2308 ms against the 2000 ms bound); the faded-state assertion never ran | 51 |
    | P2-M23 | 1 | the formation-slot assertion (`the shade actors reach their slots`, 349.19 px against the 8 px tolerance) | 118 |
    The P2-M19 pin therefore does not prove its mutation: it fails on elapsed time only. The elapsed-time
    bound of the pin is load dependent and stays debt A-F13. No test file changed in this confirmation.
  - P2-M15 (the 2D buttons place from the nominal game size) was skipped. The 2D view resizes the
    Phaser buffer to the live canvas rect on every refresh (`view2d/game.ts` `resizeCanvas()`), so the
    fault has no single-mutation form in this code. The live V9 row compares the buffer with the
    rendering size, and the P2-M14 mutation of the same code path is red.
  - Per-file results (each alone, `timeout -k 10 300`, `--maxWorkers=1`, through `heavy-run.sh`):
    | File or scope | Exit | Counts | Seconds |
    | --- | --- | --- | --- |
    | unit-only (section 18) at HEAD | 0 | 14 files passed, 297 passed | 3.10 |
    | `views-qc.adversarial.test.ts` alone at HEAD | 0 | 5 passed | 0.80 |
    | `views-stress.adversarial.browser.test.ts` alone at HEAD | 0 | 3 passed | 82.23 |
    | type check (`tsc --noEmit`) | 2 | 53 total errors (the section 19 baseline), 0 owned errors | 60 |
  - Mutation runs: each unit run took 0.59 s to 0.85 s; each browser run took 17.96 s to 138.24 s.
    Every killed mutation exited 1 with an `AssertionError`. Every survivor exited 0. The full table
    is in `measure/runs/game_paladins_twin_soul_rebuild_20261029/adversarial-8e80aea8-mutations.json`.
  - No production defect was found. Every new test passes at HEAD. Each mutation that the new tests
    catch is a gap in a mapped row, not a wrong result. The P2-M19 pin does not yet prove its mutation
    (debt A-F13).
  - Known coupling: `views-qc.adversarial.test.ts` transpiles the shipped `dispatch` body and runs it
    with a null command. A later refactor that moves the guard into a helper needs the pin updated.
  - The browser file count in `views-browser-teardown.test.ts` moves from 14 to 15 for the new file.
  - Prettier passes on each new or edited test file. The isolated worktree was removed at the end of
    the role (`git worktree remove`, then `git worktree prune`). No stray Chromium or Vite process
    remains.
  - The test commit holds test files only. This plan line is a second commit.
- [x] Task: Closeout prep (RA-PT-3): merge game-md-views, regenerate facts, doctor. Merge `7da80a53`, facts `03a427b3`.
  Base `1a6a0a9c`; `game-md-views` head `f5b30f32` (it holds master). Log: `green-closeout-prep.log`. Nothing merged into master.
  - Merge conflicts: one, `measure/generated/status.md` (a shared generated file): resolved with the `game-md-views` side
    (`git checkout --theirs`), then regenerated. `measure/generated/*` and the Magic Defense plan merged without a conflict.
    No Paladin-owned path, kit file, product file, or test conflicted, and the merge changed no file under `src/`, `tests/`,
    `assets/`, or `scripts/` of this branch. No product or test edit.
  - `./measure/generate.sh` ("Generated 4 Measure facts"); `measure/generated/architecture.json`, `asset-inventory.json`,
    `status.md` committed alone in `03a427b3`.
  - `./measure/doctor.sh --structural-only` exit 1, three errors (`green-closeout-doctor.log`): (1)
    `measure/tracks/game_magic_defense_rebuild_20261029/plan.md: in_progress track has no unchecked task` (owner: the Magic
    Defense closeout); (2) the same for `game_paladins_twin_soul_rebuild_20261029/plan.md` (known; this track's closeout clears
    it); (3) `measure/archive/chibi_sprouts_redesign_20261123/spec.md: broken local link ../../../out/storytime-review/muse-cast/
    teacher-kim-sheet.png` (known; the file exists only in the main checkout, owner: the sprouts redesign track). The registry
    link of this track raised no error.
  - Checks after the merge (each once through `heavy-run.sh`): unit-only exit 0, 14 files, 297 passed, 3.14 s; `tests/apk3d`
    (browser files excluded) exit 0, 35 files, 555 passed, 2 skipped, 6.09 s; `tsc` Total errors 53, Owned errors 0;
    `views-fix3-card` exit 0, 3 passed, 53.86 s; `views-3d-play-b` exit 0, 3 passed, 85.01 s; `views-2d-play-b` exit 0, 3 passed,
    52.15 s. No process of mine is left running.
