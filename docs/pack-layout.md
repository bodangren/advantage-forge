# Pack layout: one Forge, several asset packs

Status: stage 1 is done. The owner approved stage 1 on 2026-10-02. The Primary Advantage monorepo cutover finished on 2026-10-20
(`../advantage-pr/08-strategy/product-strategy-2026-2027.md`). Track `riven_pack_layout_20261009` built stage 1: the source pack
`packs/riven-lands/`, the `--pack` option, and the `./forge pack-paths` command. Stage 2 (moving Chibi Quest) still needs separate owner
approval.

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

Stage 1 keeps the default pack at the repository root. The default source pack has no `pack.json` file in stage 1. Its manifest
record lives in the code. Stage 1 adds one pack folder and changes no present path.

Stage 1 adds this folder:

```
packs/
  riven-lands/
    pack.json
    assets/
      pack-smoke.ts     the stage 1 smoke source
      parts/            holds a keep file in stage 1
    scenes/             holds a keep file in stage 1
    reference-designs/  holds a README that links to the existing reference material
    mockups/            holds a keep file in stage 1
    fit.md              a stub that points to the base character track
    reviews.json        the content {} plus one newline
    avatar-catalog.tsv  the header line only
```

The tree below is the stage 2 target. Stage 2 moves the default pack under `packs/`. Stage 2 needs owner approval.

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

The CLI takes a pack: `./forge render pack-smoke --pack riven-lands`. The default pack is `chibi-quest`. Every command without
`--pack` and without `FORGE_PACK` behaves as today. Catalog IDs stay the same in both packs. A source file has the same name in both
packs (`cottage.ts`).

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

Each non-default source pack has one manifest file. The file is `packs/<id>/pack.json`. The default source pack has no manifest file
in stage 1. Its record is built into the code. The schema has five keys and no other keys. The validator uses `.strict()`. An unknown
key fails validation. A missing key fails validation. The validator is zod and lives in `src/pack.ts`.

| Key | Type | Rule | `riven-lands` value |
| --- | --- | --- | --- |
| `id` | string | Matches `^[a-z0-9-]+$`. Has at most 64 characters. Equals the folder name. | `riven-lands` |
| `audience` | string | Is `primary` or `secondary`. | `secondary` |
| `baseCharacter` | string, minimum length 1 | Names the base character module. The file need not exist in stage 1. | `humanoid-kind` |
| `fitContractPath` | string, minimum length 1 | Names the fit contract file. | `packs/riven-lands/fit.md` |
| `spritePackId` | string | Matches `^[a-z0-9-]+$`. Has at most 64 characters. | `secondary-riven-2d` |

The manifest file is a regular file of at most 65536 bytes (64 KiB). The resolver refuses a larger file, a folder, and any other
entry that is not a regular file. The text of a manifest error holds no key name and no value of the file. Each text is a fixed
sentence, with no control character. The detail is the text after the colon, without the final period. The detail has at most 200
characters. A longer detail is cut, and the suffix ` (truncated)` counts in the 200 characters. The text names a schema key only. The
text of the id mismatch is the one exception: it names both ids, as the contract requires. The resolver reads the file through one
file descriptor: open, fstat, and a read of at most 65536 bytes plus one.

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
pattern. An empty `--pack` value fails the id pattern. The resolver trims no id. An id matches `^[a-z0-9-]+$` only. An id has at
most 64 characters. A longer id fails with a text that shows the first 64 characters only.

A pack stays inside the repository. The real path of `packs/` must sit inside the real path of the repository. The folder
`packs/<id>/` is a real folder and not a link. No component of the path from `packs/<id>/` to each entry `pack.json`, `assets`,
`scenes`, `reviews.json`, and `avatar-catalog.tsv` is a link. The default pack uses the same rule from the repository root for
`docs/character-reviews.json` and `docs/avatar-catalog.tsv`. A link is refused, also a link that points nowhere, with the link text
of the CLI contract. A missing entry passes after its nearest existing parent is checked. One guard does this check in
`src/pack.ts` (see Threat model).

Three ids are reserved. The values are `packs`, `preview`, and `review`. The folders out/packs/, out/preview/, and out/review/ hold
the avatar pack output, the asset preview page, and the character review page. A source pack with a reserved id would place its build
output inside one of those folders. The resolver rejects a reserved id.

The known pack list holds the default id first. The list then holds each valid folder id in sorted order. A valid id follows the same
rule as resolution: the id pattern, at most 64 characters, and not reserved. A folder counts when `packs/<id>/pack.json` exists.
The list reads no manifest content.

## Output paths

The default pack writes to `out/<name>/` as today. A non-default pack writes to `out/<pack>/<name>/`. The function
`sourcePackOutDir(pack, outName)` builds the folder.

The output name joins the asset name, the wear pieces, and the pass words. The pass words are `capped`, `tucked`, and `reduced` in
that order. The join character is `+`. A non-default example is `out/riven-lands/avatar-base+knight-helm+capped/`.

The flat pass uses the pack output folder. The caller passes the pack output folder as the outRoot argument and the repository root as
an optional third argument. The function `removeFlatFolder` deletes a real folder named `flat` only, at `<outRoot>/<asset>/flat`. Immediately
before the delete it checks the complete path with the guard of Forge: no component from the output root to the flat folder is a link,
and, with the repository root, the real path of the output root sits inside the repository. The function returns without a delete when a
check fails. The function never follows a symlink. The function never removes the output root. The function never removes a folder of
another asset or pack.

The `checkOutputFolder` call runs before the build with the same guard. It checks the complete path from the repository root to the flat
folder: `out/`, the pack output folder, the folder of the asset run, and `flat`. A link ends the run with exit 1 and the text
`output folder is a link: <path>`. A file in the place of a folder ends the run with exit 1 and the text
`output path is not a folder: <path>`. A non-default pack runs the check on every asset command. The default pack runs it for the flat pass. The commands `list` and `pack-paths` build
nothing and skip the check.
This changes the present behavior in one case: a linked default output root, `out/` as a link, now ends a flat pass with exit 1.

The cutout command keeps the explicit `--out` folder. The pack adds no prefix to an explicit `--out` folder. Cutout files land in
`<out>/<outName>/` as today. The sprites `--into` folder keeps the present behaviour. The pack adds no prefix to an explicit
`--into` folder.

The CLI passes the pack to each wear piece lookup. The CLI passes the pack to the `avatar-base` lookup in `forge check`. The
equipment check wears the `avatar-base` of the same pack. A missing same-pack `avatar-base` gives the `assetPath` error for that pack.

The watch mode watches the pack assets folder. The CLI calls `server.watcher.add(pack.assetsDir)`. The watch message names the
relative assets folder. The default message stays `watching assets/ and src/ …`. A pack change under `assets/parts/` reaches the
same watcher.

The reference image rule stays unchanged. A source declares a repository-relative reference path. The CLI joins the path to the
repository root as today. A pack source may point into `packs/<id>/reference-designs/`. No scene command exists in the CLI in stage 1.
The resolver still returns `scenesDir` for tools and future tracks.

## Parts and imports

A pack owns equipment parts under its assets folder. The default parts folder is `assets/parts/`. A non-default parts folder is
`packs/<id>/assets/parts/`.

A source imports an own-pack part with `./parts/<part>.js`. A Riven source in `packs/riven-lands/assets/` uses `./parts/<part>.js`.

A source imports a shared part of another pack by relative path. A Riven source in `packs/riven-lands/assets/` imports a Chibi Quest
part as `../../../assets/parts/<part>.js`. The path climbs three levels to the repository root. A Chibi Quest source imports a Riven
part as `../packs/riven-lands/assets/parts/<part>.js`. Each import uses the `.js` suffix form of the repository. No import alias
exists in stage 1. No loader change serves a shared part import.

A pack source has the same file name as the Chibi Quest counterpart. A pack source has the same catalog ID as the counterpart.
Catalog IDs stay the same in both source packs.

## Threat model

Forge is a local tool. One user runs it on their own checkout. The guards of this document use that scope.

In scope are these cases. A link or a path leaves the repository or the pack. A pack id or a manifest is hostile. A tool deletes or
overwrites a path that it did not create.

Out of scope is a hostile process that runs at the same time and changes a path between a check and its operation (time of check to
time of use).

Each guard checks the complete path immediately before the operation. This is the required standard. The one guard is
`assertContainedPath` in `src/pack.ts`. It checks, with lstat, each component from a root to the target: no component is a link, a link
that points nowhere is a link, and the target has the expected type. The real path of the root must sit inside the real path of the
repository. A tool that cannot import the module applies the same rule in its own code, and checks the path again immediately before
each delete or overwrite. A tool deletes only a path that it created in the same run, except for a requested replacement. The flat pass
(`--flat`) replaces the earlier `flat` folder, and `part-check save` replaces its earlier baseline folder. The user asks for each of these
replacements. The CLI applies the guard to every file that
it writes and every folder that it creates or deletes, from the output root of the run (or from an explicit `--out` or `--into`
folder) down to the path. The two page tools `scripts/character-review.mjs` and `scripts/asset-preview.mjs` apply it to each page file
that they write. A link at the path or at a folder below the root ends the run with `output folder is a link: <path>`. The refused path is
not written. The commands write one file after another, so earlier outputs may already exist when a later destination is refused. An
implicit output root (`out/`, `out/<pack>/`, `out/preview/`, the review page folder) must be a real folder inside the
repository: the check runs from the repository root, so a link at the root or at any parent, or a real path outside the repository, ends
the run too. An explicit folder that the user names (`--out` or `--into`) is allowed anywhere, and the checks start below it. A refusal
of the CLI prints this one line to stderr, with no stack trace, and exits with 1.

The guard gives these exact texts. A real path outside the repository prints `output folder is outside the repository: <path>`. The CLI and
the two page tools check this boundary. A destination that leaves the output folder of the run prints
`output path is outside the output folder: <path>`. Only the CLI checks this second boundary. A file in the place of a folder below the root
prints `output path is not a folder: <path>`. The type diagnostic is exact for the pre-build check of the CLI and for a folder below the
root of a later write. A file at the last folder of a later folder create is not typed by the guard, so a native filesystem error can
appear. The two page tools check links only, so a wrong type at their page folders also gives the native filesystem error.

## CLI contract

The CLI option is `--pack <id>`. The option is a string in the `parseArgs` options table. The HELP text gains one common-option line.
The line states the default pack id `chibi-quest`.

These commands take `--pack`: `list`, `build`, `render`, `sprites`, `animate`, `all`, `inspect`, `check`, and `cutout`. The command
`pack-paths` takes `--pack` and no asset name.

The CLI resolves the pack before it loads an asset. The pack error wins over an asset name error. The CLI passes the pack to
`assetPath` and to `listAssets`. The wear piece lookup and the `avatar-base` lookup rules are in the Output paths section.

### Error texts and exit codes

Every pack error goes to stderr. The CLI exits 1 on a resolver error. The table gives the case, the exit code, and the exact text.
The `<id>` in each text is the id that the caller passed. The `<message>` in each manifest text is the diagnostic of the validator.

| Case | Exit code | Text on stderr |
| --- | --- | --- |
| Unknown id, no pack folder | 1 | `Unknown source pack '<id>'. Known packs: chibi-quest, riven-lands.` |
| Unsafe id with separator, dot, or uppercase | 1 | `Invalid source pack id '<id>': use lower-case letters, digits, and hyphens only.` |
| Id `packs`, `preview`, or `review` | 1 | `Invalid source pack id '<id>': '<id>' is reserved for the out/<id>/ folder.` |
| Pack folder without `pack.json` | 1 | `Source pack '<id>' has no pack.json at packs/<id>/pack.json.` |
| Manifest is invalid JSON | 1 | `Invalid pack.json at packs/<id>/pack.json: <message>.` |
| Manifest fails the schema | 1 | `Invalid pack.json at packs/<id>/pack.json: <message>.` |
| Manifest id differs from folder | 1 | `Invalid pack.json at packs/<id>/pack.json: <message>.` |
| Id longer than 64 characters | 1 | `Invalid source pack id '<first 64 characters>...': use at most 64 characters.` |
| A link of the pack, or a link that points nowhere | 1 | `Source pack '<id>' has a link that leaves its folder: <path>.` |
| Manifest is not a regular file, or is larger than 65536 bytes | 1 | `Invalid pack.json at packs/<id>/pack.json: <message>.` |
| Extra positional for `pack-paths` | 1 | `pack-paths takes no asset name.` |
| Unknown asset in the default pack | 1 | `No asset '<name>' in assets/. Known assets: <sorted names, or (none)>.` |
| Unknown asset in a non-default pack | 1 | `No asset '<name>' in packs/<id>/assets/. Known assets: <sorted names, or (none)>.` |

The known pack list in the first text holds the default id first and then each valid folder id in sorted order. The test fixture with
one Riven pack prints `Unknown source pack 'nope'. Known packs: chibi-quest, riven-lands.`

The manifest text names both ids when the manifest id differs from the folder id.

The definition error keeps the present text for the default pack: ``assets/<name>.ts must `export default defineAsset({ ... })`.``
A non-default pack replaces `assets/` with `packs/<id>/assets/` and keeps the rest of the sentence. An example is
``packs/riven-lands/assets/pack-smoke.ts must `export default defineAsset({ ... })`.``

The pack error prints first when the pack id and the asset name both fail. The present asset name text stays exact:
`Invalid asset name '../evil': an asset name has no path separator.`

The table below gives the thirteen edge cases of `--pack`. Each row names the result.

| Case | Result |
| --- | --- |
| Unknown id, no pack folder | Exit 1. The unknown pack text above. |
| Unsafe id with separator, dot, or uppercase | Exit 1. The invalid id text above. |
| Id `packs`, `preview`, or `review` | Exit 1. The reserved id text above. |
| Id equals an asset name | The id counts as a pack id only. An unknown result stays as above. |
| Explicit `--pack chibi-quest` | Valid. Every path equals the default path. No manifest file is read. |
| Pack folder without `pack.json` | Exit 1. The no pack.json text above. |
| Manifest is invalid JSON | Exit 1. The invalid pack.json text above. |
| Manifest fails the schema | Exit 1. The same text form as invalid JSON. |
| Manifest id differs from folder | Exit 1. The same text form. The message names both ids. |
| `FORGE_PACK` only | The environment id wins over the default. |
| `--pack` and `FORGE_PACK` both present | The `--pack` value wins. |
| Valid pack, missing assets folder | `listAssets` returns `[]`. `assetPath` gives the pack asset error text above. |
| Invalid pack and invalid asset name | The pack error prints first. |

### The `pack-paths` command

The command `pack-paths` prints the resolved paths as JSON. The call shape is `./forge pack-paths [--pack <id>]`. The command honours
`FORGE_PACK` through the resolver. The command takes no asset positional. The CLI counts the positionals. Any extra positional fails
with exit code 1, also an empty string. The error text
is `pack-paths takes no asset name.` The command prints one JSON object and one newline. The command prints no other stdout text. There is one exception: with `FORGE_DEBUG=1` the CLI prints a startup line `[<n> ms] cli start`
before the JSON, so the JSON starts on the second line. The
command creates no Vite server. The command takes no build slot. The command exits 0 on success. The command exits 1 on a resolver
error. On error the command prints no JSON to stdout. On error the message goes to stderr through the present CLI catch.

The JSON object has nine keys. Each path value is a repository-relative POSIX path. The keys and the default values are:

| Key | Default value | `riven-lands` value |
| --- | --- | --- |
| `id` | `chibi-quest` | `riven-lands` |
| `isDefault` | `true` | `false` |
| `assetsDir` | `assets` | `packs/riven-lands/assets` |
| `partsDir` | `assets/parts` | `packs/riven-lands/assets/parts` |
| `scenesDir` | `scenes` | `packs/riven-lands/scenes` |
| `outDir` | `out` | out/riven-lands |
| `reviewsFile` | `docs/character-reviews.json` | `packs/riven-lands/reviews.json` |
| `avatarCatalogFile` | `docs/avatar-catalog.tsv` | `packs/riven-lands/avatar-catalog.tsv` |
| `manifestFile` | `null` | `packs/riven-lands/pack.json` |

The default pack prints this JSON:

```json
{
  "id": "chibi-quest",
  "isDefault": true,
  "assetsDir": "assets",
  "partsDir": "assets/parts",
  "scenesDir": "scenes",
  "outDir": "out",
  "reviewsFile": "docs/character-reviews.json",
  "avatarCatalogFile": "docs/avatar-catalog.tsv",
  "manifestFile": null
}
```

The Riven Lands pack prints this JSON:

```json
{
  "id": "riven-lands",
  "isDefault": false,
  "assetsDir": "packs/riven-lands/assets",
  "partsDir": "packs/riven-lands/assets/parts",
  "scenesDir": "packs/riven-lands/scenes",
  "outDir": "out/riven-lands",
  "reviewsFile": "packs/riven-lands/reviews.json",
  "avatarCatalogFile": "packs/riven-lands/avatar-catalog.tsv",
  "manifestFile": "packs/riven-lands/pack.json"
}
```

## Tools

The table lists fourteen tools and the `forge check` command. Nine tools are in scope and five tools are out of scope. Each in-scope
tool takes `--pack <id>`. The table gives each tool, the stage 1 decision, and the option form. In the tools in scope, exit code 2
means a usage error in the tool. Exit code 1 means a pack resolution error or a tool failure. `scripts/mesh-same.mjs` has its own
exit code meanings, which follow the table.

| Tool | Stage 1 | Option form and target paths |
| --- | --- | --- |
| `scripts/part-check.mjs` | In | `save\|compare <name> [--pack <id>]`. The tool checks the name with the rule of the CLI before it copies or deletes a file, and it refuses a link in the baseline path. Output folder is `<outDir>/<name>`. The default baseline is `out/_part-baseline/<name>`. A non-default baseline is `out/_part-baseline/<pack>/<name>`. |
| `scripts/mesh-same.mjs` | In | `<name> [--rev <rev>] [--part <path>]... [--pack <id>]`. A non-default source path is `packs/<id>/assets/<name>.ts`. A `--part` path must sit under the pack parts folder. Another part path exits 2. Temporary builds pass `--pack <id>` to `./forge build`. |
| `scripts/review-cards.py` | In | `<out-dir> <name>[=<clip>]... [--pack <id>]`. An asset folder is `<outDir>/<name>`. The card output folder stays the given `<out-dir>`. |
| `scripts/record-reviews.py` | In | `<reviews.json> [--group <g>] [--reviewer <r>] [--pack <id>]`. The target file is the `reviewsFile` path. |
| `scripts/set-review.mjs` | In | `<name> <entry.json> [--pack <id>]`. The target file is the `reviewsFile` path. The default lock file is docs/.character-reviews.lock. A non-default lock file is `<reviewsFile>.lock`. |
| `scripts/commit-review-entry.mjs` | In | `<name>... [--pack <id>]`. The staged file is the `reviewsFile` path. |
| `scripts/character-review.mjs` | In | `[--pack <id>] [--watch]`. The scanned folder is `assetsDir`. The ratings file is `reviewsFile`. The page folder is out/review for the default pack. The page folder is `out/<pack>/review` for a non-default pack. |
| `scripts/asset-preview.mjs` | In | `[--pack <id>] [--watch]`. The scanned folder is `outDir`. The ratings file is `reviewsFile`. The catalog source folder is `assetsDir`. The page folder stays out/preview for every pack. The production state in `bench/sonnet/state.tsv`, the fallback scores, and the mockup folders `docs/*-mockups` belong to the default pack. A non-default pack reads only its own `reviewsFile` and its own `packs/<id>/mockups/` folder. |
| `scripts/preset-colour-check.mjs` | In | `<asset> [<asset> ...] [--pack <id>]`. The asset folder is `<outDir>/<asset>`. The default `<outDir>` is `out`. |
| `forge check` | In | `check <asset> [--pack <id>]`. The piece and the `avatar-base` come from the same pack. |
| `scripts/avatar-pack.ts` | Out | No `--pack` support. A `--pack` token exits 2 with one refusal line. Reason: the header-only Riven catalog has no ready row. The avatar pack work belongs to the game skin track. |
| `scripts/avatar-price.ts` | Out | No `--pack` support. A `--pack` token exits 2 with one refusal line. Reason: the Riven catalog has no rows in stage 1. |
| `scripts/rpg-skin.ts` | Out | No `--pack` support. A `--pack` token exits 2 with one refusal line. Reason: the skin table lists Chibi Quest jobs only. |
| `scripts/proportion-check.mjs` | Out | No `--pack` support. Reason: the tables hold Chibi Quest proportion ranges. The base character track owns Riven ranges. |
| `scripts/typecheck-asset.mjs` | Out | No `--pack` support. Reason: the tool takes an explicit `.ts` path already. The call uses `packs/riven-lands/assets/pack-smoke.ts`. |

Each out-scope avatar tool prints one refusal line. The line form is `<tool>: --pack is not supported in stage 1`. The line goes to
stderr. The exit code is 2.

The tools `scripts/avatar-pack.ts` and `scripts/rpg-skin.ts` start Forge child processes, and the child processes inherit
`FORGE_PACK`. The two tools also refuse an environment value other than `chibi-quest` before any work. The value `chibi-quest` and an
empty value pass. The refusal line is `<tool>: FORGE_PACK other than chibi-quest is not supported in stage 1`. The line goes to
stderr. The exit code is 2. The tool `scripts/avatar-price.ts` starts no Forge process and needs no environment refusal.

The two out-scope check tools keep present behaviour. Each tool needs no code change in stage 1. An unknown `--pack` token gives a
different result in each tool. The tool `scripts/proportion-check.mjs` prints `unknown option --pack`. The tool
`scripts/typecheck-asset.mjs` reads `--pack` as a source path and reports `no such source`. The typecheck tool accepts the explicit
pack source path today.

Each in-scope tool calls `./forge pack-paths` for paths. Each in-scope tool passes `--pack` only when the user passes `--pack`. Each
in-scope tool inherits `FORGE_PACK` through the subprocess. Each in-scope tool exits 1 on a `pack-paths` failure. Each in-scope tool
prints the `pack-paths` stderr text.

`scripts/mesh-same.mjs` keeps exit codes 0, 1, and 2. Exit 0 means SAME. Exit 1 means DIFF, and also a `pack-paths` failure. Exit 2
means a usage error, a source or revision that the tool cannot read, a link in a folder that the tool writes, or a build error. The tool
reads its options with the same parser as the other Node tools: `--pack <id>` and `--pack=<id>` both work, and a doubled option keeps
the last value. The tool checks the asset name with the rule of the CLI before any file operation. The own-part import rewrite keeps the `./parts/<base>.js` form. The tool rejects a shared part path with exit 2 in stage 1.
The rejection text names the own-pack parts folder.

The tool creates a temporary source file and a temporary output folder for each build, and it removes only what it creates. When one of these
paths exists already, the tool exits 2 and prints `mesh-same: <path> exists already; remove it by hand, the tool removes only what it creates`.

## Migration in two stages

1. **Stage 1: add, do not move.** `assets/` stays where it is and counts as the `chibi-quest` pack. Add `packs/riven-lands/` with its own
   `assets/`, `scenes/`, and `fit.md`. Add `--pack` to the CLI. No path that a caller depends on changes. This respects the AGENTS.md rule.
2. **Stage 2: move Chibi Quest.** After Riven Lands works, move `assets/` and `scenes/` to `packs/chibi-quest/`. Leave `assets` as a link
   or update every caller. This needs owner approval and a quiet repository (no other agent running).

I recommend stage 1 now. It gives the Riven Lands work a place at no risk to the 600 existing sources.

## Names at run time

- Sprite packs already carry a pack id (`primary-chibi-2d`). Riven Lands uses `secondary-riven-2d`.
- Model path rule: model packs of a non-default source pack go to `demo/public/packs/<pack>/<id>/<version>/`
  (the path under `demo/public` is `packs/<pack>/<id>/<version>`; `riven-lands` writes its eleven packs there,
  and that tree does not exist yet). Chibi Quest (`chibi-quest`) model packs keep their path
  `packs/<id>/<version>` under `demo/public` (`demo/public/packs/heroes/1.0.1/` exists today). A model pack
  manifest carries the `pack` key only for a non-default pack. The host will resolve every model request
  through the launch pack (host task, Phase 3); the per-file legacy folder `demo/public/models/` serves
  only the Chibi Quest packs that still sit in it.
- Provenance strings in the sprite pack, `advantage-forge/assets/x.ts`, become `advantage-forge/packs/<pack>/assets/x.ts` after stage 2.

## Scope tables and the inventory

`measure/scope-map.tsv` gains one column. The column name is `pack`. The column sits in position four. The header is `kind`,
`source_id`, `source_path`, `pack`, `track_id`. Each existing row gains the value `chibi-quest`. No row exists for a non-default pack
in stage 1. The file keeps 956 data rows in stage 1.

The avatar catalog stays one file per source pack. The default file stays `docs/avatar-catalog.tsv`. The Riven file is
`packs/riven-lands/avatar-catalog.tsv`. The Riven file holds the header line only in stage 1. The Riven header equals the default
header exactly. No pack column enters the avatar catalog.

The review ratings stay one file per source pack. The default file stays `docs/character-reviews.json`. The Riven file is
`packs/riven-lands/reviews.json`. The Riven file holds `{}` plus one newline in stage 1. No pack key enters the review JSON files.

The inventory file is `measure/generated/asset-inventory.json`. Each `asset_sources` entry gains the fields `pack` and `family`. Each
`scene_sources` entry gains the field `pack`. The inventory gains one key `source_pack_counts`. Each entry under that key has the
fields `asset_sources`, `scene_sources`, and `by_family`. The default entry key is `chibi-quest`. A non-default entry key is the pack
id. The keys sort in ascending order. The `asset_sources` count excludes files under a `parts/` folder. The count excludes file names
that start with `_`. The `by_family` value comes from `docs/fantasy-world-asset-catalog.tsv`. The Riven `by_family` value is `{}` in
stage 1.

The key `pack_files` in the inventory lists APK model pack manifests under `demo/public`. The key `pack_files` has no relation to
source packs.

Each pack key has one named meaning:

| Pack key | Meaning |
| --- | --- |
| `pack` column in `measure/scope-map.tsv` | The scope row source pack id |
| `id` key in `packs/<id>/pack.json` | The source pack id in the manifest |
| `source_pack_counts` key in `measure/generated/asset-inventory.json` | Source counts per source pack |
| `packs/<id>/reviews.json` | One review file for one source pack |
| `packs/<id>/avatar-catalog.tsv` | One avatar catalog file for one source pack |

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

1. Stage 1 is approved (2026-10-02) and done (the cutover finished on 2026-10-20). Stage 2 needs a later decision.
2. Riven Lands base character: proportions and height?
3. Do Riven Lands characters keep the same bone, clip, and socket names?
4. First batch: the hamlet and its cast?
5. Which game runs first in a Riven Lands skin?
