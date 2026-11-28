# Implementation plan: Storytime Level 2 unit 2, line art for the 14 card pictures (r2) and 3 v4 audit pictures (r3)

Track: `asset_storytime_l2u2_lineart_r2_20261129`. Lane: light. One phase.
The r2 request comes from Workbooks through the PM on 2026-11-29 00:40. The r2 request folder
is `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-r2-2026-11-28/`. The r3 request comes
from Workbooks through the PM add-on of 2026-11-29 01:10 and runs on the same card. The r3
request folder is `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-r3-2026-11-29/`. No spec
review, no review role, and no gate. The pictures go to Daniel through Workbooks.

Money. Daniel said "Go" for the unit 2 paid media on 2026-11-08. The PM relayed the r2 "Go" on
2026-11-29 00:40 and pre-approved r3 on 2026-11-29 01:10 inside the same stop. The hard stop of
the request family is 0.75 USD in total, of which the first request spent 0.27 USD. r2 plus r3
together may spend at most 0.48 USD, and every call counts, a failed call too. The tool
`scripts/storytime-l2u2-lineart-r2r3-muse.mjs` holds the stops (0.48 USD combined, 0.15 USD for
r3 alone) and refuses the call that would pass one. At most 3 attempts per picture. The logs are
`spend-log.tsv` in each request folder. r2 logs line calls; r3 logs color and line calls.

Route and look. The same route as the first audit fix request: Muse (`meta/muse-image`)
through the OpenRouter Image API, the references as JPEG data, the soft round bright 3D look
for color, no text, people by hair and clothes only. r2 line art runs FROM the accepted color
file of `references/` with the `linePrompt` of `requests.json` (the rows are `lineOnly`).
r3 color runs first from the element references of `requests.json`, then the line art from the
passing color. Line art: thick black lines, closed shapes, pure white, 1-bit (grayscale, hard
threshold at 128), same shapes in the same places as the color, no loose lines, no text.

Checks. The README checks by script where they are measurable (1-bit, pure black and white,
closed shapes / no loose lines, shape overlap with the color file: intersection over union of
at least 0.85), plus a vision look judge of another family than the render model
(`nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b` when it works; it refused some Storytime
inputs before, then another family is used and named).

## Phase 1: the r2 line art and the r3 pictures

- [~] Task 1: Line art `u2fix-card-hand-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-hand-v1.png`.
  - Row checks: same open hand as the color file (palm, four fingers, thumb, wrist curve), no arm, no body; each part a separate closed shape.
  - Done-when: `results/u2fix-card-hand-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 2: Line art `u2fix-card-leg-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-leg-v1.png`.
  - Row checks: same leg as the color file (short, leg with knee, sneaker with sole), each a separate closed shape; no body, no face.
  - Done-when: `results/u2fix-card-leg-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 3: Line art `u2fix-card-elbow-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-elbow-v1.png`.
  - Row checks: same bent arm as the color file (sleeve, elbow large at the bend, small hand), each a separate closed shape; no body, no face.
  - Done-when: `results/u2fix-card-elbow-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 4: Line art `u2fix-card-man-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-man-v1.png`.
  - Row checks: same man as the color file (hair, head, T-shirt, shorts, arms, legs, sandals), eyes as two small closed shapes; nothing else.
  - Done-when: `results/u2fix-card-man-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 5: Line art `u2fix-card-pan-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-pan-v1.png`.
  - Row checks: same pan as the color file (pan body, one handle), each a separate closed shape; no eyes, no face.
  - Done-when: `results/u2fix-card-pan-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 6: Line art `u2fix-card-hen-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-hen-v1.png`.
  - Row checks: same hen as the color file (body, wing, comb, wattle, beak, two legs), eye as one small closed shape; nothing else.
  - Done-when: `results/u2fix-card-hen-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 7: Line art `u2fix-card-top-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-top-v1.png`.
  - Row checks: same spinning top as the color file (body, stripe, point), each a separate closed shape; no eyes, no face.
  - Done-when: `results/u2fix-card-top-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 8: Line art `u2fix-card-tag-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-tag-v1.png`.
  - Row checks: same tag as the color file (round disc, hole and ring, short collar), disc blank with no letters or marks; no eyes, no face.
  - Done-when: `results/u2fix-card-tag-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 9: Line art `u2fix-card-peg-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-peg-v1.png`.
  - Row checks: same peg as the color file (wooden peg, small plate), each a separate closed shape; no eyes, no face.
  - Done-when: `results/u2fix-card-peg-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 10: Line art `u2fix-card-plane-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-plane-v1.png`.
  - Row checks: same plane as the color file (body, wings, tail, nose, round windows), no letters or numbers; no eyes, no face.
  - Done-when: `results/u2fix-card-plane-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 11: Line art `u2fix-card-box-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-box-v1.png`.
  - Row checks: same box as the color file (box body, open top flaps), each a separate closed shape; no eyes, no face.
  - Done-when: `results/u2fix-card-box-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 12: Line art `u2fix-card-bike-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-bike-v1.png`.
  - Row checks: same bike as the color file (frame, two wheels as thick closed rings with a hub, handlebars, seat), no thin spokes; no eyes, no face.
  - Done-when: `results/u2fix-card-bike-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 13: Line art `u2fix-card-truck-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-truck-v1.png`.
  - Row checks: same truck as the color file (cab, load bed, four wheels); no eyes, no face.
  - Done-when: `results/u2fix-card-truck-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 14: Line art `u2fix-card-chair-line` (r2, card, 1:1, 1500 x 1500 px): line art only, from `references/u2fix-card-chair-v1.png`.
  - Row checks: same chair as the color file (seat, back with top rail, all four legs), all four legs and the top rail in the picture; no eyes, no face.
  - Done-when: `results/u2fix-card-chair-line-v1.png` sits in the r2 request folder at 1500 x 1500 px, 1-bit, and passes the row checks and the README rules.
  - Evidence:

- [ ] Task 15: Render `l2-w10-story-page-put-on-your-skirt-fix3` (r3, story-page, class A, 4:3, 4000 x 3000 px): color, then the line art from the passing color.
  - Row checks: ONE red skirt as a separate flared piece below a waistband, T-shirt above, bare legs below; no overalls, no straps, no bib; must not read as a dress at thumb size. Exactly 1 Mia in cast look. Dress-up corner room.
  - Done-when: `results/l2-w10-story-page-put-on-your-skirt-v2.png` and `results/l2-w10-story-page-put-on-your-skirt-line-v2.png` sit in the r3 request folder at 4000 x 3000 px, and pass the row checks and the README rules.
  - Evidence:

- [ ] Task 16: Render `l2-w11-story-page-where-is-sam-under-the-table-fix3` (r3, story-page, class A, 4:3, 4000 x 3000 px): color, then the line art from the passing color.
  - Row checks: exactly 1 child (Sam, cast look) under exactly 1 low table, whole and clear; no other person or animal. Nan's living room.
  - Done-when: `results/l2-w11-story-page-where-is-sam-under-the-table-v2.png` and `results/l2-w11-story-page-where-is-sam-under-the-table-line-v2.png` sit in the r3 request folder at 4000 x 3000 px, and pass the row checks and the README rules.
  - Evidence:

- [ ] Task 17: Render `u2fix-card-face` (r3, card, class C, 1:1, 1500 x 1500 px): color, then the line art from the passing color.
  - Row checks: ONE face (head and short neck of Sam, front view), large, alone, on plain white; 2 eyes, 1 nose, 1 open-mouth smile, 2 ears; no body, no hands, no other object; not a real child.
  - Done-when: `results/u2fix-card-face-v1.png` and `results/u2fix-card-face-line-v1.png` sit in the r3 request folder at 1500 x 1500 px, and pass the row checks and the README rules.
  - Evidence:

- [ ] Task 18: Write the r2 delivery: the results folder, `manifest.json`, `check-table.md`, and `spend-log.tsv`.
  - Done-when: `results/` holds the 14 accepted line files under the output names of `requests.json`, `manifest.json` holds one entry per file with its sha256 and size, and `check-table.md` holds one row per picture with every check, the overlap score, the judge score, and the judge note. The old files stay unchanged.
  - Evidence:

- [ ] Task 19: Write the r3 delivery: the results folder, `manifest.json`, `check-table.md`, and `spend-log.tsv`. If the r3 folder has no `requests.json` when r2 is delivered, wait for it by checking every 10 minutes for up to 2 hours before archiving the card.
  - Done-when: `results/` holds the 6 accepted files under the output names of `requests.json`, `manifest.json` holds one entry per file with its sha256 and size, and `check-table.md` holds one row per file with every check, the overlap score, the judge score, and the judge note. The old files stay unchanged.
  - Evidence:

- [ ] Task 20: Report to the PM.
  - Done-when: the report names both results paths, the accepted counts, every row that failed after 3 attempts, the spend per request and the running unit 2 total against the 0.75 USD stop, the commit shas, and the facts that changed.
  - Evidence:
