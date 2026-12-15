# Review Thai story content

Status: new. The plan records execution state. Linked documents retain design detail.

## Phase 1: Content contract

- [x] Task: List story packs with missing or generated Thai glosses.
  - Result: `docs/thai-gloss-audit.md`; script `scripts/thai-gloss-audit.mjs`. Found 4 demo packs (15/15 generated glosses each, reviewed false), 9 fixture packs (7 reviewed with 0 missing; `the-new-student` and `the-school-garden` have 3 missing and 5 generated glosses each, reviewed false), and monorepo copies of the same packs. Audit commit: 7625234e.

## Phase 2: Review

- [x] Task: Obtain a qualified Thai review for each pack.
  - Result: Daniel OK, 60 lines final, no corrections, no unresolved terms; Task Uk9tNm93T1lSOGx3YU9uSw, subtask Unl2OVYxejAxZHIyNVZLeQ; record docs/thai-review-record.md; data commit 5217c621
- [x] Task: Record corrections, reviewer evidence, and unresolved terms.
  - Result: Daniel OK, 60 lines final, no corrections, no unresolved terms; Task Uk9tNm93T1lSOGx3YU9uSw, subtask Unl2OVYxejAxZHIyNVZLeQ; record docs/thai-review-record.md; data commit 5217c621

## Phase 3: Integration

- [ ] Task: Update the story import pipeline with reviewed content markers.
  - Result: scoped: needs Red and Green; gap list in docs/thai-pipeline-scope.md.
  - Gaps: G1, G2, G3, G4, G5, G6 (Forge); G7, G8 (monorepo only, out of scope for Forge).
  - Starts after Daniel's Thai fixes come back (PM 2026-12-15 23:35). The first slice is G5: record a review without deleting the provenance; apply Daniel's fixes and set reviewed: true. It needs a managed track (strategy, Red, Green in different families, reviews); G7 and G8 belong to the monorepo.

## Phase 4: Verification

- [ ] Task: Test the reading flow in both renderers and review localized screenshots.
