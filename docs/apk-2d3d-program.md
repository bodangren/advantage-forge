# The APK 2D and 3D program

> Measure owns execution status. See the [track crosswalk](../measure/plan-crosswalk.md).
> This document retains its original design and historical notes.

Status: plan, 2026-09-28. Owner goal (verbatim): "1. to create 2D fallbacks (old hardware) for all
games using the sprites we have created from the 3D assets. 2. I want us to start porting the 3D
games into the monorepo with the new 3D APK platform. 3. I want to completely rewrite all current
2D game cartridges as both 2D and 3D (improve gameplay and logic while you're at it)."

Owner decisions (2026-09-28):
- Every game is APK-compliant. The 2D view is Phaser (the APK's 2D engine, 4.2.1).
- The monorepo is alpha except the www site. Find the blast radius of each change (tests and
  `repo-graph`) and fix it. No other agent works in the monorepo.
- One design language for 2D and 3D: forge sprites first; legacy PNGs (advantage-games) or
  EvlGames assets only when necessary; legacy map backgrounds are inspiration for maps.
- The order of the games is ours to choose.
- Roles: Fable does the hardest backend work (platform, contracts, rules cores, the monorepo
  port); Claude does the views (2D and 3D), sprites, game design, and QC.

## The shape

One game = one rules core (a `Simulation`) + a 3D view (three.js, `createGame`) + a 2D view
(Phaser, the APK `createGameConfig`). The device check picks 3D when the device can run it and
2D otherwise; a player setting can force 2D. Both views read the same core and the same catalog.

## Phases

| Phase | Work | Owner |
| --- | --- | --- |
| A | Platform: the dual-renderer cartridge (2D Phaser path beside 3D), the standalone Phaser factory, 2D sprite packs in the APK asset format, the renderer choice; task 11 (Monster Encounters core as a `Simulation`), task 13 (model packs, without new hash fields: monorepo hashing policy), task 20 (`docs/apk-port.md` with the repo-graph blast radius) | Fable |
| A' | The forge sprite pipeline for 2D: characters (exists), props and floor tiles at the same camera, packed as Phaser sprite sheets | Claude |
| B | 2D views for the six 3D games (Potion Rush first) | Claude |
| C | Port the platform and Potion Rush (2D + 3D) into the monorepo as the pattern | Fable (platform), Claude (views, QC) |
| D | The other games: each rewritten as core + 3D view + 2D view, then ported; tested, committed, pushed one game at a time | Fable (cores), Claude (design, views) |

Phase A progress (2026-09-28, Fable): the dual-renderer contract, the renderer choice, the
standalone Phaser factory and mounter, the 2D asset contract (APK copies), task 11, task 13
(model packs without a hash field), and `docs/apk-port.md` are done; see the "Dual renderer"
section of `docs/apk3d-cartridge.md`. The host UI wiring (renderer setting, 2D editions) is
Claude's, with the first 2D view.

Phase A' and the host wiring are done (2026-09-28). The 2D art is one APK sprite pack,
`primary-chibi-2d` (98 files, 4.5 MB): 16 characters and 7 props rendered by the forge at one
camera (elevation 45 degrees, 64 px/m; `scripts/apk2d-sprites.ts`), and 4 game backgrounds baked
from the 3D set code (`scripts/apk2d-bake.ts`), packed by `scripts/apk2d-pack.ts`. The kit has
2D helpers in `src/apk3d/view2d/` (projection, sheets, `Actor2D`, HUD pieces). The host mounts
either renderer through `createCartridgeMounter`: a "2D mode (older phones)" setting or
`?renderer=phaser` forces 2D, and a device without WebGL2 gets no 3D stage and plays in 2D. QC:
`scripts/apk3d-shot.ts --2d`.

Phase B is done (2026-09-28): all six games have a 2D view. Each QC run in 2D uses real input on
the canvas: a touch drag (Potion Rush, the arena games), a tap on a gate tag (Dragon Flight), and
taps on the challenge card for every answer (Monster Encounters). Known limits of Phase B: the
2D sprites showed each hero's default look only. A device without WebGL2 got the selector on a
plain background. The track `game_2d_parity_20260928` (2026-12-03) removes both limits for the
20 hero games and the selector. The remaining limits are in "Fallback limits" below.

## 2D look and lobby parity (design contract, track `game_2d_parity_20260928`)

This section states the agreed behavior. Each item names the code it rests on. Items marked
"built" changed behavior in this track (done 2026-12-03); the rest states what the code did before.

Hero roster in 2D. Only the 20 games whose 2D view calls `shownHero` list six heroes in 2D.
Built: their manifests set `HEROES_2D` to all six heroes of `MODEL_PACKS.heroes`
(`src/apk3d/contracts/model-pack.ts:33`), and `FILES_2D` carries the six heroes' default clips.
The battle stage party stays at three heroes (`HEROES` in `src/games/shared/battle/stage2d.ts:19`,
three places in `HALL.party`), and the party keeps the default looks. The nine
manifests without `HEROES_2D` keep their current behavior. Seven show the fixed three-hero
party with the student figure (`partyPlayer2D`); devourer-slime and dragon-flight show fixed
non-hero casts with no hero choice.

Preset to sprite key. Presets stay out of `FILES_2D`. `Actor2D` gains one option, `preset` (the
chosen look; absent or `default` means the default sheets). The option builds each key with
`spriteSheetId` (`src/apk3d/contracts/model-pack.ts:60`) and uses `<hero>.<clip>` when the
preset sheet is missing from `edition.bindings`. A missing sprite shows the default look. It
never shows a blank figure. A new module `src/host/edition-2d.ts` exports `presetBindings(pack, required, hero, look)`.
It takes the 2D pack (`AssetPackManifest`), the required file ids, the chosen hero, and the
chosen look. It returns the extra bindings (`Record<string, SemanticBinding>`). It reads the
clips from the `<hero>.<clip>` ids in `requiredAssetBindings`. It binds
`spriteSheetId(hero, clip, look)` for the chosen hero, only when the look is not `default`.
`edition2dOf` (`src/host/main.ts:158`) calls it and merges the result over the required
bindings. Only the chosen preset files load. Each view adds those keys to its
`needed` list. Its `id.split('.')` filter strips the `@preset` part before the `HEROES_2D` check,
so `<hero>@<preset>` still counts as a hero model. The views use the look in two forms. In 15
views, the hero is an `Actor2D`, and the view passes `preset` to it. In 5 views (dragon-rider,
griffin-riders-escape, griffin-sky-joust, gryphon-patrol, and spellweavers-run), the view draws
the hero sprite directly. These views build the sheet id with `spriteSheetId` in `heroSheet`, and
`heroSheet` uses the default sheet when the preset sheet is not bound
(`src/games/spellweavers-run/view2d/game.ts:63`, `:161-164`). New code is only the fallback and the host binding. Red tests target them, not the
existing key form.

2D load size. Only the chosen hero and its one preset load: `FILES_2D` holds default clips,
and the host binds only the chosen preset files. A Red unit test sums the whole `FILES_2D` of
each `shownHero` game with six default heroes against `manifest.budget.firstLoadBytes` (Potion
Rush: 2.54 MB against 4 MB). The guard protects old phones.

Selector without WebGL2. Before the track, the selector showed its full DOM over a top scrim (22 percent)
above the `--night` body background (`src/host/host.css`, `.selector`;
`src/apk3d/hud/theme.css:50`). Built: when the stage is null, the host sets a still backdrop
from the pack root, `spritePackRoot('primary-chibi-2d')` plus `backgrounds/monster-encounters.png`,
and JavaScript sets the URL (a static CSS `url()` cannot use the `./` base). The image shows
behind the selector only: a class on the `.app` element, set while the selector screen shows
and removed on other screens, scopes it. It is covered and centered. If the image fails to load, the
selector keeps its current scrim look.

Renderer setting in both presentations. Existing behavior: the host already forces `phaser` for
`FORCE_2D || choice.flat` (`src/host/main.ts:322`) and saves `flat` under the `chibi-quest` key.
The host never calls `chooseRenderer`. The track added tests only. The 2D-mode toggle stays in
the no-WebGL2 selector and shows the saved value (checked when the student chose 2D, else
unchecked). It is never disabled.

Visual review (done 2026-12-03). Screenshots of the selector in both presentations and of one 2D game
with a non-default look, at 390x844, 320x568, 844x390, and 1280x720.

Fallback limits (2026-12-03). The review evidence is in `measure/runs/game_2d_parity_20260928/`:
`frames-p3/`, `frames-ux1/`, `ux-a7ecbdee/`, and `ux-0f892607/` (screenshots at 390x844, 320x568,
844x390, and 1280x720). The track accepts these limits:

- A look can differ only a little from the default. In the `champion` knight preset, the eyes,
  the hair, and the clothing use the default colors. Only the skin slot changes, from fair to
  brown (`assets/knight.ts:155-165`). The frames show a slight difference from the default knight
  (`frames-p3/potion-rush-look-1280x720.png` and `frames-p3/potion-rush-default-1280x720.png`).
  The `warden` look changes all four slots and is clearly different
  (`ux-a7ecbdee/390x844-potion-warden.png` and `ux-a7ecbdee/390x844-potion-default.png`). Five games
  draw the hero directly. Four of them show a small mounted rider, so a look is harder to see
  (`ux-a7ecbdee/390x844-gryphon-warden.png`). Spellweavers Run shows a wizard on foot.
- The battle party keeps the default looks. The three party heroes of the battle stage do not wear
  the chosen look.
- Potion Rush keeps a small landscape frame after a rotation to portrait
  (`ux-a7ecbdee/844x390-potion-warden.png`). This limit existed before the track.
- The accessibility tree does not identify the chosen look as selected. The Phaser canvas has no
  name. These limits existed before the track.
- The missing-pack gate without WebGL2 shows a device message, not a delivery error. This limit
  existed before the track.
- At 320 px the level row wraps. The "A2 Coming soon" chip sits alone on a second row
  (`frames-ux1/selector-still-320x568.png`, `ux-0f892607/320x568-selector-still.png`). The
  390x844, 844x390, and 1280x720 layouts did not change.

## Tracker

| Game | Core | 3D view | 2D view | In the monorepo |
| --- | --- | --- | --- | --- |
| Monster Encounters | done (task 11, 2026-09-28) | done | done (2026-09-28): the vault hall baked with the battle's cutaway; `Card2D` for choices, sentence order, and feedback | |
| Potion Rush | done | done | done (2026-09-28): 480-wide canvas at the screen aspect, real touch drag in QC | |
| Dragon Flight | done | done | done (2026-09-28): a vertical scroller at the shared camera, land props in the 3D view's chunks | |
| Dungeon Liberator | done | done | done (2026-09-28): shared `Arena2D` camera, `Joystick2D`, word panel | |
| Devourer Slime | done | done | done (2026-09-28): the view zooms out as the slime grows | |
| Hero vs. Zombie (wizard-vs-zombie) | done | done | done (2026-09-28): night tint on sprites, dawn light, Blast ring | |
| 2D look and lobby parity (track `game_2d_parity_20260928`, 2026-12-03) | | | done: six heroes in the 20 hero games, the chosen look in 2D, a still selector backdrop without WebGL2 | |
| abyssal-well, alchemists-synthesis, archers-revenge, astral-mage, castle-defense, dragon-rider, enchanted-library, griffin-riders-escape, griffin-sky-joust, gryphon-patrol, haunted-library, labyrinth-goblin-king, magic-defense, paladins-twin-soul, realm-carver, rpg-battle, rune-forge-chamber, rune-match, shadow-gate-dungeon, sorcerer-ziggurat, spellweavers-run, storm-castle-tower, village-guardian | | | | legacy 2D |

## Phase D order (by mechanic family)

The legacy games fall into six families. Each family shares one 3D stage and one 2D kit piece,
so the order builds a family's first game, then its neighbors, which reuse the view code. The
rules change the same way in every rewrite: no timer that decides a result, no game over (a
setback is courage or a rest), speed never gives XP, and one evidence item per story item.
Typing Duel is the seventh family, a new one: the student types the saved word.

| Order | Family | Games (legacy id) | Shared pieces |
| --- | --- | --- | --- |
| 1 | Battle and board: a word decides a hero's action | rune-match (design done, core in progress), rpg-battle, paladins-twin-soul | the Monster Encounters stage, `Card2D` |
| 2 | Arena: steer a hero, reach words in sentence order | labyrinth-goblin-king, astral-mage, village-guardian, haunted-library, realm-carver, shadow-gate-dungeon | the arena helpers of `src/apk3d/sim`, `Arena2D`, `Joystick2D` |
| 3 | Flight and run: choose a lane or a gate while the world scrolls | spellweavers-run, griffin-sky-joust, gryphon-patrol, dragon-rider, griffin-riders-escape, magic-defense | the Dragon Flight scroller and land plan |
| 4 | Aim and shoot: point at the right word | archers-revenge, abyssal-well | a new aim control (drag to aim, release to shoot) |
| 5 | Build and climb: place or climb words in order | alchemists-synthesis, enchanted-library, rune-forge-chamber, sorcerer-ziggurat, storm-castle-tower | the Potion Rush sorting pattern |
| 6 | Tower defense: place defenders against waves | castle-defense | a new placement control and wave scheduler |
| 7 | Type and strike: the student types the saved word | typing-duel (new, track `game_typing_duel_20261009`) | an own scene, letter tiles, and the window keydown listener |

A family's first game needs a design (Claude), a core (Fable), and both views (Claude); the next
games of the family need a design and a core, and their views reuse the family's pieces.
