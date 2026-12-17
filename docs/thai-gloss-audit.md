# Thai gloss audit of the story packs

This document records the Phase 1 audit of track `game_thai_localization_20260928`.
The audit counts glosses in the story packs of this repository and the monorepo.
It prints counts, paths, and pack ids only. It contains no Thai text.

> Historical note (2026-12-17): this document is the Phase 1 audit of the tree of 2026-12-16.
> The script no longer reproduces its tables. The four demo rows now read `reviewed: true`.
> `pip-the-curious-puppy-feels` now reads `reviewed: false` with 9 generated entries.
> The contract lines cited below moved. The derivation is now `toStoryIndexEntry` in
> `src/apk3d/contracts/story-input.ts:329-365`. The tables stay as they were.

## What I searched

- `demo/public/stories` and `tests/fixtures/stories` in this repository.
- `dist-demo/stories`, which is an ignored build copy of the demo stories.
- The monorepo roots `apps/www-reading-advantage/public/experience/stories`,
  `packages/game-cartridges-3d/assets/stories`,
  `packages/game-cartridges-3d/tests/fixtures/stories`, and
  `packages/advantage-play-kit-3d/tests/fixtures/stories`.
- The story contracts `src/apk3d/contracts/story-input.ts` and
  `packages/advantage-play-kit-3d/src/contracts/story-compat.ts`.
- The monorepo `measure/tracks.md` for the Thai catalog backlog line.

The script `scripts/thai-gloss-audit.mjs` counts each entry with a pattern, not by eye.
Run `node scripts/thai-gloss-audit.mjs` to reproduce the tables below.

## Rules and markers

- A gloss entry is one paragraph `translation` or one vocabulary `translation`.
- A missing gloss entry is an empty or absent `translation` field.
- `source.translationsGenerated: true` marks every gloss in that pack as generated.
- `index.json` holds the `reviewed` flag for each pack.

| Evidence | Path and line |
| --- | --- |
| Contract rule: `reviewed` is false when translations are generated | `src/apk3d/contracts/story-input.ts:254` |
| Contract rule: legacy generated field | `src/apk3d/contracts/story-input.ts:386` |
| Monorepo migration rule | `packages/advantage-play-kit-3d/src/contracts/story-compat.ts` |
| Monorepo story contract | `packages/game-contracts/src/story-input.ts` |
| Typing Duel Thai catalog backlog line | monorepo `measure/tracks.md:45` |

## Packs with missing or generated glosses

`demo/public/stories` holds 4 packs. Each pack has `translationsGenerated: true` and
`reviewed: false`. Each pack has 15 gloss entries: 3 paragraph glosses and 12
vocabulary glosses. All 15 entries are generated and none are missing.

| Pack id | Path | Glosses | Missing | Generated | Reviewed |
| --- | --- | ---: | ---: | ---: | --- |
| `aunt-anna-and-the-band` | `demo/public/stories/aunt-anna-and-the-band/story.json` | 15 | 0 | 15 | false |
| `lilys-toy-box` | `demo/public/stories/lilys-toy-box/story.json` | 15 | 0 | 15 | false |
| `mia-is-a-big-bear` | `demo/public/stories/mia-is-a-big-bear/story.json` | 15 | 0 | 15 | false |
| `mias-balloon-animals` | `demo/public/stories/mias-balloon-animals/story.json` | 15 | 0 | 15 | false |

`tests/fixtures/stories` holds 9 packs. Two packs have missing glosses and generated
glosses. Each has 8 entries: 3 paragraph entries with no gloss and 5 generated
vocabulary glosses. Each has `reviewed: false`.

| Pack id | Path | Glosses | Missing | Generated | Reviewed |
| --- | --- | ---: | ---: | ---: | --- |
| `the-new-student` | `tests/fixtures/stories/the-new-student/story.json` | 5 | 3 | 5 | false |
| `the-school-garden` | `tests/fixtures/stories/the-school-garden/story.json` | 5 | 3 | 5 | false |

The ignored copy `dist-demo/stories` holds the same 4 demo packs with the same
counts.

## Packs without missing or generated glosses

These 7 fixture packs in `tests/fixtures/stories` have no missing glosses and no
generated flag. Each has `reviewed: true`.

| Pack id | Path | Glosses | Missing | Generated | Reviewed |
| --- | --- | ---: | ---: | ---: | --- |
| `fun-day-at-the-beach` | `tests/fixtures/stories/fun-day-at-the-beach/story.json` | 13 | 0 | 0 | true |
| `pip-and-the-red-car` | `tests/fixtures/stories/pip-and-the-red-car/story.json` | 15 | 0 | 0 | true |
| `pip-is-brave` | `tests/fixtures/stories/pip-is-brave/story.json` | 16 | 0 | 0 | true |
| `pip-sees-colors` | `tests/fixtures/stories/pip-sees-colors/story.json` | 18 | 0 | 0 | true |
| `pip-the-curious-puppy-feels` | `tests/fixtures/stories/pip-the-curious-puppy-feels/story.json` | 9 | 0 | 0 | true |
| `pips-happy-night` | `tests/fixtures/stories/pips-happy-night/story.json` | 15 | 0 | 0 | true |
| `squeaky-the-small-mouse` | `tests/fixtures/stories/squeaky-the-small-mouse/story.json` | 14 | 0 | 0 | true |

## Monorepo copies

The monorepo holds copies of the same packs with the same gloss counts and flags.

- `apps/www-reading-advantage/public/experience/stories` holds the 4 demo packs.
  Each has 15 generated glosses and `reviewed: false`.
- `packages/game-cartridges-3d/assets/stories` holds the 4 demo packs.
  Each has 15 generated glosses and `reviewed: false`.
- `packages/game-cartridges-3d/tests/fixtures/stories` holds 8 fixture packs.
  `the-new-student` and `the-school-garden` have 3 missing glosses and 5 generated
  glosses each. The other 6 packs have no missing or generated glosses. The
  `pip-the-curious-puppy-feels` pack is absent.
- `packages/advantage-play-kit-3d/tests/fixtures/stories` holds the same 8 fixture
  packs with the same counts.

## Where a pack could not be found

The Forge `tests/fixtures/stories` directory holds `pip-the-curious-puppy-feels`.
Neither monorepo fixture directory holds that pack.
No Thai gloss catalog exists in this repository for the game UI strings.
The monorepo `measure/tracks.md:45` holds the Typing Duel Thai catalog backlog line.
The Thai story content lives in the pack files above, not in a separate catalog.

## Decision of 2026-12-15 23:35 (PM)

The two fixture packs `the-new-student` and `the-school-garden` are test data that
no customer sees. They need no Thai review and no new Thai. Only the 4 demo packs
(60 generated glosses) go through Daniel's gate, Task Uk9tNm93T1lSOGx3YU9uSw.

## Review status of the 4 demo packs (2026-12-16)

Daniel answered "OK" on the 60 generated Thai lines of the 4 demo packs.
The PM relayed the decision on 2026-12-16 04:20. The lines are final with no corrections.
The review document had no changes.

| Pack id | Path | Glosses | Reviewed | Date |
| --- | --- | ---: | --- | --- |
| `aunt-anna-and-the-band` | `demo/public/stories/aunt-anna-and-the-band/story.json` | 15 | true | 2026-12-16 |
| `lilys-toy-box` | `demo/public/stories/lilys-toy-box/story.json` | 15 | true | 2026-12-16 |
| `mia-is-a-big-bear` | `demo/public/stories/mia-is-a-big-bear/story.json` | 15 | true | 2026-12-16 |
| `mias-balloon-animals` | `demo/public/stories/mias-balloon-animals/story.json` | 15 | true | 2026-12-16 |

The review removed `source.translationsGenerated` from each file.
The contract `src/apk3d/contracts/story-input.ts:254` derives `reviewed: true` from that change.
The fixture packs `the-new-student` and `the-school-garden` stay test data with no Thai review.
Record: `docs/thai-review-record.md`. Handoff: `docs/thai-review-handoff.md`.
