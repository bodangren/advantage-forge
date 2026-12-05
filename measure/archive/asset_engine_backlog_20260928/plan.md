# Plan deferred Forge capabilities

Status: in progress. This plan owns execution status. Source documents retain design details.

## Phase 1: Contract

- [x] Task: Reconcile deferred capability claims against source code and current game needs.
  Evidence: `docs/forge-capability-plan.md` sections 1 to 6, "Code today" and "Stale claims" in each section, commit af6275c0.

## Phase 2: Checks

- [x] Task: Define measurable acceptance for each proposed capability.
  Evidence: `docs/forge-capability-plan.md` sections 2 and 6, "Acceptance" in each section, plus the reopen acceptance in sections 1 and 4, commit af6275c0.

## Phase 3: Planning

- [x] Task: Prioritize proposals without changing current export contracts.
  Evidence: `docs/forge-capability-plan.md` "Priority order" and "Unresolved decisions" item 9, commit af6275c0. No new track folders were created; the proposals wait for approved separate tracks.

## Phase 4: Verification

- [x] Task: Record decisions and refresh Measure facts.
  Evidence: decisions and defaults in `docs/forge-capability-plan.md` "Unresolved decisions", commit af6275c0; `./measure/generate.sh` at commit bb5d6f38.
- [x] Task: Run the Measure doctor.
  Evidence: `./measure/doctor.sh` exit 0 with "Measure doctor found no structural errors" before the archive move and again after it.
