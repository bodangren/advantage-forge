# Implementation plan: Card2D: keep the action row of an over-tall feedback card reachable on phones

Status: new (created 2026-12-19). The plan records execution state. The [specification](./spec.md) owns scope and acceptance criteria.

Funding: none yet. Implementation capacity is not allocated until the portfolio funds this card (PM decision 2026-12-19). The localization gates run first.

Track: `game_card2d_overtall_card_20261219`.

Source: TD-87 in `measure/tech-debt.md`.
`Card2D.fit()` (`src/apk3d/view2d/card2d.ts:794`) clamps a bottom-anchored card to top 8.
An over-tall sentence-challenge feedback card then puts its look action and continue action below the canvas.
On a phone viewport, a real tap cannot reach the actions.

The track is unfunded. No task is started and no capacity is allocated.

## Rules

- Commit by explicit path. Other sessions share the checkout and the git index. Never push.
- Do not start the implementation before the portfolio funds this card.
- A task is `[x]` only with its result on the line or under it: the command, the exit code, and the evidence path.

## Phase 1: Fix the over-tall card

- [ ] Task: Red: a failing phone-viewport row for the tallest card (unpinned seed)
  - Add a browser test row at 390x780 with the tallest supported sentence-challenge card.
  - Use an unpinned seed and the largest supported content.
  - Assert that `elementFromPoint` is not null for the look action and the continue action.
  - Assert that a real pointer tap triggers each action.
  - Done-when: the row fails before the fix and passes after the fix.
  - Record: the test file, the command, the exit code, and the failing assertion.

- [ ] Task: Green: fix Card2D.fit so the action row stays on screen
  - Change `src/apk3d/view2d/card2d.ts` so an over-tall bottom-anchored card keeps its action row on screen.
  - Keep the canvas-only default behaviour of other callers.
  - Done-when: the Red row passes, the desktop viewport case passes, and the tests of every game that uses Card2D pass.
  - Record: the changed file, the commands, the exit codes, and the test results.

- [ ] Task: Review A: correctness review of the Card2D fix
  - Audit the changed code, the callers, and the test meaning.
  - Record the findings and the changes that resolve them.

- [ ] Task: Review B: security review of the Card2D fix
  - Audit input validation, bounds, and data risks in the changed code.
  - Record the findings and the changes that resolve them.

- [ ] Task: Review C: UX and API review of the Card2D fix
  - Audit the action reachability and the shared Card2D contract.
  - Record the findings and the changes that resolve them.

- [ ] Task: Adversarial testing: check over-tall cards at risk-based edge cases
  - Add risk-based tests for the tallest card and the largest supported content.
  - Run the tests and record the results.

- [ ] Task: UX browser review: check the card on phone and desktop viewports
  - Capture the phone and desktop cases in a browser.
  - Check that a real tap triggers both actions.
  - Record the screenshots and the findings.

- [ ] Task: Phase acceptance: verify every acceptance criterion at a fixed HEAD
  - Run the acceptance checks at a fixed HEAD.
  - Verify that the Thai Phase 4 look-back tests pass with the seed pin removed.
  - Record the HEAD, the commands, the exit codes, and each result.

- [ ] Task: Closeout: mark TD-87 Resolved and archive the track
  - Remove the Thai Phase 4 seed pin after the fix lands.
  - Mark TD-87 Resolved and move the debt row to the archive.
  - Run `./measure/generate.sh` and `./measure/doctor.sh`.
  - Record the commit and the exit codes.
