# Test strategy: Map variants and randomized maps

Track `map_variants_randomized_20261003`. Light gates: Red, Green, Review A, Review C, phase
acceptance. Review B applies narrowly (Phase 4). This file names the tests. The plan names the tasks.
Track base: `bfc1c9d2`. Authored base for the byte-equal guard: `ae22b8e9` (an ancestor of HEAD).

## 1. Ground rules

- Row types: **[B]** behavior in node, **[A]** artifact (committed data or a source scan), **[L]** live
  behavior in Chromium or a render. An [A] row proves wiring or data only. It never proves behavior.
- Task ids number the plan tasks in order: `1.1` to `1.4`, `2.1` to `2.7`, `3.1` to `3.10` (a Red then a
  Green task for each type), `4.1` to `4.5`.
- The worktree has no `node_modules`. The orchestrator provides it before the first gate. No role
  reinstalls. `out/` is untracked, so a worktree has no built assets until a role builds them.
- Gate commands are the commands in `plan.md` ("Light gates"). Copy them exactly. Names here: UNIT,
  BROWSER, CHECK, RENDER-A, RENDER-S, TYPE. `RED_TEST_COMMAND` and `GREEN_TEST_COMMAND` are UNIT with the
  files of the task (section 3).
- Take asset facts from the file. `assets/rock-wall.ts` line 75: slot `rock`, options `grey`, `red`,
  `ice`, no presets. Never invent a slot or option name.
- A test never reads `measure/tracks/**` (A9). It reads the base list of a map with
  `git show ae22b8e9:<path>`.
- A test never writes into the real tree. CLI and page tests run with `cwd` set to a temp copy (D22).
  Each test records the state of the real `scenes/maps-seeded/rejected.json` before and after.

## 2. Defaults set by this strategy

The spec leaves these open. Red states each one in the first comment of its file. Green never changes a
Red assertion. The orchestrator reports the list at the next update. The user can reverse any item.

| # | Default | Rows |
| --- | --- | --- |
| d1 | A seed text is canonical decimal: `0` or `[1-9][0-9]*`, at most 4294967295. One input table (section 5) serves `parseSeed`, `resolveSeededRoute`, `--reject`, and `--seeds` (with N at least 1). | S3, S4, S8, RQ2, C2, U1 |
| d2 | Adjacent cells share an edge (4 neighbors). A diagonal link does not connect. An empty `targets` list gives `false`. | S5 to S7, R4, R9 |
| d3 | Sidecar cells are integer grid indices. World position is `cell * 2` meters (the 2 m tile). Red states the rule in a constant. | R4, R7, R9, T2 |
| d4 | Floating tolerance is 0.05 m. A piece floats when `at.y` exceeds the support top by more than that. Support top is the highest `at.y + restHeight` of a floor piece under the piece, or 0. | R1 |
| d5 | Rule ids: `floating`, `outside`, `in-wall`, `dead-end`, `count`, `path-blocked`, `footprint`, `disconnected`. "In a wall" tests the XZ circle only. | R1 to R9 |
| d6 | Report file fields: `type`, `slug`, `seeds` (requested), `checked` (seed list), `skipped` (seed list), `failures` (`{seed, rule, detail}`). | CG, J0 |
| d7 | `resolveSeededRoute` takes a query string with or without `?` and returns `{slug, seed}` or `null`. Other keys and any key order are allowed. | RQ0 to RQ4 |
| d8 | The check CLI argument is a type (`dungeon`, `village`, `forest`, `cave`, `tavern`). `--reject` takes a slug. A slug as a check argument exits 2. | U1, C1 |
| d9 | The fixed and movable table and its guard function live in `tests/maps/move-fixed-data.ts` (not a test file), so Phase 3 tests import it without a second registration. | M0 to M3, T1, T4 |
| d10 | `--reject` exits 2 on a corrupt or non-object `rejected.json` and leaves it unchanged. It creates `scenes/maps-seeded/` when absent. | C0, C5 |

## 3. Phases, commands, gates

Risk classes: no `critical` row exists. No auth, secret, or data loss is in scope. `--reject` writes one
repo file from validated input.

| Phase | Risk | Red command (expect) | Green gate | Closeout gate |
| --- | --- | --- | --- | --- |
| 1 Variants | high | 1.1 UNIT `tests/maps/place-variant.test.ts tests/maps/seeded-route.test.ts` (exit 1). 1.2 UNIT `tests/maps/rock-wall-variant.test.ts tests/maps/instanced-variant.test.ts` (exit 1) | 1.3 UNIT on `place-variant`, `seeded-route`, `instanced-variant` plus the regression set (section 7); TYPE. `rock-wall-variant` stays red until 1.4. 1.4 UNIT on the four Phase 1 files plus the regression set; TYPE | UNIT on the four files plus the regression set; TYPE; A1; `node measure/tools/generate.mjs --check` exit 0 |
| 2 Seeded core | high | 2.1 UNIT `tests/maps/map-seed.test.ts` (exit 1). 2.3 UNIT `tests/maps/move-fixed.test.ts` alone, `red_kind: gap_closing` (exit 0). 2.4 UNIT `tests/maps/footprints-schema.test.ts` (exit 1). 2.6 UNIT `tests/maps/check-map-seeds.test.ts` (exit 1) | 2.2, 2.5, 2.7: the UNIT file of the task (exit 0); TYPE | UNIT on the four Phase 2 files; TYPE; A1; generate check |
| 3 Map types | high for dungeon, village, cave. medium for forest, tavern | One UNIT file per Red task: `tests/maps/<type>-seed.test.ts` for dungeon, village, forest, cave, tavern (exit 1) | The type file (exit 0); CHECK `<type>` (exit 0, report per d6); TYPE; A1 | UNIT on the five type files plus the four Phase 2 files; CHECK for all five types at the closeout HEAD; G1; A1; TYPE; generate check |
| 4 Review and close | medium | 4.1 UNIT `tests/maps/review-reject.test.ts` (exit 1). 4.2 BROWSER `tests/maps/map-review.browser.test.ts` alone (exit 1) | 4.3 UNIT `review-reject` (exit 0); BROWSER file alone (exit 0); RENDER-S shots; TYPE | UNIT on `review-reject`; BROWSER file alone; A1; G2; doctor (task 4.5); `PROJECT_TESTS` once through the adversarial and final gates |

A footprints change in any Phase 3 Green task reruns CHECK for every earlier type. A new rule can change
an old verdict.

## 4. Test rows (ranked by risk, highest first inside each phase)

"Fails first" means the row fails at the Red commit on the named assertion. "Guard" means the row passes
before the change. A guard carries the title prefix `guard:` and a breakage proof (section 6). A row
marked **+** is not in the plan text. Red adds it to the named file. It closes a gap in the plan.

### Phase 1: variants (high)

Fixtures (built in the test, linear RGB written by hand): T-ROCK = one slot `rock`, default `grey`,
options `grey`, `red`, `ice`, no presets, mask `'tint'`. T-PRESET = one slot `body` (options `a`, `b`), preset
`night` = `{body: 'b'}`, mask `'tint'`. T-TWO = two slots, no presets.

| Row | Task | Type | Risk | Assertion | Red state |
| --- | --- | --- | --- | --- | --- |
| N1 | 1.2 | B | high | Two `rock-wall` placements, one `variant: 'red'`: `InstancedSet` builds 2 instanced meshes with 2 distinct material objects. Only the red mesh has `material.userData.tint`. Its `tintScale` values equal `tintScales(T-ROCK, {rock: 'red'})`. The model is a `Mesh` with a `MeshStandardMaterial` that has a `map`. The test passes the table and a `DataTexture` mask through the seam. Red names the seam in its first comment. Total instance count is 2 | fails first (1 mesh, 1 material) |
| V3 | 1.1 | B | high | Core case. `resolveVariant(T-ROCK, 'red')` `toEqual({rock: 'red'})`. `tintScales(T-ROCK, result)` gives the `rock` channel `toEqual` the hand-computed red ratio, not `[1,1,1]`. `'grey'` (the default option) also resolves, with identity scale | fails first (import) |
| V3b | 1.1 | A | high | guard: `assets/rock-wall.ts` (after `stripComments`) holds `variants:` with slot `rock` and `red: '#b5593a'`, and no `presets` key. This pins fixture T-ROCK to the real asset | guard |
| W1 | 1.1 | A | high | + After `stripComments`, `src/scene/main.ts` holds `import.meta.glob(` with `scenes/maps-seeded/*.ts`, and calls `resolveSeededRoute(`, `resolveVariant(`, and `variantKey(`. Each name is a call, not a comment | fails first |
| PL0 | 1.1 | B | high | + guard: `withSignLanguage` and `arrivalDressing` keep a piece with `variant: 'red'` (`variant` `toBe('red')`, same object). `src/scene/main.ts` is not importable, so these two carry the pipeline | guard |
| N0 | 1.2 | B | high | guard: the legacy call `new InstancedSet(list, models)` and `(list, models, flat)` for 3 assets (one has 2 mesh parts): `group.children.length` and the distinct material count equal labeled integers. `placementsOf(asset)` `toEqual` the input slice, in order. Each instance matrix equals `compose(at, yaw, scale)`. No material has `userData.tint` | guard |
| K0 | 1.1 | B | high | + `variantKey(a, v)` is equal for equal input. It differs for `(a,'red')` vs `(a,undefined)`, vs `(a,'ice')`, and vs `(b,'red')` | fails first |
| K1 | 1.1 | B | high | + No join collision. For each separator in `-`, `:`, `/`, `\|`, `@`, `#`, space: `variantKey('a<s>b', 'c')` differs from `variantKey('a', 'b<s>c')` | fails first |
| V1 | 1.1 | B | high | Unknown variants `'nope'`, `'RED'`, `' red'` on T-ROCK and T-PRESET give `null`, no throw. A non-null result goes to `tintScales` without a throw | fails first |
| V4 | 1.1 | B | high | An option name on an asset with presets (`resolveVariant(T-PRESET, 'b')`) gives `null` | fails first |
| V5 | 1.1 | B | high | T-TWO with `'red'`, and with a slot name, gives `null` | fails first |
| V8 | 1.1 | B | high | + Names `constructor`, `__proto__`, `toString`, `hasOwnProperty`, and `''` on T-ROCK and T-PRESET give `null`, no throw | fails first |
| V2 | 1.1 | B | high | `resolveVariant(T-PRESET, 'night')` `toBe('night')`. `tintScales(T-PRESET, result)` does not throw | fails first |
| RQ0 | 1.1 | B | high | For each of the five slugs and seeds `0`, `1`, `4294967295`: `resolveSeededRoute('map=seeded/<slug>-<seed>')` `toEqual({slug, seed})` with a number seed. The same with a leading `?`, with `clean&` before it, and with `&az=0` after it | fails first |
| RQ1 | 1.1 | B | high | `null` for the type names `dungeon` and `forest`, for `castle`, `Labyrinth`, `seeded/../maps/cave-1`, `seeded/labyrinth/x-1`, and for an empty slug | fails first |
| RQ2 | 1.1 | B | high | `null` for each invalid seed of the section 5 table inside `map=seeded/labyrinth-<raw>`, and for `labyrinth-1-2` | fails first |
| RQ3 | 1.1 | B | medium | `null` for `map=seeded/labyrinth`, `map=seeded/labyrinth-`, `map=seeded/`, `map=seeded` | fails first |
| RQ4 | 1.1 | B | medium | `null` for `scene=labyrinth`, `map=labyrinth-1` (no `seeded/`), and an empty query | fails first |
| N2 | 1.2 | B | high | + guard: for 2 placements of one asset, one red: `placementsOf(asset)` has both, in input order. The instance counts of the meshes sum to 2. Each instance sits at its own `at` | guard (N1 fails first) |
| VM0 | 1.2 | B | high | `scenes/maps/crystal-cave.ts` has 24 `rock-wall` pieces, each with `variant` `toBe('red')`. `scenes/maps/quarry.ts` has 23. The counts are named constants and equal the count read from the base file | fails first |
| VM1 | 1.2 | B | medium | guard: no other piece of those two maps has an own `variant` key | guard |
| VM2 | 1.2 | B | high | guard: after the `variant` key goes, each list `toEqual` the list parsed from `git show ae22b8e9:scenes/maps/<slug>.ts`. The parsed line count equals the count of `asset:` in the text. `git cat-file -e ae22b8e9^{commit}` is an explicit assertion: it fails, never skips | guard |
| N3 | 1.2 | B | medium | + guard: variant `'nope'` (and a model with no `map`) builds the mesh, no throw, no `userData.tint`. Instance count equals the placement count | guard |
| N4 | 1.2 | B | medium | + guard: `cutaway(boxes)` hides the pieces inside a box in both variant groups and keeps the others. The hidden pieces have a zero-scale matrix | guard |
| Y0 | 1.1 | A | medium | + `place-variant.test.ts` builds `const p: Place = {asset, at, variant: 'red'}` and a `Place` without `variant`. TYPE shows an error on that line at Red and none at Green | fails first (TYPE) |
| CL0 | 1.3 | B | high | guard: the regression set passes (section 7). It proves imports and manifests only. N0, N2, and TYPE prove the two `InstancedSet` callers | guard |
| L1 | 1.4 | L | high | Two shots of `scene=crystal-cave` and of `scene=quarry`, same view: `-before` (after 1.3, file without `variant`) and `-after`. The PNG bytes differ. Among the changed pixels, mean red over blue is higher in `-after`. Files go to `shots-p1/` | evidence |

### Phase 2: seeded core (high)

| Row | Task | Type | Risk | Assertion | Red state |
| --- | --- | --- | --- | --- | --- |
| R1 | 2.6 | B | high | `floating` fails a piece above the support by more than 0.05 m and passes it at 0.05 m (boundary pair). A raised floor (`restHeight` 0.3) with a piece at `y` 0.3 passes. The same piece with no floor floats. The test computes expected values by hand | fails first (import) |
| R3 | 2.6 | B | high | `in-wall` fails a prop whose centre is inside a wall radius and passes it at radius + 0.01. A wall beside a wall passes. A floor piece inside a wall radius passes | fails first |
| R7 | 2.6 | B | high | `path-blocked` fails a path cell whose centre a prop or wall footprint covers. It passes a cell covered by a floor-kind piece. Boundary pair at the radius. The exemption is by kind `floor` only | fails first |
| R9 | 2.6 | B | high | + `disconnected` fails when a cut separates entry from exit, and when a cut isolates a focal cell. The same fixture without the cut passes | fails first |
| R4 | 2.6 | B | high | `dead-end` fails a path cell with one neighbor that is not entry, exit, or focal. It passes a straight corridor, a loop, and a stub that ends on a focal cell | fails first |
| R2 + R6 | 2.6 | B | high | `outside` passes a piece exactly on each of the four edges of `bounds` and fails one 0.01 m beyond each edge | fails first |
| R5 | 2.6 | B | high | 320 pieces pass and 321 fail (`count`). The count is the whole `map` list, floors included. Both numbers are named constants | fails first |
| R8 | 2.6 | B | high | + `footprint` fails a piece whose asset has no entry in the table. `detail` names the asset. A table that lacks only an unplaced asset passes (D13 coverage rule) | fails first |
| R0 | 2.6 | B | high | A clean pair gives `{ok: true, failures: []}`. Every failing fixture above is that pair plus one change. Each gives `ok` `false` and `failures.map(f => f.rule)` `toEqual([id])` | fails first |
| S2 | 2.1 | B | high | `createRng(1)` `toEqual` the first 3 values `0.6270739405881613`, `0.002735721180215478`, `0.5274470399599522` (mulberry32). The same seed twice gives 100 equal values. Seeds 1, 2, 3 give different first 8 values. Two interleaved streams each equal their solo stream | fails first |
| S0 + S1 | 2.1 | B | high | Seed 0 first 3 values `0.26642920868471265`, `0.0003297457005828619`, `0.2232720274478197`. Seed 4294967295: `0.8964226141106337`, `0.189478256739676`, `0.7156526781618595`. Every value is in [0, 1) | fails first |
| S3 + S4 + S8 | 2.1 | B | high | `parseSeed` returns the number for each valid row of section 5 and throws for each invalid row (non-numeric, negative, non-integer, 2^32) | fails first |
| S5 | 2.1 | B | high | `isConnected` is `true` for a linked fixture and `false` for a cut fixture. A diagonal-only link is `false` (d2) | fails first |
| S6 | 2.1 | B | high | `false` for an empty cell list, for `from` not in the list, for a target not in the list, and for empty `targets` | fails first |
| S7 | 2.1 | B | medium | A ring still connects and ends. Negative cells connect. Cells `(1,11)` and `(11,1)` are not connected (no key collision) | fails first |
| M0 | 2.3 | A | high | `MOVE_FIXED` pins 5 types. Each has an entry, an exit, at least 1 focal, and at least 1 movable asset (labeled integers) | guard (gap_closing) |
| M1 | 2.3 | A | high | Each pinned fixed element exists at its pinned position in the authored map of that type (`places()` of the file). Not vacuous: the matched count is at least 1 per type | guard |
| M2 | 2.3 | A | medium | Each pinned movable asset occurs in the authored map at least once | guard |
| M3 | 2.3 | B | high | The guard function `fixedViolations(sidecar, pinned)` returns `[]` when only movable pieces move. It returns a violation when the entry, the exit, a focal, or a path end moves. Four fixtures, one each | guard (gap_closing) |
| F0 | 2.4 | A | high | `footprints.json` exists (explicit `toBe(true)`) and parses. Each entry has numeric `radius` greater than 0, numeric `restHeight` of at least 0, `kind` in `floor`, `wall`, `prop`, and `estimated` absent or `true`. No other key | fails first |
| F1 | 2.4 | A | medium | Each kind has at least 1 entry (R3 and R7 are not vacuous). Spot checks: `rock-wall` and `stone-wall` are `wall`; `stone-floor` and `cobble-floor` are `floor`. Each spot-check asset has `assets/<name>.ts` | fails first |
| F3 | 2.4 | A | high | Every asset of the five authored maps has an entry. Phase 3 rows T7 and R8 extend this to the generators | fails first |
| U0 | 2.6 | B | medium | + A child process imports `scripts/check-map-seeds.mjs` with a temp `cwd`. It exits 0, prints nothing, and creates no `measure/` folder (main guard) | fails first |
| U1 | 2.6 | B | high | + The CLI exits 2, with a non-empty stderr and no report file, for: no argument; `castle`; `labyrinth` (a slug); `dungeon --seeds 0`, `-1`, `abc`, `1.5`; `dungeon --seeds` (no value); `dungeon extra` | fails first |

### Phase 3: map types (T rows run for each type)

| Row | Task | Type | Risk | Assertion | Red state |
| --- | --- | --- | --- | --- | --- |
| T2 | 3.x Red | B | high | For seeds 1 to 10: `isConnected(sidecar.path, entry, [exit, ...focal])` is `true`. The test also removes one middle path cell and shows `false` (it can detect a cut) | fails first (import) |
| T4 | 3.x Red | B | high | For seeds 1 to 10: `fixedViolations(sidecar, pinned, placed)` is `[]`, where `placed` is the generated map's fixed pieces (entry, exit, focal, path ends stay, and every pinned piece stands at its authored position) | fails first |
| T1 | 3.x Red | B | high | For the pairs (1,2), (1,3), (2,3): at least 25 percent of the movable pieces change position. Movable means an asset of the pinned movable list. The movable count is at least 20. The same seed against itself gives 0 percent | fails first |
| T0 | 3.x Red | B | high | `generate(s)` twice `toEqual` (map and sidecar), for seeds 1, 2, 3, and 4294967295 | fails first |
| T5 | 3.x Red | A | high | The committed `scenes/maps-seeded/<slug>-<seed>.ts` and sidecar for seeds 1 to 3 `toEqual` `generate(seed)` (no stale file) | fails first (files absent) |
| T6 | 3.x Red | A | medium | The committed `.ts` has the header `GENERATED by scripts/design-<slug>-seeded.mjs, seed N` and `export const seed = N`. The sidecar `seed` equals N. N is parsed as a labeled integer | fails first |
| T3 | 3.x Red | B | high | For seeds 1 to 10: the piece count is at most 320 and at least half the count of the authored map of that type (non-vacuous) | fails first |
| T7 | 3.x Red | A | high | + Each asset placed by seeds 1 to 3 has `assets/<name>.ts` and an entry in `footprints.json` | fails first |
| T8 | 3.x Red | A | medium | + After `stripComments`, the generator imports no `scripts/design-*.mjs` file other than a `*-seeded.mjs` one (an authored design script writes files at import) | fails first |
| CG | 3.x Green | B | high | CHECK `<type>` exits 0. The report parses. `seeds` is 50. `checked.length + skipped.length` is 50. `failures` is `[]`. `skipped` equals the `rejected.json` entry for the slug, or is empty. `git status --short -- scenes scripts` is empty after the run (the check wrote only the report) | evidence |

Per-type notes (what makes each type risky):

| Type | Slug | Authored source (unchanged) | Risk note |
| --- | --- | --- | --- |
| dungeon | labyrinth | `scenes/maps/labyrinth.ts` (JSON-style lines) | Maze corridors have natural dead ends. The sidecar `path` is the guaranteed path only. R3 and R7 on stone walls |
| village | village | `scenes/village.ts` (hand-built function) | The owner rejected rivers with no destination. A path crosses the river on a bridge. River is `floor` kind |
| forest | grove | `scenes/maps/grove.ts` | Trees block paths (R7 radius). No walls. Irregular edge (R2) |
| cave | cave | `scenes/maps/cave.ts` | Rock-wall rim (R3). Winding path. Dark light by slug |
| tavern | tavern | `scenes/tavern-interior.ts` (hand-built function) | Dense furniture against the path (R7). Small bounds (R2). Interior light by slug |

### Phase 4: review and close (medium)

| Row | Task | Type | Risk | Assertion | Red state |
| --- | --- | --- | --- | --- | --- |
| C1 | 4.1 | B | high | Each invalid slug of section 5 (`dungeon`, `forest`, `Cave`, `cave `, `../cave`, `cave/1`, `__proto__`, `constructor`, empty) with seed 1: exit 2, stderr non-empty, `rejected.json` absent (if absent before) or byte-equal (if present before) | fails first |
| C2 | 4.1 | B | high | Each invalid seed of section 5 with slug `cave`: same effects as C1 | fails first |
| C0 | 4.1 | B | high | `--reject labyrinth-2` in a temp copy with no `scenes/maps-seeded/`: exit 0. `rejected.json` `toEqual({labyrinth: 2})`. `docs/map-review.html` is not created (no build). The real `rejected.json` is unchanged | fails first |
| C3 | 4.1 | B | high | `cave-2` then `cave-3` gives `{cave: 3}`. `cave-2` twice gives `{cave: 2}` and leaves the file bytes equal | fails first |
| C4 | 4.1 | B | high | + `cave-2` then `tavern-3` gives `{cave: 2, tavern: 3}` | fails first |
| C5 | 4.1 | B | medium | + A corrupt or array `rejected.json` gives exit 2 and the same bytes (d10). `--reject` without a value, and with two values, exit 2 | fails first |
| J0 | 4.1 | B | medium | + In a temp copy after `--reject labyrinth-2`, CHECK `dungeon --seeds 3` exits 0 with `skipped` `[2]` and `checked` `[1, 3]` | fails first |
| B1 | 4.2 | L | high | A click on "Reject seed" on card `seeded-labyrinth-2` downloads JSON `toEqual({slug: 'labyrinth', seed: 2})` (number seed). A click on `seeded-tavern-3` downloads `{slug: 'tavern', seed: 3}` | fails first |
| B2 | 4.2 | L | high | A second click on the same control gives no second download within 1 s and leaves the page state equal. The first click gave a download (present before absent) | fails first |
| B0 | 4.2 | L | high | 15 cards `seeded-<slug>-<seed>` for the five slugs and seeds 1, 2, 3 (labeled integer). Each shows its seed and 3 images with `naturalWidth` above 0 | fails first |
| B3 | 4.2 | L | medium | + A fixture `rejected.json` `{labyrinth: 2}` leaves 14 cards and no `seeded-labyrinth-2`. Without the file there are 15 | fails first |
| B6 | 4.2 | L | high | + Every request of the page is `file:`, `data:`, or `blob:`. Zero `http` request. No download happens without a click | guard |
| B7 | 4.2 | L | medium | + After all actions, `localStorage` keys equal the keys before the change (`map-review-v1`). `sessionStorage` and cookies stay empty | guard |
| B4 | 4.2 | L | medium | + An old-format card in the fixtures keeps its 3 images, its Accept and Reject marks, and its export row keys (`map`, `decision`, `note`, `agentRating`) | guard |
| H1 | 4.2 | A | medium | + After the browser Red commit: `vitest list --config vitest.config.ts --filesOnly` lists no `*.browser.test.ts` and lists the new unit files. `vitest list --config vitest.browser.config.ts --filesOnly` lists the new browser file and `tests/host/selector-2d.browser.test.ts` | guard |
| L3 | 4.3 | L | high | The real page built from real input: 15 seeded cards, and every `img` of the page loads (`naturalWidth` above 0). The 45 seeded shot files exist at `docs/map-mockups/seeded-<slug>-<seed>-{top,3q,side}.png` | evidence |
| L2 | 4.3 | L | high | Each RENDER-S command prints one `shot` line per requested name, no `fail` line, no `page error:` line, and no status line that names a missing asset. Each PNG is over 10 KB. A seeded shot of a dark slug has a mean luminance within 0.6 to 1.67 times that of the authored shot of the same slug (a day-lit seeded dungeon fails) | evidence |

### Track-wide guards

| Row | Where | Type | Assertion |
| --- | --- | --- | --- |
| A1 | Every phase closeout, 4.5 | A | `git diff --exit-code ae22b8e9 -- scenes/maps/labyrinth.ts scenes/village.ts scenes/maps/grove.ts scenes/maps/cave.ts scenes/tavern-interior.ts scripts/design-labyrinth.mjs scripts/design-grove.mjs scripts/design-cave.mjs assets/rock-wall.ts` exits 0 |
| G1 | Phase 3 closeout | A | `scenes/maps-seeded/` holds 15 `.ts` and 15 sidecar `.json` named `<slug>-<seed>` (labeled integers) and `footprints.json` |
| G2 | Phase 4 closeout | A | `rejected.json`, when present, parses as `{<slug>: uint32}` with slugs from the five |

Acceptance map: criterion 1 (field and render): V0 to V8, K, Y0, PL0, W1, N0 to N4, L1. Criterion 2 (fallback):
V1, V4 to V8, N3. Criterion 3 (rock walls in two maps): VM0 to VM2, L1. Criterion 4 (seeded generators):
T0, T1, T5, T6, S0 to S2. Criterion 5 (connected path): T2, S5 to S7, R4, R7, R9, CG. Criterion 6 (check
script): R0 to R9, U0, U1, CG. Criterion 7 (authored files): A1. Criterion 8 (seed on the page, reject):
B0 to B3, C0 to C5, J0, L3.

## 5. Input tables (every parser uses these)

Seed, valid: `0`, `1`, `42`, `4294967295`. Seed, invalid: empty, `-1`, `+1`, `1.5`, `1e3`, `0x10`,
`abc`, `1abc`, ` 1`, `1 `, `007`, `-0`, `4294967296`, `99999999999999999999`, `NaN`, `Infinity`. For
`parseSeed` as a number: `-1`, `1.5`, `NaN`, `Infinity`, `2**32`, `null`, `undefined` throw. Slug, valid:
`labyrinth`, `village`, `grove`, `cave`, `tavern`. Slug, invalid: see C1. A test covers the whole table
for its parser. A fix for one form covers the table.

## 6. Red rules, guard proofs, mutations

Red rules:

1. A Red row fails on an assertion that names expected and actual values. A new module named in D4,
   D12, or the plan (`src/scene/variant.ts`, `scripts/lib/map-seed.mjs`, `scripts/check-map-seeds.mjs`, a
   seeded generator) may fail at its unresolved import. A launch error or a syntax error does not count.
2. TS7016 errors for a missing `.d.mts` file are expected at Red. TYPE runs at Green.
3. Use `toBe` or `toEqual` on values the test writes by hand. Never compute the expected value with the
   function under test. No snapshot. No `toBeTruthy` on a key. No `skip`, `todo`, or `it.fails`.
4. Counts are named constants (24, 23, 5 types, 15 cards, 50 seeds, 320, 321). A scan that finds a number
   other than its constant fails (A3, A4).
5. Fixtures: a failing fixture is the clean control plus one change. The control passes in the same file.
6. Task 2.3 declares `red_kind: gap_closing`, `gaps: M0, M1, M2, M3`, and a `breakage_proof:` line. Its
   command names `tests/maps/move-fixed.test.ts` only and passes. Task 1.2 is a normal Red round that
   fails (N1, VM0 fail first). The plan words N1 as both failing-first and `gap_closing`. The gap-closing
   gate expects a pass, so N1 stays failing-first.
7. A Green commit never changes a Red assertion. A wrong test returns to Red.

Guard proofs. Red edits production for each guard, runs the one file, records the failing row on the
`breakage_proof:` line, restores with `git checkout -- <path>`, and shows `git diff --stat -- src scenes assets` empty:

| Guard | Temporary edit | Must fail |
| --- | --- | --- |
| N0 | `instanced.ts` clones the material for each placement | N0 |
| N2 | `instanced.ts` `placementsOf` returns the first placement only | N2 |
| N3 | `instanced.ts` sets `userData.tint` on every material | N3 |
| N4 | `instanced.ts` `cutaway` skips the last part | N4 |
| VM1 | add `variant: 'red'` to a non-rock-wall line of `quarry.ts` | VM1 |
| VM2 | change one coordinate in `crystal-cave.ts` | VM2 |
| V3b | remove the `red` option from `assets/rock-wall.ts` | V3b |
| PL0 | `sign-language.ts` rebuilds pieces without `variant` | PL0 |
| A1 | `printf '\n' >> scenes/maps/cave.ts` | A1 exit 1 |
| M0 to M3 | in-test fixtures (a moved exit, entry, focal, path end) plus a one-cell edit of the pinned entry of one type | M1, M3 |
| B6, B7 | adversarial pass only (mutation M32, M33) | B6, B7 |

Mutations for the adversarial pass (temporary edit, restore, each must fail the named rows):

| M | Mutation | Must fail |
| --- | --- | --- |
| M1 | `resolveVariant` returns the variant string with no guard | V1, V4, V5, V8 |
| M2 | `resolveVariant` checks slot options before presets | V4 |
| M3 | `resolveVariant` takes the first slot when there are 2 slots | V5 |
| M4 | `resolveVariant` ignores a null mask | V7 |
| M5 | `resolveVariant` looks up with `in` or a plain index (prototype names) | V8 |
| M6 | `resolveVariant(null, v)` throws | V6 |
| M7 | `variantKey` joins with `-` or no separator | K1 |
| M8 | `resolveSeededRoute` rejects seed 0, accepts `1abc`, accepts a type name, or accepts `scene=` | RQ0, RQ1, RQ2, RQ4 |
| M9 | `InstancedSet` groups by asset only | N1, N2 |
| M10 | `InstancedSet` groups by variant only | N0, N1 |
| M11 | `InstancedSet` clones the material for each placement | N0 |
| M12 | `InstancedSet` tints every group | N0, N1, N3 |
| M13 | The variant groups are not in `cutaway` parts | N4 |
| M14 | `placementsOf` drops variant placements | N2 |
| M15 | `withSignLanguage` rebuilds pieces without `variant` | PL0 |
| M16 | `createRng` uses `Math.random`, or shares state between streams | S0 to S2 |
| M17 | A generator reads `Math.random` or `Date.now` | T0 |
| M18 | A generator ignores the seed, or yields 2 layouts (`seed % 2`) | T1 |
| M19 | A committed seed file differs from `generate(seed)` | T5 |
| M20 | `isConnected` uses 8 neighbors, or a string key without a separator | S5, S7 |
| M21 | R1: `>=` for `>`, or skip the raised floor | R1 |
| M22 | R2 or R6: check max edges only, or `<` for `<=` | R2 + R6 |
| M23 | R3: point test with no radius, or flag a wall beside a wall, or flag floors | R3 |
| M24 | R4: flag entry, exit, or focal, or count diagonal neighbors | R4, S5 |
| M25 | R5: `>=` for `>`, or count the sidecar | R5 |
| M26 | R7: include floor kind, ignore the radius, or test walls only | R7 |
| M27 | R8: skip an asset with no entry | R8 |
| M28 | R9: test entry to exit only (focal ignored) | R9 |
| M29 | `checkRules` returns `ok: true` with failures, or reports only the first rule | R0 and each failing row |
| M30 | The CLI exits 0 on a failure, exits 1 on usage error, or writes no report | U1, CG, and a run on a broken generator |
| M31 | The CLI has no main guard, or ignores `rejected.json` | U0, J0 |
| M32 | The page makes a request, or downloads on load | B6 |
| M33 | The page writes a new storage key | B7 |
| M34 | `--reject` accepts a type name, uses `parseInt`, or reads a path from argv | C1, C2 |
| M35 | `--reject` replaces the whole file, or builds the page | C4, C0 |
| M36 | `--reject` keeps the first seed of a slug (no replace) | C3 |
| M37 | The control downloads the first card's seed, or a string seed | B1 |

Adversarial scope per phase: Phase 1 M1 to M15. Phase 2 M16, M20 to M31. Phase 3 M17 to M19 (each type).
Phase 4 M32 to M37. The plan line "seed helper and check-script rules only" is narrower. This strategy
follows the orchestrator brief. The orchestrator aligns the plan line.

## 7. Architecture guardrails and changed-contract risks

- `Place` gains one optional field. About 108 map files use `Place`. TYPE shows any break. A piece
  without `variant` renders as before (V0, N0).
- `InstancedSet` has two callers: `src/games/shared/battle/stage3d.ts` and
  `src/games/labyrinth/view/maze.ts`. Any new constructor argument is optional. N0 uses the legacy call.
- Import boundary (`tests/apk3d/imports.test.ts`): `apk3d/stage` may import `apk3d/avatar`, not `src/scene/`.
  So `instanced.ts` takes `applyTint` from `compose.ts` and never imports `src/scene/variant.ts`.
- `compose.ts` gains one export. `tests/apk3d/avatar-compose.test.ts` stays green. The export changes no behavior.
- `?instanced=0` and skinned pieces ignore `variant` (D3 covers the instanced path). Review C records
  this limit. No doc claims otherwise.
- `withSignLanguage` adds a signpost (never an obelisk, because the signpost push
  comes first and `signpost` is in `LANDMARKS`) or a door and a banner to every
  non-storytime scene, as its branch requires.
  `checkRules` never sees them. A seeded shot shows them. Compare shots with that in mind.
- A seeded file adds a second glob over a folder that has no file until Phase 3. An empty match is `{}`.
  The UX browser review loads a valid route with no file (`map=seeded/labyrinth-99`) and expects no hang.
- Regression set (Phase 1 Green and closeout): `tests/apk3d/pack-bindings.test.ts`,
  `tests/apk3d/imports.test.ts`, `tests/apk3d/avatar-compose.test.ts`, `tests/games/labyrinth/view.test.ts`,
  `tests/games/archers-revenge/manifest.test.ts`, `tests/games/castle-defense/manifest.test.ts`,
  `tests/games/magic-defense/manifest.test.ts`, `tests/games/paladins-twin-soul/manifest.test.ts`. These
  suites build no `InstancedSet`. They prove imports and manifests only.
- TYPE: run `node node_modules/typescript/bin/tsc --noEmit` at `phase_base_sha` and save the error lines.
  At the end of the phase, no error line names a file that the phase changed. The known baseline stays
  open debt (TD-35 to TD-39).

## 8. Browser rules

1. One browser file per run. Never group it with a unit file or another browser file. Two browser files
   exist (`tests/host/selector-2d.browser.test.ts` and the new one).
2. Use this command, with only the file changed (it is the BROWSER gate of the plan):
   `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 10 300 node_modules/.bin/vitest run --config vitest.browser.config.ts tests/maps/map-review.browser.test.ts --maxWorkers=1'`
3. The page is static. The test builds it with `--maps tests/maps/fixtures` in a temp copy and opens it
   with a `file://` URL. It needs no vite server. If a test starts one, it uses a random port, no file
   watcher, and `hmr: false`. It stops the server in `afterAll`.
4. Block and record every request. Real input only: a real click on the control and
   `page.waitForEvent('download')`.
5. Teardown: close each page in `afterEach` (try/finally). Close the browser in `afterAll`, also on failure.
   Remove the temp copy. After each gate run the orchestrator checks that no chrome or vite process of this
   worktree remains: `pgrep -fa forge-worktrees/map-variants`.
6. The Red log shows the guard rows (B6, B7, B4) passing in the run that fails B0 to B3. This proves the
   harness is healthy.
7. The browser file never joins `PROJECT_TESTS`. The adversarial role runs M32, M33, and M37 through the
   BROWSER gate, file alone.

## 9. Render rules

1. Run each render through `heavy-run.sh` with `timeout -k 30 600`, as the plan RENDER-A and RENDER-S
   commands show. One type per command. A type with more than 6 shots splits into one command per seed
   (D23). Views: top `az=0&el=88&dist=36`, three-quarter `az=32&el=50&dist=46`, side `az=90&el=10&dist=40`.
2. Run in the main checkout after the merge (D9). A worktree run first builds `out/` with
   `./forge all <asset>` for each placed asset. Never use an `out/` of unknown revision.
3. Start `node_modules/.bin/vite --port 5199` first. Check that the port is free. Stop the server after
   the run. If neither render path is available, the phase acceptance records the gap. It never claims
   live proof (A5, A6).
4. Evidence per command: one `shot` line for each requested name, no `fail` line, no `page error:` line,
   and a PNG over 10 KB. Evidence goes to `measure/runs/map_variants_randomized_20261003/shots-p1/` and
   delivered Phase 4 shots are the 45 tracked files in `docs/map-mockups/`; no
   `shots-p4/` folder exists. A seeded shot uses `<name>=map=seeded/<slug>-<seed>&clean&<view>`. An authored shot uses
   `scene=<slug>`.

## 10. Review applicability

| Review | Applies | Scope |
| --- | --- | --- |
| Review A (correctness) | yes, every phase | Phase 2 also reads the move/fixed guard (2.3) before Phase 3 starts |
| Review B (security) | narrow, Phase 4 only | The `--reject` argument checks (C1, C2, C5, C6) and the file it writes (C0, C3, C4, G2). No network and no new browser storage (B6, B7). No other phase |
| Review C (UX and API) | yes, every phase | Names and shapes: `resolveVariant`, `variantKey`, `resolveSeededRoute`, `createRng`, `parseSeed`, `isConnected`, `checkRules`, `loadMapData`, `generate`, the query, the sidecar, the report, the CLI exit codes |
| UX browser review | yes, Phase 1 and Phase 4 | Phase 1: the two variant maps (L1). Phase 4: `docs/map-review.html` and one seeded view per type (L2, L3). Viewports 390x844, 320x568, 844x390, 1280x720 |
| Adversarial testing | yes, every phase | Section 6 mutations, scoped per phase |

UX browser review checks, per viewport: the seeded card shows its seed and 3 shots; the Reject control
stays reachable; nothing scrolls sideways; the red wall reads as red and is not blown out. Write
evidence to `measure/runs/map_variants_randomized_20261003/`. The orchestrator starts a vite dev server
without a file watcher, sets `PROJECT_DEV_URL`, and stops it afterward. Phases 2 and 3 have no UX path.
If the role gate treats a Phase 3 path as UX-relevant, run one seeded view per type.

## 11. Anti-pattern coverage

Catalog: `references/anti-pattern-catalog.md` of the measure-orchestrator skill. This repo has no
`measure/anti-patterns.md`. A1 and A8 are retired. A2 does not apply (no publish gate).

| Phase | Class | Defense |
| --- | --- | --- |
| 1 to 4 | A3 | Named integer constants. A scan that finds another number fails. Reports use labeled fields (`seeds`, `checked`) |
| 1 | A4 | VM2 parses a line count that equals the `asset:` count. N1 asserts instance counts above 0. `git cat-file` fails, never skips. Guards carry proofs |
| 2 | A4 | S6 and R0 controls. A failing fixture has a passing control. M0 and F1 stop empty tables. `isConnected` gives `false` for empty `targets` |
| 3 | A4 | T1 needs at least 20 movable pieces. CG needs `seeds` of 50 and a parsed report. T2 shows a cut fixture fails |
| 4 | A4 | B2 asserts a download before it asserts none. B0 counts 15 cards. L3 counts 45 shots |
| 1 to 4 | A5 | A task becomes `[x]` only with a commit sha and a gate exit code. Render claims need the shot files |
| 3, 4 | A6 | No note in `measure/tracks.md` says "resolved" or "done" for the maps before the Phase 4 shots and the browser gate pass |
| 1, 2 | A7 | The unknown-variant names come from the real table. R7 exempts by kind `floor` only. W1 and V3b read code after `stripComments` |
| 1 to 4 | A9 | No test reads `measure/tracks/**`. VM rows read `git show ae22b8e9:` |
| 1 to 4 | A10 | Run `node measure/tools/generate.mjs --check` after new files. Regenerate when it fails |
| 4 | A11 | Check each backticked path in the changed docs: `scenes/maps-seeded/rejected.json`, `scripts/map-review-page.mjs`, `scripts/check-map-seeds.mjs`, the `.d.mts` files |

## 12. Intentionally red state

- After 1.1 and 1.2 the branch holds red tests on purpose: all V, K, RQ, W1, Y0, N1, VM0 rows. Guard rows
  (N0, N2 to N4, PL0, V3b, VM1, VM2) pass. After 1.3 only VM0 stays red, until 1.4. The Green 1.3 log
  names it.
- Phase 2: 2.1 is red until 2.2. 2.3 passes (gap-closing). 2.4 is red until 2.5. 2.6 is red until 2.7.
- Phase 3: one type file is red at a time (Red, then Green). Later types do not exist yet.
- Phase 4: 4.1 and 4.2 are red until 4.3.
- `PROJECT_TESTS` is not a gate while a Red file stands. Never merge or push a red state to `master`.
- A documentation or artifact row ([A]) never replaces live proof. Live proof is the BROWSER gate, the
  shots, and the UX browser review.

## 13. Phase base rule

The orchestrator captures `phase_base_sha` with `git rev-parse HEAD`, after the commit of this strategy
and before the first role of the phase edits a file. Never edit a captured SHA.

- Phase 1: after the commit of this file, before Task 1.1. The base is `bfc1c9d2` plus this strategy
  commit. `bfc1c9d2` alone is not the base.
- Phase 2: after the Phase 1 closeout, before Task 2.1.
- Phase 3: after the Phase 2 closeout, before Task 3.1. Phase 4: after the Phase 3 closeout, before Task 4.1.
- A commit after a review sends the phase back to Review A and Review C on the new HEAD. The base stays.
