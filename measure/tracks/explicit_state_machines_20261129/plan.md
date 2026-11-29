# Explicit state machines: audit the highest-risk flows and fix the top three

Status: Phase 1 audit in progress.

Gates: light; one review pass; every role model from ra-quota pick.

Order: Primary Advantage code stays last (Daniel's rule for platform changes).

## Phase 1: Audit (report only; one role; model from ra-quota pick review-a)

- [~] Task: Find the implicit state machines in Forge product code, ranked by risk (money and payments, enrollment and class status, lesson/game flow, jobs and sync, multi-step forms, loading/error/success); for each: files, flags or status strings, the impossible combinations allowed today, and the explicit form (discriminated union plus one transition function or table, exhaustive switch with never, or XState only for large machines); report in measure/reports/state-machines-<date>.md
  - Owner: review-a. Report only; no product paths assigned.
- [ ] Task: Report the top 3 to the PM

## Phase 2: Fix the top 3 (Red/Green)

- [ ] Task: One task per machine after Phase 1: a failing test that shows an illegal combination or transition first, then the explicit machine; one transition function per machine; no behaviour change other than the illegal states becoming impossible
