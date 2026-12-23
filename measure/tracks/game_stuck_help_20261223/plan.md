# Implementation plan: Game kit: help for a child who is stuck

Status: planned. Do not start before 22 January 2027. The plan records execution state. Lane: light. One phase.

Track: `game_stuck_help_20261223`.

## Purpose

A child who is stuck gets help and can continue.

## Review section

Game kit review of 2026-12-23, section 3b, part 1 (`~/Desktop/handoff/game-kit-review-2026-12-23/review.md`).

## Scope

- The part counts wrong tries and quiet time.
- The help has three steps: play the word, mark the next word, remove one wrong choice.
- An easier or harder level follows the child's right answers.
- The evidence marks each helped answer. Mastery must agree on the form first.
- A short first round has one easy item.
- The pattern for a hint is in `src/games/enchanted-library/core/sim.ts`.

## Phase 1: Build

- [ ] Task: Agree the form of the helped-answer mark with Mastery.
- [ ] Task: Build the help steps and the level, first in labyrinth and dungeon-liberator.
- [ ] Task: Add the short first round with one easy item.
