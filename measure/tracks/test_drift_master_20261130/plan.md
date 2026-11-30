# Implementation plan: test drift on master

Status: in progress. One phase. Light card.

Track: `test_drift_master_20261130`. The card is open on 2026-11-30.
The owner is the build session on `master`. The board allows two In progress tracks.
Magic Defense is the other one.

Rules: one full-suite run before changes and one after changes. Every test run goes through
`heavy-run.sh`. No test is deleted or weakened. `src/games/magic-defense/` stays untouched.
Commit by explicit path. Other sessions share this checkout and the git index.

## Phase 1: Name the failures and make the gate read true

- [~] Task: Run the full suite before any change. Write the exact failed files and failed tests,
  one cause per test, and one owner per test into `baseline.md`.
  Command: `timeout -k 30 1800 env HEAVY_MIN_AVAIL_MB=1500 bash
  /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node
  node_modules/vitest/vitest.mjs run --maxWorkers=1'`.
  Log: `measure/runs/test_drift_master_20261130/baseline-vitest.log`.
- [ ] Task: Fix each Forge-owned cause in the smallest way. Update a pinned list only for a
  deliberate, accepted change and cite the commit that made it. Restore a missing file only when
  Forge owns it. Record each commit and path under this task.
- [ ] Task: Record each cause owned by Workbooks or another project in `baseline.md` with the
  request the owner must act on. Do not edit their material. Add one `measure/tech-debt.md` row
  per cause when no skip row exists. Name that row in a visible skip.
- [ ] Task: Inspect TD-54 and the test it names. Say whether the test hangs on a loop. Fix the
  loop if Forge owns the code, otherwise keep the debt row and record the reason.
- [ ] Task: Run the full suite again. Record the before count and the after count with both logs.
  Mark every task `[x]` with its commit and path.
- [ ] Task: Close the card. Move it to `measure/archive/`. Add its line under
  `## Archived Tracks` in `measure/tracks.md`. Run `./measure/generate.sh` and
  `./measure/doctor.sh`. Commit by explicit path.

## Evidence

- Before count: pending the first run.
- After count: pending the second run.
- Baseline log: `measure/runs/test_drift_master_20261130/baseline-vitest.log`.
- Final log: `measure/runs/test_drift_master_20261130/final-vitest.log`.
