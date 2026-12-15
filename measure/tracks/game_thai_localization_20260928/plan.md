# Review Thai story content

Status: new. The plan records execution state. Linked documents retain design detail.

## Phase 1: Content contract

- [x] Task: List story packs with missing or generated Thai glosses.
  - Result: `docs/thai-gloss-audit.md`; script `scripts/thai-gloss-audit.mjs`. Found 4 demo packs (15/15 generated glosses each, reviewed false), 9 fixture packs (7 reviewed with 0 missing; `the-new-student` and `the-school-garden` have 3 missing and 5 generated glosses each, reviewed false), and monorepo copies of the same packs. Audit commit: 7625234e.

## Phase 2: Review

- [b] Task: Obtain a qualified Thai review for each pack. — deferred:thai (Daniel's Thai-text gate; Task: Thai review of the packs listed in docs/thai-gloss-audit.md: the 4 demo packs with generated glosses and the 2 fixture packs the-new-student and the-school-garden with 3 missing glosses each)
- [b] Task: Record corrections, reviewer evidence, and unresolved terms. — deferred:thai (Daniel's Thai-text gate; Task: Thai review of the packs listed in docs/thai-gloss-audit.md: the 4 demo packs with generated glosses and the 2 fixture packs the-new-student and the-school-garden with 3 missing glosses each)

## Phase 3: Integration

- [~] Task: Update the story import pipeline with reviewed content markers.
  - Result: scoped: needs Red and Green; gap list in docs/thai-pipeline-scope.md.
  - Gaps: G1, G2, G3, G4, G5, G6 (Forge); G7, G8 (monorepo only, out of scope for Forge).

## Phase 4: Verification

- [ ] Task: Test the reading flow in both renderers and review localized screenshots.
