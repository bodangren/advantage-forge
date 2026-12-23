# Implementation plan: Game kit: a missed word comes back later

Status: planned. Do not start before 22 January 2027. The plan records execution state. Lane: light. One phase.

Track: `game_missed_word_20261223`.

## Purpose

A missed word comes back later in the run, so the child practices it again.

## Review section

Game kit review of 2026-12-23, section 3b, part 2 (`~/Desktop/handoff/game-kit-review-2026-12-23/review.md`).

## Scope

- A missed word returns one time near the end of the run.
- A limit for each run controls the number of returns.
- The queue is one shared part in `src/apk3d/`. The pattern is in `src/games/dragon-flight/core/sim.ts`.
- The replay tests follow the new order.

## Phase 1: Build

- [ ] Task: Build the shared queue with a limit for each run.
- [ ] Task: Move dragon-flight, dragon-rider and hero-vs-zombie to the shared queue.
- [ ] Task: Add the queue to archers-revenge and magic-defense, then to the other games.
