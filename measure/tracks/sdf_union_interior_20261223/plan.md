# Implementation plan: SDF union interior values

Status: in progress. The plan records execution state. Lane: standard. One phase.

Track: `sdf_union_interior_20261223`.

PM order (2026-12-24): this card needs one fix. It takes the next free place, before a new batch, and is archived the same day.

## Phase 1: Union interior [phase_base_sha: ca95039242cbbc73af3a4c1e086a7f5c364a42f0]

- Paths: src/sdf/core.ts, tests/sdf-union.test.ts

- [~] Task: Make `union()` in `src/sdf/core.ts` return a negative value at every point inside any child shape.
  - The requirement also applies when a child face falls on the mesh grid.
  - Result: no hidden surface stays in the mesh.

  Red evidence (2026-12-24, role `measure-mid-red`, `openkodo/deepseek-v4.1-flash-1214#high`):
  - `phase_base_sha`: `ca95039242cbbc73af3a4c1e086a7f5c364a42f0`. `role_base_sha`:
    `86210749a131d3fa7fc31c4a1b31dc16a4af45b6`.
  - Command (through the shared heavy lock):

    ```
    HEAVY_PRIORITY=p2 bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd /home/daniebo/Desktop/advantage-forge && export FORGE_VITE_CACHE="$HOME/.cache/forge-vite" && pnpm exec vitest run tests/sdf-union.test.ts'
    ```

  - Exit code: 1. `Test Files  1 failed (1)`. `Tests  5 failed (5)`. Each failure is an
    `AssertionError`. No TypeError and no unhandled error.
  - The fault: `union()` skips a child when the box lower bound is not smaller than the best value
    so far. The box distance is 0 inside the box, so a child whose face is zero at the point, or a
    child already shallower than another, hides the deeper child. The union then reports 0 or the
    shallower value instead of the minimum.
  - Failing rows: a point on one child face inside another child (reports 0, the minimum is -0.5);
    the shallower child first (reports -0.45, the minimum is -0.65); three children in every order
    (reports 0, the minimum is -0.5); a grid-sample sweep at 0.125 m (reports 0, the minimum is
    -0.125); the mesh of two boxes that share the plane x = 0.5 (72 vertices lie deeper than one
    cell inside a child).
  - Guard: the same mesh built on a plain minimum of the children has 0 such vertices, so the test
    passes once the value is correct.
  - Run log (not in git): `measure/runs/sdf_union_interior_20261223/mid-red-86210749.log`.
