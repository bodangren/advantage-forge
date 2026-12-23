# Implementation plan: Game kit: one game shell for both views

Status: planned. Do not start before 22 January 2027. The plan records execution state. Lane: light. One phase.

Track: `game_shell_20261223`.

## Purpose

One game shell serves the 3D view and the 2D view, so a common function needs one change.

## Review section

Game kit review of 2026-12-23, section 3b, part 4 (`~/Desktop/handoff/game-kit-review-2026-12-23/review.md`).

## Scope

- The shell holds the status bar, the story and sound buttons, the clock, start and stop, the end banner, the 2D set-up and the test hook.
- New games use the shell first. Then two old games move at a time.
- The kit shares enemy contact: touch, push back and short protection.
- The kit shares keyboard input for moves and choices.
- The kit shares particle burst, screen fade and event queue.
- The kit shares endless ground for flight games.

## Phase 1: Build

- [ ] Task: Build the shell and use it in the next new game.
- [ ] Task: Move the old games to the shell, two at a time.
- [ ] Task: Add the shared enemy contact and keyboard input.
- [ ] Task: Add the shared particle burst, screen fade, event queue and endless ground.
