# Harden production coordination

Status: new. This plan owns execution status. Source documents retain design details.

## Phase 1: Contract

- [ ] Task: Document trial directories, ownership rules, concurrency limits, and retry states.

## Phase 2: Checks

- [ ] Task: Define checks for path escape, duplicate source names, and invalid output.

## Phase 3: Implementation

- [ ] Task: Apply bounded scheduler and import safeguards where current scripts lack them.

## Phase 4: Verification

- [ ] Task: Exercise a failed trial and a successful import without unrelated changes.
- [ ] Task: Record results and run the Measure generator and doctor.

## Shelved 2026-12-06

Decision D-shelve (orchestrator, 2026-12-06): this track is shelved, not done. The spec review is `measure/runs/asset_production_controls_20260928/spec-review-71dc9ff6.json`. The review found criteria 2 and 4 delivered by later work. The review found criteria 1 and 3 partly delivered. TD-06 holds the four open gaps.
- [ ] Task: Reopen only if the OpenCode batch pipeline restarts.
