# Test strategy: Complete 2D look and lobby parity

Track `game_2d_parity_20260928`. Light gates (PM 2026-12-03): Red, Green, Review A, Review C,
UX browser review, phase acceptance. This file names the tests. The plan names the tasks.

## 1. Ground rules

- Row types: **[B]** behavior in node, **[A]** artifact (source scan or pack data), **[L]** live
  behavior in Chromium. An [A] row proves wiring only. It never proves behavior.
- Real data: the 2D pack at `demo/public/assets/apk/primary-chibi-2d/` (path from
  `spritePackRoot`, parsed with `assetPackSchema`, as `tests/apk3d/sprite-parity.test.ts` does).
  Build ids with `spriteSheetId`. Do not hard-code a look id: take one from the pack.
- Test double: a fake Phaser scene (records `add.sprite` keys, `anims.exists`, `anims.get`).
  `actor.ts` imports Phaser as a type only, so node can import it. Stub `Figure2D` with `vi.mock`.
- Setup: the worktree has no `node_modules`. The orchestrator provides it before the first
  gate. No role reinstalls dependencies.
- Gate commands are the three commands of the plan ("Light gates"). Copy them exactly.
  The list guard is `node_modules/.bin/vitest list --config <config> --filesOnly`.

## 2. Phases

| Phase | Risk | Red command | Green gate | Closeout gate |
| --- | --- | --- | --- | --- |
| 1 Design contract | low | none (documentation, done) | none | none |
| 2 Tests | medium | Round 1: unit gate on the 4 Red unit files (expect exit 1). Round 2: budget file alone (gap-closing). Round 3: browser gate on the browser file (expect exit 1). | none (Red phase) | Red log lists each failing test by name; H1 and H2 hold; `node measure/tools/generate.mjs --check` exit 0 |
| 3 Implementation | high | none | Task 3.1: roster + budget + touched `tests/games/<game>/`. Task 3.2: preset, wiring, load-rule. Task 3.3: browser gate, file alone. Type gate each task. | Unit gate on all 5 Red unit files plus the regression set (section 7); browser gate; `PROJECT_TESTS` once; type gate |
| 4 Review | low | none | UX browser review (section 8); unit gate on touched `tests/host/` files | `PROJECT_LINT`, `PROJECT_CHECKS`, `PROJECT_TESTS`; A11 path check on the changed docs |

Round order inside Phase 2: the harness commit comes first, before any `.browser.test.ts` file
exists. Round 1 holds the harness and the four Red unit files. The budget file never shares a
round with a failing file.

## 3. Test rows (ranked by risk, highest first)

"Fails first" means the row fails at the Red commit, with the named assertion. "Guard" means
the row passes before the change and needs a breakage proof (section 4). `M#` is the mutation
in section 6 that the row must kill.

| Row | Task | Type | Risk | Assertion | Red state | Kills |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | preset-key | B | high | `Actor2D` with `preset` and the preset sheet in `edition.bindings` creates its sprite with `textureKeyOf(edition, '<hero>@<look>.idle')` (`toBe`, not truthy) | fails first: the option is ignored, the key is `<hero>.idle` | M1 |
| P2 | preset-key | B | high | Preset sheet in `pack.files` but not in `bindings`: the key is the default sheet, never `__MISSING` | guard | M2 |
| P3 | preset-key | B | high | Preset absent from the pack and from `bindings`: default sheet, never `__MISSING` | guard | M2 |
| P4 | preset-key | B | high | With the preset bound, `play`, `clipSeconds`, and the idle loop ask `anims.get`/`anims.exists` for the preset animation key. With it unbound, all three ask for the default key | fails first (bound case) | M3 |
| P5 | preset-key | B | medium | Avatar session (`figure` set) with `preset`: `scene.add.sprite` is never called; the stub `Figure2D` is built once | guard | M4 |
| P6 | preset-key | B | medium | Look `default` or absent: default sheet, even when the bindings hold a trap key `<hero>@default.idle` | guard | M5 |
| P7 | preset-key | B | medium | A look of another hero (look the hero lacks) and a model outside the six (`skeleton`, `zombie`): default sheet | guard | M2 |
| L1 | load-rule | B | high | `presetBindings(pack, required, hero, look)` returns exactly one binding per `<hero>.<clip>` id in `required`. The count equals that labeled integer. Each binding equals `sheetBinding(key, file)` | fails first: import of `src/host/edition-2d.ts` does not resolve | M6, M7 |
| L2 | load-rule | B | high | Every returned key matches `^<hero>@<look>\.` and the set is not empty. No other hero, no other look, no default key | fails first (import) | M6 |
| L3 | load-rule | B | high | Look `default`: the result is `{}` | fails first (import) | M6 |
| L4 | load-rule | B | high | Look missing from the pack, or of another hero: the result is `{}`. It never throws. It never returns a key outside `pack.files` (`validateEdition` rejects one) | fails first (import) | M8 |
| L5 | load-rule | B | high | Clips come from `required` only: a pack clip that `required` omits stays unbound. Ids `background.*`, `prop.*`, and customer ids give no key | fails first (import) | M7 |
| W0 | wiring | A | medium | The scan finds exactly 20 `src/games/*/view2d/game.ts` files that call `shownHero(`: 15 Form A and 5 Form B | guard | none (anti-vacuous) |
| W1 | wiring | A | high | Per game, after `stripComments`: Form A: the `new Actor2D(` call whose options hold `figure` also holds a `preset` key with a non-literal value. Form B: a `spriteSheetId(` call whose first argument is the hero variable and that has a third argument | fails first (20) | M9, M10 |
| W2 | wiring | A | high | Per game, after `stripComments`: the `needed` statement splits the id on `@` before the `HEROES_2D` check and adds `spriteSheetId(` keys. The word `@` in a comment does not count | fails first (20) | M11 |
| R0 | roster | A | medium | Scan finds exactly 20 manifests with `shownHero` views | guard | none |
| R1 | roster | A | high | `HEROES_2D` equals `MODEL_PACKS.heroes` (sorted compare, 6 members) | fails first (20) | M12 |
| R2 | roster | A | high | Every `<hero>.<clip>` of the 6 heroes times the game's `HERO_CLIPS_2D` is in `FILES_2D` and in the pack | fails first (20) | M12 |
| B1 | budget | A | high | Sum of `byteSize` over the whole `FILES_2D` is at most `manifest.budget.firstLoadBytes`. Every id resolves in the pack (an unresolved id fails, it never counts as 0 bytes). Second case: one hero's files plus the largest preset set stay under the budget | guard (gap-closing) | M13 |
| B2 | budget | A | medium | Oracle: the same sum over `FILES_2D` plus every preset id of the 6 heroes exceeds the budget for `potion-rush`. This proves the sum can detect a breach | guard | M13 |
| BR1 | browser | L | high | `?renderer=phaser` plays 2D (`window.__apk3d.renderer()` is `phaser`). With the default look, no request name holds `@` | guard | none |
| BR6a | browser | L | high | Saved non-default look, `potion-rush` (Form A) in 2D: the requested preset files are exactly the chosen hero's `<hero>@<look>.<clip>` files. Zero requests for another hero or look | fails first (0 requests) | M1, M6, M9 |
| BR6b | browser | L | high | Same check for `gryphon-patrol` (Form B) | fails first | M10 |
| BR2 | browser | L | high | Without WebGL2: the selector DOM is complete and visible (brand, sheet, controls, `[data-flat]`, start). `.app` computed `background-image` names `backgrounds/monster-encounters.png`, and that response is 200 `image/png`. In the same test, a page with WebGL2 has `background-image` `none` | fails first (backdrop) | M14 |
| BR4 | browser | L | high | Backdrop scope (F19), one sequence: selector (present), read screen (absent), selector (present), start a 2D game (absent while `.game-layer.on`). Second page: `pack.json` aborted, start, gate screen shows, backdrop absent | fails first (first "present") | M15, M16 |
| BR3 | browser | L | medium | Saved `flat: true`: `[data-flat]` is visible, enabled, checked. Saved `flat: false`: unchecked. Loading the page never changes the stored `flat`. The stored value is equal in both presentations | guard | M17 |
| BR5 | browser | L | low | Abort the backdrop PNG request: the test sees the request, the selector stays complete, no `pageerror` | fails first (no request exists) | M18 |
| H1 | harness | A | medium | `vitest list --config vitest.config.ts --filesOnly` lists no `*.browser.test.ts`. It lists `tests/apk3d/sprite-parity.test.ts` (never empty). The second run also lists the 5 Red unit files | guard | M19 |
| H2 | harness | A | medium | `vitest list --config vitest.browser.config.ts --filesOnly` lists the browser file and nothing else | fails first (config absent) | none |

Acceptance map: criterion 1 (looks): P, L, W, R, B, BR6, UX shots. Criterion 2 (no WebGL2
presentation): BR2, BR4, BR5, UX shots. Criterion 3 (small and narrow screens): UX review.
Criterion 4 (stable renderer setting): BR3 and the existing `tests/apk3d/renderer-setting.test.ts`.

## 4. Red rules

1. A Red row fails on an assertion that names expected and actual values. A failure from a
   launch error, a missing browser, or a syntax error does not count.
2. L1 to L5 fail at the unresolved import of `src/host/edition-2d.ts`. Red does not create that
   module. Decision 6 of the spec names the module and its signature.
3. A guard row carries the title prefix `guard:`. Red proves each guard with a temporary edit of
   production code that breaks the behavior. Red runs the one file, records the failing test name,
   restores the edit with `git checkout -- <path>`, and shows `git diff --stat -- src` empty.
   The Red log lists the proofs on the `breakage_proof:` line.
4. The budget round runs alone with `red_kind: gap_closing`, a `gaps:` line (B1, B2), and a
   `breakage_proof:` line. Its command names only the budget file and passes.
5. Red uses `toBe` or `toEqual` on computed values. No snapshot. No `toBeTruthy` on a key. No
   `skip`, `todo`, or `it.fails`. Counts are labeled integers (20 games, 6 heroes, 15 plus 5 forms).
6. Wiring tests call `stripComments` from `tests/apk3d/audio-wiring-parser.ts` before each scan.
   They derive the game list from the file system. They never hard-code legacy ids. The scan
   fails when it finds a number other than 20.
7. Red does not read `measure/tracks/**`. The track moves to the archive at closeout (A9).
8. A Green commit never changes a Red assertion. A wrong test returns to Red.

## 5. Browser rules

1. One browser file per run. Never group it with a unit file or another browser file.
2. Use the exact browser gate of the plan: `timeout -k 10 300`, `--maxWorkers=1`,
   `--config vitest.browser.config.ts`, inside `heavy-run.sh`.
3. `vitest.browser.config.ts`: node environment, `include` only `**/*.browser.test.ts`, long
   `testTimeout` and `hookTimeout` (120000 ms). `vitest.config.ts` keeps its current excludes
   (`node_modules/**`, `bench/**`, `out/**`) and adds `**/*.browser.test.ts`.
4. The file starts vite with `createServer` and `vite.demo.config.ts`, as `scripts/apk3d-shot.ts`
   does: random port, `strictPort: false`, `hmr: false`, no file watcher (ENOSPC risk).
5. The no-WebGL2 page uses `page.addInitScript` to make `getContext('webgl2')` return null. The
   WebGL2 page uses `?qc=1`. Block every request that is not local.
6. Real input: drive the flow with `window.__apk3d.go` and real clicks on `[data-start]`.
7. Teardown: close each page in `afterEach` (try/finally). Close the browser and the vite server in
   `afterAll`, also on failure. After each gate run the orchestrator checks that no `chrome` or
   `vite` process of this worktree remains (`pgrep -fa forge-worktrees/2d-parity`).
8. The Red log for the browser file shows the guard rows (BR1, BR3) passing in the run that fails
   BR2, BR4, BR5, and BR6. This proves the harness is healthy.
9. H1 runs twice: after the harness commit and again after the browser Red commit. Only the second
   run proves the exclude (F17). The second run must list the browser file under H2 and not under H1.
10. The browser file never joins `PROJECT_TESTS`. The adversarial role runs selector mutations
    through the browser gate, file alone.

## 6. Mutations for the adversarial pass (selector and preset mapping only)

Run each mutation as a temporary edit. Restore it. Each mutation must fail the named row.

| M | Mutation | Must fail |
| --- | --- | --- |
| M1 | `Actor2D` ignores `preset` | P1, BR6a |
| M2 | `Actor2D` builds the preset key without a `bindings` check, or checks `pack.files` | P2, P3, P7 |
| M3 | `Actor2D` resolves the preset in the constructor only, not in `play`, `clipSeconds`, or the loop | P4 |
| M4 | The preset branch runs before the `figure` branch | P5 |
| M5 | Look `default` builds `<hero>@default.<clip>` | P6 |
| M6 | `presetBindings` binds every hero or every look | L1, L2, L3, BR6a |
| M7 | `presetBindings` takes clips from the pack, not from `required` | L1, L5 |
| M8 | `presetBindings` skips the `sheetBindings` pack filter | L4 |
| M9 | One Form A view keeps `id.split('.')` without the `@` strip, or drops `preset` | W1, W2, BR6a |
| M10 | One Form B view keeps `` `${heroId}.idle` `` only | W1, BR6b |
| M11 | A view adds no preset keys to `needed` | W2 |
| M12 | One manifest lists five heroes | R1, R2 |
| M13 | `FILES_2D` carries every preset | B1 |
| M14 | The backdrop shows when the stage exists | BR2 |
| M15 | The class is removed in `go()` only, not at the start of `startGame` | BR4 |
| M16 | The class stays on the gate screen | BR4 |
| M17 | The host sets `flat` when the stage is null, or disables the toggle | BR3 |
| M18 | The image URL is wrong, or an image error throws | BR2, BR5 |
| M19 | The default config drops `bench/**` or `out/**` from its exclude | H1 |

## 7. Architecture guardrails and changed-contract risks

- `Actor2DOptions` gains one optional field. No preset means no change (P6, P7, and the existing
  suites).
- `HEROES_2D` grows from 3 to 6 in 20 manifests. Only each game's own view reads it. The battle
  stage reads `HERO_CLIPS_2D` and stays at three heroes. Green does not touch `stage2d.ts`.
- `requiredAssetBindings` grows. `validateEdition` needs every id in the pack (R2) and every extra
  binding to name a pack file (L4). The first-load budget protects old phones (B1).
- Five views build the hero sprite by hand (Form B): `dragon-rider`, `griffin-riders-escape`,
  `griffin-sky-joust`, `gryphon-patrol`, `spellweavers-run`. The contract says "passes `preset` to
  its player `Actor2D`". These five have no hero `Actor2D`. Default of this strategy: Task 3.2
  covers them, and they build the hero sheet id with `spriteSheetId`. W1 (Form B) and BR6b test
  that. If the owner drops the five, remove W1 Form B and BR6b. Criterion 1 then covers 15 of 20
  games, and the spec must say so.
- `src/host/main.ts` is not importable in node. Its class and merge logic has live proof only (BR).
- Regression set for the Phase 3 closeout (unit gate, with the Red unit files):
  `tests/apk3d/imports.test.ts`, `tests/apk3d/no-unpolyfilled-builtins.test.ts` (old phones),
  `tests/apk3d/factory.test.ts`, `tests/apk3d/budget.test.ts`, `tests/apk3d/pack-bindings.test.ts`,
  `tests/apk3d/sprite-parity.test.ts`, `tests/apk3d/view2d.test.ts`,
  `tests/apk3d/renderer-setting.test.ts`, `tests/host/`, and each touched `tests/games/<game>/`.
- Type gate: run `node node_modules/typescript/bin/tsc --noEmit` at `phase_base_sha` and save the
  error lines. At the end, no error line may name a file that the phase changed. The known
  baseline (38 errors in 13 files, TD-35 to TD-39) stays open debt.

## 8. Review applicability

| Review | Applies | Reason or scope |
| --- | --- | --- |
| Review A (correctness) | yes | Phase 3 and Phase 4 |
| Review B (security) | not applicable | No new input, network, or storage surface. The query key, the storage key, and the pack fetch exist. The preset id comes from `options.looks`, which persistence reads. The backdrop adds one static image request from the pack root. |
| Review C (UX and API) | yes | `Actor2D` option, `presetBindings`, selector presentation |
| UX browser review | yes | Phase 4, on 390x844, 320x568, 844x390, 1280x720 |
| Adversarial testing | limited | Section 6 mutations only |

UX browser review checks, per viewport: the selector with WebGL2 and without it; one 2D game
with a non-default look beside the same frame with the default look (the two shots differ). Check
that the image is covered and centered, the controls stay readable, nothing scrolls sideways, and
the start button stays reachable. Record the fallback limits. Write evidence to
`measure/runs/game_2d_parity_20260928/`. The orchestrator starts a vite dev server without a file
watcher, sets `PROJECT_DEV_URL` to it, and stops it afterward.

## 9. Anti-pattern coverage

| Phase | Class | Defense |
| --- | --- | --- |
| 2 | A3 | Labeled integers: 20 games, 6 heroes, 15 plus 5 forms, `Tests N failed` in the Red log |
| 2 | A4 | W0 and R0 stop an empty scan. H1 requires a non-empty list. B1 fails on an unresolved id. BR4 asserts "present" before "absent". Guards need breakage proofs |
| 2 | A5 | The plan claims the harness guard "holds before and after". The text of H1 says the second run proves it |
| 2 | A7 | `stripComments` before each scan. H1 lists known files, so the exclude glob swallows nothing else |
| 2, 3 | A9 | No test reads `measure/tracks/**` |
| 2, 3, 4 | A10 | Run `node measure/tools/generate.mjs --check` after new files. Regenerate when it fails |
| 3 | A4 | W1 and W2 match code, not words. A comment cannot satisfy them |
| 3 | A6 | No note in `measure/tracks.md` says "resolved" until the browser gate passes |
| 3 | A5 | A task becomes `[x]` only with a commit sha and a gate exit code |
| 4 | A11 | Check each backticked path of the changed docs (`src/host/edition-2d.ts`, `vitest.browser.config.ts`, test files) |
| 4 | A5, A6 | Limits in the program doc match the review evidence |

A2 does not apply (no publish gate). A1 and A8 are retired.

## 10. Intentionally red state

- After Phase 2 the branch holds red tests on purpose: P1, P4, L1 to L5, W1, W2, R1, R2, BR2,
  BR4, BR5, BR6. `PROJECT_TESTS` is not a gate in Phase 2. The Red log names each failing test.
- Do not merge or push the red branch state to `master`.
- After Task 3.1 the roster and budget rows pass. P, L, W, and BR rows stay red until Task 3.2
  and Task 3.3. The Green log lists the rows still red.
- Documentation and artifact tests (W, R, B, H) never replace live proof. Live proof is BR and the
  UX review.

## 11. Phase base rule

The orchestrator captures `phase_base_sha` with `git rev-parse HEAD` after this strategy commit
and before the first role of the phase edits a file.

- Phase 2: after the strategy commit, before the harness Red.
- Phase 3: after the Phase 2 closeout, before Green. Phase 4: after the Phase 3 closeout.
- Never reuse a SHA from before the strategy commit. Never edit a captured SHA.
- A commit after a review sends the phase back to Review A and Review C on the new HEAD. The
  base stays the same.
