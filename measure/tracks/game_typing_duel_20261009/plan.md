# Typing Duel: a typing game for saved words and sentences

Status: in_progress. The plan records execution state.
The spec records design detail and owns every constant.
This plan was revised on 2026-12-06 after the failed spec review of 2026-12-06.
Review record: `measure/runs/game_typing_duel_20261009/spec-review-71dc9ff6.json`.

## Phase 1: Design, look pick, and notes

- [~] Task: Write `docs/game-typing-duel.md` from spec.md: the loop, the fallback cue, keyboard and touch input, the cosmetic combo, enemy steps and courage, the evidence and the worked example, the phone layout, `needs { vocabulary: 4 }`, and the three look options.
- [ ] Task: Make the three look mockups with the free Forge pipeline from existing assets only (Option A meadow, Option B forest, Option C vault as in the spec Scene table); write them under `out/typing-duel-looks/`; record the orchestrator pick and its date in `docs/game-typing-duel.md` and in this plan; the default is Option A if no pick lands before Phase 3; the PM can reverse the pick before the end of Phase 3.
- [ ] Task: Fix the family count in `docs/apk-2d3d-program.md`: the Phase D sentence says five families and the table lists six; write six existing families and Typing Duel as the seventh family (as `measure/game-roadmap.md` already calls it).
- [ ] Task: Add one request note in `docs/apk-port.md` for the PM: the follow-up memory field track after the monorepo adds `memory`, the monorepo port with `port-game.mjs` after the freeze, and the `qc/run.mjs` ALL-list entry for `typing-duel`; this track creates no monorepo task and no contract change.

## Phase 2: Core, Red then Green

- [ ] Task (Red): Write `tests/games/typing-duel/helpers.ts` with the FIXTURE of spec.md, and write the failing tests TD-R01 to TD-R12 in `rules.test.ts`, TD-I01 to TD-I12 in `input.test.ts`, TD-P01 to TD-P03 in `replay.test.ts`, and TD-B01 to TD-B03 in `bot.test.ts`; the TD-I06 row also covers the F22 edge: a term with 24 or more distinct letters gives fewer than 3 distractors; run the targeted suite and record the red result in this plan.
- [ ] Task (Green): Implement `src/games/typing-duel/core/types.ts`, `content.ts`, `input.ts`, `sim.ts`, `evidence.ts`, and `index.ts` to the spec exports, constants, commands, events, and event order; run the tests of the implemented files green.
- [ ] Task (Green): Implement `src/games/typing-duel/qc/bot.ts` (`nextCommand`); run the tests of the implemented files green and `pnpm typecheck` green.

## Phase 3: Views, manifest, and registry, Red then Green

- [ ] Task (Red): Write the failing tests TD-M01 to TD-M05 in `tests/games/typing-duel/manifest.test.ts`, TD-D01 to TD-D03 in `driver.test.ts`, TD-S01 to TD-S02 in `scene.test.ts`, and TD-V01 to TD-V03 in `views.test.ts`; add the `typing-duel` import block and case in `tests/apk3d/pack-bindings.test.ts`; if the Phase 1 pick is Option B or C, write the TD-M01 to TD-M03 lists for that option row; run the targeted suite and record the red result in this plan.
- [ ] Task (Green): Implement `src/games/typing-duel/manifest.ts`, `briefing.ts`, and `strings.en.ts` (English only) to the spec Manifest table and string keys; implement `src/games/typing-duel/index.ts` with `turnCoverBelow: 380`; add the registry entry in `src/host/registry.ts` (icon `⌨️`, tint `['#38bdf8', '#1e3a5f']`) and the `GAME_LOADS['typing-duel']` entry in `src/apk3d/contracts/model-pack.ts`; run the tests of the implemented files green.
- [ ] Task (Green): Implement the 3D view: `src/games/typing-duel/view/scene.ts`, `driver.ts`, `hud.ts`, `layout.ts`, `game.ts`, and `typing-duel.css` on the own scene (no `src/games/shared/battle/` import), with the student's avatar, the window keydown wiring, the tiles, and the mode buttons; run the tests of the implemented files green.
- [ ] Task (Green): Generate `background.typing-duel` and `src/games/typing-duel/view2d/projection.gen.ts` with `scripts/apk2d-pack.ts`; implement the 2D view in `src/games/typing-duel/view2d/scene2d.ts`, `game.ts`, `turn-cover.ts` (380 px), and `typing-duel-2d.css`; confirm every `FILES_2D` id exists in the 2D pack; run the tests of the implemented files green.
- [ ] Task (Green): Add `playTypingDuel` to `scripts/apk3d-shot.ts` and register it in `BOTS` and in `BOTS_2D`; the player starts the game, presses one wrong key (and one wrong tile in touch mode), types and taps to the victory, and screenshots the briefing, the first item, a tile tray, a setback, and the results; run the tests of the implemented files green and `pnpm typecheck` green.

## Phase 4: Verification and waits

- [ ] Task: Run the targeted suite `node node_modules/vitest/vitest.mjs run --maxWorkers=1 tests/games/typing-duel tests/apk3d/contracts.test.ts tests/apk3d/pack-bindings.test.ts tests/apk3d/budget.test.ts`, then `pnpm typecheck`, then the full suite `node node_modules/vitest/vitest.mjs run --maxWorkers=1`; record the results in this plan.
- [ ] Task: Run Forge QC: `node --import tsx scripts/apk3d-shot.ts both --game typing-duel`, `node --import tsx scripts/apk3d-shot.ts touch-landscape --game typing-duel`, `node --import tsx scripts/apk3d-shot.ts both --game typing-duel --2d`, and `node --import tsx scripts/apk3d-shot.ts touch-landscape --game typing-duel --2d`; fix every page error and legacy-model load; record the shot folders in this plan.
- [b] deferred:reading-advantage-monorepo Task TD-PORT: The monorepo session ports Typing Duel and adds `typing-duel` to the `qc/run.mjs` ALL list after the Primary Advantage deployment; the one request note in `docs/apk-port.md` (Phase 1) sends this work to the PM for routing; this Forge track does not write to the monorepo.
- [b] deferred:thai Task TD-THAI: Write the Thai catalog `src/games/typing-duel/strings.th.ts` after Daniel approves the Thai UI text; the track closes without it (Decision D8).
- [ ] Task TD-PHONE: Record the phone evidence under the PM emulated-phone waiver of 2026-11-27 (orchestrator decision, 2026-12-06: the waiver covers this game); the touch-landscape and keyboard runs of `scripts/apk3d-shot.ts` from the QC task above are that evidence; no real phone check runs in this track.
- [ ] Task: Run `./measure/generate.sh` and `./measure/doctor.sh` (exit 0); update the Typing Duel row in `measure/game-roadmap.md` and the status lines of this plan and spec.md.
