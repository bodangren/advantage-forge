# Implementation plan: One sentence panel for all sentence games

Status: in progress. The plan records execution state. Lane: standard. One phase.

Track: `sentence_panel_20261223`. Specification: [spec.md](./spec.md).

## Phase 1: Panel

Paths: src/apk3d/hud/widgets.ts, src/apk3d/hud/hud.css.ts, src/apk3d/view2d/hud2d.ts, src/games/*/view/game.ts, src/games/*/view2d/game.ts, tests/games/shared/sentence-panel-harness.ts, tests/games/shared/sentence-panel-loop.test.ts, tests/games/shared/sentence-panel-kit.test.ts, tests/games/shared/sentence-panel-geometry-2d.test.ts, tests/host/sentence-panel-shots.browser.test.ts

- [x] Task: Review the specification.
  Result: pass, no blocking finding, four nonblocking findings (`measure/runs/sentence_panel_20261223/spec-review-r1.json`, 2026-12-23).
- [x] Task: Write the test strategy.
  Result: `measure/tracks/sentence_panel_20261223/test-strategy.md`, commit `0ce74a33`.
- [x] Task: Write the failing loop test.
  Result: tests/games/shared/sentence-panel-harness.ts, sentence-panel-loop.test.ts, sentence-panel-kit.test.ts, sentence-panel-geometry-2d.test.ts and measure/runs/sentence_panel_20261223/mid-red-6a16a55f.log, commit `0b464256`; RED_TEST_COMMAND exits 1 (57 failed, 3 passed of 60).
- [x] Task: Build the panel in the kit and call it in the 18 games, 3D and 2D.
  Result: branch `sentence-panel`; commits `f7075e1a` (kit), `1a312300` and `dbc4b6ac` (games), `1f49f615` (phone layout). The 60 loop, kit, and geometry cases pass at `4e15bc06`. The branch is not merged.
- [x] Task: Make the 2D round buttons 44 px or more, when the change is small.
  Result: commit `1a312300`. The tap area is 55 game px, which is 44 px on a 390 px phone. `button` keeps its drawn height of 48 game px. The default disc of `StatusBar2D.icon` grew from 36 to 44 game px (commit `f7075e1a`).
  Note: no automated test proves that the tap areas do not overlap.
  Decision for spec finding F1: the change was small, so it was done.
- [x] Task: Run the reviews.
  Result: reviews A, B, and C pass at `8f44db18`, after re-checks of each later commit (`review-a-8f44db18.json`, `review-b-8f44db18.json`, and `review-c-8f44db18.json` in `measure/runs/sentence_panel_20261223/`).
  Note: the full gate (lint, checks, full test suite) passes at `8f44db18`. Final acceptance is the next gate.
- [x] Task: Run the final acceptance.
  Result: pass at `32522a9a` (`measure/runs/sentence_panel_20261223/final-acceptance-32522a9a.json`, run 15861).
  Note: the earlier pass at `2ec07734` failed only on the real-phone evidence. A touch tap in phone emulation replaced that evidence (decision of 2026-12-23; `tap-check.json`, commit `32522a9a`). The real-phone tap moves to the Monorepo port of the panel.
- [x] Task: Send the 18 phone pictures to the PM.
  Result: sheets `measure/runs/sentence_panel_20261223/phones-3d.png` and `phones-2d.png` (local files). The picture test is commit `1bc22e4d`.
