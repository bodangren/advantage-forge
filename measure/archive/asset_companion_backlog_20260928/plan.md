# Define companion media production

Status: in progress. This plan owns execution status. Source documents retain design details.

## Phase 1: Scope

- [x] Task: Map the companion categories to known game requirements.
  Evidence: `docs/companion-media-plan.md` sections 1 to 7, "Consumers now" in each section, commit 78800ccb.

## Phase 2: Acceptance

- [x] Task: Define review and licensing criteria for each category.
  Evidence: `docs/companion-media-plan.md` sections 1 to 7, "Review checks" and "License checks" in each section, commit 78800ccb.

## Phase 3: Planning

- [x] Task: Draft bounded production tracks without assuming automatic map parsing.
  Evidence: `docs/companion-media-plan.md` sections 1 to 7, "Proposal" in each section, commit 78800ccb. No new track folders were created; the proposals wait for approved separate tracks, with the default order in "Unresolved decisions" item 10.

## Phase 4: Verification

- [x] Task: Review scope against the catalog and record unresolved decisions.
  Evidence: scope checked against `docs/fantasy-world-asset-catalog.md:90`; decisions and defaults in `docs/companion-media-plan.md` "Unresolved decisions", commit 78800ccb.
- [x] Task: Refresh Measure facts and run the doctor.
  Evidence: `./measure/generate.sh` at commit fa5623a2; `./measure/doctor.sh` exit 0 with "Measure doctor found no structural errors" before the archive move and again after it.
