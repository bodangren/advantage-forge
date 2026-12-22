# Phase 1 recount

Date: 2026-12-22. Source files: `src/games/*/manifest.ts`, `demo/public/assets/apk/primary-chibi-2d/v1/pack.json`, `docs/avatar-catalog.tsv`, `measure/tracks/riven_game_set_20261009/spec.md`.

## Counts

- Game rows in the spec: 89 (heroes 7, enemies 5, npcs 4, monsters 5, props 27, architecture 25, nature 15, equipment 1).
- Distinct models loaded by the game manifests: 99 over 30 manifests.
- Spec heroes that no manifest loads: adventurer, paladin, ranger (3).
- Loaded models outside the spec list: 13 (avatar-base, bolt, bookcase, fireball, ghost, hill-slope, rampart, skeleton-mage, soul, specter, stained-glass-window, vial, wraith).
- 2D pack: 435 files, 32 actor names, 21 presets on 7 actors.
- Avatar catalog ready rows: 165 (the spec says 142). Not ready: {"excluded":7}.
- Sunken vault scene: present at `scenes/sunken-vault.ts`.

## Differences

| Item | Spec | Source today | Detail | File |
| --- | --- | --- | --- | --- |
| game rows | 89 | 99 loaded (+13) | the spec lists 86 loaded models and 3 heroes for the 2D pack only. The manifests load 99 distinct models. 13 loaded models are not in the spec: avatar-base, bolt, bookcase, fireball, ghost, hill-slope, rampart, skeleton-mage, soul, specter, stained-glass-window, vial, wraith. The 3 heroes are not loaded, as the spec says. | `src/games/*/manifest.ts` |
| game manifests | 28 | 30 | 30 game manifests declare MODELS_3D. The spec says 28 games. | `src/games/*/manifest.ts` |
| avatar pieces | 142 | 165 | the spec slot table sums to 142 and names 10 slots. The catalog has 165 ready rows. Rows in slots outside the spec table: accessory 10, tool 13. | `docs/avatar-catalog.tsv` |
| 2D pack | no count in the spec | 435 files, 32 actors, 21 presets on 7 actors | the spec names presets only. The pack holds 435 files over 32 actor names and 7 preset actors. | `demo/public/assets/apk/primary-chibi-2d/v1/pack.json` |

## Slots of the ready avatar rows

| Slot | Ready rows | In the spec table |
| --- | ---: | --- |
| mainhand | 72 | 72 |
| offhand | 26 | 26 |
| head | 25 | 25 |
| tool | 13 | no |
| accessory | 10 | no |
| chest | 5 | 5 |
| hair | 4 | 4 |
| back | 3 | 3 |
| hands | 3 | 3 |
| feet | 2 | 2 |
| shoulders | 1 | 1 |
| waist | 1 | 1 |
