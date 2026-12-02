# Re-pin the Storytime L2 picture list to v7 and repoint the cover brief test

PM decision 2026-12-02: one Forge light card with two items and one review pass.
(a) Re-pin the Storytime L2 picture list from Workbooks v4 to v7 (read-only).
(b) Point `tests/storytime-cover-specs.test.ts` CS6 at the brief's new `_old` folder.

Source of truth: `~/Desktop/Workbooks/content/storytime/l2/print/pictures.json`.
v4: 196 rows, SHA-256 `6d05dfc5...062a58` (Workbooks commit `87ecc6aa`).
v7: 227 rows, SHA-256 `ba3956fc...8ddf` (Workbooks commit `95043edc`).
Both SHAs verified with `sha256sum` before any edit. No picture is made and no money is spent.

## Phase 1

- [x] T1: Diff v4 against v7 row by row and write `diff.md`. Done at `5e7f4671`.
- [x] T2: Re-pin the code and the tests to v7; close TD-40. Done at `17c955ce`: 142 of 142 tests pass in `tests/storytime-book-pictures.test.ts`. Review fix at `624d04f4` (F3 comment, F2 gate).
- [x] T3: Repoint the cover brief test to `_old`; close TD-69. Done at `17c955ce`: CS6 passes against the `_old` folder (10 of 10 in `tests/storytime-cover-specs.test.ts`). Impact section of `diff.md` corrected at `624d04f4` (F1).
- [x] T4: Review A review-a-16edaf52.json FAIL (F1 Blocker diff.md, F2 Major gate exclusion, F3 Nit comment); fixed in 624d04f4; orchestrator checked the fix diff on 2026-12-02. Master and branch tsc both 53 diagnostics, 0 in changed files.
