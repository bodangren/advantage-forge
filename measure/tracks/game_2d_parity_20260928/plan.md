# Complete 2D look and lobby parity

Status: in_progress. The plan records execution state. Linked documents retain design detail.

## Light gates (PM 2026-12-03)

Red, Green, Review A and Review C, a UX browser review on the four screens, phase acceptance
at the end. Review B is not applicable: the track adds no new input, network, or storage
surface (the query key `renderer=phaser`, the storage key `chibi-quest`, and the pack fetch in
`edition2dOf` already exist; the still backdrop reuses the same pack root). Adversarial testing
is limited to the selector and preset-mapping mutations.

Unit gate (each run names its files):

HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run <files> --exclude "**/*.browser.test.ts" --maxWorkers=1'

Browser gate (each file alone, same wrapper, timeout -k 10 300 and --maxWorkers=1; never grouped).

Type gate: tsc reports no new owned errors.

## Phase 1: Design contract

- [x] Task: Record how unlocked looks appear in the 2D view and selector. Done in `dc4de2f2`
  (the design contract section of `docs/apk-2d3d-program.md`).

## Phase 2: Tests

- [ ] Task: Red preset-key unit tests in `tests/apk3d/preset-sprite-key.test.ts`: the key form
  `<hero>@<preset>.<clip>`, the fallback to `<hero>.<clip>`, and never a blank figure. Unit
  gate with `<files>` = `tests/apk3d/preset-sprite-key.test.ts`.
- [ ] Task: Red browser tests in `tests/host/selector-2d.browser.test.ts`: forced
  `?renderer=phaser` plays 2D, the no-WebGL2 selector keeps its full DOM over the still
  backdrop, and the saved flat setting stays stable. Browser gate, this file alone.

## Phase 3: Implementation

- [ ] Task: List all six heroes in 2D. Files: `src/games/*/manifest.ts` (`HEROES_2D`,
  `FILES_2D`), `src/games/shared/battle/stage2d.ts` (`HEROES`). Tests: rerun the Phase 2 unit
  gate plus the touched games' `tests/games/<game>/` suites. Type gate: tsc reports no new
  owned errors.
- [ ] Task: Resolve the chosen preset in the 2D views and show the still selector backdrop
  without WebGL2. Files: `src/apk3d/view2d/actor.ts` (the key helper), the `shownHero` call
  sites in `src/games/*/view2d/game.ts`, `src/host/main.ts`, `src/host/host.css`. Tests: rerun
  the Phase 2 browser gate file alone. Type gate: tsc reports no new owned errors.

## Phase 4: Review

- [ ] Task: Compare screenshots at 390x844, 320x568, 844x390, and 1280x720 (the selector in
  both presentations, one 2D game with a non-default look) and record the fallback limits. UX
  browser review on the four screens, then phase acceptance.
- [ ] Task: Update the game program (`docs/apk-2d3d-program.md`) and run the host checks
  (`tests/host/`). Unit gate with `<files>` = the touched `tests/host/` files. Phase
  acceptance at the end.
