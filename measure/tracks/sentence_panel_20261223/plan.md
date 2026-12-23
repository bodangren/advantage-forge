# Implementation plan: One sentence panel for all sentence games

Status: in progress. The plan records execution state. Lane: standard. One phase.

Track: `sentence_panel_20261223`. Specification: [spec.md](./spec.md).

## Phase 1: Panel

Paths: src/apk3d/hud/widgets.ts, src/apk3d/hud/hud.css.ts, src/apk3d/view2d/hud2d.ts, src/games/*/view/game.ts, src/games/*/view2d/game.ts, tests/games/shared/sentence-panel-harness.ts, tests/games/shared/sentence-panel-loop.test.ts, tests/games/shared/sentence-panel-kit.test.ts, tests/games/shared/sentence-panel-geometry-2d.test.ts, tests/host/sentence-panel-shots.browser.test.ts

- [ ] Task: Review the specification.
  Note: waits for a review route (none open on 2026-12-23 morning; PM order: the loop test starts now, the review must pass before the panel code merges).
- [x] Task: Write the test strategy.
  Result: `measure/tracks/sentence_panel_20261223/test-strategy.md`, commit `0ce74a33`.
- [x] Task: Write the failing loop test.
  Result: tests/games/shared/sentence-panel-harness.ts, sentence-panel-loop.test.ts, sentence-panel-kit.test.ts, sentence-panel-geometry-2d.test.ts and measure/runs/sentence_panel_20261223/mid-red-6a16a55f.log, commit `0b464256`; RED_TEST_COMMAND exits 1 (57 failed, 3 passed of 60).
- [~] Task: Build the panel in the kit and call it in the 18 games, 3D and 2D.
- [ ] Task: Make the 2D round buttons 44 px or more, when the change is small.
- [ ] Task: Run the reviews.
- [ ] Task: Send the 18 phone pictures to the PM.
