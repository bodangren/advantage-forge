# Specification: SDF follow-ups

Lane: standard. Source: findings F1, F2, and F4 of Review A and the Green evidence of [the union card](../../archive/sdf_union_interior_20261223/plan.md). Revised 2026-12-25 for the findings of the [spec review of `45f7f59e`](../../runs/sdf_followups_20261224/spec-review-45f7f59e.json) and for the four rules of the PM of the same day.

## Goal

Four faults stay in the distance fields and the mesher (`src/sdf/core.ts`, `src/sdf/mesher.ts`). This card corrects them. Accepted art stays as it looks now.

## Rules of the PM (2026-12-25)

1. The order is: the empty index guard with the proof tool, the bounds after a non-uniform scale, the depth reports, the shared face.
2. After each task, two numbers decide for each accepted asset: the movement of the outer surface, and the picture from the same cameras. An asset below both limits passes by that record. Only the others get a look review.
3. A task that visibly moves more than 20 assets stops. It becomes its own planned card and applies to new assets only. The shared face never justifies a new look of accepted art.
4. An asset that a live demo or a game uses keeps its exported files until its next release.

AC5 to AC7 make these rules measurable.

## Measured state

All values come from throwaway scripts and a prototype in a scratch copy. No file in `src/` changed. `h` is the mesh cell size.

| Case | Now | After the prototype |
| --- | --- | --- |
| `box([2,2,2]).scale([3,1,1]).round(0.25)`, value at x = 3.5 | -0.0833, but the declared x maximum is 3.25 | the same value |
| `union()` of that shape and `box([1,1,1]).at(3,0,0)` at (3.5, 0, 0) | 0 | -0.0833 |
| That shape alone, `h` = 0.05, no reduction | x from -3.345 to 3.450, 384 open edges | x from -3.75 to 3.75, 0 open edges |
| `smoothUnion(0.1)` of `box([2,2,2]).scale([10,1,1])` and `box([2,2,2]).at(11.31,0,0)` at (10.3, 0, 0) | 0.0100 (outside) | -0.00627 (inside), equal to the full blend |
| `box([2,2,2])` warped by `[x/10, y, z]`, then `round(0.25)`, `h` = 0.1 | solid at x = 12.4, declared maximum 10.25, cut mesh, no message | the mesher finds 1,152 solid samples on the grid edge |
| Two unit boxes at x = 0 and x = 1, `h` = 0.0625, no reduction | 5,400 triangles, 900 of them internal | 4,620 triangles, 0 internal |
| `smoothUnion(0.01)` of `sphere(1)` and `sphere(1).at(0.9,0,0)` at (0.35, 0, 0) | -0.45 | -0.65 |
| `sphere(1).at(0.45,0,0).mirror('x', 0.01)` at (-0.35, 0, 0) | -0.2 | -0.9 |
| Union mesh guard with an empty index list | passes | not measured: test change only |

`subtract()` is correct today and needs no change of its value. `box([0.2,0.2,0.2]).at(0,0.7,0)` minus `ellipsoid([1,0.1,0.1])` gives the true distance 0.6 at (0.05, 0, 0).

## Design decisions

### D1. Two boxes

`Sdf.bounds` keeps its present values. A new field `Sdf.extent` holds the box that contains the whole solid.

- `bounds` sets the grid origin of the mesher, and assets read it for layout. A new value moves every vertex of a body.
- The mesher reads `extent` only to add cells. Every skip of a child reads `extent`.

### D2. Grid cells below the old minimum

The old grid starts at `o = bounds.min - 2h` and has `n` cells on an axis. Blocks have 8 cells.

- `lo = 8 * max(0, ceil((bounds.min - extent.min) / (8h)))` cells are added below, for each axis.
- Whole blocks of 8 cells are added above until the grid covers `extent.max + 2h`.
- Array index `i` starts at 0. The coordinate of a sample is `o + (i - lo) * h`. A vertex uses the same formula with its fraction.
- An old sample keeps its integer `i - lo`, so its coordinate has the same bytes. The prototype gave equal bytes for each old vertex at `h` = 0.05, 0.065, and 0.07.
- A caller that gives `bounds` to the mesher keeps the present grid.

### D3. Reach and its composition

`reach` is a value for each axis: the largest movement of the level set, in meters, for one meter of field value. It is a triple or **unknown**. The flag `round-metric` tells if the three axes combine as a Euclidean length.

| Shape | `extent` | `reach` |
| --- | --- | --- |
| Exact primitive, `revolve()`, `extrude()` | `bounds` | 1, 1, 1; flag on |
| `ellipsoid(r)` | `bounds` | `r_i / min(r)`; flag on |
| `new Sdf(...)` in an asset | the box of the caller | unknown |
| `at()`, `bone()`, paint | moved or equal | equal |
| `scale()`, `rotate()`, `transform()` with matrix `m` and value factor `s` | box of the 8 moved corners | Equal reach on all axes, flag on, `m` a rotation with a uniform scale: equal. Diagonal `m`: `reach_i * m_ii / s`. Other `m`: for each row, the length (flag on) or the sum (flag off) of `m_ji * reach_i / s`; flag off |
| `round(r)`, `shell(t)`, `displace(a, fn, L)` | grown on each axis by `reach_i` times `max(0, r)`, `t / 2`, or `abs(a)` | equal; `displace()` multiplies it by `max(1, L)` |
| `union()`, `smoothUnion(k)`, `mirror(k)` | box of all children, grown by `reach_i * k / 4` | largest of the children for each axis; flag on only when each child has it; unknown when one child is unknown |
| `subtract()`, `smoothSubtract()` | that of the base | that of the base |
| `intersect()`, `smoothIntersect()` | the common box | When one child has exactly that box, the reach of that child. If not, the largest of both, flag off; unknown when one child is unknown |
| `elongate()` | grown by the lengths | equal |
| `warp()` | the box of the caller | unknown |
| `bend()` | the present formula, on `extent` | unknown |

### D4. The contract when the reach is unknown

An upper Lipschitz value does not limit how far a map stretches the solid. `warp()` therefore gets no new promise from its `lipschitz` argument.

- The caller of `warp()` and `new Sdf(...)` promises only that the box holds every point with a value of 0 or less.
- No operator skips a child with an unknown reach. The result is then the full evaluation, inside and outside the box.
- `round()`, `shell()`, and `displace()` on an unknown reach use 1 for the growth of `extent`, as now. This box can be too small.
- The mesher then protects the result. When a sample on the outer layer of the grid is solid, `meshSdf()` throws an error with the body name. A cut mesh never leaves the build.
- No present asset gets this error in the prototype: 0 of the 520 sources of the sample below.

### D5. The skip rule

`floor(p)` is a lower bound of the field at `p`. With `d_i` as the distance from `p` to `extent` along axis `i`:

- `floor` is 0 when `p` is inside `extent`, when the reach is unknown, or when `extent` is infinite.
- With the flag on, `floor` is the square root of the sum of `(d_i / reach_i)^2`. With the flag off, it is the largest `d_i / reach_i`.
- An operator may skip a child only when `floor > 0` and its present inequality holds. That inequality uses `floor` in the place of the box distance.
- `subtract()` and `smoothSubtract()` keep their present rule for a point inside the cutter box.
- A child with a reach of 1 gets the same `floor` as the present box distance.

The condition `floor > 0` also gives the depth correction of `smoothUnion()` and `mirror()`: a point inside the box of a child always evaluates that child.

Evidence: 5,999 random shapes from 6 primitives and 13 operators, 359,940 points. The field was below `floor` at 0 points. It was below the present box distance at 77,996 points.

### D6. Shared faces

The mesher corrects grid samples. `union()` does not change. The rule is a pure function of the field:

1. `solid(p, n)` is true when the field at `p` is below 0.
2. `solid(p, n)` is false when the value is above `1e-6 * h`, or when `n` is 0.
3. Otherwise `solid(p, n)` is true when, on at least one axis, both points at `0.001 * h` from `p` are `solid(…, n - 1)`.

- The mesher calls `solid(p, 3)` for each grid sample with a value from 0 to `1e-6 * h`. Two boxes need 1 step, four boxes 2, and eight boxes 3.
- Each step reads the field and never a corrected sample. The order of the samples therefore has no effect.
- When the call is true, the mesher stores `-1e-6 * h` for the sample. It does this before the edge interpolation, which reads only stored values.
- The step of `0.001 * h` keeps real gaps open. The first design looked one full cell away and closed gaps of 0.25 and 0.05 of a cell.
- A gap below `0.001 * h` can close. At the finest cell of an asset this is about 4 micrometers.

### D7. The shared face is for new assets only

Rule 3 forbids a new look of accepted art for this correction. The numbers show that it would need some. In a set of 20 measured assets, 7 move by half a cell or more, for example `caravan-wagon` with 1.08 cells. The box of the `pier` posts changes by 28.7 mm, which is 2.9 cells, and its picture changes visibly. The correction is therefore off for present assets from the start.

- `defineAsset()` gets the optional field `sealSharedFaces`. `meshOptions()` passes it to `MeshOptions.sealSharedFaces`, and the mesher runs D6 only when it is true. An absent field means false.
- An **old asset** is a pack and asset name in `tests/fixtures/shared-face-old-assets.txt`. The file holds the complete inventory at the `before` commit of the card. A **new asset** is a source that is not in the file.
- A test fails when an old asset has the field with the value true.
- An old asset can use the field later. Its line then leaves the file in the same commit as its normal new look review.
- `AGENTS.md` and the `forge-assets` skill tell an author to set the field in each new asset.

### D8. No fallback for a heavy body

The first design kept the present mesh of a body that got over 10 % more triangles. That design is removed. D6 no longer changes the two bodies that needed it (Riven `cottage` `window-frames` and `barn` `trim`). The limit is a gate of AC5 and not code in the mesher.

## Acceptance criteria

### AC1: bounds, reach, and skips

- `extent` contains every point with a negative value for `scale()`, `transform()`, or `rotate()` after `scale()`, then `round(0.25)`, `shell(0.5)`, or `displace(0.25, () => -1)`. It also holds for `displace()` with `lipschitz` 3 and for `ellipsoid([1,0.1,0.1]).round(0.05)`.
- The union case gives -1/12 within 1e-9 in both argument orders.
- The separated blend case gives the value of `smin()` on both children within 1e-12 in both argument orders. The value is negative.
- A test with a fixed seed builds at least 2,000 random shapes from the table of D3. No point has a value more than 1e-9 below `floor`.
- The mesh of the scaled shape alone uses `h` = 0.05 and no reduction. It reaches x = -3.75 and x = 3.75 within 0.01 and has 0 open edges. Each vertex with `abs(x)` below 3.2 has the same bytes as a vertex of the present mesh. The test holds a digest of the present vertices.
- `bounds` has the same values as before for each shape in the test.
- A union with the warped and rounded box as a child gives -0.01 at (12.4, 0, 0). The mesh of that box alone throws the edge error of D4. The mesh of `box([2,2,2])` does not.

### AC2: shared faces

All fixtures use unit boxes, `h` = 0.0625, no reduction, and `sealSharedFaces: true`. An internal triangle has its center deeper than `h / 2` in the one solid box of the same total size.

| Fixture | Triangles now | Required | Internal now | Required |
| --- | ---: | ---: | ---: | ---: |
| 2 boxes in a row | 5,400 | 4,620 | 900 | 0 |
| 2 x 2 boxes | 10,800 | 7,564 | 3,600 | 0 |
| 2 x 2 x 2 boxes | 21,600 | 11,532 | 10,800 | 0 |

- Each required number equals the number of the one solid box. The mesh has 0 open edges, and its area is within 0.1 % of the area of the one solid box. A lost outer face cannot pass.
- A gap of 0.25, 0.05, or 0.002 of a cell between two boxes stays open. The mesh has 5,520 triangles and the same bytes as now.
- With the field absent, each fixture has the same bytes as now.
- The test of D7 passes for the present sources. It fails for a copy of an old asset source that sets the field.
- Two boxes that touch only along an edge do not change. `box([1,1,1])` minus `box([1,1,2]).at(0.5,0.5,0)` stays at 2,444 triangles.

### AC3: depth

- `smoothUnion()` gives -0.65 for `k` = 0.01 and `k` = 0.1 in both argument orders.
- `mirror()` gives -0.9 for `k` = 0 and `k` = 0.01.
- A test pins the `subtract()` value of 0.6.

### AC4: mesh guard

- The guard of `tests/sdf-union.test.ts` fails for a mesh with positions and an empty index list. It passes for the real mesh.

### AC5: the record of each accepted asset

`scripts/sdf-mesh-diff.mjs` compares two committed trees. This card adds the script. "Accepted" means every source of every pack. A score in a `reviewsFile` is a column of the list and never decides which source is compared.

**Commits and runs.**

- `base` is the master commit that `sdf-followups` merged last.
- Run 2 compares the parent of the bounds commit with the bounds commit. Run 3 does the same for the depth commit, and run 4 for the shared face commit. Rule 3 uses these runs.
- The closing run compares `base` with the last commit of the branch, so small movements of two tasks cannot add up unseen. The merge uses this run.
- The script reads both trees through `git archive`, so uncommitted files have no effect.
- The compared inputs are `src`, `assets`, `packs/*/assets`, `packs/*/pack.json`, `package.json`, `pnpm-lock.yaml`, `vite.config.ts`, and `render.html`. The list starts with the git object id of each input for both commits.
- The script stops when an input other than `src` differs.
- `--check <commit>` compares the inputs of the merge commit with the `after` ids of the closing run. One difference makes the run invalid, and the merge stops. The check runs before the push.

**Mesh of each source.**

- The inventory is `listKnownPackIds()` of `src/pack.ts` and `listAssets()` of `src/pipeline.ts`, read from both trees.
- The script uses the production path: `collectBodies()`, `makeContext()`, and `runTask({ kind: 'mesh' })`. `paintSeams` is on only when the texture size of the asset is 0, as in `buildAsset()`. This is so for 46 sources.
- It uses the body checks of `buildAsset()`. It also requires finite values, indices in range, and a multiple of 3 indices.

**Number 1: movement of the outer surface.**

- The meshes are the final production meshes, after reduction, because the exports hold these. Bodies pair by name, in the coordinates of the body. A different set of names is `failed`.
- The cell `h` is the `cellSize` of that body from `meshOptions()`: its own `detail`, or the `detail` of the asset. Each body uses its own cell.
- For each point of a triangle, the script reads the field of its own tree at `0.25 * h` before and behind it, along the normal. The point is **outer** unless both values are below 0. A hidden face has solid on both sides, so it does not count.
- The movement of a body is the largest distance from an outer point of one mesh to the nearest point of the other mesh. The script measures both directions and takes the larger value. It reports 8 cells for anything larger.
- The script finds the maximum over the triangles and not only over the vertices. It divides triangles until the error is at most `0.05 * h`, and it adds this error to the value.
- The movement of an asset is the largest value of its bodies, in cells. The limit passes when the value is below 0.5.

**Number 2: the picture.**

- Both trees run `./forge render` with production textures, 512 pixels, and the views front, three-quarter, side, back, back-three-quarter, and top.
- Both use the same `--focus`. Its center is the center of the `before` box. Its radius is 0.59 times the height or the horizontal diagonal of that box, the larger one. A new box therefore cannot move the camera.
- A pixel is **changed** when one color channel differs by more than 16 of 255.
- The picture is **visible** when one view has a full square of 5 x 5 changed pixels. A thin line of changed pixels at an edge does not count.
- An asset with an equal mesh can still change in its baked shade. The script therefore compares the occlusion value at each vertex, rounded to 1 of 255. One different value sends the asset to the picture test. In a sample of 24 such assets, 2 had a difference, and the largest was 9.

**One verdict for each pack and asset.**

| Verdict | Meaning | Passes |
| --- | --- | --- |
| `equal` | Both builds are valid. Positions, normals, colors, indices, and occlusion values have the same bytes | yes |
| `record` | Both builds are valid, the movement is below 0.5 cells, and the picture is not visible | yes |
| `look` | Both builds are valid, and one of the two limits does not hold. The column `visible` tells if the picture is visible | only with a look review |
| `failed` | An error, more than 10 minutes, no result, a missing number, an invalid mesh, or a source that only one tree has | never |

- The number of rows must equal the inventory, with no row twice. A missing row is written as `failed`.
- One `failed` row blocks the task and the merge. Nobody can accept it.
- The run of a task exits with 0 only with a complete inventory, 0 `failed` rows, a visible count within its limit, and the triangle limit met. Only then can the next task start.
- The closing run also needs a valid `pass` for each `look` row. The look review uses the rows of this run.

**Controls of the limits.** The tool runs these before run 2, and `controls.tsv` records them. A changed limit needs new controls.

| Control | Largest square | Movement | Required |
| --- | ---: | ---: | --- |
| `barrel`, `raider`: a second render of the same tree | 0, with 0 changed pixels | 0 | `equal` |
| `barrel`, body `bung` moved by 1 cell (4 mm) | 8 | 1.10 | `look`, visible |
| `raider`, body `shield-boss` moved by 1 cell (4 mm) | 7 | 1.00 | `look`, visible |
| `barrel`, `bung` moved by a quarter of a cell | 2 | 0.37 | `record` |
| `raider`, `shield-boss` moved by a quarter of a cell | 3 | 0.31 | `record` |

The numbers are measured values of the prototype. The movement column has an error of up to 0.1 cell. Two more controls run in the test suite without a renderer:

- Two joined boxes of 0.25 m with `h` = 0.0625, with and without their hidden face, stay below 0.5 cells. The center of that face is 2 cells deep, so the hidden face does not count.
- A sphere of 0.1 m that only one tree has gives 8 cells.

Twelve real assets were moved by the bounds or the depth prototype. Eleven had a largest square of 4 or less, and all passed a look review. `scales` had 5: a small patch of shade that a zoom shows.

**Triangle limit.** The baseline is the final production mesh of the body in the earlier commit, after reduction. A body passes when `10 * after <= 11 * before`, so exactly 10 % passes. A body above the limit, or a reduction warning that the earlier commit does not print, blocks the task. One exception is accepted here: `covered-wagon` `canvas`, 3,014 to at most 3,500 triangles. Its mesh before reduction has 142,952 triangles in both trees, so only the choice of the reduction differs.

**Look review of a `look` row.**

- A reviewer that did not write the change sees one sheet: before, after, and a map of the changed pixels.
- The verdict is `pass` or `fail`, with one reason. A pass has no new hole, no missing part, and no lower quality. A solid patch in the map needs a zoom.
- A verdict is valid only for its pair of digests. The digest covers the meshes and the occlusion values of the asset.
- A `fail` blocks the merge. The default is to revert the task that moved the asset.

**Evidence that stays.** The folder is `measure/runs/sdf_followups_20261224/`.

- `run-2.tsv`, `run-3.tsv`, `run-4.tsv`, `closing.tsv`, `controls.tsv`, and `look-review.tsv` are committed. Each row of a run has the verdict, the score, both digests, the two numbers, and the view with the largest square. It also has the triangles of each body before and after.
- The meshes and the renders are in `out/sdf-followups/` of the main checkout, one file for each digest. They are not in git. They stay until the merge is done.

### AC6: the limit of 20

- The number for rule 3 is the count of rows with `visible` = yes in the run of that task. A look review does not change the count. A row that has only a movement of 0.5 cells or more does not count.
- 20 rows are allowed. At row 21 the task stops, and the remaining renders of that run do not start. The count can only grow, so the result is certain.
- The first line of such a run is `stopped`, and the exit code is 1. It can never count as a complete run.
- A stopped task leaves the branch through a revert of its commit. `measure/tracks.md` gets a planned card with the list of the run. The next task then compares with the commit after the revert.
- The planned card follows D7. It uses a field of `defineAsset()` that is absent in each old asset. Its run gives `equal` for each old asset.
- **The shared face has the limit 0.** Its run must give `equal` for every old asset. One other verdict stops the task. No look review can accept such a row.

### AC7: exported files

- The exports are `demo/public/`, `out/packs/`, `out/apk2d/`, and each `out/<asset>/`. The copies in other repositories come from these folders.
- `git diff --name-only <base> <last commit> -- demo/public assets packs` is empty for the branch.
- The tool builds and renders only below `out/sdf-followups/`. A test gives it a work folder in another part of `out/` and expects exit 1 before the first build.
- This card runs no export script (`demo-models.ts`, `avatar-pack.ts`, `apk-release.ts`, `apk3d-models.ts`, `apk2d-sprites.ts`, `rpg-skin.ts`).
- An export changes only in the next release of its pack, with a new version and the normal review of that release.

### AC8: gates

- The full suite passes. `pnpm typecheck` shows no new error against the 53 errors of TD-35.

## Which tasks can pass the limit of 20

The prototype meshed a random sample of 520 of the 1,119 sources. [predicted-moves.tsv](./predicted-moves.tsv) lists the 205 that the bounds or the depth prototype moved. No more forecast is needed, because the runs of AC5 measure the same numbers.

| Task | Moved meshes in the sample | Estimate for all sources | What the 12 measured assets show |
| --- | ---: | ---: | --- |
| Bounds | 195 | about 420 | 10 assets with only this change: 0 visible, 3 at 0.5 cells or more |
| Depth | 30 | about 65 | 2 assets with this change: 1 visible |
| Shared face | 0 with the field absent | 0 | not applicable |

- The bounds task stops when about 5 % of its assets are visible. A sample of 10 with 0 visible cannot exclude that.
- The depth task stops when about one in three of its assets is visible. The sample is too small to exclude that.
- About a quarter of the moved assets can need a look because of the movement alone.

## Cost of the proof

Measured on this computer with other sessions active.

| Step | Measured | Bounds task | Depth task |
| --- | ---: | ---: | ---: |
| Mesh pass of one commit, 1,119 sources | about 60 minutes of build time | 2 passes | 1 pass, the other is kept |
| Movement | 7 s for each moved asset, 12 assets | about 50 minutes | about 8 minutes |
| Render | 18.5 s average, 49 s maximum, 67 renders, 0 failures | about 950 renders, 4.9 hours | about 130 renders, 0.7 hours |
| Look review | 3.2 s for each pair, 12 pairs, by an agent | about 110 pairs, 6 minutes | about 20 pairs, 1 minute |

- The render count of the bounds task includes about 55 assets with an equal mesh and a different occlusion value. Two build slots halve the time.
- The run of the shared face needs one mesh pass and no render.

## Out of scope

- The depth of `ellipsoid()` near its center, which is too large. A correction changes the field of most characters. It needs its own card.
- A `displace()` function with values outside -1 to 1, as in `mountain-peak`. The box of such a shape stays as it is now.
- A change to the fold check of the reduction.
- Asset sources and pack releases.
- Worn states and the reduced output of the avatar pack. They use the same fields, but the runs of AC5 do not cover them. The next release of that pack reviews them.
