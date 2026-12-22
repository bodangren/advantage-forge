# Riven Lands base character mockups

This file records the mockup brief for the Riven Lands humanoid base. The track is
`riven_base_character_20261009`. Phase 1 Task 1 asks for three base mockups. The owner picks
one design or asks for a round two. The images are in
`reference-designs/riven-base-mockups-20261216/`.

## The Riven Lands language

Riven Lands is the asset pack for secondary students (grades 7 to 12) in Reading Advantage.
The pack keeps the gameplay meaning, the map positions, the pivots, and the interaction points
of Chibi Quest. Only the proportions and the surface treatment change
(`docs/pack-layout.md`, lines 475 to 478; `measure/archive/riven_base_character_20261009/spec.md`,
lines 19 to 21).

- **Mood.** The world is rugged and grounded. It has no gore and no realistic horror detail.
  The content rating is G (`spec.md`, line 26). The look is muted and serious, and it stays
  friendly for secondary students.
- **Silhouette.** The architecture uses tall, narrow gables, heavy stone footings, exposed
  timber braces, and dark slate roofs (`docs/hamlet-mockups/README.md`, line 28). The goblin
  warrior is wiry and lean, with long ears and a narrow waist
  (`reference-designs/riven-goblin-warrior-20260925/README.md`, lines 9 and 11). A Riven Lands
  character reads as a slim adult, not as a rounded chibi.
- **Palette.** The palette uses muted earth colors. The goblin warrior uses olive skin, dark
  earth cloth, brown leather, and bronze metal (`spec.md`, line 25; goblin README, line 14).
  Cloth colors stay dark and low in saturation. Leather is worn brown. Metal is tarnished
  bronze when it appears.
- **Materials.** Cloth is rough and patched. Leather is worn and matte. Edges are soft and
  color-matched, and shading is smooth (`spec.md`, line 24; goblin README, line 16).
- **Read at game size.** The face, the ears, and the key gear must read at 128 pixels
  (`spec.md`, line 24; goblin README, line 16).

## Proportion brief

| Item | Rule | Source |
| --- | --- | --- |
| Height | About 1.6 m | `measure/riven-lands-roadmap.md`, line 16 |
| Head count | 5 heads tall | `measure/riven-lands-roadmap.md`, line 16 |
| Proportions | Not chibi | `measure/riven-lands-roadmap.md`, line 16 |
| Pose | Neutral A-pose, arms slightly out from the body | this brief |
| Body | Bare-neutral base body in simple underclothes | this brief |
| Gear | No armor, no weapon, no text, no flags, no logos | this brief |
| Skin | Warm tan to brown skin tone; no ethnic label | this brief |
| Ears | Human ears; the roadmap asks for no fantasy ears or horns on the base | this brief |
| View | Front, three-quarter, side, and back on a plain light-grey ground | this brief |
| Frame | Full body, the same character, the same scale in all views | this brief |

Each design is one base humanoid kind. The design sets the build, the face shape, the hair,
the ear and brow language, and the simple underclothes in the Riven palette.

## Prompts

The tool is `mmx image generate` with model `image-01`. The record of each call is in
`out/riven-base-mockups/costs.tsv`. The count cap is 16 images in all. This brief uses 9
images. The tool reads one prompt for each call. The prompt prefix and the suffix are the same
for all calls.

Shared prefix:

```
Character concept art for a fantasy game, muted earth-color style, soft color-matched edges, smooth shading. A single young adult fantasy humanoid with warm tan to brown skin, neutral friendly expression, normal human ears, neutral A-pose with arms slightly away from the body, standing upright, full body visible head to toe, wearing simple plain underclothes with no armor and no weapon. No text, no labels, no letters, no watermark, no flags, no logos. Plain light-grey seamless studio ground and background, soft even light.
```

Shared sheet suffix:

```
Model sheet with four separate full-body views of the same character side by side in one image, at the same scale and height, from left to right: front view, three-quarter view, side profile view, and back view. Each figure stands in the same neutral A-pose on a plain light-grey ground. Muted palette of dark earth cloth, brown leather, and tarnished bronze details. Clean hand-painted stylized game concept art.
```

Shared front suffix:

```
Single full-body front view of the character, standing in a neutral A-pose on a plain light-grey ground, centered, full body head to toe, clean face and hairstyle. Muted palette of dark earth cloth, brown leather, and tarnished bronze details. Clean hand-painted stylized game concept art.
```

### Design A: wiry scout

```
Lean wiry young adult, about five heads tall and slender, narrow shoulders and long limbs. Oval face with a narrow chin, straight dark brows, and calm dark eyes. Short cropped dark brown hair with a short fringe. Simple underclothes: sleeveless dark earth-brown tunic, brown leather belt with a plain bronze buckle, wrapped forearms, charcoal trousers, rough brown leather boots.
```

### Design B: sturdy villager

```
Sturdy broad-shouldered adult, about five heads tall with a solid torso and strong forearms. Square jaw, wide cheekbones, thick dark brows, and warm brown eyes. Thick dark auburn hair swept back and tied low at the nape. Simple underclothes: short-sleeved muted ochre linen tunic with a laced collar, brown leather belt, dark olive trousers, wrapped shins, plain brown leather shoes.
```

### Design C: tall wanderer

```
Tall narrow adult, about five heads tall with a long torso and slim arms and legs. Heart-shaped face with high cheekbones, arched dark brows, and grey-brown eyes. Shoulder-length dark brown hair in one loose braid with soft strands at the temples. Simple underclothes: muted sage-green long-sleeved tunic with sleeves rolled to the elbow, rope belt with a small bronze clasp, dark slate trousers, brown leather ankle wraps and plain shoes.
```

## Images made

| Design | Try | Views | Aspect | File |
| --- | --- | --- | --- | --- |
| A | 1 | four-view sheet | 16:9 | `a-sheet-try1.png` |
| A | 2 | four-view sheet | 16:9 | `a-sheet-try2.png` |
| A | front | front single view | 2:3 | `a-front.png` |
| B | 1 | four-view sheet | 16:9 | `b-sheet-try1.png` |
| B | 2 | four-view sheet | 16:9 | `b-sheet-try2.png` |
| B | front | front single view | 2:3 | `b-front.png` |
| C | 1 | four-view sheet | 16:9 | `c-sheet-try1.png` |
| C | 2 | four-view sheet | 16:9 | `c-sheet-try2.png` |
| C | front | front single view | 2:3 | `c-front.png` |

The contact sheets and the key are in `out/riven-base-mockups/`. The orchestrator looks at the
contact sheets and sends them to the owner for the pick.
