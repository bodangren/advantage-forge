# Specification: test drift on master

Light card. This page holds the goal and the boundaries. The plan holds the results.

## Goal

`pnpm test` on `master` reports failures that belong to no open card. Recent card reports name
31 to 39 failed tests across 13 files. A gate that always fails hides new failures.

## Scope

1. Run the full suite once before any change. Record each failed file, each failed test, a
   one-line cause, and its owner.
2. Fix a Forge-owned cause in the smallest way. Update a pinned list only for a deliberate,
   accepted change and cite the commit that made it. Restore a missing file only when Forge owns
   it. Do not weaken a test and do not delete a test.
3. Do not edit material owned by Workbooks or another project. Record the request for the owner
   in `baseline.md`. Skip or mark a test only when `measure/tech-debt.md` already has a row for
   it. Otherwise add one row per cause and name that row in the visible skip.
4. Inspect TD-54. Say whether the test hangs on a loop. Fix it if Forge owns it, otherwise keep
   the debt row.
5. Run the full suite once at the end. Record the before count and the after count in the plan
   and cite both logs.

## Exclusions

- `src/games/magic-defense/` stays untouched. Another round owns those paths.
- No change to a test that removes a check or lowers a bar.
- No change to Workbooks or Muse material.
- No push and no new public claim.

## Acceptance

- `baseline.md` lists every failed file and test from the first run with an owner.
- Each Forge-owned fix names its commit and path.
- Each other-owned cause names its owner, its request, and a debt row or an existing skip.
- The final full suite run has a recorded before count and after count with both logs.
- The card closes in `measure/archive/` and `generate.sh` and `doctor.sh` exit 0.
