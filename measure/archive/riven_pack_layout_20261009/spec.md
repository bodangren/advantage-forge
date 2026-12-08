# Riven Lands pack layout (stage 1)

## Purpose

This track gives Riven Lands a source pack home in this repository.
The track moves no existing path.
The track executes stage 1 of `docs/pack-layout.md`.
The owner approved stage 1 on 2026-10-02.
This track takes over Phase 5, task 1 of `repo_rename_advantage_forge_20261002`.
The Primary Advantage cutover finished on 2026-10-20.
The cutover evidence is in `../advantage-pr/08-strategy/product-strategy-2026-2027.md` line 183.
The same date is in `measure/archive/apk_monorepo_sync_workflow_20261020/plan.md` line 81.
The start gate is met.

## Terms

The term **source pack** means one Forge source tree.
A source pack holds asset sources, parts, scenes, and build outputs.
The default source pack is `chibi-quest`.
A non-default source pack lives under `packs/<id>/`.

A source pack is not an APK model pack.
An APK model pack uses `modelPackSchema` in `src/apk3d/contracts/model-asset.ts`.
An APK model pack manifest lives under `demo/public/packs/<id>/<version>/pack.json`.
The file `packs/<id>/pack.json` is a source pack manifest.
`modelPackSchema` does not parse a source pack manifest.

A source pack is not a 2D sprite pack.
A 2D sprite pack uses an id such as `primary-chibi-2d`.
Riven Lands uses the sprite pack id `secondary-riven-2d`.

A source pack is not the avatar pack.
The avatar pack lives under `out/packs/avatar/`.

Each pack key has one named meaning in this specification:

| Pack key | Meaning |
| --- | --- |
| `pack` column in `measure/scope-map.tsv` | The scope row source pack id |
| `id` key in `packs/<id>/pack.json` | The source pack id in the manifest |
| `source_pack_counts` key in `measure/generated/asset-inventory.json` | Source counts per source pack |
| `packs/<id>/reviews.json` | One review file for one source pack |
| `packs/<id>/avatar-catalog.tsv` | One avatar catalog file for one source pack |

## Owner decisions (2026-10-09)

- Scope order: the game set first, then the rest of the catalog by family.
- Base figure: about 1.6 m tall and 5 heads tall. Not chibi.
- Skeleton: the same bone, clip, and socket names as Chibi Quest. Only joint positions and proportions change.
- Track split: foundation tracks plus one production track per catalog family.
- Build work starts after the Primary Advantage cutover. The cutover is complete.

## Orchestrator decisions (2026-12-06)

- D1: This specification uses the term source pack as defined above.
- D2: Chibi Quest stays the default source pack at the repository root.
- D2: The default source pack has no `pack.json` file in stage 1.
- D2: The default source pack moves no file in stage 1.
- D3: A non-default source pack mirrors the root layout.
- D3: Parts live in `packs/<id>/assets/parts/`.
- D4: One module `src/pack.ts` holds the schema and the resolver.
- D4: The CLI and the asset loader use the one resolver.
- D4: Non-TypeScript tools read resolved paths from `./forge pack-paths`.
- D5: Acceptance uses only the `pack-smoke` source.
- D6: The link removal needs the deletion gate of Daniel.
- D7: This specification records the met start gate and the correct generator files.

## Orchestrator decisions (2026-12-07)

- D8: The reserved source pack ids are `packs`, `preview`, and `review`. The three fixed folders share the out/ namespace.
- D9: The FR-6 table holds fourteen tools and the `forge check` command. The wording follows the spec review nit F18.

## Functional requirements

### FR-1 Layout and the source pack manifest

`packs/riven-lands/` exists after this track.
The folder holds the files in the table below.

| Path | Content |
| --- | --- |
| `packs/riven-lands/pack.json` | The source pack manifest in the schema below |
| `packs/riven-lands/assets/pack-smoke.ts` | The one smoke source for acceptance |
| `packs/riven-lands/assets/.gitkeep` | An empty file that keeps the folder in git |
| `packs/riven-lands/assets/parts/.gitkeep` | An empty file that keeps the folder in git |
| `packs/riven-lands/scenes/.gitkeep` | An empty file that keeps the folder in git |
| `packs/riven-lands/mockups/.gitkeep` | An empty file that keeps the folder in git |
| `packs/riven-lands/reference-designs/README.md` | Links to the existing reference material |
| `packs/riven-lands/fit.md` | A stub that points to the base character track |
| `packs/riven-lands/reviews.json` | The exact content `{}` plus one newline |
| `packs/riven-lands/avatar-catalog.tsv` | The header line of `docs/avatar-catalog.tsv` plus one newline |

The `fit.md` stub states two facts.
The stub states that `riven_base_character_20261009` owns the real contract.
The stub states that `docs/equipment-fit.md` holds the Chibi Quest contract.

The resolver needs no empty folder for a valid pack.
A valid pack needs a valid `pack.json` file only.
The keep files serve git and the scaffold only.

The `pack-smoke.ts` source stays in git.
The source has the exact name field `pack-smoke`.
The source builds one box body with `k.body`.
The box is 0.4 m on each side.
The box centre is at `[0, 0.2, 0]`.
The box bottom stands on the ground plane.
The source has no skeleton and no animation.

The manifest validator is zod.
The validator lives in `src/pack.ts`.
Zod is a dev dependency in `package.json` today.
The contracts in `src/apk3d/contracts/` use zod in the same way.

The manifest schema has five keys and no other keys.
The schema uses `.strict()`.
An unknown key fails validation.
A missing key fails validation.

| Key | Type | Rule | `riven-lands` value |
| --- | --- | --- | --- |
| `id` | string | Matches `^[a-z0-9-]+$`. Has at most 64 characters. Equals the folder name. | `riven-lands` |
| `audience` | string | Is `primary` or `secondary`. | `secondary` |
| `baseCharacter` | string, minimum length 1 | Names the base character module. The file need not exist in stage 1. | `humanoid-kind` |
| `fitContractPath` | string, minimum length 1 | Names the fit contract file. | `packs/riven-lands/fit.md` |
| `spritePackId` | string | Matches `^[a-z0-9-]+$`. Has at most 64 characters. | `secondary-riven-2d` |

The manifest file is a regular file of at most 65536 bytes (64 KiB).
The resolver refuses a larger file and any entry that is not a regular file.
The text of a manifest error holds no key name and no value of the file.
Each text is a fixed sentence with no control character.
The detail is the text after the colon, without the final period.
The detail has at most 200 characters.
A longer detail is cut, and the suffix ` (truncated)` counts in the 200 characters.
The id mismatch text is the one exception: it names both ids.
The resolver reads the file through one file descriptor: open, fstat, and a read of at most 65536 bytes plus one.

The exact `riven-lands` manifest content is:

```json
{
  "id": "riven-lands",
  "audience": "secondary",
  "baseCharacter": "humanoid-kind",
  "fitContractPath": "packs/riven-lands/fit.md",
  "spritePackId": "secondary-riven-2d"
}
```

The default source pack has a built-in manifest record.
The record has the same five keys and types.
No file holds the built-in record in stage 1.

| Key | Built-in `chibi-quest` value |
| --- | --- |
| `id` | `chibi-quest` |
| `audience` | `primary` |
| `baseCharacter` | `avatar-base` |
| `fitContractPath` | `docs/equipment-fit.md` |
| `spritePackId` | `primary-chibi-2d` |

### FR-2 The resolver, the loader, and the CLI option

One module holds the schema and the resolver.
The module is `src/pack.ts`.
The CLI and the asset loader use the one resolver.
No tool copies the resolution logic.

The module exports the symbols in the table below.
Signatures use TypeScript types.

| Export | Signature |
| --- | --- |
| `DEFAULT_PACK_ID` | `export const DEFAULT_PACK_ID = 'chibi-quest'` |
| `PACK_ID_PATTERN` | `export const PACK_ID_PATTERN = /^[a-z0-9-]+$/` |
| `RESERVED_PACK_IDS` | `export const RESERVED_PACK_IDS: ReadonlySet<string>` |
| `sourcePackManifestSchema` | `export const sourcePackManifestSchema = z.object({...}).strict()` |
| `SourcePackManifest` | `export type SourcePackManifest = z.infer<typeof sourcePackManifestSchema>` |
| `DEFAULT_SOURCE_PACK` | `export const DEFAULT_SOURCE_PACK: SourcePackManifest` |
| `ResolvedSourcePack` | `export interface ResolvedSourcePack { ... }` (fields below) |
| `REPO_ROOT` | `export const REPO_ROOT: string` |
| `findRepoRoot` | `export function findRepoRoot(startDir: string): string` |
| `checkPackId` | `export function checkPackId(id: string): void` |
| `listKnownPackIds` | `export function listKnownPackIds(rootDir?: string): string[]` |
| `resolveSourcePack` | `export function resolveSourcePack(requestedId?: string, rootDir?: string, env?: Readonly<Record<string, string \| undefined>>): ResolvedSourcePack` |
| `sourcePackOutDir` | `export function sourcePackOutDir(pack: ResolvedSourcePack, outName: string): string` |
| `removeFlatFolder` | `export function removeFlatFolder(flatDir: string, outRoot: string): void` |

`RESERVED_PACK_IDS` holds three ids: `packs`, `preview`, and `review`.
The folder `out/packs/` holds the avatar pack output today.
The folder `out/preview/` holds the asset preview page.
The folder `out/review/` holds the character review page.
A source pack with one of these ids would collide with that output.

`ResolvedSourcePack` has eleven fields.
Each path field is an absolute path.
The fields are `id`, `manifest`, `isDefault`, `rootDir`, `assetsDir`, `partsDir`, `scenesDir`, `outDir`, `reviewsFile`, `avatarCatalogFile`, and `manifestFile`.
The field `manifestFile` is `string | null`.
The field `isDefault` is true for `chibi-quest` only.

`findRepoRoot` walks up from the start folder.
The walk stops at a folder with `assets/` and `package.json`.
The walk returns `process.cwd()` at the filesystem root.
The logic is the logic of `findRoot` in `src/pipeline.ts` today.
The function moves to `src/pack.ts` with no behaviour change.

`resolveSourcePack` uses default arguments `rootDir = REPO_ROOT` and `env = process.env`.
The resolver selects the id in this order:

1. The `--pack` value, when a caller passes a string.
2. `FORGE_PACK`, when the environment value is not empty.
3. The default id `chibi-quest`.

An empty `FORGE_PACK` value counts as unset.
A spaces-only `FORGE_PACK` value does not count as unset.
The spaces-only value fails the id pattern.
An empty `--pack` value fails the id pattern.
The resolver trims no id.
An id has at most 64 characters.
A longer id fails with a text that shows the first 64 characters only.

A pack stays inside the repository.
The real path of `packs/` must sit inside the real path of the repository.
The folder `packs/<id>/` is a real folder and not a link.
No component of the path from `packs/<id>/` to each entry `pack.json`, `assets`, `scenes`, `reviews.json`, and `avatar-catalog.tsv` is a link.
The default pack uses the same rule from the repository root for `docs/character-reviews.json` and `docs/avatar-catalog.tsv`.
A link, also a link that points nowhere, fails with `Source pack '<id>' has a link that leaves its folder: <path>.`
A missing entry passes after its nearest existing parent is checked.
One guard in `src/pack.ts` does this check, and the same guard serves each recursive delete and each review file write.

`listKnownPackIds` returns the default id first.
The function then returns each valid folder id in sorted order.
A valid id follows the same rule as resolution: the id pattern, at most 64 characters, and not reserved.
A folder counts when `packs/<id>/pack.json` exists.
The function reads no manifest content.

The default pack resolves to the root layout.
The default `assetsDir` is `<root>/assets`.
The default `partsDir` is `<root>/assets/parts`.
The default `scenesDir` is `<root>/scenes`.
The default `outDir` is `<root>/out`.
The default `reviewsFile` is `<root>/docs/character-reviews.json`.
The default `avatarCatalogFile` is `<root>/docs/avatar-catalog.tsv`.
The default `manifestFile` is `null`.

A non-default pack resolves under `packs/<id>/`.
The `assetsDir` is `<root>/packs/<id>/assets`.
The `partsDir` is `<root>/packs/<id>/assets/parts`.
The `scenesDir` is `<root>/packs/<id>/scenes`.
The `outDir` is `<root>/out/<id>`.
The `reviewsFile` is `<root>/packs/<id>/reviews.json`.
The `avatarCatalogFile` is `<root>/packs/<id>/avatar-catalog.tsv`.
The `manifestFile` is `<root>/packs/<id>/pack.json`.

The resolver reads and validates the manifest for a non-default pack.
The manifest `id` value must equal the folder id.
A mismatch fails with one message.
The message names both ids.

`src/pipeline.ts` changes in four places.
The file imports `REPO_ROOT` and `ResolvedSourcePack` from `./pack.js`.
The file keeps the export `ROOT` with the value `REPO_ROOT`.
The file keeps `ASSET_DIR` and `OUT_DIR` as the default pack folders.
The private `findRoot` function leaves the file.

The loader functions take an optional pack argument.
Each function signature is:

| Function | Signature |
| --- | --- |
| `listAssets` | `export function listAssets(pack?: ResolvedSourcePack): string[]` |
| `assetPath` | `export function assetPath(name: string, pack?: ResolvedSourcePack): string` |
| `checkDefinition` | `export function checkDefinition(mod: unknown, name: string, pack?: ResolvedSourcePack): AssetDefinition` |

An absent pack argument means the default pack.
The default pack keeps the exact behaviour of today.
`checkAssetName` keeps the present signature and checks.
`listAssets` reads the pack `assetsDir` folder.
The function returns an empty list for a missing folder.
`assetPath` joins the pack `assetsDir` with `<name>.ts`.

Error messages name the pack assets folder.
The default message stays exact.
The default text is `No asset '<name>' in assets/. Known assets: ...`.
A non-default text is `No asset '<name>' in packs/<id>/assets/. Known assets: ...`.
The default `checkDefinition` text stays exact as today.
A non-default text replaces `assets/` with `packs/<id>/assets/`.
The rest of the sentence stays unchanged.

The CLI option is `--pack <id>`.
The option is a string in the `parseArgs` options table.
The HELP text gains one common-option line.
The line states the default pack id `chibi-quest`.

These commands take `--pack`:
`list`, `build`, `render`, `sprites`, `animate`, `all`, `inspect`, `check`, and `cutout`.
The command `pack-paths` takes `--pack` and no asset name.

The CLI resolves the pack before it loads an asset.
The pack error wins over an asset name error.
The CLI passes the pack to `assetPath` and to `listAssets`.
The CLI passes the pack to each wear piece lookup.
The CLI passes the pack to the `avatar-base` lookup in `forge check`.
The equipment check wears the `avatar-base` of the same pack.
A missing same-pack `avatar-base` gives the `assetPath` error for that pack.

The command `pack-paths` prints the resolved paths as JSON.
The call shape is `./forge pack-paths [--pack <id>]`.
The command honours `FORGE_PACK` through the resolver.
The command takes no asset positional.
The CLI counts the positionals: any extra positional fails with exit code 1, also an empty string.
The error text is `pack-paths takes no asset name.`
The command prints one JSON object and one newline.
The command prints no other stdout text.
There is one exception: with `FORGE_DEBUG=1` the CLI prints a startup line `[<n> ms] cli start` before the JSON.
The JSON then starts on the second line.
The command creates no Vite server.
The command takes no build slot.
The command exits 0 on success.
The command exits 1 on a resolver error.
On error the command prints no JSON to stdout.
On error the message goes to stderr through the present CLI catch.

The JSON object has nine keys.
Each path value is a repository-relative POSIX path.
The keys and the default values are:

| Key | Default value | `riven-lands` value |
| --- | --- | --- |
| `id` | `chibi-quest` | `riven-lands` |
| `isDefault` | `true` | `false` |
| `assetsDir` | `assets` | `packs/riven-lands/assets` |
| `partsDir` | `assets/parts` | `packs/riven-lands/assets/parts` |
| `scenesDir` | `scenes` | `packs/riven-lands/scenes` |
| `outDir` | `out` | `out/riven-lands` |
| `reviewsFile` | `docs/character-reviews.json` | `packs/riven-lands/reviews.json` |
| `avatarCatalogFile` | `docs/avatar-catalog.tsv` | `packs/riven-lands/avatar-catalog.tsv` |
| `manifestFile` | `null` | `packs/riven-lands/pack.json` |

Non-TypeScript tools call `./forge pack-paths` for resolved paths.
Node tools use `spawnSync` with the `forge` file at the repository root.
Python tools use `subprocess` with the same file.
Each tool passes `--pack <id>` only when the user passes `--pack`.
Each tool inherits the full environment.
`FORGE_PACK` therefore reaches the resolver through the subprocess.
A tool exits 1 when the `pack-paths` call exits non-zero.
The tool prints the stderr text of the call.

The edge cases of `--pack` have the results below.
Each case names one test in `tests/pack.test.ts` or in Phase 3 of the plan.

| Case | Result | Test |
| --- | --- | --- |
| Unknown id, no pack folder | Exit 1. Text: `Unknown source pack '<id>'. Known packs: chibi-quest, riven-lands.` | PACK-07 |
| Unsafe id with separator, dot, or uppercase | Exit 1. Text: `Invalid source pack id '<id>': use lower-case letters, digits, and hyphens only.` | PACK-08 |
| Id `packs`, `preview`, or `review` | Exit 1. Text: `Invalid source pack id '<id>': '<id>' is reserved for the out/<id>/ folder.` | PACK-09 |
| Id equals an asset name | The id counts as a pack id only. An unknown result stays as above. | PACK-10 |
| Explicit `--pack chibi-quest` | Valid. Every path equals the default path. No manifest file is read. | PACK-03 |
| Pack folder without `pack.json` | Exit 1. Text: `Source pack '<id>' has no pack.json at packs/<id>/pack.json.` | PACK-11 |
| Manifest is invalid JSON | Exit 1. Text: `Invalid pack.json at packs/<id>/pack.json: <message>.` | PACK-12 |
| Manifest fails the schema | Exit 1. Same text form as invalid JSON. | PACK-13 |
| Manifest id differs from folder | Exit 1. Same text form. The message names both ids. | PACK-14 |
| `FORGE_PACK` only | The environment id wins over the default. | PACK-05 |
| `--pack` and `FORGE_PACK` both present | The `--pack` value wins. | PACK-06 |
| Valid pack, missing assets folder | `listAssets` returns `[]`. `assetPath` gives the pack error text. | PACK-15 |
| Invalid pack and invalid asset name | The pack error prints first. | PACK-16 |

### FR-3 Output paths

The default pack writes to `out/<name>/` as today.
A non-default pack writes to `out/<pack>/<name>/`.
The function `sourcePackOutDir(pack, outName)` builds the folder.
The default result is `<root>/out/<outName>`.
A non-default result is `<root>/out/<packId>/<outName>`.

The CLI builds `outName` as today.
The name joins the asset name, the wear pieces, and the pass words.
The pass words are `capped`, `tucked`, and `reduced` in that order.
The join character is `+`.
A non-default example is `out/riven-lands/avatar-base+knight-helm+capped/`.
The suffix words stay inside the pack output folder.

The flat pass uses the pack output folder.
The function `removeFlatFolder` moves from `src/cli/forge.ts` to `src/pack.ts`.
The caller passes `pack.outDir` as the `outRoot` argument and the repository root as an optional third argument.
The function deletes a real folder named `flat` only, at `<outRoot>/<asset>/flat`.
Immediately before the delete it checks the complete path with the guard: no component from the output root to the flat folder is a link, and, with the repository root, the real path of the output root sits inside the repository.
The function returns without a delete when a check fails.
A non-default call removes `out/<pack>/<asset>/flat/` only.
The function never follows a symlink.
The function never removes the output root.
The function never removes a folder of another asset or pack.

The `checkOutputFolder` call runs before the build with the same guard.
It checks the complete path from the repository root to the flat folder: `out/`, the pack output folder, the folder of the asset run, and `flat`.
A link ends the run with exit 1 and the text `output folder is a link: <path>`.
A file in the place of a folder ends the run with exit 1 and the text `output path is not a folder: <path>`.
A non-default pack runs the check on every asset command.
The commands `list` and `pack-paths` build nothing and skip the check.
The default pack runs it for the flat pass.
This changes the present behavior in one case: a linked default output root, `out/` as a link, now ends a flat pass with exit 1.
The cutout command keeps the explicit `--out` folder.
The pack adds no prefix to an explicit `--out` folder.
Cutout files land in `<out>/<outName>/` as today.
The sprites `--into` folder keeps the present behaviour.
The pack adds no prefix to an explicit `--into` folder.

The watch mode watches the pack assets folder.
The CLI calls `server.watcher.add(pack.assetsDir)`.
The watch message names the relative assets folder.
The default message stays `watching assets/ and src/ …`.
A pack change under `assets/parts/` reaches the same watcher.

The reference image rule stays unchanged.
A source declares a repository-relative reference path.
The CLI joins the path to the repository root as today.
A pack source may point into `packs/<id>/reference-designs/`.
No scene command exists in the CLI in stage 1.
The resolver still returns `scenesDir` for tools and future tracks.

### FR-4 Parts and imports

A pack owns equipment parts under its assets folder.
The default parts folder is `assets/parts/`.
A non-default parts folder is `packs/<id>/assets/parts/`.

A source imports an own-pack part with `./parts/<part>.js`.
A Riven source in `packs/riven-lands/assets/` uses `./parts/<part>.js`.
The parts folder of that source is `packs/riven-lands/assets/parts/`.
The track `riven_base_character_20261009` builds `packs/riven-lands/assets/parts/humanoid-kind.ts`.
The present path `packs/riven-lands/parts/humanoid-kind.ts` in that plan is wrong.
This specification states the correct path.
That track corrects the path when that track starts.

A source imports a shared part of another pack by relative path.
A Riven source in `packs/riven-lands/assets/` imports a Chibi Quest part as `../../../assets/parts/<part>.js`.
The path climbs three levels to the repository root.
A Chibi Quest source imports a Riven part as `../packs/riven-lands/assets/parts/<part>.js`.
Each import uses the `.js` suffix form of the repository.
No import alias exists in stage 1.
No loader change serves a shared part import.

A pack source has the same file name as the Chibi Quest counterpart.
A pack source has the same catalog ID as the counterpart.
Catalog IDs stay the same in both source packs.

### FR-5 Scope tables

`measure/scope-map.tsv` gains one column.
The column name is `pack`.
The column sits in position four.
The header is `kind`, `source_id`, `source_path`, `pack`, `track_id`.
Each existing row gains the value `chibi-quest`.
No row exists for a non-default pack in stage 1.
The file keeps 956 data rows in stage 1.

The avatar catalog stays one file per source pack.
The default file stays `docs/avatar-catalog.tsv` with present columns.
The Riven file is `packs/riven-lands/avatar-catalog.tsv`.
The Riven file holds the header line only in stage 1.
The Riven header equals the default header exactly.

The review ratings stay one file per source pack.
The default file stays `docs/character-reviews.json`.
The Riven file is `packs/riven-lands/reviews.json`.
The Riven file holds `{}` plus one newline in stage 1.
No pack column enters the avatar catalog.
No pack key enters the review JSON files.

### FR-6 Tools

The table below lists fourteen tools and the `forge check` command.
Each row states the stage 1 decision.
Each in-scope row states the exact option form.
Exit code 2 means a usage error in the tool.
Exit code 1 means a pack resolution error or a tool failure.

| Tool | Stage 1 | Option form and target paths |
| --- | --- | --- |
| `scripts/part-check.mjs` | In | `save\|compare <name> [--pack <id>]`. The tool checks the name with the rule of the CLI before it copies or deletes a file, and it refuses a link in the baseline path. Output folder is `<outDir>/<name>`. Baseline is `out/_part-baseline/<name>` for the default pack. Baseline is `out/_part-baseline/<pack>/<name>` for a non-default pack. |
| `scripts/mesh-same.mjs` | In | `<name> [--rev <rev>] [--part <path>]... [--pack <id>]`. A non-default source path is `packs/<id>/assets/<name>.ts`. A `--part` path must sit under the pack parts folder. Other part paths exit 2. Temporary builds pass `--pack <id>` to `./forge build`. |
| `scripts/review-cards.py` | In | `<out-dir> <name>[=<clip>]... [--pack <id>]`. An asset folder is `<outDir>/<name>`. The card output folder stays the given `<out-dir>`. |
| `scripts/record-reviews.py` | In | `<reviews.json> [--group <g>] [--reviewer <r>] [--pack <id>]`. The target file is the `reviewsFile` path. |
| `scripts/set-review.mjs` | In | `<name> <entry.json> [--pack <id>]`. The target file is the `reviewsFile` path. The lock file is `docs/.character-reviews.lock` for the default pack. The lock file is `<reviewsFile>.lock` for a non-default pack. |
| `scripts/commit-review-entry.mjs` | In | `<name>... [--pack <id>]`. The staged file is the `reviewsFile` path. |
| `scripts/character-review.mjs` | In | `[--pack <id>] [--watch]`. The scanned folder is `assetsDir`. The ratings file is `reviewsFile`. The page folder is `out/review` for the default pack. The page folder is `out/<pack>/review` for a non-default pack. |
| `scripts/asset-preview.mjs` | In | `[--pack <id>] [--watch]`. The scanned folder is `outDir`. The ratings file is `reviewsFile`. The catalog source folder is `assetsDir`. The page folder stays `out/preview` for every pack. The production state in `bench/sonnet/state.tsv`, the fallback scores, and the `docs/*-mockups` folders belong to the default pack. A non-default pack reads only its own `reviewsFile` and its own `packs/<id>/mockups/` folder. |
| `forge check` | In | `check <asset> [--pack <id>]`. The piece and the `avatar-base` come from the same pack. |
| `scripts/avatar-pack.ts` | Out | No `--pack` support. A `--pack` token exits 2 with one refusal line. Reason: the header-only Riven catalog has no ready row. The avatar pack work belongs to the game skin track. |
| `scripts/avatar-price.ts` | Out | No `--pack` support. A `--pack` token exits 2 with one refusal line. Reason: the Riven catalog has no rows in stage 1. |
| `scripts/rpg-skin.ts` | Out | No `--pack` support. A `--pack` token exits 2 with one refusal line. Reason: the skin table lists Chibi Quest jobs only. |
| `scripts/proportion-check.mjs` | Out | No `--pack` support. Reason: the tables hold Chibi Quest proportion ranges. The base character track owns Riven ranges. |
| `scripts/preset-colour-check.mjs` | Out | No `--pack` support. Reason: the smoke source has no colour variants. A Riven variant asset comes in a later track. |
| `scripts/typecheck-asset.mjs` | Out | No `--pack` support. Reason: the tool takes an explicit `.ts` path already. The call uses `packs/riven-lands/assets/pack-smoke.ts`. |

Each out-scope avatar tool prints one refusal line.
The line form is `<tool>: --pack is not supported in stage 1`.
The line goes to stderr.
The exit code is 2.

The tools `scripts/avatar-pack.ts` and `scripts/rpg-skin.ts` start Forge child processes.
The child processes inherit `FORGE_PACK`.
The two tools also refuse an environment value other than `chibi-quest` before any work.
The value `chibi-quest` and an empty value pass.
The refusal line is `<tool>: FORGE_PACK other than chibi-quest is not supported in stage 1`.
The line goes to stderr.
The exit code is 2.
The tool `scripts/avatar-price.ts` starts no Forge process and needs no environment refusal.

The three out-scope check tools keep present behaviour.
Each tool needs no code change in stage 1.
An unknown `--pack` token gives a different result in each tool.
The tool `scripts/proportion-check.mjs` prints `unknown option --pack`.
The tool `scripts/preset-colour-check.mjs` reads `--pack` as an asset name and reports a missing texture file.
The tool `scripts/typecheck-asset.mjs` reads `--pack` as a source path and reports `no such source`.
The typecheck tool accepts the explicit pack source path today.

Each in-scope tool calls `./forge pack-paths` for paths.
Each in-scope tool passes `--pack` only when the user passes `--pack`.
Each in-scope tool inherits `FORGE_PACK` through the subprocess.
Each in-scope tool exits 1 on a `pack-paths` failure.
Each in-scope tool prints the `pack-paths` stderr text.

`scripts/mesh-same.mjs` keeps exit codes 0, 1, and 2.
Exit 0 means SAME.
Exit 1 means DIFF.
Exit 2 means a usage error, a source or revision that the tool cannot read, a link in a folder that the tool writes, or a build error.
The tool reads its options with the same parser as the other Node tools.
The options `--pack <id>` and `--pack=<id>` both work, and a doubled option keeps the last value.
The tool checks the asset name with the rule of the CLI before any file operation.
The own-part import rewrite keeps the `./parts/<base>.js` form.
The tool rejects a shared part path with exit 2 in stage 1.
The rejection text names the own-pack parts folder.
The tool creates a temporary source file and a temporary output folder for each build, and it removes only what it creates.
When one of these paths exists already, the tool exits 2 and prints `mesh-same: <path> exists already; remove it by hand, the tool removes only what it creates`.

### FR-7 The generator and the inventory

`measure/generate.sh` stays a four-line wrapper.
The file needs no change.
The generator code is `measure/tools/generate.mjs`.
The fact builders live in `measure/tools/common.mjs`.
The doctor checks live in `measure/tools/doctor.mjs`.

`readScopeMap` in `measure/tools/common.mjs` changes.
The expected header gains the `pack` column in position four.
The row error text states five values.
Each row object gains the field `pack`.
The function keeps the present file path and error style.

`mapForId` in `measure/tools/common.mjs` changes.
The new signature is `mapForId(rows, kind, id, pack = 'chibi-quest')`.
The function matches on kind, source id, and pack.
The default argument keeps the present catalog result.

The `facts` function in `measure/tools/common.mjs` changes.
The function scans the default assets folder as today.
The function scans each `packs/<id>/assets/` folder with a manifest.
The function scans each `packs/<id>/scenes/` folder with a manifest.
The pack folder list comes from `directoriesUnder(root, 'packs')`.
A folder counts when `packs/<id>/pack.json` exists.
The function reads no manifest content.

Each `asset_sources` entry gains two fields.
The entry fields are `id`, `source_path`, `pack`, `family`, and `catalog_source_ids`.
The field `family` is the catalog family string or `null`.
The field `pack` is the source pack id.
Each `scene_sources` entry gains the field `pack`.
The existing keys `catalog`, `blueprints`, and `pack_files` stay.
The key `pack_files` lists APK model pack manifests under `demo/public`.
The key `pack_files` has no relation to source packs.

The inventory gains one key `source_pack_counts`.
The value is an object with one entry per source pack.
The default entry key is `chibi-quest`.
A non-default entry key is the pack id.
Keys sort in ascending order.
Each entry has three fields.
The fields are `asset_sources`, `scene_sources`, and `by_family`.

The field `asset_sources` counts source files of the pack.
The count includes `.ts` files under the pack assets folder.
The count excludes files under a `parts/` folder.
The count excludes file names that start with `_`.
The field `scene_sources` counts `.ts` files under the pack scenes folder.
The field `by_family` counts catalog-matched asset files per family.
The family value comes from `docs/fantasy-world-asset-catalog.tsv`.
An off-catalog file counts in `asset_sources` only.
The `pack-smoke` file counts in the Riven `asset_sources` field only.
The Riven `by_family` value is `{}` in stage 1.

`scopeMapErrors` in `measure/tools/doctor.mjs` changes.
The duplicate key is kind, source id, and pack.
The duplicate error text includes the pack id.
The exact coverage check filters rows to `chibi-quest` only.
The exact coverage rule for the default pack stays unchanged.
A non-default row needs a known source pack.
A known pack is `chibi-quest` or a folder with `pack.json`.
An unknown pack gives one doctor error.
The error text is `measure/scope-map.tsv: unknown source pack <id>`.
The doctor reads no manifest content.
The doctor copies no path resolution logic from `src/pack.ts`.

### FR-8 Reference material

The existing reference material moves nowhere.
The file `docs/hamlet-mockups/riven-lands-v2.png` stays.
The folder `reference-designs/riven-goblin-warrior-20260925/` stays.
The file `packs/riven-lands/reference-designs/README.md` links to both.
The README links use relative paths from the README folder.

## Non-functional requirements

- Threat model: Forge is a local tool of one user on their own checkout. A link or path that leaves the repository or the pack, a hostile pack id or manifest, and a delete or overwrite of a path that the tool did not create are in scope. A hostile process that races a check against its operation is out of scope. Each guard checks the complete path immediately before the operation. A tool deletes only a path that it created in the same run, except for a requested replacement. The flat pass (`--flat`) replaces the earlier `flat` folder, and `part-check save` replaces its earlier baseline folder. The user asks for each of these replacements.
- A refused path is not written. The commands write one file after another, so earlier outputs may already exist when a later destination is refused.
- The guard gives these exact texts: `output folder is outside the repository: <path>` (the CLI and the two page tools), `output path is outside the output folder: <path>` (the CLI only), and `output path is not a folder: <path>`. The type diagnostic is exact for the pre-build check of the CLI and for a folder below the root of a later write. A file at the last folder of a later folder create, and a wrong type at a page folder of the two page tools, can give the native filesystem error.
- No path that a caller, a tool, or a user depends on changes.
- Stage 2 stays out of scope.
- Every command without `--pack` and without `FORGE_PACK` behaves as today.
- The project gate runs after Phase 2 and in Phase 3.
- `pnpm typecheck` covers pack sources after the tsconfig change.
- The tsconfig include list gains `packs` after `scenes`.
- The full test gate is `node node_modules/vitest/vitest.mjs run --maxWorkers=1`.

## Acceptance criteria

- `./forge render pack-smoke --pack riven-lands --fast` exits 0.
- The command writes `out/riven-lands/pack-smoke/render.png`.
- The command writes `out/riven-lands/pack-smoke/pack-smoke.glb`.
- The command writes `out/riven-lands/pack-smoke/stats.json`.
- `./forge list --pack riven-lands` prints `pack-smoke` only.
- `./forge pack-paths --pack riven-lands` prints the FR-2 JSON values.
- `./forge pack-paths` prints the default FR-2 JSON values.
- `./forge render rogue --fast` keeps the present input and output paths.
- `node scripts/part-check.mjs compare rogue` prints PASS after a rebuild.
- The scope map header has five columns.
- Each present scope row reads `chibi-quest` in the pack column.
- The inventory holds `source_pack_counts` with correct stage 1 counts.
- `node --test measure/tests/measure-tools.node.mjs` passes.
- `node node_modules/vitest/vitest.mjs run --maxWorkers=1` passes.
- `pnpm typecheck` passes.
- `./measure/doctor.sh` exits 0.
- The plan holds one `[b]` deferred deletion line for the old path link.
- The track closes with the deletion line open.

## Out of scope

- Stage 2 of the pack layout.
- Any Riven Lands asset beyond the `pack-smoke` source.
- The `goblin-warrior` Riven source.
- The model folder per pack in `demo/public/models/`.
- The pack choice in the launch context.
- The avatar pack production for Riven Lands.
- Edits in `../advantage-pr` by this track.
- The removal of the `../fantasy-asset-forge` link itself.

## Review response

The table maps each finding of `spec-review-71dc9ff6.json` to the change.
The specification section column names the fixing text.
The plan section column names the fixing task.

| Finding | Specification change | Plan change |
| --- | --- | --- |
| F1 | FR-1 gives the five-key schema table. FR-1 gives the built-in default record. FR-1 names zod in `src/pack.ts`. | Phase 1 task 1 records the schema. Phase 1 task 2 tests schema rejects. |
| F2 | FR-2 names `src/pack.ts` and each export signature. FR-2 names `./forge pack-paths`. FR-2 lists the nine CLI commands. | Phase 2 tasks 2 to 4 build the resolver and the CLI. Phase 2 task 9 gives each tool the `pack-paths` call. |
| F3 | FR-2 lists thirteen edge cases with texts. FR-3 gives the suffix, flat, wear, and watch rules. | Phase 1 task 2 names PACK-03 to PACK-16. Phase 3 task 3 runs the flat and watch cases. |
| F4 | FR-4 puts parts in `packs/<id>/assets/parts/`. FR-4 gives own-part and shared-part import forms. | Phase 1 task 1 fixes `docs/pack-layout.md`. Phase 2 task 6 creates the parts folder. |
| F5 | FR-5 and FR-7 name `common.mjs` and `doctor.mjs`. FR-7 gives the column, key, and inventory shape. | Phase 1 task 3 writes MT-01 to MT-05. Phase 2 task 8 edits the three files. |
| F6 | Acceptance uses `pack-smoke` only. FR-1 states that the source stays in git. | Phase 2 task 7 builds `pack-smoke` and renders it. |
| F7 | FR-6 lists fifteen tools with in or out decisions. FR-6 gives each in-scope option form. | Phase 2 task 9 edits eight tools and three guards. Phase 3 task 3 runs TM-01 to TM-08. |
| F8 | FR-2 and FR-7 name the test files and case ids. | Phase 1 names PACK and MT cases. Phase 3 names TM and manual cases. |
| F9 | Non-functional requirements name the gate point. | Phase 1 states the red end state. Phase 2 turns the tests green. |
| F10 | Acceptance requires the part-check compare result. | Phase 2 task 1 saves the rogue baseline first. Phase 3 task 1 runs compare. |
| F11 | FR-2 defines `FORGE_PACK` and the precedence order. | Phase 1 task 2 tests PACK-05 and PACK-06. |
| F12 | Out of scope excludes the link removal. Acceptance requires the `[b]` line. | Phase 3 task 5 records evidence and opens the gate. |
| F13 | Terms defines source pack and the three other packs. The pack key table names each meaning. | Phase 1 task 1 writes the terms into `docs/pack-layout.md`. |
| F14 | FR-1 lists each keep file. Non-functional requirements name the tsconfig change. | Phase 2 tasks 5 and 6 add `packs` and the keep files. |
| F15 | — | Phase 3 task 4 closes rename tasks 1 and 2 only. Phase 3 task 4 leaves task 3 deferred. |
| F16 | Purpose records the met gate with two evidence files. | The plan header states in progress and the met gate. |
| F17 | Non-functional requirements name the test gate command. | Phase 3 task 2 runs the named gate command. |
