# Brief: towel-rack (blender trial)

Judge record that faulted it: `measure/runs/asset_hy4_maker_trial_20261116/judge-r1.json`,
card `towel-rack-a`, rating 7.5, verdict pass. Notes: "A-frame stand with a wide cream towel,
teal stripe, lower rail, and side hand towel. Close to the mockup with small differences
only." Findings: thin the legs toward the feet, the lower legs read thicker than the mockup
frame; add the cream fringe at the towel hem and the rope ties at the rail and leg joints.
Sister card `towel-rack-b` rated 8.0: add the rope ties at the top rail and leg joints, and
a short cream fringe at the towel hem.

Both arms (code-first pipeline, and pipeline plus Blender pass) build from this file,
byte for byte.

## Role

A bathhouse prop for the Chibi Quest pack. It is a small wooden stand that holds towels. A player sees it
small, so it must read at 128 px.

## Size and place

- 0.62 m wide (X), 0.34 m deep (Z), 0.82 m tall (Y).
- It stands on y = 0 and it is centred on the Y axis.
- It faces +Z. The hanging towel faces the viewer.

## The one idea

A light wooden frame with 2 A-frame feet and a top rail, and one wide linen towel that hangs over the
top rail with a teal stripe near its hem. A small hand towel hangs from an iron peg on the side. The
towel breaks the outline of the frame.

## Parts

1. 2 A-frame feet: 4 legs that lean together, joined at the top.
2. A top rail, round and thick, between the 2 frame tops.
3. A lower rail, thinner, about 0.30 m above the floor.
4. The wide towel over the top rail: a soft slab with a fold over the rail and a wavy hem at about
   0.35 m.
5. A teal stripe on the towel hem, and a cream fringe.
6. An iron peg on the +X side, with a small folded hand towel.
7. A rope tie at the top rail and the leg joints.

## Colors

| Part | Color |
| --- | --- |
| Honey oak | `#b5814a` |
| Warm brown | `#8a5a35` |
| Pale cut wood | `#c9a06a` |
| Dark walnut | `#6b4226` |
| Linen cream | `#efe6d2` |
| Linen shade | `#d8ccb2` |
| Teal | `#4f8f8a` |
| Iron | `#4a4f55` |
| Rope | `#c9a06a` |

Value plan: the wood frame holds the dark values at the legs. The cream towel is the large light mass.
The teal stripe is the small accent.

## Materials

- Wood: roughness 0.82, metalness 0.
- Cloth: roughness 0.9, metalness 0.
- Worn iron: roughness 0.5, metalness 0.7.
- Rope: roughness 0.9, metalness 0.

## Checks

1. `./forge all bt-towel-rack` exits 0 and prints no `warning:` line.
2. `out/blender-trial/towel-rack-arma/bt-towel-rack.glb` exists with more than 0 triangles.
3. Renders exist for the judge card.
4. `node scripts/typecheck-asset.mjs bt-towel-rack` exits 0.
5. The model bottom is within 5 mm of y = 0.
6. Look at the render. The 4 views must show a towel stand, not a chair or a ladder.
7. The towel and the frame must stay apart at 128 px.
8. `./forge inspect bt-towel-rack --fast` names no floating part and no buried part. The towel must touch the
   top rail and must not pass through the legs.

## Rules

- Arm A writes only `assets/bt-towel-rack.ts`. Set the `name` field to `bt-towel-rack`.
- Set `reference` to `docs/bathhouse-mockups/towel-rack-mock.jpg`.
- Arm B starts from the arm A GLB and applies only the Blender pass. It writes no asset source.
- Do not change any other file. Do not touch `assets/towel-rack.ts`.
- Iterate with `./forge render bt-towel-rack --fast` and look at the render. Then run
  `./forge all bt-towel-rack` once.
- Move the forge output to `out/blender-trial/towel-rack-arma/`. Trial outputs live only under
  `out/blender-trial/` or this card folder.
- Keep the whole asset under 10,000 triangles.
- A clean, readable towel stand beats an ambitious broken one.
