# Porting a Chibi Quest source to Riven Lands

This file states how a Chibi Quest source becomes a Riven Lands source. It names three routes and one transfer table. Each port picks one route, and each port ends with the check `portParity`.

## Route A: a kind user

Route A fits a source that builds its figure with the shared humanoid kind. The source calls `rivenHumanoid` and dresses the figure in `extra`. The pack kind keeps the color slots, the option names, and the preset names of the Chibi Quest kind. The kind builds the skeleton, so an extra bone of the source needs a new build. When the port builds, run `portParity` on the source pair and list each accepted difference in the test.

The knight in `packs/riven-lands/assets/knight.ts` replaces the original rig with the Riven kind. It turns off the undershirt, pants and shoes. Its `extra` function adds the armor and the clips `attack2`, `death` and `victory`. The five proposed exceptions in `tests/helpers/riven-port-allowances.ts` await owner approval.

## Route B: a hand-rigged kind

Route B fits a source that carries its own rig and its own joints. The pack owns a copy of a family kind with its own table of proportions, for example the goblin kind. The copy reads its joints from that table, so one file holds one source of truth. The copy keeps the bone names, the clip names, and the slot names of the Chibi Quest kind. When the port builds, run `portParity` on the source pair and list each accepted difference in the test.

The goblin copy in `packs/riven-lands/assets/parts/goblin-kind.ts` builds its shapes in world meters on the adult turnaround. The skeleton reads each joint from `RIVEN_GOBLIN.joints`. The clips keep their own unit. One clip meter is `RIVEN_GOBLIN.scale`, which is 1.52395 world meters (1.45 times the figure scale of 1.051). The copy scales each pose move by that factor. Rotations do not change, so the clips keep their angles. The copy draws its shapes upright and leans them forward by height (`LEAN`). The joints and the clip targets take the same lean, so the hunch and the rig agree. The bone names, the clip names, the body names, and the slot names stay those of the Chibi Quest kind.

## Route C: a space warp

Route C fits a source that shares its build code with other packs. The shared kind keeps its build code and takes `headSwell`, `stretch`, or `legStretch` from `assets/parts/head-swell.ts`. The clip probes then use `headSwellPoint` or `stretchPoint`. The warp changes sizes and joints, so the port gives them a new build. When the port builds, run `portParity` on the source pair and list each accepted difference in the test.

## Transfer table

The table states what a port transfers unchanged and what a port gives a new build.

| Item | Result | Reason |
| --- | --- | --- |
| bone names | unchanged | The games and the clip code read these names. |
| clip names | unchanged | The games play these clips by name. |
| loop flags | unchanged | Each clip loops the same way in both packs. |
| sockets | unchanged | The socket names keep the equipment rules. The Riven table sets the positions for the new proportions. |
| option names | unchanged | The avatar composer reads the option names. |
| preset names | unchanged | The starter sets name the presets. |
| equip slot | unchanged | The equip block keeps its slot name. |
| sizes | new build | The Riven figure is 1.6 m tall, not chibi. |
| joints | new build | The joints come from the Riven proportion table. |
| fit scale | new build | The Riven fit-scale list replaces the chibi list. |
| palette | new build | The Riven palette uses muted earth colors. |
| surface | new build | The Riven art direction sets a new surface. |
| extra bone for a kind user | new build | The kind builds the skeleton, so this bone needs a new build. |
| slot name that the kind demands | new build | The kind demands a slot name, so the port makes a new build. |

## Checks after a port

Call `portParity(chibi, riven, allowed?)` from `tests/helpers/port-parity.ts` with the two definitions. The result includes a sorted list of differences and the comparison counts. The optional allowance keys are `omitBodies`, `extraBodies`, `rigid`, `omitBones`, `extraBones`, `omitClips`, `extraClips` and `slotMap`. Add each accepted difference to the allowance list of the test that calls it. Then run `./forge check <name> --pack riven-lands` on the ported asset. The command must exit 0.

## Refactor checks inside the pack

`scripts/part-check.mjs` is a refactor check inside the pack. It is not a port check. Save the outputs, refactor the character to import the part modules, then compare the outputs.

`scripts/mesh-same.mjs` is a refactor check that compares mesh statistics and the GLB binary chunk. It is not a port check. A proportion warp changes the mesh, the binary data, and the images.
