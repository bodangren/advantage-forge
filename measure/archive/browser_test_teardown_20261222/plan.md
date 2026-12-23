# Implementation plan: browser tests close their browser

Status: done (2026-12-23). The plan records execution state. Lane: light. One phase.

Track: `browser_test_teardown_20261222`.

Source: request from the PM, 2026-12-22. Some browser tests leave a browser open after they end.

## Start point

- The branch `measure/md-views-browser-teardown-6719` (commit `ef2aa1be`) is on `master`. Checked 2026-12-22 with `git merge-base --is-ancestor`.
- That commit gives a verified cleanup helper: `tests/games/magic-defense/browser-teardown.ts`.
- The test of the helper is `tests/games/magic-defense/views-browser-teardown.test.ts`.
- Run the full suite as the [test-run note](../../workflow.md) says.

## Phase 1: Teardown

- [x] Task: List each test that starts a browser, and mark each test that can leave the browser open.
  - Result: commit `88fca9b6` (merge `1ae9a4cb`). It changes 8 test files in `tests/games/magic-defense/`.
- [x] Task: Make each browser test close its browser when it passes, fails, or reaches its time limit.
  - Result: commit `88fca9b6` (merge `1ae9a4cb`). The peak is 1 renderer process for each test file.
- [x] Task: Run the full suite, and record that no browser process from the run stays alive.
  - Evidence, checked 2026-12-23: the full suite passed in the gate run of `sentence_panel_20261223` at `8f44db18`, which holds commit `88fca9b6` (`measure/runs/sentence_panel_20261223/final-acceptance-32522a9a.json`).
  - Evidence: the measured full run at `05c998e9` had a peak of 1 Chrome renderer process (`measure/runs/sentence_panel_20261223/jr-green-full-suite.log`). That run also recorded test failures; the peak count is the only result used here.
  - Evidence: a process check at 19:20 on 2026-12-23, after these runs, found no headless Chrome process. A check at 19:21 found only the headless browser of a `forge render` that started at 19:20:46.
