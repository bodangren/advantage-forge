# Pack layout: one Forge, several asset packs

Status: stage 1 approved by the owner on 2026-10-02. Riven Lands work is deferred until the Primary Advantage monorepo cutover is
complete. The cutover calendar (`../advantage-pr/08-strategy/product-strategy-2026-2027.md`): rehearsals on Oct 8 to 9 and Oct 12 to 13,
cutover on Oct 14 to 16 if rehearsal 2 passes, last date Oct 20. If the gate has not passed by Oct 20, Primary stays on the legacy
build for semester 2. Stage 2 (moving Chibi Quest) still needs separate owner approval.

## Why

The repository began as one asset tool with one look, Chibi Quest. It will also build Riven Lands. An asset pack is one visual
language (a skin) for the games. Chibi Quest targets primary students. Riven Lands targets secondary students (Reading Advantage,
grades 7 to 12). The hamlet mockups already use this idea: [one shared layout, two asset languages](./hamlet-mockups/README.md).
Each catalog component ID receives one Chibi Quest treatment and one Riven Lands treatment, with the same gameplay meaning.

## What is shared and what a pack owns

| Shared (one copy) | A pack owns (one copy per pack) |
| --- | --- |
| The SDF engine, mesher, baker, rigger, and `./forge` CLI (`src/`) | Asset sources (`assets/`) and equipment parts (`assets/parts/`) |
| The catalog IDs and scene blueprints (`docs/fantasy-world-*`) | Scene sources (`scenes/`) |
| The games, the host, and the APK shapes (`src/games/`, `src/host/`, `src/apk3d/`) | Reference designs and mockups |
| Review rubric and bars (7 and 7.5) | Review ratings (`character-reviews.json`) and the avatar catalog |
| Skeleton bone names, clip names, and equipment socket names | The base character, the equipment fit contract, and the color presets |
| Measure tracks, tools, and CI | The pack manifest, `pack.json` |

The shared skeleton is the key rule. If Riven Lands characters use the same bone, clip, and socket names, then the same clips,
the same games, and the same avatar composer work with both packs.

## Proposed layout

```
packs/
  chibi-quest/
    pack.json            id, audience, base character, fit contract, sprite pack id
    assets/              today's assets/ (moved in stage 2)
    assets/parts/        equipment parts, one folder per pack
    scenes/
    reference-designs/
    mockups/
    fit.md               today's docs/equipment-fit.md
    reviews.json
  riven-lands/
    pack.json
    assets/
    assets/parts/        equipment parts, one folder per pack
    scenes/
    reference-designs/
    mockups/
    fit.md               new: the Riven Lands base and fit contract
    reviews.json
out/<pack>/<asset>/      build output (today out/<asset>/)
```

The CLI takes a pack: `./forge render rogue --pack riven-lands`. The default pack is `chibi-quest`, so every existing command keeps
working. Catalog IDs stay the same in both packs. A source file has the same name in both packs (`cottage.ts`).

## Source pack terms

One Forge source tree is a source pack. A source pack holds asset sources, parts, scenes, and build outputs. The default source pack
is `chibi-quest`. A non-default source pack lives under `packs/<id>/`.

Three other pack meanings exist. A source pack is not an APK model pack. A source pack is not a 2D sprite pack. A source pack is not
the avatar pack.

| Other meaning | Where it lives |
| --- | --- |
| APK model pack | A manifest under `demo/public/packs/<id>/<version>/pack.json`. Its schema is `modelPackSchema` in `src/apk3d/contracts/model-asset.ts`. |
| 2D sprite pack | An id such as `primary-chibi-2d`. Riven Lands uses `secondary-riven-2d`. |
| Avatar pack | The output under out/packs/avatar/. |

The file `packs/<id>/pack.json` is a source pack manifest. The `modelPackSchema` does not parse a source pack manifest.

## Manifest schema

Each source pack has one manifest file. The file is `packs/<id>/pack.json`. The schema has five keys and no other keys. The
validator uses `.strict()`. An unknown key fails validation. A missing key fails validation. The validator is zod and lives in
`src/pack.ts`.

| Key | Type | Rule | `riven-lands` value |
| --- | --- | --- | --- |
| `id` | string | Matches `^[a-z0-9-]+$`. Equals the folder name. | `riven-lands` |
| `audience` | string | Is `primary` or `secondary`. | `secondary` |
| `baseCharacter` | string, minimum length 1 | Names the base character module. The file need not exist in stage 1. | `humanoid-kind` |
| `fitContractPath` | string, minimum length 1 | Names the fit contract file. | `packs/riven-lands/fit.md` |
| `spritePackId` | string | Matches `^[a-z0-9-]+$`. | `secondary-riven-2d` |

The `riven-lands` manifest holds this content:

```json
{
  "id": "riven-lands",
  "audience": "secondary",
  "baseCharacter": "humanoid-kind",
  "fitContractPath": "packs/riven-lands/fit.md",
  "spritePackId": "secondary-riven-2d"
}
```

The default source pack has a built-in manifest record. The record has the same five keys and types. No file holds the built-in
record in stage 1.

| Key | Built-in `chibi-quest` value |
| --- | --- |
| `id` | `chibi-quest` |
| `audience` | `primary` |
| `baseCharacter` | `avatar-base` |
| `fitContractPath` | `docs/equipment-fit.md` |
| `spritePackId` | `primary-chibi-2d` |

## Pack resolution

One resolver serves the CLI and the asset loader. The module is `src/pack.ts`. The resolver picks the source pack id in this order:

1. The `--pack` value, when a caller passes a string.
2. `FORGE_PACK`, when the environment value is not empty.
3. The default id `chibi-quest`.

An empty `FORGE_PACK` value counts as unset. A spaces-only value does not count as unset. The spaces-only value fails the id
pattern. An empty `--pack` value fails the id pattern. The resolver trims no id. An id matches `^[a-z0-9-]+$` only.

Three ids are reserved. The values are `packs`, `preview`, and `review`. The folders out/packs/, out/preview/, and out/review/ hold
the avatar pack output, the asset preview page, and the character review page. A source pack with a reserved id would place its build
output inside one of those folders. The resolver rejects a reserved id.

The known pack list holds the default id first. The list then holds each valid folder id in sorted order. A folder counts when
`packs/<id>/pack.json` exists. The list reads no manifest content.

## Output paths

The default pack writes to `out/<name>/` as today. A non-default pack writes to `out/<pack>/<name>/`. The function
`sourcePackOutDir(pack, outName)` builds the folder.

The output name joins the asset name, the wear pieces, and the pass words. The pass words are `capped`, `tucked`, and `reduced` in
that order. The join character is `+`. A non-default example is `out/riven-lands/avatar-base+knight-helm+capped/`.

The flat pass uses the pack output folder. The function `removeFlatFolder` keeps the present logic. The caller passes the pack output
folder as the outRoot argument. The function never follows a symlink. The function never removes the output root. The function never
removes a folder of another asset or pack.

## Parts and imports

A pack owns equipment parts under its assets folder. The default parts folder is `assets/parts/`. A non-default parts folder is
`packs/<id>/assets/parts/`.

A source imports an own-pack part with `./parts/<part>.js`. A Riven source in `packs/riven-lands/assets/` uses `./parts/<part>.js`.

A source imports a shared part of another pack by relative path. A Riven source imports a Chibi Quest part as
`../../assets/parts/<part>.js`. A Chibi Quest source imports a Riven part as `../packs/riven-lands/assets/parts/<part>.js`. Each
import uses the `.js` suffix form of the repository. No import alias exists in stage 1. No loader change serves a shared part
import.

A pack source has the same file name as the Chibi Quest counterpart. A pack source has the same catalog ID as the counterpart.
Catalog IDs stay the same in both source packs.

## Migration in two stages

1. **Stage 1: add, do not move.** `assets/` stays where it is and counts as the `chibi-quest` pack. Add `packs/riven-lands/` with its own
   `assets/`, `scenes/`, and `fit.md`. Add `--pack` to the CLI. No path that a caller depends on changes. This respects the AGENTS.md rule.
2. **Stage 2: move Chibi Quest.** After Riven Lands works, move `assets/` and `scenes/` to `packs/chibi-quest/`. Leave `assets` as a link
   or update every caller. This needs owner approval and a quiet repository (no other agent running).

I recommend stage 1 now. It gives the Riven Lands work a place at no risk to the 600 existing sources.

## Names at run time

- Sprite packs already carry a pack id (`primary-chibi-2d`). Riven Lands uses `secondary-riven-2d`.
- Model files in `demo/public/models/` need a pack folder (`models/<pack>/<name>.glb`) so two `cottage.glb` files do not collide.
  The host and each game pick the pack from the launch context. This touches every `loader.get(model(...))` call. Decide it in the
  game-platform track, not here.
- Provenance strings in the sprite pack, `advantage-forge/assets/x.ts`, become `advantage-forge/packs/<pack>/assets/x.ts` after stage 2.

## Scope tables that gain a pack column

`measure/scope-map.tsv`, `docs/avatar-catalog.tsv`, and `docs/character-reviews.json` track one status per catalog ID today. Each
needs a pack key (or one file per pack) so the same ID has a Chibi Quest status and a Riven Lands status.

## Riven Lands brief

### What is already decided

- The audience is secondary students (grades 7 to 12). The pack skins the games that run in Reading Advantage.
- The shared layout and gameplay meaning stay the same as Chibi Quest. Only proportions and surface treatment differ.
- Architecture: tall, narrow gables, heavy stone footings, exposed timber braces, dark slate roofs, rugged ground, gnarled trees,
  and muted earth colors (`docs/hamlet-mockups/README.md`).
- Characters: avoid chibi proportions, gore, and realistic horror detail. Use soft, color-matched edges and smooth shading. The
  face, ears, and key gear must read at 128 pixels (`reference-designs/riven-goblin-warrior-20260925/README.md`).
- Goblin warrior palette: olive skin, dark earth cloth, brown leather, and bronze metal.
- Existing references: `docs/hamlet-mockups/riven-lands-v2.png` and the Riven Lands goblin warrior turnaround.

### What differs from Chibi Quest and needs a decision

| Topic | Chibi Quest today | Riven Lands decision needed |
| --- | --- | --- |
| Base character | The chibi humanoid, about 1.0 m, head about 0.2 m radius | Proportions (head to body ratio), height in meters, and one base design |
| Equipment fit | Every piece is a scaled fit of the chibi base (`docs/equipment-fit.md`) | The same rule with a new base, in `packs/riven-lands/fit.md`. A new contract table, same slots |
| Skeleton | Rigid slots, knee bones, shared clips | Keep the same bone, clip, and socket names. Confirm with the owner |
| Color variants | Presets of eyes, hair, skin, and clothing | Same slots. Muted palettes for the presets |
| Sprites | 128 px, 8 directions | Confirm the same size and view |
| First batch | Not applicable | Which assets first. Suggestion: the hamlet components and its cast, because the mockup and the component list exist |
| Avatars and GP | Primary Advantage first | Later. The avatar track targets Primary first |

### Suggested first steps after approval

1. Build the Riven Lands base character and write `packs/riven-lands/fit.md`.
2. Build the hamlet components in the Riven Lands treatment from `components.tsv` and assemble the scene.
3. Port the goblin warrior from its turnaround as the first rigged character.
4. Review with the same rubric and bar.

## Owner answers of 2026-10-09

The owner answered questions 2 to 4 on 2026-10-09; the tracks are in `measure/riven-lands-roadmap.md`.

| Question | Answer |
| --- | --- |
| 2. Base character | About 1.6 m tall and 5 heads tall. Not chibi. Track `riven_base_character_20261009`. |
| 3. Skeleton names | The same bone, clip, and socket names. Only joint positions and proportions change. |
| 4. First batch | The game set (the rows the 28 games load, the 2D actors, the base, the avatar pieces), then the catalog by family. The hamlet is the first scene. |
| 5. First game | Open. Proposal: Labyrinth. Track `riven_game_skin_20261009` asks. |
| 1. Stage 2 | Open. Stage 1 is track `riven_pack_layout_20261009`. |

## Open questions for the owner (answer when Riven Lands starts)

1. Stage 1 is approved (2026-10-02) and deferred. Stage 2 needs a later decision.
2. Riven Lands base character: proportions and height?
3. Do Riven Lands characters keep the same bone, clip, and socket names?
4. First batch: the hamlet and its cast?
5. Which game runs first in a Riven Lands skin?
