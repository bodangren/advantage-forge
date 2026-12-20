# Test strategy: Card2D over-tall card, Phase 1

Track: `game_card2d_overtall_card_20261219`. Phase: "Phase 1: Fix the over-tall card". This is the only phase.

Role base: `9dfd7827107b2324afe47435ae056e0a73d8afc8` (strategy run 12983). Spec review round 5 passed at this head (run 12979, no finding). The spec and the plan are unchanged since commit `e01c7503`. This strategy does not reopen them.

The strategy role ran no browser, build, typecheck, or test. Every value below comes from the repository text, from `src/apk3d/view2d/card2d.ts`, or from the spec. A value that needs a run says "Red records it".

`measure/anti-patterns.md` does not exist in this repository. The strategy uses the canonical catalog `~/.agents/skills/measure-orchestrator/references/anti-pattern-catalog.md` (A2 to A11; A1 and A8 are retired).

## 1. Risk and review applicability

The orchestrator reads the first table. Do not add another table with the header cells of this one.

| Phase | Risk | Review A | Review B | Review C | Adversarial | UX | Acceptance |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Phase 1 | high | Applicable | Applicable (narrow) | Applicable | Applicable | Applicable | Applicable |

| Gate | Applies | Scope and reason |
| --- | --- | --- |
| Review A (correctness) | Yes | The fix changes one shared class. The hazards are in section 3. The review reads the diff, the callers, and the meaning of each row. |
| Review B (security) | Yes, narrow | The change adds no network call, secret, file write, shell call, environment read, or HTML sink. The plan task names bound and stale-state cases on changed arithmetic and event handlers. The review covers those cases only (section 9.4). |
| Review C (UX and API) | Yes | `Card2D` is a shared contract with five callers. The review also reads the reachability of Look and Continue on three devices. |
| Adversarial testing | Yes | The mutations of section 10 and the rows V1 to V7. A mutation run is the only proof that a guard row can fail. |
| UX browser review | Yes | The defect is visible only in a real browser with a real tap. `src/apk3d/view2d/card2d.ts` is a UX-relevant path, so the gate needs `PROJECT_DEV_URL` (section 5.3). |
| Phase acceptance | Yes | It runs on an immutable HEAD and verifies the five criteria of the spec. |

Risk is `high` for the phase. The cause: one change in a class that five game views share. The harmful direction is a student who cannot tap Continue. The other direction is a fitting card that moves in one of the four other games.

| Part | Risk | Reason |
| --- | --- | --- |
| Red files | medium | A wrong oracle gives a false pass or a false fail to Green. |
| Green: `card2d.ts` | high | Shared by five views. A lost pending result stops the game. |
| Green: seed pin removal | medium | Three Thai files then run with a random seed. A flaky row can appear. |
| Green: debt commit | low | The traps are the 50-line limit and the TD-93 text in the TD-12 row. |
| Reviews, adversarial, UX, acceptance | report-only | They change no product file. |

If the orchestrator marks Review B "not applicable", the Review B line of `plan.md` needs a `[x]` mark with a commit SHA and the reason. The phase gates count the task as incomplete otherwise. This strategy recommends one narrow Review B run.

## 2. Hard rules and their proofs

| Id | Rule | Proof |
| --- | --- | --- |
| P1 | The card does not scroll, clip, or shrink its text. | Rows C-P and C-L read the content height `y` and the height of the card paper (section 6.3). The two values are equal. The count of `Text` objects in the card does not change across the move. |
| P2 | The five callers stay byte-identical. | The track commits touch one path under `src/`: `src/apk3d/view2d/card2d.ts` (check below). |
| P3 | Green does not edit a Red file. | Red records the SHA-256 of each Red file. A diff of the two Red files between `<red_sha>` and HEAD prints nothing (check below). |
| P4 | A new test file has no `.only`, `.skip`, or `.todo`. | The grep below prints nothing (exit 1). |
| P5 | No pass condition holds a measured card count, height, or offset. | Rows read `game.size()`, the canvas rectangle, and the card height at run time. Exception: row K-P pins the base literals, because it proves "byte for byte". |
| P6 | A tap is a real pointer tap. | The rows use the copied `tapCard`. The grep below prints no tap path. Review A reads each hit. |
| P7 | Never push. Commit by explicit path. | Each commit lists its paths. No command pushes. |
| P8 | The new files do not import the seed pin. | The grep below prints nothing. Green removes the pin, so an import would break Red. |
| P9 | The track changes no pack and no Thai text. | The last check below prints nothing. Its control exits 0. |

Other sessions commit to the same branch. A scope check therefore reads only the commits of this track. These commands are the checks of P2 to P9:

```bash
TRACK=game_card2d_overtall_card_20261219
# P2: the paths of the track commits under src/
git log --grep="track_id: $TRACK" --name-only --format= <phase_base_sha>..HEAD | sort -u | grep '^src/'
# P3: the two Red files, red commit to HEAD
git diff --name-only <red_sha>..HEAD -- tests/host/card2d-overtall.browser.test.ts tests/host/card2d-overtall-sweep.browser.test.ts
# P4
grep -nE -e '\.only\b' -e '\.skip\b' -e '\.todo\b' tests/host/card2d-overtall*.browser.test.ts
# P6
grep -nE -e 'dispatchEvent' -e '\.emit\(' tests/host/card2d-overtall*.browser.test.ts
# P8
grep -n 'PINNED_2D' tests/host/card2d-overtall*.browser.test.ts
# P9: added lines with a Thai character (control: printf '\xe0\xb8\x81' | grep -P '[\x{0E00}-\x{0E7F}]' exits 0)
git log --grep="track_id: $TRACK" -p --format= <phase_base_sha>..HEAD | grep '^+' | grep -P '[\x{0E00}-\x{0E7F}]'
```

The P2 command prints exactly one line, `src/apk3d/view2d/card2d.ts`. Each other command prints nothing.

## 3. Hazards of the phase

| Id | Hazard | Rows that catch it |
| --- | --- | --- |
| R1 | After a redraw, the feedback or the action row keeps its old position (the defect). | A-P, A-Q, D-L, B-s, V1, V4 |
| R2 | The re-laid action row does not resolve the pending result. The game never continues. | A-P, A-Q, V4 |
| R3 | A ghost or duplicate chip stays after the re-layout. It keeps an old handler. | Redraw counts, V4 display-list check |
| R4 | The gap between the feedback box and the action row differs from `GAP` (8 game px). | Redraw gap check (section 6.2) |
| R5 | `fit()` moves a fitting card, or moves an over-tall card too far. | K-P, V3, C-P, C-L |
| R6 | The over-tall move works for one anchor only (bottom on the phone, top on desktop). | C-P, C-L, V3 |
| R7 | On the native-answers card, the DOM buttons and the canvas chips fall out of step after a move in `fit()`. | V7, the live magic-defense files |
| R8 | A caller outside the redraw path changes: castle-defense, archers-revenge, rpg-battle, or magic-defense. | K-P, NODE5 against B0 |
| R9 | The seed pin removal exposes a flaky Thai row. | B-1 to B-8, the three Thai files, two independent runs |
| R10 | A bound check that compares a `NaN` value passes. | The finite checks of section 6.2, V5 |
| R11 | The debt edit removes another open item, or the registry passes 50 lines. | Criterion 5 checks (section 9.7) |

Hazard R2 has a second generation. The handler of an action chip sets `this.y` back to the row top (`card2d.ts:707`). After a redraw, that top is stale. The game then calls `buttons()` again, and the new row stands at the stale top. The injected rows reach this state (Look tap, then `buttons([look, go])`). The row V4 adds a redraw after the second row.

## 4. Gate commands

### 4.1 Environment

The orchestrator sets these values for every gate. The inner command strings of section 4.2 run through the wrapper.

- `MEASURE_HEAVY_RUN=/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh` and `HEAVY_MIN_AVAIL_MB=1500`.
- `XAUTHORITY=/run/user/1001/<file>`. The file is `.mutter-Xwaylandauth.*`. At this run the name was `.mutter-Xwaylandauth.9ROC03`. The name changes at each login, so run `ls -a /run/user/1001/` first.
- `PROJECT_GATE_TIMEOUT_SECONDS=5400` for the Green gate. The default is 3600 and the chain below can pass it.

### 4.2 Commands

| Name | Inner command |
| --- | --- |
| `BROWSER <file>` | `timeout -k 10 300 node_modules/.bin/vitest run --config vitest.browser.config.ts <file> --maxWorkers=1` |
| `NODE5` | `env -u DISPLAY timeout -k 30 3000 node_modules/.bin/vitest run tests/games/monster-encounters tests/games/castle-defense tests/games/archers-revenge tests/games/rpg-battle tests/games/magic-defense --maxWorkers=1` |
| `TSC` | `node node_modules/typescript/bin/tsc --noEmit > <log> 2>&1; echo tsc_exit=$?` |
| `FULL` | `env -u DISPLAY timeout -k 30 7200 node node_modules/vitest/vitest.mjs run --maxWorkers=1 --reporter=json --outputFile=<json>` |

`vitest.config.ts` excludes `**/*.browser.test.ts`. So `NODE5` and `FULL` never run a browser file of this track. A green `FULL` proves nothing about the new rows. Only the `BROWSER` commands carry that proof.

`NODE5` includes real Chromium files of magic-defense (for example `views-rail-tall-card.test.ts`). `env -u DISPLAY` follows the Riven strategy (`measure/tracks/riven_base_character_20261009/test-strategy.md`, section 3). Red records at the first run whether this form works and corrects this line if it does not.

### 4.3 Gate strings

- `RED_TEST_COMMAND` is `BROWSER tests/host/card2d-overtall.browser.test.ts`. It expects exit 1. File 1 holds rows A-P, A-Q, C-P, and C-L, which fail on purpose.
- `GREEN_TEST_COMMAND` chains with `&&`: `BROWSER` for `card2d-overtall`, `card2d-overtall-sweep`, `thai-lookback-2d`, `thai-lookback-2d-scroll`, and `thai-adversarial`, then `NODE5`. Each file keeps its own 300 s limit.
- For the adversarial gate the orchestrator sets `PROJECT_TESTS` to the Green chain plus `BROWSER tests/host/card2d-overtall-adversarial.browser.test.ts`. The environment value wins over `measure/gates.json`. The full suite belongs to the phase acceptance (section 9.8) and to Final acceptance.
- The inner loop is `vitest run --changed HEAD~1`. It never replaces a gate.

### 4.4 Records

- Labeled counts (A3): a record quotes `Test Files <n> failed | <m> passed` and `Tests <n> failed | <m> passed` from the vitest summary. A bare digit never satisfies a gate.
- Typecheck record: run `TSC` before the first edit and after the last edit of the phase. Record `tsc_exit`, `tsc_errors` (the count of lines with `error TS`), `tsc_owned_errors`, and `tsc_new_lines`. Compute `tsc_new_lines` with `comm -13` on the two sorted lists. The plan states a base of 53 errors in 15 files. Red measures the base at this head and records it.
- Owned paths for `tsc_owned_errors`: `src/apk3d/view2d/card2d.ts`, `tests/host/card2d-overtall*.ts`, and the four Thai test files that Green edits (`tests/host/thai-shots.ts` and the three browser files). The gate passes with `tsc_new_lines=0` and with `tsc_errors` not above the base value.
- B0 of `NODE5`: Red runs `NODE5` once at the head where it starts. It records the labeled counts and the full name of each failed test.
- B0 of `FULL`: Red starts one `FULL` run at that head, in the background and through the wrapper. It takes about 90 minutes in the Riven record. A recent closeout run of another track can serve as B0 when `git diff --name-only <that sha> <phase_base_sha> -- tests src assets packs scripts` prints no path.
- Wording of a suite claim (A5): "full suite passes" needs exit 0. With a non-empty B0 the plan writes "no new failure; <n> baseline failures remain" and lists their names.

## 5. Fixtures, harness, and live proof

### 5.1 What is real and what is injected

- Real: the real `Card2D`, the real Phaser scene, Chromium, and the vite server of the rig. The pointer input is real. It uses the copied `tapCard`, `stableTap`, `tapPoint`, and `readTap`.
- Injected: the card content. The rows call the public methods of the live `Card2D` (`begin`, `pill`, `line`, `arrange`, `feedback`, `buttons`). The game `ask()` stays pending. These rows assert reachability only.
- Game-level proof (reader open, Continue ends the card) lives in Row b alone. It runs the real look-back flow.
- Mocked: nothing in the new browser files. The node rows in `tests/games/magic-defense/views-regress.test.ts` use a fake scene and a fake DOM. They prove API and DOM-layer facts. They do not prove pixels or taps.

### 5.2 Fixtures

- Injected rows: story `aunt-anna-and-the-band`, sentence s-1, level read from `loadCheckedIndex(DEMO_DIR)`. The eight tokens are the words of the sentence. The rows read the words from the pack. They do not hold a copy.
- Row b: story `mias-balloon-animals`, level A0, query `?qc=1&renderer=phaser`, seeds 1 to 8 through `DevOpts.seed`.
- Devices: `DEVICES.P`, `DEVICES.L`, and the local `PHONE_780` (390x780, scale 2, mobile, touch). The rows read the canvas rectangle and `game.size()` at run time.
- Capture: a prototype patch of `Card2D.begin` before `startGame` stores `this` in `window.__card2dLive`. A null capture fails the row with a message that names the capture.

### 5.3 Dev URL for the UX gate

The `ux-browser-review` gate needs `PROJECT_DEV_URL` because `card2d.ts` changes. The rig starts its own server on a random port, so the gate needs another one. The orchestrator starts a vite server for `vite.demo.config.ts` with the file watcher off, as `startRig` does. It sets `PROJECT_DEV_URL` to the local URL and stops the server after the gate. Precedent: `measure/archive/game_2d_parity_20260928/test-strategy.md`, section 8.

## 6. Rows

### 6.1 Row list

"Red" tells the expected result at Red. `fail`: the row fails on its own assertion. `guard`: the row passes and protects a rule that Green could break. `record`: either result is allowed and Red records it.

| Id | File | Case | Red |
| --- | --- | --- | --- |
| A-P | 1 | Row a on `DEVICES.P`: tallest card, two-row tray, Clear, then one token. | fail |
| A-Q | 1 | Row a on `PHONE_780`. | fail |
| D-L | 1 | The desktop row on `DEVICES.L` (game 853x480). | record |
| C-P | 1 | Row c on `DEVICES.P`: synthetic card with height H + 1. | fail |
| C-L | 1 | Row c on `DEVICES.L`. | fail |
| K-P | 1 | Canvas-only default control row on `DEVICES.P`. | guard |
| B-1 to B-4 | 1 | Row b, seeds 1 to 4. | record |
| B-5 to B-8 | 2 | Row b, seeds 5 to 8. | record |
| V1 to V5, V7 | 3 | The adversarial rows (section 9.5). V6 is a probe by the role and not a vitest row. | not at Red |

File 1 is `tests/host/card2d-overtall.browser.test.ts`. File 2 is `tests/host/card2d-overtall-sweep.browser.test.ts`. File 3 is `tests/host/card2d-overtall-adversarial.browser.test.ts`.

### 6.2 Assertions of the injected rows

Each injected row does the following in this order.

1. Precondition (a hard `expect`). Before Clear, `card().targets` holds 8 `tray` targets. The tray targets stand on 2 distinct y values for the tallest card. The row names the count it read.
2. Redraw proof. After Clear, the `tray` targets are 0 and the `token` targets are 8. After the next token tap, the `token` targets are 7 and the `tray` targets are 1.
3. Reachability, for `look` and `go` (a soft `expect` for each fact). The CSS point lies inside the canvas rectangle and inside the viewport. `document.elementFromPoint` is not null and returns the canvas or a descendant. The coordinates are finite.
4. Real tap. The look tap resolves the stored promise to `look`. The harness calls `buttons([look, go])` again and stores the new promise. It reads the new targets, repeats the reachability facts for them, and taps `go`. The new promise resolves to `go`. Each wait is at most 5000 ms.
5. Redraw checks. Rows A-P, A-Q, D-L, V1, and V4 run them after Clear and again after the next token tap. They are the gap and the counts of the plan, harness item 7. The gap is `(look.y - box.y - 21) - (paper.y + paper.h)` in the card frame. It equals 8. The targets hold exactly one `action` `look` and one `action` `go`.
6. Not asserted here: reader open and card end. Those belong to Row b.

The card has two papers. The card paper is the `bg` Graphics that `fit()` draws. The feedback paper is the Graphics object that `feedback()` adds at `card2d.ts:670`. The gap check reads the feedback paper. Red finds it. The recommended method: take the Graphics prototype from `card.scene.add.graphics()`, patch `fillRoundedRect`, and keep the last call for each Graphics object. The feedback paper is the object whose call has `x = 10` and `width = card width - 20`. Red records the method. The recorder needs one non-empty proof: it finds the feedback paper in the first layout, before Clear, with a gap of 8.

### 6.3 Row c, the control row, and Row b

- Row c builds the tallest card and adds explanation text until the live height `y` at `fit()` is H + 1 (H from `game.size()`). Red records how it reached the height. When the exact value is out of reach, the row uses the nearest height above H and asserts against the height it read.
- Row c assertions (soft), in four parts:
  - The card bottom `box.y + y` is at most H and at least H - 0.5.
  - The height of the card paper equals `y`. The paper height is the recorded `fillRoundedRect` call of `fit()`.
  - The `Text` object count equals the count before the move.
  - Both actions meet section 6.2, items 3 and 4.
- The bottom is pinned to H because the fix policy says "until its bottom is at the canvas height". A bound of "at most H" alone passes a card that moves too far (mutation M6).
- Row c before the fix, from the `fit()` formula: the box top is 8 and the card paper bottom is H + 9. The action centre is H - 26. The row fails on the card bottom. After the fix: top -1, bottom H, action centre H - 35.
- Row K-P injects a default card that fits: `begin`, `pill`, `line`, `choose` of three options, and `feedback(false, text, [look, go])`. It never redraws.
- Red pins three values as literals at the base head. They are the box top, the `look` and `go` targets, and the absence of any `.apk2d-answers` node. A target is kind, id, x, and y. The action y is 915 on the phone.
- A literal that Red cannot record makes the row blocked.
- Row b follows the plan: at most 4 look-back turns; the first feedback card with a `clear` target is the sentence card. At every feedback card it asserts reachability. At the sentence card it taps Clear, asserts reachability, taps Look (the reader opens), closes the reader, and taps Continue. `card().awaiting` then leaves `'feedback'` within 8000 ms. A timeout fails with the seed, the turn, and `Continue did not end the feedback card`.
- Row b counts: it records per seed `sentence_card_turn=<n>` and `reachability_checks=<n>`. The row fails when `reachability_checks` is 0.
- A seed that reaches no sentence card in 4 turns fails with the labeled message of the plan. That failure is stable across Red and Green, because the seed fixes the quest order. Red does not weaken the precondition and does not change the seed set. The orchestrator decides (spec criterion 1 names seeds 1 to 8).

### 6.4 Assertion rules (oracle)

- Bounds use the positive form: `x >= 0 && x <= W`. A negated comparison passes on `NaN` (R10).
- Every coordinate read is finite (`Number.isFinite`). A non-finite value fails the row with the name of the field.
- A failure message names the target id, the point, and the rectangle. A log then shows the reason without a debugger.
- Independent facts use `expect.soft`, so the Red log lists every violated fact. A precondition uses a hard `expect`.
- Every wait and every loop has a bound. No `waitForTimeout` replaces a state wait.
- A list assertion first asserts that the list is not empty (A4).

## 7. Falsifier table

| Row | Falsifier (the change that makes it fail) |
| --- | --- |
| A-P, A-Q, D-L | M1 (no re-layout), M2 (old targets stay), M3 (gap), M4 (lost result), M9 (ids swapped). |
| C-P, C-L | M5 (no move), M6 (moves too far), M7 (moves a fitting card), M8 (wrong test of the bottom). |
| K-P | M7 (the move applies to every card). |
| B-s | M1 on a tall sentence card. M4 (Continue never resolves). |
| V1 | M1, M3. |
| V2 | M15 (the re-layout assumes a two-row tray). |
| V3 | M7, M8. |
| V4 | M2, M4, M11, M12. |
| V5 | M16 (the `fit()` guard on a missing box is gone). |
| V6 | M13, M14. |
| V7 | M10. |
| Debt checks | A lost TD-81 item, a registry over 50 lines, a lost TD-93 text, a missing archive row. |

## 8. Intentionally red suites

- Red adds only browser files, and `vitest.config.ts` excludes them. So the node aggregate suite (`pnpm test`) stays as it was at every step of this track.
- Between the Red commit and the Green commit, rows A-P, A-Q, C-P, and C-L fail on purpose. Nobody pushes in that window. This track never pushes.
- The aggregate suite has failures that other tracks own. Known case: `tests/preset-colour.test.ts` (recorded by the Thai and Riven strategies; Red confirms or corrects it in B0). Other sessions can add more.
- The aggregate result is never evidence for this track on its own. A closeout `FULL` run must fail a subset of B0 and no file that this track owns.
- The plan text "`pnpm test` passes for the five games" means `NODE5` fails no test outside B0. It does not mean exit 0 of the whole suite.

## 9. Gates by task

### 9.1 Red

- Run: B0 records (section 4.4), then write files 1 and 2, then run each file alone with `BROWSER`.
- Record (labeled) the commands, the exit codes, and the `Test Files` and `Tests` counts. Record `duration_seconds=<n>` for each file.
- Record the failing rows with their first failing message, the result of D-L, and the result and `sentence_card_turn` of each seed.
- Wrong-reason check: `rows_wrong_reason=0`. A row is not red when it fails by exit 124, a null `__card2dLive`, or an `__apk3dReady` timeout. A launch error or an import error does not count either.
- Done-when (plan, plus): A-P and A-Q name `look` with a game y above H. C-P and C-L name the card bottom above H. K-P passes. File 1 stays under 240 s, or Red moves seeds to file 2 and records it. Each seed from 1 to 8 stays in exactly one file.
- Red records the SHA-256 of each Red file after the commit (rule P3).

### 9.2 Green

- Gate: `GREEN_TEST_COMMAND` exits 0. The record quotes the labeled counts of each file.
- Scope: rule P2 (one source file), rule P3 (Red files frozen), `tsc_new_lines=0`, and `NODE5` equal to B0 or a subset.
- Seed pin removal. Each check prints a labeled value:
  - `pin_refs=$(grep -rn 'PINNED_2D_LOOKBACK_SEED' tests src scripts | wc -l)` is 0. The base value is 15 lines across 4 files, so the zero is real.
  - `seed_option_refs=$(grep -nE 'seed: ' tests/host/thai-lookback-2d.browser.test.ts tests/host/thai-lookback-2d-scroll.browser.test.ts | wc -l)` is 0. The base value is 8 lines (6 option lines and 2 comment lines).
  - `grep -nE -e 'seedInitScript' -e 'seed\?: number' tests/host/thai-shots.ts` prints both names (exit 0). The base prints 3 lines.
  - Each of the three Thai files passes in its own `BROWSER` run. The live seed differs per run. Phase acceptance runs them again, which gives a second draw.
- Debt commit (last step, after the code commit): section 9.7 checks, run on the Green head.
- Green names, for each of R1 to R6, the row that proves it at the Green head.

### 9.3 Review A (correctness)

- Read the diff `phase_base_sha..HEAD` for `card2d.ts`, and the five call sites.
- Check hazards R1 to R6 against the code. For R2, find where the resolver of `feedback()` and of each `buttons()` call is stored, and prove that a re-layout keeps it.
- Check the stale `top` of the `buttons()` handler (`card2d.ts:690` and `:707`). After a redraw, the handler must set `this.y` to the current row top.
- Check the explicit-state convention of `AGENTS.md`: the feedback-open flow is one discriminated state, not parallel boolean flags. Count new `boolean` fields: `git diff <phase_base_sha>..HEAD -- src/apk3d/view2d/card2d.ts | grep -E '^\+.*: boolean'` and judge each hit.
- Check that `fit()` keeps `placeAnswers()` as its last call, and that the rule uses `>` on `top + h`.
- Read each Red row against section 6.4 and section 7. A row without a falsifier is a finding.
- Check that the plan quotes a command, an exit code, and labeled counts for each claim (A5, A6, A11).

### 9.4 Review B (security, narrow)

- Arithmetic: the inputs of `setPosition` and `fillRoundedRect` stay finite. Check three cases: a zero or negative canvas height, an area of zero size, and a content height of 0.
- Stale state: after a re-layout, `local` holds no entry of a destroyed chip. The handler of a destroyed chip cannot resolve a result or change `this.y`.
- Hit test: a target outside the canvas has no pointer path. The fix adds no DOM hit layer to a default card.
- Resize while the feedback is open: on the native-answers card, `onResize` runs `layoutNative()`, which calls `fit()` again. The new rule must not loop, and the `shutdown` handler must still remove the listener. On the default card, no code runs on resize. The review records that behavior.
- Input: the markup flows to Phaser `Text` objects only. `grep -c innerHTML src/apk3d/view2d/card2d.ts` printed 0 at the base and must print 0. The `rich()` parser stays unchanged.
- No new network, file, shell, or environment input. The review states each of these as checked.

### 9.5 Adversarial testing

File 3 holds the rows V1 to V5 and V7. Each row has a verdict. A row that fails after the fix exposes a defect and goes to Green.

| Id | Case | Oracle |
| --- | --- | --- |
| V1 | Tallest card on `DEVICES.P`, `PHONE_780`, and `DEVICES.L`, at three states: plain feedback, after Clear, and after Clear plus one token. | Section 6.2 items 3 to 5 at each state. The gap is 8 at all three states. |
| V2 | Tray with 1 row (a 4-word sentence) and with 2 rows (the 8-word sentence). | The tray row count read from the `tray` targets equals the intended count. Section 6.2 holds. |
| V3 | Fitting cards do not move. Build a mid-height card. Build the pair at the old clamp edge, where the old `top + h` equals H and H + 1. Run both anchors. | The old `fit()` formula is the oracle for a card that fits: the geometry is equal. For H + 1 the bottom equals H. When an exact height is out of reach, use the nearest height on each side and record both. |
| V4 | A redraw in the second generation: Look tap, a second `buttons([look, go])`, then Clear, then one token, then Clear again. Also the ghost check. | Section 6.2 items 3 to 5 for the second row. The card display list, including the chip containers, holds exactly one `Text` with the Look label and one with the Continue label. |
| V5 | Content height 0: `feedback(false, '', [look, go])`; and calls on a card after `hide()`. | No throw. All coordinates finite. After `hide()`, `targets` is empty. |
| V6 | Probe of the artifact checks. It is not a vitest row. The role runs the pin grep and the checks of section 9.7 on the fixed head. It runs them again on a scratch copy with M13 and M14 applied. | The checks pass on the fixed head and fail on the copy. Base values are non-zero, so a pass is not vacuous. |
| V7 | The native-answers card of magic-defense at its tallest fixture prompt, at 320x568 and 360x640 at 150 percent text. Reuse the measurement of `views-live-2d-answer-geometry.test.ts`. Read the longest label from the pack at run time. | Each native DOM answer box covers its drawn chip within the tolerance of that file. Both lie inside the canvas. After a resize the same holds. The new file holds no Thai character (P9). |

- Run each row with `BROWSER`. When file 3 passes 240 s, run a row alone with `-t '<row title>'`. Record the duration of each run.
- Run the mutations of section 10 in a scratch worktree: `git worktree add /tmp/opencode/card2d-mut <sha>` with `node_modules` linked. Never edit the shared checkout. Remove the worktree and its branch in the same turn (`AGENTS.md`).
- Record each mutation as `killed` (a named row failed) or `survived`. A survived mutation is a finding on the row or on the fix.

### 9.6 UX browser review

- Cases: `DEVICES.P`, `PHONE_780`, and `DEVICES.L`. For each device capture three states: plain feedback, after Clear (the defect state), and the synthetic over-tall card (Row c form).
- At each state tap Look and Continue with a real tap. Confirm the effect. Confirm that no action lies below the canvas.
- Evidence: screenshots in `out/card2d-overtall/` (ignored by git, as `out/` is in `.gitignore`). The result JSON lists each path and its SHA-256. The reviewer reads each image.
- Look at the top of a moved card. It can lie above 8 or above the canvas, so state the hidden px and which element they hide.
- Look also for clipped text, a card that overlaps the HUD, and a button that is hard to hit.
- TD-93 (the desktop HUD strip over the turn pill) is out of scope. If the review sees it, it records "TD-93, Open, out of scope" as nonblocking.
- The gate needs `PROJECT_DEV_URL` (section 5.3).

### 9.7 Criterion 5 and criterion 4 checks

Base values at `9dfd7827`, measured by the strategy role with `grep` and `wc`:

| Check | Base | After the Green debt commit |
| --- | --- | --- |
| `grep -c 'TD-87 (Medium' measure/tech-debt.md` | 1 | 0 |
| `wc -l < measure/tech-debt.md` | 50 | 50 |
| `grep -c 'TD-87' measure/tech-debt-archive.md` | 0 | at least 1, in one row with `Resolved` |
| `grep -c 'TD-93' measure/tech-debt.md` | 1 (the TD-12 row) | 1 |
| `grep -c 'D11 (Review C N1, Low)' measure/tech-debt.md` | 1 | 1 |

- The archive row names the Green code commit. The check: the sha resolves with `git cat-file -e <sha>^{commit}`, and `git show --stat <sha>` lists `src/apk3d/view2d/card2d.ts`.
- The archive row names the track id and the words "stale layout", `arrange()`, and "not the `fit()` top-8 clamp".
- TD-81 stays Open with its other items. The debt commit is one commit and touches only `measure/tech-debt.md` and `measure/tech-debt-archive.md`.

### 9.8 Phase acceptance (closeout gate)

Run at one fixed head, after `measure_prereq.py` prints `PREREQ PASS`.

| Criterion | Proof | Command |
| --- | --- | --- |
| 1 | A-P, A-Q, D-L, and B-1 to B-8 pass. | `BROWSER` for files 1 and 2. |
| 2 | D-L, C-P, and C-L pass. | `BROWSER` for file 1. |
| 3 | `NODE5` fails a subset of B0 and K-P passes. | `NODE5`, `FULL` (subset of B0), `BROWSER` file 1. |
| 4 | The three Thai files pass with the live seed; `pin_refs=0`. | `BROWSER` for each Thai file, one run each. |
| 5 | The checks of section 9.7. | `grep`, `wc`, `git cat-file`. |

- Also run `BROWSER` for file 3, `TSC` (`tsc_new_lines=0` and `tsc_errors` not above the base value of Red), `node measure/tools/generate.mjs --check`, and `./measure/doctor.sh --structural-only`.
- Each result in `phase-acceptance-<sha>.json` quotes the command, the exit code, and the labeled counts.

## 10. Mutations

The adversarial role applies each mutation to `card2d.ts` in the scratch worktree. It runs the named row. The mutation is killed when that row fails on its own assertion.

| Id | Mutation | Named row |
| --- | --- | --- |
| M1 | Skip the re-layout of the feedback and the action row on a redraw. | A-P, V1, B-s |
| M2 | A redraw keeps the old `look` and `go` targets and adds new ones. | A-P (counts), V4 |
| M3 | The re-layout uses a gap of 7 or 9. | A-P (gap), V1 |
| M4 | The re-laid row creates a new promise and drops the old resolver. | A-P (look resolves), V4, B-s |
| M5 | Restore the `max(8, ...)` clamp (part 2 undone). | C-P, C-L |
| M6 | Part 2 moves the card 20 px too far. | C-P, C-L (the equality pin) |
| M7 | Part 2 applies to every card. | K-P, V3 |
| M8 | Part 2 tests `top` and not `top + h`. | V3 (the pair at the edge) |
| M9 | The re-layout swaps the ids `look` and `go`. | A-P, A-Q |
| M10 | `fit()` drops the `placeAnswers()` call after a move. | V7 |
| M11 | The re-layout leaves the old chip alive (a ghost). | V4 (display list) |
| M12 | The `buttons()` handler keeps the stale `top`. | A-P (second row), B-s |
| M13 | Restore the seed pin in one Thai file. | `pin_refs` check |
| M14 | The debt commit drops the `D11` item. | Section 9.7 |
| M15 | The re-layout puts the action row at the offset of a two-row tray. | V2 (the one-row case) |
| M16 | Delete the `if (!this.box \|\| !this.bg) return;` line of `fit()`. | V5 (a call after `hide()`) |

## 11. Architecture guardrails and changed-contract risks

- One source file changes: `card2d.ts`. The public surface stays: `begin`, `pill`, `line`, `rich`, `choose`, `markChoice`, `arrange`, `feedback`, `buttons`, `hide`, `setAnswersPaused`, and the `targets` getter with the `{ kind, id, x, y }` shape. `tsc_new_lines=0` proves the signatures.
- The `buttons()` contract stays: a tap removes both action targets before the promise resolves. The game relies on it (`view2d/game.ts:153`).
- The monster-encounters game is the only caller of `arrange()`. Its redraw is the only redraw path. rpg-battle calls `feedback(false, text, actions)` without a redraw. Row K-P covers that path.
- magic-defense is the only caller with native answers. Its card moves through `fit()` and `placeAnswers()`. The live files `views-live-2d-answer-geometry`, `views-live-2d-narrowing`, `views-live-2d-rotation`, and `views-rail-tall-card` read the drawn card. A change of `fit()` can move a card that overflows the canvas at the floor sizes. These files run in `NODE5`.
- `answerTail()` slices `box.list` from an index. A re-layout that adds or removes objects before that index breaks the native card. Review A checks this.
- `tests/host/thai-shots.ts` is a shared helper. Green deletes one export. `grep` shows three importers. `tsc` shows any other.
- Spec and plan text name line numbers of the base head (`card2d.ts:794`, `:799-802`, `:574-659`). They drift after Green. The archive row cites the commit, not a line number (A11).

## 12. Anti-pattern coverage

| Id | Defense in this phase | Falsifier |
| --- | --- | --- |
| A2 consent-blind publish gate | Not applicable. The phase publishes nothing and has no consent state. | None. |
| A3 digit-only count | Records use labeled values: `Tests <n> failed`, `tsc_errors`, `pin_refs`, `duration_seconds`, `sentence_card_turn`. Section 9.7 gives base values per check. | A bare digit satisfies a gate. |
| A4 vacuous pass | The tray target counts (8 before Clear, 0 after) prove the redraw happened. The recorder must find a paper. Row b needs `reachability_checks` above 0. Lists are non-empty before an `every` check. Bounds use the positive form. Criterion 5 checks start from a non-zero base. | A row passes with no redraw, no paper, no tap, or a `NaN` coordinate. |
| A5 false claim | The plan quotes the command, the exit code, and the labeled counts of each gate. "Passes" with a non-empty B0 reads "no new failure". | A plan line and its log disagree. |
| A6 registry overstatement | The `tracks.md` entry makes no "fixed" claim until Phase acceptance passes. The archive row says Resolved only after the adversarial file passes. | A "resolved" claim while a mutation survives. |
| A7 over-broad filter | The pin grep scans `tests src scripts` and not `measure/`. The target filter uses exact kind and id. The ghost check matches the exact label text. No `rg -v` filter. | A filter hides a real hit. |
| A9 archived track paths | No new test reads a `measure/tracks/` path. `grep -n 'measure/tracks' tests/host/card2d-overtall*.ts` prints nothing. | A test fails after the archive move. |
| A10 generated-facts drift | Run `node measure/tools/generate.mjs --check` after the new files and after Green. Regenerate when it fails. | The check exits non-zero. |
| A11 doc-to-code drift | The line numbers of spec and plan belong to the base head. The archive row names the commit. Review A scans the track text against the code. | A document names a symbol or line that no longer fits. |

## 13. Artifact tests and live tests

- Live behavior tests: all rows of files 1, 2, and 3. They run the real card in Chromium with real taps.
- Artifact tests: the V6 probe, the debt checks, the pin grep, the scope diff (P2), and the plan records. An artifact test proves a property of a file. It does not prove that a tap works.
- Node rows of the five games run a fake scene or the real game in a separate server. They guard regressions. They do not prove this fix.

## 14. Phase base

The orchestrator captures the immutable `phase_base_sha` at one point. The point is after the commit that adds this file, its result JSON, and its log. It is before Red writes the first test line. Take the value with:

`git log -1 --format=%H -- measure/runs/game_card2d_overtall_card_20261219/strategy-9dfd782.log`

Do not use `git rev-parse HEAD`, because other sessions commit to the same branch. This file names no phase base SHA, because a SHA from before the strategy commit is not the phase base. After the capture, the orchestrator puts `[phase_base_sha: <sha>]` on the `## Phase 1` heading of `plan.md`. This check must exit 0: `git merge-base --is-ancestor <that sha> HEAD`.

## 15. Notes for the orchestrator

- No `spec.md` or `plan.md` edit is required. Three plan lines read looser than this strategy:
  - Row c says the card bottom is "at most the game height". Section 6.3 pins it to H as well, because the spec says "until its bottom is at the canvas height".
  - Green and acceptance say "`pnpm test` passes". Section 8 reads that as `NODE5` against B0, and `FULL` against B0.
  - The adversarial task lists "a tray redraw during the feedback". Section 9.5 (V4) adds the second-generation case.
- Put two items in the Green brief. First, a redraw lays out the current action row, whichever call made it (`feedback()` or a later `buttons()`). Second, the `buttons()` handler must not reuse a stale `top`.
- Run `measure_prereq.py` before Review B, Review C, the adversarial pass, and phase acceptance.
- Set `PROJECT_GATE_TIMEOUT_SECONDS` as section 4.1 says. A gate that runs `FULL` needs more than the default.
- Blocked items for the orchestrator: a Row b seed that reaches no sentence card in 4 turns, and a K-P literal that Red cannot record.
