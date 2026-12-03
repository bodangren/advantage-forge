# Complete 2D look and lobby parity

Status: done. The plan records execution state. Linked documents retain design detail. The track
moved to the archive on 2026-12-03 after the final acceptance at `c8c02e62`.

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

- [x] Task (`1ff6f34`): Red harness first: exclude `**/*.browser.test.ts` in `vitest.config.ts` and add
  `vitest.browser.config.ts` (node environment, includes only `**/*.browser.test.ts`, long
  test timeout). Owner: Red's harness. Guard before and after: `node_modules/.bin/vitest list
  --config vitest.config.ts` lists no `.browser.test.ts` file. Done in `1ff6f34`: H1 holds
  (0 `.browser.test.ts` listed, `sprite-parity` listed).
- [x] Task (`1ff6f34`): Red preset unit tests in `tests/apk3d/preset-sprite-key.test.ts`: the fallback to
  the default sheet, never a blank figure, an avatar session (the figure replaces sheets), the
  look `default`, a look the pack lacks, a look of another hero, and a hero outside the six.
  Unit gate with `<files>` = `tests/apk3d/preset-sprite-key.test.ts`. Done in `1ff6f34`:
  P1 and P4 fail for the intended reason; guards P2, P3, P4-unbound, P5, P6, P7 pass.
- [x] Task (`1ff6f34`): Red view-wiring test in `tests/apk3d/hero-2d-wiring.test.ts`: one parametrised unit
  test over the 20 `shownHero` games checks each `src/games/*/view2d/game.ts` for the `preset`
  option and the stripped filter. Unit gate with `<files>` = `tests/apk3d/hero-2d-wiring.test.ts`.
  Done in `1ff6f34`: W0 passes (20 views: 15 Form A, 5 Form B); W1 and W2 fail on all 20 games.
- [x] Task (`1ff6f34`): Red roster test in `tests/apk3d/hero-2d-roster.test.ts`: `HEROES_2D` of each of the
  20 `shownHero` games equals `MODEL_PACKS.heroes`, and each hero clip file is in the 2D pack.
  Unit gate with `<files>` = `tests/apk3d/hero-2d-roster.test.ts`. Done in `1ff6f34`: R0 passes
  (20 manifests); R1 and R2 fail on all 20 games (three heroes, not six).
- [x] Task (`1ff6f34`): Red load-rule test in `tests/host/edition-2d-preset.test.ts`: it imports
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
- [x] Task (`03c1f47`): Red budget test in `tests/apk3d/sprite-2d-budget.test.ts`: the whole `FILES_2D`
  of each `shownHero` game with six default heroes stays under
  `manifest.budget.firstLoadBytes` (Potion Rush: 2.54 MB against 4 MB). Breakage proof: the
  test fails when `FILES_2D` carries every preset. Unit gate with `<files>` =
  `tests/apk3d/sprite-2d-budget.test.ts`. Done in `03c1f47`: exit 0, 3 passed in 1s.
  Breakage proof: `FILES_2D` with the knight preset sheets fails B1
  (`potion-rush bytes: expected 4241808 to be less than or equal to 4000000`), restored with
  `git checkout`, `git diff --stat -- src` empty.
- [x] Task (`11f0a34`): Red browser tests in `tests/host/selector-2d.browser.test.ts` (node environment:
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

- [x] Task (Red fix round 1, review-a-7707bc68 F1-F6, review-c F2; `30e581bb`): strengthen
  the Red tests so each named mutation fails (tests and plan only; the product stays as Green
  built it). F1: W1 Form B checks the `heroSheet` call path (a brace body ends at `};`, a
  one-line body at `;`) and the rendered rider texture/animation keys; BR6b repeats that
  call-path check beside its live requests. F2: W2 checks the actual `needed` initializer
  (the `presetIds` spread, the `@` strip, the roster check). F3: P6 uses a real trap file in
  the fixture pack and asserts the animation lookup. F4: the B1 preset case sums shared files
  with the chosen hero and its largest preset. F5: M15 as written is vacuous (removing
  `startGame` line 334 leaves BR4 green, proven in the isolated worktree); the meaningful
  lifecycle mutation is M15-prime (removing `go()` line 278), which BR4 kills at the first
  `toContain(BACKDROP)` assertion. F6: tsc correction `7707bc68`, current type result 53
  total with 0 in owned files. Mutations (isolated worktree `2d-adv` at `7707bc68`, restored,
  worktree removed): M10 heroSheet returns default breaks W1 gryphon-patrol
  (`heroSheet builds the preset sheet`); M11 drops the `presetIds` spread breaks W2
  village-guardian (`needed adds the preset keys`); M5 preset guard removed breaks P6
  (`apk:standard:knight@default.idle` vs `apk:standard:knight.idle`); budget `1_046_778`
  (= old-formula max, passes the old case) breaks the new shared-inclusive B1 (`potion-rush
  knight ... margin -655449`); M15-prime breaks BR4 (`expected 'none' to contain BACKDROP`);
  M15-as-written leaves BR4 green. Per-file gates at `30e581bb`: 5 unit files exit 0, 99
  passed; browser file alone exit 0, 7 passed; tsc 53 total, 0 owned. Worst-case margins
  (shared + hero defaults + largest preset vs budget): abyssal-well 2536992,
  alchemists-synthesis 2854148, astral-mage 2861615, dragon-rider 2559543, dungeon-liberator
  2108412, enchanted-library 2723184, griffin-riders-escape 2570253, griffin-sky-joust
  2703617, gryphon-patrol 2570253, haunted-library 2782764, hero-vs-zombie 2488850, labyrinth
  2407396, potion-rush 2094047, realm-carver 2630312, rune-forge-chamber 2860588,
  shadow-gate-dungeon 2623045, sorcerer-ziggurat 1949575 (3M budget), spellweavers-run
  2886845, storm-castle-tower 2937966, village-guardian 2239457.

- [x] Task (`c114150c`): Compare screenshots at 390x844, 320x568, 844x390, and 1280x720 (the selector in
  both presentations, one 2D game with a non-default look) and record the fallback limits. UX
  browser review on the four viewports.
  Done in `c114150c`. UX browser review passed at `0f892607` on 390x844, 320x568, 844x390, and
  1280x720 (`ux-browser-0f892607.json`, screenshots in `ux-a7ecbdee/` and `ux-0f892607/`; frames
  in `frames-p3/` and `frames-ux1/`). Fallback limits recorded in `docs/apk-2d3d-program.md`
  ("Fallback limits (2026-12-03)"): (a) the `champion` look differs from the default only in
  the skin colour, `warden` is clear, and the Form B rider is small (Review C F1); (b) the
  battle party keeps the default looks, and `spec.md` decision 3 now says so (Review C F3);
  (c) UX2: Potion Rush keeps a small landscape frame after a rotation to portrait (before this
  track); (d) UX3: the chosen look is not exposed as selected and the Phaser canvas has no name
  (before this track); (e) UX4: the no-WebGL2 missing-pack gate shows a device message (before
  this track); (f) at 320 px the A2 level chip sits alone on a second row.
- [x] Task (`c114150c`): Update the game program (`docs/apk-2d3d-program.md`) and run the host checks
  (`tests/host/`). Unit gate with `<files>` = the touched `tests/host/` unit files. Phase
  acceptance at the end.
  Done in `c114150c`: the Phase B limits sentence, the "to build" markers, a Tracker row, and the
  fallback limits are updated in `docs/apk-2d3d-program.md`. Host unit gate (`tests/host`, no
  browser file): exit 0, 4 files, 24 passed, 6s. `./measure/generate.sh`: 4 facts generated.
  `./measure/doctor.sh --structural-only` (run at `d758bdcc`) reports two
  errors, recorded exactly: (1) `measure/tracks/game_2d_parity_20260928/plan.md: in_progress
  track has no unchecked task` (a tooling gap: the track stays `in_progress` until closeout,
  and closeout clears it); (2) `measure/archive/chibi_sprouts_redesign_20261123/spec.md: broken
  local link ../../../out/storytime-review/muse-cast/teacher-kim-sheet.png` (the known `out/`
  link in another track's archive; the path is absent in this worktree). The track status is
  not changed. Phase acceptance stays with the
  orchestrator.
- [x] Task (UX1: pin the level row at 320 px (Red); `a35869fb`): add the failing pin in
  `tests/host/selector-2d.browser.test.ts` (tests only): at 320x568 in both presentations the
  selector has no horizontal overflow and every `.lvl` chip text stays inside its chip.
- [x] Task (UX1: fit the level row at 320 px (Green); `465ae6de`): fit or wrap the level chips in
  `src/host/host.css` (`.levels`, `.lvl`) so the Red pin passes at 320x568 in both
  presentations.
  Done in `465ae6de`: `.levels` gets `flex-wrap: wrap` (the chips keep their size, the larger
  layout does not change; at 320 px "A2 Coming soon" moves to a second row). Browser file alone:
  exit 0, 11 passed in 69s (both UX1 320x568 cases and the 390x844 guards pass). `tests/host`
  unit gate: exit 0, 4 files, 24 passed, 2s. tsc: 53 errors, 0 in a file this phase changed.
  Frames: `measure/runs/game_2d_parity_20260928/frames-ux1/` (still selector at 320x568 and
  390x844), hashes in `SHA256.txt`.
