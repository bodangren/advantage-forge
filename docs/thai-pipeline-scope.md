# Thai story review marker scope

This document records the Phase 3 scoping step of track `game_thai_localization_20260928`.
It decides what the "reviewed content marker" task needs. It writes no production code.
It contains no Thai text.

## 1. What a reviewed content marker must mean

The rules come from `docs/thai-gloss-audit.md`, the card `spec.md`, the story contract,
and Typing Duel decision D8.

- The `reviewed` flag is one boolean per pack in `index.json`
  (`src/apk3d/contracts/story-input.ts:289-301`).
- The contract derives `reviewed` from the entry states and the documented approval
  (`toStoryIndexEntry`, `src/apk3d/contracts/story-input.ts:389-400`).
  Before G5 it derived `reviewed` from `source.translationsGenerated` alone.
- `source.translationsGenerated: true` marks every gloss in the pack as generated
  (`scripts/apk3d-import.ts:77`, `scripts/apk3d-import-bank.ts:161`).
- The old field `source.thaiGlossesGenerated` maps to `translationsGenerated`
  (`src/apk3d/contracts/story-input.ts:533`, `:548`).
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

Origin and review are separate fields. Daniel approved 60 generated entries on 2026-12-16:
3 paragraph and 12 vocabulary translations in each demo pack. Their origin stays `model`.
The approval makes their review `approved`. It does not cover the sentence translations.
Daniel approved the 39 sentence translations on 2026-12-17. Their origin stays `model`
and their review is `approved` (`docs/thai-review-record.md`).
A pack-level flag alone cannot meet rule 1. One pack can mix workbook glosses, model
glosses from `THAI_GLOSSES`, and hardcoded practice sentences.
Model text reads `reviewed: true` only when every entry is approved and a documented approval exists.
After Daniel's two answers, the four demo rows read `reviewed: true`.
No task in Phase 3 writes Thai text. A hash check proves that the text did not change.

## 2. Current pipeline state

State after Phase 3 (2026-12-17): G1 to G6 landed. The pipeline carries a per-gloss
`origin` and `review` marker and a pack `source.review`. The selector and the reader
show the warning. The table below follows the code at that state.

| Stage | Path and line | What it does | Marker state |
| --- | --- | --- | --- |
| Workbook import marker | `scripts/apk3d-import.ts:298-331` | Sets `origin` on each paragraph and word; sets `translationsGenerated` when a model gloss exists | Per-gloss origin |
| Practice import write | `scripts/apk3d-import.ts:422-441` (`withPractice`) | Adds practice sentences with hardcoded Thai text | Origin `model`, review `unreviewed` |
| Bank import marker | `scripts/apk3d-import-bank.ts:113-337` | Reads pair and glossary markers; `approval.thai.status` only permits an approved marker | Per-gloss origin and review |
| Index build | `scripts/apk3d-import.ts:458`, `:477`, `scripts/apk3d-import-bank.ts:410` | Calls `toStoryIndexEntry` | Derived from entry states |
| Schema | `src/apk3d/contracts/story-input.ts:48-203` | Strict entries with optional `origin` and `review`; `source.review` holds the evidence | Per-gloss and per-pack |
| Index schema | `src/apk3d/contracts/story-input.ts:289-301` | Requires `reviewed: boolean` | Per-pack boolean |
| Derivation | `src/apk3d/contracts/story-input.ts:315-400` (`toStoryIndexEntry` at `:389-400`) | `reviewed` from entry states and the documented approval | Revised in G5 |
| Legacy conversion | `src/apk3d/contracts/story-input.ts:489-576` | Maps `thaiGlossesGenerated` to `translationsGenerated` | Pack flag only |
| Loader | `src/host/content.ts:13-24` | Parses index and packs | Carries `reviewed` unchanged |
| Selector view | `src/host/selector.ts:176` | Shows the warning when the index row reads `reviewed: false` | Reads `reviewed` (G6) |
| Reader view | `src/host/reader.ts:104` | Shows the warning when `toStoryIndexEntry(story).reviewed` is false | Reads the pack (G6) |
| Audit | `scripts/thai-gloss-audit.mjs:45-68` | Reads pack flag and index flag only | No per-gloss read |
| Monorepo contract copy | monorepo `packages/game-contracts/src/story-input.ts:135-136`, `:272`, `:310` | Same pack flag and derivation | Same limit |
| Monorepo legacy conversion | monorepo `packages/advantage-play-kit-3d/src/contracts/story-compat.ts:84`, `:99`, `:123` | Maps `thaiGlossesGenerated` | Pack flag only |

The packs on disk read as follows.

- `demo/public/stories/index.json` sets `reviewed: true` for all 4 packs
  (Daniel approved the glosses on 2026-12-16 and the sentences on 2026-12-17).
- `tests/fixtures/stories/index.json` sets `reviewed: false` for the two A1 packs.
- `tests/fixtures/stories/pip-the-curious-puppy-feels/story.json` has the pack flag,
  sentence markers `model` and `unreviewed`, and `reviewed: false` (G4).

## 3. Gaps

| Gap | Path and line | Missing | Smallest change | Owner |
| --- | --- | --- | --- | --- |
| G1 | `src/apk3d/contracts/story-input.ts:48-83`, `:124-132`, `:293-295` | No per-gloss origin or review; no `source.review`; strict objects reject extra keys | First in plan order. Add optional `origin` (`workbook`, `model`, `missing`) and `review` (`approved`, `unreviewed`) to paragraph, vocabulary, and sentence schemas. Add `source.review` with `approved`, `reviewer`, `date`, `recordPath`. The parser rejects incomplete evidence | Forge contract copy, then monorepo mirror |
| G2 | `scripts/apk3d-import.ts:310-318`, `:389` | One fallback gloss sets the flag for a mixed pack | Set origin from the word source; keep `translationsGenerated: true` when any gloss has model origin | Forge |
| G3 | `scripts/apk3d-import-bank.ts:40-58`, `:99-113`, `:201-209` | Pairs and glossary items carry no markers; pack flag from `approval.thai.status` only; a repeat import can lose approval | Read `origin` and `review` on pairs and glossary items (keys and values in spec.md); keep saved entry decisions only for unchanged text; keep the saved pack `source.review` while a saved approved entry survives | Forge |
| G4 | `scripts/apk3d-import.ts:62-66`, `:420-425`; `tests/fixtures/stories/pip-the-curious-puppy-feels/story.json` | Hardcoded practice sentence translations have no marker; the stored pack has no flag; the fixture index reads true | Set origin `model` and review `unreviewed` in `withPractice` and in the stored pack; set the pack flag; align the flag assertions; regenerate the fixture index | Forge |
| G5 | `src/apk3d/contracts/story-input.ts:245-255` | The flag alone drives `reviewed`; approval must not delete provenance | Derive `reviewed` from entry states and the documented approval (spec.md); migrate the four demo packs with entry markers; the 39 sentences stay unreviewed; prepare a review list for Daniel | Forge contract copy, then monorepo mirror |
| G6 | `src/host/selector.ts:169-180`, `src/host/reader.ts:85-129`, `src/host/strings.en.ts` | The selector and reader show no warning | Add two English warning strings; `Selector.renderStories` uses the index; `Reader.show` uses the pack in both modes; each view follows its own input (table in spec.md) | Forge |
| G7 | monorepo `packages/game-contracts/src/story-input.ts:135-136`, `:272`, `:310`; monorepo `packages/advantage-play-kit-3d/src/contracts/story-compat.ts:84`, `:99`, `:123` | Monorepo shipping contract has no per-gloss marker or explicit review state | Mirror the Forge contract change in the monorepo | Monorepo only; out of scope for Forge, Forge writes nothing there |
| G8 | monorepo `apps/www-reading-advantage/public/experience/stories`; monorepo `packages/game-cartridges-3d/assets/stories`; monorepo `packages/game-cartridges-3d/tests/fixtures/stories` | Monorepo pack copies carry pack flags only | Regenerate or update those copies after the monorepo contract change | Monorepo only; out of scope for Forge, Forge writes nothing there |

Status of 2026-12-17: G1 to G6 landed in Forge. The gap table above is the scoping
record. G7 and G8 stay with the monorepo.

Open decision 1 in `spec.md` affects G6 and G8. If the owner closes the port path as
superseded, G7 and G8 stop blocking the card. The Forge demo still needs G1 to G6 for TD-12.

## 4. Verdict

**Verdict (b): Forge code change needed.** This verdict is the scoping result.
G1 to G6 made the change (section 5).

No per-gloss marker exists. The pack flag is coarse and can be wrong for mixed packs.
A review cannot be recorded without erasing provenance. The demo view shows no label.
G7 and G8 belong to the monorepo only. Forge writes nothing in the monorepo.

Red case list (names only). Green turns each case to pass. The plan holds the full lists, the order
(G1, G5, G2, G3, G4, G6), and the existing-behaviour checks that pass before and after Green.

- G1: `strict schemas accept origin and review on paragraphs, vocabulary, and sentences`
- G1: `rejects unknown origin and review values`
- G1: `parseStoryInput throws when approved is true and reviewer, date, or recordPath is missing or empty`
- G5: `explicit unreviewed overrides the workbook default`
- G5: `approved entries without a documented approval read false`
- G5: `model entries with no review field stay unreviewed under a documented approval`
- G5: `partial approval reads false`
- G5: `full approval reads true`
- G5: `approved model text keeps the generated origin and reads true`
- G5: `the demo index rows match the packs and each pack reads partial`
- G5: `the list holds every unreviewed sentence of the four demo packs`
- G2: `workbook translation gets workbook origin`
- G2: `fallback gloss gets model origin`
- G2: `absent paragraph translation gets missing origin`
- G3: `absent pair marker writes an explicit unreviewed entry`
- G3: `mixed pair origins give the paragraph model origin`
- G3: `repeat import keeps a saved decision for an unchanged entry that has no marker`
- G4: `hardcoded practice sentences get model origin and unreviewed`
- G4: `the stored practice pack carries the flag and the sentence markers the importer writes`
- G6: `index false and pack approved: the selector warns and the reader does not`
- G6: `index true and pack not approved: the selector does not warn and the reader warns`
- G6: `reader shows no warning in read mode for an approved pack`
- Out of scope for Forge: `monorepo contract mirror check` (G7 and G8 stay with the monorepo)

Existing-behaviour check: `the thai text hash is unchanged`. It passes before and after Green.

## 5. Phase state

G1 to G6 landed in Phase 3. G7 and G8 stay with the monorepo.
Phase 4 (test the reading flow in both renderers and review localized screenshots)
stays open.
