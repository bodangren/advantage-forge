# Test strategy: Riven Lands game skin delivery

Track: `riven_game_skin_20261009`. Role base: `f9df02154aa7ae151266510dc54c9f839220e19f`.

This file gives full cases for Phase 1 ("Phase 1: Contract"). Phases 2 to 5 have one short entry each. The strategy role refreshes each phase before its Red.

`measure/anti-patterns.md` does not exist in this repository. This file uses the catalog at `~/.agents/skills/measure-orchestrator/references/anti-pattern-catalog.md`. A1 and A8 are retired there.

## 1. Order of work in Phase 1

1. The orchestrator commits this strategy.
2. The orchestrator captures `phase_base_sha` immediately after that commit and before any other commit. This file holds no SHA for it.
3. The path rule task runs first, as one documentation commit.
4. The Red role starts Task "pack in the contract and manifest". Its baseline is the head after the documentation commit.
5. The Green role implements the contract.
6. The phase gate runs.

Reasons for the path rule first (F18):

- The rule decides why a manifest has a `pack` key.
- `docs/pack-layout.md` line 433 now states a different folder rule, `models/<pack>/<name>.glb`.
- The Red gate refuses a non-test file in its commit range. A documentation commit inside the Red range fails that gate.

Move the `[~]` mark to the path rule task, and then to the contract task. Red has no technical wait: `spec.md` D1 already records the rule. If the contract task goes first, the documentation commit must land after the Red gate.

The Green gate fails while a task of the phase is `[ ]` or `[~]`. Before that gate, the owner task needs its answer or a deferred mark (section 4).

## 2. Path rule task (documentation)

Red and Green roles do not apply. The check below is an artifact check: it proves the text and no behavior. Run it before and after the edit. It gave `path_rule_failed=11` and exit 1 at the role base. It must give `path_rule_failed=0` and exit 0 after the edit.

Each document gets one paragraph that starts with "Model path rule". The paragraph names both launch packs, both paths, and the limit on the `pack` key. In `docs/apk3d-cartridge.md`, the paragraph goes in section 7.2.

```bash
python3 -I - <<'E'
import re, sys
bad = 0
def row(name, ok):
    global bad
    bad += not ok
    print(f"{'PASS' if ok else 'FAIL'} {name}")
L = open('docs/pack-layout.md', encoding='utf8').read()
C = open('docs/apk3d-cartridge.md', encoding='utf8').read()
for name, text in (('pack-layout', L), ('apk3d-cartridge', C)):
    rule = [p for p in re.split(r'\n\s*\n', text) if 'Model path rule' in p]
    row(f'D-1 {name}: one paragraph holds "Model path rule"', len(rule) == 1)
    p = ' '.join(rule)
    row(f'D-2 {name}: it names the Riven path', '`packs/<pack>/<id>/<version>`' in p and '`riven-lands`' in p)
    row(f'D-3 {name}: it names the Chibi Quest path', '`packs/<id>/<version>`' in p and '`chibi-quest`' in p)
    row(f'D-4 {name}: it limits the `pack` key to a non-default pack', '`pack` key' in p and 'non-default' in p)
row('D-5 pack-layout: the old folder rule is gone', 'models/<pack>/<name>.glb' not in L)
row('D-6 pack-layout: the old call shape is gone', 'loader.get(model(' not in L)
row('D-7 apk3d-cartridge: the unversioned manifest path is gone', 'demo/public/packs/<pack>/pack.json' not in C)
print(f'path_rule_failed={bad}')
sys.exit(bad > 0)
E
```

Review A reads one more item: the `modelPackSchema` block in section 7.1 of `docs/apk3d-cartridge.md` shows the optional `pack` key at the phase head (A11).

## 3. Contract task: `pack` in the launch context and in the manifest

Test file: NEW `tests/apk3d/source-pack-contract.test.ts`. The Red role owns it. Green does not change it.

### 3.1 How Red writes the file

- Import the contract as a namespace: `import * as contracts from '../../src/apk3d/contracts/index.js'`. A missing symbol is then `undefined`, so each row fails alone. This also proves the export through `index.ts`.
- A static import of `source-pack.js` stops the whole file at load. That failure proves no row, so do not use it.
- Use no cast and no `any` for the new symbols. The type errors of the file are part of the Red proof.
- Build fixtures with `assembleModelPack` and a small `MeasuredModel`, as `tests/apk3d/model-pack.test.ts` does. Add the `pack` key to a copy of the result.
- Use no mock. The live proof is the parse of the real committed manifests (T1-08) and the real folder scan of `src/pack.ts` (T1-14).
- Start each test title with its row id.

### 3.2 Rows

`Red` fails before Green. `Guard` passes before and after Green, and a named mutation in section 3.4 must break it.

| Row | Kind | Check and expected value |
| --- | --- | --- |
| T1-01 | Red | `LAUNCH_PACK_IDS` equals `['chibi-quest', 'riven-lands']` in that order. `launchPackSchema.options` equals the same list. |
| T1-02 | Red | `DEFAULT_LAUNCH_PACK` is `'chibi-quest'`. `launchPackOf(undefined)` and `launchPackOf({})` give `'chibi-quest'`. `launchPackOf({ pack: 'riven-lands' })` gives `'riven-lands'`. |
| T1-03 | Red | `readLaunchPack(undefined)` equals `{ pack: 'chibi-quest' }`. Each of the two ids gives `{ pack: <id> }`. |
| T1-04 | Red | `readLaunchPack` of each value gives an object with only the key `error`, and the text matches `/^pack:/`. Values: `''`, `'Riven-Lands'`, `'riven_lands'`, `'nope'`, `' riven-lands'`, `'../riven-lands'`, `null`, `5`, `{}`, `[]`. |
| T1-05 | Red | A fixture manifest with `pack: 'riven-lands'` parses, and the output keeps `pack: 'riven-lands'`. |
| T1-06 | Guard | A fixture without `pack` parses. `'pack' in output` is false. `modelPackJson(output)` does not contain the key text `"pack":`. Do not match the bare word `pack`, because `root` holds `packs/` (F20). |
| T1-07a | Red | A manifest with `pack` of `''`, `'nope'`, `null`, or `5` fails. The issue paths equal `[['pack']]`. Before Green, the strict schema gives an unknown key issue with an empty path. |
| T1-07b | Guard | An unknown extra key fails with code `unrecognized_keys`. A wrong `byteSize` fails with path `['byteSize']`. |
| T1-08 | Guard | The byte rule of section 3.3. |
| T1-09a | Red | A manifest with `pack: 'chibi-quest'` parses. |
| T1-09b | Guard | `assembleModelPack` output has no `pack` key. |
| T1-10a | Red | The sorted keys of `modelPackSchema.shape` equal the sorted list `id, version, root, files, byteSize, pack`. |
| T1-10b | Red | The Riven fixture parses, and `modelPackJson` of the output does not match `/sha256\|hash/i`. |
| T1-11a | Red (`tsc`) | `const o: SessionOptions = { helper: false, hero: 'knight', looks: {}, pack: 'riven-lands' }` compiles. The same object with `pack: 'nope'` sits under `// @ts-expect-error`. Vitest removes types, so only `tsc` proves this row. |
| T1-11b | Guard | `'pack' in SESSION_OPTIONS_DEFAULT` is false (from `src/apk3d/factory/types.ts`). |
| T1-12 | Guard | `readLaunchAvatar({ ...good, pack: 'riven-lands' })` gives an error that matches `/^avatar:/`. `good` is `starterLaunchAvatar('knight')`, and `good` alone gives no error. |
| T1-13 | Red | `modelEditionOf` with a Riven fixture pack keeps `pack: 'riven-lands'` in `edition.packs`. `editionModelIndex(edition).path(<model>)` equals `<root>/<model>.glb`. |
| T1-14 | Red | `LAUNCH_PACK_IDS` equals `listKnownPackIds()`, and `DEFAULT_LAUNCH_PACK` equals `DEFAULT_PACK_ID`. Both come from `src/pack.ts`. A new source pack folder fails this row until the enum changes. |
| T1-15 | Red | The source text of `src/apk3d/contracts/source-pack.ts` has one import specifier, `zod`. The file does not exist before Green. |
| T1-16 | Guard | The regression files of section 3.5 pass with no change. |
| T1-17 | Red | `src/apk3d/factory/types.ts` imports `LaunchPack` from `'../contracts/source-pack.js'` and not from the `index.js` barrel. |

T1-17 is an addition from F21. The monorepo owns its own `contracts/index.ts`, and `port-kit.mjs` copies `factory/types.ts`. A barrel import then fails the monorepo type check at release.

T1-10a, T1-15, and T1-17 are structure checks. The other rows check behavior.

### 3.3 Byte equality rule (T1-08)

- Find every `pack.json` below `demo/public/packs/` and `demo/public/avatar-pack/` with a recursive scan. Do not scan `demo/public/assets/apk/`: it holds the 2D pack, which has a different schema.
- For each file, `modelPackJson(modelPackSchema.parse(JSON.parse(text)))` equals `text` exactly.
- The scan finds at least 12 files. The pack ids include the 11 ids of `MODEL_PACK_IDS`, and one file sits below `avatar-pack/`. An empty scan fails (A4).
- Do not pin a version folder, because other tracks release new versions.
- A manifest whose parsed value has no `pack` key also has no `"pack":` text in the file.

At the role base, a `python3` emulation gave equal bytes for all 12 files. The zod run in Red confirms this.

### 3.4 Mutations that prove the rows

After Green, the Green role applies each mutation alone, runs the new test file, and restores the source. `git diff --exit-code -- src` must then exit 0. Record one line per mutation with the failed row ids.

| Id | Mutation | Rows that must fail |
| --- | --- | --- |
| M1 | `pack: launchPackSchema.default('chibi-quest')` in `modelPackSchema` | T1-06, T1-08, T1-09b |
| M2 | `pack: z.string().optional()` in `modelPackSchema` | T1-07a |
| M3 | `readLaunchPack` returns the default for a refused value | T1-04 |
| M4 | `.strict()` removed from `modelPackSchema` | T1-07b |
| M5 | `pack` added to `launchAvatarSchema` as an optional key | T1-12 |
| M6 | `pack: 'chibi-quest'` added to `SESSION_OPTIONS_DEFAULT` | T1-11b |

### 3.5 Commands

Run each command from the repository root. The targeted files are the Red and Green inner loop. The full suite runs at the phase gate only.

RED (new file only; it must exit 1, and every `Guard` row must pass):

```bash
bash ../advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/apk3d/source-pack-contract.test.ts'
```

GREEN (new file and the regression files; it must exit 0):

```bash
bash ../advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/apk3d/source-pack-contract.test.ts tests/apk3d/model-pack.test.ts tests/apk3d/budget.test.ts tests/apk3d/pack-loader.test.ts tests/apk3d/pack-bindings.test.ts tests/apk3d/sprite-parity.test.ts tests/apk3d/avatar-launch.test.ts tests/apk3d/monorepo-handoff.test.ts tests/apk3d/contracts.test.ts tests/apk3d/imports.test.ts tests/apk3d/factory.test.ts tests/pack.test.ts'
```

The role gate reads `RED_TEST_COMMAND` and `GREEN_TEST_COMMAND`. Set them to the inner `node ...` strings, because the gate adds its own heavy-run wrapper.

TYPECHECK:

```bash
bash ../advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/typescript/bin/tsc --noEmit > /tmp/opencode/tsc-riven-skin.log; echo tsc_exit=$?'
python3 -I -c "
import re
t=open('/tmp/opencode/tsc-riven-skin.log').read()
f=re.findall(r'^(\S+?)\(\d+,\d+\): error TS',t,re.M)
print(f'tsc_errors={len(f)} tsc_files={len(set(f))}')
print('tsc_owned_errors=%d' % sum(x.startswith(('src/','tests/apk3d/source-pack-contract')) for x in f))"
```

- The known baseline is `tsc_errors=53` and `tsc_files=15` (TD-35). `tsc` exits 2 on it, so the exit code is not the gate.
- At Red, new errors sit only in the new test file, and one of them is on the T1-11a line.
- At Green, the output is `tsc_errors=53`, `tsc_files=15`, and `tsc_owned_errors=0`.

RECORDS: run `./measure/generate.sh` after a plan mark changes. Then `node measure/tools/generate.mjs --check` and `./measure/doctor.sh --structural-only` both exit 0 (A10).

### 3.6 Architecture guardrails

- Green changes four source files only: `src/apk3d/contracts/source-pack.ts` (new), `src/apk3d/contracts/index.ts`, `src/apk3d/contracts/model-asset.ts`, and `src/apk3d/factory/types.ts`.
- Green does not change `launchAvatarSchema`, `modelPackRoot`, `assembleModelPack`, `PACK_VERSIONS`, the loader, the host, a game, a script, or a file in `demo/public/`.
- `contracts/` does not import `src/pack.ts`, because that module imports `node:fs`. T1-14 guards the copied ids.
- `launchPackOf` reads a typed value and refuses nothing. At run time `{ pack: null }` gives Chibi Quest, and `{ pack: 'nope' }` passes through. The host must call `readLaunchPack` on the raw value. No Phase 1 code calls either function, so the refusal test (D5) belongs to Phase 3 Task 1.

## 4. Owner confirms the first game

This is a human task. It has no test, no Red, and no Green. The default is Labyrinth (D2). The record is the answer in `plan.md` and in the Riven Lands roadmap. It blocks only Phase 3 Task 2. If no answer exists at the Green gate, mark the task as deferred with its owner.

## 5. Phase gate and the known baseline

`tests/preset-colour.test.ts` fails on the `science-p3` pin of another track. The gate excludes that file by name. The full suite takes about 45 minutes, so the gate needs a longer limit:

```bash
PROJECT_TESTS='node node_modules/vitest/vitest.mjs run --maxWorkers=1 --exclude tests/preset-colour.test.ts'
PROJECT_GATE_TIMEOUT_SECONDS=10800
```

- The gate must exit 0 with these values. Any failed test in another file is a new failure.
- The exclusion hides every row of that file. `git diff --name-only <phase_base_sha>..HEAD -- tests/preset-colour.test.ts src/pack.ts` must print nothing.
- Write the claim as "full suite passes without `tests/preset-colour.test.ts`" (A5).
- The aggregate suite is red on purpose between the Red commit and the Green commit. Do not push and do not run the full suite in that window.

Phase 1 closes when all these results are recorded:

1. The path rule check gives `path_rule_failed=0`.
2. GREEN exits 0, and the six mutations fail their rows.
3. The typecheck gives the values of section 3.5.
4. The Red file is unchanged since the Red commit.
5. `git diff --name-only <phase_base_sha>..HEAD -- demo/public` prints nothing.
6. The full suite gate, the generate check, and the doctor pass.

## 6. Risk and review roles

`Review A` is the correctness review. `Review B` is the security review. `Review C` is the UX/API review. `UX` is the browser review. The prerequisite checker reads this table.

| Phase | Review A | Review B | Review C | Adversarial | UX |
| --- | --- | --- | --- | --- | --- |
| Phase 1 | Yes | Not applicable (no path, file, or network use of the value) | Not applicable (two spec reviews fixed the API; Review A checks it) | Not applicable (section 6.1) | Not applicable (no browser surface) |

Phases 2 to 5 get their row at their refresh. Without a row, the checker requires Reviews A, B, and C.

### 6.1 Why no adversarial pass in Phase 1

The two real risks have rows. Silent acceptance of an unknown pack fails T1-04 or T1-07a. Manifest byte drift fails T1-08. The mutations M1 to M3 prove that those rows can fail. The one open gap is `launchPackOf` on an untyped value, and no code calls it in Phase 1. Phase 3 carries that gap.

Review A checks three items by name: the four-file limit of section 3.6, the public symbols against `plan.md`, and the monorepo import rule (T1-17).

## 7. Anti-pattern coverage in Phase 1

| Id | Defense |
| --- | --- |
| A3 | Gates read labeled counts: `path_rule_failed=`, `tsc_errors=`, and the vitest `Tests` line. |
| A4 | T1-08 needs at least 12 files and the 11 pack ids. T1-12 checks that `good` alone passes. |
| A5 | The full suite claim names the excluded file. |
| A6 | Phase 1 adds the contract only. No record may say that a game runs in the Riven Lands skin. |
| A7 | T1-06 matches the key `"pack":`. T1-04 and T1-12 use anchored patterns. The exclusion names one file. |
| A9 | The test file reads no path below `measure/`. |
| A10 | The generate check runs after each plan change. |
| A11 | The path rule check and the section 7.1 item of section 2. |

A2 does not apply: Phase 1 publishes nothing.

## 8. Phases 2 to 5 (refresh before each Red)

| Phase | Risk | Gate outline | Open before Red |
| --- | --- | --- | --- |
| Phase 2: Generators and packs | high | Red and Green on `tests/apk3d/budget.test.ts`, a 2D one-to-one coverage test, and an avatar pack version test. Closeout adds the full suite. | F9 (avatar folder and `catalogVersion`), F10 (test files, CLI forms, Riven runtime GLB folder), F16 (where the host reads `spritePackId`). Accepted game set rows must exist. |
| Phase 3: Host and games | high | Red and Green on the host refusal of an unknown pack (D5), the `launchPackOf` gap, and a scan that no game names a pack. Closeout adds the browser QC and the avatar bench. | F10. F16 if Phase 2 did not close it. |
| Phase 4: Release | high | Red and Green on `--check` drift per pack. Closeout adds the monorepo commit and the deployment record. | F10. The monorepo barrel export (F21). |
| Phase 5: Close | low | No Red. Records, `./measure/generate.sh`, and `./measure/doctor.sh`. | None. |
