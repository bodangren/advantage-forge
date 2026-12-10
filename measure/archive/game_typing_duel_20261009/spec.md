# Typing Duel: a typing game for saved words and sentences

Working title. The owner can rename the game.
The track ID and the game ID `typing-duel` stay.

Status: done. Archived 2026-12-10; the PM waived the Phase 4 audit chain and final acceptance (monorepo port PR #26, 40f2131). `plan.md` records the state.

## Purpose

Add one practice game.
The student types the saved words and sentences.
Each correct item gives the student's avatar one hit on one enemy.
The game is the 30th manifest in `src/host/registry.ts`.
The 29 current manifests are 28 practice games and Monster Encounters in story mode.
Typing makes the student produce the word.
Choice and tap games ask the student only to recognize the word.

## Owner decisions (2026-10-09)

- The game is new and separate from Magic Defense.
- Magic Defense stays a choice game.
- A keyboard and a touch screen both play the complete game.
- The game runs in the pack of the launch context.
- Chibi Quest is the pack in Primary Advantage.
- Riven Lands is the pack in Reading Advantage.

## Decisions (2026-12-06)

These decisions answer the owner-decision list of the spec review of 2026-12-06.
The PM can reverse each decision.
A reversal changes this section and the affected section below in the same commit.

- D1 Scope cut, stage 1: no contract change happens in this track.
- D1: the optional `memory` field and the FR-5 memory tiers do not happen in this track.
- D1: every item uses the same fallback cue in stage 1.
- D1: items do not repeat in a run.
- D1: cue kind and mode stay out of the evidence.
- D1: a game-local record holds cue kind and mode if a view or a test needs them.
- D1: a later track adds memory cues after the monorepo adds the field.
- D1: that later track is a follow-up note in this spec, not a task in this plan.
- D2 Evidence: the kit functions stay unchanged.
- D2: the game uses `countResponses`, `toGameResults`, and `classBossDamage` as they are.
- D3 Round: every saved word comes first, then every saved sentence.
- D3: each word and each sentence is one evidence item.
- D3: a sentence is typed word by word and stays one item.
- D3: one attempt is one try at one word.
- D3: a wrong letter ends that attempt and the student retypes the word.
- D3: `totalAttempts` counts word attempts only.
- D3: the combo is cosmetic only and changes no evidence.
- D3: the round size uses the server bounds 10 words and 8 sentences as maxima.
- D4 Pace: no timer puts pressure on the student (rule of 2026-10-29).
- D4: the enemy does not advance on time.
- D4: a wrong attempt moves the enemy one step toward the avatar.
- D4: a right word in a sentence moves the enemy one step back.
- D4: at the avatar, the enemy costs one courage point and then resets.
- D4: the current item stays open after a setback.
- D4: replay needs only the seed, the ordered input events, and the initial mode (`options.mode`).
- D4: courage reuses the Monster Encounters values: start 5, rest at 0 returns to 3.
- D5 Scene: the game uses an own scene, not `src/games/shared/battle/stage3d.ts`.
- D5: Phase 1 makes three look options from existing assets with the free Forge pipeline.
- D5: the orchestrator picks the look in Phase 1.
- D5: the PM can reverse the pick.
- D5: enemy and avatar models and clips come from existing assets.
- D5: this track builds no new asset.
- D6 Audio: stage 1 has no challenge capability and no audio.
- D6: the cue uses the text fields of the saved item only.
- D6: a later track can add audio.
- D7 Manifest: the manifest mirrors `src/games/magic-defense/manifest.ts`.
- D7: levels are Pre-A1, A0, A0+, and A1.
- D7: `needs` is `{ vocabulary: 4 }` as in Magic Defense.
- D7: orientation is `any` with the kit turn cover below the tile-tray width rule in FR-13.
- D7: the game adds the registry entry and the model-load entry the kit tests need.
- D8 Thai text: stage 1 ships the English catalog only, `strings.en.ts`.
- D8: Thai text waits for Daniel's gate as one `[b]` line in the plan.
- D8: the track closes without a Thai catalog.
- D9 Input: one rule per point stands in the Input rules section.
- D9: the views listen on window `keydown` as Alchemists Synthesis does.
- D9: all input logic sits in one pure module, `src/games/typing-duel/core/input.ts`.
- D10 Phases: Red comes before Green inside every phase.
- D10: every phase ends green.
- D10: Forge QC uses `scripts/apk3d-shot.ts` with a new Typing Duel player.
- D10: QC covers the touch-landscape phone layouts.
- D10: the monorepo port and the `qc/run.mjs` ALL-list entry become one request note in `docs/apk-port.md`.
- D10: no monorepo task belongs to this track.
- D10: the real phone check follows the PM waiver of the other games, named in FR-13 and the plan.
- D10: the Nits F15 to F17 of the review are fixed in this revision.
- D11 Phone check (orchestrator decision, 2026-12-06): the PM emulated-phone waiver of 2026-11-27 covers this game.
- D11: the touch-landscape and keyboard runs of `scripts/apk3d-shot.ts` are the phone evidence.
- D11: no real phone check runs in this track, and the plan holds no `[b]` line for it.

Follow-up note, not a task: a later track adds the `memory` field to `practiceWordSchema` and `practiceSentenceSchema` after the monorepo adds the same field, and then maps FSRS states to harder cues.

## Facts (2026-12-06)

- **Input.** The game reads a `PracticeInput` from `src/apk3d/contracts/story-input.ts`.
- The input holds the student's saved `vocabulary` and `sentences`.
- The server chooses the items in FSRS due order (track `game_flashcard_input_20261004`).
- The server caps one saved set at 10 words and 8 sentences.
- The monorepo constants are `PRACTICE_WORD_LIMIT = 10` and `PRACTICE_SENTENCE_LIMIT = 8`.
- **No typing game exists.** The 28 practice manifests use choice, tap, steer, or drag.
- **Program rules** (`docs/apk-2d3d-program.md`, Phase D): no timer decides a result.
- There is no game over: a setback is courage or a rest.
- Speed never gives XP, and one evidence item covers one input item.
- **Evidence schema.** `storyGameEvidenceItemSchema` is strict.
- The item holds `itemId`, `itemKind`, `label`, `attempts`, `correctFirstTry`, `solved`, and optional `paragraph` only.
- The server owns the same schema in the monorepo `game-contracts` package.
- **Results.** `countResponses` in `src/apk3d/contracts/results.ts` counts solved items as correct answers.
- `toGameResults` uses `countResponses` and `calculateXP`.
- `classBossDamage` pays 2 damage per correct answer.
- **Own scene.** The shared battle stage caused look-alike games (Magic Defense rebuild, 2026-10-29).
- `BattleStage` also has a fixed party of three heroes and no walk toward the avatar.
- Magic Defense now uses an own scene with a picked look (`src/games/magic-defense/view/scene.ts`).
- **Avatar.** The host passes the student's avatar in `SessionOptions.avatar`.
- The 3D view loads the avatar with `playerBody`; the 2D view uses `playerFigure`.
- **Audio.** Stage 1 uses no audio and declares no `challenge` capability.
- **Release.** The monorepo port waits for the PM after the Primary Advantage deployment.
- Forge work starts now and writes only to this repository.

## Functional requirements

- FR-1 **Core loop.** The round holds every available saved word first, in input order.
- FR-1: every available saved sentence follows, in input order.
- FR-1: the round holds at most 10 words and 8 sentences (see Constants).
- FR-1: one enemy stands against the avatar for the current item.
- FR-1: the student types the current item word by word.
- FR-1: a solved item defeats its enemy and shows the next enemy.
- FR-1: the run ends in victory after the last item is solved.
- FR-1: each item gives exactly one evidence item at the victory.
- FR-2 **Errors and attempts.** One attempt is one try at one word (a word item, or one sentence word).
- FR-2: an entered letter that differs from the next expected letter ends the attempt.
- FR-2: the game then shows the correct word and clears the typed prefix.
- FR-2: the student retypes the same word from its first typable letter.
- FR-2: only a completed word with no wrong letter counts as a right attempt.
- FR-2: `attempts` counts right and wrong word attempts.
- FR-2: `correctFirstTry` is true only when the item has no wrong word attempt.
- FR-2: `solved` is true when the student types the item right at the end.
- FR-2: an error never removes the item from the round.
- FR-3 **Pace without time pressure.** The enemy never moves on time.
- FR-3: `tick()` always returns no events and changes no state.
- FR-3: a wrong word attempt moves the enemy one step toward the avatar.
- FR-3: a right word inside a sentence moves the enemy one step back, at most to its start place.
- FR-3: a solved single-word item defeats its enemy at once.
- FR-3: at distance 0 the avatar loses one courage point.
- FR-3: the enemy then resets to its start place and the item stays open.
- FR-3: courage starts at 5 and its maximum is 5.
- FR-3: at courage 0 the avatar rests and courage returns to 3.
- FR-3: a rest and a setback never end the run and never change evidence.
- FR-3: no speed measure exists, so replay needs the seed, the ordered commands, and the initial mode (`options.mode`) only.
- FR-4 **Fallback cue, stage 1.** Every item uses the same fallback cue.
- FR-4: a word cue shows the `term` and the `translation` of the `PracticeWord`.
- FR-4: a word cue also shows the `definition` when the practice word holds one.
- FR-4: a sentence cue shows the `text` of the `PracticeSentence`.
- FR-4: a sentence cue also shows its `translation` when the sentence holds one.
- FR-4: the HUD marks the current sentence word and the typed prefix inside the target.
- FR-4: no audio plays in stage 1, and no item needs audio for its cue.
- FR-4: the game-local record sets `cueKind: 'fallback'` for every item.
- FR-5 **Memory deferred.** This track adds no `memory` field to any contract schema.
- FR-5: `practiceWordSchema` and `practiceSentenceSchema` stay unchanged.
- FR-5: the follow-up note in Decisions owns the memory cues for a later track.
- FR-5: one request note in `docs/apk-port.md` records the monorepo memory work.
- FR-6 **Keyboard mode.** The 3D and 2D views add a window `keydown` listener.
- FR-6: the listener follows the pattern in `src/games/alchemists-synthesis/view/game.ts`.
- FR-6: the views use `event.key` only and never use `event.code`.
- FR-6: `classifyKey` in `core/input.ts` decides every key (see Input rules).
- FR-6: a Backspace key removes the last typed letter of the current word attempt.
- FR-6: Backspace on an empty prefix does nothing and counts no attempt.
- FR-7 **Touch mode.** Letter tiles replace the system keyboard.
- FR-7: one tile exists for each typable letter occurrence of the current word.
- FR-7: exactly 3 distractor tiles join the tray.
- FR-7: a distracting letter never belongs to the current word letter set.
- FR-7: the seeded RNG shuffles the tray at the start of the word.
- FR-7: a tap on an unused tile with the next expected letter enters that letter.
- FR-7: a sentence in touch mode uses letter tiles for the current word, in word order.
- FR-7: word tiles do not exist in stage 1.
- FR-7: the tray wraps at 8 tiles per row (see Constants and Input rules).
- FR-8 **Cosmetic combo.** The streak counts solved items with no wrong word attempt.
- FR-8: a solved item with a wrong attempt resets the streak to 0.
- FR-8: a streak of 3, 6, 9, and so on fires one special attack animation at the solve.
- FR-8: the combo changes no score, no evidence, and no enemy state.
- FR-8: single words give the normal hit.
- FR-8: a slow typist still solves every item without the combo.
- FR-9 **Mode choice and switch.** The first mode depends on the pointer of the device.
- FR-9: a coarse pointer starts in touch mode; any other pointer starts in keyboard mode.
- FR-9: the briefing holds one switch for keyboard mode and one switch for touch mode.
- FR-9: the HUD holds the same two mode buttons during play.
- FR-9: the first letter key in touch mode switches to keyboard mode before it dispatches.
- FR-9: a mode switch keeps the typed prefix, the attempts, and the tray state.
- FR-9: a non-Latin key never switches the mode and counts no attempt.
- FR-10 **Results and evidence.** One `GameResults` per run comes from `toGameResults`.
- FR-10: `correctAnswers` counts the solved items through `countResponses`.
- FR-10: `totalAttempts` counts the word attempts through `countResponses`.
- FR-10: `classBossDamage` pays the host class boss from `correctAnswers`.
- FR-10: cue kind and mode stay out of the evidence.
- FR-10: the game-local record `TypingItemRecord` holds `itemId`, `cueKind`, and `mode` per item.
- FR-10: the worked example below fixes every number of FR-10.
- FR-11 **Avatar.** The student's avatar is the fighter in 3D and in 2D.
- FR-11: no hero stand-in replaces the avatar.
- FR-11: the avatar uses the same fallback rules as the other games.
- FR-12 **Own scene, both renderers.** One rules core feeds both views.
- FR-12: the 3D view uses the own scene of `view/scene.ts` and three.js.
- FR-12: the Phaser 2D view uses the baked background and sprites of the same scene.
- FR-12: neither view imports `src/games/shared/battle/`.
- FR-12: the Phase 1 look pick chooses between the three options in the Scene section.
- FR-12: the default look is Option A when no pick lands before Phase 3.
- FR-12: all models and clips of every option come from existing assets.
- FR-12: this track adds no asset source file.
- FR-13 **Manifest.** The manifest lists every `Cartridge3DManifest` field.
- FR-13: the exact values stand in the Manifest table below.
- FR-13: `src/host/registry.ts` gains the import, the `GAMES` entry, and the `GAME_STRINGS` entry.
- FR-13: `GAME_LOADS` in `src/apk3d/contracts/model-pack.ts` gains the `typing-duel` entry.
- FR-13: the model load sets `hero: false` and lists the avatar-base model.
- FR-13: English strings live in `strings.en.ts` only in stage 1.
- FR-13: Thai strings wait for the `[b]` gate line in the plan (D8).
- FR-13: the PM emulated-phone waiver of 2026-11-27 covers this game (orchestrator decision, 2026-12-06, D11).
- FR-13: the touch-landscape and keyboard runs of `scripts/apk3d-shot.ts` are the phone evidence; no real phone check runs.

## Round, attempt, and evidence rules

- The round order is fixed: words in input order, then sentences in input order.
- Items do not repeat in a run.
- The content builder keeps the first 10 typable words and the first 8 sentences with typable letters.
- A word with no typable letter (see Input rules) leaves the round before the cap.
- A sentence token with no typable letter is auto-filled and counts no word attempt.
- A sentence with no typable token at all leaves the round before the cap.
- The round uses the input ids unchanged as evidence `itemId` values.
- A word item has `itemKind: 'word'` and the `term` as its label.
- A sentence item has `itemKind: 'sentence'` and the `text` as its label.
- The evidence holds one item per round item, in round order.
- An item in progress at an early end holds no evidence item yet.
- In a finished run every round item ends solved, so every item holds `solved: true`.

### Worked example (FR-10)

The example run holds three items and one error.

| # | Item | Typing | attempts | correctFirstTry | solved |
| --- | --- | --- | ---: | --- | --- |
| 1 | word `w-brave`, "brave" | right at once | 1 | true | true |
| 2 | word `w-puppy`, "puppy" | wrong letter `x`, then right | 2 | false | true |
| 3 | sentence `s-pip`, "Pip is brave." | 3 words right at once | 3 | true | true |

- `countResponses` gives `correctAnswers = 3` and `totalAttempts = 1 + 2 + 3 = 6`.
- The score is 40: 10 points per solved item (3 × 10) plus 5 points per first-try item (2 × 5).
- `toGameResults(evidence, 40)` gives `{ accuracy: 0.5, xp: 1, score: 40, correctAnswers: 3, totalAttempts: 6 }`.
- `calculateXP` floors `correctAnswers × accuracy`: 3 × 0.5 floors to 1.
- `classBossDamage(results)` gives 3 × 2 = 6.
- `practiceOf(items)` gives `["puppy"]`.
- `starsOf(evidence)` gives 1 star: first-try accuracy is 2/3, under the 70% line.
- The one wrong attempt moves the puppy enemy from distance 6 to distance 5.
- Courage stays 5, and the streak after the run is 1.

## Constants

Constants with the same meaning live in one place only.
`TUNING` in `core/sim.ts` holds the sim values.
`core/input.ts` holds the input values.
Tests read the exported constants and never copy a number.

| Constant | Value | Place |
| --- | --- | --- |
| `WORD_LIMIT` | 10 | `core/sim.ts` in `TUNING.wordLimit` |
| `SENTENCE_LIMIT` | 8 | `core/sim.ts` in `TUNING.sentenceLimit` |
| `DISTRACTOR_COUNT` | 3 | `core/input.ts` |
| `TILE_ROW_MAX` | 8 | `core/input.ts` |
| `ENEMY_START_DISTANCE` | 6 | `core/sim.ts` in `TUNING.enemyStartDistance` |
| `HITS_PER_ENEMY` | 1 | `core/sim.ts` in `TUNING.hitsPerEnemy` |
| `COMBO_STREAK` | 3 | `core/sim.ts` in `TUNING.comboStreak` |
| `COURAGE_START` | 5 | `core/sim.ts` in `TUNING.courageStart` |
| `COURAGE_MAX` | 5 | `core/sim.ts` in `TUNING.courageMax` |
| `COURAGE_REST` | 3 | `core/sim.ts` in `TUNING.courageRest` |
| `SCORE_PER_ITEM` | 10 | `core/sim.ts` in `TUNING.scorePerItem` |
| `SCORE_FIRST_TRY_BONUS` | 5 | `core/sim.ts` in `TUNING.scoreFirstTryBonus` |
| `TURN_COVER_BELOW_CSS_PX` | 380 | `index.ts` as `turnCoverBelow`, and `view2d/turn-cover.ts` |

- Enemy kinds cycle in this order: `skeleton`, `goblin-warrior`, `slime`, then `skeleton` again.
- One enemy belongs to one item, by the item index in the round.
- The first item uses `skeleton`, the second uses `goblin-warrior`, and the third uses `slime`.
- Distractor letters come from `abcdefghijklmnopqrstuvwxyz` in that order before the shuffle.

## Scene and look options

The scene is a side view of one duel lane.
The avatar stands at the right end of the lane and faces the enemy.
The enemy starts six steps left of the avatar and walks right on wrong attempts.
The camera looks from the front at a low height, as in `view/scene.ts` of Magic Defense.

Scene layout constants live in `SCENE_LAYOUT` in `view/scene.ts`:

| Constant | Value |
| --- | --- |
| `avatar` place | `[2.4, the ground surface, 0.8]` |
| `enemyStepM` | 0.8 (the enemy x = 2.4 − distance × 0.8) |
| `camera.position` | `[0, 1.4, 6.8]` |
| `camera.target` | `[0, 0.9, 0.4]` |
| `camera.fov` | 38 |
| character scale (avatar and enemies) | 1.3 for enemies, 1.1 for the avatar |
| ground scale | 2.2 |

- The ground surface y is read at load from the bounding box of the placed ground object, so a look change changes no constant.
- The measured ground surface y values come from the Phase 1 mockups, which place the ground at scale 1: 0.0022 m for Option A, 0.0658 m for Option B, and 0.0858 m for Option C.
- The game uses the ground scale 2.2, so the surface y in the game differs from these mockup values.
- These measured values are informative only. Phase 3 reads the value from the placed model.

- `enemyPlace(distance)` in `view/scene.ts` returns the enemy place for a distance of 0 to 6.
- `enemyPlace(6)` is the start place and `enemyPlace(0)` is the avatar place.
- The 2D scene uses the same `enemyPlace` values with its projection.
- The view interpolates the enemy walk between steps and plays the `walk` clip while it moves.
- The avatar plays `attack` on a solved item and `cast` on a combo.
- The avatar plays `hit` on a setback and `cheer` at the victory.
- An enemy plays `idle` at its place, `walk` on a step, `attack` at a setback, `hit` on a right word, and `death` when its item is solved.

### Look options (Phase 1 pick)

- Option A "meadow duel" is the default.
- Option B "forest duel" uses the forest ground, trees, and a forest floor cover (see Forest floor cover).
- Option C "vault duel" uses the sunken vault floor pieces.
- Every option uses the same three enemy kinds and the same avatar.
- Every option uses the same clips per kind (see the clip table).
- The pick changes `MODELS_3D`, `FILES_2D`, `PROPS_2D`, and `packs` only.
- The pick changes no core rule, no constant, and no test case id.
- The orchestrator records the pick and the date in `docs/game-typing-duel.md` and in the plan.
- The PM can reverse the pick before the end of Phase 3 by the same table swap.
- Pick: Option B forest (orchestrator, 2026-12-07). The orchestrator added the forest floor cover on 2026-12-08. The PM can reverse both.

| Option | `MODELS_3D` (sorted) | `packs` |
| --- | --- | --- |
| A meadow (default) | `avatar-base`, `goblin-warrior`, `grass-ground`, `hill-slope`, `skeleton`, `slime` | `dungeon-monsters`, `flight-land`, `folk`, `missile-defense` |
| B forest (picked) | `avatar-base`, `bush`, `fern`, `forest-ground`, `goblin-warrior`, `mushroom-cluster`, `oak-tree`, `pine-tree`, `skeleton`, `slime`, `tall-grass` | `dungeon-monsters`, `flight-land`, `folk`, `missile-defense`, `outdoor-props` |
| C vault | `arch`, `avatar-base`, `floor`, `goblin-warrior`, `pillar`, `skeleton`, `slime`, `walkway` | `dungeon-monsters`, `folk`, `missile-defense`, `sunken-vault` |

- `skeleton` is a row of `riven_game_set_20261009` (enemies) and of the `dungeon-monsters` pack.
- `goblin-warrior` and `slime` are rows of `riven_game_set_20261009` and of the `folk` pack.
- `avatar-base` is in the `missile-defense` pack and in the Chibi Quest avatar set.
- `grass-ground`, `forest-ground`, and `dirt-ground` are in the `flight-land` pack.
- `hill-slope` is in the `missile-defense` pack.
- `oak-tree`, `pine-tree`, `bush`, `fern`, `mushroom-cluster`, and `tall-grass` are in the `outdoor-props` pack.
- `floor`, `walkway`, `pillar`, and `arch` are sunken-vault kit pieces of the game set.
- The Riven Lands treatment of every model comes through the pack of the launch context.
- No option needs a new asset for Riven Lands.

### Forest floor cover (Option B)

- The Phase 1 mockup showed a flat brown `forest-ground` tile. The tile needs a textured floor.
- The floor cover uses three existing models of the `outdoor-props` pack: `fern`, `mushroom-cluster`, and `tall-grass`.
- `FLOOR_COVER` in `view/scene.ts` lists these three models.
- The cover adds no new asset, no core rule, and no constant of the Constants table.
- The cover stays out of the duel lane, so no cover model hides an actor.
- Option A and Option C have no floor cover.

### Clips and 2D files

| Model | 3D clips used | 2D files |
| --- | --- | --- |
| `avatar-base` | `idle`, `walk`, `attack`, `cast`, `hit`, `cheer` | `avatar-base.attack`, `.cast`, `.cheer`, `.hit`, `.idle`, `.walk` |
| `skeleton` | `idle`, `walk`, `attack`, `hit`, `death` | `skeleton.attack`, `.death`, `.hit`, `.idle`, `.walk` |
| `goblin-warrior` | `idle`, `walk`, `attack`, `hit`, `death` | `goblin-warrior.attack`, `.death`, `.hit`, `.idle`, `.walk` |
| `slime` | `idle`, `walk`, `attack`, `hit`, `death` | `slime.attack`, `.death`, `.hit`, `.idle`, `.walk` |

- `AVATAR_CLIPS_2D = ['attack', 'cast', 'cheer', 'hit', 'idle', 'walk']` in `manifest.ts`.
- `ENEMY_CLIPS_2D = ['attack', 'death', 'hit', 'idle', 'walk']` in `manifest.ts`.
- Option A `PROPS_2D = ['grass-ground', 'hill-slope']` in `manifest.ts`.
- Option B `PROPS_2D = ['bush', 'fern', 'forest-ground', 'mushroom-cluster', 'oak-tree', 'pine-tree', 'tall-grass']` (the four forest props and the three floor cover models).
- Option C `PROPS_2D = ['arch', 'floor', 'pillar', 'walkway']`.
- `FILES_2D` holds `background.typing-duel`, one `prop.<name>` per `PROPS_2D` entry, and one `<model>.<clip>` per avatar and enemy clip.
- Option A gives 1 + 2 + 6 + 15 = 24 files.
- Option B (picked) gives 1 + 7 + 6 + 15 = 29 files.
- The generator `scripts/apk2d-pack.ts` writes `background.typing-duel` and `view2d/projection.gen.ts`.
- The generator uses the same scene layout for the bake, as for `background.magic-defense`.

## Manifest

Every field of `Cartridge3DManifest` has one value.
The table gives the Option A (default) values.
Options B and C replace only `requiredModelBindings`, `requiredAssetBindings`, and `packs` by their Scene rows.

| Field | Value |
| --- | --- |
| `id` | `'typing-duel'` |
| `title` | `'Typing Duel'` |
| `description` | `'Type the saved word to strike the enemy with your avatar.'` |
| `runtimeApiVersion` | `CARTRIDGE_3D_RUNTIME_API_VERSION` |
| `renderers` | `['three', 'phaser']` |
| `inputMode` | `'practice'` |
| `simulation` | `'turn'` |
| `orientation` | `'any'` |
| `levels` | `['Pre-A1', 'A0', 'A0+', 'A1']` |
| `needs` | `{ vocabulary: 4 }` (sentence need 0 by the schema default) |
| `requiredModelBindings` | `[...MODELS_3D]` (the picked option row) |
| `requiredAssetBindings` | `[...FILES_2D]` (the picked option files) |
| `packs` | the picked option row |
| `capabilities` | `[...APK3D_CAPABILITIES]` |
| `device` | `{}` (the kit defaults) |
| `budget` | `{ firstLoadBytes: 4_000_000, totalBytes: 6_000_000 }` |
| `briefingKey` | `'typingDuel.briefing'` |
| `challenge` | absent (no audio and no class challenge in stage 1) |

- `validateCartridge3DManifest` validates the object in `manifest.ts`, as in Magic Defense.
- `index.ts` exports `cartridge` with `turnCoverBelow: 380`.
- A landscape phone under 380 CSS px high shows the kit turn cover.
- At 844 × 390 the height is 390 px, so no cover shows and the tile tray fits the width.
- The 2D view uses the same 380 px line in `view2d/turn-cover.ts`.
- `GAME_LOADS['typing-duel']` is `{ models: [...MODELS_3D], hero: false }` in `model-pack.ts`.
- The budget test iterates `GAME_LOADS`, so the new entry needs no edit in `budget.test.ts`.
- `tests/apk3d/pack-bindings.test.ts` gains one import block and one case for this game.
- The pack-bindings case binds every `SCENE_MODELS` key from the listed packs.

## Files

Create these paths.
Change these paths.
No other path changes in this track, except `docs/game-typing-duel.md`, `docs/apk-port.md`, and `docs/apk-2d3d-program.md` for the notes in the plan, and the measure board files `measure/game-roadmap.md` and `measure/tracks/game_typing_duel_20261009/plan.md` for the Phase 4 status update.

Create:

- `src/games/typing-duel/manifest.ts`
- `src/games/typing-duel/index.ts`
- `src/games/typing-duel/briefing.ts`
- `src/games/typing-duel/strings.en.ts`
- `src/games/typing-duel/core/types.ts`
- `src/games/typing-duel/core/content.ts`
- `src/games/typing-duel/core/input.ts`
- `src/games/typing-duel/core/sim.ts`
- `src/games/typing-duel/core/evidence.ts`
- `src/games/typing-duel/core/index.ts`
- `src/games/typing-duel/qc/bot.ts`
- `src/games/typing-duel/view/scene.ts`
- `src/games/typing-duel/view/driver.ts`
- `src/games/typing-duel/view/hud.ts`
- `src/games/typing-duel/view/layout.ts`
- `src/games/typing-duel/view/game.ts`
- `src/games/typing-duel/view/typing-duel.css`
- `src/games/typing-duel/view2d/scene2d.ts`
- `src/games/typing-duel/view2d/game.ts`
- `src/games/typing-duel/view2d/turn-cover.ts`
- `src/games/typing-duel/view2d/typing-duel-2d.css`
- `src/games/typing-duel/view2d/projection.gen.ts` (generated by `scripts/apk2d-pack.ts`)
- `tests/games/typing-duel/helpers.ts`
- `tests/games/typing-duel/rules.test.ts`
- `tests/games/typing-duel/input.test.ts`
- `tests/games/typing-duel/replay.test.ts`
- `tests/games/typing-duel/bot.test.ts`
- `tests/games/typing-duel/manifest.test.ts`
- `tests/games/typing-duel/driver.test.ts`
- `tests/games/typing-duel/scene.test.ts`
- `tests/games/typing-duel/views.test.ts`
- `docs/game-typing-duel.md`

Change:

- `src/host/registry.ts` (import, `GAMES` entry, `GAME_STRINGS` entry)
- `src/apk3d/contracts/model-pack.ts` (`GAME_LOADS` entry only)
- `tests/apk3d/pack-bindings.test.ts` (one import block and one case)
- `tests/apk3d/audio-wiring.test.ts` (the host count 29 to 30, in two places, with one title)
- `tests/apk3d/audio-wiring.adversarial.test.ts` (the host count 29 to 30, in one place, with one title)
- `scripts/apk3d-shot.ts` (`playTypingDuel` player, one `BOTS` entry, one `BOTS_2D` entry)
- `demo/public/assets/apk/primary-chibi-2d/v1/pack.json` (generated: `background.typing-duel` only)
- `docs/apk-port.md` (one request note: memory follow-up, monorepo port, `qc/run.mjs` ALL entry)
- `docs/game-typing-duel.md` (the look pick record, and the Phase 3 sync of the look lists and the view handlers)
- `docs/apk-2d3d-program.md` (family count fix, then the Typing Duel row)

- The registry entry uses icon `'⌨️'` and tint `['#38bdf8', '#1e3a5f']`.
- The registry entry uses `titleKey: 'typingDuel.title'` and `pitchKey: 'typingDuel.pitch'`.
- The registry loader imports `../games/typing-duel/index.js` and reads its `cartridge`.

## Core types and exports

Mirror the Magic Defense core shape: `types.ts`, `content.ts`, `sim.ts`, `evidence.ts`, and `index.ts`.
The core imports only contracts and sim, plus the game-local `input.ts`.
`input.ts` imports only `createRng` types from sim (no DOM, no three.js, no Phaser).

### `core/types.ts`

- `ENEMY_KINDS = ['skeleton', 'goblin-warrior', 'slime']` and `type EnemyKind`.
- `type TypingMode = 'keyboard' | 'touch'`.
- `type CueKind = 'fallback'` (stage 1 holds this one value).
- `interface TargetItem` with `id`, `kind: 'word' | 'sentence'`, `label`, `tokens: string[]`, `translation`, `definition?`, `attempts`, `wrongAttempts`, `correctFirstTry`, `solved`.
- `interface Tile` with `id`, `letter`, `used`.
- `interface CurrentItem` with `itemId`, `kind`, `tokenIndex`, `tokenCount`, `tokenText`, `expectedLetters: string[]`, `prefix`, `tray: Tile[]`. It lists no `mode` field: the live mode is `state.mode`, and the mode at item start is in `records`.
- `interface TypingItemRecord { itemId: string; cueKind: CueKind; mode: TypingMode }` (defined here; `evidence.ts` re-exports it).
- `type TypingInputState = { kind: 'beforeStart' } | { kind: 'inWord'; tokenIndex: number; prefix: string; usedTileIds: string[]; attempts: number } | { kind: 'afterVictory' }`.
- `TypingInputState` names the input phase only. It adds no new state field to `TypingDuelState`.
- `interface TypingDuelState` with `phase: 'playing' | 'victory'`, `started`, `items: TargetItem[]`, `itemIndex`, `current: CurrentItem | null`, `mode`, `records: TypingItemRecord[]`, `enemyKind`, `enemyDistance`, `courage`, `maxCourage`, `streak`, `bestStreak`, `score`, `comboFiredCount`.
- `type TypingDuelCommand` with these members only:
  - `{ type: 'start' }`
  - `{ type: 'letter'; letter: string }` (one lowercase letter `a` to `z`, from `classifyKey`)
  - `{ type: 'tile'; tileId: string }`
  - `{ type: 'backspace' }`
  - `{ type: 'setMode'; mode: TypingMode }`
- `type TypingDuelEvent` with these members only:
  - `{ type: 'itemShown'; itemIndex: number; itemId: string; kind: 'word' | 'sentence'; label: string; translation: string; tokenCount: number }`
  - `{ type: 'tileTrayShown'; tokenIndex: number; tray: Tile[] }`
  - `{ type: 'letterEntered'; letter: string; prefix: string; tileId: string | null }` (`tileId` is the consumed tile, or `null` when no unused tile holds the letter; a tile tap always names its tile)
  - `{ type: 'letterRemoved'; prefix: string }`
  - `{ type: 'wordCompleted'; tokenIndex: number; attempts: number; enemyDistance: number }`
  - `{ type: 'attemptFailed'; entered: string; expected: string; attempts: number; enemyDistance: number; courage: number }`
  - `{ type: 'setback'; courage: number }`
  - `{ type: 'enemyReset'; distance: number }`
  - `{ type: 'rest'; courage: number }`
  - `{ type: 'itemSolved'; itemId: string; attempts: number; correctFirstTry: boolean; score: number; streak: number }`
  - `{ type: 'comboFired'; streak: number }` (cosmetic only)
  - `{ type: 'enemyDefeated'; enemyId: string; kind: EnemyKind; itemId: string }`
  - `{ type: 'modeChanged'; mode: TypingMode }`
  - `{ type: 'rejected'; command: string }`
  - `{ type: 'victory' }`
- `TYPING_DUEL_EVENT_TYPES` lists every event type above, in this order.
- Enemy ids have the shape `e-<itemIndex>-<kind>`, for example `e-0-skeleton`.

Event order per command (the sim doc comment holds this list):

- `start`: `itemShown`, `tileTrayShown`
- a repeated `start`: `rejected` only, with no state change
- right letter, word not complete: `letterEntered`
- right letter, sentence word complete: `letterEntered`, `wordCompleted`, `tileTrayShown`
- right letter, item complete: `letterEntered`, `wordCompleted`, `itemSolved`, [`comboFired`], `enemyDefeated`, then `itemShown` + `tileTrayShown` or `victory`
- right tile tap: the same orders as a right letter, and its `letterEntered` names the tile id
- wrong letter: `attemptFailed`, then `setback` when the wrong attempt moves the enemy to distance 0, then `enemyReset`, then `rest` when the courage is 0 after the setback, then `tileTrayShown`
- wrong tile tap: the same order as a wrong letter. A wrong tile is a distractor tile or an unused tile with a letter of the current word at another position.
- a used tile or an unknown tile id: `rejected` only
- right word in a sentence on a wrong-then-right path uses the same orders above.
- `backspace` with a prefix: `letterRemoved`; without a prefix: `rejected`
- `setMode` to the other mode: `modeChanged`; to the same mode: `rejected`
- a command before `start` or after `victory`: `rejected` only
- `tick()`: a method, not a command; it gives no events, always

### `core/content.ts`

- `export type TypingDuelInput = PracticeInput` (no vocabulary-array overload).
- `expectedLettersOf(token: string): string[]` in `core/input.ts`, used here (see Input rules).
- `itemsOf(input: TypingDuelInput): TargetItem[]` builds the round in FR-1 order.
- `itemsOf` keeps the first 10 typable words and the first 8 typable sentences.
- `isTypableText(text: string): boolean` is true when `expectedLettersOf` gives at least one letter for a word, or for at least one token of a sentence.
- `enemyKindOf(itemIndex: number): EnemyKind` cycles `ENEMY_KINDS`.
- Target items start with `attempts: 0`, `wrongAttempts: 0`, `correctFirstTry: false`, and `solved: false`.

### `core/input.ts` (the pure input module)

- `DISTRACTOR_COUNT = 3` and `TILE_ROW_MAX = 8`.
- `interface KeyEventLike { key: string; repeat?: boolean; isComposing?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; targetEditable?: boolean }`.
- `type KeyClass = { kind: 'letter'; letter: string } | { kind: 'backspace' } | { kind: 'nonLatin' } | { kind: 'ignore' }`.
- `classifyKey(event: KeyEventLike): KeyClass` applies the Input rules and nothing else.
- `expectedLettersOf(token: string): string[]` returns the lowercase `a` to `z` characters of the token, in order.
- `makeLetterTray(expected: readonly string[], rng: Rng): Tile[]` builds the tray of FR-7 with ids `t-0`, `t-1`, and so on in tray order.
- `trayRows(tileCount: number): number` returns `Math.ceil(tileCount / TILE_ROW_MAX)`, and 0 for 0 tiles.
- `modeAfterKey(mode: TypingMode, classification: KeyClass): TypingMode` returns `keyboard` for a letter or backspace class, else the unchanged mode.
- `wrongLetterFor(expected: string): string` returns `z`, or `q` when `expected` is `z` (the QC and test helpers use it).

### `core/sim.ts`

- `TUNING` holds every sim constant of the Constants table, with the field names there.
- `interface TypingDuelOptions { seed: number; mode?: TypingMode }` (the default mode is `keyboard`).
- `createTypingDuel(input: TypingDuelInput, options: TypingDuelOptions): TypingDuelSimulation`.
- `type TypingDuelSimulation = Simulation<TypingDuelState, TypingDuelCommand, TypingDuelEvent>`.
- The sim prepares the first item before `start`, as Magic Defense does.
- An empty round starts in `victory` phase with `current: null`.
- The sim classifies the input state in this order: the `victory` phase, then the round not started, then the open word.
- A repeated `start` is rejected and changes no state, as `src/games/magic-defense/core/sim.ts:129` does.
- The mode of the run comes from the briefing choice in `options.mode` before the `start`, because a `setMode` before the start is rejected.
- A right tile tap runs the same success and failure paths as a right keyboard letter, and its `letterEntered` names the consumed tile id.
- The sim uses `createRng(options.seed)` for every tray.
- A tray is made once per word token start and reused unchanged on a retype.
- After a wrong attempt the tray resets: every tile becomes unused, in the same order.
- A right keyboard letter consumes the first unused tile with that letter, when one exists.
- A right tile tap consumes exactly the tapped tile.
- `correctFirstTry` of an item is true exactly when `wrongAttempts` is 0 at the solve and `attempts` is above 0.
- The sim sets that value at the solve; the evidence reads it from the item.

### `core/evidence.ts`

- `TYPING_DUEL_GAME_ID = 'typing-duel'`.
- `type EvidenceStory = { id: string; level: StoryGameEvidence['level'] }`.
- `evidenceItemsOf(state)` maps items with `attempts > 0` in round order to strict evidence items.
- `evidenceOf(state, story, seed, durationMs)` mirrors Magic Defense.
- `scoreOf(state)` returns `state.score`.
- `resultsOf(state, story, seed, durationMs)` returns `{ evidence, results, outcome }` through `toGameResults` and `toOutcome`.
- `recordsOf(state): TypingItemRecord[]` returns the `records` list of the state (the type comes from `types.ts`).
- The sim appends one record at each item start with the mode at that moment; the evidence never reads it.

### `core/index.ts`

- Re-export `types.ts` as Magic Defense does, so `TypingInputState` reaches the package root.
- Export `itemsOf`, `isTypableText`, `enemyKindOf`, and `TypingDuelInput` from `content.ts`.
- Export `DISTRACTOR_COUNT`, `TILE_ROW_MAX`, `classifyKey`, `expectedLettersOf`, `makeLetterTray`, `trayRows`, `modeAfterKey`, `wrongLetterFor`, `KeyClass`, and `KeyEventLike` from `input.ts`.
- Export `TUNING`, `createTypingDuel`, `TypingDuelOptions`, and `TypingDuelSimulation` from `sim.ts`.
- Export `TYPING_DUEL_GAME_ID`, `evidenceItemsOf`, `evidenceOf`, `scoreOf`, `resultsOf`, `recordsOf`, `EvidenceStory`, and `TypingItemRecord` from `evidence.ts`.

### `qc/bot.ts`

- `nextCommand(state: TypingDuelState): TypingDuelCommand | null` plays from the state alone.
- Before `start` it returns `{ type: 'start' }`.
- In touch mode it returns the tile command of the first unused tile with the next expected letter.
- In keyboard mode it returns the letter command of the next expected letter.
- After `victory` it returns `null`.

### Views

- `view/scene.ts` exports `SCENE_MODELS` (the picked `MODELS_3D`), `SCALES`, `SCENE_LAYOUT`, `enemyPlace(distance)`, `avatarPlace`, and `buildScene(stage)` for the static ground and props, and `FLOOR_COVER` for Option B.
- `view/driver.ts` exports `TypingDuelPlayer`, `Presentation`, `Sfx`, `PlayerOptions`, `attachKeyboard`, and `requirePracticeInput`, in the Magic Defense driver shape.
- `TypingDuelPlayer` has the members `start()`, `dispatch(command)`, `pressKey(event: KeyEventLike)`, `destroy()`, `isBusy`, and `finished`.
- `PlayerOptions` holds `sim`, `story`, `seed`, `presentation`, `complete`, an optional `now`, and an optional `hint`.
- The shared handlers sit in `view/driver.ts`. The 3D view and the 2D view use one copy, and a Node test can reach it:
  - The key handler `pressKey(event)` classifies the key with `classifyKey`. It sends `setMode` first when `modeAfterKey` changes the mode, and then it sends the command. A `nonLatin` class sends nothing and shows the hint. The next accepted key hides the hint.
  - The hint seam is `PlayerOptions.hint(visible: boolean)`. The view passes `hud.showHint` and `hud.hideHint`.
  - The listener wiring `attachKeyboard(target, player)` adds one window `keydown` listener and sets `targetEditable` from the event target. It returns the function that removes the listener.
  - The practice-input guard `requirePracticeInput(input)` throws an error for a vocabulary array. It returns a valid `PracticeInput` as it is.
- The player never drops a command during an animation. It runs each command on the sim at once and plays the events in command order. A fast typist keeps every letter. Magic Defense ignores a tap while it is busy. Typing Duel does not.
- `Presentation` holds one method per event group: `showItem`, `showTray`, `markLetter`, `markRemoved`, `wordDone`, `attemptFailed`, `setback`, `restShow`, `itemSolved`, `combo`, `enemyDown`, `setMode`, `victoryShow`, `popup`, `sfx`, and `settle`.
- `Sfx` is `'pick' | 'correct' | 'wrong' | 'hit' | 'defeat' | 'victory' | 'combo'`.
- `view/hud.ts` owns the DOM HUD: the target text, the prefix marks, the tray buttons, the mode buttons, the hint line, and the courage line.
- `view/hud.ts` exports `TypingHud` with `showItem`, `showTray`, `setPrefix`, `showHint`, `hideHint`, `setCourage`, and `setMode` methods for the driver and the tests.
- `view/layout.ts` exports `tileTrayLayout(widthCssPx, heightCssPx, tileCount)` and `TURN_COVER_BELOW_CSS_PX = 380`.
- `tileTrayLayout` returns `{ tray: Rect; panel: Rect; scene: Rect; tilePx: number; gapPx: number; paddingPx: number; perRow: number; rows: number }` for the tray of the current word. `panel` is the top band, and `scene` is the area between the panel and the tray.
- At a 390 CSS px wide portrait tray the tile size is 40 CSS px, the minimum, with 6 CSS px gaps and 14 CSS px side padding: 8 tiles × 40 + 7 gaps × 6 = 362 CSS px, and 362 + 28 = 390 CSS px.
- A row holds at most 8 tiles, so 15 tiles take 2 rows of 8 and 7.
- A tray 436 CSS px wide or wider keeps 44 CSS px tiles with 8 CSS px gaps: 8 × 44 + 7 × 8 + 28 = 436 CSS px.
- Below 436 CSS px the tile stays 40 CSS px with 6 CSS px gaps, and `perRow` is `min(8, floor((width − 28 + 6) / 46))`. A 320 CSS px wide tray holds 6 tiles in a row.
- In portrait the tray top sits at 55 percent of the viewport height or lower. In landscape the panel, the scene, and the tray do not overlap, and the scene keeps 40 percent of the viewport height or more.
- `view/game.ts` exports `createGame(ctx)` and `interface TypingDuel3DTest` with `state()`, `dispatch(command)`, and `expectedLetter()`.
- `view2d/game.ts` exports `createGameConfig(ctx)` and `interface TypingDuel2DTest` with `state()`, `dispatch(command)`, `expectedLetter()`, and `busy()`.
- Both views throw an error when the input is a vocabulary array, not a `PracticeInput`. Both call `requirePracticeInput`.
- Both views wire the window `keydown` listener of FR-6 and remove it on destroy. Both call `attachKeyboard`.
- Both views dispatch `setMode` before a letter when `modeAfterKey` changes the mode. Both use `pressKey`.
- Both views show the switch-to-English hint for a `nonLatin` class and dispatch nothing.

### `manifest.ts`, `briefing.ts`, `strings.en.ts`

- `manifest.ts` exports `AVATAR_CLIPS_2D`, `ENEMY_CLIPS_2D`, `PROPS_2D`, `FILES_2D`, `MODELS_3D`, and `manifest`.
- `briefing.ts` exports `briefing(i18n, input)` in the Magic Defense shape.
- Briefing instructions use the keys `read`, `type`, and `tiles`, in that order.
- Briefing controls use `touch` (Tap / Tap the letter tiles) and `pointer` (Keyboard / Type the letters).
- `strings.en.ts` default-exports `{ typingDuel: { ... } }` with exactly these top keys: `title`, `pitch`, `subtitle`, `briefing`, `hud`.
- `briefing` holds `objective`, `instructions`, `controls`, `learningPreview`, `tip`, and `start`.
- `hud` holds `place`, `progress`, `courage`, `modeKeyboard`, `modeTouch`, `switchHint`, `wrong`, `combo`, `setback`, `backspace`, `mute`, `muted`, `unmuted`, `story`, `rest`, and `victory`.
- `rest` and `victory` each hold `title` and `text`.
- String values use `{name}` placeholders only where the code passes the value, as `progress` (`{current}`, `{total}`) and `courage` (`{courage}`, `{max}`) do.

## Input rules

One rule per review point F9. `core/input.ts` holds every rule except the DOM listener rule.
The views hold only the listener wiring.

- I-1 Capture: the views add one window `keydown` listener and remove it on destroy, as in Alchemists Synthesis (`onKey` in its `view/game.ts`).
- I-1: no hidden input element exists, so touch mode never opens the system keyboard.
- I-2 Editable guard: a key event from an input, textarea, select, or editable element is ignored.
- I-2: the view sets `targetEditable` from the event target tag and `contentEditable` state before it calls `classifyKey`.
- I-3 Composition: a key event with `isComposing` true is ignored, with no double letter and no attempt.
- I-4 Repeat and modifiers: `repeat`, `ctrlKey`, `metaKey`, and `altKey` events are ignored.
- I-5 Key source: only `event.key` decides; `event.code` never decides anything.
- I-6 Letter class: a one-character key in `a` to `z` or `A` to `Z` gives `{ kind: 'letter', letter: <lowercase> }`.
- I-7 Backspace class: `key === 'Backspace'` gives `{ kind: 'backspace' }`, before the length rules below.
- I-8 Space and long keys: `key === ' '` and every other multi-character key give `{ kind: 'ignore' }`.
- I-9 Non-Latin class: any other one-character key (a Thai letter, a digit, a punctuation key) gives `{ kind: 'nonLatin' }`.
- I-9: the view shows `hud.switchHint` for a `nonLatin` key and dispatches no command.
- I-9: a `nonLatin` key counts no attempt and never switches the mode.
- I-10 Free characters: spaces, punctuation, apostrophes, and digits in the target are shown and are never typed.
- I-10: capital letters in the target are shown and are never typed; the letter under a capital is free.
- I-10: `expectedLettersOf` therefore keeps only characters `a` to `z` (lowercase) from the token.
- I-10 example: `'Pip'` gives `['i', 'p']`, `"don't"` gives `['d', 'o', 'n', 't']`, and `'brave.'` gives `['b', 'r', 'a', 'v', 'e']`.
- I-10 example: the phrase `'comes near'` gives 9 letters, `c o m e s n e a r`, as one word item.
- I-11 Wrong letter unit: an entered letter (a keyboard letter or a tile tap) that differs from the next expected letter ends the attempt.
- I-11: a rejected key (ignored, non-Latin, a used tile, an unknown tile, Backspace at 0) ends no attempt.
- I-11: a right tile tap runs the same success and failure paths as a right keyboard letter, and its `letterEntered` names the consumed tile id.
- I-12 Tiles: the tray holds one tile per expected letter occurrence, plus exactly 3 distractors.
- I-12: distractor letters are distinct and outside the expected letter set of the current word.
- I-12: when the alphabet outside the expected letter set holds fewer than 3 letters, the tray holds fewer distractor tiles.
- I-12: the RNG draws the distractors from `abcdefghijklmnopqrstuvwxyz`, then shuffles the whole tray.
- I-12: repeated letters have one tile per occurrence, as the three `p` letters of `puppy` tiles.
- I-12: any unused tile with the next expected letter is a right tap; the tapped tile is consumed.
- I-12: a tap on a used tile or an unknown tile id is rejected and counts no attempt.
- I-12: a tap on a distractor tile ends the attempt under I-11.
- I-12: a tap on an unused tile with a letter of the current word at another position ends the attempt under I-11.
- I-13 Long words: the tray wraps at `TILE_ROW_MAX = 8` tiles per row; `trayRows` gives the row count.
- I-13: tiles keep a minimum size of 40 CSS px; at a 390 CSS px wide portrait tray the tile size is 40 CSS px with 6 CSS px gaps and 14 CSS px side padding, and a wider tray keeps 44 CSS px tiles with 8 CSS px gaps.
- I-13: 15 tiles take 2 rows at a 390 CSS px wide portrait tray.
- I-14 Mode switch mid-word: `setMode` keeps `prefix`, `attempts`, and every tile `used` flag.
- I-14: `modeAfterKey` switches touch to keyboard on a `letter` or `backspace` class only.
- I-14: the view dispatches `setMode` first, then the letter or backspace command, in that order.
- I-15 Backspace: Backspace removes the last prefix letter and frees the first used tile in tray order with that letter.
- I-15: Backspace in touch mode does not exist; the touch HUD shows no Backspace button.
- I-16 Sentence tokens: a token with no expected letter completes with no attempt and no tray.
- I-16: the sim skips such a token at token start and shows the next typable token.
- I-17 Case of input: an uppercase keyboard letter enters its lowercase letter under I-6.
- I-17: tile letters are lowercase; the HUD shows the target in its saved case.

### Input states and transitions

The input state has three forms. The union is `TypingInputState` of `core/types.ts`. The union
adds no new state field.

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

- The keyboard and the touch screen share one prefix and one tray.
- A right keyboard letter consumes the first unused tile with that letter, when one exists.
- A right tile tap consumes exactly the tapped tile.
- Backspace frees the first used tile in tray order with that letter.
- A failed attempt resets every tile to unused in the same order, with no new shuffle.
- A physical Backspace key switches touch mode to keyboard mode before it dispatches; the view dispatches `setMode` first, then the backspace command.
- The 3 distractor letters are distinct, and no distractor letter belongs to the letter set of the current word.
- The views remove the window `keydown` listener when the view is destroyed.
- One attempt is one try at one word, so a partial letter counts no attempt and a completed word counts one.

## Reuse

- Rules core shape: `src/games/magic-defense/core/types.ts`, `content.ts`, `sim.ts`, and `evidence.ts`.
- Seeded RNG and the sim loop: `createRng`, `Simulation`, `deepCopy`, `createRecorder`, and `createFixedStepLoop` in `src/apk3d/sim/`.
- Evidence and results: `practiceOf`, `toGameResults`, `toOutcome`, `countResponses`, and `classBossDamage` in `src/apk3d/contracts/`.
- Avatar in 3D: `playerBody` in `src/apk3d/stage/avatar.ts` and `roleHero` in `src/apk3d/avatar/launch.ts` through `SessionOptions.avatar`.
- Avatar in 2D: `playerFigure` in `src/apk3d/avatar/portrait-of.ts`.
- 2D kit pieces: `Card2D`, `StatusBar2D`, `banner`, `popup`, `Actor2D`, and `textureKeyOf` in `src/apk3d/view2d/`.
- Own scene pattern: `src/games/magic-defense/view/scene.ts` (`SCENE_MODELS`, `SCALES`, `SCENE_LAYOUT`, `buildScene`).
- Driver pattern: `MagicDefensePlayer` and `Presentation` in `src/games/magic-defense/view/driver.ts`.
- HUD pattern: `src/games/magic-defense/view/hud.ts` (status line, mute button, story button).
- Window keydown pattern: `onKey` in `src/games/alchemists-synthesis/view/game.ts`.
- Phone layout rules: section 9.1 of `docs/apk3d-cartridge.md`.
- Tile fit pattern: `src/games/rune-match/view/hud.ts` and `rune-match.css` (tile size and tray fit).
- Courage values: `MAX_COURAGE = 5` and `REST_COURAGE = 3` in `src/games/monster-encounters/core/quest.ts`, copied as TUNING values.
- QC player pattern: `playMagicDefense` in `scripts/apk3d-shot.ts`, with `BOTS` and `BOTS_2D` registration.
- Background bake: `scripts/apk2d-pack.ts`, as for `background.magic-defense`.

## Test cases

Every phase runs Red first, then Green.
A phase ends with its tests green.
Case ids name the row in the test file.
Helpers live in `tests/games/typing-duel/helpers.ts` only.

Helpers:

- `practiceWith(words, sentences)` builds a `PracticeInput` at level `A0` with id `saved`.
- `FIXTURE` holds words `brave`, `puppy`, `school`, `garden` and the sentence `Pip is brave.` with words `Pip`, `is`, `brave.`.
- `typeRight(sim)` dispatches the next expected letter as a `letter` command.
- `typeWrong(sim)` dispatches `wrongLetterFor(expected)` as a `letter` command.
- `tapRight(sim)` dispatches a `tile` command for an unused tile with the next expected letter.
- `playBotToEnd(sim)` runs `nextCommand` to the victory and returns every event.

### Phase 2 case ids (core and input)

`tests/games/typing-duel/rules.test.ts`:

- TD-R01 Normal start: first item is the first word, enemy `skeleton`, distance 6, courage 5.
- TD-R02 Normal right word: attempts 1, `correctFirstTry` true, `solved` true, next item shown.
- TD-R03 Error retype: a wrong letter ends the attempt, clears the prefix, moves the enemy to 5, and the retype solves with attempts 2.
- TD-R04 Sentence steps: a wrong word in a sentence moves the enemy in, the right word moves it back, and the sentence attempts count every word attempt.
- TD-R05 Sentence first try: attempts equal the typable token count and `correctFirstTry` is true.
- TD-R06 Setback keeps the item: 6 wrong attempts reach the avatar, courage drops to 4, the enemy resets, and the same item stays open.
- TD-R07 Rest at courage 0: the next reach after courage 1 rests to 3, with no victory and no game over.
- TD-R08 Cosmetic combo: the third first-try item fires one `comboFired`, the fourth fires none, and the score holds item points only.
- TD-R09 Round caps: 12 words and 10 sentences give 18 items, words first and 10 plus 8 by the caps.
- TD-R10 Auto tokens: a word with no lowercase letter leaves the round; a sentence token `OK.` counts no attempt.
- TD-R11 Victory: the last solve ends in `victory`, `current` is null, and the score matches solved items plus first-try bonuses.
- TD-R12 Rejected commands: letter, tile, and Backspace before start and after victory give `rejected` only; a repeated `start` gives `rejected` and changes no state.

`tests/games/typing-duel/input.test.ts`:

- TD-I01 Letter class: lowercase and uppercase keys give the lowercase letter.
- TD-I02 Backspace, space, and long keys: Backspace is its class; space, Shift, and Enter are ignored.
- TD-I03 Non-Latin class: a Thai letter, a digit, and a punctuation key give `nonLatin`.
- TD-I04 Ignored flags: repeat, composing, ctrl, meta, alt, and editable target each give `ignore`.
- TD-I05 Expected letters: `Pip`, `don't`, `comes near`, `brave.`, and `ABC` give the I-10 lists.
- TD-I06 Tray draw: one seed gives one tray; size is expected letters plus 3; distractors are distinct and outside the word set; a term with 24 or more distinct letters gives fewer than 3 distractors.
- TD-I07 Repeated letters: `puppy` gives a tray with three `p` tiles and one each of `u` and `y`.
- TD-I08 Wrong tile and tile completion: a distractor tap ends the attempt; a tap on an unused tile with a letter of the word at another position ends the attempt; a right tap consumes only the tapped tile; a tap that completes a sentence word gives `letterEntered` with the tile id, `wordCompleted`, and `tileTrayShown`; a tap that completes the item gives `letterEntered` with the tile id, `wordCompleted`, `itemSolved`, [`comboFired`], `enemyDefeated`, and then `itemShown` + `tileTrayShown` or `victory`.
- TD-I09 Used and unknown tiles: both taps are rejected with no attempt change.
- TD-I10 Backspace: one Backspace removes one prefix letter and frees one tile; at 0 it is rejected.
- TD-I11 Mode switch mid-word: the prefix and attempts survive `setMode`; `modeAfterKey` switches only on letter and Backspace.
- TD-I12 Tray rows: 0 tiles give 0 rows, 8 give 1 row, and 9 give 2 rows.

`tests/games/typing-duel/replay.test.ts`:

- TD-P01 Replay equality: one seed and the same mixed commands give the same events and snapshot through `createRecorder`.
- TD-P02 Seed effect on trays: the same word with seeds 7 and 8 gives different tray orders and the same round items.
- TD-P03 No time pressure: 100 `tick()` calls give no events and leave distance, courage, and prefix unchanged.

`tests/games/typing-duel/bot.test.ts`:

- TD-B01 Bot keyboard run: the bot reaches victory with every item solved first try.
- TD-B02 Bot touch run: the bot reaches victory by tile commands only after `setMode` to touch; the completion events of the last item hold the same order as a keyboard run.
- TD-B03 Bot ends: the bot returns `start` first and `null` after the victory.

### Phase 3 case ids (views, manifest, registry)

`tests/games/typing-duel/manifest.test.ts`:

- TD-M01 Manifest fields: every Manifest table value matches, with the picked Option B lists (11 models).
- TD-M02 Model bindings and budget: every `MODELS_3D` model binds from `packs`, `GAME_LOADS` holds the entry with `hero: false`, and budget errors are empty.
- TD-M03 Sprite files: `FILES_2D` equals the 29-file Option B list and holds no `background.magic-defense`.
- TD-M04 Catalog and briefing: the briefing has 3 instructions and both control rows, and every `hud` key resolves.
- TD-M05 Registry entry: `registry.ts` holds a playable `typing-duel` entry and its strings.

`tests/games/typing-duel/driver.test.ts`:

- TD-D01 Driver order: start, letters, solve, and victory call the presentation methods in event order.
- TD-D02 Driver setback and combo: a setback calls the hit and reset methods; a combo solve calls the combo method once.
- TD-D03 Completion once: the driver completes one time at the victory with `resultsOf` values.

`tests/games/typing-duel/scene.test.ts`:

- TD-S01 Scene models: `SCENE_MODELS` equals `MODELS_3D` and names no model outside the listed packs.
- TD-S02 Enemy places: `enemyPlace(6)` is left of `enemyPlace(3)`, which is left of `enemyPlace(0)`, and `enemyPlace(0)` is the avatar place.

`tests/games/typing-duel/views.test.ts`:

- TD-V01 Portrait tray: at 390 × 844 the tray sits in the lower area, the tile size is 40 CSS px with 6 CSS px gaps and 14 CSS px side padding, one row holds 8 tiles, and 15 tiles take 2 rows of 8 and 7.
- TD-V02 Landscape tray: at 844 × 390 the tray fits below the scene area with no overlap with the top panel rect.
- TD-V03 Turn cover line: height 379 shows the cover rule and height 380 does not.

## Acceptance criteria

- The core tests TD-R01 to TD-R12, TD-I01 to TD-I12, TD-P01 to TD-P03, and TD-B01 to TD-B03 pass.
- The view tests TD-M01 to TD-M05, TD-D01 to TD-D03, TD-S01 to TD-S02, and TD-V01 to TD-V03 pass.
- The full suite passes, including `tests/apk3d/contracts.test.ts` for the 29 current manifests.
- `tests/apk3d/pack-bindings.test.ts` and `tests/apk3d/budget.test.ts` pass with the new entries.
- No contract schema changes, so the monorepo kit check needs no new answer in this track.
- Forge QC plays full runs in both modes with `scripts/apk3d-shot.ts` (see the plan).
- Browser QC passes in 3D and in 2D on desktop with a keyboard.
- Browser QC passes in touch-landscape at 844 × 390 in tile mode.
- No page errors occur and no legacy model path loads in QC.
- The PM emulated-phone waiver of 2026-11-27 covers this game (D11); task TD-PHONE in the plan records the `scripts/apk3d-shot.ts` touch-landscape and keyboard runs as the phone evidence.
- `./measure/generate.sh` and `./measure/doctor.sh` exit 0.

## Out of scope

- The `memory` field and the memory cue tiers: a later track owns them (follow-up note in Decisions).
- The server side of memory: the monorepo session owns `userWordRecords` and `userSentenceRecords`.
- Audio and the `challenge` capability: a later track can add them.
- The monorepo port and the `qc/run.mjs` ALL-list entry: the PM request note in `docs/apk-port.md` owns them.
- Thai UI text: Daniel's gate owns it as a `[b]` line in the plan.
- New 3D assets and new asset sources: the look pick uses existing assets only.
- FSRS updates from the game: the games read state and record evidence only.
- Typing practice without saved items, for example a free typing course.
- Word-tile sentence mode: stage 1 uses letter tiles for every word.

## Review response

Review: `measure/runs/game_typing_duel_20261009/spec-review-71dc9ff6.json` (status fail, 5 Blockers, 9 Majors, 3 Nits).

| Finding | Answer in this revision |
| --- | --- |
| F1 own scene, look pick, models | FR-12 drops the shared stage; the Scene section lists three look options, the models, the clips, the packs, and the `riven_game_set_20261009` rows; a Phase 1 task makes the pick (orchestrator picks, PM can reverse; default Option A). D5. |
| F2 evidence fields and results contradiction | FR-10 drops cue kind and mode from the evidence (game-local `recordsOf` only); attempts, first-try, and solved follow D2; the worked example gives results, boss damage 6, practice list, and stars from the unchanged kit. D1, D2. |
| F3 cue rule incomplete | FR-4 and FR-5: stage 1 has the one fallback cue for every item (D1); items do not repeat; review and relearning wait in the follow-up note; the cue fields are `term`, `translation`, `definition`, `text`, and sentence `translation` (D6). |
| F4 round, combo, attempt unit | FR-1 fixes words then sentences as round items; FR-2 and the Round section fix one attempt as one word try; FR-8 fixes the streak at 3 with a cosmetic animation only; Constants fix the 10 and 8 caps. D3. |
| F5 speed, setback, replay, owner rule | FR-3 removes time: wrong attempts move the enemy, a setback costs courage and resets the enemy, the item stays open; courage reuses 5 and 3; `tick()` changes nothing, so replay needs the seed, the commands, and the initial mode (`options.mode`). D4. |
| F6 contract order | No contract change in this track (FR-5, D1); the memory request becomes a note for a later track after the monorepo adds the field. |
| F7 audio path | D6: no `challenge` capability and no audio in stage 1; FR-4 names the text cue fields and the no-audio row. |
| F8 manifest incomplete | FR-13 and the Manifest table list every field; levels are the four existing values; orientation is `any` with the 380 px turn cover; registry, `GAME_LOADS`, and pack-bindings entries are named. D7. |
| F9 input edge cases | The Input rules section gives one rule per point I-1 to I-17; `core/input.ts` is the one pure module; window keydown, `event.key`, free characters, tray rules, mode switch, and the wrong-letter unit each have a rule and a test. D9. |
| F10 constants and test cases deferred | The Constants table fixes every value (hits per enemy 1, combo streak 3, distractors 3, caps 10 and 8, courage 5 and 3, score 10 and 5); the Test cases section names TD-R, TD-I, TD-P, TD-B, TD-M, TD-D, TD-S, and TD-V cases. |
| F11 phase structure and file paths | D10: Red then Green in every phase; the Files section lists every create and change path; `core/input.ts` is named; view, driver, scene, manifest, and registry tests are named. |
| F12 QC and port tools in the monorepo | D10: Forge QC is `scripts/apk3d-shot.ts` with `playTypingDuel` in `BOTS` and `BOTS_2D`; touch-landscape checks are in the plan; the `qc/run.mjs` run, the ALL entry, and the port become one PM request note in `docs/apk-port.md`. |
| F13 Thai text gate | D8: English catalog only; one `[b]` line `deferred:thai Task <id>` in the plan; the track closes without Thai. |
| F14 reuse list | The Reuse section names the file and symbol for the core pattern, RNG, results, avatar, 2D kit, scene, driver, keydown, layout, tile fit, courage, QC player, and bake. |
| F15 counts loose | Purpose now says 29 current manifests and the 30th manifest; Acceptance names `tests/apk3d/contracts.test.ts`, the full suite, and the pack and budget tests; no contract change means no new kit-check answer. |
| F16 waits without owners | The plan marks the port `[b] deferred:reading-advantage-monorepo Task TD-PORT` and the Thai text `[b] deferred:thai Task TD-THAI`; the phone check is decided (D11): the 2026-11-27 waiver covers this game and task TD-PHONE records the shot evidence, with no `[b]` line. |
| F17 status line and family count | The plan status line reads `in_progress`; the Phase 1 task fixes the five-families sentence in `docs/apk-2d3d-program.md` (the table lists six, Typing Duel is the seventh per the roadmap). |

## Evidence

- Design document (Phase 1): `docs/game-typing-duel.md`
- Spec review response: `measure/runs/game_typing_duel_20261009/spec-review-71dc9ff6.json`
- Magic Defense rebuild (pattern and diagnosis): `measure/archive/game_magic_defense_rebuild_20261029/`
- Flashcard input track: `measure/archive/game_flashcard_input_20261004/`
- Game program: `docs/apk-2d3d-program.md`

## Path policy

Existing design, code, script, source, and output paths stay stable.
This track adds the game folder `src/games/typing-duel/`, the test folder `tests/games/typing-duel/`, and the design document.
This track changes no contract schema and no shared stage file.
