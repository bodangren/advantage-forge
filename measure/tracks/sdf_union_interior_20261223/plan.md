# Implementation plan: SDF union interior values

Status: in progress. The plan records execution state. Lane: light. One phase.

Track: `sdf_union_interior_20261223`.

PM order (2026-12-24): this card needs one fix. It takes the next free place, before a new batch, and is archived the same day.

## Phase 1: Union interior [phase_base_sha: ca95039242cbbc73af3a4c1e086a7f5c364a42f0]

- Paths: src/sdf/core.ts, tests/sdf-union.test.ts

- [~] Task: Make `union()` in `src/sdf/core.ts` return a negative value at every point inside any child shape.
  - The requirement also applies when a child face falls on the mesh grid.
  - Result: no hidden surface stays in the mesh.
