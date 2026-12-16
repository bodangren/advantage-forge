# Review Thai story content

Status: new. The plan records execution state. Linked documents retain design detail.

## Phase 1: Content contract

- [x] Task: List story packs with missing or generated Thai glosses.
  - Result: `docs/thai-gloss-audit.md`; script `scripts/thai-gloss-audit.mjs`. Found 4 demo packs (15/15 generated glosses each, reviewed false), 9 fixture packs (7 reviewed with 0 missing; `the-new-student` and `the-school-garden` have 3 missing and 5 generated glosses each, reviewed false), and monorepo copies of the same packs. Audit commit: 7625234e. Follow-up commit: 14e643a1.

## Phase 2: Review

- [x] Task: Obtain a qualified Thai review for each pack.
  - Result: Daniel OK, 60 lines final, no corrections, no unresolved terms; Task Uk9tNm93T1lSOGx3YU9uSw, subtask Unl2OVYxejAxZHIyNVZLeQ; record docs/thai-review-record.md; data commit 5217c621
- [x] Task: Record corrections, reviewer evidence, and unresolved terms.
  - Result: Daniel OK, 60 lines final, no corrections, no unresolved terms; Task Uk9tNm93T1lSOGx3YU9uSw, subtask Unl2OVYxejAxZHIyNVZLeQ; record docs/thai-review-record.md; data commit 5217c621

## Phase 3: Integration

Scope: the Forge demo, the two importers, and the host views. G7 and G8 stay with the monorepo.
Forge writes nothing in the monorepo. No task in this phase writes Thai text.
Phase 4 screenshots do not replace the Red and Green assertions.

Order: G5, G1, G2, G3, G4, G6. G5 comes first. Approval must not depend on deleting provenance.
Each gap has one testable step. Red cases fail before Green. Green cases pass after the change.
Do not pin test counts here or in spec.md.

### G5: Record review evidence and migrate the demo packs

- [ ] Task: Add approval evidence to the contract. Migrate the four demo packs.
  - Files: `src/apk3d/contracts/story-input.ts`; `demo/public/stories/<id>/story.json`;
    `demo/public/stories/index.json`.
  - Red file `tests/apk3d/contracts.test.ts`: case `approval evidence is required when approved is true`;
    case `toStoryIndexEntry covers absent, false, unsupported, partial, fully documented, and legacy review`;
    case `approved model text keeps the generated origin`.
  - Red file `tests/host/demo-stories.test.ts`: case `the demo index rows match the packs`;
    case `the thai text hash is unchanged`.
  - Green: add optional `source.review` with `approved`, `reviewer`, `date`, `recordPath`.
    Derive `reviewed` from the table in spec.md. Restore `translationsGenerated: true` on the
    four packs. Add Daniel's record from `docs/thai-review-record.md`. Regenerate the demo index.
  - Done when: the four demo rows read `reviewed: true`; the current false rows at lines 9, 18,
    27, and 36 agree with the derivation; both A1 fixtures read `reviewed: false`; the hash check
    reports no Thai text change.
  - Result: pending.

### G1: Add per-gloss origin and review fields

- [ ] Task: Add origin and review to the strict gloss schemas.
  - Files: `src/apk3d/contracts/story-input.ts` (paragraph, vocabulary, sentence, and practice schemas).
  - Red file `tests/apk3d/contracts.test.ts`: case `strict schemas accept origin and review`;
    case `rejects unknown origin and review values`; case `legacy conversion keeps the generated origin`.
  - Green: add optional `origin` with workbook, model, missing. Add optional `review` with approved,
    unreviewed. Keep `.strict()` on every schema.
  - Done when: the three gloss schemas accept the declared values; unknown values fail validation;
    extra keys still fail; the legacy pack keeps its model origin.
  - Result: pending.

### G2: Set origins in the workbook importer

- [ ] Task: Mark the origin of each gloss that `buildStory` writes.
  - Files: `scripts/apk3d-import.ts`.
  - Red file `tests/apk3d/story-import.test.ts`: case `workbook translation gets workbook origin`;
    case `fallback gloss gets model origin`; case `absent translation gets missing origin`;
    case `one model gloss keeps the pack generated flag`.
  - Red file `tests/apk3d/contracts.test.ts`: case `pack reviewed false when any gloss is model text`.
  - Green: read the word source for each translation. Set origin from that source. Keep
    `translationsGenerated: true` when any gloss has model origin. Do not change Thai text.
  - Done when: a mixed pack carries both workbook and model origins; the pack flag stays true for
    model text; no Thai string differs from its workbook value.
  - Result: pending.

### G3: Carry review markers through the bank importer

- [ ] Task: Use lesson package markers for bank glosses and repeat imports.
  - Files: `scripts/apk3d-import-bank.ts`.
  - Input fields: `text.paragraphs`; `thai.paragraphs` with `en`, `th`, and an entry marker;
    `glossary` with `word`, `definition`, `thai`, `example`, and an entry marker;
    `approval.thai.status`.
  - Red file `tests/apk3d/bank-import.test.ts`: case `sentence pairs join into a paragraph translation`;
    case `absent pair marker leaves the entry unreviewed`; case `conflicting markers leave the entry unreviewed`;
    case `repeat import keeps approval only for matching text`.
  - Green: join the `th` values of `thai.paragraphs[i]` with a space. Map `en` to `th` for extracted
    sentences. Set origin and review from the entry markers. Keep the saved pack `source.review`
    only when the reviewed text matches. Use `docs/thai-review-record.md` as the Forge evidence
    source.
  - Done when: approval applies only to matching reviewed content; absent and conflicting markers
    yield unreviewed entries; a repeat import keeps Daniel's approval for unchanged text.
  - Result: pending.

### G4: Mark practice translations unreviewed

- [ ] Task: Mark the hardcoded practice sentence translations in `withPractice`.
  - Files: `scripts/apk3d-import.ts`; `tests/fixtures/stories/index.json`;
    `tests/apk3d/contracts.test.ts`.
  - Red file `tests/apk3d/story-import.test.ts`: case `hardcoded practice sentences get model origin and unreviewed`.
  - Red file `tests/apk3d/contracts.test.ts`: case `practice pack is reviewed false`.
  - Green: set origin `model` and review `unreviewed` on those sentences. Regenerate the fixture
    index. Update the expectations at `tests/apk3d/contracts.test.ts:218-240`.
  - Done when: `pip-the-curious-puppy-feels` reads `reviewed: false`; the fixture index agrees with
    the derivation; the two A1 fixtures stay false; no Thai string changes.
  - Result: pending.

### G6: Show the unreviewed warning in the demo

- [ ] Task: Add the warning to the selector and the reader.
  - Files: `src/host/strings.en.ts`; `src/host/selector.ts` (`Selector.renderStories`);
    `src/host/reader.ts` (`Reader.show`).
  - Red file `tests/host/unreviewed-warning.test.ts`: case `selector warns when an index row is unreviewed`;
    case `reader warns in read mode`; case `reader warns in lookback mode`;
    case `index and pack disagree but both warnings show`.
  - Red file `tests/host/demo-stories.test.ts`: case `the warning strings exist in the english catalog`.
  - Green: add one English selector warning and one English reader warning. Read the index row in
    `Selector.renderStories`. Read the pack in `Reader.show` for both modes. Show no approved label
    on an unreviewed row.
  - Done when: both warnings appear for unreviewed content; disagreement keeps both warnings;
    `main.ts` still passes only the pack to the reader.
  - Result: pending.

G7 and G8 are monorepo tasks. Forge records the dependency in `docs/thai-pipeline-scope.md`.
Forge writes no monorepo file and runs no mirror test for those gaps.

## Phase 4: Verification

- [ ] Task: Test the reading flow in both renderers and review localized screenshots.
  - Screenshots record the visual result. They do not replace the Phase 3 assertions.
