# Implementation plan: Game kit: common tools for words, sentences and results

Status: planned. Do not start before 22 January 2027. The plan records execution state. Lane: light. One phase.

Track: `game_common_tools_20261223`.

## Purpose

One tested set of tools for words, sentences and results makes each game smaller and new games faster to build.

## Review section

Game kit review of 2026-12-23, section 3b, part 3 (`~/Desktop/handoff/game-kit-review-2026-12-23/review.md`).

## Scope

- The tools read the words and the sentences of a story.
- The tools build the evidence and the result, and pick wrong answers for a word.
- One rule decides whether two words are the same, without marks and capitals.
- The tools are pure logic in `src/apk3d/`. The replay tests of each game give the same result before and after.
- The games share one streak and coin bonus, with the streak on the screen.
- The games share one courage and rest rule.

## Phase 1: Build

- [ ] Task: Build the word, sentence and result tools, and move the games to them.
- [ ] Task: Add the shared streak and coin bonus, with the streak on the screen.
- [ ] Task: Add the shared courage and rest rule.
