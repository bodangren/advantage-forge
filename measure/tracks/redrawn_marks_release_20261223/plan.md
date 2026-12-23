# Implementation plan: Release of the redrawn marks

Status: in progress. The first redraw of marks and its Forge packs are done. The redraw of marks, items and backdrops is done on the Forge side. The redraw of the cleric model and sprites is done on the Forge side. The first demo publish is done. The monorepo copies are open. PM order (2026-12-23): this card goes before the world assets. The plan records execution state. Lane: light. One phase.

Track: `redrawn_marks_release_20261223`.

## Phase 1: Release

- [x] Task: Redraw of marks in the sources.
  - Result: commits `924fec82`, `8fae9e19`, `7e99d898`, `cb0faf34`, `dac90d3b`.
  - Commit `c5665f68` completes one of the five (local `master`).
  - Evidence: commits 924fec82, 8fae9e19, 7e99d898, cb0faf34, dac90d3b, c5665f68
- [x] Task: Release the packs in Forge.
  - Result: `db9ca264` (sunken-vault 1.0.1, 2D pack 1.6.1) and `9c22b513` (2D pack 1.6.2).
  - Evidence: commits db9ca264, 9c22b513
- [x] Task: Sync the first handoff (altar files) to the monorepo project.
  - Result: the altar files of handoff `ed8f045c` are live (monorepo commit `362206700`, checked by the PM).
  - `out/monorepo-sync/handoff-marks-cb32fdcc.md` replaces the rest of that handoff. The tasks below record it.
  - Evidence: monorepo commit 362206700
  - Handoff: `out/monorepo-sync/handoff-ed8f045c.md`, sent to the PM on 2026-12-23.
  - PM dates (2026-12-23): website copies by 24 December 12:00. The release of the Primary app is 28 December.
  - PM fact (2026-12-23): the altar files of handoff `ed8f045c` are live on the website since the night of 2026-12-23.
    Evidence: Monorepo commit `362206700` on `master`. The PM compared the live files with the commit.
  - A later redraw of two altar marks will replace those files with the marks handoff due 26 December.
  - Handoff `ed8f045c` is replaced by `out/monorepo-sync/handoff-marks-cb32fdcc.md`. The next task but one records its monorepo commit.
- [x] Task: Redraw of marks, items and backdrops and the sarcophagus lid.
  - Due: a file-copy handoff by 26 December 18:00, with the same file names and sizes and neutral commit text.
  - Due with the handoff: one side-by-side picture at student size.
  - Done on the Forge side.
  - Evidence: commits 8d29489b, 7e11474f, 535b53e3, 2f27f4d6, 77a2762b, 95e9e875, cb32fdcc, 1ce83697
  - Evidence: handoff `out/monorepo-sync/handoff-marks-cb32fdcc.md` (57 files). It replaces `handoff-ed8f045c`.
  - Evidence: picture `measure/runs/riven_game_set_20261009/marks-before-after.png` (local file).
  - Versions: skin 1.2.2, sunken-vault 1.0.3, 2D pack 1.6.4.
- [ ] Task: Record the monorepo commit of handoff `out/monorepo-sync/handoff-marks-cb32fdcc.md`.
  - The monorepo project applies it to Primary and the website, at the release of 28 December (PM).
  - Not applied or tested in the monorepo yet.
- [x] Task: Redraw of the cleric model and sprites.
  - Due: a handoff by 10 January.
  - Started 2026-12-23.
  - Done on the Forge side.
  - Evidence: commits caf1a7cd, 08170708
  - Evidence: handoff `out/monorepo-sync/handoff-cleric-caf1a7cd.md` (100 files), applied after `handoff-marks-cb32fdcc.md`.
  - Versions: heroes 1.0.2, primary-chibi-2d 1.6.5.
- [ ] Task: After the two tasks above, redraw of marks in Forge-only assets that Primary does not ship.
  - Scope: audit findings N1 to N5 in `measure/runs/riven_game_set_20261009/marks-audit.json`.
- PM decisions (2026-12-23) on the audit findings:
  - G1 to G6 need no change.
  - The orchestrator looked at D1 to D8 at full size. Only D2 changes.
- [ ] Task: Record the monorepo commit of handoff `out/monorepo-sync/handoff-cleric-caf1a7cd.md`.
  - The monorepo project applies it by 10 January (PM date).
  - Not applied or tested in the monorepo yet.
- [ ] Task: Record the new landing screenshots in Primary.
  - The monorepo project makes them after it applies `handoff-marks-cb32fdcc.md` and `handoff-cleric-caf1a7cd.md`.
  - Not made yet.
- [x] Task: Publish the Forge demo.
  - Result: gh-pages commit `b7c71ebd`, pushed 2026-12-23, with PM approval the same day.
  - Evidence: gh-pages commit b7c71ebd
  - Only `models/altar.glb` was on the demo, and it changed. The other four assets are not on the demo.
  - Evidence: the live file matched the commit by sha256: https://bodangren.github.io/advantage-forge/models/altar.glb
  - The second publish of the altar model is done: gh-pages commit `ccd6fb02` (2026-12-23).
  - Evidence: the live file matched the commit by sha256 `504a2a400c2cbc61dd2c2b3b58bb6c6ee92e1cd85e28fa72c418926b0498f427`: https://bodangren.github.io/advantage-forge/models/altar.glb
