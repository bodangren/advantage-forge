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

1. Per pack: `index.reviewed` is false until a named reviewer approves every gloss in the pack.
2. Per gloss: each `translation` (paragraph and vocabulary) records its provenance
   (`workbook`, `model`, or `missing`) and its review state.
3. Review: a review record (reviewer and evidence) can turn `reviewed` to true without
   deleting the provenance of generated text.

A pack-level flag alone cannot meet rule 2. One pack can mix workbook glosses, model
glosses from `THAI_GLOSSES`, and hardcoded practice sentences.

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
| Derivation | `src/apk3d/contracts/story-input.ts:254` | `reviewed: story.source.translationsGenerated !== true` | No separate review state |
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
| G1 | `src/apk3d/contracts/story-input.ts:48-69` | No per-gloss provenance or review field; strict objects reject extra keys | Add an optional per-gloss `translationStatus` (`workbook`, `model`, `missing`, `reviewed`) to paragraph and vocabulary schemas | Forge contract copy, then monorepo mirror |
| G2 | `scripts/apk3d-import.ts:310-318`, `:389` | One model gloss sets the flag for every gloss in the pack | Set the per-gloss marker from the word source, and keep the pack flag when any gloss is model text | Forge |
| G3 | `scripts/apk3d-import-bank.ts:159-162` | Pack flag from package approval only; no per-entry marker | Copy a per-entry marker from package data when present; keep the pack flag | Forge |
| G4 | `scripts/apk3d-import.ts:62-66`, `:420-425` | Hardcoded practice sentence translations carry no marker; pack shows `reviewed: true` | Mark those sentence translations as `model` or record an owner review, so the pack is not `reviewed: true` by default | Forge |
| G5 | `src/apk3d/contracts/story-input.ts:254` | `reviewed` derives only from `translationsGenerated`; a review cannot clear it without deleting provenance | Add optional `source.reviewed` and reviewer evidence, and derive `reviewed` from it while the flag stays true | Forge contract copy, then monorepo mirror |
| G6 | `src/host/selector.ts:49-90`, `src/host/content.ts:13-24` | The demo selector and reader never show that a story is unreviewed | Show an "unreviewed translation" label when `reviewed` is false and block an approved label | Forge |
| G7 | monorepo `packages/game-contracts/src/story-input.ts:135-136`, `:272`, `:310`; monorepo `packages/advantage-play-kit-3d/src/contracts/story-compat.ts:84`, `:99`, `:123` | Monorepo shipping contract has no per-gloss marker or explicit review state | Mirror the Forge contract change in the monorepo | Monorepo only; out of scope for Forge, Forge writes nothing there |
| G8 | monorepo `apps/www-reading-advantage/public/experience/stories`; monorepo `packages/game-cartridges-3d/assets/stories`; monorepo `packages/game-cartridges-3d/tests/fixtures/stories` | Monorepo pack copies carry pack flags only | Regenerate or update those copies after the monorepo contract change | Monorepo only; out of scope for Forge, Forge writes nothing there |

Open decision 1 in `spec.md` affects G6 and G8. If the owner closes the port path as
superseded, G7 and G8 stop blocking the card. The Forge demo still needs G1 to G6 for TD-12.

## 4. Verdict

**Verdict (b): Forge code change needed.**

No per-gloss marker exists. The pack flag is coarse and can be wrong for mixed packs.
A review cannot be recorded without erasing provenance. The demo view shows no label.
G7 and G8 belong to the monorepo only. Forge writes nothing in the monorepo.

Proposed test list (names only, for the Green phase):

- `sets per-gloss marker for workbook and model glosses in one pack`
- `marks hardcoded practice sentence translations`
- `keeps pack reviewed false when any gloss is model text`
- `records reviewer evidence and keeps generated provenance`
- `rejects unknown marker values in strict schemas`
- `selector shows unreviewed label when reviewed is false`
- `index.json matches rebuilt entries for all packs`
- `monorepo contract mirror check is out of scope for Forge`

## 5. Phase state

Phase 3 stays `[~]` until Red and Green finish the gap list above.
Phase 4 (test the reading flow in both renderers and review localized screenshots)
stays open.
