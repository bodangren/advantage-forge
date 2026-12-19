# Review Thai story content

## Purpose

Review generated Thai glosses and localization content before the APK port uses those story packs.

## Revision after spec review round 1

The spec review of round 1 failed. Result:
`measure/runs/game_thai_localization_20260928/spec-review-5558d93.json`.
This revision resolves findings F1 to F6. Each location below holds the fix.

- F1: "Approval evidence" and "Index derivation" below, and G5 in plan.md.
- F2: "Demo pack migration" below, and G5 in plan.md.
- F3: "Per-gloss origin and review" below, and G1, G2, G4 in plan.md.
- F4: "Bank import approval" below, and G3 in plan.md.
- F5: "Unreviewed warning" below, and G6 in plan.md.
- F6: "Test evidence" below, and the test step of each gap in plan.md.

## Revision after spec review round 2

The spec review of round 2 failed. Result:
`measure/runs/game_thai_localization_20260928/spec-review-7c4fe37.json`.
F2 was resolved in round 2. This revision resolves F1 and F3 to F8.

- F1: "Approval evidence" and "Index derivation" below, and G1 and G5 in plan.md.
  Schema rejection and a false index result are separate rules.
  An explicit unreviewed entry overrides the workbook default.
  A gloss without a review field stays unreviewed under a documented approval.
- F3: "Per-gloss origin and review" below, and G4 in plan.md.
  G4 migrates the stored pack `pip-the-curious-puppy-feels` and aligns the flag assertions.
- F4: "Bank import approval" below, and G3 in plan.md.
  The marker keys, the allowed values, the mixed paragraph origin, and the saved decisions are defined.
- F5: "Unreviewed warning" below, and G6 in plan.md.
  A table gives the warning in each view for both disagreement directions.
- F6: "Test evidence" below, and the Red and existing-behaviour lists in plan.md.
  G6 has an approved case with no warning. G2 and G5 no longer contradict each other.
  Each task separates existing-behaviour checks from new failing cases.
- F7: "Approval scope" and "Demo pack migration" below, and G5 in plan.md.
  Daniel's approval covers 60 entries. The sentence translations stay unreviewed.
  The four demo rows are partial until Daniel reviews the sentences in a separate gate.
- F8: "Test evidence" below, and the order in plan.md.
  G1 now carries the minimum schema change and runs first. G5 follows with the demo markers.
  Each stage has its own tests, so the partial and full cases run after G1.

Round 3 review is not run. The orchestrator accepts the remaining findings as risks by default.
The PM can reverse this default.

## Terms

- Origin names the source of a translation. Values are workbook, model, and missing.
- Review names the check of a gloss and the record of that check.
- Approve names the decision that a qualified reviewer records.
- The `review` field of a gloss holds approved or unreviewed.
- An entry is one paragraph translation, one vocabulary translation, or one sentence translation.
- A documented approval is a `source.review` object with `approved: true` and complete evidence.
- Reviewed names a pack where every entry is approved and a documented approval exists.
- Warning names the UI label that marks unreviewed text.

## Acceptance criteria

### General

- A qualified Thai reviewer checks every generated gloss.
- Unreviewed text stays labeled and is never presented as approved.
- Terminology and reading level follow the owner content policy.
- Review evidence points to each changed story pack.

### Approval scope (F7)

Decision of the orchestrator by default. The PM can reverse it.

- Daniel's approval of 2026-12-16 covers 60 entries. Each demo pack has 3 paragraph translations and
  12 vocabulary translations in that record (`docs/thai-review-record.md`).
- The approval does not cover sentence translations. The four demo packs hold 39 of them:
  9 in `aunt-anna-and-the-band`, 7 in `lilys-toy-box`, 12 in `mia-is-a-big-bear`, and 11 in `mias-balloon-animals`.
- A sentence does not inherit the approval of its paragraph. Each sentence needs its own review.
- The sentences stay unreviewed until Daniel reviews them in a separate gate.
- The four demo rows are partial until then. They read `reviewed: false`.
- The build writes no Thai text. A review list copies the existing text unchanged.
- Tests read entry counts from the packs. No test holds a fixed count.

### Approval evidence (F1)

- `storySourceSchema` accepts an optional `review` object.
- The object holds `approved`, `reviewer`, `date`, and `recordPath`.
- `date` is an ISO date (`YYYY-MM-DD`). Reviewer and record path are text with at least one character.
- `approved: true` requires reviewer, date, and record path. Empty values are no evidence.
- `approved: false` is a rejected review. It needs no other field.
- Every gloss keeps its origin. Approval never deletes a model origin.
- Daniel's approval of generated glosses is valid. Origin and review stay separate fields.

### Schema rejection and index result (F1)

These are two rules. Do not mix them.

- Schema rejection: `parseStoryInput` throws for `approved: true` with a missing or empty reviewer,
  date, or record path. It also throws for an unknown origin or review value and for an unknown key
  (`src/apk3d/contracts/story-input.ts:209-212`).
- Index result: `toStoryIndexEntry` receives a parsed story. It never throws.
  When a caller passes an object that skipped the parser and the approval evidence is incomplete,
  it returns `reviewed: false`.
- A pack that fails the parser has no index row.

### Entry state and index derivation (F1)

The state of one entry follows these rules. The first rule that matches wins.

1. `review: 'unreviewed'` makes the entry unreviewed. This overrides a workbook origin.
2. `review: 'approved'` makes the entry approved. It counts only with a documented approval.
3. With no `review` field and origin `workbook`, the entry is approved by the workbook default.
4. With no `review` field and origin `model`, the entry is unreviewed.
5. With no `review` field and no origin, the entry is unreviewed when `translationsGenerated` is true.
   It is approved when the flag is absent (legacy default).
6. An entry with no translation is not counted. The schema rejects origin `missing` together with a
   translation. On an object that skipped the parser, such an entry counts as unreviewed.
   (updated 2026-12-17 after the Phase 3 reviews)

A documented approval never changes an entry state. A model entry with no `review` field stays
unreviewed under a documented approval. Daniel's approval reaches an entry only through that
entry's own `review: 'approved'`.

`toStoryIndexEntry` sets `reviewed` to false when any of these is true.

- `source.review.approved` is false.
- Any counted entry is unreviewed.
- Any entry is approved by `review: 'approved'` and no documented approval exists.

Otherwise `reviewed` is true.

| Case | `parseStoryInput` | `reviewed` |
| --- | --- | --- |
| No review, no markers, flag absent (workbook text) | accepts | true |
| No review, no markers, flag true (legacy generated, also from `thaiGlossesGenerated`) | accepts | false |
| Any entry with `review: 'unreviewed'`, also a workbook entry | accepts | false |
| `source.review.approved` false | accepts | false |
| `approved: true` with a missing or empty reviewer, date, or record path | throws | false when the object skips the parser |
| Entries `approved` and no documented approval | accepts | false |
| Documented approval, model entries with no `review` field | accepts | false |
| Documented approval, partial: some entries unreviewed | accepts | false |
| Documented approval, every counted entry approved (explicit, or workbook default) | accepts | true |

### Demo pack migration (F2, F7, F8)

- Phase 3 is a metadata-only migration. No task in Phase 3 writes Thai text.
- A hash over the Thai strings of each story file proves that the text did not change.
  The hash covers paragraph, vocabulary, and sentence translations. It does not cover metadata.
- G1 adds the schema fields first. G5 then migrates the four demo packs.
- Each of the four demo packs restores `translationsGenerated: true`.
- Each pack gains a `source.review` object with Daniel as reviewer, the date 2026-12-16, and the record path
  `docs/thai-review-record.md`.
- The paragraph and vocabulary entries of each pack get origin `model` and `review: 'approved'`.
- The sentence entries of each pack get origin `model` and `review: 'unreviewed'`.
- The four rows in `demo/public/stories/index.json` read `reviewed: false` (partial).
  The rows at current lines 9, 18, 27, and 36 stay false. They now agree with the derivation.
- The A1 fixtures `the-new-student` and `the-school-garden` get no approval. Their rows stay false.
- A review list copies the 39 sentence translations unchanged for Daniel's separate review.
- After Daniel approves the sentences, a later task sets those entries to `review: 'approved'`.
  The four rows then read `reviewed: true`. That task waits for the Thai gate.

### Per-gloss origin and review (F3)

- Paragraphs, vocabulary items, and translated sentences carry optional `origin` and `review` fields.
- `buildStory` maps a workbook translation to workbook origin.
- `buildStory` maps a `THAI_GLOSSES` fallback to model origin.
- `buildStory` maps an absent paragraph translation to missing origin.
  A vocabulary word with no meaning still throws, as in `scripts/apk3d-import.ts:314-316`.
- `withPractice` marks its hardcoded sentence translations as model origin and unreviewed.
- The stored pack `tests/fixtures/stories/pip-the-curious-puppy-feels/story.json` gets the same change:
  `source.translationsGenerated: true`, and origin `model` with `review: 'unreviewed'` on its three
  practice sentence translations. Regenerating the index alone would not change its row.
- The pack reads `reviewed: false`. `tests/fixtures/stories/index.json` is regenerated to match.
- The flag assertions follow this choice:
  `tests/apk3d/contracts.test.ts:123-131` and `tests/games/monster-encounters/content.test.ts:8-22`
  expect `translationsGenerated: true` for the practice pack and for the two A1 fixtures.
- `tests/apk3d/contracts.test.ts:218-240` expects `reviewed: false` for the practice pack.
- Strict schemas accept origin and review. Strict schemas reject unknown values.

### Bank import approval (F4)

The importer reads `text.paragraphs`, `thai.paragraphs`, `glossary`, and `approval.thai.status`.

- Marker keys: each pair in `thai.paragraphs` and each `glossary` item may carry `origin` and `review`.
- Allowed `origin` values in a package: `workbook` and `model`. An absent pair gives origin `missing`.
- Allowed `review` values in a package: `approved` and `unreviewed`.
- An unknown marker value stops the import with an error.
- `buildBankStory` joins the Thai values of `thai.paragraphs[i]` with a space into one paragraph translation.
  This behavior exists in `scripts/apk3d-import-bank.ts:99-102`.
- `buildBankStory` maps each `en` pair value to its `th` pair value for extracted sentences.
  A sentence takes the markers of its matching pair. A sentence with no pair has origin `missing`.
- Mixed paragraph origin: the paragraph origin is `workbook` only when every pair is `workbook`.
  It is `model` when any pair is `model`. It has no origin when a pair has no origin marker.
- Paragraph review: the paragraph is `approved` only when every pair is `approved`.
  Otherwise it is `unreviewed`.
- An absent entry marker leaves the entry unreviewed. The importer writes an explicit `review: 'unreviewed'`.
  The entry then ignores the workbook default.
- Conflicting markers leave the entry unreviewed. A conflict is one of these:
  two pairs with the same `en` and a different `th` or a different marker, or an entry marked
  `approved` when `approval.thai.status` is not `approved`.
- `approval.thai.status` never approves an entry. It only permits an `approved` entry marker.
  This replaces the pack-level flag rule at `scripts/apk3d-import-bank.ts:161`.
- The importer sets `translationsGenerated: true` when any counted entry has no `workbook` origin.
- A marker is not evidence. A pack needs a documented approval for any approved entry to count.
- The Forge evidence source is the saved pack `source.review`.
  Its `recordPath` must name an existing file, here `docs/thai-review-record.md`. The importer does not parse that file.
  When the path does not exist, the importer drops `source.review`.
- A repeat import reads the saved pack of the same id before it writes (`scripts/apk3d-import-bank.ts:201-209`).
  A saved entry decision survives only when the entry is unchanged and the incoming entry has no marker.
  - The match key is the vocabulary `id`, the paragraph index with its English text, and the sentence `id` with its text.
  - The Thai text and the English text of the entry must match exactly.
  - Both saved values survive: `origin` and `review` (`approved` or `unreviewed`).
  - A changed or new entry becomes unreviewed.
  - An incoming marker that passes the checks above wins over the saved decision.
- The saved `source.review` survives only when every approved output entry matches a saved approved entry.
  The Thai text and the English text of the entry must be unchanged. Changed or new approved text drops
  `source.review`, so the pack reads `reviewed: false`. A package that re-asserts an approved marker on
  unchanged text keeps the approval. (updated 2026-12-17 after the Phase 3 reviews)
- Approval applies only to matching reviewed content.

### Unreviewed warning (F5)

- `src/host/strings.en.ts` holds one selector warning string in English.
- `src/host/strings.en.ts` holds one reader warning string in English.
- `Selector.renderStories` reads the index row. It shows the selector warning when the row is `reviewed: false`.
- `Selector.renderStories` shows no approved label for that row.
- `Reader.show` reads the pack only. `main.ts` passes only the pack to the reader (`src/host/main.ts:297`, `:383`).
  It derives the state with `toStoryIndexEntry(pack).reviewed`.
- `Reader.show` shows the reader warning in read mode and in lookback mode when that state is false.
- Each view uses its own input. A view never hides a warning that its own input requires.
  A view never shows a warning that its own input does not require.

| Index row | Pack state | Selector | Reader (read and lookback) |
| --- | --- | --- | --- |
| false | approved | warning | no warning |
| true | not approved | no warning | warning |
| false | not approved | warning | warning |
| true | approved | no warning | no warning |

The first row is a stale index with an approved pack. The second row is an index that claims too much.
The index test in G5 and the audit catch both on disk.

### Test evidence (F6, F8)

- Each gap G1 to G6 has one testable step in plan.md. G5 has separate tasks.
- Each step names its Red cases, its existing-behaviour checks, and its Green file changes.
- A Red case fails before Green. An existing-behaviour check passes before and after Green.
  It guards a behavior that the step must keep.
- Each gap has a case where the state is approved or unchanged. A view or rule that always warns,
  or always returns false, fails that case.
- G1 runs first and adds only optional fields. The partial and full cases of G5 need those fields.
- Phase 4 screenshots do not replace these assertions.

## Open decisions

Waiting for the owner (2026-10-04). Each item has a proposal.

1. The port no longer uses Forge story packs. Since 4 October 2026 the games in Primary Advantage
   read the student's saved flashcards, with the translations the app already holds (track
   `game_flashcard_input_20261004`), and there is no story picker. The app code reads no file of
   `public/stories/`. Proposal: close this track as superseded for the port. The Forge demo keeps
   its stories with the generated glosses marked as generated (TD-12 stays open for the demo).
2. The game strings (briefings, hints such as "Drag to move", and HUD labels) exist only in
   English. Proposal: a new track adds Thai strings for the briefings and hints, never for the
   words that the student practices; a Thai reviewer checks them.
3. Sentence review (default of the orchestrator, 2026-12-16): the 39 demo sentences need a separate review by Daniel.
   Proposal: Daniel reviews the list file. The four demo rows stay false until then.


## Evidence

- [apk-port.md](../../../docs/apk-port.md)
- [apk-2d3d-program.md](../../../docs/apk-2d3d-program.md)

## Path policy

Existing design, code, script, source, and output paths remain stable. This track adds Measure records.
