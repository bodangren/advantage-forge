# Implementation plan: Lobby hero accessibility state

Status: planned (opened 2026-12-24). Light card: one phase, one task. The plan records execution state.

Track: `lobby_hero_aria_20261224`.

Source: nonblocking finding F3 of UX browser review run 16928 of `redrawn_marks_release_20261223` (`measure/runs/redrawn_marks_release_20261223/ux-browser-review-ea32d2d0.json`).
Verified in the code on 2026-12-24: the hero buttons in `src/host/selector.ts` have `role="radio"` and get `aria-checked` at render (line 124). The hero click (line 215) changes only the `on` class. The accessibility tree then reports the earlier hero.

## Phase 1: Checked state

- [ ] Task: Set `aria-checked` on every hero button when a hero is clicked in `src/host/selector.ts`. First add a test that changes the hero and reads `aria-checked`.
