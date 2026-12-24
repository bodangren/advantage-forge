# Specification: SDF follow-ups

Lane: standard. Source: findings F1, F2, and F4 of Review A and the Green evidence of [the union card](../../archive/sdf_union_interior_20261223/plan.md).

## Goal

Four faults stay in the distance fields and the mesher (`src/sdf/core.ts`, `src/sdf/mesher.ts`). This card corrects them. No accepted mesh changes without a record and a new look review.

## Measured state

All values come from throwaway scripts on the sources of `1c890b85` (2026-12-24). The "after" values come from a prototype in a scratch copy. No file in `src/` changed.

| Case | Now | After the prototype |
| --- | --- | --- |
| `box([2,2,2]).scale([3,1,1]).round(0.25)`, value at x = 3.5 | -0.0833, but the declared x maximum is 3.25 | the same value |
| `union()` of that shape and `box([1,1,1]).at(3,0,0)` at (3.5, 0, 0) | 0 | -0.0833 |
| That shape alone, 0.05 cell, no reduction | x from -3.345 to 3.450, 384 open edges | x from -3.75 to 3.75, 0 open edges |
| Two unit boxes at x = 0 and x = 1, 0.0625 cell, no reduction | 5,400 triangles, 392 hidden vertices | 4,620 triangles, 0 hidden vertices |
| `smoothUnion(0.01)` of `sphere(1)` and `sphere(1).at(0.9,0,0)` at (0.35, 0, 0) | -0.45 | -0.65 |
| `sphere(1).at(0.45,0,0).mirror('x', 0.01)` at (-0.35, 0, 0) | -0.2 | -0.9 |
| Union mesh guard with an empty index list | passes | not measured: test change only |

### Corrections to the first plan text

- **Task 1 reach.** The first plan counted 9 source lines. The pattern also comes through shared parts, for example the torso of the humanoid kind. 298 assets use a field that understates distance and then `round()`, `shell()`, or `displace()`.
- **Task 1 cause.** `displace()` with a `lipschitz` above 1, `warp()`, `bend()`, and a long `ellipsoid()` have the same fault. `ellipsoid([1,0.1,0.1]).round(0.05)` declares 1.05 and reaches 1.105.
- **Task 1 effect.** No body of the 1,119 sources reaches the edge of its grid today. The fault acts on the art only through a child that `union()` or a blend skips.
- **Task 2 condition.** The hidden face depends on rounding. The two boxes show it with a 0.0625 cell, and not with a 0.05 or a 0.06 cell.
- **Task 3, `mirror()`.** The value is also too small with `k` = 0.
- **Task 3, `subtract()`.** The present value is correct. `box([0.2,0.2,0.2]).at(0,0.7,0)` minus `ellipsoid([1,0.1,0.1])` gives 0.6 at (0.05, 0, 0), and the true distance is 0.6. The cutter field is wrong: it gives a depth near 1 where no point is deeper than 0.1. `subtract()` and `smoothSubtract()` need no change.

## Design decisions

1. **Two boxes.** `Sdf.bounds` keeps its present values. A new field `Sdf.extent` holds the box that contains the whole surface.
   - `bounds` sets the grid origin of the mesher. A new origin moves every vertex of a body.
   - Assets read `bounds` for layout, for example `assets/fireball.ts` and `assets/parts/head-swell.ts`.
   - `union()`, `smoothUnion()`, `mirror()`, `subtract()`, and `smoothSubtract()` use `extent` for each skip.
   - The mesher keeps the origin from `bounds`. It adds whole blocks of 8 cells until the grid covers `extent`. It calculates each position from the old origin, so an unchanged surface gives the same bytes.
2. **Reach.** Each shape carries, for each axis, how far its level set moves for each meter of value. Exact primitives have 1. `ellipsoid()` has `r_i / min(r)`. `scale()`, `transform()`, `displace()`, `warp()`, and `bend()` update it. `round()`, `shell()`, and `displace()` grow `extent` by the distance times the reach.
3. **Hidden faces.** The mesher corrects the grid samples. `union()` does not change.
   - A sample with a value from 0 to `1e-6 * cellSize` counts as inside when both opposite neighbors on one axis are inside.
   - A neighbor that this rule puts inside also counts, to a depth of 3. Four or eight boxes that meet need this step.
4. **No heavier body.** The mesher compares the two results of a body where rule 3 changed a sample. When the new result has over 10 % more triangles, the mesher keeps the present mesh of that body. The hidden face then stays in it.
   - Reason: the fold check of the reduction rejects two bodies by 1 to 9 triangles. The window frames of the Riven `cottage` go from 784 to 54,828 triangles. The trim of `barn` goes from 3,158 to 7,000.
5. **Depth.** `smoothUnion()` and `mirror()` skip a child only when the point is outside its box.

## Acceptance criteria

### AC1: bounds

- `extent` contains every point with a negative value for `scale()`, `transform()`, or `rotate()` after `scale()`, then `round(0.25)`, `shell(0.5)`, or `displace(0.25, () => -1)`. It also holds for the `lipschitz`, `bend()`, and `ellipsoid()` cases.
- The union case gives -1/12 within 1e-9 in both argument orders.
- The mesh of the shape alone, 0.05 cell, no reduction, reaches x = -3.75 and x = 3.75 within 0.01 and has 0 open edges.
- `bounds` has the same values as before for each shape in the test.

### AC2: shared faces

- With a 0.0625 cell and no reduction, two boxes give 4,620 triangles, a 2 x 2 set 7,564, and a 2 x 2 x 2 set 11,532. Each number equals the number of one solid box. The numbers now are 5,400, 10,800, and 21,600.
- `box([0.3,0.1,0.1]).at(0.15,0,0)` and `box([0.4,0.1,0.1]).at(0.5,0,0)` with a 0.01 cell leave 0 vertices deeper than one cell. The number now is 128.
- An inner corner on the grid does not change: `box([1,1,1])` minus `box([1,1,2]).at(0.5,0.5,0)` stays at 2,444 triangles.
- No body gets over 10 % more triangles, and no build prints a new reduction warning.

### AC3: depth

- `smoothUnion()` gives -0.65 for `k` = 0.01 and `k` = 0.1 in both argument orders.
- `mirror()` gives -0.9 for `k` = 0 and `k` = 0.01.
- A test pins the `subtract()` value of 0.6.

### AC4: mesh guard

- The guard of `tests/sdf-union.test.ts` fails for a mesh with positions and an empty index list. It passes for the real mesh.

### AC5: proof for the art

- `scripts/sdf-mesh-diff.mjs --before <sha> --after <sha> --out <file.tsv>` writes the list of moved assets. This card adds the script.
- `before` is the master commit that `sdf-followups` merged last. `after` is the last source commit of the branch. The script reads both through `git archive` into a temporary folder, so uncommitted files have no effect.
- `assets/` and `packs/` must be equal in the two commits. The script stops when they differ.
- The script covers every source of every pack. The packs come from `listKnownPackIds()` in `src/pack.ts`, and the sources come from `listAssets()` in `src/pipeline.ts`.
- **Accepted** is read from the `reviewsFile` of each pack: `docs/character-reviews.json` and `packs/riven-lands/reviews.json`. These files name 382 of 1,027 and 71 of 92 sources. An asset with no entry counts as accepted, because its record, when it has one, is in a track and not in these files.
- The script builds each body as a textured build does (`paintSeams: false`). It compares positions, normals, colors, and indices byte for byte. One different byte puts the asset on the list.
- Each row gives the pack, the asset, the score or `no-entry`, each moved body, the triangles before and after, and the largest change of the body box. A summary gives the number compared, the number equal, and each build error.
- Two controls pass. The same commit on both sides gives 0 rows. A test change to one field gives at least one row.
- The committed list is `measure/runs/sdf_followups_20261224/mesh-diff.tsv`.
- **Look review before the merge.** Each asset on the list gets one textured render from `before` and one from `after`, side by side. A reviewer that did not write the change gives pass or fail, with no hole, no missing part, and no lower quality. The verdicts are in `art-review.tsv` in the same folder. Each asset on the list has a row.
- A failed asset blocks the merge. The default is to revert the task that moved it. Each source task has its own commit for this reason.

### AC6: gates

- The full suite passes. `pnpm typecheck` shows no new error against the 53 errors of TD-35.

## Assets that the change can reach

The prototype meshed all 1,119 sources of both packs. The full list is in [predicted-moves.tsv](./predicted-moves.tsv). It is a forecast: it compares positions and indices, and not colors or normals. The list of AC5 is the proof.

| Change | Assets tested | Assets that moved |
| --- | ---: | ---: |
| Bounds | 515 (all with a reach above 1) | 67 |
| Shared faces | 1,119 | 128 |
| Depth | 279 (a sample of 1 in 4) | 11 |
| All three | | 194 different assets |

- The sample gives about 44 assets for the depth change in the full set, so the final list can have about 230 assets.
- 120 of the 194 assets have an entry in a reviews file.
- Seven bodies with a large change were checked. Their surface before reduction keeps the same box. The reduction picks other triangles, because the hidden triangles are gone.
- The largest box change is 28.7 mm on the posts of `pier`. The present mesh misses that part of a post, and the new mesh has it.
- Look at these first: `pier`, `silo`, `archway`, `barn`, `watermill`, Riven `cottage`, Riven `plaster-wall-door`, Riven `knight`, `banshee`, and `mage`.
- Occlusion textures can change where the mesh does not. For the bounds and the depth change, a test of 10 assets found that at most 3 of 7,514 sample points of one asset change. The largest step is 14 of 255. This list does not show such an asset.

## Out of scope

- The depth of `ellipsoid()` near its center, which is too large. A correction changes the field of most characters. It needs its own card.
- `new Sdf(...)` in an asset, and the bounds that a caller gives to `warp()` or to the mesher. The caller owns those boxes.
- A change to the fold check of the reduction.
- Asset sources, pack releases, and the files in `out/`. The next pack release rebuilds its models.
- Worn states and the reduced output of the avatar pack. They use the same fields, but the list of AC5 does not cover them.

## Risk

The look review of about 230 assets is the main cost. No task has a risk that stops it. If the review of the shared faces is too large for the schedule, ship the other tasks and leave that task open. It moves the most assets, and its faces are inside the solids.
