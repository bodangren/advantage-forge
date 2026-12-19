# Specification: Card2D: keep the action row of an over-tall feedback card reachable on phones

Funded by the portfolio on 2026-12-19; implementation may start.

## Defect

In the 2D view, a sentence-challenge feedback card can put its action row below the game canvas.
`Card2D.fit()` (`src/apk3d/view2d/card2d.ts:794`) anchors the card on the content height it
tracks (`this.y`) and clamps a bottom-anchored card to top 8 when that content is taller than the
card area (`card2d.ts:799-802`).

Observed repro of run 12101:

- The 480x960 game canvas puts the look action at game (130, 1034) and the continue action at
  (350, 1034). Both points are below the canvas.
- The phone viewport of the rig has a 390x780 canvas at y=32 inside a 390x844 viewport.
  The look point is (105.6, 872.1), which is outside the viewport.
  `elementFromPoint` returns null, so a real tap cannot reach the action.
- The game seed decides which run shows the tall card.
  Seed 1 fails and seed 2 passes in the Thai Phase 4 look-back tests.
  `tests/host/thai-shots.ts` pins `PINNED_2D_LOOKBACK_SEED = 2` only so that the Thai tests are
  reproducible. The pin does not close the defect.

Verified on 2026-12-19 with the real `Card2D` in Chromium, the four demo packs, and all 42
sentence-challenge feedback cards, at the phone game size 480x960 game px (card area x 10,
y 480, 460x470, bottom anchor):

- Every card fits in the plain feedback state. The action row sits at game y 915 and its bottom
  at 936, inside the 960 px canvas.
- The tray chips stay tappable while the feedback box is open. A tap on Clear redraws the tray,
  so `this.y` holds the tray alone. `fit()` then moves the card to that shorter content, while
  the feedback text and the action row keep their old card positions. The action row lands at
  game y 1034 for a one-row tray and 1059 for a two-row tray, below the canvas.
  `elementFromPoint` returns null. This state reproduces the run 12101 trace exactly.
- The desktop case (viewport 1280x800, game 768x480, card area x 436.08, y 66, 321.92x406, top
  anchor) puts the tallest card at 479 game px. `fit()` pins it at top 8, so the card bottom
  lands at 487, below the 480 px canvas. The action row at game y 444 stays inside.

## Evidence

- `measure/tech-debt.md` row TD-81 (item TD-87).
- `measure/archive/game_thai_localization_20260928/plan.md` (search 'look tap: attempt 1' and the seed table of run 12123).
- Logs `measure/runs/game_thai_localization_20260928/red-p4-repair2-77e1903.log` and `measure/runs/game_thai_localization_20260928/red-p4-repair3-727b036c.log`.
- Review `measure/runs/game_thai_localization_20260928/review-c-cafc6a9.json` (R2-1 Major tracked).

## The tallest supported sentence-challenge card

The term means the maximum over the shipped sentence-challenge feedback cards of the demo packs
(`demo/public/stories/`: aunt-anna-and-the-band 12, lilys-toy-box 7, mia-is-a-big-bear 12,
mias-balloon-animals 11, so 42 cards), rendered at the phone card width of 460 game px.

Computed on 2026-12-19 with the real `Card2D` in Chromium: the maximum is 438 game px and 7
rendered lines, that is 1 ask line, 2 tray rows, and 4 feedback lines. Six cards share the
maximum, all in `aunt-anna-and-the-band`: s-1 "Mia and Leo are at the village funfair." (8
words), s-2, s-4, s-7, s-10, and s-11. The fixtures use s-1.

## Scope

The defect is in `src/apk3d/view2d/card2d.ts`, the shared 2D card.
Five game views construct `Card2D` (`grep -rn "new Card2D" src/`):

| Game | Call site | Card |
| --- | --- | --- |
| monster-encounters | `src/games/monster-encounters/view2d/game.ts:88` | bottom in portrait, top in landscape |
| castle-defense | `src/games/castle-defense/view2d/game.ts:81` | bottom in portrait, top in landscape |
| archers-revenge | `src/games/archers-revenge/view2d/game.ts:79` | bottom in portrait, top in landscape |
| rpg-battle | `src/games/rpg-battle/view2d/game.ts:100` | bottom in portrait, top in landscape |
| magic-defense | `src/games/magic-defense/view2d/game.ts:282` | bottom, `nativeAnswers: true` |

`src/apk3d/view2d/index.ts:36` re-exports `Card2D`, and no other game view constructs it.
The fix must keep the canvas-only default of the four default callers
(`src/apk3d/view2d/card2d.ts:424-426`), and it must keep the tests of these five games.

Test commands:

- `pnpm test` runs the node rows of `tests/games/monster-encounters/`, `tests/games/castle-defense/`,
  `tests/games/archers-revenge/`, `tests/games/rpg-battle/`, and `tests/games/magic-defense/`
  (the `Card2D` unit rows live in `tests/games/magic-defense/views-regress.test.ts`).
  `vitest.config.ts` excludes `**/*.browser.test.ts`, so `pnpm test` runs no browser file.
- Browser rows run with the command of the Red task in the plan. The 2D look-back row of
  monster-encounters is `tests/host/thai-lookback-2d.browser.test.ts`.

## Acceptance criteria

1. The phone case keeps both the look action and the continue action reachable by a real tap
   for the tallest supported sentence-challenge card, in the state the live look-back flow
   reaches: the feedback box open and the tray redrawn. `elementFromPoint` is not null for both
   targets, and a real pointer tap triggers each action.
   The case uses a viewport of 390x780 with the game canvas drawn inside it by the app (the game
   size is 480x960 game px, because `fitGameSize(390, 780)` returns 480x960), the largest
   supported content, and the live random seed with `PINNED_2D_LOOKBACK_SEED` removed.
2. The same case passes at the desktop viewport 1280x800 (game size 768x480).
3. The tests of the five games that construct Card2D do not regress. The commands are `pnpm test`
   and the browser rows named in the plan.
4. The Thai Phase 4 look-back tests pass with the seed pin removed. The pin lives in
   `tests/host/thai-shots.ts:689` and is imported by three browser files:
   `tests/host/thai-lookback-2d.browser.test.ts`, `tests/host/thai-lookback-2d-scroll.browser.test.ts`,
   and `tests/host/thai-adversarial.browser.test.ts`, where ADV-P4-B1 asserts the pin value and
   the single-draw behaviour.
5. The debt item TD-87 is marked Resolved inside the TD-81 row of `measure/tech-debt.md` when
   the fix lands, and the row moves to `measure/tech-debt-archive.md` when the registry header
   sends it there. TD-93 (the desktop 2D HUD strip covers the turn pill of a tall feedback card,
   joined to TD-87) is out of scope for this track and stays Open.
