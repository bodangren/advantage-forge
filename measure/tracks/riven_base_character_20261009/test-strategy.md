# Test strategy: Riven Lands base character, fit contract, and porting recipe

Track: `riven_base_character_20261009`. Role base: `078f60c338f418aba235b1959caa44be397f4305`.

This file plans the tests of all five phases. Phase 1 ("Phase 1: Contract") has full cases. Phases 2 to 5 have outlines.

The strategy role refreshes each outline before the Red task of that phase. Gate G1 (the design pick) stays with Daniel.

Gates G2 to G5 are vision reviews. They are closeout items and not part of the Red and Green gates.

## 1. Measured at the base

The strategy role ran these checks at `078f60c3`. Later roles compare against them.

| Item | Result |
| --- | --- |
| `tsc --noEmit` | `tsc_exit=2`, `tsc_errors=53`, `tsc_files=15`. No error in `packs/`, `tests/riven*`, or `tests/helpers/`. |
| Errors by file | `tests/storytime-faces-r2-guards.test.ts` 13; `assets/rowboat.ts` 8; `assets/airship.ts` 7; `assets/plank.ts` 6; `assets/waterskin.ts` 3; `assets/storytime-nut.ts` 3; `assets/mushroom-cap.ts` 3; `tests/primary-covers-muse.test.ts` 2; `tests/games/castle-defense/rules.adversarial.test.ts` 2; `tests/part.test.ts` 1; `assets/wool.ts` 1; `assets/storytime-picture-book.ts` 1; `assets/storytime-crayon-box.ts` 1; `assets/merchant-cart.ts` 1; `assets/longship.ts` 1. |
| `node measure/tools/generate.mjs --check` | exit 0 (`Measure facts are current (4 files).`) |
| `./measure/doctor.sh --structural-only` | exit 0 |
| `tests/preset-colour.test.ts` | exit 1, `Tests  1 failed \| 3 passed (4)`. The row names `science-p3-ben` and `science-p3-lily`. Owner: `tests_preset_colour_pin_20261216`. |
| `packs/riven-lands/fit.md` | 200 bytes. SHA-256 `12b7d0f51899df4ba4163e125c61bdbe98cb973801ff894507f6ac307323ff72`. A stub with no table. |
| Command shape | `node node_modules/vitest/vitest.mjs run <file> --maxWorkers=1` works. `--reporter=default --reporter=json --outputFile.json=<path>` writes the JSON. |
| `tsconfig.json` | Includes `tests` and `packs`. It sets `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, and `verbatimModuleSyntax`. New files must pass under these options. |
| Heavy-run | Works as `-c '<cmd> > <log> 2>&1; echo <name>_exit=$?'`. The shell guard refuses `${PIPESTATUS[0]}` in the string. |
| Role gate | `non_test_paths` accepts any path under `tests/`. A Red commit may hold `tests/helpers/riven-fit-table.ts` and `tests/fixtures/*.json`. It may not hold `scripts/` or `src/` files. |

`measure/anti-patterns.md` does not exist in this repository. This strategy uses the canonical catalog at
`~/.agents/skills/measure-orchestrator/references/anti-pattern-catalog.md`. A1 and A8 are retired there.
`measure/graph.db` has no `nodes` table, and a scan hit the 4096 MiB limit. The callers of `src/equip.ts` come from grep (section 6).

## 2. Phase map

Command names used below:

```text
VITEST = node node_modules/vitest/vitest.mjs run --maxWorkers=1
HEAVY  = HEAVY_MIN_AVAIL_MB=1500 bash ../advantage-pr/scripts/jobs/heavy-run.sh -c
```

Run each gate as `$HEAVY '$VITEST <files> > <log> 2>&1; echo vitest_exit=$?'`. The inner loop is `vitest run --changed HEAD~1`.
The full suite is `PROJECT_TESTS` of `measure/gates.json`.

| Phase | Risk | Red command (files) | Green gate | Closeout gate |
| --- | --- | --- | --- | --- |
| 1 Contract | medium | `$VITEST tests/riven-fit-table.test.ts` | Same command exits 0. Flip line. Frozen check. Typecheck record. | The closeout list and section 4.4. |
| 2 Build the base | high | T1 `tests/riven-skeleton.test.ts tests/riven-proportions.test.ts`; T3 `tests/riven-clips.test.ts`; T4 `tests/riven-variants.test.ts tests/preset-colour.test.ts` | The Red files of the phase exit 0. In `tests/preset-colour.test.ts` the new rows pass and the foreign row stays red (B0). Command checks of section 5. | The closeout list, and gates G2, G3, and G4. |
| 3 Fit contract and recipe | high | T1 `tests/equip-pack.test.ts tests/equip.test.ts`; T2 `tests/riven-fit-anchors.test.ts`; T3 `tests/riven-fit-proof.test.ts`; T4 `tests/riven-port-parity.test.ts` | The Red files exit 0. `tests/equip.test.ts` is unchanged. The chibi pin holds. | The closeout list. |
| 4 Style proofs and review | high | T1 `tests/riven-knight.test.ts`; T2 `tests/riven-goblin.test.ts`; T4 `tests/apk3d/avatar-compose-riven.test.ts` | The Red files exit 0. Command checks of section 7. | The closeout list, and gate G5. |
| 5 Close | low | None (records) | `./measure/generate.sh`, then `./measure/doctor.sh`. | Section 8. |

## 3. Rules for every phase

- Heavy-run: run every build, render, and test gate through the wrapper. Textured builds run one at a time.
- Labeled counts (A3): a gate reads a labeled integer such as `Tests  <n> failed`, `rows_failed=<n>`, or `tsc_errors=<n>`. A bare digit never satisfies a gate.
- Typecheck record: run `node node_modules/typescript/bin/tsc --noEmit > <log> 2>&1; echo tsc_exit=$?` before the first edit and after the last edit of the phase. Record `tsc_exit`, `tsc_errors` (the count of lines with `error TS`), `tsc_owned_errors` (lines that start with an owned path), and `tsc_new_lines`. Compute `tsc_new_lines` with `comm -13` on the sorted before and after lists. A phase passes with `tsc_owned_errors=0` and `tsc_new_lines=0`. The expected base values are `tsc_exit=2` and `tsc_errors=53`.
- Full-suite baseline B0: the first full run at `phase_base_sha` lists every failed test by full name. Use the JSON reporter and `env -u DISPLAY`. The closeout run at the Green head must fail a subset of B0 and no owned file. The expected B0 at Phase 1 is one failed test in `tests/preset-colour.test.ts`. The first run confirms or corrects this.
- B0 reuse: a phase may take the closeout result of the previous phase as its B0. The condition is that `git diff --name-only <that sha> <phase_base_sha> -- tests src assets packs scripts` prints no path. This saves one run of about 90 minutes.
- Wording of a full-suite claim (A5): "full suite passes" needs exit 0. With a non-empty B0, the plan must write "no new failure; <n> baseline failures remain" and list their names.
- Frozen files: after Red, record the SHA-256 of each Red file. The Green diff `git diff --name-only <red_sha>..HEAD` may hold only the Green paths of the task, `plan.md`, `measure/runs/**`, and `measure/generated/status.md`. A changed Red file fails the gate.
- No `.only`, `.skip`, or `.todo` in a new test file: `grep -nE '\.(only|skip|todo)\b' <file>` must print nothing (exit 1).
- Generated facts (A10): run `./measure/generate.sh` after a plan checkbox or an asset source changes. Then run `node measure/tools/generate.mjs --check` (`PROJECT_CHECKS`) and `./measure/doctor.sh --structural-only` (`PROJECT_LINT`). Both exit 0.
- Do not push between the Red commit and the Green commit of a task. The aggregate suite is red in that window on purpose.
- Prose in `fit.md`, `PORTING.md`, and plan text follows ASD-STE100. No test checks this. Review A reads it.

Closeout list for every phase. The phase map calls it "the closeout list". Each phase adds its own items in its section.

1. The Green gate of the phase passes with labeled counts.
2. The typecheck record shows `tsc_owned_errors=0` and `tsc_new_lines=0`.
3. The full suite fails a subset of B0 and no owned file.
4. The frozen-file check shows `frozen_changed=0`.
5. `./measure/generate.sh`, `node measure/tools/generate.mjs --check`, and `./measure/doctor.sh --structural-only` exit 0.
6. The plan quotes each command, its exit code, and its labeled counts (A5).

## 4. Phase 1: Contract (full cases)

Phase 1 changes `packs/riven-lands/fit.md` and adds `tests/helpers/riven-fit-table.ts` and `tests/riven-fit-table.test.ts`.
It changes no production code and has no browser surface. The deliverable is a table of numbers. The tests prove the format and the ranges of the table. They do not prove that the base builds. Phase 2 proves that.

### 4.1 Risks

| Risk | Effect | Level | Falsifier |
| --- | --- | --- | --- |
| A real-file case passes on an empty or partial table. | The contract has holes that Phases 2 and 3 meet later. | high | N2 and N3 fail when the table holds 16 rows or 47 numeric cells. |
| The lookup matches by substring (`hip` matches `bone hips`). | A later test reads the wrong joint. | high | G2 fails when the lookup returns a wrong row. |
| The parser accepts `0.16 m`, `0,16`, or `NaN`. | Phase 2 reads `NaN` and builds a broken figure. | high | F1 to F3 fail. |
| The table lies in range but is not consistent (crown differs from head center plus radius). | The built base does not match the table. | high | N14 and O6 fail. |
| The edge of a range fails by float noise. | A valid table fails, or an invalid one passes. | medium | R3 passes at the edges and R2 fails 0.0001 outside. |
| A later table in `fit.md` (Phase 3) breaks the parser. | Phase 3 breaks the Phase 1 test. | medium | G4 fails. |
| The helper exports change in a later phase. | Three test files break at once. | medium | G6 fails. |
| Green edits the test to pass. | The gate proves nothing. | high | The frozen check fails. |
| The numbers come from the mockup and not from the brief. | The base is not 1.6 m and 5 heads. | medium | N4 to N8 fail. Review A reads the source note. |

Phase risk: `medium`. The table is the single source for Phases 2 to 4, and the helper is shared by three later test files.

### 4.2 Interface between Red and Green

The plan does not say who writes the helper. This strategy fixes it. The Red role writes the helper and the test file. Both sit under `tests/`.

The Green role changes `packs/riven-lands/fit.md` only. Green cannot adapt the parser to its own table. The fixture cases pass at Red. Only the real-file cases fail at Red.

The Red role may rename an export or a message. It records each change in the plan. The properties below stay.

| Id | Rule |
| --- | --- |
| C1 | The base table sits under the exact heading line `## The base (1x)`. It has the header `Measure`, `x`, `y`, `z`. The torso table sits under `## Torso revolve`. It has the header `Radius`, `y`. The table is the first pipe table after the heading and before the next heading line. Text may sit between. A separator line is required. Alignment colons are allowed. |
| C2 | The parser ignores every line inside a fenced block (` ``` ` or `~~~`). A heading or table inside a fence does not count. |
| C3 | A data line has the same cell count as the header. |
| C4 | A fit row name is trimmed, loses one pair of backticks, and matches in exact lower case. Extra row names are allowed. A duplicate name fails and names the row. |
| C5 | A number matches `^-?[0-9]+(\.[0-9]+)?$`. A lone ASCII `-` is the "does not apply" marker. Every other text fails and names the row, the column, and the raw cell. This includes a unit suffix, a decimal comma, `+0.1`, `.5`, `1e-1`, `NaN`, an empty cell, an en dash, and the Unicode minus. |
| C6 | CRLF and LF text parse to the same values. |
| C7 | The fit rows and cells follow the matrix below. `-` is required in a "does not apply" cell. A number there fails. |
| C8 | Height is the `crown` y. Head radius is the y of `head radii`. Head count is the height divided by twice the head radius. Head shape is x over y and z over y of `head radii`. Leg share is the `hip` y divided by the height. |
| C9 | Each range of `spec.md` (Measures) is inclusive with a tolerance of 1e-9. A value 0.0001 outside fails. |
| C10 | Every failure message names the fit row or measure, the value, and the range or rule. It is one line. A case asserts all three parts with an anchored pattern (A7). |
| C11 | Exports: `FIT_PATH`, `parseFitTable(text)`, `readFitTable(path?)`, `REQUIRED_ROWS`, `RANGES`, `measuresOf(table)`, and `rangeErrors(table)`. `FIT_PATH` equals the `fitContractPath` of `packs/riven-lands/pack.json`, and `readFitTable` reads it by default. Phases 2 and 3 read the table through these names. |

Cell matrix (C7). `req` is a finite number. `0` is a number equal to 0. `>0` is a positive number.

| Fit row | x | y | z |
| --- | --- | --- | --- |
| `head center` | 0 | req | 0 |
| `head radii` | >0 | >0 | >0 |
| `crown` | `-` | req | `-` |
| `eyes` | >0 | req | `-` |
| `shoulder`, `elbow`, `wrist`, `grip`, `hip`, `knee`, `ankle` | >0 | req | req |
| `foot heel`, `foot toe` | >0 | req, 0 or more | req |
| `bone hips`, `bone chest`, `bone head`, `bone cloak` | 0 | req | req |

The matrix gives 48 numeric cells and 3 dash cells over 17 fit rows. The torso table has at least 5 rows. The first and last radius is 0. Each other radius is above 0. The y values descend without a tie.

The shared kind builds the head at `(0, headY, 0)` and takes the bones from one table. This is why `head center` has x and z equal to 0.

Strategy additions beyond the plan text. Each is reversible. The Red role may drop one and records the reason in the plan.

- Crown equals head center y plus head radii y within 1e-6 (N14, O6).
- The midline rule and the dash rule (C7).
- The foot rules (N15).
- The torso shape rules (N12).
- The duplicate rule (G5).
- The export pin (G6).

### 4.3 Cases

Each case title starts with its id and a tag: `[real]` for a case that reads `packs/riven-lands/fit.md`, `[fixture]` for a case on inline text.

A table-driven case counts one row per data row. The golden fixture `GOOD` is a complete valid table written inside the test. It is not a copy of the real file. Its measures are height 1.6, head radius 0.16, head count 5.0, head shape 0.8125 and 0.9375, and leg share 0.5.

`edit(GOOD, row, column, value)` makes each bad fixture from `GOOD`, so each case changes one thing.

Real-file cases (Red: fail with `no proportion table`):

| Id | Risk | Case | Falsifier |
| --- | --- | --- | --- |
| N1 | high | The real `fit.md` parses without an error. | The stub parses to an empty table. |
| N2 | high | The table holds the 17 required fit rows. The case first asserts `rows.size >= 17`. | A table with 16 rows, or 0 rows, passes. |
| N3 | high | The case counts 48 numeric cells and 3 dash cells and asserts both counts. Each numeric cell is finite. | A `-` or a text cell in a required place passes, or the count is not asserted. |
| N4 | high | Height (the `crown` y) lies in 1.55 to 1.65. | A height of 1.7 passes. |
| N5 | high | Head radius lies in 0.15 to 0.17. | A radius of 0.2 passes. |
| N6 | high | Head count lies in 4.75 to 5.25. | The formula omits the factor 2, or the range is wrong. |
| N7 | high | Head shape x over y and z over y each lie in 0.75 to 1.0. | A wide chibi head (radii 0.205, 0.2, 0.19) passes. |
| N8 | high | Leg share lies in 0.45 to 0.55. | A chibi leg share of 0.22 passes. |
| N9 | medium | The y values of `shoulder`, `elbow`, `wrist`, and `grip` descend without a tie. | An elbow above the shoulder passes. |
| N10 | medium | The y values of `hip`, `knee`, and `ankle` descend without a tie, and the ankle is above 0. | An ankle at 0 or below passes. |
| N11 | medium | The `eyes` y is above the chin (`head center` y minus `head radii` y) and below the crown. | An eye on the chin line or the crown passes. |
| N12 | high | The torso table follows the C-rules: at least 5 rows, y descends without a tie, the first and last radius is 0, other radii are above 0. | A one-row table or an ascending table passes. |
| N13 | medium | The midline rows have x equal to 0. The left-side rows have x above 0. | A bone with x of 0.1 passes. |
| N14 | high | The `crown` y equals the `head center` y plus the `head radii` y within 1e-6. | Crown 1.62 with center 1.44 and radius 0.16 passes. |
| N15 | medium | The foot rows have y of 0 or more and below the ankle y. The toe z is above the heel z. | A toe behind the heel passes. |

Fixture cases (Red: guard, pass at Red; each protects the parser):

| Id | Risk | Case | Falsifier |
| --- | --- | --- | --- |
| G0 | high | Positive control: `GOOD` parses to 17 fit rows and a torso table, and passes every range, order, and consistency rule. | The validator rejects a valid table. |
| G1 | high | The stub text throws a message that holds `no proportion table`. The fixture is the stub of `078f60c3`, and the case asserts its SHA-256 equals the value of section 1. | The parser returns an empty table, or the fixture is not the real stub (A5). |
| G2 | high | Rows in a shuffled order parse to the same values as `GOOD`. The shuffle puts `bone hips` before `hip` and `bone head` before `head center`. Each fit row has distinct numbers, and the case reads by name. | A substring or first-match lookup returns a wrong row. |
| G3 | medium | A CRLF copy of `GOOD` equals the LF parse. | A pattern with `$` fails on `\r`. |
| G4 | medium | Extra content does not change the result: a Phase 3 table (`Socket`, `Classes`, `Display scale`, ...), prose between the heading and the table, and a fenced block with a decoy heading and a decoy table. | The parser reads the first table of the file, or reads inside a fence. |
| G5 | medium | A duplicate fit row fails and names the row. | The last row wins silently. |
| G6 | medium | The export names of C11 exist, and `FIT_PATH` equals the `fitContractPath` of `packs/riven-lands/pack.json`. | An export is renamed, or the helper hard-codes another path. |

Format cases (Red: guard):

| Id | Risk | Case | Falsifier |
| --- | --- | --- | --- |
| F1 | high | `0.16 m` in one cell fails and names the fit row, the column, and the raw cell. | The parser uses `parseFloat`. |
| F2 | high | A decimal comma (`0,16`) fails and names the fit row. | The parser replaces the comma. |
| F3 | high | Each of these forms fails and names the fit row: `+0.16`, `.16`, `16.`, `1e-1`, `NaN`, `Infinity`, `0x10`, an empty cell, an en dash, the Unicode minus (`−0.16`), `0.16.1`. One data row for each form. | Any form passes. |
| F4 | high | `-` in a required cell fails and names the cell. `-` in a "does not apply" cell passes. A number in a "does not apply" cell (for example `crown` x) fails. | `-` reads as 0 or NaN without an error. |
| F5 | medium | A negative radius, a left-side x of 0 or below, and a midline x of 0.1 each fail and name the fit row. | A sign is not checked. |
| F6 | medium | A data line with 3 cells fails and names the fit row. | A short line shifts the columns silently. |
| F7 | medium | Each of these fails and names the table: a base header with only three columns, a base header with the columns swapped, a torso header with `z` in place of `y`, and a missing separator line. | The header is not checked. |
| F8 | medium | The headings `### The base (1x)`, `## The base (1X)`, and `## The base` give `no proportion table`. A missing `## Torso revolve` fails and names it. | The heading match is a substring. |

Range cases (Red: guard). Each range case changes one measure of `GOOD` and keeps the others in range.

| Id | Risk | Case | Falsifier |
| --- | --- | --- | --- |
| R1 | high | For each of the five measures, a value 0.001 inside each edge passes. | The check is stricter than the range. |
| R2 | high | For each measure, a value 0.0001 outside each edge fails. The message holds the measure name, the value, and the range text. | The tolerance is above 1e-9, or a part of the message is missing. |
| R3 | high | A value exactly at each edge passes. Head count edges use radius 0.168421052631579 and 0.152380952380952. Head shape edges use radii `0.12, 0.16, 0.16`. | The check is exclusive, or has no tolerance. |
| R4 | medium | Height comes from `crown`: crown 1.7 with center and radii unchanged fails and names `height`. | Height comes from another row. |
| R5 | medium | Head count is 5.0 for crown 1.6 and radius 0.16, and 4.7059 (fails) for radius 0.17. | The formula divides by the radius and not by twice the radius. |
| R6 | medium | Leg share comes from `hip`: a changed `knee` y does not change the leg share. | Leg share uses the knee. |

Float check by the strategy role (node, IEEE double). The head count at the low edge radius is `4.749999999999999`, and at the high edge radius it is `5.250000000000013`. The leg share for hip y 0.72 and height 1.6 is `0.44999999999999996`. An exact comparison rejects all three, and the tolerance of C9 accepts them. The head shape edge `0.12 / 0.16` is exactly `0.75`. Case R3 therefore needs the tolerance rule.

Order and consistency cases (Red: guard):

| Id | Risk | Case | Falsifier |
| --- | --- | --- | --- |
| O1 | medium | `elbow` y equal to `shoulder` y fails and names both. The same for `wrist` and `grip`. | The order check allows a tie. |
| O2 | medium | `knee` y equal to `hip` y fails. An `ankle` y of 0 fails. | A tie or a zero passes. |
| O3 | medium | `eyes` y equal to the chin or the crown fails. A value between passes. | The check is inclusive. |
| O4 | high | A torso table with 4 rows, ascending y, equal y, a first radius above 0, a negative radius, or a last radius above 0 each fails and names the row. | The minimum, the order, or the closing rule is missing. |
| O5 | medium | A foot toe behind the heel, a heel y below 0, and a heel y at or above the ankle y each fail. | The foot is unchecked. |
| O6 | high | `crown` 1.62 with center 1.44 and radius 0.16 fails and names `crown`. | The rows are consistent only by luck. |

### 4.4 Red proof and Green proof

Titles carry the tags, so a script groups the rows without a guess. Run the Red command with the JSON reporter, then run this parse. A positive control on a skipped file printed `rows_real=0 rows_not_run=2 rows_untagged=2`, so the script flags a vacuous run.

```text
node -e '
const r=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));
const rows=r.testResults.flatMap((f)=>f.assertionResults);
const real=rows.filter((t)=>t.title.includes("[real]"));
const fx=rows.filter((t)=>t.title.includes("[fixture]"));
const n=(a)=>a.length;
const failed=(a)=>a.filter((t)=>t.status==="failed");
const wrong=failed(real).filter((t)=>!t.failureMessages.join("\n").includes("no proportion table"));
console.log(`rows_total=${n(rows)} rows_real=${n(real)} rows_real_failed=${n(failed(real))} rows_real_wrong_reason=${n(wrong)} rows_fixture=${n(fx)} rows_fixture_failed=${n(failed(fx))} rows_not_run=${n(rows.filter((t)=>t.status!=="passed"&&t.status!=="failed"))} rows_untagged=${n(rows)-n(real)-n(fx)}`);
' <json>
```

| Point | Expected Red state | Expected Green state |
| --- | --- | --- |
| Exit | `vitest_exit=1` | `vitest_exit=0` |
| Real rows | `rows_real` is 15 (the Red role may split N4 to N8 and records the count). `rows_real_failed` equals `rows_real`. | `rows_real` is the same number. `rows_real_failed=0`. |
| Wrong reason | `rows_real_wrong_reason=0`. Each real row fails with `no proportion table`, not with an import error. | Not applicable. |
| Fixture rows | `rows_fixture` is at least 60 (the data rows of section 4.3 give about 85). `rows_fixture_failed=0`. | The same `rows_fixture`. `rows_fixture_failed=0`. |
| Other | `rows_not_run=0` and `rows_untagged=0`. | The same. |
| Flip line | Not applicable. | Every real row title that failed at Red passes at Green: `rows_real_flipped` equals `rows_real`. |

Each real case reads the file inside its own `it`, not in `beforeAll`. A failing `beforeAll` can mark rows as skipped, and a skipped row hides the Red state.

Green gate for Phase 1 (all must hold):

1. `GREEN_TEST_COMMAND` (the Red command) exits 0 with the Green column above.
2. `git diff --name-only <red_sha>..HEAD` lists only `packs/riven-lands/fit.md`, `measure/tracks/riven_base_character_20261009/plan.md`, files under `measure/runs/riven_base_character_20261009/`, and `measure/generated/status.md`. `frozen_changed=0`.
3. The typecheck record of section 3: `tsc_exit=2`, `tsc_errors=53`, `tsc_owned_errors=0`, `tsc_new_lines=0`.
4. The numbers of `fit.md` come from the 1.6 m and 5-head brief. The note under the table says so. No number comes from a mockup measure.

Closeout gate for Phase 1:

1. The A11 scan of `fit.md` prints nothing. The file cites only paths that exist today, and names a planned file (for example the Phase 2 kind file) in words, without backticks:

```text
doc=packs/riven-lands/fit.md; grep -ao -- '`[^`]*`' "$doc" | tr -d '`' | grep -E '^[A-Za-z0-9_.-]+/([A-Za-z0-9_./-]+)?$' | grep -vE '^[0-9.]+/[0-9.]+$' | sort -u | while IFS= read -r p; do [ -e "$p" ] || echo "$doc: DRIFT candidate: $p does not exist"; done
```

   The second `grep` skips a ratio such as `1/0.72`, which the path pattern matches by mistake. The strategy role tested the command on a sample with one real path, one missing path, and one ratio. It printed one line, for the missing path.

2. `./measure/generate.sh`, then `node measure/tools/generate.mjs --check` exit 0, then `./measure/doctor.sh --structural-only` exit 0.
3. The full suite against B0 (section 3). Expected: `numFailedTests` equals the B0 count, and the failed names equal B0.
4. `grep -nE 'measure/(tracks|archive)/' tests/riven-fit-table.test.ts tests/helpers/riven-fit-table.ts` prints nothing (A9).

### 4.5 Mutation probes

The adversarial role (or the Red role) applies each mutation to a copy of the helper under the session scratchpad. It never edits the real tree. Each mutation must make at least the named case fail.

| Mutation | Killed by |
| --- | --- |
| M1 The cell parse uses `parseFloat`. | F1, F3 |
| M2 A lone `-` reads as 0. | F4 |
| M3 The row lookup uses a substring or the first match. | G2 |
| M4 A missing table returns an empty table. | G1, N1 |
| M5 A range check is exclusive. | R1, R3 |
| M6 The tolerance is 1e-3. | R2 |
| M7 An order check allows a tie. | O1, O2 |
| M8 The parser reads the first table of the file. | G4, F8 |
| M9 The parser reads inside a fenced block. | G4 |
| M10 A duplicate row wins silently. | G5 |
| M11 The torso minimum is removed. | O4 |
| M12 Height reads `head center` y plus a constant. | R4, N14 |
| M13 Head count divides by the radius. | R5, G0 |
| M14 The `readFitTable` default path is hard-coded to another file. | G6 |

### 4.6 Anti-pattern coverage, Phase 1

| Id | Defense | Falsifier |
| --- | --- | --- |
| A2 | Not applicable. The phase publishes nothing and has no consent state. | None. |
| A3 | Gates read labeled integers (`rows_real_failed`, `tsc_errors`, `vitest_exit`). N3 asserts two labeled cell counts. A cell is a plain number by C5, so a year or a count text never passes as a measure. | A gate or a cell accepts a bare digit. |
| A4 | N2, N3, and N12 assert a non-empty count before each loop. G0 is a positive control. The Red proof shows `rows_real_failed` equals `rows_real` and `rows_not_run=0`. | A "for each row" check passes on zero rows. |
| A5 | G1 pins the stub by SHA-256. The plan quotes each command, exit code, and label. Section 3 sets the wording for a non-empty B0. | The plan says "all pass" while an exit is 1. |
| A6 | `measure/tracks.md` keeps the track `[~]` until Phase 5. The registry makes no "contract done" claim. | A "done" claim before gates G2 to G5. |
| A7 | C4 and C10: exact names, anchored message patterns, no bare English word as a filter. G2 uses distinct numbers. | A filter drops a real fit row. |
| A9 | The closeout grep of section 4.4 prints nothing. | A test names a `measure/tracks/` path. |
| A10 | `./measure/generate.sh` and `PROJECT_CHECKS` run at closeout. | `node measure/tools/generate.mjs --check` exits non-zero. |
| A11 | The scan of section 4.4 runs on `fit.md`. | A `DRIFT candidate` line. |

### 4.7 Applicability, Phase 1

| Item | Applies | Reason |
| --- | --- | --- |
| Security review | No | The helper reads one repository file and no external input. |
| UX/API review | No | The helper is a test helper. Its export names are pinned by G6. |
| Adversarial testing | Yes | The mutations M1 to M14. The parser is the gate of three later test files. |
| Browser review | No | There is no browser surface. TD-43 applies if a role gate asks for `PROJECT_DEV_URL`. |
| Live behavior | No | All cases are artifact tests. They prove a table. They do not prove that the base builds. |

Intentionally red: from the Red commit to the Green commit, the 15 real cases fail on purpose. The aggregate suite is red in that window. The window holds no push.

Gate G1 does not touch these cases. They use the measures and not the style. A design change by Daniel changes no number of `fit.md`. The Task 1 note says that a reversal re-opens Task 2. The Task 2 closeout note records "numbers from the brief only", so the re-open is needed only when Daniel changes a measure.

## 5. Phase 2: Build the base (outline)

Files: `packs/riven-lands/assets/parts/humanoid-kind.ts`, `packs/riven-lands/assets/avatar-base.ts`, and four test files. The strategy role refreshes this section before the Red task.

| Task | Red | Normal and edge cases to pin | Live proof |
| --- | --- | --- | --- |
| T1 base and kind | `tests/riven-skeleton.test.ts`, `tests/riven-proportions.test.ts` | Skeleton by `collectBodies(def)`: bone names, parents, `split`, clip names, loop flags, the bone of each socket. Joints equal the `fit.md` rows within 1e-6. `RIVEN.head` equals `fit.md` within 1e-6. The built crown by `sdf.raycast` on the `skin` body within 1e-4, and by the mesh bounds within 0.005. Height ignores the `hair` body. A one-radius fixture fails the direct radius case. | In-process build, 300 s timeout. Gate G2 on `render.png`. |
| T2 build time | None | Three `--fast` runs, the median of `milliseconds` in `stats.json` is 10 000 or less. | Three labeled values and the median in the plan. |
| T3 clips | `tests/riven-clips.test.ts` | Eight clips. `checkGround` ok at 0.015 m. Duration within 0.5 to 2 times the chibi duration (`collectBodies(avatarBase).animations`). A fixture clip that sinks 0.03 m fails. | `./forge check avatar-base --pack riven-lands` prints `ground  ok`. Gate G3 on strips and GIFs. |
| T4 variants | `tests/riven-variants.test.ts`, `tests/preset-colour.test.ts` | Slot names, option names and order, preset names and picks equal the chibi base. HSL saturation of each option at or below the chibi option. `outfit` and `clothing` fail. `--pack` cases: unknown pack exits 1, a missing value exits 2, no `--pack` reads `out/<asset>/`. | `./forge all avatar-base --pack riven-lands`, then `node scripts/preset-colour-check.mjs avatar-base --pack riven-lands` exits 0. |
| T5 sprites | None (command check) | The 8 direction files `S SW W NW N NE E SE` are each 128 x 128. `sheet.png` and `preview.png` are not size-checked. Each preset folder holds the 8 files. The check lists the 8 names, and never a glob (A7). | Gate G4 on `sprites/preview.png`. |

Guardrails and changed-contract risks:

- The shared files (`assets/parts/humanoid-kind.ts`, `assets/avatar-base.ts`) stay unchanged. Check: `git diff --name-only <phase_base_sha>..HEAD -- assets src` prints no path in Phase 2.
- The `--pack` rows of `tests/preset-colour.test.ts` need `out/riven-lands/avatar-base/`. Git ignores it. The rows must use a temp tree with a copied script (precedent: `tests/proportion-cast-options.test.ts`), not the real `out/`.
- `tests/preset-colour.test.ts` has a foreign red row. Two cards edit the file. Red adds a new `describe` and does not touch the pin rows. B0 keeps the foreign row until `tests_preset_colour_pin_20261216` closes.
- A new source under `packs/riven-lands/assets/` changes `measure/generated/asset-inventory.json`. Run `./measure/generate.sh` (A10).
- The Tools table of `docs/pack-layout.md` changes in T4. Run the A11 scan on `docs/pack-layout.md` at closeout.
- Gate records G2, G3, and G4: see section 9 for the record schema and the deterministic check.

Risk and reviews:

- Risk `high`: new kind code, a skeleton contract, and clips.
- Security review: no.
- UX/API review: yes, API only. `RIVEN` and `rivenHumanoid` are inputs of 15 later tracks.
- Adversarial testing: yes. Mutations: a changed parent, a missing `split`, a right joint that does not mirror, a changed loop flag, `RIVEN.head` changed inside the range, and an option above the chibi saturation.
- Browser review: no (TD-43).

Anti-patterns:

- A3: the build-time median is three labeled integers.
- A4: bones, clips, and options are counted before each loop.
- A5: a gate claim names its JSON record.
- A7: exact bone names (`shin.L` is not `shin.R`).
- A10: the asset inventory.
- A11: the Tools table of `docs/pack-layout.md`.

## 6. Phase 3: Fit contract and porting recipe (outline)

The callers of `src/equip.ts` today (grep): `src/asset.ts` (`validateEquip`, `resolveEquip`), `src/equip-check.ts` (`validateEquip`, `resolveEquip`, `wearAsset`), `src/mesh-worker.ts` (`wearAsset`), `src/cli/forge.ts` (`wearAsset`), `src/index.ts` (`HAND_FIT`), and `tests/equip.test.ts`. At the base, 165 files under `assets/` declare an `equip` block and 52 import `HAND_FIT`. The change adds an optional trailing argument, so a call without it must behave as before. The A11 scan on `fit.md` skips a ratio token such as `1/0.72` (section 4.4).

| Task | Red | Cases to pin | Live proof |
| --- | --- | --- | --- |
| T1 socket table | `tests/equip-pack.test.ts`, with `tests/equip.test.ts` unchanged | Pin first (see below). `CHIBI_SOCKET_TABLE` equals `{ joints: BASE_JOINTS, sockets: SOCKETS }`. `socketTableOf` with a `vi.fn` loader: zero calls for the default pack and for a non-equip asset. The Riven table has the 11 socket names, each socket bone exists in the Riven skeleton, and the joints equal `RIVEN` within 1e-6. `validateEquip` passes 1.25 for `chest` with the Riven table and throws on 2. The table survives `structuredClone`. A missing, an unknown, or a bone-less socket throws and names it. | Worker rows (see gap 8 of section 10). `./forge check iron-helmet` and `./forge check avatar-base` print the same text as before. |
| T2 anchors | `tests/riven-fit-anchors.test.ts` | One row for each socket of `SOCKETS`. Anchor bone and worn scales equal `sockets.ts`. Display scale 1.25 for 2x classes, 1 for 1x classes, 1/0.72 for the grip rows. `validateEquip` passes each listed scale. A head row of 0.65 and a grip row of 1.40 fail. | None. |
| T3 fit proof | `tests/riven-fit-proof.test.ts` | `checkEquip` ok for `leather-armor` and `iron-helmet` on the Riven base. The `fitScale` is in the Riven list. The slot and `hides` equal the chibi piece. `fitScale: 2` on the Riven chest fails. | `./forge check <piece> --pack riven-lands` ends with `fit     ok:`. |
| T4 recipe | `tests/riven-port-parity.test.ts` | `portParity` on the chibi and Riven `avatar-base`: no difference. Each omission, extra bone, clip, loop flag, slot, option, preset, and `equip` slot difference fails and names it. | None. |

Pin first. The Red role writes `tests/fixtures/equip-chibi-pin.json` from the unchanged `src/equip.ts` and commits it before any `src/` edit. A throwaway script under the scratchpad makes the file. Proofs:

- `git merge-base --is-ancestor <pin_commit> <first_src_commit>` exits 0, and the two commits differ (A5: a pin made after the change proves nothing).
- An export of `phase_base_sha` (`git archive`) to a temp folder gives the same pin bytes. `diff` exits 0.
- `sha256sum tests/equip.test.ts` is equal before and after. `git diff --name-only <phase_base_sha>..HEAD -- tests/equip.test.ts` prints nothing.
- The outputs of `./forge check iron-helmet` and `./forge check avatar-base` are saved before the first `src/` edit. After Green, `diff` exits 0.

Risk and reviews:

- Risk `high`. A default-table regression changes every chibi equipment build, and the byte-identity pin is the only guard.
- Security review: yes. A `--pack` id leads to an import of `packs/<id>/sockets.ts`. The load runs after `assertContainedPath`. Add a row that refuses a `sockets.ts` link that leaves the pack folder.
- UX/API review: yes. The `SocketTable` API, the CLI text, and `PORTING.md`.
- Adversarial testing: yes. Mutations: a worker that drops the table; `validateEquip` that ignores the table; `wornMatrices` that reads the chibi sockets; `jointOf` that reads the chibi joints for `.R`; a default pack that loads `sockets.ts`.
- Browser review: no.

Anti-patterns:

- A3: labeled counts for the pin.
- A4: the 11 sockets are counted before each loop.
- A5: the pin proof above.
- A7: exact error text, `Source pack '<id>' has no sockets.ts at packs/<id>/sockets.ts.`
- A9: no test names a track path.
- A10 and A11: the `fit.md` anchors table is checked against `sockets.ts`, and the A11 scan runs.

## 7. Phase 4: Style proofs and review (outline)

| Task | Red | Cases to pin | Live proof |
| --- | --- | --- | --- |
| T1 knight (Route A) | `tests/riven-knight.test.ts` | `portParity` with exactly the five listed exceptions gives no difference. Each exception passes alone. Any other difference fails and names it. The clip set holds the eight hero names. Preset and option names equal the chibi knight. `feathers` is rigid on `head`. No `Duplicate animation` error. | `./forge check knight --pack riven-lands` exits 0 with `ground  ok` and `result  ok`. `./forge render knight --pack riven-lands --fast` prints no `warning:` line. |
| T2 goblin (Route B) | `tests/riven-goblin.test.ts` | `portParity` of the chibi and Riven goblin warrior: no difference. Bones, clips, slots, presets as listed. Height 1.3 to 1.65 m. `shin.L` and `shin.R` have `split` above 0. `git diff` of the chibi goblin files is empty. | Same two commands for `goblin-warrior`. |
| T3 review | None | The artifact check below. | Gate G5 rounds. |
| T4 composer | `tests/apk3d/avatar-compose-riven.test.ts` | `loadoutErrors` is empty. Each attach bone exists. The `equip.origin` world point is within 0.005 m of the socket point. `tintScales` resolves each starter `tints` pair. A missing attach bone and a missing tint option fail and name it. The helmet hides the `hair` body. | None. `git diff --name-only <phase_base_sha>..HEAD -- src/apk3d/avatar` prints nothing. |

Artifact check for T3 (A3 and A4: a labeled count and three exact names). The strategy role tested it on four fixtures:

- `{}` exits 1 with `reviews_below_bar=3`.
- A set with one row at 7.4 exits 1.
- A set with the default reviewer `independent-agent` exits 1.
- A valid set, with one row at exactly 7.5, exits 0.

```text
node -e '
const r=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));
const names=["avatar-base","knight","goblin-warrior"];
const ok=(k)=>r[k]&&typeof r[k].overall==="number"&&r[k].overall>=7.5&&typeof r[k].reviewer==="string"&&r[k].reviewer.includes("/")&&r[k].reviewer!=="independent-agent"&&r[k].group==="Riven base";
const bad=names.filter((k)=>!ok(k));
console.log(`reviews_entries=${Object.keys(r).length} reviews_named=${names.filter((k)=>r[k]).length} reviews_below_bar=${bad.length}`);
process.exit(bad.length===0?0:1);
' packs/riven-lands/reviews.json
```

`scripts/record-reviews.py` writes `overall`, `group`, `reviewer`, and `reviewedAt`. Its default `reviewer` is `independent-agent`, which is not a route. The check rejects that default, so a record without `--reviewer <route>` fails. A route holds a `/` (for example `claude-agent/sonnet#xhigh`).

Risk and reviews:

- Risk `high`: two hand-built rigs, an owner decision on five knight exceptions, and a rating bar.
- Security review: no.
- UX/API review: yes, limited. The `PORTING.md` additions are read by 15 later tracks.
- Adversarial testing: yes. Mutations: a `portParity` that ignores the `feathers` binding, a `portParity` that accepts an unlisted extra bone, and a goblin without `knot`.
- Browser review: no (TD-43). The vision gate stands in.

Anti-patterns:

- A3 and A4: the artifact check above.
- A5: a rating claim names its JSON round file.
- A7: the exception list is exact, and each exception is tested alone.
- A9: no track path.

## 8. Phase 5: Close (outline)

No Red file. The checks are artifact checks. Risk `low`. Security, UX/API, adversarial, and browser review: no.

- Evidence paths: every path named in the plan exists (`test -e`). The A11 recipe runs on `plan.md` and on `packs/riven-lands/fit.md`, `PORTING.md`, and `docs/pack-layout.md`. Line 46 of `docs/pack-layout.md` still calls `fit.md` a stub. The Phase 5 task fixes it (A11).
- A row below 7.5 after three reviews is on the follow-up list with its last rating (A5, A6).
- `measure/tracks.md` and `riven-lands-roadmap.md` make no claim beyond the recorded ratings (A6). `grep -nE 'resolved|fully|all (checks |tests )?pass' measure/tracks.md` shows no new hit for this track.
- `./measure/generate.sh`, then `./measure/doctor.sh` exit 0, and `git status --short measure/generated` prints nothing (A10).

Anti-patterns:

- A3: ratings and counts are labeled.
- A5: each plan claim quotes a command or a JSON file.
- A6: the registry and roadmap text.
- A10: generated facts.
- A11: the path scans above.

## 9. Records of the vision gates (G2 to G5)

The spec says "one JSON file for each round" and gives no schema. This strategy proposes one. It makes the records checkable. The orchestrator may change it.

```json
{ "gate": "G2|G3|G4", "round": 1, "judge_route": "<route>", "judge_family": "<family>",
  "builder_family": "<family>", "inputs": ["<path>"], "verdict": "pass|fail",
  "checks": { "<id>": true }, "notes": "<text>" }
```

- G2 `checks` has 5 keys (the five style cues). G3 has 8 clips times 5 contact pairs (40 keys) and 8 `reads_as_name` keys. G4 has 4 features times 3 sprites (12 keys).
- The check counts the keys. A verdict `pass` needs every key true. `judge_family` differs from `builder_family` and from `minimax`. Every path in `inputs` exists (A4, A5).
- G5 uses the reviewer JSON of `scripts/record-reviews.py` and the check of section 7.

## 10. Open points and defaults

Rows 1 to 3 concern Phase 1. This strategy settles them, so the Phase 1 Red task can start. Rows 4 to 13 concern later phases. Each row names a test that is impossible, or not runnable, as the plan states it today. The strategy role settles these rows again in the refresh before the phase. The orchestrator can reverse any default.

| Id | Gap | Default |
| --- | --- | --- |
| 1 | The plan does not say who writes the Phase 1 helper. | The Red role writes it (section 4.2). |
| 2 | The spec leaves the cell matrix, the name rule, the number rule, the torso closing rows, and the edge rule open. | Section 4.2, C1 to C11. |
| 3 | "The stub text of the present `fit.md` fails" cannot read the real file after Green. | An inline fixture with a SHA-256 pin (G1). |
| 4 | Phase 2 T1 asks for "the three head radii of the built base within 1e-6". The built head is a smooth union and the mesh detail is 0.005, so no probe reaches 1e-6. | Compare `RIVEN.head` to `fit.md` within 1e-6. Probe the built crown with `sdf.raycast` within 1e-4. Keep the mesh crown at 0.005. |
| 5 | Phase 2 T1 compares "the torso revolve profile". The plan does not say if the table holds the two closing rows of radius 0. | The table holds them (N12 and O4 enforce it). |
| 6 | Phase 2 T4 `--pack` cases need `out/riven-lands/avatar-base/`, which Git ignores. | A temp tree with a copied script. |
| 7 | Phase 2 T5 checks 128 x 128 for the 8 direction files only. | Check by the 8 names. |
| 8 | Phase 3 T1 runs `--wear iron-helmet --pack riven-lands`. The Riven `iron-helmet` exists only after T3. | Move the two end-to-end worker rows to `tests/riven-fit-proof.test.ts` (T3 Red). T1 keeps the in-process rows and the `structuredClone` row. |
| 9 | Phase 3 has no row for a `sockets.ts` link that leaves the pack folder. | Add one row (Review B). |
| 10 | The spec gives no rule for the socket points `at` and `turns` of 10 of the 11 Riven sockets. Only the head socket and the joints have a check. | T1 pins each `at` to its `RIVEN` row (head center, torso hem, shoulder, torso top, wrist, waist ring, ankle, grip). The shield point gets a measured reason in `fit.md`. The Phase 3 refresh decides the rows. |
| 11 | G2 to G4 have no record schema. | Section 9. |
| 12 | TD-43: the `ux-browser-review` role gate fails for asset or PNG changes while `PROJECT_DEV_URL` is unset. Phases 2 to 4 trigger it. | The PM recorded the gap on 2026-11-22. Browser review does not apply. |
| 13 | The full suite is red at the base (one foreign test). The plan rule "the full suite passes" cannot hold. | The B0 rule of section 3. |

## 11. Artifact tests, live tests, fixtures, and red windows

An artifact test proves a property of a file: a table, a document, a record. A live test builds or runs something. The plan text is evidence only when it quotes a command, an exit code, and labeled counts.

| Phase | Artifact and document tests | Live behavior tests | Fixtures and mocks | Red window |
| --- | --- | --- | --- | --- |
| 1 | All cases of section 4.3. They prove a table. | None. | Inline text. The golden table `GOOD`. The stub text, pinned by SHA-256. No mock. | The 15 real cases, from the Red commit to the Green commit. |
| 2 | `fit.md` equality, option names, document scans. | In-process build (`collectBodies`, `buildAsset`), `checkGround`, `./forge check`, `animate`, `sprites`, `all`. Gates G2 to G4. | A temp tree with a copied script for `--pack` rows. A fixture clip that sinks 0.03 m. | Each task, from its Red commit to its Green commit. The foreign preset row stays red in B0. |
| 3 | The chibi pin, the `fit.md` anchors table, `PORTING.md` scans. | `resolveEquip`, `validateEquip`, `wearAsset`, `checkEquip`, worker runs with `FORGE_WORKERS=1` and `2`, `./forge check`. | A `vi.fn` loader for `socketTableOf`. A temp-root pack tree (`writePack` in `tests/pack.test.ts` is the precedent). The pin JSON. | Each task. `tests/equip.test.ts` stays green in every window. |
| 4 | The `reviews.json` check and the review JSON records. | Knight and goblin builds, `portParity`, `./forge check`, the composer with `composeAvatar`. Gate G5. | An `AvatarModel` that the test builds. No avatar pack exists. | Each task. |
| 5 | All checks. | None. | None. | None. |

## 12. Phase base

The orchestrator captures the immutable `phase_base_sha` of Phase 1 at one point. The point is after the strategy commit and after the log commit. It is before the Red role writes its first line.

The value is `git rev-parse HEAD` at that point. This check must exit 0: `git merge-base --is-ancestor $(git log -1 --format=%H -- measure/tracks/riven_base_character_20261009/test-strategy.md) <phase_base_sha>`.

This file names no phase base SHA, because a SHA from before the strategy commit is not the phase base.

Phases 2 to 5 follow the same rule. The orchestrator captures the value after the closeout commit of the previous phase and after the refresh commit of this file. It captures it before the Red role of that phase writes its first line.
