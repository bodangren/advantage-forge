# Sprouts classroom: the Thai primary classroom and the quick wins

Status: done. Phase 1 merged at `9840bbb9`. Phases 2 to 4 merged at `7087a6b1`. The card moves to the archive.

Merged commits for Phases 2 and 3: `9eed3000` shell kit, `b09867f7` evidence, `205baa02` fit table, `a6c21f91` aisle clear, `8a5fbac4` evidence, `4beb1e7d` phone view, `28414e6c` evidence, `8d72d952` task start, `1078ad47` lite bookcase, `fe98709c` evidence, `4efe682e` song report, `ccc8cee2` evidence, `46209a77` test and type fix, `cd66b50d` gate results.

Gates: light; every role model from ra-quota pick; renders and builds inside heavy-run.sh
Rules: no Thai text in scenes without Daniel's check; no student faces; no royal images

The [specification](./spec.md) owns the goal, the scope, and the acceptance list. This plan owns the
execution status.

## Phase 1: Quick wins

- [x] Task: Make the classroom window panes a light sky blue, and add one warm sun patch on the floor
  from the left. No night pane remains. (Fable, Chibi Sprouts item 2.)
  *Commit: `17d01962`.*
  *Before: `out/sprouts-classroom-review/phase1/task1/classroom-before.png`.*
  *After: `out/sprouts-classroom-review/phase1/task1/classroom-after-2.png`.*
  *Check: 106 pieces; focused tests 37 passed; no night pane remains.*
- [x] Task: Replace the fantasy quest board with a flat cork board of child drawings. The drawings
  show a sun, a house, a flower, and a fish. No face and no text. (Fable, Chibi Sprouts item 4.)
  *Commit: `73aca1e4`; type fix `796b6b4a`.*
  *Before: `/home/daniebo/Desktop/advantage-forge/out/chibi-sprouts/r1/week2/song/v2/still-016.00.png`.*
  *After: `out/sprouts-classroom-review/phase1/task2/still-016.00.png`.*
  *Check: 21 timeline tests passed; the board has four object drawings and no face or text.*
- [x] Task: Set the key light to warm white from the left, and set the fill light to neutral. The
  amber cast goes. Lily's white collar stays white. (Astra, Chibi Sprouts item 2.)
  *Commit: `9e55fb8e`.*
  *Before: `/home/daniebo/Desktop/advantage-forge/out/chibi-sprouts/r1/week1/song/still-022.86.png`.*
  *After: `out/sprouts-classroom-review/phase1/task3/still-022.86.png`.*
  *Room: `out/sprouts-classroom-review/phase1/task3/classroom-after.png`.*
  *Check: the amber cast is gone; Lily's collar reads white; the key light comes from the left.*
- [x] Task: Place the built 3D `sun`, `cloud`, `kite`, `duck`, and `ball` props in place of the flat
  grey picture cards. (Fable, Chibi Sprouts items 8 and 9.)
  *Commit: `6679bb7e`.*
  *Renders: `out/sprouts-classroom-review/phase1/task4/still-005.50.png`, `still-011.00.png`,
  `still-012.00.png`, `still-025.50.png`, and `still-049.00.png`.*
  *Check: 22 timeline tests passed; all five named props render in 3D; classroom cards stay flat.*
- [x] Task: Move the blockers out of the wide shot. No object stands in the lower third in front of the
  cast. The cast fills at least 45 % of the frame height. (Fable, Chibi Sprouts item 10.)
  *Commit: `5d29d5f7`.*
  *Before: `/home/daniebo/Desktop/advantage-forge/out/chibi-sprouts/r1/week6/song/v2/still-059.00.png`.*
  *After: `out/sprouts-classroom-review/phase1/final/still-059.00.png`.*
  *Check: 26 focused tests passed; the boulder and bush leave the camera corridor; the cast exceeds 45 %.*

Phase 1 final renders: `out/sprouts-classroom-review/phase1/final/classroom-final.png`,
`still-022.86.png`, `still-016.00.png`, `still-025.50.png`, `still-049.00.png`, and `still-059.00.png`.

Phase 1 gates:
- Focused tests: 26 passed.
- `pnpm test`: 3,701 passed, 30 skipped, 10 failed. Eight failures are the Workbooks picture-list drift,
  one is a missing handoff README, and one is the TD-54 timeout.
- `pnpm typecheck`: baseline debt only. No changed file has a type error.

## Phase 2: The Thai primary classroom

- [x] Task: Build the classroom shell from rank 3 of `docs/storytime-settings.md` and the candidate
  mockup `out/a25-mockups/3-thai-classroom-c1.png`. The kit holds a louvre window wall, ceiling fans,
  a whiteboard, a low desk with a chair, a cork board, a flag on a pole, and a low open shelf.
  `scripts/design-classroom.mjs` uses the kit. (Fable, Chibi Sprouts item 1.)
  *Commit: `9eed3000`.*
  *Before: `/home/daniebo/Desktop/forge-worktrees/sprouts-classroom/out/sprouts-classroom-review/phase1/final/classroom-final.png`.*
  *After: `out/sprouts-classroom-review/phase2/task1/classroom-shell.png`; three-quarter view `classroom-3q.png`.*
  *Check: 66 placements load; louvres, two fans, whiteboard, cork board, Thai tricolor flag, desks and low shelf read at 1920x1080.*
  *Flag note: the flag uses the national five-band order only. Daniel must check stripe order and proportion before a customer-facing render.*
- [x] Task: Size every desk and chair to the November cast. A chair fits a child's knee. A desk fits a
  seated elbow. The shelves stay below a child's reach. (Astra, Chibi Sprouts item 4.)
  *Commit: `205baa02`; kit dimensions landed in `9eed3000`.*
  *Renders: `out/sprouts-classroom-review/phase2/task2/still-005.00.png`, `still-011.40.png`, `still-020.00.png`.*
  *Check: `docs/storytime-classroom-mockups/furniture-fit.tsv`. Tom 1.090 m and Lily 1.067 m; knee 0.213 m; chair seat 0.260 m; seated elbow 0.490 m; desk top 0.500 m; shelf top 1.050 m below 1.200 m reach.*
- [x] Task: Keep the middle aisle open in every song shot. The song videos need the floor. (Astra,
  Chibi Sprouts item 1.)
  *Commit: `a6c21f91`.*
  *Before: `out/sprouts-classroom-review/phase2/task3/before/still-016.00.png` (a notice-board prop stands in the aisle).*
  *After: `out/sprouts-classroom-review/phase2/task3/after/still-016.00.png`, `still-040.00.png`, `still-064.00.png`, `still-010.00.png`, `still-030.00.png`, `still-050.00.png`.*
  *Check: 7 focused tests passed; the map has no desk or chair inside x -1..1 at z -0.5..2; standing props in the stage aisle are removed while held lesson props stay.*
- [x] Task: Add a phone-sized book-page view. The view holds one desk and the lesson object in the
  central field. Space stays below for text and above for the LINE controls. (Astra, Chibi Sprouts
  item 3.)
  *Commit: `4beb1e7d`.*
  *Phone render: `out/sprouts-classroom-review/phase2/task4/book-page-phone.png`; 1080x1920 master `still-002.00.png`.*
  *Check: `docs/storytime-classroom-mockups/book-page-view.md`. One desk, one chair and the built `ball` prop fill the central field. The wall stays above for LINE controls and the floor stays below for text. No cast, face, text or royal image.*

## Phase 3: The bookcase

- [x] Task: Reduce the `bookcase` asset for real-time use. It holds 139,036 triangles now. Beveled box
  shelves and books grouped by row cut the count. The spine colours bake into one strip. The
  close-shot mesh stays. (Fable, quick win 10; Astra, 3D asset notes.)
  *Commit: `1078ad47`.*
  *Before: `out/sprouts-classroom-review/phase3/before/classroom-full-bookcase.png`; asset `out/bookcase/render.png` at 139,036 triangles.*
  *After: `out/sprouts-classroom-review/phase3/after/classroom-lite.png`, `still-005.00.png`; asset `out/bookcase-lite/render.png` at 2,020 triangles.*
  *Check: 98.5 % fewer triangles (139,036 to 2,020). One 512 px strip carries the spine colours; six protruding books per row keep the silhouette. The close-shot `bookcase` source is unchanged.*

## Phase 4: The report

- [x] Task: Report to the PM which song videos use the set, and which one changes. The re-render
  belongs to the Verbal card or the Workbooks card. (`docs/storytime-settings.md`, classroom count.)
  *Commit: `4efe682e`.*
  *Report: `measure/tracks/sprouts_classroom_thai_20261129/song-video-report.md`.*
  *Check: 12 videos in six weeks (w01 to w05 and w07) times two cuts. Week 1 "Hello, I Am Pip" changes in both cuts and is the public video. Eight videos carry Forge classroom footage; four use placeholder art. The re-render goes to Verbal or Workbooks.*

Phase 2 and 3 gates:
- Focused tests: 23 passed across `tests/song-room-filter.test.ts` and `tests/games/filled-shelves.test.ts` after commit `46209a77`.
- `pnpm test`: 3,675 passed, 30 skipped, 39 failed. All 39 failures are baseline drift outside this card: the Workbooks picture-list SHA and row count, the missing cover handoff README, missing Muse reference files, and TD-54. No test of the classroom, the song room filter, the bookcase, or the book page failed.
- `pnpm typecheck`: 53 baseline errors in 15 files that were already in debt. No changed file has a type error.
- All renders and builds ran inside `heavy-run.sh` with a 900 s cap. No dev server or browser stays open.
