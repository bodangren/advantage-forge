# Riven Lands equipment fit

This file is the fit contract of the Riven Lands base character. The track `riven_base_character_20261009` owns it. The fit contract of Chibi Quest is in `docs/equipment-fit.md`.

Phase 1 of the track writes the proportion table and the torso revolve. Phase 3 adds the display scale and anchor table and the Riven fit-scale list.

## The base (1x)

The measures come from the brief of 1.6 m and 5 heads (`measure/tracks/riven_base_character_20261009/spec.md`, Measures). They do not come from a mockup. The style of design C try 1 sets the choices inside the ranges. Design C try 1 is a tall figure with a long torso, slim limbs, and a narrow heart-shaped head. The tests in `tests/riven-fit-table.test.ts` check the table against the ranges.

Units are meters. The figure stands on y = 0 and faces +Z. +X is the character's left. A joint row holds the left joint, and the right joint mirrors it in x. A cell that does not apply holds `-`.

| Measure | x | y | z |
| --- | --- | --- | --- |
| head center | 0 | 1.44 | 0 |
| head radii | 0.13 | 0.16 | 0.15 |
| crown | - | 1.6 | - |
| eyes | 0.055 | 1.43 | - |
| shoulder | 0.165 | 1.26 | 0 |
| elbow | 0.185 | 1 | 0.01 |
| wrist | 0.2 | 0.76 | 0.03 |
| grip | 0.205 | 0.7 | 0.04 |
| hip | 0.085 | 0.78 | 0 |
| knee | 0.088 | 0.43 | 0.01 |
| ankle | 0.09 | 0.08 | 0 |
| foot heel | 0.09 | 0 | -0.055 |
| foot toe | 0.092 | 0 | 0.165 |
| bone hips | 0 | 0.8 | 0 |
| bone chest | 0 | 1.12 | 0 |
| bone head | 0 | 1.3 | -0.01 |
| bone cloak | 0 | 1.22 | -0.12 |

How to read the table:

- Height is the `crown` y: 1.6 m. The head radius is `head radii` y: 0.16 m. The head count is 1.6 divided by 0.32: 5.
- The head shape is 0.8125 in x and 0.9375 in z (each radius divided by the y radius). The head is narrower than tall, so it does not read as chibi.
- The leg share is the `hip` y divided by the height: 0.78 divided by 1.6, or 0.4875. The torso is a little longer than the legs.
- The `crown` y equals the `head center` y plus the `head radii` y.
- The `eyes` row holds the x of each eye (the left eye is +x) and the y. The eyes sit slightly below the head center.
- The arm rows descend from the shoulder to the grip. The wrist hangs near the hip height, with a small forward bend at the elbow and the wrist.
- The leg rows descend from the hip to the ankle. The thigh and the shin are each 0.35 m long (0.43 m knee, 0.08 m ankle).
- The foot rows stand on y = 0. The toe lies ahead of the heel.
- The four `bone` rows are the joints of the midline bones. The `bone head` joint lies just above the chin (1.28 m), as the Chibi Quest head bone lies at its chin.

## Torso revolve

The torso is a revolve of this profile, from the neck down to the hem. The build scales the revolve by 0.78 in z. The first and the last radii are 0, which closes the shape. The y values descend. The top row lies below the chin (y 1.28). The hem lies 0.065 m below the hip joint.

| Radius | y |
| --- | --- |
| 0 | 1.275 |
| 0.055 | 1.27 |
| 0.09 | 1.25 |
| 0.12 | 1.245 |
| 0.13 | 1.19 |
| 0.12 | 1.1 |
| 0.108 | 1 |
| 0.112 | 0.9 |
| 0.125 | 0.82 |
| 0.13 | 0.76 |
| 0.12 | 0.72 |
| 0 | 0.715 |
