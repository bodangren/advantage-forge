# Magic Defense (2D and 3D): game design

Status: rebuilt 2026-11-27 (track `game_magic_defense_rebuild_20261029`). Source: the monorepo
cartridge `../reading-advantage-monorepo/packages/game-cartridges/src/magic-defense.ts` (and its
test) and the matching advantage-games originals. The look is the picked mockup "c2" (the PM
picked it on 2026-11-27): four castles in a row on a grass plain, a far ridge, a warm sunset.

## Contents

- [1. The game in one paragraph](#1-the-game-in-one-paragraph)
- [2. What stays from the legacy game](#2-what-stays-from-the-legacy-game)
- [3. What changes (owner rules)](#3-what-changes-owner-rules)
- [4. Rules (core)](#4-rules-core)
- [5. The scene](#5-the-scene)
- [6. Screens](#6-screens)
- [7. Models, sprites, and packs](#7-models-sprites-and-packs)
- [8. Commands](#8-commands)
- [9. Evidence of the rebuild](#9-evidence-of-the-rebuild)

## 1. The game in one paragraph

Skeleton mages stand on a far ridge. Each mage throws a fireball at a castle on the plain. The
fireball stops above its castle and shows a Thai meaning. The card offers English spell words for
the active fireball. The student taps the word with that meaning, and the student's avatar breaks
the fireball with a counter spell. A wrong word fails, and the fireball hits its castle. No timer
runs, so a fireball waits until the student answers.

## 2. What stays from the legacy game

| Legacy | Now |
| --- | --- |
| a falling missile carries a Thai meaning | a tag over each held fireball and the card show the meaning |
| choose the English answer from 3 choices | 3 spell words (2 in Helper mode) |
| 3 castles with 3 health each | 3 castles with 3 hearts each (2 castles in Helper mode) |
| a wrong answer hurts the target castle | the fireball hits its castle (-1 heart) |
| mana +10 per right answer; a full meter calls the storm | the same; the storm mends every castle |
| score 100 per right answer | coins: 10 per right word, +5 per word in a row, up to +25 |

## 3. What changes (owner rules)

- No game over and no timer. The legacy 60 s timer, the 8 s fall, the spawn timer, the
  castles-fallen defeat, and the typing mode are gone. When every castle has fallen, the heroes rest
  and the castles stand again with full hearts.
- The storm mends all castles and keeps the held fireballs.
- A failed spell word shuts for the same meaning, so a student cannot tap at random without limit.
  The right word never shuts. The meaning stays in play until the student casts the right word.
- A fallen castle is not a target again until the rest.
- Speed never gives XP. The score is coins.
- The game has its own scene. No file of the game imports the shared battle stage
  (`src/games/shared/battle/stage3d.ts` or `stage2d.ts`).

## 4. Rules (core)

- One deterministic core: `core/` (`createMagicDefense`). Replay of the same input, seed, options,
  and commands gives the same events and the same final state.
- Commands: `start`, `cast(choice)`, `storm`. The test hooks ignore a null or unknown command.
- Events: `waveAppeared`, `missileThrown`, `roundShown`, `cast`, `scored`, `castleHit`, `rest`,
  `stormCast`, `waveCleared`, `rejected`, `victory`.
- The state holds at most one missile above each standing castle. The core picks the active missile
  with the seeded random number generator. The card shows the choices for the active missile.
- A right word breaks the active missile. The next word of the run takes the free place above that
  castle. A wrong word takes one heart. When a castle falls, its meaning comes back above a
  standing castle.
- Waves of about 5 words (spread evenly). The mages fall at the end of a wave.
- Evidence: one `word` item per story word. `attempts` = spells chosen while the word was active;
  `correctFirstTry` = the first spell was the right word.
- Bot: `qc/bot.ts` plays a full run to `victory` from the state alone.

## 5. The scene

`view/scene.ts` holds the one layout that both views use (`SCENE_LAYOUT`, `placesOf`, `SCALES`).

| Part | Value |
| --- | --- |
| Castles | four places in one row, x from -2.85 to 2.85 m, on the grass surface (y = 0.1782 m, z = 0); the core has 3 (2 in Helper mode), spread over the row |
| Ridge | crest 2.2 m high, 5 m behind the castles (`hill-slope` pieces) |
| Mages | one on the crest behind each castle (`skeleton-mage`) |
| Student | the avatar stands in front of the castles, between two of them, feet on the grass surface |
| Missile | a fireball held 2.3 m over its castle |
| Camera | a side view: position (0, 1, 6.5), target (0, 0.85, 0), 38 degrees of view; it backs away on a narrow screen |
| Light | a sky from rose (`#e8605a`) to gold (`#ffb35a`) and a low gold sun (`#ffd27a`) behind the ridge |

The 2D view uses the same layout. The plain, the ridge, and the sky are one baked background
(`background.magic-defense`, 12 degrees, 64 pixels per meter, 896 by 522 pixels in
`primary-chibi-2d` 1.4.1). The castles, the mages, the fireballs, and the avatar are sprites on it.

## 6. Screens

- 3D (`view/game.ts`): the scene above. A tag over each held fireball shows its Thai meaning; the
  active fireball has a bright frame. The card holds the meaning and the spell buttons. The status
  bar shows the hearts of each castle, the wave, and the Storm button. A castle in ruins sinks and
  darkens until the rest.
- 2D (`view2d/game.ts`, `view2d/scene2d.ts`): Phaser on the same layout. The tag is a Phaser tag over
  the fireball with a named active badge, the spell buttons are on `Card2D`, and mute, storm, and
  story are native DOM buttons with catalog names and a 44 CSS-px minimum.
- One event driver (`view/driver.ts`) plays the core events for both views.
- The student's avatar casts the counter spell (the session avatar in 3D and in 2D; the avatar base
  when the session has none).

## 7. Models, sprites, and packs

- 3D models (`MODELS_3D`): `avatar-base`, `fireball`, `grass-ground`, `hill-slope`, `rampart`,
  `skeleton-mage`. The pack `missile-defense` holds all except `grass-ground` (pack `flight-land`).
- 2D files (`FILES_2D`): `background.magic-defense`; the stills `prop.rampart`, `prop.hill-slope`,
  `prop.grass-ground`; `fireball.fly`; `avatar-base.idle` and `.cast`; `skeleton-mage.idle`,
  `.attack`, `.hit`, and `.death`. The file `background.monster-encounters` is not used.
- The budget is 6 MB for the game (`GAME_LOADS` in `src/apk3d/contracts/model-pack.ts`).

## 8. Commands

```bash
timeout -k 30 600 node_modules/.bin/vitest run tests/games/magic-defense tests/apk3d/pack-bindings.test.ts tests/apk3d/budget.test.ts --maxWorkers=1
timeout -k 30 600 node node_modules/typescript/bin/tsc --noEmit
timeout -k 30 900 node --import tsx scripts/apk3d-shot.ts both --game magic-defense        # QC bot, 3D
timeout -k 30 900 node --import tsx scripts/apk3d-shot.ts both --game magic-defense --2d   # QC bot, 2D
timeout -k 30 900 node --import tsx scripts/apk3d-shot.ts both --game magic-defense --first        # one frame, 3D
timeout -k 30 900 node --import tsx scripts/apk3d-shot.ts both --game magic-defense --first --2d   # one frame, 2D
```

Run every heavy command through `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`.
To rebuild the models and sprites: `scripts/apk2d-sprites.ts <model>`, `scripts/demo-models.ts
<model>`, `scripts/apk3d-models.ts`, `scripts/apk2d-bake.ts magic-defense`, `scripts/apk2d-pack.ts`.

## 9. Evidence of the rebuild

The plan `measure/tracks/game_magic_defense_rebuild_20261029/plan.md` (Phase 2) records the exit
codes and the SHA-256 of each frame. The logs are in `out/logs/` of the Forge worktree.

- Tests: the view test command passes (the manifest, scene, pack-binding, and budget tests).
- Type check: the total of diagnostics does not rise; none is in the game.
- QC bot: `apk3d-shot.ts` plays a full run in both layouts, in 3D and in 2D. One wrong spell is cast
  on purpose and the storm is called. The run ends at the results screen with no page error and
  no diagnostic.
- Frames: one frame for each renderer is in `out/frames/`. The sheet `out/frames/compare-landscape.png`
  puts them beside Monster Encounters, Castle Defense, Archer's Revenge, and Paladin's Twin Soul.
  The scene of Magic Defense (a sunset plain) differs from the vault hall of the four other games.
- The three largest differences from the picked mockup `out/a28-mockups/1-magic-defense-c2.png`:
  1. The mockup puts the mages on the castles. The scene puts them on the far ridge (the spec).
  2. The mockup castle is a low, wide drum with crenels. The `rampart` model is a tall tower with a
     wall on one side.
  3. The mockup camera stands near the ground (a narrow band of grass, a large sun, clouds). The
     scene camera stands farther back (about 40 percent grass, a smaller sun, no clouds).
- The view hooks (`test.dispatch`, the 2D `dispatch`) ignore a null or a non-object command and
  every command while the player plays events. An unknown command type reaches the core, which
  returns no events.
