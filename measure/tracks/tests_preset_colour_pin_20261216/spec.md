# Specification: Preset pin gap for Science P3 wrappers

This light card has no specification. The failing test and the one task in the plan are the whole scope. No review role and no gate run.

## Goal

`tests/preset-colour.test.ts` fails on `tests/fixtures/preset-pin.json`. Commit `9af37d95` added `assets/science-p3-ben.ts` and `assets/science-p3-lily.ts` without their pin entries. The full suite has no other failing test.

## Scope

1. Add the two pin entries, or decide that they stay unpinned. Record the decision in the plan.
2. Make `pnpm test` pass with 0 failed tests.

## Exclusions

- No change to any other pin entry or to a preset colour without a recorded reason.
- No push and no history rewrite.

## Acceptance

- `tests/preset-colour.test.ts` passes.
- `pnpm test` has 0 failed tests.
- The plan records the changed file paths, the decision and the full-suite result.
