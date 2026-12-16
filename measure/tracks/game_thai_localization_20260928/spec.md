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

## Terms

- Origin names the source of a translation. Values are workbook, model, and missing.
- Review names the check of a gloss and the record of that check.
- Approve names the decision that a qualified reviewer records.
- The `review` field of a gloss holds approved or unreviewed.
- Reviewed names text with complete approval evidence.
- Warning names the UI label that marks unreviewed text.

## Acceptance criteria

### General

- A qualified Thai reviewer checks every generated gloss.
- Unreviewed text stays labeled and is never presented as approved.
- Terminology and reading level follow the owner content policy.
- Review evidence points to each changed story pack.

### Approval evidence (F1)

- `storySourceSchema` accepts an optional `review` object.
- The object holds `approved`, `reviewer`, `date`, and `recordPath`.
- Reviewer, date, and record path are required when `approved` is true. Empty values are no evidence.
- Every gloss keeps its origin. Approval never deletes a model origin.
- Daniel's approval of generated glosses is valid. Origin and review stay separate fields.

### Index derivation (F1)

`toStoryIndexEntry` sets `reviewed` from the source review and the gloss review states.

| Source review state | Evidence | Gloss states | `reviewed` |
| --- | --- | --- | --- |
| Absent, model origin present | none | model, unreviewed | false |
| Absent, no model origin | none | workbook | true |
| False, a rejected review | any | any | false |
| Unsupported, an approval claim with incomplete evidence | incomplete | any | false |
| Partial, complete evidence and some unreviewed glosses | complete | mixed | false |
| Fully documented approval | complete | all translated glosses approved | true |
| Legacy, `thaiGlossesGenerated` mapped to `translationsGenerated`, no review | none | generated | false |

A legacy pack with no generated flag and no review reads `reviewed: true`.

### Demo pack migration (F2)

- Phase 3 is a metadata-only migration. No task in Phase 3 writes Thai text.
- The four demo packs restore `translationsGenerated: true`.
- The four demo packs gain Daniel's review record from `docs/thai-review-record.md`.
- The record names the reviewer, the date, and the record path.
- `demo/public/stories/index.json` is regenerated. Its four rows read `reviewed: true`.
- The rows at current lines 9, 18, 27, and 36 change from false to true.
- The A1 fixtures `the-new-student` and `the-school-garden` get no approval. Their rows stay false.
- A hash check over each story file proves that the Thai text did not change.

### Per-gloss origin and review (F3)

- Paragraphs, vocabulary items, and translated sentences carry an `origin` and a `review` field.
- `buildStory` maps a workbook translation to workbook origin.
- `buildStory` maps a `THAI_GLOSSES` fallback to model origin.
- `buildStory` maps an absent translation to missing origin.
- `withPractice` marks its hardcoded sentence translations as model origin and unreviewed.
- The practice pack `pip-the-curious-puppy-feels` reads `reviewed: false`.
- `tests/fixtures/stories/index.json` is regenerated to match that pack.
- `tests/apk3d/contracts.test.ts:218-240` keeps expectations consistent with that index.
- Strict schemas accept origin and review. Strict schemas reject unknown values.

### Bank import approval (F4)

- The importer reads `text.paragraphs`, `thai.paragraphs`, `glossary`, and `approval.thai.status`.
- `buildBankStory` joins the Thai values of `thai.paragraphs[i]` into one paragraph translation.
- `buildBankStory` maps each `en` pair value to its `th` pair value for extracted sentences.
- An absent or conflicting entry marker leaves that entry unreviewed.
- A pack-level claim does not approve an unreviewed entry.
- A repeat import keeps the saved approval only when the reviewed text matches.
- The Forge evidence sources are `docs/thai-review-record.md` and the saved pack `source.review`.
- Approval applies only to matching reviewed content.

### Unreviewed warning (F5)

- `src/host/strings.en.ts` holds one selector warning string in English.
- `src/host/strings.en.ts` holds one reader warning string in English.
- `Selector.renderStories` shows the selector warning when an index row is `reviewed: false`.
- `Selector.renderStories` shows no approved label for that row.
- `Reader.show` shows the reader warning in read mode and in lookback mode.
- The warning source is the pack. `main.ts` passes only the pack to the reader.
- When the index and the pack disagree, the selector uses the index and the reader uses the pack.
- Neither view hides a warning.

### Test evidence (F6)

- Each gap G1 to G6 has one testable step in plan.md.
- Each step names its Red cases and its Green file changes.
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


## Evidence

- [apk-port.md](../../../docs/apk-port.md)
- [apk-2d3d-program.md](../../../docs/apk-2d3d-program.md)

## Path policy

Existing design, code, script, source, and output paths remain stable. This track adds Measure records.
