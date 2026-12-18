# Test strategy: Phase 3 integration of the Thai review state

Track: `game_thai_localization_20260928`. Phase: "Phase 3: Integration". Gaps in plan order: G1, G5 (three
open tasks), G2, G3, G4, G6. G7 and G8 stay with the monorepo. Phase 4 needs a vision route and is not in
this strategy.

Role base: `078f60c338f418aba235b1959caa44be397f4305`. The spec and the plan are the revisions after spec
review round 2. The remaining review findings are accepted risks. This strategy does not reopen them.

## 1. Hard rules and their proofs

| Id | Rule | Proof |
| --- | --- | --- |
| H1 | No Thai text is written or changed. | Rows DM6, WI9, PP5 (hash tests). Closeout CO3 and CO4. |
| H2 | The A1 fixtures `the-new-student` and `the-school-garden` stay excluded. They get no approval and no change. | Rows DM7 and PP4. Closeout CO6 (empty diff). |
| H3 | Forge writes nothing in the monorepo. | Closeout CO5 (path allowlist). No test imports a monorepo path. |
| H4 | G5 Task 4 (`[b] deferred:thai`) gets no Red and no Green. (updated 2026-12-17 after the gate: G5 task 4 got a Red and a Green round after the gate released on 2026-12-17.) | No test sets or expects an approved sentence. Row DM3 expects unreviewed sentences. (updated 2026-12-17 after the gate: the retargeted rows expect the approved state of the 39 sentences.) |
| H5 | No new test holds a fixed count of Thai entries. | Tests read counts from the packs. Row DM2 reads the approved count from `docs/thai-review-record.md`. |
| H6 | No new or changed test file holds a Thai character. | Tests use ASCII placeholders, or read Thai from the packs and from `THAI_GLOSSES`. Closeout CO4. |
| H7 | No test runs `main()` of an importer or writes in `demo/public/stories` or `tests/fixtures/stories`. | Rows BI17 and RL6 compare the tree hash before and after. |

## 2. Risk classification

Phase 3 is `high`. It changes the rule that decides when text reads as approved. It also migrates four
shipped packs and adds a warning. The harmful direction is a false `reviewed: true` or a missing warning.
Each row inherits the risk of its gap.

| Gap | Risk | Reason |
| --- | --- | --- |
| G1 schema | medium | Optional fields only. A loose schema lets a forged approval pass. The monorepo copy rejects the new keys (section 8). |
| G5a derivation | high | `toStoryIndexEntry` is the one function that decides `reviewed`. A wrong result shows unreviewed text as approved. |
| G5b demo migration | high | Data change on four shipped packs. Thai text must stay byte-equal. |
| G5c review list | low | A read-only copy for Daniel's separate gate. |
| G2 workbook importer | medium | It marks the origin of each gloss. A wrong origin changes the derived state. |
| G3 bank importer | high | It carries approval across repeat imports. A wrong match keeps an approval for changed text. |
| G4 practice pack | medium | It migrates one stored pack and three assertions. |
| G6 warning | high | A missing warning shows unreviewed text as approved. The text is public-facing (AGENTS.md section 6). |

## 3. Seams and names that this strategy pins

Red can change a name. Red records each change in the plan. The behavior rows stay the same.

| Id | Seam | Default |
| --- | --- | --- |
| S1 | `withPractice` in `scripts/apk3d-import.ts:413` is not exported. | Green exports it. Red reads it through a namespace import and checks `typeof` first. |
| S2 | `buildBankStory` is pure. The saved-pack read sits in `main()` (`apk3d-import-bank.ts:201-209`). Tests cannot run `main()` (H7). | `buildBankStory(id, file, pkg, imageCount, saved?)`. `main()` reads the saved pack and passes it. The record-path check runs inside as `existsSync(join(process.cwd(), recordPath))`. |
| S3 | The two catalog keys are not named in spec.md. | `host.selector.unreviewed` and `host.reader.unreviewed` in `src/host/strings.en.ts`. |
| S4 | The list format and the script command line are not named. | `node scripts/thai-sentence-review-list.mjs [--packs <dir>] [--out <file>]`. Defaults: `demo/public/stories` and `docs/thai-sentence-review-list.md`. Output: a Markdown table with the columns Pack, Sentence, English, Thai, in this order, and one row per entry. A pipe character in a cell is written as a backslash and a pipe. The script prints `entries: <n>`. |
| S5 | Shared helpers are not in the plan. | Red may add `tests/apk3d/thai-hash.ts` (hash, loaders, baseline table) and `tests/host/dom-stub.ts`. Neither name ends in `.test.ts`, so vitest does not collect them. |

The Thai hash and the projection hash are defined in section 5. Red computes them with its own helper and
checks them against the table in section 5.

## 4. Gate commands

Each command runs through the heavy runner. The full form is:
`HEAVY_MIN_AVAIL_MB=1500 bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`.
The table gives only `<command>`. Exit code 75 means hold. Record `lock wait over 600 s` and stop.

| Task | RED_TEST_COMMAND | GREEN_TEST_COMMAND (adds the neighbors) |
| --- | --- | --- |
| G1 | `timeout -k 30 300 node_modules/.bin/vitest run tests/apk3d/contracts.test.ts --maxWorkers=1` | Same, plus `tests/apk3d/imports.test.ts tests/games/monster-encounters/content.test.ts tests/host/demo-stories.test.ts`. |
| G5a | The G1 Red command. | The G1 Green command. |
| G5b | `... vitest run tests/host/demo-stories.test.ts --maxWorkers=1` | Same, plus `tests/apk3d/contracts.test.ts tests/games/monster-encounters/content.test.ts`. |
| G5c | `... vitest run tests/apk3d/thai-sentence-review-list.test.ts --maxWorkers=1` | Same file. |
| G2 | `... vitest run tests/apk3d/story-import.test.ts tests/apk3d/contracts.test.ts --maxWorkers=1` | Same, plus `tests/games/monster-encounters/content.test.ts`. |
| G3 | `... vitest run tests/apk3d/bank-import.test.ts --maxWorkers=1` | Same, plus `tests/apk3d/story-import.test.ts tests/apk3d/contracts.test.ts`. |
| G4 | `... vitest run tests/apk3d/story-import.test.ts tests/apk3d/contracts.test.ts tests/games/monster-encounters/content.test.ts --maxWorkers=1` | Same. |
| G6 | `... vitest run tests/host/unreviewed-warning.test.ts tests/host/demo-stories.test.ts --maxWorkers=1` | Same, plus `tests/apk3d/i18n.test.ts tests/apk3d/imports.test.ts`. |

- The inner loop is `vitest run --changed HEAD~1`. It never replaces a gate.
- The full suite is `pnpm test`. The direct form is `node node_modules/vitest/vitest.mjs run --maxWorkers=1`
  (`measure/gates.json` `PROJECT_TESTS`). It runs two times: before the first Red edit of Phase 3 (the
  baseline) and at the phase closeout (CO1). Use `timeout -k 30 3600`, because the strategy run stopped at 1500 s.
  The baseline record holds the command, the exit code, `Test Files <n> failed | <m> passed`, and
  `Tests <n> failed | <m> passed`.
- The type check is `pnpm typecheck`. The direct form is `node node_modules/typescript/bin/tsc --noEmit`.
  The baseline is in section 5. Run it again at the closeout (CO2).
- Do not run `vitest` or `tsc` outside the heavy runner. Do not pass `--exclude`.

### Red gate, per task

- Red runs its command and records the command, the exit code, and the labeled counts
  `Test Files <n> failed | <m> passed` and `Tests <n> failed | <m> passed`.
- The exit code is 1. Each row marked `fail` fails on its own assertion. A load error does not count.
- A row marked `guard` or `guard*` passes at Red.
- A row that asserts a rejection or an absence passes for the wrong reason before Green. Red pairs it with a
  control that must fail at Red (an accepted valid value, or a present warning). Rows SC3, SC8, UW2, and BI2
  name their control.
- Red commits its owned test files alone, by explicit path. Red commits the helper files in the same commit.
- The plan assigns three assertion edits to Green (`contracts.test.ts:123-131`, `:218-240`, and
  `content.test.ts:8-22`). They are test code. Red owns them (rows PP2, PP3, PP4). Green changes data and
  scripts only.
- Red leaves the shared test files red for the shortest time. Green commits right after Red.

### Green gate, per task

- The GREEN command exits 0 and quotes the labeled counts.
- A diff of the Red-owned test files between the Red commit and the Green commit is empty. When Green needs a
  test change, Red makes it in a separate commit with a reason in the plan.
- The mutations of section 7 for the task each fail their named row. The adversarial role records each result.
- After G1 Green, `git diff <g1_red>..<g1_green> -- src/apk3d/contracts/story-input.ts` shows no added or
  removed line that holds `reviewed`. G1 does not change the derivation.
- `tsc --noEmit` reports no new diagnostic (CO2). Red may add diagnostics in the new test files only
  (a missing export or field). Red uses namespace imports and `as Record<string, unknown>` reads to avoid them.
  When Red cannot avoid one, Red records the count, and Green returns to the baseline.

## 5. Recorded baselines (strategy run, 2026-12-16, tree at `078f60c3`)

Other sessions have uncommitted edits in the tree. None touches a path of this track.

- Neighbor files: `tests/apk3d/contracts.test.ts`, `i18n.test.ts`, `imports.test.ts`,
  `tests/games/monster-encounters/content.test.ts`, and `tests/host/demo-stories.test.ts`. Exit 0.
  `Test Files 5 passed (5)`. `Tests 82 passed (82)`.
- Type check: exit 2. `error TS` lines: 53. Files with errors: 15. Errors in `src/apk3d/contracts`,
  `src/host`, `scripts/apk3d-import*.ts`, `tests/apk3d`, `tests/host`, and `tests/games/monster-encounters`: 0.
  The raw output is `measure/runs/game_thai_localization_20260928/strategy-tsc-baseline-078f60c.txt`.
- `tsconfig.json` does not include `scripts/`. The new tests import `scripts/apk3d-import.ts` and
  `scripts/apk3d-import-bank.ts`, so `tsc` then checks them. A separate check of those two files gave exit 0
  and no diagnostic. Any diagnostic in them is new.
- Full suite: the strategy run did not finish. `node node_modules/vitest/vitest.mjs run --maxWorkers=1`
  through the heavy runner stopped at the 1500 s limit (exit 124). Before it stopped, one failure showed:
  `tests/preset-colour.test.ts`. The last complete record is in `docs/thai-review-record.md` (tree at
  `5217c621`): `Test Files 1 failed | 347 passed | 4 skipped (352)` and
  `Tests 1 failed | 4740 passed | 29 skipped (4770)`. The tree has grown since. The first Red role records a
  fresh baseline before its first edit (section 4). This strategy names no full-suite count.
- Baseline text: the whole-file SHA-256 of each demo `story.json` at `5217c621` and at `078f60c3` equals the
  "SHA-256 after" column of `docs/thai-review-record.md` for all four packs. The Thai text of both commits is
  the text that Daniel approved.

### Hash definitions

- `thaiHash(story)` is the hex SHA-256 of the UTF-8 text of `JSON.stringify(entries)`. `entries` lists
  `['paragraph', index, translation ?? null]` for each paragraph, then `['vocabulary', id, translation]` for
  each word, then `['sentence', id, translation ?? null]` for each sentence, each list in file order.
- `projectionHash(story)` is the hex SHA-256 of the canonical JSON of the story (object keys sorted at every
  level) after it drops `origin` and `review` from every paragraph, word, and sentence, and `review` and
  `translationsGenerated` from `source`. A migration that changes only metadata keeps this hash.

### Baseline table (`kind`, `id`, `thaiHash`, `projectionHash`)

Computed by the strategy role from `git show 078f60c3:<path>`. The values are identical at `5217c621`.

```
demo	aunt-anna-and-the-band	af5d8011ee0f34c0f167b63e2af89797d833b689dd8a601fb5655ead2a2e98aa	9d88c870783e33dd37996cf3bb15877ee49a63f548698f9bff9b4d1abeef0d0c
demo	lilys-toy-box	76c3ec50286616c80b025a8ddbb35b83886707c1ab34636e49587ce3fcf04274	5cfc135642875e91009f1d740ed7eafb0eba2ae68b29f2545f7c150ecc264e5b
demo	mia-is-a-big-bear	df0fcea809367517c18eca68d1bab6c6d41d793b6afffe0052fab4670185ad4a	e9db019b98668e431d3ff03f9fb05c9c8ce7698e4e9d3ef8d421a0746ae3fbe9
demo	mias-balloon-animals	a108baf2633c48262a235555ce3daac5afe58af404c2b2ceacc293b9af3461c9	6b56a0aa40735fc931b0ce9a38fde7b352e681ec6880cad02fe026df433a8b5d
fixture	fun-day-at-the-beach	66a9dcdf9cb796bb883657a0513a3e3bab95d85adf4353b93d1da7167746455d	cc0e45b38aca59cfe0074bc08555ca22c858e4fba1ba447c028f781a41de935f
fixture	pip-and-the-red-car	8359b7db1d49d6941c52a143f6c4b9333c7668fd3a97d378115daccc86537ec3	44628df2a589488501d5ec7e5f8289fa5c547bc5d55f3239b0557ad707d71d83
fixture	pip-is-brave	22f43c2f55a050760d1d2ac3b27446ed9b8becf0b14c19913047569bd1c12a77	5ab1da7e8648ac1f268b509d624df75ea978381058bd6ec40cd72c070cd7e453
fixture	pip-sees-colors	bbb7343a7487065d0ba7246a8c8644fd0bd570482480ad181252047ee3fbaba4	80a9f54684cd36b1a1bd36363cdcdf8b8157b819a5c23224816e585119d1f629
fixture	pip-the-curious-puppy-feels	864c8e9b66e65cd9b8d74472b29b29fba1ec1b48cdf44eefaf9657aa4b3e9813	b0bfee6971ac7e2ec4e56da3568b44c70dc285e9a2c2fbdc3be6c0d1b0f5c40e
fixture	pips-happy-night	9ac5541373d7f43f7460df1545a2d38236080bf63f57d5cd3b314d580918c05b	8dc341aa086c51bbddca70fce473c05d629cb059be3c96e84c3c45cef25e268f
fixture	squeaky-the-small-mouse	8b2b072f943c0a8803fa32003d8be034e0e21c4d69db01d1d187a0b0eb061a24	bb934760f9992862bb18233e83bbe3987109c042bbd06841dacad646090ba74f
fixture	the-new-student	a7811cf8a2b1a9ee0357828351b2fbe1fd6c0ba4668726f407c5db52fed7e38d	eb09b5d98c9d13257be22ac4c3e2de7b34b16c9c96c88ae90c84ddad4140c6a8
fixture	the-school-garden	2483a5c9a59b3374331c4103fc86b332e3c9d090e1f6f9718a89ec47a5fcb69d	c009bbf868b9ffa25dbd8a9811e0f42d7bd22a55e9da954cffb475d513bd1bb8
```

Red stores the table in `tests/apk3d/thai-hash.ts`. Red checks its helper against these values before it
writes any row. A mismatch means the helper differs from the definition. Red fixes the helper, not the table.
The hash helper has its own self-test (row DM6): one changed Thai character, or a translation moved to
another entry, changes the hash.

## 6. Test rows

The "Red" column says what the row does at Red. `fail`: it fails on its own assertion. `guard`: it passes and
protects a rule that stays. `guard*`: it passes and protects a rule that Green could break. Each row has a
falsifier: the change that makes it fail.

Non-empty rule (A4): a row that checks each member of a list first asserts that the list is not empty. A row
that asserts a rejection or an absence runs a control first, in the same `it`.

Test inputs: a "base pack" is the parsed fixture `pip-is-brave` (workbook text, flag absent). Rows add
ASCII placeholders where they need a translation, such as `t-1`. Rows never write a Thai literal.

### G1: schema (`tests/apk3d/contracts.test.ts`)

| Id | Red | Row | Falsifier |
| --- | --- | --- | --- |
| SC1 | fail | For each of `workbook`, `model`, `missing` and each of `approved`, `unreviewed`: a paragraph, a word, and a sentence that carry the value parse. The parsed value equals the input. | A schema that drops or rewrites the field. |
| SC2 | fail | `parsePracticeInput` accepts a word and a sentence with `origin` and `review`. `toPracticeInput(story)` returns the markers unchanged. | A practice schema that does not extend the story schemas. |
| SC3 | fail | Control first: `model` and `approved` parse. Then `generated`, `''`, `null`, `'Model'`, `'pending'`, `true`, and `1` fail for `origin` and for `review`. Each issue path ends in the field name and the issue code is not `unrecognized_keys`. | `z.string()` for the field. The strict schema alone makes this row pass for the wrong reason. |
| SC4 | fail | `source.review` with only `approved: false` parses. A full `approved: true` object parses, and the parsed object equals the input. | A schema that always asks for evidence. |
| SC5 | fail | Control: a complete `approved: true` object parses. Then each of `reviewer`, `date`, and `recordPath` missing, and each set to `''`, makes `parseStoryInput` throw. The message names the field. | Evidence optional when `approved` is true. |
| SC6 | fail | Control: `2026-12-16` parses. Then `16/12/2026`, `2026-1-6`, `Dec 16 2026`, `20261216`, and `2026-12-16T04:20:00Z` make `parseStoryInput` throw. | `date` as any non-empty string. |
| SC7 | guard | An extra key still fails at the story, a paragraph, a word, a sentence, and `source`. A pack with no new field still parses. Every fixture pack and every demo pack still parses. | A schema that loses `.strict()`. |
| SC8 | fail | Control: a valid `source.review` parses. Then `source.review` with an extra key fails with code `unrecognized_keys`. | A `review` object without `.strict()`. Without the control this row passes before Green. |
| SC9 | guard* | A pack with no marker parses to an object with no `origin`, no `review`, and no `source.review` key (`in` check). | A `.default(...)` that injects a marker into every pack and flips rule 3 of the derivation. |
| SC10 | guard | `fromStoryPack` keeps `thaiGlossesGenerated` as `translationsGenerated` and adds no `origin`, no `review`, and no `source.review`. `toVocabularyInput` and `toSentenceInput` of a story with markers keep the keys `['term','translation']`. | A marker that leaks into the legacy or the APK shapes. The second part fails at Red until G1 Green. |

### G5a: derivation (`tests/apk3d/contracts.test.ts`)

Rows DV2 to DV8 and DV11 build packs from the base pack. A row that needs a pack the parser rejects passes the
object to `toStoryIndexEntry` directly.

| Id | Red | Row | Falsifier |
| --- | --- | --- | --- |
| DV1 | guard | No marker and flag absent gives `true`. No marker and flag true gives `false`. `thaiGlossesGenerated` through `fromStoryPack` gives `false`. | A change of the legacy rows. |
| DV2 | fail | Flag absent, workbook entries, one entry with `review: 'unreviewed'` gives `false`. Run it for a paragraph, a word, and a sentence, each alone. | A derivation that skips one entry kind, or ignores `review` on workbook entries. |
| DV3 | fail | `source.review: { approved: false }` gives `false`, also when every entry reads approved. | A derivation that ignores `approved: false`. |
| DV4 | fail | The parser is skipped. `source.review` has `approved: true` and a missing or empty `reviewer`, `date`, or `recordPath`, or only `approved: true`. Entries are explicit `approved`. `toStoryIndexEntry` does not throw and gives `false`. A second case uses workbook-default entries only and gives `false` (default D2 in section 9). | A check on `approved` alone. A function that throws. |
| DV5 | fail | Entries with explicit `review: 'approved'` and no `source.review` give `false`. This holds for a model entry and for a workbook entry. | A derivation that trusts a marker without a documented approval. |
| DV6 | fail | Model entries with no `review` field and a complete documented approval give `false`. Run it with the flag absent and with the flag true. | A documented approval that promotes entries. |
| DV7 | fail | A complete documented approval. Paragraphs and words explicit `approved`. Sentences with a translation explicit `unreviewed`. The result is `false`. | A derivation that returns `true` when a documented approval exists. |
| DV8 | fail | Two cases give `true`. (a) Flag true, a complete documented approval, every counted entry explicit `approved`. (b) Flag absent, a complete documented approval, a mix of explicit `approved` model entries and workbook-default entries. | A derivation that always returns `false`. Case (a) is the target state of the demo packs. |
| DV9 | fail | After DV8(a), every entry still has `origin: 'model'`. `toStoryIndexEntry` does not change its argument (deep clone compare). | A function that clears the origin or writes into the story. |
| DV10 | guard* | A paragraph with no translation and no marker, a sentence with no translation, and an entry with `origin: 'missing'` are not counted. At least one counted `approved` entry exists. With a documented approval the result is `true`. | A derivation that counts a missing entry as unreviewed. |
| DV11 | guard | The result passes `storyIndexEntrySchema`. Its keys are `id`, `title`, `level`, `series`, `lesson`, an optional `cover`, and `reviewed`. | A marker that leaks into the index row. |
| DV12 | fail | The nine rows of the table in spec.md ("Entry state and index derivation") run in one loop. Each row gives the stated parse result and the stated `reviewed`. Both `true` and `false` occur in the results. | One table row that has no case. A loop that checks no `true`. |

### G5b: demo migration (`tests/host/demo-stories.test.ts`, `tests/apk3d/thai-hash.ts`)

| Id | Red | Row | Falsifier |
| --- | --- | --- | --- |
| DM1 | fail | For each demo pack: `source.translationsGenerated` is `true`. `source.review` has `approved: true`, a reviewer that matches `/Daniel/`, the date `2026-12-16`, and the record path `docs/thai-review-record.md`. The file exists and is not empty. | A missing or false approval. A record path that does not exist. |
| DM2 | fail | For each pack, every paragraph with a translation and every word has `origin: 'model'` and `review: 'approved'`. The approved count of the pack equals the "Glosses" cell of its row in `docs/thai-review-record.md`. The row is found by the pack id in backticks, and the cell is a labeled integer (A3). The count is above 0. | An approval that reaches a sentence (the count rises above the record). A pack that approves fewer entries. |
| DM3 | fail | For each pack, every sentence with a translation has `origin: 'model'` and `review: 'unreviewed'`. Each pack has at least one such sentence. A sentence with no translation has no `review: 'approved'` and no `origin: 'model'`. | A sentence that inherits the approval of its paragraph. |
| DM4 | fail | `index.json` parses. Each row equals `toStoryIndexEntry(pack)`. The row order and the levels stay `Pre-A1`, `A0`, `A0+`, `A1`. The four rows read `false` today, so the regenerated file can stay byte-equal. | A stale index row. A changed order. |
| DM5 | fail | Each row reads `reviewed: false`. A clone of the same pack with every translated sentence set to `approved` reads `true`. The `false` result comes from the sentences. | A derivation that is always `false`. Another unreviewed entry in the pack. |
| DM6 | guard | `thaiHash` of each of the four packs equals the baseline table. The helper self-test: a changed Thai character gives another hash, and a translation moved to another entry gives another hash. `projectionHash` equals the baseline table (metadata-only migration). | Any edit of Thai text, a title, a picture path, a question, or a sentence word. |
| DM7 | guard | Both A1 fixtures read `reviewed: false` in `tests/fixtures/stories/index.json` and in the derivation. Neither has `source.review`. | An approval on an A1 fixture. |
| DM8 | guard | `docs/thai-review-record.md` exists, is not empty, and names every demo pack id. The existing audio, picture, and Thai-presence rows of the file still pass. | A record path that points to a file without the evidence. |

### G5c: sentence review list (`tests/apk3d/thai-sentence-review-list.test.ts`)

The test runs the script with `spawnSync(process.execPath, [...])` into a temporary folder. It never writes
in `docs/`. A `.mjs` import would need a `.d.mts` file that the plan does not list.

| Id | Red | Row | Falsifier |
| --- | --- | --- | --- |
| RL1 | fail | The test computes the expected set from the pack JSON: the translated sentences with `review: 'unreviewed'`. The parsed list equals the set. It has no missing, extra, or duplicate entry. Each pack has at least one entry. | A list that misses a sentence, or lists a sentence with no translation. |
| RL2 | fail | Each entry holds the pack id, the sentence id, the English text, and the Thai text, all equal (`===`) to the pack values. A synthetic pack with a `\|` in the text round-trips through the escape. | A script that trims, normalizes, or re-encodes the text. |
| RL3 | fail | A synthetic folder holds one approved sentence and one unreviewed sentence. The list holds the second and not the first. A model sentence with no `review` field is listed (rule 4). A workbook sentence with no `review` field is not listed (rule 3). | A script that lists every sentence. |
| RL4 | fail | The committed `docs/thai-sentence-review-list.md` equals the script output for the real packs. | A stale or hand-edited list. |
| RL5 | fail | The script file holds no Thai character. Every Thai string in the list is a Thai string of a demo pack. | A script or list that writes new Thai text. |
| RL6 | fail | The script run on a copy of the packs leaves every copied file byte-equal. The real `demo/public/stories` tree hash is the same before and after the test file. | A script that rewrites a pack. |

### G2: workbook importer (`tests/apk3d/story-import.test.ts`, one case in `tests/apk3d/contracts.test.ts`)

The test builds a small `Workbook` literal with ASCII placeholders. It calls `buildStory` and never runs
`main()`. For the gloss table it reads `THAI_GLOSSES['the-new-student']` and does not type a Thai literal.

| Id | Red | Row | Falsifier |
| --- | --- | --- | --- |
| WI1 | fail | A paragraph with a workbook translation and a word with `thai_definition` get `origin: 'workbook'`. The translation equals the trimmed input. | An importer that writes no origin. |
| WI2 | fail | A word with no `thai_definition` and a `THAI_GLOSSES` entry gets `origin: 'model'`. The translation equals the table value. | An importer that labels a gloss `workbook`. |
| WI3 | fail | A paragraph with no workbook translation has no `translation` and `origin: 'missing'`. A neighbor paragraph with a translation keeps `workbook`. | A missing origin on an absent translation. |
| WI4 | guard* | A mixed pack (one workbook word, one model word) has `translationsGenerated: true` and reads `false` without an approval. A pack of workbook words only reads `true`. | A derivation that reads a mixed pack as approved. |
| WI5 | fail | End to end: take the mixed pack from the importer. Add a complete documented approval. Set `review: 'approved'` on the model glosses only. The pack reads `true`. | An importer that gives no `workbook` origin: the workbook entries then read unreviewed under the flag. |
| WI6 | guard | One model gloss sets the flag. No model gloss leaves it absent. | A flag that the origin work clears. |
| WI7 | guard | A word with no meaning and no fallback throws, and the message holds `no Thai meaning for`. | A silent fallback. |
| WI8 | guard | `buildStory` writes no `review: 'approved'` on any entry and no `source.review`. Every output parses with `parseStoryInput`. A sentence with no translation has no marker. | An importer that approves text. |
| WI9 | guard | The nine fixture packs match the baseline table for `thaiHash` and `projectionHash`. | A regenerated pack with another Thai string. |

The plan lists a Red case "a mixed pack of workbook text and unapproved model text reads false". That case
passes before G2 Green, because the flag already gives `false`. The strategy keeps it as WI4 (guard*) and adds
WI5 as the Red case.

### G4: practice pack (`tests/apk3d/story-import.test.ts`, `contracts.test.ts`, `content.test.ts`)

The test builds a workbook literal from `STORIES` (the `practice` entry of `pip-the-curious-puppy-feels`):
the practice words, and paragraphs that hold the practice sentences. It calls `buildStory` and `withPractice`.

| Id | Red | Row | Falsifier |
| --- | --- | --- | --- |
| PP1 | fail | Each practice sentence of `withPractice` has `origin: 'model'` and `review: 'unreviewed'`. Its translation equals the `STORIES` value. `typeof withPractice` is `function` (S1). | A hardcoded translation with no marker. |
| PP2 | fail | The stored pack has `source.translationsGenerated: true`. Its three sentence markers equal the markers that `withPractice` writes, by sentence id. | A stored pack that the importer would rewrite. |
| PP3 | fail | The stored pack reads `reviewed: false`. Its row in `tests/fixtures/stories/index.json` is `false` and equals the derivation. | A stale fixture index. |
| PP4 | fail | The two A1 fixtures and the practice pack expect `translationsGenerated: true` (`contracts.test.ts:123-131`, `content.test.ts:8-22`). The other fixtures expect no flag. The index assertions (`contracts.test.ts:218-240`) expect `false` for these three and `true` for the others. | An old assertion that expects `undefined` for the practice pack. |
| PP5 | guard | The Thai hash and the projection hash of the practice pack equal the baseline. The existing counts in `PRACTICE_IDS` stay as they are. | A change of Thai text or of the practice set. |
| PP6 | guard | The other six workbook fixtures read `reviewed: true`. | A change that downgrades a reviewed pack. |

### G3: bank importer (`tests/apk3d/bank-import.test.ts`)

The test builds a `LessonPackage` literal with ASCII placeholders and short English sentences of 3 to 8 words.
It calls `buildBankStory`. The repeat-import rows pass a saved pack (S2). The record-path rows use the real
`docs/thai-review-record.md` and a path that does not exist. The test never calls `main()`.

| Id | Red | Row | Falsifier |
| --- | --- | --- | --- |
| BI1 | fail | Status `approved` and pairs and glossary items with no marker: each paragraph, each sentence that has a pair, and each word has an explicit `review: 'unreviewed'` (`toHaveProperty`). The flag is `true`. | An importer that lets `approval.thai.status` approve entries, or leaves the field absent. |
| BI2 | fail | Control: two identical pairs (same `en`, `th`, and marker) are no conflict and keep the marker. Then two pairs with the same `en` and another `th`, and two with the same `en` and another marker, give an unreviewed sentence and an unreviewed paragraph. | Any duplicate treated as a conflict (control fails). A conflict that keeps `approved`. |
| BI3 | fail | Control: an `approved` marker with status `approved` gives `approved` and keeps `origin`. With status `pending`, and with any other non-`approved` status, the entry is `unreviewed`. Run it for a pair and a glossary item. | An importer that accepts the marker without the status. |
| BI4 | fail | Pairs `workbook` and `model` (in both orders) give a paragraph with `origin: 'model'`. All `workbook` gives `workbook`. One pair with no origin marker gives a paragraph with no `origin`. | A paragraph origin from the first pair only. |
| BI5 | fail | Paragraph `review` is `approved` only when every pair is `approved`. `[approved, unreviewed]` and `[approved, no marker]` give `unreviewed`. | A paragraph approved by one pair. |
| BI6 | fail | Two sentences with different pair markers each take their own markers. A sentence with no pair has `origin: 'missing'` and no translation. | A sentence that inherits the paragraph markers. |
| BI7 | fail | Control: valid values import. An unknown `origin` or `review` value on a pair, on a glossary item, and a marker of another type each make the import throw. The message names the field. | A silent ignore of a bad marker. |
| BI8 | fail | Repeat import: a saved entry decision survives for an unchanged entry with no incoming marker. Paragraph, word, and sentence keep `origin` and `review`. Control: the same import with no saved pack gives `unreviewed` (BI1). | A repeat import that forgets the decision. |
| BI9 | fail | A changed Thai text, a changed English text, a new word id, and a paragraph moved to another index each make that entry `unreviewed`. The other entries keep `approved`. | A match by text only or by index only. An approval that survives a change. |
| BI10 | fail | `source.review` equals the saved object while one saved approved entry survives. It is absent when every saved approved entry changed. It is absent when the saved pack has no approved entry. | A kept evidence object with no approved entry. |
| BI11 | fail | Control: a saved `recordPath` of `docs/thai-review-record.md` keeps `source.review`. A saved path that does not exist drops it, also when approved entries survive. | An importer that skips the existence check. |
| BI12 | fail | An incoming marker that passes the checks wins: `unreviewed` over a saved `approved`, and `approved` (with status `approved`) over a saved `unreviewed`. An incoming `approved` that fails the status check gives `unreviewed`. | A saved decision that always wins. |
| BI13 | fail | End to end: a saved pack with approved paragraphs and words and unreviewed sentences rebuilds to `reviewed: false`. A saved pack with every entry approved rebuilds to `true`. | A rebuilt row that is always `false` or always `true`. |
| BI14 | guard | A package with an extra `review` or `source`-shaped key writes no `source.review`. With no saved pack the output has none. | Evidence taken from the incoming package. |
| BI15 | guard | The Thai values of a pair list join with one space into the paragraph translation. A sentence translation equals the `th` of its `en` pair. | A change of the existing join or map. |
| BI16 | guard | Fills, questions, audio, and the level mapping stay as before for a package with no marker. | A regression outside the markers. |
| BI17 | guard | The tree hash of `demo/public/stories` is the same before and after the test file. | A test that runs `main()` or writes a pack. |
| BI18 | guard | Every output of the rows above parses with `parseStoryInput`, and the row of `toStoryIndexEntry` is a boolean. | An output that the strict schema rejects, such as a marker with a wrong value. |

### G6: warning (`tests/host/unreviewed-warning.test.ts`, `tests/host/demo-stories.test.ts`)

No DOM library is installed. The views import in node (the strategy role checked it). The test uses
`tests/host/dom-stub.ts`: a small `document` and a node class that records `innerHTML`, `textContent`, and
`append`. The test builds `t` with `createI18n([hostStrings]).t`. It reads the warning with `t(key)` and
searches the output for `esc(text)`. `renderedText(el)` joins `innerHTML` and the recorded child text.

| Id | Red | Row | Falsifier |
| --- | --- | --- | --- |
| UW1 | fail | This row lives in `demo-stories.test.ts`, as the plan says. Both catalog keys (S3) exist in the English catalog. `t(key)` differs from the key. Each text is not empty, holds no Thai character, no digit, and no HTML tag, and has 25 words or fewer. | A missing key. A count or Thai text in the warning. |
| UW2 | fail | Two index rows in one level: one `reviewed: false`, one `reviewed: true`. The card of the first holds the selector warning. The card of the second does not. | A warning on every card, or on none. Without the first half the second half passes for the wrong reason. |
| UW3 | fail | Three rows `[true, false, true]` give exactly one warning, inside the card of the false row. | A global banner. |
| UW4 | fail | The card of an unreviewed row, after the warning text is removed, holds no `approved`, `✓`, `✔`, or `✅`. | An approved label on an unreviewed row. |
| UW5 | guard | Every card keeps its `data-story` id, its escaped title, and its level pill. A cover shows when the row has one. | A regression of the story strip. |
| UW6 | fail | Reader, read mode, a pack that derives `false`: the reader warning shows. The pack is a base pack with `translationsGenerated: true`, and a pack with unreviewed model entries and the flag absent. | A reader that reads the flag only. |
| UW7 | fail | Reader, lookback mode, the same packs, with and without a paragraph index: the warning shows. | A warning in read mode only. |
| UW8 | fail | Control first: the warning shows for an unapproved pack. Then a base pack and a pack with a documented approval and every entry approved (flag true) show no warning, in read mode and in lookback mode. | A reader that always warns, or that reads the flag. |
| UW9 | fail | Show an unapproved pack, then an approved pack on the same reader. The second output holds no warning, also in recorded child text. | A warning that stays in a node outside `innerHTML`. |
| UW10 | fail | The four disagreement cases of the table in spec.md, each in its own `it`. Index false and pack approved: selector warns, reader does not. Index true and pack not approved: selector does not warn, reader warns. Both false: both warn. Both true: neither warns. The selector gets the pack through `setStory` and the reader gets only the pack. | A selector that reads the pack. A reader that reads the row. |
| UW11 | guard | `Reader.prototype.show.length` is 4 or less. The two `reader.show(` calls of `src/host/main.ts` (lines 297 and 383 at the baseline) pass the story, the mode, the title, and an optional paragraph, and no row. | A reader that receives the index row. |
| UW12 | fail | The opening tag of the element that holds the warning text has no `hidden` attribute and no `display:none`. | A hidden warning. |
| UW13 | guard | `tests/apk3d/i18n.test.ts` still passes: each `t('...')` literal has a key, and no literal text goes to `innerHTML` in `src/host/`. | A warning typed as literal text. |

## 7. Mutations for the Green gate

The Green role or the adversarial role applies each mutation to the Green code. It runs the GREEN command
of the task and records the failing row. Then it reverts the mutation.

| Id | Task | Mutation | Row that must fail |
| --- | --- | --- | --- |
| MU1 | G1 | `origin` and `review` accept any string. | SC3 |
| MU2 | G1 | The `source.review` object loses `.strict()`. | SC8 |
| MU3 | G1 | Evidence is optional when `approved` is true. | SC5 |
| MU4 | G1 | `date` accepts any non-empty string. | SC6 |
| MU5 | G1 | The origin schema adds `.default('workbook')`. | SC9 |
| MU6 | G5a | `reviewed` reads the flag only. | DV2, DV7, DV12 |
| MU7 | G5a | A documented approval makes every entry approved. | DV6 |
| MU8 | G5a | The result is `true` when a documented approval exists. | DV7 |
| MU9 | G5a | The result is always `false`. | DV8, DV12 |
| MU10 | G5a | `approved: false` is ignored. | DV3 |
| MU11 | G5a | Incomplete evidence counts as documented. | DV4 |
| MU12 | G5a | `toStoryIndexEntry` throws on incomplete evidence. | DV4 |
| MU13 | G5a | An explicit `unreviewed` is ignored on a workbook entry. | DV2 |
| MU14 | G5a | An `origin: 'missing'` entry counts as unreviewed. | DV10 (updated 2026-12-17 after the Phase 3 reviews: the schema rejects origin `missing` with a translation, and an unparsed object counts it as unreviewed. The mutation changes no derivation result, so DV10 no longer catches it.) |
| MU15 | G5a | The function clears `origin` on the story. | DV9 |
| MU16 | G5b | One sentence gets `review: 'approved'`. | DM2, DM3, DM5 (updated 2026-12-17 after the gate: DM2 counts paragraphs and vocabulary only. Every translated sentence reads approved, so the mutation is one sentence that reads unreviewed. DM3 and DM5 catch it.) |
| MU17 | G5b | One Thai character, or one title, changes. | DM6 |
| MU18 | G5b | An A1 fixture gets a `source.review`. | DM7 |
| MU19 | G5b | The demo index keeps a stale `true` row. | DM4 |
| MU20 | G5c | The script trims the Thai text. | RL2 |
| MU21 | G5c | The script lists approved sentences. | RL3 |
| MU22 | G5c | The script rewrites a pack file. | RL6 |
| MU23 | G2 | A `THAI_GLOSSES` gloss gets `origin: 'workbook'`. | WI2 |
| MU24 | G2 | The importer writes `review: 'approved'`. | WI8 |
| MU25 | G2 | The importer writes no `workbook` origin. | WI1, WI5 |
| MU26 | G4 | `withPractice` writes no marker. | PP1 |
| MU27 | G4 | The stored pack misses the flag. | PP2, PP3 (updated 2026-12-17 after the gate: PP3 stays false without the stored flag because its sentences read unreviewed, so PP3 does not fail for this mutation) |
| MU28 | G3 | `approval.thai.status` approves entries with no marker. | BI1 |
| MU29 | G3 | An `approved` marker passes with status `pending`. | BI3 |
| MU30 | G3 | Any duplicate pair is a conflict. | BI2 |
| MU31 | G3 | A paragraph is approved when any pair is approved. | BI5 |
| MU32 | G3 | A sentence takes the paragraph markers. | BI6 |
| MU33 | G3 | An unknown marker value is ignored. | BI7 |
| MU34 | G3 | The repeat match uses the text only. | BI9 (updated 2026-12-17 after the Phase 3 reviews: adversarial side b catches this mutation for words only, not for paragraphs and sentences. Rows ADV3 and ADVB1 to ADVB3 cover them.) |
| MU35 | G3 | A saved approval survives a changed entry. | BI9 (updated 2026-12-17 after the Phase 3 reviews: adversarial side b catches this mutation for words only, not for paragraphs and sentences. Rows ADV3 and ADVB1 to ADVB3 cover them.) |
| MU36 | G3 | `source.review` survives with no approved entry. | BI10 |
| MU37 | G3 | The record-path check is missing. | BI11 |
| MU38 | G3 | The saved decision always wins over an incoming marker. | BI12 (updated 2026-12-17 after the Phase 3 reviews: adversarial side b catches this mutation for words only, not for paragraphs and sentences. Rows ADV3 and ADVB1 to ADVB3 cover them.) |
| MU39 | G3 | The importer copies `source.review` from the package. | BI14 |
| MU40 | G6 | The selector warns on every card. | UW2, UW3 |
| MU41 | G6 | The selector never warns. | UW2 |
| MU42 | G6 | The reader reads the flag, not the derivation. | UW6, UW8 |
| MU43 | G6 | The reader warns in read mode only. | UW7 |
| MU44 | G6 | The reader always warns. | UW8 |
| MU45 | G6 | The selector reads the loaded pack. | UW10 |
| MU46 | G6 | `show` takes the index row as a fifth parameter. | UW10, UW11 |
| MU47 | G6 | The warning element has the `hidden` attribute. | UW12 |
| MU48 | G6 | A warning stays in an appended node after a new `show`. | UW9 |

The adversarial role also tries these probes. It records the result and asserts nothing: a reviewer of
only whitespace, a calendar-invalid date such as `2026-02-30`, a record path that is absolute or holds `..`,
a marker key named `__proto__`, a duplicate sentence id, a Thai text that holds a `|`, and a package with no pair.

## 8. Architecture guardrails and changed-contract risks

- `src/apk3d/contracts` imports only `zod` (`tests/apk3d/imports.test.ts`). G1 and G5a add no import.
- `src/host` may import the contracts. `Reader` and `Selector` may import `toStoryIndexEntry` from
  `../apk3d/contracts/index.js`. They import nothing from `scripts/`.
- `tests/apk3d/i18n.test.ts` fails on a `t('...')` key that the catalog lacks, and on literal text that a
  `src/host/` view assigns to `innerHTML`. G6 passes the warning through the catalog (row UW13).
- `main.ts` passes only the pack to the reader (row UW11).
- Changed contract: `StoryInput` gains `origin`, `review`, and `source.review`. The monorepo copy of
  `story-input.ts` is strict and rejects them. Do not sync a pack with the new fields to the monorepo before
  G7 lands. Forge writes no monorepo file. `docs/thai-pipeline-scope.md` records the dependency.
- Changed contract: `toStoryIndexEntry` now reads entries. A caller that sets only the flag still gets the
  legacy result (rows DV1 and DV12).
- Changed contract: `buildBankStory` gains the optional `saved` parameter (S2). `main()` is the only caller.
- Changed contract: the lesson package gains optional pair and glossary markers. A package with none still
  imports. Its entries read unreviewed and the pack flag is `true`.
- `scripts/thai-gloss-audit.mjs` reads the pack flag. After G5b it reports the four demo packs as generated
  again. No test or gate reads its output. The note is for the PM.
- `AGENTS.md` asks Forge to record each APK-shape difference in `docs/apk-port.md`. Record the three new
  fields there at the closeout (recommended, not a gate).

## 9. Spec points and defaults

No gap blocks a test. The points below need a default. Each row of section 6 uses the default.

| Id | Point | Default |
| --- | --- | --- |
| D1 | Rule 6 of the derivation ("not counted") comes after rule 1 in the list. A translation-less entry with an explicit `review` could read unreviewed. | Rule 6 filters first. DV10 uses entries with no marker. The migration gives no marker to a sentence with no translation. (updated 2026-12-17 after the Phase 3 reviews: rule 6 counts only entries with a translation. The schema rejects origin `missing` with a translation, and an unparsed object counts it as unreviewed.) |
| D2 | Incomplete evidence with only workbook-default entries. The three false conditions list does not name it. The "Index result" paragraph and table row 5 say `false`. | The result is `false`. Green adds the fourth condition. DV4 asserts it. |
| D3 | "The sentence entries of each pack" in the migration. | An entry is a translation (spec Terms). Only a translated sentence gets `origin: 'model'` and `review: 'unreviewed'`. |
| D4 | The reviewer string for Daniel. | DM1 matches `/Daniel/`. |
| D5 | Whitespace-only reviewer and a calendar-invalid date. | No assertion. Adversarial probes only. |
| D6 | A paragraph that holds a conflicting pair. | The paragraph reads unreviewed (the safe direction). BI2 asserts it. |
| D7 | Warning wording is public-facing (AGENTS.md section 6). | UW1 limits length, digits, tags, and Thai. The PM confirms the wording. |

## 10. Fixtures, mocks, and live-behavior proof

- Real data: the 13 packs, the two index files, and `docs/thai-review-record.md`, read from disk.
- Synthetic data: packs built from the base pack with ASCII placeholders. `Workbook` and `LessonPackage`
  literals. A temporary folder from `mkdtempSync` under the OS temp folder, removed in `afterAll`.
- Mocks: none for the contract and the importers. The DOM stub for the two views. `spawnSync` for the list
  script. No network, no `sharp` call, no image work.
- Live behavior: the contract, the importers, and the data run as real code. The G6 views run as real code
  on a stub, which is a proxy for the browser. The real DOM, both renderers, and screenshots belong to Phase 4.
- Artifact tests: DM6 (hash of files), DM8, RL4, RL5, UW11 (source text of `main.ts`), and UW13.
  They prove a property of a file. They do not prove that the game plays.
- Browser review: not applicable in Phase 3.

## 11. Intentionally red suites

- At each Red, the RED command exits 1 on purpose. The plan records the failing count.
- The aggregate suite is not a gate at Red or at Green. It runs once, at the closeout (CO1).
- The suite has one known failure that is not part of this track: `tests/preset-colour.test.ts`
  (card `tests_preset_colour_pin_20261216`). Do not fix it here. Do not exclude it. The closeout accepts it
  only when it is the single failed file and the failed-test count equals the baseline.
- Other sessions can leave other tests red. The closeout compares failed file names, not only counts.

## 12. Phase closeout gate

| Id | Check | Pass rule |
| --- | --- | --- |
| CO1 | Full suite through the heavy runner, with the command and the time limit of section 4. | The only failed file is `tests/preset-colour.test.ts`. `Tests <n> failed` equals the baseline that Red recorded before its first edit. The plan quotes the labeled counts. |
| CO2 | `tsc --noEmit` after the phase. Make a key file from each output: `grep 'error TS' <file> \| sed -E 's/\([0-9]+,[0-9]+\)//' \| sort`. Then run `comm -13 <baseline key> <after key>`. | The `comm` output is empty. The count of `error TS` lines is not above 53. No line names a Thai path (section 5). |
| CO3 | Thai text unchanged (command below). Run it with the base `5217c621` and with the `phase_base_sha`. | `thai_pack_diffs: 0` and `thai_strings_compared` above 0, in both runs. |
| CO4 | No added Thai line outside the packs (command below). | The command prints nothing, except lines of `docs/thai-sentence-review-list.md`. |
| CO5 | The CO5 command (below) lists the paths that the commits of this track touched and that are not on the allowlist. | The output is empty. The allowlist is in the command: the four demo `story.json` files and the demo index; the practice pack and the fixture index; `story-input.ts`; the three host files; the two importers and the list script; three docs; files under `tests/`; the registry files and generated facts; the track folder and its run folder. (updated 2026-12-17 after the gate: the allowlist also includes `docs/thai-review-record.md`, `docs/thai-sentence-review-list.md`, `scripts/thai-sentence-review-list.mjs`, and, for the review refresh commit, `docs/thai-gloss-audit.md`.) |
| CO6 | A1 fixtures. `git diff <phase_base_sha>..HEAD -- tests/fixtures/stories/the-new-student tests/fixtures/stories/the-school-garden`. | Empty. |
| CO7 | `docs/thai-review-record.md` and the other fixture packs. | The record diff is empty. A fixture pack other than the practice pack changes only if CO3 passes. (updated 2026-12-17 after the gate: the record diff is NOT empty. It holds Daniel's two answers and the status note.) |
| CO8 | `./measure/doctor.sh --structural-only` and `node measure/tools/generate.mjs --check`. | Both exit 0. The orchestrator runs the generator and commits `measure/generated/*` (A10). |
| CO9 | Mutation record. | Each MU row of the closed tasks has a recorded failing row. |
| CO10 | Registry text (A6). | `measure/tracks.md`, `measure/generated/status.md`, and TD-12 do not say that the Thai content is reviewed, approved, or resolved. The four demo rows read `reviewed: false` until the deferred gate. (updated 2026-12-18: the sentence gate released on 2026-12-17; the four demo rows now read reviewed: true; the status file is measure/generated/status.md) |

CO3 command. Run it from the repository root. It prints labeled integers:

```
node --input-type=module - <base_sha> <<'EOF'
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const base = process.argv[2];
const THAI = /[\u0E00-\u0E7F]/;
const walk = (v, path, out) => {
  if (typeof v === 'string') { if (THAI.test(v)) out.push(`${path}\u0000${v}`); }
  else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`, out));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], `${path}.${k}`, out);
  return out;
};
let files = 0, strings = 0, diffs = 0;
for (const dir of ['demo/public/stories', 'tests/fixtures/stories']) {
  const ids = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  for (const id of ids) {
    const path = `${dir}/${id}/story.json`;
    if (!existsSync(path)) continue;
    let before = null;
    try { before = JSON.parse(execFileSync('git', ['show', `${base}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26 })); } catch { before = null; }
    const a = walk(JSON.parse(readFileSync(path, 'utf8')), '', []);
    const b = before === null ? [] : walk(before, '', []);
    files += 1; strings += b.length;
    if (!(a.length === b.length && a.every((s, i) => s === b[i]))) { diffs += 1; console.log(`DIFF ${path}: base ${b.length} Thai strings, head ${a.length}`); }
  }
}
console.log(`thai_files_checked: ${files}`);
console.log(`thai_strings_compared: ${strings}`);
console.log(`thai_pack_diffs: ${diffs}`);
process.exit(diffs === 0 && strings > 0 ? 0 : 1);
EOF
```

The strategy role ran it against `5217c621^` and against `HEAD` on the baseline tree: `thai_files_checked: 13`,
`thai_strings_compared: 212`, `thai_pack_diffs: 0`, exit 0. A copy with one added Thai character gave
`thai_pack_diffs: 1` and exit 1.

CO4 and CO5 look only at the commits of this track. Other sessions commit to the same branch, so a range diff
would list their files. Every commit of this phase ends with `(track_id: game_thai_localization_20260928)`.
The commit list is:

```
git log --format=%H --grep='track_id: game_thai_localization_20260928' <phase_base_sha>..HEAD
```

CO4 command. Run it with `LC_ALL=C.UTF-8`. It prints one line for each file that gains a Thai line:

```
for c in $(git log --format=%H --grep='track_id: game_thai_localization_20260928' <phase_base_sha>..HEAD); do
  for f in $(git diff-tree --no-commit-id --name-only -r "$c"); do
    case "$f" in demo/public/stories/*/story.json|tests/fixtures/stories/*/story.json) continue;; esac
    n=$(git show -U0 --format= "$c" -- "$f" | grep -cP '^\+(?!\+\+).*[\x{0E00}-\x{0E7F}]')
    if [ "$n" != 0 ]; then echo "thai_lines_added: $n in $f ($c)"; fi
  done
done
```

The pattern found 10 added lines in the commit that created `THAI_GLOSSES`, and 0 on an empty range.

CO5 command. It prints each path that is not on the allowlist. The output must be empty:

```
for c in $(git log --format=%H --grep='track_id: game_thai_localization_20260928' <phase_base_sha>..HEAD); do
  git diff-tree --no-commit-id --name-only -r "$c"
done | sort -u | grep -Ev '^(demo/public/stories/(aunt-anna-and-the-band|lilys-toy-box|mia-is-a-big-bear|mias-balloon-animals)/story\.json|demo/public/stories/index\.json|tests/fixtures/stories/(pip-the-curious-puppy-feels/story|index)\.json|src/apk3d/contracts/story-input\.ts|src/host/(selector|reader|strings\.en)\.ts|scripts/(apk3d-import|apk3d-import-bank)\.ts|scripts/thai-sentence-review-list\.mjs|docs/(thai-sentence-review-list|thai-pipeline-scope|thai-review-record|thai-gloss-audit|apk-port)\.md|tests/.*|measure/(tracks|status|tech-debt)\.md|measure/generated/.*|measure/tracks/game_thai_localization_20260928/.*|measure/runs/game_thai_localization_20260928/.*)$'
```

CO5 also checks, by hand, that no new line in `tests/` or `scripts/` names the monorepo path
(`grep -rn "reading-advantage-monorepo" <changed files>`). That is rule H3.

## 13. Review applicability

| Gate | Phase 3 | Reason |
| --- | --- | --- |
| Review A (spec and tests) | Yes | Check rows SC1 to UW13 against the spec rules, the derivation table, and the defaults D1 to D7. |
| Review B (security) | Yes, scoped to G1 and G3 | Untrusted JSON decides the approval state: the lesson package and the saved pack. The importer checks a path that it reads from JSON. A forged marker or evidence object must not approve text. Rows SC5, DV4, DV5, BI3, BI11, BI14. No network, no secret, no shell, no login. |
| Review C (UX and API) | Yes | API: `StoryInput`, `toStoryIndexEntry`, `buildBankStory`, and the package markers are the contract that the monorepo port reads. UX: the two warning texts and the unreviewed state of the cards (rows UW1 to UW12). No screenshot in Phase 3. |
| Adversarial testing | Yes | Mutations MU1 to MU48 and the probes in section 7. |
| Browser review | No | The views run on a stub in Phase 3. Phase 4 owns the real DOM, both renderers, and the screenshots. |

## 14. Anti-pattern coverage

`measure/anti-patterns.md` does not exist in this repository. This strategy uses the canonical catalog in
`~/.agents/skills/measure-orchestrator/references/anti-pattern-catalog.md`. A1 and A8 are retired.

| Id | Defense in this track | Falsifier |
| --- | --- | --- |
| A2 consent-blind publish gate | The approval of Thai text is the publish decision. Approved text needs a reviewer, a date, and a record path (rows SC5, DV4, DV5). The record file must exist and not be empty (DM1, DM8, BI11). | A pack that reads approved with no evidence. |
| A3 digit-only count | Gates parse labeled integers: `Test Files <n> failed`, `Tests <n> failed`, `thai_pack_diffs: <n>`, `error TS` lines. DM2 reads the count from the row of the pack id, not from any digit. | A date or another number satisfies a gate. |
| A4 vacuous pass | Every list check first asserts at least one member (DM2, DM3, RL1, DV10). Each rejection or absence row has a control (SC3, SC8, UW2, BI2, BI3, BI11). DV12 needs both `true` and `false`. CO3 needs `thai_strings_compared` above 0. | A row that passes on an empty list, on a missing key, or on a derivation that is always `false`. |
| A5 false claim | The plan quotes the command, the exit code, and the labeled counts of each gate. The plan never says "all tests pass" while the known failure exists. | The plan claim and the quoted output disagree. |
| A6 registry overstatement | CO10. The four demo rows stay `reviewed: false` until Daniel reviews the sentences. TD-12 stays open. | A note that says the Thai content is reviewed or resolved. |
| A7 over-broad filter | RL1 compares exact id sets. UW4 removes only the exact catalog text before it looks for approved marks. CO3 compares whole strings with their paths. CO4 uses a code point range, not words. | A filter drops a real hit. |
| A9 archived track paths | No test names a `measure/` path. The evidence record sits in `docs/`. | `grep -rn "measure/" tests/apk3d/bank-import.test.ts tests/apk3d/story-import.test.ts tests/apk3d/thai-sentence-review-list.test.ts tests/host/unreviewed-warning.test.ts` prints a track path. (updated 2026-12-17 after the gate: the proof command covers every changed test file: `tests/apk3d/contracts.test.ts`, `tests/host/demo-stories.test.ts`, `tests/games/monster-encounters/content.test.ts`, `tests/apk3d/thai-hash.ts`, and `tests/host/dom-stub.ts` too.) |
| A10 generated-facts drift | CO8. The orchestrator runs the generator at the closeout. | The generated facts disagree with the plan. |
| A11 doc-to-code drift | `docs/thai-pipeline-scope.md` cites lines such as `story-input.ts:254` and `apk3d-import.ts:310-318`. G1 and G5a move them. The closeout refreshes each cited line. `docs/thai-review-record.md` stays unchanged (CO7). | A cited line that holds other code. |

## 15. Phase base

The orchestrator captures the immutable `phase_base_sha` at one point: after the commit that adds the strategy
log `measure/runs/game_thai_localization_20260928/strategy-078f60c.log`, and before Red writes the first
test line. The value is the output of
`git log -1 --format=%H -- measure/runs/game_thai_localization_20260928/strategy-078f60c.log`.
That commit follows the commit that adds this file, so the strategy is in its history. This file names no
phase base SHA, because a SHA from before the strategy commit is not the phase base. Other sessions commit to
the same branch, so `git rev-parse HEAD` can name a foreign commit. Use the `git log` command above.
Each task records its own Red and Green SHAs in the plan. The phase base stays fixed for CO3 to CO7.
