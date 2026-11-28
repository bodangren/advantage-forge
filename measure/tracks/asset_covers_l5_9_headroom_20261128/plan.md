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

- [~] Task 1: Headroom for `quest-5-headroom` (Quest 5, zoom-out, sky 292 px, sides 219 px, scale 0.8142).
  - Done-when: `results/cover-wide-Quest-5-r3-1920x1280.png` holds the picture, the script passes,
    the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence:
- [ ] Task 2: Headroom for `quest-6.1-headroom` (Quest 6.1, zoom-out, sky 243 px, sides 182 px, scale 0.8404).
  - Done-when: `results/cover-wide-Quest-6.1-r3-1920x1280.png` holds the picture, the script passes,
    the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence:
- [ ] Task 3: Headroom for `quest-6.2-headroom` (Quest 6.2, zoom-out, sky 220 px, sides 165 px, scale 0.8533).
  - Done-when: `results/cover-wide-Quest-6.2-r3-1920x1280.png` holds the picture, the script passes,
    the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence:
- [ ] Task 4: Headroom for `adventure-7.1-headroom` (Adventure 7.1, zoom-out, sky 126 px, sides 94 px, scale 0.9104).
  - Done-when: `results/cover-wide-Adventure-7.1-r3-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence:
- [ ] Task 5: Headroom for `adventure-8.1-headroom` (Adventure 8.1, zoom-out, sky 175 px, sides 131 px, scale 0.8797).
  - Done-when: `results/cover-wide-Adventure-8.1-r3-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence:
- [ ] Task 6: Headroom for `adventure-8.2-headroom` (Adventure 8.2, zoom-out, sky 241 px, sides 181 px, scale 0.8416).
  - Done-when: `results/cover-wide-Adventure-8.2-r3-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence:
- [ ] Task 7: Headroom for `adventure-8.3-headroom` (Adventure 8.3, crop 21 px from the bottom, scale 1).
  - Done-when: `results/cover-wide-Adventure-8.3-r3-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence:
- [ ] Task 8: Headroom for `adventure-9.1-headroom` (Adventure 9.1, zoom-out, sky 247 px, sides 185 px, scale 0.8382).
  - Done-when: `results/cover-wide-Adventure-9.1-r3-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence:
- [ ] Task 9: Headroom for `adventure-9.2-headroom` (Adventure 9.2, zoom-out, sky 144 px, sides 108 px, scale 0.8989).
  - Done-when: `results/cover-wide-Adventure-9.2-r3-1920x1280.png` holds the picture, the script
    passes, the judge agrees, and the spend stays at or under 0.40 USD.
  - Evidence:
- [ ] Task 10: Write the delivery: the results folder, `check-table.md`, `spend-log.tsv`, and `manifest.json`.
  - Done-when: `results/` holds the 9 files under the output names of `requests.json`, the check
    table holds one row per picture with the script output, the kept region difference, and the
    judge score, the spend log holds every call, and the manifest holds the sha256 of every file
    and the measured numbers. The old folders stay unchanged.
  - Evidence:
- [ ] Task 11: Report to the PM.
  - Done-when: the report names the results path, the passed count, every failure with its cause,
    the total spend against the 0.40 USD stop, the commit shas, and the facts that changed.
  - Evidence:
