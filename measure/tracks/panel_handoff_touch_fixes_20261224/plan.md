# Implementation plan: Sentence panel handoff with the HUD touch fixes

Status: planned (opened 2026-12-24). Light card: one phase. The plan records execution state. Due before 2027-01-05.

Track: `panel_handoff_touch_fixes_20261224`.

Source: the handoff `out/monorepo-sync/handoff-panel-086c96d2.md` was made before the HUD touch fixes of `hud_touch_followups_20261223`.
Verified on 2026-12-24: `git merge-base --is-ancestor 6dd912ab 086c96d2` exits 1, so the fix commit `6dd912ab` is not in the handoff.
`git diff --stat 086c96d2..HEAD -- src/apk3d` at `6329a3f6` lists 3 files (47 insertions, 6 deletions):

- `src/apk3d/hud/hud.css`
- `src/apk3d/view2d/hud2d.ts`
- `src/apk3d/view2d/joystick.ts`

## Phase 1: Updated handoff

- [ ] Task: Make an updated handoff of the changed panel files with the `monorepo-sync` skill. Use a file copy and neutral text. List the changed files again at the handoff commit.
- [ ] Task: Send the handoff to the monorepo project. Include the real-phone tap line for release card `primary_release_20261228`: the sentence panel and the round buttons, in 3D and 2D.
