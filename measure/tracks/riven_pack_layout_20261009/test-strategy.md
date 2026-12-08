# Test strategy: Riven pack layout (stage 1)

Track: `riven_pack_layout_20261009`. Phases: P1 "Phase 1: Contract", P2 "Phase 2: Implement", P3 "Phase 3: Verify and close".
Revision 1 (role base `be4b351f`) covered Phase 1. Revision 2 (role base `06d15c4d`) refreshes Phase 2.
Phase 1 is accepted: gate PASS on 2026-12-08 at `0c206f06` (`measure/runs/riven_pack_layout_20261009/phase-acceptance-p1-0c206f06.json`).
Sections 5 to 9 and 18 hold the Phase 1 record. Sections 1 to 4, 10 to 17, and 19 to 23 govern Phase 2.
Section 17 names the phase base point.

## 1. Inputs and facts

- Read: `measure/index.md`, `measure/workflow.md`, `measure/lessons-learned.md`, `spec.md`, `plan.md`, `docs/pack-layout.md`,
  `tests/pack.test.ts`, the Phase 1 reviews (`review-a-f026a198.json`, `review-a-0c206f06.json`, `review-c-0c206f06.json`),
  `phase-acceptance-p1-0c206f06.json`, `src/pipeline.ts`, `src/cli/forge.ts`, `scripts/part-check.mjs`, and `measure/tools/common.mjs`.
- Gap: `measure/anti-patterns.md` does not exist in this repository. This strategy uses the canonical list at
  `/home/daniebo/Desktop/measure/measure/anti-patterns.md` (A2 to A11; A1 and A8 are retired).
- Fact: Phase 1 produced the Red. `tests/pack.test.ts` holds 61 rows. `measure/tests/measure-tools.node.mjs` holds 16 tests.
  SHA-256 of `tests/pack.test.ts` is `94a860298e549b3f96b4f9836220afbadbcc87b5c495551fa71d35cd2257bedb`.
  SHA-256 of `measure/tests/measure-tools.node.mjs` is `092eba510f0fe4fbae58cbe4e4475e3f9a9b7f6675106784579b954bb830f127`.
  Both values equal `plan.md` and the phase acceptance. This role re-measured both on 2026-12-08.
- Fact (measured by this role at `06d15c4d` with a JSON reporter): vitest prints `Tests  59 failed | 2 passed (61)`.
  The 59 failures split into `red_import_fail=51` (the lazy import of `../src/pack.js` fails) and `red_assert_fail=8`
  (PACK-16, PACK-16b, PACK-17a to PACK-17f fail at a CLI assertion). `red_other_fail=0`. The two passing rows are PACK-19a and PACK-19b.
- Fact (measured): the node test prints `tests 16`, `pass 7`, `fail 9`, `skipped 0`, `todo 0`.
- Fact: `src/pack.ts` and the folder `packs/` do not exist at the start of this revision.
- Fact (measured): `tsc --noEmit --pretty false` exits 2 with 55 errors in 17 files. TD-35 recorded 38 errors in 13 files on 2026-11-21.
  Foreign tracks added the difference (`tests/storytime-faces-r2-guards.test.ts` 13, `tests/primary-covers-muse.test.ts` 2,
  `tests/games/typing-duel/rules.test.ts` 1, `tests/games/typing-duel/bot.test.ts` 1). Owned files have 0 errors (`tsc_owned_errors=0`).
- Fact (measured): `src/cli/forge.ts` is the only importer of `src/pipeline.ts`. It is the only caller of `listAssets`, `assetPath`,
  and `checkDefinition`. `measure/tools/common.mjs` and `measure/tools/doctor.mjs` are the only readers of `measure/scope-map.tsv`.
- Fact (measured): no `--pack` token and no `FORGE_PACK` name exist in `src`, `scripts`, `tests`, or `measure/tools`
  outside `tests/pack.test.ts`. The environment has no `FORGE_PACK` variable.
- Fact: the shared checkout holds foreign Red tests (Typing Duel Phase 2, commit `a813de57`). The full suite has foreign failures in this phase.
- Fact: `.github/workflows/measure.yml` runs the measure node test on every push. A pushed Red state turns CI red.
  Do not push before the Phase 2 Green commit.
- Fact: `out/_part-baseline/rogue/` already holds a stale textured baseline from 2026-10-01. The plan task 1 replaces it with a fast build.
- Terms: a "row" is one `it` or `test` block. A "check" is one shell command with a labeled result.
  The "Green role" implements Phase 2. The "orchestrator" runs the roles.

## 2. Phase shape

Phase 1 (accepted): T1 `docs/pack-layout.md`, T2 `tests/pack.test.ts`, T3 `measure/tests/measure-tools.node.mjs`. Evidence is in `plan.md`.

Phase 2 has ten plan tasks. Each task has one commit and explicit paths.

| Task | Kind | Files | Evidence |
| --- | --- | --- | --- |
| 1 Rogue baseline | Live behavior | `out/_part-baseline/rogue/` | RB-1 |
| 2 `src/pack.ts` | Live behavior | `src/pack.ts` | Rows (section 7). SYM-1, RFF-1, CYC-1, ROOT-1, SR-1 |
| 3 `src/pipeline.ts` | Live behavior | `src/pipeline.ts` | Rows (section 7). PIPE-1, LIST-1 |
| 4 `src/cli/forge.ts` | Live behavior | `src/cli/forge.ts` | Rows (section 7). F5-a, F5-b, HELP-1, CLI-1, CLI-3 |
| 5 `tsconfig.json` | Artifact | `tsconfig.json` | SC-4 and the typecheck rule |
| 6 Scaffold | Artifact | `packs/riven-lands/*` | SC-1, SC-3 |
| 7 `pack-smoke` | Live behavior | `packs/riven-lands/assets/pack-smoke.ts` | SC-2, CLI-3, rows PACK-16b, 17b, 17c, 17e, 17f |
| 8 Scope column | Live behavior | `measure/scope-map.tsv`, `measure/tools/common.mjs`, `measure/tools/doctor.mjs` | MT rows. SM-1, INV-1, INV-2 |
| 9 Tools | Live behavior and artifact | eight scripts and three guards | G-1 to G-3, INJ-1, INH-1, DEF-1 |
| 10 Green gate | Gate | none | `GREEN_TEST_COMMAND`, F6-1, F6-2, FROZEN-1 |

Phase 2 has no Red role. The plan has no Phase 2 Red task. The two Phase 1 test files are the Red.
The Green role runs `RED_TEST_COMMAND` once at the start to show the same failing set (section 4). Then it writes production code only.
The Green role must not edit a test file. A wrong row goes back to the orchestrator.
The orchestrator then starts a new Red round, and the plan records new SHA-256 values (section 12).

## 3. Commands

`RED_TEST_COMMAND` and `GREEN_TEST_COMMAND` use the same string. The two test runners differ, so one string runs both.
The string prints one labeled line, `vitest_exit=<n> measure_exit=<n>`, and exits 0 only when both runners exit 0.
The phase acceptance ran this exact string at the Phase 1 end. It printed `vitest_exit=1 measure_exit=1`.

```bash
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/pack.test.ts; a=$?; node --test measure/tests/measure-tools.node.mjs; b=$?; echo "vitest_exit=$a measure_exit=$b"; [ "$a" -eq 0 ] && [ "$b" -eq 0 ]'
```

Expected at Green: `vitest_exit=0 measure_exit=0`, exit 0, `Test Files  1 passed (1)`, `Tests  61 passed (61)`,
`ℹ tests 16`, `ℹ pass 16`, `ℹ fail 0`, `ℹ skipped 0`, and `ℹ todo 0`.
Exit 75 means the lock is busy. Record `lock wait`, wait, and retry the same command.

Other commands:

| Name | Command |
| --- | --- |
| `PROJECT_LINT` | `./measure/doctor.sh --structural-only` |
| `PROJECT_CHECKS` | `node measure/tools/generate.mjs --check` |
| `PROJECT_TESTS` | `node node_modules/vitest/vitest.mjs run --maxWorkers=1`, through heavy-run |
| `JSON_RUN` | `HEAVY_MIN_AVAIL_MB=1500 bash <heavy-run.sh> -c 'node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/pack.test.ts --reporter=json --outputFile=/tmp/opencode/riven-p2-<tag>.json'`. The tag is `red` or `green`. The run exits non-zero at Red. |
| `TSC_RUN` | `HEAVY_MIN_AVAIL_MB=1500 bash <heavy-run.sh> -c 'node node_modules/typescript/bin/tsc --noEmit --pretty false > /tmp/opencode/riven-p2-tsc-<tag>.txt 2>&1; echo "tsc_exit=$?"'`. The tag is `before` or `after`. |

`<heavy-run.sh>` is `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh`. Every scratch file goes under `/tmp/opencode/`, never in the repository.

`P2_PATHS` is the list of paths that Phase 2 edits:
`src/pack.ts src/pipeline.ts src/cli/forge.ts tsconfig.json packs measure/scope-map.tsv measure/tools/common.mjs measure/tools/doctor.mjs
scripts/part-check.mjs scripts/mesh-same.mjs scripts/review-cards.py scripts/record-reviews.py scripts/set-review.mjs
scripts/commit-review-entry.mjs scripts/character-review.mjs scripts/asset-preview.mjs scripts/avatar-pack.ts scripts/avatar-price.ts scripts/rpg-skin.ts`.

## 4. Gates per phase

| Phase | Red gate | Green gate | Closeout gate |
| --- | --- | --- | --- |
| P1 | Passed on 2026-12-08. | Passed (DOC-01 to DOC-08, PROD-1, `PROJECT_LINT`, `PROJECT_CHECKS`). | Passed. The plan records both SHA-256 values and `rows_total=61`. |
| P2 | No new Red. The Green role runs `RED_TEST_COMMAND` after RB-1 and before the first `src/` edit. Expected: `vitest_exit=1 measure_exit=1`, a `Tests` line with 59 failed and 2 passed of 61, `ℹ pass 7`, and `ℹ fail 9`. The `JSON_RUN` tagged `red` shows `red_import_fail=51 red_assert_fail=8`. | `GREEN_TEST_COMMAND` exits 0 with the labeled counts of section 3. The two test files keep their SHA-256 values. F6-1 exits 0. F5-a and F5-b pass. MUT-1 to MUT-3 exit 0. The checks of sections 16 and 21 pass. The typecheck rule holds. | `./measure/generate.sh`, then `PROJECT_LINT` and `PROJECT_CHECKS` exit 0. `PROJECT_TESTS` has `owned_failures=0` (section 12). DOC-01 to DOC-08 print no failure line. DOC-09 prints `doc_missing_paths=0`. IMP-1 to IMP-3 pass. FROZEN-1 prints `frozen_changed=0`. |
| P3 | None. P3 verifies. | The plan cases TM-01 to TM-08, PACK-E10, PACK-E12, and `forge check` pass. The rogue compare prints PASS. | `PROJECT_TESTS` exits 0 or has only labeled foreign failures. `reviews.json` is back to `{}` plus one newline. The `[b]` deletion line stays open. `./measure/generate.sh` then `./measure/doctor.sh` exit 0. |

## 5. Task 1 checks: the contract text (Phase 1 record)

Phase 1 passed these checks. The Phase 2 closeout reruns DOC-01 to DOC-08 unchanged, because Phase 2 edits no document (FROZEN-1).
At the Phase 2 closeout `tree_parts_lines=3` (one stage 1 line and two stage 2 lines; measured 3 at `0c206f06`).
The checks read `docs/pack-layout.md`. Every check prints a `MISSING` or `FAIL` line when it fails.

| Id | What it proves |
| --- | --- |
| DOC-01 | Five anchored headings exist: `Source pack terms`, `Manifest schema`, `Pack resolution`, `Output paths`, `Parts and imports`. |
| DOC-02 | The term section names the source pack and the three other pack meanings, each with its anchor. |
| DOC-03 | The schema section names the five keys, the built-in record values, and the Riven values. |
| DOC-04 | The resolution section lists `--pack`, then `FORGE_PACK`, then the default, in that order of first mention. |
| DOC-05 | F19: the resolution section names the three reserved ids. |
| DOC-06 | The output section states both path forms. |
| DOC-07 | The layout tree holds a parts line for each of the two packs and never at pack level. The three import forms exist. The wrong path is absent. |
| DOC-08 | The text claims no finished stage (A6). Each backticked path exists, or the allowlist names it (A11). |

```bash
D=docs/pack-layout.md
sec() { awk -v h="$1" '/^## /{p=(index($0,h)>0)} p' "$D"; }

echo "--- DOC-01"
for s in "Source pack terms" "Manifest schema" "Pack resolution" "Output paths" "Parts and imports"; do
  grep -E "^## .*${s}" "$D" >/dev/null || echo "MISSING HEADING: ${s}"
done

echo "--- DOC-02"
for t in "APK model pack" "2D sprite pack" "avatar pack" modelPackSchema 'demo/public/packs/' \
  primary-chibi-2d secondary-riven-2d 'out/packs/avatar/'; do
  sec "Source pack terms" | grep -F -- "$t" >/dev/null || echo "MISSING TERM: $t"
done

echo "--- DOC-03"
for k in '`id`' '`audience`' '`baseCharacter`' '`fitContractPath`' '`spritePackId`' avatar-base \
  docs/equipment-fit.md primary-chibi-2d humanoid-kind secondary-riven-2d; do
  sec "Manifest schema" | grep -F -- "$k" >/dev/null || echo "MISSING KEY: $k"
done

echo "--- DOC-04"
sec "Pack resolution" | node -e '
const t = require("node:fs").readFileSync(0, "utf8");
const i = ["--pack", "FORGE_PACK", "chibi-quest"].map((s) => t.indexOf(s));
const ok = i.every((n) => n >= 0) && i[0] < i[1] && i[1] < i[2];
console.log("order_ok=" + (ok ? 1 : 0));
process.exit(ok ? 0 : 1);'

echo "--- DOC-05"
for t in '`packs`' '`preview`' '`review`'; do
  sec "Pack resolution" | grep -F -- "$t" >/dev/null || echo "MISSING RESERVED: $t"
done

echo "--- DOC-06"
for t in 'out/<name>/' 'out/<pack>/<name>/'; do
  sec "Output paths" | grep -F -- "$t" >/dev/null || echo "MISSING OUTPUT FORM: $t"
done

echo "--- DOC-07"
echo "tree_parts_lines=$(sec 'Proposed layout' | awk '/^```/{f=!f; next} f && /parts\//' | wc -l)"
sec 'Proposed layout' | grep -nE '^    parts/' && echo "FAIL: parts at pack level"
grep -n 'packs/riven-lands/parts/' "$D" && echo "FAIL: wrong parts path"
for t in './parts/<part>.js' '../../../assets/parts/<part>.js' '../packs/riven-lands/assets/parts/<part>.js'; do
  sec "Parts and imports" | grep -F -- "$t" >/dev/null || echo "MISSING IMPORT FORM: $t"
done

echo "--- DOC-08"
grep -niE 'stage 1 (is )?(done|complete)' "$D" && echo "FAIL: stage 1 claimed done"
grep -oE '`[^`]+`' "$D" | tr -d '`' | grep -E '^[A-Za-z0-9_.-]+/[A-Za-z0-9_./-]+$' | sort -u |
  while read -r p; do
    case "$p" in ../*|*/../*) continue ;; esac
    case "$p" in advantage-forge/assets/x.ts|packs/chibi-quest/|packs/riven-lands/*|src/pack.ts) continue ;; esac
    [ -e "$p" ] || echo "MISSING PATH: $p"
  done
```

Expected output: no line that starts with `MISSING` or `FAIL`, `order_ok=1`, and `tree_parts_lines` of 3.
Falsifier: any of those lines, or a tree with `parts/` at pack level.

The path allowlist of DOC-08 kept the Phase 2 paths because they did not exist in Phase 1. DOC-09 is the strict scan for the Phase 2 closeout:

```bash
D=docs/pack-layout.md
grep -oE '`[^`]+`' "$D" | tr -d '`' | grep -E '^[A-Za-z0-9_.-]+/[A-Za-z0-9_./-]+$' | sort -u |
  while read -r p; do
    case "$p" in ../*|*/../*) continue ;; esac
    case "$p" in advantage-forge/assets/x.ts|packs/chibi-quest/) continue ;; esac
    [ -e "$p" ] || echo "MISSING PATH: $p"
  done > /tmp/opencode/riven-p2-doc09.txt
echo "doc_missing_paths=$(grep -c '^MISSING PATH' /tmp/opencode/riven-p2-doc09.txt)"
```

Expected at the Phase 2 closeout: `doc_missing_paths=0`. Measured today: `doc_missing_paths=11` (`packs/riven-lands/`, nine paths under it, and `src/pack.ts`).
The check can fail, so it is evidence. Each of the 11 paths comes from Phase 2 tasks 2, 6, and 7.

## 6. Spec deltas and derived text

| Id | Item | Status at `06d15c4d` |
| --- | --- | --- |
| F18 | FR-6 says fourteen tools and the `forge check` command. | Folded (spec FR-6, D9). |
| F19 | `RESERVED_PACK_IDS` holds `packs`, `preview`, and `review`. The message is `Invalid source pack id '<id>': '<id>' is reserved for the out/<id>/ folder.` | Folded (spec FR-2, D8; plan PACK-09 line). Rows PACK-09a to 09d. |
| F20 | The `list` branch at `src/cli/forge.ts:172-175` runs before `assetPath` and needs the pack. | Open for the Green role. Row PACK-17f. Resolve the pack after the command check and before every branch that uses the pack, `list` included. |
| Derived 1 | Bad scope header text. | Pinned in MT-02: `measure/scope-map.tsv: header must be kind, source_id, source_path, pack, track_id`. |
| Derived 2 | `Known assets: (none).` for an empty pack. | Pinned in PACK-15. |
| Derived 3 | The duplicate row text includes the pack id. | Pinned in MT-04a. |
| Derived 4 | Schema errors have the prefix `Invalid pack.json at packs/<id>/pack.json: `. | Pinned up to the colon and space. The zod message is free. |
| Unpinned 1 | `rootDir` of a non-default pack. | The rows assert PACK-01b only for the default pack. The Green role sets `rootDir` to the repository root. |
| Unpinned 2 | Whether `asset_sources` lists `parts/` and `_` files. | MT-05 asserts the count only. |
| Unpinned 3 | The error order for an unknown command with a bad `--pack`. | Not pinned. The adversarial role records the result. |
| Default 1 | A folder `packs/chibi-quest/` with a manifest. | PACK-20e pins one entry in the known list. |

## 7. Row map of the Red (the test file is the contract)

The test file at SHA-256 `94a86029…` is the contract. The exact texts are in `docs/pack-layout.md` (CLI contract) and in the rows.
The Phase 1 row table of revision 1 is replaced by this map. Where the two differ, the test file wins.

| Rows | Count | Red kind | Turns green after |
| --- | --- | --- | --- |
| PACK-01, 01b, 02, 02b, 03, 04, 05, 06, 07 | 9 | import | Task 2 |
| PACK-08 (eight ids) | 8 | import | Task 2 |
| PACK-09a, 09b, 09c, 09d | 4 | import | Task 2 |
| PACK-10, 11, 12, 14 | 4 | import | Task 2 |
| PACK-13a to 13k | 11 | import | Task 2 |
| PACK-18a to 18f | 6 | import | Task 2 |
| PACK-20a to 20e | 5 | import | Task 2 |
| PACK-15, 15b, 19c, 19d | 4 | import | Tasks 2 and 3 |
| PACK-19a, 19b | 2 | pass | Stay green after every task (characterization rows) |
| PACK-16, 17a, 17d | 3 | CLI assertion | Task 4 |
| PACK-16b, 17b, 17c, 17e, 17f | 5 | CLI assertion | Tasks 4, 6, and 7 (they read the real `packs/riven-lands/` folder) |

Counts: 9 + 8 + 4 + 4 + 11 + 6 + 5 + 4 = 51 import rows. 3 + 5 = 8 CLI rows. 2 passing rows. Total 61.

Checkpoint prediction after each task (a prediction from the map, not a gate; a deviation needs a one-line note in the log):

| After task | Rows failed | Rows passed | Rows still red |
| --- | --- | --- | --- |
| 2 | 12 | 49 | PACK-15, 15b, 19c, 19d and the eight CLI rows |
| 3 | 8 | 53 | The eight CLI rows |
| 4 | 5 | 56 | PACK-16b, 17b, 17c, 17e, 17f |
| 6 | 1 | 60 | PACK-17f |
| 7 | 0 | 61 | None |

Node rows MT-00 to MT-05 (nine failing tests) turn green after Task 8. The node file imports only `../tools/common.mjs` and `node:*`.
The pins that bind Task 8 are in the file: the five-column header, the five-values row error, the duplicate line with the pack id,
the `unknown source pack <id>` line, the `missing asset row for props/torch` line, and the `source_pack_counts` shape.
The rows PACK-16b, 17b, 17c, 17e, and 17f are the only rows that read the real repository `packs/` folder.
PACK-17f asserts `pack-smoke` and `rogue` only. It never counts the whole Riven list, because later tracks add assets.

## 8. Phase 1 record: the measure rows

The node file holds the present seven tests and nine new or changed tests: MT-00, MT-01, MT-02, MT-03, MT-04a to MT-04d, and MT-05.
MT-00 is the present scope test with the five-column header. Fixture manifests hold the text `not json`.
The doctor and `facts` must read no manifest content. The file has no `skip` and no `todo` option.

## 9. Red state record (accepted)

Vitest, file `tests/pack.test.ts`: `Test Files  1 failed (1)`, `Tests  59 failed | 2 passed (61)`, `rows_total=61`, `pack_ids_failing=20`.
The two passing rows are PACK-19a and PACK-19b. No row is skipped or todo.
The failure kinds are `red_import_fail=51` and `red_assert_fail=8` (section 1).

Node test, file `measure/tests/measure-tools.node.mjs`: `ℹ tests 16`, `ℹ pass 7`, `ℹ fail 9`, `ℹ skipped 0`, `ℹ todo 0`, `mt_ids_failing=6`.
The combined command prints `vitest_exit=1 measure_exit=1` and exits non-zero.

## 10. Fixtures, mocks, and live proof

- No mocks. The resolver rows use real temporary folders. The measure rows use real temporary roots and spawn the real doctor.
  The CLI rows spawn the real `./forge`.
- The CLI rows read the real repository `packs/` folder. They write nothing.
- Live proof of the loader and the output path comes from Task 7 (`./forge list --pack riven-lands`,
  `./forge render pack-smoke --pack riven-lands --fast`) and from Phase 3.
- The temp copy recipe serves F5-b (manifest case), MUT-1 to MUT-3, IMP-1 to IMP-3, and the adversarial role.
  A mutation never edits the real tree. The copy shares `node_modules` through a link. The recipe ran on 2026-12-08 and gave the same
  `./forge check rogue` output as the real tree:

```bash
mkcopy() {
  M=$(mktemp -d /tmp/opencode/forge-mut-XXXXXX) || return 1
  rsync -a --include='/src/***' --include='/assets/***' --include='/packs/***' --include='/tests/' \
    --include='/tests/pack.test.ts' --include='/forge' --include='/package.json' --include='/tsconfig.json' \
    --include='/vitest.config.ts' --include='/render.html' --exclude='*' ./ "$M"/ &&
    ln -s "$PWD/node_modules" "$M/node_modules" && echo "$M"
}
rmcopy() { case "$1" in /tmp/opencode/forge-mut-*) rm -rf "$1" ;; esac; }
```

- No network call, no browser, and no paid call run in Phase 2. `./forge render pack-smoke --pack riven-lands --fast` starts a headless
  browser inside the CLI. That is the live proof of the loader and not a browser review.

## 11. Architecture guardrails and changed-contract risk

- One resolver. `src/pack.ts` holds the schema, the resolver, `findRepoRoot`, and `removeFlatFolder`. SR-1 proves that no other file
  reads `FORGE_PACK` and that no copy of `findRoot` remains.
- `src/pack.ts` must not import `./pipeline.js` or `./cli/`, because `src/pipeline.ts` imports `src/pack.ts`. CYC-1 checks this.
- `src/pipeline.ts` keeps `ROOT`, `ASSET_DIR`, and `OUT_DIR`. The default call keeps today's result. The Green role lists the callers
  of the three exports and of `listAssets`, `assetPath`, and `checkDefinition` before it edits. Section 1 names them: `src/cli/forge.ts` only.
- `removeFlatFolder` moves from a private function to an export. It deletes a folder recursively. PACK-18a to 18f pin the guard.
  RFF-1 proves that the function body is unchanged.
- `readScopeMap`, `mapForId`, and `facts` change a shared contract. The readers are `measure/tools/common.mjs` and
  `measure/tools/doctor.mjs` (SM-1). `measure/generated/asset-inventory.json` gains keys. `node measure/tools/generate.mjs --check` is the drift check (A10).
- The tsconfig change adds `packs` to the typecheck. `packs/riven-lands/assets/pack-smoke.ts` must compile with 0 errors.
- The eight in-scope scripts call `./forge pack-paths` with an argument array, never a shell string. A `--pack` value in a shell string
  is an injection path. INJ-1 and DEF-1 check this.
- `FORGE_DEBUG=1` makes `phase('cli start')` print to stdout. It would precede the JSON of `pack-paths`. Section 14 lists it as an adversarial candidate.
- Shared checkout rules: commit explicit paths only. Never run `git stash`, `reset`, or `checkout` outside the own file.
  No probe or fixture writes to a production `out/` path. Task 1 is the one allowed write (`out/rogue/` and `out/_part-baseline/rogue/`).

## 12. The aggregate suite

- `tests/pack.test.ts` matches `vitest.config.ts` (`tests/**/*.test.ts`). The full suite is red from the Red commit
  until the Phase 2 Green commit. After Green, this track owns no failure.
- The Phase 2 gates run the targeted files first. The full suite runs through heavy-run at the Phase 2 closeout and in Phase 3.
  Its failures split into owned and foreign. Both counts carry a label:
  `owned_failures=<n> foreign_failures=<m> foreign_files=<list>`. A foreign file is a failing file outside `P2_PATHS`, the two test files, and `packs/`.
  The log names the owner track for each foreign file (`git log -1 --format=%s -- <file>`). The Typing Duel Red files are foreign.
  The gate passes when `owned_failures=0` and every foreign file has a named owner. Silence about a foreign failure fails the gate (A5).
- Green must not edit a Red row. A wrong row goes back to the Red role through the orchestrator. The plan records new SHA-256 values.

## 13. Artifact tests versus live behavior tests

- Artifact checks: DOC-01 to DOC-09, SC-1, SC-3, SC-4, SYM-1 (type exports), RFF-1, CYC-1, SR-1, F5-a, HELP-1, DEF-1, SM-1, FROZEN-1,
  and G-1 to G-3 when they read source text. They prove that text exists. They do not prove behavior.
- Live behavior: PACK-01 to PACK-20 (real functions on a real file system; PACK-16 and PACK-17 run a real process), MT-00 to MT-05,
  ROOT-1, F5-b, F6-1, F6-2, MUT-1 to MUT-3, INJ-1, INH-1, IMP-1 to IMP-3, CLI-1, CLI-3, LIST-1, SC-2, INV-1, INV-2.
- Live proof on the real repository: SC-2, INV-1, INV-2, the Phase 2 `list` and `render` commands, and TM-01 to TM-08.
- PACK-19a and PACK-19b are characterization rows. They guard the default behavior and pass at Red by design.
- Known limit: stage 1 has no Riven equipment asset. The `avatar-base` lookup of `forge check` (same pack) has no live case. CLI-4 is a static check.

## 14. Risk and review applicability

| Phase | Risk | Reason |
| --- | --- | --- |
| P1 | medium | Accepted. Documents and tests only. |
| P2 | high | It changes the shared loader and the CLI. It moves a recursive delete. It changes a CI-checked scope table, a tsconfig include, and eight scripts. |
| P3 | medium | It verifies, but TM-04 to TM-06 write a tracked file, and the track closes a task in another track. |

| Review | P1 | P2 | P3 |
| --- | --- | --- | --- |
| Correctness review (Review A) | Done. Pass. | Yes. It audits the diff against `spec.md` and carries F5 and F6 to a verdict. | Yes. |
| Security review | No. | Yes. Targets: the pack id and `FORGE_PACK` as a path input; the manifest parser and the `JSON.parse` message (a `pack.json` link to another file echoes its first bytes); `packs/<id>` and `pack.json` symlinks; `removeFlatFolder`; the `spawnSync` and `subprocess` argument form in eight tools; the lock file `<reviewsFile>.lock` next to a tracked file. | Yes, limited. The `rm` text of the `[b]` line and the Google Task body. The track never runs the delete. |
| UX and API review (Review C) | Done. Pass. | Yes. The option form, the error texts, the exit codes, the HELP lines, the `pack-paths` JSON, and the tool usage text, against `docs/pack-layout.md` (A11). | Yes, limited. The `AGENTS.md` loop lines. |
| Adversarial testing | No. | Yes. The candidate list and the mutation table below. The role runs every mutation on a temp copy. | No. |
| Browser review | No. | No. No browser surface. | No browser. The Read of `out/riven-lands/pack-smoke/render.png` is an image look, not a browser run. |

Adversarial candidates for Phase 2. The role records the observed result for each. A result outside the spec is a finding:

| Id | Candidate | Expected |
| --- | --- | --- |
| ADV-1 | `--pack=riven-lands` (equals form) | Same as the spaced form. |
| ADV-2 | A doubled `--pack a --pack b` | `parseArgs` keeps the last value. Record the result. |
| ADV-3 | `--pack` with no value | `parseArgs` error, exit 1, no hang, no build. |
| ADV-4 | `FORGE_PACK` with a newline, a trailing space, or only spaces | Invalid id text, exit 1 (PACK-05 and PACK-08 pin the resolver). |
| ADV-5 | `packs/<id>` as a symlink to a folder outside the root, and a `pack.json` link | Record whether the resolver follows it. `removeFlatFolder` never follows a link. |
| ADV-6 | A 1 MB manifest and a manifest nested 100000 levels deep | Exit 1 with the `Invalid pack.json at ...` form in under 5 seconds. No stack trace. |
| ADV-7 | A Unicode id, a fullwidth id, an id with the character U+202E | Invalid id text. |
| ADV-8 | `sourcePackOutDir(pack, '../x')` | The function joins only. The CLI guards names with `checkAssetName`. |
| ADV-9 | `FORGE_DEBUG=1 ./forge pack-paths` | The stdout holds a `cli start` line before the JSON. Record it. Do not change `phase()` (section 19). |
| ADV-10 | A `--pack` value with shell characters in each of the eight tools | Exit 1 and the invalid id text. No file appears (INJ-1). |
| ADV-11 | `./forge check rogue --pack riven-lands` | The unknown asset text for the pack. No default fallback. |

Mutations that the rows must kill. The Green role runs the three sentinels (MUT-1 to MUT-3). The adversarial role runs the full table.

| Id | Mutation | Killing row |
| --- | --- | --- |
| MUT-1 | Environment beats `--pack` | PACK-06 |
| MUT-2 | `.strict()` removed | PACK-13a |
| MUT-3 | `removeFlatFolder` loses the parent guard | PACK-18c |
| M-04 | A falsy `--pack` value falls back to the variable (the logical-or form of the id choice) | PACK-06, PACK-08 |
| M-05 | A key optional, or `min(1)` removed | PACK-13b to 13k |
| M-06 | Folder and manifest id check removed | PACK-14 |
| M-07 | Reserved check removed, or run after the folder read | PACK-09a to 09c |
| M-08 | Id trimmed | PACK-05, PACK-08 |
| M-09 | Manifest read for explicit `chibi-quest` | PACK-03 |
| M-10 | Default listed twice, or the list sorted with the default inside | PACK-20a, PACK-20e |
| M-11 | `removeFlatFolder` follows a link or removes the root | PACK-18d to 18f |
| M-12 | Output path ignores the pack | PACK-04 |
| M-13 | `listAssets` ignores the pack or throws on a missing folder | PACK-15, PACK-15b |
| M-14 | Asset error before pack error | PACK-16 |
| M-15 | `pack-paths` prints an absolute path or extra stdout | PACK-17a |
| M-16 | `list` ignores the pack | PACK-17f |
| M-17 | The pack error comes after server creation (a late manifest read) | F5-b |
| M-18 | A wear lookup ignores the pack | CLI-3 |
| M-19 | `pack` hard-coded in `readScopeMap` | MT-01 |
| M-20 | Duplicate key without the pack | MT-04b |
| M-21 | Default coverage not filtered to `chibi-quest` | MT-04d |
| M-22 | `facts` reads a manifest, or counts a part, a `_` file, or a ghost pack | MT-05 |

## 15. Anti-pattern coverage

| Id | Phase | Defense | Falsifier |
| --- | --- | --- | --- |
| A2 consent-blind publish | none | The track publishes no case study. | None. A publish step would need a new review. |
| A3 digit-only count | P2, P3 | Every record uses labeled integers: `vitest_exit=`, `measure_exit=`, `red_import_fail=`, `import_to_pass=`, `tsc_errors_before=`, `tsc_errors_after=`, `tsc_owned_errors=`, `tsc_new_lines=`, `doc_missing_paths=`, `runtime_exports=`, `frozen_changed=`, `list_diff=`, `help_added=`, `order_ok=`, `server_started=`, `scope_readers=`, `owned_failures=`, `foreign_failures=`. Checks parse the label. | A record cites a bare digit, or a check passes on a date. |
| A4 vacuous pass | P2 | F6-1 compares row by row, so a Green with fewer or skipped rows fails (`same_titles=1`). MUT-1 to MUT-3 first show the row passing on the unmutated copy (a control), then failing by assertion. The F5-b probe has a positive control that prints `server_started=1`. The kill script rejects an import failure. | A missing row, a skipped row, a kill by import error, or a probe with no control passes the gate. |
| A5 false claim | P2, P3 | The plan quotes each command, exit code, and label. The plan says "all checks pass" only beside quoted output. A foreign failure carries a name. | A plan claim disagrees with the quoted output. |
| A6 registry overstatement | P2, P3 | DOC-08 rejects "stage 1 done". The status text changes in Phase 3 only. The `tracks.md` line stays at in progress until closeout. | A Phase 2 line claims a finished stage. |
| A7 over-broad filter | P2 | Text checks use exact strings, `grep -F`, anchored expressions, and prefix tests with a trailing space (`PACK-06 `). SR-1 matches an environment read, not the bare name. | A check passes when the text is absent but a bare word appears elsewhere. |
| A9 archived track paths | P2 | No row reads a `measure/tracks/` path. The measure rows use temporary roots. | A row hard-codes a track path. |
| A10 generated-facts drift | P2, P3 | `./measure/generate.sh` runs before `./measure/doctor.sh`. `PROJECT_CHECKS` runs at the closeout. INV-1 and INV-2 read the generated file. | `node measure/tools/generate.mjs --check` exits non-zero. |
| A11 doc-to-code drift | P2 | DOC-09 scans each backticked path. SYM-1 checks the 14 exports. HELP-1 checks the HELP lines. IMP-1 to IMP-3 run the three documented import forms. | The document cites a path, a symbol, or an import form that the repository does not hold. |

Every row and check in this strategy has a falsifier. A check that cannot fail is not evidence.

## 16. Phase 2 Green exit and closeout checks

Green exit of Phase 2:

- `GREEN_TEST_COMMAND` prints `vitest_exit=0 measure_exit=0` and exits 0, with the counts of section 3.
- `sha256sum tests/pack.test.ts measure/tests/measure-tools.node.mjs` equals the two values of section 1.
- Typecheck rule. The Green role runs `TSC_RUN` tagged `before` once, before the first `src/` edit, and tagged `after` once at the end. Then:

```bash
E='\([0-9]+,[0-9]+\): error TS'
errs() { grep -E "$E" "$1" | sed -E 's/\(.*//' | sort | uniq -c; }
B=/tmp/opencode/riven-p2-tsc-before.txt; A=/tmp/opencode/riven-p2-tsc-after.txt
echo "tsc_errors_before=$(grep -cE "$E" $B) tsc_errors_after=$(grep -cE "$E" $A)"
echo "tsc_owned_errors=$(grep -cE '^(src/pack\.ts|src/pipeline\.ts|src/cli/forge\.ts|tests/pack\.test\.ts|packs/)' $A)"
echo "tsc_new_lines=$(diff <(errs $B) <(errs $A) | grep -c '^>')"
```

  The gate is `tsc_owned_errors=0` and `tsc_new_lines=0`. The file count of an old error may fall. A foreign file may not gain an error. A foreign commit that
  adds an error between the two runs gets a label and an owner in the log. `tsc_errors_before` was 55 at `06d15c4d`. `pnpm typecheck` cannot exit 0 while TD-35 is open.
  The check can fail: on a copy of the 06d15c4d output with one added `src/pack.ts` error line and one added foreign error line, it printed `tsc_owned_errors=1 tsc_new_lines=2`.

Checks of the Phase 2 gates:

The commands of every check below are in section 23. Each command prints a labeled result.

| Id | Task | What it proves | Expected |
| --- | --- | --- | --- |
| SC-1 | 6 | `pack.json` holds the five FR-1 values. `reviews.json` is `{}` plus one newline. `avatar-catalog.tsv` equals the default header line. The four keep files exist and are empty. `fit.md` names `riven_base_character_20261009` and `docs/equipment-fit.md`. | `sc1_missing=0`. Falsifier: a `reviews.json` without the newline gives `sc1_missing=1`. |
| SC-2 | 7 | The smoke render has the FR-1 shape: name, one body, no bones, no clips, base on the ground, 0.4 m box, and non-empty `pack-smoke.glb` and `render.png`. | `sc2_ok=1`. Falsifier: an empty `render.png` or a size of 0.5 gives `sc2_ok=0`. |
| INV-1 | 8 | The scope header has five names. Every row has five values. `scope_rows` counts `chibi-quest` rows. `source_pack_counts` has the two keys and the Riven entry of stage 1. | `inv1_ok=1 scope_rows=956 scope_bad_width=0`. Measured today: `inv1_ok=0` and `scope_bad_width=956`. |
| SR-1 | 2, 4 | One resolver: no file other than `src/pack.ts` reads `FORGE_PACK`. The private `findRoot` and the CLI copy of `removeFlatFolder` are gone. | `sr1_env_readers=src/pack.ts`, then no line from the two `function` greps, then `sr1_pack_defs=1`. |
| G-1 to G-3 | 9 | The three out-of-scope avatar tools refuse `--pack` and exit 2. The Green role reads each script first and confirms that the flag does not write. If it writes, run `grep -n 'is not supported in stage 1' <script>` only. | `exit=2 refusal=1` for each tool. |

Phase 3 additions: the rogue compare prints PASS (`node scripts/part-check.mjs compare rogue`). After TM-04 to TM-06,
`cmp packs/riven-lands/reviews.json <(printf '{}\n')` exits 0 and `git diff --stat -- packs/riven-lands/reviews.json` is
empty. The plan holds one `[b]` deletion line: `grep -c '^- \[b\] Task: Remove the' plan.md` prints 1.
The rename track diff touches `plan.md` only.

## 17. Phase base

The orchestrator captures the immutable `phase_base_sha` for Phase 2 at one point: right after the Phase 2 strategy commit lands
and before the Green role edits any file outside `measure/`. The value is the commit that last changed this file:

```bash
git log -1 --format=%H -- measure/tracks/riven_pack_layout_20261009/test-strategy.md
```

This form stays correct when a foreign commit lands after the strategy commit, and when a later log commit of this role lands
(the log commit does not touch this file). Then run `git merge-base --is-ancestor <phase_base_sha> HEAD` and require exit 0.
This file names no phase base SHA, because a SHA from before the strategy commit is not the phase base.
The Phase 1 base `0d2026f9` stays the base of the Phase 1 records. RFF-1 and FROZEN-1 read the Phase 2 base.

## 18. Exit conditions

Phase 1 (accepted): all three tasks `[x]` with evidence, DOC-01 to DOC-08 clean, PROD-1 empty, both Red files in the state of section 9.

Phase 2 ends when all ten tasks are `[x]` with evidence lines and these hold:

- Green gate and closeout gate of section 4 pass.
- The plan quotes each command, its exit code, and its labeled counts (A5). It quotes the flip line of F6-1, the probe lines of F5-b,
  and the three kill lines of MUT-1 to MUT-3.
- The plan records `phase_base_sha`, `tsc_errors_before`, `tsc_errors_after`, `tsc_owned_errors`, and `tsc_new_lines`.
- The `[~]` marker moves to `[x]` only with its result on the line (the commit SHA).
- The orchestrator then runs the correctness review (Review A), the security review, the UX and API review (Review C), and the adversarial role. It then opens Phase 3 task 1.

## 19. Questions and defaults

| Question | Default |
| --- | --- |
| Does Phase 2 have a Red role? | No. The two Phase 1 test files are the Red. A wrong row triggers a new Red round (section 2). |
| `pnpm typecheck` cannot exit 0 while TD-35 is open. What is the gate? | The rule of section 16: `tsc_owned_errors=0` and `tsc_new_lines=0`. |
| `FORGE_DEBUG=1` prints a stdout line before the `pack-paths` JSON (ADV-9). Does the Green role change `phase()`? | No. Keep `phase()` as is. A tool treats a non-JSON stdout as a `pack-paths` failure, exits 1, and prints the raw stdout. The adversarial role records the case. |
| What is `rootDir` of a non-default pack? | The Green role sets the repository root. No row asserts it. |
| The Phase 1 heading has no `[checkpoint: <sha>]` and the guard warns. | The orchestrator decides. This role changed no other plan line. |
| Task 1 replaces the stale textured `rogue` baseline and `out/rogue/` with fast outputs. Accept? | Yes. `./forge all rogue` regenerates the final textured outputs. Phase 3 compares fast against fast. |
| May the Red commits and the Green commits reach the remote before the Phase 2 Green commit? | No. CI runs the measure node test. |
| Does a foreign failure in `PROJECT_TESTS` block the closeout? | No, when `owned_failures=0` and each foreign file has a named owner (section 12). |

## 20. Carried findings of Review A

Review A of Phase 1 (`review-a-f026a198.json`, accepted for Phase 2 in `review-a-0c206f06.json`) carries two findings into Phase 2.
`plan.md` names both in a `- Note:` line under the Phase 2 heading.

### F5: PACK-16 proves only that no output appears

PACK-16 checks the exact stderr and that `out/evil` and `evil` stay absent. A path that stays absent does not prove that no server or build started.
The stderr line proves the pack error comes before the asset-name error. It does not prove that the manifest read and the unknown-pack check
come before `createServer`. Phase 2 proves it with a static check, live probes, and a positive control.

F5-a, static order (artifact test):

```bash
f=src/cli/forge.ts
r=$(grep -n 'resolveSourcePack(' $f | head -1 | cut -d: -f1)
l=$(grep -n 'listAssets(' $f | head -1 | cut -d: -f1)
a=$(grep -n 'assetPath(' $f | head -1 | cut -d: -f1)
s=$(grep -n 'createServer(' $f | head -1 | cut -d: -f1)
echo "line_resolve=$r line_list=$l line_asset=$a line_server=$s"
[ -n "$r" ] && [ "$r" -lt "$l" ] && [ "$r" -lt "$a" ] && [ "$r" -lt "$s" ] && echo order_ok=1 || echo order_ok=0
```

Expected: `order_ok=1`. Negative control: the same lines run on `git show <phase_base_sha>:src/cli/forge.ts` print `order_ok=0`,
because that file has no `resolveSourcePack(`. Falsifier: a resolver call after the first `listAssets(`, `assetPath(`, or `createServer(`.

F5-b, live probe (read-only). Run it after Task 6, because the `nope` text names `riven-lands`. `./forge check rogue` loads a Vite server and the asset, and writes nothing under `out/`.
The first run is the positive control. The probe runs use `FORGE_DEBUG=1`, which prints one stdout line per phase:

```bash
P=/tmp/opencode/riven-p2-f5
FORGE_DEBUG=1 FORGE_SLOTS=0 ./forge check rogue > $P-control.out 2> $P-control.err; echo "control_exit=$? server_started=$(grep -c 'vite server created' $P-control.out)"
for id in BAD nope packs; do
  FORGE_DEBUG=1 FORGE_SLOTS=0 ./forge check rogue --pack "$id" > $P-$id.out 2> $P-$id.err; code=$?
  echo "pack=$id exit=$code phase_lines=$(grep -c '^\[[0-9]* ms\]' $P-$id.out) server_started=$(grep -c 'vite server created' $P-$id.out) pipeline_loaded=$(grep -c 'pipeline loaded' $P-$id.out)"
done
cmp $P-BAD.err   <(printf "Invalid source pack id 'BAD': use lower-case letters, digits, and hyphens only.\n") && echo stderr_BAD=exact
cmp $P-nope.err  <(printf "Unknown source pack 'nope'. Known packs: chibi-quest, riven-lands.\n")             && echo stderr_nope=exact
cmp $P-packs.err <(printf "Invalid source pack id 'packs': 'packs' is reserved for the out/packs/ folder.\n")   && echo stderr_packs=exact
FORGE_DEBUG=1 FORGE_SLOTS=0 ./forge list --pack BAD > $P-list.out 2> $P-list.err; echo "list_exit=$? list_phase_lines=$(grep -c '^\[[0-9]* ms\]' $P-list.out) list_stdout_lines=$(wc -l < $P-list.out)"
```

Expected: `control_exit=0 server_started=1`. For each probe id: `exit=1 server_started=0 pipeline_loaded=0` (`phase_lines` is 1 at the present CLI). The three `stderr_*=exact` lines print.
For `list`: `list_exit=1`, and `list_stdout_lines` equals `list_phase_lines` (stdout holds phase lines only, no asset name). The control run measured on 2026-12-08 printed
`[16 ms] vite server created` and `[279 ms] pipeline loaded` at the present CLI, so the probe can see a started server.
Falsifier: a resolver call after `createServer` prints `server_started=1` for `nope`.

F5-b2, manifest case, on a temp copy (the real tree holds no broken pack):

```bash
M=$(mkcopy); mkdir -p $M/packs/broken && printf '{not json' > $M/packs/broken/pack.json
( cd $M && FORGE_DEBUG=1 FORGE_SLOTS=0 ./forge check rogue --pack broken > /tmp/opencode/riven-p2-f5-broken.out 2> /tmp/opencode/riven-p2-f5-broken.err; echo "pack=broken exit=$? server_started=$(grep -c 'vite server created' /tmp/opencode/riven-p2-f5-broken.out)"
  head -c 60 /tmp/opencode/riven-p2-f5-broken.err )
rmcopy "$M"
```

Expected: `exit=1 server_started=0`, and stderr starts with `Invalid pack.json at packs/broken/pack.json: `.
This is the case PACK-16 cannot see, because `BAD` fails at the cheap pattern check.

F5-c, no write on a `render` error: touch `/tmp/opencode/riven-p2-marker`, run `FORGE_SLOTS=0 ./forge render pack-smoke --pack BAD --fast`,
then `find out/pack-smoke out/riven-lands out/evil -newer /tmp/opencode/riven-p2-marker 2>/dev/null | wc -l` prints 0 (`probe_out_new_files=0`).
The command exits 1 with the exact `BAD` text. The path list names only the folders of this probe, because other sessions write elsewhere under `out/`.

### F6: 51 rows fail at the import

At Red, 51 rows fail because `../src/pack.js` does not load. The failure is not an assertion failure, so Red does not prove that those rows can fail by assertion.
Green must show that each of the 51 rows passes by assertion, and that the rows can fail by assertion once the module exists.

F6-1, row flip. Run `JSON_RUN` tagged `red` after RB-1 and before the first `src/` edit. Run it tagged `green` after Task 10. Then:

```bash
flip() {
  node -e '
const fs = require("node:fs");
const [redFile, greenFile] = process.argv.slice(1);
const rowsOf = (f) => new Map(JSON.parse(fs.readFileSync(f, "utf8")).testResults.flatMap((t) => t.assertionResults).map((r) => [r.title, r]));
const red = rowsOf(redFile), green = rowsOf(greenFile);
const IMPORT = /Cannot find module|Failed to (load|resolve)|ERR_MODULE_NOT_FOUND|Does the file exist/;
const kind = (r) => (r.status === "passed" ? "pass" : IMPORT.test((r.failureMessages ?? []).join("\n")) ? "import" : "assert");
const n = { import_to_pass: 0, assert_to_pass: 0, kept_pass: 0, unflipped: 0 };
for (const [title, r] of red) {
  const g = green.get(title), k = kind(r);
  if (!g || g.status !== "passed") n.unflipped++;
  else if (k === "import") n.import_to_pass++;
  else if (k === "assert") n.assert_to_pass++;
  else n.kept_pass++;
}
const same = red.size === green.size && [...red.keys()].every((t) => green.has(t));
const gp = [...green.values()].filter((r) => r.status === "passed").length;
console.log(`rows_red=${red.size} rows_green=${green.size} same_titles=${same ? 1 : 0} green_passed=${gp} import_to_pass=${n.import_to_pass} assert_to_pass=${n.assert_to_pass} kept_pass=${n.kept_pass} unflipped=${n.unflipped}`);
process.exit(same && gp === green.size && n.import_to_pass === 51 && n.assert_to_pass === 8 && n.kept_pass === 2 && n.unflipped === 0 ? 0 : 1);
' "$1" "$2"
}
flip /tmp/opencode/riven-p2-red.json /tmp/opencode/riven-p2-green.json
```

Expected: `rows_red=61 rows_green=61 same_titles=1 green_passed=61 import_to_pass=51 assert_to_pass=8 kept_pass=2 unflipped=0`, exit 0.
The strategy role ran `flip` on the real Red JSON against itself and got exit 1 (`unflipped=59`), and against a synthetic all-pass copy and got exit 0.
Each row holds `expect.hasAssertions()`, and the test file has no `skip`, `todo`, or `only` (the SHA-256 guards that). A passing row therefore ran at least one assertion on the real module.

F6-2, assertion kill on a temp copy (MUT-1 to MUT-3). For each sentinel, on a fresh copy made after Green:

1. Run the row filter on the unmutated copy: `node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/pack.test.ts -t '<row>' --reporter=json --outputFile=<ctl>.json`.
   `killcheck` on `<ctl>.json` must print `survived=1` or more and `killed_assertion=0` (the control: the row passes on the real module).
2. Apply the mutation to the copy of `src/pack.ts` (MUT-3 edits the moved `removeFlatFolder`). Rerun to `<mut>.json`.
3. `killcheck <mut>.json <row>` must exit 0: at least one assertion failure, no import failure, no other failure.

```bash
killcheck() {
  node -e '
const fs = require("node:fs");
const [file, prefix] = process.argv.slice(1);
const rows = JSON.parse(fs.readFileSync(file, "utf8")).testResults.flatMap((t) => t.assertionResults).filter((r) => r.title.startsWith(prefix + " "));
const IMPORT = /Cannot find module|Failed to (load|resolve)|ERR_MODULE_NOT_FOUND|Does the file exist/;
const n = { assertion: 0, import: 0, other: 0, survived: 0 };
for (const r of rows) {
  const m = (r.failureMessages ?? []).join("\n");
  n[r.status === "passed" ? "survived" : IMPORT.test(m) ? "import" : /AssertionError|expected /.test(m) ? "assertion" : "other"]++;
}
console.log(`row=${prefix} rows_matched=${rows.length} killed_assertion=${n.assertion} killed_import=${n.import} killed_other=${n.other} survived=${n.survived}`);
process.exit(n.assertion >= 1 && n.import === 0 && n.other === 0 ? 0 : 1);
' "$1" "$2"
}
```

| Id | Row prefix | Mutation (by effect) | Expected |
| --- | --- | --- | --- |
| MUT-1 | `PACK-06` | `resolveSourcePack` takes `env.FORGE_PACK` before the `--pack` value. | `killed_assertion=1`, exit 0 |
| MUT-2 | `PACK-13a` | Remove `.strict()` from the manifest schema. | `killed_assertion=1`, exit 0 |
| MUT-3 | `PACK-18c` | Remove the check `dirname(parent) !== realpathSync(outRoot)` of `removeFlatFolder`. | `killed_assertion=1`, exit 0 |

The strategy role ran `killcheck` on the Red JSON: `PACK-17d` (a CLI assertion failure) gave exit 0, and `PACK-01` (an import failure), `PACK-08`, and `PACK-19a` (a pass) gave exit 1.
Falsifier: a mutation that no row notices (`survived` only), or a kill that is an import error.

## 21. Phase 2 task checks

Run each check after its task. The commands are in section 23. A check that prints no label fails.

| Id | Task | What it proves | Expected and falsifier |
| --- | --- | --- | --- |
| RB-1 | 1 | The owned paths are clean. A fresh fast baseline of `rogue` exists. The control outputs for CLI-1, HELP-1, and LIST-1 are saved before any edit. | `owned_dirty=0`, `baseline_files` of 1 or more, `baseline_fresh=1`, `baseline_fast=1`. The stale 2026-10-01 baseline gives `baseline_fresh=0`. A textured `out/rogue/` gives `baseline_fast=0` (measured on `out/avatar-base`). |
| SYM-1 | 2 | The module exports the 12 runtime symbols and the 2 type symbols of FR-2, and uses `.strict()`. | `runtime_exports=12 type_exports=2` and `strict_calls` of 1 or more. A missing export lowers the count (the probe ran on `src/pipeline.ts` and counted 6 of 7 for a list with one absent name). |
| RFF-1 | 2 | The moved `removeFlatFolder` body equals the body in `src/cli/forge.ts` at the phase base, except for the `export` keyword. | `rff_diff_lines=0`. A logic change prints more. A local variable rename is the only allowed difference, and the log states it. |
| CYC-1 | 2 | `src/pack.ts` imports neither `./pipeline.js` nor `./cli/`. | `cyc_lines=0`. |
| ROOT-1 | 2 | `findRepoRoot` returns `process.cwd()` at the filesystem root. No row covers this branch of FR-2. | `root_fallback=1`. A walk that returns `/` prints 0. The command ran on a stand-in copy of the old `findRoot` and printed 1. |
| PIPE-1 | 3 | The private `findRoot` is gone. `ROOT`, `ASSET_DIR`, and `OUT_DIR` are still exported. | `pipe_findroot=0 pipe_exports=3`. Measured today: `pipe_findroot=1`. |
| LIST-1 | 3, 4 | The default `./forge list` equals the sorted non-underscore `assets/*.ts` names. Run it before and after the CLI task. | `list_diff=0` both times (measured 0 with 1027 names). |
| CLI-1 | 4 | `./forge check rogue` prints the same bytes as before the change. A default command behaves as today (spec NFR). | `check_diff=0`. The output has 17 lines and no timing. Any byte difference fails. |
| HELP-1 | 4 | The HELP text gains one `--pack` line (with `chibi-quest`) and one `pack-paths` line, and loses no line. | `help_added=2 help_removed=0 help_pack_default=1`. A wrapped second line gives `help_added=3`. |
| CLI-3 | 7 | A `--wear` lookup uses the pack. A missing piece names `packs/riven-lands/assets/`. The command writes nothing. | `wear_exit=1 wear_pack_text=1`. A lookup that ignores the pack prints `in assets/.` and gives `wear_pack_text=0` (measured: the present CLI prints the default text). |
| CLI-4 | 4 | The `avatar-base` lookup of `forge check` passes the pack. Static check only (section 13). | `avatar_base_pack_arg=1`. |
| SC-3 | 6 | The README links resolve from the README folder and name both reference files. | `link_targets=2 mockup_link=1 goblin_link=1` and no `MISSING LINK`. A repository-root link prints `MISSING LINK` (tested on a fixture). |
| SC-4 | 5 | The `include` list is the FR list. `compilerOptions` is unchanged. | `tsconfig_include_ok=1 compiler_options_same=1`. Measured today: `tsconfig_include_ok=0`. |
| SM-1 | 8 | Only two files read `measure/scope-map.tsv`. A third reader needs a review for a positional column. | `scope_readers=2` (measured 2). |
| INV-2 | 8 | The default entry of `source_pack_counts` equals the directory counts (parts and `_` files excluded). The Riven entry has the three FR-7 keys. | `inv2_ok=1`. Measured today: `inv2_ok=0` with `dir_assets=1027` and `dir_scenes=130`. |
| INJ-1 | 9 | A hostile `--pack` value reaches no shell. Six tools exit 1 with the invalid id text and create no file. The two page tools are read, not run, because they rewrite a page under `out/`. | Six lines with `exit=1 inj_text=1`, and `inj_file=0`. The six commands ran on the present tools: all exited non-zero with `inj_text=0`, wrote nothing, and staged nothing. |
| INH-1 | 9 | `FORGE_PACK` reaches the resolver through the tool subprocess. Without the option and the variable, the tool keeps its present text. | `inh_env_exit=1 inh_env_text=1 inh_default_text=1`. Measured today: `inh_env_text=0`. |
| DEF-1 | 9 | Each of the eight scripts holds a `pack-paths` call in argument-array form. No shell-string form exists. | `pack_paths_calls=8 shell_string_calls=0`. Baseline: 0 and 0. |
| IMP-1 | closeout | A Riven source imports a Chibi part with `../../../assets/parts/<part>.js`, and `./forge build` exits 0 (A11). | `import_shared_exit=0`. |
| IMP-2 | closeout | A Chibi source imports a Riven part with `../packs/riven-lands/assets/parts/<part>.js`, and the build exits 0. | `import_reverse_exit=0` (ran on a temp copy of the present tree: 0). |
| IMP-3 | closeout | Negative control: the wrong path `../../assets/parts/head-swell.js` makes the build fail. | `import_wrong_exit` of 1 or more (the same template with a wrong path exited 1). |
| FROZEN-1 | 10 | No test file, no document, and none of the unchanged tools or generators changed since the phase base. | `frozen_changed=0` and both SHA-256 values equal section 1. Measured against `0c206f06`: 0. |

SC-1, SC-2, INV-1, SR-1, and G-1 to G-3 are in section 16. The Green role runs IMP-1 to IMP-3 on one temp copy and removes it.

## 22. Evidence format

The Green log and the plan quote, as labeled lines: `phase_base_sha=`, the `RED_TEST_COMMAND` result, each checkpoint `Tests` line of section 7,
the flip line, the three kill lines, the F5-b lines, the tsc lines, `doc_missing_paths=`, `frozen_changed=`, and the `GREEN_TEST_COMMAND` result.
A check that did not run is named as not run. The log never says "all checks pass" without the quoted lines (A5).

## 23. Check commands

Run every command from the repository root. Scratch files stay under `/tmp/opencode/`. Copy `mkcopy` and `rmcopy` from section 10.
This section holds the commands of sections 16 and 21. The F5, F6, and MUT commands are in section 20.
Each block ran on the tree at `06d15c4d`, or on a fixture, in the state that section 21 names. A block that needs a Phase 2 file could not run yet.

```bash
P2_PATHS="src/pack.ts src/pipeline.ts src/cli/forge.ts tsconfig.json packs measure/scope-map.tsv measure/tools/common.mjs measure/tools/doctor.mjs scripts/part-check.mjs scripts/mesh-same.mjs scripts/review-cards.py scripts/record-reviews.py scripts/set-review.mjs scripts/commit-review-entry.mjs scripts/character-review.mjs scripts/asset-preview.mjs scripts/avatar-pack.ts scripts/avatar-price.ts scripts/rpg-skin.ts"
BASE=<phase_base_sha>   # section 17
T8="scripts/part-check.mjs scripts/mesh-same.mjs scripts/review-cards.py scripts/record-reviews.py scripts/set-review.mjs scripts/commit-review-entry.mjs scripts/character-review.mjs scripts/asset-preview.mjs"

# ---- RB-1 (task 1, before any edit)
touch /tmp/opencode/riven-p2-start
echo "owned_dirty=$(git status --short -- $P2_PATHS | wc -l)"
./forge render rogue --fast && node scripts/part-check.mjs save rogue
echo "baseline_files=$(find out/_part-baseline/rogue -type f | wc -l)"
[ out/_part-baseline/rogue/rogue.glb -nt /tmp/opencode/riven-p2-start ] && echo baseline_fresh=1 || echo baseline_fresh=0
node -e 'const s = JSON.parse(require("node:fs").readFileSync("out/rogue/stats.json", "utf8")); console.log("baseline_fast=" + (s.texture ? 0 : 1))'
./forge --help > /tmp/opencode/riven-p2-help-before.txt
FORGE_SLOTS=0 ./forge check rogue > /tmp/opencode/riven-p2-check-before.txt 2>&1
./forge list > /tmp/opencode/riven-p2-list-before.txt

# ---- SYM-1, CYC-1, SR-1, ROOT-1 (task 2)
node --import tsx -e '
import("./src/pack.ts").then((m) => {
  const want = ["DEFAULT_PACK_ID","PACK_ID_PATTERN","RESERVED_PACK_IDS","sourcePackManifestSchema","DEFAULT_SOURCE_PACK","REPO_ROOT","findRepoRoot","checkPackId","listKnownPackIds","resolveSourcePack","sourcePackOutDir","removeFlatFolder"];
  console.log("runtime_exports=" + want.filter((k) => k in m).length);
});'
echo "type_exports=$(grep -cE '^export (type|interface) (SourcePackManifest|ResolvedSourcePack)\b' src/pack.ts) strict_calls=$(grep -c '\.strict()' src/pack.ts)"
ext() { awk '/^(export )?function removeFlatFolder/{p=1} p{print} p&&/^}/{exit}' | sed -E 's/^export //'; }
echo "rff_diff_lines=$(diff <(git show $BASE:src/cli/forge.ts | ext) <(ext < src/pack.ts) | grep -c '^[<>]')"
echo "cyc_lines=$(grep -nE "from '\./(pipeline|cli)" src/pack.ts | wc -l)"
echo "sr1_env_readers=$(grep -rlE 'env(iron)?(\.|\[)[^;]{0,14}FORGE_PACK' src scripts measure/tools | tr '\n' ' ')"
grep -n 'function findRoot' src/pipeline.ts; grep -n 'function removeFlatFolder' src/cli/forge.ts   # no output
echo "sr1_pack_defs=$(grep -c 'function removeFlatFolder' src/pack.ts)"
mkdir -p /tmp/opencode/riven-p2-nowhere
node --import tsx -e '
import("'"$PWD"'/src/pack.ts").then((m) => {
  console.log("root_fallback=" + (m.findRepoRoot("/tmp/opencode/riven-p2-nowhere") === process.cwd() ? 1 : 0));
});'

# ---- PIPE-1, LIST-1 (task 3; LIST-1 again after task 4)
echo "pipe_findroot=$(grep -c 'function findRoot' src/pipeline.ts) pipe_exports=$(grep -cE '^export const (ROOT|ASSET_DIR|OUT_DIR)\b' src/pipeline.ts)"
diff <(./forge list) <(find assets -maxdepth 1 -name '*.ts' -not -name '_*' -printf '%f\n' | sed 's/\.ts$//' | LC_ALL=C sort) && echo list_diff=0

# ---- CLI-1, HELP-1, CLI-4 (task 4)
FORGE_SLOTS=0 ./forge check rogue > /tmp/opencode/riven-p2-check-after.txt 2>&1
cmp /tmp/opencode/riven-p2-check-before.txt /tmp/opencode/riven-p2-check-after.txt && echo check_diff=0
./forge --help > /tmp/opencode/riven-p2-help-after.txt
H=/tmp/opencode/riven-p2-help
echo "help_added=$(diff $H-before.txt $H-after.txt | grep -c '^>') help_removed=$(diff $H-before.txt $H-after.txt | grep -c '^<') help_pack_default=$(grep -F -- '--pack' $H-after.txt | grep -c 'chibi-quest')"
echo "avatar_base_pack_arg=$(grep -n "assetPath('avatar-base'" src/cli/forge.ts | grep -c pack)"

# ---- SC-4 (task 5)
node -e '
const fs = require("node:fs"), cp = require("node:child_process");
const now = JSON.parse(fs.readFileSync("tsconfig.json", "utf8"));
const old = JSON.parse(cp.execSync("git show " + process.argv[1] + ":tsconfig.json", { encoding: "utf8" }));
const want = ["src", "assets", "scenes", "packs", "tests", "bench/*.ts", "vite.config.ts", "vitest.config.ts"];
const a = JSON.stringify(now.include) === JSON.stringify(want), b = JSON.stringify(now.compilerOptions) === JSON.stringify(old.compilerOptions);
console.log(`tsconfig_include_ok=${a ? 1 : 0} compiler_options_same=${b ? 1 : 0}`);
process.exit(a && b ? 0 : 1);' "$BASE"

# ---- SC-1 (task 6)
node -e '
const fs = require("node:fs");
const want = { id: "riven-lands", audience: "secondary", baseCharacter: "humanoid-kind", fitContractPath: "packs/riven-lands/fit.md", spritePackId: "secondary-riven-2d" };
const got = JSON.parse(fs.readFileSync("packs/riven-lands/pack.json", "utf8"));
const miss = [];
if (JSON.stringify(Object.entries(got).sort()) !== JSON.stringify(Object.entries(want).sort())) miss.push("pack.json");
if (fs.readFileSync("packs/riven-lands/reviews.json", "utf8") !== "{}\n") miss.push("reviews.json");
const head = fs.readFileSync("docs/avatar-catalog.tsv", "utf8").split("\n")[0] + "\n";
if (fs.readFileSync("packs/riven-lands/avatar-catalog.tsv", "utf8") !== head) miss.push("avatar-catalog.tsv");
for (const d of ["assets", "assets/parts", "scenes", "mockups"]) {
  const f = `packs/riven-lands/${d}/.gitkeep`;
  if (!fs.existsSync(f) || fs.statSync(f).size !== 0) miss.push(f);
}
const fit = fs.readFileSync("packs/riven-lands/fit.md", "utf8");
for (const t of ["riven_base_character_20261009", "docs/equipment-fit.md"]) if (!fit.includes(t)) miss.push("fit.md:" + t);
console.log("sc1_missing=" + miss.length + (miss.length ? " " + miss.join(",") : ""));
process.exit(miss.length ? 1 : 0);'

# ---- SC-3 (task 6)
R=packs/riven-lands/reference-designs/README.md
n=0
for l in $(grep -oE '\]\([^)#]+\)' "$R" | sed -E 's/^\]\((.*)\)$/\1/'); do
  if [ -e "$(dirname "$R")/$l" ]; then n=$((n+1)); else echo "MISSING LINK: $l"; fi
done
echo "link_targets=$n mockup_link=$(grep -c 'docs/hamlet-mockups/riven-lands-v2.png' "$R") goblin_link=$(grep -c 'reference-designs/riven-goblin-warrior-20260925/README.md' "$R")"

# ---- SC-2 and CLI-3 (task 7)
./forge list --pack riven-lands
./forge render pack-smoke --pack riven-lands --fast
node -e '
const fs = require("node:fs");
const d = process.argv[1];
const s = JSON.parse(fs.readFileSync(d + "stats.json", "utf8"));
const near = (a, b, t) => Math.abs(a - b) <= t;
const ok = s.name === "pack-smoke" && s.bodies.length === 1 && s.bones === 0 && s.animations.length === 0 &&
  near(s.bounds.min[1], 0, 0.01) && s.bounds.size.every((v) => near(v, 0.4, 0.02)) &&
  ["pack-smoke.glb", "render.png"].every((f) => fs.existsSync(d + f) && fs.statSync(d + f).size > 0);
console.log("sc2_ok=" + (ok ? 1 : 0));
process.exit(ok ? 0 : 1);' out/riven-lands/pack-smoke/
FORGE_SLOTS=0 ./forge build pack-smoke --pack riven-lands --wear nopiece --fast 2> /tmp/opencode/riven-p2-wear.err
echo "wear_exit=$? wear_pack_text=$(grep -cF "BUILD FAILED: No asset 'nopiece' in packs/riven-lands/assets/. Known assets: " /tmp/opencode/riven-p2-wear.err)"

# ---- INV-1, INV-2, SM-1 (task 8; run ./measure/generate.sh first)
node -e '
const fs = require("node:fs");
const inv = JSON.parse(fs.readFileSync("measure/generated/asset-inventory.json", "utf8"));
const c = inv.source_pack_counts ?? {};
const r = c["riven-lands"] ?? {};
const lines = fs.readFileSync("measure/scope-map.tsv", "utf8").split("\n");
const header = lines[0].split("\t");
const rows = lines.slice(1).filter(Boolean);
const wide = rows.filter((l) => l.split("\t").length !== 5).length;
const n = rows.filter((l) => l.split("\t")[3] === "chibi-quest").length;
const ok = JSON.stringify(Object.keys(c)) === JSON.stringify(["chibi-quest", "riven-lands"]) &&
  r.asset_sources === 1 && r.scene_sources === 0 && Object.keys(r.by_family ?? { x: 1 }).length === 0 &&
  JSON.stringify(header) === JSON.stringify(["kind", "source_id", "source_path", "pack", "track_id"]) && wide === 0 && n === 956;
console.log(`inv1_ok=${ok ? 1 : 0} scope_rows=${n} scope_bad_width=${wide}`);
process.exit(ok ? 0 : 1);'
A=$(find assets -name '*.ts' -not -path 'assets/parts/*' -not -name '_*' | wc -l)
S=$(find scenes -name '*.ts' | wc -l)
node -e '
const inv = JSON.parse(require("node:fs").readFileSync("measure/generated/asset-inventory.json", "utf8"));
const [a, s] = process.argv.slice(1).map(Number);
const c = inv.source_pack_counts ?? {};
const d = c["chibi-quest"] ?? {}, r = c["riven-lands"] ?? {};
const ok = d.asset_sources === a && d.scene_sources === s &&
  JSON.stringify(Object.keys(r).sort()) === JSON.stringify(["asset_sources", "by_family", "scene_sources"]) &&
  r.asset_sources === 1 && r.scene_sources === 0 && Object.keys(r.by_family).length === 0;
console.log(`inv2_ok=${ok ? 1 : 0} default_asset_sources=${d.asset_sources} dir_assets=${a} default_scene_sources=${d.scene_sources} dir_scenes=${s}`);
process.exit(ok ? 0 : 1);' "$A" "$S"
echo "scope_readers=$(grep -rlE 'scope-map' measure/tools scripts src .github 2>/dev/null | wc -l)"

# ---- INJ-1, INH-1, DEF-1, G-1 to G-3 (task 9)
X=/tmp/opencode/riven-p2-pwn; rm -f $X; BADP="x;touch $X"
WANT="Invalid source pack id '$BADP': use lower-case letters, digits, and hyphens only."
inj() { "$@" --pack "$BADP" > /tmp/opencode/riven-p2-inj.out 2> /tmp/opencode/riven-p2-inj.err; echo "tool=$1 $2 exit=$? inj_text=$(grep -cF -- "$WANT" /tmp/opencode/riven-p2-inj.err)"; }
inj node scripts/part-check.mjs compare nope
inj node scripts/mesh-same.mjs nope
inj python3 scripts/review-cards.py /tmp/opencode/riven-p2-cards nope
inj python3 scripts/record-reviews.py /tmp/opencode/riven-p2-none.json
inj node scripts/set-review.mjs nope /tmp/opencode/riven-p2-none.json
inj node scripts/commit-review-entry.mjs nope
echo "inj_file=$(test -e $X && echo 1 || echo 0)"
FORGE_PACK=BAD node scripts/part-check.mjs compare nope > /dev/null 2> /tmp/opencode/riven-p2-inh.err
echo "inh_env_exit=$? inh_env_text=$(grep -cF "Invalid source pack id 'BAD': use lower-case letters, digits, and hyphens only." /tmp/opencode/riven-p2-inh.err)"
node scripts/part-check.mjs compare nope > /dev/null 2> /tmp/opencode/riven-p2-inh.err
echo "inh_default_text=$(grep -cF 'no baseline: run node scripts/part-check.mjs save nope before the refactor.' /tmp/opencode/riven-p2-inh.err)"
echo "pack_paths_calls=$(grep -lF 'pack-paths' $T8 | wc -l) shell_string_calls=$(grep -cE 'shell: *true|execSync\(|os\.system|shell=True' $T8 | awk -F: '{s+=$2} END{print s+0}')"
for t in "scripts/avatar-pack.ts --report" "scripts/avatar-price.ts --check" "scripts/rpg-skin.ts --check"; do
  node --import tsx $t --pack riven-lands > /dev/null 2> /tmp/opencode/riven-p2-g.err
  echo "tool=${t%% *} exit=$? refusal=$(grep -c -- '--pack is not supported in stage 1$' /tmp/opencode/riven-p2-g.err)"
done

# ---- IMP-1 to IMP-3 (closeout, on one temp copy)
probe_asset() {   # probe_asset <file> <name> <path to src/index.js> <import line> <imported name>
  mkdir -p "$(dirname "$1")"
  cat > "$1" <<EOF2
import { defineAsset, sdf } from '$3';
$4

export default defineAsset({
  name: '$2',
  texture: false,
  build(k) {
    void $5;
    k.body('box', sdf.box([0.4, 0.4, 0.4]).at(0, 0.2, 0), { color: '#8a8a8a' });
  },
});
EOF2
}
M=$(mkcopy) && cd "$M" || exit 1
probe_asset packs/riven-lands/assets/probe-import.ts probe-import ../../../src/index.js \
  "import { stretchPoint } from '../../../assets/parts/head-swell.js';" stretchPoint
FORGE_SLOTS=0 ./forge build probe-import --pack riven-lands --fast > /tmp/opencode/riven-p2-imp1.out 2>&1; echo "import_shared_exit=$?"
mkdir -p packs/riven-lands/assets/parts && printf 'export const probePart = 1;\n' > packs/riven-lands/assets/parts/probe-part.ts
probe_asset assets/probe-import-rev.ts probe-import-rev ../src/index.js \
  "import { probePart } from '../packs/riven-lands/assets/parts/probe-part.js';" probePart
FORGE_SLOTS=0 ./forge build probe-import-rev --fast > /tmp/opencode/riven-p2-imp2.out 2>&1; echo "import_reverse_exit=$?"
sed -i "s#'../../../assets/parts/head-swell.js'#'../../assets/parts/head-swell.js'#" packs/riven-lands/assets/probe-import.ts
FORGE_SLOTS=0 ./forge build probe-import --pack riven-lands --fast > /tmp/opencode/riven-p2-imp3.out 2>&1; echo "import_wrong_exit=$?"
cd "$OLDPWD" && rmcopy "$M"

# ---- FROZEN-1 (task 10)
FZ="tests/pack.test.ts measure/tests/measure-tools.node.mjs docs/pack-layout.md measure/generate.sh measure/tools/generate.mjs scripts/proportion-check.mjs scripts/preset-colour-check.mjs scripts/typecheck-asset.mjs"
echo "frozen_changed=$(git diff --name-only $BASE..HEAD -- $FZ | wc -l) frozen_dirty=$(git status --short -- $FZ | wc -l)"
sha256sum tests/pack.test.ts measure/tests/measure-tools.node.mjs
```
