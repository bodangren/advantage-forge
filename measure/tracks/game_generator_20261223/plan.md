# Implementation plan: Game kit: a generator for new games

Status: planned. Do not start before 22 January 2027. The plan records execution state. Lane: light. One phase.

Track: `game_generator_20261223`.

## Purpose

A generator makes new games faster, and one common test checks all games.

## Review section

Game kit review of 2026-12-23, section 3b, other new parts (`~/Desktop/handoff/game-kit-review-2026-12-23/review.md`).

## Scope

- The work starts after `game_common_tools_20261223` and `game_shell_20261223`.
- The generator makes a new game on the shell and the common tools.
- The common test checks meaning, pause, sound, sizes and result for each game.
- The pattern is the 2D kit generator in the monorepo: `packages/advantage-play-kit/src/scaffolding/scaffold.ts`.

## Phase 1: Build

- [ ] Task: Write the common test and run it for all games.
- [ ] Task: Build the generator.
- [ ] Task: Use the generator for the next new game, then for one more.
