# Riven Lands pack layout (stage 1)

Status: in progress. Start gate: met. The Primary Advantage cutover finished on 2026-10-20.
Evidence: `../advantage-pr/08-strategy/product-strategy-2026-2027.md` line 183.
Evidence: `measure/archive/apk_monorepo_sync_workflow_20261020/plan.md` line 81.
Owner decisions of 2026-10-09 are in `measure/riven-lands-roadmap.md`.
Orchestrator decisions of 2026-12-06 are in `spec.md`.
This plan owns execution status.

## Phase 1: Contract [checkpoint: 0c206f06]

- [x] Task: Record the pack contract in `docs/pack-layout.md`. Make these edits: state the source pack term and the three other pack meanings; state the five-key manifest schema and the built-in default record; state the resolution order `--pack`, `FORGE_PACK`, default; state the output path rule; change the layout tree parts line to `assets/parts/` per pack; state the shared part import forms from FR-4 of `spec.md`. Commit `20e6bf4ae9e075328682cc63292e3c5938433def`. Fix commit `b391f0a5c6912ba457df2b6a4b4dce2d7b8eaa44`. Wording fix 3a69d150.
  - Evidence: commit `20e6bf4ae9e075328682cc63292e3c5938433def` for `docs/pack-layout.md` and `measure/tracks/riven_pack_layout_20261009/spec.md`.
  - Evidence: the file holds the five new sections `Source pack terms`, `Manifest schema`, `Pack resolution`, `Output paths`, and `Parts and imports`.
  - Evidence: every value in the new sections comes from `spec.md`. The file adds no design decision.
  - Evidence: remediation round 3, fix commit `b391f0a5c6912ba457df2b6a4b4dce2d7b8eaa44` for `docs/pack-layout.md` and `spec.md`: the shared import path is `../../../assets/parts/<part>.js` (review-a F1, review-c F4); the document gains the `CLI contract` section with the exact error texts, the thirteen edge cases, the exit codes, and the `pack-paths` JSON (review-c F1); the document gains the `Tools` section with the fourteen tools, the `forge check` command, and the three avatar refusals (review-c F2); the manifest sentence is limited to non-default packs (review-a F8); the layout, inventory, and output exception text is added (review-c F5, F6, F7).
  - Evidence: after the fix commit, DOC-01 to DOC-08 printed no MISSING line and no FAIL line; `order_ok=1`; `tree_parts_lines=2`; exit 0. DOC-07 expects the three-level path.
  - Evidence: PROD-1 printed no path for `git diff --name-only 0d2026f982bdaa833e863ba160773eb32378fb1a..HEAD -- src/pack.ts src/pipeline.ts src/cli/forge.ts tsconfig.json packs measure/scope-map.tsv measure/tools/common.mjs measure/tools/doctor.mjs scripts/part-check.mjs scripts/mesh-same.mjs scripts/review-cards.py scripts/record-reviews.py scripts/set-review.mjs scripts/commit-review-entry.mjs scripts/character-review.mjs scripts/asset-preview.mjs scripts/avatar-pack.ts scripts/avatar-price.ts scripts/rpg-skin.ts`; exit 0.
  - Evidence: `./measure/doctor.sh --structural-only` printed `Measure doctor found no structural errors.`; exit 0.
  - Evidence: `./measure/generate.sh` exit 0, then `node measure/tools/generate.mjs --check` exit 0.
  - Evidence: round 3 commands after the fix commit: PROD-1 printed no path, exit 0; `./measure/generate.sh` exit 0; `./measure/doctor.sh --structural-only` exit 0; `node measure/tools/generate.mjs --check` exit 0.
  - Evidence: F19: FR-2 of `spec.md` names the reserved ids `packs`, `preview`, and `review`. The PACK-09 line of this plan names the same three ids.
  - Evidence: F18: FR-6 of `spec.md` states fourteen tools and the `forge check` command.
  - Evidence: round 4 wording fix `3a69d150cf5c0ebedf40db50cd692a2b8fc7f0e7` for `docs/pack-layout.md` (tools intro and exit-code wording, stage 1 tree, definition error examples). DOC-01 to DOC-08 exit 0 with no MISSING or FAIL line; PROD-1 exit 0, no path; `./measure/generate.sh` exit 0; `./measure/doctor.sh --structural-only` exit 0; `node measure/tools/generate.mjs --check` exit 0.
- [x] Task: Write the Red tests in the new file `tests/pack.test.ts`. The file imports `src/pack.ts` and `src/pipeline.ts`. The file uses a temporary fixture root for resolver cases. The file spawns `./forge` for CLI cases. The cases are: Commit 7d2f246a.
  - PACK-01: the default resolver returns the root paths and `manifestFile` null.
  - PACK-02: a fixture Riven pack returns the `packs/riven-lands/` paths.
  - PACK-03: explicit `chibi-quest` equals the default. The fixture holds an invalid `packs/chibi-quest/pack.json`. The resolver reads no manifest file.
  - PACK-04: `sourcePackOutDir` covers the default folder, the pack folder, and `+wear+capped` suffix names.
  - PACK-05: `FORGE_PACK` only selects the environment pack.
  - PACK-06: `--pack` wins over `FORGE_PACK`.
  - PACK-07: an unknown id gives the exact unknown pack message.
  - PACK-08: unsafe ids fail. The values are `../x`, `a/b`, `UPPER`, `a.b`, and the empty string.
  - PACK-09: the ids `packs`, `preview`, and `review` fail as reserved.
  - PACK-10: the id `rogue` fails as an unknown pack. An asset file `rogue.ts` exists in the fixture.
  - PACK-11: a pack folder without `pack.json` fails with the no-manifest message.
  - PACK-12: invalid JSON in `pack.json` fails with the invalid manifest message.
  - PACK-13: schema failures fail. The subcases are an unknown key, a missing key, a bad audience, a bad sprite pack id, and an empty base character.
  - PACK-14: a manifest id that differs from the folder fails. The message names both ids.
  - PACK-15: a valid pack without an assets folder gives `listAssets` an empty list. `assetPath` gives the pack error text.
  - PACK-16: `./forge render ../evil --pack BAD` exits 1. Stderr shows the pack message. No build starts.
  - PACK-17: `./forge pack-paths` prints the default JSON. `./forge pack-paths --pack riven-lands` prints the pack JSON. An extra positional exits 1. An unknown pack exits 1 and prints no stdout.
  - PACK-18: `removeFlatFolder` removes the default flat folder. The same function removes the pack flat folder. The function keeps a folder with a wrong parent. The function keeps a symlink flat folder.
  - PACK-19: `assetPath` keeps the exact default error text. `checkDefinition` names `packs/riven-lands/assets/pack-smoke.ts` for a pack.
  - PACK-20: `listKnownPackIds` returns `chibi-quest` first. The function returns sorted fixture pack ids after the default.
  - Evidence: commit `7d2f246ab452ddc0d3f91a754e0165d98a8acced` for `tests/pack.test.ts`.
  - Evidence: phase base `0d2026f982bdaa833e863ba160773eb32378fb1a`.
  - Evidence: `Test Files  1 failed (1)` and `Tests  59 failed | 2 passed (61)`.
  - Evidence: `rows_total=61` and `pack_ids_failing=20`.
  - Evidence: the two passed rows are PACK-19a and PACK-19b.
  - Evidence: SHA-256 `94a860298e549b3f96b4f9836220afbadbcc87b5c495551fa71d35cd2257bedb` for `tests/pack.test.ts`.
  - Evidence: typecheck prints `pack_test_errors=0`.
- [x] Task: Write the Red measure tests in `measure/tests/measure-tools.node.mjs`. The tests reuse the present `fixture()` helper. The tests write a `measure/scope-map.tsv` file in the fixture root. The cases are: Commit 3a738aef.
  - MT-01: a five-column header parses. Each row object carries `pack` `chibi-quest`.
  - MT-02: the old four-column header gives the five-column header error.
  - MT-03: a row with an empty pack value gives the five-values error.
  - MT-04: the doctor rejects a duplicate kind, source id, and pack row. The doctor accepts the same source id in a second pack with a manifest file present.
  - MT-05: the inventory counts a fixture Riven pack. The Riven entry is `{asset_sources: 1, scene_sources: 0, by_family: {}}`. The fixture asset appears in `asset_sources` with `family` null.
  - Evidence: commit `3a738aef6ad283cbd65c9dda3d39cbf864b6c2f1` for `measure/tests/measure-tools.node.mjs`.
  - Evidence: `tests 16`, `pass 7`, `fail 9`, `skipped 0` and `todo 0`.
  - Evidence: `mt_ids_failing=6`.
  - Evidence: SHA-256 `092eba510f0fe4fbae58cbe4e4475e3f9a9b7f6675106784579b954bb830f127` for `measure/tests/measure-tools.node.mjs`.
- Note: Phase 1 ends with the new tests failing. The failure is the Red phase of Measure. Phase 2 turns the tests green. No project gate runs at the Phase 1 boundary.
  - Evidence: RED_TEST_COMMAND printed `vitest_exit=1 measure_exit=1`.

## Phase 2: Implement

- Note: Phase 2 carries two findings of Review A of Phase 1 (`review-a-f026a198.json`, accepted in `review-a-0c206f06.json`). F5: PACK-16 proves only that no output appears, so Phase 2 proves independently that the pack resolves before any build or server starts. F6: 51 PACK rows failed at the import of `src/pack.ts`, so Phase 2 shows that each of them passes by assertion, not by import.
- [x] Task: Save the rogue baseline before any `src/` edit. Run `./forge render rogue --fast`. Run `node scripts/part-check.mjs save rogue`. The baseline lands in `out/_part-baseline/rogue/`. Commit d7a708f6.
  - Evidence: `phase_base_sha=afa3691fbf277f931f6a559900c149c9a76997a3`, `role_base_sha=d7a708f6f1921ff0783d91965ac6a8dc7baee14e`. `git merge-base --is-ancestor` of the Red commit `7d2f246a` and of `phase_base_sha` against HEAD both exit 0.
  - Evidence: `out/` is git-ignored, so the baseline adds no tracked file. The commit above is the HEAD that the baseline was built on. No `src/` file differed from it.
  - Evidence: `owned_dirty=0 baseline_files=6 baseline_fresh=1 baseline_fast=1`. The six files are `render.png`, `rogue.glb`, and `views/{back,front,side,three-quarter}.png`. `./forge render rogue --fast` printed `texture  none (vertex colors)` and `render   out/rogue/render.png (1979 ms)`. `part-check save` printed `saved 6 files to out/_part-baseline/rogue`; `rb_exit=0`.
  - Evidence: the first two render runs failed with `Could not create a WebGL context`. Cause: `DISPLAY=:0` made the headless browser try the X server (`Authorization required`). The run that passed used `unset DISPLAY` inside the heavy-run command. No source file changed.
  - Evidence: control outputs for HELP-1, CLI-1, and LIST-1 saved before any edit: `/tmp/opencode/riven-p2-help-before.txt` (exit 0), `/tmp/opencode/riven-p2-check-before.txt` (`FORGE_SLOTS=0 ./forge check rogue`, exit 0, 17 lines), `/tmp/opencode/riven-p2-list-before.txt` (1027 lines).
  - Evidence: Red command before any `src/` edit printed `vitest_exit=1 measure_exit=1`, `Tests  59 failed | 2 passed (61)`, `ℹ tests 16`, `ℹ pass 7`, `ℹ fail 9`, `ℹ skipped 0`, `ℹ todo 0`. The JSON run tagged `red` printed `rows=61 red_import_fail=51 red_assert_fail=8 red_other_fail=0 passed=2` (`/tmp/opencode/riven-p2-red.json`).
  - Evidence: `TSC_RUN` tagged `before`: `tsc_exit=2 tsc_errors_before=53 tsc_owned_before=0` (`/tmp/opencode/riven-p2-tsc-before.txt`). The strategy measured 55 at `06d15c4d`; foreign commits changed the count.
  - Evidence: SHA-256 `94a860298e549b3f96b4f9836220afbadbcc87b5c495551fa71d35cd2257bedb` for `tests/pack.test.ts` and `092eba510f0fe4fbae58cbe4e4475e3f9a9b7f6675106784579b954bb830f127` for `measure/tests/measure-tools.node.mjs`, both before the first edit.
- [x] Task: Create `src/pack.ts`. The file exports each symbol in FR-2 of `spec.md`. The file holds the zod schema with `.strict()`. The file holds `removeFlatFolder` moved from `src/cli/forge.ts`. The file keeps the present flat-folder guard logic. Commit f5dc0bce.
  - Evidence: `runtime_exports=12`, `type_exports=2 strict_calls=1`, `rff_diff_lines=0` (the body differs from the body at `phase_base_sha` by the `export` keyword only; no local variable was renamed), `cyc_lines=0`, `root_fallback=1`.
  - Evidence: after the task, `tests/pack.test.ts` printed `Tests  12 failed | 49 passed (61)`. The failing rows are PACK-15, 15b, 16, 16b, 17a to 17f, 19c, and 19d. This equals the strategy checkpoint prediction for task 2.
  - Evidence: design note. The JSON syntax message of `JSON.parse` is not echoed. The text names the line and column only, because a `pack.json` link to another file would print the first bytes of that file.
- [x] Task: Change `src/pipeline.ts`. The file imports `REPO_ROOT` from `./pack.js`. The file keeps the exports `ROOT`, `ASSET_DIR`, and `OUT_DIR`. The file deletes the private `findRoot`. The file gives `listAssets`, `assetPath`, and `checkDefinition` the pack argument from FR-2. Commit 6b3c472d.
  - Evidence: `pipe_findroot=0 pipe_exports=3`. `list_diff=0` (the default `./forge list` equals the sorted non-underscore `assets/*.ts` names, before the CLI task).
  - Evidence: after the task, `tests/pack.test.ts` printed `Tests  8 failed | 53 passed (61)`. The failing rows are PACK-16, 16b, and 17a to 17f. This equals the strategy checkpoint prediction for task 3.
- [x] Task: Change `src/cli/forge.ts`. Add `pack: { type: 'string' }` to `parseArgs`. Add one HELP line for `--pack`. Add one HELP line for `pack-paths`. Resolve the pack before `assetPath` and before server creation. Handle `pack-paths` before the asset name check. Pass the pack to `listAssets`, `assetPath`, the wear lookups, and the `avatar-base` lookup. Build the output folder with `sourcePackOutDir`. Pass `pack.outDir` to `removeFlatFolder`. Delete the local `removeFlatFolder` copy. Watch `pack.assetsDir` in watch mode. Keep the explicit `--out` and `--into` behaviour unchanged. Commit 237bd448.
  - Evidence: F5-a printed `line_resolve=193 line_list=195 line_asset=210 line_server=234` and `order_ok=1`. The negative control on `git show` of the phase base file printed `line_resolve= line_list=173 line_asset=185 line_server=209` and `order_ok=0`.
  - Evidence: `check_diff=0` (`FORGE_SLOTS=0 ./forge check rogue` printed the same bytes as before the edit, exit 0). `help_added=2 help_removed=0 help_pack_default=1`. `avatar_base_pack_arg=1`. `list_diff=0` after the CLI task. `rff_diff_lines=0` after prettier. `sr1_env_readers=src/pack.ts`, no `function findRoot` line in `src/pipeline.ts`, no `function removeFlatFolder` line in `src/cli/forge.ts`, `sr1_pack_defs=1`.
  - Evidence: `./forge pack-paths` printed the nine-key default JSON and exit 0. `./forge pack-paths --pack nope` printed `Unknown source pack 'nope'. Known packs: chibi-quest.` and exit 1 (the Riven folder does not exist yet). `./forge pack-paths x` printed `pack-paths takes no asset name.` and exit 1.
  - Evidence: after the task, `tests/pack.test.ts` printed `Tests  5 failed | 56 passed (61)`. The failing rows are PACK-16b, 17b, 17c, 17e, and 17f. This equals the strategy checkpoint prediction for task 4.
  - Evidence: design note. The unknown command check runs before the pack resolution, and the pack resolution runs before the `list` and `pack-paths` branches (F20). `src/pack.ts` was reformatted with prettier in the same commit; the `removeFlatFolder` body did not change.
- [x] Task: Change `tsconfig.json`. Add `packs` to the include list after `scenes`. The new list is `src`, `assets`, `scenes`, `packs`, `tests`, `bench/*.ts`, `vite.config.ts`, `vitest.config.ts`. Commit 18b6d376.
  - Evidence: SC-4 printed `tsconfig_include_ok=1 compiler_options_same=1`; exit 0. The typecheck of the new include is in task 10.
- [x] Task: Create the scaffold files under `packs/riven-lands/`. Create `pack.json` with the exact FR-1 content. Create empty `.gitkeep` files in `assets/`, `assets/parts/`, `scenes/`, and `mockups/`. Create `reviews.json` with `{}` plus one newline. Create `avatar-catalog.tsv` with the default header line plus one newline. Create the `fit.md` stub from FR-1. Create `reference-designs/README.md` with relative links to `docs/hamlet-mockups/riven-lands-v2.png` and `reference-designs/riven-goblin-warrior-20260925/README.md`. Commit ae5ef9ab.
  - Evidence: SC-1 printed `sc1_missing=0`; exit 0. SC-3 printed `link_targets=2 mockup_link=1 goblin_link=1` and no `MISSING LINK` line. `./forge pack-paths --pack riven-lands` now resolves the pack.
  - Evidence: after the task, `tests/pack.test.ts` printed `Tests  1 failed | 60 passed (61)`. The failing row is PACK-17f. This equals the strategy checkpoint prediction for task 6.
- [x] Task: Create `packs/riven-lands/assets/pack-smoke.ts`. The source follows the FR-1 box rules. Run `./forge list --pack riven-lands`. Run `./forge render pack-smoke --pack riven-lands --fast`. Expect `pack-smoke.glb`, `render.png`, and `stats.json` under `out/riven-lands/pack-smoke/`. Commit 827ccc7c.
  - Evidence: `./forge list --pack riven-lands` printed `pack-smoke` only; exit 0. `./forge render pack-smoke --pack riven-lands --fast` printed `pack-smoke: 28 triangles, 0.4 x 0.4 x 0.4 m` and `render   out/riven-lands/pack-smoke/render.png`; `render_exit=0` (the run used `unset DISPLAY`, see task 1).
  - Evidence: SC-2 printed `sc2_ok=1`; exit 0. The folder `out/riven-lands/pack-smoke/` holds `pack-smoke.glb` (1808 bytes), `render.png` (330380 bytes), `stats.json`, and `views/`.
  - Evidence: CLI-3 printed `wear_exit=1 wear_pack_text=1` for `FORGE_SLOTS=0 ./forge build pack-smoke --pack riven-lands --wear nopiece --fast`. The folder `out/riven-lands/` held `pack-smoke` only afterward.
  - Evidence: `tests/pack.test.ts` printed `Test Files  1 passed (1)` and `Tests  61 passed (61)`. This equals the strategy checkpoint prediction for task 7.
- [x] Task: Add the `pack` column. Change `measure/scope-map.tsv` header and each row. Change `readScopeMap` and `mapForId` and `facts` in `measure/tools/common.mjs`. Change `scopeMapErrors` in `measure/tools/doctor.mjs`. Change no line in `measure/generate.sh`. Change no line in `measure/tools/generate.mjs`. Run `./measure/generate.sh`. Commit ed6b839e.
  - Evidence: INV-1 printed `inv1_ok=1 scope_rows=956 scope_bad_width=0`; exit 0. INV-2 printed `inv2_ok=1 default_asset_sources=1027 dir_assets=1027 default_scene_sources=130 dir_scenes=130`; exit 0. SM-1 printed `scope_readers=2`.
  - Evidence: `node --test measure/tests/measure-tools.node.mjs` printed `ℹ tests 16`, `ℹ pass 16`, `ℹ fail 0`, `ℹ skipped 0`, `ℹ todo 0`.
  - Evidence: `./measure/generate.sh` exit 0 (`Generated 4 Measure facts.`). `node measure/tools/generate.mjs --check` exit 0. `./measure/doctor.sh --structural-only` exit 0 (`Measure doctor found no structural errors.`). The commit holds `measure/generated/asset-inventory.json` only; `measure/generated/status.md` counts plan tasks, so the closeout commit regenerates it.
  - Evidence: design note. The default pack keeps the `asset_sources` list scope of before (every `.ts` file under `assets/`, parts included). The counts in `source_pack_counts` exclude `parts/` and `_` names. A folder `packs/<id>/` counts only with a `pack.json`; the doctor and `facts` read no manifest content.
- [x] Task: Give the in-scope tools the `--pack` option from FR-6. Call `./forge pack-paths` in each tool. Pass `--pack` only when the user passes `--pack`. Inherit the environment in the subprocess. Edit `scripts/part-check.mjs`, `scripts/mesh-same.mjs`, `scripts/review-cards.py`, `scripts/record-reviews.py`, `scripts/set-review.mjs`, `scripts/commit-review-entry.mjs`, `scripts/character-review.mjs`, and `scripts/asset-preview.mjs`. Add the exit 2 refusal guard to `scripts/avatar-pack.ts`, `scripts/avatar-price.ts`, and `scripts/rpg-skin.ts`. Change no line in `scripts/proportion-check.mjs`, `scripts/preset-colour-check.mjs`, or `scripts/typecheck-asset.mjs`. Commit f551c047.
  - Evidence: INJ-1 printed six lines with `exit=1 inj_text=1` (part-check, mesh-same, review-cards, record-reviews, set-review, commit-review-entry) and `inj_file=0`. The staged diff stayed empty.
  - Evidence: INH-1 printed `inh_env_exit=1 inh_env_text=1 inh_default_text=1`. DEF-1 printed `pack_paths_calls=8 shell_string_calls=0`.
  - Evidence: G-1 to G-3 printed `tool=scripts/avatar-pack.ts exit=2 refusal=1`, `tool=scripts/avatar-price.ts exit=2 refusal=1`, and `tool=scripts/rpg-skin.ts exit=2 refusal=1`. The guard is the first statement after the imports, so no run writes a file. `git diff --name-only` for `scripts/proportion-check.mjs`, `scripts/preset-colour-check.mjs`, and `scripts/typecheck-asset.mjs` printed no path.
  - Evidence: smoke runs on the real pack, run outside the Phase 3 cases: `node scripts/part-check.mjs save pack-smoke --pack riven-lands` printed `saved 6 files to out/_part-baseline/riven-lands/pack-smoke`, and `compare` printed `result PASS`, exit 0. `node scripts/mesh-same.mjs pack-smoke --pack riven-lands` printed `SAME pack-smoke: 28 triangles, 1 bodies, identical GLB data`, exit 0, and left no `tmp-mesh` file. `node scripts/character-review.mjs --pack riven-lands` wrote `out/riven-lands/review/` (`0 characters` with the empty ratings file, `1 characters` and `pack-smoke` in `data.js` after one entry). `set-review.mjs` and `record-reviews.py` with `--pack riven-lands` changed `packs/riven-lands/reviews.json` only and left `docs/character-reviews.json` byte-equal; no lock folder stayed. The file was set back to `{}` plus one newline after each run (`git status --short packs` printed nothing). `scripts/asset-preview.mjs` got `node --check` only, because the run rewrites `out/preview/` (INJ-1 rule). `scripts/review-cards.py` ran as far as the missing `sprites/preview.png` of the pack folder, which `pack-smoke` has not built.
  - Evidence: design note. Each tool holds its own `pack-paths` call in the argument-array form; no shared helper file exists, so DEF-1 can count the call in each script. A non-JSON stdout of `pack-paths` (the `FORGE_DEBUG=1` case, ADV-9) makes the tool print the raw stdout and exit 1. `commit-review-entry.mjs` now prints a usage line and exits 2 when no name is given (it staged nothing before).
- [~] Task: Run the Phase 1 tests to green. Run `node node_modules/vitest/vitest.mjs run tests/pack.test.ts --maxWorkers=1`. Run `node --test measure/tests/measure-tools.node.mjs`. Run `pnpm typecheck`.

## Phase 3: Verify and close

- [ ] Task: Check rogue stays unchanged. Run `./forge render rogue --fast`. Run `node scripts/part-check.mjs compare rogue`. Expect PASS and exit 0.
- [ ] Task: Run the project gates. Run `node node_modules/vitest/vitest.mjs run --maxWorkers=1`. Run `pnpm typecheck`. Run `node --test measure/tests/measure-tools.node.mjs`.
- [ ] Task: Run the tool and manual cases. The cases are:
  - TM-01: run `./forge sprites pack-smoke --pack riven-lands --fast`. Run `node scripts/part-check.mjs save pack-smoke --pack riven-lands`. Run `node scripts/part-check.mjs compare pack-smoke --pack riven-lands`. Expect PASS.
  - TM-02: run `node scripts/mesh-same.mjs pack-smoke --pack riven-lands`. Run the case after the Phase 2 commit. Expect SAME and exit 0.
  - TM-03: run `./forge all pack-smoke --pack riven-lands`. Run `python3 scripts/review-cards.py out/review-cards pack-smoke --pack riven-lands`. Expect `out/review-cards/pack-smoke.png`.
  - TM-04: write one ratings entry file under `/tmp/opencode/`. Run `python3 scripts/record-reviews.py <file> --pack riven-lands`. Expect a changed Riven `reviews.json`. Expect no change in `docs/character-reviews.json`.
  - TM-05: write one entry file under `/tmp/opencode/`. Run `node scripts/set-review.mjs pack-smoke <file> --pack riven-lands`. Expect the Riven entry and no lock folder.
  - TM-06: run `node scripts/commit-review-entry.mjs pack-smoke --pack riven-lands`. Expect a staged diff for `packs/riven-lands/reviews.json` only. Unstage the file with `git restore --staged packs/riven-lands/reviews.json`.
  - TM-07: run `node scripts/character-review.mjs --pack riven-lands`. Expect exit 0. Expect `pack-smoke` in `out/riven-lands/review/data.js`.
  - TM-08: run `node scripts/asset-preview.mjs --pack riven-lands`. Expect exit 0. Expect `pack-smoke` in `out/preview/data.js`.
  - PACK-E10: write `out/riven-lands/pack-smoke/flat/stale.png`. Run `./forge render pack-smoke --pack riven-lands --fast --bg none --flat`. Expect no `stale.png` file.
  - PACK-E12: start `./forge render pack-smoke --pack riven-lands --fast --watch`. Touch `packs/riven-lands/assets/pack-smoke.ts`. Expect one rebuild line. Stop the command with Ctrl+C.
  - Run `./forge check pack-smoke --pack riven-lands`. Expect exit 0.
  - Restore `packs/riven-lands/reviews.json` to `{}` plus one newline after TM-04 to TM-06.
- [ ] Task: Close the rename track tasks in `measure/tracks/repo_rename_advantage_forge_20261002/plan.md`. Mark Phase 5 task 1 done. Record the Phase 2 commit sha as the result. Mark Phase 5 task 2 done. Record `docs/pack-layout.md` as the result. Leave Phase 5 task 3 open. Add a defer note to task 3 that points to the `[b]` line below. Change no metadata file of that track. That track stays shelved until the PM closes it.
- [ ] Task: Record the link evidence. Run `readlink /home/daniebo/Desktop/fantasy-asset-forge`. Run `pgrep -af fantasy-asset-forge`. Run `grep -rn fantasy-asset-forge src scripts tests`. Expect no code line that reads the link. Search `../advantage-pr` for the old absolute path. Record the six files below in the task evidence. The files are `assets/images/games/fantasy-asset-forge/README.md`, `03-products/fantasy-asset-forge.md`, `99-archive/grok-bot-team-regular-work-2026-10-17.md`, `00-sources/REPOS.md`, `.drafts/2026-10-05-workbooks-forge-sync/fantasy-asset-forge.md`, and `measure/runs/pm-briefs/2026-11-02-archive-sessions-timer.md`. Open one Google Task for Daniel. The task title names the link removal. The task body holds the exact command from the `[b]` line. The task holds a Drive link to the evidence. Write the Google Task id into the `[b]` line. Send the PM orchestrator session one note. The note holds the what, the why, the done-when, and the date needed.
- [b] Task: Remove the `../fantasy-asset-forge` compatibility link. deferred:deletion Task <id>. Exact command: `rm /home/daniebo/Desktop/fantasy-asset-forge`. The command has no trailing slash. The command removes the link only.
- [ ] Task: Update the three documents. Change the status text in `docs/pack-layout.md` to stage 1 done. Record the cutover date 2026-10-20 in `docs/pack-layout.md`. Update the Status section in `measure/riven-lands-roadmap.md`. Add the `--pack` and `pack-paths` lines to the loop section of `AGENTS.md`.
- [ ] Task: Run `./measure/generate.sh` and `./measure/doctor.sh`. Commit the generated files. Close the track with the `[b]` line open.
