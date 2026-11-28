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

- [~] Task 1: Render `adventure-7.1` (Adventure 7.1, mountain pass, 3:2, 1920x1280).
  - Done-when: `results/cover-wide-adventure-7.1-r2-1920x1280.png` holds the picture, the placement
    check passes, the look judge of another family confirms the hero face is clear of the banner
    zone and the picture matches the approved one, and the spend stays at or under 0.25 USD.
  - Evidence:
- [ ] Task 2: Render `adventure-7.2` (Adventure 7.2, sky bridge over a canyon, 3:2, 1920x1280).
  - Done-when: `results/cover-wide-adventure-7.2-r2-1920x1280.png` holds the picture, the placement
    check passes, the look judge of another family confirms the hero face is clear of the banner
    zone and the picture matches the approved one, and the spend stays at or under 0.25 USD.
  - Evidence:
- [ ] Task 3: Render `adventure-8.1` (Adventure 8.1, crystal cave, 3:2, 1920x1280).
  - Done-when: `results/cover-wide-adventure-8.1-r2-1920x1280.png` holds the picture, the placement
    check passes, the look judge of another family confirms the hero face is clear of the banner
    zone and the picture matches the approved one, and the spend stays at or under 0.25 USD.
  - Evidence:
- [ ] Task 4: Render `adventure-8.3` (Adventure 8.3, library ruins, 3:2, 1920x1280).
  - Done-when: `results/cover-wide-adventure-8.3-r2-1920x1280.png` holds the picture, the placement
    check passes, the look judge of another family confirms the hero face is clear of the banner
    zone and the picture matches the approved one, and the spend stays at or under 0.25 USD.
  - Evidence:
- [ ] Task 5: Render `adventure-9.3` (Adventure 9.3, night camp, 3:2, 1920x1280).
  - Done-when: `results/cover-wide-adventure-9.3-r2-1920x1280.png` holds the picture, the placement
    check passes, the look judge of another family confirms the hero face is clear of the banner
    zone and the picture matches the approved one, and the spend stays at or under 0.25 USD.
  - Evidence:
- [ ] Task 6: Write the delivery: the results folder, `check-table.md`, and `spend-log.tsv`.
  - Done-when: `results/` holds the 5 accepted files under the output names of `requests.json`,
    `check-table.md` holds one row per picture with the placement check output, the judge score,
    and the judge note, and `spend-log.tsv` holds every call. The old folders stay unchanged.
  - Evidence:
- [ ] Task 7: Report to the PM.
  - Done-when: the report names the results path, the passed count, every picture that failed after
    3 attempts, the total spend against the 0.25 USD stop, the commit shas, and the facts that
    changed.
  - Evidence:
