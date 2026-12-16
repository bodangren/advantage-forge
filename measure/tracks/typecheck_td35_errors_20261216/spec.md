# Specification: Typecheck errors of TD-35

This light card has no specification. The TD-35 debt row and the one task in the plan are the whole scope. No review role and no gate run.

## Goal

`pnpm typecheck` exits 2 with 53 pre-existing errors in 15 files under `assets/` and `tests/` (TD-35, `measure/tech-debt.md`:25). The card lists each error, groups the errors by cause, and resolves each one.

## Scope

1. Record the raw typecheck output in the plan.
2. List the 15 files and the 53 errors, and group them by cause.
3. Fix each error, or record it as accepted with a reason.

## Exclusions

- No change outside the 15 files and the card without a recorded reason.
- No push and no history rewrite.

## Acceptance

- The plan lists all 15 files, all 53 errors and their cause groups.
- Each error is fixed or recorded as accepted with a reason.
- `pnpm typecheck` exits 0, or its remaining diagnostics match the accepted list.
