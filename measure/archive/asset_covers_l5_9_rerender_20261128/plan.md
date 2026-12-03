# Implementation plan: Primary Advantage covers, levels 7 to 9, the 5 re-render pictures

Track: `asset_covers_l5_9_rerender_20261128`. Lane: light. One phase.
The request comes from Workbooks through the PM on 2026-11-28 15:35. The request folder is
`~/Desktop/handoff/levels-5-9-cover-art-rerender-2026-11-28/`. No spec review, no review role, and
no gate. The pictures go to Daniel through Workbooks.

Money. Daniel's "Go" of 2026-11-27 for the covers covers the run. The hard stop of this request is
0.25 USD in total. Every call counts, and a failed call counts too. The tool
`scripts/primary-covers-muse.mjs` holds the stop and refuses the call that would pass it. The log
is `spend-log.tsv` in the results folder of the request.

Route and look. The same route as the accepted covers of 2026-11-27: Muse (`meta/muse-image`)
through the OpenRouter Image API, the 3 references in the order of `requests.json`, the soft round
bright 3D look, and no text. At most 3 attempts per picture.

The placement rule. The title banner covers x 960 to 1920 and y 0 to 512 of the 1920 x 1280 px
picture. Every head, face, and staff crystal keeps its top at y 560 or more, and the hero head top
is between y 525 and y 575 with the feet at about y 1067. The script
`scripts/cover-placement-check.py` tests the rule of `placement_check` in `requests.json`.

## Phase 1: the 5 re-render pictures

- [x] Task 1: Render `adventure-7.1` (Adventure 7.1, mountain pass, 3:2, 1920x1280).
  - Done-when: `results/cover-wide-adventure-7.1-r2-1920x1280.png` holds the picture, the placement
    check passes, the look judge of another family confirms the hero face is clear of the banner
    zone and the picture matches the approved one, and the spend stays at or under 0.25 USD.
  - Evidence: The accepted attempt is 3 of 3. The file is `results/cover-wide-adventure-7.1-r2-1920x1280.png`, 1920 x 1280 px, sha256 01b043101fc889ec. 3 calls at 0.03 USD. The placement check fails the head top window: the boy is at y 512 and the girl at y 525, the rule wants 560 to 575. It passes the size, the feet, the sword tip, the crystal, the fox, and the banner zone. The look judge gives 7: the faces are clear of the title banner and there is no text, but the new picture is not the approved picture, the waterfall became a rope bridge with lanterns. The check table holds the full output.
- [x] Task 2: Render `adventure-7.2` (Adventure 7.2, sky bridge over a canyon, 3:2, 1920x1280).
  - Done-when: `results/cover-wide-adventure-7.2-r2-1920x1280.png` holds the picture, the placement
    check passes, the look judge of another family confirms the hero face is clear of the banner
    zone and the picture matches the approved one, and the spend stays at or under 0.25 USD.
  - Evidence: The accepted attempt is 3 of 3. The file is `results/cover-wide-adventure-7.2-r2-1920x1280.png`, 1920 x 1280 px, sha256 10249d2893988aab. 3 calls at 0.03 USD. The placement check fails the head top window: the boy is at y 520 and the girl at y 535, the rule wants 560 to 575. It passes the size, the feet, the sword tip, the crystal, the fox, and the banner zone. The look judge gives 7: the faces are clear of the title banner and there is no text, but the new picture is not the approved picture, the flying creatures are gone and the bridge gained sails and tarps. The check table holds the full output.
- [x] Task 3: Render `adventure-8.1` (Adventure 8.1, crystal cave, 3:2, 1920x1280).
  - Done-when: `results/cover-wide-adventure-8.1-r2-1920x1280.png` holds the picture, the placement
    check passes, the look judge of another family confirms the hero face is clear of the banner
    zone and the picture matches the approved one, and the spend stays at or under 0.25 USD.
  - Evidence: The accepted attempt is 3 of 3. The file is `results/cover-wide-adventure-8.1-r2-1920x1280.png`, 1920 x 1280 px, sha256 6c0c4cef16c6b05c. 3 calls at 0.03 USD. The placement check fails the head top window: the boy is at y 500 and the girl at y 520, the rule wants 560 to 575. It passes the size, the feet, the sword tip, the crystal, the fox, and the banner zone. The look judge gives 8: the faces are clear of the title banner and there is no text, but the new picture is not the approved picture, the cave mouth opens on a landscape and the light is brighter. The check table holds the full output.
- [x] Task 4: Render `adventure-8.3` (Adventure 8.3, library ruins, 3:2, 1920x1280).
  - Done-when: `results/cover-wide-adventure-8.3-r2-1920x1280.png` holds the picture, the placement
    check passes, the look judge of another family confirms the hero face is clear of the banner
    zone and the picture matches the approved one, and the spend stays at or under 0.25 USD.
  - Evidence: The accepted attempt is 3 of 3. The file is `results/cover-wide-adventure-8.3-r2-1920x1280.png`, 1920 x 1280 px, sha256 d8586c73ccb2b31c. 3 calls at 0.03 USD. The placement check fails the head top window: the boy is at y 520 and the girl at y 535, the rule wants 560 to 575, and the feet of the girl are at y 1130, 3 px over the tolerance. It passes the size, the sword tip, the crystal, the fox, and the banner zone. The look judge gives 7: the faces are clear of the title banner and the marks on the pages are runes, not readable words or digits, but the new picture is not the approved picture, the background mountains became a distant castle. The check table holds the full output.
- [x] Task 5: Render `adventure-9.3` (Adventure 9.3, night camp, 3:2, 1920x1280).
  - Done-when: `results/cover-wide-adventure-9.3-r2-1920x1280.png` holds the picture, the placement
    check passes, the look judge of another family confirms the hero face is clear of the banner
    zone and the picture matches the approved one, and the spend stays at or under 0.25 USD.
  - Evidence: The accepted attempt is 3 of 3. The file is `results/cover-wide-adventure-9.3-r2-1920x1280.png`, 1920 x 1280 px, sha256 d5148509a4411b31. 3 calls at 0.03 USD. The placement check fails the head top window: the boy is at y 530 and the girl at y 545, the rule wants 560 to 575. It passes the size, the feet, the sword tip, the crystal, the fox, and the banner zone. The look judge gives 7: the faces are clear of the title banner and there is no text, but the new picture is not the approved picture, the night became a dusk sky and the monster shadow became flying dragons. The shadow of the accepted attempt sits at y 160 to 330, so it would sit behind the title banner. The check table holds the full output.
- [x] Task 6: Write the delivery: the results folder, `check-table.md`, and `spend-log.tsv`.
  - Done-when: `results/` holds the 5 accepted files under the output names of `requests.json`,
    `check-table.md` holds one row per picture with the placement check output, the judge score,
    and the judge note, and `spend-log.tsv` holds every call. The old folders stay unchanged.
  - Evidence: The folder `~/Desktop/handoff/levels-5-9-cover-art-rerender-2026-11-28/results/` holds the 5 files under the output names of `requests.json`, `check-table.md`, and `spend-log.tsv`. The check table holds one row per picture with the placement check output, the judge score, and the judge note. The spend log holds all 15 calls. The old folders stay unchanged: `sha256sum -c MANIFEST.txt` in the request folder passes.
- [x] Task 7: Report to the PM.
  - Done-when: the report names the results path, the passed count, every picture that failed after
    3 attempts, the total spend against the 0.25 USD stop, the commit shas, and the facts that
    changed.
  - Evidence: The report names the results path, the passed count (0 of 5), the pictures that failed after 3 attempts (all 5), the total spend (0.15 USD of the 0.25 USD stop), the commit shas, and the facts that changed.
