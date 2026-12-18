# Specification: Card2D: keep the action row of an over-tall feedback card reachable on phones

Funding: none yet. Implementation capacity is not allocated until the portfolio funds this card (PM decision 2026-12-19). The localization gates run first.

## Defect

In the 2D view, a sentence-challenge feedback card can be taller than the game screen.
`Card2D.fit()` (`src/apk3d/view2d/card2d.ts:794`) clamps a bottom-anchored card to top 8.
The card then overflows at the bottom.

Observed repro:

- The 480x960 game canvas puts the look action at game (130, 1034) and the continue action at (350, 1034).
  Both points are below the canvas.
- The phone viewport has a 390x780 canvas at y=32.
  The look point is (105.6, 872.1), which is outside the viewport.
  `elementFromPoint` returns null, so a real tap cannot reach the action.
- The game seed decides which run shows the tall card.
  Seed 1 fails and seed 2 passes in the Thai Phase 4 look-back tests.
  `tests/host/thai-shots.ts` pins `PINNED_2D_LOOKBACK_SEED = 2` only so that the Thai tests are reproducible.
  The pin does not close the defect.

## Evidence

- `measure/tech-debt.md` row TD-81 (item TD-87).
- `measure/tracks/game_thai_localization_20260928/plan.md` (search 'look tap: attempt 1' and the seed table of run 12123).
- Logs `measure/runs/game_thai_localization_20260928/red-p4-repair2-77e1903.log` and `measure/runs/game_thai_localization_20260928/red-p4-repair3-727b036c.log`.
- Review `measure/runs/game_thai_localization_20260928/review-c-cafc6a9.json` (R2-1 Major tracked).

## Scope

The defect is in `src/apk3d/view2d/card2d.ts`.
This file is the shared 2D kit file, and every 2D game uses it.
The fix must keep the canvas-only default behaviour of other callers.
The fix must keep the existing tests of the games that use Card2D.

## Acceptance criteria

1. A phone case at 390x780 keeps both the look action and the continue action reachable by a real tap for the tallest supported sentence-challenge card.
   `elementFromPoint` is not null for both targets.
   A real pointer tap triggers the action.
   The case uses an unpinned seed and the largest supported content.
2. The same case passes at the desktop viewport.
3. The tests of every game that uses Card2D do not regress.
4. The Thai Phase 4 look-back tests pass with the seed pin removed.
5. The debt row TD-87 is marked Resolved and moves to the archive when the fix lands.
