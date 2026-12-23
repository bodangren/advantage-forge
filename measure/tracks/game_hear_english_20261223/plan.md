# Implementation plan: Game kit: the child hears the English after a right answer

Status: planned. Do not start before 22 January 2027. The plan records execution state. Lane: light. One phase.

Track: `game_hear_english_20261223`.

## Purpose

The child hears the English word or sentence after a right answer.

## Review section

Game kit review of 2026-12-23, section 2.5 (`~/Desktop/handoff/game-kit-review-2026-12-23/review.md`).

## Scope

- The kit speaks with `speak()` in `src/apk3d/audio/speech.ts`.
- The sentence panel starts the speech when the found count rises. Each game without the panel makes one call.
- At the end of a sentence, the child hears the whole sentence.
- Speech comes only after the right answer. Speech before the answer changes the exercise and the evidence.
- The kit stays silent when the sound is off.
- The phone voice gives the speech. Recorded story audio is a later step.

## Phase 1: Build

- [ ] Task: Add the speech calls to the kit panel and to the games without the panel.
- [ ] Task: Test one call for each right word, no call for a wrong word, and no call with the sound off.
- [ ] Task: Listen on two real phones.
