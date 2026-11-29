# Explicit state machines: audit the highest-risk flows and fix the top three

Status: shelved, not done. Phase 1 audit done 2026-11-29. Phase 2 fixes the top 3 next.

Gates: light; one review pass; every role model from ra-quota pick.

Order: Primary Advantage code stays last (Daniel's rule for platform changes).

## Phase 1: Audit (report only; one role; model from ra-quota pick review-a)

- [x] Task: Find the implicit state machines in Forge product code, ranked by risk (money and payments, enrollment and class status, lesson/game flow, jobs and sync, multi-step forms, loading/error/success); for each: files, flags or status strings, the impossible combinations allowed today, and the explicit form (discriminated union plus one transition function or table, exhaustive switch with never, or XState only for large machines); report in measure/reports/state-machines-<date>.md
  - Evidence: `measure/reports/state-machines-2026-11-29.md`, commit `d084d8251c62b675b6594c288596e6822fb949e9`. The source audit ranks 19 machines. No product code changed.
- [x] Task: Report the top 3 to the PM
  - Evidence: `measure/reports/state-machines-2026-11-29.md` (Phase 2 first failing tests), commit `d084d8251c62b675b6594c288596e6822fb949e9`. The three recommendations go to the assigning agent in the final report.
  - Order: Storytime paid calls, standalone host route and mount, Dragon Flight pause and input.

## Phase 2: Fix the top 3 (Red/Green)

- [ ] Task: Storytime paid calls. First test two delayed calls against one remaining reservation. Then make reservation and settlement explicit.
- [ ] Task: Standalone host route and mount. First test a delayed mount that resolves after navigation to select. Then make the route and run lifecycle explicit.
- [ ] Task: Dragon Flight pause and input. First test a keyboard answer during look-back. Then make the input lifecycle explicit.

Each fix uses one transition function and preserves valid behavior. Keep the Magic Defense view paths outside these three tasks.
