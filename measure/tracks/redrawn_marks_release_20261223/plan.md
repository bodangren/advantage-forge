# Implementation plan: Release of the redrawn marks

Status: the sources and the Forge packs are done. The monorepo sync and the demo publish wait. The plan records execution state. Lane: light. One phase.

Track: `redrawn_marks_release_20261223`.

## Phase 1: Release

- [x] Task: Redraw of marks in the sources.
  - Result: commits `924fec82`, `8fae9e19`, `7e99d898`, `cb0faf34`, `dac90d3b`.
- [x] Task: Release the packs in Forge.
  - Result: `db9ca264` (sunken-vault 1.0.1, 2D pack 1.6.1) and `9c22b513` (2D pack 1.6.2).
- [b] Task: Sync the release to the monorepo. — deferred:monorepo
  - Handoff: `out/monorepo-sync/handoff-ed8f045c.md`, sent to the PM on 2026-12-23.
  - Wait: the monorepo commit. Owner: the monorepo project.
- [ ] Task: Publish the Forge demo.
  - State: `origin/gh-pages` still holds the old altar model.
  - A deploy needs Daniel's approval. Forge reported this to the PM on 2026-12-23.
  - Wait marker: deferred:public. The Google Task of Daniel has no id on this card yet.
