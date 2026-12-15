# Riven Lands base character and fit contract

Status: in progress. The start gate is past: the Primary Advantage cutover finished on 2026-10-20 (`docs/pack-layout.md`). Owner decisions of 2026-10-09 are in `measure/riven-lands-roadmap.md`. Depends on `riven_pack_layout_20261009`. This plan owns execution status.

Rules for every phase:

- Each phase ends with a passing full suite (`vitest run`) and a passing `pnpm typecheck`. A Red test that fails stays inside its own task.
- Run every build and test through the heavy-run guard (`../advantage-pr/scripts/jobs/heavy-run.sh`). Textured builds run one at a time.
- `spec.md` defines the measures, the review gates G1 to G5, and the reviewer route. A task names its gate.
- Each task lists its files, its Red test, the normal cases, and the edge cases.

## Phase 1: Contract

- [x] Task: Make three base mockups with mmx (front, three-quarter, side, back) at 1.6 m and 5 heads in the Riven Lands language; the owner picks one or asks for a round two. e4c42f08
  Result: Designs A (wiry scout), B (sturdy villager), and C (tall wanderer) made with mmx. Brief and prompts: `docs/riven-base-mockups.md`. Images: 9 of 16 cap (`reference-designs/riven-base-mockups-20261216/`, README with pixels, bytes, sha256). Source JPEGs, costs, contact sheets, and key: `out/riven-base-mockups/` (`contact-sheet-1.png`, `contact-sheet-2.png`, `contact-sheet-3.png`). 3 calls failed with an invalid ratio and made 0 images; no per-call quota value; auth status general interval 95% to 86%. Contact sheets ready; the orchestrator looks and sends them to the owner for the pick.
  Default pick (orchestrator, 2026-12-16): design C, four-view sheet try 1 (reference-designs/riven-base-mockups-20261216/c-sheet-try1.png), because its views are consistent, its clothes are plain, and its head is the largest of the three (closest to the 5-head brief). Next best: design B try 1. Owner: Daniel can reverse this pick or ask for a round 2 (prompt change: head about one fifth of the body height; about 8 images, inside the MiniMax Token Plan). A reversal after Task 2 re-opens Task 2.
  Proportion note: none of the three mockups is exactly 5 heads (the image model does not keep a head count); Task 2 writes the proportion table from the 1.6 m and 5-head brief of the roadmap, using the chosen mockup for style, not for measures.
- [ ] Task: Write the proportion table (head, torso, limb lengths, joint positions) into `packs/riven-lands/fit.md` before any build. Take the measures from the 1.6 m and 5-head brief. Take only the style from the chosen design (design C try 1; see the Task 1 default pick note).
  Files: create `tests/riven-fit-table.test.ts` and `tests/helpers/riven-fit-table.ts` (the parser). Change `packs/riven-lands/fit.md`.
  Format: the heading `## The base (1x)` holds a table with the columns `Measure`, `x`, `y`, and `z`. The values are plain numbers in meters. A cell that does not apply holds `-`.
  Rows: `head center`, `head radii` (x, y, and z hold the three radii), `crown` (y only), and `eyes` (x for each side, and y). Then `shoulder`, `elbow`, `wrist`, `grip`, `hip`, `knee`, and `ankle` (left side, x above 0). Then `foot heel`, `foot toe`, `bone hips`, `bone chest`, `bone head`, and `bone cloak`.
  Second table: the heading `## Torso revolve` holds a table with the columns `Radius` and `y`, from the neck to the hem.
  Red: `tests/riven-fit-table.test.ts`. The Green is this task.
  Normal cases: Every required row is present. Every cell is a finite number. The `crown` y, the head radius, the head count, the head shape, and the leg share lie in the ranges of Measures.
  Normal cases (order): The y values of `shoulder`, `elbow`, `wrist`, and `grip` descend. The y values of `hip`, `knee`, and `ankle` descend and stay above 0. The `eyes` y lies between the chin and the crown. The revolve rows descend in y.
  Edge cases: A missing row fails and names the row. A value outside a range fails and names the measure, the value, and the range. A `-` in a required cell fails. The stub text of the present `fit.md` fails with `no proportion table`.
  Edge cases (format): Rows in any order parse. A unit suffix (`0.16 m`) or a decimal comma fails and names the row. The edge cases run on inline fixture strings, and one case reads the real file.
  Gate: none. The design pick (gate G1) stays Daniel's. A reversal of the pick re-opens this task.

## Phase 2: Build the base

- [ ] Task: Build `packs/riven-lands/assets/parts/humanoid-kind.ts` and `packs/riven-lands/assets/avatar-base.ts`. Iterate with `./forge render avatar-base --pack riven-lands --fast` until gate G2 passes (the five style cues of design C try 1; the cues carry no measure).
  Files: create the two sources, `tests/riven-skeleton.test.ts`, and `tests/riven-proportions.test.ts`. The tests read `fit.md` through `tests/helpers/riven-fit-table.ts`.
  Red 1: `tests/riven-skeleton.test.ts` (the skeleton test that stood in Phase 1).
  Normal cases: The bone names and parents equal those of `assets/avatar-base.ts`. `shin.L` and `shin.R` have a `split` equal to `RIVEN.split`. The clip names and loop flags equal the chibi ones. The bone of every socket in `SOCKETS` exists.
  Normal cases (joints): The joints `hips`, `chest`, `head`, `cloak`, `upperarm.L`, `forearm.L`, `hand.L`, `knife.L`, and `shin.L` equal the `fit.md` rows within 1e-6 m. Each `.R` joint mirrors its `.L` joint in x.
  Edge cases: A missing bone and an extra bone each fail and name the bone. A changed loop flag fails and names the clip. No joint lies below y = 0.
  Red 2: `tests/riven-proportions.test.ts` builds the base in process without textures, with a 300 s timeout as the sprout tests use.
  Normal cases: The height, the head radius, the head count, the head shape, and the leg share lie in the ranges of Measures.
  Edge cases: The height ignores the hair body. The built crown differs from the `fit.md` crown by 0.005 m or less. No body reaches below y = -0.001.
  Green: write `RIVEN`, `rivenHumanoid`, and the base source. The `reference` of the base is `reference-designs/riven-base-mockups-20261216/c-sheet-try1.png`.
  Gate: G2 by a vision reviewer on `render.png` (front, three-quarter, side, back). Rework for up to three rounds.
- [ ] Task: Measure the `--fast` build time of the base. Run `./forge render avatar-base --pack riven-lands --fast` three times through the heavy-run guard. The median `milliseconds` in `out/riven-lands/avatar-base/stats.json` must be 10 000 or less.
  Files: none. Record the three values and the median under this task.
  Red: none. The limit depends on the machine, so it stays out of the suite.
  Normal case: The median is 10 000 or less.
  Edge case: If the median is higher, raise `detail` of the large bodies in `rivenHumanoid` (0.006 to 0.008; `AGENTS.md`, Performance). Run `tests/riven-proportions.test.ts` again, and measure again. After three tuning rounds, record the best median in `deviation_notes` and report it to the orchestrator.
- [ ] Task: Retarget every shared clip to the Riven joints (`RIVEN.clips`: `leg`, `stride`, `lift`, `heelZ`, `toeZ`, and `reach`). Fix sinking feet. Review each strip and GIF for self-intersection.
  Files: create `tests/riven-clips.test.ts`. Change `RIVEN` in the kind file.
  Red: `tests/riven-clips.test.ts` builds the base in process.
  Normal cases: The base has the clips idle, walk, run, attack, hit, rest, cheer, and cast. `checkGround` is ok for every clip, with the tolerance 0.015 m. Each duration is 0.5 to 2 times the chibi duration.
  Edge cases: The rest-pose floor lies within 0.015 m of y = 0. A one-clip filter (`clips: ['walk']`) checks only that clip. A fixture asset whose clip sinks 0.03 m makes `checkGround` fail and name the clip.
  Command check: `./forge check avatar-base --pack riven-lands` exits 0 and prints `ground  ok`. `./forge animate avatar-base --pack riven-lands --fast --clip <name>` writes the strip and the GIF of each clip.
  Gate: G3 by a vision reviewer on every strip and GIF, with the contact pairs of `spec.md`. Rework for up to three rounds.
- [ ] Task: Add the color slots and the muted presets. Add `--pack` to `scripts/preset-colour-check.mjs`. Build textured once with `./forge all avatar-base --pack riven-lands`. Check the tint mask and the presets in the GLB.
  Files: create `tests/riven-variants.test.ts`. Change `tests/preset-colour.test.ts`, `scripts/preset-colour-check.mjs`, and the Tools table of `docs/pack-layout.md` (the script moves from out of scope to in scope).
  Red 1: `tests/riven-variants.test.ts`.
  Normal cases: The slot names are `skin`, `hair`, `eyes`, and `cloth`. The option names and their order equal the chibi base. The preset names and picks equal the chibi base.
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

- [ ] Task: Add the per-pack socket table: `packs/riven-lands/sockets.ts` and the optional `SocketTable` argument in `src/equip.ts`, `src/asset.ts`, `src/pipeline.ts`, `src/equip-check.ts`, and `src/cli/forge.ts` (spec FR-4). The chibi results stay byte-identical.
  Files: create `packs/riven-lands/sockets.ts`, `tests/equip-pack.test.ts`, and `tests/fixtures/equip-chibi-pin.json`. Change the five source files. `tests/equip.test.ts` stays unchanged.
  Pin first: before any change to `src/equip.ts`, write `tests/fixtures/equip-chibi-pin.json` from the unchanged code. It holds the `resolveEquip` output for one declaration of each socket. It also holds a mirrored `pair`, a mirrored `copy`, a `frame: 'body'`, a `twoHanded`, and a `displayOnly` case.
  Red: `tests/equip-pack.test.ts`.
  Normal cases (chibi): `CHIBI_SOCKET_TABLE` equals `{ joints: BASE_JOINTS, sockets: SOCKETS }`. `resolveEquip` gives the pinned output byte for byte, with and without the table argument.
  Normal cases (Riven): `socketTableOf` for `riven-lands` returns the table of `packs/riven-lands/sockets.ts`. That table has the socket names of `SOCKETS`, and the bone of each socket exists in the Riven base skeleton. Its joints equal the Riven base joints within 1e-6 m. A head piece resolved with it sits at the Riven head socket, not at y 0.675.
  Normal cases (scales): `validateEquip` with the Riven table passes 1.25 for `chest`. It throws on 2 and lists the allowed values. The chibi table still passes 2 and throws on 1.25.
  Edge cases (pack): A non-default pack without `sockets.ts` throws the text `Source pack '<id>' has no sockets.ts at packs/<id>/sockets.ts.`. The default pack never loads a `sockets.ts`. A non-equip asset of a non-default pack (`pack-smoke`) builds without loading `sockets.ts`.
  Edge cases (table): A table with a missing socket, an unknown socket, or a socket bone without a joint throws and names it. `jointOf('hand.R', table)` mirrors `hand.L`. A bone that is not in the table throws the text `No joint position for bone '<bone>'.`.
  Command check: `./forge check iron-helmet` and `./forge check avatar-base` (no `--pack`) print the same text as before the change.
- [ ] Task: Complete `packs/riven-lands/fit.md`. Write the display scale and anchor table on the new measures. Give each socket of `SOCKETS` one row, with its equipment classes. Add the Riven fit-scale list.
  Files: create `tests/riven-fit-anchors.test.ts`. Change `packs/riven-lands/fit.md`. The columns of the table are `Socket`, `Classes`, `Display scale`, `Fit shape`, `Anchor bone`, `Worn scales`, and `Measured reason`.
  Red: `tests/riven-fit-anchors.test.ts`.
  Normal cases: The table has one row for each socket name of `SOCKETS`. The anchor bone and the worn scales of each row equal `packs/riven-lands/sockets.ts`. Each display scale equals the Chibi Quest scale divided by 1.6 and rounded to 0.05, or the row has a `Measured reason`. The rows of grip.R, grip.L, and shield state the hand fit 0.72.
  Edge cases: A socket without a row fails and names the socket. A row with a worn scale that `sockets.ts` does not hold fails and names it. An extra row with an unknown socket fails.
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
  Normal cases: `portParity` of the Chibi Quest knight and the Riven knight gives no difference. The call lists the omission of the bone `plume` and the slot map `clothing` to `cloth`. The clip names include idle, walk, run, attack, attack2, hit, death, and victory.
  Normal cases (names): The preset names are royal, warden, and champion, with the option names of the Chibi Quest knight. The bone names equal those of the Riven base. The feathers body is rigid on `head`. The joints `hips`, `head`, and `ankle` equal those of `RIVEN`.
  Edge cases: The source builds without a `Duplicate animation` error. A missing `attack2` fails and names it. A renamed preset option fails and names it.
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
