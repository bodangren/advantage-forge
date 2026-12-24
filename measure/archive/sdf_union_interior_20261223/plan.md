# Implementation plan: SDF union interior values

Status: done, archived 2026-12-24. The plan records execution state. Lane: standard. One phase.

Track: `sdf_union_interior_20261223`.

PM order (2026-12-24): this card needs one fix. It takes the next free place, before a new batch, and is archived the same day.

## Phase 1: Union interior [phase_base_sha: ca95039242cbbc73af3a4c1e086a7f5c364a42f0]

- Carried review-a at 5803c0084ff0e79eca973fd38764974e9c60ca3f: sdf_followups_20261224 (no access, data, or user-step fault)

- Paths: src/sdf/core.ts, tests/sdf-union.test.ts

- [x] Task: Make `union()` in `src/sdf/core.ts` return a negative value at every point inside any child shape. (`23a75556`)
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
  - Run log: `measure/runs/sdf_union_interior_20261223/mid-red-86210749.log`.

  Green evidence (2026-12-24, role `measure-jr-green`, `claude-agent/sonnet#high`):
  - Commit: `23a7555697ac425dc4cf8712e67f359d20f6b14c` (`src/sdf/core.ts`).
  - Fix: `union()` skips a child only when the point is outside the box of that child.
  - `pnpm exec vitest run tests/sdf-union.test.ts`: exit 1 before the fix (5 failed), exit 0 after
    it (5 passed).
  - `pnpm exec vitest run --changed 86210749a131d3fa7fc31c4a1b31dc16a4af45b6`: exit 1. 375 test
    files passed, 4 skipped, and 5 failed. Each of the 5 failures was a 5 s timeout under machine load.
  - The 5 failed files with `--testTimeout=120000`: exit 0, 82 passed, 1 expected fail.
  - `pnpm typecheck`: exit 2. Every error is in `assets/` or `tests/` files that the commit does
    not change. No error is in `src/`.
  - No pinned fixture changed. No pack was released.
  - Fast builds in memory, before and after the fix:

    | Asset | Triangles | Triangles before reduction | CPU ms, two runs, before | CPU ms, two runs, after |
    | --- | --- | --- | --- | --- |
    | skeleton-archer | 71412 to 71633 | 490934 to 490901 | 15473, 11602 | 13332, 11774 |
    | ranger | 57515 to 57531 | 636786 to 636770 | 13204, 11398 | 11857, 11455 |
    | farmhouse | 8918 to 8924 | 574128 to 573896 | 7909, 7460 | 7249, 6920 |
    | lighthouse | 268847, same | 765774, same | 8904, 8053 | 7469, 8302 |
    | living-statue | 101563 to 101151 | 368501 to 368214 | 31405, 24650 | 26633, 26791 |

  - The build time shows no change that is larger than the difference between two runs.
  - Render sheets changed for skeleton-archer, ranger, farmhouse, and living-statue. The
    living-statue changed most. A look at its two sheets showed no hole and no missing part. The
    shield has different facets. The other three sheets got a pixel count only.
  - The next build of an asset can give a different mesh and different vertex colors.

  Other skip sites in `src/sdf/core.ts`:
  - `smoothUnion()` with `k` above 0 can skip a child whose box holds the point. The value stays
    negative. The depth can be too small: -0.45 instead of -0.65.
  - `mirror()` with `k` above 0 has the same limit: -0.2 instead of -0.9.
  - `mirror()` with `k` = 0 did not keep the sign. It returned 0 inside the reflected child. The
    first Green record said that the sign stays negative, and that was wrong. Review A finding F3.
  - The cutter floor of `subtract()` and `smoothSubtract()` is not valid for a long `ellipsoid()`.
    The skip happens only where the base value is positive, so the sign stays correct.

  Fix round 1 (2026-12-24, after Review A, role `measure-jr-green`, `claude-agent/sonnet#high`):
  - F3, fixed: `mirror()` with `k` = 0 reads both copies where the first value is 0 inside both
    boxes. The test is `tests/sdf-union-regressions.test.ts`. It failed before the fix (0 instead
    of -0.5).
  - F1, not fixed, on the card `sdf_followups_20261224`: a child can reach past its declared bounds
    after a non-uniform `scale()` and then `round()`. `union()` can then return 0 inside that child.
    The requirement holds only where each child stays inside its declared bounds. The fault is in
    the bounds: the child alone, meshed with a 0.05 cell, stops at x = 3.45 of 3.75.
  - F2, not fixed, on the same card: two shapes that only touch give 0 on the shared plane. No point
    there is inside a child, but the mesh keeps a face on that plane. A change of the mesher's
    inside test can move many meshes.
  - F1, F2, and F3 give the same values with the `src/sdf` of commit `ca950392`.
  - F4, not fixed, on the same card.
  - Commit: `a7636e1bd13a96e6507c1b551e4abdbb348094e2`.
  - `pnpm exec vitest run tests/sdf-union.test.ts tests/sdf-union-regressions.test.ts`: exit 0,
    6 passed.
  - `pnpm exec vitest run --changed 9c4dd070a024bc045069e7b782683f7f13ec997b --testTimeout=120000`:
    exit 0. 381 test files passed and 4 skipped. 6063 tests passed, 17 expected fails, 29 skipped.
  - `pnpm typecheck`: 53 errors, the count of TD-35. No error is in `src/` or in the new test.
  - 214 files in `assets/` call `mirror()` with `k` = 0. A sample of 10 assets gave the same
    vertex positions and colors before and after: rogue, revenant, poltergeist,
    storytime-low-chair, caravan-driver, knight, mage, warlock, sprout-lily, and adventurer. The
    other assets were not compared. No pack was released.

- [x] Task 1.2: Review A and one final acceptance, then archive the card. (`56d8132c`)
  - Archive: update `measure/tracks.md` and set the status in `metadata.json`. Owner: closeout steward.

  Result (2026-12-24):
  - Review A round 1 (run 16461, at `9c4dd070`): fail on F1 and F2. F3 was fixed in `a7636e1b`.
  - Review A round 2 (run 16554, at `5803c008`): fail on F1 and F2. Both are carried to
    `sdf_followups_20261224`, and the PM accepted the carry. Evidence:
    `measure/runs/sdf_union_interior_20261223/review-a-5803c008.json`.
  - Final acceptance (run 16723, at `450879bd`): pass, no new defect. Evidence:
    `measure/runs/sdf_union_interior_20261223/final-acceptance-450879bd.json`.
  - Prerequisite check at `450879bd`: PASS
    (`measure/runs/sdf_union_interior_20261223/prereq-450879bd-r3.json`). Its test command:
    `node node_modules/vitest/vitest.mjs run --maxWorkers=1 --testTimeout=120000`.
  - The two earlier prerequisite runs failed and stay as records (`prereq-450879bd.json` and
    `prereq-450879bd-r2.json`).
  - Archive: closeout run 16754. Manifest:
    `measure/archive/sdf_union_interior_20261223/automation-supervisor-closeout-manifest.json`.
