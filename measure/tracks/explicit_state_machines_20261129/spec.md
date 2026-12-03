# Explicit state machines: audit the highest-risk flows and fix the top three

## Goal

Find the implicit state machines in Forge product code. Rank them by risk. Replace the top three with explicit state machines and one transition function per machine.

## Source

Daniel, Google Task `dUprWVhyOUhSVk1XTFRjXw`:

> "Implicit state machines are the hidden, ad-hoc state logic scattered through your code instead of being written down as an actual state machine ... When they're implicit, the same logic is smeared across boolean flags (isLoading + isError + hasData), nested ifs, and status string checks in different files ... invalid combinations (both loading and errored, submitted and idle, refunded and still shipping, etc.) can slip through"

## Scope

Phase 1 is a report-only audit. One review role audits money and payments, enrollment and class status, lesson and game flow, jobs and sync, multi-step forms, and loading, error, and success states.

Phase 2 fixes the top three machines. Each machine starts with a failing test for an illegal state or transition. The fix preserves current behavior and makes only the illegal states impossible.

Primary Advantage code stays last.

## Acceptance

- The audit ranks each machine by risk.
- The audit names files, flags, status strings, and illegal combinations.
- The audit proposes an explicit form for each machine.
- The PM receives the top three.
- Each fix has one transition function.
- Each fix has a failing test before its implementation.
- Each transition function handles every state with an exhaustive switch and `never`.
- Existing valid behavior stays unchanged.

## Out of scope

- A broad refactor of state handling that the audit does not rank in the top three.
- XState for a small machine.
- Primary Advantage changes before Forge product code.
