# Specification: Release of the redrawn marks

The card releases redrawn marks on Forge assets. The lane is `standard`. The [plan](./plan.md) records the execution state and the evidence.

## Scope

- Redraw marks in asset sources, and the items and backdrops that the plan records.
- Release the changed packs and published art files.
- Rebuild the Primary skin coin icon from `gold-coin`.
- Hand the files to the monorepo project (`out/monorepo-sync/handoff-*.md`).
- Publish the changed Forge demo files.

## Art rule

"No real runes, no religious or political signs, no inverted cross, no five-point star in a circle. Neutral drawn marks such as a leaf, a moon, an eye or a paw are allowed."

## Acceptance criteria

1. Each mark that a source commit below changes obeys the art rule.
2. `./forge check` gives the same findings for each changed asset before and after its change.
3. A textured build of each changed asset prints no `warning:` line.
4. The asset type check reports 0 errors.
5. Each released or published file of this card matches the source build or its recorded handoff.

## Out of scope

- The live step. The release card of the monorepo project holds it.
- The Thai national flag on `storytime-flag-pole`.
- The earlier reference pictures and review text in `docs/`.
- Audit findings G1 to G6, D1, and D3 to D8.

## Card commits

Other tracks have commits in the same range. Reviews audit the listed commits, not the whole range. The parent of the first commit, `924fec82`, is `e0d1fcbf6b2a645280a33b535c14f81eae36016d`.

- First redraw, sources: `924fec82`, `8fae9e19`, `7e99d898`, `cb0faf34`, `dac90d3b`, `c5665f68`.
- First redraw, packs: `db9ca264`, `9c22b513`.
- Marks, items and backdrops, sources: `8d29489b`, `7e11474f`, `535b53e3`, `2f27f4d6`, `77a2762b`, `95e9e875`, `cb32fdcc`.
- Marks, items and backdrops, published files: `0d8d448c`, `1ce83697`.
- Cleric: `caf1a7cd` (source), `08170708` (published files).
- Forge-only assets: `6d67e20e`, `6a3b3457`, merge `53e073ac`.
- Fourteen Forge sources: `87ae8316`, `99879c7c`, `f4b4b541`, `226fb2f6`, `01fd1c11`, `5054a2a6`, `0b7da31f`, `fd0d34c5`, `ba4689d6`, `90c9caff`, `7867cf8c`, `eb2a1eea`, `74807872`, `b2262716`, `6358f045`, merge `d3085127`.
- Coin icon: `ca950392`.
- Demo publish, branch `gh-pages`: `b7c71ebd`, `ccd6fb02`, `9b17f60e`, `903c39f7`.
