# Thai story review marker scope

This document records the Phase 3 scoping step of track `game_thai_localization_20260928`.
It decides what the "reviewed content marker" task needs. It writes no production code.
It contains no Thai text.

## 1. What a reviewed content marker must mean

The rules come from `docs/thai-gloss-audit.md`, the card `spec.md`, the story contract,
and Typing Duel decision D8.

- The existing `reviewed` flag is one boolean per pack in `index.json`
  (`src/apk3d/contracts/story-input.ts:228`).
- The contract derives `reviewed` from `source.translationsGenerated`
  (`src/apk3d/contracts/story-input.ts:254`).
- `source.translationsGenerated: true` marks every gloss in the pack as generated
  (`scripts/apk3d-import.ts:77`, `scripts/apk3d-import-bank.ts:161`).
- The old field `source.thaiGlossesGenerated` maps to `translationsGenerated`
  (`src/apk3d/contracts/story-input.ts:386`, `:425`).
- Typing Duel decision D8 holds Thai UI text behind Daniel's gate and closes the track
  without a Thai catalog (`measure/archive/game_typing_duel_20261009/spec.md:73`).
  D8 means unreviewed Thai text must not ship or present as approved.
- Track acceptance says that unreviewed text remains labeled and cannot be presented as
  approved (`measure/tracks/game_thai_localization_20260928/spec.md:10`).
- Track open decision 1 proposes to close the port path as superseded. The Forge demo
  keeps its stories with generated glosses marked as generated. The owner has not decided.

A reviewed content marker must mean three things.

1. Per gloss: each translated paragraph, vocabulary item, and sentence records its origin
   (`workbook`, `model`, or `missing`) and its review (`approved` or `unreviewed`).
2. Per pack: `source.review` records the reviewer, the date, and the record path when a
   reviewer approves the glosses.
3. Per index row: `reviewed` is true only for complete approval of the matching glosses.

Origin and review are separate fields. Daniel approved generated glosses on 2026-12-16.
Their origin stays `model`. The approval makes their review `approved`.
A pack-level flag alone cannot meet rule 1. One pack can mix workbook glosses, model
glosses from `THAI_GLOSSES`, and hardcoded practice sentences.
Model text with complete approval reads `reviewed: true`.
No task in Phase 3 writes Thai text. A hash check proves that the text did not change.

## 2. Current pipeline state

The Forge pipeline carries one pack-level flag end to end. It does not carry a per-gloss
marker. No view reads the `reviewed` flag.

| Stage | Path and line | What it does | Marker state |
| --- | --- | --- | --- |
| Workbook import marker | `scripts/apk3d-import.ts:310-318` | Sets `translationsGenerated` when `THAI_GLOSSES` supplies a word | Sets pack flag for a mixed pack |
| Workbook import write | `scripts/apk3d-import.ts:386-390` | Writes `source.translationsGenerated` | Pack flag only |
| Practice import write | `scripts/apk3d-import.ts:420-425` | Adds practice sentences with hardcoded Thai text | Marker not set |
| Bank import write | `scripts/apk3d-import-bank.ts:159-162` | Sets pack flag from `pkg.approval.thai.status` | Pack flag only |
| Index build | `scripts/apk3d-import.ts:459`, `scripts/apk3d-import-bank.ts:207` | Calls `toStoryIndexEntry` | Derived from pack flag |
| Schema | `src/apk3d/contracts/story-input.ts:48-69`, `:130` | Strict paragraphs and vocabulary; source has `translationsGenerated` | No per-gloss field |
| Index schema | `src/apk3d/contracts/story-input.ts:228` | Requires `reviewed: boolean` | Per-pack boolean |
| Derivation | `src/apk3d/contracts/story-input.ts:254` | `reviewed` from `translationsGenerated` only | No separate review state; revised in G5 |
| Legacy conversion | `src/apk3d/contracts/story-input.ts:386-425` | Maps `thaiGlossesGenerated` to `translationsGenerated` | Pack flag only |
| Loader | `src/host/content.ts:13-24` | Parses index and packs | Carries `reviewed` unchanged |
| Selector view | `src/host/selector.ts:49-90` | Reads `StoryIndexEntry` rows | Never reads `reviewed` |
| Audit | `scripts/thai-gloss-audit.mjs:45-68` | Reads pack flag and index flag only | No per-gloss read |
| Monorepo contract copy | monorepo `packages/game-contracts/src/story-input.ts:135-136`, `:272`, `:310` | Same pack flag and derivation | Same limit |
| Monorepo legacy conversion | monorepo `packages/advantage-play-kit-3d/src/contracts/story-compat.ts:84`, `:99`, `:123` | Maps `thaiGlossesGenerated` | Pack flag only |

The packs on disk follow the same split.

- `demo/public/stories/index.json` sets `reviewed: false` for all 4 packs.
- `tests/fixtures/stories/index.json:71`, `:79` sets `reviewed: false` for the two A1 packs.
- `tests/fixtures/stories/pip-the-curious-puppy-feels/story.json` has no pack flag and
  `reviewed: true`, although its import adds hardcoded sentence translations.

## 3. Gaps

| Gap | Path and line | Missing | Smallest change | Owner |
| --- | --- | --- | --- | --- |
| G1 | `src/apk3d/contracts/story-input.ts:48-83`, `:293-295` | No per-gloss origin or review; strict objects reject extra keys | Add optional `origin` (`workbook`, `model`, `missing`) and `review` (`approved`, `unreviewed`) to paragraph, vocabulary, and sentence schemas | Forge contract copy, then monorepo mirror |
| G2 | `scripts/apk3d-import.ts:310-318`, `:389` | One fallback gloss sets the flag for a mixed pack | Set origin from the word source; keep `translationsGenerated: true` when any gloss has model origin | Forge |
| G3 | `scripts/apk3d-import-bank.ts:44-58`, `:96-113`, `:201-209` | Pack flag from `approval.thai.status` only; a repeat import can lose approval | Read `thai.paragraphs` pairs and `glossary` markers; keep the saved pack `source.review` only for matching text | Forge |
| G4 | `scripts/apk3d-import.ts:62-66`, `:420-425` | Hardcoded practice sentence translations have no marker; the fixture index reads true | Set origin `model` and review `unreviewed`; regenerate the fixture index | Forge |
| G5 | `src/apk3d/contracts/story-input.ts:124-132`, `:245-255` | The flag alone drives `reviewed`; approval must not delete provenance | Add `source.review` with `approved`, `reviewer`, `date`, `recordPath`; derive `reviewed` from the table in spec.md; migrate the four demo packs | Forge contract copy, then monorepo mirror |
| G6 | `src/host/selector.ts:169-180`, `src/host/reader.ts:85-129`, `src/host/strings.en.ts` | The selector and reader show no warning | Add two English warning strings; `Selector.renderStories` uses the index; `Reader.show` uses the pack in both modes | Forge |
| G7 | monorepo `packages/game-contracts/src/story-input.ts:135-136`, `:272`, `:310`; monorepo `packages/advantage-play-kit-3d/src/contracts/story-compat.ts:84`, `:99`, `:123` | Monorepo shipping contract has no per-gloss marker or explicit review state | Mirror the Forge contract change in the monorepo | Monorepo only; out of scope for Forge, Forge writes nothing there |
| G8 | monorepo `apps/www-reading-advantage/public/experience/stories`; monorepo `packages/game-cartridges-3d/assets/stories`; monorepo `packages/game-cartridges-3d/tests/fixtures/stories` | Monorepo pack copies carry pack flags only | Regenerate or update those copies after the monorepo contract change | Monorepo only; out of scope for Forge, Forge writes nothing there |

Open decision 1 in `spec.md` affects G6 and G8. If the owner closes the port path as
superseded, G7 and G8 stop blocking the card. The Forge demo still needs G1 to G6 for TD-12.

## 4. Verdict

**Verdict (b): Forge code change needed.**

No per-gloss marker exists. The pack flag is coarse and can be wrong for mixed packs.
A review cannot be recorded without erasing provenance. The demo view shows no label.
G7 and G8 belong to the monorepo only. Forge writes nothing in the monorepo.

Red case list (names only). Green turns each case to pass. Order follows the plan.

- `workbook translation gets workbook origin`
- `fallback gloss gets model origin`
- `absent translation gets missing origin`
- `hardcoded practice sentences get model origin and unreviewed`
- `approval evidence is required when approved is true`
- `toStoryIndexEntry covers absent, false, unsupported, partial, fully documented, and legacy review`
- `approved model text keeps the generated origin`
- `rejects unknown origin and review values in strict schemas`
- `the demo index rows match the packs`
- `the thai text hash is unchanged`
- `selector warns when an index row is unreviewed`
- `reader warns in read mode and in lookback mode`
- `index and pack disagree but both warnings show`
- `repeat import keeps approval only for matching text`
- `monorepo contract mirror check is out of scope for Forge`

## 5. Phase state

Phase 3 stays `[~]` until Red and Green finish the gap list above.
Phase 4 (test the reading flow in both renderers and review localized screenshots)
stays open.
