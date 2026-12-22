# Implementation plan: Release of the redrawn marks

Status: in progress. The first redraw of marks and its Forge packs are done. The next redraw of marks is in progress. The demo publish is done. The monorepo sync is open. PM order (2026-12-23): this card goes before the world assets. The plan records execution state. Lane: light. One phase.

Track: `redrawn_marks_release_20261223`.

## Phase 1: Release

- [x] Task: Redraw of marks in the sources.
  - Result: commits `924fec82`, `8fae9e19`, `7e99d898`, `cb0faf34`, `dac90d3b`.
  - Commit `c5665f68` completes one of the five (local `master`).
  - Evidence: commits 924fec82, 8fae9e19, 7e99d898, cb0faf34, dac90d3b, c5665f68
- [x] Task: Release the packs in Forge.
  - Result: `db9ca264` (sunken-vault 1.0.1, 2D pack 1.6.1) and `9c22b513` (2D pack 1.6.2).
  - Evidence: commits db9ca264, 9c22b513
- [b] Task: Sync the release to the monorepo. — deferred:monorepo
  - Handoff: `out/monorepo-sync/handoff-ed8f045c.md`, sent to the PM on 2026-12-23.
  - Wait: only for Primary, with the release of 28 December. Owner: the monorepo project.
  - PM dates (2026-12-23): website copies by 24 December 12:00. The Primary app gets it with the release of 28 December.
  - PM fact (2026-12-23): the altar files of handoff `ed8f045c` are live on the website since the night of 2026-12-23.
    Evidence: Monorepo commit `362206700` on `master`. The PM compared the live files with the commit.
  - A later redraw of two altar marks will replace those files with the marks handoff due 26 December.
- [~] Task: Redraw of marks, items and backdrops and the sarcophagus lid.
  - Due: a file-copy handoff by 26 December 18:00, with the same file names and sizes and neutral commit text.
  - Due with the handoff: one side-by-side picture at student size.
- [ ] Task: Redraw of the cleric model and sprites.
  - Due: a handoff by 10 January.
- [ ] Task: After the two tasks above, redraw of marks in Forge-only assets that Primary does not ship.
  - Scope: audit findings N1 to N5 in `measure/runs/riven_game_set_20261009/marks-audit.json`.
- PM decisions (2026-12-23) on the audit findings:
  - G1 to G6 need no change.
  - The orchestrator looked at D1 to D8 at full size. Only D2 changes.
- [x] Task: Publish the Forge demo.
  - Result: gh-pages commit `b7c71ebd`, pushed 2026-12-23, with PM approval the same day.
  - Evidence: gh-pages commit b7c71ebd
  - Only `models/altar.glb` was on the demo, and it changed. The other four assets are not on the demo.
  - Evidence: the live file matched the commit by sha256: https://bodangren.github.io/advantage-forge/models/altar.glb
