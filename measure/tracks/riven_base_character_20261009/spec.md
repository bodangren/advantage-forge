# Riven Lands base character and fit contract

## Purpose

Build the Riven Lands humanoid base, the equipment fit contract, and the porting recipe that every rigged
Riven Lands family uses. The base is the counterpart of the chibi humanoid kind
(`assets/parts/humanoid-kind.ts`, `assets/avatar-base.ts`) and of `docs/equipment-fit.md`.

## Owner decisions (2026-10-09)

- Scope order: the game set first, then the rest of the catalog by family.
- Base figure: about 1.6 m tall and 5 heads tall. Not chibi.
- Skeleton: the same bone, clip, and socket names as Chibi Quest. Only joint positions and proportions change.
- Track split: foundation tracks plus one production track per catalog family.
- Build work starts after the Primary Advantage cutover is complete. Track creation and planning may start now.

## Art direction

Riven Lands is the asset pack for secondary students (grades 7 to 12) in Reading Advantage. It keeps the
gameplay meaning, the map positions, the pivots, and the interaction points of Chibi Quest. Only the
proportions and the surface treatment change (`docs/pack-layout.md`, `docs/hamlet-mockups/README.md`).

- Architecture: tall, narrow gables, heavy stone footings, exposed timber braces, dark slate roofs, rugged ground, gnarled trees, and muted earth colors.
- Characters: no chibi proportions, no gore, and no realistic horror detail. Soft, color-matched edges and smooth shading. The face, the ears, and the key gear read at 128 pixels.
- Palette example (goblin warrior): olive skin, dark earth cloth, brown leather, and bronze metal.
- Content: rated G (owner, 2026-10-04).
- References: `docs/hamlet-mockups/riven-lands-v2.png` and `reference-designs/riven-goblin-warrior-20260925/`.

## Measures

Each term in this table has one meaning in this track. Units are meters. The figure stands on y = 0 and faces +Z. +X is the character's left.

| Term | Definition | Range |
| --- | --- | --- |
| Height | The top of the `skin` body of the built base, in the mesh bounds (hair and gear are not counted) | 1.55 to 1.65 m |
| Head radius | `head[1]`, the vertical radius of the head ellipsoid, in `RIVEN` and in `fit.md` | 0.15 to 0.17 m |
| Head count | The height divided by twice the head radius | 4.75 to 5.25 |
| Head shape | `head[0]` and `head[2]`, each divided by `head[1]` | 0.75 to 1.0 |
| Leg share | The y of the hip joint divided by the height | 0.45 to 0.55 |

The owner said "about 1.6 m" and "about 5 heads". The ranges state that tolerance: about 3 percent of the height and 5 percent of the head count. A change of a range needs an owner decision. The head shape range makes the rule "not chibi" testable: the chibi head is wider than tall (radii 0.205 x 0.2 x 0.19).

The pass tables of `scripts/proportion-check.mjs` hold Chibi Sprouts ranges only, and the script has no `--pack` option. `docs/pack-layout.md` (Tools) gives the Riven ranges to this track. The ranges above live in `tests/riven-fit-table.test.ts` (the table of `fit.md`) and in `tests/riven-proportions.test.ts` (the built base). This track does not change the script.

## Review gates

Five gates need a person or a vision model. The table names the judge, the input, the pass rule, and the record of each gate. The builder never judges its own work (owner, 2026-10-05).

A vision reviewer is a session on the route that `ra-quota pick vision-review` gives. The pick passes `--not-family` once for the family of the builder and once for the family of the picture model (MiniMax). Only gate G1 is human only.

| Gate | Judge | Input | Pass rule | Record |
| --- | --- | --- | --- | --- |
| G1 Design pick | Daniel only (human only; a round 2 of mockups also needs his money gate) | `out/riven-base-mockups/contact-sheet-*.png` | Pending: Daniel keeps design C try 1 or names another design | A pending entry under Phase 1 Task 1 of `plan.md`; the default pick is not the decision |
| G2 Style match of the base | Vision reviewer | `out/riven-lands/avatar-base/render.png` beside `reference-designs/riven-base-mockups-20261216/c-sheet-try1.png` | Each of the five style cues below is a yes | One JSON file for each round in `measure/runs/riven_base_character_20261009/` |
| G3 Clip strips | Vision reviewer | The strip and the GIF of every clip (`anim/<clip>.png`) | No contact pair below shows one body part inside another, and each clip reads as its name | The same folder |
| G4 Face at 128 px | Vision reviewer | `sprites/preview.png` | The eyes, the brows, the nose, and the mouth are each visible in the front sprite and in the two front three-quarter sprites | The same folder |
| G5 Ratings | Independent vision reviewer | Review cards of `scripts/review-cards.py` | `overall` is 7.5 or more for the base, the knight, and the goblin warrior | `packs/riven-lands/reviews.json`, through `scripts/record-reviews.py` |

The five style cues of gate G2 come from design C try 1 (`docs/riven-base-mockups.md`): (1) a tall, slim adult who does not read as chibi; (2) a long torso with slim arms and legs; (3) a heart-shaped face with high cheekbones and arched brows; (4) plain, muted underclothes (tunic, belt, trousers, shoes) in the Riven palette, with options in the saturation family of the default; (5) front, side, and back views of one figure at one height. No mockup is exactly 5 heads, so the mockup sets style only. The measures come from `fit.md`.

Gate G1 is pending. The orchestrator's default pick of design C try 1 is a working input, not Daniel's decision. If Daniel changes the design, update the G2 cues, the `reference` of Phase 2 Task 1, and the affected G2 and G5 evidence in the same change.

The contact pairs of gate G3 are hand and thigh, forearm and torso, upper arm and torso, knee and chest, and hair and shoulder. A gate that fails goes back to its build task. After three rounds, the roadmap stop rule applies: the row goes on the follow-up list.

For gate G5, the reviewer reads `measure/tracks/asset_review_audit_20261005/reviewer-brief.md`. Two criteria change for this pack. "Mockup match" compares the built asset with its named identity reference, not with a mockup. A card without a mockup shows the "no mockup" panel (`scripts/review-cards.py`:79-86). "Proportion and appeal" scores the base against the Measures table of this spec and the Riven style cues, not chibi appeal. The knight identity reference is `docs/hero-mockups/knight_001.jpg`. The goblin warrior identity reference is `reference-designs/riven-goblin-warrior-20260925/`. The Riven style reference is `reference-designs/riven-base-mockups-20261216/c-sheet-try1.png`. The bar of 7.5 stays.

## Functional requirements

- FR-1: `packs/riven-lands/assets/parts/humanoid-kind.ts` is the Riven humanoid kind. It exports `RIVEN`, a full `HumanoidProportions` table of the 1.6 m, 5-head figure (see Measures). It also exports `rivenHumanoid(kind)`, a `HumanoidKind` built on the shared humanoid factory with Riven proportions. `rivenHumanoid` takes every `HumanoidKind` option and keeps the color slots `skin`, `hair`, `eyes`, and `cloth` of the chibi kind (`cloth` colors the undershirt).
  - Decision (reuse): a proportions entry plus a thin wrapper, not a copy of the shared kind. The shared factory builds the skeleton, torso, limbs, fists, undershirt, trousers, shoes, hair, tint slots, and clips from kind proportions. The clips scale through `clips.leg`, `clips.stride`, and `clips.lift`. A copy would duplicate that code. `ADULT` is the nearest table (a 1.5 m figure with a head factor of 0.8), but `scaled()` is not exported. So `RIVEN` is a full table in the pack file, and the shared file stays unchanged.
  - The Riven face reads as an adult and does not read as chibi. The shared face paint uses fixed meter sizes made for a 0.2 m head. If those sizes read as chibi on the Riven head, the wrapper repaints the face. If a repaint cannot fix the face, the builder stops and reports. The fallback is a default-safe option of the shared kind, proved with mesh identity.
- FR-2: `packs/riven-lands/assets/avatar-base.ts` is the pack's avatar base, built with `rivenHumanoid`. It has the bone names of `assets/avatar-base.ts`, with the knee `split` bones `shin.L` and `shin.R`. It has the same parents, the same clip names, and the same socket names. Only joint positions and proportions change. Its measures lie in the ranges of Measures.
- FR-3: Every clip of `assets/avatar-base.ts` plays on the Riven base: idle, walk, run, attack, hit, rest, cheer, and cast. Clip names and loop flags stay. Clip timing, stride, and lift may change for the taller figure. Each duration stays within 0.5 to 2 times the chibi duration.
  - Automated check: `./forge check avatar-base --pack riven-lands` exits 0 and prints `ground  ok`. No clip sinks more than 0.015 m below the rest-pose floor. The line `result  no held items to check` of that command is not a self-intersection check.
  - No tool in the repository measures self-intersection of the body. Gate G3 judges it: a vision review of the strip and the GIF of each clip from `./forge animate avatar-base --pack riven-lands --fast --clip <name>`, with the contact pairs named above.
- FR-4: `packs/riven-lands/fit.md` is the fit contract of the Riven base, in the format of `docs/equipment-fit.md`. It holds the proportion table. It holds the display scale and anchor table, with one row for each socket and the equipment classes that use it. It holds the Riven fit-scale list below. The sockets are hair, head, chest, shoulders, back, hands, waist, feet, grip.R, grip.L, and shield.
  - Decision (sockets per pack): `packs/riven-lands/sockets.ts` default-exports a `SocketTable` for the Riven base. Its joints come from `RIVEN`, so they cannot drift from the base. `src/equip.ts` exports the `SocketTable` type (`{ joints, sockets }`, with the shapes of `BASE_JOINTS` and `SOCKETS`), the constant `CHIBI_SOCKET_TABLE`, and `socketTableOf(pack, load)`. For the default pack, `socketTableOf` returns `CHIBI_SOCKET_TABLE`. For another pack, it loads that pack's table and validates it. A non-default pack without `sockets.ts` fails with `Source pack '<id>' has no sockets.ts at packs/<id>/sockets.ts.` The same table reaches every build path, including the worker path that `--wear` uses. With `FORGE_WORKERS=1` and with `FORGE_WORKERS=2`, a worn piece sits at the same socket on the Riven base. The chibi results stay byte-identical, and a call without a table behaves as before.
  - Decision (Riven fit-scale list): the Riven list keeps the socket names of `SOCKETS` and the order of the values. Divide by 1.6 and round to 0.05 only for classes with a Chibi display scale of 2x. The number 1.6 is the height ratio of 1.6 m to 1.0 m. Reason: a piece stands in the display at the same size in both packs, so shop icons keep their size. A class with a display scale of 1x keeps 1. This covers hair, head, and the helmets, hoods, caps, crowns, and circlets that use the head socket. Weapons and shields keep display scale 1 and the hand fit as the exact reciprocal 1/0.72. Do not round this reciprocal: `validateEquip` allows a 0.5 percent difference (`src/equip.ts`:187), and 1.40 is outside it. A value changes only with a measured reason in `fit.md` and the same change in `sockets.ts`.

    | Socket | Chibi scales | Riven scales |
    | --- | --- | --- |
    | hair, head | 1 | 1 |
    | chest, shoulders, back, hands, waist, feet | 2, 1 | 1.25, 1 |
    | grip.R, grip.L, shield | 1, 1 / 0.45 | 1, 1 / 0.72 |
- FR-5: The Riven base has the chibi color slots `skin`, `hair`, `eyes`, and `cloth`. It has the same option names in the same order. It has the same preset names (sunny, forest, night, frost) with the same option picks. Only the colors change. The avatar composer reads the slot and option names (`src/apk3d/avatar/starters.ts`, `tints`), so this keeps the composer unchanged. The word "muted" means that the HSL saturation of each Riven option is not higher than the saturation of the chibi option with the same name. "Outfit" is not a slot name.
- FR-6: Sprites render at 128 px in 8 directions (`./forge sprites avatar-base --pack riven-lands`), and `./forge all` bakes them for each of the four presets. The face passes gate G4.
- FR-7: `packs/riven-lands/PORTING.md` states how a Chibi Quest source becomes a Riven Lands source. It names three routes. Route A (a kind user): the source calls `rivenHumanoid` and dresses the figure in `extra`. Route B (a hand-rigged kind): the pack owns a copy of a family kind with its own table, for example the goblin kind. Route C (a space warp): a shared kind keeps its build code and takes `headSwell`, `stretch`, or `legStretch` from `assets/parts/head-swell.ts`. The clip probes then use `headSwellPoint` or `stretchPoint`. The file has a transfer table. Bone names, clip names, loop flags, sockets, option names, preset names, and the `equip` slot transfer unchanged. Sizes, joints, fit scale, palette, and surface need a new build. So do an extra bone for a kind user and a slot name that the kind demands.
  - Port check: `portParity` (`tests/helpers/port-parity.ts`) compares a Chibi Quest source and its Riven port. It compares the body names, the rigid bone of each body, the bone names and parents, and the clip names and loop flags. It also compares the slot, option, and preset names, and the `equip` slot. Each allowed omission or extra is listed in the test that calls it. Then `./forge check <name> --pack riven-lands` must pass.
  - `scripts/part-check.mjs` is a refactor check inside the pack. It passes when no body is missing and each image has at most 0.5 percent changed pixels (`scripts/part-check.mjs`, header). `scripts/mesh-same.mjs` compares mesh statistics and the GLB binary chunk, not image pixels (`scripts/mesh-same.mjs`:2-9). Neither script is a port check: a proportion warp changes the mesh, the binary data, and the images.
- FR-8: Two style proofs reach the character bar of 7.5 in an independent review (gate G5). The knight is a hero on the base. The goblin warrior comes from its turnaround: a wiry, hunched adult that still shares the skeleton names.
  - Knight (Route A): `packs/riven-lands/assets/knight.ts` is a new source on `rivenHumanoid`. The Chibi Quest knight is not a kind user: it has its own rig and clips. The Riven knight uses the Riven skeleton. Its helm, plume feathers, armor, sword, and shield are Riven parts in `packs/riven-lands/assets/parts/`. Clip set: the hero clip names of the Chibi Quest knight, which the games and the 2D pack name. They are idle, walk, run, attack, attack2, hit, death, and victory. The kind gives idle, walk, run, attack, and hit. The knight adds attack2, death, and victory. The kind clips rest, cheer, and cast stay.
  - The exact differences from the Chibi Quest knight are proposed exceptions for the owner. The owner rule in Owner decisions keeps every original name unless the owner accepts this list:
    1. omit the bone `plume`, because the kind calls `k.skeleton` once (`src/asset.ts`) and a kind user cannot add a bone;
    2. add the bones `knife.L` and `knife.R`, which the shared kind gives each hand (`assets/parts/humanoid-kind.ts`:599-600);
    3. add the clips `rest`, `cheer`, and `cast`, which the shared kind gives every user (`assets/parts/humanoid-kind.ts`:1080,1119,1149);
    4. bind the `feathers` body to `head` instead of `plume` (`assets/parts/knight-helm.ts`:157);
    5. rename the slot `clothing` to `cloth`, because the kind needs `cloth`.
    The preset names royal, warden, and champion and the option names stay. No game names `plume`. `portParity` tests each listed difference and rejects any other change.
  - Goblin warrior (Route B): `packs/riven-lands/assets/goblin-warrior.ts` is built on the Riven goblin kind, `packs/riven-lands/assets/parts/goblin-kind.ts`, which this track ports. The Chibi Quest goblin kind keeps its joints as module constants, so a table cannot reach it without a change to the shared file. The pack therefore owns a copy with a `RIVEN_GOBLIN` table. The goblin is an enemy with no avatar sockets. It keeps the bone names of the Chibi Quest goblin: the shared humanoid bones and `ear.L`, `ear.R`, `knot`, and `dagger`. Clip set: idle, walk, run, attack, hit, death, and taunt. The slots eyes, skin, clothing, and scarf and the presets bog, cave, and raider stay. The goblin stands 1.3 to 1.65 m tall (a hunched adult, with the ears and the tuft counted).
  - The other users of the goblin kind belong to `riven_game_set_20261009` and `riven_enemies_20261009`. They read this file as their input.

## Non-functional requirements

- The base builds in the same time class as the chibi base. The median of three `--fast` builds is 10 000 ms or less (`milliseconds` in `stats.json`) on the 2012 quad-core. Phase 2 Task 2 of the plan measures it.
- No change to `assets/avatar-base.ts`, `assets/parts/humanoid-kind.ts`, `assets/parts/goblin-kind.ts`, `assets/knight.ts`, `assets/goblin-warrior.ts`, or `docs/equipment-fit.md`. The chibi results of `src/equip.ts` stay byte-identical, and `tests/equip.test.ts` stays unchanged and passes.

## Acceptance criteria

- `./forge check <piece> --pack riven-lands` wears a Riven Lands piece on the Riven Lands base. It exits 0, and its last line starts with `fit     ok:`. The proof pieces are one chest piece and one helmet.
- `./forge check avatar-base --pack riven-lands` exits 0 and prints `ground  ok`. Gate G3 passes for every clip strip. Gate G3 is the check for self-intersection.
- The built base lies in the ranges of Measures (`tests/riven-proportions.test.ts`). The proportion table of `fit.md` lies in the same ranges (`tests/riven-fit-table.test.ts`).
- A composer test dresses the Riven base with the two proof pieces through `src/apk3d/avatar/compose.ts`. It uses fixtures that the test builds, and no avatar pack exists (`tests/apk3d/avatar-compose-riven.test.ts`). The test needs no code change in `src/apk3d/avatar/`. If a code change is needed, this track records it and the game skin track owns it.
- The independent review (gate G5) rates the base, the knight, and the goblin warrior at 7.5 or higher. A row below the bar after three reviews goes on the follow-up list (roadmap rule).
- The chibi results do not change: `tests/equip.test.ts` and `tests/equip-pack.test.ts` pass. The full suite passes at the end of each phase.

## Out of scope

- The other heroes, enemies, and NPCs. The game set (`riven_game_set_20261009`) and the family tracks own them.
- The avatar pack build and its release (`riven_game_skin_20261009`). `scripts/avatar-pack.ts`, `scripts/avatar-price.ts`, and `scripts/rpg-skin.ts` refuse `--pack` in stage 1, and the Riven catalog has a header only. This track builds no avatar pack and fills no catalog row.
- Guild Mode, GP prices, and the shop for Reading Advantage. A later progression track owns them.

## Revision log

Revision of 2026-12-16 after the spec review round 1 (`measure/runs/riven_base_character_20261009/spec-review-85f12cb.json`). Each finding has the disposition FIX.

| Finding | Change | Section |
| --- | --- | --- |
| F1 | Added the per-pack socket table, the `SocketTable` API, the chibi pin, and the Riven fit-scale list; added a plan task with its Red test | FR-4, Acceptance criteria, Non-functional requirements |
| F2 | Defined the knight (Route A, kind user, the hero clips, no `plume` bone, slot `cloth`) and the goblin warrior (Route B, pack copy of the goblin kind, own bones and clips) | FR-7, FR-8 |
| F3 | Moved the skeleton test into the Red of Phase 2 Task 1; gave Phase 1 a Red test of the `fit.md` table | Plan Phase 1 and Phase 2 |
| F4 | Named files, Red tests, normal cases, and edge cases for Phases 2 to 5; added the build time task | Plan, Non-functional requirements |
| F5 | Fixed the parts path to `packs/riven-lands/assets/parts/` and gave the import depth; fixed the path in `riven_game_set_20261009` | FR-1, FR-7 |
| F6 | Decided a proportions entry plus a thin wrapper, with the reuse list and the reason | FR-1 |
| F7 | Defined height, head radius, head count, head shape, and leg share with ranges and the tests that read them; stated the `scripts/proportion-check.mjs` handoff | Measures |
| F8 | Replaced the self-intersection claim with the ground check and gate G3 (a vision review with named contact pairs) | FR-3, Acceptance criteria |
| F9 | Replaced `part-check` as the port check with `portParity` and `./forge check` | FR-7 |
| F10 | Named the slots `skin`, `hair`, `eyes`, and `cloth`; fixed option and preset names; defined "muted" by saturation | FR-5 |
| F11 | Covered every socket by name; stated the display-scale rule and the Riven fit-scale list | FR-4 |
| F12 | Kept the avatar pack out of scope; replaced the criterion with a composer test on fixtures | Acceptance criteria, Out of scope |
| F13 | Named the judge, the input, the pass rule, and the record of each gate; marked G1 as human only | Review gates |
| F14 | Updated the plan header: status in progress, start gate past (2026-10-20) | Plan header |
| F15 | Reworded Phase 1 Task 2 to match the Task 1 default pick note | Plan Phase 1 |

The owner can reverse these decisions of this revision:

- The reuse route of FR-1.
- The Riven fit-scale list of FR-4.
- The exact knight exceptions of FR-8, proposed for owner acceptance: omit `plume`; add `knife.L` and `knife.R`; add `rest`, `cheer`, and `cast`; bind `feathers` to `head`; rename `clothing` to `cloth`.
- The pack copy of the goblin kind of FR-8.
- The ranges of Measures.

### Revision after spec review round 2

Revision of 2026-12-16 after the spec review round 2 (`measure/runs/riven_base_character_20261009/spec-review-5558d93.json`). Each finding has the disposition FIX.

| Finding | Change | Section |
| --- | --- | --- |
| F2 | Listed the exact knight exceptions for `portParity` and proposed them to the owner; matched the game set FR-5 text | FR-8, owner reversals, `riven_game_set_20261009/spec.md` |
| F11 | Limited division and rounding to 2x classes; kept the 1x scales and the exact hand reciprocal | FR-4, Plan Phase 3 Task 2 |
| F13 | Named the identity and style references; replaced mockup match and chibi appeal with the Measures table | Review gates, Plan Phase 4 Task 3 |
| F16 | Carried the socket table through the worker pool to `wearAsset`; added the two-worker bound proof | FR-4, Plan Phase 3 Task 1 |
| F17 | Replaced the typecheck gate with the pack-layout record rule; kept the full suite mandatory | Plan rules for every phase |
| F18 | Put the four default color options in the base task; reserved extra options and texture checks | Plan Phase 2 Tasks 1 and 4 |
| F19 | Added direct radius, hip, ankle, and torso comparisons and a one-radius fixture | Plan Phase 2 Task 1, Plan Phase 3 Task 2 |
| F20 | Moved import depth, callbacks, loader calls, and source edits into the plan tasks | FR-1, FR-4, Plan Phases 2 and 3 |
| F21 | Marked gate G1 pending; tied a design change to the G2 cues, the reference, and the review evidence | Review gates, Plan Phases 1 and 2 |
| F22 | Reworded the finite-coordinate rule | Plan Phase 1 Task 2 |
| F23 | Attributed the 0.5 percent pixel limit to `part-check` only | FR-7 |
