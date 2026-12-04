# Paladin's Twin Soul (2D and 3D): game design

Status: chapel rebuild, 2026-12-03 (Phase 2 Green). Sources: the legacy files `paladinsTwinSoul*.ts`,
the monorepo cartridge `paladins-twin-soul.ts`, and the picked look `out/a28-mockups/2-paladins-twin-soul-c2.png`.
Track: `measure/archive/game_paladins_twin_soul_rebuild_20261029/`.

## 1. The legacy game

A space shooter. A formation of shades hangs above the paladin. A boss shade dives, captures the
paladin, and shows the target word. The paladin shoots the shade that holds the matching term and
frees the twin soul. Hits by diving shades cost health. Zero health is a defeat. XP had a speed bonus.

## 2. Rules (the core)

The core is `src/games/paladins-twin-soul/core`. It holds no view code and no timer.

- A wave shows one meaning (the Thai translation) and six shades. Helper mode shows four.
- Each shade carries an English term and one kind: `specter`, `wraith`, or `ghost`.
- The captor holds the term of the meaning. The core never tells the view which shade it is
  before a right strike (FR-7).
- A wrong strike fades its shade for the rest of the wave. A standing shade then dives, and
  courage falls by one. At zero courage the paladin rests and courage returns to 3.
- A right strike frees the soul. The other shades scatter and the next wave starts.
- Every word is one wave. All souls free is the win. Each freed soul is worth 100 points.
- Speed never counts. There is no game over.

## 3. Commands and events

Commands (`TwinSoulCommand`): `start` and `strike` with a shade id.

Events (`TwinSoulEvent`), in the order the core emits them for one `strike`:

| Strike | Events |
| --- | --- |
| wrong | `boltFired`, `shadeFaded`, `shadeDived`, then `rest` at zero courage |
| right | `boltFired`, `soulFreed`, `shadesScattered`, then `waveShown` and `captured`, or `victory` |
| unknown or faded shade | `strikeRejected` |

`start` emits `waveShown` and `captured` once. `TwinSoulPlayer` (`view/driver.ts`) plays the events
through a `Presentation`. Each view supplies its own `Presentation`.

## 4. The scene (picked look c2)

The scene is the inside of a gothic chapel, seen from a camera above the paladin's head that looks
slightly down (pitch about 15 degrees; `SCENE_LAYOUT.camera` in `view/scene-layout.ts`).

- The set (`view/scene.ts`, `CHAPEL_PIECES`): a stone floor, a back wall of five tiles, four tall
  stained-glass windows, five columns, two side arches, an altar with two candle clusters, and two
  wall sconces. The 3D view builds it with `buildScene`. The 2D bake builds the same set.
- The paladin is the student's avatar, at the bottom center. A session without an avatar shows the
  `avatar-base` model. When that model does not load, a neutral grey silhouette shows and the
  `apk3d/avatar-fallback` diagnostic fires.
- The shades float in two rows of three (`SCENE_LAYOUT.formation6`) or two rows of two
  (`formation4`). Each shade kind has its own model (`SHADE_MODEL`).
- A bolt flies from the paladin to the struck shade. A wrong shade fades. A diving shade moves to the
  paladin and returns to its place. Each free soul floats beside the paladin.

## 5. Layout

One column serves every playable size: the HUD band on top, the scene in the middle, and the prompt
card at the bottom. `computeLayout` in `view/layout.ts` is the only layout function. Both renderers
read it.

| Zone | Rule |
| --- | --- |
| HUD band | 56 px at 100 percent text, 100 px at 150 percent. Holds the status chips and the Story and Sound controls. |
| Scene | At least 0.55 of the height below the HUD. |
| Card | At most 0.45 of the height below the HUD. Width is the smaller of the viewport width minus 16 and 560 px, centered. |
| Cover | A landscape viewport below 480 px high shows the kit turn cover (`turnCoverBelow` in `index.ts`). The wave stays and resumes unchanged. |

Every shade has one native button (`button[data-shade-id]`) of 44 by 44 px. Its accessible name is the
English word, and the word shows below it. `data-shade-state` is `standing`, `faded`, or `diving`.
The DOM layer is `view/overlay.ts` (`ChapelOverlay`). Content text enters the DOM with `textContent`.

## 6. Renderers

- 3D (`view/game.ts`): three.js on the shared `Stage3D`. Each actor is placed from a slot of the scene
  rect: the view unprojects the slot through the live camera and sizes the actor in CSS px.
- 2D (`view2d/game.ts`, `view2d/scene2d.ts`): Phaser. The Phaser buffer has the size of the live layer,
  so one game px is one CSS px. The baked chapel (`background.paladins-twin-soul`) fills the canvas.
- Both views stop their loops at unmount. The 3D view removes its frame callback and the stage stops
  the render loop. The 2D view removes its listeners when the scene shuts down.

## 7. Models, packs, and files

- 3D models (`MODELS_3D` in `manifest.ts`): `altar`, `arch`, `avatar-base`, `bolt`, `candle-cluster`,
  `floor`, `ghost`, `pillar`, `soul`, `specter`, `stained-glass-window`, `torch-sconce`, `wall`, `wraith`.
- Packs: `chapel` (specter, wraith, stained-glass-window, bolt, soul), `dungeon-monsters`,
  `missile-defense`, `potion-shop`, and `sunken-vault`. The game loads 2.21 MB with `hero: false`.
- 2D files (`FILES_2D`): the baked background, four avatar clips, three clips for each shade kind,
  `bolt.fly`, and `soul.float`. The 2D pack is `primary-chibi-2d`.
- New Forge assets: `assets/soul.ts`. `assets/bolt.ts` gained a root bone and the `fly` clip.

## 8. Hooks and QC

The 3D hook is `window.__apk3dGame.test` and the 2D hook is `window.__apk3dView2d`. Both carry
`state()`, `dispatch(command)`, `busy()`, and `scene()`. `dispatch` plays through the player and
ignores `null`. `scene()` lists each shade with its box, the paladin, the souls, the bolt, and the diver.
The bolt record stays until the strike's whole event play ends.

`playPaladinsTwinSoul` in `scripts/apk3d-shot.ts` is the QC player. It strikes one wrong shade on
purpose, then every captor, and records the turn cover at 844 by 390.

Commands:

```
node --import tsx scripts/apk3d-shot.ts both --game paladins-twin-soul          # QC, 3D
node --import tsx scripts/apk3d-shot.ts both --game paladins-twin-soul --2d     # QC, 2D
node --import tsx scripts/apk3d-shot.ts both --game paladins-twin-soul --first  # one frame (add --2d)
node --import tsx scripts/apk2d-bake.ts paladins-twin-soul                       # bake the 2D chapel
```

## 9. Evidence

One `word` item per story word: `attempts` is the number of shades struck for that word, and
`correctFirstTry` is true when the first shade struck was the captor. `score` is the points.
`resultsOf` in `core/evidence.ts` builds it.

## 10. Screens

Frames of the rebuild, with their SHA-256, are in
`measure/runs/game_paladins_twin_soul_rebuild_20261029/frames/` (`SHA256.txt`). The comparison with
Magic Defense, Monster Encounters, Castle Defense, and Archer's Revenge is `compare-games.png`.
