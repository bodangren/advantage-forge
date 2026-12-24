# Implementation plan: Riven Lands base character follow-ups

Status: planned. The plan records execution state. Lane: light. One phase.

Track: `riven_base_followup_20261222`.

Source: the follow-up list of the archived base track ([plan](../../archive/riven_base_character_20261009/plan.md), Phase 4 Task 3 and Phase 5 Task 1). The letters (a) to (k) are the letters of that list. The archived plan holds the verbatim reviewer issues.

The card is a light card. It runs no spec review, no review role, no gate, and no final acceptance role. Each task below is one result and one evidence line.

## Rows that other cards own

A game set card or the card named on the line works these rows. This card does not work them.

- (a) Avatar-base, last G5 rating 6.5, below the bar of 7.5. Owner: the art round task of `riven_game_characters_20261224` ([plan](../riven_game_characters_20261224/plan.md), Phase 2).
- (b) Goblin-warrior, last G5 rating 5.0, below the bar of 7.5. Owner: the same art round task. The task also checks the skin colour against the reference.
- (g) An independent judge for avatar-base and goblin-warrior is owed. The judge is not from the claude family and not from a builder family. Owner: the same art round task.
- (k) The test gate excludes `tests/preset-colour.test.ts`. Remove the exclusion when the pin passes. Owner: [`tests_preset_colour_pin_20261216`](../tests_preset_colour_pin_20261216/plan.md).

## Record only

- (f) The G5 rounds 2 and 3 did not keep the reviewer independent from the builder. Gate G5 did not pass: 1 row at the bar, 2 rows below the bar. The archived plan holds the record. Row (g) is the open action.

## Phase 1: Follow-ups

- [x] Task: Record the decision on gate G1 (the design pick).
  - Result: PM decision (2026-12-23): design C, try 1 (`reference-designs/riven-base-mockups-20261216/c-sheet-try1.png`). The decision is reversible.
  - The PM shows Daniel the finished figure. Work does not wait for Daniel.
  - Reversal: if Daniel names another design, re-open the design task. Update the G2 cues, the `reference` of the base source, and the G2 and G5 evidence together.
- [x] Task: (e) Record the answer on the five knight exceptions of FR-8 ([spec](../../archive/riven_base_character_20261009/spec.md)).
  - Result: PM decision (2026-12-23): the PM accepts the five knight exceptions. The built knight uses them.
- [ ] Task: (c) Polish the knight. The last G5 rating is 7.5, at the bar.
  - Reviewer issues: wide rounded cheek guards with gold rims, a larger face, an open side view, grey mail, and cape and plume delay.
- [ ] Task: (h) Rate the knight with the new iris in the next knight review round.
  - State: the rating of 7.5 is older than the iris fix `63a6a21f`.
- [ ] Task: (d) Close the Major debt ADV3-F1 in TD-83: `portParity` skips `equip.hold`.
  - Limit: close it before the first shield or weapon port of `riven_game_avatar_pieces_20261224` ([plan](../riven_game_avatar_pieces_20261224/plan.md), Phase 4).
  - The other open items of TD-83 stay in [the debt registry](../../tech-debt.md).
- [ ] Task: (i) Change the tokens `223 points` and `1.5 cm` to `40 points` and `0.8 cm` in side task S1 of the archived [test strategy](../../archive/riven_base_character_20261009/test-strategy.md).
  - Source: the merged `packs/riven-lands/fit.md` says "40 points (up to 0.8 cm)".
- [ ] Task: (j) Correct `RIVEN_GOBLIN.scale` and the body ratio text in `packs/riven-lands/PORTING.md`, then flip rows ADV4-18 and ADV4-19 from `it.fails` to `it`.
  - State: the branch `riven-game-set` rewrites this text. It merged on 2026-12-24 (`46d455e8`). Check the rows now.
