# Implementation plan: browser tests close their browser

Status: planned. The plan records execution state. Lane: light. One phase.

Track: `browser_test_teardown_20261222`.

Source: request from the PM, 2026-12-22. Some browser tests leave a browser open after they end.

## Start point

- The branch `measure/md-views-browser-teardown-6719` (commit `ef2aa1be`) is on `master`. Checked 2026-12-22 with `git merge-base --is-ancestor`.
- That commit gives a verified cleanup helper: `tests/games/magic-defense/browser-teardown.ts`.
- The test of the helper is `tests/games/magic-defense/views-browser-teardown.test.ts`.
- Run the full suite as the [test-run note](../../workflow.md) says.

## Phase 1: Teardown

- [ ] Task: List each test that starts a browser, and mark each test that can leave the browser open.
- [ ] Task: Make each browser test close its browser when it passes, fails, or reaches its time limit.
- [ ] Task: Run the full suite, and record that no browser process from the run stays alive.
