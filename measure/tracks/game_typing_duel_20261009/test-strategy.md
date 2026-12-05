# Test strategy: Typing Duel, Phase 1 design, look pick, and notes

Track: `game_typing_duel_20261009`. Phase: P1, "Phase 1: Design, look pick, and notes".
Role base: `7bfbc71a` (the spec-review pass commit). Section 14 names the phase base point.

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
| P2 (sketch) | The targeted suite of section 12 exits non-zero with per-row failures. | The same command exits 0, then `pnpm typecheck` for the owned paths. | The plan quotes exit codes, labeled counts, and failing row ids. |
| P3 (not in scope here) | The view suite exits non-zero on the TD-M, TD-D, TD-S, and TD-V rows. | The view suite exits 0, then the type check. | Frames and QC runs recorded in the plan. |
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
| F22 | I-12 allows fewer than 3 distractors when the alphabet outside the word letter set holds fewer than 3 letters. | `grep -q 'fewer' measure/tracks/game_typing_duel_20261009/spec.md` at the I-12 row, and the Phase 2 row TD-I06 of section 12. |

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

## 12. Phase 2 Red sketch (the next strategy run starts here)

Red writes `tests/games/typing-duel/helpers.ts` with `practiceWith`, `FIXTURE`, `typeRight`,
`typeWrong`, `tapRight`, and `playBotToEnd`. The fixture holds words `brave`, `puppy`, `school`,
`garden`, and the sentence `Pip is brave.` with tokens `Pip`, `is`, `brave.`.

Targeted Red command:

```bash
HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c \
  'node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/games/typing-duel'
```

Expected Red result: exit non-zero, every new row fails for a missing module or a wrong
assertion, and no file-level collection error hides rows. Record the exit code, the labeled count
line, and the failing row ids.

| File | Ids | What they prove | Falsifier (the row fails when) |
| --- | --- | --- | --- |
| `rules.test.ts` | TD-R01 to TD-R12 | Round order, attempts, retype, sentence steps, setback, rest, cosmetic combo, caps 10 and 8, auto tokens, victory, rejected commands. | Any constant, event order, or evidence number differs from the spec Constants table. |
| `input.test.ts` | TD-I01 to TD-I12 | Key classes, expected letters, tray draw, repeated letters, tile taps, backspace, mode switch, tray rows. | A key class is wrong, a tray holds an in-set distractor, or `trayRows` returns a wrong count. |
| `replay.test.ts` | TD-P01 to TD-P03 | Replay equality, seed effect on trays, 100 idle ticks change nothing. | One event or snapshot differs between runs, or a tick moves the enemy. |
| `bot.test.ts` | TD-B01 to TD-B03 | Bot victory in both modes, `start` first, `null` after victory. | The bot picks a wrong letter or a wrong tile. |

Notes for the next run:

- TD-I06 gains the F22 edge: a term with 24 or more distinct letters must give fewer distractors
  instead of a throw or an in-set letter.
- Per F20, the core Green task runs the tests of the implemented files. TD-B01 to TD-B03 stay red
  until `qc/bot.ts` exists. That state is expected, not a defect.
- Phase 2 risk is `high`. Its review row: security yes at the input boundary, UX and API yes,
  adversarial yes, browser no.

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
