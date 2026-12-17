# Riven Lands base character and fit contract

Status: in progress. The start gate is past: the Primary Advantage cutover finished on 2026-10-20 (`docs/pack-layout.md`). Owner decisions of 2026-10-09 are in `measure/riven-lands-roadmap.md`. Depends on `riven_pack_layout_20261009`. This plan owns execution status.

Rules for every phase:

- Each phase ends with a passing full suite (`vitest run`). TD-35 keeps `pnpm typecheck` failing in files that this track does not own (`measure/workflow.md`:150, `measure/tech-debt.md`:25). Record the raw typecheck result before the first edit and after the last edit of each phase. The record holds the exit code, the full diagnostic list, the diagnostics in owned files, and the new diagnostics. A phase passes when it has no new diagnostic and no diagnostic in an owned file. Use the record at `measure/archive/riven_pack_layout_20261009/plan.md`:123 as the format. A Red test that fails stays inside its own task.
- Run every build and test through the heavy-run guard (`../advantage-pr/scripts/jobs/heavy-run.sh`). Textured builds run one at a time.
- `spec.md` defines the measures, the review gates G1 to G5, and the reviewer route. A task names its gate.
- Each task lists its files, its Red test, the normal cases, and the edge cases.

## Phase 1: Contract

- [x] Task: Make three base mockups with mmx (front, three-quarter, side, back) at 1.6 m and 5 heads in the Riven Lands language; the owner picks one or asks for a round two. e4c42f08
  Result: Designs A (wiry scout), B (sturdy villager), and C (tall wanderer) made with mmx. Brief and prompts: `docs/riven-base-mockups.md`. Images: 9 of 16 cap (`reference-designs/riven-base-mockups-20261216/`, README with pixels, bytes, sha256). Source JPEGs, costs, contact sheets, and key: `out/riven-base-mockups/` (`contact-sheet-1.png`, `contact-sheet-2.png`, `contact-sheet-3.png`). 3 calls failed with an invalid ratio and made 0 images; no per-call quota value; auth status general interval 95% to 86%. Contact sheets ready; the orchestrator looks and sends them to the owner for the pick.
  Default pick (orchestrator, 2026-12-16): design C, four-view sheet try 1 (reference-designs/riven-base-mockups-20261216/c-sheet-try1.png), because its views are consistent, its clothes are plain, and its head is the largest of the three (closest to the 5-head brief). Next best: design B try 1. Owner: Daniel can reverse this pick or ask for a round 2 (prompt change: head about one fifth of the body height; about 8 images, inside the MiniMax Token Plan). A reversal after Task 2 re-opens Task 2.
  Proportion note: none of the three mockups is exactly 5 heads (the image model does not keep a head count); Task 2 writes the proportion table from the 1.6 m and 5-head brief of the roadmap, using the chosen mockup for style, not for measures.
  Gate: G1 is pending Daniel's decision. The default pick above is a working input and is not the decision. If Daniel changes the design, update the G2 cues, the `reference` of Phase 2 Task 1, and the affected G2 and G5 evidence together.
- [x] Task: Write the proportion table (head, torso, limb lengths, joint positions) into `packs/riven-lands/fit.md` before any build. Take the measures from the 1.6 m and 5-head brief. Take only the style from the chosen design (design C try 1; see the Task 1 default pick note). (df19b8a3)
  Files: create `tests/riven-fit-table.test.ts` and `tests/helpers/riven-fit-table.ts` (the parser). Change `packs/riven-lands/fit.md`.
  Format: the heading `## The base (1x)` holds a table with the columns `Measure`, `x`, `y`, and `z`. The values are plain numbers in meters. A cell that does not apply holds `-`.
  Rows: `head center`, `head radii` (x, y, and z hold the three radii), `crown` (y only), and `eyes` (x for each side, and y). Then `shoulder`, `elbow`, `wrist`, `grip`, `hip`, `knee`, and `ankle` (left side, x above 0). Then `foot heel`, `foot toe`, `bone hips`, `bone chest`, `bone head`, and `bone cloak`.
  Second table: the heading `## Torso revolve` holds a table with the columns `Radius` and `y`, from the neck to the hem.
  Red: `tests/riven-fit-table.test.ts`. The Green is this task.
  Normal cases: Every required row is present. Every applicable coordinate is a finite number. The `crown` y, the head radius, the head count, the head shape, and the leg share lie in the ranges of Measures.
  Normal cases (order): The y values of `shoulder`, `elbow`, `wrist`, and `grip` descend. The y values of `hip`, `knee`, and `ankle` descend and stay above 0. The `eyes` y lies between the chin and the crown. The revolve rows descend in y.
  Edge cases: A missing row fails and names the row. A value outside a range fails and names the measure, the value, and the range. A `-` in a required cell fails. The stub text of the present `fit.md` fails with `no proportion table`.
  Edge cases (format): Rows in any order parse. A unit suffix (`0.16 m`) or a decimal comma fails and names the row. The edge cases run on inline fixture strings, and one case reads the real file.
  Gate: none. The design pick (gate G1) stays Daniel's.
  Red evidence (measure-mid-red, baseline `ee4f266ca4041babe5863dfc0f55f39393f99d11`):
  - Gate command: `HEAVY_MIN_AVAIL_MB=1500 bash ../advantage-pr/scripts/jobs/heavy-run.sh -c "node node_modules/vitest/vitest.mjs run tests/riven-fit-table.test.ts --maxWorkers=1 --reporter=default --reporter=json --outputFile.json=measure/runs/riven_base_character_20261009/red-fit-table-ee4f266.json > measure/runs/riven_base_character_20261009/red-fit-table-ee4f266.log 2>&1; echo vitest_exit=$?"`. Result: `vitest_exit=1`.
  - Red proof: `rows_total=106 rows_real=15 rows_real_failed=15 rows_real_wrong_reason=0 rows_fixture=91 rows_fixture_failed=0 rows_not_run=0 rows_untagged=0`. Every real row failed with `no proportion table`. Every fixture row passed.
  - Typecheck before: `tsc_exit=2`, `tsc_errors=53` (`measure/runs/riven_base_character_20261009/tsc-before-ee4f266.log`). Typecheck after: `tsc_exit=2`, `tsc_errors=53`, `tsc_owned_errors=0`, `tsc_new_lines=0` (`tsc-after-ee4f266.log`).
  - Helper interface: all C11 export names stayed (`FIT_PATH`, `parseFitTable`, `readFitTable`, `REQUIRED_ROWS`, `RANGES`, `measuresOf`, `rangeErrors`). `rangeErrors` returns range, order, consistency, torso, and foot rule failures. No strategy addition was dropped.
  - Frozen Red file SHA-256: `tests/riven-fit-table.test.ts` `88f7dcbdd9a24c0db356ea66b988f91168fd8a4d4446efb6759439b8d6596d11`; `tests/helpers/riven-fit-table.ts` `768951f28fd863e6fd9db570a1382ff1909c299125f1c6dbdab30ee2cd3aacbb`.
  - The task stays `[~]`. Green changes `packs/riven-lands/fit.md` only.
  Green evidence (measure-jr-green, `phase_base_sha` `b69ded37`, run_id 11741):
  - Implementation commit `df19b8a3` changes `packs/riven-lands/fit.md` only. Evidence: `tests/riven-fit-table.test.ts` passes 106 of 106 rows (`green-fit-table-b69ded3.log`, `green-fit-table-b69ded3.json`; rerun on the finish step also 106 of 106).
  - The frozen Red files `tests/riven-fit-table.test.ts` and `tests/helpers/riven-fit-table.ts` are unchanged from the Red commit `452a1c83`.
  - Typecheck after: `tsc_exit=2`, `tsc_errors=53`, `tsc_owned_errors=0`, `tsc_new_lines=0` (`tsc-after-green-b69ded3.log`). The count matches the base, with no diagnostic in an owned file.
  - Full suite at `df19b8a3` (`green-full-suite-df19b8a.log`): `Test Files 7 failed | 342 passed | 4 skipped (353)` and `Tests 15 failed | 4830 passed | 31 skipped (4876)`. The log does not record the exit code. Vitest exits 1 when a test fails. The 15 failures are one baseline failure in `tests/preset-colour.test.ts` (card `tests_preset_colour_pin_20261216`) and 14 in 6 `tests/render-options*` files. The failed assertions receive the forge CLI guard line `HOLD h-20261209-1: new starts blocked (...)` instead of the expected error text (log lines 2183, 2223, 2287). The earlier cause (`env -u DISPLAY`) does not appear in the log. The orchestrator rerun of `tests/render-options*` on the main tree at `df19b8a3` and later commits passed: 6 files passed, 22 tests passed, 1 skipped (`green-render-options-rerun.log`, dated 2026-12-17; the raw command output was not saved).
  - Review A A1 (missing-row fixture case) accepted as a gap; tests/riven-fit-table.test.ts stays frozen; Phase 2 adds no change here.
  - Review A remediation (2026-12-17, run_id 11747, `jr-green-remediation-c3bfd04.log`): the torso top rows moved below the chin (y 1.275 to 1.25) and the hem reads 0.065 m (fit commit `4e4c1393`). The z scale 0.78 is stated. `tests/riven-fit-table.test.ts` passes 106 of 106 after the change.
  - `node measure/tools/generate.mjs --check` reports: Measure facts are current (4 files).
  - Gate G1 (the design pick) stays pending with Daniel. A reversal re-opens this task.

## Phase 2: Build the base

- [x] Task: Build `packs/riven-lands/assets/parts/humanoid-kind.ts` and `packs/riven-lands/assets/avatar-base.ts`. Iterate with `./forge render avatar-base --pack riven-lands --fast` until gate G2 passes (the five style cues of design C try 1; the cues carry no measure). (e2365f06)
  Files: create the two sources, `tests/riven-skeleton.test.ts`, and `tests/riven-proportions.test.ts`. The tests read `fit.md` through `tests/helpers/riven-fit-table.ts`.
  Implementation: the pack kind imports the shared kind from `../../../../assets/parts/humanoid-kind.js` (`docs/pack-layout.md`, Parts and imports). `rivenHumanoid` calls `humanoidAsset` with `proportions: RIVEN`. Declare `variants` with the four slots `skin`, `hair`, `eyes`, and `cloth`. Give each slot the default option of the chibi kind. Use the `extra` callback to repaint the face if the shared face reads as chibi. If a repaint cannot fix the face, stop and report.
  Red 1: `tests/riven-skeleton.test.ts` (the skeleton test that stood in Phase 1).
  Normal cases: The bone names and parents equal those of `assets/avatar-base.ts`. `shin.L` and `shin.R` have a `split` equal to `RIVEN.split`. The clip names and loop flags equal the chibi ones. The bone of every socket in `SOCKETS` exists. Each of the four slots has a default option.
  Normal cases (joints and surfaces): The joints `hips`, `chest`, `head`, `cloak`, `upperarm.L`, `forearm.L`, `hand.L`, `knife.L`, `leg.L` (hip), `shin.L`, and `foot.L` (ankle) equal the `fit.md` rows within 1e-6 m. The three head radii and the torso revolve profile of the built base equal `fit.md` and `RIVEN` within 1e-6 m. Each `.R` joint mirrors its `.L` joint in x.
  Edge cases: A missing bone and an extra bone each fail and name the bone. A changed loop flag fails and names the clip. No joint lies below y = 0. A slot absent from `variants` fails before the skeleton check and names the slot (`src/asset.ts`:255-257).
  Red 2: `tests/riven-proportions.test.ts` builds the base in process without textures, with a 300 s timeout as the sprout tests use.
  Normal cases: The height, the head radius, the head count, the head shape, and the leg share lie in the ranges of Measures. A fixture that changes one head radius inside the Measures range fails the direct radius comparison and names the radius. The overall-proportion ranges still pass on that fixture.
  Edge cases: The height ignores the hair body. The built crown differs from the `fit.md` crown by 0.005 m or less. No body reaches below y = -0.001.
  Green: write `RIVEN`, `rivenHumanoid`, and the base source. The `reference` of the base is `reference-designs/riven-base-mockups-20261216/c-sheet-try1.png`.
  Gate: G2 by a vision reviewer on `render.png` (front, three-quarter, side, back). Rework for up to three rounds. If Daniel changes the design under gate G1, update the five cues, the `reference`, and the affected G2 and G5 evidence together before this gate runs.
  Red evidence (measure-mid-red, `phase_base_sha` and `role_base_sha` `117567ea7def924df8337daac97625050991f355`, run_id 11806):
  - Gate command: `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "timeout -k 30 300 node_modules/.bin/vitest run tests/riven-skeleton.test.ts tests/riven-proportions.test.ts --maxWorkers=1 --reporter=default --reporter=json --outputFile.json=measure/runs/riven_base_character_20261009/red-base-117567e.json > measure/runs/riven_base_character_20261009/red-base-117567e.log 2>&1; echo vitest_exit=$?"`. Result: `vitest_exit=1`, `Test Files  2 failed (2)`, `Tests  53 failed | 29 passed (82)`.
  - Red proof: `rows_total=82 rows_real=53 rows_real_failed=53 rows_real_wrong_reason=0 rows_fixture=29 rows_fixture_failed=0 rows_not_run=0 rows_untagged=0`. Each real row fails with a labeled `missing source: <path>` assertion (the pack kind and the pack base do not exist), not with an import error. Each fixture row passes at Red.
  - Real rows: `tests/riven-skeleton.test.ts` holds 40 (S1 to S12, 11 joint rows J, 14 RIVEN field rows R, R15 torso, V1 slots, V2 blush). `tests/riven-proportions.test.ts` holds 13 (P0 to P10, with P6 split into x, y, and z). Each real row loads and builds inside its own `it`.
  - Pins added beyond the plan text, each reversible: the slot order is the chibi order; the default option name of each slot equals the chibi name (fair, brown, brown, sky); the base name is `avatar-base`; the base `reference` is `reference-designs/riven-base-mockups-20261216/c-sheet-try1.png`; the kind source imports `../../../../assets/parts/humanoid-kind.js` and holds `proportions: RIVEN`; `RIVEN` has the same keys as `HERO`.
  - Blush pin (row V2): `assets/parts/humanoid-kind.ts`:722 paints the blush at x 0.135 m, outside the head x radius 0.13 m. `faceZ` (line 628) throws on a null raycast. Green must set `RIVEN.face.cheekAt` and `RIVEN.face.cheekR` so the skin body has a surface at x 0.135 and y `RIVEN.face.blushY`. V2 builds the base and probes that point with `sdf.raycast`.
  - Torso: row R15 compares `RIVEN.torso.profile` to the `fit.md` torso table within 1e-6. No row pins a built torso top. The crown rows (P7 within 1e-4 by `sdf.raycast`, P8 within 0.005 in the skin mesh) cover the head only.
  - Typecheck before: `tsc_exit=2`, `tsc_errors=53` (`tsc-before-117567e.log`). After: `tsc_exit=2`, `tsc_errors=53`, `tsc_owned_errors=0`, `tsc_new_lines=0` (`tsc-after-117567e.log`).
  - `grep -nE '\.(only|skip|todo)\b'` and the A9 grep for `measure/(tracks|archive)/` print nothing on both files.
  - Frozen Red file SHA-256: `tests/riven-skeleton.test.ts` `74b68a604d9dfbf078820d08af6194d655eba2f0ef78c3a91c69d9b061d83fd9`; `tests/riven-proportions.test.ts` `2514a957367308b6afa087a3e98bf5f71a0bf0e5febffeba5d0ab278438e77b3`; `tests/helpers/riven-fit-table.ts` (unchanged) `768951f28fd863e6fd9db570a1382ff1909c299125f1c6dbdab30ee2cd3aacbb`.
  - The task stays `[~]`. Green writes the two pack sources only and keeps the Red files unchanged.
  Green evidence (measure-jr-green, `phase_base_sha` and `role_base_sha` `117567ea7def924df8337daac97625050991f355`, run_id 11815):
  - Implementation commit `8942fa08a6d5ff8a280ef1fbbd5f04e19fb891eb` adds `packs/riven-lands/assets/parts/humanoid-kind.ts` and `packs/riven-lands/assets/avatar-base.ts` only.
  - Gate command: `HEAVY_MIN_AVAIL_MB=1500 bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "timeout -k 30 300 node_modules/.bin/vitest run tests/riven-skeleton.test.ts tests/riven-proportions.test.ts tests/riven-fit-table.test.ts tests/riven-fit-table.adversarial.test.ts --maxWorkers=1"`. Result: `vitest_exit=0`, `Test Files  4 passed (4)`, `Tests  228 passed (228)` (`green-base-117567e.log`).
  - Rows: `tests/riven-skeleton.test.ts` passes 40 real rows and 13 fixture rows. `tests/riven-proportions.test.ts` passes 13 real rows and 16 fixture rows. `tests/riven-fit-table.test.ts` and `tests/riven-fit-table.adversarial.test.ts` stay green.
  - Typecheck after: `tsc_exit=2`, `tsc_errors=53`, `tsc_owned_errors=0`, `tsc_new_lines=0` (`tsc-after-green-117567e.log`). The result equals `tsc-before-ee4f266.log`.
  - Render: `./forge render avatar-base --pack riven-lands --fast` exits 0 with 24,902 triangles and 0.494 x 1.616 x 0.337 m. It prints no `warning:` line. Output: `out/riven-lands/avatar-base/render.png` and `out/riven-lands/avatar-base/avatar-base.glb`. `./forge inspect avatar-base --pack riven-lands --fast` reports `lowest point y = 0 m` and `Warnings: none`.
  - Frozen Red files are unchanged from `5608fbe0dd80f3c784f7e4ce04d79106112855a3`. The three SHA-256 values equal the Red record. `git diff 117567ea7def924df8337daac97625050991f355 -- assets src` prints nothing.
  - `./measure/generate.sh` regenerates `measure/generated/asset-inventory.json` for the two new sources. `node measure/tools/generate.mjs --check` exits 0. `./measure/doctor.sh` exits 0 after the plan-evidence commit.
  - The task stays `[~]`. Gate G2 (vision review of `render.png`) is still open. The full suite was not run; the orchestrator runs it at the phase gate.
  Green rework evidence round 1 (measure-jr-green, `phase_base_sha` `117567ea7def924df8337daac97625050991f355`, `role_base_sha` `99eaaf3f8ad49a12bd135082fd5e318492fe7730`, run_id 11822, builder route `deepseek/deepseek-flash#high`, builder family `deepseek`):
  - Trigger: gate G2 round 1 returned fail (`measure/runs/riven_base_character_20261009/g2-round1-ae0f3d1.json`, commit `99eaaf3f`). Cue 4 failed; the reviewer gave seven rework asks.
  - Implementation commit `e2365f06db254a052daf05fd3e153919be858d26` changes `packs/riven-lands/assets/parts/humanoid-kind.ts` and `packs/riven-lands/assets/avatar-base.ts` only. The Red files stay unchanged.
  - Ask 1 (sleeve caps and under-hem colour): `rivenTunic` replaces the shared undershirt. All tunic surfaces use the cloth slot colour, so the sleeve caps and the under-hem surface match the tunic. No trim is painted. The rendered tunic saturation is 0.096; the under-hem is 0.100; the maximum green pixel saturation is 0.189 (limit 0.2).
  - Ask 2 (earth palette): the cloth slot default is `#7a826c` (muted sage, near `#7a8467`); trousers are `#3a3f43`; shoes are `#544a3e`; belt is `#685846`; skin is `#c99a78`; hair is `#3d2f26`. The cloth option keeps the pinned name `sky` (the Red slot pin holds fair, brown, brown, sky).
  - Ask 3 (trouser hump and hem): the trouser waist is lower and narrower (`pants.thighR` 0.035, `shinR` [0.042, 0.036], `hipsSize` [0.08, 0.042, 0.066], `hipsY` 0.732) and the legs are slimmer (`limb.thigh` 0.026, `limb.shin` 0.03). No trouser shows above the tunic hem; the hem is one smooth line.
  - Ask 4 (belt streak and notch): the belt is painted on the plain torso with a crisp edge (`paintWhere` with soft 0). The paint seam splits cleanly at the belt lines. The brown streak below the belt and the notch at the back are gone.
  - Ask 5 (face): `RIVEN.face` sets high flat cheekbones (`cheekAt` [0.097, 1.42, 0.03], `cheekR` 0.042, `blushY` 1.42) and a smaller chin. The skin still covers x 0.135 m at `blushY` (Red row V2 passes). The mouth is a 5 cm shallow smile with a 9 mm stroke; it reads at the render scale.
  - Ask 6 (neck): `carveJaw` in `paintSkin` cuts the head underside below the jaw line (about y 1.303) outside the neck column. `RIVEN.neck` is slimmer (`r` 0.034, `y1` 1.32). A short neck shows between the chin and the collar.
  - Ask 7 (hair): the hair body is a slim cap (about 1 cm beyond the skull), a small tie at the nape, a braid down the back, and two slim front locks. The side view shows less bulk behind the head; the back view shows the tie and braid.
  - Gate command: `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "timeout -k 30 300 node_modules/.bin/vitest run tests/riven-skeleton.test.ts tests/riven-proportions.test.ts tests/riven-fit-table.test.ts tests/riven-fit-table.adversarial.test.ts --maxWorkers=1"`. Result: `vitest_exit=0`, `Test Files  4 passed (4)`, `Tests  228 passed (228)` (`green-rework1-117567e.log`).
  - Typecheck after: `tsc_exit=2`, `tsc_errors=53`, `tsc_owned_errors=0`, no new line against `tsc-before-ee4f266.log` (`tsc-after-green-rework1-117567e.log`).
  - Render: `./forge render avatar-base --pack riven-lands --fast` exits 0 with 25,133 triangles, 0.494 x 1.612 x 0.329 m, built in 2543 ms. It prints no `warning:` line. Output: `out/riven-lands/avatar-base/render.png` and `out/riven-lands/avatar-base/avatar-base.glb`. Four render iterations were made.
  - `node measure/tools/generate.mjs --check` exits 0 (Measure facts are current (4 files)). `./measure/doctor.sh` exits 0.
  - Frozen Red files are unchanged from `5608fbe0dd80f3c784f7e4ce04d79106112855a3`; the Red change lies inside `phase_base_sha..HEAD`; `git diff 5608fbe0 HEAD -- tests/riven-skeleton.test.ts tests/riven-proportions.test.ts` is empty. `git diff 117567ea7def924df8337daac97625050991f355 -- assets src packs/riven-lands/fit.md` prints nothing.
  - The task stays `[~]`. Gate G2 round 2 is open. No task flipped to `[x]` or `[b]`. New files: `measure/runs/riven_base_character_20261009/jr-green-rework1-117567e.log`, `green-rework1-117567e.log`, and `tsc-after-green-rework1-117567e.log`.
  Gate G2 evidence (vision review):
  - Round 1 FAIL (judge `claude-agent/sonnet#xhigh`, run 11820, commit `99eaaf3f`). Cue 4 failed: saturated sleeve caps and an off-palette tunic.
  - Green rework round 1 (builder `deepseek/deepseek-flash#high`, run 11822, commits `e2365f06` and `61eed975`).
  - Round 2 PASS. All five cues pass (judge `claude-agent/sonnet#xhigh`, run 11827, commit `ceaee4fd`). Records: `measure/runs/riven_base_character_20261009/g2-round1-ae0f3d1.json` and `measure/runs/riven_base_character_20261009/g2-round2-e2365f0.json`.
  - Advisory points of the judge. They are advisory and may cost points at gate G5:
    - The neck is very short.
    - The legs are very thin, with a step ring at the knee.
    - The hem underside is darker and rounded.
    - The shoes and hands are plain blobs.
    - The default skin is paler than the warm tan of the mockup.
    - The hair dome is large in the side view.
- [x] Task: Measure the `--fast` build time of the base. Run `./forge render avatar-base --pack riven-lands --fast` three times through the heavy-run guard. The median `milliseconds` in `out/riven-lands/avatar-base/stats.json` must be 10 000 or less. (e2365f06)
  Files: none. Record the three values and the median under this task.
  Red: none. The limit depends on the machine, so it stays out of the suite.
  Normal case: The median is 10 000 or less.
  Edge case: If the median is higher, raise `detail` of the large bodies in `rivenHumanoid` (0.006 to 0.008; `AGENTS.md`, Performance). Run `tests/riven-proportions.test.ts` again, and measure again. After three tuning rounds, record the best median in `deviation_notes` and report it to the orchestrator.
  Result: Build-time run 1 (label `build-time-1`): command `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "./forge render avatar-base --pack riven-lands --fast"`, exit code 0, `out/riven-lands/avatar-base/stats.json` `milliseconds` 1807 (render output: built in 2201 ms).
  Result: Build-time run 2 (label `build-time-2`): same command, exit code 0, `out/riven-lands/avatar-base/stats.json` `milliseconds` 2022 (render output: built in 2432 ms).
  Result: Build-time run 3 (label `build-time-3`): same command, exit code 0, `out/riven-lands/avatar-base/stats.json` `milliseconds` 1962 (render output: built in 2408 ms).
  Result: Median `milliseconds` = 1962 (limit 10 000 or less). Measured at code commit e2365f06. No `detail` change and no source change. Evidence: `measure/runs/riven_base_character_20261009/jr-green-p2t2-d9526ae.log`.
- [x] Task: Retarget every shared clip to the Riven joints (`RIVEN.clips`: `leg`, `stride`, `lift`, `heelZ`, `toeZ`, and `reach`). Fix sinking feet. Review each strip and GIF for self-intersection. (86f198a5)
  Files: create `tests/riven-clips.test.ts`. Change `RIVEN` in the kind file.
  Red: `tests/riven-clips.test.ts` builds the base in process.
  Normal cases: The base has the clips idle, walk, run, attack, hit, rest, cheer, and cast. `checkGround` is ok for every clip, with the tolerance 0.015 m. Each duration is 0.5 to 2 times the chibi duration.
  Edge cases: The rest-pose floor lies within 0.015 m of y = 0. A one-clip filter (`clips: ['walk']`) checks only that clip. A fixture asset whose clip sinks 0.03 m makes `checkGround` fail and name the clip.
  Command check: `./forge check avatar-base --pack riven-lands` exits 0 and prints `ground  ok`. `./forge animate avatar-base --pack riven-lands --fast --clip <name>` writes the strip and the GIF of each clip.
  Gate: G3 by a vision reviewer on every strip and GIF, with the contact pairs of `spec.md`. Rework for up to three rounds.
  Red evidence (measure-mid-red, `phase_base_sha` and `role_base_sha` `7bd0ce25f41885c5e7b7b87c096c6e1b0467b8e9`, run_id 11832):
  - Gate command: `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "timeout -k 30 300 node_modules/.bin/vitest run tests/riven-clips.test.ts --maxWorkers=1 --reporter=default --reporter=json --outputFile.json=measure/runs/riven_base_character_20261009/red-clips-7bd0ce2.json > measure/runs/riven_base_character_20261009/red-clips-7bd0ce2.log 2>&1; echo vitest_exit=$?"`. Result: `vitest_exit=0`, `Test Files  1 passed (1)`, `Tests  32 passed (32)`.
  - Red proof: `rows_total=32 rows_real=24 rows_real_failed=0 rows_fixture=8 rows_fixture_failed=0 rows_not_run=0 rows_untagged=0 passed=32 failed=0`.
  - Finding (zero failing rows): the Red command passes at `7bd0ce25`. Task 1 Green set `RIVEN.clips` and the shared clips already satisfy every row of the strategy. No test is invented to fail. `./forge check avatar-base --pack riven-lands --fast` exits 0 and prints `ground  ok: no clip sinks more than 1.5 cm below the rest pose (rest lowest 0.0 cm)` (`red-clips-check-7bd0ce2.log`). The built `checkGround` result at tolerance 0.015 m has `rest` 4.5e-12 and 0 sinks. The base has the 8 clips in the chibi order. Each duration ratio is 1.
  - Guards (all 32 rows pass at Red): 24 `[real]` rows hold C0 to C9: sources exist; the 8 clips; whole-base `checkGround`; the rest floor; 8 one-clip `checkGround` rows; 8 duration rows; `RIVEN.clips` fields; `heelZ` and `toeZ` equal the `fit.md` foot rows; `reach` maps the chibi right shoulder frame to the Riven right shoulder; the table retunes and does not copy the chibi values. 8 `[fixture]` rows hold G0 to G7: positive control; a fixture clip that sinks 0.03 m fails `checkGround` and names the clip; a one-clip filter checks only the named clip; tolerance edge (0.010 m passes, 0.016 m fails); rest floor edge; duration edges; the `RIVEN.clips` field checker; the `fit.md` and `reach` checkers.
  - Files owned: `tests/riven-clips.test.ts` (new), `measure/tracks/riven_base_character_20261009/plan.md`, `measure/runs/riven_base_character_20261009/`, and `measure/generated/status.md`. No change to `packs/riven-lands/**`, `assets/**`, `src/**`, `tests/helpers/riven-fit-table.ts`, or the Phase 2 Task 1 Red files.
  - Typecheck before: `tsc_exit=2`, `tsc_errors=53`, `tsc_files=15` (`tsc-before-7bd0ce2.log`). After: `tsc_exit=2`, `tsc_errors=53`, `tsc_files=15`, `tsc_owned_errors=0`, `tsc_new_lines=0` against `tsc-before-ee4f266.log` (`tsc-after-7bd0ce2.log`).
  - `grep -nE '\.(only|skip|todo)\b'` on `tests/riven-clips.test.ts` prints nothing. The A9 grep for `measure/(tracks|archive)/` prints nothing.
  - Frozen Red file SHA-256: `tests/riven-clips.test.ts` `ad1c22b22adf2284f5517bad8f7223d95413dc8b3c5b9ed451207e9389483d2d`; `tests/helpers/riven-fit-table.ts` (unchanged) `768951f28fd863e6fd9db570a1382ff1909c299125f1c6dbdab30ee2cd3aacbb`; `tests/riven-skeleton.test.ts` and `tests/riven-proportions.test.ts` unchanged.
  - The task stays `[~]`. The remaining work is the command checks (`./forge check avatar-base --pack riven-lands`; `./forge animate avatar-base --pack riven-lands --fast --clip <name>` for the 8 clips) and gate G3. The orchestrator decides the Red disposition because the Red has no failing row.
  Green evidence (measure-jr-green, `phase_base_sha` and `role_base_sha` `f486bad2040a98dd44d0e1d951803fb6a305c6bd`, run_id 11841; builder route `claude-agent/haiku` (Haiku 5.5, Green of this task); Red route `deepseek/deepseek-flash#high`, run 11832):
  - Check: `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "./forge check avatar-base --pack riven-lands"`. Exit 0. Output: `ground  ok: no clip sinks more than 1.5 cm below the rest pose (rest lowest 0.0 cm)`. Run without `--fast`, as the plan command states. The check did not wait for a build slot.
  - Strips (`./forge animate avatar-base --pack riven-lands --fast --clip <name>`, each through the same heavy-run guard, each exit 0). Paths under `out/riven-lands/avatar-base/anim/`, sizes in bytes:
    - idle: `idle.png` 351512; `idle.gif` 647497
    - walk: `walk.png` 488637; `walk.gif` 240454
    - run: `run.png` 504894; `run.gif` 142059
    - attack: `attack.png` 437552; `attack.gif` 188180
    - hit: `hit.png` 433606; `hit.gif` 108066
    - rest: `rest.png` 299857; `rest.gif` 886543
    - cheer: `cheer.png` 465349; `cheer.gif` 207657
    - cast: `cast.png` 333498; `cast.gif` 227606
  - Observations (strip PNGs read; the GIFs were not viewed, because the viewer reads still images only):
    - idle: feet stay planted; no sink, no overlap seen.
    - walk: legs alternate; arms swing at the sides; no sink or overlap seen.
    - run: strong arm swing; feet alternate; no sink seen. Forearms pass near the torso at t 0.07 to 0.14; watch at G3.
    - attack: right forearm crosses in front of the chest at t 0.30 to 0.40; in front, not inside. Watch at G3.
    - hit: both forearms sit in front of the belly at t 0.06 to 0.11 (side view); watch at G3 for an overlap with the torso.
    - rest: knees bend inward; feet stay planted; no sink seen.
    - cheer: both arms rise above the head; in the side view the right hand comes near the hair at t 0.40 to 0.60. Possible overlap with the hair; watch at G3.
    - cast: forearm crosses the chest at t 0.51 to 0.77; in front, not inside. Watch at G3.
  - Source change: none. No file under `packs/riven-lands/**`, `assets/**`, or `src/**` changed. No commit by Green for this task. The G2 picture stays valid.
  - Gate G3: open. The vision reviewer reads each strip and GIF with the contact pairs of `spec.md`. The task stays `[~]`.
  Green rework evidence round 2 (measure-jr-green, `phase_base_sha` `7bd0ce25f41885c5e7b7b87c096c6e1b0467b8e9`, `role_base_sha` `ddddb08bda929f2209a18cdaf9a2042d6a4bbbc3`, run_id 11846, builder route `deepseek/deepseek-flash#high`, builder family `deepseek`):
  - Trigger: gate G3 round 1 returned fail (`measure/runs/riven_base_character_20261009/g3-round1-f486bad.json`, commit `ddddb08b`). The single defect is a skin-coloured triangle through the tunic front near the hem in every cheer frame, a smaller fleck above the belt in cheer, and a tiny fleck at the hem in run t 0.42. All 40 contact-pair keys and all 8 `reads_as_name` keys pass.
  - Cause (measured, not verified by the judge): the skin `torso.round(-0.008)` keeps the same band tags as the tunic, but the skin body also carries the arm, leg, hand, and neck tags. The lower torso skin picks up leg weights `0.02` to `0.16` and hand weights `0.01` to `0.02`. The tunic did not. The skin moved relative to the cloth in cheer and run.
  - Implementation commit `86f198a59c48982fe0efd9c05256e11497169692` changes `packs/riven-lands/assets/parts/humanoid-kind.ts` only. `rivenHumanoid` captures the built skin shape in `paintSkin`. `rivenTunic` gives the tunic the skin body's bone tags, projected to the nearest skin surface point (`skinSurfaceTags`). Each tunic vertex then shares the weights of the skin surface beneath it. The tunic SDF, geometry, silhouette, colours, belt, and hem do not change. No source outside the pack kind changed.
  - Geometry check: the built base stays at 25,133 triangles (skin 10,217; undershirt 3,798). In-process pose probe at 17 phases per clip: skin torso triangle centroids outside the tunic mesh are 0 in cheer, run, idle, walk, hit, rest, and cast. The attack clip reports skin torso centroids in front of a tunic facet at t 0.39 to 0.44 only where the crossing right arm covers them; all 14 GIF frames and all strips show no skin.
  - Gate command: `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "timeout -k 30 300 node_modules/.bin/vitest run tests/riven-clips.test.ts tests/riven-skeleton.test.ts tests/riven-proportions.test.ts tests/riven-fit-table.test.ts tests/riven-fit-table.adversarial.test.ts --maxWorkers=1"`. Result: `vitest_exit=0`, `Test Files  5 passed (5)`, `Tests  260 passed (260)`.
  - Check: `./forge check avatar-base --pack riven-lands` exits 0 and prints `ground  ok: no clip sinks more than 1.5 cm below the rest pose (rest lowest 0.0 cm)`.
  - Render: `./forge render avatar-base --pack riven-lands --fast` exits 0 with 25,133 triangles and 0.494 x 1.612 x 0.329 m. It prints no `warning:` line. `render.png` keeps the G2-pass four views and silhouette.
  - Strips (`./forge animate avatar-base --pack riven-lands --fast --clip <name>`, each exit 0, each built from the commit 1 source). Paths under `out/riven-lands/avatar-base/anim/`, sizes in bytes:
    - idle: `idle.png` 355688; `idle.gif` 649176
    - walk: `walk.png` 489274; `walk.gif` 240548
    - run: `run.png` 505257; `run.gif` 141864
    - attack: `attack.png` 437637; `attack.gif` 188454
    - hit: `hit.png` 434061; `hit.gif` 107709
    - rest: `rest.png` 301265; `rest.gif` 895119
    - cheer: `cheer.png` 463096; `cheer.gif` 206761
    - cast: `cast.png` 339167; `cast.gif` 228028
  - Vision read of the 8 strips: no skin shows through the tunic in cheer (all frames, both views). The run fleck is gone. Cheer, run, idle, walk, attack, hit, rest, and cast keep the earlier contact-pair results; no new overlap or sinking foot seen.
  - Typecheck after: `tsc_exit=2`, `tsc_errors=53`, identical error lines to `tsc-before-ee4f266.log`, no diagnostic in `packs/riven-lands` (`tsc-after-green-rework-g3-f486bad.log`).
  - Red files are unchanged: `git diff 5608fbe0 HEAD -- tests/riven-skeleton.test.ts tests/riven-proportions.test.ts` and `git diff dffd2165 HEAD -- tests/riven-clips.test.ts` are empty. `test(riven)` Red commit `dffd2165c835bf05913d3c83118b0351db506711` lies inside `phase_base_sha..HEAD` (`7bd0ce25..86f198a5`). No test, `fit.md`, `assets/**`, or `src/**` file changed.
  - `node measure/tools/generate.mjs --check` prints `Measure facts are current (4 files)`. `bash measure/doctor.sh` exits 0 (`Measure doctor found no structural errors.`).
  - The task stays `[~]`. Gate G3 round 2 is open, and the hem-line ask needs gate G2 round 3. No task flipped to `[x]` or `[b]`. New files: `measure/runs/riven_base_character_20261009/jr-green-rework-g3-f486bad.log` and `tsc-after-green-rework-g3-f486bad.log`.
  Gate G3 evidence (vision review):
  - Round 1: FAIL (judge `claude-agent/sonnet#xhigh`, run 11843, commit `ddddb08b`). All 40 contact pairs and all 8 `reads_as_name` keys were true. One defect lay outside the pairs: skin showed through the tunic in cheer, and a fleck showed in run.
  - Green rework (builder `deepseek/deepseek-flash#high`, run 11846, commit `86f198a5` and its evidence commit). Cause: the tunic did not share the skin torso bone weights. Fix: the tunic vertices take the weights of the nearest skin surface point.
  - Round 2: PASS. All 49 keys were true, including `tunic_clean` (judge `claude-agent/sonnet#xhigh`, same route as round 1, commit `703b6ef8`). Records: `measure/runs/riven_base_character_20261009/g3-round1-f486bad.json` and `measure/runs/riven_base_character_20261009/g3-round2-86f198a.json`.
  - `render.png` is unchanged against the G2 pass (1 pixel, 1 blue unit). Gate G2 needs no new look.
  - Red note: The Red round (run 11832) had zero failing rows. The orchestrator accepted the 32 rows as guards (option a). The mid-red role gate could not apply, because it needs a failing Red command. The gate G3 vision review carried the acceptance.
  - Advisory points of the judge (advisory; may cost points at gate G5):
    - The run clip reads as a fast jog.
    - The attack clip is unarmed.
    - The braid tip touches the upper back at hit t 0.06.
    - The two hands coincide in cast at t 0.51 to 0.64.
    - A small grey-green patch (about 13 px) shows on the tunic side under the sleeve cap in run and cheer. The cause is likely the armpit triangle weights. Look at the sleeve and torso join in the next tunic change.
- [ ] Task: Add the color slots and the muted presets. Add `--pack` to `scripts/preset-colour-check.mjs`. Build textured once with `./forge all avatar-base --pack riven-lands`. Check the tint mask and the presets in the GLB.
  Files: create `tests/riven-variants.test.ts`. Change `packs/riven-lands/assets/parts/humanoid-kind.ts`, `packs/riven-lands/assets/avatar-base.ts`, `tests/preset-colour.test.ts`, `scripts/preset-colour-check.mjs`, and the Tools table of `docs/pack-layout.md` (the script moves from out of scope to in scope).
  Scope: Task 1 supplies the four default options. This task adds the remaining options, the presets, and the textured checks.
  Red 1: `tests/riven-variants.test.ts`.
  Normal cases: The slot names are `skin`, `hair`, `eyes`, and `cloth`. The four default options of Phase 2 Task 1 stay unchanged. The option names and their order equal the chibi base. The preset names and picks equal the chibi base.
  Normal cases (colors): Each Riven option has an HSL saturation at or below the chibi option of the same name. Every `tints` pair of `STARTER_SETS` names an existing Riven option.
  Edge cases: A slot named `outfit` or `clothing` fails and names the slot. A missing or an extra option fails and names the slot and the option. A preset that names a missing option fails.
  Red 2: `tests/preset-colour.test.ts` gets `--pack` cases.
  Normal case: `--pack riven-lands` reads `out/riven-lands/<asset>/`.
  Edge cases: An unknown pack exits 1 with the pack text of `docs/pack-layout.md`. `--pack` without a value exits 2. A call without `--pack` reads `out/<asset>/` as before.
  Command check: `node scripts/preset-colour-check.mjs avatar-base --pack riven-lands` exits 0.
- [ ] Task: Render the 128 px sprites in 8 directions and check `sprites/preview.png`.
  Files: none. The output goes to `out/riven-lands/avatar-base/sprites/`. Git ignores it, so no vitest test reads it.
  Command check: `./forge sprites avatar-base --pack riven-lands` writes `preview.png` and one PNG for each of the 8 directions. Reading each size with `sharp` gives 128 x 128. The `./forge all` run of the color task writes 8 PNGs in each folder `sprites/presets/<preset>/`.
  Edge cases: A missing direction, a missing preset folder, or a size other than 128 x 128 fails the task.
  Gate: G4 by a vision reviewer on `sprites/preview.png`. Rework for up to three rounds.

## Phase 3: Fit contract and porting recipe

- [ ] Task: Add the per-pack socket table: `packs/riven-lands/sockets.ts` and the optional `SocketTable` argument in `src/equip.ts`, `src/asset.ts`, `src/pipeline.ts`, `src/equip-check.ts`, `src/cli/forge.ts`, `src/workers.ts`, and `src/mesh-worker.ts` (spec FR-4). The chibi results stay byte-identical.
  Files: create `packs/riven-lands/sockets.ts`, `tests/equip-pack.test.ts`, and `tests/fixtures/equip-chibi-pin.json`. Change the seven source files. `tests/equip.test.ts` stays unchanged.
  Implementation: in `src/equip.ts`, add the type `SocketTable` (`{ joints, sockets }`, with the shapes of `BASE_JOINTS` and `SOCKETS`), the constant `CHIBI_SOCKET_TABLE`, and `socketTableOf(pack, load)`. Keep `BASE_JOINTS`, `SOCKETS`, and `HAND_FIT` as chibi constants with the same values. Make `validateEquip`, `wornMatrices`, `jointOf`, `resolveEquip`, and `wearAsset` take a last optional `table` with the default `CHIBI_SOCKET_TABLE`. Add `sockets?: SocketTable` to `BuildOptions` in `src/asset.ts`. Pass it to `validateEquip` and `resolveEquip`. Pass it from `buildToGlb` in `src/pipeline.ts` and from `checkEquip` in `src/equip-check.ts`. In `src/cli/forge.ts`, load the table once per run for an asset with an `equip` block, for `check` on a piece, and for `--wear`. Use `load` after `assertContainedPath` for a non-default pack, then validate the table. Pass the table through `openPool` in `src/workers.ts`, through `workerData`, and into `wearAsset` in `src/mesh-worker.ts`.
  Pin first: before any change to `src/equip.ts`, write `tests/fixtures/equip-chibi-pin.json` from the unchanged code. It holds the `resolveEquip` output for one declaration of each socket. It also holds a mirrored `pair`, a mirrored `copy`, a `frame: 'body'`, a `twoHanded`, and a `displayOnly` case.
  Red: `tests/equip-pack.test.ts`.
  Normal cases (chibi): `CHIBI_SOCKET_TABLE` equals `{ joints: BASE_JOINTS, sockets: SOCKETS }`. `resolveEquip` gives the pinned output byte for byte, with and without the table argument.
  Normal cases (Riven): `socketTableOf` for `riven-lands` returns the table of `packs/riven-lands/sockets.ts`. That table has the socket names of `SOCKETS`, and the bone of each socket exists in the Riven base skeleton. Its joints equal the Riven base joints within 1e-6 m. A head piece resolved with it sits at the Riven head socket, not at y 0.675.
  Normal cases (scales): `validateEquip` with the Riven table passes 1.25 for `chest`. It throws on 2 and lists the allowed values. The chibi table still passes 2 and throws on 1.25.
  Normal cases (workers): with `FORGE_WORKERS=1` and with `FORGE_WORKERS=2`, `./forge render avatar-base --wear iron-helmet --pack riven-lands --fast` places the worn helmet at the Riven head socket. The `helm` and `helm-gold` bounds of the two runs match the Riven head bounds within 0.005 m in x, y, and z. The two runs give the same bounds.
  Edge cases (workers): a worker that builds the base without the table places the helmet at the chibi height and fails this check. A `--wear` build of a non-equip asset does not load a table.
  Edge cases (pack): A non-default pack without `sockets.ts` throws the text `Source pack '<id>' has no sockets.ts at packs/<id>/sockets.ts.`. The default pack never loads a `sockets.ts`. A non-equip asset of a non-default pack (`pack-smoke`) builds without loading `sockets.ts`.
  Edge cases (table): A table with a missing socket, an unknown socket, or a socket bone without a joint throws and names it. `jointOf('hand.R', table)` mirrors `hand.L`. A bone that is not in the table throws the text `No joint position for bone '<bone>'.`.
  Command check: `./forge check iron-helmet` and `./forge check avatar-base` (no `--pack`) print the same text as before the change.
- [ ] Task: Complete `packs/riven-lands/fit.md`. Write the display scale and anchor table on the new measures. Give each socket of `SOCKETS` one row, with its equipment classes. Add the Riven fit-scale list.
  Files: create `tests/riven-fit-anchors.test.ts`. Change `packs/riven-lands/fit.md`. The columns of the table are `Socket`, `Classes`, `Display scale`, `Fit shape`, `Anchor bone`, `Worn scales`, and `Measured reason`.
  Red: `tests/riven-fit-anchors.test.ts`.
  Normal cases: The table has one row for each socket name of `SOCKETS`. The anchor bone and the worn scales of each row equal `packs/riven-lands/sockets.ts`. Each head radius, the hip joint, the ankle joint, and the torso revolve profile equal `RIVEN` and the built base within 1e-6 m. Each 2x class has display scale 1.25, the Chibi scale divided by 1.6 and rounded to 0.05. Each 1x class keeps display scale 1. The grip rows keep the exact hand fit 1/0.72. `validateEquip` passes each listed scale for its socket within the 0.5 percent tolerance of `src/equip.ts`:187.
  Edge cases: A socket without a row fails and names the socket. A row with a worn scale that `sockets.ts` does not hold fails and names it. An extra row with an unknown socket fails. A head row with display scale 0.65 fails at `validateEquip`. A grip row with display scale 1.40 fails at `validateEquip`. A fixture that changes one head radius inside the Measures range fails the direct comparison and names the radius. The overall-proportion ranges still pass on that fixture.
- [ ] Task: Port one chest piece and one helmet from the Chibi Quest equipment as the fit proof: `leather-armor` and `iron-helmet`. Build each worn piece around the Riven body that it covers (`docs/equipment-fit.md`, Rules that the reworks found). `./forge check <piece> --pack riven-lands` exits 0 and prints `fit     ok:` as its last line.
  Files: create `packs/riven-lands/assets/leather-armor.ts`, `packs/riven-lands/assets/iron-helmet.ts`, and `tests/riven-fit-proof.test.ts`.
  Red: `tests/riven-fit-proof.test.ts`.
  Normal cases: `checkEquip` of each piece on the Riven base with the Riven table returns `ok`. The `fitScale` of each piece is in the Riven list. The show-through share, the gap, and the floor lie inside the limits of `src/equip-check.ts` (2 percent of the points, 0.02 m, and 0.01 m). The slot and the `hides` of each piece equal those of the Chibi Quest piece.
  Edge cases: A Riven chest piece declared with `fitScale: 2` fails at `validateEquip` and lists the allowed values. The helmet hides the base `hair` body in `wearAsset`. The worn piece names no bone that the Riven base lacks.
  Command check: `./forge check leather-armor --pack riven-lands` and `./forge check iron-helmet --pack riven-lands` each exit 0.
- [ ] Task: Write `packs/riven-lands/PORTING.md` with the three routes and the transfer table (spec FR-7), and write the port check `portParity`.
  Files: create `packs/riven-lands/PORTING.md`, `tests/helpers/port-parity.ts`, and `tests/riven-port-parity.test.ts`.
  Red: `tests/riven-port-parity.test.ts`.
  Normal cases: The Chibi Quest `avatar-base` and the Riven `avatar-base` give no difference. A source pair with a listed omission or a listed extra bone gives no difference.
  Edge cases: A missing body fails and names it. A changed rigid bone fails and names the body. An extra bone that no list names fails and names the bone. A missing clip and a changed loop flag each fail and name the clip.
  Edge cases (names): A renamed slot without a slot map fails and names the slot. A renamed option fails and names the option. A changed preset pick fails and names the preset. A different `equip` slot fails.
  Note: Phase 4 proves the recipe on the knight (Route A) and the goblin warrior (Route B). Each build adds what it finds to `PORTING.md`. `scripts/part-check.mjs` and `scripts/mesh-same.mjs` stay the refactor checks inside the pack.

## Phase 4: Style proofs and review

- [ ] Task: Build the knight on the base (Route A): `packs/riven-lands/assets/knight.ts` and its Riven parts under `packs/riven-lands/assets/parts/`.
  Files: create the knight source, the parts that the knight needs (helm, feathers, armor, sword, and shield), and `tests/riven-knight.test.ts`.
  Red: `tests/riven-knight.test.ts`.
  Normal cases: `portParity` of the Chibi Quest knight and the Riven knight gives no difference when the call lists exactly these proposed exceptions: omit the bone `plume`; add the bones `knife.L` and `knife.R`; add the clips `rest`, `cheer`, and `cast`; change the rigid bone of the `feathers` body from `plume` to `head`; rename the slot `clothing` to `cloth`. Each listed exception passes on its own. The clip names include idle, walk, run, attack, attack2, hit, death, and victory.
  Normal cases (names): The preset names are royal, warden, and champion, with the option names of the Chibi Quest knight. The bone names equal those of the Riven base. The feathers body is rigid on `head`. The joints `hips`, `head`, and `ankle` equal those of `RIVEN`.
  Edge cases: Any difference outside that list fails and names the difference. An extra bone, an extra clip, a different rigid binding, and a renamed slot each fail. The source builds without a `Duplicate animation` error. A missing `attack2` fails and names it. A renamed preset option fails and names it.
  Note: spec FR-8 proposes the exceptions to the owner. Do not add an exception without the owner decision.
  Command check: `./forge check knight --pack riven-lands` exits 0. It prints `ground  ok` and a clip block with `result  ok`. `./forge render knight --pack riven-lands --fast` prints no `warning:` line.
- [ ] Task: Build the Riven goblin kind (Route B) and the goblin warrior from its turnaround (`reference-designs/riven-goblin-warrior-20260925/`): `packs/riven-lands/assets/parts/goblin-kind.ts` and `packs/riven-lands/assets/goblin-warrior.ts`.
  Files: create the two sources and `tests/riven-goblin.test.ts`.
  Red: `tests/riven-goblin.test.ts`.
  Normal cases: `portParity` of the Chibi Quest goblin warrior and the Riven goblin warrior gives no difference. The bone names are the shared humanoid bones plus `ear.L`, `ear.R`, `knot`, and `dagger`. The clip names are idle, walk, run, attack, hit, death, and taunt.
  Normal cases (names): The slots are eyes, skin, clothing, and scarf. The presets are bog, cave, and raider. The built height lies in 1.3 to 1.65 m.
  Edge cases: A missing `knot` fails and names it. `git diff` of `assets/parts/goblin-kind.ts` and `assets/goblin-warrior.ts` is empty. The `shin.L` and `shin.R` bones have a `split` above 0.
  Command check: `./forge check goblin-warrior --pack riven-lands` exits 0. It prints `ground  ok` and a clip block with `result  ok`. `./forge render goblin-warrior --pack riven-lands --fast` prints no `warning:` line.
- [ ] Task: Run the independent review of the base, the knight, and the goblin warrior (gate G5, bar 7.5). Rework until each reaches the bar or three reviews are done.
  Process: run `./forge all <name> --pack riven-lands` for each name, one textured build at a time. Make the cards with `python3 scripts/review-cards.py <out-dir> avatar-base knight goblin-warrior --pack riven-lands`.
  Process (review): a vision reviewer rates the cards on the route of `spec.md` (Review gates). The reviewer reads the brief `measure/tracks/asset_review_audit_20261005/reviewer-brief.md`. Save the reviewer JSON of each round as `measure/runs/riven_base_character_20261009/review-<name>-r<n>.json`.
  Process (brief override): "Mockup match" compares the built asset with its named identity reference, not with a mockup. A card without a mockup shows the "no mockup" panel (`scripts/review-cards.py`:79-86). The knight identity reference is `docs/hero-mockups/knight_001.jpg`. The goblin warrior identity reference is `reference-designs/riven-goblin-warrior-20260925/`. The Riven style reference is `reference-designs/riven-base-mockups-20261216/c-sheet-try1.png`. "Proportion and appeal" scores the base against the Measures table of `spec.md` and the Riven style cues, not chibi appeal. The bar of 7.5 stays.
  Process (record): record each round with `python3 scripts/record-reviews.py <reviewer.json> --pack riven-lands --group "Riven base" --reviewer <route>`.
  Normal case: Each of the three entries in `packs/riven-lands/reviews.json` has `overall` of 7.5 or more and a reviewer route.
  Edge cases: A row below 7.5 gets a rework note and a new round. After three rounds the row goes on the follow-up list in Phase 5 Task 1. The reviewer family differs from the builder family and from MiniMax.
- [ ] Task: Dress the Riven base in the avatar composer with fixtures, and record any composer change that `riven_game_skin_20261009` needs. Building the avatar pack stays out of scope.
  Files: create `tests/apk3d/avatar-compose-riven.test.ts`. Make no change in `src/apk3d/avatar/`.
  Red: `tests/apk3d/avatar-compose-riven.test.ts` builds the Riven base, `leather-armor`, and `iron-helmet` in process, and makes an `AvatarModel` for each. It dresses the base through `composeAvatar`.
  Normal cases: `loadoutErrors` is empty. Each attach bone exists in the Riven base. The world position of the asset point `equip.origin` of each piece lies within 0.005 m of its socket point in the Riven table. A `tints` pair of each starter set resolves through `tintScales` on the Riven `variants` table.
  Edge cases: A piece with an attach bone that the Riven base lacks fails and names the bone. The helmet (`hides: ['hair']`) hides the base `hair` body. A tint option that the Riven base lacks fails and names the option.

## Phase 5: Close

- [ ] Task: Record the measures, the ratings, the evidence paths, and the follow-up list in this plan and in `packs/riven-lands/reviews.json`. Update the Riven Lands roadmap.
  Normal case: This plan names the measured height, head count, build time, and rating of each of the three rows. Each evidence path exists.
  Edge case: A row below the bar after three reviews is on the follow-up list with its last rating.
- [ ] Task: Run `./measure/generate.sh` and `./measure/doctor.sh`.
  Normal case: Both exit 0, and `git status` shows no uncommitted generated file.
