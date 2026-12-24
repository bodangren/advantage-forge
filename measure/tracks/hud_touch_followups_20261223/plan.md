# Implementation plan: HUD touch follow-ups

Status: in progress. The plan records execution state. Lane: standard, because the change is under `src/`. One phase.

Note: the code is built in the worktree `../advantage-forge-hud` (branch `hud-touch`). It merges after `sdf_union_interior_20261223` is archived.

Track: `hud_touch_followups_20261223`.

Evidence: `measure/runs/sentence_panel_20261223/tap-check.json`. The check used Haunted Library on a 390 px phone.

Note: no automated test checks tap-area overlap across the 18 sentence games (finding FA-2 of the sentence panel final acceptance).

## Phase 1: Touch targets [phase_base_sha: b35a9897ad4481489f0d57ff231b1a9ada237c9d]

- [x] Task: Make each 3D HUD button answer a tap at any point of its drawn face while the pressed style shows. `6dd912ab`
  - Start point: the pressed style in `src/games/haunted-library/view/haunted-library.css` moves the button. The Down button must answer a tap near its top edge.
- [x] Task: Give the sound button and the story button of the 3D status bar a tap area of at least 44 px by 44 px on a 390 px phone. `6dd912ab`
- [x] Task: Keep the floating joystick still when a touch starts on the sentence panel, in the 3D view and the 2D view. `6dd912ab`
  - Evidence: `tests/apk3d/hud-touch.test.ts` passes (1 test). The run of `vitest run --changed b35a9897` passed 23 files.
- [~] Task 1.2: Review A and one final acceptance, then archive the card.
- [b] Task: Tap the sentence panel and the round buttons on a real phone, in the 3D view and the 2D view. deferred:monorepo
  - Start condition: the monorepo project ports the sentence panel.
