# Riven Lands game skin delivery

Status: parked 2026-12-22 (limit of 2; started 2026-12-22). Phase 1 accepted at 804e340a. Phase 2 starts after the game set. Start gate: the Primary Advantage cutover is complete (cutover 2026-10-14 to 16, last date 2026-10-20; `docs/pack-layout.md`). Owner decisions of 2026-10-09 are in `measure/riven-lands-roadmap.md`. Depends on `riven_base_character_20261009` and `riven_game_set_20261009`. Phase 1 and the code tasks of Phases 2 and 3 can start with the first accepted game set rows. This plan owns execution status.

## Phase 1: Contract [phase_base_sha: b31ae0694bbfc4f2f03a751977ae0ec6114344a6]

- [x] Task: Decide and record the model path rule per pack (default D1: `packs/<pack>/<id>/<version>` for Riven; Chibi Quest keeps its paths) in `docs/pack-layout.md` and `docs/apk3d-cartridge.md`. (5a2d6a4b)
  Evidence: path_rule_failed=0; docs/pack-layout.md, docs/apk3d-cartridge.md
- [x] Task: Add `pack` to the launch context contract and to the model-pack manifest (`src/apk3d/contracts/`); write the contract tests (default `chibi-quest`; no hash field). (9d9a2b19)
  - Contract file: NEW `src/apk3d/contracts/source-pack.ts`, exported through `src/apk3d/contracts/index.ts`; it imports only `zod`.
  - Symbols: `LAUNCH_PACK_IDS`, `launchPackSchema`, `DEFAULT_LAUNCH_PACK`, `launchPackOf`, `readLaunchPack`.
  - Values: exactly `'chibi-quest' | 'riven-lands'`. The default is `'chibi-quest'` when `pack` is absent. Any other value is refused.
  - `modelPackSchema` gets `pack: launchPackSchema.optional()` with no default; `.strict()` and the byte-sum refine stay.
  - `SessionOptions` (`src/apk3d/factory/types.ts`) gets `pack?: LaunchPack`; `SESSION_OPTIONS_DEFAULT` gains no key.
  - Old manifests and launch contexts stay valid: `modelPackJson(modelPackSchema.parse(file))` equals each committed manifest byte for byte; no hash field.
  - `launchAvatarSchema` stays untouched (the monorepo owns it).
  - Drift test: `LAUNCH_PACK_IDS` matches `listKnownPackIds()` and `DEFAULT_LAUNCH_PACK` matches `DEFAULT_PACK_ID` of `src/pack.ts` (`DEFAULT_SOURCE_PACK` is the default manifest record).
  - Red rows: T1-01 to T1-16 of `measure/runs/riven_game_skin_20261009/spec-review-a2914e14.json`.
  Red evidence: 0aaaa270, RED exit 1, 14 failed / 7 passed
  Evidence: 9d9a2b19; GREEN exit 0 (447/447), tsc 53/15/0, mutations M1 to M6 killed
- [x] Task: Record the first game: Labyrinth. (5a2d6a4b)
  Default of 2026-12-22. The owner has not confirmed it. Daniel can change it before Phase 3 Task 2.

  Phase 1 acceptance evidence:
  - Phase 1 acceptance, run 14562, route `opencode-go/glm-5.3#high`, status pass at 804e340ae1fef56acdbc6e5d707c1f913165ab2e. The role gate exited 0.
  - Result: `measure/runs/riven_game_skin_20261009/phase-acceptance-804e340.json`.
  - Follow-up lines (nonblocking, from the result file):
    - N1 [Minor] review-a carried: measure/tracks/riven_game_skin_20261009/plan.md:18 says 'Red rows: T1-01 to T1-16' while the Red file tests/apk3d/source-pack-contract.test.ts and the Red commit 0aaaa270 hold rows T1-01 to T1-17; T1-17 is the documented F21 addition (test-strategy.md:100-102). Wording only; fix in a later records pass.
    - N2 [Minor] review-a carried: docs/apk3d-cartridge.md:498-500 keeps a mid-sentence paragraph split ('It is\nthe `AssetPackManifest` shape with a new `kind`.') left by the path-rule insertion. Cosmetic; fix in a later docs pass.
    - N3 [Minor] acceptance: prettier --check warns on tests/apk3d/source-pack-contract.test.ts (formatting only). The four changed src files and contracts/index.ts are prettier-clean, and the phase criteria (test-strategy.md section 5) name no prettier gate. Fix the formatting in a later pass before the pre-push check.

## Phase 2: Generators and packs

- [ ] Task: Teach the model pack generator the pack: build the eleven runtime packs from `packs/riven-lands/` sources; the budget test runs per pack.
  - Output folder for Riven: `demo/public/packs/<pack>/<id>/<version>/` (D1).
  - Generator scripts in play: `scripts/demo-models.ts`, `scripts/apk3d-models.ts`, `scripts/apk-pack-models.ts`.
  - `tests/apk3d/budget.test.ts`: the folder list, the `root` check, and the version folder check accept the Riven tree; `PACK_VERSIONS` and `packVersion(id)` get a per-pack table.
- [ ] Task: Teach `scripts/apk2d-pack.ts` the pack: build `secondary-riven-2d` and a test that proves one-to-one coverage against `primary-chibi-2d`.
  - 2D pack id: the source pack manifest `spritePackId` (`src/pack.ts`; `secondary-riven-2d` for Riven).
  - Two constants hold `primary-chibi-2d` today: `SPRITE_PACK_ID` (`src/apk3d/contracts/model-pack.ts`) and `PACK_2D` (`src/host/main.ts`, declared at line 44 and used at lines 96, 157, and 159). `PACK_VERSIONS` holds `primary-chibi-2d`.
- [ ] Task: Build the Riven Lands avatar pack with `scripts/rpg-skin.ts --pack riven-lands`; `pack-version.ts` versions it per pack; check the tint mask in the packed GLB.
  - Avatar paths and version: `AVATAR_ROOT` (`src/host/main.ts`), `avatarPackPath` (`src/apk3d/avatar/pack.ts`), `AVATAR_PACK_VERSION` (`src/apk3d/avatar/pack-version.ts`).
  - `scripts/avatar-pack.ts`, `scripts/rpg-skin.ts`, and `scripts/avatar-price.ts` take `--pack`; update the Tools table of `docs/pack-layout.md` (they refuse it today).
  - Decide and record how a saved `catalogVersion` pairs with a pack.

## Phase 3: Host and games

- [ ] Task: Resolve every `loader.get(model(...))` call and every 2D file id through the pack of the launch context; no game names a pack.
- [ ] Task: Run the first game in the Riven Lands skin on the demo page (3D and 2D, desktop and phone QC); fix layout and readability issues at 128 px.
- [ ] Task: Run all 28 games in the Riven Lands skin with `qc/run.mjs`, `--phone`, and `--phone-landscape`; record the QC evidence.
- [ ] Task: Run the avatar bench with the Riven Lands base on the test machine; record fps.

## Phase 4: Release

- [ ] Task: Teach `scripts/apk-release.ts` and `scripts/monorepo-sync.ts` the pack; `--check` reports drift per pack.
  - `--check` gives one drift report per pack (`scripts/apk-release.ts`, `scripts/monorepo-sync.ts`).
- [ ] Task: Hand the release to the monorepo session for `apps/reading-advantage`; record the monorepo commit and the deployment check in `docs/apk-port.md`.

## Phase 5: Close

- [ ] Task: Update this plan, the Riven Lands roadmap, the game roadmap, and `docs/apk-port.md`.
- [ ] Task: Run `./measure/generate.sh` and `./measure/doctor.sh`.

## Open findings before later phases

- F9 (`measure/runs/riven_game_skin_20261009/spec-review-5785b20.json`): the avatar folder rule and the pairing of a saved `catalogVersion` with a launch pack are undecided. Decide both before Phase 2 Task 3. The plan also omits the refusal pinned by `tests/pack-adversarial.test.ts:282-289`.
- F10 (`measure/runs/riven_game_skin_20261009/spec-review-5785b20.json`): most Phase 2 to 4 tasks name no test file, no edge case, and no CLI form, and the Riven folder for `scripts/demo-models.ts` runtime GLBs is open. Refine each phase before its Red.
- F15 (`measure/runs/riven_game_skin_20261009/spec-review-5785b20.json`): fixed in this commit. The plan now names both 2D constants, `SPRITE_PACK_ID` and `PACK_2D`.
- F16 (`measure/runs/riven_game_skin_20261009/spec-review-5785b20.json`): the browser host has no allowed way to read `spritePackId`; `src/pack.ts` imports `node:fs` and the host may import neither it nor a pack JSON. Decide where the mapping lives before Phase 2 Task 2; one option is a map in `source-pack.ts` with a drift test.

