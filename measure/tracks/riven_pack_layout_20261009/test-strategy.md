# Test strategy: Riven pack layout, Phase 1 Contract

Track: `riven_pack_layout_20261009`. Phase: P1, "Phase 1: Contract".
Role base: `be4b351f`. Section 17 names the phase base point.

## 1. Inputs and facts

- Read: `measure/index.md`, `measure/workflow.md`, `measure/lessons-learned.md`, `spec.md`, `plan.md`,
  `measure/runs/riven_pack_layout_20261009/spec-review-b934703f.json`, `docs/pack-layout.md`, and the code that the
  spec cites: `src/pipeline.ts`, `src/cli/forge.ts`, `measure/tools/common.mjs`, `measure/tools/doctor.mjs`,
  and `measure/tests/measure-tools.node.mjs`.
- Gap: `measure/anti-patterns.md` does not exist in this repository. This strategy uses the canonical list at
  `/home/daniebo/Desktop/measure/measure/anti-patterns.md` (A2 to A11; A1 and A8 are retired).
- Fact: the spec review passed at `b934703f` with 0 Blockers, 0 Majors, and 3 Nits (F18 to F20). Section 6 folds them.
- Fact: Phase 1 has three tasks. Task 1 edits `docs/pack-layout.md`. Task 2 writes `tests/pack.test.ts`.
  Task 3 edits `measure/tests/measure-tools.node.mjs`. Task 1 is `[~]` at the strategy start.
- Fact: `src/pack.ts`, `tests/pack.test.ts`, and the folder `packs/` do not exist at the strategy start.
- Baseline (heavy-run, exit 0): `node --test measure/tests/measure-tools.node.mjs` gave `tests 8`, `pass 8`, `fail 0`.
- Fact: `vitest run tests/pack.test.ts` on the missing file exits 1 with "No test files found".
  A non-zero exit alone is not Red. Section 9 demands row-level failures.
- Fact: `.github/workflows/measure.yml` runs the measure node test on every push. A pushed Red state turns CI red.
  Do not push between the Red commit and the Phase 2 Green commit.
- Fact: `tsc --noEmit` has a red baseline. TD-35 is open (38 errors in 13 files on 2026-11-21).
  The spec acceptance says `pnpm typecheck` passes. Section 16 gives a rule and section 19 asks.
- Fact: the environment has no `FORGE_PACK` variable at the strategy start. No row may depend on that.
- Terms: a "row" is one `it` or `test` block. A "check" is one shell command with a labeled result.

## 2. Phase 1 shape

| Task | Kind | Files | Evidence |
| --- | --- | --- | --- |
| T1 Contract text | Artifact | `docs/pack-layout.md` | Checks DOC-01 to DOC-08 (section 5) |
| T2 Red PACK rows | Live behavior | `tests/pack.test.ts` | Red run (section 9) |
| T3 Red MT rows | Live behavior | `measure/tests/measure-tools.node.mjs` | Red run (section 9) |

Red applies to T2 and T3. T1 has no code, so it uses the document checks of section 5.
The order is T1, T2, T3, as in the plan. Each task has one commit. Each commit lists explicit paths.

## 3. Commands

`RED_TEST_COMMAND` and `GREEN_TEST_COMMAND` use the same string. The two test runners differ, so one string runs both.
The string prints one labeled line, `vitest_exit=<n> measure_exit=<n>`, and exits 0 only when both runners exit 0.
The strategy role ran this exact string before the Red files existed. It printed `vitest_exit=1 measure_exit=0`.

```bash
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/pack.test.ts; a=$?; node --test measure/tests/measure-tools.node.mjs; b=$?; echo "vitest_exit=$a measure_exit=$b"; [ "$a" -eq 0 ] && [ "$b" -eq 0 ]'
```

Exit 75 means the lock is busy. Record `lock wait`, wait, and retry the same command.

Other commands:

| Name | Command |
| --- | --- |
| `PROJECT_LINT` | `./measure/doctor.sh --structural-only` |
| `PROJECT_CHECKS` | `node measure/tools/generate.mjs --check` |
| `PROJECT_TESTS` | `node node_modules/vitest/vitest.mjs run --maxWorkers=1`, through heavy-run |
| Typecheck | `node node_modules/typescript/bin/tsc --noEmit`, through heavy-run (rule in section 16) |

## 4. Gates per phase

| Phase | Red gate | Green gate | Closeout gate |
| --- | --- | --- | --- |
| P1 | `RED_TEST_COMMAND` ends in the failing state of section 9. T1 has DOC checks, not a Red run. | DOC-01 to DOC-08 print no `MISSING` or `FAIL` line. PROD-1 prints no path. `PROJECT_LINT` and `PROJECT_CHECKS` exit 0. | The plan quotes each command, its exit code, and its labeled counts. The plan records the SHA-256 of both test files and `rows_total`. The phase base is captured (section 17). |
| P2 | The Green role first runs `RED_TEST_COMMAND` and shows the same failing set. | `GREEN_TEST_COMMAND` exits 0 with the labeled counts of section 16. The two test files keep their Red SHA-256 values. SC-1, SC-2, INV-1, SR-1, and G-1 to G-3 pass. | `PROJECT_TESTS` exits 0 after `./measure/generate.sh`. `PROJECT_LINT` and `PROJECT_CHECKS` exit 0. The typecheck rule holds. |
| P3 | None. P3 verifies. | The plan cases TM-01 to TM-08, PACK-E10, PACK-E12, and `forge check` pass. The rogue compare prints PASS. | `PROJECT_TESTS` exits 0. `reviews.json` is back to `{}` plus one newline. The `[b]` deletion line stays open. `./measure/generate.sh` then `./measure/doctor.sh` exit 0. |

## 5. Task 1 checks: the contract text

The checks read `docs/pack-layout.md`. This strategy fixes five level-2 headings. The documentation author may
reword a heading if the anchor text stays inside it. Every check prints a `MISSING` or `FAIL` line when it fails.
The strategy role ran each check against the present file. Each one failed, so each one can fail.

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

Expected output: no line that starts with `MISSING` or `FAIL`, `order_ok=1`, and `tree_parts_lines` of 2 or more.
Falsifier: any of those lines, or a tree with `parts/` at pack level.

The path allowlist has two kinds of entry. `advantage-forge/assets/x.ts` is a provenance string, and
`packs/chibi-quest/` is the stage 2 layout. Both stay missing in stage 1. The paths under `packs/riven-lands/` and
`src/pack.ts` exist after Phase 2. The Phase 2 closeout runs the scan again with only the first two entries.

PROD-1 proves that Phase 1 wrote no production file. Run it after each Phase 1 commit:

```bash
git diff --name-only <phase_base_sha>..HEAD -- src/pack.ts src/pipeline.ts src/cli/forge.ts tsconfig.json packs \
  measure/scope-map.tsv measure/tools/common.mjs measure/tools/doctor.mjs scripts/part-check.mjs scripts/mesh-same.mjs \
  scripts/review-cards.py scripts/record-reviews.py scripts/set-review.mjs scripts/commit-review-entry.mjs \
  scripts/character-review.mjs scripts/asset-preview.mjs scripts/avatar-pack.ts scripts/avatar-price.ts scripts/rpg-skin.ts
```

Expected output: empty. The path list names the files that Phase 2 edits. A foreign commit on other paths
(for example, the Typing Duel track) does not show here. Falsifier: any printed path.

## 6. Spec deltas and derived text for the Red brief

| Id | Item | Treatment |
| --- | --- | --- |
| F18 | FR-6 says "fifteen tools". The table has fourteen scripts and `forge check`. | Wording only. The orchestrator edits one line of `spec.md`. No row and no code change. |
| F19 | `RESERVED_PACK_IDS` must hold `packs`, `preview`, and `review`. Both page folders share the `out/` namespace. | Rows PACK-09a to PACK-09d and check DOC-05. The message template is `Invalid source pack id '<id>': '<id>' is reserved for the out/<id>/ folder.` For `packs` it gives the exact spec text. The orchestrator patches FR-2 line 173 ("holds the one id `packs`") and the plan PACK-09 line before the Green brief. |
| F20 | The `list` branch at `src/cli/forge.ts:172-175` runs before `assetPath` and needs the pack. | Row PACK-17f. The Green brief says: resolve the pack after the command check and before every branch that uses the pack, `list` included. |
| Derived 1 | The spec gives no text for a bad scope header. | The row pins `measure/scope-map.tsv: header must be kind, source_id, source_path, pack, track_id`. This inserts `pack` into the present text. |
| Derived 2 | The spec says `Known assets: ...`. | The rows pin `Known assets: (none).` for an empty pack. The present code prints `(none)` the same way. |
| Derived 3 | The spec says the duplicate text "includes the pack id". | The row pins the present prefix `duplicate asset source_id props/torch` and the pack id on the same line. |
| Derived 4 | The spec gives schema errors the form `Invalid pack.json at packs/<id>/pack.json: <message>.` | The rows pin the prefix up to the colon and space. They do not pin the zod message. |
| Unpinned 1 | The spec does not fix `rootDir` for a non-default pack. | The rows assert that `rootDir` is an absolute string only. Section 19 asks. |
| Unpinned 2 | The spec does not say whether the `asset_sources` list holds `parts/` and `_` files. | MT-05 asserts the count only. MT-05 asserts nothing about those files in the list. |
| Default 1 | A folder `packs/chibi-quest/` with a manifest. | Row PACK-20e pins that `chibi-quest` appears once in the known list. |

## 7. Task 2 rules: `tests/pack.test.ts`

1. Each row title starts with its id, for example `PACK-05 FORGE_PACK only selects the environment pack`.
   An `it.each` title holds the id and the value. A tool can then parse the ids from the output.
2. Resolver rows load the module lazily: `const loadPack = () => import('../src/pack.js')`.
   Each row awaits it. A static import of a missing module fails the whole file and hides every row.
3. The rows are hermetic. A fixture root comes from `mkdtempSync(join(tmpdir(), 'forge-pack-'))`.
   The cleanup removes a path only after it checks `startsWith(tmpdir())`. No row writes to the real `out/`,
   `packs/`, `assets/`, or `docs/` (lesson of 2026-11-24).
4. Each resolver call passes an explicit `env` object. No row writes `process.env` or calls `vi.stubEnv`.
   The CLI rows test the default environment path.
5. No row mocks the file system. Fixtures are real temporary folders and files.
6. CLI rows spawn `join(ROOT, 'forge')` with `spawnSync`, `cwd: ROOT`, `encoding: 'utf8'`, and `timeout: 120_000`.
   The row timeout is `150_000`. The environment is `process.env` without `FORGE_PACK`, plus `FORGE_SLOTS=0`.
   `FORGE_SLOTS=0` stops the `./forge` wrapper from taking a build slot for `render` without `--fast`.
   No CLI row builds, so no row uses heavy-run.
7. Every exit-1 row asserts the exit code, the exact stderr text, and an empty stdout. The positive text
   assertion comes first. A negative-only assertion passes on any failure (A4).
8. Error text rows use `toBe` or an anchored regular expression with escaped dots. They never match a bare word (A7).
9. No row uses `.skip`, `.todo`, `.only`, or a conditional skip. Each row calls `expect.hasAssertions()`.
   An `it.each` list is a literal non-empty array. A skipped or empty row would pass without proof (A4).

### Rows

State: `R` fails at Red. `P` passes at Red and must stay green. Each fixture lives in a fresh temporary root.
Unless a row says otherwise, the fixture holds a valid `packs/riven-lands/pack.json` with the five FR-1 values.

| Id | Proves | Falsifier: the row fails when | State |
| --- | --- | --- | --- |
| PACK-01 | `resolveSourcePack(undefined, root, {})` on an empty root returns exactly the eleven fields. `id` is `chibi-quest`, `isDefault` is true, `manifest` equals `DEFAULT_SOURCE_PACK`, the built-in record of FR-1. Each path equals the default value of FR-2. `manifestFile` is null. | A field is missing or extra. A path is wrong. The resolver throws for a root with no folders. | R |
| PACK-01b | `findRepoRoot` from `<root>/packs/riven-lands/assets/parts` returns the root with `assets/` and `package.json`. `REPO_ROOT` equals `resolve(import.meta.dirname, '..')`. `ROOT`, `ASSET_DIR`, and `OUT_DIR` of `src/pipeline.ts` equal `REPO_ROOT`, `join(REPO_ROOT, 'assets')`, and `join(REPO_ROOT, 'out')`. The default root argument gives `REPO_ROOT`. | The walk stops at the wrong folder. The pipeline loses an export. | R |
| PACK-02 | A fixture `packs/riven-lands/pack.json` gives the non-default paths of FR-2. `manifest` equals the parsed file. `isDefault` is false. `manifestFile` is the file path. | A path lacks `packs/riven-lands/`. `isDefault` is true. | R |
| PACK-03 | The fixture holds `packs/chibi-quest/pack.json` with the text `{not json`. Explicit `chibi-quest` returns the PACK-01 result and does not throw. | The resolver parses the file and throws. | R |
| PACK-04 | `sourcePackOutDir` gives `join(root,'out','rogue')` and `join(root,'out','avatar-base+knight-helm+capped')` for the default pack. It gives `join(root,'out','riven-lands','pack-smoke')` and `join(root,'out','riven-lands','avatar-base+knight-helm+capped+tucked+reduced')` for the pack. `relative(pack.outDir, result)` has no `..` segment. | The pack folder is missing. The suffix words split the name. | R |
| PACK-05 | `FORGE_PACK` only: `riven-lands` selects the pack. An empty string and `undefined` give the default. `'  '`, `'riven-lands '`, and `'BAD'` throw the invalid id text. | The resolver trims. The resolver treats spaces as unset. The resolver ignores the variable. | R |
| PACK-06 | `--pack` wins: `('chibi-quest', root, {FORGE_PACK:'riven-lands'})` gives the default. `('riven-lands', root, {FORGE_PACK:'chibi-quest'})` gives the pack. `('BAD', root, {FORGE_PACK:'riven-lands'})` and `('', root, {FORGE_PACK:'riven-lands'})` throw the invalid id text. | The order is swapped. An empty or bad `--pack` falls back to the variable. | R |
| PACK-07 | With only `riven-lands` in the fixture, `resolveSourcePack('nope', root, {})` throws exactly `Unknown source pack 'nope'. Known packs: chibi-quest, riven-lands.` | The text differs by one character. | R |
| PACK-08 | `it.each` over `../x`, `a/b`, `UPPER`, `a.b`, the empty string, `..`, `riven-lands` plus a newline, and a leading space plus `riven-lands`. For each id, `checkPackId(id)` and `resolveSourcePack(id, root, {})` throw exactly `Invalid source pack id '<id>': use lower-case letters, digits, and hyphens only.` `checkPackId('riven-lands')` returns. `PACK_ID_PATTERN.source` is `^[a-z0-9-]+$` and its `flags` is the empty string. | A valid-looking hostile id passes. The pattern has a `g` or `m` flag. | R |
| PACK-09a to c | `it.each` over `packs`, `preview`, and `review`. The fixture holds a valid `packs/<id>/pack.json` for each. `checkPackId` and `resolveSourcePack` throw exactly `Invalid source pack id '<id>': '<id>' is reserved for the out/<id>/ folder.` | The reserved check is missing or runs after the folder read. | R |
| PACK-09d | `[...RESERVED_PACK_IDS].sort()` equals `['packs','preview','review']`. | The set holds fewer or more ids. | R |
| PACK-10 | The fixture holds `assets/rogue.ts` and the `riven-lands` pack. `resolveSourcePack('rogue', root, {})` throws the exact unknown text. | An asset name counts as a pack id. | R |
| PACK-11 | The fixture holds `packs/ghost/assets/` and no manifest. The resolver throws exactly `Source pack 'ghost' has no pack.json at packs/ghost/pack.json.` `listKnownPackIds(root)` omits `ghost`. | The text differs. The folder counts as known. | R |
| PACK-12 | `packs/broken/pack.json` holds `{not json`. The error matches `^Invalid pack\.json at packs/broken/pack\.json: .+\.$`. The message does not hold the fixture root path. | The path is absolute. The parse error escapes raw. | R |
| PACK-13a to g | `it.each` over seven defects of a valid object: an unknown key, a missing `spritePackId`, audience `tertiary`, sprite pack id `Secondary_Riven`, an empty `baseCharacter`, an empty `fitContractPath`, and id `riven_lands`. Each row asserts `sourcePackManifestSchema.safeParse(bad).success` is false and the unmodified object passes. Each row asserts that `resolveSourcePack('riven-lands', root, {})` throws a message that matches `^Invalid pack\.json at packs/riven-lands/pack\.json: `. | The schema accepts the defect. `.strict()` is missing. A key is optional. | R |
| PACK-14 | `packs/alpha/pack.json` holds a valid object with id `beta`. The error matches `^Invalid pack\.json at packs/alpha/pack\.json: ` and holds `beta`. | The folder and id equality check is missing. | R |
| PACK-15 | A fixture with `pack.json` only. `listAssets(pack)` equals `[]`. `assetPath('x', pack)` throws exactly `No asset 'x' in packs/riven-lands/assets/. Known assets: (none).` | The function throws on a missing folder. The text names `assets/`. | R |
| PACK-15b | Fixture files `b.ts`, `a.ts`, `_hidden.ts`, `notes.md`, and the folder `parts/` with `c.ts`. `listAssets(pack)` equals `['a','b']`. `listAssets()` holds `rogue` and equals `listAssets(resolveSourcePack(undefined, undefined, {}))`. | The list holds a hidden file, a part, or a wrong order. The default list changes. | R |
| PACK-16 | `./forge render ../evil --pack BAD` exits 1. Stdout is empty. Stderr holds the exact invalid id line for `BAD`. Stderr holds neither `Invalid asset name` nor `waiting for a build slot`. | The asset error comes first. A build starts. | R |
| PACK-16b | `./forge render ../evil --pack riven-lands` exits 1. Stderr holds `Invalid asset name '../evil': an asset name has no path separator.` and no `Invalid source pack id`. | The asset check is lost for a pack. | R |
| PACK-17a | `./forge pack-paths` exits 0. Stdout parses as JSON, ends in one newline, and holds exactly nine keys. Values equal the default column of FR-2. No path value starts with `/`. | A key is missing. A path is absolute. Extra text enters stdout. | R |
| PACK-17b | `./forge pack-paths --pack riven-lands` equals the `riven-lands` column of FR-2. | A value differs. | R |
| PACK-17c | `FORGE_PACK=riven-lands ./forge pack-paths` equals the pack column. The same call with `--pack chibi-quest` equals the default column. | The command ignores the variable or the option. | R |
| PACK-17d | `./forge pack-paths rogue` exits 1, prints `pack-paths takes no asset name.` to stderr, and prints nothing to stdout. | An extra positional passes. | R |
| PACK-17e | `./forge pack-paths --pack nope` exits 1 with an empty stdout. Stderr holds `Unknown source pack 'nope'. Known packs: chibi-quest, riven-lands`. | JSON reaches stdout on error. | R |
| PACK-17f | F20: `./forge list --pack riven-lands` exits 0. Its lines hold `pack-smoke` and omit `rogue`. `./forge list` exits 0. Its lines hold `rogue` and omit `pack-smoke`. | The `list` branch ignores the pack. | R |
| PACK-18a | A default flat folder `out/rogue/flat/` with `outRoot` `out/` is removed. The file `out/rogue/render.png` stays. | The folder stays. A sibling file goes. | R |
| PACK-18b | A pack flat folder `out/riven-lands/pack-smoke/flat/` with `outRoot` `out/riven-lands` is removed. The folders `out/riven-lands/other/flat/` and `out/other-pack/x/flat/` stay. | Another asset or pack loses a folder. | R |
| PACK-18c | The pack flat path with the default `outRoot` `out/` stays. A path `out/a/b/c/flat/` with `outRoot` `out/` stays. | The parent guard is missing. | R |
| PACK-18d | A flat folder that is a symlink to a folder with a file: the call keeps the link and the target file. | The call follows or removes a link. | R |
| PACK-18e | The asset folder `out/riven-lands/pack-smoke` is a symlink to `<tmp>/elsewhere/asset` with `flat/f.png`. The call keeps the target file. | A symlinked parent passes the guard. | R |
| PACK-18f | `removeFlatFolder(outRoot, outRoot)` keeps the root. A missing flat folder does nothing and does not throw. | The root goes. The call throws. | R |
| PACK-19a | Characterization: `assetPath('no-such-asset')` throws a message that starts exactly `No asset 'no-such-asset' in assets/. Known assets: `. | A regression of the default text. | P |
| PACK-19b | Characterization: ``checkDefinition({}, 'x')`` throws exactly ``assets/x.ts must `export default defineAsset({ ... })`.`` | A regression of the default text. | P |
| PACK-19c | `assetPath('pack-smoke', pack)` returns `join(root,'packs','riven-lands','assets','pack-smoke.ts')` when the file exists. A missing name throws the pack text with the sorted known names. | The default folder serves a pack name. | R |
| PACK-19d | ``checkDefinition({}, 'pack-smoke', pack)`` throws exactly ``packs/riven-lands/assets/pack-smoke.ts must `export default defineAsset({ ... })`.`` | The text names `assets/` only. | R |
| PACK-20a | The fixture holds `zeta`, `alpha`, and `riven-lands`, made in that order. `listKnownPackIds(root)` equals `['chibi-quest','alpha','riven-lands','zeta']`. | The default is not first. The rest is not sorted. | R |
| PACK-20b | `packs/ghost/` without a manifest, `packs/Bad_Name/pack.json`, and a loose file `packs/readme.md` stay out of the list. | A non-pack entry counts. | R |
| PACK-20c | A root without `packs/` gives `['chibi-quest']`. | The function throws. | R |
| PACK-20d | A pack whose `pack.json` holds `{not json` stays in the list. | The function reads manifest content. | R |
| PACK-20e | A folder `packs/chibi-quest/pack.json` gives `chibi-quest` once. | The default appears twice. | R |

Rows PACK-16b, PACK-17b, PACK-17c, and PACK-17f read the real `packs/riven-lands/` folder.
They turn green only after Phase 2 tasks 6 and 7 create the scaffold and the smoke source.
PACK-17f asserts `pack-smoke` and `rogue` only. The row never counts the whole Riven list, because later tracks add assets.

## 8. Task 3 rules: `measure/tests/measure-tools.node.mjs`

- The file imports only `../tools/common.mjs` and `node:*` modules. CI runs it without application dependencies.
  Add `readScopeMap` and `facts` to the present import.
- Rows reuse `fixture()` and `run()`. A scope file is written after `fixture()`. `writeFacts(root)` runs after
  every fixture change and before `run(root, ['--structural-only'])`.
- Fixture manifests hold the text `not json`. The doctor and `facts` must read no manifest content.
- Each title starts with its id. No row uses the `skip` or `todo` option. Each row holds at least one `assert` call.
- The present test `scope coverage accepts a planned catalog item without a source file` changes to the
  five-column header and the value `chibi-quest`. It gains the title prefix `MT-00 `. The new contract makes the
  four-column form an error, so the old text would fail after Green. It is row MT-00.

| Id | Proves | Falsifier: the row fails when | State |
| --- | --- | --- | --- |
| MT-00 | The updated present test: two rows with the pack value `chibi-quest`. The doctor exits 0. | The header or a row is not five columns. | R |
| MT-01 | `readScopeMap` reads a five-column header with two `chibi-quest` rows and one `riven-lands` row. `errors` is `[]`. `rows.map(r => r.pack)` equals `['chibi-quest','chibi-quest','riven-lands']`. The sorted keys of row 0 are the five names. | `pack` is hard-coded. A key is missing. | R |
| MT-02 | A four-column header gives `rows` equal to `[]` and `errors` equal to the one derived header text. The doctor exits 1 and stderr holds that text. | The old header still passes. | R |
| MT-03 | An empty pack value, a four-value row, and a six-value row each give `errors` equal to `['measure/scope-map.tsv:2: each row needs five tab-separated values']` and `rows` equal to `[]`. | The width check is lost. | R |
| MT-04a | A duplicate kind, source id, and pack row: the doctor exits 1. One stderr line holds `duplicate asset source_id props/torch` and `chibi-quest`. | The pack id is not in the line. | R |
| MT-04b | The same source id in a second pack (`riven-lands`, with `packs/riven-lands/pack.json` present): the doctor exits 0. | The key ignores the pack. | R |
| MT-04c | A row with pack `ghost-pack` and no folder, and a row with a folder `packs/halfway/` without a manifest: each gives exit 1 and the line `measure/scope-map.tsv: unknown source pack <id>`. | An unknown pack passes. | R |
| MT-04d | The `riven-lands` row stays and the `chibi-quest` row of `props/torch` goes: the doctor exits 1 and stderr holds `missing asset row for props/torch`. | A non-default row fills the default coverage. | R |
| MT-05 | `JSON.parse(facts(root).get('asset-inventory.json'))`. The fixture holds `assets/torch.ts`, `assets/parts/helm.ts`, `assets/_scratch.ts`, `scenes/camp.ts`, `packs/riven-lands/pack.json`, `packs/riven-lands/assets/pack-smoke.ts`, `packs/riven-lands/assets/parts/helmet.ts`, `packs/riven-lands/assets/_draft.ts`, `packs/ghost/assets/orphan.ts` (no manifest), and `demo/public/packs/model/1/pack.json`. `Object.keys(source_pack_counts)` equals `['chibi-quest','riven-lands']`. The Riven entry equals `{asset_sources:1, scene_sources:0, by_family:{}}`. The default entry equals `{asset_sources:1, scene_sources:1, by_family:{props:1}}`. The `pack-smoke` entry of `asset_sources` holds `pack: 'riven-lands'`, `family: null`, and `catalog_source_ids: []`. The `torch` entry holds `pack: 'chibi-quest'` and `family: 'props'`. The sorted keys of an asset entry are `catalog_source_ids`, `family`, `id`, `pack`, `source_path`. The `scene_sources` entry has `pack`. The keys `catalog`, `blueprints`, and `pack_files` stay. `pack_files` lists the model pack file. | A part, a `_` file, or a ghost pack counts. A manifest is read. A key is missing. | R |

## 9. Expected failing state at the end of Phase 1

Vitest, file `tests/pack.test.ts`:

- The output holds `Test Files  1 failed (1)` and one `Tests  <N> failed | 2 passed (<N+2>)` line. The Red role records `rows_total=<N+2>`.
- The two passing rows are `PACK-19a` and `PACK-19b`. No other row passes.
- Check `pack_ids_failing`: the sorted unique `PACK-NN` prefixes in the output lines that start with `FAIL`, with the
  letter suffix removed, number exactly 20. The `FAIL` lines hold no `PACK-19a` and no `PACK-19b`.
- A resolver row fails because `../src/pack.js` does not load. A CLI row fails on the text assertion,
  because the present CLI exits 1 for `--pack` (unknown option) and for `pack-paths` (unknown command).
- The summary shows no skipped row and no todo row.
- These states are not Red: `No test files found`, a file-level `Failed to load` with zero rows, and a row timeout.

Node test, file `measure/tests/measure-tools.node.mjs`:

- The output holds `ℹ tests 16`, `ℹ pass 7`, `ℹ fail 9`, `ℹ skipped 0`, and `ℹ todo 0`. The nine failing rows are MT-00, MT-01, MT-02, MT-03,
  MT-04a, MT-04b, MT-04c, MT-04d, and MT-05. The seven passing rows are the seven untouched present tests.
- Check `mt_ids_failing`: the unique `MT-0N` prefixes in the output lines that hold `✖`, with the letter suffix
  removed, number exactly 6 (MT-00 to MT-05).

The combined command prints `vitest_exit=1 measure_exit=1` and exits non-zero.
The plan records the exact output lines, the two SHA-256 values (`sha256sum tests/pack.test.ts
measure/tests/measure-tools.node.mjs`), and `rows_total`.

## 10. Fixtures, mocks, and live proof

- No mocks. The resolver rows use real temporary folders. The measure rows use real temporary roots and spawn the
  real doctor. The CLI rows spawn the real `./forge`.
- The CLI rows read the real repository `packs/` folder. They write nothing. No CLI row creates a Vite server,
  because each one exits at the resolver or at `pack-paths`.
- Live proof of the loader and the output path comes from Phase 2 task 7 (`./forge list --pack riven-lands` and
  `./forge render pack-smoke --pack riven-lands --fast`) and from Phase 3. Section 16 gives SC-2 for that proof.
- No network call, no browser, and no paid call run in Phase 1.

## 11. Architecture guardrails and changed-contract risk

- One resolver. `src/pack.ts` holds the schema, the resolver, `findRepoRoot`, and `removeFlatFolder`. Check SR-1 (section 16)
  proves that no other file reads `FORGE_PACK` or copies `findRoot`.
- `src/pipeline.ts` keeps `ROOT`, `ASSET_DIR`, and `OUT_DIR`. The Green role lists the callers of the three exports
  and of `listAssets`, `assetPath`, and `checkDefinition` before it edits. The default call keeps today's result.
- `readScopeMap`, `mapForId`, and `facts` change a shared contract. The callers are `measure/tools/doctor.mjs`,
  `measure/tools/generate.mjs`, and the CI workflow. The generated `measure/generated/asset-inventory.json` gains keys.
  `node measure/tools/generate.mjs --check` is the drift check (A10).
- `removeFlatFolder` moves from a private function to an export. It deletes a folder recursively. PACK-18a to PACK-18f
  pin the guard. The Green role keeps the present logic and changes only the import site.
- The eight in-scope scripts call `./forge pack-paths` with an argument array, never a shell string. A `--pack` value
  in a shell string is an injection path. The security review of Phase 2 checks this.
- Shared checkout rules: commit explicit paths only. Never run `git stash`, `reset`, or `checkout` outside the own file.
  No probe or fixture writes to a production `out/` path.

## 12. The aggregate suite

- `tests/pack.test.ts` matches `vitest.config.ts` (`tests/**/*.test.ts`). The full suite is red from the Red commit
  until the Phase 2 Green commit. The plan note says that no project gate runs at the Phase 1 boundary.
- `PROJECT_TESTS` does not run in Phase 1. `PROJECT_LINT` and `PROJECT_CHECKS` are structural and read-only.
  They run at the Phase 1 boundary as a companion to the DOC checks.
- A full-suite run by another track in the red window must label the failures. The only owned failures are the rows of
  `tests/pack.test.ts` and the nine rows of `measure/tests/measure-tools.node.mjs`. Section 9 names them. Every other
  failure is foreign.
- The Phase 2 and Phase 3 gates run the targeted files first. The full suite runs through heavy-run after Phase 2 and
  in Phase 3. Its failures split into owned and pre-existing, and both counts carry a label.
- Green must not edit a Red row. A wrong row goes back to the Red role through the orchestrator.

## 13. Artifact tests versus live behavior tests

- Artifact checks: DOC-01 to DOC-08, PROD-1, SC-1, SR-1, and G-1 to G-3 when they read source text. They prove that
  text exists. They do not prove behavior.
- Live behavior rows: PACK-01 to PACK-20 run real functions on a real file system. PACK-16 and PACK-17 run a real
  process. MT-00 to MT-05 run the real measure tools on fixture trees.
- Live proof on the real repository: SC-2, INV-1, the Phase 2 `list` and `render` commands, and TM-01 to TM-08.
- `PACK-19a` and `PACK-19b` are characterization rows. They guard the default behavior and pass at Red by design.

## 14. Risk and review applicability

| Phase | Risk | Reason |
| --- | --- | --- |
| P1 | medium | Documents and tests only. A vacuous Red row would let a weak Green pass. The rows are the contract of P2. |
| P2 | high | It changes the shared loader and the CLI. It moves a recursive delete. It changes a CI-checked scope table and eight scripts. |
| P3 | medium | It verifies, but TM-04 to TM-06 write a tracked file, and the track closes a task in another track. |

| Review | P1 | P2 | P3 |
| --- | --- | --- | --- |
| Security review | No. No production code, no parser, no network. | Yes. Pack id and `FORGE_PACK` as a path input, the manifest parser, `removeFlatFolder`, and the `spawnSync` argument form. | Yes, limited. The `rm` text of the `[b]` line and the Google Task body. The track never runs the delete. |
| UX and API review | Yes, text only. The option form, the error texts, the exit codes, and the `pack-paths` JSON in the document match the spec. | Yes. The same items in the code. | Yes, limited. The `AGENTS.md` loop lines. |
| Adversarial testing | No. No production code exists to attack. The hostile ids are in PACK-08. | Yes. The candidate list is below. | No. |
| Browser review | No. No browser surface. | No. | No browser. The Read of `out/riven-lands/pack-smoke/render.png` is an image look, not a browser run. |

Adversarial candidates for Phase 2: `--pack=riven-lands` (equals form), a doubled `--pack`, `--pack` with no value,
`FORGE_PACK` with a newline, `packs/<id>` as a symlink to a folder outside the root, a `pack.json` symlink, a very large
or deeply nested manifest, a Unicode id, and `sourcePackOutDir(pack, '../x')` (the function joins only; the CLI guards names).
Mutations that the rows must kill:

| Mutation | Killing row |
| --- | --- |
| Environment beats `--pack` | PACK-06 |
| `requestedId \|\| env` (an empty `--pack` falls back) | PACK-06, PACK-08 |
| `.strict()` removed, or a key optional, or `min(1)` removed | PACK-13a to g |
| Folder and manifest id check removed | PACK-14 |
| Reserved check removed, or run after the folder read | PACK-09a to c |
| Id trimmed | PACK-05, PACK-08 |
| Manifest read for explicit `chibi-quest` | PACK-03 |
| Default listed twice, or the list sorted with the default inside | PACK-20a, PACK-20e |
| `removeFlatFolder` loses the parent guard, follows a link, or removes the root | PACK-18c to f |
| Output path ignores the pack | PACK-04 |
| `listAssets` ignores the pack or throws on a missing folder | PACK-15, PACK-15b |
| Asset error before pack error | PACK-16 |
| `pack-paths` prints an absolute path or extra stdout | PACK-17a |
| `list` ignores the pack | PACK-17f |
| `pack` hard-coded in `readScopeMap` | MT-01 |
| Duplicate key without the pack | MT-04b |
| Default coverage not filtered to `chibi-quest` | MT-04d |
| `facts` reads a manifest, or counts a part, a `_` file, or a ghost pack | MT-05 |

## 15. Anti-pattern coverage

| Id | Phase | Defense | Falsifier |
| --- | --- | --- | --- |
| A2 consent-blind publish | none | The track publishes no case study. | None. A publish step would trigger Review B. |
| A3 digit-only count | P1, P2, P3 | Every record uses labeled integers: `vitest_exit=`, `measure_exit=`, `rows_total=`, `pack_ids_failing=`, `mt_ids_failing=`, `tree_parts_lines=`, `scope_rows=`. Checks parse the label. | A record cites a bare digit, or a check passes on a date. |
| A4 vacuous pass | P1, P2 | Red demands row-level failures, not `No test files found`. Lazy imports keep rows alive. Every exit-1 row has a positive text assertion. `passed=2` at Red. `rows_total` is equal at Green. PACK-13 asserts the schema directly. | A missing file or a collection error passes the Red gate. A Green drops a row. |
| A5 false claim | P1, P2, P3 | The plan quotes each command, exit code, and label. The plan says "all checks pass" only beside quoted output. | A plan claim disagrees with the quoted output. |
| A6 registry overstatement | P1, P3 | DOC-08 rejects "stage 1 done" in Phase 1. The status text changes in Phase 3 only. The `tracks.md` line stays at in progress until closeout. | A Phase 1 line claims a finished stage or a green gate. |
| A7 over-broad filter | P1, P2 | Text rows use exact strings or anchored expressions. DOC checks use `grep -F` and heading anchors. No exclusion filter uses a bare English word. | A check passes when the text is absent but a bare word appears elsewhere. |
| A9 archived track paths | P1, P2 | No row reads a `measure/tracks/` path. The measure rows use temporary roots. | A row hard-codes a track path. |
| A10 generated-facts drift | P2, P3 | `./measure/generate.sh` runs before `./measure/doctor.sh`. `PROJECT_CHECKS` runs at each closeout. INV-1 reads the generated file. | `node measure/tools/generate.mjs --check` exits non-zero. |
| A11 doc-to-code drift | P1, P2 | DOC-08 scans each backticked path. The Phase 2 closeout reruns the scan with the short allowlist. The Phase 2 role checks each export and key of the document against `src/pack.ts`. | The document cites a path or symbol that the repository does not hold. |

Every row and check in this strategy has a falsifier. A check that cannot fail is not evidence.

## 16. Phase 2 Green exit and closeout checks

Green exit of Phase 2:

- `GREEN_TEST_COMMAND` prints `vitest_exit=0 measure_exit=0` and exits 0.
- The vitest output shows `Tests  <rows_total> passed (<rows_total>)`. The node output shows `ℹ pass 16` and `ℹ fail 0`.
- `sha256sum tests/pack.test.ts measure/tests/measure-tools.node.mjs` equals the values the plan recorded at the Red end.
- Typecheck rule: `tsc --noEmit` runs once before the first `src/` edit (`tsc_errors_before=<n>`, expected 38 by TD-35) and
  once at the end (`tsc_errors_after=<m>`). The gate is `m <= n` and no error line starts with `src/pack.ts`,
  `src/pipeline.ts`, `src/cli/forge.ts`, `tests/pack.test.ts`, or `packs/`. `pnpm typecheck` cannot exit 0 while TD-35 is open.

Checks of the Phase 2 and Phase 3 gates:

| Id | Check | Expected |
| --- | --- | --- |
| SC-1 | `node -e` parses `packs/riven-lands/pack.json` and compares the five keys with FR-1. `cmp packs/riven-lands/reviews.json <(printf '{}\n')`. `cmp packs/riven-lands/avatar-catalog.tsv <(head -n1 docs/avatar-catalog.tsv)`. Each keep file exists and is empty. `fit.md` holds `riven_base_character_20261009` and `docs/equipment-fit.md`. | Exit 0 for each. No `MISSING` line. |
| SC-2 | After the smoke render, `node -e` reads `out/riven-lands/pack-smoke/stats.json`: `name` is `pack-smoke`, `bodies.length` is 1, `bones` is 0, `animations.length` is 0, `bounds.min[1]` is within 0.01 of 0, and each `bounds.size` value is within 0.02 of 0.4. The files `pack-smoke.glb` and `render.png` exist and are not empty. | `ok=1` |
| INV-1 | `node -e` reads `measure/generated/asset-inventory.json`. The keys of `source_pack_counts` equal `['chibi-quest','riven-lands']`. The Riven entry equals `{asset_sources:1, scene_sources:0, by_family:{}}`. Also `head -1 measure/scope-map.tsv` holds five names, `awk -F'\t' 'NF!=5' measure/scope-map.tsv \| wc -l` is 0, and `awk -F'\t' 'NR>1 && $4=="chibi-quest"{n++} END{print "scope_rows="n}' measure/scope-map.tsv` prints `scope_rows=956`. | `ok=1`, `scope_rows=956` |
| SR-1 | `grep -rln 'FORGE_PACK' src scripts measure/tools` lists `src/pack.ts` only. `grep -n 'function findRoot' src/pipeline.ts` and `grep -n 'function removeFlatFolder' src/cli/forge.ts` print nothing. `grep -n 'function removeFlatFolder' src/pack.ts` prints one line. | As stated. |
| G-1 to G-3 | The refusal guards: `node --import tsx scripts/avatar-pack.ts --report --pack riven-lands`, `node --import tsx scripts/avatar-price.ts --check --pack riven-lands`, and `node --import tsx scripts/rpg-skin.ts --check --pack riven-lands`. The Green role reads each script first and confirms that the flag does not write. If it writes, run the `grep -n 'is not supported in stage 1' <script>` check only. | `exit=2` and a stderr line that ends in `--pack is not supported in stage 1`. |

Phase 3 additions: the rogue compare prints PASS (`node scripts/part-check.mjs compare rogue`). After TM-04 to TM-06,
`cmp packs/riven-lands/reviews.json <(printf '{}\n')` exits 0 and `git diff --stat -- packs/riven-lands/reviews.json` is
empty. The plan holds one `[b]` deletion line: `grep -c '^- \[b\] Task: Remove the' plan.md` prints 1.
The rename track diff touches `plan.md` only.

## 17. Phase base

The orchestrator captures the immutable `phase_base_sha` at one point: right after the strategy commit lands and
before any Phase 1 author edits a file. The value is the commit that last changed this file:

```bash
git log -1 --format=%H -- measure/tracks/riven_pack_layout_20261009/test-strategy.md
```

This form stays correct when a foreign commit lands after the strategy commit. Then run
`git merge-base --is-ancestor <phase_base_sha> HEAD` and require exit 0. This file names no phase base SHA, because
a SHA from before the strategy commit is not the phase base.

## 18. Exit condition for Phase 1

Phase 1 ends when all three tasks are `[x]` with evidence lines, DOC-01 to DOC-08 print no failure, PROD-1 prints
nothing, and both Red files end in the state of section 9. `PROJECT_LINT` and `PROJECT_CHECKS` exit 0. The plan holds
the SHA-256 values, `rows_total`, and the phase base. The orchestrator then opens Phase 2 task 1.

## 19. Questions and defaults

| Question | Default |
| --- | --- |
| F19 changes the spec text "holds the one id `packs`". May the orchestrator patch FR-2 and plan PACK-09? | Yes. This strategy reserves three ids. The patch must land before the Green brief. |
| `pnpm typecheck` cannot exit 0 while TD-35 is open. What is the gate? | The no-new-errors rule of section 16. |
| What is `rootDir` of a non-default pack? | The Red rows assert an absolute string only. The Green role sets the repository root. |
| Does `listKnownPackIds` list a folder `packs/chibi-quest/` once? | Yes. PACK-20e pins it. |
| Do `PROJECT_LINT` and `PROJECT_CHECKS` run at the Phase 1 boundary? | Yes, as structural checks. `PROJECT_TESTS` does not run. |
| May the Red commits reach the remote before Phase 2 Green? | No. CI runs the measure node test. |
