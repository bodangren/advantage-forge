# Implementation plan: test drift on master

Status: in progress. One phase. Light card.

Track: `test_drift_master_20261130`. The card is open on 2026-11-30.
The owner is the build session on `master`. The board allows two In progress tracks.
Magic Defense is the other one.

Rules: one full-suite run before changes and one after changes. Every test run goes through
`heavy-run.sh`. No test is deleted or weakened. `src/games/magic-defense/` stays untouched.
Commit by explicit path. Other sessions share this checkout and the git index.

## Phase 1: Name the failures and make the gate read true

- [x] Task: Run the full suite before any change. Write the exact failed files and failed tests,
  one cause per test, and one owner per test into `baseline.md`.
  Commit: `4b1b7337`; path `measure/archive/test_drift_master_20261130/baseline.md`.
  Command: `timeout -k 30 1800 env HEAVY_MIN_AVAIL_MB=1500 bash
  /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node
  node_modules/vitest/vitest.mjs run --maxWorkers=1'`.
  Result: exit 1; 9 failed files, 27 failed tests, 3743 passed, 29 skipped, 3799 total;
  881.71 s. Log: `measure/runs/test_drift_master_20261130/baseline-vitest.log`.
- [x] Task: Fix each Forge-owned cause in the smallest way. Update a pinned list only for a
  deliberate, accepted change and cite the commit that made it. Restore a missing file only when
  Forge owns it. Record each commit and path under this task.
  - Commit `4b1b7337`: five render-option test files now resolve `heavy-run.sh` one folder above
    the repo, not two. Paths: `tests/render-options.test.ts`,
    `tests/render-options.validation.test.ts`, `tests/render-options.validation-r2.test.ts`,
    `tests/render-options.adversarial-r2.test.ts`,
    `tests/render-options.adversarial-r3.test.ts`. Fourteen failures cleared.
  - Commit `762650a8`: `tests/proportion-cast-options.test.ts` hashes the run fixture, not the
    whole `out/` tree. The test ran 674669 ms on two whole-tree hashes per case; the focused file
    now passes in 10 s with the two files. One failure cleared.
  - Commit `762650a8`: the two new Quest shelves are settled. `scenes/maps/quest-hero-home.ts`
    gains one scroll on the shelf; `scenes/maps/quest-healer-clinic.ts` puts three vials on the
    measured board tops 0.8025 and 1.1125. The shelves came from accepted commits `1a7c2a52`
    and `3b29b765` of the scene additions card. `tests/games/filled-shelves.test.ts` adds both
    maps to the frozen count table. Three failures cleared.
  - Focused evidence: `measure/runs/test_drift_master_20261130/focused-render-options.log`,
    `focused-render-options-retry.log`, `focused-proportion-shelves.log`. One render test hit a
    transient Vite 504 under concurrent load in the first focused run and passed in the retry in
    8 s. No test was changed for that event.
- [x] Task: Record each cause owned by Workbooks or another project in `baseline.md` with the
  request the owner must act on. Do not edit their material. Add one `measure/tech-debt.md` row
  per cause when no skip row exists. Name that row in a visible skip.
  Commit: `23d08a5f`; paths `tests/storytime-book-pictures.test.ts`,
  `tests/storytime-cover-specs.test.ts`, `measure/tech-debt.md`.
  Eight Workbooks picture-list tests use the existing TD-40 row, updated in place to hold the v7
  SHA and the owner request. The row stays at 50 lines as the context budget requires. One cover
  brief test uses the new TD-69 row. The two requests are in `baseline.md`, ready for the PM.
- [x] Task: Inspect TD-54 and the test it names. Say whether the test hangs on a loop. Fix the
  loop if Forge owns the code, otherwise keep the debt row and record the reason.
  Commit: `23d08a5f`; paths `measure/archive/test_drift_master_20261130/baseline.md`,
  `measure/tech-debt.md`. The loop is bounded over four inherited view names. Each render uses
  `--fast` and the test states a 600 s timeout. The recorded timeouts came from build-slot
  waits, not from a renderer loop that runs after the test ends. No third timeout in this run.
  TD-54 stays open with the new observation.
- [x] Task: Run the full suite again. Record the before count and the after count with both logs.
  Mark every task `[x]` with its commit and path.
  Code state: `23d08a5f`. Log: `measure/runs/test_drift_master_20261130/final-vitest.log`.
  Result: exit 0; 0 failed files, 270 passed files, 4 skipped files; 0 failed tests, 3761 passed,
  38 skipped, 3799 total; 284.36 s. No new failure. The suite is green with nine visible skips
  that name TD-40 and TD-69.
- [x] Task: Close the card. Move it to `measure/archive/`. Add its line under
  `## Archived Tracks` in `measure/tracks.md`. Run `./measure/generate.sh` and
  `./measure/doctor.sh`. Commit by explicit path.
  Commits: `af17b879` (archive move, registry line, debt links) and `64916504` (old path removed).
  Paths: `measure/archive/test_drift_master_20261130/`, `measure/tracks.md`, `measure/tech-debt.md`.
  `./measure/generate.sh` exits 0 and prints "Generated 4 Measure facts"; `./measure/doctor.sh`
  exits 0 and prints "Measure doctor found no structural errors". The generated files have no
  diff from this card.

## Evidence

- Before count: 9 failed files, 27 failed tests, 3743 passed, 29 skipped, 3799 total.
  `measure/runs/test_drift_master_20261130/baseline-vitest.log`.
- After count: 0 failed files, 270 passed files, 4 skipped files; 0 failed tests, 3761 passed,
  38 skipped, 3799 total. `measure/runs/test_drift_master_20261130/final-vitest.log`.
- The nine added skips are the eight TD-40 Workbooks tests and the one TD-69 cover brief test.
  The 18 tests that moved from failed to passed are the Forge-owned fixes above.
- `measure/runs/test_drift_master_20261130/focused-*.log` holds the focused runs.
