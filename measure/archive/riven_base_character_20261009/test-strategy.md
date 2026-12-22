# Test strategy: Riven Lands base character, fit contract, and porting recipe

Track: `riven_base_character_20261009`. Role base: `078f60c338f418aba235b1959caa44be397f4305`.

This file plans the tests of all five phases. Three phases have full cases: Phase 1 ("Phase 1: Contract"), Phase 3 ("Phase 3: Fit contract and porting recipe"), and Phase 4 ("Phase 4: Style proofs and review"). Phase 2 ran from its outline in section 5. Phase 5 has an outline.

The strategy role refreshes each outline before the Red task of that phase. The Phase 3 refresh has the role base `0924901aebf210c668021a3f880c99fbc6aedb60`. The Phase 4 refresh has the role base `bf4f66bd260bc417d584ec05df44a1d2e8e78e73`. Gate G1 (the design pick) stays with Daniel.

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
| 3 Fit contract and recipe | high | T1 `tests/equip-pack.test.ts`; T2 `tests/riven-fit-anchors.test.ts`; T3 `tests/riven-fit-proof.test.ts`; T4 `tests/riven-port-parity.test.ts` | The Red file of the task exits 0. The regression set of section 6.8 exits 0. `tests/equip.test.ts` is unchanged. The chibi pin holds. | The closeout list, and section 6.12. |
| 4 Style proofs and review | high | T1 `tests/riven-knight.test.ts`; T2 `tests/riven-goblin.test.ts`; T4 `tests/apk3d/avatar-compose-riven.test.ts` (a proof file with no red window); T3 none (the G5 check) | The Red file of the task exits 0. `REGRESS_P4` exits 0. The command checks and the freeze checks of section 7.7. | The closeout list, section 7.11, and the G5 check of section 7.5. |
| 5 Close | low | None (records) | `./measure/generate.sh`, then `./measure/doctor.sh`. | Section 8. |

### 2.1 Applicability of the audit roles

The prerequisite checker (`~/.agents/skills/measure-orchestrator/scripts/measure_prereq.py`) reads the table below. It matches a row by the phase number in the first cell. A cell that starts with `Not applicable` removes the role from the check. Review A is the correctness review. Review B is the security review. Review C is the UX/API review. UX is the browser review.

A phase without a row keeps the defaults of the checker. Reviews A, B, and C are then required. Adversarial testing and UX are not required. The refresh of each phase adds the row of that phase.

| Phase | Review A | Review B | Review C | Adversarial | UX |
| --- | --- | --- | --- | --- | --- |
| Phase 1 | Yes | Not applicable (section 4.7) | Not applicable (section 4.7) | Yes (section 4.5) | Not applicable (TD-43) |
| Phase 2 | Yes | Not applicable (PM 2026-12-22: no sign-in, user data, network call or outside input in the changed files; the review passed at `1bd2763d`) | Yes (API only) | Yes | Not applicable (TD-43) |
| Phase 3 | Yes | Not applicable (PM 2026-12-22: no sign-in, user data, network call or outside input in the changed files; the review passed at `01602352`; a separate Review B covers only `src/apk3d/contracts/source-pack.ts` and the `model-asset.ts` lines) | Yes (the `SocketTable` API, the CLI texts, and `PORTING.md`) | Yes (mutations M1 to M36) | Not applicable (TD-43; the phase has no browser surface) |
| Phase 4 | Yes | Not applicable (section 7.10; no `src/` change and no new input path) | Yes (limited; the `PORTING.md` additions and the exports `goblinAsset` and `RIVEN_GOBLIN`) | Yes (mutations M37 to M60) | Not applicable (TD-43; gate G5 judges the look) |
| Phase 5 | Yes | Not applicable (section 8) | Not applicable (section 8) | Not applicable (section 8) | Not applicable (section 8) |

The Phase 2 outline in section 5 says "Security review: no". The Phase 2 run overrode it, and the row above records what ran. The lines of section 5 stay as they are. The checker reads this table and not those lines.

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

## 6. Phase 3: Fit contract and porting recipe (full cases)

Phase 3 changes the shared equipment engine and adds four groups of pack files. The plan has four tasks. The records and the generated facts are items of the closeout list (section 6.12). Gate G5 and the composer test belong to Phase 4.

| Task | Red files | Green files |
| --- | --- | --- |
| T1 socket table | `tests/equip-pack.test.ts`, `tests/fixtures/equip-chibi-pin.json`, fixture sources under `tests/fixtures/equip-pack/` | `packs/riven-lands/sockets.ts` and the seven `src/` files of the plan |
| T2 anchors | `tests/riven-fit-anchors.test.ts`, `tests/helpers/riven-fit-anchors.ts` | `packs/riven-lands/fit.md` |
| T3 fit proof | `tests/riven-fit-proof.test.ts` | `packs/riven-lands/assets/leather-armor.ts`, `packs/riven-lands/assets/iron-helmet.ts` |
| T4 recipe | `tests/riven-port-parity.test.ts`, `tests/helpers/port-parity.ts` | `packs/riven-lands/PORTING.md` |

The callers of `src/equip.ts` today (grep): `src/asset.ts` (`validateEquip`, `resolveEquip`), `src/equip-check.ts` (`validateEquip`, `resolveEquip`, `wearAsset`, and `SOCKETS` for one output line), `src/mesh-worker.ts` (`wearAsset`), `src/cli/forge.ts` (`wearAsset`), `src/index.ts` (`HAND_FIT`), and `tests/equip.test.ts`. `tests/riven-skeleton.test.ts` and `tests/sprout-base.test.ts` import `SOCKETS`. `tests/pack-adversarial.test.ts` runs `--wear` through the CLI. `src/apk3d/avatar/compose.ts` reads only the `forgeEquip` record of a GLB. No script under `scripts/` calls the equipment functions.

At the base, 165 files under `assets/` declare an `equip` block and 52 import `HAND_FIT`. The change adds an optional trailing argument, so a call without it must behave as before. The A11 scan on `fit.md` skips a ratio token such as `1/0.72` (section 4.4).

### 6.1 Risks

| Risk | Effect | Level | Falsifier |
| --- | --- | --- | --- |
| A default-table regression | Every chibi equipment build changes. | high | EQ-P1 to EQ-P7, the GLB byte proof of section 6.3, and `tests/equip.test.ts` unchanged |
| A worker thread builds without the table | A worn piece sits at the chibi socket, and only when workers run. | high | EQ-W4, EQ-X6 to EQ-X8, FP-10 |
| The Riven table drifts from `RIVEN`, `fit.md`, or the built skeleton | Pieces sit off the body. | high | EQ-J rows (three sources), EQ-D1 |
| The hand fit is rounded (1.40 or 1.39) | `validateEquip` rejects the exact reciprocal or accepts a wrong scale. | high | EQ-C rows, EQ-V3, EQ-V4, AN-4 |
| `socketTableOf` loads `sockets.ts` through a link, or before the guard | A file outside the pack folder runs as code. | high | EQ-L4, EQ-L5, EQ-L7, EQ-X2 |
| The default pack or a non-equip asset loads a table | A chibi build depends on a Riven file. | medium | EQ-L1, EQ-X3, EQ-X4 |
| The table holds a value that `workerData` cannot clone | The worker run fails or drops a field. | medium | EQ-N1 |
| The anchors table of `fit.md` disagrees with `sockets.ts` | One socket has two sources of truth. | high | AN-3 to AN-5 |
| The shield point has no measured reason | A shield clips the body or floats. | medium | EQ-A11, AN-8 |
| A fit proof piece passes because it is small, floats, or sits inside the body | The proof proves nothing. | high | FP-5, FP-6, FP-C1 to FP-C3 |
| `portParity` accepts a hidden difference or an unused allowance | The recipe checks nothing. | high | PP-G rows, M30 to M34 |
| `PORTING.md` and the transfer rules disagree | 15 later tracks port wrongly. | medium | PP-D rows |
| Green edits a Red file | The gate proves nothing. | high | The frozen check |
| Another session edits a shared `src/` file at the same time | A foreign hunk enters a Phase 3 commit. | medium | `git status --short src` before each Green edit, and the scope check of section 6.8 |

### 6.2 Interface between Red and Green

The plan names the files but not every name. This table fixes the rest. Each default is reversible. The Red role may rename an item and records the change in the plan.

| Id | Rule |
| --- | --- |
| I1 | The Red role writes tests, fixtures, the pin, and the two test helpers. The Green role writes the files of the table in section 6 and nothing under `tests/`. |
| I2 | Names. `SocketTable`, `CHIBI_SOCKET_TABLE`, and `socketTableOf(pack, load)` are in `src/equip.ts`. `socketTableOf` returns a promise of a table. `load(path)` gets the absolute path of `packs/<id>/sockets.ts` and resolves a module with a `default` export. `BuildOptions.sockets` and `EquipCheckOptions.sockets` carry the table. A last optional `table` argument goes to `validateEquip`, `wornMatrices`, `jointOf`, `resolveEquip`, and `wearAsset`. |
| I3 | Rows reach the worker pool only through `buildAsset` and the CLI, never through `openPool` directly. This keeps the argument order of `openPool` free. |
| I4 | `src/pack.ts` and `src/index.ts` stay unchanged. `ResolvedSourcePack` keeps its eleven fields (PACK-01 of `tests/pack.test.ts`). `socketTableOf` builds the path `<rootDir>/packs/<id>/sockets.ts` from the pack. It calls `checkPackId` first. |
| I5 | Exact texts (A7). No sockets.ts: `Source pack 'riven-lands' has no sockets.ts at packs/riven-lands/sockets.ts.` A link or a path with a link: `Source pack 'riven-lands' has a link that leaves its folder: packs/riven-lands/sockets.ts.` A bad id: `Invalid source pack id '<id>': use lower-case letters, digits, and hyphens only.` An unknown bone: `No joint position for bone '<bone>'.` A bad scale: `equip (slot 'chest'): fitScale 2 is not in the fit contract. Allowed: 1.25, 1.` The Allowed list of a hand socket reads `1, 1.3889`. |
| I6 | The table checks name the socket and the field: `socket '<name>'` for a missing or unknown socket, and `socket '<name>' bone '<bone>'` for a bone without a joint. The Red role pins the full sentence and records it. |
| I7 | `sockets.ts` default-exports one plain data object with no function, no class instance, and no side effect at import. It derives its joints from `RIVEN`. It may export named constants. |
| I8 | CLI rows run the real `./forge` in a temporary tree. The precedent is `getTree` of `tests/preset-colour.test.ts`. The tree holds copies of `src/`, `forge`, `package.json`, and `tsconfig.json`, a link to `node_modules`, a copy of `packs/riven-lands/pack.json`, and fixture sources. A fixture `sockets.ts` appends one line to a marker file when it loads. A row counts the marker lines. |
| I9 | Each `[real]` assertion carries a vitest message that starts with `missing source:`, `missing export:`, `no anchor table`, `no porting doc`, `table not applied:`, or `contract:`. The Red proof of section 6.8 reads these labels. |
| I10 | Each CLI or worker row sets `FORGE_SLOTS=0` and has a timeout of 180 s. A row that builds a Riven piece has a timeout of 300 s. A row never reads a missing file in `beforeAll`. |

### 6.3 The chibi pin (T1, pin first)

The Red role writes `tests/fixtures/equip-chibi-pin.json` from the unchanged `src/equip.ts`. A throwaway script under the scratchpad makes the file. The Red commit holds the pin and the tests. The Red role never edits `src/`.

The pin holds these parts. Each part has a labeled count.

- `synthetic`: at least 20 declarations (`pin_synthetic`). There is one for each of the 11 sockets. Other entries cover a pair (`hands`) and a copy (`shoulders`). Others cover a `frame: 'body'` piece, a `twoHanded` weapon, and a `displayOnly` piece. The last entries cover a `fullHair` piece, a `tuckHair` piece, and a piece with `offset`, `rotate`, and `origin`. Each entry stores the declaration and its `resolveEquip` text.
- `real`: the `equip` block of every file under `assets/` at the pin, with its `resolveEquip` text (`pin_real`, at least 165). The pin stores the declaration, so a later edit of an asset does not move the pin.
- `validate`: the result `ok` or the exact error text for each pair of socket and fit scale (`pin_validate`, 66). The 11 sockets and the six scales 0.65, 1, 1.25, 2, 1/0.45, and 1/0.72 give the pairs.
- `joints`: `jointOf` for the nine joints of `BASE_JOINTS`, for `knife.R`, `hand.R`, `shin.R`, `forearm.R`, and `upperarm.R`, and the text for an unknown bone.
- `constants`: literal copies of `BASE_JOINTS`, `SOCKETS`, and `HAND_FIT`.

Proofs. Each proof prints a labeled exit code.

| Proof | Command shape | Pass |
| --- | --- | --- |
| Order (A5) | `git merge-base --is-ancestor <pin_commit> <first_equip_commit>`, where `<first_equip_commit>` is the first commit after `phase_base_sha` that changes `src/equip.ts`. | `pin_ancestor_exit=0`, and the two commits differ (`pin_commits_differ_exit=0`) |
| Unchanged source | `git diff --name-only <phase_base_sha> <pin_commit> -- src/equip.ts src/asset.ts src/pipeline.ts src/equip-check.ts src/cli/forge.ts src/workers.ts src/mesh-worker.ts` | prints nothing |
| Archive | Export `phase_base_sha` with `git archive` to a new folder under `/tmp/opencode`. Link `node_modules` into it. Run the throwaway script there. It reads the declarations of the committed pin and prints the pin text. `cmp` the output with the committed file. | `pin_archive_cmp_exit=0` |
| Test file | `sha256sum tests/equip.test.ts` before the Red commit and at each Green head. `git diff --name-only <phase_base_sha>..HEAD -- tests/equip.test.ts` prints nothing. | `equip_test_sha_equal=1` |
| Count | The role counts the `equip` blocks of `assets/` in two ways: a `git grep` of `^\s+equip:` and the count of imported definitions with `.equip`. The two numbers must agree and equal `pin_real`. | `pin_real_count_agree=1` |

GLB byte proof. This proof shows that the chibi results stay byte-identical. It needs no change of the real `out/` folder.

1. Export `phase_base_sha` and the Green head with `git archive` to two folders under `/tmp/opencode`. Link `node_modules` into both.
2. In each folder, run `./forge build <name> --fast` for `iron-helmet`, `leather-armor`, `boots`, and `kite-shield`. Run `./forge build avatar-base --wear iron-helmet,kite-shield --fast` too. Use `FORGE_WORKERS=2`.
3. Run the same commands twice in the base folder. The two sets of `sha256sum` values must match (`glb_deterministic=1`). If they differ, the role lists the volatile pieces and does not claim byte identity for them.
4. The `sha256sum` of each GLB at the Green head equals the value at the base (`glb_sha_equal=1`, five files).

Text proof. In the same two folders, run `./forge check iron-helmet` and `./forge check avatar-base`. The output at the Green head equals the output at the base after the lines that hold a duration are removed from both. The role lists the removed lines in the plan. `check_text_equal=1`.

### 6.4 Socket points of the Riven table (gap 10)

The spec gives a rule for the joints and for the scales. It gives no rule for the socket points. This strategy takes the points from the rows of `fit.md`, so the table cannot drift. The test reads `fit.md` and computes each point. The values below are the values of the table today.

| Socket | Bone | `at` (m) | Source in `fit.md` |
| --- | --- | --- | --- |
| `hair`, `head` | `head` | (0, 1.44, 0) | the `head center` row |
| `chest` | `chest` | (0, 0.715, 0) | the closing row of the torso table (the hem) |
| `shoulders` | `upperarm.L` | (0.165, 1.26, 0) | the `shoulder` row |
| `back` | `cloak` | (0, 1.275, 0) | the first row of the torso table (the neck opening) |
| `hands` | `forearm.L` | (0.2, 0.76, 0.03) | the `wrist` row |
| `waist` | `hips` | (0, 1.0, 0) | the torso row with the smallest radius between the `bone chest` y and the `hip` y |
| `feet` | `shin.L` | (0.09, 0.08, 0) | the `ankle` row |
| `grip.L` | `knife.L` | (0.205, 0.7, 0.04) | the `grip` row |
| `grip.R` | `knife.R` | (-0.205, 0.7, 0.04) | the `grip` row, mirrored in x |
| `shield` | `hand.L` | (0.291, 0.779, 0.102) | the `wrist` row plus 1.6 times the chibi offset (0.057, 0.012, 0.045), within 0.005 m |

The joints are the nine keys of `BASE_JOINTS`. `hips`, `chest`, `head`, and `cloak` come from the `bone` rows. `upperarm.L`, `forearm.L`, `hand.L`, `knife.L`, and `shin.L` come from the `shoulder`, `elbow`, `wrist`, `grip`, and `knee` rows.

The turns, the `mirror` value, and the `hides` list of each socket equal the chibi socket. The part frames of `docs/equipment-parts.md` stay the same in both packs, so a ported piece keeps its axes. A change needs a measured reason in `fit.md`.

The shield measure. The reference shield is the chibi tower shield at the height ratio: 0.47 m worn in Chibi Quest, so 0.752 m worn (0.47 times 1.6) in Riven Lands. Its half height is 0.376 m. The ground clearance is the `at` y minus 0.376 (0.403 m today). The chin clearance is the chin y (1.28 m: head center y minus the head radius y) minus the `at` y plus 0.376 (0.125 m today). The limits come from the chibi record: 0.015 m and 0.03 m.

### 6.5 Task 1: socket table

Tags: `[pin]` rows pass at Red and at Green. `[real]` rows fail at Red and pass at Green. A table-driven row counts one row for each data row. Each `[real]` row that needs a new source or export fails with `missing source:` or `missing export:`.

Pin rows (the proofs of section 6.3 hold the byte claim; each row reads the pin file):

| Id | Tag | Case | Falsifier |
| --- | --- | --- | --- |
| EQ-P1 | pin | `resolveEquip` of each `synthetic` declaration gives the pinned text, byte for byte. | A changed socket point, turn, scale, mirror, or rounding passes. |
| EQ-P2 | pin | `resolveEquip` of each `real` declaration gives the pinned text. The row asserts `pin_real` first. | The loop runs on zero entries. |
| EQ-P3 | pin | `validateEquip` gives the pinned outcome for each of the 66 socket and scale pairs. | A changed allowed list or tolerance passes. |
| EQ-P4 | pin | `jointOf` gives the pinned values, and the unknown-bone text is exact. | A `.R` mirror error passes. |
| EQ-P5 | pin | `BASE_JOINTS`, `SOCKETS`, and `HAND_FIT` equal the literal copies. | A changed default constant passes. |
| EQ-P6 | real | EQ-P1 to EQ-P4 again, with `CHIBI_SOCKET_TABLE` as the last argument. The output is the same as without it. | The default and the explicit table differ. |
| EQ-P7 | real | `CHIBI_SOCKET_TABLE` deep-equals `{ joints: BASE_JOINTS, sockets: SOCKETS }`. `socketTableOf` returns it for the default pack with the same identity. | A copy with one changed value passes. |

Loader rows. Each row uses a `vi.fn` loader and counts its calls. The pack of a row comes from `resolveSourcePack('riven-lands', <temp root>, {})` on a temporary tree. A precedent is `writePack` in `tests/pack.test.ts`.

| Id | Tag | Case | Falsifier |
| --- | --- | --- | --- |
| EQ-L1 | real | The default pack returns the chibi table. The loader has 0 calls. The row asserts the count `0`. | The default pack loads a file. |
| EQ-L2 | real | A Riven pack with a `sockets.ts` file calls the loader once with the absolute path `<root>/packs/riven-lands/sockets.ts`. The result is the table of the module. | A wrong path, or two calls, passes. |
| EQ-L3 | real | A Riven pack without the file throws the exact text of I5. The loader has 0 calls. | A vague text, or a load, passes. |
| EQ-L4 | real | Security. `sockets.ts` is a link to an existing file outside the pack folder. The call throws the link text of I5. The loader has 0 calls. | The load runs before the guard. |
| EQ-L5 | real | `sockets.ts` is a link to a file inside the pack folder. The call throws the link text. A link that points nowhere throws the link text too. | Only an escaping link is refused. |
| EQ-L6 | real | `sockets.ts` is a folder. The call throws the no-file text. The loader has 0 calls. | A folder reaches the loader. |
| EQ-L7 | real | Security. The ids `../x`, `a/b`, `A`, and the empty string each throw the bad-id text. The loader has 0 calls. | A bad id reaches an import path. |
| EQ-L8 | real | A module with no `default`, a `null` default, and a default that is not an object each throw and name `sockets.ts`. | A bad module returns `undefined`. |
| EQ-L9 | real | The check of the table. For each of the 11 sockets, a table without it throws and names the socket. A table with the extra socket `halo`, or with the own key `__proto__`, throws and names it. A socket bone without a joint throws and names the socket and the bone. `knife.R` needs the joint `knife.L` and passes with it. | A table with a hole loads. |
| EQ-L10 | real | The check of the fields. `at` with 2 numbers, `at` with `NaN`, empty `scales`, a scale of 0 or below, a turn with the axis `w`, a `hides` value that is not a base layer, and a `mirror` value other than `pair` and `copy` each throw and name the socket and the field. | A field is not checked. |

Riven table rows (each row reads `packs/riven-lands/sockets.ts` and builds the Riven base in process with `collectBodies`):

| Id | Tag | Case | Falsifier |
| --- | --- | --- | --- |
| EQ-R0 | real | The table has 11 sockets, and the names equal the keys of `SOCKETS`. The row asserts the count `11` first. | A table with 10 sockets passes. |
| EQ-R1 | real | One row for each socket: the bone equals the chibi bone, and the bone exists in the Riven skeleton. | A bone the Riven base lacks passes. |
| EQ-J1 | real | One row for each of the 9 joints: the joint equals the `fit.md` row of section 6.4 and the built skeleton `at`, each within 1e-6 m. The key set equals the keys of `BASE_JOINTS` (count 9). | A stale table passes. |
| EQ-A1 | real | One row for each socket: `at` equals the point of section 6.4 within 1e-6 m. The `shield` row uses the rule within 0.005 m. | A guessed point passes. |
| EQ-A11 | real | The shield clearances of section 6.4 are at least 0.015 m (ground) and 0.03 m (chin). | A shield point that clips the ground or the chin passes. |
| EQ-S1 | real | One row for each socket: `turns`, `mirror`, and `hides` deep-equal the chibi socket. | A changed turn passes. |
| EQ-C1 | real | One row for each socket: `scales` equal the list of FR-4 in the same order. Hair and head: 1. Chest, shoulders, back, hands, waist, feet: 1.25, 1. Grips and shield: 1, 1/0.72. The reciprocal matches within 1e-12. | A rounded 1.39 or 1.40 passes. |
| EQ-D1 | fixture | Derivation. With `vi.doMock` the `RIVEN` shoulder moves by 0.05 m and `RIVEN.headY` by 0.05 m. A fresh import of `sockets.ts` moves `upperarm.L`, `shoulders.at`, and `head.at` by the same amount. | Literal numbers in `sockets.ts` pass. |
| EQ-N1 | real | `structuredClone(table)` deep-equals the table. A JSON round trip keeps every number. | A function or a class instance in the table passes. |
| EQ-H1 | real | A head piece (origin 0, scale 1) resolves with the attach position (0, 0.14, 0.01) within 1e-6 m. This is the head center minus `bone head`. The chibi result (0, 0.195, 0.01) differs by at least 0.05 m. | The chibi socket passes. |
| EQ-H2 | real | One row for each socket: the asset origin of `resolveEquip(<declaration>, table)` lands on `at` in the character frame within 1e-6 m. A mirrored socket lands on (-x, y, z) on the `.R` bone. | A wrong joint or mirror passes. |

Scale rows (`validateEquip`):

| Id | Tag | Case | Falsifier |
| --- | --- | --- | --- |
| EQ-V1 | real | A chest piece with the scale 1.25 passes with the Riven table and throws with the chibi table. The scale 2 throws with the Riven table (the text of I5) and passes with the chibi table. | The table argument is ignored. |
| EQ-V2 | real | Hair and head: the scale 1 passes. The scale 1.25 throws with `Allowed: 1.`. | A 1x class changes its scale. |
| EQ-V3 | real | `mainhand`, `offhand`, and the shield: 1/0.72 passes and 1.40 throws with `Allowed: 1, 1.3889.`. 1/0.45 throws with the Riven table and passes with the chibi table. | The Riven grip accepts the chibi hand fit. |
| EQ-V4 | real | Edge of the 0.5 percent rule. 1/0.72 times 1.004 and 1.25 times 1.004 pass. The same numbers times 1.006 throw. | The tolerance is wider or smaller. |
| EQ-V5 | fixture | The `hides` rule comes from the table. A fixture table with `chest.hides` empty rejects `hides: ['undershirt']` with the `cannot hide` text. | The `hides` rule reads the chibi table. |
| EQ-V6 | real | Each Riven scale of each socket passes `validateEquip` with the Riven table (the declaration of each slot, `hold: 'shield'` for the shield). The row asserts the pair count first (14). | A listed scale fails the engine. |

Build rows. The fixture assets are under `tests/fixtures/equip-pack/`. They are a rigged base with the bones `hips`, `chest`, and `head`, a head piece, and a chest piece. A fixture table moves the head point 2 m up.

| Id | Tag | Case | Falsifier |
| --- | --- | --- | --- |
| EQ-W1 | real | `wearAsset(base, [helm], table)` places the worn helm at the fixture head point. The bounds differ from the call without the table by at least 1.5 m. | `wornMatrices` reads the chibi sockets. |
| EQ-W2 | real | `checkEquip(helm, base, { sockets: table })` reports bounds at the fixture head point. Without the option it reports the chibi point. | `checkEquip` ignores the table. |
| EQ-W3 | real | `buildAsset(helm, { textureSize: 0, sockets: table })` writes `stats.equip.attach[0].position` at the fixture point. A chest piece with the scale 1.25 builds with the Riven table and throws with the chibi table. | The build validates with the table and resolves with the chibi table. |
| EQ-W4 | real | `buildAsset(base, { source, wear, sockets })` with `FORGE_WORKERS=2` and with `FORGE_WORKERS=1` places the helm at the fixture point. The two runs agree within 1e-6 m. If a worker cannot start under vitest, the plan records the reason, and EQ-X6 to EQ-X8 are the worker proof. | A worker without the table passes. |

CLI rows (the temporary tree of I8; each runs `./forge` as a child process):

| Id | Tag | Case | Falsifier |
| --- | --- | --- | --- |
| EQ-X1 | real | `check <piece> --pack riven-lands` without `sockets.ts` exits 1 and prints the no-file text of I5. | The CLI builds under the chibi table. |
| EQ-X2 | real | Security. `sockets.ts` is a link to a file outside the pack folder. `check <piece>` exits 1 and prints the link text. The marker file does not exist. | The CLI imports before the guard. |
| EQ-X3 | real | `build <non-equip asset> --pack riven-lands --fast` exits 0 with a `sockets.ts` that throws at import. The marker does not exist. | A non-equip asset loads the table. |
| EQ-X4 | real | The default pack: `build <fixture> --fast` exits 0 with a throwing `packs/chibi-quest/sockets.ts`. The GLB equals the GLB of a tree without that file. The marker does not exist. | The default pack loads `sockets.ts`. |
| EQ-X5 | real | `build <helm> --pack riven-lands --fast` writes `stats.json` with the fixture attach position. The marker has 1 line. | An equip piece ignores the table, or loads it twice. |
| EQ-X6 | real | With `FORGE_WORKERS=1`, `build <base> --wear <helm> --pack riven-lands --fast` places the helm at the fixture point within 0.005 m. The marker has 1 line. | The local pool drops the table. |
| EQ-X7 | real | The same command with `FORGE_WORKERS=2` gives the same bounds. The marker has 1 line, so the worker thread does not import `sockets.ts`. | The worker drops the table, or imports the file itself. |
| EQ-X8 | real | The bounds of EQ-X6 and EQ-X7 agree within 1e-6 m. | The two paths differ. |

The wording "a `--wear` build of a non-equip asset does not load a table" is not clear (gap 15). This strategy reads it as a build of a non-equip asset without `--wear` (EQ-X3). A build with `--wear` loads the table once (EQ-X6, EQ-X7).

### 6.6 Task 2: anchors table of `fit.md`

The plan gives the column names but no heading and no grammar. These rules are the contract of the test helper `tests/helpers/riven-fit-anchors.ts` (gaps 16 and 17).

| Id | Rule |
| --- | --- |
| A1 | The heading line is exactly `## Display scale and anchors`. The table is the first pipe table after it and before the next heading. The helper ignores fenced blocks. CRLF and LF give the same result. |
| A2 | The header cells are `Socket`, `Classes`, `Display scale`, `Fit shape`, `Anchor bone`, `Worn scales`, and `Measured reason`, in this order. |
| A3 | One data row for each key of `SOCKETS`, with 7 cells. The `Socket` cell loses its spaces and one pair of backticks. A missing, an unknown, or a duplicate socket fails and names the socket. |
| A4 | A list cell holds items separated by `, `. An item is a plain number (the grammar C5 of section 4.2) or the token `1/0.72`. Any other text fails and names the socket, the column, and the cell. |
| A5 | `Worn scales` equals the `scales` of `sockets.ts` in the same order within 1e-9. A hand row writes the token `1/0.72` and never a decimal. |
| A6 | `Display scale` is the class factor. It comes from the chibi scales in order: 2 gives 1.25, 1 gives 1, and 1/0.45 gives 1 (real-world size). A repeated value drops. The result is `1` for hair, head, and the three hand sockets, and `1.25, 1` for the six armor sockets. |
| A7 | `Classes`, `Fit shape`, and `Measured reason` are not empty and not `-`. |
| A8 | The `Measured reason` of `shield` holds `ground clearance <n> m` and `chin clearance <n> m`. Each number equals the value of section 6.4 within 0.005 m and meets its limit. |
| A9 | The plan words "display scale 0.65" and "display scale 1.40" mean worn scales. The fixture cases edit the `Worn scales` cell. |

Red state: the real file has no such table, so each `[real]` row fails with `no anchor table`. The `[fixture]` and `[guard]` rows pass at Red.

| Id | Tag | Case | Falsifier |
| --- | --- | --- | --- |
| AN-1 | real | The real `fit.md` has the heading, the header, and 11 data rows. | The stub text passes. |
| AN-2 | real | The row names equal the keys of `SOCKETS`. The row asserts the count `11` first. | A table with 10 rows passes. |
| AN-3 | real | One row for each socket: `Anchor bone` equals the bone of `sockets.ts`. | A wrong bone passes. |
| AN-4 | real | One row for each socket: `Worn scales` equals the scales of `sockets.ts` (rule A5), and a hand row holds the token. | A rounded 1.39 or 1.40 passes. |
| AN-5 | real | One row for each socket: `Display scale` equals the list of rule A6. | A chibi 2 in the Riven table passes. |
| AN-6 | real | One row for each socket: `Classes`, `Fit shape`, and `Measured reason` are not empty. The failure names the cell. | An empty cell passes. |
| AN-7 | real | `validateEquip` with the Riven table passes each listed worn scale of each socket. | A listed scale fails the engine. |
| AN-8 | real | The shield reason holds the two labeled numbers (rule A8). | A reason with no measure passes. |
| AN-9 | real | No `Worn scales` list holds 2 or 1/0.45 (2.2222). | A chibi scale survives in the Riven list. |
| AN-G1 | guard | The nine joints of `sockets.ts` equal the base rows of `fit.md` within 1e-6 m. The built skeleton joints equal them too. | `sockets.ts` and `fit.md` drift apart. |
| AN-G2 | guard | The head radii of `RIVEN`, the hip joint, the ankle joint, and the torso profile equal the rows of `fit.md` within 1e-6 m. The built base follows the same rows (the crown by `sdf.raycast` within 1e-4). | A stale table passes. |
| AN-G3 | guard | A fixture that changes one head radius in `fit.md` text, inside the range of the Measures, fails the direct comparison and names the radius. `rangeErrors` still passes on it. | Only the range check guards the radius. |
| AN-F1 | fixture | Positive control: a complete valid fixture table passes every rule. | The helper rejects a valid table. |
| AN-F2 | fixture | Rows in a shuffled order parse to the same values. Each row has distinct numbers. | A first-match lookup passes. |
| AN-F3 | fixture | A CRLF copy equals the LF parse. | A pattern with `$` fails on `\r`. |
| AN-F4 | fixture | Prose between the heading and the table, a fenced decoy table, and a table before the heading do not change the result. | The helper reads the first table of the file (M20). |
| AN-F5 | fixture | A missing row, an unknown row `halo`, and a duplicate row each fail and name the socket. | A silent last-row-wins. |
| AN-F6 | fixture | A header with a missing column, a swapped column, or a 6-cell data row fails and names the table. | The header is not checked. |
| AN-F7 | fixture | The cells `1.40`, `1.39`, `1,25`, `1.25x`, an empty cell, and `-` in `Worn scales` each fail and name the socket and the column. | A decimal replaces the token. |
| AN-F8 | fixture | A head row with the worn scale 0.65 and a grip row with 1.40 each fail at `validateEquip` and list the allowed values. | A bad scale reaches the contract. |
| AN-F9 | fixture | `Worn scales` of `chest` in the order `1, 1.25` fails. | The helper compares sets (M21). |
| AN-F10 | fixture | A shield reason with a wrong number, a missing label, or a clearance below its limit fails. | The reason is not checked (M24). |
| AN-F11 | fixture | A fixture `sockets.ts` table with a different bone fails AN-3 and names the socket. | The bone is not compared. |

### 6.7 Task 3: fit proof, and Task 4: recipe

Task 3 rows (`tests/riven-fit-proof.test.ts`). Each `[real]` row fails at Red with `missing source: packs/riven-lands/assets/<piece>.ts`. A heavy row has a timeout of 300 s.

| Id | Tag | Case | Falsifier |
| --- | --- | --- | --- |
| FP-1 | real | One row for each of the two sources: the file exists, and the default export has an `equip` block. | A missing piece passes. |
| FP-2 | real | One row for each piece: the slot and the `hides` equal the chibi piece (`chest` with `undershirt`, `head` with `hair`). | A changed slot or `hides` passes (M27). |
| FP-3 | real | The `fitScale` of `leather-armor` is 1.25. The `fitScale` of `iron-helmet` is 1. Each is in the Riven list. | A scale of 1 on the chest piece passes (M25). |
| FP-4 | real | `checkEquip(piece, rivenBase, { sockets: rivenTable })` returns `ok` for each piece. | A failing fit passes. |
| FP-5 | real | For each piece, the row reads the three limits of `src/equip-check.ts` and asserts them: show-through points at most 2 percent of the points (and the `fails` flag is false for each contact), the gap at most 0.02 m, and the floor at least -0.01 m. | The row asserts only `ok`. |
| FP-6 | real | Coverage. The chest piece bounds reach down to the hem y plus 0.08 m and up to the shoulder y minus 0.08 m. The helmet bounds reach the crown y within 0.005 m and start at or below the head center y. | A tiny or floating piece passes (M26). |
| FP-7 | real | The worn helmet removes the base `hair` body and keeps `skin`, `undershirt`, `pants`, and `shoes`. The worn chest piece removes `undershirt`. | The `hides` list does not act. |
| FP-8 | real | Each attach bone and each rigid bone of a worn piece body exists in the Riven skeleton. | A bone the Riven base lacks passes (M28). |
| FP-9 | real | `buildAsset(piece, { textureSize: 0, sockets: rivenTable })` writes `stats.equip.attach` on the Riven socket bones at the Riven socket point. | The proof pieces use the chibi table (M29). |
| FP-10 | real | Workers (gap 8). `./forge build avatar-base --wear iron-helmet --pack riven-lands --fast` with `FORGE_WORKERS=1` and with `FORGE_WORKERS=2` writes a GLB. The worn helmet bounds (`iron-helmet:helm` and `iron-helmet:helm-gold`) match an in-process oracle within 0.005 m on each axis. The two runs agree within 1e-6 m. The oracle differs from the chibi placement by at least 0.5 m in y. The row clears `out/riven-lands/avatar-base+iron-helmet/` first. | A worker that builds without the table passes (M1). |
| FP-G1 | guard | A chibi-sized fixture piece fails `validateEquip` with `fitScale: 2` on the Riven chest and lists `Allowed: 1.25, 1.`. | The Riven table accepts the chibi scale. |
| FP-C1 | guard | Control 1. A fixture helmet that is a ball of radius 0.30 m at the head center fails `checkEquip` on the Riven base with the gap above 0.02 m. | The check cannot fail on the Riven base. |
| FP-C2 | guard | Control 2. A fixture helmet that is a ball of radius 0.05 m inside the head fails the show-through limit. | The same. |
| FP-C3 | guard | Control 3. A fixture chest piece that hangs 0.1 m below the floor fails the floor limit. | The same. |
| FP-R1 | real | The real `fit.md` anchors table (T2) lists the slot of each proof piece in its `Classes` cell. | The proof is not tied to the contract. |

The wording of the plan says the fit proof builds "around the Riven body". FP-5 and FP-6 are the checks. A reviewer reads the pieces against `docs/equipment-fit.md`.

Task 4 rows (`tests/riven-port-parity.test.ts`). The Red role writes `tests/helpers/port-parity.ts` (gap 14). The call is `portParity(chibi, riven, allowed?)`. The result holds `differences` (one line for each difference) and `compared` (counts of bodies, bones, clips, slots, options, and presets). The Red role may rename the fields and records it.

The `[fixture]` rows prove the helper on small fixture assets. The `[guard]` row compares the two real bases. The `[real]` rows read `packs/riven-lands/PORTING.md`. Each `[real]` row fails at Red with `no porting doc`.

| Id | Tag | Case | Falsifier |
| --- | --- | --- | --- |
| PP-R1 | guard | The chibi and the Riven `avatar-base` give no difference. The row asserts `compared`: at least 20 bones, 8 clips, 4 slots, and 4 presets. | A comparison of nothing passes. |
| PP-G0 | fixture | Positive control: two equal fixture rigs give no difference. | The helper reports a false difference. |
| PP-G1 | fixture | A missing body fails and names it. An extra body fails unless it is listed. | A body check is missing. |
| PP-G2 | fixture | A changed rigid bone of a body fails and names the body (for example `feathers`, `plume` to `head`). A `rigid` allowance for that body passes and for no other body (M30). | The rigid bone is not compared. |
| PP-G3 | fixture | An extra bone fails and names the bone. An omitted bone fails and names the bone. Each passes only when listed. A changed parent fails and names the bone (M32). | An unlisted bone passes. |
| PP-G4 | fixture | The five knight exceptions of spec FR-8 each pass alone on a fixture pair: omit `plume`; add `knife.L` and `knife.R`; add `rest`, `cheer`, and `cast`; bind `feathers` to `head`; rename `clothing` to `cloth`. Each fails when the list is empty. | A list accepts more than it names. |
| PP-G5 | fixture | A missing clip, an extra unlisted clip, and a changed loop flag each fail and name the clip (M31). | A loop flag is not compared. |
| PP-G6 | fixture | A renamed slot, a missing slot, a renamed option, a missing option, an extra option, and a changed first (default) option each fail and name the slot or the option. A slot map passes the rename. A changed option order fails (M34). | The order or a name is not compared. |
| PP-G7 | fixture | A missing preset, an extra preset, and a changed pick each fail and name the preset and the slot. | A preset check is missing. |
| PP-G8 | fixture | A different `equip` slot fails. An `equip` block on one side only fails. | The `equip` slot is not compared. |
| PP-G9 | fixture | One asset with a skeleton and one without fails. Two assets without a skeleton give no difference and no crash. | A static prop crashes the helper. |
| PP-G10 | fixture | The result does not depend on the order of the keys. Each line is one line of text with the name of the item. | An unstable result. |
| PP-G11 | fixture | An allowance that matches no difference fails and names the allowance (for example `plumee`). A repeated allowance fails (M33). | An unused allowance widens the list silently. |
| PP-D1 | real | `PORTING.md` exists and has the headings `## Route A`, `## Route B`, and `## Route C` in this order, and the heading `## Transfer table`. | A missing route passes (M35). |
| PP-D2 | real | Each route section names `portParity`. Route A names `rivenHumanoid` and `extra`. Route C names `headSwell`, `stretch`, `legStretch`, `headSwellPoint`, `stretchPoint`, and `assets/parts/head-swell.ts`. | A route without its key symbols passes. |
| PP-D3 | real | The transfer table holds 7 rows with the result `unchanged` and 7 rows with the result `new build`. The row names are exact. The `unchanged` rows are `bone names`, `clip names`, `loop flags`, `sockets`, `option names`, `preset names`, and `equip slot`. The `new build` rows are `sizes`, `joints`, `fit scale`, `palette`, `surface`, `extra bone for a kind user`, and `slot name that the kind demands`. The row asserts `transfer_unchanged=7` and `transfer_new=7`. | A flipped row passes (M36). |
| PP-D4 | real | The file names `scripts/part-check.mjs` and `scripts/mesh-same.mjs` as refactor checks and not as port checks. | The two tools are misdescribed. |
| PP-D5 | real | Each path-like token in backticks exists. The row asserts at least 3 tokens first (A4). | A planned file in backticks passes (A11). |
| PP-D6 | real | The file names `tests/helpers/port-parity.ts` and the command `./forge check <name> --pack riven-lands`. | The check that closes the recipe is missing. |

Phase 4 adds what it finds to `PORTING.md`. The transfer rows of PP-D3 stay exact, so a later edit cannot drop a row without a Red change.

### 6.8 Red proof, Green proof, and gate commands

Run each command through the heavy-run wrapper of section 2. The timeouts below hold for the inner command. `<json>` and `<log>` are paths under `measure/runs/riven_base_character_20261009/`.

```text
RED_T1: $HEAVY 'timeout -k 30 1800 $VITEST tests/equip-pack.test.ts --reporter=default --reporter=json --outputFile.json=<json> > <log> 2>&1; echo vitest_exit=$?'
RED_T2: $HEAVY 'timeout -k 30 600 $VITEST tests/riven-fit-anchors.test.ts --reporter=default --reporter=json --outputFile.json=<json> > <log> 2>&1; echo vitest_exit=$?'
RED_T3: $HEAVY 'timeout -k 30 1500 $VITEST tests/riven-fit-proof.test.ts --reporter=default --reporter=json --outputFile.json=<json> > <log> 2>&1; echo vitest_exit=$?'
RED_T4: $HEAVY 'timeout -k 30 600 $VITEST tests/riven-port-parity.test.ts --reporter=default --reporter=json --outputFile.json=<json> > <log> 2>&1; echo vitest_exit=$?'
GREEN_Tn: the same string as RED_Tn
REGRESS: $HEAVY 'timeout -k 30 3000 $VITEST tests/equip.test.ts tests/pack.test.ts tests/pack-adversarial.test.ts tests/sprout-base.test.ts tests/part.test.ts tests/apk3d/avatar-compose.test.ts tests/apk3d/avatar-body.test.ts tests/maps/portrait-mask.test.ts tests/riven- > <log> 2>&1; echo regress_exit=$?'
```

`tests/riven-` is a path filter. It selects every `tests/riven-*` file, including the new ones. `tests/equip.test.ts` is not in the Red command, so the Red proof stays clean. It runs in `REGRESS`, and `equip_test_exit=0` holds at Red and at every Green.

Red proof. Run the Red command with the JSON reporter. Then run this parse. It is a Measure checker in python3. The strategy role tested it on a fixture JSON with 9 rows. It printed `rows_real_unlabeled=2`, `rows_real_crash=1`, `rows_other_failed=1`, `rows_not_run=1`, `rows_untagged=1`, and `rows_multi_tag=1`, as the fixture required.

```text
python3 -I - <json> <<'PY'
import json, re, sys
r = json.load(open(sys.argv[1]))
rows = [a for f in r["testResults"] for a in f["assertionResults"]]
TAGS = ("real", "guard", "fixture", "pin")
def has(t, x): return f"[{x}]" in t["title"]
by = {x: [t for t in rows if has(t, x)] for x in TAGS}
failed = lambda a: [t for t in a if t["status"] == "failed"]
msg = lambda t: "\n".join(t["failureMessages"])
LABEL = re.compile(r"missing (source|export|doc): |no anchor table|no porting doc|contract: |table not applied: ")
CRASH = re.compile(r"TypeError|ReferenceError|SyntaxError|Cannot find (module|package)|is not a function|is not iterable")
real = by["real"]
other = sum(len(failed(by[x])) for x in TAGS if x != "real")
tagged = lambda t: sum(has(t, x) for x in TAGS)
out = [f"rows_total={len(rows)}"] + [f"rows_{x}={len(by[x])}" for x in TAGS]
out += [f"rows_real_failed={len(failed(real))}",
        f"rows_real_unlabeled={len([t for t in failed(real) if not LABEL.search(msg(t))])}",
        f"rows_real_crash={len([t for t in failed(real) if CRASH.search(msg(t))])}",
        f"rows_other_failed={other}",
        f"rows_not_run={len([t for t in rows if t['status'] not in ('passed', 'failed')])}",
        f"rows_untagged={len([t for t in rows if tagged(t) == 0])}",
        f"rows_multi_tag={len([t for t in rows if tagged(t) > 1])}"]
print(" ".join(out))
PY
```

| Point | T1 | T2 | T3 | T4 |
| --- | --- | --- | --- | --- |
| Red exit | `vitest_exit=1` | `vitest_exit=1` | `vitest_exit=1` | `vitest_exit=1` |
| `rows_real` | at least 100 | at least 30 | at least 24 | at least 14 |
| `rows_real_failed` | equals `rows_real` | equals `rows_real` | equals `rows_real` | equals `rows_real` |
| Rows that pass at Red | `rows_pin` at least 5 | `rows_fixture` at least 20; `rows_guard` at least 3 | `rows_guard` at least 4 | `rows_fixture` at least 40; `rows_guard` at least 1 |
| `rows_real_unlabeled`, `rows_real_crash` | 0 and 0 | 0 and 0 | 0 and 0 | 0 and 0 |
| `rows_other_failed`, `rows_not_run`, `rows_untagged`, `rows_multi_tag` | 0 each | 0 each | 0 each | 0 each |
| Green exit | `vitest_exit=0` | `vitest_exit=0` | `vitest_exit=0` | `vitest_exit=0` |
| Flip line | `rows_real_flipped` equals `rows_real` | same | same | same |

The row counts are minimums. The Red role may split or merge rows and records the counts. The EQ-D1, EQ-V5, and AN-G rows carry the tag in the table above; the Red role keeps the tag of each row in its title.

Green gate for each task (all must hold):

1. `GREEN_Tn` exits 0 with the Green column above.
2. T1 only: `REGRESS` exits 0 (`regress_exit=0`), the proofs of section 6.3 pass, and the pin text and the GLB text proofs print their labeled values.
3. `git diff --name-only <red_sha>..HEAD` lists only the Green paths of the task, `plan.md`, files under `measure/runs/riven_base_character_20261009/`, and `measure/generated/status.md`. `frozen_changed=0` for the Red files and the pin. For T1 the Green paths are `packs/riven-lands/sockets.ts` and the seven `src/` files. `src/pack.ts` and `src/index.ts` are not Green paths.
4. The typecheck record of section 3. The owned paths of Phase 3 are `src/`, `packs/`, `tests/equip-pack.test.ts`, `tests/riven-`, `tests/helpers/`, and `tests/fixtures/equip-`. The base values are `tsc_exit=2` and `tsc_errors=53` at the Phase 2 close. The role measures them again before the first edit and records any other value as the new base.
5. T3 only: `./forge check leather-armor --pack riven-lands` and `./forge check iron-helmet --pack riven-lands` each exit 0, and the last line of each log starts with `fit     ok:` (five spaces). `./measure/generate.sh` runs, because two sources under `packs/riven-lands/assets/` change `measure/generated/asset-inventory.json` (A10).
6. T4 only: the A11 scan of section 4.4 on `packs/riven-lands/PORTING.md` prints nothing. The Green role writes the prose in ASD-STE100.
7. T2 only: the A11 scan on `packs/riven-lands/fit.md` prints nothing. Every backticked path of the anchors table exists.
8. `grep -nE '\.(only|skip|todo)\b'` prints nothing on each new test file. `grep -nE 'measure/(tracks|archive)/'` prints nothing on each new test file and helper (A9).

Before the first `src/` edit of T1, the Green role runs `git status --short src packs`. A file that the role did not change stays as it is. If one of the seven files is already modified by another session, the role stops and reports.

### 6.9 Mutation probes

The adversarial role (or the Red role) applies each mutation to a copy of the source under the scratchpad. It never edits the real tree. Each mutation must make at least the named row fail.

| Mutation | Killed by |
| --- | --- |
| M1 The worker drops the table. | EQ-W4, EQ-X6, EQ-X7, FP-10 |
| M2 The worker imports `sockets.ts` itself. | EQ-X7 (marker count) |
| M3 `validateEquip` ignores the table. | EQ-V1 to EQ-V4, EQ-W3 |
| M4 `wornMatrices` reads the chibi sockets. | EQ-H1, EQ-H2, EQ-W1 |
| M5 `jointOf` reads the chibi joints for `.R`. | EQ-H2 on `knife.R`, EQ-J1 |
| M6 The default pack loads `sockets.ts`. | EQ-L1, EQ-X4 |
| M7 `socketTableOf` loads before the guard. | EQ-L4, EQ-X2 |
| M8 `socketTableOf` skips the check of the table. | EQ-L9, EQ-L10 |
| M9 `checkEquip` ignores `sockets`. | EQ-W2 |
| M10 `buildAsset` validates with the table and resolves with the chibi table. | EQ-W3 |
| M11 A `BASE_JOINTS` value changes by 0.001. | EQ-P1, EQ-P4, EQ-P5 |
| M12 `HAND_FIT` changes. | EQ-P3, EQ-P5 |
| M13 `CHIBI_SOCKET_TABLE` is a copy with one changed `hides`. | EQ-P6, EQ-P7 |
| M14 `sockets.ts` holds literal joints and no `RIVEN`. | EQ-D1 |
| M15 `sockets.ts` rounds the hand fit to 1.39. | EQ-C1, EQ-V3 |
| M16 `sockets.ts` holds a function value. | EQ-N1 |
| M17 The `waist` point is the belt center (0.965). | EQ-A1 |
| M18 The table loads twice in one run. | EQ-X5 to EQ-X7 (marker count) |
| M19 `socketTableOf` accepts an id with `..`. | EQ-L7 |
| M20 The anchors helper reads the first table of the file. | AN-F4 |
| M21 `Worn scales` compares as a set. | AN-F9 |
| M22 The ratio token reads as 1.39. | AN-4, AN-F7 |
| M23 A per-socket loop runs on zero rows. | AN-2 |
| M24 The shield reason numbers are not checked. | AN-F10 |
| M25 The chest piece uses `fitScale: 1`. | FP-3 |
| M26 The helmet shrinks by 30 percent. | FP-5, FP-6 |
| M27 The piece loses its `hides`. | FP-2, FP-7 |
| M28 The piece binds a bone `plume`. | FP-8 |
| M29 The proof pieces build with the chibi table. | FP-9, FP-10 |
| M30 `portParity` ignores the rigid bone. | PP-G2 |
| M31 `portParity` ignores loop flags. | PP-G5 |
| M32 `portParity` accepts an unlisted extra bone. | PP-G3 |
| M33 An unused allowance passes. | PP-G11 |
| M34 Option order is ignored. | PP-G6 |
| M35 `PORTING.md` lacks Route C. | PP-D1 |
| M36 A transfer row flips (`bone names` as `new build`). | PP-D3 |

One equivalent mutant is known. `formatEquipCheck` prints a bone name from the chibi `SOCKETS`. The Riven table holds the same bone names (EQ-R1), so the text is the same and no row can kill the mutation. The adversarial role records it as equivalent.

### 6.10 Anti-pattern coverage, Phase 3

| Id | Defense | Falsifier |
| --- | --- | --- |
| A2 | Not applicable. The phase publishes nothing and has no consent state. | None. |
| A3 | Gates read labeled integers: `pin_real`, `pin_validate`, `rows_real_failed`, `regress_exit`, `transfer_unchanged`, `tsc_errors`. | A gate or a row accepts a bare digit. |
| A4 | EQ-R0, AN-2, PP-D5, and EQ-P2 assert a count before a loop. EQ-L1 asserts the loader count `0`. PP-R1 asserts `compared`. FP-C1 to FP-C3 are negative controls on the Riven base. EQ-D1 and EQ-H1 are non-vacuous controls. | A loop passes on zero rows, or a check cannot fail. |
| A5 | The pin proofs of section 6.3 (order, unchanged source, archive, count). The GLB byte proof. Each plan claim quotes its command, exit code, and label. The B0 wording of section 3 holds. | A pin made after the change, or a claim "all pass" over an exit 1. |
| A6 | The registry keeps the track `[~]` until Phase 5. No file claims the fit contract is done before gate G5. | A "done" claim before the Phase 4 gates. |
| A7 | Exact texts (I5). Distinct numbers in the fixture tables. Row names are exact, never a substring. The parse labels are anchored. | A filter drops a real row. |
| A9 | `grep -nE 'measure/(tracks\|archive)/'` prints nothing on the new tests and helpers. | A test names a track path. |
| A10 | `./measure/generate.sh` runs after T3, because two sources join `assets/` of the pack. `node measure/tools/generate.mjs --check` exits 0. | The check exits non-zero. |
| A11 | The scan of section 4.4 runs on `fit.md` and `PORTING.md`. PP-D5 does the same inside the suite. The closeout lists `docs/pack-layout.md` and `docs/equipment-parts.md` (gap 19). | A `DRIFT candidate` line. |

### 6.11 Risk and reviews, Phase 3

- Risk `high`. A default-table regression changes every chibi equipment build. The pin and the GLB byte proof are the guards. The change touches seven shared `src/` files.
- Security review: yes. A `--pack` id leads to an import of `packs/<id>/sockets.ts`. The load runs after `checkPackId` and `assertContainedPath`. The rows EQ-L4, EQ-L5, EQ-L7, and EQ-X2 cover a link that leaves the pack folder and a bad id. Forge is a local tool of one user, and a pack file runs as code like an asset file (`docs/pack-layout.md`, Threat model).
- UX/API review: yes. The `SocketTable` API, the CLI texts of I5, and `PORTING.md`. 15 later tracks read the last one.
- Adversarial testing: yes. Mutations M1 to M36 of section 6.9.
- Browser review: no (TD-43). The phase has no browser surface. A worn render of the two proof pieces is advisory evidence for the reviewers: `./forge render avatar-base --wear iron-helmet,leather-armor --pack riven-lands --fast`. No vision gate belongs to Phase 3.
- Phase acceptance: yes.

### 6.12 Closeout, the PROJECT_TESTS override, and the red window

Closeout list of Phase 3. It adds items to the list of section 3.

1. The Green gate of each of the four tasks passes with labeled counts.
2. The typecheck record shows `tsc_owned_errors=0` and `tsc_new_lines=0` against the base of Phase 3.
3. The full suite fails a subset of B0 and no owned file. B0 is the first full run at `phase_base_sha`, with the JSON reporter and `env -u DISPLAY`. The B0 reuse rule of section 3 applies only when its `git diff` prints no path. `src/` and `tests/` changed since the Phase 2 close, so the role expects a new B0.
4. `frozen_changed=0` for each Red file and for the pin.
5. `./measure/generate.sh`, `node measure/tools/generate.mjs --check`, and `./measure/doctor.sh --structural-only` exit 0.
6. The plan quotes each command, its exit code, and its labeled counts (A5). It records the records of the phase: the pin counts, the GLB proof, the row counts of each Red proof, and the two `./forge check` last lines.
7. The A11 scans of `fit.md` and `PORTING.md` print nothing.

PROJECT_TESTS override. The full suite fails today for two reasons that other tracks own. The first is the pin row of `tests/preset-colour.test.ts` (card `tests_preset_colour_pin_20261216`). The second is the write errors of `tests/storytime-u2-delivery.test.ts` (named by the orchestrator in the brief of run 13252; the first full run records the exact failed names). Until both close, a role gate that needs `PROJECT_TESTS` to exit 0 uses this override:

```text
PROJECT_TESTS='node node_modules/vitest/vitest.mjs run --maxWorkers=1 --exclude tests/preset-colour.test.ts --exclude tests/storytime-u2-delivery.test.ts'
```

The orchestrator confirms the `--exclude` form at its first use. The precedent is the override of the Phase 1 acceptance (`phase-acceptance-ab54e7a.log`). Four rules keep the override honest (A5):

- The override is for the role gates only. The closeout still runs the full suite and compares the failed names with B0.
- The role that uses the override runs `$VITEST tests/preset-colour.test.ts` on its own. The expected result is `Tests  1 failed | 14 passed (15)`, and the one failure is the pin row `keeps every pinned asset, preset, and slot, and reports each change by name`.
- The role runs the Phase 3 files itself (`REGRESS` and the four Red files). It does not rely on the overridden aggregate.
- A claim of a full suite pass is not allowed. The wording is "no new failure; <n> baseline failures remain" with the names (section 3).

Intentionally red. From the Red commit of a task to its Green commit, the `[real]` rows of that task fail on purpose. The aggregate suite is red in that window. The window holds no push. `tests/equip.test.ts` and the `[pin]` rows stay green in every window.

## 7. Phase 4: Style proofs and review (full cases)

The Phase 4 refresh has the role base `bf4f66bd260bc417d584ec05df44a1d2e8e78e73`. Phase 4 adds two Riven sources on two routes, a vision gate, and a composer proof. It changes no file under `src/`.

| Task | Red files (the Red role writes them) | Green files (the Green role writes them) |
| --- | --- | --- |
| T1 knight (Route A) | `tests/riven-knight.test.ts`, `tests/helpers/riven-port-allowances.ts` | `packs/riven-lands/assets/knight.ts`, the knight parts under `packs/riven-lands/assets/parts/`, additions to `packs/riven-lands/PORTING.md` |
| T2 goblin (Route B) | `tests/riven-goblin.test.ts` | `packs/riven-lands/assets/parts/goblin-kind.ts`, `packs/riven-lands/assets/goblin-warrior.ts`, additions to `packs/riven-lands/PORTING.md` |
| T3 gate G5 | None (a process with an artifact check, section 7.5) | The round records under `measure/runs/riven_base_character_20261009/` and `packs/riven-lands/reviews.json` (through `scripts/record-reviews.py`). Rework edits go to the T1 or T2 Green files. |
| T4 composer | `tests/apk3d/avatar-compose-riven.test.ts` (a proof file: it passes at its first commit, section 7.6) | None. `src/apk3d/avatar/` stays unchanged. |

Measured at the role base by read-only commands. No test, build, or typecheck ran.

| Item | Result |
| --- | --- |
| Working tree | `git status --short packs tests src assets` prints nothing. |
| Missing files | `packs/riven-lands/assets/knight.ts`, `packs/riven-lands/assets/goblin-warrior.ts`, `packs/riven-lands/assets/parts/goblin-kind.ts`, and the three test files above do not exist. |
| Pack sources | `packs/riven-lands/assets/` holds `avatar-base.ts`, `iron-helmet.ts`, `leather-armor.ts`, `pack-smoke.ts`, and `parts/humanoid-kind.ts`. |
| `packs/riven-lands/reviews.json` | `{}`. SHA-256 `ca3d163bab055381827226140568f3bef7eaac187cebd76878e0b63e9e442356`. |
| Frozen Phase 3 helper | `tests/helpers/port-parity.ts` SHA-256 `801f311756c522f471a1328cabc7fd27f9fbc7d681277bcadb54bf2185370ae7` and `tests/riven-port-parity.test.ts` SHA-256 `9439826e2707e07b0c286a5736215b7d175270748de12a2cca55a53362e1e60a`. Both equal the Phase 3 Red record. |
| Chibi files of the spec rule (NFR) | SHA-256: `assets/avatar-base.ts` `0a19e2f9...4c633`; `assets/parts/humanoid-kind.ts` `5b868e79...caaa7`; `assets/parts/goblin-kind.ts` `e50154ee...38023`; `assets/knight.ts` `91a45868...94f26`; `assets/goblin-warrior.ts` `79da3e72...faed`; `docs/equipment-fit.md` `d48f7209...4ba9ca`. |
| Recorded build times | `out/knight/stats.json` (chibi, vertex colors) 10 112 ms. `out/goblin-warrior/stats.json` (chibi, textured 1024) 75 722 ms, of which the bake is 66 876 ms. `out/riven-lands/avatar-base/stats.json` (textured) 25 978 ms. |
| B0 reuse | `git diff --name-only fbbf8115 HEAD -- tests src assets packs scripts` prints nothing (`diff_lines=0`). |

### 7.1 Risks

| Risk | Effect | Level | Falsifier |
| --- | --- | --- | --- |
| The knight accepts a difference that the five exceptions do not name | The owner rule "keep every original name" breaks silently. | high | KN-3, KN-4a to KN-4e, KN-N rows |
| The kind adds bodies (`undershirt`, `pants`, `shoes`) that the chibi knight lacks | `portParity` reports extra bodies, and no exception covers them. | high | KN-3 (an extra body fails). Interface rule J4. |
| The `feathers` allowance accepts any new rigid bone | The feathers ride the chest or a hand. | medium | KN-9 |
| A knight clip defines a kind clip name | `Duplicate animation` at build, or a lost kind clip. | medium | KN-2 |
| The kind clips `cheer` and `cast` lift the sword or the shield through the head | `./forge check` prints `result  FAIL`. | high | KN-12b |
| The goblin port re-exports the chibi kind, or keeps the chibi joints | The goblin stays a 0.93 m chibi. | high | GB-7a, GB-9, GB-10 |
| The goblin table does not drive the joints | Later goblin users cannot read the table. | medium | GB-9 |
| A port drops `equip.hold` (ADV3-F1) | A shield moves to `grip.L`, and `portParity` reports nothing. | high, latent | KN-G1 and KN-F1 (no Riven asset declares `hold` in this phase) |
| The G5 record names the default reviewer, a builder family, or a stale build | The bar of 7.5 proves nothing. | high | The G5 check of section 7.5, the freshness rule G5-R6 |
| A per-round file name starts with `review-a` | The prerequisite checker reads `review-avatar-base-r1.json` as a Review A result. | high | Rule G5-R2: the files are `g5-<name>-r<n>.json`. |
| The composer finds no bone because a GLB renames `hand.L` to `handL` | The proof passes on an in-process scene and fails on a real GLB. | medium | CP-0 builds GLBs and loads them with `GLTFLoader` |
| The composer test passes on the chibi socket points | The proof proves nothing. | high | CP-4 asserts the gap to the chibi point first |
| A test row runs a heavy build for each row | The gate runs for hours, or a build slot blocks. | medium | Rule J9: one build per file, kept in a promise |
| Green edits a Red file or the frozen Phase 3 helper | The gate proves nothing. | high | The frozen check of section 7.7 |

Phase risk: `high`. Two new rigs with clips, a list of owner exceptions, and a rating bar.

### 7.2 Interface between Red and Green

Each default is reversible. The Red role may rename an item and records the change in the plan.

| Id | Rule |
| --- | --- |
| J1 | Owner exceptions. The orchestrator accepts the five exceptions of spec FR-8 as written. It records them in `plan.md` under Phase 4 Task 1 as "owner pending; default accepted by the orchestrator on <date>". The tests pin exactly these five and no other. The record is not an owner decision (A6). |
| J2 | The list lives in one place: `KNIGHT_EXCEPTIONS` in `tests/helpers/riven-port-allowances.ts`, a `PortAllowed` value: `omitBones: ['plume']`, `extraBones: ['knife.L', 'knife.R']`, `extraClips: ['rest', 'cheer', 'cast']`, `rigid: ['feathers']`, `slotMap: { clothing: 'cloth' }`. The same file exports `GOBLIN_EXCEPTIONS = {}` and `EXCEPTION_LINES`, the exact `portParity` lines of each knight exception (E1 to E5, KN-4). |
| J3 | An owner reversal changes the Red files only, in a new Red commit by the Red role. A rejected exception leaves `KNIGHT_EXCEPTIONS` and `EXCEPTION_LINES` with its KN-4 row. An added exception joins both with a new KN-4 row. A rejection of E1, E4, or E5 cannot be built on the kind (the kind calls `k.skeleton` once and needs the slot `cloth`). The orchestrator then reports `blocked`, and the strategy moves the knight to Route B. |
| J4 | The five exceptions name no body. So the knight turns off the kind bodies that the chibi knight lacks (`undershirt: false`, `pants: false`, `shoes: false`) and keeps the chibi body names. If a body cannot match, Green stops and the orchestrator asks the owner. Green never adds an allowance. |
| J5 | The knight adds `attack2`, `death`, and `victory` in `extra`. The kind runs `extra` before its own clips (`assets/parts/humanoid-kind.ts`:837), so the knight never defines a kind clip name. |
| J6 | Route B names. `packs/riven-lands/assets/parts/goblin-kind.ts` exports `goblinAsset(kind)` (the chibi name) and `RIVEN_GOBLIN`. `RIVEN_GOBLIN.joints` is a record from each of the 21 bone names to the rest `at` triple of `k.skeleton`. The module reads its joints from that record. Other fields of `RIVEN_GOBLIN` are free. |
| J7 | References. The knight `reference` is `docs/hero-mockups/knight_001.jpg`. The goblin warrior `reference` is `reference-designs/riven-goblin-warrior-20260925/riven-goblin-warrior-turnaround.png`. The G5 card shows this file in its mockup panel. |
| J8 | Labels of `[real]` rows: `missing source: <path>`, `missing export: <name>`, `contract: <text>`, or `check failed: <text>`. Each row reads its source inside its own `it` and fails first with the label. Add `check failed: ` to the LABEL pattern of the parse script (section 7.7). |
| J9 | Heavy work runs once per file. A helper `once(fn)` keeps one promise. Each row calls it inside its own `it`, never in `beforeAll`. A rejected promise fails every row that needs it with the same labeled message, so `rows_not_run=0` holds. No test row runs a textured build. |
| J10 | `./forge check <name> --pack riven-lands` runs once per file as a child process, kept by `once`. The rows read its exit code and its text. The row timeout is 600 s. `./forge render` and `./forge all` never run inside a test. |
| J11 | `tests/helpers/port-parity.ts` and `tests/riven-port-parity.test.ts` stay frozen in Phase 4 (gap 21). |
| J12 | T4 builds three GLBs in process with `buildToGlb(def, source, 0, undefined, undefined, undefined, table)` and loads them with `GLTFLoader.parseAsync` and `avatarModelOf`. The precedent for `GLTFLoader` under node is `tests/games/magic-defense/views-regress.test.ts`:1392-1411 (the `self` and `createImageBitmap` stand-ins). `table` is the default export of `packs/riven-lands/sockets.ts`. |

Build time classes. The numbers are estimates from the recorded stats of section 7. The Red role records the measured values.

| Work | Class | Estimate | Build slot |
| --- | --- | --- | --- |
| `collectBodies` (all `portParity` rows) | light | below 5 s for each source | none |
| `buildAsset(def, { textureSize: 0 })` in process (knight, goblin, Riven base) | medium | 15 to 60 s each | none |
| `./forge check <name> --pack riven-lands` (a fast build and a sample of each clip) | medium | 1 to 4 min | never waits |
| `./forge render <name> --pack riven-lands --fast` | medium | 20 to 90 s | never waits |
| The T4 proof (three GLB builds and loads) | medium | 1 to 4 min | none |
| `./forge all <name> --pack riven-lands` (textures, sprites for each preset, every clip) | heavy | 10 to 30 min each | takes one of 2 slots |

Slot rules. A textured command takes one of 2 build slots for the whole machine. `--fast` commands and `check` never wait. Run each `./forge all` alone through the heavy-run wrapper, one name at a time. Give it a timeout of 3600 s. Never start two textured commands from one role.

### 7.3 Task 1: the knight (`tests/riven-knight.test.ts`)

Each `[real]` row fails at Red with `missing source: packs/riven-lands/assets/knight.ts`. The chibi source is `assets/knight.ts`.

| Id | Tag | Case | Falsifier |
| --- | --- | --- | --- |
| KN-1 | real | The source exists. The default export has `name: 'knight'` and a `build` function. | A missing source passes. |
| KN-2 | real | `collectBodies(knight)` resolves. No `Duplicate animation` error. | A knight clip that repeats a kind clip passes (M40). |
| KN-3 | real | `portParity(chibiKnight, rivenKnight, KNIGHT_EXCEPTIONS)` gives `differences` equal to `[]`. The row first asserts `compared`: bones 19, clips 8, slots 4, options 12, presets 3, bodies at least 20. | A hidden difference passes, or the call compares nothing (M37, M41, M42, M43). |
| KN-4a to KN-4e | real | One row for each exception E1 to E5. The row removes that one item from `KNIGHT_EXCEPTIONS`. The sorted `differences` equal its `EXCEPTION_LINES` entry exactly: E1 one line, E2 two lines, E3 three lines, E4 one line, E5 eight lines. | An exception that matches nothing, or an allowance that hides a second difference. |
| KN-5 | real | The allowance list has exactly five items: the keys of `KNIGHT_EXCEPTIONS` are `omitBones`, `extraBones`, `extraClips`, `rigid`, and `slotMap`, with the values of J2. | A sixth item joins the list. The frozen check also guards it. |
| KN-6 | real | One row for each hero clip: `idle`, `walk`, `run`, `attack`, `attack2`, `hit`, `death`, and `victory`. The row names the clip. The clip set has 11 names. | A missing `attack2` passes. |
| KN-7a | real | The preset names are `royal`, `warden`, and `champion`, in any order, and no other. | A renamed preset passes. |
| KN-7b | real | One row for each slot (`eyes`, `hair`, `skin`, `cloth`): the option names and their order equal the chibi slot (`clothing` for `cloth`). | A renamed option passes. |
| KN-8 | real | The bone names and the parent of each bone deep-equal the Riven `avatar-base` skeleton. The row asserts 20 bones first. | An extra bone such as `mouth` passes (M43). |
| KN-9 | real | The `feathers` body is rigid on `head`. | The `rigid` allowance accepts `chest` (M39). |
| KN-10 | real | One row for each joint: `hips` equals `RIVEN.bones.hips`, `head` equals `RIVEN.bones.head`, `foot.L` equals `RIVEN.ankle`, and `foot.R` equals `RIVEN.ankle` mirrored in x. Each within 1e-6 m. | A knight on other proportions passes (M45). |
| KN-11 | real | `reference` equals the path of J7, and the file exists. | The card shows the wrong mockup (M52 for the goblin). |
| KN-12a | real | `./forge check knight --pack riven-lands` exits 0. | A failing check passes. |
| KN-12b | real | Its text holds one line that matches `^ground  ok: ` and one that matches `^result  ok: `. | A clip sinks, or the sword passes through the head. |
| KN-12c | real | Its text holds no `warning:` line. | A build warning passes. |
| KN-13 | real | One in-process build (`textureSize: 0`). The top of the `skin` mesh equals the top of the Riven base `skin` mesh within 0.005 m. The lowest point of the figure lies in -0.01 to 0.005 m. | The knight floats, sinks, or changes the base height. |
| KN-N1 to KN-N6 | real | Each row wraps the real knight definition (its variants, its presets, or a proxy of the build context) and injects one change. Then `portParity` with `KNIGHT_EXCEPTIONS` gives exactly the line of that change. N1 adds a bone `tail`. N2 adds a clip `dance`. N3 binds `scarf` to `head`. N4 renames the slot `cloth` to `livery`. N5 drops `attack2`. N6 renames the `cloth` option `blue` to `navy`. | The plan edge cases do not fail on the real source. |
| KN-G1 | guard | ADV3-F1 guard. Each top-level source of `packs/riven-lands/assets/` imports, and no `equip` block declares `hold`. The row asserts at least 4 sources first. After T2 the count is 6. | A Riven piece with `hold` ports while `portParity` cannot see it (M44). |
| KN-G2 | guard | The chibi facts are real: the chibi knight has the bone `plume`, the slot `clothing`, `feathers` rigid on `plume`, 8 clips, and no `knife.L`. | The exceptions match nothing, so KN-4 is vacuous. |
| KN-F1 | fixture | The guard of KN-G1 flags a fixture source with `equip: { slot: 'offhand', hold: 'shield' }` and names it. | The guard cannot fail. |

The guard of KN-G1 reads the `equip` value of the asset definition. It never greps for `hold:`, because the kind option `hold` (an arm pose) uses the same word (A7).

Minimums at Red: `rows_real` at least 30, `rows_guard` at least 2, `rows_fixture` at least 1.

### 7.4 Task 2: the goblin (`tests/riven-goblin.test.ts`)

Each `[real]` row fails at Red with `missing source: packs/riven-lands/assets/parts/goblin-kind.ts` or `missing source: packs/riven-lands/assets/goblin-warrior.ts`. The chibi source is `assets/goblin-warrior.ts`.

| Id | Tag | Case | Falsifier |
| --- | --- | --- | --- |
| GB-1a, GB-1b | real | Each source exists. The warrior exports `name: 'goblin-warrior'`. | A missing source passes. |
| GB-2 | real | The kind exports `goblinAsset` (a function) and `RIVEN_GOBLIN` (an object with `joints`). | A missing export passes. |
| GB-3 | real | `portParity(chibiGoblin, rivenGoblin, GOBLIN_EXCEPTIONS)` gives `[]`. The row asserts `compared` first: bones 21, clips 7, slots 4, options 12, presets 3. | A hidden difference passes (M48, M50). |
| GB-4a | real | The bone set equals the 17 shared humanoid bones plus `ear.L`, `ear.R`, `knot`, and `dagger` (21). There is no `cloak`, `knife.L`, or `knife.R`. | An extra kind bone passes. |
| GB-4b | real | One row for each of `ear.L`, `ear.R`, `knot`, and `dagger`. Each row names the bone. | A missing `knot` passes (M48). |
| GB-5 | real | One row for each clip: `idle`, `walk`, `run`, `attack`, `hit`, `death`, and `taunt`. The clip set has 7 names. | A missing `taunt` passes. |
| GB-6a | real | The slots are `eyes`, `skin`, `clothing`, and `scarf`. | A renamed slot passes. |
| GB-6b | real | The presets are `bog`, `cave`, and `raider`. | A renamed preset passes. |
| GB-7a | real | Height. One in-process build (`textureSize: 0`). The height is the top of the mesh bounds of every body except the bodies rigid on `dagger`. The ears and the tuft count. The height lies in 1.3 to 1.65 m. | A chibi goblin (0.93 m) passes (M47). |
| GB-7b | real | The lowest point of the figure lies in -0.01 to 0.005 m. | A floating goblin passes. |
| GB-8 | real | One row for each of `shin.L` and `shin.R`: `split` is above 0. | A knee without a split passes (M49). |
| GB-9 | real | The key set of `RIVEN_GOBLIN.joints` equals the 21 bone names. Each skeleton `at` equals its entry within 1e-6 m. | Literal joints that differ from the table pass (M51). |
| GB-10 | real | The port is not the chibi rig: the `head` joint y is at least 1.5 times the chibi `head` joint y (0.51 m). | A re-export of the chibi kind passes (M47). |
| GB-11 | real | `reference` equals the path of J7, and the file exists. | The chibi turnaround passes (M52). |
| GB-12a to GB-12c | real | `./forge check goblin-warrior --pack riven-lands`: exit 0; one `^ground  ok: ` line and one `^result  ok: ` line; no `warning:` line. | A failing check passes. |
| GB-N1 | real | A proxy without the bone `knot` gives exactly `bone 'knot' is missing in the port`. | The plan edge case does not fail on the real source. |
| GB-N2 | real | A proxy without the clip `taunt` gives exactly `clip 'taunt' is missing in the port`. | The same. |
| GB-G1 | guard | The chibi goblin warrior has 21 bones, 7 clips, the 4 slots, and the 3 presets. | GB-3 compares a changed chibi source. |
| GB-F1 | fixture | The height rule of GB-7a on a fixture: a body rigid on `dagger` above the tuft does not change the height. A body rigid on `head` above the tuft does. | The rule counts the dagger, or ignores the head (M53). |

Minimums at Red: `rows_real` at least 26, `rows_guard` at least 1, `rows_fixture` at least 1.

The spec rule "no change to the chibi goblin files" is a gate command, not a test row (gap 28). A test that pins a SHA-256 would break when another track edits the chibi file.

### 7.5 Task 3: gate G5 (process, records, and check)

Gate G5 has no Red file. The judge is a vision reviewer. The builder never judges its own work.

Process rules:

| Id | Rule |
| --- | --- |
| G5-R1 | Who. The orchestrator dispatches one vision-review session on the route of `ra-quota pick vision-review`. The pick passes `--not-family` once for each builder family of the three rows and once for `minimax`. The base builder family is `deepseek` (Phase 2 Green). The T1 and T2 Green routes give the other families. The session reads the brief `measure/tracks/asset_review_audit_20261005/reviewer-brief.md` and the overrides of `plan.md` Phase 4 Task 3. |
| G5-R2 | Files. The reviewer writes one JSON for each name and round: `measure/runs/riven_base_character_20261009/g5-<name>-r<n>.json`, with one key (the name). These names replace the plan name `review-<name>-r<n>.json` (gap 22). The prerequisite checker reads a name that starts with `review-a` as a Review A result, for example `review-avatar-base-r1.json`. The orchestrator writes `g5-round<n>-<short-head>.json` for each round. |
| G5-R3 | Builds. Before round 1, run `./forge all <name> --pack riven-lands` for each name, one at a time (section 7.2 slot rules). Then run `python3 scripts/review-cards.py out/riven-lands/g5-cards-r<n> avatar-base knight goblin-warrior --pack riven-lands`. The cards stay under `out/` (Git ignores it). The round record lists each card path and its SHA-256. |
| G5-R4 | Record. After the reviewer JSON check passes, run `python3 scripts/record-reviews.py <g5-name-rn.json> --pack riven-lands --group "Riven base" --reviewer <route>` once for each name. Run the three calls one after the other. No other session writes `packs/riven-lands/reviews.json` meanwhile, because the script has no lock (TD-83). |
| G5-R5 | Rounds 2 and 3. A row below 7.5 goes back to its build task with the reviewer `issues` and `next` as the rework note. The Green role of that task changes the source. Its Green gate runs again (section 7.7). Then `./forge all` runs for that name only, and a new card is made. The same route judges the next round when the pick allows it. Otherwise another route that meets G5-R1 judges it, and the round record names the change. The reviewer may read the JSON of the previous round. A row at or above the bar is not judged again, unless G5-R6 applies. |
| G5-R6 | Freshness. A rating holds for the commit that built its card (`built_by_commit` in the round record). If a later commit changes a source that the row builds from, the row is judged again. A change of `packs/riven-lands/assets/parts/humanoid-kind.ts` affects the base and the knight. The closeout runs `git diff --name-only <built_by_commit> HEAD -- packs/riven-lands/assets packs/riven-lands/sockets.ts src` for each row. It must print nothing, or the changed rows hold a newer round. |
| G5-R7 | Stop rule. After round 3, a row below the bar goes on the follow-up list of Phase 5 Task 1 with its last rating (roadmap rule). The task can close with a follow-up row. The plan then writes "<n> rows below the bar after three rounds" and never "gate G5 passed" (A5). |
| G5-R8 | No card, no rating. If `review-cards.py` cannot make a card (no render, no sprites, or no strip), the row has no rating. It does not count as a round, and it is never a pass. The orchestrator sends the row back to its build task. If the build still fails after the rework, the row goes on the follow-up list with the rating `none` and the reason. |

The round record `g5-round<n>-<short-head>.json` uses the schema of section 9 with these fields:

- `gate` (`G5`), `round`, `judge_route`, `judge_family`, and `builder_families` (a list).
- `built_by_commit` for each name.
- `inputs`: the card paths with SHA-256, and the three identity references.
- `ratings` (name to `overall`) and `verdict` for each name (`pass`, `below`, or `followup`).

The G5 check replaces the `node` check of the outline. The outline check counted a missing entry as a row below the bar and did not read the rounds. The strategy role tested this check on ten fixture trees. At the role base it prints `g5_named=0 g5_missing=3` and exits 1.

| Fixture | Result |
| --- | --- |
| A valid set with one row at exactly 7.5 | exit 0 |
| One row at 7.4 in round 1 | exit 1, `g5_below_bar_open=1` |
| One row at 7.4 in round 3 | exit 0, `g5_followup=1` |
| A skipped round 2 | exit 1, `g5_bad_json=1` |
| The default reviewer `independent-agent` | exit 1, `g5_record_mismatch=3` |
| 10 scores | exit 1, `g5_bad_json=3` |
| A missing name | exit 1, `g5_missing=1` |
| A `reviews.json` value that differs from the round JSON | exit 1, `g5_record_mismatch=1` |
| A judge family equal to a builder family | exit 1, `g5_family_violations=1` |
| The judge family `minimax` | exit 1, `g5_family_violations=1` |

```text
python3 -I - . <<'PY'
import json, os, re, sys
ROOT = sys.argv[1]
NAMES = ("avatar-base", "knight", "goblin-warrior")
RUNS = os.path.join(ROOT, "measure/runs/riven_base_character_20261009")
rev = json.load(open(os.path.join(ROOT, "packs/riven-lands/reviews.json")))
files = os.listdir(RUNS)
def rounds(name):
    out = {}
    for f in files:
        m = re.fullmatch(r"g5-" + re.escape(name) + r"-r([1-3])\.json", f)
        if m:
            out[int(m.group(1))] = os.path.join(RUNS, f)
    return out
def num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)
def good(name, j):
    if not isinstance(j, dict) or list(j) != [name] or not isinstance(j[name], dict):
        return False
    e = j[name]
    s = e.get("scores")
    return (num(e.get("overall")) and 1 <= e["overall"] <= 10
            and isinstance(s, list) and len(s) == 11
            and all(num(v) and 1 <= v <= 5 and v * 2 == int(v * 2) for v in s)
            and all(isinstance(e.get(k), str) and e[k].strip() for k in ("summary", "next"))
            and isinstance(e.get("strengths"), list) and isinstance(e.get("issues"), list)
            and (e["overall"] >= 7.5 or len(e["issues"]) > 0))
missing, bad, mismatch, below, followup = [], [], [], [], []
for name in NAMES:
    rs = rounds(name)
    if not rs:
        missing.append(name)
        continue
    last = max(rs)
    if sorted(rs) != list(range(1, last + 1)):
        bad.append(name)
        continue
    j = json.load(open(rs[last]))
    if not good(name, j):
        bad.append(name)
        continue
    e = rev.get(name)
    ok = (isinstance(e, dict) and isinstance(e.get("reviewer"), str) and "/" in e["reviewer"]
          and e["reviewer"] != "independent-agent" and e.get("group") == "Riven base"
          and e.get("overall") == j[name]["overall"] and isinstance(e.get("scores"), dict) and len(e["scores"]) == 11)
    if not ok:
        mismatch.append(name)
        continue
    if j[name]["overall"] < 7.5:
        (followup if last == 3 else below).append(name)
fam = 0
records = [f for f in files if re.fullmatch(r"g5-round[1-3]-[0-9a-f]{7,40}\.json", f)]
for f in records:
    r = json.load(open(os.path.join(RUNS, f)))
    judge = str(r.get("judge_family", "")).lower()
    builders = [str(b).lower() for b in r.get("builder_families", [])]
    if not judge or not builders or judge in builders or judge == "minimax":
        fam += 1
print(f"g5_named={len(NAMES) - len(missing)} g5_missing={len(missing)} g5_bad_json={len(bad)} "
      f"g5_record_mismatch={len(mismatch)} g5_below_bar_open={len(below)} g5_followup={len(followup)} "
      f"g5_round_records={len(records)} g5_family_violations={fam}")
for label, names in (("missing", missing), ("bad_json", bad), ("record_mismatch", mismatch), ("below_bar_open", below), ("followup", followup)):
    for n in names:
        print(f"g5_{label}: {n}")
sys.exit(0 if not (missing or bad or mismatch or below or fam) and records else 1)
PY
```

The check needs 11 scores, because `scripts/record-reviews.py` zips the scores with the 11 keys and drops extra or missing values without an error (gap 32). A G5 claim quotes the labeled line and the exit code. The full pass of the spec criterion is `g5_followup=0` with exit 0.

Parts that only a person can do (A3, A4, A6):

- The owner decision on the five knight exceptions. The plan records "owner pending" and the default (J1). No file says "accepted by the owner" until Daniel answers.
- Gate G1 (the design pick) stays with Daniel. A G5 pass does not close it.
- The follow-up decision for a row below the bar after round 3. The plan lists the row and its rating. No file rounds a rating up.

A record of a human item holds `pending` and the date. It never holds `pass`. The G5 check reads only the reviewer files and `reviews.json`, so a human item cannot make it pass.

### 7.6 Task 4: the composer proof (`tests/apk3d/avatar-compose-riven.test.ts`)

Every input exists at the role base: the Riven base, `leather-armor`, `iron-helmet`, `sockets.ts`, and the composer. So the file cannot be red for a real reason. It is a proof file: it passes at its first commit (gap 24). The tags are `[guard]` and `[fixture]`, so the parse of section 7.7 expects `rows_real=0`. The falsifiability comes from the mutation probes M54 to M57, which the role runs on a scratch copy.

Fixtures. Three GLBs from `buildToGlb` with the Riven table (J12), loaded with `GLTFLoader` and `avatarModelOf`. The builds use vertex colors (`textureSize` 0), so `tintMask` is null. The composer then skips the tint shader, and the tints rule is proved through `tintScales` on the GLB `forgeVariants` table. The textured tint path stays with `riven_game_skin_20261009` (gap 30).

World point rule. After `composeAvatar`, call `root.updateMatrixWorld(true)` and play no clip, so the bones stay in the rest pose. Take the holder `<piece id>@<bone>`. Transform the asset point `equip.origin` of the source definition (the default `[0, 0, 0]`) by the holder world matrix. The result lies within 0.005 m of the socket `at` of `packs/riven-lands/sockets.ts`. The tolerance covers the float32 GLB data and the bone rest transforms. The row first asserts that the chibi socket point lies at least 0.05 m away, so the check can fail.

| Id | Tag | Case | Falsifier |
| --- | --- | --- | --- |
| CP-0 | guard | The three GLBs load. The base has 20 bones (count first), and each bone name is the `nodeName` of a Riven bone. | An in-process scene hides the GLB name rule. |
| CP-1 | guard | `loadoutErrors([armor, helmet])` equals `[]`. | A slot clash passes. |
| CP-2 | guard | `composeAvatar` does not throw. The holders `leather-armor@chest` and `iron-helmet@head` exist. | A piece is not attached. |
| CP-3 | guard | One row for each piece: each attach bone exists in the composed base. | A bone the base lacks passes. |
| CP-4 | guard | One row for each piece: the world point rule above. | The chibi table passes (M54). |
| CP-5a | guard | With the helmet, the base node `hair` and its children are not visible, and `skin` is visible. | `hides` does not act (M56). |
| CP-5b | guard | With the armor, the base node `undershirt` is not visible. | The same. |
| CP-6 | guard | The row asserts 15 starter sets first. Then one row for each set of `STARTER_SETS`: `tintScales(base.variants, set.tints)` returns 4 triples, each value finite and above 0. | A starter option that the Riven base lacks passes (M55). |
| CP-7 | guard | One row for each preset (`sunny`, `forest`, `night`, `frost`): `tintScales` succeeds. | A missing preset passes. |
| CP-8 | fixture | A copy of the helmet record with the attach bone `plume` throws exactly `iron-helmet: the base has no bone 'plume'`. | A vague text, or no throw. |
| CP-9a | fixture | The tints `{ ...knight tints, cloth: 'teal' }` throw exactly `no option 'teal' in color slot 'cloth'`. `teal` exists in the `hair` slot, so the row proves the lookup by slot. | A lookup across slots passes. |
| CP-9b | fixture | The tints `{ outfit: 'sky' }` throw exactly `no color slot 'outfit'`. | An unknown slot passes. |

Minimum: `rows_guard` at least 28 and `rows_fixture` at least 3. `rows_real=0`.

If a row fails because the composer needs a change, the role does not change `src/apk3d/avatar/`. It writes the row as `it.fails` with the finding id. It adds a TD-83 line and a planned card for `riven_game_skin_20261009` through the orchestrator. The plan records the change that the skin track needs.

### 7.7 Red proof, Green proof, and gate commands

Run each command through the heavy-run wrapper of section 2. `<json>` and `<log>` are paths under `measure/runs/riven_base_character_20261009/`.

```text
RED_P4T1:   $HEAVY 'timeout -k 30 2400 $VITEST tests/riven-knight.test.ts --reporter=default --reporter=json --outputFile.json=<json> > <log> 2>&1; echo vitest_exit=$?'
RED_P4T2:   $HEAVY 'timeout -k 30 2400 $VITEST tests/riven-goblin.test.ts --reporter=default --reporter=json --outputFile.json=<json> > <log> 2>&1; echo vitest_exit=$?'
PROOF_P4T4: $HEAVY 'timeout -k 30 1200 $VITEST tests/apk3d/avatar-compose-riven.test.ts --reporter=default --reporter=json --outputFile.json=<json> > <log> 2>&1; echo vitest_exit=$?'
GREEN_P4Tn: the same string as RED_P4Tn
REGRESS_P4: $HEAVY 'timeout -k 30 4800 $VITEST tests/equip.test.ts tests/equip-pack.test.ts tests/pack.test.ts tests/pack-adversarial.test.ts tests/apk3d/avatar-compose.test.ts tests/apk3d/avatar-body.test.ts tests/apk3d/avatar-starters.test.ts tests/apk3d/no-unpolyfilled-builtins.test.ts tests/riven- <excludes> > <log> 2>&1; echo regress_exit=$?'
CHECK_N:    $HEAVY './forge check <name> --pack riven-lands > <log> 2>&1; echo check_exit=$?; echo check_ground_ok=$(grep -c "^ground  ok: " <log>) check_result_ok=$(grep -c "^result  ok: " <log>) check_warnings=$(grep -c "warning:" <log>)'
RENDER_N:   $HEAVY './forge render <name> --pack riven-lands --fast > <log> 2>&1; echo render_exit=$?; echo render_warnings=$(grep -c "warning:" <log>)'
```

`<excludes>` is `--exclude tests/riven-knight.test.ts` at the T1 Red head and `--exclude tests/riven-goblin.test.ts` at the T2 Red head. At a Green head it is empty. `tests/riven-` selects every `tests/riven-*` file, so a Red file inside its window would make `REGRESS_P4` red. `regress_exit=0` holds at every Red head (with the exclude) and at every Green head.

Red proof. Use the python3 parse of section 6.8 with one change: the LABEL pattern adds `check failed: `.

```text
LABEL = re.compile(r"missing (source|export|doc): |no anchor table|no porting doc|contract: |table not applied: |check failed: ")
```

| Point | T1 | T2 | T4 (proof) |
| --- | --- | --- | --- |
| First run | `vitest_exit=1` | `vitest_exit=1` | `vitest_exit=0` |
| `rows_real` | at least 30 | at least 26 | 0 |
| `rows_real_failed` | equals `rows_real` | equals `rows_real` | 0 |
| Rows that pass at the first run | `rows_guard` at least 2; `rows_fixture` at least 1 | `rows_guard` at least 1; `rows_fixture` at least 1 | `rows_guard` at least 28; `rows_fixture` at least 3 |
| `rows_real_unlabeled`, `rows_real_crash` | 0 and 0 | 0 and 0 | 0 and 0 |
| `rows_other_failed`, `rows_not_run`, `rows_untagged`, `rows_multi_tag` | 0 each | 0 each | 0 each |
| Green exit | `vitest_exit=0` | `vitest_exit=0` | Not applicable |
| Flip line | `rows_real_flipped` equals `rows_real` | same | Not applicable |
| Mutation proof | Not required at Red | Not required at Red | M54 to M57 each fail at least the named row on a scratch copy |

The row counts are minimums. The Red role may split or merge rows and records the counts.

Green gate for T1 and T2 (all must hold):

1. `GREEN_P4Tn` exits 0 with the Green column above.
2. `REGRESS_P4` exits 0 (`regress_exit=0`).
3. `CHECK_N` for the name of the task: `check_exit=0`, `check_ground_ok=1`, `check_result_ok=1`, `check_warnings=0`. `RENDER_N`: `render_exit=0` and `render_warnings=0`.
4. Frozen check. `git diff --name-only <red_sha>..HEAD` lists only the Green paths of the task (section 7), `plan.md`, files under `measure/runs/riven_base_character_20261009/`, `measure/generated/status.md`, and `measure/generated/asset-inventory.json`. `frozen_changed=0` for the Red files of the task.
5. Phase 3 freeze. `git diff --name-only <phase_base_sha>..HEAD -- tests/helpers/port-parity.ts tests/riven-port-parity.test.ts` prints nothing (`portparity_frozen=1`).
6. Chibi freeze (spec NFR). `git diff --name-only <phase_base_sha>..HEAD -- assets/avatar-base.ts assets/parts/humanoid-kind.ts assets/parts/goblin-kind.ts assets/knight.ts assets/goblin-warrior.ts assets/parts/knight-helm.ts docs/equipment-fit.md src` prints nothing (`chibi_frozen=1`).
7. The typecheck record of section 3. The owned paths of Phase 4 are `packs/`, `tests/riven-knight.test.ts`, `tests/riven-goblin.test.ts`, `tests/apk3d/avatar-compose-riven.test.ts`, and `tests/helpers/riven-port-allowances.ts`. The base values at the Phase 3 close are `tsc_exit=2` and `tsc_errors=53`. The role measures them again before the first edit.
8. `./measure/generate.sh` runs, because each new source under `packs/riven-lands/assets/` changes `measure/generated/asset-inventory.json` (A10). Then `node measure/tools/generate.mjs --check` exits 0.
9. A `PORTING.md` change: `$VITEST tests/riven-port-parity.test.ts` exits 0 with 82 rows (the PP-D rows stay exact), and the A11 scan of section 4.4 prints nothing.
10. `grep -nE '\.(only|skip|todo)\b'` and `grep -nE 'measure/(tracks|archive)/'` print nothing on each new test file and helper (A9).

Gate for T4: `PROOF_P4T4` exits 0 with the T4 column. `git diff --name-only <phase_base_sha>..HEAD -- src/apk3d/avatar` prints nothing (`composer_frozen=1`). The plan records the mutation proofs M54 to M57 with their failed row names. Items 7 and 10 above apply.

Gate for T3: the G5 check of section 7.5 exits 0. The freshness command of G5-R6 prints nothing for each row. Each round record exists and names its route.

### 7.8 Mutation probes

The adversarial role (or the Red role) applies each mutation to a copy under the scratchpad. It never edits the real tree. Each mutation must make at least the named row fail.

| Mutation | Killed by |
| --- | --- |
| M37 The knight keeps the kind body `undershirt`. | KN-3 |
| M38 `KNIGHT_EXCEPTIONS` gains `extraBodies: ['undershirt']`. | KN-5, and the frozen check |
| M39 The `feathers` body rides `chest`. | KN-9 |
| M40 The knight defines `attack` in `extra`. | KN-2 |
| M41 The knight drops `victory`. | KN-3, KN-6 |
| M42 The `cloth` options of the knight change order. | KN-3, KN-7b |
| M43 The knight sets the kind option `sing: true` (a `mouth` bone). | KN-3, KN-8 |
| M44 A Riven top-level source declares `equip.hold: 'shield'`. | KN-G1 |
| M45 The knight passes chibi `proportions` to the kind. | KN-10, KN-13 |
| M46 `EXCEPTION_LINES` of E5 lists six lines and not eight. | KN-4e |
| M47 The Riven warrior re-exports the chibi goblin kind. | GB-7a, GB-9, GB-10 |
| M48 The Riven goblin drops `knot`. | GB-3, GB-4b |
| M49 `shin.R` has `split: 0`. | GB-8 |
| M50 `taunt` loops. | GB-3 |
| M51 One goblin joint is a literal that differs from `RIVEN_GOBLIN.joints` by 0.01 m. | GB-9 |
| M52 The goblin `reference` names the chibi turnaround. | GB-11 |
| M53 The height of GB-7a counts the dagger bodies. | GB-F1 |
| M54 The pieces build with the chibi table. | CP-4 |
| M55 The Riven base loses the `cloth` option `slate`. | CP-6 (the `wizard` and `witch` rows) |
| M56 The helmet declares `hides: []`. | CP-5a |
| M57 A scratch copy of `compose.ts` drops the `nodeName` call of the bone lookup. | CP-2, CP-3 |
| M58 The G5 record names `independent-agent`. | The G5 check (`g5_record_mismatch`) |
| M59 A reviewer JSON holds 10 scores. | The G5 check (`g5_bad_json`) |
| M60 The judge family equals a builder family. | The G5 check (`g5_family_violations`) |

The strategy role ran M58 to M60 on fixture trees (section 7.5). Mutation M57 edits a scratch copy of `src/`. It never edits the real `src/apk3d/avatar/`.

### 7.9 Anti-pattern coverage, Phase 4

| Id | Defense | Falsifier |
| --- | --- | --- |
| A2 | Not applicable. The phase publishes nothing. `reviews.json` and the cards stay in the repository and in `out/`. | None. |
| A3 | Gates read labeled integers: `rows_real_failed`, `regress_exit`, `check_ground_ok`, `check_result_ok`, `check_warnings`, `g5_below_bar_open`, `g5_followup`, `tsc_errors`. A rating is a labeled `overall` in a named file. | A gate accepts a bare digit or a rating with no file. |
| A4 | KN-3, GB-3, CP-0, and CP-6 assert counts before a loop. KN-G2 and GB-G1 prove that the chibi facts exist. CP-4 asserts the gap to the chibi point. The G5 check fails on zero entries and on zero round records. | A loop passes on zero rows, or a check cannot fail. |
| A5 | The plan quotes each command, exit code, and label. G5-R7 sets the wording for a follow-up row. G5-R6 ties a rating to the commit that built its card. The B0 wording of section 3 holds. | "Gate G5 passed" with a follow-up row, or a rating of an older build. |
| A6 | The plan records the five exceptions as "owner pending" (J1). The registry keeps the track `[~]` until Phase 5. No file says that the owner accepted the list. | A "done" or "accepted" claim before the owner answers. |
| A7 | Exact `portParity` lines (KN-4, KN-N, GB-N). Exact error texts (CP-8, CP-9). Anchored check lines (`^ground  ok: `, `^result  ok: `). KN-G1 reads the definition and never greps the word `hold`. | A filter drops a real difference. |
| A9 | `grep -nE 'measure/(tracks\|archive)/'` prints nothing on the new tests and the helper. | A test names a track path. |
| A10 | `./measure/generate.sh` after T1 and T2, because two or three sources join the pack. | `node measure/tools/generate.mjs --check` exits non-zero. |
| A11 | PP-D5 and the A11 scan run on `PORTING.md` after each addition. The scan also runs on the comment blocks of the new sources. | A `DRIFT candidate` line. |

### 7.10 Risk and reviews, Phase 4

- T1 risk `high`. T2 risk `high`. T3 risk `medium`: a process, and the check guards the record. T4 risk `medium`: a proof of an unchanged composer. Phase risk `high`.
- Review A: yes. It reads the two sources, the parts, the `PORTING.md` additions, the round records, and the G5 check result.
- Review B (security): not applicable. Phase 4 changes no `src/` file, adds no loader or input path, and runs `scripts/record-reviews.py` unchanged. A pack source runs as code, as in Phase 3 (`docs/pack-layout.md`, Threat model).
- Review C (UX/API): yes, limited. The `PORTING.md` additions, and the exports `goblinAsset` and `RIVEN_GOBLIN` that `riven_game_set_20261009` and `riven_enemies_20261009` read.
- Adversarial testing: yes. Mutations M37 to M60.
- Browser review: not applicable (TD-43). Gate G5 judges the look.
- Order: T1, T2, and T4 first, then the G5 rounds (T3). The reviews run on the head after the last G5 rework, because a rework changes the sources.
- Phase acceptance: yes.

### 7.11 Closeout, the PROJECT_TESTS override, and the red window

Closeout list of Phase 4. It adds items to the list of section 3.

1. The Green gates of T1 and T2, the proof gate of T4, and the G5 gate of T3 pass with labeled counts.
2. The typecheck record shows `tsc_owned_errors=0` and `tsc_new_lines=0`.
3. The full suite fails a subset of B0 and no owned file. B0 reuse applies when `git diff --name-only fbbf8115 <phase_base_sha> -- tests src assets packs scripts` prints nothing. The B0 is then the Phase 3 acceptance aggregate at `fbbf8115` (`phase-acceptance-fbbf811.log`) plus the two foreign files run alone.
4. `frozen_changed=0`, `portparity_frozen=1`, `chibi_frozen=1`, and `composer_frozen=1`.
5. `./measure/generate.sh`, `node measure/tools/generate.mjs --check`, and `./measure/doctor.sh --structural-only` exit 0.
6. The plan quotes each command, its exit code, and its labeled counts. It records the measured knight and goblin heights, the build times of section 7.2, the G5 ratings by round, and the follow-up rows.
7. The A11 scan of `PORTING.md` prints nothing.
8. The G5 freshness command (G5-R6) prints nothing for each row.

PROJECT_TESTS override. The override of section 6.12 stays, with its four rules. The two foreign failures still exist at `fbbf8115`. The role that uses it runs the Phase 4 files and `REGRESS_P4` itself.

Intentionally red. From the T1 Red commit to the T1 Green commit, the `[real]` rows of `tests/riven-knight.test.ts` fail on purpose. The same holds for T2 and `tests/riven-goblin.test.ts`. The aggregate suite is red in each window, and the window holds no push. T4 has no red window. T3 has no test. While a row is below the bar, the G5 check exits 1, but the check is not part of the suite. `tests/equip.test.ts`, the `[pin]` rows, and `tests/riven-port-parity.test.ts` stay green in every window.

### 7.12 TD-83 items in Phase 4

The role owns this file only. It adds no task to `plan.md`. These are proposed Green side tasks for the orchestrator.

| Item | Proposal | Proof after the edit |
| --- | --- | --- |
| P3-ACC-F5 (`packs/riven-lands/fit.md`:68) | Side task S1 with the T1 Green: say that 1/0.72 is the hand fit of the Riven height ratio, not the reciprocal of 1/0.45. | `tests/riven-fit-table.test.ts`, `tests/riven-fit-table.adversarial.test.ts`, `tests/riven-fit-anchors.test.ts`, `tests/riven-phase3-adversarial.test.ts` exit 0. The A11 scan of `fit.md` prints nothing. |
| A-N3 (the head cell of `fit.md`) | Side task S1: split the cell into sentences of 25 words or less. Name `tests/riven-fit-proof.test.ts` for FP-6b. Give the crown cap height (y 1.5915 m). Keep the tokens that ADV3-19 and ADV3-22c read (0.008 m, 223 points, 1.5 cm). | The same four files exit 0. |
| ADV3-F6, A-N1, C-F3 (`packs/riven-lands/assets/iron-helmet.ts`:14 and :34) | Side task S2: correct the clearance and wall ranges in the comments only. Keep the `CAV` line that ADV3-22b reads. | `./forge build iron-helmet --pack riven-lands --fast` gives the same GLB SHA-256 before and after. `tests/riven-fit-proof.test.ts` and `tests/riven-phase3-adversarial.test.ts` exit 0. |
| A-F2, C-F2, duel d-13539 (`PORTING.md`:26 and :40) | Fold into the T1 `PORTING.md` addition: `portParity` returns a sorted list; give the call `portParity(chibi, riven, allowed?)` and the allowance keys; make the `sockets` reason clear. Keep the row names and the results. | Gate item 9 of section 7.7. |
| ADV3-F1 (`equip.hold`) | Stays open. Phase 4 ports no piece with `hold`, and KN-G1 fails if one appears. The fix belongs to the Red role and the spec owner before the first shield or weapon port. | KN-G1 |
| ADV3-F2, ADV3-F3, A-F3, B-F1 (test regexes) | Stay open. They change frozen Phase 3 test files. The knight slot map is one to one, and no slot is named `constructor`. | None in Phase 4 |
| B-F1 (EQ-L rows), B-F2 (plain data), C-F1 (`src/equip-check.ts`:266) | Stay open. They change `src/`, which Phase 4 does not touch, and they would reopen Review B. | None in Phase 4 |
| A-F4, C-F3 (`docs/pack-layout.md`, `docs/equipment-parts.md`) | Stay with Phase 5 (section 8, gap 19). | The Phase 5 A11 scan |
| ADV3-F5, A-N2 | Covered by ADV3-22d to 22f. No Phase 4 work. | None |

S1 and S2 are documentation and comment edits. They do not change a Red file. Run them as separate commits with their own proof, so a failure does not mix with the T1 Green.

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
- G5 uses one reviewer JSON for each name and round (`g5-<name>-r<n>.json`), one round record (`g5-round<n>-<short-head>.json`), and `packs/riven-lands/reviews.json`. Section 7.5 gives the fields, the rules G5-R1 to G5-R8, and the check.

## 10. Open points and defaults

Rows 1 to 3 concern Phase 1. Rows 4 to 7 concerned Phase 2, and the Phase 2 run used the defaults. Rows 8 to 10 and 14 to 19 concern Phase 3, and the Phase 3 refresh settles them (section 6). Rows 11 to 13 concern later phases. Rows 20 to 33 concern Phase 4, and the Phase 4 refresh settles them (section 7). Each row names a test that is impossible, or not runnable, as the plan states it today. The strategy role settles the open rows again in the refresh before each phase. The orchestrator can reverse any default.

| Id | Gap | Default |
| --- | --- | --- |
| 1 | The plan does not say who writes the Phase 1 helper. | The Red role writes it (section 4.2). |
| 2 | The spec leaves the cell matrix, the name rule, the number rule, the torso closing rows, and the edge rule open. | Section 4.2, C1 to C11. |
| 3 | "The stub text of the present `fit.md` fails" cannot read the real file after Green. | An inline fixture with a SHA-256 pin (G1). |
| 4 | Phase 2 T1 asks for "the three head radii of the built base within 1e-6". The built head is a smooth union and the mesh detail is 0.005, so no probe reaches 1e-6. | Compare `RIVEN.head` to `fit.md` within 1e-6. Probe the built crown with `sdf.raycast` within 1e-4. Keep the mesh crown at 0.005. |
| 5 | Phase 2 T1 compares "the torso revolve profile". The plan does not say if the table holds the two closing rows of radius 0. | The table holds them (N12 and O4 enforce it). |
| 6 | Phase 2 T4 `--pack` cases need `out/riven-lands/avatar-base/`, which Git ignores. | A temp tree with a copied script. |
| 7 | Phase 2 T5 checks 128 x 128 for the 8 direction files only. | Check by the 8 names. |
| 8 | Phase 3 T1 runs `--wear iron-helmet --pack riven-lands`. The Riven `iron-helmet` exists only after T3. | Settled in section 6. The end-to-end worker rows with the real piece move to `tests/riven-fit-proof.test.ts` (FP-10, T3 Red). T1 keeps the in-process rows, the `structuredClone` row, and CLI worker rows on a fixture piece in a temp tree (EQ-W4, EQ-X6 to EQ-X8). |
| 9 | Phase 3 has no row for a `sockets.ts` link that leaves the pack folder. | Settled in section 6. Rows EQ-L4, EQ-L5, and EQ-X2 refuse the link before any import, with the link text of the pack guard (I5). Row EQ-L7 refuses a bad pack id. |
| 10 | The spec gives no rule for the socket points `at` and `turns` of 10 of the 11 Riven sockets. Only the head socket and the joints have a check. | Settled in section 6.4. Each `at` derives from a row of `fit.md` (head center, torso hem, shoulder, torso top, wrist, narrowest torso row, ankle, grip), checked by EQ-A1 and EQ-D1. The shield point is the wrist plus 1.6 times the chibi offset within 0.005 m, with ground and chin clearances in its measured reason (EQ-A11, AN-8). The turns, `mirror`, and `hides` equal the chibi socket (EQ-S1). |
| 11 | G2 to G4 have no record schema. | Section 9. |
| 12 | TD-43: the `ux-browser-review` role gate fails for asset or PNG changes while `PROJECT_DEV_URL` is unset. Phases 2 to 4 trigger it. | The PM recorded the gap on 2026-11-22. Browser review does not apply. |
| 13 | The full suite is red at the base (one foreign test). The plan rule "the full suite passes" cannot hold. | The B0 rule of section 3. |
| 14 | The plan names `portParity` but no signature, no file, and no owner. | The Red role writes `tests/helpers/port-parity.ts` with `portParity(chibi, riven, allowed?)` (section 6.7). The Green role writes only `packs/riven-lands/PORTING.md`. |
| 15 | The plan says "a `--wear` build of a non-equip asset does not load a table". The words do not say which build. | A build of a non-equip asset without `--wear` loads no table (EQ-X3). A build with `--wear` loads the table once (EQ-X6, EQ-X7). |
| 16 | The plan names the columns of the anchors table but no heading and no grammar. | Section 6.6, rules A1 to A9. |
| 17 | The plan words "display scale 0.65" and "display scale 1.40" name no column. | They are worn scales (rule A9). The fixture cases edit the `Worn scales` cell. |
| 18 | `src/pack.ts` has no field for the `sockets.ts` path. A new field breaks the 11-key pin of `tests/pack.test.ts`. | `socketTableOf` builds the path from the pack id and `rootDir` after `checkPackId`. `src/pack.ts` and `src/index.ts` stay unchanged (I4). |
| 19 | `docs/pack-layout.md` and `docs/equipment-parts.md` do not list `sockets.ts` or `PORTING.md`. The plan does not change them in Phase 3. | The Phase 5 A11 scan covers `docs/pack-layout.md`. The closeout of Phase 3 lists both documents as a follow-up (section 6.10). |
| 20 | The owner has not answered the five knight exceptions of spec FR-8. The plan forbids an exception without the owner decision. | The orchestrator accepts the five as written and records them as an owner-pending default in `plan.md` (J1). The tests pin exactly the five in one list (J2). A reversal is a Red change (J3). |
| 21 | `portParity` does not compare `equip.hold` (ADV3-F1). The helper is frozen since `4116ed27`. | Phase 4 Red leaves the helper frozen. No Riven knight or goblin source declares `hold`. KN-G1 fails if a Riven top-level source declares it, so ADV3-F1 cannot pass silently. |
| 22 | The plan names the reviewer files `review-<name>-r<n>.json`. The prerequisite checker maps a file name that starts with `review-a` to Review A, so `review-avatar-base-r1.json` would count as a Review A result. | The files are `g5-<name>-r<n>.json` (G5-R2). The orchestrator records the name change in the plan. |
| 23 | The heavy rows need one build for each file. Rule 4.4 forbids a real read in `beforeAll`, because a failing `beforeAll` hides the Red state. | A `once` promise, called inside each `it` (J9). |
| 24 | Every input of T4 exists at the role base, so its test cannot be red for a real reason. | T4 is a proof file. It passes at its first commit. Mutations M54 to M57 carry the falsifiability. The mid-red role gate cannot apply, as in Phase 2 Task 3 (the orchestrator option a). |
| 25 | Plan T1 compares "the joints `hips`, `head`, and `ankle`". `ankle` is not a bone. | `foot.L` equals `RIVEN.ankle`, and `foot.R` equals its mirror (KN-10). |
| 26 | The plan gives the goblin height range but no rule for the held dagger. | The height counts every body except the bodies rigid on `dagger`. The ears and the tuft count (GB-7a). |
| 27 | The spec names the table `RIVEN_GOBLIN` but no shape. | `RIVEN_GOBLIN.joints` maps each of the 21 bone names to its rest `at` (J6, GB-9). |
| 28 | Plan T2 asks for an empty `git diff` of the chibi goblin files. A test cannot know `phase_base_sha`. | A gate command (Green gate item 6), not a test row. |
| 29 | The five exceptions name no body. The kind adds `undershirt`, `pants`, and `shoes`. | The knight turns them off and keeps the chibi body names (J4). An extra body needs the owner. |
| 30 | The T4 builds use vertex colors, so the GLBs have no tint mask, and the composer skips the tint shader. | `tintScales` on the GLB `forgeVariants` table proves the tints rule (CP-6, CP-7). The textured path stays with `riven_game_skin_20261009`. |
| 31 | The plan does not say what happens when a G5 card cannot be built. | No card, no rating, no round, and never a pass (G5-R8). |
| 32 | `scripts/record-reviews.py` zips the scores with 11 keys and drops a short or long list without an error. | The G5 check needs 11 scores in each reviewer JSON and 11 keys in `reviews.json` (section 7.5). |
| 33 | The plan does not say how long a G5 rating stays valid. | A rating holds for the commit that built its card. A later source change needs a new round (G5-R6). |

## 11. Artifact tests, live tests, fixtures, and red windows

An artifact test proves a property of a file: a table, a document, a record. A live test builds or runs something. The plan text is evidence only when it quotes a command, an exit code, and labeled counts.

| Phase | Artifact and document tests | Live behavior tests | Fixtures and mocks | Red window |
| --- | --- | --- | --- | --- |
| 1 | All cases of section 4.3. They prove a table. | None. | Inline text. The golden table `GOOD`. The stub text, pinned by SHA-256. No mock. | The 15 real cases, from the Red commit to the Green commit. |
| 2 | `fit.md` equality, option names, document scans. | In-process build (`collectBodies`, `buildAsset`), `checkGround`, `./forge check`, `animate`, `sprites`, `all`. Gates G2 to G4. | A temp tree with a copied script for `--pack` rows. A fixture clip that sinks 0.03 m. | Each task, from its Red commit to its Green commit. The foreign preset row stays red in B0. |
| 3 | The chibi pin (EQ-P rows), the `fit.md` anchors table (AN rows), `PORTING.md` rows (PP-D rows), and the `portParity` fixture rows. | `resolveEquip`, `validateEquip`, `wearAsset`, `checkEquip`, `buildAsset`, worker runs with `FORGE_WORKERS=1` and `2` (EQ-X6 to EQ-X8, FP-10), `./forge check`, and the GLB byte proof of section 6.3. | A `vi.fn` loader for `socketTableOf`. A temp-root pack tree (`writePack` in `tests/pack.test.ts` is the precedent). A temp tree with a copy of `src/` for CLI rows (`getTree` in `tests/preset-colour.test.ts`). `vi.doMock` of the Riven kind module (EQ-D1). The pin JSON. | Each task, from its Red commit to its Green commit. `tests/equip.test.ts` and the `[pin]` rows stay green in every window. |
| 4 | The G5 check of section 7.5 (reviewer JSON, round records, `reviews.json`). The `PORTING.md` rows (PP-D) after each addition. The allowance list of `tests/helpers/riven-port-allowances.ts`. | `portParity` on the real knight and goblin (`collectBodies`), one in-process build for each source (`textureSize: 0`), `./forge check` and `./forge render --fast` (command checks), `composeAvatar` on three GLBs loaded with `GLTFLoader`. Gate G5 on cards from `./forge all`. | Proxy definitions that inject one change into the real knight or goblin (KN-N, GB-N). A fixture source with `equip.hold` (KN-F1). GLBs that the T4 test builds with the Riven table. No avatar pack exists. No mock of the composer. | T1 and T2, each from its Red commit to its Green commit. T4 has none. T3 has no test. |
| 5 | All checks. | None. | None. | None. |

## 12. Phase base

The orchestrator captures the immutable `phase_base_sha` of Phase 1 at one point. The point is after the strategy commit and after the log commit. It is before the Red role writes its first line.

The value is `git rev-parse HEAD` at that point. This check must exit 0: `git merge-base --is-ancestor $(git log -1 --format=%H -- measure/tracks/riven_base_character_20261009/test-strategy.md) <phase_base_sha>`.

This file names no phase base SHA, because a SHA from before the strategy commit is not the phase base.

Phases 2 to 5 follow the same rule. The orchestrator captures the value after the closeout commit of the previous phase and after the refresh commit of this file. It captures it before the Red role of that phase writes its first line.

Phase 3 capture point. The refresh commit of Phase 3 holds this file and the files `strategy-p3-<short-head>.json` and `strategy-p3-<short-head>.log`. The orchestrator captures `phase_base_sha` of Phase 3 as `git rev-parse HEAD` after that commit, and after any later commit of the strategy log. It captures the value before the Red role of Task 1 writes its first line. The Red role of Task 1 writes the chibi pin (section 6.3) first, and commits it before any `src/` edit. The value must be a descendant of the refresh commit. This check must exit 0: `git merge-base --is-ancestor <refresh_commit> <phase_base_sha>`. This file names no SHA for it.

Phase 4 capture point. The refresh commit of Phase 4 holds this file and the files `strategy-p4-bf4f66b.json` and `strategy-p4-bf4f66b.log`. The orchestrator then commits the owner-pending default of the five knight exceptions in `plan.md` (J1) and the file name change of G5-R2. It captures `phase_base_sha` of Phase 4 as `git rev-parse HEAD` after that plan commit, and after any later commit of the strategy log. It captures the value before the Red role of Task 1 writes its first line. The value must be a descendant of the refresh commit. This check must exit 0: `git merge-base --is-ancestor <refresh_commit> <phase_base_sha>`. The B0 reuse diff of section 7.11 runs from `fbbf8115` to that value. This file names no SHA for it.
