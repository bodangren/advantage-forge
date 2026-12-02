# Specification: re-pin the Storytime L2 picture list to v7 and repoint the cover brief test

Light card. This page holds the goal and the boundaries. The plan holds the results.

## Goal

Forge reads the Workbooks Storytime L2 picture list v7 (227 rows, SHA-256
`ba3956fc10de8f0c37ccdbd6cd70b1c11d35a1a67608e0aa3d0fe3d410078ddf`,
Workbooks commit `95043edc`) instead of v4 (196 rows, SHA-256
`6d05dfc596c7f1891577a800a9375228136acc332c7c8b975c9df0bf6c062a58`),
and the cover brief test CS6 reads the brief at its new `_old` folder.

## Scope

1. Verify both SHAs with `sha256sum` before any edit; stop and report on mismatch.
2. Diff v4 against v7 row by row in `diff.md`: added, removed, and changed ids,
   and what changes for Forge (rows with no picture, mapped rows, history pins).
3. Update the pins where the code reads the live list
   (`src/storytime/book-pictures.ts`, `scripts/storytime-stage-check.mjs`)
   and the counts in the pinned tests. Keep historical `approved.json` pins and
   archived plans unchanged. Make no picture and spend no money.
4. Remove the TD-40 skips the re-pin fixes; keep a case skipped only when it needs
   pictures that do not exist yet, naming the new row ids in the test and in
   `diff.md`.
5. Repoint CS6 at
   `/home/daniebo/Desktop/handoff/_old/storytime-cover-teacher-front-brief`;
   if the folder is missing, CS6 skips with a message that names TD-69.
   Do not change the run scripts under `measure/runs/` (historical).
6. Close TD-40 and TD-69 with the fix commit shas.

## Exclusions

- No new picture, no paid call, no new snapshot.
- No change to Workbooks, the handoff folder, or `measure/runs/` history.
- No change to a test that removes a check or lowers a bar.
- No merge and no push.

## Acceptance

- `diff.md` records the added, removed, and changed ids and the Forge impact.
- The three pinned test files pass with no TD-40 skip left that the re-pin fixes.
- CS6 passes against the `_old` brief folder.
- TD-40 and TD-69 are Closed with the commit shas.
- `generate.sh` and `doctor.sh --structural-only` exit 0 with no error this card caused.
