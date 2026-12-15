# Review Thai story content

Status: new. The plan records execution state. Linked documents retain design detail.

## Phase 1: Content contract

- [x] Task: List story packs with missing or generated Thai glosses.
  - Result: `docs/thai-gloss-audit.md`; script `scripts/thai-gloss-audit.mjs`. Found 4 demo packs (15/15 generated glosses each, reviewed false), 9 fixture packs (7 reviewed with 0 missing; `the-new-student` and `the-school-garden` have 3 missing and 5 generated glosses each, reviewed false), and monorepo copies of the same packs. Audit commit: PENDING_SHA.

## Phase 2: Review

- [ ] Task: Obtain a qualified Thai review for each pack.
- [ ] Task: Record corrections, reviewer evidence, and unresolved terms.

## Phase 3: Integration

- [ ] Task: Update the story import pipeline with reviewed content markers.

## Phase 4: Verification

- [ ] Task: Test the reading flow in both renderers and review localized screenshots.
