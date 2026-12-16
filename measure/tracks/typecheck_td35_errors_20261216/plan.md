# Implementation plan: Typecheck errors of TD-35

Status: open (opened 2026-12-16). The plan records execution state. Lane: light. One phase.

Track: `typecheck_td35_errors_20261216`.

Source: `pnpm typecheck` exits 2 with 53 pre-existing errors in 15 files under `assets/` and `tests/` (TD-35, `measure/tech-debt.md`:25). The errors are grouped in the debt row by five baselines of 2026-11-21: P3 vehicles, P2 items, Storytime unit 1 pictures, Castle defense rebuild, and Equipment parts.

The card is a light card. It runs no spec review, no review role, no gate and no final acceptance role. Each task below is one result and one evidence line.

## Rules

- Commit by explicit path. Other sessions share the checkout and the git index. Never push.
- Record the raw `pnpm typecheck` output in this card before any edit and after the last edit.
- A task is `[x]` only with its result on the line or under it: the 15 file names, the 53 errors, the cause groups, and the final typecheck exit code or an accepted-debt record.

## Phase 1: List and resolve the TD-35 errors

- [ ] Task: List the 15 files and the 53 errors in this card, group them by cause, and fix them, or record each as accepted.
  - Input: the raw output of `pnpm typecheck` and row TD-35 of `measure/tech-debt.md`.
  - Cause groups to check: `Sdf | undefined` and `Rgb | undefined` passed where a defined value is required; indexed values that may be undefined; TS2554 at two lines of the Castle defense adversarial test; TS2379 under `exactOptionalPropertyTypes` in `tests/part.test.ts`.
  - Done-when: every one of the 15 files and 53 errors is listed here with its cause group. Each error is fixed, or recorded as accepted with a reason. `pnpm typecheck` exits 0 when no error is accepted, otherwise the accepted list matches the remaining diagnostics.
  - Record: the 15 file names, the 53 errors, the cause groups, the changed file paths, the accepted-error list, and the final typecheck exit code.
