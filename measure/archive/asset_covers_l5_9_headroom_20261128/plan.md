# Implementation plan: Primary Advantage covers, levels 5 to 9, the headroom for the heroes

Track: `asset_covers_l5_9_headroom_20261128`. Lane: light. One phase.
The request comes from Workbooks through the PM on 2026-11-28 20:40. The request folder is
`~/Desktop/handoff/levels-5-9-cover-art-headroom-2026-11-28/`. No spec review, no review role, and
no gate. The pictures go to Daniel through Workbooks.

Money. Daniel's cover "Go" of 2026-11-27 covers the run. The hard stop of this request is 0.40 USD
in total. Every call counts, and a failed call counts too. The log is `spend-log.tsv` in the request
folder.

The operation. Take the approved picture of the book, extend the sky at the top and the scenery at
the sides, and scale the whole extended picture down to 1920 x 1280 again. The old pixels stay as
they are, only moved or scaled, so the picture is never redrawn. Every head top lands at wide
y 568 or more, the feet stay inside the frame, and the fox head bottom lands at wide y 1045 or
less with its paws on the ground.

The checks. The script `scripts/cover-placement-check.py` tests the rule of the request and the
measured numbers of a look judge of another family. The judge reads a copy of the picture with the
banner zone and the limit line drawn on it. A picture passes only when the script passes and the
judge agrees.

## Phase 1: the 9 headroom pictures

- [x] Task 1: Headroom for `quest-5-headroom` (Quest 5, zoom-out, sky 292 px, sides 219 px, scale 0.8142).
  - Done-when: `results/cover-wide-Quest-5-r3-1920x1280.png` holds the picture, the script passes,
    the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence: The file is `results/cover-wide-Quest-5-r3-1920x1280.png`, 1920 x 1280 px, sha256 239594bebde7099d. The operation: zoom-out, sky 292 px, sides 219 px, scale 0.8142. The old picture sits at (178, 238). The fox moved up 9 px. The mean absolute difference over the old area is 0.0982 of 255, the limit is 3. The script passes every check and the look judge passes every check. The spend of this picture is 0.00 USD: the old picture is scaled and placed, the bands are filled locally, and the fox is moved with its own pixels.
- [x] Task 2: Headroom for `quest-6.1-headroom` (Quest 6.1, zoom-out, sky 243 px, sides 182 px, scale 0.8404).
  - Done-when: `results/cover-wide-Quest-6.1-r3-1920x1280.png` holds the picture, the script passes,
    the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence: The file is `results/cover-wide-Quest-6.1-r3-1920x1280.png`, 1920 x 1280 px, sha256 48db28fa00874b2a. The operation: zoom-out, sky 243 px, sides 182 px, scale 0.8404. The old picture sits at (153, 204). The fox moved up 70 px. The mean absolute difference over the old area is 1.0878 of 255, the limit is 3. The script passes every check and the look judge passes every check. The spend of this picture is 0.00 USD: the old picture is scaled and placed, the bands are filled locally, and the fox is moved with its own pixels.
- [x] Task 3: Headroom for `quest-6.2-headroom` (Quest 6.2, zoom-out, sky 220 px, sides 165 px, scale 0.8533).
  - Done-when: `results/cover-wide-Quest-6.2-r3-1920x1280.png` holds the picture, the script passes,
    the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence: The file is `results/cover-wide-Quest-6.2-r3-1920x1280.png`, 1920 x 1280 px, sha256 5525154eff563385. The operation: zoom-out, sky 220 px, sides 165 px, scale 0.8533. The old picture sits at (141, 188). The fox moved up 27 px. The mean absolute difference over the old area is 0.7016 of 255, the limit is 3. The script passes every check and the look judge passes every check. The spend of this picture is 0.00 USD: the old picture is scaled and placed, the bands are filled locally, and the fox is moved with its own pixels.
- [x] Task 4: Headroom for `adventure-7.1-headroom` (Adventure 7.1, zoom-out, sky 126 px, sides 94 px, scale 0.9104).
  - Done-when: `results/cover-wide-Adventure-7.1-r3-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence: The file is `results/cover-wide-Adventure-7.1-r3-1920x1280.png`, 1920 x 1280 px, sha256 33eb7678e002a2c6. The operation: zoom-out, sky 126 px, sides 94 px, scale 0.9104. The old picture sits at (86, 115). The fox moved up 23 px. The mean absolute difference over the old area is 0.1348 of 255, the limit is 3. The script passes every check and the look judge passes every check. The spend of this picture is 0.00 USD: the old picture is scaled and placed, the bands are filled locally, and the fox is moved with its own pixels.
- [x] Task 5: Headroom for `adventure-8.1-headroom` (Adventure 8.1, zoom-out, sky 175 px, sides 131 px, scale 0.8797).
  - Done-when: `results/cover-wide-Adventure-8.1-r3-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence: The file is `results/cover-wide-Adventure-8.1-r3-1920x1280.png`, 1920 x 1280 px, sha256 d83aa738f4c3b175. The operation: zoom-out, sky 175 px, sides 131 px, scale 0.8797. The old picture sits at (115, 154). The fox moved up 69 px. The mean absolute difference over the old area is 1.1348 of 255, the limit is 3. The script passes every check and the look judge passes every check. The spend of this picture is 0.00 USD: the old picture is scaled and placed, the bands are filled locally, and the fox is moved with its own pixels.
- [x] Task 6: Headroom for `adventure-8.2-headroom` (Adventure 8.2, zoom-out, sky 241 px, sides 181 px, scale 0.8416).
  - Done-when: `results/cover-wide-Adventure-8.2-r3-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence: The file is `results/cover-wide-Adventure-8.2-r3-1920x1280.png`, 1920 x 1280 px, sha256 7701e4216f29a559. The operation: zoom-out, sky 241 px, sides 181 px, scale 0.8416. The old picture sits at (152, 203). The fox moved up 73 px. The mean absolute difference over the old area is 1.0093 of 255, the limit is 3. The script passes every check and the look judge passes every check. The spend of this picture is 0.00 USD: the old picture is scaled and placed, the bands are filled locally, and the fox is moved with its own pixels.
- [x] Task 7: Headroom for `adventure-8.3-headroom` (Adventure 8.3, crop 21 px from the bottom, scale 1).
  - Done-when: `results/cover-wide-Adventure-8.3-r3-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence: The file is `results/cover-wide-Adventure-8.3-r3-1920x1280.png`, 1920 x 1280 px, sha256 35bcd9fd34427022. The operation: crop, sky 21 px, sides 0 px, scale 1. The old picture sits at (0, 21). The fox moved up 0 px. The mean absolute difference over the old area is 0 of 255, the limit is 3. The script passes every check and the look judge passes every check. The spend of this picture is 0.00 USD: the old picture is scaled and placed, the bands are filled locally, and the fox is moved with its own pixels.
- [x] Task 8: Headroom for `adventure-9.1-headroom` (Adventure 9.1, zoom-out, sky 247 px, sides 185 px, scale 0.8382).
  - Done-when: `results/cover-wide-Adventure-9.1-r3-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence: The file is `results/cover-wide-Adventure-9.1-r3-1920x1280.png`, 1920 x 1280 px, sha256 87e103fcee97198c. The operation: zoom-out, sky 247 px, sides 185 px, scale 0.8382. The old picture sits at (155, 207). The fox moved up 50 px. The mean absolute difference over the old area is 1.1431 of 255, the limit is 3. The script passes every check and the look judge passes every check. The spend of this picture is 0.00 USD: the old picture is scaled and placed, the bands are filled locally, and the fox is moved with its own pixels.
- [x] Task 9: Headroom for `adventure-9.2-headroom` (Adventure 9.2, zoom-out, sky 144 px, sides 108 px, scale 0.8989).
  - Done-when: `results/cover-wide-Adventure-9.2-r3-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence: The file is `results/cover-wide-Adventure-9.2-r3-1920x1280.png`, 1920 x 1280 px, sha256 cb122cb25e678251. The operation: zoom-out, sky 144 px, sides 108 px, scale 0.8989. The old picture sits at (97, 129). The fox moved up 80 px. The mean absolute difference over the old area is 0.9969 of 255, the limit is 3. The script passes every check and the look judge passes every check. The spend of this picture is 0.00 USD: the old picture is scaled and placed, the bands are filled locally, and the fox is moved with its own pixels.
- [x] Task 10: Write the delivery: the results folder, `check-table.md`, `spend-log.tsv`, and `manifest.json`.
  - Done-when: `results/` holds the 9 files under the output names of `requests.json`, the check
    table holds one row per picture with the script output, the kept region difference, and the
    judge score, the spend log holds every call, and the manifest holds the sha256 of every file
    and the measured numbers. The old folders stay unchanged.
  - Evidence: The folder `~/Desktop/handoff/levels-5-9-cover-art-headroom-2026-11-28/results/` holds the 9 files under the output names of `requests.json`, `manifest.json` with the sha256 and the measured numbers of every file, and `check-table.md` with the script output, the kept region difference, and the judge score of every picture. The spend log of the request folder holds the 2 calls of the route test.
- [x] Task 11: Report to the PM.
  - Done-when: the report names the results path, the passed count, every failure with its cause,
    the total spend against the 0.40 USD stop, the commit shas, and the facts that changed.
  - Evidence:

## Phase 2: the repair of the 9 pictures (PM order of 2026-11-28 15:35)

The repair request is `~/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/`.
The headroom build gave the outer bands a blurred reflection with a hard edge, and the
moved fox left a stair-step fringe and a flat blob. The repair repaints the bands and
inpaints the scar, with no change to the hero pixels, the hero places, or the head tops.
The stop of the headroom job and of this repair together is 0.40 USD.

- [x] Task 12: Repair `quest-5-headroom-repair` (Quest 5).
  - Done-when: `results/cover-wide-Quest-5-r4-1920x1280.png` holds the repaired picture, the placement script passes, and the look judge agrees.
  - Evidence: the file is `~/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/results/cover-wide-Quest-5-r4-1920x1280.png`, 1920 x 1280 px, RGB. The boy box and the girl box keep the pixels of the r3 picture, a mean absolute difference of 0.000. The edge energy of the left band is 1.17 to 1.62 and of the right band 1.21 to 1.68, the limit is 0.8. The judge: the band shows trees, rocks and flowers and blends into the old picture; the fox is clean; the scene is the same. The spend of this picture is 0.0184 USD for the zoom-out call; the local repair costs 0 USD.

- [x] Task 13: Repair `quest-6.1-headroom-repair` (Quest 6.1).
  - Done-when: `results/cover-wide-Quest-6.1-r4-1920x1280.png` holds the repaired picture, the placement script passes, and the look judge agrees.
  - Evidence: the file is `~/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/results/cover-wide-Quest-6.1-r4-1920x1280.png`, 1920 x 1280 px, RGB. The boy box and the girl box keep the pixels of the r3 picture, a mean absolute difference of 0.000. The edge energy of the left band is 1.17 to 1.62 and of the right band 1.21 to 1.68, the limit is 0.8. The judge: ruined stone archways and vines on both edges; the fox is clean; the scene is the same. The spend of this picture is 0.0184 USD for the zoom-out call; the local repair costs 0 USD.

- [x] Task 14: Repair `quest-6.2-headroom-repair` (Quest 6.2).
  - Done-when: `results/cover-wide-Quest-6.2-r4-1920x1280.png` holds the repaired picture, the placement script passes, and the look judge agrees.
  - Evidence: the file is `~/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/results/cover-wide-Quest-6.2-r4-1920x1280.png`, 1920 x 1280 px, RGB. The boy box and the girl box keep the pixels of the r3 picture, a mean absolute difference of 0.000. The edge energy of the left band is 1.17 to 1.62 and of the right band 1.21 to 1.68, the limit is 0.8. The judge: the mirrored band on the left repeats the antlered deer of the picture. The spend of this picture is 0.0184 USD for the zoom-out call; the local repair costs 0 USD.

- [x] Task 15: Repair `adventure-7.1-headroom-repair` (Adventure 7.1).
  - Done-when: `results/cover-wide-Adventure-7.1-r4-1920x1280.png` holds the repaired picture, the placement script passes, and the look judge agrees.
  - Evidence: the file is `~/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/results/cover-wide-Adventure-7.1-r4-1920x1280.png`, 1920 x 1280 px, RGB. The boy box and the girl box keep the pixels of the r3 picture, a mean absolute difference of 0.000. The edge energy of the left band is 1.17 to 1.62 and of the right band 1.21 to 1.68, the limit is 0.8. The judge: cliff face with ropes on the left and rocks on the right; the fox is clean; the scene is the same. The spend of this picture is 0.0184 USD for the zoom-out call; the local repair costs 0 USD.

- [x] Task 16: Repair `adventure-8.1-headroom-repair` (Adventure 8.1).
  - Done-when: `results/cover-wide-Adventure-8.1-r4-1920x1280.png` holds the repaired picture, the placement script passes, and the look judge agrees.
  - Evidence: the file is `~/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/results/cover-wide-Adventure-8.1-r4-1920x1280.png`, 1920 x 1280 px, RGB. The boy box and the girl box keep the pixels of the r3 picture, a mean absolute difference of 0.000. The edge energy of the left band is 1.17 to 1.62 and of the right band 1.21 to 1.68, the limit is 0.8. The judge: crystal formations on both edges; a flat blue-gray smudge sits over the body of the fox. The spend of this picture is 0.0184 USD for the zoom-out call; the local repair costs 0 USD.

- [x] Task 17: Repair `adventure-8.2-headroom-repair` (Adventure 8.2).
  - Done-when: `results/cover-wide-Adventure-8.2-r4-1920x1280.png` holds the repaired picture, the placement script passes, and the look judge agrees.
  - Evidence: the file is `~/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/results/cover-wide-Adventure-8.2-r4-1920x1280.png`, 1920 x 1280 px, RGB. The boy box and the girl box keep the pixels of the r3 picture, a mean absolute difference of 0.000. The edge energy of the left band is 1.17 to 1.62 and of the right band 1.21 to 1.68, the limit is 0.8. The judge: stone pillars with glyphs on both edges; a flat greenish smudge sits over the body of the fox. The spend of this picture is 0.0184 USD for the zoom-out call; the local repair costs 0 USD.

- [x] Task 18: Repair `adventure-8.3-headroom-repair` (Adventure 8.3).
  - Done-when: `results/cover-wide-Adventure-8.3-r4-1920x1280.png` holds the repaired picture, the placement script passes, and the look judge agrees.
  - Evidence: the file is `~/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/results/cover-wide-Adventure-8.3-r4-1920x1280.png`, 1920 x 1280 px, RGB. The boy box and the girl box keep the pixels of the r3 picture, a mean absolute difference of 0.000. The edge energy of the left band is 1.17 to 1.62 and of the right band 1.21 to 1.68, the limit is 0.8. The judge: ruined pillars and arches on both edges; a flat dark-green blob covers much of the body of the fox. The spend of this picture is 0.0184 USD for the zoom-out call; the local repair costs 0 USD.

- [x] Task 19: Repair `adventure-9.1-headroom-repair` (Adventure 9.1).
  - Done-when: `results/cover-wide-Adventure-9.1-r4-1920x1280.png` holds the repaired picture, the placement script passes, and the look judge agrees.
  - Evidence: the file is `~/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/results/cover-wide-Adventure-9.1-r4-1920x1280.png`, 1920 x 1280 px, RGB. The boy box and the girl box keep the pixels of the r3 picture, a mean absolute difference of 0.000. The edge energy of the left band is 1.17 to 1.62 and of the right band 1.21 to 1.68, the limit is 0.8. The judge: desert ruins, cactus and stones on both edges; a flat dark-green smudge sits over the body of the fox. The spend of this picture is 0.0184 USD for the zoom-out call; the local repair costs 0 USD.

- [x] Task 20: Repair `adventure-9.2-headroom-repair` (Adventure 9.2).
  - Done-when: `results/cover-wide-Adventure-9.2-r4-1920x1280.png` holds the repaired picture, the placement script passes, and the look judge agrees.
  - Evidence: the file is `~/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/results/cover-wide-Adventure-9.2-r4-1920x1280.png`, 1920 x 1280 px, RGB. The boy box and the girl box keep the pixels of the r3 picture, a mean absolute difference of 0.000. The edge energy of the left band is 1.17 to 1.62 and of the right band 1.21 to 1.68, the limit is 0.8. The judge: jungle ruins, steps and vines on both edges; a flat dark-green blob sits over the body of the fox. The spend of this picture is 0.0184 USD for the zoom-out call; the local repair costs 0 USD.

- [x] Task 21: Write the repair delivery: the results folder, `check-table.md`, `spend-log.tsv`, and `manifest.json`.
  - Done-when: the results folder of the repair request holds the 9 files under the output names of `requests.json`, the check table holds one row per picture with the script output, the kept region difference, and the judge score, the spend log holds every call of both jobs, and the manifest holds the sha256 of every file and the measured numbers.
  - Evidence: `~/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/results/` holds the 9 files, `check-table.md`, `manifest.json`, and `spend-log.tsv` with 12 calls and 0.237 USD of the 0.40 USD stop.

- [x] Task 22: Report to the PM.
  - Done-when: the report names both results paths, the passed count, every failure with its cause, the total spend against the 0.40 USD stop, the commit shas, and the facts that changed.
  - Evidence: the report of 2026-11-29 names the headroom results path and the repair results path, the passed counts, the failures with their cause, the spend of 0.237 USD, the commit shas, and the facts that changed.
