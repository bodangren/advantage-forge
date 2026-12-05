# Implementation plan: Science Advantage P3 Book 1 lesson 1 pictures

Status: completed (narrow fix round 2026-12-05). The plan records execution state. Lane: light. One phase.

Track: `workbooks_science_p3_l1_pictures_20261205`.

Source: the PM request of 2026-12-05 14:40 ICT for Workbooks. The picture list is section 4 of
`~/Desktop/Workbooks/measure/archive/science_p3_look_20261205/look-pictures.md`, the file
"Picture inventory: Science Advantage P3 Book 1, lesson 1". That file names the ten pictures that
no folder holds. The card makes the ten picture results, which are sixteen images, and hands them
to Workbooks through the PM.

The card is a light card. It runs no spec review, no review role, no gate and no final acceptance
role. Each task below is one result and one evidence line.

## Rules

- The cast is the workbook cast only: Pip the brown puppy with the red collar, Tom, Lily, Mia, Ben,
  Leo, May and Teacher Kim.
- Every child reads as a Thai child. Teacher Kim reads as a Thai teacher. No white Western adults.
- No real student faces. The classroom pictures show the cast only.
- The free Forge pipeline only: the Sprouts cast sources `assets/sprout-*.ts`, the Sprouts classroom
  set, the SDF props, and the storytime book-still renderer `scripts/storytime-book-pictures.ts`.
- A render runs on Daniel's logged-in desktop session. Use `DISPLAY=:0` with his Xwayland cookie.
  The map variants plan record names this rule and the evidence, and the archived Paladin card
  records the same desktop session.
- Every build, render and test runs through
  `bash ~/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`.
- Paid generation is Daniel's money gate. Before any paid call, stop and send the PM the number of
  calls and the cost. The free pipeline makes every picture of this card, so no paid call runs.
- Commit by explicit path. Other sessions share this checkout and the git index.
- The delivery folder is under `~/Desktop/handoff/`. The PM sends it to Workbooks.

## Phase 1: The ten picture results and the hand-off

- [x] Task 1: The opening scene. One big picture with a child and an animal together. Food, water
  and air are all visible at once.
  - Cast: one child of the workbook cast and Pip.
  - Done-when: the picture shows the child, the animal, the food, the water and the air in one
    frame. A look review finds nothing missing.
  - Record: the file name, the pixel size, the SHA-256, and the look result.
  - Result (superseded, rework round): `01-opening-child-pip-food-water-air.png`, 4000x3000,
    SHA-256 `0e9ddf11f6ccc80793df7cf1354c15d3515557065c0f3d371cf7bc2918c1ea01`. Look pass: Lily and
    Pip stand together with a food bowl, bread and apple, a water bottle and glass, a pinwheel,
    wind lines and leaves in one frame. Source script commit `fb490090`.
  - Rework result: `01-opening-child-pip-food-water-air.png`, 4000x3000,
    SHA-256 `aa8a94cb29cd39b2f41c91edbf4cfed63bfc5f893880db4bac27398e99ca1094`. Checks: hands open
    and reaching to Pip with no spikes; mouth and eye edges clean; food, water, and air in frame.
    Source script commit `3f130e38`.
  - Narrow fix result: `01-opening-child-pip-food-water-air.png`, 4000x3000,
    SHA-256 `ff65b446f7a90242a3e2393ecbb29e9fbef7165097ebada77fa26edc526cf7bf`. Checks at full
    size: Lily mouth clean with no torn fragments; eye whites smooth; Thai look from the asset's
    own thai preset (tan skin, black hair); Pip textured smooth. Source script commit `3536c64c`.
- [x] Task 2: Air. One picture that shows air. A child breathes, or a breath shows in the air.
  - Done-when: the picture shows the breath. The air reads at book size.
  - Record: the file name, the pixel size, the SHA-256, and the look result.
  - Result (superseded, rework round): `02-air-child-breath.png`, 1500x1500,
    SHA-256 `79eeec80cbf2b4fe787df761cb1272d2b7ca24f205f382d0609ade69e4831f6e`. Look pass: Mia
    touches her nose and breath curls with wind lines show the air. Source script commit `fb490090`.
  - Rework result: `02-air-child-breath.png`, 1500x1500,
    SHA-256 `b9ef997a6f5cdc8c9cb5b171d98f073a5868a2e41819bbcc0113e2996ac7db80`. Checks: no hand at
    the mouth; breath curls leave the mouth area for the pinwheel; eye edge clean. Source script
    commit `3f130e38`.
- [x] Task 3: An animal that drinks water. One picture.
  - Cast: Pip, or another workbook animal.
  - Done-when: the animal drinks. The water and the mouth read at book size.
  - Record: the file name, the pixel size, the SHA-256, and the look result.
  - Result (superseded, rework round): `03-pip-drinks-water.png`, 1500x1500,
    SHA-256 `b3b84608996596d0f8ecd08ad627abd17e303ba02fbf3df66c5b5bb065c43a37`. Look pass: Pip
    holds his head down with his nose at the water bowl rim. Source script commit `fb490090`.
  - Rework result: `03-pip-drinks-water.png`, 1500x1500,
    SHA-256 `bfde9817c02a2390ec5f3869edaffd9fdd330e72ba026798e4495bc39e6ba912`. Checks: tongue
    touches the water surface in the bowl on its stand; front and hind paws both reach the ground
    line after the 13 degree level turn. Source script commit `3f130e38`.
  - Narrow fix result: `03-pip-drinks-water.png`, 1500x1500,
    SHA-256 `aa540ac011c93a1d615b7645243825c45fc826b621ba6332de008fe1eb8d14d3`. Checks: ground
    dish with no stool; muzzle and tongue inside the bowl outline over the water; near rim drawn
    over the lower jaw; both paws reach the ground line. Source script commit `3536c64c`.
- [x] Task 4: The guide badge. A cut-out of Pip alone on a plain background.
  - Done-when: the cut-out has a transparent background, holds no other figure, and reads as Pip
    with the red collar at badge size.
  - Record: the file name, the pixel size, the SHA-256, and the look result.
  - Result: `04-pip-badge.png`, 1500x1500 transparent,
    SHA-256 `d1571036b2cddbcffb8e8256c363945cd3f7970c4d0d14b3d70bed250a44b4cc`. Look pass: Pip
    alone, red collar and gold tag read at badge size. Source script commit `fb490090`.
  - Rework result: `04-pip-badge.png`, 1500x1500 transparent,
    SHA-256 `ccbc568693d7bef4e6c742c183ef8f3b7ed4d4fba007b8cb0ec0d32026692d69`. Checks: front view
    hides the tail behind the body, so no double tail shape; collar and tag read. Source script
    commit `3f130e38`.
- [x] Task 5: The vocabulary box. Three small pictures on plain backgrounds: food, water and air.
  - Done-when: three files exist. Each shows one word on its own, holds one subject, and fits a
    small box beside one word.
  - Record: the three file names, the pixel sizes, the SHA-256 values, and the look results.
  - Result (superseded, rework round): `05a-vocabulary-food.png` 1500x1500
    `385fd73a1b9276f35d917a61d3c54dc4dbc76098f52017a7596dbd24a9b92a0d`;
    `05b-vocabulary-water.png` 1500x1500
    `fe886350d0baa61fc2f812b81eeaf84ee88bac3a6f3cf2b21c40b90ed5fbb650`;
    `05c-vocabulary-air.png` 1500x1500
    `b7d88e27a94d947b8eb9aed86c75e5771f806cb78c2ed00ec20f6ad65a14a6ad`. Look pass: each file
    shows one subject on white. Source script commit `fb490090`.
  - Rework result (food only; water and air files unchanged):
    `05a-vocabulary-food.png` 1500x1500
    `39c710a89d3f738c4b9d612129351d9e73a00e93d2f3889476ea8ce245273612`. Checks: whole board inside
    the canvas with even margin on all sides. Source script commit `3f130e38`.
- [x] Task 6: The class survey. Three small pictures: a child answers, Teacher Kim writes the
    answer, a tick table is filled.
  - Done-when: three files exist. Each shows one action. The tick table reads at book size.
  - Record: the three file names, the pixel sizes, the SHA-256 values, and the look results.
  - Result (superseded, rework round): `06a-survey-child-answers.png` 1500x1500
    `17cb3d21e30133264d670c066e2746209c8ca4d5bd2ec5547b43229f0aad5d75`;
    `06b-survey-teacher-writes.png` 1500x1500
    `ac3ed9b5a1356cd799c9051420a67722ac6bfb683849282f8b1122610b7e1492`;
    `06c-survey-tick-table.png` 1500x1500
    `c5e11f0f36956c9f7e91654b7a7fabe848c913411a132aa3e85a7fc82222e044`. Look pass: Ben answers
    with a tick bubble, Teacher Kim writes at the tick board, the filled table reads. Source
    script commit `fb490090`.
  - Rework result: `06a-survey-child-answers.png` 1500x1500
    `3739edc571a4d5a5125ae2753cf3b3c025a617f99b754f494703d8d472c204d6`;
    `06b-survey-teacher-writes.png` 1500x1500
    `404a7f19eb19fcbbc464d5dfc9f98f673bd04e363850f655e80dbeb66cacd6c7`;
    `06c-survey-tick-table.png` unchanged. Checks: Ben eye edges and teeth smooth in the textured
    render with no skin recolour; Teacher Kim drawn as a cream-sleeved adult hand whose marker tip
    touches the tick being drawn. Source script commit `3f130e38`.
  - Narrow fix result: `06a-survey-child-answers.png`, 1500x1500,
    SHA-256 `3ae629ca8ff91d649c433e43f5d1198c25cb2b5b32927945fbe6d1e28016d4c6` (06b and 06c
    unchanged). Checks: Ben eye edges and teeth smooth; Thai look from the asset's own thai preset
    (tan skin, black hair). Source script commit `3536c64c`.
- [x] Task 7: The record data step. One small picture of a hand ticking a box on a table.
  - Done-when: the picture shows the hand, the pen and the box. The tick reads at book size.
  - Record: the file name, the pixel size, the SHA-256, and the look result.
  - Result: `07-hand-ticks-box.png`, 1500x1500,
    SHA-256 `00f67850eee5fb7dbec57eb7dc10183275f61b3555c122efe0e51457b5346e7b`. Look pass: the
    hand grips the pencil and the tip ticks a box. Source script commit `fb490090`.
- [x] Task 8: The drawing box. One small picture that names the drawing subject, for example a
  plant with roots or a pet animal.
  - Done-when: the subject is clear without a caption. A Primary 3 learner can copy the subject.
  - Record: the file name, the pixel size, the SHA-256, and the look result.
  - Result (superseded, rework round): `08-drawing-box-plant-roots.png`, 1500x1500,
    SHA-256 `867e0071aa7a363a17aa7c354c3cc6c12e3fbdf90ca9ab8eb3b45282140090cb`. Look pass: flower,
    stem, leaves and roots in soil read without a caption. Source script commit `fb490090`.
  - Rework result: `08-drawing-box-plant-roots.png`, 1500x1500,
    SHA-256 `bd8c360637a16d11aad5ab314c033e00ce18518815593d37d7e4d221d9c09b44`. Checks: green bulb
    removed; stem runs straight into the soil mound; roots clear. Source script commit `3f130e38`.
- [x] Task 9: The self-check. Three smiley faces: happy, not sure, need help.
  - Done-when: three files exist. The three faces read apart at small size.
  - Record: the three file names, the pixel sizes, the SHA-256 values, and the look results.
  - Result: `09a-smiley-happy.png` 1500x1500
    `8d0436bbce13f0c25bcc01c899e11e5052c042b03215261fa1e92983dbcfa78b`;
    `09b-smiley-not-sure.png` 1500x1500
    `75cc183b05c4df19b2ce579677ce4a6a0f91ffa83905b4db142035ad781ac965`;
    `09c-smiley-need-help.png` 1500x1500
    `fb2d661c14a4734933ebecbdbee580ff86e0c29153858d9fef49f95c749bd300`. Look pass: the three
    faces read apart at small size. Source script commit `fb490090`.
- [x] Task 10: The label-the-picture task. One clear picture with four or five parts to name, for a
  learner of Primary 3.
  - Done-when: the picture holds four or five clear parts. Each part has a name at Primary 3 level.
    The Grade 4 plant picture is not used.
  - Record: the file name, the pixel size, the SHA-256, the five part names, and the look result.
  - Result: `10-label-pip-parts.png`, 1500x1500,
    SHA-256 `9ebae8a570164580d21468f2eb9d0a761b9195d408e0c28d47cf4199f938c3bb`. Look pass: five
    clear parts read: ear, eye, nose, collar, tail. Source script commit `fb490090`.
  - Rework result: `10-label-pip-parts.png`, 1500x1500,
    SHA-256 `eb7e0362f7ca1eace9dcbf9529aeb62d3fc15a5224b4bff6d25954b80a7c8ff3`. Checks: side view
    shows one clean tail; ear, eye, nose, collar, and tail read. Source script commit `3f130e38`.
- [x] Task 11: The hand-off. One folder under `~/Desktop/handoff/` holds the sixteen images, a
  manifest and a check table. The PM sends it to Workbooks.
  - The folder name is `science-p3-b1-pictures-2026-12-05`.
  - The manifest holds one row per image: the file name, the picture result number, the cast, the
    pixel size, the SHA-256, and the source asset or scene.
  - The check table holds one row per image and one row per rule of this plan: the cast, the Thai
    look, no student face, the plain background, the look result, and the pipeline record.
  - Done-when: the folder holds the sixteen images, the manifest and the check table. Every image
    in the manifest exists on disk, and every SHA-256 in the manifest equals the file.
  - Record: the folder path, the image count, the manifest and check table paths, and the PM
    hand-off note.
  - Result: folder `/home/daniebo/Desktop/handoff/science-p3-b1-pictures-2026-12-05/` holds 16
    images, `manifest.md` and `check-table.md`. A hash check against the manifest found no
    mismatch. The PM sends the folder to Workbooks.
  - Rework result: hand-off folder refreshed with the reworked files; `manifest.md` and
    `check-table.md` rewritten; a hash check against the manifest found no mismatch.
