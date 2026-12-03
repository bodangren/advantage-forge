# Readout: Blender in the asset loop (trial, 2026-11-28)

Question (PM, Google Task Z2JLNEp4NEM4QnEwdzNXUQ): the repo does not use Blender
now — should that choice still hold? Light trial, 3 lowest-judged assets with
code-first sources, arm A = current pipeline, arm B = pipeline + Blender pass.

## Judge scores (blind, random codes, shared camera)

Judge: Hy4 Flash (`opencode/hy4-flash-free#high`), other family from the maker,
vision verified on a card before judging. (Plan options unusable: NVIDIA left
the route table 2026-11-16; the Hy4 judge route is the maker's own family; the
Sonnet vision-judge route is dead.) One score per card, 1-10.

| Asset | Arm A (code-first) | Arm B (+Blender) | Delta |
| --- | --- | --- | --- |
| towel-stack | 7 (Z4) | 5 (K7) | -2 |
| wash-basin | 6 (D2) | 8 (W8) | +2 |
| towel-rack | 7 (Q3) | 7 (M9) | 0 |
| Mean | 6.67 | 6.67 | 0 |

Blindness held: the judge named no arm or route and misattributed nothing;
arm identity was recovered only from `arm-key.json` after scoring.

## What each arm cost (route `opencode-go/muse-spark-1.3-contributor#high`)

- Arm A per asset: 2-5 `--fast` shape iterations (1-4 s compute each) + one
  `forge all` (build 6-7 s, 1024 atlas bake 4-6 s; wall minutes include the
  machine-wide textured-build slot waits). Tokens not metered per asset in
  this lane; effort proxy is the iteration count above.
- Arm B per asset: one headless Blender 5.3.0 script run, seconds of compute
  (bake + decimate + export; wall minutes include slot waits): transfer bake
  to one 1024 image, planar + collapse decimate, rig check static, GLB export.
  Script debug cost 4 failed variants, all recorded in the plan.
- Arm B file sizes: stack 1,362,676 -> 326,908 B (382/1004 tris); basin
  1,933,556 -> 768,960 B (3751/7428); rack 2,109,924 -> 609,924 B
  (3122/7914). Blenders outputs are 24-40% of the bytes at 38-50% of the tris.

## Why B won one, lost one, tied one

- Basin B +2: the decimate smoothed the lumpy rim the old judge faulted, and
  the single baked texture reads calmer. The pass fixed a real fault.
- Stack B -2: the transfer re-bake left seam-margin bleed (teal/cream
  fragments) the judge penalized. Re-baking an already single-atlas GLB is
  identity work that adds seam risk.
- Rack tie 7-7: same look either way; B adds only a small baked dot on the
  hand towel and carries the same weak A-lean and invisible ties as A.

## Recommendation: adopt for some steps

Adopt the Blender pass as a delivery optimizer only: headless decimate +
cleanup + re-export for smaller GLBs at equal look (mean 6.67 vs 6.67, files
24-40% of bytes). Do NOT adopt re-unwrap + re-bake for single-atlas forge
outputs, and do NOT route authoring through Blender: the bake added artifacts
on 2 of 3 assets and fixed 1, while authoring stays faster and reviewable in
code. Keep the code-first pipeline as the authoring loop; add the optimizer
pass before pack delivery.

Caveats: one judge, one maker-tier judge route, static props only (no rig,
no characters). Rigged/animated assets were not tested.

Trial record commit: `f82ef829` (plan, briefs, sources, scripts, judge brief on
branch `asset-blender-trial`; arm A/B GLBs, cards, key, and scores live in the
worktree at `out/blender-trial/`, git-ignored by the repo's `out/` rule).
This readout lands in the close commit named in the build report.
Facts changed (company-facing): none.

## T7: Scenario Blender expert (2026-11-28)

The PM added T7 on 2026-11-28: install the `scenario-blender-expert` family from
github.com/scenario-labs/skills and run one asset through its review and mesh-audit
loop next to the Forge loop. The family is vendored at project level from commit
`3c4d18cd0be2e5280a5accebfeef9ddc98b9a15b` (MIT): `scenario-blender-expert` and
`scenario-blender-animation`. `scenario-blender-blockout` was dropped, because its
own required background is the Scenario Blender Plugin and the hosted video route,
which need an account and Creative Units. The scan of the two folders found no
Scenario API call, no key, no paid service, no install hook and no binary file.

The asset was the wash basin arm A GLB, rebuilt from `assets/bt-wash-basin.ts` and
byte-identical to the file the T5 judge scored. The Scenario delivery gate failed
it with 4 errors and 7 warnings, and Forge's own loop found none of them:

| Finding | Scenario gate | Forge loop |
| --- | --- | --- |
| 1 duplicate face on `basin-bowl` | error | not reported |
| 23 back-to-back faces on `basin-bowl` | error | not reported |
| 1 back-to-back face on `dipper-cup` | error | not reported |
| `basin-water` floating 0.0126 m from `basin-bowl` | error | not reported |
| 123 and 13 edges shared by 3 or more faces | warning | not reported |
| 16 zero-area faces on `basin-rim` | warning | not reported |
| 4 parts 0.00213 m from `basin-bowl` | warning | not reported |

A separate check in the same Blender confirmed every count, including a 0.0118 m
minimum distance from the water mesh to the bowl mesh. The source explains the
gap: the water is a cylinder of radius 0.16 m while the inner wall stands at about
0.169 m. The fix is a water radius of 0.172 m, left open because the trial record
holds the judged file.

**Verdict: keep, with a narrowed use.** Run `bx_audit.deliverable()` on a GLB as a pre-delivery
mesh check next to `./forge inspect`, and use `bx_review.review()` as the look sheet. Do not read
the audit's topology numbers as defects for a code-first mesh: every part is all-triangle with
0 % quads, and those thresholds are written for hand-authored Blender retopology. Keep the
authoring code-first. Do not adopt an authoring step. T4 already showed that a re-unwrap plus
re-bake pass adds artifacts. The delivery gate costs 0.2 s and the review sheet 28.4 s.

T7 record commit `c958abb5` on the branch `asset-blender-t7`, merged into master with
`7c721e80`. The branch held no commit that master did not have, and it is removed. Raw run
record `t7-scenario-loop.json`, sheets `t7-review-sheet.png` and `t7-review-sheet-noculling.png`,
driver `scripts/t7-scenario-loop.py`. The vendoring commit is `f54bef54`.

The card was shelved on 2026-11-28 and resumed the same day, after the Storytime l2u2 card was
delivered. T7 holds the verdict above, and the card closes on the result.
Facts changed (company-facing): none.
