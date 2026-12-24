# Test strategy: SDF follow-ups

The source tree has no `measure/anti-patterns.md`. The A1–A11 labels below therefore remain unverified; do not claim anti-pattern coverage until the orchestrator supplies the canonical list. The guards below state falsifiable defenses for the known failure modes.

## Phase 1: Follow-ups

Risk: **high**. The complete proof can take many hours. A brute-force ray test against every triangle for every split-piece sample can dominate runtime; enforce the AC5 ten-minute per-asset limit and stop with a `failed` row instead of weakening the test.

Use this exact focused command through the heavy runner:

```sh
HEAVY_PRIORITY=p2 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/vitest/vitest.mjs run tests/sdf-union.test.ts tests/sdf-union-regressions.test.ts tests/sdf-followups.test.ts tests/sdf-mesh-diff.test.ts'
```

The whole phase uses this same focused command for each task. Tests may be written ahead, but run and record each task’s Red separately before its implementation. The full `pnpm test` suite is a closeout gate, not a Red command. If it reproduces known unrelated baseline failures, record the exact failing files and counts against the captured baseline; do not hide, skip, or call them fixed. Any new failure blocks closeout.

| Task | Test files and targeted Red | Green gate and closeout gate |
| --- | --- | --- |
| Empty-index guard and proof tool (AC4/5) | `tests/sdf-union.test.ts`: assert the guard rejects positions with zero indices and accepts the real mesh. `tests/sdf-mesh-diff.test.ts`: assert every control in plan §Controls fails before the tool exists or lacks the required behavior. Run the focused command above. | Focused tests pass; run 1 has the complete inventory and only `equal` rows. Closeout requires committed control results, `run-1.tsv`, and no changes to exported paths. |
| Bounds, reach, and skips (AC1, S1) | `tests/sdf-followups.test.ts`: pin extent, reach, floor, union ordering, random guaranteed-operation cases, old-vertex bytes, and edge error. `tests/sdf-mesh-diff.test.ts`: controls detect moved GLBs and stale/missing proof inputs. Run the focused command above. | Focused tests pass; run 2 has no `failed`, at most 20 visible rows, and a digest-valid passing look review for every `look`. At visible row 21, stop and revert per AC6. |
| Full depth (AC3, S2) | `tests/sdf-followups.test.ts`: pin both blend orders, mirror depths, subtract’s 0.6 value, and random no-skip equivalence including at least one-third interior points. Run the focused command above. | Focused tests pass; run 3 meets run 2’s verdict and review gate. If S1 reverted, use the specified S2-without-bounds contract. |
| Shared faces, new assets only (AC2, AC5–7) | `tests/sdf-followups.test.ts`: pin all 2/4/8-box triangle counts, internal-face count, area, open edges, gaps, absent-option byte identity, and edge-only contact. `tests/sdf-mesh-diff.test.ts`: old-asset fixture rejects opt-in; work-folder and export protections reject unsafe paths. Run the focused command above. | Focused tests pass; run 4 is `equal` for every inventory row. Closing proof has no `failed` and valid passing reviews for each unresolved `look`. Closeout also requires typecheck differential with no new diagnostic, full-suite result, Review A, and final acceptance. |

### Proof-tool controls and behavior evidence

The ray-crossing hidden-face filter can misclassify open surfaces, including flat leaf meshes added with `k.add()`: odd/even crossings do not define a reliable inside for open geometry. The `ctl-empty` control must stay `failed`, and a moved open part must remain visible in the six-view picture check; its changed pixels must produce a valid `look` row, never an accepted hidden movement. Keep the movement result marked as sampled and uncertified between sample points. The picture check is the independent defense for missed or misclassified outer surface.

Use temporary committed trees and small fixtures from the plan. Mock only renderer outputs in unit tests that exercise pixel thresholds; use real production GLBs and real renderer runs for AC5 controls and each complete-inventory task run. Do not treat unit image fixtures as proof of live rendering or geometry behavior. The full-inventory `git archive` runs, digest-bound render cache, geometry movement numbers, and independent look reviews are live-behavior proof. Document assertions and TSV shape checks are artifact tests only.

Architecture guardrails: retain `Sdf.bounds` semantics; restrict changes to assigned SDF/asset/mesher code and proof script; apply node transforms and measure all exported meshes, including `k.add()`; never enable shared-face sealing for old assets; never write proof outputs outside `out/sdf-followups/`; do not run export scripts. Changed-contract risks include omitted custom geometry, stale render-cache keys, field unknown-reach skips, altered production reduction, and accepted-asset visual movement. A failed build, missing inventory row, changed input, invalid mesh, new warning, triangle-limit breach, or invalid review is a hard failure.

Anti-pattern defense coverage is pending the missing canonical A1–A11 source. Known falsification targets for every task: empty or malformed evidence must fail; missing/duplicate inventory rows must fail; uncommitted changes must not affect archived-tree results; unrelated source changes must stop before build; cached pictures with any changed render input must be rejected; and neither a green unit test nor documentation may substitute for the required live proof. Map these defenses to A1–A11 only after reading the canonical file.

Review applicability (standard lane; these marks count in lane `full` only): security review **not applicable** (no security boundary or credential behavior changes); UX/API review **not applicable** (no user-facing interface or public API); adversarial testing **applicable** (empty meshes, malformed proof rows, stale cache, wrong inputs, and threshold boundaries); browser review **not applicable** (no browser interaction contract).

After this strategy file is committed, the orchestrator must capture immutable `phase_base_sha` from the resulting commit, before Red starts. Do not substitute the pre-strategy `base` or any earlier SHA.
