# Test strategy: Riven pack layout (stage 1)

Track: `riven_pack_layout_20261009`. Phases: P1 "Phase 1: Contract", P2 "Phase 2: Implement", P3 "Phase 3: Verify and close".
Revision 1 (role base `be4b351f`) covered Phase 1. Revision 2 (role base `06d15c4d`, commit `afa3691f`) covered Phase 2.
Revision 3 (role base `98c8c78d`) refreshes Phase 3.
Phase 1 is accepted: gate PASS at `0c206f06`. Phase 2 is accepted: gate PASS on 2026-12-08 at `98c8c78d`
(`measure/runs/riven_pack_layout_20261009/phase-acceptance-p2-98c8c78d.json`). The reviewed Phase 2 implementation head is `59734669`.
The Phase 2 check commands (F5, F6, MUT, SYM, INJ, IMP) stay in git history at `afa3691f`.
Sections 5, 8, 9, and 18 hold the Phase 1 record. Section 20 holds the Phase 2 record.
Sections 1 to 4, 10 to 17, 19, and 21 to 24 govern Phase 3. Section 17 names the phase base point.

## 1. Inputs and facts

- Read: `measure/index.md`, `measure/workflow.md`, `measure/lessons-learned.md`, `spec.md`, `plan.md`, `docs/pack-layout.md`,
  `phase-acceptance-p2-98c8c78d.json` with its handoff, the four Phase 2 result files of `59734669` (`review-a`, `review-b`, `review-c`,
  `adversarial`), `review-c-8282da5d.json`, `review-c-d72c158c.json`, `review-c-0b080c39.json`, the six Green logs `jr-green-p2-*.log`,
  `tests/pack-adversarial.test.ts`, `src/pack.ts`, `src/cli/forge.ts`, `scripts/part-check.mjs`, `scripts/mesh-same.mjs`, and `measure/tech-debt.md`.
- Gap: `measure/anti-patterns.md` does not exist in this repository. This strategy uses the canonical list at
  `/home/daniebo/Desktop/measure/measure/anti-patterns.md` (A2 to A11; A1 and A8 are retired).
- Fact: Phase 2 has ten tasks, all `[x]`, and six Green rounds (section 20). Review A, Review B, Review C, and the adversarial role
  report pass at `59734669`. A browser review does not apply to this CLI work.
- Fact: three test files hold the contract. SHA-256 of `tests/pack.test.ts` is `94a860298e549b3f96b4f9836220afbadbcc87b5c495551fa71d35cd2257bedb`.
  SHA-256 of `measure/tests/measure-tools.node.mjs` is `092eba510f0fe4fbae58cbe4e4475e3f9a9b7f6675106784579b954bb830f127`.
  SHA-256 of `tests/pack-adversarial.test.ts` (25 `it` blocks, commit `7586cc38`) is `5447ddbcaba0e32704c14c782d0c8e66c3dcd12213025d339155ed474e5b935d`.
- Fact (measured by this role on 2026-12-08 through heavy-run): the targeted gate of section 3 printed `vitest_exit=0 measure_exit=0`,
  `Test Files  2 passed (2)`, `Tests  86 passed (86)`, and node `tests 16`, `pass 16`, `fail 0`, `skipped 0`, `todo 0`.
- Fact (measured): `tsc --noEmit --pretty false` exits 2 with 56 errors in 16 files. 53 errors are foreign (TD-35). 3 errors are owned:
  `tests/pack-adversarial.test.ts` lines 199 and 284 (`string | undefined`). The Phase 2 typecheck ended at 53 errors, before commit `7586cc38`
  added that file. The typecheck rule `tsc_owned_errors=0` fails today. Section 16 gives the fix step PG-0.
- Fact: the Phase 2 aggregate gate ran with the command of section 3 (`PROJECT_TESTS`). Heavy-run job 292211 exited 0 at 21:23:56 after 329 seconds.
  Two foreign groups are excluded, each with a named owner (section 12).
- Fact (measured pre-flight on a temp copy at `98c8c78d`): `./forge render rogue --fast` then `node scripts/part-check.mjs compare rogue`
  against the Phase 2 baseline printed `meshes: 17 of 17 bodies identical`, five images at 0.000%, `result PASS`, exit 0. No foreign engine file
  changed since the baseline commit `d7a708f6` (only `src/cli/forge.ts`, `src/pack.ts`, `src/pipeline.ts`, and a Typing Duel game file).
- Fact: `scripts/part-check.mjs` prints `result PASS` when every body exists and every image has 0.5% changed pixels or less. A mesh that moved
  or changed vertex count is a note only. A check of mesh identity reads the `meshes:` line. A rebuild before the compare must use the same command
  as the baseline (`sprites` for the pack-smoke baseline, `render` for the rogue baseline); a different command leaves the compared images unchanged.
- Fact (measured): the tool and manual cases ran on a temp copy and passed (section 23): `part-check`, `mesh-same`, `forge all`, `review-cards.py`,
  `record-reviews.py`, `set-review.mjs`, `commit-review-entry.mjs` (temp index), `character-review.mjs`, `asset-preview.mjs`, the flat pass, the watch mode, and `forge check`.
  The real tree stayed unchanged: empty index, equal `docs/character-reviews.json` hash, clean `packs/`.
- Fact: environment hazards. A set `DISPLAY` (here `:0`) stops the headless browser (`Could not create a WebGL context`), so every browser run
  and every vitest run uses `env -u DISPLAY`. `/tmp` is a per-user quota filesystem and returned `EDQUOT`, so a run sets `TMPDIR=/home/daniebo/.cache/tmp`.
  `FORGE_SLOTS=0` skips the flock folder in `/tmp`; heavy-run holds the machine slot.
- Fact: `assets/_flat-render-r2c-2505691.ts` is untracked (created 2026-12-08 18:31:21), predates the final Phase 2 gate, and is not a Riven defect
  (acceptance finding; owner: the render-options test track). It makes `measure/generated/asset-inventory.json` dirty in the working tree by one listing.
- Fact: `measure/tech-debt.md` has 50 lines, the maximum of `scripts/measure/check_context_budget.sh`. Row TD-83 is the Riven row.
- Fact: Review B F11 (the shared guard allows a target equal to the boundary root) has no known reachable path. This is not proven. The four `rmGuarded` calls
  in `src/cli/forge.ts` join a name below the root (`textures`, `views`, a clip folder, a frame file), and a clip name must exist in the asset (the CLI checks
  `--clip` against the asset clips). Clip membership does not itself prove safe path segmentation. Section 19 gives the choice, and TD-83 records the debt.
- Fact: the guard of the shared checkout blocked one shell command of this role outside `measure/` and named another track (Typing Duel).
  Per the brief, the first Phase 3 task line is `[~]` now and stays `[~]`. The guard also warns that three Phase 1 `[x]` task lines have no 7-character
  commit SHA at the line end. This role did not edit them.
- Fact: other sessions run `./forge` processes and write dirty files in the shared checkout (`scripts/cover-headroom*.mjs`, many untracked files).
  Commit explicit paths only. Do not push before the closeout: CI runs the measure node test.
- Terms: a "row" is one `it` or `test` block. A "check" is one shell command with a labeled result. The "executor" is the role that runs a Phase 3 task.
  The "orchestrator" runs the roles.

## 2. Phase shape

Phase 1 and Phase 2 are accepted. Their evidence is in `plan.md`.

Phase 3 has nine task lines and one deferred `[b]` line. The two documentation tasks and the debt task are new. Each task has one commit and explicit paths.

| Task | Plan task | Kind | Files | Evidence |
| --- | --- | --- | --- | --- |
| T1 | Check rogue stays unchanged | Live behavior | `out/rogue/` (derived) | RC-1 |
| T2 | Run the project gates | Gate | `tests/pack-adversarial.test.ts` (type fix only) | PG-0, the typecheck rule, TARGET, `PROJECT_TESTS`, NODE |
| T3 | Run the tool and manual cases | Live behavior | none in the real tree (temp copy) | TM-01 to TM-08, PACK-E10, PACK-E12, CHK-1, ISO-1 |
| T4 | Close the rename track tasks | Artifact | `measure/tracks/repo_rename_advantage_forge_20261002/plan.md` | RT-1 |
| T5 | Record the link evidence | Artifact | `plan.md` and the Google Task | LK-1, LK-2 |
| T6 | Close the carried documentation Nits | Artifact | `docs/pack-layout.md`, `spec.md` | NIT-1 to NIT-8 |
| T7 | Record Review B F11 as debt | Artifact | `measure/tech-debt.md` | TD-1 |
| T8 | Update the three documents | Artifact | `docs/pack-layout.md`, `measure/riven-lands-roadmap.md`, `AGENTS.md` | DOC-10 to DOC-12 |
| T9 | Generate, doctor, and close | Gate | `measure/generated/*`, `plan.md`, `measure/tracks.md` | CL-1 |

Phase 3 has no Red role and no Green role for production code. Production paths stay frozen (P3-FROZEN, section 24).
The only code-side edit is PG-0, a type-only fix of a test file. Order: T1, T2, T3, T4, T5, T6, T7, T8, T9. T6 comes before T8, because T8 writes the
"stage 1 done" status (A6). The status text changes only after the gates and the cases have passed.

## 3. Commands

The Phase 2 Green command and its Red twin (the two Phase 1 test files only) stay the historical gate of Phase 2:

```bash
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/pack.test.ts; a=$?; node --test measure/tests/measure-tools.node.mjs; b=$?; echo "vitest_exit=$a measure_exit=$b"; [ "$a" -eq 0 ] && [ "$b" -eq 0 ]'
```

Phase 3 commands. `<heavy-run.sh>` is `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh`. Every scratch file goes under `/tmp/opencode/`
(or `/home/daniebo/.cache/tmp/` when `/tmp` returns `EDQUOT`), never in the repository.

| Name | Command and expected result |
| --- | --- |
| `RUN` | The prefix of every browser or CLI run: `env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp FORGE_SLOTS=0`. |
| `PROJECT_TESTS` (Phase 3) | `HEAVY_MIN_AVAIL_MB=1500 bash <heavy-run.sh> -c "env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp node node_modules/vitest/vitest.mjs run --maxWorkers=1 --exclude tests/preset-colour.test.ts --exclude 'tests/games/magic-defense/views-*.test.ts'"`. Expected: exit 0. The rule is in section 12. |
| `TARGET` | The targeted gate of the pack files: `HEAVY_MIN_AVAIL_MB=1500 bash <heavy-run.sh> -c 'env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/pack.test.ts tests/pack-adversarial.test.ts; v=$?; node --test measure/tests/measure-tools.node.mjs; n=$?; echo "vitest_exit=$v measure_exit=$n"; [ "$v" -eq 0 ] && [ "$n" -eq 0 ]'`. Expected: `vitest_exit=0 measure_exit=0`, exit 0, `Test Files  2 passed (2)`, `Tests  86 passed (86)`, `ℹ tests 16`, `ℹ pass 16`, `ℹ fail 0`, `ℹ skipped 0`, `ℹ todo 0`. |
| `TSC_RUN` | `HEAVY_MIN_AVAIL_MB=1500 bash <heavy-run.sh> -c 'node node_modules/typescript/bin/tsc --noEmit --pretty false > /tmp/opencode/riven-p3-tsc-<tag>.txt 2>&1; echo "tsc_exit=$?"'`. The tag is `before` or `after`. `pnpm typecheck` is the same compiler through the package launcher (TD-35 records a launcher issue). |
| `PROJECT_LINT` | `./measure/doctor.sh --structural-only` |
| `PROJECT_CHECKS` | `node measure/tools/generate.mjs --check` |

A heavy-run call may wait for a slot (a Phase 2 run waited 40 minutes). Exit 75 means the lock is busy. Record `lock wait`, wait, and retry the same command.
A long call runs in the background with a labeled output file. Never poll in a loop.

`P2_PATHS` is the list of paths that Phase 2 edited:
`src/pack.ts src/pipeline.ts src/cli/forge.ts tsconfig.json packs measure/scope-map.tsv measure/tools/common.mjs measure/tools/doctor.mjs
scripts/part-check.mjs scripts/mesh-same.mjs scripts/review-cards.py scripts/record-reviews.py scripts/set-review.mjs
scripts/commit-review-entry.mjs scripts/character-review.mjs scripts/asset-preview.mjs scripts/avatar-pack.ts scripts/avatar-price.ts scripts/rpg-skin.ts`.

## 4. Gates per phase

| Phase | Red gate | Green gate | Closeout gate |
| --- | --- | --- | --- |
| P1 | Passed. | Passed. | Passed at `0c206f06`. |
| P2 | Passed (the Phase 1 tests were the Red). | Passed: 61 PACK rows, 16 MT tests, F5, F6, MUT-1 to MUT-3, typecheck rule. | Passed on 2026-12-08 at `98c8c78d` (`phase-acceptance-p2-98c8c78d.json`). |
| P3 | None. No new test row. P3 verifies. | Per task (section 22): RC-1 `rc1_pass=1`; PG-0 and the typecheck rule; `TARGET` with 86 passed; `PROJECT_TESTS` exit 0 with `owned_failures=0`; TM-01 to TM-08, PACK-E10, PACK-E12, and CHK-1 each print their labeled line; RT-1; LK-1 and LK-2; NIT-1 to NIT-8; TD-1; DOC-10 to DOC-12. | `./measure/generate.sh`, then `PROJECT_LINT`, `PROJECT_CHECKS`, and the full `./measure/doctor.sh` exit 0. The full doctor compares the committed generated facts with the working tree, so it exits 1 while the untracked `_flat-render` fixture dirties the inventory (CL-1). P3-FROZEN prints `frozen_changed=0`. DOC-01 to DOC-07 and DOC-09 print no failure. `packs/riven-lands/reviews.json` is `{}` plus one newline. The `[b]` line stays open. The `tracks.md` line changes only at the end (A6). |

## 5. Task 1 checks: the contract text (Phase 1 record, reused in Phase 3)

Phase 1 passed these checks. Phase 3 reruns DOC-01 to DOC-07 and DOC-09 after T6 and again after T8, because both tasks edit `docs/pack-layout.md`.
DOC-08 forbids the text "stage 1 done". T8 writes that text on purpose, so after T8 DOC-10 replaces the first grep of DOC-08 (section 24).
At each rerun `tree_parts_lines=3` (one stage 1 line and two stage 2 lines; measured 3 at `0c206f06`).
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

DOC-09 is the strict path scan, which has no Phase 2 allowlist entries:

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

Expected: `doc_missing_paths=0`. The Phase 2 closeout measured 0.

## 6. Spec deltas and derived text

All items of the Phase 1 and Phase 2 delta tables are closed: F18 and F19 are folded into `spec.md`; F20 (the `list` branch needs the pack) is pinned by PACK-17f and
the F5 probes; the derived texts are pinned in the tests; `rootDir` of a non-default pack is the repository root. No spec delta stays open for Phase 3 except
the documentation Nits of T6.

## 7. Row map (accepted)

The 61 rows of `tests/pack.test.ts` were 51 import failures, 8 CLI assertion failures, and 2 passes at Red. All 61 pass at Green. The checkpoint predictions of
revision 2 held after tasks 2, 3, 4, 6, and 7 (plan evidence). `tests/pack-adversarial.test.ts` adds 25 rows. The node file holds 16 tests (9 changed at Red). Nothing in this section is a Phase 3 gate.

## 8. Phase 1 record: the measure rows

The node file holds the present seven tests and nine new or changed tests: MT-00, MT-01, MT-02, MT-03, MT-04a to MT-04d, and MT-05.
MT-00 is the present scope test with the five-column header. Fixture manifests hold the text `not json`.
The doctor and `facts` must read no manifest content. The file has no `skip` and no `todo` option.

## 9. Red state record (accepted)

Vitest, file `tests/pack.test.ts`: `Test Files  1 failed (1)`, `Tests  59 failed | 2 passed (61)`, `rows_total=61`, `pack_ids_failing=20`.
The two passing rows are PACK-19a and PACK-19b. No row is skipped or todo.
Node test, file `measure/tests/measure-tools.node.mjs`: `ℹ tests 16`, `ℹ pass 7`, `ℹ fail 9`, `ℹ skipped 0`, `ℹ todo 0`, `mt_ids_failing=6`.

## 10. Fixtures, mocks, and live proof

- No mocks. The pack rows use real temporary folders and the real `./forge`. The measure rows use real temporary roots and the real doctor.
- Phase 3 runs the tool and manual cases on a temp copy that holds the real scripts, `src/`, `assets/`, and `packs/`. The copy uses the real `.git` for reads
  (`GIT_DIR`) and a temp index (`GIT_INDEX_FILE`), so nothing reaches the real tree or the real index (section 23).
- Live proof of the loader and the output path in the real tree came from Phase 2 (`out/riven-lands/pack-smoke/` exists). Phase 3 does not rewrite it.
- The copy recipe for Phase 3 (disk folder, `scripts/` included):

```bash
REAL=/home/daniebo/Desktop/advantage-forge
mkcopy3() {
  M=$(mktemp -d /home/daniebo/.cache/tmp/forge-p3-XXXXXX) || return 1
  rsync -a --include='/src/***' --include='/assets/***' --include='/packs/***' --include='/scripts/***' \
    --include='/docs/' --include='/docs/character-reviews.json' --include='/docs/avatar-catalog.tsv' \
    --include='/forge' --include='/package.json' --include='/tsconfig.json' --include='/render.html' \
    --exclude='*' "$REAL"/ "$M"/ &&
    ln -s "$REAL/node_modules" "$M/node_modules" && echo "$M"
}
rmcopy3() { case "$1" in /home/daniebo/.cache/tmp/forge-p3-*) rm -rf "$1" ;; esac; }
```

- No network call and no paid call run in Phase 3. `./forge render`, `sprites`, `all`, and the watch mode start a headless browser inside the CLI.
  That is the live proof of the commands and not a browser review.

## 11. Architecture guardrails and changed-contract risk

- Phase 3 changes no production path. P3-FROZEN checks it. A change in `src/`, `scripts/`, `packs/`, `tsconfig.json`, `measure/tools/`, or `measure/scope-map.tsv`
  after the phase base reopens Phase 2 (new reviews and gates).
- The one resolver, the one guard (`assertContainedPath`), the callers of `listAssets`, `assetPath`, and `checkDefinition` (`src/cli/forge.ts` and `vite.config.ts`),
  and the two readers of `measure/scope-map.tsv` are accepted Phase 2 facts. Phase 3 documents them and does not change them.
- The documents change in T6 and T8. A document claim must agree with the code (A11): NIT-1 to NIT-8 compare each quoted text with its source file.
- T4 edits the plan of another track. RT-1 checks that the diff touches that `plan.md` only.
- Shared checkout rules: commit explicit paths only. Never run `git stash`, `reset`, or `checkout` outside the own file. No probe writes to a production `out/` path.
  Use `git commit -- <paths>`, and check `git diff --cached --name-only` first.

## 12. The aggregate suite

- `PROJECT_TESTS` (Phase 3) is the command of section 3. It is the command that the orchestrator used for the Phase 2 gates. It needs `DISPLAY` unset (WebGL) and `TMPDIR`
  on disk (the per-user quota of `/tmp`).
- Two foreign groups are excluded, each with a named owner:
  - `tests/preset-colour.test.ts`: one row fails (`science-p3-ben: asset is not in the pin`). Owner: the science P3 assets (asset commit `9af37d95`). Measured again on 2026-12-08: 1 of 4 rows fails.
  - `tests/games/magic-defense/views-*.test.ts`: browser tests time out under load. Owner: track `game_magic_defense_rebuild_20261029`.
- The exclusion list does not grow. The executor records `excluded_files=<n>` (`ls tests/preset-colour.test.ts tests/games/magic-defense/views-*.test.ts | wc -l`; 25 on 2026-12-08)
  and the two owner lines. A third foreign group needs a named owner in the plan and a decision of the orchestrator.
- The gate passes at exit 0. A non-zero exit passes only when `owned_failures=0` and every failing file is foreign with a named owner. Owned files are
  `tests/pack.test.ts`, `tests/pack-adversarial.test.ts`, `measure/tests/measure-tools.node.mjs`, and every test whose failure traces to `P2_PATHS`.
  Silence about a foreign failure fails the gate (A5). Section 24 gives the classifier (` FAIL  <file>` lines of the vitest output).
- Run `PROJECT_TESTS` once, after PG-0 and before T6 to T9. The documents do not affect any test. If a later task changes a test or production file, rerun it.
- The Typing Duel track still commits tests in the shared tree. A new foreign failure follows the rule above.

## 13. Artifact tests versus live behavior tests

- Artifact checks: DOC-01 to DOC-12, NIT-1 to NIT-8, TD-1, RT-1, LK-1, LK-2, P3-FROZEN, ISO-1, and the `meshes:` read of RC-1. They prove that text or a file state exists.
- Live behavior: RC-1, TARGET, `PROJECT_TESTS`, TM-01 to TM-08, PACK-E10, PACK-E12, and CHK-1. They run real tools and the real CLI.
- Known limits: (1) `part-check` calls a changed mesh a note, so TM-01 and RC-1 read the `meshes:` line (section 1). (2) Stage 1 has no Riven equipment asset, so the same-pack
  `avatar-base` lookup of `forge check` has no live case (static check only). (3) The Phase 2 mutation table was not rerun in full (section 20).

## 14. Risk and review applicability

| Phase | Risk | Reason |
| --- | --- | --- |
| P1 | medium | Accepted. |
| P2 | high | Accepted. |
| P3 | medium | It runs real tools, edits the plan of another track, writes documents, and states "stage 1 done". The tool runs use a temp copy, so the real tree takes no tracked write. |

| Review | P3 |
| --- | --- |
| Correctness review (Review A) | Yes. It audits T1 to T9 against the plan: every labeled line, the PG-0 diff (types only), the order of the status text (last), and the documents against the code (A11). |
| Security review | Yes, limited. The `[b]` line and the Google Task body (the exact command `rm /home/daniebo/Desktop/fantasy-asset-forge`, no trailing slash, link only; the track never runs it). The isolation of the T3 runs (temp copy, temp index, empty real index). The F11 debt text. P3-FROZEN. |
| UX and API review (Review C) | Yes, limited. The Nit text against the code strings, the one `FORGE_DEBUG` exception, and the `AGENTS.md` loop lines. |
| Adversarial testing | No. Phase 2 ran 25 tests and two fresh mutations (section 20). Phase 3 records the evidence limit. |
| Browser review | No. No browser surface. A Read of `out/<pack>/pack-smoke/render.png` is an image look, not a browser run. |

## 15. Anti-pattern coverage

| Id | Phase | Defense | Falsifier |
| --- | --- | --- | --- |
| A2 consent-blind publish | none | The track publishes no case study. The Google Task and the PM note are internal. | None. |
| A3 digit-only count | P3 | Every record uses labeled integers (section 22 lists them). Checks parse the label. | A record cites a bare digit, or a check passes on a date. |
| A4 vacuous pass | P3 | TM-01 has a control that must fail (a colour change gives `OVER` and exit 1). PACK-E10 shows the stale file before and after. TM-07 has a control without an entry (no `pack-smoke` in the page). RC-1 reads the `meshes:` line, because the `PASS` verdict ignores a moved mesh. NIT checks show the old text present today and gone after. | A control that passes, a missing label, or a check that cannot fail. |
| A5 false claim | P3 | The plan quotes each command, exit code, and label. "All checks pass" only beside quoted output. A foreign failure carries a named owner. The `_flat-render` file is named, not hidden. | A plan claim disagrees with the quoted output. |
| A6 registry overstatement | P3 | The status "stage 1 done" is written in T8, after T1 to T7 pass. The `tracks.md` line changes in T9 only. The `[b]` line stays open: the track never claims the link removal. | A line claims done before its evidence, or the `[b]` line closes. |
| A7 over-broad filter | P3 | Anchors use `grep -F` on the unwrapped text, exact strings with their punctuation, and section-scoped text. No bare English word is an anchor. | A check passes when the text is absent but a bare word appears elsewhere. |
| A9 archived track paths | P3 | No row reads a `measure/tracks/` path. RT-1 names the one rename-track path. | A test hard-codes a track path. |
| A10 generated-facts drift | P3 | `./measure/generate.sh` runs before `./measure/doctor.sh`. The `_flat-render` rule keeps a foreign fixture out of the committed inventory. | `node measure/tools/generate.mjs --check` exits non-zero on a clean checkout. |
| A11 doc-to-code drift | P3 | NIT-1 to NIT-8 compare each quoted text with the code. DOC-09 scans each backticked path. DOC-10 to DOC-12 check the three documents. | The document names a text, a path, or a behavior that the repository does not hold. |

Every row and check in this strategy has a falsifier. A check that cannot fail is not evidence.

## 16. Typecheck rule and the fix step PG-0

`pnpm typecheck` cannot exit 0 while TD-35 is open. The gate is the rule below. The executor runs `TSC_RUN` tagged `before` once at the start of T2, then PG-0, then `TSC_RUN` tagged `after`:

```bash
E='\([0-9]+,[0-9]+\): error TS'
errs() { grep -E "$E" "$1" | sed -E 's/\(.*//' | sort | uniq -c; }
B=/tmp/opencode/riven-p3-tsc-before.txt; A=/tmp/opencode/riven-p3-tsc-after.txt
echo "tsc_errors_before=$(grep -cE "$E" $B) tsc_errors_after=$(grep -cE "$E" $A)"
echo "tsc_owned_errors=$(grep -cE '^(src/pack\.ts|src/pipeline\.ts|src/cli/forge\.ts|tests/pack\.test\.ts|tests/pack-adversarial\.test\.ts|packs/)' $A)"
echo "tsc_new_lines=$(diff <(errs $B) <(errs $A) | grep -c '^>')"
```

The gate is `tsc_owned_errors=0` and `tsc_new_lines=0`. The owned prefixes now include `tests/pack-adversarial.test.ts`. The error count of an old foreign file may fall. A foreign file may not gain an error.
Measured at the strategy start: `tsc_errors_before=56`, `tsc_owned_errors=3`. Expected after PG-0: `tsc_errors_after=53`, `tsc_owned_errors=0`, `tsc_new_lines=0` against the Phase 2 end state.

PG-0 (T2, first step): fix the three errors of `tests/pack-adversarial.test.ts` (line 199: the `[program, ...args]` destructure; line 284: the `[script, arg]` destructure).
The fix is type-only: a typed tuple list or a non-null handling. No assertion, no row title, and no expected text changes. Then `adv_tests=25` still holds
(`grep -cE "^\s+it\(" tests/pack-adversarial.test.ts`), the file passes its 25 rows, and the plan records the new SHA-256 of the file. The two Phase 1 test files stay unchanged.

## 17. Phase base

The orchestrator captures the immutable `phase_base_sha` for Phase 3 at one point: right after the Phase 3 strategy commit lands and before the executor edits any file outside `measure/`
(the first such edit is PG-0, or the render of T1 that rewrites `out/rogue/`). The value is the commit that last changed this file:

```bash
git log -1 --format=%H -- measure/tracks/riven_pack_layout_20261009/test-strategy.md
```

This form stays correct when a foreign commit lands after the strategy commit, and when the later log commit of this role lands (the log commit does not touch this file).
Then run `git merge-base --is-ancestor <phase_base_sha> HEAD` and require exit 0. This file names no phase base SHA, because a SHA from before the strategy commit is not the phase base.
P3-FROZEN reads this base. The Phase 2 base `afa3691f` stays the base of the Phase 2 records.

## 18. Exit conditions

Phase 1 and Phase 2: accepted.

Phase 3 ends when all task lines are `[x]` with evidence lines (the `[b]` line stays `[b]`) and these hold:

- The closeout gate of section 4 passes.
- The plan quotes each command, its exit code, and its labeled lines (A5). It quotes the TM lines and the control lines, the typecheck lines, the `TARGET` and `PROJECT_TESTS` results with
  `owned_failures` and the named foreign owners, and the new SHA-256 of `tests/pack-adversarial.test.ts`.
- The plan records `phase_base_sha`.
- The closeout restates the evidence limit of the Phase 2 mutation table (section 20) and names the debt rows (TD-83 with F11).
- The orchestrator then runs the correctness, security (limited), and UX and API (limited) reviews of Phase 3 and closes the track with the `[b]` line open.

## 19. Questions and defaults

| Question | Default |
| --- | --- |
| Three type errors in `tests/pack-adversarial.test.ts` make the typecheck rule fail (section 16). Who fixes them? | The T2 executor, with type annotations only, before the gates. The plan records the new SHA-256. |
| Review B F11: code fix or debt? | Debt. Extend TD-83 (the file has 50 lines, the maximum, so add no row). Reasons: (1) no call is known to reach the root (unproven: clip membership does not itself prove safe path segmentation); (2) the shared guard is accepted Phase 2 code, so a change reopens Review A and Review B after the gate; (3) a test cannot show the wiring live, because no reachable path is known. The exit condition is a strict-child option on the guard, used by `rmGuarded`, with a row in `tests/pack-adversarial.test.ts`. |
| Do the T3 cases run in the real tree or on a temp copy? | On a temp copy with the real `.git` and a temp index (section 23). The real `reviews.json`, the real index, `out/preview/`, and `out/review-cards/` stay untouched. The real-tree variant needs restore steps (section 23, last block). |
| TM-07 needs the review entry in place. | It runs after TM-05 inside the copy, with the entry in place, and a control without the entry (orchestrator decision of the Phase 2 note). |
| Does Phase 3 rerun the full Phase 2 mutation table? | No. Adversarial testing does not apply to Phase 3. The closeout restates the evidence limit: M-04 to M-16 and M-19 to M-22 map to passing frozen rows without a fresh mutation run; M-17, M-18, and MUT-1 to MUT-3 ran fresh. A sweep of 17 mutations on a temp copy is the optional close of that limit. |
| `pnpm typecheck` cannot exit 0 (TD-35). | The rule of section 16. |
| The `_flat-render-r2c-2505691.ts` file makes the inventory dirty, so the full doctor fails. | Do not commit `measure/generated/asset-inventory.json` while the file exists, because the committed facts would then list a foreign fixture and go stale when the owner removes it. Ask the render-options test track to remove the fixture before T9 (the orchestrator sends the note). `generate --check` exits 0 in the working tree; a clean checkout stays green. |
| The guard warns that three Phase 1 `[x]` task lines have no 7-character SHA at the line end. | The orchestrator decides in T9. This role changed no Phase 1 line. |
| Does a foreign failure in `PROJECT_TESTS` block the closeout? | No, when `owned_failures=0` and each failing file has a named owner (section 12). |
| May the commits reach the remote? | No, not before the orchestrator closes the track. CI runs the measure node test. |

## 20. Phase 2 record (accepted)

| Round | Green commit | Review result at that round | What it fixed |
| --- | --- | --- | --- |
| 1 | `f551c047` (tasks 2 to 9: `f5dc0bce`, `6b3c472d`, `237bd448`, `18b6d376`, `ae5ef9ab`, `827ccc7c`, `ed6b839e`) | `b7a888df`: A, B, C fail | The resolver, the loader, the CLI, the scaffold, the smoke source, the scope column, the tools. |
| 2 | `2dd39fd7` | `7730b517`: A, B, C fail | Positional count, bounded pack input, links refused, pack-aware preview, `mesh-same` options and exits. |
| 3 | `8114aeb9` | `8282da5d`: B fail (F1, F9); A, C pass | The one guard `assertContainedPath`, the manifest read through one descriptor, `mesh-same` ownership. |
| 4 | `25ceb4ab` | `d72c158c`: B fail (F1, F9); A, C pass | Every CLI write goes through a guard; the page tools guard their files. |
| 5 | `b4c92c8e` | `0b080c39`: A R5-F1, B F10 fail; C pass | The implicit output root is checked from the repository root; a refusal is one line. |
| 6 | `b515f89e` | `59734669`: A, B, C, adversarial pass | The pack boundary beside the repository boundary (regression fix). |

Closing facts: the adversarial role added `tests/pack-adversarial.test.ts` (25 rows, commit `7586cc38`). The phase acceptance passed at `98c8c78d`. F5 and F6 are closed
(F5 raw probes: control `server_started=1`, four refusals `server_started=0`; F6 flip `import_to_pass=51 assert_to_pass=8 kept_pass=2 unflipped=0`).
The typecheck of Phase 2 ended at `tsc_errors_after=53`, `tsc_owned_errors=0`, `tsc_new_lines=0` (before the adversarial file).
Evidence limit (acceptance finding 2): the adversarial role mapped M-04 to M-16 and M-19 to M-22 to passing frozen rows and ran fresh mutations for M-17 and M-18 only.
The Green role ran MUT-1 to MUT-3 fresh in every round. Carried items: Review C Nits F14 to F18 and F20 (T6), the `FORGE_DEBUG` exception (T6), Review B F11 (T7), the TD-83 ratings writer debt (open).

## 21. Accepted contract facts that Phase 3 documents

Threat model (in `docs/pack-layout.md`, section `Threat model`, and in `spec.md`): Forge is a local tool of one user on their own checkout. In scope: a link or path that leaves the repository
or the pack, a hostile pack id or manifest, and a delete or overwrite of a path that the tool did not create. Out of scope: a hostile process that races a check against its operation.
Each guard checks the complete path immediately before the operation. The one guard is `assertContainedPath(target, root, { kind, missing, repoRoot, rootLink })` in `src/pack.ts`; a tool
that cannot import it applies the same rule in its own code (`mesh-same`, `set-review`, `record-reviews`, `part-check`, and the two page tools).

Output roots. An implicit root (`out/`, `out/<pack>/`, `out/preview/`, the review page folder) must be a real folder inside the repository; the check starts at the repository root and has two
boundaries: the repository, and the selected output folder. An explicit root (`--out`, `--into`) may be anywhere, may be a link, and has the second boundary only, below the folder.
A refusal is one stderr line, exit 1, no stack trace. Limits: a pack id has at most 64 characters; `pack.json` is a regular file of at most 65536 bytes; a schema error is one fixed sentence per issue of at most 200 characters.

Texts that a document or a check quotes (the source file is the truth, A11):

| Text | Source | In `docs/pack-layout.md` and `spec.md` at `98c8c78d` |
| --- | --- | --- |
| `output folder is a link: <path>` | `src/cli/forge.ts`, both page tools | Yes. |
| `output path is not a folder: <path>` | `src/cli/forge.ts` | Yes. |
| `output folder is outside the repository: <path>` | `src/cli/forge.ts`, both page tools | No (Nit F20, T6). |
| `output path is outside the output folder: <path>` | `src/cli/forge.ts` | No (Nit F20, T6). |
| `Source pack '<id>' has a link that leaves its folder: <path>.` | `src/pack.ts` | Yes. |
| `mesh-same: <path> exists already; remove it by hand, the tool removes only what it creates` (exit 2) | `scripts/mesh-same.mjs` | No (Nit F14, T6). |
| `<tool>: --pack is not supported in stage 1` and `scripts/<tool>.ts: FORGE_PACK other than chibi-quest is not supported in stage 1` (exit 2) | the three avatar tools | Yes. |
| `pack-paths takes no asset name.` | `src/cli/forge.ts` | Yes. |

The `FORGE_DEBUG=1` startup line (`[<n> ms] cli start`) precedes the `pack-paths` JSON on stdout. The documents say that stdout holds the JSON only; this is the one exception (T6).

## 22. Phase 3 task checks

Each check prints a labeled line. The commands are in section 24 (T1 to T2, T4 to T9) and section 23 (T3). A check that prints no label fails.

| Id | Task | What it proves | Expected and falsifier |
| --- | --- | --- | --- |
| RC-1 | T1 | Rogue rebuilt at the final tree equals the Phase 2 baseline: no foreign engine change since `d7a708f6`, the baseline is the fast one, every body is identical, the images are within 0.5%. | `rogue_foreign_engine_changes=0`, `rc1_render_exit=0`, `rc1_compare_exit=0`, `rc1_pass=1`, `rc1_meshes=<n>/<n>` with equal numbers (17/17 measured), `rc1_images_over=0`. A moved mesh makes the two numbers differ even when the verdict is PASS. |
| PG-0 | T2 | The three type errors are gone and the test file keeps 25 rows. | `adv_tests=25`; `tsc_owned_errors=0` after the fix (3 before). |
| TSC | T2 | The typecheck rule of section 16. | `tsc_owned_errors=0 tsc_new_lines=0`; `tsc_errors_after` of 53 or less. |
| TARGET | T2 | The three contract test files pass, and the two Phase 1 files are unchanged. | The expected lines of section 3. SHA-256 of the two Phase 1 files equals section 1. |
| PT | T2 | The aggregate suite with the two named exclusions. | Exit 0, or `owned_failures=0` with every failing file named. `excluded_files=<n>` recorded. |
| TM-01 | T3 | `part-check` save and compare for the pack, with a rebuild between, and a control that fails. | `tm01_compare_exit=0 tm01_pass=1 tm01_meshes=1/1`; control `tm01_control_compare_exit=1 tm01_control_over>=1`. |
| TM-02 | T3 | `mesh-same` for the pack. | `tm02_exit=0 tm02_same=1 tmp_files=0`. |
| TM-03 | T3 | `forge all` builds the sprites; `review-cards.py` writes the card. | `tm03_all_exit=0 tm03_sprites_preview=1`, `tm03_cards_exit=0 tm03_card=1`. |
| TM-04 | T3 | `record-reviews.py` writes the pack file and leaves the default file. | `tm04_exit=0`, `tm04_entry=pack-smoke`, `tm04_docs_unchanged=1`. |
| TM-05 | T3 | `set-review.mjs` writes the entry and leaves no lock. | `tm05_exit=0 tm05_overall=6 tm05_lock=0 tm05_docs_unchanged=1`. |
| TM-06 | T3 | `commit-review-entry.mjs` stages `reviews.json` only, in the temp index. | `tm06_exit=0`, `tm06_staged=packs/riven-lands/reviews.json`, `real_index_during=0`. |
| TM-07 | T3 | The review page lists `pack-smoke` with the entry in place, and not without it. | `tm07_exit=0 tm07_pack_smoke` of 1 or more; control `tm07_control_pack_smoke=0`. |
| TM-08 | T3 | The preview page lists `pack-smoke`. | `tm08_exit=0 tm08_pack_smoke` of 1 or more. |
| PACK-E10 | T3 | The flat pass removes a stale file. | `e10_stale_before=1 e10_exit=0 e10_stale_after=0`. |
| PACK-E12 | T3 | The watch mode names the pack folder, rebuilds once, and stops on Ctrl+C. | `e12_watching=1 e12_changed_lines=1 e12_exit=130 e12_leftover=0`. |
| CHK-1 | T3 | `forge check pack-smoke --pack riven-lands` exits 0. | `check_exit=0`. |
| ISO-1 | T3 | The real tree did not change in T3. | `real_index_after=0`, equal `docs/character-reviews.json` hash, `packs_status_after=0`, `reviews_real=1`. |
| RT-1 | T4 | The rename track diff touches its `plan.md` only; Phase 5 task 1 and 2 are `[x]` with results, task 3 stays open with a defer note. | `rename_files=1 rename_other=0 rename_t1=1 rename_t2=1 rename_t3_open=1`. |
| LK-1 | T5 | The link evidence is true: the link target, no process, no code line, the six files. | `link_target=advantage-forge link_procs=0 link_code_hits=0 link_pm_files=6`. |
| LK-2 | T5 | The `[b]` line holds the Google Task id, and the exact command. | `b_lines=1 b_placeholder=0 b_command=1`. Today `b_placeholder=1`. |
| NIT-1 to NIT-8 | T6 | The documents close the Nits and agree with the code (section 24). | Each old text gone, each new anchor present, each quoted text found in its source (A11). Measured today: old texts present, new anchors absent. |
| TD-1 | T7 | TD-83 names F11, the budget holds. | `td83_rows=1 td83_f11=1 td83_strict=1`, `td_lines` of 50 or less, `budget_exit=0`. Today `td83_f11=0 td83_strict=0 td_lines=50`. |
| DOC-10 | T8 | `docs/pack-layout.md` says stage 1 done, records 2026-10-20, and drops the deferral text. | `doc10_status=1 doc10_date=1 doc10_old=0`. |
| DOC-11 | T8 | The roadmap Status section no longer says "No Riven Lands source exists yet." and names the track. | `doc11_old=0 doc11_track=1`. |
| DOC-12 | T8 | The loop section of `AGENTS.md` shows `--pack` and `pack-paths`. | `doc12_pack=1 doc12_paths=1`. Today 0 and 0. |
| P3-FROZEN | T9 | No production path changed since the phase base, and the two Phase 1 test files are unchanged. | `frozen_changed=0`, both SHA-256 values equal section 1. |
| CL-1 | T9 | The facts are generated, both doctors pass, and no foreign fixture dirties the inventory. | `generate_exit=0 doctor_exit=0 checks_exit=0 flat_fixture=0 inv_diff_lines=0`. With `flat_fixture=1` the full doctor exits 1 with the one error `committed generated facts differ from the working tree` (measured at the strategy end: `doctor_exit=1`, `inv_flat_lines=2`, `inv_diff_lines=11` before the status commit). The closeout then waits for the fixture owner and claims no green doctor. |

## 23. T3 runbook: the tool and manual cases on a temp copy

Why a copy: TM-04 to TM-06 write a tracked file, TM-06 stages into the shared index, TM-08 rewrites the shared page `out/preview/`, and TM-03 writes into the shared `out/review-cards/`.
The copy keeps all of them away from the real tree. The copy reads git objects through the real `.git` (`GIT_DIR`) and uses its own index file. The temporary index isolates staging, not the object store: TM-06 calls `git hash-object -w`, which writes a blob into the real object store. The probe holds synthetic ratings only. A run that needs complete Git isolation uses a separate object store. The evidence quotes copy paths.
The copy lives under `/home/daniebo/.cache/tmp/` and `rmcopy3` removes it at the end. The block ran end to end on 2026-12-08 (the control of TM-01 is the corrected one below).

```bash
REAL=/home/daniebo/Desktop/advantage-forge; HEAVY=/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh
NOX='env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp FORGE_SLOTS=0'
cd "$REAL" || exit 1
echo "real_index_before=$(git diff --cached --name-only | wc -l) docs_sha_before=$(sha256sum docs/character-reviews.json | cut -c1-12) packs_status_before=$(git status --short packs | wc -l)"
M=$(mkcopy3) || exit 1
export GIT_DIR=$REAL/.git GIT_WORK_TREE=$M GIT_INDEX_FILE=$M/.p3-index
git read-tree HEAD
cd "$M" || exit 1; L=$M/log; mkdir -p $L; before_docs=$(sha256sum docs/character-reviews.json | cut -c1-12)

echo "--- TM-01"
$NOX ./forge sprites pack-smoke --pack riven-lands --fast > $L/tm01-a.out 2>&1; echo "tm01_sprites_exit=$?"
node scripts/part-check.mjs save pack-smoke --pack riven-lands > $L/tm01-save.out 2>&1; echo "tm01_save_exit=$? $(cat $L/tm01-save.out)"
$NOX ./forge sprites pack-smoke --pack riven-lands --fast > $L/tm01-b.out 2>&1; echo "tm01_rebuild_exit=$?"
node scripts/part-check.mjs compare pack-smoke --pack riven-lands > $L/tm01-compare.out 2>&1
echo "tm01_compare_exit=$? tm01_pass=$(grep -c '^result PASS' $L/tm01-compare.out) tm01_meshes=$(sed -nE 's/^meshes: ([0-9]+) of ([0-9]+) bodies identical$/\1\/\2/p' $L/tm01-compare.out)"
cp packs/riven-lands/assets/pack-smoke.ts $L/pack-smoke.keep
sed -i 's/#8a8a8a/#ff0000/' packs/riven-lands/assets/pack-smoke.ts
$NOX ./forge sprites pack-smoke --pack riven-lands --fast > $L/tm01-c.out 2>&1
node scripts/part-check.mjs compare pack-smoke --pack riven-lands > $L/tm01-control.out 2>&1
echo "tm01_control_compare_exit=$? tm01_control_over=$(grep -c OVER $L/tm01-control.out)"
cp $L/pack-smoke.keep packs/riven-lands/assets/pack-smoke.ts

echo "--- TM-02"
node scripts/mesh-same.mjs pack-smoke --pack riven-lands > $L/tm02.out 2>&1
echo "tm02_exit=$? tm02_same=$(grep -c '^SAME pack-smoke' $L/tm02.out) tmp_files=$(find . -name 'tmp-mesh*' -not -path './node_modules/*' | wc -l)"

echo "--- TM-03"
HEAVY_MIN_AVAIL_MB=1500 bash $HEAVY -c "cd $M && $NOX ./forge all pack-smoke --pack riven-lands > $L/tm03-all.out 2>&1"; echo "tm03_all_exit=$?"
echo "tm03_sprites_preview=$(ls out/riven-lands/pack-smoke/sprites/preview.png 2>/dev/null | wc -l)"
python3 scripts/review-cards.py out/review-cards pack-smoke --pack riven-lands > $L/tm03-cards.out 2>&1
echo "tm03_cards_exit=$? tm03_card=$(ls out/review-cards/pack-smoke.png 2>/dev/null | wc -l)"

echo "--- TM-04"
cat > $L/entry-record.json <<'EOF'
{"pack-smoke": {"overall": 5, "scores": [5,5,5,5,5,5,5,5,5,5,5], "summary": "TM-04 probe", "strengths": ["probe"], "issues": [], "next": []}}
EOF
python3 scripts/record-reviews.py $L/entry-record.json --pack riven-lands > $L/tm04.out 2>&1; echo "tm04_exit=$? $(cat $L/tm04.out)"
echo "tm04_entry=$(node -e 'console.log(Object.keys(JSON.parse(require("fs").readFileSync("packs/riven-lands/reviews.json","utf8"))).join(","))') tm04_docs_unchanged=$([ "$before_docs" = "$(sha256sum docs/character-reviews.json | cut -c1-12)" ] && echo 1 || echo 0)"

echo "--- TM-05"
cat > $L/entry-set.json <<'EOF'
{"overall": 6, "group": "Smoke", "scores": {"mockup": 6, "silhouette": 6, "proportion": 6, "shape": 6, "color": 6, "materials": 6, "detail": 6, "technical": 6, "gameReady": 6, "sprite": 6, "motion": 6}, "summary": "TM-05 probe", "strengths": ["probe"], "issues": [], "next": []}
EOF
node scripts/set-review.mjs pack-smoke $L/entry-set.json --pack riven-lands > $L/tm05.out 2>&1; echo "tm05_exit=$? $(cat $L/tm05.out)"
echo "tm05_overall=$(node -e 'console.log(JSON.parse(require("fs").readFileSync("packs/riven-lands/reviews.json","utf8"))["pack-smoke"].overall)') tm05_lock=$(ls -d packs/riven-lands/*.lock* 2>/dev/null | wc -l) tm05_docs_unchanged=$([ "$before_docs" = "$(sha256sum docs/character-reviews.json | cut -c1-12)" ] && echo 1 || echo 0)"

echo "--- TM-06 (temp index)"
node scripts/commit-review-entry.mjs pack-smoke --pack riven-lands > $L/tm06.out 2>&1; echo "tm06_exit=$? $(cat $L/tm06.out)"
echo "tm06_staged=$(git diff --cached --name-only | tr '\n' ' ')"
echo "real_index_during=$(GIT_DIR=$REAL/.git GIT_WORK_TREE=$REAL GIT_INDEX_FILE=$REAL/.git/index git diff --cached --name-only | wc -l)"

echo "--- TM-07 (entry in place, then the control)"
$NOX node scripts/character-review.mjs --pack riven-lands > $L/tm07.out 2>&1; echo "tm07_exit=$? tm07_pack_smoke=$(grep -c 'pack-smoke' out/riven-lands/review/data.js)"
cp packs/riven-lands/reviews.json $L/reviews.keep; printf '{}\n' > packs/riven-lands/reviews.json
$NOX node scripts/character-review.mjs --pack riven-lands > $L/tm07c.out 2>&1; echo "tm07_control_pack_smoke=$(grep -c 'pack-smoke' out/riven-lands/review/data.js)"
cp $L/reviews.keep packs/riven-lands/reviews.json

echo "--- TM-08"
$NOX node scripts/asset-preview.mjs --pack riven-lands > $L/tm08.out 2>&1; echo "tm08_exit=$? tm08_pack_smoke=$(grep -c 'pack-smoke' out/preview/data.js)"

echo "--- PACK-E10"
mkdir -p out/riven-lands/pack-smoke/flat && : > out/riven-lands/pack-smoke/flat/stale.png
echo "e10_stale_before=$(ls out/riven-lands/pack-smoke/flat/stale.png 2>/dev/null | wc -l)"
$NOX ./forge render pack-smoke --pack riven-lands --fast --bg none --flat > $L/e10.out 2>&1
echo "e10_exit=$? e10_stale_after=$(ls out/riven-lands/pack-smoke/flat/stale.png 2>/dev/null | wc -l)"

echo "--- PACK-E12"
PAT="src/cli/forge.ts render pack-smoke --pack riven-lands --fast --watch"
before=$(pgrep -fc "$PAT")
$NOX ./forge render pack-smoke --pack riven-lands --fast --watch > $L/e12.out 2>&1 &
PID=$!
for i in $(seq 1 90); do grep -q '^watching ' $L/e12.out && break; sleep 1; done
echo "e12_watching=$(grep -c '^watching packs/riven-lands/assets/ and src/' $L/e12.out)"
touch packs/riven-lands/assets/pack-smoke.ts
for i in $(seq 1 60); do [ "$(grep -c '^changed ' $L/e12.out)" -ge 1 ] && sleep 8 && break; sleep 1; done
echo "e12_changed_lines=$(grep -c '^changed packs/riven-lands/assets/pack-smoke.ts' $L/e12.out)"
kill -INT $PID; wait $PID; echo "e12_exit=$? e12_leftover=$(( $(pgrep -fc "$PAT") - before ))"

echo "--- CHK-1"
$NOX ./forge check pack-smoke --pack riven-lands > $L/check.out 2>&1; echo "check_exit=$? $(head -1 $L/check.out)"

echo "--- ISO-1"
cd "$REAL"; unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
echo "real_index_after=$(git diff --cached --name-only | wc -l) docs_sha_after=$(sha256sum docs/character-reviews.json | cut -c1-12) packs_status_after=$(git status --short packs | wc -l) reviews_real=$(cmp -s packs/riven-lands/reviews.json <(printf '{}\n') && echo 1 || echo 0)"
rmcopy3 "$M"
```

Rehearsal results on 2026-12-08 (copy at `98c8c78d`): `tm01_compare_exit=0 tm01_pass=1`, control `tm01_control_compare_exit=1` with 10 images `OVER` (changes of 45% to 56%); `tm02_same=1 tmp_files=0`;
`tm03_card=1`; `tm04_docs_unchanged=1`; `tm05_overall=6 tm05_lock=0`; `tm06_staged=packs/riven-lands/reviews.json real_index_during=0`; `tm07_pack_smoke=1`, control 0; `tm08_pack_smoke=1`;
`e10_stale_before=1 e10_stale_after=0`; `e12_changed_lines=1 e12_exit=130`; `check_exit=0`; `real_index_after=0`, hashes equal, `packs_status_after=0`.
A first control with a bigger box passed: a uniform scale gives the same auto-fitted sprite, and the mesh change is a note. The colour change is the working control.

The real-tree variant (only on an orchestrator order) needs these restore steps: `printf '{}\n' > packs/riven-lands/reviews.json` (never `git checkout --`); a temp index for TM-06
(`GIT_INDEX_FILE=/tmp/opencode/riven-p3-index git read-tree HEAD` first); a backup of `out/preview/` with `cp -a` before TM-08 and a copy back after; `test ! -e out/review-cards/pack-smoke.png` before TM-03 and a removal of that one file after.

## 24. Check commands for T1 and T2 and T4 to T9

Run from the repository root. Each block ran on the tree at `98c8c78d`, or on a fixture, in the state that section 22 names.

```bash
REAL=/home/daniebo/Desktop/advantage-forge; HEAVY=/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh
NOX='env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp FORGE_SLOTS=0'
BASE=$(git log -1 --format=%H -- measure/tracks/riven_pack_layout_20261009/test-strategy.md)   # section 17; the orchestrator records the value at the capture point
BEFORE=${BEFORE:-HEAD}   # RT-1 only: set it to the commit before the T4 commit
P3_FROZEN="src/pack.ts src/pipeline.ts src/cli/forge.ts tsconfig.json packs measure/scope-map.tsv measure/tools/common.mjs measure/tools/doctor.mjs scripts/part-check.mjs scripts/mesh-same.mjs scripts/review-cards.py scripts/record-reviews.py scripts/set-review.mjs scripts/commit-review-entry.mjs scripts/character-review.mjs scripts/asset-preview.mjs scripts/avatar-pack.ts scripts/avatar-price.ts scripts/rpg-skin.ts tests/pack.test.ts measure/tests/measure-tools.node.mjs measure/generate.sh measure/tools/generate.mjs scripts/proportion-check.mjs scripts/preset-colour-check.mjs scripts/typecheck-asset.mjs"

# ---- RC-1 (T1)
echo "rogue_foreign_engine_changes=$(git diff --name-only d7a708f6..HEAD -- src assets/rogue.ts assets/parts | grep -vE '^src/(cli/forge|pack|pipeline)\.ts$|^src/games/' | wc -l)"
$NOX ./forge render rogue --fast > /tmp/opencode/riven-p3-rc1.out 2>&1; echo "rc1_render_exit=$?"
node scripts/part-check.mjs compare rogue > /tmp/opencode/riven-p3-rc1c.out 2>&1
echo "rc1_compare_exit=$? rc1_pass=$(grep -c '^result PASS' /tmp/opencode/riven-p3-rc1c.out) rc1_meshes=$(sed -nE 's/^meshes: ([0-9]+) of ([0-9]+) bodies identical$/\1\/\2/p' /tmp/opencode/riven-p3-rc1c.out) rc1_images_over=$(grep -c OVER /tmp/opencode/riven-p3-rc1c.out)"

# ---- PG-0 and the project gates (T2): run TSC_RUN before, fix the test file, run TSC_RUN after, then:
echo "adv_tests=$(grep -cE '^\s+it\(' tests/pack-adversarial.test.ts)"; sha256sum tests/pack-adversarial.test.ts tests/pack.test.ts measure/tests/measure-tools.node.mjs
# the section 16 block prints the tsc labels; TARGET and PROJECT_TESTS are in section 3
echo "excluded_files=$(ls tests/preset-colour.test.ts tests/games/magic-defense/views-*.test.ts | wc -l)"
# when PROJECT_TESTS exits non-zero, classify its output (saved with: ... > /tmp/opencode/riven-p3-full.out 2>&1):
OWNED='^(tests/pack\.test\.ts|tests/pack-adversarial\.test\.ts|measure/tests/measure-tools)'
FAILF=$(grep -E '^ FAIL +' /tmp/opencode/riven-p3-full.out | awk '{print $2}' | sort -u)
echo "failing_files=$(echo "$FAILF" | grep -c .) owned_failures=$(echo "$FAILF" | grep -cE "$OWNED")"

# ---- RT-1 (T4): BEFORE is the commit before the T4 commit
R=measure/tracks/repo_rename_advantage_forge_20261002
echo "rename_files=$(git diff --name-only $BEFORE..HEAD -- $R | grep -c "^$R/plan.md$") rename_other=$(git diff --name-only $BEFORE..HEAD -- $R | grep -vc "^$R/plan.md$")"
echo "rename_t1=$(grep -cE '^- \[x\] Task: Add `packs/riven-lands/`' $R/plan.md) rename_t2=$(grep -cE '^- \[x\] Task: Get the owner' $R/plan.md) rename_t3_open=$(grep -cE '^- \[ \] Task: Remove the `\.\./fantasy-asset-forge`' $R/plan.md)"

# ---- LK-1 and LK-2 (T5)
echo "link_target=$(readlink /home/daniebo/Desktop/fantasy-asset-forge)"
echo "link_procs=$(pgrep -af fantasy-asset-forge | grep -vc 'pgrep -af')"
echo "link_code_hits=$(grep -rn fantasy-asset-forge src scripts tests 2>/dev/null | wc -l)"
echo "link_pm_files=$(cd /home/daniebo/Desktop/advantage-pr && timeout 60 grep -rl --include='*.md' 'Desktop/fantasy-asset-forge' . 2>/dev/null | grep -v node_modules | wc -l)"
P=measure/tracks/riven_pack_layout_20261009/plan.md
echo "b_lines=$(grep -c '^- \[b\] Task: Remove the' $P) b_placeholder=$(grep -c 'deferred:deletion Task <id>' $P) b_command=$(grep -cF 'Exact command: `rm /home/daniebo/Desktop/fantasy-asset-forge`. The command has no trailing slash.' $P)"
```

NIT checks (T6). The checks read the unwrapped text, so a line wrap inside a phrase does not hide it. The old texts are present today; the new anchors are absent today.
The ids map to the labels: NIT-1 is F14 (`nit14_*`), NIT-2 is F15 (`nit15_*`), NIT-3 is F16 (`nit16_*`), NIT-4 is F17 (`nit17_*`), NIT-5 is F18 (`nit18_*`),
NIT-6 is F20 in the two documents (`nit20_doc_*`, `nit20_spec_*`), NIT-7 is F20 in the code (`nit20_code_*`), and NIT-8 is the `FORGE_DEBUG` exception (`dbg_*`):

```bash
D=docs/pack-layout.md
S=measure/tracks/riven_pack_layout_20261009/spec.md
flat() { tr '\n' ' ' | tr -s ' '; }
sec() { awk -v h="$1" '/^## /{p=(index($0,h)>0)} p' "$D" | flat; }
has() { flat < "$2" | grep -cF -- "$1"; }
M14='exists already; remove it by hand, the tool removes only what it creates'
O15='A tool deletes only a path that it created in the same run.'
O16='A non-default pack runs the check on every command.'
O17='and nothing is written'
T20A='output folder is outside the repository: <path>'
T20B='output path is outside the output folder: <path>'
echo "nit14_doc=$(has "$M14" $D) nit14_spec=$(has "$M14" $S) nit14_code=$(has "$M14" scripts/mesh-same.mjs)"
echo "nit15_old_doc=$(has "$O15" $D) nit15_old_spec=$(has "$O15" $S) nit15_new_doc=$(sec 'Threat model' | grep -cF 'requested replacement') nit15_new_spec=$(has 'requested replacement' $S)"
echo "nit16_old_doc=$(has "$O16" $D) nit16_old_spec=$(has "$O16" $S) nit16_new_doc=$(sec 'Output paths' | grep -cF '`pack-paths`')"
echo "nit17_old_doc=$(has "$O17" $D) nit17_new_doc=$(sec 'Threat model' | grep -cF 'earlier outputs may already exist') nit17_new_spec=$(has 'earlier outputs may already exist' $S)"
echo "nit18_doc=$(has 'native filesystem error' $D) nit18_spec=$(has 'native filesystem error' $S)"
echo "nit20_doc_a=$(has "$T20A" $D) nit20_doc_b=$(has "$T20B" $D) nit20_spec_a=$(has "$T20A" $S) nit20_spec_b=$(has "$T20B" $S)"
echo "nit20_code_a=$(grep -cF 'output folder is outside the repository' src/cli/forge.ts scripts/character-review.mjs scripts/asset-preview.mjs | awk -F: '{s+=$2} END{print s}') nit20_code_b=$(grep -cF 'output path is outside the output folder' src/cli/forge.ts)"
echo "dbg_doc=$(has 'FORGE_DEBUG' $D) dbg_spec=$(has 'FORGE_DEBUG' $S)"
```

Expected after T6: `nit14_doc=1 nit14_spec=1 nit14_code=1`; `nit15_old_doc=0 nit15_old_spec=0 nit15_new_doc=1 nit15_new_spec=1`; `nit16_old_doc=0 nit16_old_spec=0 nit16_new_doc=1`;
`nit17_old_doc=0 nit17_new_doc=1 nit17_new_spec=1`; `nit18_doc=1 nit18_spec=1`; `nit20_doc_a=1 nit20_doc_b=1 nit20_spec_a=1 nit20_spec_b=1 nit20_code_a=4 nit20_code_b=1`; `dbg_doc=1 dbg_spec=1`.
The author may reword a sentence if the anchor phrase stays inside it: `requested replacement` (F15), `earlier outputs may already exist` (F17), `native filesystem error` (F18), and `FORGE_DEBUG` (the exception).
`nit20_code_a` counts the source hits of the third text in `src/cli/forge.ts` and the two page tools; `nit14_code` and `nit20_code_*` prove the quoted text exists in the code (A11).
Measured at the strategy start: `nit14_doc=0 nit14_spec=0 nit14_code=1`, `nit15_old_doc=1 nit15_old_spec=1`, `nit16_old_doc=1 nit16_old_spec=1`, `nit17_old_doc=1`, all new anchors 0, `nit20_code_a=4 nit20_code_b=1`, `dbg_doc=0 dbg_spec=0`.
Each fixed sentence must also stay true: after T6, DOC-01 to DOC-07 and DOC-09 print no failure line.

```bash
# ---- TD-1 (T7)
echo "td83_rows=$(grep -c '^| TD-83 ' measure/tech-debt.md) td83_f11=$(grep '^| TD-83 ' measure/tech-debt.md | grep -c 'F11') td83_strict=$(grep '^| TD-83 ' measure/tech-debt.md | grep -c 'strict-child') td_lines=$(wc -l < measure/tech-debt.md)"
bash scripts/measure/check_context_budget.sh; echo "budget_exit=$?"

# ---- DOC-10, DOC-11, DOC-12 (T8)
D=docs/pack-layout.md; flat() { tr '\n' ' ' | tr -s ' '; }
SP=$(awk '/^Status:/{p=1} p&&/^$/{exit} p' $D | flat)
echo "doc10_status=$(echo "$SP" | grep -ciE '^Status: [^.]*stage 1 (is )?(done|complete)') doc10_date=$(echo "$SP" | grep -cF '2026-10-20') doc10_old=$(flat < $D | grep -cF 'deferred until the Primary Advantage monorepo cutover is complete')"
echo "doc11_old=$(sed -n '/^## Status/,$p' measure/riven-lands-roadmap.md | flat | grep -cF 'No Riven Lands source exists yet.') doc11_track=$(sed -n '/^## Status/,$p' measure/riven-lands-roadmap.md | flat | grep -cF 'riven_pack_layout_20261009')"
echo "doc12_pack=$(sed -n '/^## The loop/,/^## Conventions/p' AGENTS.md | grep -c -- '--pack riven-lands') doc12_paths=$(sed -n '/^## The loop/,/^## Conventions/p' AGENTS.md | grep -c 'pack-paths')"

# ---- P3-FROZEN and CL-1 (T9)
echo "frozen_changed=$(git diff --name-only $BASE..HEAD -- $P3_FROZEN | wc -l) frozen_dirty=$(git status --short -- $P3_FROZEN | wc -l)"
sha256sum tests/pack.test.ts measure/tests/measure-tools.node.mjs
./measure/generate.sh; echo "generate_exit=$?"; ./measure/doctor.sh > /tmp/opencode/riven-p3-doctor.out 2>&1; echo "doctor_exit=$?"; node measure/tools/generate.mjs --check; echo "checks_exit=$?"
echo "flat_fixture=$(ls assets/_flat-render* 2>/dev/null | wc -l) inv_flat_lines=$(git diff -U0 HEAD -- measure/generated/asset-inventory.json | grep -c '_flat-render') inv_diff_lines=$(git diff -U0 HEAD -- measure/generated/asset-inventory.json | grep -c '^[-+][^-+]')"
```

`inv_flat_lines` of 1 or more with `flat_fixture=1` means the dirty inventory comes from the foreign fixture: commit the other generated files and not `asset-inventory.json`. At the strategy start `inv_diff_lines=11` (9 added, 2 removed lines) and `inv_flat_lines=2`.
`node measure/tools/generate.mjs --check` exits 0 in the working tree because the working inventory includes the fixture. A clean checkout has no fixture and the committed inventory, so CI stays green.
The full `./measure/doctor.sh` runs `tests/apk3d/imports.test.ts` and then compares the committed facts with the working tree. It fails on the fixture alone. Say so in the plan, and do not call the doctor green.

## 25. Evidence format

The plan and the log quote, as labeled lines: `phase_base_sha=`, the PG-0 and typecheck lines, the `TARGET` result, the `PROJECT_TESTS` result with `excluded_files=`, `owned_failures=`, and the foreign owners, the RC-1 line,
every TM line with the control lines and the ISO-1 line, RT-1, LK-1, LK-2, the NIT lines, TD-1, DOC-10 to DOC-12, DOC-09, `frozen_changed=`, and the CL-1 lines.
A check that did not run is named as not run. Nothing says "all checks pass" without the quoted lines (A5). Each task line in `plan.md` ends with its result (a commit SHA or an `Evidence:` line).
