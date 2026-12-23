# Specification: One sentence panel for all sentence games

Track: `sentence_panel_20261223`. Lane: standard.

Source: PM order of 2026-12-23. Game kit review of 2026-12-23, section 2.1 (`~/Desktop/handoff/game-kit-review-2026-12-23/review.md`).

## Purpose

The child reads the Thai meaning, sees the blanks, and builds the English sentence. The 3D view and the 2D view give the same exercise.

## Date and priority

- The panel is ready in Forge by 2027-01-05, so that the monorepo project can port it.
- Priority: directly after the redraws of 26 December and before the next Riven Lands set.

## Scope

- One panel in the shared kit (`src/apk3d/`).
- The Thai meaning is on top. Blanks stand for the words that the child has not found yet.
- The panel is the same in 3D and 2D.
- All 18 sentence games use it: abyssal-well, astral-mage, castle-defense, devourer-slime, dungeon-liberator, griffin-riders-escape, griffin-sky-joust, gryphon-patrol, haunted-library, labyrinth, potion-rush, realm-carver, rune-forge-chamber, shadow-gate-dungeon, sorcerer-ziggurat, spellweavers-run, storm-castle-tower, village-guardian.

## Requirements

1. `src/games/gryphon-patrol/view2d/prompt.ts` is the pattern. It moves into the kit.
2. The games use the kit panel. The track removes the copies of the pattern.
3. potion-rush keeps its full word order by design. It gets only the meaning.
4. The panel hides the meaning line when an item has no meaning.
5. The meaning is the `translation` field of the story data. The track adds no new Thai text.
6. In Sorcerer Ziggurat 2D, the panel does not cover the word cards. This resolves [`sorcerer_thai_line_overlap_20261223`](../../tracks/sorcerer_thai_line_overlap_20261223/).
7. Only when the change is small: the 2D round buttons in `src/apk3d/view2d/hud2d.ts` are 44 px or more.

## Done when

- A loop test over the 18 games finds the meaning and no answer word before the child finds that word. The test covers both views.
- For potion-rush, the test checks the meaning, because the game shows its word order by design.
- The PM gets one phone picture (390 x 844) of each of the 18 games.

## Risk to check

The panel is one line taller, so a short phone has less play area.
