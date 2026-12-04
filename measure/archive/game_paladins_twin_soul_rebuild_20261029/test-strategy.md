# Test strategy: rebuild Paladin's Twin Soul as a chapel shooter

Track: `game_paladins_twin_soul_rebuild_20261029`.
Phases: P1 "Phase 1: Rules core" (closed) and P2 "Phase 2: Views" (open).
Phase 1 strategy base: `bc75ba0a` (the track-opening commit).
Phase 2 refresh: 2026-12-02, role base `4b73211c4fd376a5fe7c8a6637197848851b2ed3`.

Sections 1 to 10 are the Phase 1 strategy. They stay as the record of rows T1 to T15 and
mutations M1 to M45. Sections 11 to 24 are the Phase 2 strategy. Read section 11 first.

## 1. Scope and the phase base

- Phase 1 changes the rules core, the QC bot, and the view driver. It has no browser surface.
- The old views stay on the battle stage in Phase 1. Green makes only the smallest view edits that
  keep the type check clean.
- The orchestrator captures `phase_base_sha` after the commit of this file. The value is the
  commit that adds this file: `git log -1 --format=%H -- measure/tracks/game_paladins_twin_soul_rebuild_20261029/test-strategy.md`.
  Capture it before the Red task starts. Do not use `bc75ba0a` as the phase base.

## 2. Gate commands (exact text from plan.md)

| Gate | Command | Pass condition |
| --- | --- | --- |
| `RED_TEST_COMMAND` (P1) | `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run tests/games/paladins-twin-soul --maxWorkers=1'` | Exit 1. Each new row in section 4 fails by name (section 6). |
| `GREEN_TEST_COMMAND` (P1) | The same command. | Exit 0. 0 failed tests. The test count is not below the Red count. |
| `TYPE_CHECK_COMMAND` | `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 600 node node_modules/typescript/bin/tsc --noEmit'` | 0 errors in `src/games/paladins-twin-soul/`. The total is not above the baseline (section 3). |
| `VIEW_TEST_COMMAND` (P2) | `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 600 node_modules/.bin/vitest run tests/games/paladins-twin-soul tests/apk3d/pack-bindings.test.ts tests/apk3d/budget.test.ts --maxWorkers=1'` | Phase 2 aggregate. Sections 18 and 19 give the role gates and the timeout protocol. |

- Exit code 75 means hold. Record `lock wait over 600 s` and stop the run.
- Run no `tsc` and no `vitest` outside `heavy-run.sh`. One heavy job runs at a time.
- Phase 1 closeout gate: `GREEN_TEST_COMMAND` exit 0, then `TYPE_CHECK_COMMAND` within the
  baseline, then the static check in section 7. Record each exit code and each count in plan.md.

## 3. Baselines

### Type-check baseline

The strategy role ran `TYPE_CHECK_COMMAND` once on 2026-10-29 at HEAD `dde11f04`. The working
tree held uncommitted edits of other sessions.

- Exit code: 2.
- Total errors: 31.
- Owned errors (`src/games/paladins-twin-soul/`): 0.
- Files with errors: `assets/airship.ts` (7), `assets/rowboat.ts` (8), `assets/plank.ts` (6),
  `assets/mushroom-cap.ts` (3), `assets/waterskin.ts` (3), `assets/longship.ts` (1),
  `assets/merchant-cart.ts` (1), `assets/wool.ts` (1), `tests/part.test.ts` (1).
- Count rule: lines that match `^[^ ].*error TS[0-9]+`. Parse the labeled integer, not a bare digit.
- Green gate: `Owned errors: 0` and `Total errors:` at or below 31. A rise that comes only from a
  path of another session is not a Phase 1 failure. Green names the path and the owner in plan.md.

### Test baseline before Red

The strategy role ran `RED_TEST_COMMAND` once on the old tests, before Red.

- Exit code: 0.
- Test files passed: 5. Tests passed: 88. Tests failed: 0.
- This is the old battle contract. Red replaces the monster rows, so the Red count can differ.

## 4. Phase 1 test rows (risk-ranked)

The rows bind behaviors. Section 5 gives the default names of the new exports and events. Red can
pick other names. Red then records each name in the header comment of `rules.test.ts`.

Rows marked "assumption" use a default for an open product question. The PM asks Daniel (section 9).

| Id | Risk | File | Statement | Mutations the row must catch |
| --- | --- | --- | --- | --- |
| T1 | high | `rules.test.ts` | No monster. `createTwinSoul(...).state` has no key `monster`, `monsterIndex`, or `heroTurn`. `TWIN_SOUL_EVENT_TYPES` has no `monsterAppeared`, `monsterDefeated`, `heroStrike`, or `monsterStrike`. `import * as core` has no `MONSTER_KINDS`, `monstersOf`, or `HEROES`. A full mixed run (right, wrong, rejected strikes, 3 seeds) emits none of these four types. | M1: keep `monster: null` in the state. M2: keep `heroStrike` in the right-strike events. M3: keep `MONSTER_KINDS` exported. M4: emit `monsterAppeared` only at `start`. |
| T2 | high | `rules.test.ts` | Right strike. The events are `boltFired`, `soulFreed`, `shadesScattered`, then `waveShown` and `captured`, or `victory` after the last word. `twins` grows by 1. `score` grows by `TUNING.pointsPerSoul` (100). `shadesScattered.shades` lists every standing shade except the captor. `targetIndex` grows by 1. The new wave has new shade ids (`w2s*`). | M5: `twins` does not grow. M6: the scatter list holds the captor or a faded shade. M7: the next wave keeps the old shades. M8: points change from 100. |
| T3 | high | `rules.test.ts` | Wrong strike. The events are `boltFired`, `shadeFaded`, `shadeDived`, and `rest` only at 0 courage. The struck shade has `fallen: true` and stays out for this wave. `courage` falls by 1. `targetIndex` does not change. `misses` grows by 1. | M9: the faded shade returns in the same wave. M10: courage falls by 2, or by 0. M11: a wrong strike moves to the next wave. M12: no `shadeDived` event. |
| T4 | high | `rules.test.ts` | The dive (assumption Q1). The diving shade is a standing shade: never the faded shade, never an earlier faded shade. After the dive, it has `fallen: false` and the same index in `state.shades`. Over 30 seeds, the formation index of the first diver takes 3 or more values. When only the captor stands, the captor dives. | M13: the faded shade dives. M14: the diver is always the first standing shade (one index for all seeds). M15: the diver gets `fallen: true`. M16: the diver moves in `state.shades`. M17: the captor can never dive (the dive leaks the captor). |
| T5 | high | `rules.test.ts` | Shade kinds (assumption Q3). `SHADE_KINDS` equals `['specter', 'wraith', 'ghost']`. Every shade in the state and in `waveShown.shades` has a kind from that list, and the two kinds match by id. The same seed gives the same kinds. Over 30 seeds, the first-wave kind sequences are not all equal. Over one 8-word run, all three kinds appear. | M18: no `kind` on `ShadeShown`. M19: one kind for every shade. M20: kind by slot index without the seed. M21: `Math.random()` for the kind (T12 catches it too). |
| T6 | high | `rules.test.ts` | The captor looks like the other shades (FR-7, assumption Q2). Over 30 seeds, the captor kind takes all three values. In every six-shade wave, each kind appears twice, so the captor kind is never unique. Over 30 seeds, the captor formation index takes 4 or more values. | M22: the captor always gets `specter`. M23: the captor gets a kind that no decoy has. M24: the captor always takes slot 1. |
| T7 | high | `rules.test.ts` | Evidence stays (FR-8). One `word` item per story word with an attempt. `attempts` counts every accepted strike for the word. `correctFirstTry` is true only when the first strike hit the captor. `storyGameEvidenceSchema.parse` accepts the evidence. The duration does not change any field other than `durationMs`. | M25: a dive counts as an attempt. M26: a rejected strike counts as an attempt. M27: `correctFirstTry` turns true after a later right strike. |
| T8 | high | `replay.test.ts` | Replay (FR-9). The same seed, options, and commands give the same events and the same snapshot. The chaos run holds wrong strikes, so the dive draws enter the replay. A recorded run replays to the same snapshot. Another seed changes the target order. | M21. M28: the dive draws from a second, unseeded source. M29: the dive reads the wall clock. |
| T9 | high | `driver.test.ts` | The driver plays every new event (FR-11 and FR-12 basis). The test `Presentation` has no monster method (`spawn`, `setMonsterHp`, `heroStrike`, `monsterHit`, `monsterDefeated`, `monsterStrike`). A call to a missing method throws, so the test fails. The log holds `bolt`, `faded`, `dived`, `courage:4`, `freed`, `scatter`, and `victory`. A mixed run covers every type in `TWIN_SOUL_EVENT_TYPES` except `strikeRejected`. The test first asserts that the covered set is not empty. | M30: the driver drops `shadeDived`. M31: the driver still calls a monster method. M32: the driver skips `boltFired`. |
| T10 | high | `driver.test.ts` | No captor leak through the driver (FR-7). Each shade in the `ask` payload has the keys `id`, `term`, and `kind` only. `captured()` gets no argument. | M33: the payload holds `wordId` or a captor flag. M34: `captured(shadeId)`. |
| T11 | medium | `rules.test.ts` | Wave shape (FR-1). One wave per target word. Six shades per wave with 6 or more words, four in Helper mode. One captor per wave. Decoy terms are distinct. | M35: Helper mode gives six. M36: two captors. |
| T12 | medium | `rules.test.ts` | Rest (FR-5). Five wrong strikes give `shadeDived` courage values `[4, 3, 2, 1, 0]`, then one `rest` with 3. The phase stays `playing`. The captor still stands, so the wave can end. | M37: rest returns 5. M38: phase becomes a game over. M39: two `rest` events. |
| T13 | medium | `rules.test.ts` | The bolt (FR-3). Every accepted strike has exactly one `boltFired` as its first event, and its `shade` is the struck id. A rejected strike (unknown shade, faded shade) gives only `strikeRejected`, no bolt, and the snapshot does not change. | M40: a bolt on a rejected strike. M41: two bolts. M42: a rejected strike costs courage. |
| T14 | medium | `bot.test.ts` | The bot (FR-10). Over 8 stories, 3 seeds, and both modes, the bot plays to `victory` from the state alone. Every target has `solved` and `correctFirstTry`. The run has 0 `shadeDived` and 0 `strikeRejected`. `nextStrike` returns null after the end. | M43: the bot strikes a decoy. M44: the bot reads a field that the state does not hold. |
| T15 | low | `rules.test.ts` | Static guard. The text of `src/games/paladins-twin-soul/core/*.ts` holds no `skeleton`, `mimic`, `dragon-fire`, `heroTurn`, or `monster` word (case-insensitive). | M45: a dead `MONSTER_KINDS` constant stays in `types.ts`. |

Keep these rows of today as they are: `content` (targets, `VocabularyInput`, an empty run),
`start` once, a strike before `start`, `snapshot()` as a deep copy, and `tick()` returns `[]`.
Delete the rows that test the monster rules (`monstersOf`, the hero turn, `monster.hp`). T1 replaces
them. `manifest.test.ts` is not a Red path in Phase 1. It stays green, because `manifest.ts` does
not change in Phase 1.

## 5. Default contract names

Green owns the final code. These defaults keep Red and Green on one name set.

- `SHADE_KINDS = ['specter', 'wraith', 'ghost'] as const` and `type ShadeKind`.
- `Shade` and `ShadeShown` gain `kind: ShadeKind`.
- New event `boltFired { shade }`. It is the first event of each accepted strike.
- `shadeFell` becomes `shadeFaded { shade, wordId }`.
- `monsterStrike` becomes `shadeDived { shade, courage }`. The shade returns to its place.
- Event order of one `strike`. Wrong: `boltFired, shadeFaded, shadeDived, [rest]`. Right:
  `boltFired, soulFreed, shadesScattered`, then `waveShown, captured` or `victory`.
- The kinds: a balanced seeded order. The core repeats `specter, wraith, ghost` over the slots and
  shuffles the list with the run RNG. A six-shade wave holds each kind twice.
- The dive: the core draws one standing shade with the run RNG. The captor is in the draw.
- The core event `captured` keeps its `shade` field. The driver does not pass it to the view.
- Green updates the event order note at the top of `core/sim.ts`. Review A checks the note.

## 6. Red rules and the intentionally red suite

- `RED_TEST_COMMAND` runs the whole folder. The Red log must name each failing row by test name.
- A suite that fails to load hides its rows. A load failure does not count as a Red failure for a
  row. Import missing exports as namespace members (`core.SHADE_KINDS`), so that each test fails on
  its own assertion.
- Rows that can pass at Red (T11, T13 rejected part, T14 null part, the kept rows): name them in
  the Red log as "pass at Red" with the mutation that they catch. This prevents a vacuous pass (A4).
- Record the Red exit code and the failed and passed counts as labeled integers, for example
  `Red failed: 21`, `Red passed: 30`. Do not write a bare digit (A3).
- The aggregate suite (`pnpm test`) is not a Phase 1 gate. Other sessions hold red tests now
  (`tests/games/filled-shelves.test.ts` Red, Storytime Green). Do not fix and do not quote their
  failures as this track's results.
- Out-of-folder tests that import this game: `tests/games/shared/battle.test.ts` and
  `tests/apk3d/pack-bindings.test.ts` import `manifest.ts` only. Phase 1 does not change
  `manifest.ts`, so they stay as they are. Green does not run or edit them in Phase 1.

## 7. Architecture guardrails and changed-contract risks

- Owned paths only: `src/games/paladins-twin-soul/core/`, `qc/bot.ts`, `view/driver.ts`, and the
  smallest edits in `view/` and `view2d/` for the type check. Tests: `tests/games/paladins-twin-soul/`.
- No change in `src/games/shared/battle/`, `src/games/rpg-battle/`, `src/games/monster-encounters/`,
  `src/games/rune-match/`, `src/apk3d/`, or `measure/generated/*`.
- Static check at closeout:
  `git diff --name-only <phase_base_sha>..HEAD` lists only owned paths and Measure files of this track.
- The core stays pure: no `Date`, no `performance`, no `Math.random`, no DOM, no three.js, no Phaser.
  T8 catches a clock or a second random source. Review A reads the imports of `core/`.
- Changed contract 1: `TwinSoulEvent` loses five types and gains three. The old views use the
  `Presentation` interface only, so the view edit stays small. Risk: a view keeps a monster call
  that does nothing. The type check catches a removed method.
- Changed contract 2: `TwinSoulState` loses `monster`, `monsterIndex`, and `heroTurn`. The QC
  script `scripts/apk3d-shot.ts` has no player for this game today, so no script reads them.
- Changed contract 3: the evidence shape does not change. T7 guards it. The monorepo reads this
  shape after the Phase 2 sync.
- No sync to the monorepo in Phase 1.

## 8. Fixtures, mocks, and live-behavior proof

- Fixtures: the eight demo stories in `tests/fixtures/stories/`. `pip-is-brave` has 6 or more words.
  Use it for the six-shade rows. `the-school-garden` is the short story for the "only the captor
  stands" row.
- No mock of the core. The tests drive `createTwinSoul` and the real bot.
- The driver test uses a recording `Presentation` and `now: () => 0`. This is the only fake.
- Live behavior in Phase 1 is the core run in Node. The driver test is a live run of the event
  player without a renderer. It is not proof of a view. Phase 2 owns the browser proof.
- Artifact checks versus behavior checks: T15 and the event order note are artifact checks. They
  do not prove behavior. T1 to T14 are behavior tests.

## 9. Open questions (defaults apply, the PM asks Daniel)

- Q1 (T4): after a wrong strike, a standing shade from a seeded order dives, courage falls by 1,
  and the shade returns to its place. The captor can dive. Options: (a) default; (b) only decoys
  dive; (c) the faded shade dives.
- Q2 (T6, T10): no view marks the captor before a right strike. The captor shares its kind with
  other shades. Options: (a) default; (b) the captor has a visible mark.
- Q3 (T5): each shade gets its kind from a balanced seeded order. Options: (a) default; (b) one
  kind per wave; (c) a kind per word.

## 10. Reviews and applicability (Phase 1)

| Review | Applies | Focus |
| --- | --- | --- |
| Review A (correctness) | yes | Rows T1 to T15 against FR-1 to FR-10; the event order note; the core purity; the Red log truth (A5). |
| Review B (security) | no | No input parse change, no network, no storage, no credential. Content input stays `PracticeInput` or `VocabularyInput`. |
| Review C (UX and API) | yes, short | The event names and payloads that Phase 2 views read; no captor field in the `ask` payload; no timer. |
| Adversarial testing | yes | Apply mutations M1 to M45 one at a time after Green. Each one must turn one row red. Record each survivor as a finding. |
| UX browser review | no | Phase 1 has no browser surface. Phase 2 owns it. |

Phase risk: P1 is `medium`. The change stays local, no sync goes out, and the evidence shape stays.

## Anti-pattern coverage (Phase 1)

| Class | Defense |
| --- | --- |
| A3 | Red and Green record failed, passed, and error counts as labeled integers. Type errors: `Total errors:` and `Owned errors:`. |
| A4 | The driver coverage test asserts a non-empty covered set first. The "pass at Red" rows name their mutations. A suite load failure does not count as Red. |
| A5 | plan.md quotes the exit code of the cited command. Do not write "all pass" without exit 0. |
| A6 | No status text says "rebuilt" or "fixed" before Phase 2 ends. Phase 1 closes the core only. |
| A7 | T15 searches every core file with no exclusion filter. |
| A1, A2, A8, A9, A10 | Not applicable to a game core. A10 applies at closeout: run `./measure/generate.sh` only in the session that owns `measure/generated/*`. |

## 11. Phase 2: scope, inputs, and the phase base

Phase heading: `Phase 2: Views`. Phase risk: `high`. The views, the manifest, the packs, the shared
scripts, and the release touch other games. The sister track `game_magic_defense_rebuild_20261029`
has the same Phase 2 shape. It needed 26 rounds. Sections 12 to 20 design out the failure classes
of those rounds before Red starts.

- Look input. The PM picked mockup c2 (`out/a28-mockups/2-paladins-twin-soul-c2.png`, 1280 x 720).
  plan.md states the look: a higher camera, raised above the hero's head, looking slightly down.
  The strategy role opened the file with the Read tool. The tool gave the role no usable text
  description. This strategy takes the look only from plan.md and spec.md. It encodes no pixel
  position from the mockup. Red lists the models by name. Green records the three largest
  differences from the mockup in the frame task.
- Role base of this strategy (the gate baseline): `4b73211c4fd376a5fe7c8a6637197848851b2ed3`.
- `phase_base_sha`: the commit that adds this revision of this file. The orchestrator captures it
  right after the strategy commit and before Red writes a line. Run `git rev-parse HEAD`, then
  `git log -1 --format=%H -- measure/tracks/game_paladins_twin_soul_rebuild_20261029/test-strategy.md`.
  The two values must match. Do not use `4b73211c` as the phase base. It predates this strategy.
- Phase 1 stays as it is: the core, the bot, and the `Presentation` interface. `driver.test.ts`
  freezes the interface. Green adds view internals. Red updates the driver test first when the
  interface must change.
- Owned paths: `src/games/paladins-twin-soul/view/`, `view2d/`, `manifest.ts`, `briefing.ts`,
  `strings.en.ts`; `tests/games/paladins-twin-soul/`; `docs/game-paladins-twin-soul-3d.md`.
- Shared paths (the orchestrator assigns each edit): `scripts/apk3d-shot.ts`,
  `src/apk3d/contracts/model-pack.ts`, `src/apk3d/contracts/pack-versions.ts`,
  `scripts/demo-models.ts`, `scripts/apk2d-*.ts`, the pack files under `demo/public/packs/`,
  `tests/games/shared/battle.test.ts`, and `tests/apk3d/pack-bindings.test.ts`.
- No change in `src/games/shared/battle/`, `src/games/rpg-battle/`, `src/games/monster-encounters/`,
  `src/games/rune-match/`, `measure/tracks.md`, or `measure/generated/*`.

## 12. Prerequisites the orchestrator settles before Red starts

Each item has a default. The orchestrator applies the default when it has no better answer. Record
each decision in plan.md under the Phase 2 heading before the Red task starts.

| Id | Item | Default |
| --- | --- | --- |
| P0-1 | The shared kit. The branch `game-md-views` (135 commits ahead of master) changes eight shared files: `src/apk3d/factory/mount.ts` and `types.ts` (the cartridge `turnCoverBelow` and an accessible, inert turn cover), `src/apk3d/view2d/card2d.ts`, `hud2d.ts`, and `index.ts` (native answers, word wrap, touch radius), `src/apk3d/stage/avatar.ts` (avatar fallback), and `model-pack.ts` with `pack-versions.ts`. Master has none of these. Master's kit cover shows only for a `portrait` manifest, at 500 px, with `aria-hidden` and no inert. | Stack the Paladin branch on those kit changes before Red starts, or wait for the Magic Defense merge. Paladin code never copies or forks the kit. A second kit implementation repeats the Magic Defense Review C findings on the cover. |
| P0-2 | The Red task in plan.md owns two paths. Section 16 needs more test files. | The orchestrator extends the owned paths of the Red task to the files in section 16 and marks the first Red round as "Red r1, full contract". |
| P0-3 | The role gate reads `RED_TEST_COMMAND` and `GREEN_TEST_COMMAND` from the environment or `measure/gates.json`, not from plan.md. `gates.json` holds neither key. A Red gate accepts any non-zero exit, including 124. | Set both keys per role to the unit-only command of section 18. Run the browser files as Gate B (section 18). |
| P0-4 | The layout spec (section 13) is the one written spec. | The orchestrator copies section 13 into plan.md as an orchestrator decision. After Red r1 starts, only the orchestrator changes a number, and each change counts as a round. |
| P0-5 | The round plan and the late-finding rule (section 20). | The orchestrator copies section 20 into plan.md before Red starts. |
| P0-6 | Two shared tests need a Paladin edit: `tests/games/shared/battle.test.ts` (remove `paladinsTwinSoul` from `STAGE_GAMES`) and `tests/apk3d/pack-bindings.test.ts` (the Paladin entry only). Magic Defense gave these edits to Green. A Green edit of a test breaks the rule that Green never edits Red tests. | Red owns both edits, inside Red r1. The pack-binding edit must not import a module that does not exist yet (section 15, rule 12). |
| P0-7 | The Phase 1 acceptance record is missing (section 22). | Run the Phase 1 acceptance before Green changes `view/driver.ts`. |

## 13. Layout spec (one spec, with numbers)

This is a strategy proposal. The orchestrator adopts it in plan.md (P0-4). Sizes are CSS px
viewports. Text scale 100 and 150 percent apply where listed. One column serves every playable
class: the HUD on top, the scene in the middle, the prompt card at the bottom. There is no side
rail and no side column. The Magic Defense rail and its side column produced the findings
A-R15 to A-R19 of that plan. This game has none.

**Constants.** One test module, `tests/games/paladins-twin-soul/layout-spec.ts`, exports every
number below. Every test imports its numbers from this module. No test holds a private copy.

| Name | Value |
| --- | --- |
| `PLAY_HEIGHT` | viewport height minus the rendered HUD height |
| `SCENE_SHARE` | scene height is at least 0.55 of `PLAY_HEIGHT` |
| `HUD_MAX_PX` | 56 at 100 percent; 100 at 150 percent (two rows allowed) |
| `CARD_MAX_SHARE` | rendered card height is at most 0.45 of `PLAY_HEIGHT` |
| `CARD_MAX_WIDTH` | min(viewport width minus 16, 560), centered |
| `TARGET_PX` | 44 by 44 for every control and every shade button; tolerance 0.5 |
| `SHADE_MIN_PX` | 40 on the short side of the visible shade sprite |
| `PALADIN_MIN_PX` | 56 visible height |
| `SOUL_MIN_PX` | 20 visible height; the capacity `N` is the largest vocabulary of the eight demo stories (Red computes it; about 15) |
| `TAG_FONT_PX` | English word: at least 14 at 100 percent, never below 12 at any scale |
| `THAI_FONT_PX` | Thai meaning: at least 16 at 100 percent, never below 11 at any scale |
| `HUD_FONT_PX` | at least 12 |
| `ASSOC_OVERLAP` | a shade button covers at least 0.70 of the smaller of its own button and sprite boxes |
| `ASPECT_DRIFT` | 2D canvas CSS aspect equals the rendering aspect within 0.01 |
| `COVER_BELOW` | a landscape viewport (width > height) with height below 480 shows the cover |
| `RECT_TOL_PX` | 1 (rendered rect against the `computeLayout` rect) |

**Zones (3D and 2D, every playable class).**

| Zone | Rule |
| --- | --- |
| HUD band | Top, full width. Holds courage, twins, place, Story, and Sound. Each control meets `TARGET_PX`. Controls have 0 px² overlap with each other and stay inside the viewport. |
| Scene rect | Below the HUD, above the card, full width. Height meets `SCENE_SHARE`. |
| Prompt card | Bottom strip, `CARD_MAX_WIDTH`. Shows the find label and the Thai meaning. Height meets `CARD_MAX_SHARE`. The whole meaning shows: `scrollHeight` is at most `clientHeight` plus 1. The card has 0 px² overlap with the scene content, the HUD, and every shade button. |
| Formation | Six shades (four in Helper mode) fully inside the scene rect and the viewport. Shade buttons have 0 px² overlap with each other. Tag boxes have 0 px² overlap with each other and with other shade buttons. |
| Shade | Visible sprite meets `SHADE_MIN_PX`. One native button meets `TARGET_PX`, centered on its own shade. The button name is the English word. |
| Tag | The whole English word shows: no ellipsis, no clip, no mid-word break. Font meets `TAG_FONT_PX`. |
| Paladin | Visible height meets `PALADIN_MIN_PX`. Inside the scene rect. Center within the middle 40 percent of the scene width. Lower on screen than the center of every shade. |
| Souls | One soul actor for each free soul, up to `N`. Visible height meets `SOUL_MIN_PX`. Inside the scene rect. Each soul center is within 0.45 of the scene width from the paladin center. 0 px² overlap with the HUD, the card, and every shade button. |
| Bolt and dive | At every sampled frame, the bolt and the diver stay inside the scene rect. After the dive settles, the diver box returns to its pre-dive box within `RECT_TOL_PX`. |
| Cover | Landscape and height below `COVER_BELOW`, in both renderers. See rule C below. |

**Size matrix.** Every size is a case in the first Red round. No other size is in scope.

| Class | Sizes (text scale) |
| --- | --- |
| Portrait phone | 320x568 (100, 150), 360x640 (100), 390x844 (100, 150) |
| Portrait tablet | 768x1024 (100) |
| Wide | 800x480 (100), 1024x768 (100), 1280x720 (100, 150) |
| Cover | 568x320, 844x390, 932x430, 800x479 |
| Helper mode (four shades) | 320x568 (150) and 1280x720 (100) |

- The matrix drops 320x480. Magic Defense kept it at 100 percent only. A new track has no sunk
  cost in it. The orchestrator can add it as a documented case (Q-V3).
- Boundary pair: 800x479 shows the cover and 800x480 plays. A square viewport is not landscape.
- Rule C (cover). The cover fills the viewport within `RECT_TOL_PX`. It has an accessible name. The
  game layers are inert: Tab never reaches a game control. A tap on the cover sends no command:
  `courage`, `twins`, and the fallen set stay equal. On return to a playable size, the cover
  hides and the same wave stays: the same shade ids, words, fallen flags, and prompt.
- The 3D view and the 2D view use the same threshold. Magic Defense moved the 2D cover from 380
  to 480 in round 26 and kept 380 in 3D. This game starts at 480 in both.

**Stress fixtures.** Red builds three fixtures and states them in the header of the file that uses
them. (1) The longest English term of the eight demo stories, and a 14 letter synthetic term.
(2) The longest Thai meaning of the demo stories, and the same meaning repeated three times with
slashes (the Magic Defense crowded fixture). (3) The story with the largest vocabulary, played to
the last soul, for the souls capacity.

## 14. One canvas-to-DOM mapping

One function maps a point of the scene to a CSS px point. Every overlay uses it: the shade tags, the
shade buttons, and the popups. The sister track fixed its 2D mapping twice. Round 19 fixed badges
outside the live canvas after a rotation. Round 24 fixed a stretched canvas that separated the drawn
answers from the native buttons. Its final fix was one `readCanvasGeometry` mapping.

- 3D: `toCss(world)` projects through the live camera (`projectionMatrix` and `matrixWorldInverse`)
  and the live canvas `getBoundingClientRect()`. The overlay layer and the canvas share one origin.
- 2D: `readCanvasGeometry()` returns the live canvas CSS rect and the live Phaser rendering size.
  `toCss(game)` scales x and y with `canvasRect / renderingSize`. The Phaser buffer size equals the
  rendering size. The canvas CSS aspect equals the rendering aspect within `ASPECT_DRIFT`. No
  stretch is allowed.
- Layout: one pure function, `computeLayout`, gives every rect of section 13. Both renderers read it.
  The renderers never compute a second layout.
- Test side. The tests never call the product mapping to check the product. The test hook returns
  actor positions and sizes in scene units (world meters in 3D, game pixels in 2D). The test code
  projects them with its own formula over the live camera or the live canvas rect
  (`tests/games/paladins-twin-soul/live-geometry.ts`). The test reads shade buttons, the HUD, the
  card, and the cover as DOM boxes through `getBoundingClientRect()`. A drawn box that the product
  computed is never the oracle for a DOM box that the product placed.
- No test reads `scene.scale.width`, `fitGameSize()`, or a CSS constant as the box of a live node.

## 15. Browser test rules

These rules apply to every file named `*.browser.test.ts`. The Red r1 header lists them. The
unit test `views-browser-teardown.test.ts` (section 16, row V15) enforces rules 1 to 7 and 9 on the
source text of each browser file, before any browser starts.

1. One live mount at a time. A case opens at most one page with one mounted game.
2. Teardown through one helper, `tests/games/paladins-twin-soul/browser-teardown.ts`. Red copies the
   pattern of `tests/games/magic-defense/browser-teardown.ts` (it is on branch `game-md-views`). It
   does not import across game test folders. The helper unmounts through `__apk3d.go({ name: 'select' })`,
   pauses the shared stage, verifies, and closes the page. A cleanup failure fails the test.
3. Render loops stop. In 3D, `Stage3D.pause()` runs `renderer.setAnimationLoop(null)`, and the
   helper verifies `paused === true`. In 2D, the Phaser game is destroyed and no canvas remains.
4. Every page is tracked. `afterEach` sweeps survivors. `afterAll` asserts that the browser holds
   0 open pages, then closes the browser and the Vite server.
5. Each file runs alone. No file imports another test file, shares a server, or reads state that
   another file leaves. Each file starts its own Vite server on port 0.
6. Bounded waits. Every wait has a timeout of at most 15 s and a label. A wait that times out
   throws an `AssertionError` (use `expect.poll` or a helper that throws one). No `while` loop
   runs without a counter. No fixed sleep exceeds 2 s.
7. One harness, `tests/games/paladins-twin-soul/browser-harness.ts`: Vite with
   `configFile: 'vite.demo.config.ts'`, `hmr: false`, `watch: null`, and `optimizeDeps: { include: ['phaser'] }`
   from the first line (Magic Defense added the prebundle option after a fetch timeout), and Chromium
   with `--use-angle-gl --enable-unsafe-swiftshader`. `beforeAll` has a 120 s timeout.
8. Time budget. A browser file finishes in at most 150 s alone. The hard stop is `timeout -k 10 300`.
   A file that needs more splits into two files.
9. Seeds are fixed. Each case names its seed. A case never depends on wall-clock time.
10. Live geometry only (section 14). Every message carries labeled integers:
    `case=<w>x<h>@<scale> renderer=<three|phaser> shades=<n> sizes=<n>`. Every loop asserts
    `n > 0` before its checks (A4).
11. Live resize and rotation cases are in Red r1. They are not a later round (section 16, row V7).
12. A Red file never fails to load. A module that does not exist yet loads inside the test:
    `const mod = await import(path).catch(() => null);` and `expect(mod, '<path> exists').not.toBeNull()`
    is the first assertion. The path is a variable, so the type check reports no TS2307 error.
13. No file starts a second process. Heavy runs go through `heavy-run.sh` only, one at a time.
    A browser file never runs inside a unit gate.

Default contract names (Green owns the final code; Red records the final names in the header of
`scene.test.ts`):

- `view/layout.ts`: `computeLayout(input)` returns `{ kind: 'cover' }` or
  `{ kind: 'play', hud, scene, card }`, each a rect in CSS px. `input` holds `width`, `height`,
  `textScale`, and `cardHeight` (the measured card height). Each renderer places the formation, the
  paladin, and the souls inside `scene`.
- `view/scene.ts`: `SCENE_LAYOUT` (formation slots for 6 and 4 as fractions of the scene rect, paladin
  slot, soul slots, camera), `SCENE_MODELS`, and `buildScene`. `view2d/scene2d.ts` reads `SCENE_LAYOUT`.
  The 3D view frames the slots with the camera. The 2D view maps them directly.
- Hooks (3D `window.__apk3dGame.test`, 2D `window.__apk3dView2d`): `state()`, `dispatch(command)`
  (plays through the player and ignores `null`), `busy()`, and `scene()`. `scene()` returns bolt,
  diver, and soul counts and, for each shade, `{ id, term, state, box }` in scene units.
- DOM: `button[data-shade-id]` with `data-shade-state` (`standing`, `faded`, or `diving`);
  `[data-control]` for HUD controls; `[data-prompt]` for the card; the kit cover `.apk3d-turn`.
- Animation state is an explicit machine: a discriminated union of states and one transition
  function, never parallel boolean flags (repository rule in AGENTS.md).

## 16. Phase 2 test rows (risk-ranked)

Files (all under `tests/games/paladins-twin-soul/` unless noted). Unit files run without a browser.
`manifest.test.ts` (edit), `scene.test.ts` (new), `views-layout.test.ts`, `views-qc.test.ts`,
`views-browser-teardown.test.ts`; browser files `views-3d-layout.browser.test.ts`,
`views-3d-play.browser.test.ts`, `views-2d-layout.browser.test.ts`, `views-2d-play.browser.test.ts`;
helpers `layout-spec.ts`, `live-geometry.ts`, `browser-harness.ts`, `browser-teardown.ts`.
Shared edits by Red: `tests/games/shared/battle.test.ts` and `tests/apk3d/pack-bindings.test.ts`.

Plan task map (plan.md lines 308 to 345): the Red task (308) writes V1 to V15. The 3D view task (316)
satisfies V4 to V12 in 3D. The 2D view task (323) satisfies V4 to V12 in 2D. The QC task (327)
satisfies V13. The frame task (331) and the design task (336) satisfy V16. The report task (339) is
a release check, not a test row.

| Id | Risk | File | Statement | Falsified by |
| --- | --- | --- | --- | --- |
| V1 | high | `scene.test.ts` | No file under `src/games/paladins-twin-soul/` (any depth, and `manifest.ts`) imports `stage3d.ts` or `stage2d.ts`. The scan also rejects `hall.ts` and `vault-places.ts` of `shared/battle` (assumption: they build the old vault). The scanner reads import and export specifiers and `import()` calls through the TypeScript parser. Self-test: a fixture with the name in a comment passes; fixtures with a static, a re-export, and a dynamic import fail. | P2-M1, P2-M2 |
| V2 | high | `manifest.test.ts` | `MODELS_3D` and `FILES_2D` list the look. `MODELS_3D` holds `avatar-base`, `specter`, `wraith`, `ghost`, and the models of the Red c2 list. `FILES_2D` holds the baked background of this game and the clips of the avatar, the three shade kinds, the bolt, and the soul. Neither list holds `dragon-fire`, `mimic`, `skeleton`, `giant-bat`, `knight`, `wizard`, `cleric`, or `background.monster-encounters`. `ENEMY_CLIPS_2D` and `HERO_CLIPS_2D` leave the manifest. `requiredAssetBindings` equals `FILES_2D`, and `requiredModelBindings` equals `MODELS_3D`. | P2-M3, P2-M4, P2-M5 |
| V3 | high | `tests/apk3d/pack-bindings.test.ts`, `budget.test.ts` | `GAME_LOADS['paladins-twin-soul']` lists the manifest models with `hero: false` and `avatar-base` listed. The packs in the manifest bind every model. The load fits the 6 MB budget. The old rule that the manifest lists the preset heroes does not apply, because the student's avatar is the hero. | P2-M5, P2-M6 |
| V4 | high | `views-layout.test.ts` | The pure `computeLayout` over the whole matrix and both Helper cases. The HUD, scene, and card rects tile the viewport with 0 px² overlap. The scene share, the card cap, and the HUD cap hold. The cover shows below 480 px high in landscape only, with the boundary at 479 and 480. Text scale 150 changes the HUD and card caps as section 13 says. It runs in Node, with no browser. A walk that sees 0 sizes fails. | P2-M9, P2-M10, P2-M11 |
| V5 | high | `scene.test.ts` | The scene contract. Camera `y` is above the paladin head, the look-at is below the camera, and the pitch is above 0 and at most 35 degrees (assumption: "slightly down"). `SCENE_LAYOUT` holds 6 and 4 formation slots as fractions of the scene rect, all inside 0 to 1 and all above the paladin slot. At every matrix size, two slot centers are at least `TARGET_PX` apart on one axis. A shade kind maps to a distinct model each. The shade actor factory takes `{ id, term, kind }` only (no captor field, FR-7). | P2-M7, P2-M8 |
| V6 | high | `views-3d-layout`, `views-2d-layout` | Live conformance. On one mounted page for each renderer, the walk visits every playable size of the matrix. At each size the rendered HUD and card rects equal the `computeLayout` rects within `RECT_TOL_PX`. The test-projected scene content (formation, paladin, souls) lies inside the layout scene rect. Every other zone rule of section 13 holds on the live DOM and on test-projected boxes. Thai and tag fonts meet the floors. | P2-M9, P2-M11, P2-M12, P2-M13 |
| V7 | high | `views-3d-layout`, `views-2d-layout` | Live resize and rotation. Chain A: 390x844, 320x568, 390x844. Chain B: 390x844, 844x390 (cover), 390x844, 1280x720, 390x844. Chain C: 1280x720 at 150, 1024x768, 800x480, 800x479 (cover), 800x480. Chain D: a resize during a bolt in flight and during a dive. Chain E: text scale 100, 150, 100. Each chain starts on a wave with two faded shades and the stress fixtures. After each step: the zone rules, the same shade ids and words, and the answer rules of V9. After chain D: no stuck actor, and a later strike still works. | P2-M14, P2-M15, P2-M19, P2-M23 |
| V8 | high | `views-3d-layout`, `views-2d-layout` | The cover (rule C): boundary 800x479 and 800x480; name; inert; Tab; a tap sends no command; resume unchanged. Cover sizes 568x320, 844x390, and 932x430. | P2-M10, P2-M18, P2-M19 |
| V9 | high | `views-3d-play`, `views-2d-play` | Answers and association. Each shade has exactly one native button. The name is the English word. The box meets `TARGET_PX`. The button is nearer its own shade than any other. It meets `ASSOC_OVERLAP`. Buttons have 0 px² overlap. Buttons stay inside the live canvas rect. In 2D, the buffer equals the rendering size and the aspect drift stays within `ASPECT_DRIFT`. | P2-M14, P2-M15, P2-M16, P2-M17 |
| V10 | high | `views-3d-play`, `views-2d-play` | The events as visible state, driven through the real core and driver. Bolt: one bolt actor from the paladin to the struck shade, removed after it settles. Faded: the button is disabled and `data-shade-state` is `faded`. Dive: the diver returns to its pre-dive box, and the hearts fall by 1. Soul: the soul actor count equals `twins`. Scatter: the old shade buttons leave and the new wave has new ids. Victory: 0 bolt and 0 diver actors remain. | P2-M20, P2-M21, P2-M22 |
| V11 | medium | `views-3d-play`, `views-2d-play` | Input and access. Tab order follows the formation order. Enter and Space strike. A tap while `busy()` sends no command. Story and Sound meet `TARGET_PX` and have names. At 150 percent the rows of V6 hold. Hostile text: a term and a meaning that hold `<img src=x onerror=...>` and `&lt;` render as text. They create no element and run no script. | P2-M17, P2-M25 |
| V12 | medium | `views-3d-play`, `views-2d-play` | The avatar. The student's avatar is the paladin in both renderers. When `avatar-base` fails to load, a neutral silhouette shows, the `apk3d/avatar-fallback` diagnostic fires, and the run completes. No request names `knight`, `wizard`, or `cleric`. | P2-M5, P2-M29 |
| V13 | medium | `views-qc.test.ts` and the QC run | The hooks and the QC player (closes the Paladin part of TD-28, Review C NB-2, and ADV-PT-4). `dispatch` plays through the player. `busy()` is true during the event play. `dispatch(null)` throws no `TypeError`. The static scan of `scripts/apk3d-shot.ts` finds `playPaladinsTwinSoul` and a 2D player. Each player throws when the wrong strike or the captor strike did not happen. The QC run in 3D and 2D ends with `diagnostics none` and `errors none` and a shot count above 0. | P2-M26, P2-M27 |
| V14 | medium | `scene.test.ts` | Text. No file under `src/games/paladins-twin-soul/` (core, view, view2d, strings, briefing, manifest, CSS, and `projection.gen.ts`) holds `skeleton`, `mimic`, `dragon`, `monster`, `battle`, `heroTurn`, or `background.monster-encounters` as an identifier or string (the scan has no exclusion filter, A7). All view text comes from the catalog scope. | P2-M28 |
| V15 | medium | `views-browser-teardown.test.ts` | The teardown contract (unit, no browser). The helper runs inspect, unmount, pause, verify, and close in that order, reports every failed step, and fails on a missing stage. A source scan of each `*.browser.test.ts` file proves rules 1 to 7 and 9 of section 15: it imports the helper, tracks every page, has `afterEach` and `afterAll`, and has no unbounded wait. | P2-M24 |
| V16 | low | the frame task, `docs/` | The frame command gives one 3D and one 2D frame. Each has a SHA-256. A person looks at each frame and at the five-game sheet. The design document names only paths, commands, events, and symbols that exist. This row is an artifact check and a human look. It does not prove behavior. | none (human) |

Keep the Phase 1 files as they are. `manifest.test.ts` gains the V2 rows and loses its
`ENEMY_CLIPS_2D` assertion. The static check at closeout: `git diff --name-only <phase_base_sha>..HEAD -- tests/games/paladins-twin-soul/`
lists no Phase 1 file except `manifest.test.ts`.

## 17. Falsification: the Phase 2 mutation set

The adversarial role applies one mutation at a time to an isolated copy. Each one must turn at least
one named row red. A mutation that fails no row is a finding. Never apply a mutation in the checkout.

| Id | Fault | Rows |
| --- | --- | --- |
| P2-M1 | `view/game.ts` imports `stage3d.js` again | V1 |
| P2-M2 | `view2d/game.ts` re-exports from `stage2d.js`, or imports it with `import()` | V1 |
| P2-M3 | `dragon-fire` stays in `MODELS_3D` | V2 |
| P2-M4 | `background.monster-encounters` stays in `FILES_2D` | V2 |
| P2-M5 | `avatar-base` leaves `MODELS_3D`, or the preset heroes return | V2, V3, V12 |
| P2-M6 | `GAME_LOADS` sets `hero: true` | V3 |
| P2-M7 | The camera `y` sits below the paladin head | V5 |
| P2-M8 | The shade actor factory gets a captor flag | V5 |
| P2-M9 | `computeLayout` sets the scene share to 0.50 | V4, V6 |
| P2-M10 | The cover threshold is 440, or the test is `<=` 480 | V4, V8 |
| P2-M11 | `computeLayout` ignores the text scale | V4, V6 |
| P2-M12 | The tag font floor is 10 px | V6 |
| P2-M13 | The tag clips with an ellipsis | V6 |
| P2-M14 | The Phaser scale stretches the canvas without uniform scale | V7, V9 |
| P2-M15 | The buttons place from the nominal game size, not the live canvas rect | V7, V9 |
| P2-M16 | A shade button is 36 px | V9 |
| P2-M17 | A shade button has no accessible name, or `innerHTML` builds the tag | V9, V11 |
| P2-M18 | The cover is not inert | V8 |
| P2-M19 | Resume rebuilds the wave with new shade ids | V7, V8 |
| P2-M20 | The bolt actor stays after it settles | V10 |
| P2-M21 | The diver stays at the paladin | V10 |
| P2-M22 | The soul count does not follow `twins` | V10 |
| P2-M23 | A resize during a dive leaves the diver at the old position | V7 |
| P2-M24 | The teardown helper skips `Stage3D.pause()` | V15 |
| P2-M25 | The term enters the DOM through `innerHTML` | V11 |
| P2-M26 | The QC player logs the wrong strike without sending it | V13 |
| P2-M27 | `dispatch(null)` throws a `TypeError` | V13 |
| P2-M28 | A `monster` string stays in `strings.en.ts` | V14 |
| P2-M29 | The view requests the `knight` model | V12 |

P2-M18 and P2-M21 are accepted as double-guarded (debt TD-70, closeout 2026-12-04). P2-M18:
the cover element takes the pointer and the game pauses under it (`apply()`); removing one
guard leaves the behavior unchanged. P2-M21: the tween end and the final position copy both
restore the diver, and the next refresh places the shades again. Neither needs a single-guard
mutation. P2-M15 has no single-mutation form in the current code. P2-M19 is not proven
(debt A-F13 in TD-70): its pin fails on elapsed time only.

Fixtures and mocks. There is no mock of the core, the driver, the layout, or the canvas. The real
Phaser view and the real three.js view run in Chromium. The only fakes are the fixed seed and the
Red-built stress stories. The scanner self-test of V1 uses inline source strings.

## 18. Gate commands and the gate protocol

Every heavy command runs through `heavy-run.sh` with `HEAVY_MIN_AVAIL_MB=1500`. Exit code 75 means
hold: record `lock wait over 600 s` and stop. Run one heavy job at a time. Never rerun an unchanged
command after exit 124. Change the command (one file, fewer cases), then record both runs.

| Gate | Command |
| --- | --- |
| `VIEW_TEST_COMMAND` | `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 600 node_modules/.bin/vitest run tests/games/paladins-twin-soul tests/apk3d/pack-bindings.test.ts tests/apk3d/budget.test.ts --maxWorkers=1'` |
| Unit-only (set as `RED_TEST_COMMAND` and `GREEN_TEST_COMMAND`) | `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run tests/games/paladins-twin-soul --exclude "**/*.browser.test.ts" --maxWorkers=1'` |
| Single browser file (Gate B, one run for each of the four files) | `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 10 300 node_modules/.bin/vitest run tests/games/paladins-twin-soul/<file>.browser.test.ts --maxWorkers=1'` |
| Packs and budget | `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run tests/apk3d/pack-bindings.test.ts tests/apk3d/budget.test.ts tests/apk3d/imports.test.ts tests/games/shared/battle.test.ts --maxWorkers=1'` |
| `TYPE_CHECK_COMMAND` | `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 600 node node_modules/typescript/bin/tsc --noEmit'` |
| Frame command | `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 600 node --import tsx scripts/apk3d-shot.ts both --game paladins-twin-soul --first'`, then the same command with `--2d` |
| QC run command | `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 900 node --import tsx scripts/apk3d-shot.ts both --game paladins-twin-soul'`, then the same command with `--2d` |
| Closeout wide command | `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 1800 node_modules/.bin/vitest run tests/apk3d tests/games tests/old-browser tests/host --maxWorkers=1'` |

**Why two kinds of gate.** The full browser suite does not fit in the 300 s limit of a role gate.
The role gate runs the unit-only command. Four browser files, at most 150 s each, run as Gate B.
The orchestrator runs Gate B itself. It does not accept a role's claim. The mechanical gate cannot
see a red browser row, so Gate B closes that gap.

**Gates per role.**

- Red r1 (failing first). The unit-only command exits 1, not 124. Every failure is an `AssertionError`
  (no `TypeError`, no load failure, no collection error, no timeout). Gate B: each browser file fails alone
  by `AssertionError`, and Red records each exit code and each failed count. Red proves the failure in a
  clean detached worktree at the role base with only the new test files overlaid, when another
  session holds uncommitted source. The Phase 1 tests (198 at the Phase 1 close) still pass. The Red
  commit holds tests only.
  The type check shows 0 owned errors, and the total is at most the baseline of section 19.
- Green. The unit-only command exits 0. Gate B: each browser file exits 0 alone. `VIEW_TEST_COMMAND`
  exits 0, or exits 124 with the protocol below. The packs and budget command exits 0. The type check
  holds. The QC run exits 0 in 3D and in 2D with `diagnostics none` and `errors none`. Green views the frames
  after the last source change. Prettier passes on each changed file.
- Closeout. Gate B again at the final HEAD. The wide command exits 0. `apk-release.ts --check` as in
  plan.md. The static check: `git diff --name-only <phase_base_sha>..HEAD` lists only owned paths, the
  assigned shared paths, and Measure files of this track.

**Timeout protocol.** `VIEW_TEST_COMMAND` can exit 124 on a loaded machine: four browser files, four Vite
starts, and the unit files total about 470 s against a 600 s limit. Exit 124 is a hold, not a pass and not
a failure. Do not rerun the command. Record the exit code. Then record the exit code of each of the four
browser files run alone and of the unit-only command. All five at 0 satisfy the Green gate. State this in
plan.md in those words. Never write "all pass" from a run that exited 124 (A5).

## 19. Baselines

### Type-check baseline for Phase 2

The strategy role ran `TYPE_CHECK_COMMAND` once on 2026-12-02. The run started at 12:28:31Z and ended
at 12:28:54Z. HEAD was `4b73211c4fd376a5fe7c8a6637197848851b2ed3`. Only untracked run files existed.
The raw log is `measure/runs/game_paladins_twin_soul_rebuild_20261029/strategy-p2-tsc.log` (not committed).

- Exit code: 2.
- Total errors: 53.
- Owned errors (`src/games/paladins-twin-soul/` and `tests/games/paladins-twin-soul/`): 0.
- Files with errors: `assets/airship.ts` (7), `assets/rowboat.ts` (8), `assets/plank.ts` (6),
  `assets/mushroom-cap.ts` (3), `assets/waterskin.ts` (3), `assets/storytime-nut.ts` (3),
  `assets/longship.ts` (1), `assets/merchant-cart.ts` (1), `assets/wool.ts` (1),
  `assets/storytime-crayon-box.ts` (1), `assets/storytime-picture-book.ts` (1),
  `tests/storytime-faces-r2-guards.test.ts` (13), `tests/games/castle-defense/rules.adversarial.test.ts` (2),
  `tests/primary-covers-muse.test.ts` (2), `tests/part.test.ts` (1).
- Count rule: lines that match `^[^ ].*error TS[0-9]+`. Parse the labeled integers `Total errors:` and
  `Owned errors:`, not a bare digit (A3).
- The total moves with other sessions. The Phase 1 baseline was 31. The Phase 1 Red run saw 88 and
  Green r1 saw 99, from Red tests of other sessions. Green r2 saw 31. The gate
  is `Owned errors: 0` and `Total errors:` at most 53. A rise from a path of another session is not a
  Phase 2 failure. The role names the path and its owner in plan.md.

### Test baseline before Red

Phase 1 closed with `Test Files 6 passed (6)` and `Tests 198 passed (198)` on the Paladin folder
(plan.md, "Phase 1 closing evidence"). The strategy role did not rerun the suite. Red r1 records the
unit-only command result before it adds a file, as labeled lines: `Baseline tests passed: <n>`.

## 20. Round limit, late-finding rule, and pre-agreed fallbacks

The sister track needed 26 rounds. Most rounds came from new sizes, new states, and a layout that
changed after Red. This section fixes the limits before Red starts. It applies `contracts.md` of the
orchestrator skill (Round limit, Late-finding stop rule, Gap-Closing Red).

**Round plan for Phase 2.**

- Red r1 holds the full contract: rows V1 to V15, the live chains A to E, the teardown contract, and the
  shared test edits. No later Red round adds coverage that r1 omitted by plan.
- Green r1 builds both views and runs Gate B.
- Round 1: Review A, Review B (narrow), Review C, and the UX browser review run in parallel on one HEAD.
- Round 2: adversarial testing (section 17) runs on the same HEAD, before any fix. All findings of rounds
  1 and 2 go to one remediation: one Red pin task, then one Green task. That is fix round 1.
- Round 3: one re-review on the new HEAD (A, C, and the UX browser review). Its new findings are late.
- Count note. `contracts.md` names Reviews A, B, and C as one round. It does not name the UX browser
  review. If the orchestrator counts the UX review as its own round, adversarial testing becomes round
  3 and its new findings are late. The orchestrator records the count in plan.md before the reviews start.
- The contract Round limit stays: after the second remediation round for this base track, the open findings
  go to the user. A third round needs an `escalation` key in `metadata.json`.

**Late-finding rule (written now).** After round 2, each new finding goes to `measure/tech-debt.md`.
The wrong-result exception allows exactly one fix round. A finding meets it only when it names a product
file that Phase 2 delivers and states the wrong output a user sees. The plan records each call in the
exact line form `- Late finding <id>: <tech-debt|one-fix-round> (<reason>)`.

**Spec freeze.** A finding that needs a size, a text scale, a device, or a state outside section 13 is not
a defect. It is a spec amendment. The orchestrator alone decides an amendment before Red r1. After that,
the finding goes to `measure/tech-debt.md` with the cause class "outside the written spec".

**Pre-agreed fallbacks.** The orchestrator may apply one of these without asking again. Each is recorded
as a dated decision. Green and Red never apply one.

- F1: raise `COVER_BELOW` from 480 to 520 in both renderers, when the wide class at 800x480 cannot meet the
  zone rules after fix round 1.
- F2: move the 150 percent floor from 320x568 to 360x640. The 100 percent cases at 320x568 stay.

**Gap-closing rounds.** A Red round that only closes gaps declares `red_kind: gap_closing`, the gaps, and
the breakage proof for each new test (contract in `contracts.md`). It never edits a committed Red test.

## 21. Reviews, applicability, risk, and anti-pattern coverage (Phase 2)

| Review | Applies | Reason and focus |
| --- | --- | --- |
| Review A (correctness, architecture) | yes | Rows V1 to V16 against FR-11 to FR-13; no stage import; one layout function and one mapping; the teardown contract; the shared-path edits; the Red log truth (A5). |
| Review B (security) | yes, narrow, one pass | Phase 2 is the first phase that builds DOM nodes from content text: shade tags, native buttons, accessible names, and the Thai card, in two renderers. The scope is the DOM sinks only (no `innerHTML` of content, `textContent` or `setAttribute` instead) and the local server the QC script opens. A re-review runs only for a Blocker. |
| Review C (UX and API) | yes | The size matrix; touch targets; Thai and tag sizes; the cover; the accessible names; the hooks and the `Presentation` contract; the manifest and the packs. |
| Adversarial testing | yes | The mutations of section 17; the stress fixtures; resize storms (ten resizes in 1 s); a 14 letter term; the longest Thai meaning; Helper mode; hostile text. |
| UX browser review | yes | Real Chromium at 390x844, 844x390 (the cover), and 1280x720, with touch, in 3D and in 2D. It reads screenshots and the accessibility tree. |
| Phase acceptance | yes | After the review rounds. It also covers the carried Phase 1 items (section 22). |

Phase risk: P1 `medium` (closed). P2 `high`. Row risk is in section 16. The release and the shared
packs are the reason for `high`. No row is `critical`: the phase has no data loss and no credential.

| Class | Defense in Phase 2 |
| --- | --- |
| A3 | Counts are labeled integers: `Tests:`, `Total errors:`, `Owned errors:`, `Baseline tests passed:`, and `case=... sizes=<n>` in messages. |
| A4 | Every geometry loop asserts `n > 0` first. The walk asserts that it visited every size of the matrix. The scanner self-test has a passing and a failing fixture. A QC pass needs `diagnostics none` and a shot count above 0. Rows that can pass at Red are named in the Red log with their mutation. |
| A5 | plan.md quotes the exit code of each cited command. Exit 124 is a hold. "All browser files pass" lists four exit codes. |
| A6 | No status text says "rebuilt" or "fixed" before the Phase 2 acceptance. |
| A7 | V1 and V14 match import specifiers and exact tokens. They use no bare-word exclusion. They scan every file of the game folder. |
| A9 | No test reads a path under `measure/tracks/`. |
| A10 | The closeout steward runs `./measure/generate.sh`. Green does not touch `measure/generated/*`. |
| A11 | V16 and the closeout detector check the design document for paths, commands, events, and symbols that do not exist. |
| A1, A2, A8 | Not applicable. A1 and A8 are retired. A2 has no publish gate. |

Promotion candidates for the shared catalog (this role adds nothing to it): a nominal-geometry oracle (a
test reads a config number, not the live box); a single-size pass (a layout passes at one size and breaks
at the next); a leaked render loop (a browser test leaves a loop or a page alive).

## 22. Phase 1 acceptance

Phase 1 has Review A (two rounds), Review C, and adversarial evidence. It has no phase-acceptance
record. A glob for `*accept*` in `measure/runs/game_paladins_twin_soul_rebuild_20261029/` finds no file at
HEAD `4b73211c`. plan.md ends the Phase 1 evidence at "Phase 1 closing evidence (after adversarial testing)".

- A Phase 1 acceptance must run before the final acceptance. Run it before Green changes
  `view/driver.ts`, so the audited tree holds no Phase 2 change. The Phase 1 commits end at the
  adversarial test commit `569d6c68`, an ancestor of HEAD. Two commits of other tracks changed
  `core/sim.ts` later (`1dcc1043` and `9440c572`, old-browser). One changed `view2d/game.ts`
  (`5b4f5110`, audio). The acceptance reads those three commits and reruns the Paladin folder gate
  at the current HEAD.
- Scope: rows T1 to T15 and the 198 tests; mutations M1 to M45 and the 23 adversarial mutations; the
  truth of the Phase 1 plan evidence (A5); the carried items. After Phase 2 closes, the plan records the
  disposition of RA-PT-2, RA-PT-3, NB-1, NB-2, NB-3, ADV-PT-4, and ADV-PT-5.
- Families that produced Phase 1 (plan.md lines 267 to 269): Red r1 `claude`
  (`claude-code/claude-opus-5-5[1m]#high`), Red r2 `deepseek` (`deepseek/deepseek-flash#high`), Green r1
  `openai` (`openai/gpt-6.1-sol#high`), Green r2 `minimax` (`minimax-cn-coding-plan/MiniMax-M3.1-Flash`).
  Review A r1 and r2 ran on `muse` (`opencode-go/muse-spark-1.3-contributor#high`). The audit files of
  Review C and of adversarial testing carry no model id (`unknown`).
- Independence rule: the acceptance reviewer comes from none of claude, deepseek, openai, and minimax.
  Prefer a family that is not muse, so the reviewer does not audit its own Review A.

## 23. Open questions (defaults apply)

- Q-V1 (V9, V10): the shade is the tap target. Default: one native button for each shade in both renderers.
  The old card choice list leaves. Options: (b) a pointer event on the sprite with no button (the QC player
  and the access rows then have no DOM surface).
- Q-V2 (V8): the cover threshold. Default: landscape below 480 px high, in both renderers. Options:
  (b) 3D keeps its own landscape layout, as Magic Defense did until round 26.
- Q-V3 (matrix): the floor. Default: 320x568 for both text scales, and no 320x480 case. Option: add
  320x480 at 100 percent as one case.
- Q-V4 (V6, V10): the souls capacity. Default: `N` is the largest vocabulary of the demo stories. The
  souls shrink to the `SOUL_MIN_PX` floor and wrap to a second row. Option: cap the visible souls at 8 and
  show a count.
- Q-V5 (P0-1): the shared kit. Default: stack on the Magic Defense kit changes before Red. Option: Paladin
  waits for the Magic Defense merge to master.
- Q-V6 (V2, V5): the chapel model list and the camera numbers come from the mockup, which this role could
  not describe. Default: Red lists models after a human read of the mockup and keeps the camera rule to
  "above the head, looking down, 0 to 35 degrees". Green records differences in the frame task.
- Q-V7 (section 21): Review B scope. Default: narrow, one pass. Option: skip it, as the Phase 1 strategy did.
- Q-V8 (section 11): the brief names `4b73211c` as the phase base. Default: it is the role gate baseline,
  and `phase_base_sha` is the strategy commit.
- Q-V9 (section 18): the flag `--exclude` of `vitest run`. The installed vitest lists it in its CLI
  option table ("Additional file globs to be excluded from test"). The strategy role did not run it.
  Default: Red r1 confirms it on the first unit-only run. When it fails, Red lists the unit files by
  path in the plan.

## 24. Handoff checklist for the orchestrator

1. Decide P0-1 (the kit stack). Do not start Red before it.
2. Capture `phase_base_sha` after the strategy commit (section 11).
3. Copy sections 13 and 20 into plan.md. Extend the owned paths of the Red task (P0-2, P0-6).
4. Set `RED_TEST_COMMAND` and `GREEN_TEST_COMMAND` to the unit-only command (P0-3).
5. Schedule the Phase 1 acceptance with a family outside the four authors (section 22).
6. After Green, run Gate B yourself: four browser files, one run each, and record each exit code.
7. Remember that `tests/old-browser/deep-copy.test.ts` imports `tests/games/paladins-twin-soul/helpers.ts`.
   Keep the export `create`.
