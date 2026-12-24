# Riven Lands game set: avatar pieces

Status: planned (`[ ]`). Some pieces are built and on `master`. No task is in work. Split from [riven_game_set_20261009](../../archive/riven_game_set_20261009/plan.md) on 2026-12-24. This plan owns the execution status of its slice.

The PM order of 2026-12-23 in the [game set plan](../../archive/riven_game_set_20261009/plan.md) binds this card.

At close, update this plan, `packs/riven-lands/reviews.json`, the scope map (pack `riven-lands`), and the Riven Lands roadmap. Then run `./measure/generate.sh` and `./measure/doctor.sh`.

## Phase 4: Avatar pieces (142 pieces)

- [ ] Task: Port the pieces by slot in the order of the avatar catalog (head 25, mainhand 72, offhand 26, chest 5, hair 4, hands 3, back 3, feet 2, waist 1, shoulders 1); each fits the Riven Lands base.
  - PM decision (2026-12-23): pieces that do not touch the shoulders start now (weapons, shields, helmets, belts, boots, items).
  - PM decision (2026-12-23): body armor and capes start when the caps pass the fit check.
  - Result: the first six pieces are built on branch `riven-game-set`:
    - `short-sword` `67cb515d`
    - `round-shield` `cac836fa` and `4e7b3ad9`
    - `leather-cap` `0fc4d959`
    - `belt` `f6b7fced`
    - `boots` `34a7f861`
    - `lantern-handheld` `703895dd`
  - Result: all six pieces passed the image review (`measure/runs/riven_game_set_20261009/review-pieces1.json` and `review-recheck-hem-shield.json`).
  - Body armor and capes may start. They started on 2026-12-23.
  - Result (2026-12-23): the head pieces are built on branch `riven-game-set` (`d37629e7`). The image review is open.
  - Result (2026-12-23): the body armor and cape pieces are built on branch `riven-game-set` (`293b689d` to `f25f7faa`). The image review is open.
  - Follow-up: `shoulder-armor` must pass `forge check`. A tag in the frozen base tunic stops it now.
  - Record before deletion: the last commits of the unmerged duel branches are `duel/d-15356-b` `a520a4cf` and `duel/d-15392-b` `7e68bec7`.
  - Before the first shield or weapon port: close TD-83 ADV3-F1 (row (d) of [the base follow-ups](../riven_base_followup_20261222/plan.md)).
- [ ] Task: Run `./forge check <piece> --pack riven-lands` on every piece; fix show-through, gaps, floor, and clip clearance.
- [ ] Task: Independent review per slot batch (bar 7.0); rework pieces below the bar.
- [ ] Task: Fill `packs/riven-lands/avatar-catalog.tsv` for the ported pieces.

## Follow-ups and state at the split

- The built pieces are on `master` since commit `46d455e8`.
- From the art round: armor pieces are rigid. The sleeves do not follow the arms.
- In the run clip, the belly and the thighs pass through the leather armor. A later commit, `8fc79bf3`, keeps the belly inside the chest armor in walk.
- Bendable pieces are necessary before a game shows a Riven avatar that walks or runs. No game shows one today.
- The 23 extra avatar rows (accessory and tool) are on the [world follow-ups card](../riven_game_world_followups_20261224/plan.md).
