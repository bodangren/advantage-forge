# Implementation plan: SDF union interior values

Status: planned. The plan records execution state. Lane: light. One phase.

Track: `sdf_union_interior_20261223`.

PM order (2026-12-24): this card needs one fix. It takes the next free place, before a new batch, and is archived the same day.

## Phase 1: Union interior

- [ ] Task: Make `union()` in `src/sdf/core.ts` return a negative value at every point inside any child shape.
  - The requirement also applies when a child face falls on the mesh grid.
  - Result: no hidden surface stays in the mesh.
