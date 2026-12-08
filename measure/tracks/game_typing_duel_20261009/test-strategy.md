# Test strategy: Typing Duel

Track: `game_typing_duel_20261009`.

- Part A (sections 1 to 15): P1, "Phase 1: Design, look pick, and notes". The phase passed acceptance
  at `563f4434`. Role base: `7bfbc71a` (the spec-review pass commit). Section 14 names the phase base point.
- Part B (sections 16 to 30): P2, "Phase 2: Core, Red then Green". The phase passed acceptance at
  `98c8c78d`. Role base: `f026a198`. Section 29 names the phase base point of Phase 2.
- Part C (sections 31 to 47): P3, "Phase 3: Views, manifest, and registry, Red then Green". Role base:
  `98c8c78d`. Section 46 names the phase base point of Phase 3.

## 1. Inputs and facts

- Read: `measure/index.md`, `measure/workflow.md`, `measure/lessons-learned.md`,
  `measure/tracks/game_typing_duel_20261009/spec.md`, and its `plan.md`.
- Gap: `measure/anti-patterns.md` does not exist in this repository. This strategy uses the
  canonical A2 to A11 list at `/home/daniebo/Desktop/measure/measure/anti-patterns.md`.
  A1 and A8 are retired there.
- Fact: Phase 1 changes no source, no test, and no contract. It edits three documents and writes
  three images.
- Fact: the spec review passed at `7bfbc71a` with 0 Blockers, 0 Majors, and 5 Nits, F18 to F22.
  The handoff folds F18 to F22 into the Phase 1 design document task. Section 9 names each item.
- Fact: `out/` is git-ignored. A file there is not recoverable after a delete (lesson,
  2026-11-24). Phase 1 records size and SHA-256 of each mockup in the plan.
- Fact: the project gates are `PROJECT_LINT` = `./measure/doctor.sh --structural-only` and
  `PROJECT_CHECKS` = `node measure/tools/generate.mjs --check` (`measure/gates.json`).

## 2. Red applicability for Phase 1

Red does not apply to Phase 1. No test can fail, because Phase 1 writes no code and no test file.
The role replaces the Red run with six mechanical checks, C1 to C6. Each check prints a labeled
result. Each check has a falsifier.

### C1: design document sections

`docs/game-typing-duel.md` must exist and must hold these nine heading anchors, each inside a
line that starts with `#`:

`Core loop`, `Fallback cue`, `Keyboard and touch input`, `Cosmetic combo`,
`Enemy steps and courage`, `Evidence and worked example`, `Phone layout`,
`needs { vocabulary: 4 }`, `Look options`.

```bash
for s in "Core loop" "Fallback cue" "Keyboard and touch input" "Cosmetic combo" \
  "Enemy steps and courage" "Evidence and worked example" "Phone layout" \
  "needs { vocabulary: 4 }" "Look options"; do
  grep -E "^#+ .*${s}" docs/game-typing-duel.md >/dev/null || echo "MISSING: ${s}"
done
grep -cE "^#+ " docs/game-typing-duel.md
```

Expected output: no `MISSING` line, and a labeled heading count of 9 or more.
Falsifier: a missing heading, an empty file, or a heading match from body text only.

### C2: cited-path scan (anti-pattern A11)

Every backticked path in `docs/game-typing-duel.md` must exist. This catches the F18 class of
wrong citation.

```bash
grep -oE '`[^`]+`' docs/game-typing-duel.md | tr -d '`' \
  | grep -E '^[A-Za-z0-9_.-]+/[A-Za-z0-9_./-]+$' | sort -u \
  | while read -r p; do [ -e "$p" ] || echo "MISSING PATH: $p"; done
```

Expected output: empty. Falsifier: one `MISSING PATH` line.

### C3: the three mockup files

The strategy fixes these file names:

- `out/typing-duel-looks/option-a-meadow.png`
- `out/typing-duel-looks/option-b-forest.png`
- `out/typing-duel-looks/option-c-vault.png`

```bash
for f in out/typing-duel-looks/option-a-meadow.png out/typing-duel-looks/option-b-forest.png \
  out/typing-duel-looks/option-c-vault.png; do
  [ -s "$f" ] || echo "MISSING OR EMPTY: $f"
done
sha256sum out/typing-duel-looks/*.png
```

Expected output: no `MISSING OR EMPTY` line, three digest lines. Falsifier: a zero-byte file or a
missing file.

### C4: family count fix

```bash
grep -in 'five families' docs/apk-2d3d-program.md && echo "FAIL: five families present"
grep -in 'typing duel' docs/apk-2d3d-program.md
```

Expected output: the first command prints `FAIL` only when the old sentence stays. The second
command finds the Typing Duel line. Falsifier: the Phase D sentence still says five families.

### C5: request note

```bash
grep -n 'typing-duel' docs/apk-port.md
```

Expected output: one note that names the memory follow-up, the `port-game.mjs` port after the
freeze, and the `qc/run.mjs` ALL-list entry. Falsifier: no line, or a note that holds one item
only.

### C6: project gates

```bash
./measure/doctor.sh --structural-only
node measure/tools/generate.mjs --check
```

Both must exit 0. Falsifier: a non-zero exit of either command.

## 3. Gates per phase

| Phase | Red gate | Green gate | Closeout gate |
| --- | --- | --- | --- |
| P1 | Red does not apply. C1 to C6 run after the edits and each prints a labeled result. | C1 to C6 pass, `PROJECT_LINT` exits 0, `PROJECT_CHECKS` exits 0. | The plan quotes each command, its exit code, and its labeled count. The look pick or the Option A default is recorded. F18 to F22 are folded. `./measure/generate.sh` then `./measure/doctor.sh` exit 0. The phase base is captured (section 14). |
| P2 | `RED_TEST_COMMAND` of section 17 exits non-zero. All 30 row ids fail one by one, and no file fails at collection. | Task 1: `GREEN_CORE_COMMAND` exits 0. Task 2: `GREEN_TEST_COMMAND` exits 0, and the type check has no error in an owned file (section 22). | The plan quotes exit codes, labeled counts, and failing row ids. `PROJECT_CHECKS` and `PROJECT_LINT` exit 0 after `./measure/generate.sh` (section 30). |
| P3 | `RED_TEST_COMMAND` of section 33 exits non-zero. The 19 row ids of the TD-M, TD-D, TD-S, and TD-V rows fail one by one, and no file fails at collection. | Each Green task passes the gate of section 40. The last task passes `GREEN_TEST_COMMAND`, the neighbor command, and the typecheck rule. | The plan quotes exit codes, labeled counts, and the bounded live smoke of section 39. `PROJECT_TESTS` of section 40 gives `owned_failures=0`. |
| P4 (not in scope here) | none | The targeted suite, `pnpm typecheck`, then the full suite through heavy-run. | Doctor exit 0, roadmap row, status lines. |

## 4. Per-task evidence

Each Phase 1 task records its evidence in `plan.md` on the task line or the indented lines under it.

| Task | Evidence |
| --- | --- |
| Design document | `docs/game-typing-duel.md` path, the C1 heading count, the C2 exit code, and one line per F18 to F22 fix. |
| Three look mockups | The three file paths, byte sizes, SHA-256 digests, the render command, its exit code, and the pick with its date or the note `default Option A`. |
| Family count fix | The C4 output with exit codes. |
| Request note | The C5 output with the exit code. |

A task line without one of these results stays not done.

## 5. Fixtures, mocks, and live proof

- Phase 1 uses no test fixture and no mock.
- Live proof in Phase 1 is one kind only: the three Forge renders run through the real pipeline
  from existing assets. A render proves that the models load and compose. It does not prove
  gameplay behavior.
- No network call, no browser run, no paid call, and no file write outside `out/typing-duel-looks/`
  and the three documents.
- Heavy-run wrapper for every render command:

```bash
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<cmd>'
```

Exit 75 means the lock is busy. Record `lock wait`, wait, and retry the same command. Do not run
two textured builds at once (machine rule: two build slots).

## 6. Architecture guardrails and changed-contract risk

- Phase 1 edits only `docs/game-typing-duel.md`, `docs/apk-2d3d-program.md`, `docs/apk-port.md`,
  the track files, and `out/typing-duel-looks/*`. No file under `src/`, `tests/`, or `scripts/`
  changes in Phase 1.
- The three document edits sit inside the Files exception clause of the spec.
- Changed-contract risk in code: none. Changed-contract risk in text: the design document must
  copy the spec constants, commands, events, and manifest values exactly. C2 plus the F19 check
  defend that copy.
- The look pick changes `MODELS_3D`, `FILES_2D`, `PROPS_2D`, and `packs` in Phase 3 only. The
  design document must name the ground-surface y rule per option (F19), so Phase 3 has no open
  layout question.
- Do not change any contract schema. D1 holds: no `memory` field in this track.

## 7. The aggregate suite

- Phase 1 runs no test suite. `PROJECT_TESTS` is not a Phase 1 gate.
- `tsc --noEmit` is not a gate while TD-35 to TD-39 are open (38 errors in 13 files).
- A pre-existing red test never blocks Phase 1 and never counts as a Phase 1 regression.
- Phase 2 and Phase 3 gates run the targeted files only. Green must not fix a red test outside
  the owned paths.
- The full suite runs once, in Phase 4, through heavy-run. Its failures split into owned and
  pre-existing, and both counts are labeled.

## 8. Artifact tests versus live behavior tests

- Phase 1 checks are all artifact checks. C1, C2, C4, and C5 read text. C3 checks file presence
  and size. C6 runs the project tooling. None of them proves game behavior.
- Phase 2 adds live behavior tests: the sim, the input module, the replay, and the bot run on
  Node V8.
- Phase 3 mixes both kinds. The manifest, scene-model, and driver-order rows are artifact or
  recorder rows. The layout rows compute real rectangles.
- Phase 4 holds the live browser proof: 3D and 2D runs, touch-landscape at 844 x 390, and the
  screenshots. The phone evidence is the shot runs under the PM waiver of 2026-11-27 (D11).

## 9. F18 to F22: items of the design document task

The design document task folds each Nit into its text, and the author applies the same fix to the
named file. Each line has a check.

| Id | Fix | Check |
| --- | --- | --- |
| F18 | Cite `playerBody` in `src/apk3d/stage/avatar.ts` and `roleHero` in `src/apk3d/avatar/launch.ts`. | C2 plus `grep -q 'src/apk3d/stage/avatar.ts'` on the doc and on the spec Reuse row. |
| F19 | Name the ground-surface y for options B and C, or state that the picked ground model fixes the y value. | `grep -E 'GRASS_SURFACE|ground surface' docs/game-typing-duel.md`. |
| F20 | The intermediate Green tasks read `run the tests of the implemented files green`. | `grep -q 'tests of the implemented files green' measure/tracks/game_typing_duel_20261009/plan.md`. |
| F21 | The Files exception clause names the measure board files, so the Phase 4 roadmap edit fits. | `grep -q 'measure/game-roadmap.md' measure/tracks/game_typing_duel_20261009/spec.md`. |
| F22 | I-12 allows fewer than 3 distractors when the alphabet outside the word letter set holds fewer than 3 letters. | `grep -q 'fewer' measure/tracks/game_typing_duel_20261009/spec.md` at the I-12 row, and the Phase 2 row TD-I06 of section 20. |

## 10. Risk classification

| Phase | Risk | Reason |
| --- | --- | --- |
| P1 | low | Documentation and images only. No code, no contract, no test. |
| P2 | high | The core sets attempts, accuracy, XP, and boss damage. A wrong attempt rule changes student scores. |
| P3 | high | Two new views, a registry entry, a shared test file, and pack bindings. |
| P4 | medium | Verification and waits. The QC runs can find layout defects that Phase 3 missed. |

## 11. Review applicability

| Review | P1 | P2 | P3 and P4 |
| --- | --- | --- | --- |
| Security review | No. Phase 1 adds no network, no storage, no secret, no parser, and no script. It applies if Green later adds a window hook or reads a URL. | Yes, at the input boundary: hostile key strings and tile ids. | Yes at the registry and pack entries. |
| UX and API review | Yes, text only. The API section of the design document must match the spec commands, events, constants, and manifest values. | Yes, API only: commands, events, exports. | Yes, plus the phone layout at 844 x 390. |
| Adversarial testing | No mutations in P1, because no code exists to mutate. F22 is the first adversarial input, and it lands in TD-I06. | Yes: mutation table and hostile inputs. | Yes: hostile layout sizes and QC page errors. |
| Browser review | No. No browser surface exists in P1. | No for the core. | Yes: 3D and 2D desktop runs, touch-landscape, screenshots. |

## 12. Phase 2 Red sketch (superseded)

Part B replaces this sketch. Section 17 holds the commands and the expected Red state. Section 18
holds the helpers. Section 20 holds the full row map, with TD-I06 and its F22 edge. The row ids
are the same as in the sketch.

## 13. Anti-pattern coverage

| Id | Phase | Defense | Falsifier |
| --- | --- | --- | --- |
| A2 consent-blind publish | none | The track publishes no case study and flips no consent state. | None. If a publish step appears, Review B applies. |
| A3 digit-only count | P1, P2 | Every record uses labeled integers: `heading_count=`, `mockup_files=3`, `exit=0`, `Tests N failed`. Checks parse the label, not any digit. | A record cites a bare digit, or a check passes on a date. |
| A4 vacuous pass | P1, P2 | C1 fails on an empty document. C3 fails on a zero-byte file. The Red run must show per-row failures, not a collection error. TD-P03 asserts 100 ticks with a full state comparison. | An empty doc, an empty image, or a file error passes the gate. |
| A5 false claim | P1, P2 | The plan quotes each command, exit code, and labeled count. No `all checks pass` line exists without the quoted output. | A plan claim disagrees with quoted output. |
| A6 registry overstatement | P1 | No Phase 1 note says the game is playable, tested, or delivered. The roadmap row update stays a Phase 4 task. | A Phase 1 line claims green tests or a shipped game. |
| A7 over-broad filter | P1 | C1 matches exact heading anchors on `^#` lines. No check excludes bare English words. | The check passes when the heading is absent but the word appears in body text. |
| A9 archived track paths | P1, P2 | Checks resolve the track directory at run time. No committed test reads a `measure/tracks/` path. | A check hardcodes a path that exists only under `measure/archive/`. |
| A10 generated-facts drift | P1 closeout | `./measure/generate.sh` runs before `./measure/doctor.sh`, and `PROJECT_CHECKS` runs at closeout. | `node measure/tools/generate.mjs --check` exits non-zero. |
| A11 doc-to-code drift | P1, P2 | C2 scans every backticked path in the design document. The F18 check pins the `playerBody` path. After Green, a symbol scan of the doc names the real exports. | The doc cites a path or symbol the repository does not hold. |

Every check in this strategy has a falsifier. A check that cannot fail is not evidence.

## 14. Phase base

The orchestrator captures the immutable `phase_base_sha` at one point: right after the commit that
adds this file lands, and before the author edits `docs/game-typing-duel.md`. The value is the
`git rev-parse HEAD` of that commit. This file names no phase base SHA, because a SHA from before
the strategy commit is not the phase base.

## 15. Exit condition for Phase 1

Phase 1 ends when all four tasks are `[x]` with evidence lines, C1 to C6 pass with labeled
results, both project gates exit 0, the three mockups exist with size and SHA-256 in the plan,
the pick or the Option A default is recorded, F18 to F22 are folded, and the phase base is
captured. The orchestrator then opens the Phase 2 Red task.

# Part B: Phase 2, Core, Red then Green

Phase 2 has three tasks in `plan.md`: one Red task and two Green tasks. Role base: `f026a198`.
A project hold stopped the first run on 2026-12-07. The run resumed on 2026-12-08 at `3ae72117`.
Phase 2 writes the pure core (`core/`) and the bot (`qc/bot.ts`). It writes no view, no manifest,
and no registry entry.

## 16. Phase 2 inputs and facts

- Read: `measure/index.md`, `measure/workflow.md`, `measure/lessons-learned.md`, the spec, the plan,
  Part A, `docs/game-typing-duel.md`, `src/games/magic-defense/core/sim.ts` and `evidence.ts`,
  `tests/games/magic-defense/` (`helpers.ts`, `replay.test.ts`, `bot.test.ts`), the kit files
  `src/apk3d/contracts/results.ts`, `evidence.ts`, `story-input.ts`, and `src/apk3d/sim/`.
- Fact: Phase 1 passed acceptance at `563f4434`
  (`measure/runs/game_typing_duel_20261009/phase-acceptance-p1-563f4434.json`). The spec changed in
  Phase 1: the transition table, the event order, the repeated-start rule, F22, and the rows TD-I07
  and TD-I08. This Part reads the final text.
- Fact: the transition table holds `table_data_rows=33`. The review text says 35 rows. That number
  counts the header line and the separator line. Section 19 covers all 33 data rows as T01 to T33.
  The table is identical in the spec and in `docs/game-typing-duel.md`.

```bash
awk '/^### Input states and transitions/{f=1} f && /^\| `(beforeStart|inWord|afterVictory)`/{n++} END{print "table_data_rows=" n}' \
  measure/tracks/game_typing_duel_20261009/spec.md
```

  Expected output: `table_data_rows=33`. Falsifier: any other number. The spec table then changed, and
  section 19 is stale.
- Fact: `src/games/typing-duel/` and `tests/games/typing-duel/` do not exist at the role base. A static
  import of a missing module crashes the whole test file at collection. Section 18 gives the rule
  that prevents it.
- Fact: `tsconfig.json` sets `verbatimModuleSyntax: true`. The statement
  `import { type X } from 'mod'` keeps a runtime import of `mod`. Only `import type { X } from 'mod'`
  is erased. The role checked this on 2026-12-07 with `transformWithOxc` of Vite 8.3.8 on a probe
  path in `tests/games/typing-duel/` (no file written): `import { type Foo } from 'm'` became
  `import "m"`, and `import type { Foo } from 'm'` became nothing.
- Fact: Magic Defense returns `[]` for any command after the victory
  (`src/games/magic-defense/core/sim.ts:218`). Typing Duel returns one `rejected` event. Red must
  not copy the Magic Defense assertion.
- Fact: a sentence item reads its tokens from `PracticeSentence.words`
  (`src/apk3d/contracts/story-input.ts:71`; at least 2 tokens; joined with spaces they equal `text`).
  A word item has one token, its `term`. So the phrase `comes near` is one token with 9 letters.
- Fact: a perfect first-try run of the FIXTURE gives `correctAnswers = 5` and `totalAttempts = 7`
  (4 words, then 3 sentence words), through `countResponses` in `src/apk3d/contracts/results.ts`.
  So `accuracy` is below 1 with no error. Red pins these numbers (TD-B01).
- Fact: once `src/games/typing-duel/` exists, `measure/tools/common.mjs` lists it in
  `measure/generated/routes.md` as a game with no cartridge entrypoint and no host registration.
  Section 24 handles this fact (A10).

## 17. Commands and the expected Red state

`RED_TEST_COMMAND`:

```bash
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/games/typing-duel'
```

`GREEN_TEST_COMMAND` is the same text. The path `tests/games/typing-duel` is a substring filter.
In Phase 2 it selects the four test files. `helpers.ts` is not a test file, because
`vitest.config.ts` includes `tests/**/*.test.ts` only. The Phase 3 strategy owns the later meaning of
this filter.

| Name | Command | Used at |
| --- | --- | --- |
| `GREEN_CORE_COMMAND` | The `RED_TEST_COMMAND` text with `tests/games/typing-duel/rules.test.ts tests/games/typing-duel/input.test.ts tests/games/typing-duel/replay.test.ts` in place of the folder path | Green task 1 gate |
| `TYPECHECK_COMMAND` | `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node node_modules/typescript/bin/tsc --noEmit --pretty false'` | Baseline, Green task 2 exit |
| `NEIGHBOR_COMMAND` | The `RED_TEST_COMMAND` text with `tests/apk3d/contracts.test.ts tests/apk3d/audio-wiring.test.ts tests/apk3d/audio-wiring.adversarial.test.ts tests/apk3d/hero-2d-roster.test.ts` in place of the folder path | Phase 2 closeout |
| `PROJECT_LINT`, `PROJECT_CHECKS` | The two commands of `measure/gates.json` | Phase 2 closeout |

`pnpm typecheck` runs `tsc --noEmit`. The strategy uses the direct compiler call because of the
pnpm launcher issue in `measure/workflow.md`.

### Expected Red state

Each of these must hold after the Red task. The orchestrator saves the output as `$LOG`.

1. The exit code is non-zero.
2. The log holds `Test Files  4 failed (4)`. Each file collects its rows.
3. The log holds `Tests  N failed (N)`, where N is 30 or more, and the line has no `passed` word.
4. Each of the 30 row ids appears in a `FAIL` line. Every test title starts with its row id.
5. Each failing row reports a message of its own. A row that needs a missing module reports
   `TD-MODULE-MISSING: <path>`. No line reads `Tests  no tests`.

```bash
printf '%s\n' TD-R{01..12} TD-I{01..12} TD-P{01..03} TD-B{01..03} | sort > /tmp/opencode/td-p2-expected.txt
grep -E '^ *FAIL ' "$LOG" | grep -oE 'TD-[RIPB][0-9]{2}' | sort -u > /tmp/opencode/td-p2-failing.txt
comm -23 /tmp/opencode/td-p2-expected.txt /tmp/opencode/td-p2-failing.txt | sed 's/^/MISSING_FAILING_ROW: /'
wc -l < /tmp/opencode/td-p2-failing.txt | sed 's/^/failing_row_ids=/'
grep -E '^ *(Test Files|Tests) ' "$LOG"
grep -c 'TD-MODULE-MISSING' "$LOG" | sed 's/^/module_missing_lines=/'
```

Expected output: no `MISSING_FAILING_ROW` line, `failing_row_ids=30`, `Test Files  4 failed (4)`,
a `Tests` line with `failed` only, and `module_missing_lines` of 1 or more.

Falsifiers:

- A `MISSING_FAILING_ROW` line means that the row passed in Red, or that it does not exist (A4).
- A `Tests` line with `passed` means that a row passes without production code (A4). A standalone
  fixture self-test is not allowed. Fixture validity is the first assertion of TD-R01.
- `Test Files` below 4 failed, or `Tests  no tests`, means a collection crash that hides rows.
- If the log holds no test names, the orchestrator adds `--reporter=verbose` once and records that
  deviation. The exact command stays `RED_TEST_COMMAND`.

### Expected Green state

- After Green task 1: `GREEN_CORE_COMMAND` exits 0 with `Test Files  3 passed (3)`. The full
  `GREEN_TEST_COMMAND` exits non-zero. Its only failing row ids are `TD-B01`, `TD-B02`, and `TD-B03`,
  with `TD-MODULE-MISSING` for `src/games/typing-duel/qc/bot.ts`. That state is intended (section 24).
- After Green task 2: `GREEN_TEST_COMMAND` exits 0 with `Test Files  4 passed (4)` and
  `Tests  N passed (N)`. N equals the N of the Red log. The `Tests` line has no `failed`, `skipped`,
  or `todo` word.

## 18. Files, helpers, and the load rule

The Red task creates five files and changes nothing else. It writes no file under `src/`.

- `tests/games/typing-duel/helpers.ts`
- `tests/games/typing-duel/rules.test.ts`
- `tests/games/typing-duel/input.test.ts`
- `tests/games/typing-duel/replay.test.ts`
- `tests/games/typing-duel/bot.test.ts`

### Load rule (prevents a collection crash)

1. No test file and no helper has a static value import from `src/games/typing-duel/`.
2. Type imports use the whole-statement form `import type { ... } from '...'`.
3. `helpers.ts` exports `loadCore()` and `loadBot()`. Each one runs `await import('<literal path>')`
   of the real module. `loadCore` loads `core/index.ts`. `loadBot` loads `qc/bot.ts`.
4. A loader checks `existsSync` of the module file first. When the file is missing, it calls
   `expect.fail('TD-MODULE-MISSING: <path>')` or throws an `Error` with the same label. It catches
   no other error. A syntax error in a present module reaches the log unchanged.
5. The first statement of every row calls a loader. Kit modules (`src/apk3d/`) may use static imports.

Falsifier: the `comm` check of section 17 prints a `MISSING_FAILING_ROW` line when a static import
hides rows. No Green task rewrites this rule, because Green changes no test file.

Limit of this evidence: no run proves the row-level failure of a guarded dynamic import yet. The
Red run is that proof. If a file still crashes at collection, the Red role reports it, and the
orchestrator re-plans the load rule before Green starts.

### Helper contract

The spec names six helpers. The Red task writes them with the behavior below.

| Helper | Behavior |
| --- | --- |
| `practiceWith(words, sentences)` | Returns a `PracticeInput` with `schemaVersion: 1`, `id: 'saved'`, and level `A0`. It accepts words as `{ id, term, translation }` and sentences as `{ id, text, words, translation? }`. |
| `FIXTURE` | Words `w-brave` (`brave`), `w-puppy` (`puppy`), `w-school` (`school`), `w-garden` (`garden`). Sentence `s-pip`, text `Pip is brave.`, words `Pip`, `is`, `brave.`. `parsePracticeInput(FIXTURE)` succeeds. |
| `typeRight(sim)` | Dispatches the letter `current.expectedLetters[current.prefix.length]` as a `letter` command. It throws when `current` is null. |
| `typeWrong(sim)` | Dispatches `wrongLetterFor(expected)` as a `letter` command. |
| `tapRight(sim)` | Dispatches a `tile` command for the first unused tile with the next expected letter. |
| `playBotToEnd(sim)` | Runs `nextCommand` until `phase` is `victory`, and returns every event. It throws after 2000 steps. Only `bot.test.ts` calls it. |

The Red task may add these helpers: `loadCore`, `loadBot`, `ofType`, `types`, `tapDistractor`,
`tapOtherPosition`, `wordList(n)`, `sentenceList(n)`, `SPEC_TUNING`, and `expectInvariants`.
A helper that needs a production module is `async` and awaits a loader. `typeWrong` is one example.

- `SPEC_TUNING` holds the ten sim values of the spec Constants table as literals. Only TD-R01 uses
  it, with `toMatchObject`. Every other row reads `TUNING` from the loaded core.
- `expectInvariants(sim)` runs after each command of the loop rows R07, R08, P01, and B01. It checks
  these facts:
  - `phase` is `playing` exactly when `current` is not null.
  - While `phase` is `playing`, the enemy distance is between 1 and `TUNING.enemyStartDistance`.
    A state never shows distance 0, because a setback resets the enemy in the same command.
  - The courage is between 1 and `TUNING.courageMax`. A state never shows courage 0.
  - The `prefix` equals the first letters of `expectedLetters`.
  - The used tile count equals the prefix length, letter by letter.
  - The score equals `scorePerItem` times the solved items plus `scoreFirstTryBonus` times the
    first-try items.
- A row uses a literal number only where section 20 gives that literal.
- A looping row asserts that its loop ran at least once, for example `expect(cases.length).toBe(52)`.

## 19. Transition-table coverage map

Each of the 33 data rows has a number, T01 to T33, in spec order. Each row has at least one test row
or a named reason. "Class" means the `classifyKey` result. The view half of a non-Latin key row is a
Phase 3 item (G1 in section 30).

| T | Input state, input, condition | Covered by |
| --- | --- | --- |
| T01 | `beforeStart`, `start`, the round holds an item | TD-R01 (events, `started`), TD-I06 (the tray of token 0) |
| T02 | `beforeStart`, `start`, no item (impossible) | TD-R10 (the empty round is born in `victory`), TD-R12d (its first `start` is rejected) |
| T03 | `beforeStart`, `start` again (impossible) | TD-R01 (`started` is false before the first `start`), TD-R12b (the second `start`, T25) |
| T04 | `beforeStart`, `letter` | TD-R12a |
| T05 | `beforeStart`, `tile` | TD-R12a |
| T06 | `beforeStart`, `backspace` | TD-R12a |
| T07 | `beforeStart`, a non-Latin key | TD-I03 (class), TD-I11 (`modeAfterKey` keeps the mode); the view half is G1 |
| T08 | `beforeStart`, `setMode` | TD-R12a (this strategy adds `setMode` to the row) |
| T09 | `beforeStart`, `tick()` | TD-P03 leg 1 |
| T10 | `inWord`, `letter`, right, word open | TD-R02, TD-I10 |
| T11 | `inWord`, `letter`, right, word done, item open | TD-R04, TD-R05, TD-R10 |
| T12 | `inWord`, `letter`, right, item done | TD-R02 (next item), TD-R08 (combo), TD-R11 (victory) |
| T13 | `inWord`, `letter`, wrong | TD-R03, TD-R06 (setback), TD-R07 (rest) |
| T14 | `inWord`, `tile`, right, word open | TD-I08(c), TD-I07 |
| T15 | `inWord`, `tile`, right, word done, item open | TD-I08(d) |
| T16 | `inWord`, `tile`, right, item done | TD-I08(e), TD-B02 |
| T17 | `inWord`, `tile`, distractor | TD-I08(a), TD-I08(f) |
| T18 | `inWord`, `tile`, a letter of the word at another place | TD-I08(b), TD-I08(f) |
| T19 | `inWord`, `tile`, used or unknown | TD-I09 |
| T20 | `inWord`, `backspace`, the prefix holds a letter | TD-I10 |
| T21 | `inWord`, `backspace`, the prefix is empty | TD-I10 |
| T22 | `inWord`, a non-Latin key | TD-I03, TD-I11; the view half is G1 |
| T23 | `inWord`, `setMode`, the other mode | TD-I11 |
| T24 | `inWord`, `setMode`, the same mode | TD-I11 (this strategy adds the same-mode case) |
| T25 | `inWord`, `start` again | TD-R12b |
| T26 | `inWord`, `tick()` | TD-P03 leg 2 |
| T27 | `afterVictory`, `start` again | TD-R12c, TD-R12d |
| T28 | `afterVictory`, `letter` | TD-R12c |
| T29 | `afterVictory`, `tile` | TD-R12c |
| T30 | `afterVictory`, `backspace` | TD-R12c |
| T31 | `afterVictory`, a non-Latin key | TD-I03; the view half is G1 |
| T32 | `afterVictory`, `setMode` | TD-R12c (this strategy adds `setMode` to the row) |
| T33 | `afterVictory`, `tick()` | TD-P03 leg 3 |

Rules below the table (spec "Input states and transitions"), and their rows:

| Rule | Row |
| --- | --- |
| Keyboard and touch share one prefix and one tray | TD-I11 |
| A right keyboard letter consumes the first unused tile with that letter | TD-R02 (`letterEntered.tileId`), TD-B02 |
| A right tile tap consumes exactly the tapped tile | TD-I08(c) |
| Backspace frees the first used tile in tray order with that letter | TD-I10 |
| A failed attempt resets every tile in the same order, with no new shuffle | TD-R03, TD-I08(a) |
| A physical Backspace switches touch to keyboard before it dispatches | TD-I11 (`modeAfterKey`); the dispatch order is G2 |
| The 3 distractors are distinct and outside the word letter set | TD-I06 |
| One attempt is one try at one word | TD-R02, TD-R05 |
| The views remove the window `keydown` listener on destroy | G3 (Phase 3) |

Check of the map. The command compares the state of each spec row with the state of each T row, in
order. It also counts the T rows.

```bash
S=measure/tracks/game_typing_duel_20261009
diff <(awk -F'|' '/^### Input states and transitions/{f=1} f && /^\| `(beforeStart|inWord|afterVictory)`/{gsub(/[` ]/,"",$2); print $2}' $S/spec.md) \
     <(awk -F'|' '/^## 19\./{f=1} /^## 20\./{f=0} f && /^\| T[0-9][0-9] /{split($3,a,","); gsub(/[` ]/,"",a[1]); print a[1]}' $S/test-strategy.md) \
  && echo "map_state_order=ok"
awk -F'|' '/^## 19\./{f=1} /^## 20\./{f=0} f && /^\| T[0-9][0-9] /{n++} END{print "map_rows=" n}' $S/test-strategy.md
```

Expected output: `map_state_order=ok` and `map_rows=33`. Falsifier: a `diff` line (a spec row without a T row,
or a T row out of order) or any other count. The role ran this check on 2026-12-08 and got both lines.

## 20. Row map: Red rows, rules, assertions, and falsifiers

Every test title starts with its row id. A row may split into sub-rows `TD-R12a` and so on; the base
id stays in each title. FIXTURE, seed 7, and keyboard mode apply unless a row says otherwise. Mutation
ids (`M01` and so on) refer to section 27: the named row must fail under that mutation.

### `rules.test.ts`

- **TD-R01 Normal start.** Rules: FR-1, FR-3, FR-9, D3, Constants. Table: T01, T03.
  - The first assertion: `parsePracticeInput(FIXTURE)` succeeds.
  - `TUNING` matches `SPEC_TUNING` (`wordLimit` 10, `sentenceLimit` 8, `enemyStartDistance` 6,
    `hitsPerEnemy` 1, `comboStreak` 3, `courageStart` 5, `courageMax` 5, `courageRest` 3,
    `scorePerItem` 10, `scoreFirstTryBonus` 5). This is the one place that copies the spec numbers.
  - Before `start`, the state holds these values. Flags: `started` false, `phase` `playing`.
    Round: item ids `w-brave`, `w-puppy`, `w-school`, `w-garden`, `s-pip` in that order, `itemIndex` 0.
    Current item: `itemId` `w-brave`, `kind` `word`, `expectedLetters` `b r a v e`.
    Duel: `enemyKind` `skeleton`, `enemyDistance` 6, `courage` 5, `maxCourage` 5, `streak` 0, `score` 0.
    Mode: `keyboard`. With `options.mode` `touch`, `mode` is `touch`.
  - `start` returns exactly `itemShown`, `tileTrayShown`. `itemShown` holds `itemIndex` 0, `itemId`
    `w-brave`, `kind` `word`, `label` `brave`, `tokenCount` 1. `tileTrayShown` holds `tokenIndex` 0 and 8 tiles.
  - After `start`: `started` true, and `recordsOf` holds one record, `w-brave`, `fallback`, `keyboard`.
  - Fails when: M17, a `TUNING` value differs, or the default mode is not `keyboard`.
- **TD-R02 Normal right word.** Rules: FR-1, FR-2, FR-3, FR-8, I-6, I-17. Table: T10, T12.
  - Typing `b`, `r`, `a`, `v` returns exactly `letterEntered` each time. `letterEntered.prefix` is
    `b`, `br`, `bra`, `brav`. Each `tileId` is the first unused tile with that letter, never null.
    `items[0].attempts` stays 0 while the word is open.
  - The fifth letter returns exactly `letterEntered`, `wordCompleted`, `itemSolved`, `enemyDefeated`,
    `itemShown`, `tileTrayShown`.
  - After it: `items[0]` has `attempts` 1, `wrongAttempts` 0, `correctFirstTry` true, `solved` true.
    `itemSolved` holds `itemId` `w-brave`, `attempts` 1, `correctFirstTry` true, `score` 15, `streak` 1.
    `enemyDefeated` holds `enemyId` `e-0-skeleton`, `kind` `skeleton`, `itemId` `w-brave`.
  - Then: `itemIndex` 1, `current.itemId` `w-puppy`, `enemyKind` `goblin-warrior`, `enemyDistance` 6,
    `score` 15. Items 3 and 4 show `slime`, then `skeleton` with enemy id `e-3-skeleton`.
    `enemyKindOf(0)` to `enemyKindOf(6)` give `skeleton`, `goblin-warrior`, `slime`, `skeleton`,
    `goblin-warrior`, `slime`, `skeleton`.
  - Fails when: M03, M50.
- **TD-R03 Error retype.** Rules: FR-2, FR-3, D3, I-11. Table: T13 (no setback).
  - Type `b`, `r`. Then `typeWrong` at the expected `a` returns exactly `attemptFailed`,
    `tileTrayShown`. `attemptFailed` holds `entered` `z`, `expected` `a`, `attempts` 1,
    `enemyDistance` 5, `courage` 5.
  - State: `prefix` empty, `enemyDistance` 5, `items[0]` has `attempts` 1, `wrongAttempts` 1,
    `solved` false. The new tray has the same tile ids and letters in the same order as the tray of
    `start`, and every tile is unused.
  - Retype `b r a v e`: `items[0].attempts` 2, `correctFirstTry` false, `solved` true. `itemSolved.score`
    is 10 and `itemSolved.streak` is 0.
  - A wrong first letter with an empty prefix also counts one attempt.
  - Fails when: M01, M02, M38.
- **TD-R04 Sentence steps.** Rules: FR-2, FR-3, D3, D4. Table: T11, T13. Input: `practiceWith([], [s-pip])`.
  - The item has `kind` `sentence`, `enemyKind` `skeleton`, `tokenCount` 3.
  - A wrong letter at `Pip` gives `enemyDistance` 5 and `attempts` 1. Typing `i`, `p` returns, at `p`,
    exactly `letterEntered`, `wordCompleted`, `tileTrayShown`. `wordCompleted` holds `tokenIndex` 0,
    `attempts` 2, `enemyDistance` 6 (one step back, from 5). `tileTrayShown` holds `tokenIndex` 1 and 5 tiles.
  - `is` typed right: `wordCompleted` holds `tokenIndex` 1, `attempts` 3, `enemyDistance` 6. The cap
    holds: the enemy never goes beyond its start place.
  - Two wrong letters at `brave.` give `enemyDistance` 5, then 4, and `attempts` 4, then 5. The word
    typed right then returns exactly `letterEntered`, `wordCompleted`, `itemSolved`, `enemyDefeated`,
    `victory`. `wordCompleted` holds `tokenIndex` 2, `attempts` 6, `enemyDistance` 4 (no step at the solve).
  - The item has `attempts` 6, `correctFirstTry` false, `solved` true.
  - Fails when: M04, M05, M06, M07.
- **TD-R05 Sentence first try.** Rules: FR-2, D3. Table: T11, T12. Input: as TD-R04.
  - Typing `Pip is brave.` right at once returns `letterEntered` for `i`; `letterEntered`,
    `wordCompleted`, `tileTrayShown` for `p`; and so on. The last command returns `letterEntered`,
    `wordCompleted`, `itemSolved`, `enemyDefeated`, `victory`.
  - The item has `attempts` 3 (the typable token count), `wrongAttempts` 0, `correctFirstTry` true,
    `solved` true. `enemyDistance` is 6 after every command. `score` is 15. The evidence holds one
    item for the sentence.
  - Fails when: M03, M04, or a sentence gives more than one item.
- **TD-R06 Setback keeps the item.** Rules: FR-3, D4. Table: T13 (setback branch).
  - From distance 6, five wrong letters each return exactly `attemptFailed`, `tileTrayShown`. The
    distances are 5, 4, 3, 2, 1.
  - The sixth wrong letter returns exactly `attemptFailed`, `setback`, `enemyReset`, `tileTrayShown`.
    `attemptFailed` holds `enemyDistance` 0 and `courage` 5. `setback` holds `courage` 4.
    `enemyReset` holds `distance` 6.
  - State: `courage` 4, `enemyDistance` 6, `itemIndex` 0, `current.itemId` `w-brave`,
    `items[0].attempts` 6, `wrongAttempts` 6, `solved` false, `prefix` empty, `phase` `playing`,
    `score` 0, `streak` 0.
  - The same item then solves with right letters: `attempts` 7, `correctFirstTry` false.
  - Fails when: M08, M09.
- **TD-R07 Rest at courage 0.** Rules: FR-3, D4. Table: T13 (rest branch). Input: one word, `brave`.
  - The courage after setbacks 1 to 4 is 4, 3, 2, 1. The fifth setback returns exactly `attemptFailed`,
    `setback`, `enemyReset`, `rest`, `tileTrayShown`. `setback` holds `courage` 0 and `rest` holds `courage` 3.
  - State: `courage` 3, `phase` `playing`, the item open, no `victory` event.
  - A sixth setback gives `courage` 2 and no `rest`.
  - A loop of 100 wrong letters runs `expectInvariants` after each command. The loop sees at least 3
    `rest` events (guard).
  - After 30 wrong letters, typing `brave` right gives `victory`. `resultsOf` then gives
    `totalAttempts` 31, `correctAnswers` 1, and an evidence item with `attempts` 31, `correctFirstTry`
    false, `solved` true. A rest and a setback change no evidence.
  - Fails when: M10, M11.
- **TD-R08 Cosmetic combo.** Rules: FR-8, D3. Table: T12 (combo branch). Input: six words from `wordList(6)`.
  - Run A, all first try. Items 1 and 2 return no `comboFired`. The last command of item 3 returns
    exactly `letterEntered`, `wordCompleted`, `itemSolved`, `comboFired`, `enemyDefeated`, `itemShown`,
    `tileTrayShown`, with `comboFired.streak` 3. Items 4 and 5 return no `comboFired`. The last command
    of item 6 returns exactly `letterEntered`, `wordCompleted`, `itemSolved`, `comboFired`,
    `enemyDefeated`, `victory`, with `comboFired.streak` 6. `comboFiredCount` is 2, `bestStreak` is 6,
    and `score` is 90 (6 times 15). The combo adds no points.
  - Run B, one wrong letter in item 2, all else right. `itemSolved.streak` is 1, 0, 1, 2, 3, 4 for the
    six items. `comboFired` appears at item 5 only. `comboFiredCount` is 1, `bestStreak` is 4, and
    `score` is 85 (6 times 10 plus 5 times 5).
  - `expectInvariants` runs after each command.
  - Fails when: M14, M15, M49.
- **TD-R09 Round caps.** Rules: FR-1, D3, Constants. Input: `practiceWith(wordList(12), sentenceList(10))`.
  - `itemsOf(input)` and the initial `state.items` both hold 18 items. The count reads
    `TUNING.wordLimit` plus `TUNING.sentenceLimit`. The first 10 ids are the first 10 words in input
    order. The last 8 ids are the first 8 sentences in input order.
  - Each item starts with `attempts` 0, `wrongAttempts` 0, `correctFirstTry` false, `solved` false.
  - The cap follows the filter. Input with the untypable words `123` and `ABC` first, then 12 typable
    words, gives the first 10 typable words. The ids skip the two untypable words.
  - Fails when: M16, M17, or more than 10 words, or more than 8 sentences.
- **TD-R10 Auto tokens and untypable items.** Rules: FR-1, I-10, I-16, Round rules. Table: T02, T11, T12.
  - `isTypableText` gives false for `ABC`, `123`, an empty string, and `OK. OK!`. It gives true for
    `Pip` and `Say OK.`.
  - The words `ABC` and `123` leave the round before the cap. The sentence `OK. OK!` (words `OK.`, `OK!`) leaves it.
  - Sentence `Say OK. now` (words `Say`, `OK.`, `now`): the last letter `y` returns `letterEntered`,
    `wordCompleted`, `tileTrayShown`. `wordCompleted.tokenIndex` is 0 and `tileTrayShown.tokenIndex` is 2.
    After `n o w` the item has `attempts` 2, `correctFirstTry` true.
  - Sentence `Be OK.` (a trailing auto token): the letter `e` solves the item in that one command, with
    `attempts` 1. Sentence `OK. Be` (a leading auto token): `start` gives `tileTrayShown.tokenIndex` 1,
    and `e` solves the item with `attempts` 1.
  - The word `don't` solves with 4 letters in 1 attempt. The word `comes near` solves with 9 letters in 1 attempt.
  - The all-untypable input (four words `ABC`, `DEF`, `GHI`, `JKL`) gives `phase` `victory`, `current`
    null, and no item at once. An input with no word and no sentence behaves the same. `resultsOf` on
    it gives no evidence item, `correctAnswers` 0, `totalAttempts` 0, `accuracy` 0, `xp` 0, `score` 0,
    and `outcome` `victory`. The evidence parses with `storyGameEvidenceSchema`.
  - Fails when: M18, M19, M20, a leading or trailing auto token hangs or emits an empty tray.
- **TD-R11 Victory, score, and the worked example.** Rules: FR-1, FR-10, D2. Table: T12 (victory).
  - FIXTURE typed right: the last command ends with `victory`. `phase` is `victory`, `current` is null,
    every item is solved, `score` is 75, and `recordsOf` holds 5 records, each with `cueKind` `fallback`.
  - The worked example (words `brave`, `puppy`, sentence `Pip is brave.`): `brave` right; `puppy` with
    one wrong letter (the enemy distance is 5), then right; the sentence right.
    `resultsOf(state, { id: 'saved', level: 'A0' }, 7, 1234.6)` gives these values:
    - Evidence items: `w-brave` (`word`, attempts 1, first try true, solved true), `w-puppy` (`word`,
      2, false, true), `s-pip` (`sentence`, 3, true, true). Each item holds exactly the keys `itemId`,
      `itemKind`, `label`, `attempts`, `correctFirstTry`, `solved`. The labels are `brave`, `puppy`,
      `Pip is brave.`.
    - `practice` is `["puppy"]`. `durationMs` is 1235. `gameId` is `typing-duel`. `inputId` is `saved`.
      `level` is `A0`. `seed` is 7.
    - `results` is `{ accuracy: 0.5, xp: 1, score: 40, correctAnswers: 3, totalAttempts: 6 }`.
      `outcome` is `victory`. `classBossDamage(results)` is 6. `starsOf(evidence)` is 1.
    - After the run: `courage` 5 and `streak` 1.
  - `storyGameEvidenceSchema.parse(evidence)` equals `evidence`. A `durationMs` of -5 gives 0.
  - Fails when: M15, M45, M46, M47.
- **TD-R12 Rejected commands and exports.** Rules: FR-3, I-11, D4, the event-order list.
  Table: T02, T03, T04, T05, T06, T08, T25, T27, T28, T29, T30, T32.
  - R12a, before `start`: `letter` (`b`), `tile` (`t-0`), `backspace`, `setMode` (`touch`, then
    `keyboard`) each return exactly one event, `rejected`. `rejected.command` equals the command
    `type`. `snapshot()` equals the snapshot taken before each call. `started` stays false.
  - R12b: `start` returns `itemShown`, `tileTrayShown`. A second `start` returns exactly `rejected`
    with `command` `start`, and `snapshot()` does not change.
  - R12c, after the victory of a one-item input: `start`, `letter`, `tile`, `backspace`, `setMode`
    each return exactly one `rejected` event, and `snapshot()` does not change.
  - R12d, the empty round: the first `start` returns exactly one `rejected` event.
  - R12e, exports: `TYPING_DUEL_EVENT_TYPES` equals `itemShown`, `tileTrayShown`, `letterEntered`,
    `letterRemoved`, `wordCompleted`, `attemptFailed`, `setback`, `enemyReset`, `rest`, `itemSolved`,
    `comboFired`, `enemyDefeated`, `modeChanged`, `rejected`, `victory`, in that order
    (`event_types=15`). `ENEMY_KINDS` equals `skeleton`, `goblin-warrior`, `slime`. The core index
    holds these 21 value exports: `itemsOf`, `isTypableText`, `enemyKindOf`, `DISTRACTOR_COUNT`,
    `TILE_ROW_MAX`, `classifyKey`, `expectedLettersOf`, `makeLetterTray`, `trayRows`, `modeAfterKey`,
    `wrongLetterFor`, `TUNING`, `createTypingDuel`, `TYPING_DUEL_GAME_ID`, `evidenceItemsOf`,
    `evidenceOf`, `scoreOf`, `resultsOf`, `recordsOf`, `ENEMY_KINDS`, `TYPING_DUEL_EVENT_TYPES`.
  - Fails when: M20, M21, M22, M23, M48, or an export is missing.

### `input.test.ts`

- **TD-I01 Letter class.** Rules: I-5, I-6, I-17.
  - Each of the 52 keys `a` to `z` and `A` to `Z` gives `{ kind: 'letter', letter: <lowercase> }`
    (`cases.length` is 52).
  - `{ key: 'a', code: 'KeyZ' }` gives letter `a`. A Thai letter (U+0E01) with `code: 'KeyA'` gives `nonLatin`.
  - Fails when: M27, or an uppercase key keeps its case.
- **TD-I02 Backspace, space, and long keys.** Rules: I-7, I-8.
  - `Backspace` gives `{ kind: 'backspace' }`. The keys `' '`, `Shift`, `Enter`, `Tab`, `Escape`,
    `ArrowLeft`, `Dead`, `Unidentified`, and `Process` give `{ kind: 'ignore' }`.
  - Fails when: M25, or a space gives `nonLatin`.
- **TD-I03 Non-Latin class.** Rules: I-9. Table: T07, T22, T31 (class part).
  - These keys give `{ kind: 'nonLatin' }`. Plain keys: the Thai letter U+0E01, the Thai digit U+0E51,
    the digit `5`, the keys `.`, `!`, `'`, and `-`, and the accented letter U+00E9.
  - Four look-alikes of ASCII letters also give `nonLatin`: the Kelvin sign U+212A, the dotted capital I
    U+0130, the long s U+017F, and the full-width A U+FF21. A guard asserts 12 cases in total.
    The test writes each key as a `\u` escape.
  - Fails when: M24, or a digit gives `letter`.
- **TD-I04 Ignored flags.** Rules: I-2, I-3, I-4.
  - The flags are `repeat`, `isComposing`, `ctrlKey`, `metaKey`, `altKey`, and `targetEditable`. Set
    one flag to true at a time. The keys `a`, `Backspace`, and a Thai letter (U+0E01) then give
    `{ kind: 'ignore' }` (18 cases).
  - The same keys with each flag false give their normal class.
  - Fails when: M26, or the classifier ignores every key.
- **TD-I05 Expected letters and the wrong letter.** Rules: I-10, I-17.
  - `expectedLettersOf` gives: `Pip` is `i p`; `don't` is `d o n t`; `comes near` is `c o m e s n e a r`
    (9 letters); `brave.` is `b r a v e`; `Monday` is `o n d a y`; `ABC`, `123`, and an empty string are empty.
  - For each of the 26 letters `x`, `wrongLetterFor(x)` is not `x`, and `classifyKey` gives a `letter`
    class for it. `wrongLetterFor('z')` is `q`. `wrongLetterFor('a')` is `z`.
  - Fails when: M28, or `wrongLetterFor('z')` gives `z`.
- **TD-I06 Tray draw and the F22 edge.** Rules: FR-7, I-12, F22, Constants. Table: T01, T11 (tray part).
  - For each of the 4 fixture words and seeds 1 to 20 (`cases.length` is 80), `makeLetterTray`
    returns the expected letters plus `DISTRACTOR_COUNT` tiles. The ids are `t-0`, `t-1`, and so on,
    in tray order. Every letter is lowercase `a` to `z`. Every tile is unused. The distractors are
    distinct and outside the expected letter set. The same seed gives deep-equal trays.
  - F22: expected letters made of the first 23, 24, 25, and 26 alphabet letters give 3, 2, 1, and 0
    distractors (`min(DISTRACTOR_COUNT, 26 - distinct)`). With 24 distinct letters the distractors
    are exactly `y` and `z`. No call throws and no distractor is in the expected set.
  - Fails when: M29, M30, M31.
- **TD-I07 Repeated letters.** Rules: FR-7, I-12 (the `puppy` example).
  - The tray of `p u p p y` holds exactly three `p` tiles, one `u` tile, and one `y` tile, plus 3
    distractors. The tile ids are unique. No distractor is `p`, `u`, or `y`. The `current.tray` of a
    sim whose first word is `puppy` agrees.
  - Fails when: M32.
- **TD-I08 Wrong tile and tile completion.** Rules: FR-7, I-11, I-12. Table: T14 to T18. Touch mode.
  - (a) A tap on a distractor tile returns exactly `attemptFailed`, `tileTrayShown`. `entered` is the
    tile letter, `expected` is the next expected letter, `attempts` is 1, `enemyDistance` is 5. Every
    tile is unused again, in the same order.
  - (b) A tap on an unused tile with a letter of the word at another place gives the same events as
    (a). Example: the tile `r` when `brave` expects `b`.
  - (c) A right tap on `puppy`: tapping the second `p` tile in tray order returns `letterEntered` with
    that `tileId`. Only that tile is used.
  - (d) A tap that completes a sentence word returns exactly `letterEntered` (with the tile id),
    `wordCompleted`, `tileTrayShown`.
  - (e) A tap that completes an item returns exactly `letterEntered`, `wordCompleted`, `itemSolved`,
    `enemyDefeated`, `itemShown`, `tileTrayShown`. In the third first-try item, `comboFired` sits
    between `itemSolved` and `enemyDefeated`. In the last item, the list ends with `victory`.
  - (f) At distance 1, a wrong tile returns `attemptFailed`, `setback`, `enemyReset`, `tileTrayShown`.
    At distance 1 and courage 1, it returns `attemptFailed`, `setback`, `enemyReset`, `rest`,
    `tileTrayShown`, with `rest.courage` 3.
  - Fails when: M38, M39, M51, M52.
- **TD-I09 Used and unknown tiles.** Rules: I-11, I-12. Table: T19.
  - Tap the right tile for `b`. Tap the same tile id again: exactly one `rejected` event, with `command`
    `tile`, no attempt change, and `snapshot()` unchanged.
  - These ids are unknown: `t-99`, an empty string, `T-0`, `t-0 ` (a trailing space), `toString`,
    `__proto__`, and `constructor` (7 cases). Each one gives exactly one `rejected` event and leaves
    `snapshot()` unchanged.
  - Fails when: M33, M34, or an unknown id throws.
- **TD-I10 Backspace.** Rules: FR-6, I-15. Table: T20, T21.
  - Type `b`, `r`. `backspace` returns exactly `letterRemoved` with `prefix` `b`, and the used tile
    count is 1. A second `backspace` gives `prefix` empty. A third returns exactly `rejected`, with
    no attempt and `snapshot()` unchanged.
  - Tile order (touch mode, `puppy`): tap the first `p` tile in tray order, type `u` by keyboard, tap
    the third `p` tile. `backspace` frees the first `p` tile (the first used `p` in tray order). It
    does not free the third `p` tile, the last one consumed.
  - After a wrong attempt, `backspace` is rejected. After a sentence word completes, `backspace` on the
    new empty prefix is rejected and does not reopen the finished word.
  - Fails when: M35, M36.
- **TD-I11 Mode switch mid-word.** Rules: FR-9, I-14. Table: T23, T24, and the class part of T07, T22, T31.
  - Touch-mode sim, `puppy`: tap one `p` tile. `setMode` `keyboard` returns exactly `modeChanged` with
    `mode` `keyboard`. The `prefix`, `attempts`, and tile used flags are unchanged. A keyboard `u` is
    right and consumes the first unused `u` tile. `setMode` `touch` returns `modeChanged`. Taps finish the word.
  - `setMode` to the current mode returns exactly one `rejected` event, and `snapshot()` is unchanged.
  - `modeAfterKey` for the modes `keyboard` and `touch` and the classes `letter`, `backspace`,
    `nonLatin`, and `ignore` (8 cases): `letter` and `backspace` give `keyboard`. `nonLatin` and
    `ignore` keep the mode.
  - Records: item 1 starts in `keyboard`. A `setMode` to `touch` inside item 1 leaves its record
    unchanged. Item 2 starts in `touch` and its record says `touch`. Every record has `cueKind` `fallback`.
  - Fails when: M37, a `nonLatin` class switches the mode, or the record of an open item changes.
- **TD-I12 Tray rows.** Rules: FR-7, I-13.
  - `trayRows` gives 0 for 0; 1 for 1; 1 for 8; 2 for 9; 2 for 15; 2 for 16; 3 for 17.
    `TILE_ROW_MAX` is 8 and `DISTRACTOR_COUNT` is 3.
  - Fails when: M42, or a constant differs.

### `replay.test.ts`

- **TD-P01 Replay equality.** Rules: D4, FR-3.
  - The script has two parts. A fixed part forces every event type. It holds right and wrong letters,
    right and wrong tiles, `backspace`, `setMode` in both directions, and a same-mode `setMode`. It also
    holds a repeated `start`, a used tile, a combo, a rest, and a victory.
  - A seeded chaos part (`createRng(99)`) follows the fixed part. Ticks run between commands.
  - Two independent runs of seed 1234 give deep-equal event lists and deep-equal snapshots.
  - `createRecorder(seed, sim)` records the run. `rec.replay((s) => createTypingDuel(input, { seed: s, mode }))`
    equals `rec.snapshot()`.
  - The run emits all 15 event types (`event_types_seen=15`). `expectInvariants` runs after each command.
  - `snapshot()` is a deep copy: it is not `sim.state`, it equals it, and a write into it leaves the state unchanged.
  - Fails when: M41, M54, or the run misses an event type.
- **TD-P02 Seed effect on trays.** Rules: FR-7, D4.
  - Seeds 7 and 8 on FIXTURE give deep-equal `state.items`. Typing the first three items right, the
    concatenated tile-letter sequences of their trays differ between the two seeds. The same seed
    twice gives equal sequences.
  - Fails when: M40, or the round order depends on the seed.
- **TD-P03 No time pressure.** Rules: FR-3, D4. Table: T09, T26, T33.
  - Three legs, each with 100 `tick()` calls: before `start`; in a word with non-default values
    (after 6 wrong letters and 1 more, then `b`, `r`: `courage` 4, `enemyDistance` 5, `prefix` `br`,
    `attempts` 7); and after the victory.
  - Each tick returns `[]`. `snapshot()` equals the snapshot taken before the ticks.
  - Fails when: M12, M13.

### `bot.test.ts`

- **TD-B01 Bot keyboard run.** Rules: FR-1, FR-10, the `qc/bot.ts` section.
  - Inputs: FIXTURE, the 18-item input of TD-R09, and an input with the auto-token sentences of
    TD-R10. Seeds: 1, 2, 3. `playBotToEnd` reaches `victory`.
  - No `rejected` event and no `attemptFailed` event appear. Exactly one `victory` appears. The
    `itemSolved` count equals the item count. The `comboFired` count equals `floor(items / 3)`.
    Every item is solved, first try, with `attempts` equal to its typable token count.
  - The evidence parses with the strict schema. `results.correctAnswers` equals the item count.
    `results.score` is 15 times the item count. `expectInvariants` runs after each step.
  - FIXTURE literals: `correctAnswers` 5, `totalAttempts` 7, `score` 75, `xp` 3, `starsOf` 3,
    `classBossDamage` 10, `practice` empty.
  - Fails when: the bot picks a wrong letter, a count differs, or the run does not end in 2000 steps.
- **TD-B02 Bot touch run.** Rules: FR-7, FR-9, I-11, the `qc/bot.ts` section. Table: T16.
  - (a) Created with `options.mode` `touch`, FIXTURE, one seed: after `start`, every bot command is a
    `tile` command. The whole event list deep-equals the event list of the keyboard run of the same
    seed. Both runs consume the first unused tile with the next letter. The last command returns
    `letterEntered` (with a tile id), `wordCompleted`, `itemSolved`, `enemyDefeated`, `victory`.
  - (b) Created in keyboard mode: `setMode` `touch` before `start` returns exactly `rejected`, and
    `mode` stays `keyboard`. After `start`, `setMode` `touch` returns `modeChanged`. From then on every
    bot command is a `tile` command, and the run ends in `victory` with no `rejected` event.
  - Fails when: M23, M43, M53.
- **TD-B03 Bot ends.** Rules: the `qc/bot.ts` section.
  - `nextCommand` of the initial state is `{ type: 'start' }`. After `start` it returns a `letter`
    command in keyboard mode and a `tile` command in touch mode.
  - With prefix `br` it returns the letter `a`. After a wrong attempt (prefix cleared) it returns the
    first letter of the word again.
  - `nextCommand(structuredClone(state))` equals `nextCommand(state)`. The state is unchanged after the call.
  - After `victory` it returns `null`. For the empty round it returns `null`, not `start`.
  - Fails when: M44, or the bot reads anything except the state.

## 21. Pinned defaults for spec-silent points

The spec leaves these points open. Red pins the default in the column. The orchestrator can reverse a
default. A reversal changes this table and the named rows in one commit.

| Id | Silent point | Pinned default | Rows |
| --- | --- | --- | --- |
| S1 | `attemptFailed.courage` | The courage before the setback of the same command | R03, R06, R07 |
| S2 | `attemptFailed.enemyDistance` | The distance after the step of this attempt; 0 on a reaching attempt | R03, R06 |
| S3 | `attempts` in `attemptFailed`, `wordCompleted`, `itemSolved` | The item attempts after this word attempt | R03, R04, R02 |
| S4 | `wordCompleted.enemyDistance` | The distance after the step back; for the last word, the distance at the solve | R04, R05 |
| S5 | `itemSolved.score`, `itemSolved.streak` | The run score and the streak after the solve; the streak between a wrong attempt and the solve is not asserted | R02, R08, R11 |
| S6 | `itemShown.tokenCount` | `tokens.length`: every token, typable or not | R01, R04, R10 |
| S7 | `tileTrayShown.tokenIndex` after an auto token | The index of the next typable token | R10 |
| S8 | `recordsOf(state)` before `start` | Not asserted. After `start`, one record | R01 |
| S9 | `evidenceItemsOf` for a run that did not finish | Not asserted. The spec holds two statements: an `attempts > 0` filter, and "an item in progress at an early end holds no evidence item yet". Stage 1 completes only at the victory | R11 |
| S10 | A command payload outside the contract | Not pinned. Section 27 holds an invariant only | none |
| S11 | `letterEntered.tileId` of a keyboard letter | The first unused tile with that letter, never null. The tray holds one tile per expected letter, so a right letter always finds one. If Red finds a sequence that gives null, Red reports a spec question and asserts nothing | R02, B02 |

## 22. Green tasks and exit

The Green tasks follow `plan.md`. Green writes production code under `src/games/typing-duel/` only.

| Task | Paths | Gate |
| --- | --- | --- |
| Green 1 (core) | `core/types.ts`, `content.ts`, `input.ts`, `sim.ts`, `evidence.ts`, `index.ts` | `GREEN_CORE_COMMAND` exits 0 with `Test Files  3 passed (3)`. The full `GREEN_TEST_COMMAND` fails on `TD-B01`, `TD-B02`, and `TD-B03` only (section 24). |
| Green 2 (bot) | `qc/bot.ts` | `GREEN_TEST_COMMAND` exits 0 with `Test Files  4 passed (4)`. The typecheck rule below holds. |

Rules for both tasks:

- Green changes no file under `tests/games/typing-duel/`. The orchestrator records `red_freeze_sha`
  (the HEAD after the Red review passes) before Green task 1. The check is
  `git diff --name-only <red_freeze_sha>..HEAD -- tests/games/typing-duel`. It prints nothing.
- A Red row that Green cannot satisfy is a Red defect. Green stops and reports the row id to the
  orchestrator. A Red-role round edits the test. Green never edits it.
- The `Tests` line at the Green 2 exit has the same N as the `Tests` line of the Red log. No row is
  deleted, skipped, or marked todo (A4).
- Green reads the constants from `TUNING`, `DISTRACTOR_COUNT`, and `TILE_ROW_MAX`. It copies no
  constant into a second place.

### Typecheck rule

`tsc --noEmit` is not a project gate while TD-35 is open. Phase 2 uses this rule instead:

1. The orchestrator runs `TYPECHECK_COMMAND` once at the phase base (section 29) and saves the log as
   `$TSC_BASE`. It records `tsc_errors=N` for the log.
2. After Green task 2, the orchestrator runs `TYPECHECK_COMMAND` again and saves `$TSC_LOG`.
3. The two checks below must pass. The second check compares each error by file and error code. It
   ignores line numbers and messages. A second error of the same code in a file counts as new.

```bash
norm() { grep -E 'error TS[0-9]+' "$1" | sed -E 's/^([^(]+)\([0-9]+,[0-9]+\): error (TS[0-9]+):.*/\1 \2/' | sort; }
grep -E '^(src|tests)/games/typing-duel/.*error TS' "$TSC_LOG" | wc -l | sed 's/^/owned_ts_errors=/'
comm -13 <(norm "$TSC_BASE") <(norm "$TSC_LOG") | sed 's/^/NEW_ERROR: /'
```

Expected output: `owned_ts_errors=0` and no `NEW_ERROR` line. The role tested both checks on 2026-12-08 with
fake logs: they report an extra error in a known file, an error in a new file, and an owned-file error.
A moved line number reports nothing. During Red, `owned_ts_errors` is above 0 (TS2307 for the missing
modules). That state is intended and is not a gate.

Falsifier: any owned file with an error, or any `NEW_ERROR` line. The Red tests must also compile
under `strict`, `noUncheckedIndexedAccess`, and `exactOptionalPropertyTypes`. If a Red test file holds
a type error that only a test edit can fix, Green reports it, and a Red-role round fixes it.

## 23. Architecture guardrails and changed-contract risks

Scans for Green exit. Each scan reports candidates. A reviewer confirms each hit. The patterns use
word boundaries and exact module names, not bare English words (A7).

```bash
grep -nE "\b(window|document|navigator|localStorage|sessionStorage|performance|setTimeout|setInterval|requestAnimationFrame)\b|Date\.now|new Date|Math\.random|from '(three|phaser)|shared/battle|/view/|/view2d/" \
  src/games/typing-duel/core/*.ts src/games/typing-duel/qc/bot.ts
grep -E "from '" src/games/typing-duel/core/input.ts | grep -vE "from '(\./types\.js|\.\./\.\./\.\./apk3d/sim/(index|rng)\.js)'"
grep -nP "^import (?!type)[^;]*apk3d/sim" src/games/typing-duel/core/input.ts
git log --grep='game_typing_duel_20261009' --name-only --pretty=format: <phase_base_sha>..HEAD | sort -u \
  | grep -vE '^$|^(src/games/typing-duel/(core/[^/]+\.ts|qc/bot\.ts)|tests/games/typing-duel/[^/]+\.ts|docs/game-typing-duel\.md|measure/(tracks|runs)/game_typing_duel_20261009/|measure/generated/)' \
  | wc -l | sed 's/^/outside_paths=/'
git log --format=%h <phase_base_sha>..HEAD -- docs/game-typing-duel.md | sed 's/^/doc_commit: /'
```

Expected output: no line from the first three commands, `outside_paths=0`, and exactly one line,
`doc_commit: 1c2cf532`. The first scan guards the pure core and replay (no DOM, no clock, no random
source, no renderer, no shared stage). The second and third scans guard `core/input.ts` (only the
`Rng` type from the sim, and `./types.js`). The fourth scan guards the Phase 2 path set. A line there
means that a Typing Duel commit touched a kit file, a registry file, a Magic Defense file, or a
Phase 3 path.

Approved Phase 2 doc change. The path list of the fourth scan holds `docs/game-typing-duel.md` for one
reason. Commit `1c2cf532` changed that file: a replay needs the seed, the ordered commands, and the
initial mode (`options.mode`), as TD-P04 tests. Review A F8 (`measure/runs/game_typing_duel_20261009/review-a-caeccf0b.json`)
asked for it, and the orchestrator approved it on 2026-12-08. The fifth scan keeps the allowance narrow.
A second commit in that list is a finding, not an approved change. This approval adds no other path.

| Changed-contract risk | Defense |
| --- | --- |
| The evidence schema is strict: an extra key or `attempts` 0 fails the parse. | TD-R11 parses the worked example. TD-R10 parses the empty round. |
| `countResponses` counts solved items against word attempts. A perfect FIXTURE run has accuracy below 1. | TD-B01 pins `correctAnswers` 5 and `totalAttempts` 7. |
| Phase 3 and `scripts/apk3d-shot.ts` consume the command and event names. A later rename breaks them. | TD-R12e pins the 15 event names and their order. The Red rows pin each event order. |
| A replay needs only the seed, the commands, and the initial mode (`options.mode`). | TD-P01 replays through `createRecorder`. TD-P03 pins the idle tick. TD-P04 pins the initial mode. |
| A state that has no `typing-duel` view must not break the neighbors that scan `src/games`. | `NEIGHBOR_COMMAND` at closeout (section 24). |
| The generated route report changes when the game folder appears. | `./measure/generate.sh` at closeout (section 24, A10). |

## 24. Aggregate suite and intentionally red state

- Phase 2 runs no full suite. The full suite runs once, in Phase 4, through heavy-run (section 7).
- Intended red states, and no others:
  1. After the Red task: all 30 row ids fail.
  2. After Green task 1: `TD-B01`, `TD-B02`, and `TD-B03` fail with `TD-MODULE-MISSING` for `qc/bot.ts`.
  Any other red row after Green task 1 is a Green defect.
- No pre-existing red test is known in the targeted folder. The type errors of TD-35 are not a Phase 2 gate.
- Neighbor tests that read `src/games`: `tests/apk3d/audio-wiring.test.ts` (line 44),
  `tests/apk3d/audio-wiring.adversarial.test.ts` (line 20), and `tests/apk3d/hero-2d-roster.test.ts`
  (line 293). By reading, each one skips a game folder that has no `view2d/game.ts`. No run proves it
  yet. `NEIGHBOR_COMMAND` at the Phase 2 closeout proves it. A failure that names a file outside the
  owned paths goes to the orchestrator as a finding. Green does not edit those tests.
- Generated facts (A10): after Green creates `src/games/typing-duel/`, `./measure/generate.sh`
  changes `measure/generated/routes.md`. The closeout order is fixed:
  1. `./measure/generate.sh`
  2. `node measure/tools/generate.mjs --check` (exit 0)
  3. `./measure/doctor.sh --structural-only` (exit 0)
  The routes line for the game must read as not registered. The scan is
  `grep -n 'typing-duel' measure/generated/routes.md`. A line that says "registered by the host" is a
  false claim (A6). The registry entry belongs to Phase 3.

## 25. Artifact tests versus live behavior tests

- Phase 2 rows are live behavior tests. They run the real sim, the real input module, the recorder
  replay, and the bot on Node. No mock, no DOM, no network, no clock, and no file write exist in Phase 2.
- TD-R12e is the one artifact-like row. It checks exports and the event vocabulary. It does not prove
  behavior.
- The scans of section 23 are artifact checks. They find candidates and prove no behavior.
- Fixtures: `FIXTURE`, the generated word and sentence lists, and the seeds 1, 2, 3, 7, 8, 99, 1234.
  Live proof of behavior in a browser belongs to Phase 3 and Phase 4.

## 26. Risk and review applicability for Phase 2

Phase 2 risk is `high`. The core sets attempts, accuracy, XP, and class boss damage. A wrong attempt
rule changes student scores. Phase 3 stays `high` and Phase 4 stays `medium` (section 10).

| Review | Applies | Scope |
| --- | --- | --- |
| Security review | Yes | The input boundary: hostile key strings, tile ids, and command payloads (section 27). Loop termination for sentences with auto tokens. No network, storage, secret, or parser exists. |
| UX and API review | Yes, API only | The 5 commands, the 15 events, the 21 value exports, the event order, and the names that Phase 3 consumes. No UI exists. |
| Adversarial testing | Yes | The mutation table and the hostile inputs of section 27. Every mutation names a row that must fail. |
| Browser review | No | Phase 2 has no DOM and no view. |

Red review check: for each mutation id of section 27, the named row holds an assertion that fails
under that mutation. A mutation without a failing row is a Red gap.

## 27. Adversarial candidates

### Mutation table (candidate Green defects)

| Id | Mutation | Row that fails |
| --- | --- | --- |
| M01 | A wrong letter keeps the prefix. | R03 |
| M02 | A wrong first letter with an empty prefix counts no attempt. | R03 |
| M03 | A right partial letter counts an attempt. | R02, R05 |
| M04 | `correctFirstTry` reads the last attempt, not `wrongAttempts` at the solve. | R04, R05 |
| M05 | A right sentence word resets the enemy to the start place. | R04 |
| M06 | A right word at the start place moves the enemy beyond it. | R04, `expectInvariants` |
| M07 | The last word of a sentence steps the enemy back before the defeat. | R04 |
| M08 | A setback leaves the enemy at distance 0. | R06 |
| M09 | A setback closes or removes the item. | R06 |
| M10 | A rest returns the courage to a value other than 3. | R07 |
| M11 | The state shows courage 0 after the fifth setback. | R07 |
| M12 | `tick()` changes the enemy, the courage, or the prefix. | P03 |
| M13 | `tick()` returns an event. | P03 |
| M14 | The combo fires at the wrong streak, or a wrong item keeps the streak. | R08 |
| M15 | The combo changes the score. | R08, R11 |
| M16 | The caps apply before the untypable filter. | R09 |
| M17 | Sentences come before words. | R01, R09 |
| M18 | An untypable sentence token counts an attempt. | R10 |
| M19 | An untypable word stays in the round. | R10 |
| M20 | The empty round starts in `playing`. | R10, R12 |
| M21 | A command after the victory returns `[]`. | R12 |
| M22 | A repeated `start` emits events or changes state. | R12 |
| M23 | `setMode` before `start` succeeds. | R12, B02 |
| M24 | `classifyKey` lowercases first, so the Kelvin sign gives `k`. | I03 |
| M25 | `Backspace` is classified after the length rules. | I02 |
| M26 | `classifyKey` skips one flag. | I04 |
| M27 | `classifyKey` reads `code`. | I01 |
| M28 | `expectedLettersOf` keeps capitals or digits. | I05 |
| M29 | A distractor comes from the word letter set. | I06 |
| M30 | The distractors repeat. | I06 |
| M31 | 24 or more distinct letters throw, or draw an in-set letter (F22). | I06 |
| M32 | The tray holds one tile per distinct letter. | I07 |
| M33 | A tap on a used tile counts an attempt. | I09 |
| M34 | The tile lookup uses an object key and accepts `__proto__`. | I09 |
| M35 | `backspace` frees the last consumed tile, not the first used tile in tray order. | I10 |
| M36 | `backspace` on an empty prefix counts an attempt or reopens the earlier word. | I10 |
| M37 | `setMode` clears the prefix or the used tile flags. | I11 |
| M38 | A failed attempt reshuffles the tray. | R03, I08 |
| M39 | A right tile tap consumes another tile than the tapped tile. | I08 |
| M40 | The seed does not reach the trays. | P02 |
| M41 | The core reads `Math.random` or the clock. | P01 |
| M42 | `trayRows(8)` gives 2. | I12 |
| M43 | The bot taps a used tile or a distractor. | B02 |
| M44 | The bot returns `start` after the victory or for the empty round. | B03 |
| M45 | The evidence holds `cueKind` or `mode`. | R11 |
| M46 | The evidence counts letters, not word attempts. | R11 |
| M47 | The evidence order differs from the round order, or holds a zero-attempt item. | R11 |
| M48 | An event name is missing or out of order in `TYPING_DUEL_EVENT_TYPES`. | R12 |
| M49 | `comboFired` comes after `enemyDefeated`, or is missing at the last item. | R08 |
| M50 | The enemy kind or id uses a wrong cycle, for example `e-skeleton-0`. | R02 |
| M51 | A tap that completes a word emits no `tileTrayShown` or no `wordCompleted`. | I08 |
| M52 | A wrong tile at distance 1 emits no `setback` or no `enemyReset`. | I08 |
| M53 | A touch bot run and a keyboard bot run give different events. | B02 |
| M54 | `snapshot()` shares objects with the state. | P01 |

### Hostile inputs (not Red rows)

The adversarial role runs these against Green. Every case must keep four invariants:

- No call throws. An invalid seed may throw one documented error.
- Every returned event type is in `TYPING_DUEL_EVENT_TYPES`.
- `expectInvariants` holds after each command.
- The run still completes with right letters.

- Keys: an empty string, U+0000, and a non-string `key`. Also the astral key U+1F600 (length 2, one
  code point), `a` followed by U+0301 (length 2), and a key of 1 MB.
- Commands: `letter` with U+0E01, `A`, `ab`, an empty string, or `undefined`; `tile` with a number, `null`,
  `undefined`, or an object; `setMode` with `gamepad`; an unknown command type; `undefined`; `null`.
- Options: seed `NaN`, `-1`, `1.5`, `2 ** 32 + 5`, `Infinity`; mode `gamepad`.
- Sizes: a token of 100 000 letters, a sentence of 1 000 tokens, 10 words of 10 000 letters each.
  Large cases run with a test-owned wall clock bound, because a test timeout cannot stop synchronous
  CPU work (lesson of 2026-10-27).

Spec questions for the orchestrator. The default is to leave each one open:

- An out-of-contract `letter` payload: a wrong attempt, or a rejection? The invariant above holds for both.
- An astral key: `ignore` or `nonLatin`? An empty key: `ignore`?

## 28. Anti-pattern coverage for Phase 2

| Id | Defense | Falsifier |
| --- | --- | --- |
| A2 | Not applicable. The track publishes no case study and flips no consent state. | A publish step appears. |
| A3 | Records use labeled values: `failing_row_ids=`, `table_data_rows=`, `owned_ts_errors=`, `outside_paths=`, `Test Files`, `Tests`. Rows assert exact integers with a message. No check matches a bare digit. | A record or a check passes on a bare digit or a date. |
| A4 | The Red run must show 30 failing ids and no `passed` row. Loop rows assert that the loop ran (`cases.length`). Rejection rows assert one `rejected` event and an unchanged snapshot, so an empty list does not pass. TD-P03 uses non-default state, so "unchanged" is meaningful. TD-P01 must emit all 15 event types. | A row passes in Red. A loop of zero cases passes. A no-op sim passes TD-R12 or TD-P03. |
| A5 | The plan quotes each command, exit code, and labeled count. No "all tests pass" line stands without the quoted `Tests N passed (N)` output. | A plan claim disagrees with the quoted output. |
| A6 | No Phase 2 line says the game is playable, registered, or shipped. `measure/generated/routes.md` must say "not registered". | A line claims a registry entry or a playable game. |
| A7 | The scans use identifier patterns with word boundaries and exact module names. They drop no line by a bare English word. | A real `window` or `Math.random` use hides behind a filter. |
| A9 | No Phase 2 test reads a `measure/tracks/` or `measure/archive/` path. | A test path exists only under `measure/archive/`. |
| A10 | `./measure/generate.sh` runs before `PROJECT_CHECKS` and `PROJECT_LINT` at closeout. | `node measure/tools/generate.mjs --check` exits non-zero. |
| A11 | TD-R12e pins the 15 event names and the 21 exports. At closeout, the doc scan below prints nothing. | A `DOC_MISSING` line, or an export that the spec names and the code lacks. |

Doc scan for A11 (run at closeout; each event name must appear in the design document):

```bash
for e in itemShown tileTrayShown letterEntered letterRemoved wordCompleted attemptFailed setback enemyReset rest \
  itemSolved comboFired enemyDefeated modeChanged rejected victory; do
  grep -q "$e" docs/game-typing-duel.md || echo "DOC_MISSING: $e"
done
```

Local class L1 (not an A-number; this repository has no `measure/anti-patterns.md`): a Red run that
fails by a collection crash proves no row. Section 18 and the `comm` check of section 17 defend
against it. The orchestrator can promote it to the catalog.

## 29. Phase base capture and evidence per task

The orchestrator captures the immutable `phase_base_sha` at one point: right after the commit that
adds Part B lands, and before the Red role starts. That commit changes `test-strategy.md`. The value is
`git log -1 --format=%H -- measure/tracks/game_typing_duel_20261009/test-strategy.md`. It must equal the
SHA in the `commits` list of `measure/runs/game_typing_duel_20261009/strategy-p2-3ae72117.log`. A later
docs-only commit of that log does not move the base, because the value comes from the path of this file.
This file names no Phase 2 base SHA, because a SHA written here would predate its own commit. Right
after the capture, the orchestrator runs `TYPECHECK_COMMAND` once and records the baseline of section 22.
The orchestrator also records `red_freeze_sha` before Green task 1 (section 22).

| Task | Evidence in `plan.md` |
| --- | --- |
| Red | The `RED_TEST_COMMAND` text, its exit code, the labeled lines `Test Files`, `Tests`, `failing_row_ids=30`, and `module_missing_lines=`, the five file paths, the commit SHA, and the `table_data_rows=33` line. |
| Green 1 | The `GREEN_CORE_COMMAND` exit code and labeled counts, the `GREEN_TEST_COMMAND` failing ids (`TD-B01`, `TD-B02`, `TD-B03`), the six file paths, the commit SHA, and the scan output of section 23. |
| Green 2 | The `GREEN_TEST_COMMAND` exit code and `Tests N passed (N)` with N equal to the Red N, `owned_ts_errors=0`, no `NEW_ERROR` line, the test-freeze check, `outside_paths=0`, and the commit SHA. |

A task line without one of these results stays not done.

## 30. Exit condition for Phase 2

Phase 2 ends when all of these hold:

- The three task lines are `[x]` with the evidence of section 29.
- The Red log shows 30 failing ids and no collection error. The Green 2 log shows `Tests N passed (N)`.
- The scans of section 23 are clean, `outside_paths=0`, and the only doc commit is the approved
  `1c2cf532` (the path list of section 23 holds `docs/game-typing-duel.md` for that commit alone).
- The typecheck rule of section 22 passes.
- `NEIGHBOR_COMMAND` exits 0.
- `./measure/generate.sh`, then `PROJECT_CHECKS` and `PROJECT_LINT`, exit 0.
- No line claims that the game is playable or registered.

Carry to the Phase 3 strategy (items that no spec row covers today):

- G1: both views show the switch hint for a `nonLatin` key and dispatch nothing (T07, T22, T31). No
  TD-D or TD-V row covers it.
- G2: the views dispatch `setMode` first, then the letter or Backspace command (I-14). No row covers it.
- G3: the views remove the window `keydown` listener on destroy (I-1). No row covers it.
- G4: the empty round has rows TD-D04 and TD-V04 (review-c F6). The Phase 3 plan holds the task line.
  Phase 2 pins the core side in TD-R10 and TD-R12d.

# Part C: Phase 3, Views, manifest, and registry, Red then Green

Phase 3 has these tasks in `plan.md`: three Red tasks and four Green tasks. Role base: `98c8c78d`.
Phase 3 writes the manifest, the strings, the registry entry, the 3D view, the 2D view, the baked 2D
background, and the QC player. The Phase 2 core stays unchanged.

## 31. Phase 3 inputs and facts

- Read: `measure/index.md`, `measure/workflow.md`, `measure/lessons-learned.md`, the spec, `plan.md`
  (Phases 3 and 4), Part A and Part B, `docs/game-typing-duel.md`, and the Phase 2 core under
  `src/games/typing-duel/`.
- Read: the Magic Defense files `manifest.ts`, `index.ts`, `briefing.ts`, `strings.en.ts`,
  `view/driver.ts`, `view/scene.ts`, `view/layout.ts`, and `view2d/turn-cover.ts`. Also the registry,
  `model-pack.ts`, the tests of Magic Defense, and the shared host tests.
- Fact: Phase 2 passed acceptance at `98c8c78d`
  (`measure/runs/game_typing_duel_20261009/phase-acceptance-p2-98c8c78d-r4.json`). Its handoff says:
  proceed to Phase 3, and preserve the empty-round carry and the accepted intermediate-test deviation.
- Fact: the carried items are G1 to G3 of section 30 and review-c F6 (the empty round). Section 37 maps
  each one to a row.
- Fact: `src/host/registry.ts` holds `GAMES.length=29` and `GAME_STRINGS` of 29 catalogs. The last entry is
  `storm-castle-tower`. The role loaded the registry to read these values on 2026-12-08.
- Fact: Option B and the floor cover. The packs `dungeon-monsters`, `flight-land`, `folk`,
  `missile-defense`, and `outdoor-props` exist. `forest-ground` is in `flight-land`. `outdoor-props`
  holds `bush`, `oak-tree`, `pine-tree`, `fern`, `mushroom-cluster`, and `tall-grass`. The 11 models of
  section 32 bind from those five packs: `unbound=0` and `budget_errors=0` (checked with
  `unboundModelKeys` and `gameBudgetErrors` on 2026-12-08, `hero: false`).
- Fact: the 2D pack `demo/public/assets/apk/primary-chibi-2d/v1/pack.json` holds 434 files. It holds a
  `prop.*` still for each of the seven props of section 32 and every avatar and enemy clip of the spec
  clip table. It holds no `background.typing-duel`. The 2D generator adds it.
- Fact: Node limits. `import('phaser')` fails in Node with `window is not defined`. `import('three')` works.
  The Magic Defense `view/scene.ts`, `view/driver.ts`, `view/layout.ts`, and `view2d/turn-cover.ts` all
  import in Node. No `jsdom` or `happy-dom` exists in `node_modules`. So a Node row may import the
  Typing Duel `manifest.ts`, `briefing.ts`, `strings.en.ts`, `view/scene.ts`, `view/driver.ts`,
  `view/layout.ts`, and `view2d/turn-cover.ts`. A Node row never imports `index.ts`, `view/game.ts`,
  `view/hud.ts`, `view2d/game.ts`, or `view2d/scene2d.ts`. Those files use the DOM or Phaser.
- Fact: `vitest.config.ts` excludes `**/*.browser.test.ts`. `vitest.browser.config.ts` runs them. The
  Magic Defense `views-*.test.ts` files launch Chromium with test timeouts of 120 to 240 s. Six of them
  timed out under load on this machine (the orchestrator gate of 2026-12-08).
- Fact: `/tmp` reached its per-user quota (EDQUOT). Every vitest and tsc command of this Part sets
  `TMPDIR=/home/daniebo/.cache/tmp`.
- Fact: shared tests that read every game. `tests/apk3d/audio-wiring.test.ts` (lines 197 and 254) and
  `audio-wiring.adversarial.test.ts` (line 200) expect 29 hosts (`src/games/*/view2d/game.ts`). The
  hero tests count the text `shownHero(` in each 2D view. `tests/apk3d/i18n.test.ts` scans every
  `t('...')` key and every literal text assignment in `view/` files. `tests/apk3d/imports.test.ts` checks
  every import against the rule table. At HEAD `98c8c78d` these 13 shared files pass: 278 tests
  (`Tests  91 passed (91)` and `Tests  187 passed (187)` in two runs, 2026-12-08). Section 38 lists them.

## 32. Decisions to honor

| Decision | Rule in this strategy | Rows |
| --- | --- | --- |
| Look Option B forest (orchestrator 2026-12-07), with a forest-floor texture from existing assets (brief 2026-12-08) | The floor cover is three existing models of the `outdoor-props` pack: `fern`, `mushroom-cluster`, `tall-grass`. `MODELS_3D` (sorted, 11): `avatar-base`, `bush`, `fern`, `forest-ground`, `goblin-warrior`, `mushroom-cluster`, `oak-tree`, `pine-tree`, `skeleton`, `slime`, `tall-grass`. `PROPS_2D` (7): `bush`, `fern`, `forest-ground`, `mushroom-cluster`, `oak-tree`, `pine-tree`, `tall-grass`. `FILES_2D` has 29 files: 1 + 7 + 6 + 15. `packs`: `dungeon-monsters`, `flight-land`, `folk`, `missile-defense`, `outdoor-props`. | M01, M02, M03, S01, S02 |
| The 390 CSS px tray rule (orchestrator 2026-12-07) | 40 px tiles, 6 px gaps, 14 px side padding, 8 tiles in a row, 15 tiles in 2 rows (8 and 7). A layout of 436 px or more keeps 44 px tiles with 8 px gaps. | V01, V02 |
| The ground height is read from the ground bounding box at load | No constant holds a ground height. A look change changes no number. | S02 |
| English only, Thai deferred (`[b] deferred:thai TD-THAI`) | No `strings.th.ts` exists. Every string comes from `strings.en.ts`. | M04 |
| No audio and one fallback cue | `manifest.challenge` is absent. The item cue shows the text fields of the item only. | M01, D01 |
| Phone check under the PM emulated-phone waiver of 2026-11-27 | The phone evidence is the touch-landscape and keyboard runs of `scripts/apk3d-shot.ts` in Phase 4. No real phone runs. Section 39 adds a bounded smoke in Phase 3. | section 39 |
| An own scene and the student's avatar | No import of `shared/battle`. No hero stand-in. | S01 |

Spec sync. The spec Scene table row B listed 8 models and 26 files (1 + 4 + 6 + 15) before the floor
cover. The floor cover raises the numbers to 11 models and 29 files. The orchestrator synced `spec.md`
and `docs/game-typing-duel.md` to these lists on 2026-12-08 (commit `b5d4eddc`; P10 in section 36). The
lists of this section govern TD-M01 to TD-M03.

## 33. Commands, expected Red state, and the load rule

`RED_TEST_COMMAND`:

```bash
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/games/typing-duel tests/apk3d/pack-bindings.test.ts tests/apk3d/audio-wiring.test.ts tests/apk3d/audio-wiring.adversarial.test.ts'
```

`GREEN_TEST_COMMAND` is the same text. The filter `tests/games/typing-duel` selects the five Phase 2 files
and the four new files. The three shared files are the files that the Red task edits.

| Name | Command | Used at |
| --- | --- | --- |
| `NEIGHBOR3_COMMAND` | The `RED_TEST_COMMAND` text with the 13 files of section 38 in place of the four filters | Green exit |
| `TYPECHECK_COMMAND` | `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'env TMPDIR=/home/daniebo/.cache/tmp node node_modules/typescript/bin/tsc --noEmit --pretty false'` | Phase base, Green exit |
| `PROJECT_TESTS3` | `env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp node node_modules/vitest/vitest.mjs run --maxWorkers=1 --exclude tests/preset-colour.test.ts --exclude 'tests/games/magic-defense/views-*.test.ts'` through heavy-run | Phase 3 closeout gate |
| `SMOKE_COMMAND` | The heavy-run text with `env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp timeout -k 10 300 node --import tsx scripts/apk3d-shot.ts <layout> --game typing-duel [--2d] --first` | Green exit (section 39) |
| `PROJECT_LINT`, `PROJECT_CHECKS` | The two commands of `measure/gates.json` | Phase 3 closeout |

### Expected Red state

Each of these must hold after the Red tasks. The orchestrator saves the output as `$LOG`.

1. The exit code is non-zero.
2. These 19 row ids appear in `FAIL` lines: `TD-M01` to `TD-M05`, `TD-D01` to `TD-D08`, `TD-S01` to
   `TD-S02`, and `TD-V01` to `TD-V04`. Every test title starts with its row id.
3. The log holds `Test Files  7 failed | 5 passed (12)`. The failing files are `manifest`, `driver`,
   `scene`, and `views` under `tests/games/typing-duel/`, plus `pack-bindings`, `audio-wiring`, and
   `audio-wiring.adversarial`. The five Phase 2 files pass.
4. No collection error. The log holds no `Failed to resolve import` line and no `Tests  no tests` line.
5. The failures in the three shared files are only the edited or added cases. Each such title holds
   `typing-duel` or `TD-M05`.
6. Each failing row reports a message of its own: `TD-MODULE-MISSING: <path>` for a missing module, or an
   assertion text for a row that reads an existing module (for example the registry or the host count).

```bash
printf '%s\n' TD-M{01..05} TD-D{01..08} TD-S{01..02} TD-V{01..04} | sort > /tmp/opencode/td-p3-expected.txt
grep -E '^ *FAIL ' "$LOG" | grep -oE 'TD-[MDSV][0-9]{2}' | sort -u > /tmp/opencode/td-p3-failing.txt
comm -23 /tmp/opencode/td-p3-expected.txt /tmp/opencode/td-p3-failing.txt | sed 's/^/MISSING_FAILING_ROW: /'
wc -l < /tmp/opencode/td-p3-failing.txt | sed 's/^/failing_row_ids=/'
grep -E '^ *(Test Files|Tests) ' "$LOG"
grep -c 'Failed to resolve import' "$LOG" | sed 's/^/resolve_errors=/'
grep -E '^ *FAIL .*pack-bindings' "$LOG" | grep -vc 'typing-duel' | sed 's/^/foreign_pack_binding_failures=/'
grep -c 'TD-MODULE-MISSING' "$LOG" | sed 's/^/module_missing_lines=/'
sha256sum tests/games/typing-duel/{helpers,rules,input,replay,bot,adversarial}*.ts | cut -c1-12 | tr '\n' ' '
```

Expected output: no `MISSING_FAILING_ROW` line, `failing_row_ids=19`, `resolve_errors=0`,
`foreign_pack_binding_failures=0`, `module_missing_lines` of 1 or more, and the labeled `Test Files` line
above. The last command prints the first 12 hex digits of six Phase 2 digests. They must read
`c523f5275671 0900989c1dd9 09c4cf215405 cbca082ae700 4bed5655932d c88f5a5e18fe` (the values of
`plan.md` lines 57 to 58 and of the Phase 2 acceptance record). Phase 3 changes none of those six files.

Falsifiers:

- A `MISSING_FAILING_ROW` line means that the row passed in Red or does not exist (A4).
- `resolve_errors` above 0 means a static import of a missing module hides rows. The `pack-bindings`
  file then also fails on its old cases, which is `foreign_pack_binding_failures` above 0.
- A Phase 2 digest that changed means that Red edited a frozen file.
- If the log holds no test names, the orchestrator adds `--reporter=verbose` once and records it.

### Load rule

1. A new test file has no static value import from a Typing Duel module that does not exist yet. It may
   use `import type { ... } from '...'` in the whole-statement form (`verbatimModuleSyntax` keeps
   `import { type X }`; section 16).
2. A new file `tests/games/typing-duel/view-helpers.ts` holds the loaders. A loader checks `existsSync` of
   the module file, calls `expect.fail('TD-MODULE-MISSING: <path>')` when the file is missing, and then
   runs `await import('<literal path>')`. Loaders exist for `manifest`, `briefing`, `strings`, `scene`,
   `driver`, `layout`, and `turn-cover`. An AST scan reads a source file through the same guard.
3. Red does not edit `helpers.ts`. The digest check above holds it fixed.
4. `src/host/registry.ts` and `src/apk3d/contracts/model-pack.ts` exist, so a test may import them
   statically. A missing entry then fails the row by assertion.
5. The new `pack-bindings` case uses a literal model list and a guarded dynamic import of the manifest
   inside the case. It adds no static import to the file, because one missing module would fail every
   old case of that file.
6. A row never imports `index.ts`, `view/game.ts`, `view/hud.ts`, `view2d/game.ts`, or
   `view2d/scene2d.ts` (section 31, Node limits). It reads their text instead.

## 34. Files and row count

The Red tasks create these files and change nothing else outside the list:

- `tests/games/typing-duel/view-helpers.ts`
- `tests/games/typing-duel/manifest.test.ts`
- `tests/games/typing-duel/driver.test.ts`
- `tests/games/typing-duel/scene.test.ts`
- `tests/games/typing-duel/views.test.ts`
- `tests/apk3d/pack-bindings.test.ts` (one case)
- `tests/apk3d/audio-wiring.test.ts` (the host count 29 to 30 in two places, with the title)
- `tests/apk3d/audio-wiring.adversarial.test.ts` (the host count 29 to 30 in one place, with the title)

The row count is `row_ids=19`: TD-M01 to TD-M05 (5), TD-D01 to TD-D08 (8), TD-S01 to TD-S02 (2), and
TD-V01 to TD-V04 (4). The spec rows are 13. TD-D04 and TD-V04 come from the plan line of review-c F6. TD-D05 to
TD-D08 come from the plan line of the carried items. A row may split into sub-rows `a`, `b`, and so on.
The base id stays in each title. The spec Files list names the two `audio-wiring` files since the sync of
2026-12-08. P11 in section 36 records the approval.

## 35. Row map: Red rows, rules, assertions, and falsifiers

Every test title starts with its row id. A row may split into sub-rows. The base id stays in each title.
FIXTURE, seed 7, and keyboard mode apply unless a row says otherwise. The Phase 2 loaders `loadCore` and
`loadBot` of `helpers.ts` may be used as they are. Mutation ids (`M101` and so on) refer to section 44:
the named row must fail under that mutation. Names that the spec leaves open come from section 36.

### `manifest.test.ts`

- **TD-M01 Manifest fields.** Rules: FR-13, D5, D6, D7, the Manifest table, section 32.
  - `manifest` matches the table. Identity: `id` `typing-duel`, `title` `Typing Duel`, `description`
    `Type the saved word to strike the enemy with your avatar.`, `briefingKey` `typingDuel.briefing`.
  - Runtime: `runtimeApiVersion` `CARTRIDGE_3D_RUNTIME_API_VERSION`, `renderers` `three` and `phaser`,
    `inputMode` `practice`, `simulation` `turn`, `orientation` `any`, `capabilities` equal to
    `APK3D_CAPABILITIES`, `device` `{}`.
  - Content: `levels` `Pre-A1`, `A0`, `A0+`, `A1`. `needs` `{ vocabulary: 4 }` (sentence need 0). `budget`
    `{ firstLoadBytes: 4_000_000, totalBytes: 6_000_000 }`. `manifest.challenge` is undefined.
  - `MODELS_3D` sorted equals the 11 models of section 32. `PROPS_2D` equals the 7 props.
    `AVATAR_CLIPS_2D` equals `attack`, `cast`, `cheer`, `hit`, `idle`, `walk`. `ENEMY_CLIPS_2D` equals
    `attack`, `death`, `hit`, `idle`, `walk`.
  - `manifest.requiredModelBindings` equals `MODELS_3D`. `manifest.requiredAssetBindings` equals
    `FILES_2D`. The set `manifest.packs` equals the five packs of section 32.
  - Fails when: M101, M102, M103.
- **TD-M02 Model bindings and budget.** Rules: FR-13, D7.
  - Read the five `pack.json` files as `manifest.test.ts` of Magic Defense does. `unboundModelKeys`
    gives no key, and `editionModelIndex` finds a path for every model.
  - `GAME_LOADS['typing-duel']` equals `{ models: [...MODELS_3D], hero: false }`, and its models hold
    `avatar-base`. `gameBudgetErrors('typing-duel', load, packs)` is empty.
  - Each `FLOOR_COVER` model is in `outdoor-props`. `forest-ground` is in `flight-land`.
  - Fails when: M104, M105.
- **TD-M03 Sprite files.** Rules: FR-12, FR-13, the Clips table.
  - (a) `FILES_2D` has 29 files. They are `background.typing-duel`, `prop.<name>` for each of the 7
    props, `avatar-base.<clip>` for 6 clips, and `<enemy>.<clip>` for `skeleton`, `goblin-warrior`,
    and `slime` with 5 clips each. It holds no `background.magic-defense`.
  - (b) Every id of `FILES_2D` except `background.typing-duel` is a key of `files` in the 2D pack
    `pack.json`.
  - (c) `background.typing-duel` is a key of `files` in that pack. This sub-row stays red until the 2D
    bake of Green task 3 (section 40).
  - Fails when: M106.
- **TD-M04 Catalog and briefing.** Rules: FR-13, D6, D8, the strings section.
  - (a) `strings.en.ts` default-exports `{ typingDuel }`. Its keys are exactly `title`, `pitch`,
    `subtitle`, `briefing`, `hud`. `briefing` has `objective`, `instructions`, `controls`,
    `learningPreview`, `tip`, `start`. `hud` has exactly these 16 keys: `place`, `progress`, `courage`,
    `modeKeyboard`, `modeTouch`, `switchHint`, `wrong`, `combo`, `setback`, `backspace`, `mute`, `muted`,
    `unmuted`, `story`, `rest`, `victory`. `rest` and `victory` each hold `title` and `text`.
  - (b) `{name}` placeholders occur only in `progress` (`{current}`, `{total}`) and `courage`
    (`{courage}`, `{max}`). Every `hud` key resolves.
  - The briefing comes from `createI18n([strings]).scope('typingDuel')`. It has `title` `Typing Duel` and
    `startPhase` `playing`. It has 3 instructions in the order `read`, `type`, `tiles`. Each one has a title
    and a description that are not the key.
  - It has 2 controls: `touch` (`Tap`, `Tap the letter tiles`) and `pointer` (`Keyboard`, `Type the letters`).
  - (c) `src/games/typing-duel/strings.th.ts` does not exist (D8).
  - Fails when: M107, M108, M109.
- **TD-M05 Registry entry and shared counts.** Rules: FR-13, the Files section, section 38.
  - (a) `GAMES` holds a `typing-duel` entry with icon `⌨️`, tint `['#38bdf8', '#1e3a5f']`, `titleKey`
    `typingDuel.title`, `pitchKey` `typingDuel.pitch`, the manifest of `manifest.ts`, and a `load`
    function. `playable(entry)` is true. `GAMES.length` is 30.
  - (b) `GAME_STRINGS` holds a catalog with the key `typingDuel`, and `GAME_STRINGS.length` is 30.
  - (c) The new case in `pack-bindings.test.ts` binds every `SCENE_MODELS` name from the manifest packs.
    The model list inside the case is a literal of the 11 models.
  - (d) The two edited `audio-wiring` files expect 30 hosts. The edited titles start with `TD-M05`.
  - (e) Artifact scans: `index.ts` holds `turnCoverBelow: 380`; `registry.ts` imports
    `../games/typing-duel/manifest.js` and loads `../games/typing-duel/index.js`.
  - Fails when: M110, M111, M112.

### `driver.test.ts`

The driver tests use a recorder `Presentation`. The recorder keeps every call as a name and its
arguments. A method that animates returns a promise that a test can hold. The sim comes from
`createTypingDuel`. Section 36 P4 to P6 fix the names.

- **TD-D01 Driver order and queue.** Rules: FR-3, FR-4, the event-order list.
  - (a) `start()` calls `showItem` then `showTray`. The `showItem` arguments hold `w-brave`, `brave`, and
    the translation of the word. They hold the definition when the word has one.
  - (b) Typing `brave` calls `markLetter` for each of the first 4 letters. The fifth letter calls
    `markLetter`, `wordDone`, `itemSolved`, `enemyDown`, `showItem`, `showTray` in that order. The
    sentence word of `Pip is brave.` calls `markLetter`, `wordDone`, `showTray`. The check ignores the calls
    `sfx` and `settle`.
  - (c) The sfx names are a subset check: a right word plays `correct`, a defeated enemy plays `defeat`.
  - (d) Queue. Hold the promise of `enemyDown`. Dispatch the last letter of the first item, then the 5
    letters of the second item without waiting. Release the hold. No letter is dropped: the first
    two items are solved with `attempts` 1, and the calls follow the command order.
  - Fails when: M113, M114.
- **TD-D02 Setback, rest, and combo.** Rules: FR-3, FR-8, D4.
  - A wrong letter at distance 5 calls `attemptFailed`, then `showTray`. At distance 1 a wrong letter calls
    `attemptFailed`, `setback`, `showTray`. The `setback` call holds the courage 4 and the reset
    distance 6. A rest calls `attemptFailed`, `setback`, `restShow`, `showTray`. The same holds for a
    wrong tile.
  - A combo solve calls `itemSolved`, `combo`, `enemyDown` in that order, once. The items 1, 2, 4, and
    5 of a first-try run call no `combo`. `sfx` holds `combo` once.
  - Fails when: M115, M116.
- **TD-D03 Completion once.** Rules: FR-10, D2.
  - A bot run of FIXTURE through the player calls `victoryShow` once, then `complete` once. The
    arguments are the `resultsOf` values: `correctAnswers` 5, `totalAttempts` 7, `score` 75, `xp` 3,
    outcome `victory`, and evidence that the strict schema parses. `durationMs` is the difference of the
    injected `now` values.
  - After the victory, `finished` is true, and a further `dispatch` calls nothing and changes no state.
    A player destroyed before the victory never calls `complete`.
  - Fails when: M117.
- **TD-D04 Empty round.** Rules: FR-1, the Round rules, review-c F6. Table: T02.
  - Input `ABC`, `DEF`, `GHI`, `JKL` (four words, no typable letter). `start()` calls no `showItem`, no
    `showTray`, and no `markLetter`. It calls `complete` once with `correctAnswers` 0, `totalAttempts` 0,
    `accuracy` 0, `score` 0, outcome `victory`, and evidence with no item that the schema parses.
    `finished` is true. A second `start()` calls `complete` no more.
  - The input with no word and no sentence gives the same result.
  - The test waits with its own clock: a `start()` that does not settle in 2000 ms fails the row with the
    label `D04 hang`.
  - Fails when: M118.
- **TD-D05 Switch hint (G1).** Rules: FR-9, I-9, T07, T22, T31 (view half).
  - A non-Latin key (U+0E01) through `pressKey` dispatches no command, changes no state, and calls the
    hint seam with `true`. The row runs in three states: before `start()`, in a word, and after the
    victory. A touch-mode sim keeps the touch mode.
  - The next accepted key (a letter) calls the hint seam with `false` and dispatches the letter. A key of
    class `ignore` (`Shift`, a `repeat` event) dispatches nothing and does not change the hint.
  - Fails when: M119, M120.
- **TD-D06 `setMode` before the key (G2).** Rules: FR-9, I-14.
  - In a touch-mode sim, `pressKey({ key: 'b' })` sends exactly `setMode` (`keyboard`) and then `letter`
    (`b`) to the sim, in that order. A spy on `sim.dispatch` records the order. `Backspace` sends
    `setMode` (`keyboard`) and then `backspace`, also when the prefix is empty. The prefix and the used
    tiles stay.
  - In a keyboard-mode sim, `pressKey({ key: 'b' })` sends only `letter`. A non-Latin or an ignored key
    in touch mode sends nothing and keeps the touch mode.
  - Fails when: M121, M122.
- **TD-D07 Listener removal (G3).** Rules: FR-6, I-1, I-2, I-4, I-5.
  - `attachKeyboard(target, player)` adds one `keydown` listener to a fake target (an `EventTarget` with
    counters). A `keydown` with `key` `b` calls `pressKey` once. The call holds `key` `b`, no `code`
    property, and `targetEditable` false.
  - The returned function removes the same function reference. After it, a `keydown` calls `pressKey`
    no more. Added minus removed listeners is 0. A second call of it does not throw.
  - An event whose target is `INPUT`, `TEXTAREA`, `SELECT`, or has `isContentEditable` true gives
    `targetEditable` true. A `DIV` target and a null target give false.
  - After `player.destroy()`, a late `pressKey` dispatches nothing.
  - Artifact scan: `view/game.ts` and `view2d/game.ts` each call `attachKeyboard(` once, and neither
    calls `addEventListener('keydown'` itself.
  - Fails when: M123, M124.
- **TD-D08 Vocabulary array guard.** Rules: the Views list, D1.
  - `requirePracticeInput` throws for an array of words, `null`, `undefined`, a string, a number, and an
    object with no `vocabulary` array. It returns the same object for a valid `PracticeInput` and for a
    valid `StoryInput`.
  - Artifact scan: both view files call `requirePracticeInput(` once.
  - Fails when: M125.

### `scene.test.ts`

- **TD-S01 Scene models and architecture.** Rules: FR-12, D5, section 32.
  - (a) `SCENE_MODELS` sorted equals `MODELS_3D` sorted and the literal 11 models. It names no model
    outside the five packs. It holds every `FLOOR_COVER` model.
  - (b) An AST scan of every `.ts` file under `src/games/typing-duel/view/` and `view2d/` finds: no import
    specifier with `shared/battle` or `stage3d`; no identifier or text `shownHero`; no string literal
    `knight`, `wizard`, or `cleric`; `view/driver.ts` imports no `three`, no `phaser`, and no `hud`;
    both `game.ts` files import `createTypingDuel` from the core index and `TypingDuelPlayer` from the driver.
  - Fails when: M129, or `SCENE_MODELS` differs from the manifest list.
- **TD-S02 Enemy places, layout, and ground.** Rules: FR-12, the Scene section, F19.
  - (a) With `groundY` 0.2: `enemyPlace(6)` is left of `enemyPlace(3)`, which is left of `enemyPlace(0)`.
    `enemyPlace(0)` equals `avatarPlace(0.2)`. The x of `enemyPlace(d)` is `2.4 - d * 0.8`. The y is
    `groundY` and the z is 0.8. The avatar place is `[2.4, 0.2, 0.8]`.
  - (b) `SCENE_LAYOUT` holds `enemyStepM` 0.8, the camera position `[0, 1.4, 6.8]`, the target
    `[0, 0.9, 0.4]`, and `fov` 38. `SCALES` holds `enemy` 1.3, `avatar` 1.1, and `ground` 2.2.
    `groundSurfaceY(root)` reads the bounding box: a box mesh with a top at 0.1, scaled by 2.2, gives
    0.22. Moving the object by 0.3 gives 0.52. Three stand-ins with the tops 0.0022, 0.0658, and 0.0858
    (scale 2.2) give 0.00484, 0.14476, and 0.18876. An empty group gives 0, not `NaN` or `-Infinity`.
  - (c) `floorCoverPlaces()` is deterministic (two calls are deep-equal). Each `FLOOR_COVER` model appears 3
    times or more, and the whole list holds between 12 and 60 places. Every place is finite. No place
    stands inside the duel lane: x from `enemyPlace(6).x - 0.6` to `avatarPlace().x + 0.6`, and z from 0.3
    to 1.3.
  - Fails when: M126, M127, M128.

### `views.test.ts`

- **TD-V01 Portrait tray.** Rules: FR-7, I-13, the 390 CSS px tray rule.
  - (a) `tileTrayLayout(390, 844, 8)`: `tilePx` 40, `gapPx` 6, `paddingPx` 14, `perRow` 8, `rows` 1. The tray
    width is 390 (8 times 40, plus 7 times 6, plus 2 times 14). The tray is inside the viewport.
  - (b) With 15 tiles: `rows` 2 and `perRow` 8, so the rows hold 8 and 7 tiles.
  - (c) The tray top is at 55 percent of the height or lower, and the bottom is inside the viewport.
  - (d) Small phones. At widths 320 and 360 (heights 568 and 640): `tilePx` is 40 or more, the tray is inside
    the viewport, and `perRow` is 8 or less. At width 414: `tilePx` 40, `gapPx` 6, `perRow` 8, and a
    tray width of 390, centered.
  - (e) Wide. At width 600 (height 900): `tilePx` 44 and `gapPx` 8.
  - Fails when: M130, M131.
- **TD-V02 Landscape tray.** Rules: FR-7, I-13, the Phone layout section.
  - `tileTrayLayout(844, 390, n)` for n of 8 and 15: `tilePx` 44 and `gapPx` 8. The three rectangles
    `panel`, `scene`, and `tray` are inside the viewport and do not overlap each other. The tray is below the
    scene. The scene height is 40 percent of the viewport height or more.
  - Fails when: M132.
- **TD-V03 Turn cover line.** Rules: FR-13, D7, the Manifest section.
  - `TURN_COVER_BELOW_CSS_PX` is 380. `nextTurnCover` shows the cover for 844 x 379 and 568 x 320. It hides
    the cover for 844 x 380, 390 x 844, 320 x 379 (portrait), and 380 x 380.
  - Scan: the number 380 appears as a literal only in `layout.ts` and `index.ts`. `view2d/turn-cover.ts`
    imports the constant.
  - Fails when: M133, M112.
- **TD-V04 2D parity for the empty round.** Rules: review-c F6, FR-12.
  - Artifact scan of `view/game.ts` and `view2d/game.ts`: each creates `TypingDuelPlayer`, passes one
    `complete` option, and holds no own completion path. Neither file calls `resultsOf`, and neither
    reads `phase === 'victory'`. TD-D04 proves the shared path.
  - Fails when: M134.

## 36. Pinned defaults for points that the spec leaves open

Red pins each default. The orchestrator can reverse a default. A reversal changes this table and the
named rows in one commit. The sync of 2026-12-08 (commit `b5d4eddc`) wrote P1 to P4, P6, and the signature
and limits of P8 into the Views list of `spec.md`, and the guard of P3 with them. The other pins stay
strategy pins.

| Id | Open point | Pinned default | Rows |
| --- | --- | --- | --- |
| P1 | The key handler | `TypingDuelPlayer.pressKey(event: KeyEventLike): Promise<void>` classifies the key, sends `setMode` first when `modeAfterKey` changes the mode, then sends the command. A non-Latin class sends nothing and calls the hint seam | D05, D06 |
| P2 | The hint seam | `PlayerOptions.hint?: (visible: boolean) => void`. The view passes `hud.showHint` and `hud.hideHint` | D05 |
| P3 | The listener wiring | `attachKeyboard(target, player)` is exported from `view/driver.ts`. It returns the detach function. It sets `targetEditable` from the event target. Both views call it `requirePracticeInput(input: unknown): PracticeInput` is also exported from `view/driver.ts`. It throws for a vocabulary array. Both views call it | D07, D08 |
| P4 | The player API | `start()`, `dispatch(command)`, `pressKey(event)`, `destroy()`, `isBusy`, `finished`. `PlayerOptions` holds `sim`, `story`, `seed`, `presentation`, `complete`, `now?`, `hint?` | D01 to D07 |
| P5 | The presentation map | Each method takes the event object of its event. `setback` takes the `setback` event and the `enemyReset` event. The map: `itemShown` to `showItem`; `tileTrayShown` to `showTray`; `letterEntered` to `markLetter` and sfx `pick`; `letterRemoved` to `markRemoved`; `wordCompleted` to `wordDone` and sfx `correct`; `attemptFailed` to `attemptFailed` and sfx `wrong`; `setback` to `setback` and sfx `hit`; `rest` to `restShow`; `itemSolved` to `itemSolved`; `comboFired` to `combo` and sfx `combo`; `enemyDefeated` to `enemyDown` and sfx `defeat`; `modeChanged` to `setMode`; `victory` to `victoryShow` and sfx `victory`; `rejected` to no call | D01, D02 |
| P6 | Input during an animation | The player never drops a command. It runs each command at once on the sim and plays the events in command order. A student who types fast keeps every letter. Magic Defense drops a tap while busy. A typing game must not | D01 |
| P7 | The empty round | `start()` completes once with the `resultsOf` values and shows nothing. This is the default of the Phase 3 plan line | D04, V04 |
| P8 | The tray layout | `tileTrayLayout(widthCssPx, heightCssPx, tileCount)` returns `tray`, `panel`, `scene`, `tilePx`, `gapPx`, `paddingPx`, `perRow`, and `rows`. The spec shows two inputs and three outputs. Below 436 px width: 40 px tiles, 6 px gaps, `perRow` of `min(8, floor((width - 28 + 6) / 46))`. At 436 px or more: 44 px and 8 px. The tray is at 55 percent of the height or lower in portrait. The scene keeps 40 percent of the height in landscape | V01, V02 |
| P9 | The scene names | `groundSurfaceY(root)`, `avatarPlace(groundY)`, `enemyPlace(distance, groundY)`, `SCALES.enemy`, `SCALES.avatar`, `SCALES.ground`, `SCENE_LAYOUT.enemyStepM`, `FLOOR_COVER`, `floorCoverPlaces()`. `buildScene(stage)` returns `{ groundY }`. `enemyPlace` clamps the distance to 0 to 6 | S02 |
| P10 | The look lists | Section 32 lists the 11 models, 7 props, and 29 files. The spec Scene table row B and the design document hold the same lists since the sync of 2026-12-08 (commit `b5d4eddc`). The orchestrator accepted the floor cover on 2026-12-08 | M01 to M03, S01 |
| P11 | Two shared test files | The Red task edits the host count in `tests/apk3d/audio-wiring.test.ts` and `tests/apk3d/audio-wiring.adversarial.test.ts`. The spec Files list names them since the sync of 2026-12-08. The edit is 3 numbers and 2 titles. The orchestrator approved it on 2026-12-08 | M05 |
| P12 | The `story` and `mute` strings | The catalog holds the keys `mute`, `muted`, `unmuted`, and `story` (spec). No row asserts a button for them. Green may build the buttons as Magic Defense does or leave them out | M04 |
| P13 | `sfx` names | The sfx names of P5 are a subset check. A Green choice of other names in the map passes only if the names of `Sfx` stay | D01, D02 |
| P14 | Node-importable view modules | `view/driver.ts`, `view/layout.ts`, `view/scene.ts`, and `view2d/turn-cover.ts` import in Node. They touch no `window` or `document` at import time. The 2D host calls `wireChibiSounds(` once and lists every sfx event it plays | D, S, V rows |

## 37. Carried items from Phase 2

| Item | Source | Row | State until Green |
| --- | --- | --- | --- |
| The switch hint for a non-Latin key in the views (T07, T22, T31 view half) | Section 30 G1 | TD-D05 | Red until Green task 2 |
| `setMode` before the letter or Backspace key (I-14) | Section 30 G2 | TD-D06 | Red until Green task 2 |
| The keydown listener removal on destroy (I-1) | Section 30 G3 | TD-D07 | Red until Green task 2 |
| The empty round has a defined completion path in both views | Review-c F6, section 30 G4 | TD-D04, TD-V04 | D04 red until Green task 2, V04 red until Green task 3 |
| The vocabulary array guard of the Views list | Spec Views | TD-D08 | Red until Green task 2 |
| The accepted intermediate-test deviation of Phase 2 | Phase 2 acceptance handoff | none | Preserved. Phase 3 changes no Phase 2 record |

## 38. Shared tests and changed-contract risks

`NEIGHBOR3_COMMAND` runs these 13 shared files in one call. At `98c8c78d` they hold 278 passing tests
(two runs of 91 and 187 tests). After the Red tasks the gate rule is: `Test Files` has no `failed`, and
`Tests N passed (N)` has N of 278 or more (the new `pack-bindings` cases add to 278).

`tests/apk3d/contracts.test.ts`, `budget.test.ts`, `pack-bindings.test.ts`, `i18n.test.ts`,
`imports.test.ts`, `audio-wiring.test.ts`, `audio-wiring.adversarial.test.ts`, `hero-2d-roster.test.ts`,
`hero-2d-wiring.test.ts`, `sprite-2d-budget.test.ts`, `tests/old-browser/deep-copy.test.ts`,
`tests/old-browser/index-math.test.ts`, and `tests/host/challenge-games.test.ts`.

| Changed-contract risk | What the shared test needs | Defense |
| --- | --- | --- |
| The host count. `audio-wiring` counts every `view2d/game.ts` and expects 29 | The Red task edits the count to 30. The 2D host calls `wireChibiSounds(` once and lists each sfx event it plays. Each event name is in `docs/sound-event-map.tsv` | TD-M05(d). Red until Green task 3 |
| The hero tests count the text `shownHero(` in each 2D view | Neither view file holds that text, not even in a comment | The scan of section 41. `hero-2d-*` stay at 20 |
| `i18n.test.ts` scans every `t('...')` key and every literal text assigned to `textContent` or `innerHTML` in `view/` files | HUD text comes from the catalog. A tile letter comes from a variable, not a literal | NEIGHBOR3 at Green exit |
| `imports.test.ts` checks every import against the rule table | The core and the bot stay unchanged. `view/driver.ts` imports the core index, the kit, and its own files only | NEIGHBOR3. Scan of section 41 |
| The registry. `GAMES` goes from 29 to 30, `GAME_STRINGS` from 29 to 30, and `GAME_LOADS` gains one entry | `budget.test.ts` iterates `GAME_LOADS`. `pack-bindings` gets one case. `challenge-games.test.ts` needs no `challenge` in the manifest | TD-M02, TD-M05, NEIGHBOR3 |
| The 2D pack. The generator adds `background.typing-duel` and a PNG, and the pack tool raises the pack version (`primary-chibi-2d` 1.5.1 to 1.6.0, pinned in `src/apk3d/contracts/pack-versions.ts`; approved in section 41) | No other `files` key is added, removed, or changed | The `pack.json` check of section 40 (G3) |
| The core API that the driver consumes: 5 commands, 15 events, `resultsOf` | A Phase 3 commit never edits `core/` or `qc/` | The path scan of section 41 |
| Generated facts. `routes.md` changes from "not registered" to the registered line when the registry entry lands | The line is true only after the registry entry and `index.ts` exist | `./measure/generate.sh` at closeout (A10, A6) |
| The tests of Magic Defense that this gate excludes. A new selector card could break one | The excluded browser files cannot show it | The Phase 4 QC run uses the real selector page. Section 47 records the limit |

## 39. Live evidence and browser rules

Phase 3 adds no browser row to the vitest gate. Phaser does not load in Node. The HUD and the views need
a DOM and WebGL. The Magic Defense browser files cost 120 to 240 s each and timed out under load.
The default is reversible: the orchestrator may add `*.browser.test.ts` rows later (rule 8 below).

Live evidence has three bounded layers.

1. The smoke at the exit of Green task 4: four runs of `SMOKE_COMMAND`, one after the other. The layouts
   are `portrait` (390 x 844, touch) and `touch-landscape` (844 x 390, touch). Each runs in 3D and with `--2d`.
   The `--first` flag stops after the first game screen, so the page is minimal.

```bash
for layout in portrait touch-landscape; do for flag in "" "--2d"; do
  HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c \
    "env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp timeout -k 10 420 node --import tsx scripts/apk3d-shot.ts $layout --game typing-duel $flag --first" 2>&1 | tee "/tmp/opencode/smoke-$layout$flag.log"
done; done
grep -hE '^(errors|diagnostics) ' /tmp/opencode/smoke-*.log | sort | uniq -c
grep -lE '^shot .*-first\.png' /tmp/opencode/smoke-*.log | wc -l | sed 's/^/first_shots=/'
```

   Expected output: every `errors` line is `errors none`, every `diagnostics` line is `diagnostics none`, and
   `first_shots=4`. The screenshot of each run is `out/apk3d-shots/typing-duel/<layout>[-2d]/NN-first.png`. A
   reviewer reads it: the forest floor shows ferns, mushrooms, and tall grass, and the actors stand on the
   ground. Falsifier: an `errors` line with text, a `diagnostics` line with a list, a missing `first` shot, or
   a run that ends with exit 124 (`timeout`). An exit 124 means not run. The role retries once when the load
   drops and records both exits. Two exits of 124 are a finding, and the plan does not claim a pass.
2. The browser UX review (section 43) at 844 x 390 and 390 x 844, with the checklist of that section.
3. Phase 4 QC: the four full-bot runs of `scripts/apk3d-shot.ts` that the plan lists.

Rules for every browser run (smoke, QC, review, and any later vitest browser row):

| Rule | Bound |
| --- | --- |
| 1 | The run goes through heavy-run. Exit 75 means the lock is busy: record `lock wait`, wait, and retry the same command |
| 2 | One browser process at a time. The four smoke runs are sequential. No second page |
| 3 | The command sets `env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp` |
| 4 | An outer `timeout -k 10 420` stops the run. Exit 124 is "not run", never a pass |
| 5 | The page is minimal: `--first`, `?qc=1`, the default story, no audio, no avatar variant |
| 6 | Waits poll. An added wait is 15 s or less. A fixed sleep is 3 s or less |
| 7 | The run closes its browser and server. After it, `pgrep -fc 'apk3d-shot'` prints 0 |
| 8 | A vitest browser row is a file `*.browser.test.ts`, run by `vitest.browser.config.ts` with `testTimeout` 120000, in one file, with one server and one page, under `timeout -k 10 300`. The default config excludes it, so it is outside `RED_TEST_COMMAND` and `PROJECT_TESTS3` |

## 40. Green tasks and exit

The Green tasks follow `plan.md`. Green writes production code in the paths of the plan only.

| Task | Gate |
| --- | --- |
| Green 1: `manifest.ts`, `briefing.ts`, `strings.en.ts`, `index.ts`, the registry entry, `GAME_LOADS` | `RED_TEST_COMMAND` with the filters `tests/games/typing-duel/manifest.test.ts tests/apk3d/pack-bindings.test.ts`. The only failing row is `TD-M03` (sub-row c). `pack-bindings` passes in full. Owned type errors: only TS2307 in `index.ts` for `./view/game.js` and `./view2d/game.js` |
| Green 2: the 3D view (`view/scene.ts`, `driver.ts`, `hud.ts`, `layout.ts`, `game.ts`, the CSS) | The filters `driver.test.ts scene.test.ts views.test.ts` fail on `TD-V04` only. TD-D01 to TD-D08, TD-S01, TD-S02, and TD-V01 to TD-V03 pass. Owned type errors: only TS2307 in `index.ts` for `./view2d/game.js`. The two `audio-wiring` files stay red |
| Green 3: the 2D bake and the 2D view | `GREEN_TEST_COMMAND` exits 0 (all 19 rows, the Phase 2 files, and the three shared files). `NEIGHBOR3_COMMAND` exits 0. The `pack.json` check below passes. The type rule below holds with 0 owned errors |
| Green 4: `playTypingDuel` in `scripts/apk3d-shot.ts` | `GREEN_TEST_COMMAND` exits 0. The type rule holds. The smoke of section 39 passes. `grep -c "'typing-duel': playTypingDuel" scripts/apk3d-shot.ts` prints 2 (the `BOTS` and the `BOTS_2D` entry). `scripts/apk3d-shot.ts` is outside the `tsconfig.json` include, so the smoke is its check |

Rules for all four tasks:

- Green changes no test file. The orchestrator records `red_freeze_sha` before Green task 1. The check is
  `git diff --name-only <red_freeze_sha>..HEAD -- tests/games/typing-duel tests/apk3d/pack-bindings.test.ts tests/apk3d/audio-wiring.test.ts tests/apk3d/audio-wiring.adversarial.test.ts`.
  It printed nothing at the Green freeze. After the separate adversarial commit `b88664c5`, it prints only
  `tests/games/typing-duel/adversarial-p3.test.ts`. That file adds the 28 adversarial rows; it does not
  change the historical Green freeze or its test digests. A row that Green cannot satisfy is a Red defect:
  Green stops and reports the row id.
- The 2D bake runs through heavy-run (a Forge build slot rule applies: exit 75 means a busy lock). Only
  the generator writes `backgrounds/typing-duel.png`, `pack.json`, and `projection.gen.ts`.
- The `Tests` line at the Green 3 exit has no `failed`, `skipped`, or `todo` word.

```bash
python3 -I - <<'PY'
import json, subprocess
P = 'demo/public/assets/apk/primary-chibi-2d/v1/pack.json'
old = json.loads(subprocess.check_output(['git', 'show', '<phase_base_sha>:' + P]))['files']
new = json.load(open(P))['files']
print('added=%s' % sorted(set(new) - set(old)))
print('removed=%s' % sorted(set(old) - set(new)))
print('changed=%s' % sorted(k for k in old if k in new and old[k] != new[k]))
PY
```

Expected output: `added=['background.typing-duel']`, `removed=[]`, `changed=[]`. The role tested the
command on 2026-12-08 against `HEAD`: it printed `added=[]`, `removed=[]`, `changed=[]`.

### Typecheck rule

`tsc --noEmit` is not a project gate while TD-35 is open. The rule of section 22 applies with a wider owned
set. The orchestrator runs `TYPECHECK_COMMAND` at the phase base (`$TSC_BASE`) and after Green task 3
and task 4 (`$TSC_LOG`).

```bash
norm() { grep -E 'error TS[0-9]+' "$1" | sed -E 's/^([^(]+)\([0-9]+,[0-9]+\): error (TS[0-9]+):.*/\1 \2/' | sort; }
grep -E '^(src/games/typing-duel|tests/games/typing-duel|src/host/registry|src/apk3d/contracts/model-pack|tests/apk3d/(pack-bindings|audio-wiring))[^ ]*\([0-9]+,[0-9]+\): error TS' "$TSC_LOG" | wc -l | sed 's/^/owned_ts_errors=/'
comm -13 <(norm "$TSC_BASE") <(norm "$TSC_LOG") | sed 's/^/NEW_ERROR: /'
```

Expected output: `owned_ts_errors=0` and no `NEW_ERROR` line. The role tested the owned pattern on a fake log on
2026-12-08. The Red tests must compile under `strict`, `noUncheckedIndexedAccess`, and
`exactOptionalPropertyTypes` once the modules exist.

### Aggregate gate

At the Phase 3 closeout the orchestrator runs `PROJECT_TESTS3` through heavy-run and saves `$LOG`. The rule
is `owned_failures=0`. A failing file is owned in three cases. It is under `tests/games/typing-duel/`. It is
one of the 13 files of section 38. Its message names `typing-duel`. Every other failure is foreign and
needs a named owner in the gate record before the gate counts as passed.

| Excluded file | Owner to name |
| --- | --- |
| `tests/preset-colour.test.ts` | The track `workbooks_science_p3_l1_pictures_20261205` (orchestrator decision, 2026-12-08: commit `9af37d95` added the science-p3 assets). Commit `6a04c63e` of the test holds no track id |
| `tests/games/magic-defense/views-*.test.ts` | The archived track `game_magic_defense_rebuild_20261029`. The failures are browser timeouts under load. The orchestrator records a debt line or a `deferred:` owner |

## 41. Architecture guardrails

Scans for the Green exit. Each scan reports candidates, and a reviewer confirms each hit (A7).

```bash
grep -nE "\bwindow\b|\bdocument\b|from '(three|phaser)'" src/games/typing-duel/view/driver.ts src/games/typing-duel/view/layout.ts
grep -nE "from 'phaser'" src/games/typing-duel/view2d/turn-cover.ts
grep -rnE "shownHero|shared/battle|stage3d" src/games/typing-duel
grep -nE "Math\.random|Date\.now" src/games/typing-duel/view/driver.ts src/games/typing-duel/view/scene.ts src/games/typing-duel/view/layout.ts
test ! -e src/games/typing-duel/strings.th.ts || echo "FOUND: strings.th.ts"
git diff --name-only <phase_base_sha>..HEAD -- src/games/typing-duel/core src/games/typing-duel/qc | sed 's/^/CORE_CHANGED: /'
git log --grep='game_typing_duel_20261009' --name-only --pretty=format: <phase_base_sha>..HEAD | sort -u \
  | grep -vE '^$|^(src/games/typing-duel/(manifest|index|briefing|strings\.en)\.ts|src/games/typing-duel/(view|view2d)/[^/]+|tests/games/typing-duel/[^/]+\.ts|src/host/registry\.ts|src/apk3d/contracts/model-pack\.ts|tests/apk3d/(pack-bindings|audio-wiring|audio-wiring\.adversarial)\.test\.ts|scripts/apk3d-shot\.ts|scripts/apk2d-bake\.ts|demo/bake\.ts|src/apk3d/contracts/pack-versions\.ts|src/apk3d/factory/(index|types)\.ts|src/host/(briefing\.ts|host\.css|main\.ts)|measure/tech-debt\.md|demo/public/assets/apk/primary-chibi-2d/v1/(pack\.json|backgrounds/typing-duel\.png)|docs/game-typing-duel\.md|measure/(tracks|runs)/game_typing_duel_20261009/|measure/generated/)' \
  | wc -l | sed 's/^/outside_paths=/'
for f in demo/bake.ts scripts/apk2d-bake.ts src/apk3d/contracts/pack-versions.ts \
  src/apk3d/factory/index.ts src/apk3d/factory/types.ts src/host/briefing.ts src/host/host.css src/host/main.ts \
  measure/tech-debt.md; do
  git log --grep='game_typing_duel_20261009' --format=%h <phase_base_sha>..HEAD -- "$f" | sed "s|^|approved_commit $f: |"
done
```

Expected output: no line from the first six commands, `outside_paths=0`, and exactly nine `approved_commit`
lines: the first three paths end in `596ea98f`, the five factory and host paths end in `184b2440`, and
`measure/tech-debt.md` ends in `d0b64fac`. The scans guard these facts:

- The driver and the layout are pure (no DOM, no renderer), and the turn cover imports in Node.
- The scene is the own scene, and the avatar is the student (no hero stand-in, no shared stage).
- The view modules are deterministic.
- No Thai catalog exists (D8). The core and the bot stay as accepted. The path set of Phase 3 holds.

The role tested the path pattern on a sample list on 2026-12-08. It flagged a core file, a kit stage file,
and an unrelated shared test. The P10 sync of the doc landed before the phase base (commit `b5d4eddc`). A doc commit in the range needs the approval of the orchestrator, and the plan names the reason.

Approved Phase 3 changes. The orchestrator accepted three paths outside the plan lists on 2026-12-08 and
six more on 2026-12-09. The path pattern of the sixth command holds them for those reasons only. The last
loop keeps each allowance narrow: it counts only the commits of this track, and a second track commit on one
of the paths is a finding, not an approved change.

| Path | Reason | Commit |
| --- | --- | --- |
| `demo/bake.ts` | One `typing-duel` entry (the forest scene and its models) so that the bake runs for the registered set | `596ea98f` |
| `scripts/apk2d-bake.ts` | One `typing-duel` entry in the bake game list and in the elevation table for the same bake | `596ea98f` |
| `src/apk3d/contracts/pack-versions.ts` | The pack tool raised `primary-chibi-2d` from 1.5.1 to 1.6.0 for the added `background.typing-duel` file | `596ea98f` |
| `src/apk3d/factory/index.ts` | Exports the new `BriefingModeSwitch` type for the briefing mode switch (FR-9; Reviews A F2 and C F2; decision of 2026-12-09) | `184b2440` |
| `src/apk3d/factory/types.ts` | Adds the optional `modeSwitch` field of a cartridge and the optional `mode` of the session options. A cartridge without `modeSwitch` behaves as before | `184b2440` |
| `src/host/briefing.ts` | Draws the two mode switches of a cartridge that has `modeSwitch`, apart from the control hints | `184b2440` |
| `src/host/host.css` | The style of the briefing mode switches | `184b2440` |
| `src/host/main.ts` | Passes the chosen mode as `options.mode` before the game starts | `184b2440` |
| `measure/tech-debt.md` | TD-71 and TD-51 extended with the review findings C-F7 and B-F5, accepted as debt | `d0b64fac` |

The role found the commit of each path with `git log -- <path>` on 2026-12-08 and 2026-12-09. The scan at
HEAD `ff7116d8` with the phase base `96c56247` listed exactly the first three paths before the first
approval. The scan at HEAD `f8bbc9a9` listed the six later paths (`outside_paths=6`) before the second one.

## 42. Aggregate suite and intentionally red state

- The full suite runs once at the Phase 3 closeout as `PROJECT_TESTS3` (section 40) and once in Phase 4.
- Intended red states, and no others:
  1. After the Red tasks: the 19 row ids and the three shared files (section 33).
  2. After Green 1: every `driver`, `scene`, and `views` row (the view modules are missing), `TD-M03` sub-row c,
     and the two `audio-wiring` files.
  3. After Green 2: `TD-V04`, `TD-M03` sub-row c, and the two `audio-wiring` files.
  4. After Green 3: none.
- A row that is red outside these lists is a Green defect.
- No pre-existing red test is known in the targeted files. The TD-35 type errors are not a Phase 3 gate. The
  foreign failures of `PROJECT_TESTS3` are the excluded files and need owners (section 40).

## 43. Risk and review applicability for Phase 3

Phase 3 risk is `high`. It adds two views, a registry entry, a shared host test change, and a baked asset.
Phase 4 stays `medium`.

| Review | Applies | Scope |
| --- | --- | --- |
| Review A | Yes | The rows against the spec: the Manifest table, the tray rule, the Views list, P1 to P14, and the Phase 2 carry |
| Review B | Yes | The input boundary in the views: the window listener scope and its removal, the editable-target guard, text from saved items shown as text (never as HTML), the size of the HUD for a long term. No network, storage, or secret exists |
| Review C | Yes | The public API of the driver, the layout, and the scene against the spec exports, and the shared test contracts of section 38 |
| Adversarial testing | Yes | The mutation table and the hostile inputs of section 44 |
| UX browser review | Yes | Live, at 844 x 390 and at 390 x 844 (touch), and at 1280 x 720 (keyboard). The checklist below |

The reviewers run browsers by the rules of section 39 only.

UX browser review checklist:

1. 390 x 844, touch: the briefing shows one switch for each mode. The HUD shows the same two mode buttons.
   The item cue shows the term and the translation (and the definition when the word has one). The
   tiles measure 40 x 40 CSS px with 6 px gaps and 14 px side padding. A 15-letter word gives 2 rows of 8
   and 7. The tray sits in the lower area. The touch HUD has no Backspace button. A wrong tile shows the
   correct word and clears the prefix. A setback shows the courage drop.
2. 844 x 390, touch: tiles measure 44 x 44 CSS px with 8 px gaps. The top panel, the scene, and the tray do not
   overlap. The scene keeps at least 40 percent of the height.
3. 1280 x 720, keyboard: letters typed on the keyboard enter through the window `keydown`. Backspace removes a
   letter. A Thai key shows the switch hint and changes nothing else. The first letter key in touch mode
   switches to keyboard mode. After the game is left, a key press does nothing and logs no error.
4. Both renderers (3D and 2D) show the same scene: the forest floor shows ferns, mushrooms, and tall grass.
   The avatar and the three enemy kinds stand on the ground, not above it and not under it.
5. The tile size of 40 px is below the 44 px guideline. It is an accepted orchestrator decision of
   2026-12-07. The review reports a tile under 40 px, and does not report 40 px.

## 44. Adversarial candidates

### Mutation table (candidate Green defects)

| Id | Mutation | Row that fails |
| --- | --- | --- |
| M101 | The manifest keeps the Option A list or the 8-model Option B list | M01, M03 |
| M102 | `manifest.challenge` is present | M01 |
| M103 | `needs` sets a sentence need, or the vocabulary need is not 4 | M01 |
| M104 | A model is outside the five packs, or `avatar-base` is missing | M02 |
| M105 | `GAME_LOADS['typing-duel']` sets `hero: true` | M02 |
| M106 | `FILES_2D` holds `background.magic-defense`, or lacks `background.typing-duel` | M03 |
| M107 | A Thai catalog `strings.th.ts` exists | M04 |
| M108 | A `hud` key is missing, or a placeholder sits in the wrong string | M04 |
| M109 | The briefing order is not `read`, `type`, `tiles`, or a control string differs | M04 |
| M110 | The registry entry is missing, has the wrong icon, tint, or keys, or is not playable | M05 |
| M111 | The registry entry exists but `GAME_STRINGS` lacks the catalog | M05 |
| M112 | `turnCoverBelow` is not 380 | M05, V03 |
| M113 | The presentation order differs from the event order | D01 |
| M114 | A key pressed during an animation is dropped | D01 |
| M115 | `setback` is missing, or the reset is a second call | D02 |
| M116 | The combo is presented at the wrong item, or twice | D02 |
| M117 | `complete` is called twice, or before `victoryShow` | D03 |
| M118 | The empty round shows an empty HUD, or never completes | D04 |
| M119 | A non-Latin key dispatches a command or switches the mode | D05 |
| M120 | The hint stays visible after an accepted key | D05 |
| M121 | `setMode` goes after the letter, or is missing in touch mode | D06 |
| M122 | `pressKey` sends `setMode` in keyboard mode | D06 |
| M123 | The listener stays after the detach, or the detach uses another function | D07 |
| M124 | `targetEditable` is not read from the event target | D07 |
| M125 | `requirePracticeInput` accepts an array | D08 |
| M126 | `enemyPlace` runs in the wrong direction, or `enemyPlace(0)` is not the avatar place | S02 |
| M127 | The ground height is a constant, not read from the bounding box | S02 |
| M128 | A floor cover place stands inside the duel lane | S02 |
| M129 | A view imports `shared/battle`, or names a hero stand-in | S01 |
| M130 | At 390 px the tile is not 40 px, or the gap or padding is wrong | V01 |
| M131 | At 320 or 360 px the tray leaves the viewport | V01 |
| M132 | The landscape tray overlaps the panel | V02 |
| M133 | The cover shows at height 380, or not at 379 | V03 |
| M134 | The 2D view has its own completion path | V04 |

### Hostile inputs (not Red rows)

The adversarial role runs these. Every case must keep three invariants: no throw (except where noted), no
`NaN` in a rectangle or a place, and the run still completes with right letters.

- `tileTrayLayout` with `NaN`, 0, a negative size, `Infinity`, and a tile count of 0, -1, and 1,000,000.
- `enemyPlace(NaN)`, `enemyPlace(7)`, `enemyPlace(-1)`. `groundSurfaceY` of an object with non-finite bounds.
- `pressKey` with a non-string `key`, a key of 1 MB, and an event whose `target` getter throws.
- `attachKeyboard` with a target that has no `removeEventListener`.
- A `complete` option that throws: the player still finishes once and does not loop.
- A flood of 10,000 `dispatch` calls: the queue drains in command order within 5 s (a test-owned clock).
- Live (browser, by section 39): a saved term with markup (`<img src=x onerror=...>`) renders as text. A term of 500
  letters keeps the page responsive. A destroy during an animation never calls `complete`.

## 45. Anti-pattern coverage for Phase 3

| Id | Defense | Falsifier |
| --- | --- | --- |
| A2 | Not applicable. The track publishes no case study | A publish step appears |
| A3 | Records use labeled values: `failing_row_ids=`, `resolve_errors=`, `foreign_pack_binding_failures=`, `owned_ts_errors=`, `outside_paths=`, `owned_failures=`, `first_shots=`, `Test Files`, `Tests`. Layout rows assert exact integers | A record or a check passes on a bare digit |
| A4 | The Red run must show 19 failing ids and no collection error. A scan row first asserts that its file exists and that it found items (n above 0). A layout row asserts rectangles with a width above 0. A recorder row asserts a non-empty call list. TD-D04 has its own clock. TD-D05 and TD-D06 spy on `sim.dispatch`, so a no-op passes nothing | A row passes in Red, a scan of zero files passes, or a no-op player passes TD-D |
| A5 | The plan quotes each command, exit code, and labeled count. The smoke exit 124 is "not run". No "all tests pass" line stands without the quoted `Tests N passed (N)` | A claim disagrees with the quoted output |
| A6 | `routes.md` says registered only after the registry entry. No line says "phone-verified": the PM waiver covers the phone check. No line says "playable" before the smoke passes | A line claims a phone check or a playable game without the evidence |
| A7 | The scans use identifiers and exact module names. They drop no line by a bare English word | A real `shownHero` or `window` hides behind a filter |
| A9 | No Phase 3 test reads a `measure/tracks/` or `measure/archive/` path | A test path exists only under `measure/archive/` |
| A10 | `./measure/generate.sh` runs before `PROJECT_CHECKS` and `PROJECT_LINT` at closeout. A concurrent session can move `asset-inventory.json` and `status.md`. Only the changes of this track go in its commit | `node measure/tools/generate.mjs --check` exits non-zero for this track's facts |
| A11 | The design document lists the floor cover models. After Green, the doc scan below prints nothing. The spec Scene table and file count match section 32 | A `DOC_MISSING` line, or the spec says 26 files while the code says 29 |

Doc scan for A11 (run at closeout; each floor cover model must appear in the design document):

```bash
for m in fern mushroom-cluster tall-grass; do
  grep -q "$m" docs/game-typing-duel.md || echo "DOC_MISSING: $m"
done
```

Local class L1 (a Red run that fails by a collection crash proves no row) stays open as in Part B. Local class L2:
a shared test with a hard-coded count (here the host count of 29) shows a registry change only in a wider
suite. `NEIGHBOR3_COMMAND` defends against it. The orchestrator can promote both classes to the catalog.

## 46. Phase base capture and evidence per task

The orchestrator captures the immutable `phase_base_sha` at one point: right after the last commit that
changes `test-strategy.md` lands (the sync of 2026-12-08), and before the Red role starts. The value is
`git log -1 --format=%H -- measure/tracks/game_typing_duel_20261009/test-strategy.md`. It must equal the SHA
in the `commits` list of `measure/runs/game_typing_duel_20261009/strategy-p3-r2-9c5c357f.log`. The earlier log
`strategy-p3-98c8c78d.log` names the superseded value `88212889`. A later docs-only commit of a log does
not move the base, because the value comes from the path of this file. The captured value is immutable. A
later commit that changes this file, such as the approval of paths in section 41 (commit `cb986340`), does
not change it. The Phase 3 base is `96c56247`. This file
names no Phase 3 base SHA, because a SHA written here would predate its own commit. Right after the capture, the
orchestrator runs `TYPECHECK_COMMAND` once and saves `$TSC_BASE`, and checks the six Phase 2 digests of
section 33. The orchestrator records `red_freeze_sha` before Green task 1.

| Task | Evidence in `plan.md` |
| --- | --- |
| Red (the three tasks) | The `RED_TEST_COMMAND` text, its exit code, the labeled lines `Test Files`, `Tests`, `failing_row_ids=19`, `resolve_errors=0`, `foreign_pack_binding_failures=0`, and `module_missing_lines=`, the Phase 2 digest line, the file paths, and the commit SHA |
| Green 1 | The gate output of section 40 (`TD-M03` the only failing row), the owned type errors by file and code, the file paths, and the commit SHA |
| Green 2 | The gate output of section 40 (`TD-V04` the only failing row), the owned type errors, the scans of section 41, and the commit SHA |
| Green 3 | `GREEN_TEST_COMMAND` and `NEIGHBOR3_COMMAND` exit codes with `Tests N passed (N)`, the `pack.json` check, `owned_ts_errors=0`, no `NEW_ERROR` line, the test-freeze check, `outside_paths=0`, and the commit SHA |
| Green 4 | The four smoke runs with their exit codes, `first_shots=4`, the `errors` and `diagnostics` lines, the `BOTS` and `BOTS_2D` count of 2, the type rule output, and the commit SHA |

A task line without one of these results stays not done.

## 47. Exit condition for Phase 3

Phase 3 ends when all of these hold:

- The seven task lines are `[x]` with the evidence of section 46.
- The Red log shows 19 failing ids and no collection error. The Green 3 log shows `Tests N passed (N)`.
- `NEIGHBOR3_COMMAND` exits 0 and the typecheck rule passes.
- The four smoke runs pass, and a reviewer read the four `first` screenshots.
- The UX browser review passed at 844 x 390 and at 390 x 844 with the checklist of section 43.
- The scans of section 41 are clean and `outside_paths=0`.
- `PROJECT_TESTS3` gives `owned_failures=0` and each foreign failure has a named owner.
- `./measure/generate.sh`, then `PROJECT_CHECKS` and `PROJECT_LINT`, exit 0.
- The spec and the design document hold the lists of section 32 (P10).
- No line claims a real phone check.

Carry to Phase 4 (items that Phase 3 cannot prove):

- The empty round is proven by TD-D04 and the shared driver only. The QC stories have no input with four
  untypable words, so no browser run reaches it.
- The HUD DOM (the tile buttons, the mode buttons, the hint line, the courage line, the prefix marks) has no
  Node row. The smoke and the UX browser review are its evidence.
- The full-bot QC runs, the phone evidence under the PM waiver (TD-PHONE), the `docs/apk-2d3d-program.md` row, and the
  roadmap row stay Phase 4 tasks.
- The excluded Magic Defense browser files cannot show that the new selector card breaks nothing. The Phase 4
  QC run uses the real selector page.

# Part D: Phase 4, Verification and waits

## 48. Phase 4 scope and Red applicability

Phase 4 risk is `medium`. It verifies accepted game behavior, fixes one HUD accessibility Nit, records Phase 3 evidence, and closes project facts.
Phase 4 has no separate Red role. Phase 3 is accepted, and Phase 4 adds no new feature contract.
The sound-button fix still needs a regression assertion and a live accessibility check.

The Phase 3 closeout handoff is `phase-acceptance-p3-c68232b6.json`, `review-a-p3-c68232b6.json`, and
`ux-browser-p3-c68232b6.json`. Task 1 in the plan records adversarial commit `b88664c5`, its test and
artifact paths, and `Tests 181 passed (181)`. The 153-test Green result stays historical.
The section 40 freeze scan now has an expected post-freeze result: only
`tests/games/typing-duel/adversarial-p3.test.ts` appears after the later adversarial commit.

## 49. Per-task gates

### Task 1: targeted suite, typecheck rule, and aggregate suite

Run the plan command plus both audio wiring files and both audio event-map files:

```bash
node node_modules/vitest/vitest.mjs run --maxWorkers=1 \
  tests/games/typing-duel \
  tests/apk3d/contracts.test.ts \
  tests/apk3d/pack-bindings.test.ts \
  tests/apk3d/budget.test.ts \
  tests/apk3d/audio-wiring.test.ts \
  tests/apk3d/audio-wiring.adversarial.test.ts \
  tests/apk3d/audio-event-map.test.ts \
  tests/apk3d/audio-event-map.adversarial.test.ts
```

Green gate: exit 0, no failed test file, and a labeled `Tests N passed (N)` line.
Closeout gate: save the full output and exit code under this task in `plan.md`.
The suite must include all Typing Duel tests, including `adversarial-p3.test.ts`.
Falsifier: a non-zero exit, missing file from the command, a failed test, or a count without the Vitest label.

Run `pnpm typecheck` at the phase base and after the fix. Compare sorted `file<TAB>TS-code` rows with duplicates kept.
The rule is no new error by file and code, and `owned_ts_errors=0` for changed Typing Duel files.
`pnpm typecheck` exits 2 on existing TD-35 errors. Exit 2 is expected, not a Green claim.
Closeout gate: record both exits, base and head counts, the `NEW_ERROR` comparison, and the owned count.
Falsifier: any new file/code row or any owned error.

Run the intentionally red project suite through heavy-run:

```bash
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c \
  "env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp node node_modules/vitest/vitest.mjs run --maxWorkers=1 --exclude tests/preset-colour.test.ts --exclude 'tests/games/magic-defense/views-*.test.ts'"
```

The gate is `owned_failures=0`. Name foreign failures and their owners before recording a pass.
The explicit exclusions remain foreign-owned: `tests/preset-colour.test.ts` by
`workbooks_science_p3_l1_pictures_20261205`, and `tests/games/magic-defense/views-*.test.ts` by
`game_magic_defense_rebuild_20261029`. Do not call the aggregate suite fully green when excluded or foreign failures remain.
Falsifier: an owned failure, an unowned foreign failure, or missing owner labels.

### Task 2: Forge QC and live behavior

Run each command by itself through heavy-run, one browser at a time. Set `env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp`
inside every command. Use `timeout -k 10 420`; exit 124 means not run, not pass.

```bash
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c \
  'env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp timeout -k 10 420 node --import tsx scripts/apk3d-shot.ts both --game typing-duel'
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c \
  'env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp timeout -k 10 420 node --import tsx scripts/apk3d-shot.ts touch-landscape --game typing-duel'
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c \
  'env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp timeout -k 10 420 node --import tsx scripts/apk3d-shot.ts both --game typing-duel --2d'
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c \
  'env -u DISPLAY TMPDIR=/home/daniebo/.cache/tmp timeout -k 10 420 node --import tsx scripts/apk3d-shot.ts touch-landscape --game typing-duel --2d'
```

For each run, require exit 0, `errors none`, `diagnostics none`, a victory and results state, and readable shots.
The script records browser exceptions and console errors as `errors`; non-empty output fails the gate.
Capture browser network request URLs for each run. Treat any request to legacy `models/<name>.glb` or
`models/<hero>/<preset>.webp`, a missing pack binding, or an avatar fallback diagnostic as a legacy-model
load. Confirm requested scene models resolve from the bound pack files. Fix the binding or load defect, then rerun.
Falsifier: one page error, diagnostic, legacy model request, missing shot, or absent victory/results state.

The four shot folders are `out/apk3d-shots/typing-duel/both`,
`out/apk3d-shots/typing-duel/touch-landscape`,
`out/apk3d-shots/typing-duel/both-2d`, and
`out/apk3d-shots/typing-duel/touch-landscape-2d`.
Each must hold selector, reader, briefing, first-item, wrong-input, switch-hint, setback, results, and class-boss shots.
The touch-landscape folders must also hold the tile-tray shot.
Read all shot sets. Save each command, exit, `errors`, `diagnostics`, screenshot paths, and observations in the plan.

The QC evidence also closes UX browser review items U1–U3:

- U1: use a 12-letter saved word in touch mode. Twelve target tiles plus three distractors make 15 tiles.
  Verify two rows of 8 and 7, with no clipped or unreachable tile.
- U2: capture 844 CSS px landscape width at heights 379 and 380. Verify the cover shows at 379 and hides at 380.
- U3: capture the slime in 3D and verify its feet meet the ground surface.

Falsifier: missing viewport or shot evidence, the wrong row count, wrong cover boundary, or visible ground gap.
These are live browser claims; a code constant or a static layout test does not prove them.

### Task 3: TD-PHONE

Apply the PM emulated-phone waiver dated 2026-11-27. The approved touch-landscape and keyboard QC runs above
are the phone evidence. Do not claim a real-phone test or a real device pass.
Green gate: both renderer families and both input paths finish their QC run with no page errors or diagnostics.
Closeout gate: record the waiver and link the four QC folders. Falsifier: missing touch-landscape evidence or a real-phone claim.

### Task 4: generated facts and closeout

Run `./measure/generate.sh`, then `./measure/doctor.sh` (full doctor), and
`node measure/tools/generate.mjs --check`.
Green and closeout gates: all three exit 0; record each command and exit in the plan.
Update the Typing Duel roadmap row and the plan/spec status only after the earlier gates pass.
Falsifier: any non-zero exit, stale generated facts, or a completed status without evidence for every task.

## 50. Fixtures, mocks, and live proof

The targeted suite uses the existing Typing Duel fixture and deterministic seeds. Do not add a network mock or replace the real core.
The F1 regression assertion checks the sound button name is `Sound` and `aria-pressed` matches its state.
The QC runs use the real host, selected model packs, real DOM, browser input, and the existing QC bot.
Do not use a mocked browser, mocked model loader, or mocked screenshot as live proof.
The 12-letter U1 item and the 379/380 U2 viewports are explicit live inputs, not substitutions for the normal suite.
Plan lines, generated facts, test logs, and screenshots are artifacts. Only the browser run proves page behavior.

## 51. Architecture guardrails and changed-contract risks

- Keep the evidence schema, `GAME_LOADS`, registry contract, pack manifest, core rules, and audio event names unchanged.
- F1 may change only the Typing Duel sound button semantics and its regression test.
- F2 changes shared kit code. This track does not implement it; TD-81 records the shared banner accessibility debt.
- Preserve one core and one player for both renderers. Do not add renderer-specific completion or input paths.
- The targeted suite includes contract, bindings, budget, audio wiring, and audio event-map tests. Their failure is a regression.
- The aggregate exclusions do not remove Typing Duel tests or any required targeted file.
- The QC model proof must match the forest scene model list to bound pack files. A rendered fallback is not a successful load.

Falsifier: any new schema field, changed audio event count, unapproved source path, unmatched model binding, or test exclusion that hides a required file.

## 52. Review applicability

| Review | Applies | Phase 4 scope |
| --- | --- | --- |
| Review A | Yes | Confirm the carried adversarial record, task evidence, F1 disposition, U1–U3 checks, and the distinction between waiver and real phone proof. |
| Review B / security | Yes, narrow | Check F1's DOM accessibility state and ensure the fix adds no unsafe HTML, network, storage, or input boundary. F2 remains debt because it is shared kit code. |
| Review C / UX and API | Yes, narrow | Check the sound button name and pressed state, compatible host/API behavior, screenshots, and the unchanged contracts. |
| Adversarial testing | Yes, narrow | Mutate the F1 name/state pairing and verify its regression assertion fails; retain the accepted Phase 3 hostile-input and 26-mutation evidence. |
| UX browser review | Yes | Rerun affected accessibility behavior and prove U1–U3 in the live browser using real input and screenshots. |

## 53. Phase 4 anti-pattern coverage

The project canonical anti-pattern catalog is `/home/daniebo/Desktop/measure/measure/anti-patterns.md`.
A1 and A8 are retired. Phase 4 defenses and falsifiers are:

| Id | Phase 4 defense | Falsifier |
| --- | --- | --- |
| A2 consent-blind publish | Not applicable: Phase 4 publishes no case study and changes no consent state. | A publish step appears without consent or anonymization evidence. |
| A3 digit-only count | Record labeled values: `Test Files`, `Tests N passed (N)`, `owned_failures=`, `owned_ts_errors=`, `base_count=`, `head_count=`, and each `exit=`. | Any gate accepts a bare number, date, or unlabeled count. |
| A4 vacuous pass | Require the complete named test set, four non-empty QC shot folders, all required screenshot states, and actual U1–U3 interactions. | Empty test selection, missing shot, no interaction, or empty browser output passes. |
| A5 false claim | Quote each exact command, exit, and labeled result. State the typecheck exit 2 as known debt, not green. | A plan status disagrees with command output or calls the typecheck green. |
| A6 registry overstatement | Keep roadmap/status incomplete until every Phase 4 task is evidenced. State only the PM phone waiver, not real-phone verification. | A shipped, complete, or phone-tested claim appears without proof. |
| A7 over-broad filter | Run the exact targeted and aggregate commands. Review every `errors` and `diagnostics` line; do not filter by generic words. | A real failure disappears because a broad text filter removed it. |
| A9 archived track paths | Keep automated tests independent of `measure/tracks/` and `measure/archive/`; evidence paths remain plan references only. | A test hardcodes a track path that will move at archive. |
| A10 generated-facts drift | Generate before full doctor, then run `node measure/tools/generate.mjs --check`. | The generator check or full doctor exits non-zero. |
| A11 doc-to-code drift | Verify the plan's commands against actual test files, shot folders, model bindings, and the waiver record. | A cited path, command, model, result, or waiver does not match the repository or live evidence. |

## 54. Phase base capture and exit

Capture immutable `phase_base_sha` immediately after the commit that includes this strategy update lands,
and before any Phase 4 implementation, review, or closeout work. Run `git rev-parse HEAD` at that point.
Do not copy the current baseline `c68232b6` into the Phase 4 base field.
Record the captured value in the orchestrator's Phase 4 gate record and compare typecheck output to that base.
Later commits do not move this base.

Phase 4 closes only when every Phase 4 task is `[x]` with command output or live evidence in `plan.md`,
the named aggregate exclusions and owners are recorded, the PM phone waiver is clear, and all three closeout
commands exit 0. A task without its falsifiable evidence remains open.
