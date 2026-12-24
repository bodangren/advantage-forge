# Riven Lands game set: characters

Status: planned (`[ ]`). The PM order puts the two faces and the cleric before the world assets, and the other characters after them. Split from [riven_game_set_20261009](../../archive/riven_game_set_20261009/plan.md) on 2026-12-24. This plan owns the execution status of its slice.

The PM order of 2026-12-23 in the [game set plan](../../archive/riven_game_set_20261009/plan.md) binds this card.

At close, update this plan, `packs/riven-lands/reviews.json`, the scope map (pack `riven-lands`), and the Riven Lands roadmap. Then run `./measure/generate.sh` and `./measure/doctor.sh`.

## Phase 2: Characters (21 rows)

- [x] Task: Art round on the base figure and the goblin warrior against the reference pictures, before any character or avatar piece (PM, 2026-12-22). (`a9a3f604`)
  - Carried from the closeout of `riven_base_character_20261009`: rows (a), (b), and (g) of its [follow-up list](../../archive/riven_base_character_20261009/plan.md). Base 6.5 and goblin warrior 5.0 are below the bar of 7.5. The independent judge is not from the claude family and not from a builder family.
  - Result: the art round did not pass. It had three independent reviews, and both figures are below the bar of 7.5. The `spec.md` stop rule ends the reviews.
  - Avatar base scores for rounds 1, 2, and 3: 6.0, 7.0, 7.2.
  - Goblin warrior scores for rounds 1, 2, and 3: 6.5, 7.0, 7.3.
  - Round 3 commits on branch `riven-game-set`: `9304d1ae` and `8e3d1dbb`.
  - Evidence: `measure/runs/riven_game_set_20261009/review-art-round-{1,2,3}.json`.
  - PM decision (2026-12-23): round 4 is allowed. Round 4 is the last round for the body. No round 5 occurs without the PM.
  - PM decision (2026-12-23), order of work:
    1. Body proportions: a shorter neck, a wider and larger head, relaxed shoulders and arms.
    2. Freeze the neck, the head size, and the shoulders. Then fit the leather shoulder caps and the helmet.
    3. Face.
    4. Goblin brows, lower face, and ear openings.
  - PM decision (2026-12-23), gate: one independent review occurs at the end.
    - Equipment production starts when the body, the stance, and the fit of the caps and the helmet pass. This also applies if a face is under 7.5.
    - If the body does not pass, stop. Send the PM the picture with the best proposal.
  - PM decision (2026-12-23), student view: add one picture of the avatar at 128 px and one at its size in the game.
  - Result of the round 4 review (`measure/runs/riven_game_set_20261009/review-art-round-4.json`, bar 7.5):
    - Pass: body 7.8 and stance 7.7.
    - Fail: caps and helmet fit 7.1. Only the leather caps fail.
    - Fail: avatar face 7.0 and goblin warrior 7.4.
    - Round 4 commits: `3878ae40`, `fb50db2c`, `10e71903`, `09bd16b4`, `f05aecf6` (branch `riven-art-r4`).
  - PM decision (2026-12-23), after review 4:
    - The body, the stance, and the fit points are frozen.
    - "No round 5" meant the body.
    - The leather armor correction is right.
    - It passes when the caps sit on the shoulder as one part with the chest piece.
    - It also needs a lower edge that covers the trousers and a short sleeve that shows below the cap.
    - The face and the goblin warrior go on the follow-up list.
  - Hold: the body armor and cape tasks wait until the caps pass the fit check. Pieces that do not touch the shoulders start now. The hold covers no world asset.
  - Follow-up (open findings after review 4):
    - F2, avatar face (7.0): the eyes look glossy and the mouth looks pinched.
    - F5, goblin face (7.4): the heavy brows and the soft mouth do not make the scowl of the reference.
    - F6, goblin gear: narrow, regular skirt strips differ from the broad torn panels of the reference.
    - F9, avatar arms: the bare arms look thin and the elbow contours have sharp bulges. A body edit needs PM approval.
    - F3, avatar hair (from review 3): the ridged cap, round bun, and long braid differ from Design C.
    - F4, goblin profile (from review 3): the chest leans more than in the reference.
    - Knight: review 4 had no round 4 knight render. It does not prove knight parity for round 4.
    - Armor pieces are rigid. The sleeves do not follow the arms.
      In the run clip, the belly and the thighs pass through the leather armor.
      Bendable pieces are necessary before a game shows a Riven avatar that walks or runs. No game shows one today.
  - Evidence: the fit gate passes. The leather armor scored 7.6 against a bar of 7.5 (`measure/runs/riven_game_set_20261009/review-recheck-hem-shield.json`).
  - Evidence: the caps and the sleeves passed (`measure/runs/riven_game_set_20261009/review-leather-17f667e5.json`).
  - Evidence: the body (7.8) and the stance (7.7) passed in review 4.
  - Evidence: commits `17f667e5` and `a9a3f604` (branch `riven-art-r4`).
  - The avatar face (7.0) and the goblin warrior (7.4) stay on the follow-up list.
- [ ] Task: Make the mmx mockups and port the monster kinds.
  - Make the mmx mockups for the character rows.
  - Port the kind factories of the five game monsters to `packs/riven-lands/assets/parts/`; prove each with one monster.
- [ ] Task: Build the heroes, enemies, NPCs, and monsters (the knight and the goblin warrior come from the base track), with their clips and presets.
  - PM decision (2026-12-23): the 21 characters start on the same gate as equipment. The gate is a pass for the body, the stance, and the fit.
  - PM decision (2026-12-23): one human and one creature start first. They are the villager and the goblin warrior face.
  - PM decision (2026-12-23): send the PM the picture next to the reference.
  - PM decision (2026-12-23): the other characters start only when the faces of these two reach the bar.
  - Result (2026-12-23): the villager face is 7.0, below the bar of 7.5. The goblin warrior face is 7.5, a borderline value. These are builder ratings only.
  - Evidence: commits `03da1dfd` and `d6791d37` on branch `riven-characters`.
  - Result (2026-12-23): the independent face review passes. The villager scored 7.6 and the goblin warrior 8.1, against a bar of 7.5.
  - Evidence: `measure/runs/riven_game_set_20261009/review-faces-r3.json`.
  - Evidence: commits `e72bf5cb` and `cf76283b` on branch `riven-characters` (not merged).
  - Evidence: picture `measure/runs/riven_game_set_20261009/characters-first-two-r3.png` (local).
  - Suggested nonblocking fixes, villager: brows, lip colour, braids.
  - Suggested nonblocking fixes, goblin warrior: nose hook, brow furrows, inner ear.
  - The other characters wait by PM order: equipment and characters come after the world assets.
- [ ] Task: Independent review of the characters (bar 7.5); rework rows below the bar; stop after three reviews.
- [ ] Task: Run `./forge all <name> --pack riven-lands` and `./forge check <name> --pack riven-lands` for each accepted row; record the evidence.

## Branch and follow-ups

- Branch `riven-characters` `cf76283b` is local and not merged. It holds the villager and the new faces.
- Its character commits are `e13108e1`, `11a76f20`, `d6791d37`, `03da1dfd`, `e72bf5cb`, and `cf76283b`.
- Do not merge `riven-characters` into `master` with its history. That history holds older pictures that the game set squash leaves out.
- Bring those six commits over as one squash. Then check each picture that the squash adds against the art rule.
- The face and goblin warrior follow-ups (F2 and F5) and the other art round findings are under the first task above.
- The faces passed later on that branch: villager 7.6 and goblin warrior 8.1. `master` gets them only with that squash.
