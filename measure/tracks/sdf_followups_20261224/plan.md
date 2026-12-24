# Implementation plan: SDF follow-ups

Status: planned (opened 2026-12-24). The plan records execution state. The lane is not set. One phase.

Track: `sdf_followups_20261224`.

Source: Review A of `sdf_union_interior_20261223` and the Green evidence of that card. Each fault below also occurs at commit `ca950392`, before the union fix.

## Phase 1: Follow-ups

- [ ] Task: Make the declared bounds hold the surface after a non-uniform `scale()` and then `round()`, `shell()`, or `displace()`.
  - Finding: F1 of Review A, carried at `5803c0084ff0e79eca973fd38764974e9c60ca3f`.
  - Unmet criterion: `union()` returns a negative value at every point inside any child shape.
  - Case: `box([2, 2, 2]).scale([3, 1, 1]).round(0.25)` declares an x maximum of 3.25. The value at x = 3.5 is -0.083.
  - `union()` with `box([1, 1, 1]).at(3, 0, 0)` returns 0 at (3.5, 0, 0).
  - The shape alone, meshed with a 0.05 cell, stops at x = 3.45. The surface is at x = 3.75.
  - A search of `assets/` found 9 lines that call one of the three after a non-uniform scale on the same line.
- [ ] Task: Leave no face on the plane that two touching shapes share.
  - Finding: F2 of Review A, carried at `5803c0084ff0e79eca973fd38764974e9c60ca3f`.
  - Unmet criterion: no hidden surface stays in the mesh.
  - Case: two unit boxes at x = 0 and x = 1. Both values are 0 on the plane x = 0.5, so `union()` returns 0.
  - With a 0.0625 cell, the mesh has 392 vertices near that plane and inside the outer faces.
- [ ] Task: Report the full depth where a skip gives a depth that is too small.
  - `smoothUnion()` of two unit spheres reports -0.45 where the full value is -0.65.
  - `mirror()` of one sphere reports -0.2 where the full value is -0.9.
  - `subtract()` and `smoothSubtract()` assume a cutter depth that a long `ellipsoid()` exceeds.
  - The sign of each value is correct. A later `shell()`, negative `round()`, or large `displace()` can read the small depth.
- [ ] Task: Make the union mesh guard fail for an empty index list.
  - The guard in `tests/sdf-union.test.ts` reads the vertex positions only.
