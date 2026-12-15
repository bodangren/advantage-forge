# Thai review handoff for the monorepo session

This document is the handoff for the monorepo session. The PM sends it.
Forge writes nothing in the monorepo. The paths below were checked read-only.

## Monorepo copies

Each copy of the 4 packs exists at both paths below.

| Pack id | Path |
| --- | --- |
| `aunt-anna-and-the-band` | `apps/www-reading-advantage/public/experience/stories/aunt-anna-and-the-band/story.json` |
| `lilys-toy-box` | `apps/www-reading-advantage/public/experience/stories/lilys-toy-box/story.json` |
| `mia-is-a-big-bear` | `apps/www-reading-advantage/public/experience/stories/mia-is-a-big-bear/story.json` |
| `mias-balloon-animals` | `apps/www-reading-advantage/public/experience/stories/mias-balloon-animals/story.json` |
| `aunt-anna-and-the-band` | `packages/game-cartridges-3d/assets/stories/aunt-anna-and-the-band/story.json` |
| `lilys-toy-box` | `packages/game-cartridges-3d/assets/stories/lilys-toy-box/story.json` |
| `mia-is-a-big-bear` | `packages/game-cartridges-3d/assets/stories/mia-is-a-big-bear/story.json` |
| `mias-balloon-animals` | `packages/game-cartridges-3d/assets/stories/mias-balloon-animals/story.json` |

At handoff, each monorepo copy has the same SHA-256 as the Forge file before the change.
Each monorepo copy still has the `source.translationsGenerated: true` key.

## Exact change

Remove the `"translationsGenerated": true` key from the `source` object in each of the
8 copies above. Remove the comma on the line before it so the JSON stays valid.
The Thai lines do not change, so the SHA-256 of the `stories` text fields does not change.
Do not change the fixture packs `the-new-student` or `the-school-garden`.
The monorepo contract change stays with the monorepo session (gaps G7 and G8 of
`docs/thai-pipeline-scope.md`).

## Forge file SHA-256 after the change

Compare each monorepo copy to the Forge file with the same pack id after the change.

| Pack id | SHA-256 after change |
| --- | --- |
| `aunt-anna-and-the-band` | `8195d13bdc98bfd546b06507155b85d63fa3cbbb94b82f46630b64d9f4e075fc` |
| `lilys-toy-box` | `5330a33bdb70a7d783961e62422bc3b29bf6f9e80a44070b0f5e75051f307c89` |
| `mia-is-a-big-bear` | `094b742dc9a401174d8a7642f3470be3a93bc872f0d7508939870002a41e7311` |
| `mias-balloon-animals` | `5acd79159b51d5ea47f3a49c404951aae8d9b23edc0d5d172380840e065bc27e` |

## Review metadata

- Owner decision: Daniel answered "OK" (relayed by the PM 2026-12-16 04:20).
- Task `Uk9tNm93T1lSOGx3YU9uSw`, subtask `Unl2OVYxejAxZHIyNVZLeQ`.
- No corrections and no unresolved terms.
- Record: `docs/thai-review-record.md` in Forge.
