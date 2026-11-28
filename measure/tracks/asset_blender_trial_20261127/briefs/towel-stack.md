# Brief: towel-stack (blender trial)

Judge record that faulted it: `measure/runs/asset_hy4_maker_trial_20261116/judge-r1.json`,
card `towel-stack-a`, rating 6.0, verdict fail. Notes: "Three cloth colors read, but the
middle slab hovers and the stack reads as 4 layers with a tab. Noticeably off in body plan."
Findings: seat the middle teal slab flat on the bottom towel and close the side gaps;
reshape the top corner tab into a flat folded corner over the stack edge; the stack must
read as 3 slabs, not 4. Sister card `towel-stack-b` rated 7.0: soften the hanging corner
flap so it reads as a folded cloth corner, not a stiff tab; add the 2 rolled folds at the
bottom towel front edge.

Both arms (code-first pipeline, and pipeline plus Blender pass) build from this file,
byte for byte.

## Role

A bathhouse prop for the Chibi Quest pack. It is a background prop for a shelf board. A player sees it
small, so it must read at 128 px.

## Size and place

- 0.30 m wide (X), 0.24 m deep (Z), 0.22 m tall (Y).
- It stands on y = 0 and it is centred on the Y axis.
- It faces +Z.
- The shelf board is 0.3 m deep. The footprint must fit that depth.

## The one idea

Three folded towels in one stack, with a slight lean and one folded corner that breaks the outline. The
stack must read as soft cloth against the hard wood of the shelf.

## Parts

1. The bottom towel: the largest, a flat folded slab with 2 rolled folds at its front edge.
2. The middle towel: a teal slab, a little narrower, turned about 8 degrees against the bottom towel.
3. The top towel: a small terracotta towel, turned the other way, with one folded corner that hangs over
   the stack edge.
4. A stitched band on the top towel, and 2 seam lines on the middle towel.
5. A soft dent in the middle of the stack, so the cloth reads as pressed.

## Colors

| Part | Color |
| --- | --- |
| Linen cream | `#efe6d2` |
| Linen shade | `#d8ccb2` |
| Teal | `#4f8f8a` |
| Teal shade | `#3d6f6b` |
| Terracotta | `#b5654a` |
| Terracotta shade | `#8e4a36` |
| Stitch thread | `#f3ead8` |

Value plan: the cream towel is the light mass, the teal is the mid mass, and the terracotta is the small
accent. The 3 colors must differ in value, so the stack reads at 128 px.

## Materials

- Cloth: one body with roughness 0.9 and metalness 0.
- The seams, the stitch band, and the fold shade are paint or `bump`, not separate bodies.
- Use a soft `displace` of no more than 3 mm for the cloth wrinkles. Keep the fine weave in `bump`.

## Checks

1. `./forge all bt-towel-stack` exits 0 and prints no `warning:` line.
2. `out/blender-trial/towel-stack-arma/bt-towel-stack.glb` exists with more than 0 triangles.
3. Renders exist for the judge card.
4. `node scripts/typecheck-asset.mjs bt-towel-stack` exits 0.
5. The model bottom is within 5 mm of y = 0.
6. Look at the render. The 4 views must show a towel stack, not a box or a cake.
7. The 3 colors must stay apart at 128 px.
8. `./forge inspect bt-towel-stack --fast` names no floating part and no buried part.

## Rules

- Arm A writes only `assets/bt-towel-stack.ts`. Set the `name` field to `bt-towel-stack`.
- Set `reference` to `docs/bathhouse-mockups/towel-stack-mock.jpg`.
- Arm B starts from the arm A GLB and applies only the Blender pass. It writes no asset source.
- Do not change any other file. Do not touch `assets/towel-stack.ts`.
- Iterate with `./forge render bt-towel-stack --fast` and look at the render. Then run
  `./forge all bt-towel-stack` once.
- Move the forge output to `out/blender-trial/towel-stack-arma/`. Trial outputs live only under
  `out/blender-trial/` or this card folder.
- Keep the whole asset under 8,000 triangles.
- A clean, readable towel stack beats an ambitious broken one.
