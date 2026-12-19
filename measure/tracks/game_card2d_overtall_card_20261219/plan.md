# Implementation plan: Card2D: keep the action row of an over-tall feedback card reachable on phones

Status: new (created 2026-12-19). The plan records execution state. The [specification](./spec.md) owns scope and acceptance criteria.

Funded by the portfolio on 2026-12-19; implementation may start.

Track: `game_card2d_overtall_card_20261219`.

Source: TD-87 in `measure/tech-debt.md`.
`Card2D.fit()` (`src/apk3d/view2d/card2d.ts:794`) anchors the card on the content height it
tracks and clamps a bottom-anchored card to top 8. A sentence-challenge feedback card whose tray
is redrawn while the feedback box is open puts its look action and continue action below the
canvas: game y 1034 for a one-row tray and 1059 for a two-row tray on the 480x960 phone canvas.
On a phone viewport a real tap cannot reach the actions.
The tallest supported sentence-challenge card is defined in the specification: 438 game px and
7 rendered lines (1 ask line, 2 tray rows, 4 feedback lines) at the 460 px phone card width,
from `aunt-anna-and-the-band` s-1.

## Rules

- Commit by explicit path. Other sessions share the checkout and the git index. Never push.
- A task is `[x]` only with its result on the line or under it: the command, the exit code, and the evidence path.

## Phase 1: Fix the over-tall card

- [ ] Task: Red: failing phone and desktop rows for the tallest card (unpinned seed)
  - New file `tests/host/card2d-overtall.browser.test.ts`, a vitest browser file. Run it with:

    ```bash
    HEAVY_MIN_AVAIL_MB=1500 XAUTHORITY=<current display auth> bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "timeout -k 10 300 node_modules/.bin/vitest run --config vitest.browser.config.ts tests/host/card2d-overtall.browser.test.ts --maxWorkers=1"
    ```

    `vitest.config.ts` excludes `**/*.browser.test.ts`, so `pnpm test` does not run this file.
  - Row a, the direct fixture: mount the real `Card2D` with the tallest supported content at the
    phone case of the specification, drive it to the feedback state, then redraw the tray (a tap
    on Clear, which stays tappable while the feedback is open), and assert that the look action
    and the continue action lie inside the canvas and that a real pointer tap triggers each
    action. Before the fix the action row sits at game y 1059 for the tallest card (1034 for a
    one-row tray), below the 960 px canvas, so this row fails by construction.
  - Row b, the live flow: a seed sweep over the seeds 1 to 8 on the live look-back flow. Each
    seed asserts that both actions are reachable by a real tap. Seed 1 fails at the base
    (`measure/archive/game_thai_localization_20260928/plan.md`, seed table of run 12123).
  - Desktop row, viewport 1280x800 (game 768x480, top anchor): the same two assertions at the
    desktop size. This Red task owns the desktop row.
  - Reuse the look-back rig helpers of `tests/host/thai-shots.ts`: `openLookBack`,
    `wrongUntilLookBack`, `tapLookUntilReader`, `tapCard`, `stableTap`, and `DEVICES`
    (`tests/host/thai-shots.ts:291` and `:1577-1821`). Do not duplicate the real-tap and the
    stable-target logic.
  - Done-when: row a, row b, and the desktop row fail before the fix, and each failure names the
    action point that lies outside the canvas.
  - Record: the test file, the command, the exit code, and the failing assertion.

- [ ] Task: Green: fix Card2D.fit so the action row stays on screen
  - Change `src/apk3d/view2d/card2d.ts` so that a card taller than its canvas area keeps the
    action row fully inside the canvas: the action row is pinned at the bottom edge with its
    normal margin, the card body above it shrinks and scrolls or clips with a visible scroll
    affordance, and no action is ever below the canvas. The top-anchored desktop path keeps its
    present behaviour unless it also overflows. Callers whose card fits stay byte-identical.
  - Keep the canvas-only default behaviour of the four default callers
    (`src/apk3d/view2d/card2d.ts:424-426`).
  - Canvas-only default test: add a row that mounts the default `Card2D` with a card that fits
    and pins its exact geometry (the box position, the action row, and the canvas target list)
    and pins that it creates no DOM answer layer, so a change to a fitting card fails. Prior art:
    `tests/games/magic-defense/views-regress.test.ts:995`.
  - Seed pin removal: remove `PINNED_2D_LOOKBACK_SEED` from `tests/host/thai-shots.ts:689` and
    from the three files that import it (`tests/host/thai-lookback-2d.browser.test.ts`,
    `tests/host/thai-lookback-2d-scroll.browser.test.ts`, and
    `tests/host/thai-adversarial.browser.test.ts`, where ADV-P4-B1 asserts the pin value and the
    single-draw behaviour), and update ADV-P4-B1 to assert the live seed. Run the three files
    with the browser command above, one run per file, and run `pnpm test` for the node rows of
    `tests/host/`.
  - Done-when: row a, row b, and the desktop row pass; the canvas-only default row passes; the
    three Thai browser files pass without the pin; and `pnpm test` passes for the five games
    that construct `Card2D`.
  - Record: the changed file, the commands, the exit codes, and the test results.

- [ ] Task: Review A: correctness review of the Card2D fix
  - Audit the changed code, the callers, and the test meaning.
  - Normal case: the tallest card keeps both actions inside the canvas at the phone case and at
    the desktop case. Edge cases: a one-row tray, a two-row tray, a card that fits, the
    top-anchored desktop clamp, and the `nativeAnswers` card of magic-defense.
  - Done-when: every finding has a verdict, and each accepted finding has a change that resolves
    it in the same round.
  - Record: `measure/runs/game_card2d_overtall_card_20261219/review-a-<sha>.json`, the exit code
    of the role gate, and the commits that resolve the findings.

- [ ] Task: Review B: security review of the Card2D fix
  - Audit input validation, bounds, and data risks in the changed code.
  - Normal case: a tap on a stale or off-canvas target is rejected by the hit test. Edge cases: a
    target outside the canvas, a content height of 0, and a resize while the feedback is open.
  - Done-when: every finding has a verdict, and each accepted finding has a change that resolves
    it in the same round.
  - Record: `measure/runs/game_card2d_overtall_card_20261219/review-b-<sha>.json`, the exit code
    of the role gate, and the commits that resolve the findings.

- [ ] Task: Review C: UX and API review of the Card2D fix
  - Audit the action reachability and the shared `Card2D` contract.
  - Normal case: a student reaches Look and Continue on the phone and on the desktop. Edge cases:
    the scroll affordance of a clipped card body, the top-anchored desktop card that overflows by
    7 px today, and the four canvas-only callers that must not change.
  - Done-when: every finding has a verdict, and each accepted finding has a change that resolves
    it in the same round.
  - Record: `measure/runs/game_card2d_overtall_card_20261219/review-c-<sha>.json`, the exit code
    of the role gate, and the commits that resolve the findings.

- [ ] Task: Adversarial testing: check over-tall cards at risk-based edge cases
  - Add the risk-based rows to `tests/host/card2d-overtall.browser.test.ts`: the tallest card at
    both viewports, a one-row and a two-row tray, a card that fits (it must not move), a tray
    redraw during the feedback (Clear, then one token), a content height of 0, and the
    `nativeAnswers` card of magic-defense.
  - Run each row with the browser command of the Red task and run `pnpm test`.
  - Done-when: every row has a verdict, and each exposed defect has a change that resolves it.
  - Record: `measure/runs/game_card2d_overtall_card_20261219/adversarial-p1-<sha>.json`, the
    commands, the exit codes, and the commits that resolve the findings.

- [ ] Task: UX browser review: check the card on phone and desktop viewports
  - Capture the phone case (viewport 390x780) and the desktop case (viewport 1280x800) in
    Chromium with the rig of `tests/host/thai-shots.ts` (`startRig`, `DEVICES`).
  - Check that a real tap triggers both actions in each case and that no action lies below the
    canvas. Save the screenshots to `out/card2d-overtall/`.
  - Done-when: both cases are captured, both taps are confirmed, and every finding has a verdict
    with a change or an owner.
  - Record: `measure/runs/game_card2d_overtall_card_20261219/ux-browser-review-<sha>.json`, the
    screenshot paths, and the exit code.

- [ ] Task: Phase acceptance: verify every acceptance criterion at a fixed HEAD
  - Run the acceptance checks at a fixed HEAD with `pnpm test`, `pnpm typecheck`, and the browser
    command of the Red task for `tests/host/card2d-overtall.browser.test.ts`.
  - Verify criterion 4: run `tests/host/thai-lookback-2d.browser.test.ts`,
    `tests/host/thai-lookback-2d-scroll.browser.test.ts`, and
    `tests/host/thai-adversarial.browser.test.ts` with the browser command above, one run per
    file, with `PINNED_2D_LOOKBACK_SEED` removed and the live random seed in effect.
  - Done-when: criteria 1 to 5 each have a pass or a fail with the command that produced it.
  - Record: the HEAD, the commands, the exit codes, and each result in
    `measure/runs/game_card2d_overtall_card_20261219/phase-acceptance-<sha>.json`.

- [ ] Task: Closeout: mark TD-87 Resolved and archive the track
  - Remove the Thai Phase 4 seed pin after the fix lands (the files and commands of the Green
    task) and record the pass of the three Thai browser files without the pin.
  - Mark TD-87 Resolved inside the TD-81 row of `measure/tech-debt.md`. TD-87 is item text in
    that row, not a row of its own. The registry stays at 50 lines, so the row moves to
    `measure/tech-debt-archive.md` only when the header sends it there; TD-81 keeps its other
    open items.
  - Leave TD-93 Open in the TD-12 row: it is out of scope for this track.
  - Run `./measure/generate.sh` and `./measure/doctor.sh`.
  - Done-when: TD-87 reads Resolved, both scripts exit 0, and the track is archived.
  - Record: the commit, both exit codes, and the archive path.
