# Typing Duel: game design

Status: phase 1 design, 2026-12-07 (track `game_typing_duel_20261009`). The spec owns every
constant, command, and event. This document states the design for the phase 1 reviewers and for
the implementers of phases 2 and 3.

Pick: Option B forest (orchestrator 2026-12-07); the PM can reverse before the end of Phase 3.
The forest floor cover of fern, mushroom-cluster, and tall-grass joined the pick on 2026-12-08.

## Contents

- [1. Core loop](#1-core-loop)
- [2. Fallback cue](#2-fallback-cue)
- [3. Keyboard and touch input](#3-keyboard-and-touch-input)
- [4. Cosmetic combo](#4-cosmetic-combo)
- [5. Enemy steps and courage](#5-enemy-steps-and-courage)
- [6. Evidence and worked example](#6-evidence-and-worked-example)
- [7. Phone layout](#7-phone-layout)
- [8. needs { vocabulary: 4 }](#8-needs--vocabulary--4-)
- [9. Look options](#9-look-options)
- [10. Commands and events](#10-commands-and-events)
- [11. Reuse](#11-reuse)
- [12. Evidence of phase 1](#12-evidence-of-phase-1)

## 1. Core loop

The student types the saved words and sentences. Each solved item gives the student's avatar one
hit on one enemy. The game is the 30th manifest in `src/host/registry.ts`.

The round holds every saved word first, in input order. Every saved sentence follows, in input
order. The round holds at most 10 words and 8 sentences. The server caps one saved set at the
same bounds. The server chooses the items in FSRS due order.

One enemy stands against the avatar for the current item. The student types the current item word
by word. A solved item defeats its enemy and shows the next enemy. The run ends in victory after
the last item is solved.

One attempt is one try at one word. In a word item, the attempt is the whole word. In a sentence
item, the attempt is one sentence word, and the sentence stays one item. An entered letter that
differs from the next expected letter ends the attempt. The game then shows the correct word and
clears the typed prefix. The student retypes the same word from its first typable letter.

An error never removes the item from the round. The items do not repeat in a run. A word with no
typable letter leaves the round before the cap. A sentence token with no typable letter is
auto-filled and counts no word attempt. A sentence with no typable token leaves the round before
the cap.

The enemy kinds cycle in this order: skeleton, goblin-warrior, slime, then skeleton again. One
enemy belongs to one item, by the item index in the round. The first item uses skeleton, the
second uses goblin-warrior, and the third uses slime.

The game never runs a timer. It has no game over. A setback is courage or a rest. Speed never
gives XP. One evidence item covers one input item.

## 2. Fallback cue

Every item uses the same fallback cue in stage 1.

- A word cue shows the term and the translation of the saved word.
- A word cue also shows the definition when the saved word holds one.
- A sentence cue shows the text of the saved sentence.
- A sentence cue also shows its translation when the sentence holds one.
- The HUD marks the current sentence word and the typed prefix inside the target.

The stage 1 catalog holds no audio. No item needs audio for its cue. The game-local record sets
the cue kind to fallback for every item. The evidence holds no cue kind and no mode.

This track changes no contract schema. The optional memory field and the memory tiers wait for a
later track, after the monorepo adds the same field. One request note in `docs/apk-port.md`
records that follow-up.

## 3. Keyboard and touch input

A keyboard and a touch screen both play the complete game. All input logic sits in one pure
module, core/input.ts. That module holds no DOM, no three.js, and no Phaser code. The views hold
only the listener wiring.

The keyboard mode reads the window keydown event, as Alchemists Synthesis does. The views use
event.key only and never use event.code. The classifyKey function decides every key.

- A one-character key from a to z or A to Z gives a letter class, and the letter is lowercase.
- The Backspace key gives a backspace class. The check for Backspace runs before the length rules.
- The space key and every other multi-character key give an ignore class.
- Any other one-character key, such as a Thai letter, a digit, or a punctuation key, gives a
  non-Latin class. The view shows the switch hint and dispatches no command.
- A repeat, a composing, a control, a meta, or an alt event gives an ignore class. A key event
  from an editable element gives an ignore class.

The keyboard and the touch screen share one prefix and one tray. These rules keep the tray
usable in both modes.

- A right keyboard letter consumes the first unused tile with that letter, when one exists.
- A right tile tap consumes exactly the tapped tile.
- Backspace removes the last typed letter of the current word attempt. It also frees the first
  used tile in tray order with that letter. Backspace on an empty prefix does nothing and counts
  no attempt. The touch HUD shows no Backspace button.
- A failed attempt resets every tile to unused in the same order. The tray keeps its order and
  takes no new shuffle.
- A physical Backspace key switches touch mode to keyboard mode before it dispatches. The view
  dispatches the mode command first, then the backspace command.
- The view removes the window keydown listener when the view is destroyed.

Free characters in the target are shown and never typed. These are spaces, punctuation,
apostrophes, digits, and capital letters. The expected letters of a token keep only the
lowercase letters a to z. The token Pip gives i and p. The token don't gives d, o, n, and t.
The token brave. gives b, r, a, v, and e. The phrase comes near gives nine letters as one word
item.

The touch mode replaces the system keyboard with letter tiles. One tile exists for each typable
letter occurrence of the current word. Exactly 3 distractor tiles join the tray. The 3
distractor letters are distinct. A distractor letter never belongs to the letter set of the
current word. The seeded RNG shuffles the tray at the start of the word. A repeated letter gets
one tile per occurrence, so the word puppy gives three p tiles.

One edge case stands: a term with 24 or more distinct letters leaves fewer than 3 letters
outside its letter set. The tray then holds fewer distractor tiles instead of a letter from the
word set.

A tap on an unused tile with the next expected letter enters that letter, and the tapped tile is
consumed. A tap on a used tile or an unknown tile id is rejected and counts no attempt. A tap on
a distractor tile ends the attempt. A tap on an unused tile with a letter of the current word at
another position also ends the attempt, because any wrong letter ends the attempt. A right tap
that completes a word or an item gives the same events as a right letter. The tray wraps at 8
tiles per row.

The first mode depends on the pointer of the device. A coarse pointer starts in touch mode, and
any other pointer starts in keyboard mode. The briefing holds one switch for each mode, and the
HUD holds the same two mode buttons during play. The first letter key in touch mode switches to
keyboard mode before it dispatches. A mode switch keeps the typed prefix, the attempts, and every
tile used flag. A non-Latin key never switches the mode and counts no attempt.

The 3D view and the 2D view share the handlers of the driver module view/driver.ts. The module
holds no DOM and no renderer code, so a Node test can reach each handler. The player has the
members start, dispatch, pressKey, destroy, isBusy, and finished. Its options hold sim, story,
seed, presentation, complete, now, and hint.

- The key handler pressKey takes one key event. It classifies the key with classifyKey. It sends
  the mode command first when modeAfterKey changes the mode, and then it sends the letter or the
  Backspace command. A non-Latin key sends no command and shows the switch hint. The next
  accepted key hides the hint.
- The hint seam is the optional hint option of the player. The view passes the show and hide
  methods of the HUD.
- The listener wiring attachKeyboard adds one window keydown listener. It sets the editable-target
  flag from the event target. It returns the function that removes the listener. The view calls
  that function on destroy.
- The practice-input guard requirePracticeInput throws an error for a vocabulary array. It
  returns a valid practice input as it is.

The player never drops a command during an animation. It runs each command on the sim at once and
plays the events in command order. A fast typist keeps every letter. Magic Defense ignores a tap
while it is busy, and Typing Duel does not.

### Input states

The input state has three forms. The sim reads the form from the started flag, the phase flag,
and the current item.

```ts
type TypingInputState =
  | { kind: 'beforeStart' }
  | { kind: 'inWord'; tokenIndex: number; prefix: string; usedTileIds: string[]; attempts: number }
  | { kind: 'afterVictory' };
```

- The beforeStart form holds no word. It is the state before the start command.
- The inWord form holds the open word token. It holds the token index, the typed prefix, the
  used tile ids, and the attempt count.
- The afterVictory form holds no word. It is the state after the victory.

The union adds no new state field. The sim reads it from the current item and the item index.

The sim classifies the input state in this order:

1. The `victory` phase gives the `afterVictory` form.
2. The round not started gives the `beforeStart` form.
3. Every other case gives the `inWord` form.

The sim prepares the first item before the `start` command, so the `beforeStart` form holds the
first item ready. An empty round starts in the `victory` phase with `current: null`, so it is the
`afterVictory` form from the first command. The mode of the run comes from the briefing choice in
`options.mode` before the `start`, because a `setMode` before the start is rejected. A repeated
`start` is rejected and changes no state, as the reference sim does at
`src/games/magic-defense/core/sim.ts:129`.

### Transition table

| Input state | Input | Condition | Next state | Attempts and enemy step | Tiles | Events |
| --- | --- | --- | --- | --- | --- | --- |
| `beforeStart` | `start` | the round holds an item | `inWord` of the first token | no attempt; no step | the tray of the first token is made | `itemShown`, `tileTrayShown` |
| `beforeStart` | `start` | the round holds no item | impossible: an empty round is the `afterVictory` form | ignored, no effect | ignored, no effect | ignored, no effect |
| `beforeStart` | `start` again | the started flag is false | impossible: a repeated start needs the `inWord` form | ignored, no effect | ignored, no effect | ignored, no effect |
| `beforeStart` | `letter` | none | `beforeStart` | no attempt; no step | no tile change | `rejected` |
| `beforeStart` | `tile` | none | `beforeStart` | no attempt; no step | no tile change | `rejected` |
| `beforeStart` | `backspace` | none | `beforeStart` | no attempt; no step | no tile change | `rejected` |
| `beforeStart` | a non-Latin key | none | `beforeStart` | no attempt; no step | no tile change | no event; the view shows the switch hint |
| `beforeStart` | `setMode` | none | `beforeStart` | no attempt; no step | no tile change | `rejected` |
| `beforeStart` | the `tick()` method | none | `beforeStart` | no attempt; no step | no tile change | no event |
| `inWord` | `letter` | the letter is the next expected letter, the word is not complete | `inWord` | no attempt yet; no step | the first unused tile with that letter is consumed, or none exists | `letterEntered` |
| `inWord` | `letter` | the letter is the next expected letter, the word is complete, the item is not | `inWord` of the next token | attempts + 1; the enemy one step back, at most to its start place | the tray of the next token is made | `letterEntered`, `wordCompleted`, `tileTrayShown` |
| `inWord` | `letter` | the letter is the next expected letter, the item is complete | `inWord` of the next item, or `afterVictory` | attempts + 1; the enemy is defeated, no step | the tray of the next item is made | `letterEntered`, `wordCompleted`, `itemSolved`, [`comboFired`], `enemyDefeated`, then `itemShown` + `tileTrayShown` or `victory` |
| `inWord` | `letter` | the letter is not the next expected letter | `inWord`; the item stays open, and after a setback the enemy resets to its start place | attempts + 1; the enemy one step nearer, at distance 0 the courage drops by 1 and the enemy resets, at courage 0 the courage returns to 3 | the prefix is cleared and every tile is unused again in the same order | `attemptFailed`, [`setback`, `enemyReset`, [`rest`]], `tileTrayShown` |
| `inWord` | `tile` | the tile is unused and holds the next expected letter, the word is not complete | `inWord` | no attempt yet; no step | the tapped tile is consumed | `letterEntered` with the tile id |
| `inWord` | `tile` | the tile is unused and holds the next expected letter, the word is complete, the item is not | `inWord` of the next token | attempts + 1; the enemy one step back, at most to its start place | the tray of the next token is made | `letterEntered` with the tile id, `wordCompleted`, `tileTrayShown` |
| `inWord` | `tile` | the tile is unused and holds the next expected letter, the item is complete | `inWord` of the next item, or `afterVictory` | attempts + 1; the enemy is defeated, no step | the tray of the next item is made | `letterEntered` with the tile id, `wordCompleted`, `itemSolved`, [`comboFired`], `enemyDefeated`, then `itemShown` + `tileTrayShown` or `victory` |
| `inWord` | `tile` | the tile is unused and holds a distractor letter | `inWord`; the item stays open, and after a setback the enemy resets to its start place | attempts + 1; the enemy one step nearer, at distance 0 the courage drops by 1 and the enemy resets, at courage 0 the courage returns to 3 | the prefix is cleared and every tile is unused again in the same order | `attemptFailed`, [`setback`, `enemyReset`, [`rest`]], `tileTrayShown` |
| `inWord` | `tile` | the tile is unused and holds a letter of the current word at another position | `inWord`; the item stays open, and after a setback the enemy resets to its start place | attempts + 1; the enemy one step nearer, at distance 0 the courage drops by 1 and the enemy resets, at courage 0 the courage returns to 3 | the prefix is cleared and every tile is unused again in the same order | `attemptFailed`, [`setback`, `enemyReset`, [`rest`]], `tileTrayShown` |
| `inWord` | `tile` | the tile is used, or the tile id is unknown | `inWord` | no attempt; no step | no tile change | `rejected` |
| `inWord` | `backspace` | the prefix holds a letter | `inWord` | no attempt; no step | the prefix is one letter shorter and the first used tile with that letter is freed | `letterRemoved` |
| `inWord` | `backspace` | the prefix is empty | `inWord` | no attempt; no step | no tile change | `rejected` |
| `inWord` | a non-Latin key | none | `inWord` | no attempt; no step | no tile change | no event; the view shows the switch hint |
| `inWord` | `setMode` | the other mode | `inWord` | no attempt; no step | the prefix, the attempts, and every tile used flag stay | `modeChanged` |
| `inWord` | `setMode` | the same mode | `inWord` | no attempt; no step | no tile change | `rejected` |
| `inWord` | `start` again | the round holds an item | `inWord` | no attempt; no step | no tile change | `rejected` |
| `inWord` | the `tick()` method | none | `inWord` | no attempt; no step | no tile change | no event |
| `afterVictory` | `start` again | none | `afterVictory` | no attempt; no step | no tile change | `rejected` |
| `afterVictory` | `letter` | none | `afterVictory` | no attempt; no step | no tile change | `rejected` |
| `afterVictory` | `tile` | none | `afterVictory` | no attempt; no step | no tile change | `rejected` |
| `afterVictory` | `backspace` | none | `afterVictory` | no attempt; no step | no tile change | `rejected` |
| `afterVictory` | a non-Latin key | none | `afterVictory` | no attempt; no step | no tile change | no event; the view shows the switch hint |
| `afterVictory` | `setMode` | none | `afterVictory` | no attempt; no step | no tile change | `rejected` |
| `afterVictory` | the `tick()` method | none | `afterVictory` | no attempt; no step | no tile change | no event |

The setback events carry one condition each. A setback fires when the wrong attempt moves the
enemy to distance 0. The enemyReset follows a setback and puts the enemy back at its start place.
A rest fires when the courage is 0 after the setback, and the courage returns to 3.

One attempt is one try at one word. So a partial letter counts no attempt, and a completed word
counts one attempt.

## 4. Cosmetic combo

The streak counts solved items with no wrong word attempt. A solved item with a wrong attempt
resets the streak to 0. A streak of 3, 6, 9, and so on fires one special attack animation at the
solve.

The combo changes no score, no evidence, and no enemy state. A single word gives the normal hit.
A slow typist still solves every item without the combo. The avatar plays the cast clip on a
combo and the attack clip on a solved item.

## 5. Enemy steps and courage

The enemy never moves on time. The tick method is not a command. It gives no events and changes
no state. So a replay needs the seed, the ordered commands, and the initial mode of the run
(`options.mode`), which sets the mode of the first item before any `setMode` command.

A wrong word attempt moves the enemy one step toward the avatar. A right word inside a sentence
moves the enemy one step back, at most to its start place. A solved single-word item defeats its
enemy at once.

At distance 0 the avatar loses one courage point. The enemy then resets to its start place, and
the item stays open. Courage starts at 5, and its maximum is 5. At courage 0 the avatar rests, and
courage returns to 3. A rest and a setback never end the run and never change evidence.

The enemy starts six steps left of the avatar. One step is 0.8 m. The scene layout holds the
avatar place at [2.4, the ground surface, 0.8], the enemy x as 2.4 minus the distance times 0.8,
the camera position at [0, 1.4, 6.8], the camera target at [0, 0.9, 0.4], and the camera field of
view at 38. The enemy scale is 1.3, and the avatar scale is 1.1. The ground scale is 2.2.

The view interpolates the enemy walk between the steps and plays the walk clip while it moves.
The enemy plays idle at its place, walk on a step, attack at a setback, hit on a right word, and
death when its item is solved. The avatar plays hit on a setback and cheer at the victory.

## 6. Evidence and worked example

One evidence item covers one round item, and the evidence holds the items in round order. The
evidence item holds the item id, the item kind, the label, the attempts, the correct first try
flag, the solved flag, and an optional paragraph. The round uses the input ids unchanged as the
evidence item ids. A word item holds the word kind and the term as its label. A sentence item
holds the sentence kind and the text as its label.

The kit functions stay unchanged. The countResponses function counts the solved items as correct
answers and the word attempts as total attempts. The toGameResults function uses that count and
the XP calculation. The classBossDamage function pays 2 damage per correct answer.

The worked example holds three items and one error.

| # | Item | Typing | attempts | correctFirstTry | solved |
| --- | --- | --- | ---: | --- | --- |
| 1 | word w-brave, brave | right at once | 1 | true | true |
| 2 | word w-puppy, puppy | wrong letter x, then right | 2 | false | true |
| 3 | sentence s-pip, Pip is brave. | 3 words right at once | 3 | true | true |

- The count gives correctAnswers 3 and totalAttempts 6.
- The score is 40: 10 points per solved item plus 5 points per first-try item.
- The results hold accuracy 0.5, xp 1, score 40, correctAnswers 3, and totalAttempts 6.
- The XP calculation floors correctAnswers times accuracy, so 3 times 0.5 floors to 1.
- The boss damage is 3 times 2, so 6.
- The practice list holds puppy.
- The star count is 1, because the first-try accuracy of 2 in 3 stays under the 70 percent line.
- The one wrong attempt moves the puppy enemy from distance 6 to distance 5.
- Courage stays 5, and the streak after the run is 1.

The score per solved item is 10, and the first-try bonus is 5. The cue kind and the mode stay
out of the evidence. The game-local record holds them: one record per item with the item id, the
cue kind, and the mode. The sim appends the record at each item start with the mode at that
moment. The evidence never reads the record.

## 7. Phone layout

The orientation is any, and the turn cover line sits at 380 CSS px. A landscape phone under 380
CSS px high shows the kit turn cover. At 844 by 390 the height is 390 px, so no cover shows, and
the tile tray fits the width. The 2D view uses the same 380 px line.

In portrait at 390 by 844 the tray sits in the lower area. The tray keeps 14 CSS px side
padding on each side. The tile size is 40 CSS px, the minimum, with 6 CSS px gaps. One row of 8
tiles takes 8 times 40 plus 7 times 6, which is 362 CSS px. The padding adds 28 CSS px, so one
row fills the 390 CSS px width. A row holds at most 8 tiles, so a tray of 15 tiles takes 2 rows
of 8 and 7. A layout 436 CSS px wide or wider keeps 44 CSS px tiles with 8 CSS px gaps. Below
436 CSS px the tile stays 40 CSS px with 6 CSS px gaps, and a row holds fewer than 8 tiles when
the width does not fit 8. The tile size never falls below 40 CSS px. At 844 by 390 the tray fits
below the scene area with no overlap with the top panel. The orchestrator set this rule on
2026-12-07, and the PM can reverse it.

In portrait the tray top sits at 55 percent of the viewport height or lower. In landscape the
scene keeps 40 percent of the viewport height or more.

The layout function tileTrayLayout takes the width, the height, and the tile count of the current
word. It returns the tray, panel, and scene rectangles, the tile size, the gap, the padding, the
tiles in a row, and the row count. Below 436 CSS px a row holds min(8, floor((width - 28 + 6) /
46)) tiles. The tile fit pattern comes from Rune Match.

## 8. needs { vocabulary: 4 }

The manifest needs value is { vocabulary: 4 }. The sentence need stays 0 by the schema default.
Magic Defense uses the same value.

The manifest mirrors `src/games/magic-defense/manifest.ts`. The levels are Pre-A1, A0, A0+, and
A1. The game id is typing-duel and the title is Typing Duel. The description reads: Type the
saved word to strike the enemy with your avatar. The renderers are three and phaser, the input
mode is practice, and the simulation is turn. The runtime API version is the cartridge version
constant. The capabilities are the kit capabilities, and the device holds the kit defaults. The
budget holds 4,000,000 first load bytes and 6,000,000 total bytes. The briefing key is
typingDuel.briefing. The manifest declares no challenge capability, because stage 1 has no audio
and no class challenge.

The registry entry in `src/host/registry.ts` uses the icon of a keyboard and the tint of the sky
blue pair. The model load entry in `src/apk3d/contracts/model-pack.ts` sets hero to false and
lists the models of the picked option. The English strings live in the English catalog only.

## 9. Look options

The scene is a side view of one duel lane. The camera looks from the front at a low height. Every
option uses the same three enemy kinds and the same avatar, and every option uses the same clips
per kind.

| Option | Ground and props | Models | Packs |
| --- | --- | --- | --- |
| A meadow | grass tiles, a far hill ridge | avatar-base, goblin-warrior, grass-ground, hill-slope, skeleton, slime | dungeon-monsters, flight-land, folk, missile-defense |
| B forest (picked) | forest tiles, oak and pine trees, bushes, a floor cover of ferns, mushrooms, and tall grass | avatar-base, bush, fern, forest-ground, goblin-warrior, mushroom-cluster, oak-tree, pine-tree, skeleton, slime, tall-grass | dungeon-monsters, flight-land, folk, missile-defense, outdoor-props |
| C vault | stone floor and walkway, pillars and an arch | arch, avatar-base, floor, goblin-warrior, pillar, skeleton, slime, walkway | dungeon-monsters, folk, missile-defense, sunken-vault |

The pick changes the model list, the 2D file list, the 2D prop list, and the pack list only. The
pick changes no core rule, no constant, and no test case id. Option A is the default look when no
pick lands before Phase 3. The PM can reverse the pick before the end of Phase 3 by the same
table swap.

The ground surface rule: the view reads the ground surface y at load from the bounding box of the
placed ground object, so a look change changes no constant. The measured values come from the
Phase 1 mockups, which place the ground at scale 1: 0.0022 m for Option A, 0.0658 m for Option
B, and 0.0858 m for Option C. The game uses the ground scale 2.2, so the surface y in the game
differs from these mockup values. These values are informative only. Phase 3 reads the value
from the placed model.

The mockups of the three options are these files:

- `out/typing-duel-looks/option-a-meadow.png`
- `out/typing-duel-looks/option-b-forest.png`
- `out/typing-duel-looks/option-c-vault.png`

The orchestrator picked Option B, forest, on 2026-12-07. The reason: the option has the best
depth and framing, and all four actors read clearly against the dark ground. The green slime
merges into the green grass of Option A, and Option C is too dark for primary students.

The flat brown ground of Option B gets a floor cover. The orchestrator decided on 2026-12-08 that
the cover uses three existing models of the outdoor-props pack: fern, mushroom-cluster, and
tall-grass. The cover adds no new asset. It stays out of the duel lane, so no cover model hides an
actor.

The 2D file list of the picked option holds one background file, one prop file per prop, and one
file per avatar and enemy clip. Option B gives 1 + 7 + 6 + 15 = 29 files: seven props (the four
forest props and the three floor cover models). The generator
`scripts/apk2d-pack.ts` writes the background and the 2D projection.

## 10. Commands and events

The core holds these commands and no other member.

- start
- letter, with one lowercase letter
- tile, with a tile id
- backspace
- setMode, with keyboard or touch

The core holds these events and no other member.

- itemShown, tileTrayShown, letterEntered, letterRemoved, wordCompleted, attemptFailed
- setback, enemyReset, rest, itemSolved, comboFired, enemyDefeated
- modeChanged, rejected, victory

The event order per command is fixed. The spec owns it.

- The start command gives itemShown and tileTrayShown.
- A repeated start command gives rejected only, and changes no state.
- A right letter with an incomplete word gives letterEntered only.
- A right letter with a complete sentence word gives letterEntered, wordCompleted, and
  tileTrayShown.
- A right letter that completes the item gives letterEntered, wordCompleted, itemSolved, one
  comboFired at a combo, enemyDefeated, and then the next item with itemShown and tileTrayShown,
  or the victory.
- A right tile tap gives the same events as a right letter, and its letterEntered names the tile
  id.
- A wrong letter gives attemptFailed, then the setback events when their conditions hold, and
  then tileTrayShown.
- A wrong tile tap gives the same events as a wrong letter. A wrong tile is a distractor tile or
  an unused tile with a letter of the current word at another position.
- A used tile or an unknown tile id gives rejected only.
- The setback events carry one condition each. A setback fires when the wrong attempt moves the
  enemy to distance 0. The enemyReset follows a setback and puts the enemy back at its start
  place. A rest fires when the courage is 0 after the setback, and the courage returns to 3.
- The backspace command gives letterRemoved with a prefix, and rejected without one.
- The setMode command gives modeChanged for the other mode, and rejected for the same mode.
- A command before start or after victory gives rejected only.
- The tick method is not a command. It gives no event and changes no state.

The enemy ids have the shape of the item index and the kind, so the first enemy of a skeleton
item is e-0-skeleton.

## 11. Reuse

The rules core shape comes from the Magic Defense core files. The seeded RNG and the sim loop come
from `src/apk3d/sim/index.ts`. The evidence and the results come from `src/apk3d/contracts/results.ts`
and `src/apk3d/contracts/evidence.ts`. The practice input comes from `src/apk3d/contracts/story-input.ts`.

The avatar in 3D comes from playerBody in `src/apk3d/stage/avatar.ts` and from roleHero in
`src/apk3d/avatar/launch.ts`, through the avatar of the session options. The avatar in 2D comes
from `src/apk3d/avatar/portrait-of.ts`. The 2D kit pieces come from `src/apk3d/view2d/index.ts`,
`src/apk3d/view2d/card2d.ts`, and `src/apk3d/view2d/hud2d.ts`.

The own scene pattern comes from `src/games/magic-defense/view/scene.ts`. The driver pattern
comes from `src/games/magic-defense/view/driver.ts`, and the HUD pattern comes from
`src/games/magic-defense/view/hud.ts`. The window keydown pattern comes from
`src/games/alchemists-synthesis/view/game.ts`. The tile fit pattern comes from
`src/games/rune-match/view/hud.ts`. The courage values come from
`src/games/monster-encounters/core/quest.ts`. The phone layout rules come from section 9.1 of
`docs/apk3d-cartridge.md`.

The manifest pattern comes from `src/games/magic-defense/manifest.ts`, and the cartridge pattern
comes from `src/games/magic-defense/index.ts`. The QC player pattern comes from
`scripts/apk3d-shot.ts`. The background bake comes from `scripts/apk2d-pack.ts`.

No file of this game imports `src/games/shared/battle/stage3d.ts`.

## 12. Evidence of phase 1

The design document is this file. The spec holds the constants, the commands, the events, and the
manifest table, and it stays the source of truth.

The phase 1 checks are C1 to C6 of the test strategy. C1 counts the nine headings of this
document. C2 scans every backticked path of this document, so the paths of the new modules stay
plain text until the files exist. C3 checks the three mockup files. C4 checks the family count in
`docs/apk-2d3d-program.md`. C5 checks the request note in `docs/apk-port.md`. C6 runs the project
gates.

The three mockups were rendered from the existing Forge assets through the heavy runner. The
review artifacts of this track are the spec review files under
`measure/runs/game_typing_duel_20261009/`.

## 13. Review findings of 2026-12-07

The review-a and review-c rounds of 2026-12-07 read this document at the commit 63c8f640. Their
findings and their fixes stand here. The second round read this document at the commit c44563d2
and found five more items. Their fixes stand in the same table.

| Review | Finding | Fix |
| --- | --- | --- |
| review-a | F1: the event order was wrong | Section 10 copies the spec order with the conditions of every event. Section 3 holds the same order in the transition table. |
| review-a | F2: the shared input rules were missing | Section 3 holds the input states, the transition table, the tile consumption, the Backspace release, the mode switch before dispatch, the tray reset, the distinct distractor rule, and the listener removal. |
| review-a | F3: the record and the evidence were mixed | Section 6 states that the cue kind and the mode stay out of the evidence and that the record keeps the mode at the item start. |
| review-a | F4: the texture note had no requirement | Section 9 marks the note as a visual observation from the mockup. |
| review-a | F5: the ground values came from a mockup at scale 1 | Section 9 names the mockup scale and the game scale of 2.2. |
| review-a | F6: the plan held no C6 result | The plan holds the C6 result and names this log. |
| review-a | F7: the table gave no tile completion and no wrong in-set tap | Section 3 and the spec hold the tile rows: the right tile rows, the wrong tile rows, and the enemy reset after a setback. The TD-I08 row covers them. |
| review-a | F8: the plan held a fixed heading count | The plan cites the Green log for the count of the current document. |
| review-a | F9: the puppy example held two p letters | The spec I-12 row says three. |
| review-c | F1: the tray was wider than the portrait screen | Section 7 gives the 40 CSS px tile, the 6 CSS px gap, the 14 CSS px padding, and the 8 tile row. |
| review-c | F2: the input transitions were missing | Section 3 holds the transition table. |
| review-c | F3: the setback conditions were missing | Section 3 and section 10 give the distance 0 condition of the setback and the courage 0 condition of the rest, and the tick method is not a command. |
| review-c | F4: no touch completion events and no wrong in-set tile row | Section 3 and the spec hold the tile rows of the table and the TD-B02 row asserts the completion order. |
| review-c | F5: no classification precedence and no repeated start | Section 3 and the spec hold the precedence, the repeated start rejection, and the mode from the sim options. |
