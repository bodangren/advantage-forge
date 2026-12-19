# Specification: Card2D: keep the action row of an over-tall feedback card reachable on phones

Funded by the portfolio on 2026-12-19; implementation may start.

## Defect

In the 2D view, a sentence-challenge feedback card can put its action row below the game canvas.
`Card2D` stacks content down a height that it tracks (`this.y`). `fit()`
(`src/apk3d/view2d/card2d.ts:794`) places the box from that height.

The cause is a stale layout after a tray redraw, not a card that is too tall:

- After Check resolves, the tray chips (the tokens, the tray, Clear) stay tappable.
- A tap on Clear runs the `redraw` of `arrange()` (`card2d.ts:574-659`). It sets `this.y` back to
  the tray top and draws the tray alone. `fit()` then moves the box to that shorter content.
- The feedback text and the action row keep their old positions inside the box. So the action
  row lands below the canvas.
- The helper `answer2D` (`tests/host/thai-shots.ts:1616`) never taps Clear after Check. The tests
  of this track make the redraw explicit with a tap on Clear.

The clamp at `card2d.ts:799-802` (`max(8, ...)`) is not the cause. For the shipped cards it never
fires on the phone: the tallest plain card is 438 game px against a card area of 470.

Observed repro of run 12101 (trace in the archive plan):

- The 480x960 game canvas puts the look action at game (130, 1034) and the continue action at
  (350, 1034). Both points are below the canvas.
- The phone viewport of the rig (`DEVICES.P`, `tests/host/thai-shots.ts:295`) is 390x844. The game
  canvas is 390x780 at y=32 inside it. The look point is (105.6, 872.1), outside the viewport.
  `elementFromPoint` returns null, so a real tap cannot reach the action.
- Seed 1 fails and seed 2 passes in the Thai Phase 4 look-back tests (recorded observation).
  `tests/host/thai-shots.ts` pins `PINNED_2D_LOOKBACK_SEED = 2` only so that the Thai tests are
  reproducible. The pin does not close the defect.

Verified on 2026-12-19 with the real `Card2D` in Chromium, the four demo packs, and all 42
sentence-challenge feedback cards, at the phone game size 480x960 game px (card area x 10,
y 480, 460x470, bottom anchor):

- Every card fits in the plain feedback state. The action row sits at game y 915 and its bottom
  at 936, inside the 960 px canvas.
- After a tap on Clear while the feedback is open, the action row lands at game y 1034 for a
  one-row tray and 1059 for a two-row tray, below the canvas. `elementFromPoint` returns null.
  This state reproduces the run 12101 trace exactly.
- A desktop case measured at viewport 1280x800 (game 768x480, card area x 436.08, y 66,
  321.92x406, top anchor): the tallest card is 479 game px. `fit()` pins it at top 8, so the card
  bottom lands at 487, below the 480 px canvas. The action row at game y 444 stays inside. This
  is the only measured case where the clamp at `card2d.ts:799-802` fires. The rows of this track
  run on `DEVICES.L` (1280x720, game 853x480), not on this case. The Red task measures the
  tallest card at 853x480 and records it.

## Fix policy

The fix has two parts and no other. The card does not scroll, clip, or shrink its text.

1. A redraw while the feedback is open lays out the whole card again from the new `this.y`: the
   feedback box, the feedback text, and the action row. The action row is laid out again, so no
   target of the old row stays. After each redraw (a Clear tap, and then the next token tap, both
   while the feedback is open):
   - the feedback box bottom lies `GAP` (8 game px, `src/apk3d/view2d/card2d.ts:99`) above the
     top of the action row, the same gap as the first layout;
   - exactly one `look` target and exactly one `go` target of kind `action` exist, and both lie
     inside the canvas;
   - a tap on each action resolves the same pending feedback result as before the redraw.
2. `fit()` keeps the action row inside the canvas. When `top + h` (the card bottom) is greater
   than the canvas height, `fit()` moves the card up until its bottom is at the canvas height.
   The action row is the last element of a feedback card, so its bottom then lies inside the
   canvas. The top of such a card may lie above 8 or above the canvas. Shipped cards do reach
   this case on the measured desktop viewport 1280x800 (game 768x480): the tallest card is
   479 px, the clamp pins it at top 8, its bottom lands at 487, and the fix moves it to top 1,
   bottom 480. On the 480x960 phone game size no shipped card reaches this case: the tallest is
   438 px and its bottom is 950. On `DEVICES.L` the Red task measures and records the tallest
   shipped card height. A synthetic card tests the case on `DEVICES.P` and `DEVICES.L`.

A card whose present top plus height is at most the canvas height, and that does not redraw
during the feedback, keeps its present geometry byte for byte.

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

The fixture markup has two sources. The wrong string `t('wrong', { answer })`
(`src/games/monster-encounters/strings.en.ts:36`) gives `Not quite. The answer is
<b>Mia and Leo are at the village funfair.</b>`. The sentence explanation
(`src/games/monster-encounters/core/quest.ts:270`) gives `The sentence is "Mia and Leo are at
the village funfair.". Tap the words in this order.`. The game joins them with a newline
(`src/games/monster-encounters/view2d/game.ts:149`). The two-row tray comes from tapping the
8 tokens in sentence order (Mia, and, Leo, are, at, the, village, funfair.), matching token
text to each word as `answer2D` does (`tests/host/thai-shots.ts:1629-1638`).

## Devices

The rows use the `DEVICES` entries of `tests/host/thai-shots.ts:291`, and one local device
`PHONE_780` that `tests/host/card2d-overtall.browser.test.ts` defines. `PHONE_780` is not a
`DEVICES` entry. `tests/host/card2d-overtall-adversarial.browser.test.ts` and the UX browser
review copy the same local constant and the `rig.browser.newContext(...)` recipe. Red does not
edit `thai-shots.ts` for devices.

| Device | Viewport | Canvas | Game size | Card |
| --- | --- | --- | --- | --- |
| `DEVICES.P` | 390x844 (scale 2, touch) | 390x780 at y=32 | 480x960 (`fitGameSize(390, 844)`) | bottom anchor, area x 10, y 480, 460x470 |
| local `PHONE_780` (defined in `tests/host/card2d-overtall.browser.test.ts`) | 390x780 (scale 2, touch) | read at run time | read at run time from `game.size()` (`fitGameSize(390, 780)` is 480x960) | bottom anchor |
| `DEVICES.L` | 1280x720 (scale 1, mouse) | read at run time | 853x480 (`fitGameSize(1280, 720)`) | top anchor, area x 483.68, y 66, 359.32x406 |

The rows read the canvas rectangle and the game size at run time and assert against what they
read. They do not assume a number from this table that the run can read.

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

1. The phone cases keep both the look action and the continue action reachable by a real tap
   for the tallest supported sentence-challenge card, in the state the look-back flow reaches
   when the student taps Clear while the feedback is open: the feedback open and the tray
   redrawn. The injected rows and the live flow have two different assertions:
   - The injected rows (Row a, the desktop row, and Row c) assert reachability only. They
     inject content through the public methods of the live `Card2D`, so the game's `ask()`
     stays pending and the injected card's own feedback promise is the observable. For both
     targets (`look` and `go`, labelled Continue in the game): the CSS point lies inside the
     canvas rectangle; `document.elementFromPoint` at the button centre is not null and returns
     the element that carries the button (the game canvas for a canvas chip, or the button or
     a descendant for a native DOM button); and a real pointer tap at that point reaches the
     button handler. A look tap resolves the stored feedback promise to `look`; the harness
     then calls `buttons([look, go])` again before the go tap, which resolves its promise to
     `go`. The injected rows assert no reader open and no card end.
      Row a, the desktop row, and the Adversarial redraw row also run the redraw checks of Fix
      policy part 1 (the gap and the exact target counts), as harness item 7 of the plan states.
   - Row a injects the tallest card on `DEVICES.P` and `PHONE_780`, so it does not depend on
     the seed. Row c injects the synthetic card on `DEVICES.P` and `DEVICES.L`. The desktop
     row injects the tallest card on `DEVICES.L`.
   - Row b plays the live look-back flow (the real game flow) with each fixed seed from 1 to
     8 on `DEVICES.P`, story `mias-balloon-animals`, level `A0`, query
     `?qc=1&renderer=phaser`. Row b alone asserts the game-level results: a look tap opens
     `.reader.on.over-game`, `closeLookBack` closes it, and a go tap ends the feedback card.
      The go tap ends the card when `card().awaiting` leaves `'feedback'`. Row b waits up to 8000 ms
      for that state. The action targets do not prove it, because `Card2D.buttons()` removes both
      targets before the game runs `card.hide()`.
     Row b requires a sentence-challenge feedback card (a `clear` target) within 4 look-back
     turns. The plan states the loop, the precondition, and the labeled failure message.
2. The same case passes on `DEVICES.L` (game 853x480). A synthetic card, whose feedback text is
   long enough that `this.y` exceeds the game height, keeps its card bottom inside the canvas
   and both actions reachable on `DEVICES.P` and on `DEVICES.L`.
3. The tests of the five games that construct Card2D do not regress. The commands are `pnpm test`
   and the browser rows named in the plan. A default card that fits and does not redraw during
   the feedback keeps its geometry: the canvas-only default row passes before and after the fix.
4. The Thai Phase 4 look-back tests pass with the seed pin removed and the live random seed in
   effect. The pin lives in `tests/host/thai-shots.ts:689` and is imported by three browser
   files: `tests/host/thai-lookback-2d.browser.test.ts`,
   `tests/host/thai-lookback-2d-scroll.browser.test.ts`, and
   `tests/host/thai-adversarial.browser.test.ts` (ADV-P4-B1, line 94). The pin is removed in
   the Green task. `DevOpts.seed` and `seedInitScript` stay, because Row b needs them.
5. The Green task makes one debt commit as its last step, after its code commit. The commit
   removes the TD-87 item text from the TD-81 row of `measure/tech-debt.md` and adds a Resolved
   row TD-87 to `measure/tech-debt-archive.md`. The remove and the add are one edit. TD-81 stays
   Open with its other open items; the registry holds 50 lines (the limit). Phase acceptance
   verifies this criterion at the fixed HEAD. The archive row's Evidence text names the Green
   code commit, the track `game_card2d_overtall_card_20261219`, and the corrected cause: a stale
   layout after an `arrange()` tray redraw while the feedback is open, not the `fit()` top-8
   clamp. TD-93 (the desktop 2D HUD strip covers the turn pill of a tall feedback card, joined to
   TD-87) is out of scope for this track and stays Open. Closeout re-checks TD-93 after Final
   acceptance.
