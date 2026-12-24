# Implementation plan: SDF follow-ups

Status: in progress (specification revised 2026-12-25 after the failed spec reviews of `45f7f59e` and `a4cc030f`; the third review is next). Lane: standard. One phase. The plan records execution state.

Track: `sdf_followups_20261224`. The [specification](./spec.md) holds the measured values, the decisions, and the acceptance criteria.

## Work place

- Red and Green work in the worktree `/home/daniebo/Desktop/advantage-forge-sdf`, branch `sdf-followups`, made from master `1c890b85`.
- Before Red, `sdf-followups` must merge master. Record that master commit here. It is the `base` commit of AC5.
- Before Red, install the dependencies in the worktree with `pnpm install --frozen-lockfile`.
- If this commit is not `127b7f8f`, make `typecheck-base.txt` again from it (AC8).
- After a later merge of master, use the new master commit as `base` and do the closing run again.

## Phase 1: Follow-ups

- Paths: src/sdf/core.ts, src/sdf/profile.ts, src/sdf/mesher.ts, src/asset.ts, scripts/sdf-mesh-diff.mjs, tests/sdf-union.test.ts, tests/sdf-followups.test.ts, tests/sdf-mesh-diff.test.ts, tests/fixtures/shared-face-old-assets.txt, AGENTS.md, .claude/skills/forge-assets/SKILL.md

The order is the order of the PM (2026-12-25). Each source task has its own commit, and its run of AC5 exits with 0 before the next task starts. That includes each look review of the run.

- [~] Task: Make the mesh guard fail for an empty index list, and add the proof tool (AC4, AC5). Two parts, two commits.
  - Part A, the guard: only `tests/sdf-union.test.ts`. Red: a mesh with 3 positions and 0 indices passes the present guard. Green: it fails, and the real fixture passes.
  - Part B, the tool: `scripts/sdf-mesh-diff.mjs` with the controls below. Finish the controls before a source change.
  - Then run 1, `run-1.tsv`, over the complete inventory: every row is `equal`.
- [ ] Task: Make the declared box hold the solid, and skip a child only below a proven lower bound (AC1, D1 to D5, state S1).
  - Finding F1 of Review A. Add `Sdf.extent`, the reach, `floor`, the added grid blocks, and the edge error. Keep `Sdf.bounds`.
  - Then run 2, `run-2.tsv`, and the look review of each `look` row. At 21 visible rows, stop and follow AC6.
- [ ] Task: Report the full depth in `smoothUnion()` and `mirror()` (AC3, D5, state S2).
  - Change only the skip condition of these two operators, from the row S1 to the row S2 of D5. `subtract()` gets a test only.
  - If AC6 stopped the bounds task, use the row "S2 without bounds" of D5. AC3 holds, and AC1 moves to the planned card.
  - Then run 3, `run-3.tsv`, and the look review of each `look` row. At 21 visible rows, stop and follow AC6.
- [ ] Task: Leave no shared face between touching shapes, for new assets only, then prove the art (AC2, AC5 to AC7, D6, D7).
  - Finding F2 of Review A. Correct the grid samples in the mesher behind `sealSharedFaces`. Do not change `union()`.
  - Then run 4, `run-4.tsv`: each old asset is `equal`. One other verdict stops the task.
  - Then the closing run. Review only the `look` rows that have no valid review from run 2 or run 3.

Write the tests of all four tasks first, and record each failure.

### Controls of the proof tool

The test makes a temporary git repository with the present `src/` and four small assets. Each has `detail: 0.05` and one body at (0, 0.5, 0). These controls build the real GLB and run without a renderer (`--no-pictures`). They read the column `glb`, which is `equal`, `moved`, or `failed`. The verdict of a `moved` row is then `failed`, because its picture is missing.

| Fixture | Body | Purpose |
| --- | --- | --- |
| `ctl-box` | `box([1,1,1])` | not changed by the control commit |
| `ctl-ball` | `sphere(0.5)`, textured build | moved |
| `ctl-paint` | `sphere(0.5)`, `texture: false`, red paint in `box([0.5,0.5,0.5]).at(0.3,0.3,0.3)` | moved, and proves the production options |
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
- The three mesh controls of AC5 without a renderer, and the work folder control of AC7.

The four rendered controls of AC5 use a temporary clone in which one commit moves `bung` or `shield-boss`. The option `--control` permits this change of an asset. A run with `--control` writes only `controls.tsv`.

## Batch method for the proof

1. Build: two at a time, 10 minutes for each asset. Each result is one file with the git ids of the inputs and the asset in its name. A second start skips each file that exists.
2. Movement: for each asset with different GLB bytes.
3. Pictures: for each asset with different GLB bytes, in an order from a fixed seed. Each render cache key includes the GLB digest, `--focus`, the git object IDs of `forge` and `render.html`, the IDs of all other declared render inputs, Node and Chromium versions, and the exact render arguments. A cache file is reused only when every key value matches.
4. Look review: sheets of 2 pairs, and at most 40 pairs in one reviewer session. The reviewer adds the rows to `look-review.tsv` after each sheet. The next session starts at the first `look` row without a review.
5. Complete: the script exits with 0. The table of AC5 tells what each run needs.

After a revert, a repair, or a new merge of master:

1. For a stopped and reverted task, rerun that task from the last successful preceding task commit to the revert commit. The rerun must exit 0; its TSV must show `equal` for every inventory row. That pair and exit result prove the next task can start. Then rerun each later task.
2. Do the closing run again.
3. A review stays valid when both the GLB digests and the picture digests are equal. Review only the other `look` rows.

## Gates

- Run each command through `HEAVY_PRIORITY=p2 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`.
- Focused tests: `pnpm exec vitest run tests/sdf-union.test.ts tests/sdf-union-regressions.test.ts tests/sdf-followups.test.ts tests/sdf-mesh-diff.test.ts`.
- Run of a task: `node --import tsx scripts/sdf-mesh-diff.mjs --before <sha> --after <sha> --work /home/daniebo/Desktop/advantage-forge/out/sdf-followups --out measure/runs/sdf_followups_20261224/run-<n>.tsv`. Add `--all-equal` for run 1 and run 4. The default limit is 20 visible rows.
- Closing run: the same command with `--before <base>`, `--out .../closing.tsv`, and `--closing`, which uses no limit.
- Merge commit: `node --import tsx scripts/sdf-mesh-diff.mjs --check <merge sha> --out measure/runs/sdf_followups_20261224/closing.tsv`.
- Typecheck: run `node node_modules/typescript/bin/tsc --pretty false --project tsconfig.json`, saving combined output and its exit code. Normalize only lines matching `^(.+)\([0-9]+,[0-9]+\): error (TS[0-9]+): (.+)$` to `file<TAB>code<TAB>message`, then sort with `LC_ALL=C sort`.
- Typecheck gate: reject any compiler exit other than 0 or 2, any nonempty output line that does not match the diagnostic form, and any fileless diagnostic. Compare the sorted candidate list with `typecheck-base.txt`; pass only when `comm -13 typecheck-base.txt typecheck-after.txt` prints nothing.
- Then the full suite, one Review A, and one final acceptance.

## Evidence of the specification

- Author: `claude-agent/opus#high`, run 17066. Revisions for the findings of run 17128 and run 17213.
- Forecast: a random sample of 520 of 1,119 sources with the revised prototype, 0 errors. Result: [predicted-moves.tsv](./predicted-moves.tsv). The full run stopped when the PM gave the new rules, because the runs of AC5 measure the same.
- Measured for the limits: 12 asset pairs, 10 moves on purpose, 2 repeated renders, and 24 production builds. Also 20 pairs for the shared face.
- `measure/anti-patterns.md` does not exist in this repository, so the author did not read it.
