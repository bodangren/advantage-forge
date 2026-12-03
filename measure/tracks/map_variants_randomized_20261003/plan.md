# Map variants and randomized maps

Status: in_progress. The plan records execution state. Linked documents retain design detail.

## Light gates

Red, Green, Review A and Review C, phase acceptance at the end. Review B is not
applicable: the track adds no new input, network, or storage surface (the review page
keeps its localStorage pattern; the seed rides on the file name). Adversarial testing
covers the seed helper and the check-script rules only.

Unit gate (each run names its files):

HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 300 node_modules/.bin/vitest run <files> --exclude "**/*.browser.test.ts" --maxWorkers=1'

Browser gate (each file alone, never grouped; the file runs through its own config):

HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 10 300 node_modules/.bin/vitest run --config vitest.browser.config.ts <one file> --maxWorkers=1'

Check-script gate (50 seeds per type):

HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'timeout -k 30 600 node scripts/check-map-seeds.mjs <type>'

Render gate (map shots; start `node_modules/.bin/vite --port 5199` first):

HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'node scripts/shoot-map.mjs <outdir> <name>=<query> ...'

Type gate: tsc reports no new owned errors.

## Authored layouts and seeded outputs

| Type | Authored layout (file does not change) | Seeded generator | Seeded output |
| --- | --- | --- | --- |
| dungeon | `scripts/design-labyrinth.mjs` → `scenes/maps/labyrinth.ts` | `scripts/design-labyrinth-seeded.mjs` | `scenes/maps-seeded/labyrinth-<seed>.ts` |
| village | `scenes/village.ts` (hand-built) | `scripts/design-village-seeded.mjs` | `scenes/maps-seeded/village-<seed>.ts` |
| forest | `scripts/design-grove.mjs` → `scenes/maps/grove.ts` | `scripts/design-grove-seeded.mjs` | `scenes/maps-seeded/grove-<seed>.ts` |
| cave | `scripts/design-cave.mjs` → `scenes/maps/cave.ts` | `scripts/design-cave-seeded.mjs` | `scenes/maps-seeded/cave-<seed>.ts` |
| tavern | `scenes/tavern-interior.ts` (hand-built) | `scripts/design-tavern-seeded.mjs` | `scenes/maps-seeded/tavern-<seed>.ts` |

A seeded file exports `places()` and carries a header with its seed. The viewer that
applies the variant is `src/scene/main.ts` (`addPlace`, served by `hamlet.html`).

## Phase 1: Variants

- [ ] Task (Red): `Place.variant` contract in `tests/maps/place-variant.test.ts`. It checks
  that `variant` is optional, that a piece without it renders as before, and that an
  unknown variant falls back to the default color without an error. Unit gate with
  `<files>` = `tests/maps/place-variant.test.ts`.
- [ ] Task (Green): add `variant?: string` to `Place` in `scenes/chibi-quest.ts` and apply
  the preset in `addPlace` in `src/scene/main.ts` with fallback to the default look.
  Rerun the Phase 1 unit gate. Type gate.
- [ ] Task (Green): use a rock-wall variant in two maps. Edit `scripts/design-labyrinth.mjs`
  and `scripts/design-cave.mjs`, regenerate `scenes/maps/labyrinth.ts` and
  `scenes/maps/cave.ts`, and add a `rock-wall` preset if the asset names none. Record
  shots with the render gate to
  `measure/runs/map_variants_randomized_20261003/shots-p1/`. Rerun the unit gate.
  Type gate. Default: variant `red` (slot `rock` option `red`).

## Phase 2: Seeded generator core

- [ ] Task (Red): helper contract in `tests/maps/map-seed.test.ts`. It checks that the same
  seed gives the same stream, that a new seed gives a new stream, and that the
  path-connection check passes a linked fixture and fails a cut fixture. Unit gate with
  `<files>` = `tests/maps/map-seed.test.ts`.
- [ ] Task (Green): shared helper `scripts/lib/map-seed.mjs` (seeded source plus
  path-connection check). Rerun the helper unit gate. Type gate (no new owned errors;
  the helper is plain JS, so the gate is vacuous unless types change).
- [ ] Task (Red): rule contract in `tests/maps/check-map-seeds.test.ts`. It imports the rule
  functions from `scripts/check-map-seeds.mjs` and checks each rule: floating pieces,
  pieces outside the map, pieces in a wall, a dead-end path, and a count over 320.
  Unit gate with `<files>` = `tests/maps/check-map-seeds.test.ts`.
- [ ] Task (Green): check script `scripts/check-map-seeds.mjs`. It tests 50 seeds for each
  map type and reports each rule in the spec. Rerun the rule unit gate.
- [ ] Task (Green): record which parts of each map move (dressing, props, zone positions)
  and which stay fixed (path ends, entry, exit, focal object) as a note under Phase 3.
  Gate: Review A reads the note before Phase 3 starts.

## Phase 3: Map types

- [ ] Task (Red): dungeon seed contract in `tests/maps/dungeon-seed.test.ts`. Same seed gives
  the same places; new seeds give new layouts; one connected path runs from the entry to
  the exit and to each focal object; the count stays at or under 320. Unit gate with
  `<files>` = `tests/maps/dungeon-seed.test.ts`.
- [ ] Task (Green): `scripts/design-labyrinth-seeded.mjs`, writes
  `scenes/maps-seeded/labyrinth-<seed>.ts`. Gates: rerun the dungeon unit gate, then the
  check-script gate with `<type>` = `dungeon`. Type gate.
- [ ] Task (Red): village seed contract in `tests/maps/village-seed.test.ts` (same rules as
  dungeon). Unit gate with `<files>` = `tests/maps/village-seed.test.ts`.
- [ ] Task (Green): `scripts/design-village-seeded.mjs`, writes
  `scenes/maps-seeded/village-<seed>.ts`. Gates: rerun the village unit gate, then the
  check-script gate with `<type>` = `village`. Type gate.
- [ ] Task (Red): forest seed contract in `tests/maps/forest-seed.test.ts` (same rules as
  dungeon). Unit gate with `<files>` = `tests/maps/forest-seed.test.ts`.
- [ ] Task (Green): `scripts/design-grove-seeded.mjs`, writes
  `scenes/maps-seeded/grove-<seed>.ts`. Gates: rerun the forest unit gate, then the
  check-script gate with `<type>` = `forest`. Type gate.
- [ ] Task (Red): cave seed contract in `tests/maps/cave-seed.test.ts` (same rules as
  dungeon). Unit gate with `<files>` = `tests/maps/cave-seed.test.ts`.
- [ ] Task (Green): `scripts/design-cave-seeded.mjs`, writes
  `scenes/maps-seeded/cave-<seed>.ts`. Gates: rerun the cave unit gate, then the
  check-script gate with `<type>` = `cave`. Type gate.
- [ ] Task (Red): tavern seed contract in `tests/maps/tavern-seed.test.ts` (same rules as
  dungeon). Unit gate with `<files>` = `tests/maps/tavern-seed.test.ts`.
- [ ] Task (Green): `scripts/design-tavern-seeded.mjs`, writes
  `scenes/maps-seeded/tavern-<seed>.ts`. Gates: rerun the tavern unit gate, then the
  check-script gate with `<type>` = `tavern`. Type gate.

## Phase 4: Review and close

- [ ] Task (Red): review-page contract in `tests/maps/map-review.browser.test.ts`. It checks
  that each card shows its seed and that the owner can reject exactly one seed.
  Browser gate, this file alone.
- [ ] Task (Green): show the seed and add the reject-one-seed control in
  `scripts/map-review-page.mjs` (rebuilds `docs/map-review.html`). Record review shots
  with the render gate to
  `measure/runs/map_variants_randomized_20261003/shots-p3/`. Rerun the browser gate.
  The control is the human step; the owner's actual rejection is not a gate of this
  track (an open rejection becomes a follow-up, not a blocking task).
- [ ] Task (Green): record the follow-up list of the other map types in this plan.
  Gate: Review C.
- [ ] Task (Green): run `./measure/generate.sh` and `./measure/doctor.sh`. Gate: doctor
  reports no new errors for this track.

## Open questions (defaults stand unless the owner says otherwise)

1. Authored dungeon layout: `labyrinth` (not `catacombs` or `crypt`).
2. Authored forest layout: `grove` (not `clearing` or `meadow`).
3. Rock-wall variant: `rock-wall` with variant `red` in `labyrinth` and `cave`.
4. Review page shows 3 seeds per type.
5. A rejection marks one seed per type; the file stays until a follow-up removes it.
