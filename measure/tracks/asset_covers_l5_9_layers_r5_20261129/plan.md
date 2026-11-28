# Implementation plan: Primary Advantage covers, levels 5 to 9, the layer repair of the fox (r5)

Track: `asset_covers_l5_9_layers_r5_20261129`. Lane: light. One phase.
The PM order of 2026-11-29 01:40 names the 7 books that still fail: every book of the repair
request except Quest 5 and Adventure 7.1, which Workbooks builds from the r4 files now. The
request folder is `~/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/`. No spec review,
no review role, and no gate. The pictures go to Daniel through Workbooks.

Money. The stop of the cover fix is 1.00 USD in total. The headroom job and the first repair spent
0.237 USD of it, so 0.763 USD is left. Every call counts, and a failed call counts too. The log is
`spend-log.tsv` in the request folder, with one line for every call of every job of this folder.
A book that fails twice with this method stops and is reported.

The method. Layers, not patches. Three steps per book:

1. Cut the boy, the girl, and the fox out of the r3 picture with a local alpha matte. The method
   is a magic wand flood fill from the border of the crop, a hole fill, and a 1 px feather, with
   the flat scar of the moved fox removed from the fox matte by a flatness test. No paid call.
2. One clean background plate per book: the same scene with no characters, made by one image edit
   call on the first approved picture of the book, and placed with the same scale and the same
   place as the old picture of the r3 build. The plate holds the texture of the scene where the
   fox stood.
3. Composite the three characters onto the plate at the r3 places and the r3 scale. No character
   pixel is repainted. The scar of the moved fox is gone, because the plate has no fox.

The checks. The script `scripts/cover-headroom-repair-check.py` reads the r3 picture and the
result: the size, the mode, the hero boxes, the band edge energy, and the seam step. The look
judge of another family reads the matte edge (no halo, no fringe) and the scene (the same scene, no
second animal, no new object). A book passes when the script passes and the judge agrees.

## Phase 1: the 7 layer repairs

- [ ] Task 1: Layer repair of `quest-6.1-headroom-repair` (Quest 6.1).
  - Done-when: `results/cover-wide-Quest-6.1-r5-1920x1280.png` holds the picture, the script passes,
    the judge agrees, and the spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 2: Layer repair of `quest-6.2-headroom-repair` (Quest 6.2).
  - Done-when: `results/cover-wide-Quest-6.2-r5-1920x1280.png` holds the picture, the script passes,
    the judge agrees, and the spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 3: Layer repair of `adventure-8.1-headroom-repair` (Adventure 8.1).
  - Done-when: `results/cover-wide-Adventure-8.1-r5-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 4: Layer repair of `adventure-8.2-headroom-repair` (Adventure 8.2).
  - Done-when: `results/cover-wide-Adventure-8.2-r5-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 5: Layer repair of `adventure-8.3-headroom-repair` (Adventure 8.3).
  - Done-when: `results/cover-wide-Adventure-8.3-r5-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 6: Layer repair of `adventure-9.1-headroom-repair` (Adventure 9.1).
  - Done-when: `results/cover-wide-Adventure-9.1-r5-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 7: Layer repair of `adventure-9.2-headroom-repair` (Adventure 9.2).
  - Done-when: `results/cover-wide-Adventure-9.2-r5-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 8: Write the r5 delivery: the 7 result files, the check table, the spend log, and the manifest.
  - Done-when: the results folder of the request holds the 7 r5 files under the r5 names, the check
    table holds one row per book with the script output, the kept region difference, and the judge
    score, the spend log holds every call of every job, and the manifest holds the sha256 of every
    file and the measured numbers.
  - Evidence:
- [ ] Task 9: Report to the PM.
  - Done-when: the report names the results path, the passed count, every book that failed twice,
    the total spend against the 1.00 USD stop, the commit shas, and the facts that changed.
  - Evidence:
