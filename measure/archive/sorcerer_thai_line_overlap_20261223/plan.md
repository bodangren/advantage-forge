# Implementation plan: Sorcerer Ziggurat 2D, the Thai line covers the middle word card

Status: done (2026-12-23). The plan records execution state. Lane: light. One phase.

Track: `sorcerer_thai_line_overlap_20261223`.

Source: found 2026-12-23. Screenshot: `out/apk3d-shots/sorcerer-ziggurat/landscape-2d/05-first.png`.

Covered by `sentence_panel_20261223`.

## Phase 1: Layout fix

- [x] Task: In the 2D view of Sorcerer Ziggurat, keep the Thai line clear of the middle word card.
  - Evidence: merge `086c96d2` (`sentence_panel_20261223`).
  - Evidence: `tests/games/shared/sentence-panel-geometry-2d.test.ts` checks the 2D view at 844 x 390 (landscape) and 390 x 844 (portrait). Both cases passed on 2026-12-23 at 19:21. The test uses the scene geometry of the test harness, not a browser picture.
  - Evidence: `measure/runs/sentence_panel_20261223/phones-2d.png` (local file) shows the portrait phone view with the Thai line clear of the word cards. No picture shows the landscape view.
