# Implementation plan: SDF follow-ups

Status: in progress (specification written 2026-12-24, before its review). Lane: standard. One phase. The plan records execution state.

Track: `sdf_followups_20261224`. The [specification](./spec.md) holds the measured values, the decisions, and the acceptance criteria.

## Work place

- Red and Green work in the worktree `/home/daniebo/Desktop/advantage-forge-sdf`, branch `sdf-followups`, made from master `1c890b85`.
- Before Red, `sdf-followups` must merge master. Record that master commit here. It is the `before` commit of AC5.
- Before Red, install the dependencies in the worktree with `pnpm install --frozen-lockfile`.
- After a later merge of master, use the new master commit as `before` and write the list again.

## Phase 1: Follow-ups

- Paths: src/sdf/core.ts, src/sdf/mesher.ts, scripts/sdf-mesh-diff.mjs, tests/sdf-union.test.ts, tests/sdf-followups.test.ts, tests/sdf-mesh-diff.test.ts

One phase holds all four tasks, so each moved asset gets one look review. Each source task has its own commit, so one task can be reverted alone.

- [ ] Task: Make the union mesh guard fail for an empty index list, and add `scripts/sdf-mesh-diff.mjs` (AC4, AC5).
  - Write the tests of all four tasks first. Record each failure.
  - Run the two controls of the script before a source change.
- [ ] Task: Make the declared box hold the surface after a field that understates distance and then `round()`, `shell()`, or `displace()` (AC1).
  - Finding F1 of Review A. Add `Sdf.extent` and the reach. Keep `Sdf.bounds` and the grid origin.
- [ ] Task: Report the full depth in `smoothUnion()` and `mirror()` (AC3).
  - Skip a child only when the point is outside its box. `subtract()` is correct and gets a test only.
- [ ] Task: Leave no face on the plane that touching shapes share, then prove the art (AC2, AC5).
  - Finding F2 of Review A. Correct the grid samples in the mesher. Do not change `union()`.
  - Keep the present mesh of a body that would get over 10 % more triangles.
  - Commit `mesh-diff.tsv`. Every asset on the list has a look review verdict before the merge.

## Gates

- Run each command through `HEAVY_PRIORITY=p2 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`.
- Focused tests: `pnpm exec vitest run tests/sdf-union.test.ts tests/sdf-union-regressions.test.ts tests/sdf-followups.test.ts tests/sdf-mesh-diff.test.ts`.
- List: `node --import tsx scripts/sdf-mesh-diff.mjs --before <master sha> --after <branch sha> --out measure/runs/sdf_followups_20261224/mesh-diff.tsv`.
- One mesh pass over all sources took about 62 minutes of build time in the prototype, summed over three parallel processes. The list needs two passes.
- Then the full suite, `pnpm typecheck`, one Review A, and one final acceptance.

## Evidence of the specification

- Author: `claude-agent/opus#high`, run 17066.
- Sweep: 1,119 sources, 8,181 bodies, 0 load errors, sources of `1c890b85`. Result: [predicted-moves.tsv](./predicted-moves.tsv).
- `measure/anti-patterns.md` does not exist in this repository, so the author did not read it.
