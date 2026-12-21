# Implementation plan: Card2D: keep the action row of an over-tall feedback card reachable on phones

Status: done (created 2026-12-19, archived 2026-12-21). The plan records execution state. The [specification](./spec.md) owns scope and acceptance criteria.

Funded by the portfolio on 2026-12-19; implementation may start.

Track: `game_card2d_overtall_card_20261219`.

Source: TD-87 in `measure/tech-debt.md`.
After Check resolves, the tray chips (Clear) of a sentence-challenge card stay tappable. A tap on
Clear redraws the tray and resets `this.y` to the tray alone (`arrange()` redraw,
`src/apk3d/view2d/card2d.ts:574-659`). `Card2D.fit()` (`card2d.ts:794`) then moves the card to
that shorter content. The feedback text and the action row keep their old positions in the card.
So the action row lands at game y 1034 for a one-row tray and 1059 for a two-row tray on the
480x960 phone canvas, below the canvas. A real tap cannot reach the actions. The clamp to top 8 at
`card2d.ts:799-802` is not the cause: no shipped plain card exceeds 438 px against a 470 px area.
The tallest supported sentence-challenge card is defined in the specification: 438 game px and
7 rendered lines (1 ask line, 2 tray rows, 4 feedback lines) at the 460 px phone card width,
from `aunt-anna-and-the-band` s-1.

The fix policy is in the specification (section Fix policy): (1) a redraw while the feedback is
open lays out the whole card again; (2) `fit()` keeps the card bottom, and so the action row,
inside the canvas. No scroll, no clip, no shrink.

## Rules

- Commit by explicit path. Other sessions share the checkout and the git index. Never push.
- A task is `[x]` only with its result on the line or under it: the command, the exit code, and the evidence path.

## Phase 1: Fix the over-tall card [phase_base_sha: aa3a74df182e3f667b6a43fc479694a5ae1e98ff]

- [x] Task: Red: failing phone and desktop rows for the tallest card (commits 0b23c62a, b142f43e, a0b370ce)
  - New files: `tests/host/card2d-overtall.browser.test.ts` and
    `tests/host/card2d-overtall-sweep.browser.test.ts`, both vitest browser files. Run each file
    alone with:

    ```bash
    HEAVY_MIN_AVAIL_MB=1500 XAUTHORITY=<the current file under /run/user/1001/, see below> bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "timeout -k 10 300 node_modules/.bin/vitest run --config vitest.browser.config.ts tests/host/card2d-overtall.browser.test.ts --maxWorkers=1"
    ```

    The value of `XAUTHORITY` is the file `.mutter-Xwaylandauth.*` under `/run/user/1001/`.
    The file name changes at each login, so run `ls -a /run/user/1001/` and use the current name.
    For the second file, replace the file name in the command.
    `vitest.config.ts` excludes `**/*.browser.test.ts`, so `pnpm test` does not run these files.
  - Devices: the rows use `DEVICES.P` (viewport 390x844, canvas 390x780 at y=32, game 480x960) and
    `DEVICES.L` (viewport 1280x720, game 853x480) from `tests/host/thai-shots.ts:291`.
    `tests/host/card2d-overtall.browser.test.ts` defines one local constant `PHONE_780`
    (viewport 390x780, deviceScaleFactor 2, isMobile, hasTouch). The sweep file does not use
    `PHONE_780` (Row b runs on `DEVICES.P`). The adversarial file
    `tests/host/card2d-overtall-adversarial.browser.test.ts` and the UX browser review copy the
    same local constant and the own-context recipe. `rig.open` takes only the ids `'P'` and
    `'L'` (`DeviceId`, `thai-shots.ts:290`), so the `PHONE_780` case opens its own context with
    `rig.browser.newContext(...)`, adds the saved-state init script, calls
    `page.goto(rig.base + query)`, waits for `__apk3dReady`, and wraps the page in a
    `Dev`-shaped object for `startGame`. Red does not edit `thai-shots.ts` for devices. Each
    row reads the canvas rectangle and the game size at run time (`game.size()`), and asserts
    against them. The table in the specification, section Devices, gives the values.
  - Harness for rows a, c, and the control row (one live card, injected content):
    1. `startRig()`, then `rig.open(device, { saved: savedState(STORY, LEVEL), query: '?qc=1&renderer=phaser' })`
       with `STORY = 'aunt-anna-and-the-band'` and `LEVEL` from `baseLevel(loadCheckedIndex(DEMO_DIR)...level)`, as
       `tests/host/thai-lookback-2d.browser.test.ts:49-51` does.
    2. On the opened page, before `startGame`, capture the live `Card2D` with a prototype patch of
       `begin`, as `tests/games/magic-defense/views-rail-tall-card.test.ts:171-185` does:
       `import('/@fs' + <cwd> + '/src/apk3d/view2d/card2d.ts')`, then store `this` of `begin` in
       `window.__card2dLive`. The row fails with a clear message when the capture is null.
       `window.__apk3d.game().card()` returns a fresh snapshot `{ awaiting, targets: card.targets }`
       (`src/games/monster-encounters/view2d/game.ts:283`), not the `Card2D` instance. Methods run
       on `window.__card2dLive`; targets may be read from the hook or from the captured card.
       `awaiting` is valid only before injection (to wait for `'choice'` or `'order'`) or in live
       Row b; after the injected `begin()` leaves the game's `ask()` pending, `awaiting` does not
       change.
    3. `startGame(dev, STORY, '2D')`. Wait until `window.__apk3d.game().card().awaiting` is
       `'choice'` or `'order'`. The game then waits for a tap and runs nothing timed, so it does
       not call `begin()` again.
    4. Inject the content with the public methods of `window.__card2dLive`: `begin()`, `pill(...)`,
       `line(...)` for the ask line, `arrange(tokens, labels)` with the 8 words of s-1 as tokens,
       then real taps on the tokens in sentence order (Mia, and, Leo, are, at, the, village,
       funfair.) by matching token text to each word as `answer2D` does
       (`tests/host/thai-shots.ts:1629-1638`), which gives the two-row tray, then Check, then
       `feedback(false, markup, [look, go])`. The markup has two sources: the wrong string
       `t('wrong', { answer })` (`src/games/monster-encounters/strings.en.ts:36`) gives
       `Not quite. The answer is <b>Mia and Leo are at the village funfair.</b>`, and the sentence
       explanation (`src/games/monster-encounters/core/quest.ts:270`) gives `The sentence is
       "Mia and Leo are at the village funfair.". Tap the words in this order.`. Join them with a
       newline as `src/games/monster-encounters/view2d/game.ts:149` does. Store the returned
       feedback promise in the page with `.then` to record its resolved value. Read targets from
       `window.__apk3d.game().card().targets` or `window.__card2dLive.targets`; they hold the
       `look` and `go` action targets.
    5. Real input only: the 2D taps use the private helpers of `thai-shots.ts` (below).
    6. Injected rows reachability: the injected rows (Row a, the desktop row, and Row c) assert
       reachability only, because their injected calls leave the game's `ask()` pending. For both
       targets (`look` and `go`), the CSS point lies inside the canvas rectangle,
       `document.elementFromPoint` at the button centre is not null and returns the element that
       carries the button (the game canvas for a canvas chip, or the button or a descendant for a
       native DOM button), and a real pointer tap reaches the button handler, observed through
       the stored feedback promise. A look tap resolves the promise to `look`; the harness then
       calls `window.__card2dLive.buttons([look, go])` again (the look tap destroyed the action
       row), stores that promise, reads the new targets, taps `go`, and observes that promise
       resolve to `go`. Injected rows assert no reader open and no card end.
     7. Redraw checks (Row a, the desktop row, and the Adversarial redraw row). After the Clear tap,
        and again after the next token tap (the first `token` target of `card().targets`) while the
        feedback is open, read the layout and assert:
        - the gap: the action row top minus the bottom of the feedback box equals `GAP`, 8 game px
          (`src/apk3d/view2d/card2d.ts:99`). The action row top is the `look` target centre y minus
          21 game px (half the 42 px chip height, the minimum of `card2d.ts:766`). The feedback box
          bottom is read from the feedback paper, the Phaser Graphics object that `feedback()` adds
          (`card2d.ts:670`). The Red task finds that object on the live card and records how. The
          first layout, before Clear, gives the same gap; Red records it;
        - the counts: `card().targets` holds exactly one target of kind `action` with id `look` and
          exactly one of kind `action` with id `go`.
  - Helpers of `thai-shots.ts`: `openLookBack`, `wrongUntilLookBack`, `tapLookUntilReader`,
    `closeLookBack`, `startGame`, `startRig`, `savedState`, and `DEVICES` are exported. `readTap`
    (`:1522`), `stableTap` (`:1559`), `tapPoint` (`:1572`), and `tapCard` (`:1578`) are private.
    `stableTap` calls `readTap`. The Red task copies these four small functions into the new test
    file. It does not export them, and it does not edit `thai-shots.ts`.
  - Row a, phone, injected card: on `DEVICES.P` and on `PHONE_780`, build the tallest card
    (harness above), tap Clear with `tapCard(page, 'clear', 'clear')` while the feedback is open,
    and read the targets. Assert reachability only for `look` and `go` as in harness item 6: the
    CSS point lies inside the canvas rectangle, `document.elementFromPoint` at that point is not
    null and returns the element that carries the button (the canvas for a canvas chip), the
    look tap resolves the stored feedback promise to `look`, then `buttons([look, go])` is
    called again and the go tap resolves the new promise to `go`. Row a does not assert the
    reader open or the card end; those assertions stay in Row b. Row a also runs the redraw checks of
    harness item 7, after the Clear tap and after the next token tap. Before the fix the action row
    sits at game y 1059 for the tallest card (1034 for a one-row tray), below the 960 px canvas,
    so row a fails.
  - Row b, live look-back flow with a fixed seed: story `mias-balloon-animals`, level `A0`
    (`baseLevel(loadCheckedIndex(DEMO_DIR).find((row) => row.id === STORY)!.level)`), query
    `?qc=1&renderer=phaser`, and `STORY = 'mias-balloon-animals'` for `savedState(STORY, LEVEL)`.
    For each seed 1 to 8: `rig.open('P', { saved, query, seed })` (`DevOpts.seed`), `startGame`.
    One look-back turn is one call to `wrongUntilLookBack(dev, '2D')` (assert `offered` true;
    the helper itself may play up to 40 challenges before it offers the Look action) followed by
    `closeLookBack(page)` at the feedback card that returns. The loop runs at most 4 look-back
    turns. At every feedback card (read after `closeLookBack`) it asserts that `look` and `go`
    are reachable (inside the canvas, `elementFromPoint` not null, and the hit is the canvas or
    a descendant). The first card whose targets include `clear` (a sentence-challenge feedback
    card) is the sentence card: it taps Clear with the copied `tapCard`, asserts `look` and `go`
    are reachable again, taps Look with `tapLookUntilReader` and asserts `opened` true (the
    reader opens `.reader.on.over-game`; failure is reported with `lookTapFailure`), closes the
    reader with `closeLookBack` (waits for `.reader.on` to be null), then taps Continue with the
    copied `tapCard` and waits until `card().awaiting` is not `'feedback'` (bounded to 8000 ms; the go tap ends
    the card). At a feedback card without `clear`, it taps Continue with the copied `tapCard`,
    waits until `card().awaiting` is not `'feedback'` (bounded to 8000 ms), and starts the next look-back turn.
    Precondition: one of the first 4 look-back turns reaches a sentence-challenge feedback card
    (a card with a `clear` target). The precondition counts look-back turns (feedback cards
    with Look), not the challenges inside `wrongUntilLookBack`. The seed fixes the shuffled
    quest order and the Card2D fix cannot change it. If 4 look-back turns reach no sentence card,
    the row fails with a labeled message naming the seed and stating that 4 look-back turns
    reached no sentence-challenge feedback card. Row b alone carries the game-level assertions:
    the look tap opens `.reader.on.over-game`, `closeLookBack` closes it, and the Continue tap
    ends the feedback card. Row b proves the Continue end with the wait above, not with the action targets.
    The game sets `awaiting` to null at `src/games/monster-encounters/view2d/game.ts:155`, after the
    go tap resolves the feedback (line 149) and before `card.hide()` (line 156). A timeout fails the
    row with the seed, the turn, and `Continue did not end the feedback card`. The action targets do
    not prove the end, because `Card2D.buttons()` removes both targets before the game runs
    `card.hide()`.
  - Row b files: `card2d-overtall.browser.test.ts` sweeps seeds 1 to 4 and
    `card2d-overtall-sweep.browser.test.ts` sweeps seeds 5 to 8. Each seed is its own `it` with a
    120000 ms timeout (the `testTimeout` of `vitest.browser.config.ts`). Each file must stay
    under the 300 s command timeout. One 2D look-back file took 127 s to 201 s in the archive
    (`measure/archive/game_thai_localization_20260928/plan.md:660` and `:670`). Red records the
    measured duration of each file. When one file exceeds 240 s, Red moves seeds to the other
    file and records it. Every seed from 1 to 8 stays in exactly one file.
  - Why Row b fails before the fix: row a is the guaranteed failure, and the Clear step of row b
    reproduces the stale layout on any sentence card. The seed alone does not guarantee a
    failure: the archive seed table records that seed 1 passes the probe of the first look-back
    and fails on a later sentence card (`measure/archive/game_thai_localization_20260928/plan.md:669`).
    A seed that passes before the fix is allowed. Red records each seed result.
  - Row c, synthetic over-tall card (fix part 2): on `DEVICES.P` and on `DEVICES.L`, inject the
    tallest feedback card with the explanation text repeated until the height of the
    live card (`this.y` at `fit()`, read in the page) equals H+1, where H is the game height from `game.size()`.
    The height includes the trailing padding of 14 game px (`PAD`, `card2d.ts:98`). Assert the
    card bottom (box top plus height) is at most the game height, and both actions are
    reachable and tappable as in harness item 6 (reachability only, observed through the stored
    feedback promises, no reader open or card end). Before the fix the box pins at top 8, so the
    bottom lies below the canvas. For H = 960 (phone) and H = 480 (desktop) alike, the `fit()` formula
    (`card2d.ts:799-802`) gives these baseline values: the box top pins at 8, the paper bottom is H+9
    (outside the canvas), and the action centre is H-26 (inside: 8 + (H+1) - 14 - 21). So the paper
    overflow is the required baseline failure, and the action point is inside at this height. After
    the fix the top is -1, the bottom is H, and the action centre is H-35.
  - Desktop row, `DEVICES.L` (game 853x480, top anchor): the row a flow of the tallest card with
    the Clear tap and the same reachability-only assertions as Row a (no reader open or card end), and the redraw checks of
    harness item 7.
    Red records the tallest card height at 853x480 and whether this row fails before the fix. A
    pass before the fix is allowed and recorded: the tallest card measured 479 px at game
    768x480 only.
  - Canvas-only default control row (passes before and after the fix), in
    `tests/host/card2d-overtall.browser.test.ts`: on `DEVICES.P`, inject a default card that
    fits, with the same live harness: `begin()`, `pill`, `line`, then `choose` of three options,
    and a `feedback(false, text, [look, go])` card that never redraws. Pin at the base HEAD, as
    literals recorded by Red: the box top, the action target game y (915 on the phone), and the
    target list (kind, id, x, y). Assert that no `.apk2d-answers` layer exists in the page, as the
    node default-card row at `tests/games/magic-defense/views-regress.test.ts:995` asserts on its
    fake DOM. This row proves that a fitting card keeps its geometry.
  - Done-when: row a, row c, and the control row are committed; row a and row c fail before the
    fix and row a names the action point outside the canvas (game y 1059 for the tallest card), and row c names the
    paper bottom H+9 outside the canvas (its action point is inside, so the paper overflow is the
    required baseline failure); the control row
    passes before the fix; row b and the desktop row each have a recorded result per seed or
    device (Row b also records the sentence-card precondition result for each seed).
  - Record: the two test files, the commands, the exit codes, the duration of each file, and the
    failing assertions.
  - Red result (run 13001, role base `aa3a74df`, phase base `aa3a74df`). Red commit: `0b23c62a`
    (the two test files). The mid-red gate passed with exit 0
    (`measure/runs/game_card2d_overtall_card_20261219/mid-red-b142f43.log`), so the Green
    plan-evidence commit marks the task `[x]` with the three commits on the line above.
    - Files and rows. File 1 `tests/host/card2d-overtall.browser.test.ts` holds A-P, A-Q, D-L,
      C-P, C-L, K-P, V4-P (second generation), and Row b seeds 1 to 3. File 2
      `tests/host/card2d-overtall-sweep.browser.test.ts` holds Row b seeds 4 to 8. Seeds 1 to 8 each
      stand in exactly one file. The plan split was seeds 1 to 4 and 5 to 8. The injected rows alone
      take about 96 s, so four seeds would pass the 300 s limit. Each seed takes about 30 s at Red.
    - Red command: `HEAVY_MIN_AVAIL_MB=1500 XAUTHORITY=/run/user/1001/.mutter-Xwaylandauth.9ROC03 bash
      ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "timeout -k 10 300 node_modules/.bin/vitest
      run --config vitest.browser.config.ts <file> --maxWorkers=1"`.
      - file 1: `file1_exit=1`, `Test Files  1 failed (1)`, `Tests  9 failed | 1 passed (10)`,
        `duration_seconds=208.41` (two background jobs ran in parallel).
      - file 2: `file2_exit=1`, `Test Files  1 failed (1)`, `Tests  5 failed (5)`,
        `duration_seconds=150.23`.
      - `rows_wrong_reason=0`: all 154 failure messages in the two logs are `AssertionError`. No null
        capture, no timeout, no ready error, no load error.
    - Failing rows and the first failing message:
      - A-P: `look action game {"x":130,"y":1059} ... the look point lies outside the canvas rectangle
        (game y 1059 against game height 960)` (css y 892.4 in a 844 px viewport, `elementFromPoint` null).
      - A-Q (PHONE_780): the same look point, game y 1059 against game height 960.
      - D-L (DEVICES.L, game 853x480): fails. After Clear, look game y 502 and go game y 494 lie below
        the game height 480. The first layout passes.
      - C-P: `the card bottom 969 (box top 8 plus height 961) lies below the game height 960`.
        Content height 961 is exactly H+1 (9 explanation repeats, 3 blank rows, a spacer line of
        font size 34). Paper bottom 969 is H+9, action centre 934 is H-26 (inside the canvas).
      - C-L: `the card bottom 504 (box top 8 plus height 496) lies below the game height 480`. Height
        H+1 (481) is out of reach on DEVICES.L: the base card is 479 and the smallest step is 17.
        The row uses the nearest height above, 496. The bound is pinned to H within 0.5.
      - V4-P: after the second Clear the look and go points lie at game y 1059 (outside the canvas).
      - B-1 to B-8: every seed fails at its first look-back turn after Clear: look and go at game y
        1034, outside the canvas (the trace of run 12101).
      - K-P passes: box top 637, targets option o1 (130,768), o2 (350,768), o3 (130,818), look
        (130,915), go (350,915), and no `.apk2d-answers` layer. The literals are pinned in the file.
    - Row b precondition per seed (`sentence_card_turn`, `reachability_checks`): seeds 1 to 8 each
      read `sentence_card_turn=1` and `reachability_checks=4`. No seed passes before the fix. No
      seed needs the blocking question.
    - A passing run of the Row b path after Clear (a scratch copy without the Clear tap, seed 4,
      deleted) passed: the reader opens, `closeLookBack` closes it, and Continue ends the card.
    - The gap check reads 8 at the first layout (paper y 260 height 114, look centre 403, half chip
      21 in the card frame). After Clear the gap stays 8: the paper and the action row both keep their
      old position. The gap check guards a fix that moves one and not the other. The reach checks
      carry the Red failure.
    - Recorder method: the page patch of `Card2D.begin` stores the live card in `window.__card2dLive` and
      patches the Phaser Graphics prototype (`fillRoundedRect`, `strokeRoundedRect`, `clear`). The
      feedback paper is the Graphics in `box.list`, not the card paper, with no stroke, at x 10 and
      width card width minus 20. The row asserts that exactly one such paper exists.
    - Gaps read from `box.list` containers: the action row top is the look centre minus half the chip
      height read at run time (21 for a one-line label, larger for a wrapped label).
    - Tallest card by measurement (all 42 cards, real `Card2D`, real taps replaced by chip events in a
      scratch test, deleted): DEVICES.P game 480x960: maximum 438 (six cards, `aunt-anna-and-the-band`
      s-1, s-2, s-4, s-7, s-10, s-11), 0 cards reach the old clamp. DEVICES.L game 853x480: maximum
      479 (s-1, s-7, s-10), and those 3 cards have `top + h` above 480 (bottom 487). The D-L row uses s-1.
    - Baselines (B0) at `aa3a74df`:
      - `TSC`: `tsc_exit=2`, `tsc_errors=53`, 15 files with errors. After the new files: `tsc_errors=53`,
        `tsc_new_lines=0`, `tsc_owned_errors=0`.
      - `NODE5` with `env -u DISPLAY`: `node5_exit=0`, `Test Files  53 passed (53)`,
        `Tests  762 passed (762)`, `duration_seconds=2126.75`. The `env -u DISPLAY` form works,
        including the real-Chromium magic-defense files. No baseline failure.
      - `FULL`: started in the background at `aa3a74df`. Output `/tmp/opencode/card2d/full-b0.json`, exit
        code `/tmp/opencode/card2d/full-b0.exit` (pending when Red ended).
    - Checks: P4 (`.only/.skip/.todo`), P6 (`dispatchEvent`, `.emit(`), P8 (`PINNED_2D`), and A9
      (`measure/tracks`) print nothing. The Thai character count of both files is 0.
    - SHA-256 after the commit: file 1 `0d9d42d9984408a3dcfc03ff7a20de5de451c0b052dbc6e476555803cbcfad84`,
      file 2 `a4fdd045071e92731c0079640a53379065de8edf1e97771f76436fc841ddd90c`.

- [x] Task: Green: fix Card2D so the action row stays on screen (code commit fb543b21; debt commit 10adac9d)
  - Change `src/apk3d/view2d/card2d.ts` with the two parts of the fix policy in the
    specification, and no other behaviour:
    1. A redraw of `arrange()` while the feedback is open lays out the whole card again from the
       new `this.y`: the feedback box, the feedback text, and the action row. After it, exactly
       one `look` and one `go` target exist, both inside the canvas, and a tap on each resolves
       the same pending result.
    2. `fit()` moves the card up when its bottom (`top + h`) exceeds the canvas height, until the
       bottom is at the canvas height. `fit()` at `card2d.ts:799-802` keeps its present result
       for every card whose `top + h` is at most the canvas height.
    No scroll, no clip, no shrink. Callers whose card fits and never redraws during the feedback
    stay byte-identical.
  - Keep the canvas-only default behaviour of the four default callers
    (`src/apk3d/view2d/card2d.ts:424-426`). The control row of the Red task proves it.
  - Seed pin removal, with these edits:
    - `tests/host/thai-shots.ts`: delete `PINNED_2D_LOOKBACK_SEED` (line 689) and its comment
      (lines 678-688). `seedInitScript` and `DevOpts.seed` stay. Reword the comment of
      `DevOpts.seed` (lines 708-711) to say that it pins the single game-seed draw for a row that
      needs a fixed seed, as Row b does.
    - `tests/host/thai-lookback-2d.browser.test.ts` (import at line 16, calls at lines 68-70) and
      `tests/host/thai-lookback-2d-scroll.browser.test.ts` (import at line 14, calls at lines
      66-68): remove the import and the `seed` option of `rig.open`. The comment above the calls
      goes too. The rows then run with the live random seed.
    - `tests/host/thai-adversarial.browser.test.ts`: ADV-P4-B1 (line 94) stays as a probe of
      `DevOpts.seed`. Remove the import at line 32. Add a local `const SEED_PROBE = 2` and use it
      where lines 109 to 117 use `PINNED_2D_LOOKBACK_SEED`. Reword the title to "`DevOpts.seed`
      pins a single-entry draw and a multi-entry draw still uses the real generator". The
      assertions stay: the single draw returns the seed, a later single draw stays pinned, the
      two-entry draw is a `Uint32Array` that is not pinned, and `SEED_PROBE + 5` follows the
      option. Reword the file header lines 4 to 8 so that they no longer say the 2D look-back
      rows pin the seed.
  - Run the three Thai files with the browser command of the Red task, one run per file. Run
    `pnpm test` for the node rows, and `pnpm typecheck`.
  - Done-when: row a, row b (the seeds that the Red task recorded), row c, the desktop row, and
    the control row pass; the three Thai browser files pass without the pin; `pnpm test` passes
    for the five games that construct `Card2D`; and `pnpm typecheck` shows no new error (the
    baseline is 53 TypeScript errors in 15 files).
  - Record: the changed files, the commands, the exit codes, the test results, and the
    typecheck error count before and after.
  - Debt commit (the last step of this task, after the code commit and the test runs). One commit
    removes the TD-87 item text from the TD-81 row of `measure/tech-debt.md` and adds a Resolved row
    TD-87 to `measure/tech-debt-archive.md`. The item text starts at `TD-87 (Medium, Open` and ends
    with `funded first.`, before `D11 (Review C N1, Low)`. The other items of the row stay. The
    archive row has: Date 2026-12-18; Track `game_card2d_overtall_card_20261219` as plain text; Item
    the defect; Severity Medium; Status Resolved; and Evidence that names the Green code commit (the
    sha of the commit that changed `src/apk3d/view2d/card2d.ts`), the track, and the corrected cause:
    a stale layout after an `arrange()` tray redraw while the feedback is open, not the `fit()` top-8
    clamp. TD-81 stays Open, TD-93 stays Open in the TD-12 row, and `wc -l measure/tech-debt.md`
    prints 50. Record the commit sha and the three checks.
  - Green result (run 13013, role base `a0b370ce`, phase base `aa3a74df`). Code commit `fb543b21`
    (`src/apk3d/view2d/card2d.ts` plus the four seed-pin files); debt commit `10adac9d`.
    - Pre-fix proof: the targeted Red command at `a0b370ce`, run in a scratch worktree that was
      removed in the same turn, exited 1 with `Test Files 1 failed (1)` and
      `Tests 9 failed | 1 passed (10)` on the rows and messages Red recorded (A-P, A-Q, D-L, C-P,
      C-L, V4-P, B-1 to B-3 fail; K-P passes). Log `/tmp/opencode/card2d/green-prefix-file1.log`.
    - Green command (test-strategy section 4.3, chained through `heavy-run.sh` with
      `PROJECT_GATE_TIMEOUT_SECONDS=5400`; `CHAIN_OVERALL_EXIT=0`, `duration_seconds=2709`;
      log `/tmp/opencode/card2d/green-chain.log`):
      `card2d-overtall.browser.test.ts` `Test Files 1 passed (1)` / `Tests 10 passed (10)`;
      `card2d-overtall-sweep.browser.test.ts` `1 passed (1)` / `5 passed (5)`;
      `thai-lookback-2d.browser.test.ts` `1 passed (1)` / `8 passed (8)`;
      `thai-lookback-2d-scroll.browser.test.ts` `1 passed (1)` / `6 passed (6)`;
      `thai-adversarial.browser.test.ts` `1 passed (1)` / `5 passed | 1 expected fail (6)`;
      NODE5 `Test Files 53 passed (53)` / `Tests 762 passed (762)` (exit 0, the B0 counts).
      Each step exit is 0; exit file `/tmp/opencode/card2d/green-chain.exit` holds 0.
    - Typecheck (TSC, `node node_modules/typescript/bin/tsc --noEmit`): before the first edit and
      after the last edit `tsc_exit=2`, `tsc_errors=53`, `tsc_files=15`, `tsc_new_lines=0`,
      `tsc_owned_errors=0`. Logs `/tmp/opencode/card2d/green-tsc-before.log` and
      `green-tsc-after.log`.
    - FULL against B0: exit 1 at both runs, `duration_seconds=2633` for the final run.
      `numFailedTests 1` against B0's 3; the only failure is B0's
      `tests/preset-colour.test.ts :: preset colour contract: the pinned table of every variant
      asset keeps every pinned asset, preset, and slot, and reports each change by name`;
      0 new failures; the two B0 `tests/games/magic-defense/views-thai-resize.test.ts` failures
      pass now. JSON `/tmp/opencode/card2d/full-b0.json` and `full-final.json`.
    - Seed pin checks: `pin_refs=0` (base 15), `seed_option_refs=0` (base 8),
      `grep -nE -e 'seedInitScript' -e 'seed\?: number' tests/host/thai-shots.ts` prints 3 lines;
      the three Thai files pass in the chain above with the live seed.
    - Artifact checks: P4, P6, P8, and A9 print nothing; no Thai character in the added lines;
      `node measure/tools/generate.mjs --check` exits 0; both frozen Red files keep their SHA-256.
    - `bash measure/doctor.sh` exits 1 with two findings that pre-date Green:
      `plan.md: new track has started tasks` and `tracks.md: registry status differs from
      metadata` (metadata `status: new` against the Red `[~]` flip; a metadata status change is
      closeout work). The strategy's documented live gate, the chain above, passes.

- [x] Task: Review A: correctness review of the Card2D fix. Result: review-a-db5a70e.json (run 13137, pass, audited db5a70e8; role gate exit 1 only for the open later-role tasks of the phase; Nits F1 F2 F3 to tech debt)
  - Audit the changed code, the callers, and the test meaning.
  - Normal case: the tallest card keeps both actions inside the canvas at the phone cases and at
    the desktop case after a Clear tap. Edge cases: a one-row tray, a two-row tray, a card that
    fits (it must not move), a Clear tap followed by one token tap while the feedback is open,
    a card taller than the canvas (row c), and the `nativeAnswers` card of magic-defense.
  - Done-when: every finding has a verdict, and each accepted finding has a change that resolves
    it in the same round.
  - Record: `measure/runs/game_card2d_overtall_card_20261219/review-a-<sha>.json`, the exit code
    of the role gate, and the commits that resolve the findings.
  - Re-audit round 2: review-a-4b845ca.json (run 13369, pass on 4b845cad).
  - Late finding (tech-debt R2-A-F4, R2-A-F5, R2-A-F6, R2-A-F7): the V7-A and V7-B native-answers rows of the adversarial test file do not assert the chip bounds. The canvas-width wait ignores its timeout. The rows use one column and one fixed prompt. V7-B checks only the remaining buttons.

- [x] Task: Review B: security review of the Card2D fix. Result: review-b-db5a70e.json (run 13138, pass, audited db5a70e8; Nits RB-1 to RB-4 to tech debt)
  - Audit input validation, bounds, and data risks in the changed code.
  - Normal case: a tap on a stale or off-canvas target is rejected by the hit test. Edge cases: a
    target outside the canvas, a content height of 0, and a resize while the feedback is open.
  - Done-when: every finding has a verdict, and each accepted finding has a change that resolves
    it in the same round.
  - Record: `measure/runs/game_card2d_overtall_card_20261219/review-b-<sha>.json`, the exit code
    of the role gate, and the commits that resolve the findings.
  - Re-audit round 2: review-b-4b845ca.json (run 13374, pass on 4b845cad).

- [x] Task: Review C: UX and API review of the Card2D fix. Result: review-c-db5a70e.json (run 13139, pass, audited db5a70e8; F1 fixed by the metadata status in_progress; Nits F2 F3 to tech debt)
  - Audit the action reachability and the shared `Card2D` contract.
  - Normal case: a student reaches Look and Continue on the phone and on the desktop. Edge cases:
    the card that moves up when its bottom exceeds the canvas (the top of such a card lies above
    8), the desktop card that was 479 px at game 768x480 and overflowed by 7 px, and the four
    canvas-only callers that must not change.
  - Done-when: every finding has a verdict, and each accepted finding has a change that resolves
    it in the same round.
  - Record: `measure/runs/game_card2d_overtall_card_20261219/review-c-<sha>.json`, the exit code
    of the role gate, and the commits that resolve the findings.
  - Re-audit round 2: review-c-4b845ca.json (run 13371, pass on 4b845cad).
  - Late finding (tech-debt R2-C-F4, R2-C-F5): the strategy literals, the TD-93 count and the P9 Thai grep, have drifted. The 240 s limit of the views-rail-scene three seed-7 test is load-sensitive.

- [x] Task: Adversarial testing: check over-tall cards at risk-based edge cases. Result: adversarial-0669e08.json (run 13145, pass, audited 0669e084; tests commits bbc34636, c0839163, 0669e084; role gate exit 0; Nit F1 to tech debt)
  - Add the risk-based rows to `tests/host/card2d-overtall-adversarial.browser.test.ts`, a new
    file, so that each browser file stays under the 300 s command timeout: the tallest card on
    all three devices, a one-row and a two-row tray, a card that fits (it must not move), a tray
    redraw during the feedback (Clear, then one token) with the redraw checks of harness item 7, a content height of 0, and the
    `nativeAnswers` card of magic-defense. The file copies the local `PHONE_780` constant and
    the `rig.browser.newContext(...)` recipe from
    `tests/host/card2d-overtall.browser.test.ts`; injected cards use the reachability-only
    observation of harness item 6.
  - Run each row with the browser command of the Red task and run `pnpm test`.
  - Done-when: every row has a verdict, and each exposed defect has a change that resolves it.
  - Record: `measure/runs/game_card2d_overtall_card_20261219/adversarial-p1-<sha>.json`, the
    commands, the exit codes, and the commits that resolve the findings.
  - Re-audit round 2: adversarial-4b845ca.json (run 13372, pass on 4b845cad).
  - Late finding (tech-debt R2-ADV-F2, R2-ADV-F3): the same two strategy literal drifts as R2-C-F4, the TD-93 count and the P9 Thai grep.

- [x] Task: UX browser review: check the card on phone and desktop viewports. Result: ux-browser-review-0924901.json (run 13196, pass, audited db5a70e8; commit 86cde25f; role gate exit 0 with PROJECT_DEV_URL; 21 of 21 injected states and 3 of 3 live flows pass; Nits UX-F1 to UX-F4 to tech debt)
  - Capture the three devices of the specification (`DEVICES.P`, `PHONE_780`, `DEVICES.L`) in
    Chromium with the rig of `tests/host/thai-shots.ts` (`startRig`, `DEVICES`). `PHONE_780` is
    not a `DEVICES` entry: copy the local `PHONE_780` constant and the
    `rig.browser.newContext(...)` recipe from `tests/host/card2d-overtall.browser.test.ts`.
  - Check that a real tap triggers both actions in each case and that no action lies below the
    canvas. Save the screenshots to `out/card2d-overtall/`.
  - Done-when: all three cases are captured, all taps are confirmed, and every finding has a
    verdict with a change or an owner.
  - Record: `measure/runs/game_card2d_overtall_card_20261219/ux-browser-review-<sha>.json`, the
    screenshot paths, and the exit code.
  - Re-audit round 2: ux-browser-review-4b845ca.json (run 13373, pass on 4b845cad).

- [x] Task: Phase acceptance: verify every acceptance criterion at a fixed HEAD. Result: phase-acceptance-4b845ca.json (run 13418, pass, audited 4b845cad; role gate exit 1 only for its own open task; re-run after this flip); delta re-run: phase-acceptance-458ef4b.json (run 13449, pass, audited 458ef4b1)
  - Run the acceptance checks at a fixed HEAD with `pnpm test`, `pnpm typecheck` (no new error
    over the baseline of 53 errors in 15 files), and the browser command of the Red task for
    `tests/host/card2d-overtall.browser.test.ts`,
    `tests/host/card2d-overtall-sweep.browser.test.ts`, and
    `tests/host/card2d-overtall-adversarial.browser.test.ts`.
  - Verify criterion 4: run `tests/host/thai-lookback-2d.browser.test.ts`,
    `tests/host/thai-lookback-2d-scroll.browser.test.ts`, and
    `tests/host/thai-adversarial.browser.test.ts` with the browser command above, one run per
    file, with the live random seed in effect.
  - Verify criterion 5 (the debt commit of the Green task). Run `wc -l measure/tech-debt.md` (it must print 50) and `grep -c 'TD-87 (Medium' measure/tech-debt.md` (it must print 0). Check that `measure/tech-debt-archive.md` holds one Resolved TD-87 row and that the TD-12 row still lists TD-93. Record each result.
  - Done-when: criteria 1 to 5 each have a pass or a fail with the command that produced it.
  - Record: the HEAD, the commands, the exit codes, and each result in
    `measure/runs/game_card2d_overtall_card_20261219/phase-acceptance-<sha>.json`.

- [x] Task (deferred:closeout): archive the track and re-check TD-93 after Final acceptance. Result: archived at `measure/archive/game_card2d_overtall_card_20261219/` in commit 424b6e9a; TD-93 re-checked after the fix: it reads Open in the TD-12 row (`measure/tech-debt.md` line 12, UX-F1 joins it) and stays out of scope; Final acceptance passed at 458ef4b1 (run 13461); the closeout manifest and the run artifacts are in the commit that follows 424b6e9a
  - This task runs only after Final acceptance. The phase and final gates do not count this line,
    because the word `deferred` marks it. The closeout role resolves it. The TD-87 debt edit is not
    here: the Green task made it before Phase acceptance.
  - Archive the track: move its folder to `measure/archive/game_card2d_overtall_card_20261219/`, as
    the archived tracks do.
  - Re-check TD-93 after the fix (the HUD strip covers the turn pill of a tall feedback card on the
    desktop). It stays Open in the TD-12 row and out of scope for this track. Record the result of
    the re-check.
  - Run `./measure/generate.sh` and `./measure/doctor.sh`.
  - Done-when: TD-93 reads Open in the TD-12 row, both scripts exit 0, and the track folder sits
    under `measure/archive/`.
  - Record: the TD-93 re-check result, both exit codes, and the archive path.
