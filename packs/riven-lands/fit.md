# Riven Lands equipment fit

This file is the fit contract of the Riven Lands base character. The track `riven_base_character_20261009` owns it. The fit contract of Chibi Quest is in `docs/equipment-fit.md`.

Phase 1 of the track writes the proportion table and the torso revolve. Phase 3 adds the display scale and anchor table and the Riven fit-scale list.

## The base (1x)

The measures come from the brief of 1.6 m and 5 heads (`measure/archive/riven_base_character_20261009/spec.md`, Measures). They do not come from a mockup. The style of design C try 1 sets the choices inside the ranges. Design C try 1 is a tall figure with a long torso, slim limbs, and a narrow heart-shaped head. The tests in `tests/riven-fit-table.test.ts` check the table against the ranges.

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
| knee | 0.122 | 0.43 | 0.01 |
| ankle | 0.156 | 0.08 | 0 |
| foot heel | 0.156 | 0 | -0.055 |
| foot toe | 0.158 | 0 | 0.165 |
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
- The leg rows descend from the hip to the ankle. The thigh and the shin are each about 0.35 m long (0.43 m knee, 0.08 m ankle).
- The stance is wide, as design C shows it. The knees and the ankles stand outside the hips.
- The foot rows stand on y = 0. The toe lies ahead of the heel.
- The four `bone` rows are the joints of the midline bones. The `bone head` joint lies just above the chin (1.28 m), as the Chibi Quest head bone lies at its chin.

## Frozen body

Art round 4 froze the neck, the head size, and the shoulders of the sculpted avatar base (PM, 2026-12-23). Build each avatar piece on these numbers. A change of one of them needs a new fit check of each piece that touches it. The numbers come from the built shapes, in meters.

| Frozen measure | Value |
| --- | --- |
| crown of the skin | y 1.600 |
| chin | y 1.333 |
| head scale about the crown (x, y, z) of the modelled head | 1.055, 1.06, 1.06 |
| skull half-width | 0.093 |
| ear half-width, the widest head point | 0.107 at y 1.44 |
| face front at the eyes, and back of the skull | z 0.119 and z -0.112 |
| eyes | x 0.035, y 1.458 |
| neck radius, from y 1.21 to y 1.41 | 0.044 to 0.040, axis z -0.014 to -0.008 |
| collar ring | centre y 1.295, tilt 27 degrees, radii 0.055 in x and 0.072 in z |
| collar at the front | y 1.273 |
| cloth shoulder top | y 1.31 at x 0.06, y 1.30 at x 0.09, y 1.29 at x 0.12, y 1.26 at x 0.15 |
| cloth half-width | 0.164 at y 1.25, 0.186 at y 1.22, 0.193 at y 1.18 |

The head count of the built figure is about 5.8 with the hair and 6.0 without it. The plain kind of the knight keeps the round head of the table.

## Built head of the sculpted base

The head rows of the table give the envelope for head items. The avatar base builds a smaller head inside that envelope. A head item fits the built head of the `Frozen body` table, not the envelope. The iron helmet of the fit proof does so. The built hair hides inside x 0.12.

## Built arms and feet of the sculpted base

The joint rows of the table give the fit pose. The sculpted avatar base keeps each joint and builds its body in a relaxed stance near the joints. A new equipment piece covers the built body.

- The built elbow is at x 0.216 and z -0.038. The `elbow` row is at x 0.185 and z 0.01.
- The built hand stands 0.011 m outside the grip column. The grip point stays on the `grip` row.
- The built feet stand 0.012 m outside the `ankle` row.
- The toes turn out by 20 degrees.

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

## Display scale and anchors

The table below gives each socket of the fit contract one row. A row names the equipment classes, the display scale, the fit shape, the anchor bone, the worn scales, and the measured reason. The `Worn scales` column is the Riven fit-scale list. Its values equal the scales of `packs/riven-lands/sockets.ts`, and `validateEquip` accepts each of them.

The classes follow the fit contract of Chibi Quest in `docs/equipment-fit.md`. The display scale is the class factor. A class with a Chibi Quest display scale of 2x divides by 1.6, the height ratio of 1.6 m to 1.0 m, and rounds to 0.05. The result is 1.25. A class with a display scale of 1x keeps 1. The weapons and the shields keep 1 and the hand fit. The hand fit is the exact reciprocal of the Chibi Quest hand fit 1/0.45. It is the token 1/0.72, and it is never rounded.

| Socket | Classes | Display scale | Fit shape | Anchor bone | Worn scales | Measured reason |
| --- | --- | --- | --- | --- | --- | --- |
| `hair` | hair: hair styles | 1 | the head ellipsoid of this table: radii 0.13, 0.16, 0.15 | head | 1 | the `head center` row: the point sits at y 1.44 |
| `head` | head: helmets, hoods, caps, crowns, circlets (iron-helmet, knight-helm, cloth-hood, leather-cap) | 1 | The head ellipsoid has radii 0.13, 0.16, 0.15 m and a center at y 1.44 m. The iron helmet cavity has radii 0.111, 0.099, 0.118 m. The dome has radii 0.122, 0.106, 0.128 m (wall thickness 0.011 m along X). Both centers sit at y 1.497 m. The helmet fits the built head of the `Frozen body` table. Against the head ellipsoid of this table, the largest side gap is -0.019 m: the cavity lies inside that envelope. The built skin enters the wall. The fit check reports a nearest distance of -0.4 cm to the built skin. It finds hidden contact at 28 points (up to 0.4 cm). The union fix of `sdf_union_interior_20261223` changed the count from 29 to 28. Keep the iron helmet top within 0.005 m of the crown at y 1.60 m. The Riven iron helmet departs from the 0.01 m helmet clearance in `docs/equipment-fit.md`, because it follows the built head. The dome reaches y 1.603 m. Other head items need not reach the crown. | head | 1 | the `head center` row: the point sits at y 1.44 |
| `chest` | chest: chest armor (leather-armor, chainmail, scale-armor, studded-leather, plate-armor), robes, mantles | 1.25, 1 | the torso revolve of this table: the hem sits at y 0.715 | chest | 1.25, 1 | the closing row of the torso table: the hem sits at y 0.715 |
| `shoulders` | shoulders: shoulder armor | 1.25, 1 | the shoulder width of this table: the joint sits at x 0.165 and y 1.26 | upperarm.L | 1.25, 1 | the `shoulder` row: the point sits at y 1.26 |
| `back` | back: capes, cloaks, mantles, backpacks, satchels, quivers | 1.25, 1 | the neck opening of the torso revolve: y 1.275 | cloak | 1.25, 1 | the first row of the torso table: the neck opening sits at y 1.275 |
| `hands` | hands: gloves, gauntlets, bracers, bracelets | 1.25, 1 | the forearm from the elbow to the wrist of this table | forearm.L | 1.25, 1 | the `wrist` row: the point sits at y 0.76 |
| `waist` | waist: belts, belt pouches, scabbards | 1.25, 1 | the narrowest row of the torso revolve between the hip and the chest: radius 0.108 at y 1.0 | hips | 1.25, 1 | the torso row with the smallest radius between the `bone chest` and the `hip`: radius 0.108 at y 1.0 |
| `feet` | feet: boots, greaves | 1.25, 1 | the shin from the knee to the ankle, and the foot from the heel to the toe | shin.L | 1.25, 1 | the `ankle` row: the point sits at y 0.08 |
| `grip.R` | grip.R: main-hand weapons and tools | 1 | the grip in the right fist of this table | knife.R | 1, 1/0.72 | the `grip` row, mirrored in x: the point sits at x -0.205 and y 0.7 |
| `grip.L` | grip.L: off-hand weapons | 1 | the grip in the left fist of this table | knife.L | 1, 1/0.72 | the `grip` row: the point sits at x 0.205 and y 0.7 |
| `shield` | shield: shields | 1 | the tower shield of Chibi Quest at the height ratio: 0.47 m becomes 0.752 m, so the half height is 0.376 m | hand.L | 1, 1/0.72 | the `wrist` row plus 1.6 times the chibi offset (0.057, 0.012, 0.045): ground clearance 0.403 m, chin clearance 0.125 m |

The Riven fit-scale list is the `Worn scales` column above. It has three groups. Hair and head keep 1. The six armor sockets take 1.25 and 1. The two grips and the shield take 1 and the hand fit 1/0.72.

Each socket point comes from the measure of this file that names it. The socket table of the pack derives its points from the same measures, and the guard rows of `tests/riven-fit-anchors.test.ts` compare the two. A change of a worn scale needs the same change in `packs/riven-lands/sockets.ts` and a measured reason here.
