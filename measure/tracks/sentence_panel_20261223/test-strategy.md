# Test strategy: One sentence panel for all sentence games

Track: `sentence_panel_20261223`. Phase 1: Panel. Lane: standard.

The plan owns execution status. This file owns the tests of the phase. The Red role writes the tests on branch `sentence-panel` in its worktree; the panel code merges to master after review. Every command below runs at the root of that worktree.

`measure/anti-patterns.md` is absent in this repository. This file cites the canonical catalog `~/.agents/skills/measure-orchestrator/references/anti-pattern-catalog.md` (A1 to A11; A1 and A8 are retired).

## 1. What the phase must prove

- All 18 games show the Thai meaning of the current sentence, in 3D and in 2D.
- Before a word is found, its letters do not show in the sentence panel.
- potion-rush shows the meaning only, because it keeps the full word order by design.
- An item with no meaning shows no meaning line.
- The Sorcerer Ziggurat 2D meaning line does not cover a word card.
- The 2D round buttons are 44 px or more.
- The PM gets one 390 x 844 picture of each of the 18 games.

## 2. Test files the Red role writes

| File | Role |
| --- | --- |
| `tests/games/shared/sentence-panel-harness.ts` | The shared fakes of section 3. Vitest does not collect it: the name has no `.test.ts`. |
| `tests/games/shared/sentence-panel-loop.test.ts` | The one loop test: 18 games, 3D and 2D. |
| `tests/games/shared/sentence-panel-kit.test.ts` | Fill-in at found 1 to n, and the hide when the item has no meaning. |
| `tests/games/shared/sentence-panel-geometry-2d.test.ts` | The Sorcerer Ziggurat overlap and the 44 px buttons. |
| `tests/host/sentence-panel-shots.browser.test.ts` | The 18 phone pictures of section 7. |

## 3. The one loop test

The table holds the 18 ids of the spec. The loop runs each id in the 3D view and in the 2D view, so it makes 36 cases.

**What the test reads.** 3D: the HUD DOM (`hud.el`) inside the panel root. 2D: the text objects that the fake Phaser scene recorded inside the panel container. Both views mark the panel: root `[data-sentence-panel]` in 3D and `setName('sentence-panel')` in 2D; the meaning line is `[data-sentence-meaning]` and `setName('sentence-meaning')`. The kit panel writes the word slots as `<span class="found|blank">`, so the test reads the panel only. Word tags, crystals and answer buttons stay outside the panel and are not read.

**How each game's own call is exercised.** The test imports the real game view, never the kit panel. 3D: `import { createGame } from '../../../src/games/<game>/view/game.js'`, then `await createGame(ctx)`. 2D: `import { createGameConfig }` then `config.scene.preload.call(fakeScene)` and `config.scene.create.call(fakeScene)`. A call through the kit function alone does not count.

**Fakes the 3D case needs.** A fake document and element (`FakeDocument`/`FakeElement` in the harness, after `tests/games/magic-defense/views-regress.test.ts`), a fake stage from `Object.create(Stage3D.prototype)` whose loader returns one box gltf for every model name, `new HudRoot(fakeEl, stage)` at 390 x 844, and stubs for audio, i18n, options, edition, host, `complete` and `diagnostic`.

**Fakes the 2D case needs.** A fake Phaser scene as a Proxy with a chainable stub, `fitGameSize(390, 844)`, and the same fake document.

**Fixture.** One `PracticeInput` with one sentence: three words and a Thai `translation` written from code points, so the file holds no Thai literal. One sentence makes "the current sentence" exact.

**Assertions per case.** (1) The meaning text equals the fixture translation. (2) No slot text equals a word of the current sentence; the start state has found = 0, so no word shows. (3) potion-rush checks assertion 1 only. (4) A second pass uses the same fixtures with `translation: ''` and expects no meaning line.

**Today the test exits 1.** Ten games have no meaning in 3D; eleven games print every word in 2D; no game carries the panel marks.

**castle-defense after the change.** It keeps its own card, its word buttons and its posts. It calls the kit panel for the meaning and the built-so-far sentence inside the card's sentence slot, which carries the panel marks. The test reads only that slot, never the buttons, because the buttons are answer words by design.

**potion-rush after the change.** Its order card calls the kit panel with the meaning only. The test skips the blank assertion for this game.

## 4. Sorcerer Ziggurat 2D overlap

At 390 x 844, mount the real 2D scene and start the first ritual. Read the meaning rectangle and every word-card tag rectangle of that ritual. Assert that no pair intersects. Today `promptText.setY(panel.bottom + 6)` puts the meaning inside the tag area, so the test exits 1. The pass shows the meaning above the free area and the arena top below it.

## 5. The 44 px buttons

At 390 x 844, mount each 2D scene. Read the recorded `scene.add.circle(x, 34, r, ...)` discs that `StatusBar2D.icon` names. Parse `r` as a number and assert `2 * r >= 44` for each. The check reads a labeled number, not any digit (A3). Today the default `r = 18` gives 36, so the test exits 1.

## 6. Fixtures, mocks and live proof

- Fakes sit at the platform seams only: DOM, Phaser, Stage3D, audio. No fake covers the kit panel and no fake covers a game's own call.
- Fixtures are built in the test from typed data, so a change to a story pack does not break the loop.
- Live behavior: the 18 pictures, and one touch tap per view on the panel (3D and 2D). Orchestrator decision, 2026-12-23: no real phone is available to the build machine, so the tap evidence is a touch tap in a phone browser context (390 x 844, hasTouch, isMobile). The context taps on the sentence panel (the game must not break, and nothing under the panel may be needed there) and on each round button (the right control answers, also near the edge shared with its neighbour). The result is recorded under `measure/runs/sentence_panel_20261223/`. A tap on a real phone moves to the Monorepo port of the panel, where the games reach phones; it is a follow-up, not done. A green unit result alone does not close the phase.

## 7. The 18 phone pictures

Use the pattern of `tests/host/thai-shots.ts`. Open a playwright context of `DEVICES.P` (390 x 844, deviceScaleFactor 2, isMobile, hasTouch). Start each game from the selector with `?qc=1&renderer=three` or `phaser`, wait for `window.__apk3d.renderer()` and for the canvas, settle, then `page.screenshot`. Write `out/sentence-panel/<game>-phone.png`, one picture per game, 3D by default. Send the 18 files to the PM with the track link.

## 8. Commands and gates

`RED_TEST_COMMAND` (exit 1 expected):

`node node_modules/vitest/vitest.mjs run tests/games/shared/sentence-panel-loop.test.ts tests/games/shared/sentence-panel-kit.test.ts tests/games/shared/sentence-panel-geometry-2d.test.ts --maxWorkers=1`

`GREEN_TEST_COMMAND` (exit 0): the same three files, the same command.

Full-suite gate (`PROJECT_TESTS`), through the heavy runner:

`HEAVY_PRIORITY=p1 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/vitest/vitest.mjs run --maxWorkers=1'`

Green gate: `GREEN_TEST_COMMAND` exits 0. Closeout gate: `PROJECT_TESTS` exits 0, `./measure/generate.sh` and `./measure/doctor.sh` pass, and the 18 pictures exist.

## 9. Risk and reviews

Risk: **high**. The phase changes the panel contract of both shared views and the text of 18 games that children read.

| Review | Applies | Reason |
| --- | --- | --- |
| Security review | no | The panel draws local story text and stores nothing. |
| UX/API review | no | The kit call reuses the existing prompt pattern and adds no product copy. |
| Adversarial testing | yes | The loop can pass vacuously (A4) and a stub can hide a missing game call. |
| Browser review | yes | Thai wrap and the extra panel line need a real browser at 390 x 844. |

Lane standard: review A, then final acceptance. Review A reads the code and these tests. Final acceptance runs before the panel code merges to master. The marks count in lane full only.

## 10. Intentional red, and the aggregate suite

The loop test is deliberately red until the panel lands. The Red gate records exit 1 for the named files; a red result is the expected evidence at this point. Green may not delete a game row: the table holds 18 ids, and the test asserts that 36 cases ran. The kit test may turn green before the loop test; that is allowed.

## 11. Artifact tests and live behavior tests

- Artifact and documentation tests: none in this phase. No plan claim counts as a result.
- Live behavior tests: the loop, the geometry file and the pictures. Only these prove the phase.

## 12. `phase_base_sha`

The orchestrator captures the immutable `phase_base_sha` at the commit that contains this strategy: run `git rev-parse HEAD` right after that commit lands, and record it before the Red role writes a test. Do not use a sha from before that commit.

## 13. Anti-pattern coverage, Phase 1

| Entry | Defense | Falsification |
| --- | --- | --- |
| A3 | The 44 px check parses the recorded radius as a number. | A regex over any digit passes; the parsed comparison fails at 36. |
| A4 | The loop asserts 36 cases ran and that the table has 18 ids. | An empty table or a skipped view fails the count. |
| A5 | The plan records a test result only after that command exits 0. | A "all checks pass" line with an exit 1 run is a fault. |
| A6 | The registry note says "built, not proven" until the loop is green. | A "resolved" note beside a red loop is a fault. |
| A7 | No test filters lines by a bare English word. | A filter that drops a real hit fails review. |
| A9 | No test names a `measure/tracks/...` path; the harness takes the repo root as an argument. | A test that breaks after an archive move. |
| A2, A10, A11 | Not applicable: no publish gate, and this phase owns no generated fact. If `measure/tracks.md` changes, run `generate.sh`. | A stale generated file fails `PROJECT_CHECKS`. |
