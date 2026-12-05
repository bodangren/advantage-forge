# Spec Review: asset_delivery_20260928

Author model: minimax-cn-coding-plan/MiniMax-M3.1-Flash

## Round 1 (Reviewer: measure-spec-review, kimi-code-plan-cn/kimi-for-coding, 2026-12-05, verdict FAIL)

Baseline SHA: e889158240188981c1fb1cf26432df19a07ef11f. Phase: track setup.
The review ran the standard paraphrase, zoom-out, and zero-decision checks. The result sits in
[spec-review-e8891582.json](../../runs/asset_delivery_20260928/spec-review-e8891582.json).

### Findings

- F1 [Blocker] `plan.md` Phases 1 to 3 name no file, no schema, no command shape, and no test case.
- F2 [Major] `spec.md` and `plan.md` Phase 2 do not reconcile with the delivered pipeline. The 3D
  pack entries, `scripts/apk-release.ts --check`, and `tests/apk3d/sprite-parity.test.ts` already
  detect stale and missing exports.
- F3 [Major] `spec.md` leaves "reviewed" undefined. It names no reviewer, no bar, no evidence path,
  and no required clip list.
- F4 [Major] `spec.md` leaves "scale mismatch" undefined. It names no threshold, no check, and no
  example.
- F5 [Major] `plan.md` Phase 3 names no path, no check, and no approval record for the smoke GLB.
- F6 [Major] `plan.md` Phase 4 names no sample set, no renderer pair, and no evidence.
- F7 [Major] `spec.md` overlaps four later tracks that delivered most of Phases 1 to 3.
- F8 [Nit] `spec.md` names only `scripts/apk2d-pack.ts` in its sources.
- F9 [Nit] `plan.md` Phase 4 names no generator and no doctor command.

### Verdict

status: fail
blocking_findings: F1
nonblocking_findings: F2, F3, F4, F5, F6, F7, F8, F9

## Amendments after round 1

The orchestrator set each default on 2026-12-05. The PM can reverse each default. The decisions
sit in [spec.md](./spec.md) under "Decisions".

- F1: `spec.md` and `plan.md` name the record files, their columns and types, the command
  `scripts/delivery-record.ts` with its flags and exit codes, and the test cases with ids. The Red
  unit gate sits in `plan.md` under "Gates".
- F2: `spec.md` cites `sourceRevision` and `packEntryFresh` of `scripts/apk-pack-models.ts`,
  `modelProvenanceSchema` of `src/apk3d/contracts/model-asset.ts`, and the `--check` flag of
  `scripts/apk-release.ts`. Phase 2 checks only the open gaps: the 2D pack has no provenance field,
  and no manifest records review evidence.
- F3: `spec.md` defines "reviewed sprite output" with four parts: the reviewer, the bar of 7.5 for a
  P0 row and 7.0 otherwise, the evidence path, and the required clip list of each pack.
- F4: `spec.md` defines "scale mismatch" as a difference of 1 pixel per meter or more against the
  shared camera of 64 pixels per meter. The check reads the render metrics and the game cameras. A
  mismatch has a disposition in the delivery record.
- F5: the smoke GLB task is dropped. `out/smoke/smoke.glb` is untracked, gitignored, and
  unreferenced, and its source was never committed. The file stays, so no deletion gate opens. The
  debt row TD-10 stays Open.
- F6: `plan.md` Phase 4 names the 3D model `knight` of the `heroes` pack and the 2D sprite of
  `adventurer` in the `primary-chibi-2d` pack. It names the QC command for both views and the
  evidence path `measure/runs/asset_delivery_20260928/shots/`.
- F7: `spec.md` moves the delivered work into a table with its evidence path. The track owns the 2D
  provenance record, TD-04, TD-10, the review evidence, and the two definitions.
- F8: `spec.md` names the release pipeline, the pack scripts, the handoff script, and the pack
  tests in its sources.
- F9: `plan.md` names `./measure/generate.sh` and `./measure/doctor.sh` in the last task.
