# Implementation plan: Preset pin gap for Science P3 wrappers

Status: open (opened 2026-12-16). The plan records execution state. Lane: light. One phase.

Track: `tests_preset_colour_pin_20261216`.

Source: the test failure found after commit `9af37d95` ("science p3 narrow fix: reopen tasks 1 3 6, add thai preset wrappers"). That commit adds `assets/science-p3-ben.ts` and `assets/science-p3-lily.ts`, but not their pins in `tests/fixtures/preset-pin.json`. `tests/preset-colour.test.ts` fails on the pin file. The full suite has no other failing test.

Owner: `workbooks_science_p3_l1_pictures_20261205` (reopened Science P3 pictures card). This card records the gap and the fix; the owning card keeps the delivery result.

The card is a light card. It runs no spec review, no review role, no gate and no final acceptance role. Each task below is one result and one evidence line.

## Rules

- Commit by explicit path. Other sessions share the checkout and the git index. Never push.
- Run `pnpm test` after the change. The full suite must have 0 failed tests.
- A task is `[x]` only with its result on the line or under it: the changed file paths and the test result.

## Phase 1: Preset pin fix

- [ ] Task: Add the two pins and make the preset colour test pass.
  - Owner: `workbooks_science_p3_l1_pictures_20261205` (reopened Science P3 pictures card).
  - Gap: `science-p3-ben` and `science-p3-lily` are missing from `tests/fixtures/preset-pin.json` (from commit `9af37d95`). `tests/preset-colour.test.ts` reports each missing asset by name.
  - Choice: add the two pins from the current assets, or decide that they stay unpinned. Record the decision here.
  - Done-when: `pnpm test` passes with 0 failed tests, and no other test changes are needed.
  - Record: the changed file paths, the two pin entries or the unpinned decision, and the full-suite result.
