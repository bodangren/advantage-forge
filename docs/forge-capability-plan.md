# Forge deferred capabilities plan

This plan decides the scope of six deferred capabilities (`asset_engine_backlog_20260928`).
It authorizes planning, not product code. Each build proposal needs an approved separate track.
No proposal in this plan changes the current export contracts.
The current contracts are the GLB writer, the model pack schema, and the pack file ids.
This document is internal planning. It states no customer-facing claim, price, or date.

## 1. LOD (distance levels)

Decision: defer. Distance LOD needs one reopen trigger (below).
The lite pack edition stays contract-only until that trigger fires.

### Code today

- No file in `src/` creates a `THREE.LOD` object.
- No file in `src/` selects a model file by camera distance.
- The full build writes one mesh set per asset (`src/asset.ts:388-442`).
- The reduced pass writes a second, simpler output per asset (`src/asset.ts:311-313`).
- The runtime pass writes one simplified file per model (`scripts/demo-models.ts:195-211`).
- The pack schema names a `lite` edition and lite budgets (`src/apk3d/contracts/model-asset.ts:76-77`).
- The lite limits are 8,000 triangles and 384 px textures (`src/apk3d/contracts/model-asset.ts:133`).
- The budget check accepts a `lite` edition argument (`src/apk3d/contracts/model-pack.ts:186-195`).
- The host builds the `standard` edition for every game (`src/host/main.ts:143`).
- `modelEditionOf` defaults to `standard` (`src/apk3d/contracts/model-pack.ts:291`).
- No script writes a lite pack folder.
- The device gate still gives low-tier devices a pixel ratio cap of 1 (`src/apk3d/device/tier.ts:22-30`).

### Stale claims

README claim (`README.md:226-228`):

> Not yet: image-texture projection (textures are baked from code, not painted from files), LODs (a reduced avatar model is planned as a second output), blend shapes, inverse kinematics, and engine-specific exporters.

The LOD clause is stale. A reduced second output exists today.
The `docs/apk3d-cartridge.md:529-531` claim is also stale:

> `lite` points to the same pack built with the smaller budgets (8k triangles, 384 px textures) and is selected by the device tier.

Corrected text for that document:

> The schema names a `lite` edition with smaller budgets (8,000 triangles, 384 px textures). No script writes lite packs yet. The host binds the `standard` edition. The device tier selects the pixel ratio cap only.

### Consumers now

- No game code requests a far level for a model today.
- `GAME_LOADS` names 29 games and their model lists (`src/apk3d/contracts/model-pack.ts:88-129`).
- The `castle-defense` load names 32 models (`src/apk3d/contracts/model-pack.ts:110`).
- The `village-guardian` load names 20 models (`src/apk3d/contracts/model-pack.ts:93`).
- The `dragon-flight` load names 20 models (`src/apk3d/contracts/model-pack.ts:114-117`).
- The vault scene repeats about 100 floor tiles (`scripts/demo-models.ts:66-70`).
- The archived phone-light track recorded a median map of 1,062,180 triangles (`measure/tracks.md:344`).
- The 30-avatar bench recorded 28.5 to 32.7 fps on a 2012 machine (`measure/tech-debt.md:15`).

### Reopen trigger

Reopen this item when the 30-avatar bench reports under 30 fps on a 2020 laptop.
The bench must run after the standard runtime reduction (section 2).
Reopen also when one scene view needs the same model at near and far distances repeatedly.

### Proposal when reopened: distance levels in the pack script

- Scope: one far file per character and per repeated set piece in one pilot game.
- The far file uses the lite budgets: 8,000 triangles and 384 px textures.
- The standard file keeps its current file id, path, and bytes rule.
- The pack schema gains no new required field. The far file is an additive pack entry.
- One loader adapter wraps the pair in a `THREE.LOD` object, set by camera distance.
- Game views keep the current `modelPath` names and binding keys.
- Done when: the far camera in one pilot scene renders at least 30% fewer triangles than the near camera. The near file stays byte-identical to the standard file.
- Size: M. The pack script gains one output, and the loader adapter gains distance logic.

### Acceptance when reopened

- A far character file holds at most 8,000 triangles and a 384 px atlas.
- A far character file holds at most 600,000 bytes, the standard character limit.
- `tests/apk3d/budget.test.ts` checks the far files with the `lite` edition argument.
- A new test `lod distance switch` in `tests/apk3d/loader-lod.test.ts` checks the level at two camera distances.
- The scene bench records drawn triangles with `renderer.info.render.triangles` (`src/scene/main.ts:437`).
- The far-camera count is at most 70% of the near-camera count in the pilot scene.

## 2. Realtime triangle reduction

Decision: build. Keep the three reduction passes that exist today.
Build one budget table that all passes and checks read.

### Code today

- The mesher reduces each body after meshing (`src/sdf/mesher.ts:507-585`).
- The default error limit is 12% of the body cell size (`src/sdf/mesher.ts:510`).
- The reducer checks flipped triangles and surface error before it accepts a result (`src/sdf/mesher.ts:553-563`).
- A rejected reduction keeps the full mesh and prints a warning (`src/sdf/mesher.ts:565-570`).
- A body can set `maxError` and `maxTriangles` (`src/asset.ts:28-31`).
- The avatar reduced pass multiplies the error limit by 4 (`src/asset.ts:311-313`).
- The CLI `--reduced` flag writes to `out/<name>+reduced/` (`src/cli/forge.ts:96-97`).
- The avatar pack reads only reduced inputs (`scripts/avatar-pack.ts:10-14`).
- The runtime scripts simplify GLBs toward per-model budgets (`scripts/demo-models.ts:26-94`).
- Hero runtime budgets are 14,000 triangles in the runtime script (`scripts/demo-models.ts:27-34`).
- Character shape error is 0.008 m. Prop shape error is 0.02 m (`scripts/demo-models.ts:84-85`).
- Prop budgets follow one table by model group (`scripts/demo-models.ts:74-83`).
- The runtime pass writes 512 px textures. Small models get 384 px (`scripts/demo-models.ts:86-88`).
- The pack script fails when a game exceeds its byte budget (`scripts/apk3d-models.ts:162-176`).
- The hard character limit is 16,000 triangles and 600,000 bytes (`src/apk3d/contracts/model-asset.ts:131`).

### Stale claims

Skill claim (`.agents/skills/forge-assets/SKILL.md:208-209`):

> a reduced real-time model is planned as a separate output later.

The claim is stale. Two reduced outputs exist today.
Corrected text for the skill:

> The asset file makes the full-quality model. Build-time reduction then makes the runtime model. The avatar pack uses the `--reduced` output. The game packs use the simplified runtime files from `scripts/demo-models.ts`.

README scope claim (`README.md:222-223`) states the full-quality hero range only.
Corrected text for the README scope paragraph:

> In: characters, creatures, props, vegetation, architecture, terrain tiles, and items in a stylized chibi, medium-poly look. A full-quality hero is about 40,000 to 70,000 triangles. The runtime output holds at most 16,000 triangles per character.

### Consumers now

- Every game pack reads runtime files from `scripts/demo-models.ts` (`scripts/apk3d-models.ts:6-8`).
- `GAME_LOADS` binds those runtime files to 29 games (`src/apk3d/contracts/model-pack.ts:88-129`).
- The avatar pack reads reduced inputs only (`scripts/avatar-pack.ts:89-90`).
- The budget test reads every pack manifest on disk (`tests/apk3d/budget.test.ts:48-52`).
- TD-21 records one gap: the first-load limit has no model in the budget test (`measure/tech-debt.md:18`).
- Potion Rush totals 5.63 MB against the 6.0 MB game limit (same TD-21 row).

### Proposal: one budget table for reduction and checks

- Scope: move the per-model triangle, error, and texture numbers into one exported table.
- The table lives under `src/apk3d/contracts/` beside `MODEL_BUDGET`.
- `scripts/demo-models.ts` reads the table. The numbers do not change.
- `src/apk3d/contracts/model-pack.ts` reads the same table for budget errors.
- The budget test names the first-load files per game and sums their bytes.
- Outputs stay unchanged: the GLB writer, the pack schema, file ids, and file paths.
- Done when: the table is the only source of budget numbers in the two scripts. The packs keep their current versions for unchanged files.
- Size: S. The work moves one table and extends one test file.

### Acceptance

- A runtime character file holds at most 16,000 triangles and 600,000 bytes.
- A runtime character file holds a texture of at most 512 px.
- A lite character file holds at most 8,000 triangles and a 384 px texture.
- A set piece file holds at most 200,000 bytes and a texture of at most 512 px.
- The demo target for a hero stays at most 14,000 triangles (`scripts/demo-models.ts:27-34`).
- Every game total stays at most 6,000,000 bytes (`src/apk3d/contracts/model-asset.ts:128`).
- Every game first load stays at most 4,000,000 bytes (`src/apk3d/contracts/model-asset.ts:126`).
- `tests/apk3d/budget.test.ts` keeps "keeps every file inside the model budget" (line 48).
- A new test "first-load files per game stay under 4.0 MB" joins `tests/apk3d/budget.test.ts`.
- `tests/apk3d/model-pack.test.ts` keeps its `budgets` suite (line 44) on the shared table.
- The 30-avatar bench reports 30 fps or more on a 2020 laptop (TD-14 exit condition).
- The bench reads calls and triangles from `renderer.info.render` (`src/avatar-review/main.ts:261`).

## 3. Image projection (paint from image files)

Decision: drop. Forge bakes textures from code paint functions.
No new track covers image input until the reopen condition fires.

### Code today

- The baker projects each texel onto the true SDF surface (`src/texture/bake.ts:43-45`).
- The baker reads the color from `shape.color(x, y, z)` (`src/texture/bake.ts:150-163`).
- Paint comes from code functions, not from image files (`src/sdf/core.ts:310-327`).
- `paintWhere` paints inside a 3D stencil shape (`src/sdf/core.ts:305-310`).
- `paintFn` paints with a position function (`src/sdf/core.ts:326-327`).
- `BodyOptions` holds no image field (`src/asset.ts:15-53`).
- The asset `reference` image shows in the render page only (`src/cli/forge.ts:390-395`).
- No bake path samples that reference image.

### Stale claims

The README clause is accurate today. It stays in the corrected text:

> image-texture projection (textures are baked from code, not painted from files)

### Consumers now

No consumer now needs texture input from an image file.
All asset sources paint with code functions in `src/sdf/core.ts:310-327`.
The storytime picture jobs make 2D book pictures. They do not feed the texture baker.
Evidence: `src/storytime/book-pictures.ts` holds no call to `bakeBody`.

### Reopen condition

Reopen when one asset review fails twice on photographic surface detail.
The detail must be detail that code paint cannot reproduce at 512 px.

### Proposal if reopened: one image paint option per body

- Scope: one optional image path on one body option, for one test asset first.
- The baker samples the image at the surface point of each texel.
- The atlas maps stay the same four maps: base color, normal, ORM, and tint mask slot.
- The GLB writer and the pack schema stay unchanged.
- Done when: the baked atlas matches the source image on the test asset. A tolerance test pins the match per texel region.
- Size: L. The work adds image loading, surface sampling, and seam dilation rules.

## 4. Blend shapes (morph targets)

Decision: defer. The song renderer covers mouth motion with bones today.
No game view reads a morph target today.

### Code today

- The GLB writer writes position, normal, color, UV, tangent, joints, and weights (`src/gltf.ts:83-99`).
- No line in `src/gltf.ts` writes a morph target attribute.
- Animation export writes node translation, rotation, and scale channels only (`src/gltf.ts:171-201`).
- The song page moves a mouth bone and eyelid bones per frame (`src/song/main.ts:232-237`).
- The song timeline computes mouth openness and blink values (`src/song/timeline.ts:589-604`).
- The render page hides the singing-face bodies for gesture clips (`src/render/page.ts:112`).

### Stale claims

The README clause "blend shapes" (`README.md:226-228`) is accurate today.
The corrected README text keeps that clause (section 6).

### Consumers now

- The song video renderer uses mouth and eyelid bones (`src/song/main.ts:201-237`).
- No file in `src/games/` reads `morphTargetInfluences`.
- Portrait work has no mouth-shape poses in asset sources (`docs/companion-media-plan.md:81`).

### Reopen trigger

Reopen when a game dialogue portrait needs per-word mouth shapes.
The portrait must not fit the layered portrait stack in `src/apk3d/avatar/portrait.ts`.

### Proposal when reopened: one mouth target on the avatar base

- Scope: one morph target, `mouthOpen`, on `avatar-base` first.
- The target holds position deltas for the base vertex count.
- The skin, the clips, and the tint mask stay unchanged.
- The pack schema stays unchanged. The same avatar file carries the target.
- Done when: the influence 0 opens nothing and the influence 1 opens the mouth. The file still meets the character budgets in section 2.
- Size: M. The work adds authoring, export, and one loader test.

### Acceptance when reopened

- The test asset file holds at most 16,000 triangles with one target.
- The test asset file holds at most 600,000 bytes with one target.
- A new test `mouthOpen morph target` in `tests/gltf-morph.test.ts` checks the target name and vertex count.
- The target vertex count equals the base position count.
- The runtime loader sets the influence from 0 to 1 with no console error.

## 5. Engine exporters (Unity, Godot, Unreal)

Decision: drop. GLB is the only export format.
The engines that need assets import GLB in their own importers.

### Code today

- One writer exports GLB (`src/gltf.ts:11`).
- The writer ends with the binary GLB write (`src/gltf.ts:202`).
- The pack schema fixes the format literal to `glb` (`src/apk3d/contracts/model-asset.ts:36-37`).
- The game loader opens GLB files with `GLTFLoader` (`src/apk3d/stage/loader.ts:6-38`).
- No file in `src/` writes an FBX, OBJ, Unity, Godot, or Unreal asset.

### Stale claims

The README clause "engine-specific exporters" (`README.md:226-228`) is accurate today.
The corrected README text keeps that clause (section 6).

### Consumers now

No consumer now needs an engine-specific file.
The repository holds no Unity, Godot, or Unreal project file.
The game shape is one three.js 3D view and one Phaser 2D view (`docs/apk-2d3d-program.md:23-25`).
The monorepo receives the GLB model packs (`docs/apk3d-cartridge.md:516-519`).

### Reopen condition

Reopen when a signed delivery names Unity, Godot, or Unreal as the runtime.
The delivery must also provide that engine in a CI import check.

### Proposal if reopened: one converter script per named engine

- Scope: one script that reads a packed GLB and writes one engine format.
- The pattern follows `scripts/demo-models.ts:184-211`.
- The Forge GLB writer and the pack schema stay unchanged.
- Done when: the named engine imports one hero and one prop with skins and clips intact.
- Size: L per engine. Each engine adds its own material and animation rules.

## 6. Inverse kinematics (IK)

Decision: keep. Two-bone IK exists at authoring time today.
Build work is a documentation correction only. No new IK code is proposed.

### Code today

- `reach` solves two bones to one target point (`src/motion.ts:77-105`).
- `orient` turns a bone to one direction and one up vector (`src/motion.ts:107-130`).
- `gait` solves both legs with `reach` (`src/motion.ts:252-301`).
- `legTo` plants one ankle at one target (`src/motion.ts:303-339`).
- `plant` lifts the hips so a rolled foot stays on the ground (`src/motion.ts:193-211`).
- The exported clips hold the solved rotations as glTF animation channels (`src/gltf.ts:168-201`).
- Games play the baked clips. Games run no runtime IK solver.

### Stale claims

README claim (`README.md:226-228`):

> Not yet: image-texture projection (textures are baked from code, not painted from files), LODs (a reduced avatar model is planned as a second output), blend shapes, inverse kinematics, and engine-specific exporters.

The IK clause is stale. TD-09 records the same gap (`measure/tech-debt.md:11`).
Corrected text for the README scope paragraph:

> Not yet: image-texture projection (textures are baked from code, not painted from files), distance LOD levels, blend shapes, and engine-specific exporters. Two-bone IK exists at authoring time in `src/motion.ts` (`reach`, `legTo`, `gait`, `orient`). The solver bakes its result into the exported animation clips.

### Consumers now

- `assets/rogue.ts:545` builds walk and run legs with `motion.gait`.
- `assets/mage.ts:952-953` plants feet with `motion.legTo`.
- `assets/parts/wolf-kind.ts:830` keeps hind heels planted with `motion.reach`.
- Every game that shows these characters plays the baked result.

### Proposal: correct the README claim

- Scope: one text edit in `README.md`, in a separate approved docs change.
- `src/motion.ts` and asset sources stay unchanged.
- The GLB output, clip names, and pack files stay unchanged.
- Done when: the README scope paragraph holds the corrected text above. TD-09 closes with that commit as evidence.
- Size: S. The work is one paragraph edit and one debt row update.

### Acceptance

- `tests/motion.test.ts:16-20` places the wrist on the target to 4 decimal digits.
- `tests/motion.test.ts:100-117` keeps the stance sole within 0.002 m of the floor.
- `tests/motion.test.ts:127-140` keeps the planted ankle within 0.001 m per axis.
- A full hero build still writes the same clip names as before the docs edit.
- No new test file is needed. The motion suite already pins the solver.

## Priority order

1. **Realtime reduction budget table (build, S).** One table serves all games now.
2. **IK README correction (build, S).** The claim is false today. The fix is one paragraph.
3. **Distance LOD (defer, M when reopened).** The trigger is a frame rate under 30 fps.
4. **Blend shapes (defer, M when reopened).** The trigger is a speaking game portrait.
5. **Image projection (drop, L if reopened).** No asset review needs image paint today.
6. **Engine exporters (drop, L per engine if reopened).** No engine runtime consumes files today.

## Unresolved decisions

Each decision below has a default that applies now.
The PM can reverse a default that the PM owns.
A decision that needs money, deletion, a new public claim or date, or Thai text goes to Daniel.

1. **Budget table home.** Decision: the table lives in the contracts or in the scripts.
   Default: the table lives in `src/apk3d/contracts/`. Decider: PM.
2. **First-load file set.** Decision: which files count as first load per game.
   Default: the `GAME_LOADS` files of the game, with the largest hero counted once. Decider: PM with the game owner.
3. **Lite pack production.** Decision: produce lite packs now or keep the contract only.
   Default: keep the contract only until the LOD trigger fires. Decider: PM.
4. **LOD distance thresholds.** Decision: the near and far camera distances for one level switch.
   Default: no levels until reopen. At reopen, the pilot scene sets both distances. Decider: PM with the game owner.
5. **Blend shape set.** Decision: the first target list for speaking portraits.
   Default: one target, `mouthOpen`, on `avatar-base`. Decider: PM.
6. **Image paint sources.** Decision: any image file as texture input for one asset.
   Default: no image input. A paid image source needs Daniel, because it spends money. Decider: PM for a free source; Daniel for a paid source.
7. **Engine exporter target.** Decision: one named engine for a converter script.
   Default: no engine target. A delivery contract that names an engine may carry a new public claim. Decider: PM for the proposal; Daniel for a public claim, a date, or money.
8. **README correction edit.** Decision: apply the corrected scope text in section 6.
   Default: apply it in the next approved docs change. This plan does not edit `README.md`. Decider: PM.
9. **Production order and track creation.** Decision: the order of the build proposals, and the approval of each separate track.
   Default order: reduction budget table, IK README correction. LOD and blend shapes wait for their triggers. No new track folder exists for a deferred item.
   Decider: PM approves each track; Daniel decides only money, deletion, a new public claim or date, or Thai text.
