# Implementation plan: HUD pulse follow-ups

Status: planned (opened 2026-12-24). The plan records execution state. The lane is not set. One phase.

Track: `hud_pulse_followups_20261224`.

Source: a 10 % pulse changes the size of a control, so its hit area moves. A tap near an edge can miss. `hud_touch_followups_20261223` fixes the Open button (test `d018c4c9`, fix `af85a505`).
F1 of final acceptance run 16927 of `hud_touch_followups_20261223` adds one task: the `.btn:active::before` rule in `src/apk3d/hud/hud.css:328` has no HUD ancestor, so it also reaches host and reader buttons. The two `gate-pulse` tasks share one task, so the card keeps four tasks.

## Phase 1: Still tap areas

For each pulse task, first add a test that taps the edges of the control through the pulse. Then fix the control.

Before Forge sends a new version of the handed panel and HUD files, tell the Monorepo session.

- [ ] Task: Keep the tap area still on the Dragon Flight and Dragon Rider gate tags (`gate-pulse` in `dragon-flight.css` and `dragon-rider.css`).
- [ ] Task: Keep the tap area still on the Spellweaver's Run orb tags (`orb-pulse` in `spellweavers-run.css`).
- [ ] Task: Keep the tap area still on the Potion Rush Serve label (`serve-pulse` in `potion-rush.css`).
- [ ] Task: Scope the `.btn:active::before` rule in `src/apk3d/hud/hud.css` to HUD controls, so host buttons (`src/host/host.css:1037-1061`) and reader buttons do not get the pressed layer (F1 of `hud_touch_followups_20261223` final acceptance run 16927).
