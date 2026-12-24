# Implementation plan: HUD pulse follow-ups

Status: planned (opened 2026-12-24). The plan records execution state. The lane is not set. One phase.

Track: `hud_pulse_followups_20261224`.

Source: a 10 % pulse changes the size of a control, so its hit area moves. A tap near an edge can miss. `hud_touch_followups_20261223` fixes the Open button (test `d018c4c9`, fix `af85a505`, branch `hud-touch`).

## Phase 1: Still tap areas

For each task, first add a test that taps the edges of the control through the pulse. Then fix the control.

- [ ] Task: Keep the tap area still on the Dragon Flight gate tags (`gate-pulse` in `dragon-flight.css`).
- [ ] Task: Keep the tap area still on the Dragon Rider gate tags (`gate-pulse` in `dragon-rider.css`).
- [ ] Task: Keep the tap area still on the Spellweaver's Run orb tags (`orb-pulse` in `spellweavers-run.css`).
- [ ] Task: Keep the tap area still on the Potion Rush Serve label (`serve-pulse` in `potion-rush.css`).
