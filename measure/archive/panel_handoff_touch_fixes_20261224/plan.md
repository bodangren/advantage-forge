# Implementation plan: Sentence panel handoff with the HUD touch fixes

Status: completed 2026-12-24. Light card: one phase. The plan records execution state. Due before 2027-01-05.

Track: `panel_handoff_touch_fixes_20261224`.

Source: the handoff `out/monorepo-sync/handoff-panel-086c96d2.md` was made before the HUD touch fixes of `hud_touch_followups_20261223`.
Verified on 2026-12-24: `git merge-base --is-ancestor 6dd912ab 086c96d2` exits 1, so the fix commit `6dd912ab` is not in the handoff.
`git diff --stat 086c96d2..HEAD -- src/apk3d` at `6329a3f6` lists 3 files (47 insertions, 6 deletions):

- `src/apk3d/hud/hud.css`
- `src/apk3d/view2d/hud2d.ts`
- `src/apk3d/view2d/joystick.ts`

## Phase 1: Updated handoff

- [x] Task: Make an updated handoff of the changed panel files with the `monorepo-sync` skill. Use a file copy and neutral text. List the changed files again at the handoff commit. `8ecf630b` `out/monorepo-sync/handoff-panel-touch-8ecf630b.md`
  - Copy folder: `out/monorepo-sync/panel-touch-8ecf630b/` (4 files in Monorepo paths). The `out/` folder is not in git.
  - `git diff --stat 086c96d2..8ecf630b -- src/apk3d`: `hud/hud.css`, `view2d/hud2d.ts`, `view2d/joystick.ts` (47 insertions, 6 deletions).
  - The touch fix `af85a505` also changed `src/games/haunted-library/view/haunted-library.css` (11 insertions). The `src/apk3d` filter does not list it. The handoff includes it as the fourth file.
  - Safe to copy: the 4 target files of the Monorepo at `origin/master` `63fa677d6`, with the panel patch, equal the Forge `086c96d2` form.
  - Checks: `hud-touch.test.ts` and `sentence-panel.test.ts` 5 of 5 pass. Haunted Library at 390 x 844, first game screen, 3D and 2D: no page error (`out/apk3d-shots/haunted-library/`). The script has no QC player for this game, so the run used `--first`.
  - Check: `tsc --noEmit` of the Monorepo play kit on a scratch copy with the panel patch and the copied files: pass. The Monorepo tests and the app build did not run.
  - No model or pack changed, so the release step of the skill did not apply. The handoff generator of the skill covers all Forge commits since the last sync, so this handoff is written for the 4 files only.
  - The real-phone tap check is not done. The handoff says so.
- [x] Task: Send the handoff to the monorepo project. Include the real-phone tap line for release card `primary_release_20261228`: the sentence panel and the round buttons, in 3D and 2D. `8ecf630b` `msg_2a883300b0019RznTRvI2nahFh`
  - Evidence: the orchestrator sent the handoff path and the date 2027-01-05 to the Monorepo session on 2026-12-24 (message `msg_2a883300b0019RznTRvI2nahFh`).
  - Evidence: the orchestrator sent the real-phone tap line on 2026-12-24 (message `msg_2a86e76e3001VUSpnav0requeU`).
  - Report from the Monorepo session, 2026-12-24. Forge did not verify this report.
    - Both panel handoffs are ported on the local branch `primary-games-panel`. The work is not live.
    - Commits: panel `6e22719917c590358f8bce5b4b8b91cb89dc8faf`, touch areas `89dd31a45bc1f84f2c98e4bee64c0c0e710018e1`, pin `d8e90ae89651056ea53a9ece9cecde962e0d05e9`. Base: `4e5b3907ea3ec413815b418706311f134f0a24e8`. All sums matched, with no conflict.
    - Play kit: types and lint pass, tests 175 of 175 pass.
    - Games: types and lint pass, tests 2208 of 2209 pass. The one failure is `typing-duel-port`, which also fails without the patch.
    - Primary: types pass, game tests 204 of 204 pass.
    - The Monorepo panel tests hold one meaning row for each of the 18 games, in 3D and 2D. Forge writes no second set.
    - Not done: the browser look inside the app, and the real-phone tap. Both are on the Monorepo release card, after the next release of the games.
    - Request: tell the Monorepo session before Forge sends a new version of these files.

## Steps on the Monorepo side (not done)

- The Monorepo project applies the handoff. Forge records the returned commit sha when it arrives.
- The Monorepo project taps the sentence panel and the round buttons on a real phone, in 3D and 2D. This step is on release card `primary_release_20261228`.
