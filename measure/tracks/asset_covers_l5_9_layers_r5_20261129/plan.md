# Implementation plan: Primary Advantage covers, levels 5 to 9, the layer repair (r5)

Track: `asset_covers_l5_9_layers_r5_20261129`. Lane: light. One phase.
Status: shelved, not done (stopped 2026-11-29 by the two-failure rule on Quest 5).
The PM order of 2026-11-29 03:40 covers all 9 books. Quest 5 and Adventure 7.1 join the 7 books
that failed the earlier look round. The request folder is
`~/Desktop/handoff/levels-5-9-cover-art-headroom-r3-2026-11-29/`. No spec review, no review role,
and no gate. The pictures go to Daniel through Workbooks.

Money. The stop of the cover fix is 1.00 USD in total. The r2 spend log totals 0.3842 USD.
The Quest 5 plate and judge calls added 0.06027296 USD. The total is 0.44447296 USD,
so 0.55552704 USD remains. Every call counts, and a failed call counts too. The delivery log is
`spend-log.tsv` in the r3 request folder. A book that fails twice with this method stops.

The method. Use layers, not patches. Cut the boy, the girl, and the fox from each r3 picture with
a local rembg u2net alpha matte. Fill holes and use a 1 px feather. Erode the fox matte by 2 px.
Use one clean background plate per book, with the approved first picture as the scene and style
reference. Composite the three characters at the r3 positions and scale. Keep the character pixels
unchanged. Paint the required sky and outer bands as new scenery. Adventure 8.3 uses the crop
method and has no side band.

The checks. Run `scripts/cover-layers-r3-check.py` with `python3 -I` and absolute paths.
Add the mirror check, the dark-pixel matte check, the head-top rule, and the fox chin rule from
the r3 request. A look judge from another model family checks the matte edge and the scene.
A book passes only when every script row passes and the judge agrees.

## Phase 1: the 9 layer repairs

- [ ] Task 1: Layer repair of `quest-6.1-headroom-repair` (Quest 6.1).
  - Done-when: `results/cover-wide-Quest-6.1-r5-1920x1280.png` holds the picture, every script
    check passes, the judge agrees, and the total spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 2: Layer repair of `quest-6.2-headroom-repair` (Quest 6.2).
  - Done-when: `results/cover-wide-Quest-6.2-r5-1920x1280.png` holds the picture, every script
    check passes, the judge agrees, and the total spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 3: Layer repair of `adventure-8.1-headroom-repair` (Adventure 8.1).
  - Done-when: `results/cover-wide-Adventure-8.1-r5-1920x1280.png` holds the picture, every
    script check passes, the judge agrees, and the total spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 4: Layer repair of `adventure-8.2-headroom-repair` (Adventure 8.2).
  - Done-when: `results/cover-wide-Adventure-8.2-r5-1920x1280.png` holds the picture, every
    script check passes, the judge agrees, and the total spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 5: Layer repair of `adventure-8.3-headroom-repair` (Adventure 8.3).
  - Done-when: `results/cover-wide-Adventure-8.3-r5-1920x1280.png` holds the picture, every
    script check passes, the judge agrees, and the total spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 6: Layer repair of `adventure-9.1-headroom-repair` (Adventure 9.1).
  - Done-when: `results/cover-wide-Adventure-9.1-r5-1920x1280.png` holds the picture, every
    script check passes, the judge agrees, and the total spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 7: Layer repair of `adventure-9.2-headroom-repair` (Adventure 9.2).
  - Done-when: `results/cover-wide-Adventure-9.2-r5-1920x1280.png` holds the picture, every
    script check passes, the judge agrees, and the total spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 8: Layer repair of `quest-5-headroom-repair` (Quest 5).
  - Done-when: `results/cover-wide-Quest-5-r5-1920x1280.png` holds the picture, every script
    check passes, the judge agrees, and the total spend stays at or under 1.00 USD.
  - Result: Attempt 1 found a black matte fringe, jagged fox edges, and mirrored or blurred bands.
    Attempt 2 found black stair steps at the neck and back, a blue leg fringe, and mirrored bands.
    Judge faults: fox-edge artifacts and mirrored band scenery. The automated script passes.
    Results: `~/Desktop/handoff/levels-5-9-cover-art-headroom-r3-2026-11-29/results/`.
    Spend: Quest 5 used 0.06027296 USD. The cover-fix total is 0.44447296 USD of 1.00 USD.
- [ ] Task 9: Layer repair of `adventure-7.1-headroom-repair` (Adventure 7.1).
  - Done-when: `results/cover-wide-Adventure-7.1-r5-1920x1280.png` holds the picture, every
    script check passes, the judge agrees, the fox chin is at wide y 1056 or higher, and the
    total spend stays at or under 1.00 USD.
  - Evidence:
- [ ] Task 10: Write the r3 delivery for all 9 books.
  - Done-when: `results/` holds the 9 r5 PNG files, `check-table.md`, `manifest.json`, the visible
    fox and band proof crops, and `spend-log.tsv` with every paid call.
  - Evidence:
- [x] Task 11: Report the stop to the PM.
  - Done-when: the report names the results path, the passed count, every book that failed twice,
    the total spend against 1.00 USD, the commit shas, and the facts that changed.
  - Evidence: The r3 results folder holds the attempted Quest 5 file, proof crops, both judge
    records, the check table, the manifest, and the spend log. The passed count is 0 of 1 attempted.
    Quest 5 failed twice. The total spend is 0.44447296 USD. The card is shelved, not done.
