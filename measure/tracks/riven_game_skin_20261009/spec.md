# Riven Lands game skin delivery

## Purpose

Run the 28 student games in the Riven Lands skin for Reading Advantage. The games keep one rules core, one
three.js view, and one Phaser view. The pack changes only the models, the sprites, and the avatar pack.

## Owner decisions (2026-10-09)

- Scope order: the game set first, then the rest of the catalog by family.
- Game set: one track, `riven_game_set_20261009`, builds every asset that the 28 games and the avatar pack load (89 game rows, 142 avatar pieces, and the sunken vault). It comes after the base character and before the game skin and every family track. The family tracks build only the rows outside the game set.
- Base figure: about 1.6 m tall and 5 heads tall. Not chibi.
- Skeleton: the same bone, clip, and socket names as Chibi Quest. Only joint positions and proportions change.
- Track split: foundation tracks, the game set, and one production track per catalog family.
- Build work starts after the Primary Advantage cutover is complete. Track creation and planning may start now.

## Inputs

Every asset comes from `riven_game_set_20261009`: the game rows that the 28 game manifests load, the 2D actors and their
presets, the 142 avatar pieces, and the sunken vault. The base comes from `riven_base_character_20261009`. This track packages and
delivers them. It does not wait for the family tracks.

## Definitions

- `pack`: the skin id of the launch context, `chibi-quest` or `riven-lands`.
- `source pack`: a folder under `packs/` with its own sources and manifest, such as `packs/riven-lands/`.
- Do not use the bare word `pack` for both. Name the launch pack, the source pack, the APK model pack, the 2D sprite pack, or
  the avatar pack.

## Functional requirements

- FR-1: The model pack generator builds the eleven runtime packs (heroes, dungeon-monsters, folk, potion-shop, library-furniture, outdoor-props, mounts, flight-land, missile-defense, chapel, sunken-vault) from the Riven Lands sources with a pack id. The Chibi Quest files keep their paths. The model-pack format stays without a hash field (monorepo rule).
- FR-2: The 2D pack `secondary-riven-2d` holds every actor and clip that `primary-chibi-2d` holds, one to one (owner rule of 2026-10-06), with the Riven Lands presets.
- FR-3: The avatar pack of the Riven Lands base (`demo/public/avatar-pack/riven-lands/<version>/`) carries the base, the tint mask, the presets, and the ready pieces; `pack-version.ts` versions it per pack.
- FR-4: The launch context is the TypeScript interface `SessionOptions` (`src/apk3d/factory/types.ts`) plus the new contract file `src/apk3d/contracts/source-pack.ts` (`pack: 'chibi-quest' | 'riven-lands'`, default `chibi-quest`). The game code calls `stage.loader.modelPath(name)`. The host binds the pack at the one choke point (`src/host/main.ts`, `ModelLoader.fetchPacks`), and the 2D pack id comes from the source pack manifest `spritePackId`. The host refuses a present unknown pack with a diagnostic and never falls back (D5). No game code names a pack.
- FR-5: The per-game budget is the existing `MODEL_BUDGET` per skin: 6.0 MB total per game, 200 KB per set piece, and 600 KB, 16,000 triangles, and 512 px per character (`docs/apk3d-cartridge.md` section 7.3). The 4.0 MB first-load limit stays TD-21 and this track does not enforce it (D3).
- FR-6: The browser QC (`qc/run.mjs`, `--phone`, `--phone-landscape`) passes all 28 games in the Riven Lands skin in 3D and 2D. If `game_typing_duel_20261009` is complete when this track starts, the QC includes it too.
- FR-7: `scripts/apk-release.ts` and `scripts/monorepo-sync.ts` take the pack and release the Riven Lands packs to the monorepo for Reading Advantage (`apps/reading-advantage`). The monorepo session makes every monorepo change (owner rule of 2026-10-06). `docs/apk-port.md` records each difference.
- FR-8: The first game ships alone as the proof before the other 27. The default is Labyrinth (8 listed models plus the hero pack, the game of the avatar check in the app). The owner confirmation is not yet given. The default stands until Daniel answers (D2).

## Decisions

Defaults recorded on 2026-12-22 after the spec review; the owner may reverse each. D2, D3, and D5 sit in FR-8, FR-5, and FR-4.

- D1 model path rule: Riven Lands files live at `packs/<pack>/<id>/<version>`. Chibi Quest files keep their paths. A manifest has the `pack` key only for a non-default pack. The pack ids in `MODEL_PACKS`, `GAME_LOADS`, and the game manifests stay skin-neutral, so no game names a pack.

## Non-functional requirements

- The 2012 quad-core test machine and a 2020 laptop run the avatar bench at 30 fps or more with the Riven Lands base (TD-18 names the laptop).
- The Chibi Quest skin stays the default and stays unchanged in every check.

## Acceptance criteria

- One game, then all 28, run in the Riven Lands skin on the Forge demo page with no fallback diagnostic, no missing model, and no legacy model request.
- The 2D pack test proves one-to-one coverage against `primary-chibi-2d`.
- The budget test passes for every game with the Riven Lands packs.
- The release lands in the monorepo through the monorepo session, after the Primary deployment and outside any feature freeze.

## Out of scope

- The Reading Advantage app route, the launch context on the server, and the Reading Advantage progression (XP, GP, Guild Mode). The monorepo and a later progression track own them.
- Building the assets (`riven_game_set_20261009`).
