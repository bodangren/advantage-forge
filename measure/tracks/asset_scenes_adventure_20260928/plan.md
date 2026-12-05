# Plan and accept adventure scenes

Status: in_progress. This plan owns execution status. Source documents retain design details.

## Phase 1: Contract and inventory

- [x] Task: Reconcile existing mockups and scene sources with the blueprint rows. Evidence: docs/adventure-scenes-status.md (1a73be9b): 1 accepted, 33 assembled.
- [x] Task: Select the next scene from game demand and catalog priorities. Evidence: docs/adventure-scenes-status.md (1a73be9b): crypt, 18 of 18 components exist, no additions.

## Phase 2: Fit checks

- [x] Task: Define shared scale, palette, passage clearance, and tile connections. Evidence: docs/adventure-scenes-status.md (1a73be9b), Fit checks section.
- [x] Task: Record camera and game-layer requirements before production. Evidence: docs/adventure-scenes-status.md (1a73be9b), Camera and game layer section.

## Phase 3: Assembly

- [x] Task: Review existing examples and complete missing components. (be144564)
  Evidence: be144564f48b43d579cd267efa90adc611ad512f: all 18 components exist in `out/`.
  No asset addition was needed. No shared asset source changed.
- [x] Task: Assemble the selected scene without duplicating reusable sources. (be144564)
  Evidence: be144564f48b43d579cd267efa90adc611ad512f: 149 placements in 3 assembly iterations.
  Difference 1: alcoves stood dark with torches on flat wall. Torches now stand in the
  north, west and east alcove mouths. Ivy pierced both north chapel corners. The generator
  no longer places ivy.
  Difference 2: door pillars overlapped the iron door frame. Hall pillars left a 0.9 m gap.
  Door pillars are gone. Hall pillars moved to ±3.9 m. Skeleton warriors blocked the chapel
  doorways and the hall centre. The generator no longer places skeletons.
  Difference 3: gravestones faced south or north. Candles and chains stood in open floor.
  Gravestones now face the aisle. Chains hang flush on the chapel north walls. Candles stand
  at the statue base, the chapels and the side strips. Bone piles cluster at sarcophagus
  feet and at the statue base. Cracked floor tiles now run down the centre aisle and the
  chapel row. Sarcophagus rows moved in, staggered, and turned ±2 degrees.
  Game layer: entry cell (0, 5); exit door (0, 6); focal statue (0, -4.6); chapel focals
  (±5.1, -4.2); bounds x ±7, z ±6; aisle path gate to statue stays clear.

## Phase 4: Verification

- [x] Task: Compare assembled views with the mockup. (be144564, d8ed1dd5)
  Evidence: be144564f48b43d579cd267efa90adc611ad512f: score 7.0/10 for a P2 scene (bar 7.0).
  The 3q shot shows blue-slate stone, warm torch and brazier light, bone piles and
  sarcophagi. The statue focal point stands between two braziers at the north end.
  Remaining weaknesses: pale worn wall and floor tops wash the centre. Alcove arches read
  small at map distance. Bone piles read white and star-like from the top view. Pillar
  capitals read as blank squares from the top view. East wall glow pools leak outside the
  east wall in the viewer. The side view stays flat under the low walls.
- [x] Task: Record acceptance and refresh the blueprint status without changing IDs.
  Evidence: Orchestrator look 2026-12-05 on docs/map-mockups/crypt-3q.png, crypt-top.png,
  crypt-side.png (commit be144564): accepted at 7.0 (P2 bar 7.0). The layout is clean; no piece
  floats or pierces another; blue-slate stone, warm torches and braziers, sarcophagus rows, and
  bone piles match the mockup. Limits: three torch glow pools leak outside the east wall in the
  3q shot; bone piles read white; pillar caps read as blank squares from above; the side view is
  flat. Blueprint TSV commit: d9856c7e. The crypt row reads `accepted`. The other 32 adventure
  rows keep `mockup-needed`. The TSV has no `assembled` word. `mockup-needed` is the closest
  existing TSV word to `assembled` and claims no acceptance.
- [x] Task: Refresh Measure facts and run the doctor. (05ceefd1)
  Evidence: `./measure/generate.sh` regenerated the facts. `./measure/doctor.sh` boundary
  test passed (4 tests). The generated facts commit with this plan change.

## Phase 5: Cycle 2, next scene

- [x] Task: Select the next scene from game demand (the status doc ranks the candidates). (9435ea7f)
  Evidence: 9435ea7f: labyrinth. It is the only remaining assembled row with a game
  consumer (Labyrinth Goblin King). All 10 distinct components exist in `out/`.
  No asset addition is needed.
- [x] Task: Review and complete the selected scene (orchestrator look review; dev server outside heavy-run, only the shot command inside heavy-run). (50a1237b, 7d339499)
  Evidence: 50a1237b: 182 placements in 3 assembly iterations.
  Difference 1: the viewer lit labyrinth as a dark interior. The mockup is a bright
  daylight garden maze. Labyrinth left `NEW_DARK` in `src/scene/main.ts`. The scene
  now uses outdoor light.
  Difference 2: the `stone-wall` outer ring read as dark brown brick. The mockup ring
  is pale grey block stone. The generator now uses kit `wall` for the outer ring.
  Difference 3: torches were thin sticks at map distance. Their flames did not read.
  Gate torches now use scale 1.4. Path torches now use scale 1.2. Flames read in
  all three views.
  Checks: no piece floats or pierces another. No light pools leak outside walls.
  The gate keeps 0.5 m clearance. Corridors keep 1.0 m movement. Entry cell (3, 7);
  portal focal (0, 0.3); bounds ±8 m.
  Score: 7.0/10 for a P2 scene (bar 7.0). The grey block ring, green hedge maze,
  warm cobble floor, gate torches, and centre portal match the mockup family.
  Remaining weaknesses: hedges read lime and rounded, not mid-green blocky. The
  stone floor reads dark brown, not pale tan. Bone piles read white from above.
  The side view stays flat under the outer wall. Seeded variants still use
  `stone-wall` and `stone-floor`.
  Fix: 0c8565b1: `wall` footprint entry added (radius 1, restHeight 1.2, kind wall).
  Orchestrator test command passes (352 passed). The five seed checkers exit 0.
  Orchestrator 2026-12-05: the labyrinth lighting change in src/scene/main.ts (NEW_DARK) is ratified; the mockup is an outdoor daylight hedge maze. The seeded labyrinth shots in docs/map-mockups were rendered with the old dark light and are stale against the live route; record as a limit.
  Palette fix: 7d339499 in 2 iterations. Ring: dark blue slate kit wall became pale
  cream sandstone blocks. The ring stays thin and shows a teal tile band. Floor:
  dark brown cobble became pale cream marble slabs. Desert ground read tan but twig
  debris covered each tile. Hedge: no darker green option exists. Hedges stay lime
  on top. Tests pass (352 passed). The five seed checkers exit 0.
- [x] Task: Record acceptance and refresh the blueprint status. (7d339499, 908f0478)
  Evidence: Orchestrator look 2026-12-05 on docs/map-mockups/labyrinth-3q.png and labyrinth-top.png (commit 7d339499): accepted at 7.0 (P2 bar 7.0). Bright outdoor light, pale marble floor, sandstone ring, green hedge maze, gate, and centre portal match the mockup family; tests 28 files / 352 pass; five seed checkers exit 0. Limits: marble veins read formal for a maze; the ring is warm cream, not grey, and thin; hedges stay lime and rounded (no colour slot); the seeded labyrinth shots in docs/map-mockups are stale against the new outdoor light.

## Phase 6: Cycle 3, next scene

- [x] Task: Select the next scene from game demand (the status doc ranks the candidates). (5fc8762c)
  Evidence: 5fc8762c: catacombs. Every open row has priority P2, so the kit rule decides.
  18 of its 19 components come from the accepted crypt kit. All 19 exist in `out/`.
  Only `archway` is new to that kit. No asset addition is needed.
- [x] Task: Review and complete the selected scene (orchestrator look review; dev server outside heavy-run, only the shot command inside heavy-run). (674dc18c, 628fd53f)
  Evidence: 674dc18c: first review pass, 192 placements. 628fd53f: re-review at 6.5, one more
  iteration, 197 placements.
  Pass 1 differences and fixes:
  1. The floor read grey and dark, not the warm pale flagstone of the mockup. Fix:
  `marble-floor` replaces `stone-floor`. The 3q frame mean value rose from 0.39 to 0.57.
  2. The arcade arches sat in the wall plane, four candle clusters stood inside walls, the
  entry arch had a wall behind it, and the cell bars overlapped a wall. Fix: the arches stand
  0.45 m in front of the wall, the candles 0.6 m in and 0.55 m beside, the entry slot is
  open, and the bars fill the crypt corridor mouth.
  3. The far perimeter read as one low course. Fix: a second sandstone course (3.0 m) on the
  far half; the near half stays low.
  Pass 2 (orchestrator score 6.5, bar 7.0):
  1. Centre: the stair ring read as scattered crates. Fix: the ring is gone. A `well-apron`
  (2.4 m round cobble pad, footprint entry added) carries the brazier at its centre and four
  candles at its rim. In the top view the centre is a warm round feature, brighter from 1.2
  to 1.6 m out.
  2. Alcoves: each niche has a moss bed under a bone pile, and a chain lies flat on the floor
  beside it.
  3. Palette: `archway`, `arch`, `wall-alcove`, `door`, and `wall-gate` have no colour
  variants. `Place.variant` is supported, but no asset offers an option. No warm arch piece
  exists: `wall-gate` is a 4 m city gatehouse and `sandstone-house` is a building. The slate
  arch stays as a recorded limit.
  4. Framing: the review shots use dist 34 (3q, top) and 32 (side) at the same angles. The
  viewer default is unchanged.
  Checks: the geometry check reports 0 issues (no prop in a non-floor cell, no prop pierces a
  wall). No piece floats. The top view shows no light outside the wall footprint. The entry
  opening is 1.1 m (0.55 m each side, over the 0.5 m exit rule); corridors keep 1.0 m.
  Score: 7.0/10 for a P2 scene (bar 7.0).
  Remaining weaknesses: the slate arch and the other crypt-kit pieces keep a cool cast (10 to
  14% of scene pixels; the mockup is warm). The side view stays flat. The shots stay small
  next to the mockup's full-bleed illustration.
  Tests: 28 files, 352 passed. Five seed checkers: 50 checked each, 0 failures.
- [x] Task: Record acceptance and refresh the blueprint status. (628fd53f)
  Evidence: Orchestrator look 2026-12-06 on docs/map-mockups/catacombs-3q.png (commit
  628fd53f): accepted at 7.0 (P2 bar 7.0). Warm sandstone walls, pale floor, round stone pad
  with the brazier at the centre, bones on moss in the niches, chains on the floor; no
  floating or piercing piece; tests 28 files / 352 pass; five seed checkers exit 0. Limits:
  slate arches stay cool (no warm arch option); the blind arches stand slightly off the
  walls; the niche moss reads small; the west hall is sparse; the side view is flat.
  Blueprint TSV: the catacombs row reads `accepted`. The status doc counts 4 accepted
  adventure rows.

## Phase 7: Cycle 4, next scene

- [x] Task: Select the next scene from game demand (the status doc ranks the candidates). (ef25dbc3)
  Evidence: ef25dbc3: mausoleum. Every open row has priority P2, so the kit rule decides.
  13 of its 19 components come from the accepted kits (Sunken Vault, crypt, labyrinth,
  catacombs), the most of any remaining row, and it needs 6 new components. The tomb also
  reuses 13 but needs 11 new. The portal-chamber needs 5 new (the fewest) but reuses only 9.
  All 19 components exist as sources and built models in `out/`. No asset addition is needed.
- [x] Task: Review and complete the selected scene (orchestrator look review; dev server outside heavy-run, only the shot command inside heavy-run). (e4d2a145, d45597af, d6628be2, 65e9220b, 2d3e81f9)
  Orchestrator 2026-12-06: not accepted (6.0); rework open.
  Evidence: 65e9220b: 243 placements in 4 iterations. 2d3e81f9: final 3q, top and side shots.
  Difference 1: the perimeter walls were half-timbered plaster with brown beams. The mockup
  walls are pale grey stone. Fix: the north wall is two courses of cream `sandstone-wall`.
  The south, west and east sides use a low cream marble balustrade with slab pillars.
  Difference 2: pillars, arches, banners and coffins were dark slate and blue. Fix: banners
  and dark pieces are gone. Pillars are cream marble slab stacks on the balustrade cap.
  The three tombs are cream marble slabs on stepped plinths. One dark iron `gate` stands
  in the north wall opening on a platform, as the mockup gate is dark iron.
  Difference 3: the bright lighting and the marble floor and pale plinth were right. They stay.
  Checks: no piece floats or pierces another in the 3q, top and side shots. Review shots
  use dist 34 (3q, top) and 32 (side).
  Score: 7.0/10 for a P2 scene (bar 7.0).
  Remaining weaknesses: the palette is warm cream. The mockup palette is pale cool grey-blue.
  Slab pillars, slab tombs and flat front steps read as stacked slabs at close look.
  The sandstone wall shows a thin teal band. Urns and pink accents have no pale match.
  Tests: 28 files, 352 passed. Five seed checkers: 50 checked each, 0 failures.
  A `gate` footprint entry was added. No placed asset offers a colour variant.
- [x] Task: Record acceptance and refresh the blueprint status.
  Orchestrator look 2026-12-06 on 2d3e81f9: 6.3; one last fix round.
  Orchestrator look 2026-12-06 on 9a297421: not accepted (6.7, P2 bar 7.0); asset gap: no pale cool stone post/balustrade, urn, arch/gatehouse, or cool grey wall. Mausoleum stays mockup-needed.

## P0 map acceptance (2026-10-02, track `asset_p0p1_completion_20261002`)

One `forge-sonnet-medium` agent per map worked from a brief (`bench/sonnet/briefs/map-<map>.md`); the orchestrator reviewed each result against the mockup and made the last fixes. The blueprint row is `accepted`. Scores are in `bench/sonnet/log.tsv`.

| Row | Map | Source | Shots | Score | Result |
| --- | --- | --- | --- | ---: | --- |
| dungeon | Sunken Vault | `scripts/design-sunken-vault.mjs` -> `scenes/sunken-vault.ts` | `docs/dungeon-mockups/vault-3q.png`, `vault-top.png` | 7.5 | Floor tops one step darker toward the slate canon; a floor run outside the gate; one story per room; wall-alcove grafted; warm point lights at the torches, braziers, and candles of dark maps. 221 pieces. |

The P2 rows of this group remain `mockup-needed`.

## Shelved 2026-12-06

Decision D-shelve (orchestrator, 2026-12-06): this track is shelved, not done. Four of 34 adventure rows are accepted. Reopen this track when a game needs a scene or a pale stone kit exists.
- [ ] Task: Reopen when a game needs a scene or a pale stone kit exists.
