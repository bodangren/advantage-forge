# Implementation plan: Science Advantage P3 Book 1 lesson 1 pictures

Status: in progress. The plan records execution state. Lane: light. One phase.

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

- [~] Task 1: The opening scene. One big picture with a child and an animal together. Food, water
  and air are all visible at once.
  - Cast: one child of the workbook cast and Pip.
  - Done-when: the picture shows the child, the animal, the food, the water and the air in one
    frame. A look review finds nothing missing.
  - Record: the file name, the pixel size, the SHA-256, and the look result.
- [ ] Task 2: Air. One picture that shows air. A child breathes, or a breath shows in the air.
  - Done-when: the picture shows the breath. The air reads at book size.
  - Record: the file name, the pixel size, the SHA-256, and the look result.
- [ ] Task 3: An animal that drinks water. One picture.
  - Cast: Pip, or another workbook animal.
  - Done-when: the animal drinks. The water and the mouth read at book size.
  - Record: the file name, the pixel size, the SHA-256, and the look result.
- [ ] Task 4: The guide badge. A cut-out of Pip alone on a plain background.
  - Done-when: the cut-out has a transparent background, holds no other figure, and reads as Pip
    with the red collar at badge size.
  - Record: the file name, the pixel size, the SHA-256, and the look result.
- [ ] Task 5: The vocabulary box. Three small pictures on plain backgrounds: food, water and air.
  - Done-when: three files exist. Each shows one word on its own, holds one subject, and fits a
    small box beside one word.
  - Record: the three file names, the pixel sizes, the SHA-256 values, and the look results.
- [ ] Task 6: The class survey. Three small pictures: a child answers, Teacher Kim writes the
    answer, a tick table is filled.
  - Done-when: three files exist. Each shows one action. The tick table reads at book size.
  - Record: the three file names, the pixel sizes, the SHA-256 values, and the look results.
- [ ] Task 7: The record data step. One small picture of a hand ticking a box on a table.
  - Done-when: the picture shows the hand, the pen and the box. The tick reads at book size.
  - Record: the file name, the pixel size, the SHA-256, and the look result.
- [ ] Task 8: The drawing box. One small picture that names the drawing subject, for example a
  plant with roots or a pet animal.
  - Done-when: the subject is clear without a caption. A Primary 3 learner can copy the subject.
  - Record: the file name, the pixel size, the SHA-256, and the look result.
- [ ] Task 9: The self-check. Three smiley faces: happy, not sure, need help.
  - Done-when: three files exist. The three faces read apart at small size.
  - Record: the three file names, the pixel sizes, the SHA-256 values, and the look results.
- [ ] Task 10: The label-the-picture task. One clear picture with four or five parts to name, for a
  learner of Primary 3.
  - Done-when: the picture holds four or five clear parts. Each part has a name at Primary 3 level.
    The Grade 4 plant picture is not used.
  - Record: the file name, the pixel size, the SHA-256, the five part names, and the look result.
- [ ] Task 11: The hand-off. One folder under `~/Desktop/handoff/` holds the sixteen images, a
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
