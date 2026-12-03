# Trial: Blender in the asset loop

Status: closed (2026-11-28). The plan records the trial state. The PM task and the seven tasks are the whole scope.

Lane: light. One phase. The PM card is Daniel's Google Task `Z2JLNEp4NEM4QnEwdzNXUQ` of 2026-11-27:
"We do not use blender now. That choice was made when we were developing in a very constrained system.
Maybe we should reconsider." The trial starts when a slot frees. The Chibi Sprouts cast art track closes first.
No review role and no gate run for this card.

Rules for this trial:

- Heavy renders and builds run only through `HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<cmd>'`. Exit 75 means wait and retry.
- Routes: Go Hy4 flash free first, then MiniMax or Claude.
- No paid generation. No `openchamber_image` and no paid image API.
- The look judge: `nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b`, or the judge of the Hy4 3D trial, `opencode-go/muse-spark-1.3-contributor#high` (that trial record, 2026-11-18). NVIDIA left the route table on 2026-11-16.
- Write nothing into a production `out/` path. The trial outputs live in a worktree or in this card's folder.

## Phase 1: The trial

- [x] Task: T1. Install Blender headless (apt or the official tarball, no cost), install blender-mcp, and read github.com/arjun988/blender-skills (MIT, 94 skills). Record the versions and the install path. Commit `a4636c1`
  - Done when: `blender --background --version` prints a version, the versions and the install path are recorded, and one skill runs a headless export.
  - Evidence: `measure/tracks/asset_blender_trial_20261127/t1-install.md`. Blender 5.3.0 at `~/opt/blender-5.3.0-linux-x64` (sha OK); blender-mcp 2.0.0 in `~/opt/blender-mcp-venv`; blender-skills v1.3.0 commit 904f095 at `~/blender-skills-src`; skill export prints `T1-EXPORT-OK bytes=1828` (`out/blender-trial/t1/t1-cube.glb`).
- [x] Task: T2. Pick 3 assets that the look judges faulted before (read the judge records under measure/runs and bench/ for the lowest-scored assets with a code-first source in assets/), and write one brief each. Commit `a4636c1`
  - Done when: the 3 assets are named, the judge record that faulted each one is named, and one brief exists for each asset.
  - Evidence: picks (all from `measure/runs/asset_hy4_maker_trial_20261116/judge-r1.json`, all with code-first sources in `assets/`): towel-stack (card a, 6.0 fail), wash-basin (card b, 7.0), towel-rack (card a, 7.5). One brief each, shared byte-for-byte by both arms: `measure/tracks/asset_blender_trial_20261127/briefs/{towel-stack,wash-basin,towel-rack}.md`.
- [x] Task: T3. Arm A: make the 3 assets from the brief with the current code-first pipeline (./forge, as in AGENTS.md). Record time, tokens, route, file sizes. Commits `8600b21`, `d6b1896`
  - Done when: the 3 assets exist as code-first sources from the brief, and the time, tokens, route, and file sizes are recorded for each of them.
  - Evidence: arm A sources `assets/bt-{towel-stack,wash-basin,towel-rack}.ts` (commits `8600b211` + fixes); textured finals in `out/blender-trial/{towel-stack,wash-basin,towel-rack}-arma/` (GLB + atlas + render + sprites + views). Typecheck ok x3; inspect warnings none x3, bottoms at y=0. Numbers go to readout.md (T6).
- [x] Task: T4. Arm B: the same 3 assets from the same brief: the current pipeline plus a Blender pass (retopology, UV unwrap, bake, rig check, GLB export) driven by the blender-skills. Record time, tokens, route, file sizes. Commits `d6b1896`, `6d1d32f`
  - Done when: the same 3 assets exist with the Blender pass, and the time, tokens, route, and file sizes are recorded for each of them.
  - Evidence: script `scripts/t4-blender-pass.py` (optimize gate, smart-UV re-unwrap with explicit source-UV pin, diffuse transfer bake, UV-preserving planar+collapse decimate, rig check static, export-pipeline GLB). Outputs `out/blender-trial/{towel-stack,wash-basin,towel-rack}-armb/`: stack 1004->382 tris 327 KB, basin 7387->3751 tris 769 KB, rack 7914->3122 tris 610 KB; all rig checks `armatures=0 vertex_groups=0`. Bake debug record: 3 failed variants (unpinned source UVs; Blender 5.x node names; post-decimate distortion; use-after-remove) before the working order. Numbers go to readout.md (T6).
- [x] Task: T5. Blind look judge with vision, as in the Hy4 3D trial (completed 2026-11-18): the judge sees renders of arm A and arm B with the labels hidden and in random order; record scores per asset and arm. Commits `6d1d32f`, `f82ef82`
  - Done when: the judge file holds one score for each of the 6 cards (3 assets, 2 arms), the labels were hidden, and the card order was random.
  - Evidence: `out/blender-trial/t5/judge-scores.json`, 6 cards scored blind by `opencode/hy4-flash-free#high` (other family, vision verified pre-judge; plan's NVIDIA route gone, Hy4 judge route is maker's family, Sonnet route dead). Unblinded via `arm-key.json`: Z4 stack-A 7, K7 stack-B 5, D2 basin-A 6, W8 basin-B 8, Q3 rack-A 7, M9 rack-B 7. Means: A 6.67, B 6.67.
- [x] Task: T6. One-page readout with the numbers and a recommendation (adopt, adopt for some steps, or no), to the PM: write it to measure/tracks/asset_blender_trial_20261127/readout.md and report the commit sha. Commit `d9b71e8`
  - Done when: `measure/tracks/asset_blender_trial_20261127/readout.md` holds the numbers and one recommendation, and the readout names the commit sha.
  - Evidence: `readout.md` (scores, sizes, costs, recommendation: adopt for some steps) names trial record commit `f82ef829`; close commit in report.
- [x] Task: T7. Scenario Blender expert family (PM 2026-11-28, Daniel's links): install only the scenario-blender-expert family from github.com/scenario-labs/skills (MIT) at project level, pinned to a commit; run one asset through its review and mesh-audit loop next to the current loop; record keep or drop with the result. Verdict: keep, with a narrowed use. Commits `f54bef5`, `c958abb`
  - Result: keep, with a narrowed use. The Scenario `bx_audit` delivery gate found 4 errors and 7 warnings on the wash basin arm A GLB that `./forge inspect` and `./forge check` missed. The family is pinned at `3c4d18cd`: `scenario-blender-expert` and `scenario-blender-animation` are vendored at project level, and `scenario-blender-blockout` is dropped because it needs the Scenario plugin and Creative Units. The narrowed use: run `bx_audit.deliverable()` as a pre-delivery mesh check next to `./forge inspect`, use `bx_review.review()` as the look sheet, and keep the authoring code-first.
  - Done when: the family is pinned and vendored at project level, one trial asset ran through the expert mesh-audit and review loop next to the Forge loop, and the plan records keep or drop with the numbers.
  - Evidence: `measure/tracks/asset_blender_trial_20261127/t7-scenario-loop.json` (the raw run record), `t7-review-sheet.png` and `t7-review-sheet-noculling.png` (the review sheets), `scripts/t7-scenario-loop.py` (the driver). Vendored at project level from github.com/scenario-labs/skills at commit `3c4d18cd0be2e5280a5accebfeef9ddc98b9a15b` (MIT): `.claude/skills/scenario-blender-expert/` (the router, the mesh audit `bx_audit`, the review loop `bx_review`, the live brushes `bx_gui`) and `.claude/skills/scenario-blender-animation/`. Dropped: `scenario-blender-blockout`, because its own required background is the Scenario Blender Plugin and the hosted video route, which need an account and Creative Units. The safety scan of the two folders taken found no Scenario API call, no API key, no paid service, no install hook, no download-and-run and no binary or minified file. The asset was the wash basin arm A GLB, rebuilt in the worktree from `assets/bt-wash-basin.ts` and byte-identical to the file the T5 judge scored. The Scenario delivery gate failed it with 4 errors and 7 warnings: 1 duplicate face and 23 back-to-back faces on `basin-bowl`, 1 back-to-back face on `dipper-cup`, and `basin-water` floating 0.0126 m from `basin-bowl`. A separate check in the same Blender confirmed every count, including a 0.0118 m minimum distance from the water mesh to the bowl mesh. The source explains the gap: the water is a cylinder of radius 0.16 m while the inner wall stands at about 0.169 m, so the fix is a water radius of 0.172 m. Forge's own loop found none of it: `./forge inspect` reported "Warnings: none" and `./forge check` had no held item and no ground fault. The audit's topology numbers are not defects for a Forge mesh: every part is all-triangle with 0 % quads, high valence-6+ counts, hundreds of position-duplicate vertices and 207 boundary loops on `basin-bowl`. Those thresholds are written for hand-authored Blender retopology, and T4 already showed that a re-unwrap plus re-bake pass adds artifacts. The keep decision covers two things only: run `bx_audit.deliverable()` on a GLB before it ships, and use `bx_review.review()` as the look sheet.

| Loop | What it read | What it found | Time |
| --- | --- | --- | --- |
| `./forge render` | the source | 7,428 triangles, 0.42 x 0.189 x 0.452 m, 1,933,556-byte GLB | 6.5 s |
| `./forge inspect` | the shaded render and the part visibility | no warning, no floating part, silhouette and colour per view | 7.8 s |
| `./forge check` | the clip list and the ground | no held item to check, ground ok | 2.0 s |
| Scenario `bx_audit.deliverable` | the mesh geometry of the same GLB | 4 errors, 7 warnings | 0.2 s |
| Scenario `bx_review.review` | the mesh from 4 views in 3 modes | 2 contact sheets, no inside-out hole | 28.4 s |

## State so far

The branch `asset-blender-trial` was merged into master on 2026-11-28 with merge commit `81dc711e`.
The first six tasks are done.

The three arm A sources stay in `assets/` under the `bt-` prefix: `assets/bt-towel-stack.ts`,
`assets/bt-wash-basin.ts` and `assets/bt-towel-rack.ts`. The generated asset inventory counts them as
three off-catalog asset sources. The catalog coverage does not change, and the doctor does not flag
them.

The trial outputs live in the main checkout at `out/blender-trial/`. The folder is git-ignored. The
worktree `asset-blender-trial` and its 109 output files were copied there, and the worktree and the
branch were removed.

The recommendation from the first six tasks is a Blender pass as a delivery optimizer only. No
Blender tool enters the authoring loop.

T7 opens a second line: the Scenario Blender expert family from github.com/scenario-labs/skills.
T7 runs in the worktree `asset-blender-t7`, never in the main checkout `out/`.

The card was shelved on 2026-11-28 and resumed the same day, after the Storytime l2u2 card was
delivered. The card closes on the T7 verdict: keep, with a narrowed use.

## What T7 changes

Two skills are vendored at project level, pinned to commit
`3c4d18cd0be2e5280a5accebfeef9ddc98b9a15b`: `scenario-blender-expert` and `scenario-blender-animation`.
Both are MIT and run offline through `~/opt/blender-5.3.0-linux-x64`. No MCP bridge, no Scenario
account, no Creative Units, no paid call.

The rule the keep decision gives the project:

- Run `bx_audit.deliverable()` on a GLB before it ships to the monorepo. It is a mesh check, it
  costs 0.2 s, and it finds what the Forge loop cannot: duplicate faces, back-to-back faces,
  zero-area faces, inside-out faces, and parts that float.
- Use `bx_review.review()` as the look sheet when a mesh needs reading.
- Do not read the audit's topology numbers as defects for a code-first mesh. They are thresholds for
  hand-authored Blender retopology.
- Do not adopt any authoring step, and do not run a re-unwrap plus re-bake pass. T4 already showed
  that the pass adds artifacts.
- Do not install `scenario-blender-blockout`, and do not install the Scenario Blender Plugin.

One defect stays open on the trial asset, because the trial record holds the judged file. The water
in `assets/bt-wash-basin.ts` has a radius of 0.16 m while the inner wall stands at about 0.169 m,
so the water floats 1.2 cm inside the bowl. A later change to that source should use a water radius
of 0.172 m.

The card resumed on 2026-11-28 and closed the same day. T7 holds the verdict, the numbers and
the rule the keep decision gives the project. The evidence stays in this folder, and the trial
outputs stay in `out/blender-trial/` and `out/blender-trial-t7/` in the main checkout.
