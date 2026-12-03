# Complete 2D look and lobby parity

Status: in_progress. The plan records execution state. Linked documents retain design detail.

## Light gates (PM 2026-12-03, fixed 2026-12-03 after the failed spec review)

Red, Green, Review A and Review C, a UX browser review on the four viewports, phase acceptance
at the end. Review B is not applicable: the track adds no new input, network, or storage
surface (the query key `renderer=phaser`, the storage key `chibi-quest`, and the pack fetch in
`edition2dOf` already exist; the preset id is built from `options.looks`, which persistence
already reads; the backdrop adds one static image request from the pack root). Adversarial
testing is limited to the selector and preset-mapping mutations.

Unit gate (each run names its files):

HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run <files> --exclude "**/*.browser.test.ts" --maxWorkers=1'

Browser gate (each file alone, never grouped; the file runs through its own config):

HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 10 300 node_modules/.bin/vitest run --config vitest.browser.config.ts <one file> --maxWorkers=1'

Type gate: tsc reports no new owned errors.

## Phase 1: Design contract

- [x] Task: Record how unlocked looks appear in the 2D view and selector. Done in `dc4de2f2`,
  fixed in `eeb1e7e2` after the failed spec review.

## Phase 2: Tests

- [x] Task: Red harness first: exclude `**/*.browser.test.ts` in `vitest.config.ts` and add
  `vitest.browser.config.ts` (node environment, includes only `**/*.browser.test.ts`, long
  test timeout). Owner: Red's harness. Guard before and after: `node_modules/.bin/vitest list
  --config vitest.config.ts` lists no `.browser.test.ts` file. Done in `1ff6f34`: H1 holds
  (0 `.browser.test.ts` listed, `sprite-parity` listed).
- [x] Task: Red preset unit tests in `tests/apk3d/preset-sprite-key.test.ts`: the fallback to
  the default sheet, never a blank figure, an avatar session (the figure replaces sheets), the
  look `default`, a look the pack lacks, a look of another hero, and a hero outside the six.
  Unit gate with `<files>` = `tests/apk3d/preset-sprite-key.test.ts`. Done in `1ff6f34`:
  P1 and P4 fail for the intended reason; guards P2, P3, P4-unbound, P5, P6, P7 pass.
- [x] Task: Red view-wiring test in `tests/apk3d/hero-2d-wiring.test.ts`: one parametrised unit
  test over the 20 `shownHero` games checks each `src/games/*/view2d/game.ts` for the `preset`
  option and the stripped filter. Unit gate with `<files>` = `tests/apk3d/hero-2d-wiring.test.ts`.
  Done in `1ff6f34`: W0 passes (20 views: 15 Form A, 5 Form B); W1 and W2 fail on all 20 games.
- [x] Task: Red roster test in `tests/apk3d/hero-2d-roster.test.ts`: `HEROES_2D` of each of the
  20 `shownHero` games equals `MODEL_PACKS.heroes`, and each hero clip file is in the 2D pack.
  Unit gate with `<files>` = `tests/apk3d/hero-2d-roster.test.ts`. Done in `1ff6f34`: R0 passes
  (20 manifests); R1 and R2 fail on all 20 games (three heroes, not six).
- [x] Task: Red load-rule test in `tests/host/edition-2d-preset.test.ts`: it imports
  `presetBindings` from `src/host/edition-2d.ts` and checks that the 2D edition binds the
  required files plus only the chosen hero's chosen preset files. Unit gate with `<files>`
  = `tests/host/edition-2d-preset.test.ts`. Done in `1ff6f34`: the suite fails at the
  unresolved import `src/host/edition-2d.ts`, as the strategy names.

  Round 1 gate (`1ff6f34`): 4 files, exit 1, 82 failed / 9 passed in 6s. Per file:
  `preset-sprite-key` 2 failed / 7 passed; `hero-2d-wiring` 40 failed / 1 passed;
  `hero-2d-roster` 40 failed / 1 passed; `edition-2d-preset` 0 tests (unresolved import).
  Breakage proofs (each restored, `git diff --stat -- src` empty): constructor `__MISSING`
  breaks P2, P3, P6, P7; `animName` `-broken` breaks P4-unbound; skipping the figure branch
  breaks P5; one view without `shownHero(` breaks W0 and R0.
- [x] Task: Red budget test in `tests/apk3d/sprite-2d-budget.test.ts`: the whole `FILES_2D`
  of each `shownHero` game with six default heroes stays under
  `manifest.budget.firstLoadBytes` (Potion Rush: 2.54 MB against 4 MB). Breakage proof: the
  test fails when `FILES_2D` carries every preset. Unit gate with `<files>` =
  `tests/apk3d/sprite-2d-budget.test.ts`. Done in `03c1f47`: exit 0, 3 passed in 1s.
  Breakage proof: `FILES_2D` with the knight preset sheets fails B1
  (`potion-rush bytes: expected 4241808 to be less than or equal to 4000000`), restored with
  `git checkout`, `git diff --stat -- src` empty.
- [x] Task: Red browser tests in `tests/host/selector-2d.browser.test.ts` (node environment:
  starts vite with `vite.demo.config.ts`, drives Chromium with playwright, removes WebGL2 with
  an init script that makes `getContext('webgl2')` return null): forced `?renderer=phaser`
  plays 2D, the no-WebGL2 selector keeps its full DOM over the still backdrop, and the saved
  flat setting stays stable. Browser gate, this file alone. Done in `11f0a34`: exit 1, 5 failed
  (BR6a, BR6b with zero preset requests; BR2, BR4, BR5 with no backdrop) and 2 passed
  (guards BR1, BR3) in 56s. H1 holds after the browser commit (0 `.browser.test.ts` in the
  default list; all 5 Red unit files plus `sprite-parity` listed). H2 lists only the browser
  file. H1 breakage proof: dropping the `'**/*.browser.test.ts'` exclude lists the browser
  file under the default config; restored.

Red gate exception (orchestrator decision 2026-12-03): the mid-red gate flags vitest.config.ts and vitest.browser.config.ts as non-test files; the plan, spec decision 5 and the strategy assign this harness to Red, so the exception is accepted.

## Phase 3: Implementation

- [x] Task (`30bdde74`): List six heroes in the 20 `shownHero` manifests. Files: the 20
  `src/games/*/manifest.ts` (`HEROES_2D`, `FILES_2D` default clips only); the battle stage
  (`src/games/shared/battle/stage2d.ts`) stays at three, and the party keeps the default looks. Tests: rerun the roster, budget, and
  touched `tests/games/<game>/` suites. Type gate: tsc reports no new owned errors.
  Done in `30bdde74`: `HEROES_2D` lists the six heroes in the 20 `shownHero` manifests; `FILES_2D`
  grows with the default clips; `stage2d.ts` untouched. Roster and budget gates pass (R1, R2, B1,
  B2); 82 `tests/games/<game>/` files of the 20 games, 1159 tests, exit 0 in 26s.
- [x] Task (`49a8c146`, `701fa75a`): Resolve the chosen preset in the 2D views. Files: `src/apk3d/view2d/actor.ts` (the
  `preset` option, built with `spriteSheetId`, with fallback), new `src/host/edition-2d.ts`
  (`presetBindings`), `src/host/main.ts` (`edition2dOf` calls it), the `id.split('.')` filters
  and `needed` lists in the 20 `src/games/*/view2d/game.ts`. Tests: rerun the preset,
  view-wiring, and load-rule gates. Type gate: tsc reports no new owned errors.
  Done in `49a8c146`, typed in `701fa75a`: `Actor2D` option `preset` (`fileOf`: the preset sheet
  when bound, else the default sheet); `presetBindings` in `src/host/edition-2d.ts`;
  `edition2dOf` merges it (none for an avatar session); 15 Form A views pass `preset: look`, 5
  Form B views build the hero sheet id with `spriteSheetId`; `needed` strips `@` before the
  roster check. Unit gate on the 5 Red unit files at `701fa75a`: exit 0, 99 passed in 15s
  (P1, P4, W1, W2, L1-L5, R1, R2 pass; P2, P3, P5-P7, W0, R0, B1, B2 stay green). Regression:
  `tests/apk3d` and `tests/host` exit 0 (43 files, 658 passed, 2 skipped).
- [x] Task (`ffbfa7c4`, `701fa75a`): Show the still selector backdrop without WebGL2, behind the selector only (a class
  on `.app` set while the selector screen shows). Files: `src/host/main.ts`,
  `src/host/host.css`. Tests: rerun the browser gate file alone. Type gate: tsc reports no
  new owned errors.
  Done in `ffbfa7c4`, typed in `701fa75a`: `.app.selector-backdrop` (class set by `go()` for the
  selector route and cleared at the start of `startGame`), `--selector-backdrop` set once when
  the stage is null (URL resolved against `document.baseURI`). Browser gate at `701fa75a`: exit
  0, 7 passed in 80s (BR1-BR6 all pass). H1: 0 `.browser.test.ts` in the default list.
  Type gate: 64 errors in 18 files at `701fa75a`; none in a file this phase changed. 11 errors
  sit in the committed Red tests (`edition-2d-preset` 8, `preset-sprite-key` 2,
  `hero-2d-roster` 1: the zod pack type against `AssetPackManifest`, an optional array); Green
  does not edit them. Frames (selector without WebGL2, potion-rush with look `champion` and the
  default look, at 390x844 and 1280x720): `measure/runs/game_2d_parity_20260928/frames-p3/`,
  hashes in `SHA256.txt`. 320x568 and 844x390 stay for Phase 4.

## Phase 4: Review

- [ ] Task: Compare screenshots at 390x844, 320x568, 844x390, and 1280x720 (the selector in
  both presentations, one 2D game with a non-default look) and record the fallback limits. UX
  browser review on the four viewports.
- [ ] Task: Update the game program (`docs/apk-2d3d-program.md`) and run the host checks
  (`tests/host/`). Unit gate with `<files>` = the touched `tests/host/` unit files. Phase
  acceptance at the end.
