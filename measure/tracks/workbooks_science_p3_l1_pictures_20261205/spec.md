# Specification: Science Advantage P3 Book 1 lesson 1 pictures

This light card has no specification. The request of the PM of 2026-12-05 14:40 ICT for Workbooks
and the eleven tasks in the plan are the whole scope. No review role and no gate run.

## Goal

Workbooks holds two mock spreads of Science Advantage P3 Book 1, lesson 1. The look card
`science_p3_look_20261205` of 2026-12-05 lists the ten pictures that no folder holds. Section 4 of
`~/Desktop/Workbooks/measure/archive/science_p3_look_20261205/look-pictures.md` names each one and
says why no existing picture works. This card makes those ten picture results with the free Forge
pipeline and hands them to Workbooks through the PM.

## Scope

1. Make each of the ten picture results. The ten results are sixteen images.
2. Use the workbook cast only: Pip the brown puppy with the red collar, Tom, Lily, Mia, Ben, Leo,
   May and Teacher Kim. Draw the children and the teacher as Thai people. Draw no white Western
   adult. Draw no real student face.
3. Use the free Forge pipeline only: the Sprouts cast sources `assets/sprout-*.ts`, the Sprouts
   classroom set, the SDF props, and the storytime book-still renderer.
4. Render on Daniel's logged-in desktop session, with `DISPLAY=:0` and his Xwayland cookie.
5. Hand off one folder under `~/Desktop/handoff/` with the images, a manifest and a check table,
   through the PM.

## Exclusions

- No paid generation. The free pipeline makes every picture of this card.
- No Thai text in any picture.
- No change to a cast asset, a script or a test. The card makes pictures only.
- No change to the Workbooks repository and no push.

## Acceptance

- The sixteen images exist, and every one of them sits in the hand-off folder.
- The manifest holds one row per image with its name, its result number, the cast, the size, the
  SHA-256 and the source.
- The check table holds one row per image and one row per rule of the plan.
- Every SHA-256 in the manifest equals the file on disk.
- The PM sends the folder to Workbooks.
