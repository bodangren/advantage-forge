# Baseline: full suite on master, 2026-11-30

Command: `timeout -k 30 1800 env HEAVY_MIN_AVAIL_MB=1500 bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node
node_modules/vitest/vitest.mjs run --maxWorkers=1'`.
Log: `measure/runs/test_drift_master_20261130/baseline-vitest.log`.
Result: exit 1; 9 failed files, 27 failed tests, 3743 passed, 29 skipped, 3799 total.
Duration: 881.71 s.

The cause of each failed test is one line. Owners are Forge, Workbooks, or handoff.
A known debt id names the owning debt row. A pinned count or SHA is evidence, not a pass.

## Failed files and tests

| File | Test | One-line cause | Owner |
| --- | --- | --- | --- |
| `tests/render-options.adversarial-r2.test.ts` | refuses linked flat and output folders without changing their targets | The test resolves `heavy-run.sh` two folders above the repo; bash reports no runner (exit 127). | Forge |
| `tests/render-options.adversarial-r3.test.ts` | uses command defaults for an explicit empty list on animate and inspect | Same wrong runner path; the two commands exit 127 and write no output. | Forge |
| `tests/render-options.adversarial-r3.test.ts` | rejects a list with only empty members for animate and inspect before the build | Same wrong runner path; each error line is the bash "No such file" line. | Forge |
| `tests/render-options.test.ts` | writes both flat views at 256x256 | The check `existsSync(HEAVY_RUN)` fails on the wrong path, so no render runs. | Forge |
| `tests/render-options.test.ts` | leaves the corner pixel transparent | The flat PNG is missing because the runner path is wrong. | Forge |
| `tests/render-options.test.ts` | renders the body colour within 1 of 255 | The flat PNG is missing because the runner path is wrong. | Forge |
| `tests/render-options.test.ts` | renders the block colour within 1 of 255 | The flat PNG is missing because the runner path is wrong. | Forge |
| `tests/render-options.test.ts` | keeps both view heights within 2 px | The flat PNG is missing because the runner path is wrong. | Forge |
| `tests/render-options.test.ts` | places the side block left of centre by 0.02 m ppm or more (decision j) | The flat PNG is missing because the runner path is wrong. | Forge |
| `tests/render-options.test.ts` | writes the named view without --ortho and rejects --flat without --fast | The forge call exits 127 on the wrong runner path. | Forge |
| `tests/render-options.test.ts` | protects an existing fixture path and leaves no fixture behind | The forge call exits 127 on the wrong runner path. | Forge |
| `tests/render-options.validation-r2.test.ts` | rejects inherited view names on render before the build | The four error lines are the bash "No such file" line, not "Unknown view". | Forge; TD-54 names this test for historical timeouts |
| `tests/render-options.validation-r2.test.ts` | cutout drops empty view members like the base (front, and ,front and front,,side) | The three cutout calls exit 127 and write no PNG. | Forge |
| `tests/render-options.validation.test.ts` | rejects an unknown render view before the build with one error line | The one error line is the bash "No such file" line, not "Unknown view". | Forge |
| `tests/proportion-cast-options.test.ts` | record links, directories and outside paths are refused without tree changes | `hashTree(join(ROOT, 'out'))` hashes the whole output tree twice per case; the test exceeds its 5000 ms default and runs 674669 ms. | Forge |
| `tests/storytime-book-pictures.test.ts` | T142: the picture list loader reads pictures.json read-only and records its SHA-256 | Workbooks list v7: 227 rows, week 1 34 rows, SHA `ba3956fc...`; the test pins v4 196 rows and SHA `6d05dfc5...`. | Workbooks; TD-40 |
| `tests/storytime-book-pictures.test.ts` | T145: every week 1 row of the list gets a color file and a line-art twin | Workbooks list v7 holds 34 week 1 rows and 3 practice-line rows, not 30 and 2. | Workbooks; TD-40 |
| `tests/storytime-book-pictures.test.ts` | T147: the pipeline never writes to the Workbooks tree | The list SHA and `pictures.md` SHA moved with Workbooks commit `95043edc`. | Workbooks; TD-40 |
| `tests/storytime-book-pictures.test.ts` | T150: the week 1 selection holds 30 rows and the two batch hashes move apart | Workbooks list v7 holds 34 week 1 rows and 34 line-art files, not 30. | Workbooks; TD-40 |
| `tests/storytime-book-pictures.test.ts` | T173: the pipeline pins picture list version 4 and refuses the version 3 bytes | The live list hash `ba3956fc...` is refused by the v4 pin `6d05dfc5...`. | Workbooks; TD-40 |
| `tests/storytime-book-pictures.test.ts` | T174: the labeled counts of the live picture list match version 4 | Workbooks list v7: 227 rows, 190 rows in weeks 2 to 7, 3 rows in week 8; the test pins 196, 162, 4. | Workbooks; TD-40 |
| `tests/storytime-book-pictures.test.ts` | T176: every row of the list holds the pixel size of its class | The list holds 227 rows against the pinned 196. | Workbooks; TD-40 |
| `tests/storytime-book-pictures.test.ts` | T177: the week parser accepts week 8 and the week 2 to 7 helper returns 162 rows | The v4 pin stops both dry runs; the helper returns 190 rows against the pinned 162. | Workbooks; TD-40 |
| `tests/storytime-cover-specs.test.ts` | CS6 holds the style, the scene, and the cast notes of the brief, word for word | `~/Desktop/handoff/storytime-cover-teacher-front-brief/README.md` moved to `handoff/_old/`; the read raises ENOENT. | Handoff owner; TD-69 |
| `tests/games/filled-shelves.test.ts` | F1: every map shelf holds at least one item | The hero home shelf of commit `1a7c2a52` holds no item. | Forge |
| `tests/games/filled-shelves.test.ts` | F4: no map item floats above a case | Two clinic vials of commit `3b29b765` sit at y 1 and 1.35, not on a board top. | Forge |
| `tests/games/filled-shelves.test.ts` | F8: the frozen count table holds | The frozen table lacks the hero home and clinic shelves added by those two commits. | Forge |

## Requests for other owners

1. **Workbooks.** Commit `95043edc` moved `content/storytime/l2/print/pictures.json` from
   version 4 (196 rows, SHA `6d05dfc596c7f1891577a800a9375228136acc332c7c8b975c9df0bf6c062a58`)
   to version 7 (227 rows, SHA `ba3956fc10de8f0c37ccdbd6cd70b1c11d35a1a67608e0aa3d0fe3d410078ddf`).
   Forge pins version 4 and eight tests fail. Decide: give Forge a stable version 4 snapshot, or
   approve a Forge repin to version 7 with the SHA and the row counts. Forge then unskips TD-40.
   The PM can forward this item as written.
2. **Handoff owner.** The folder `~/Desktop/handoff/storytime-cover-teacher-front-brief` now sits
   under `~/Desktop/handoff/_old/`. Test CS6 reads the original path. Restore the folder to the
   original path, or approve a Forge repoint to `_old`. Forge then unskips TD-69.

## TD-54 inspection

The named test loops over four inherited view names and calls `./forge render ... --fast` through
`heavy-run.sh` on each pass. The test has a stated 600 s timeout and each spawn has a 600 s
timeout. Four slot waits can exceed the test timeout. The loop is bounded and stops at the end of
the test. The recorded timeouts came from slot waits, not from a renderer loop that runs after the
test ends. In this baseline the test failed in 20 ms on the wrong runner path, not on a timeout.
TD-54 stays open; no third timeout was observed in this run.
