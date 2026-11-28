# Implementation plan: Storytime Level 2 unit 2, the audit fix pictures

Track: `asset_storytime_l2u2_audit_fix_20261128`. Lane: light. One phase.
The request comes from Workbooks through the PM on 2026-11-28 14:40. The request folder
is `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/`. No spec review, no
review role, and no gate. The pictures go to Daniel through Workbooks.

Money. Daniel said "Go" for the unit 2 paid media on 2026-11-08. The PM relayed the "Go"
on 2026-11-28 14:40. The hard stop of this request is 0.75 USD in total. Every call counts,
and a failed call counts too. The tool `scripts/storytime-l2u2-audit-fix-muse.mjs` holds the
stop and refuses the call that would pass it. The log is `spend-log.tsv` in the request
folder.

Route and look. The same route as the unit 2 Storytime pictures: Muse (`meta/muse-image`)
through the OpenRouter Image API, the references as JPEG data, the soft round bright 3D look,
no text, and people by hair and clothes only. Color first, then the line art from the passing
color. At most 3 attempts per row and per kind.

Row count. `requests.json` holds 21 rows: 19 render rows and 2 reuse rows. The 19th render
row, `u2fix-card-egg`, was added after the README count of 18 and its own check says it
waits for Daniel. The tasks below hold the 18 render rows of the PM count. The egg row is a
separate task at the end of the phase, and it renders only inside the same 0.75 USD stop.

## Phase 1: the audit fix pictures

- [x] Task 1: Render `l2-w12-story-page-dad-said-get-off-fix1` (M-2, story-page, class A, 4:3, 4000 x 3000 px): color, then the line art from the passing color.
  - Row checks: The hen sits IN the hat (the hat is under the hen, the hen is inside the brim), on the straw mat. Dad is NOT wearing the hat and he points at the hen with one hand (no waving, no two raised hands). Exactly 1 hen, 1 hat, 1 Dad, 1 mat. The picture matches page 10 "The hen sat in it": same farmyard, same mat, same hat. Line art shows the same pose and the same positions as the color print.
  - Done-when: the file `results/l2-w12-story-page-dad-said-get-off-v2.png` (and its line file `results/l2-w12-story-page-dad-said-get-off-line-v2.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: l2-w12-story-page-dad-said-get-off-fix1. 2 call(s) in `spend-log.tsv`, 0.02 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 2: Render `l2-w11-story-page-pip-sat-on-top-fix1` (M-3, story-page, class A, 4:3, 4000 x 3000 px): color, then the line art from the passing color.
  - Row checks: Pip is ON TOP of the den roof, not on the floor mat and not on a flat blanket. The den stands: a blanket over the sofa back and two chairs, an open end to the front. Page 9 "Pip, get off!" shows the same den with Pip still on top. Exactly 1 Pip with red collar and gold tag. No person. Line art shows the same den, the same chairs, and Pip on the roof.
  - Done-when: the file `results/l2-w11-story-page-pip-sat-on-top-v2.png` (and its line file `results/l2-w11-story-page-pip-sat-on-top-line-v2.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: l2-w11-story-page-pip-sat-on-top-fix1. 2 call(s) in `spend-log.tsv`, 0.02 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 3: Render `l2-w14-check-row-foot-fix1` (M-4 + M-5, card, class C, 1:1, 1500 x 1500 px): color, then the line art from the passing color.
  - Row checks: It is a foot and only a foot: no child, no leg above the ankle, no shoe, no sock. Exactly 5 toes, all visible, round. Readable at thumb size: a teacher says "foot" at once. Line art keeps the 5 toes as separate shapes.
  - Done-when: the file `results/l2-w14-check-row-foot-v2.png` (and its line file `results/l2-w14-check-row-foot-line-v2.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: l2-w14-check-row-foot-fix1. 4 call(s) in `spend-log.tsv`, 0.04 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 4: Render `l2-w13-check-row-dot-fix1` (M-4 + M-5, card, class C, 1:1, 1500 x 1500 px): color, then the line art from the passing color.
  - Row checks: ONE solid black filled circle on paper, no ring, no target, no red. The paper is a plain sheet: no lines, no writing. Line art: the dot stays a filled black disc.
  - Done-when: the file `results/l2-w13-check-row-dot-v2.png` (and its line file `results/l2-w13-check-row-dot-line-v2.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: l2-w13-check-row-dot-fix1. 2 call(s) in `spend-log.tsv`, 0.02 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 5: Render `l2-w13-check-row-mop-fix1` (M-4, check-row, class C, 1:1, 1500 x 1500 px): line art only, from the existing color mop card.
  - Row checks: Line art matches the color mop card: long handle, one mop head with thick hanging strands. No cluster of balls, no loose lines, no eyes. Same use for p78 row 3 (answer) and p76 Read it line 1.
  - Done-when: the file `results/l2-w13-check-row-mop-v2.png` (and its line file `results/l2-w13-check-row-mop-line-v2.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: l2-w13-check-row-mop-fix1. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 6: Render `u2fix-card-hand` (M-5, card, class C, 1:1, 1500 x 1500 px): color only.
  - Row checks: One open hand only: palm toward the viewer, four fingers and one thumb, no arm above the wrist, no body. Fills the picture; readable as "hand".
  - Done-when: the file `results/u2fix-card-hand-v1.png` (and its line file `results/u2fix-card-hand-line-v1.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: u2fix-card-hand. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 7: Render `u2fix-card-leg` (M-5, card, class C, 1:1, 1500 x 1500 px): color only.
  - Row checks: One leg only: knee, shin and foot, bent a little; no body, no second leg, no face. The leg wears one plain red short leg and a white sneaker; the leg itself is large and alone.
  - Done-when: the file `results/u2fix-card-leg-v1.png` (and its line file `results/u2fix-card-leg-line-v1.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: u2fix-card-leg. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 8: Render `u2fix-card-elbow` (M-5, card, class C, 1:1, 1500 x 1500 px): color only.
  - Row checks: One bent arm only: the elbow is the point of the picture, at the bend, large; hand relaxed and small; no body, no face, no second arm. A short orange sleeve is allowed at the top edge; no other clothes.
  - Done-when: the file `results/u2fix-card-elbow-v1.png` (and its line file `results/u2fix-card-elbow-line-v1.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: u2fix-card-elbow. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 9: Render `u2fix-card-man` (M-5, card, class C, 1:1, 1500 x 1500 px): color only.
  - Row checks: One man standing, whole body, friendly face, large and alone: no sofa, no room, no doll, no child. Short black hair, blue T-shirt, gray shorts, black sandals.
  - Done-when: the file `results/u2fix-card-man-v1.png` (and its line file `results/u2fix-card-man-line-v1.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: u2fix-card-man. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 10: Render `u2fix-card-pan` (M-5, card, class C, 1:1, 1500 x 1500 px): color only.
  - Row checks: One baking pan alone, large in the middle, three-quarter view: no hand, no kitchen, no child. Shows a pan that reads as "pan" (a flat pan with one handle).
  - Done-when: the file `results/u2fix-card-pan-v1.png` (and its line file `results/u2fix-card-pan-line-v1.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: u2fix-card-pan. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 11: Render `u2fix-card-hen` (M-5, card, class C, 1:1, 1500 x 1500 px): color only.
  - Row checks: One small brown hen alone, red comb, red wattle, yellow beak, orange legs: copied from the hen sheet; no hat, no grass scene, no person.
  - Done-when: the file `results/u2fix-card-hen-v1.png` (and its line file `results/u2fix-card-hen-line-v1.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: u2fix-card-hen. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 12: Render `u2fix-card-top` (M-5, card, class C, 1:1, 1500 x 1500 px): color only.
  - Row checks: One small red spinning top with a yellow stripe, upright, large and alone; no toy box, no boy, no room.
  - Done-when: the file `results/u2fix-card-top-v1.png` (and its line file `results/u2fix-card-top-line-v1.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: u2fix-card-top. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 13: Render `u2fix-card-tag` (M-5, card, class C, 1:1, 1500 x 1500 px): color only.
  - Row checks: One small round gold tag on a short piece of red collar, large and alone; no puppy, no room. Round, shiny, plain gold with a small hole and a ring; no text or number on it.
  - Done-when: the file `results/u2fix-card-tag-v1.png` (and its line file `results/u2fix-card-tag-line-v1.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: u2fix-card-tag. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 14: Render `u2fix-card-peg` (M-5, card, class C, 1:1, 1500 x 1500 px): color only.
  - Row checks: One wall coat peg alone: a short round wooden peg that sticks out from a small wooden plate; no wall scene, no bag, no tag, no person.
  - Done-when: the file `results/u2fix-card-peg-v1.png` (and its line file `results/u2fix-card-peg-line-v1.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: u2fix-card-peg. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 15: Render `u2fix-card-plane` (M-5, card, class C, 1:1, 1500 x 1500 px): color only.
  - Row checks: One white toy-style plane alone, large: wings, tail, nose, round windows (no numbers or letters); no sky scene, no street, no person.
  - Done-when: the file `results/u2fix-card-plane-v1.png` (and its line file `results/u2fix-card-plane-line-v1.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: u2fix-card-plane. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 16: Render `u2fix-card-box` (M-5, card, class C, 1:1, 1500 x 1500 px): color only.
  - Row checks: One big empty cardboard box alone, open at the top, large; no child, no sofa, no room.
  - Done-when: the file `results/u2fix-card-box-v1.png` (and its line file `results/u2fix-card-box-line-v1.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: u2fix-card-box. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 17: Render `u2fix-card-bike` (M-5, card, class C, 1:1, 1500 x 1500 px): color only.
  - Row checks: One blue bike alone: 2 wheels, a frame, handlebars, and a seat; side view; no child, no wall, no footpath.
  - Done-when: the file `results/u2fix-card-bike-v1.png` (and its line file `results/u2fix-card-bike-line-v1.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: u2fix-card-bike. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 18: Render `u2fix-card-truck` (M-5, card, class C, 1:1, 1500 x 1500 px): color only.
  - Row checks: One big green truck alone: a cab and a load bed, 4 or 6 wheels; no child, no street.
  - Done-when: the file `results/u2fix-card-truck-v1.png` (and its line file `results/u2fix-card-truck-line-v1.png` when the row has line art) sits in the request folder at the print size, and it passes the row checks and the README rules 1 to 7.
  - Evidence: u2fix-card-truck. 1 call(s) in `spend-log.tsv`, 0.01 USD. The accepted file(s) sit in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` and in `manifest.json`.

- [x] Task 19: Reuse row `u2fix-card-chair` (0 USD), then the render of the row that the check allows.
  - Row checks: The existing chair view is one chair, large and alone. If it is not square or not 1500 x 1500, crop it on white at 0 USD. If it does not read as a chair, render it with the object template at 0.03 USD.
  - Done-when: `results/u2fix-card-chair-v1.png` holds the accepted chair card at 1500 x 1500 px on white, and the manifest names the source path and its sha256.
  - Evidence: u2fix-card-chair. The reuse view of the Forge chair is `results/u2fix-card-chair-v1-forge-view.png`, mixed to white at 1500 x 1500 px, 0 USD, with its source path and sha256 in `manifest.json`. The look judge failed that file: the near front leg runs out of the frame and the render is a hard matte asset view. The row check allows a render of the object in that case, so Forge made one call of 0.01 USD with the object prompt of the other cards. The accepted file is `results/u2fix-card-chair-v1.png`, and the judge passed it with a score of 9.

- [x] Task 20: Reuse row `l2-w10-check-row-ten-numeral` (0 USD).
  - Row checks: The picture shows the numeral 10 with dots, as on p133. This is the one place where a numeral is allowed: the row 3 answer for "ten". Workbooks confirms that the print check accepts a numeral for this row.
  - Done-when: `results/l2-w10-check-row-ten-v2.png` holds the numeral-10 "ten" picture of review 2, and the manifest names the source path and its sha256.
  - Evidence: l2-w10-check-row-ten-numeral. 2 reuse rows in `spend-log.tsv`, 0.00 USD. The files are `results/l2-w10-check-row-ten-v2.png` and `results/l2-w10-check-row-ten-line-v2.png`, and the manifest names the source `~/Desktop/handoff/a48-forge-pictures-a/l2-w06-check-row-ten-v2.png` with its sha256. The copied picture shows 10 apples in 2 rows of 5. The row check text calls it "the numeral 10 with dots"; the unit 2 print holds its own ten picture with 10 red dots at `~/Desktop/handoff/storytime-l2u2-book-pictures/l2-w10-check-row-ten-v1.png`. The check table names both, so Workbooks can pick the file the print check wants.

- [x] Task 21: Write the delivery: the results folder, `manifest.json`, and `check-table.md`.
  - Done-when: `results/` holds the accepted files under the row names, `manifest.json` holds one entry per row with its file, sha256, size, and source or attempt, and `check-table.md` holds one row per picture with every check, the judge score, and the judge note. The old folders stay unchanged.
  - Evidence: the folder `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/` holds 28 files, `manifest.json`, `check-table.md`, and the spend log `spend-log.tsv` in the request folder. The manifest holds one entry per file with its sha256 and its size; all 28 hashes match the files. The check table holds one row per file with the row checks, the 7 rules, the judge score, and the judge note.

- [x] Task 22: Report to the PM.
  - Done-when: the report names the results path, the accepted count, every row that failed after 3 attempts, the total spend against the 0.75 USD stop, the commit shas, and the facts that changed.
  - Evidence: the report names the results path `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/results/`, the accepted count (27 files of 21 rows), the rows that failed after 3 attempts (none), the total spend (0.27 USD of the 0.75 USD stop), the commit shas, and the facts that changed.

- [x] Task 23: Render the extra row `u2fix-card-egg` (n-3) inside the same 0.75 USD stop.
  - Row checks: One plain egg: a smooth oval with one closed outline and no line inside it. It must not read as a ball in black and white. The egg is the only object; no cup, no nest, no shell piece, no yolk. Daniel decides if the new egg replaces the old one (audit n-3).
  - Done-when: the row holds a plain egg with one closed outline and no line inside it, the manifest names it, and the check table states that Daniel decides if it replaces the old egg.
  - Evidence: `u2fix-card-egg`. 2 calls in `spend-log.tsv`, 0.02 USD. The files are `results/l2-w11-check-row-egg-v2.png` and `results/l2-w11-check-row-egg-line-v2.png`, 1500 x 1500 px. The egg is a plain smooth oval and the line art is one closed oval with no line inside it. The row is the 19th render row of `requests.json`, one beyond the count of 18 in the PM order. It rendered inside the same 0.75 USD stop, and the check table states that Daniel decides if it replaces the old egg.
