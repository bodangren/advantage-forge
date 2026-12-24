# Implementation plan: SDF follow-ups

Status: in progress (specification revised 2026-12-25 after the failed spec reviews of `45f7f59e` and `a4cc030f`; the third review is next). Lane: standard. One phase. The plan records execution state.

Track: `sdf_followups_20261224`. The [specification](./spec.md) holds the measured values, the decisions, and the acceptance criteria.

## Work place

- Red and Green work in the worktree `~/Desktop/advantage-forge-sdf`, branch `sdf-followups`, made from master `1c890b85`.
- Before Red, `sdf-followups` must merge master. Record that master commit here. It is the `base` commit of AC5.
- `base`: `7ce2c66b2fce0dda421ca98cd53eced4ff34ecb4` (master, the `base` commit of AC5).
- Before Red, install the dependencies in the worktree with `pnpm install --frozen-lockfile`.
- `typecheck-base.txt` was made again at `7ce2c66b2fce0dda421ca98cd53eced4ff34ecb4` with the AC8 command. It has the same 53 lines in 15 files as the `127b7f8f` list. Twelve lines differ only in the embedded worktree path (`advantage-forge-sdf`).
- After a later merge of master, use the new master commit as `base` and do the closing run again.

## Phase 1: Follow-ups [phase_base_sha: 7ce2c66b2fce0dda421ca98cd53eced4ff34ecb4]

- `RED_TEST_COMMAND`: `HEAVY_PRIORITY=p2 bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'nice -n 19 node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/sdf-proof-selection.test.ts tests/sdf-union.test.ts tests/sdf-union-regressions.test.ts tests/sdf-followups.test.ts tests/sdf-mesh-diff.test.ts'`
- `GREEN_TEST_COMMAND`: the same focused command.

- Paths: src/sdf/core.ts, src/sdf/profile.ts, src/sdf/mesher.ts, src/asset.ts, scripts/sdf-mesh-diff.mjs, tests/sdf-union.test.ts, tests/sdf-followups.test.ts, tests/sdf-mesh-diff.test.ts, tests/sdf-proof-selection.test.ts, tests/fixtures/shared-face-old-assets.txt, AGENTS.md, .claude/skills/forge-assets/SKILL.md

The order is the order of the PM (2026-12-25). Each source task has its own commit, and its run of AC5 exits with 0 before the next task starts. That includes each look review of the run.

- [x] Task: Make the mesh guard fail for an empty index list, and add the proof tool (AC4, AC5). Evidence: `1793bbc5`, `03b32516`, `8a6687a7`.
  - PM rules of 2026-12-25: `03b32516` adds the serial fast comparison. The four task 1 files passed 28 tests. AC8 matched 53 baseline diagnostics.
  - [Run 1](../../runs/sdf_followups_20261224/run-1.tsv) at `8a6687a7`: `git diff` showed no compared changes. All 1,908 input IDs matched. The [selection](../../runs/sdf_followups_20261224/run-1.affected.json) had zero sources, so no build ran.
  - [Fast controls](../../runs/sdf_followups_20261224/controls.tsv): both repeats gave `equal`. Both 4 mm moves gave visible `look` rows (1.055095 and 1.110292 cells). Both 1 mm moves gave `record` (0.336671 and 0.372133 cells).
  - Timing at p2 and nice 19: ten fast builds averaged 5.3538 seconds. The two raider movements took 94.220 and 104.964 seconds.
  - Forecast: task 2 selects 1,119 sources. Task 3 selects 939 plus ten checks. Task 4 selects 1,119. With the prototype move rates, allow about 20 hours including closing, before reviews and lock waits.
  - Part A, the guard: only `tests/sdf-union.test.ts`. Red: a mesh with 3 positions and 0 indices passes the present guard. Green: it fails, and the real fixture passes.
  - Part B, the tool: `scripts/sdf-mesh-diff.mjs` with the controls below. Finish the controls before a source change.
  - Record the empty affected list in `run-1.tsv` after checking all input IDs.
  - Red evidence (2026-12-25): `node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/sdf-proof-selection.test.ts tests/sdf-union.test.ts tests/sdf-union-regressions.test.ts tests/sdf-mesh-diff.test.ts` under the p2 heavy lock. `tests/sdf-union.test.ts` 1 failed (the empty-index guard test: the present guard accepts the mesh), 5 passed. `tests/sdf-mesh-diff.test.ts` 18 failed because `scripts/sdf-mesh-diff.mjs` does not exist; 1 passed (the paint-seam fixture values 594/560). `tests/sdf-union-regressions.test.ts` 1 passed.
  - Green evidence: `1793bbc5` adds the index check to the guard. `eff62683` adds `scripts/sdf-mesh-diff.mjs`. The three task 1 files passed 26 tests under the p2 lock.
  - The signed-ray tool measured 9.22e-16 cells for the double sheet, 4.15426 for the joined boxes, and 8 for the missing sphere.
  - An exhaustive triangle check gave the same three values. The four-file phase command had 32 passes and 13 failures, all in `tests/sdf-followups.test.ts` for later tasks.
  - The repeat controls for `barrel` and `raider` gave `equal`, zero movement, and zero changed pixels.
  - Earlier production controls at `80b94ee4`: the clone moved `bung` and `shield-boss` along +X after the pose. Both 4 mm moves gave visible `look` rows.
  - The initial 1 mm moves failed the old AC5 rule at `80b94ee4`. `barrel` measured 0.522065 cells with a 2-pixel square. `raider` measured 1.460147 cells with a 3-pixel square. Both gave `look`, not `record`. The diagnosis is in `4a8a959c`.
  - The `raider` movement checks took 132.344 and 173.969 seconds. The clone outputs remain under `out/sdf-followups/control-evidence/` in the SDF worktree.
  - AC8: the 4 GiB command exited 2. The 53 diagnostics match the baseline. The compiler printed 21 continuation lines.
  - `bash measure/doctor.sh` reported the missing `out/storytime-review/muse-cast/teacher-kim-sheet.png`. The archive already links to it at `7ce2c66b`, line 640 of `measure/archive/chibi_sprouts_redesign_20261123/spec.md`.
  - The inventory has 1,027 Chibi Quest sources and 92 Riven Lands sources.
  - `2a38462f` sets the whole body as the target. `013b2a8d` implements the rule and changes the movement cache key. The task 1 tests passed 26/26. AC8 found no new diagnostic.
  - The earlier production controls at `c08a8ada` match all six expected verdicts. Both repeats gave `equal`. Both 4 mm moves gave visible `look` rows (1.095067 and 1.110292 cells).
  - Both 1 mm moves gave `record` (0.369604 and 0.372133 cells). The longest movement check took 165.846 seconds.
- [~] Task: Make the declared box hold the solid, and skip a child only below a proven lower bound (AC1, D1 to D5, state S1).
  - Finding F1 of Review A. Add `Sdf.extent`, the reach, `floor`, the added grid blocks, and the edge error. Keep `Sdf.bounds`.
  - Then run 2, `run-2.tsv`, and the look review of each `look` row. At 21 visible rows, stop and follow AC6.
  - Red evidence (2026-12-25): `node node_modules/vitest/vitest.mjs run tests/sdf-followups.test.ts -t 'AC1:'` under the p2 heavy lock. 7 failed, 12 skipped. `Sdf.extent` is missing (5 tests); the union value is 0, not -1/12; the scaled mesh reaches x = -3.345, not -3.75; the warped union gives 0.4, not -0.01.
- [~] Task: Report the full depth in `smoothUnion()` and `mirror()` (AC3, D5, state S2).
  - Change only the skip condition of these two operators, from the row S1 to the row S2 of D5. `subtract()` gets a test only.
  - If AC6 stopped the bounds task, use the row "S2 without bounds" of D5. AC3 holds, and AC1 moves to the planned card.
  - Then run 3, `run-3.tsv`, and the look review of each `look` row. At 21 visible rows, stop and follow AC6.
  - Red evidence (2026-12-25): `node node_modules/vitest/vitest.mjs run tests/sdf-followups.test.ts -t 'AC3:'` under the p2 heavy lock. 3 failed, 1 passed, 15 skipped. `smoothUnion()` gives -0.45, not -0.65; `mirror()` gives -0.2, not -0.9; the random no-skip test stops at the missing `Sdf.extent`. The `subtract()` value of 0.6 passes today.
- [~] Task: Leave no shared face between touching shapes, for new assets only, then prove the art (AC2, AC5 to AC7, D6, D7).
  - Finding F2 of Review A. Correct the grid samples in the mesher behind `sealSharedFaces`. Do not change `union()`.
  - Then run 4, `run-4.tsv`: each old asset is `equal`. One other verdict stops the task.
  - Then the closing run. Review only the `look` rows that have no valid review from run 2 or run 3.
  - Red evidence (2026-12-25): `node node_modules/vitest/vitest.mjs run tests/sdf-followups.test.ts -t 'AC2:|D7:'` under the p2 heavy lock. 3 failed, 5 passed, 11 skipped. The sealed 2-box mesh has 5,400 triangles, not 4,620; `meshOptions()` does not pass `sealSharedFaces`; `AGENTS.md` has no `sealSharedFaces`. The gap bytes, absent-option bytes, edge-only value, old-asset inventory, and old-asset copy guard pass today.

Write the tests of all four tasks first, and record each failure.

### Controls of the proof tool

The test makes a temporary git repository with the present `src/` and four small assets. Each has `detail: 0.05` and one body at (0, 0.5, 0). These controls build the real GLB and run without a renderer (`--no-pictures`). They read the column `glb`, which is `equal`, `moved`, or `failed`. Movement at or above 0.5 cells fails without pictures.

| Fixture | Body | Purpose |
| --- | --- | --- |
| `ctl-box` | `box([1,1,1])` | not changed by the control commit |
| `ctl-ball` | `sphere(0.5)`, fast build | moved |
| `ctl-paint` | `sphere(0.5)`, `texture: false`, red paint in `box([0.5,0.5,0.5]).at(0.3,0.3,0.3)` | moved, and checks paint seams |
| `ctl-empty` | the common part of `box([0.2,0.2,0.2])` and the same box at x = 1 | failed |

| Control | Exact result in the column `glb` |
| --- | --- |
| Same commit on both sides, first three assets | 3 `equal`, 0 `moved`, 0 `failed`, exit 0 |
| A second commit uses `0.9 * r` in the value of `sphere()`, first three assets | `ctl-box` `equal` with 30 triangles. `ctl-ball` `moved`, 594 to 560. `ctl-paint` `moved`, 626 to 572. 0 `failed`. Exit 1, because two pictures are missing |
| Same commit on both sides, all four assets | 3 `equal`, `ctl-empty` `failed`, exit 1 |
| One result file is removed before the summary | that asset is `failed`, exit 1 |
| The second commit also changes `ctl-box` | the tool stops before the first build, exit 1 |
| An uncommitted change of `src/` | the result of the first control |
| `--check` with a commit that changes `src/`, and one that changes only `forge` | exit 1 for both. With the `after` commit: exit 0 |
| A second commit that changes only `forge` or `src/texture/` | the tool stops before the first build, exit 1 |

- `ctl-paint` with the wrong option (`paintSeams` off) gives 594 to 560. The comparison with `stats.json` then fails.
- A row with an equal mesh and one different texture byte is not `equal`. The test changes one byte of the image in a kept GLB.
- A look review with an equal GLB pair and another picture digest is not valid.
- A run with a `look` row and no valid review exits with 1. The same run with a `pass` exits with 0.
- Triangle limit: a body with 100 before and 110 after passes, and 111 blocks.
- Picture limit, on drawn images: a line of 1 x 200 changed pixels and a square of 4 x 4 are not visible. A square of 5 x 5 with a difference of 17 is visible. The same square with a difference of 16 is not.
- Limit of 20: 20 visible rows continue, and row 21 stops the run.
- The three mesh controls of AC5 without a renderer, under the signed-crossing rule of AC5, and the work folder control of AC7. A bounding-volume tree may speed the rays; the result must equal a test of all triangles.

The four rendered controls of AC5 use a temporary clone in which one commit moves `bung` or `shield-boss`. The option `--control` permits this change of an asset. A run with `--control` writes only `controls.tsv`.

## PM rules of 2026-12-25

Use one slot at p2 with `nice -n 19`. Save the changed functions, transitive matches and ten fixed-seed outside checks beside each run. Check all remaining sources if fewer than ten remain. Widen to all sources on a mismatch. Run 1 has no changed input and needs no build.

## Batch method for the proof

1. Build: `./forge build --fast`, one at a time, 10 minutes for each asset. Each result is one file with the git ids of the inputs and the asset in its name. A second start skips each file that exists.
2. Reuse each base build from its first use. Compare fast GLBs against the preceding task result. Measure movement for different bytes and report vertex color changes.
3. Pictures: only at 0.5 cells or more, in an order from a fixed seed. Each render cache key includes the GLB digest, `--focus`, the git object IDs of `forge` and `render.html`, the IDs of all other declared render inputs, Node and Chromium versions, and the exact render arguments. A cache file is reused only when every key value matches.
4. Look review: sheets of 2 pairs, and at most 40 pairs in one reviewer session. The reviewer adds the rows to `look-review.tsv` after each sheet. The next session starts at the first `look` row without a review.
5. Complete: the script exits with 0. The table of AC5 tells what each run needs.

After a revert, a repair, or a new merge of master:

1. For a stopped and reverted task, rerun that task from the last successful preceding task commit to the revert commit. The rerun must exit 0; its TSV must show `equal` for every selected row. That pair and exit result prove the next task can start. Then rerun each later task.
2. Do the closing run again.
3. A review stays valid when both the GLB digests and the picture digests are equal. Review only the other `look` rows.

## Gates

- Run each command through `HEAVY_PRIORITY=p2 bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'nice -n 19 <command>'`.
- Focused tests: `pnpm exec vitest run --maxWorkers=1 tests/sdf-proof-selection.test.ts tests/sdf-union.test.ts tests/sdf-union-regressions.test.ts tests/sdf-followups.test.ts tests/sdf-mesh-diff.test.ts`.
- Run of a task: `node --import tsx scripts/sdf-mesh-diff.mjs --base 7ce2c66b --task <n> --before <sha> --after <sha> --work ~/Desktop/advantage-forge/out/sdf-followups --out measure/runs/sdf_followups_20261224/run-<n>.tsv`. Add `--all-equal` for run 1 and run 4. The default limit is 20 visible rows.
- Closing run: omit `--task` and use `--before <base>`, `--out .../closing.tsv`, and `--closing`, which uses no limit.
- Merge commit: `node --import tsx scripts/sdf-mesh-diff.mjs --check <merge sha> --out measure/runs/sdf_followups_20261224/closing.tsv`.
- Typecheck: run `NODE_OPTIONS=--max-old-space-size=4096 node node_modules/typescript/bin/tsc --pretty false --project tsconfig.json`, saving combined output and its exit code. The 4 GiB heap is required; 2 GiB exits 134. Normalize only lines matching `^(.+)\([0-9]+,[0-9]+\): error (TS[0-9]+): (.+)$` to `file<TAB>code<TAB>message`, then sort with `LC_ALL=C sort`.
- Typecheck gate: reject any compiler exit other than 0 or 2, any nonempty output line that does not match the diagnostic form, and any fileless diagnostic. A line that starts with whitespace and follows a diagnostic belongs to it and is ignored by the gate. Compare the sorted candidate list with `typecheck-base.txt`; pass only when `comm -13 typecheck-base.txt typecheck-after.txt` prints nothing.
- Then the full suite, one Review A, and one final acceptance.

## Evidence of the specification

- Author: `claude-agent/opus#high`, run 17066. Revisions for the findings of run 17128 and run 17213.
- Forecast: a random sample of 520 of 1,119 sources with the revised prototype, 0 errors. Result: [predicted-moves.tsv](./predicted-moves.tsv). The full run stopped when the PM gave the new rules, because the runs of AC5 measure the same.
- Measured for the limits: 12 asset pairs, 10 moves on purpose, 2 repeated renders, and 24 production builds. Also 20 pairs for the shared face.
- `measure/anti-patterns.md` does not exist in this repository, so the author did not read it.
