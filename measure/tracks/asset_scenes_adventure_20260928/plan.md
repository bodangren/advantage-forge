# Plan and accept adventure scenes

Status: in_progress. This plan owns execution status. Source documents retain design details.

## Phase 1: Contract and inventory

- [x] Task: Reconcile existing mockups and scene sources with the blueprint rows. Evidence: docs/adventure-scenes-status.md (1a73be9b): 1 accepted, 33 assembled.
- [x] Task: Select the next scene from game demand and catalog priorities. Evidence: docs/adventure-scenes-status.md (1a73be9b): crypt, 18 of 18 components exist, no additions.

## Phase 2: Fit checks

- [x] Task: Define shared scale, palette, passage clearance, and tile connections. Evidence: docs/adventure-scenes-status.md (1a73be9b), Fit checks section.
- [x] Task: Record camera and game-layer requirements before production. Evidence: docs/adventure-scenes-status.md (1a73be9b), Camera and game layer section.

## Phase 3: Assembly

- [x] Task: Review existing examples and complete missing components.
  Evidence: be144564f48b43d579cd267efa90adc611ad512f: all 18 components exist in `out/`.
  No asset addition was needed. No shared asset source changed.
- [x] Task: Assemble the selected scene without duplicating reusable sources.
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

- [x] Task: Compare assembled views with the mockup.
  Evidence: be144564f48b43d579cd267efa90adc611ad512f: score 7.0/10 for a P2 scene (bar 7.0).
  The 3q shot shows blue-slate stone, warm torch and brazier light, bone piles and
  sarcophagi. The statue focal point stands between two braziers at the north end.
  Remaining weaknesses: pale worn wall and floor tops wash the centre. Alcove arches read
  small at map distance. Bone piles read white and star-like from the top view. Pillar
  capitals read as blank squares from the top view. East wall glow pools leak outside the
  east wall in the viewer. The side view stays flat under the low walls.
- [~] Task: Record acceptance and refresh the blueprint status without changing IDs.
  Next: orchestrator acceptance look. The assembly session scored the scene 7.0/10.
- [x] Task: Refresh Measure facts and run the doctor.
  Evidence: `./measure/generate.sh` regenerated the facts. `./measure/doctor.sh` boundary
  test passed (4 tests). The generated facts commit with this plan change.

## P0 map acceptance (2026-10-02, track `asset_p0p1_completion_20261002`)

One `forge-sonnet-medium` agent per map worked from a brief (`bench/sonnet/briefs/map-<map>.md`); the orchestrator reviewed each result against the mockup and made the last fixes. The blueprint row is `accepted`. Scores are in `bench/sonnet/log.tsv`.

| Row | Map | Source | Shots | Score | Result |
| --- | --- | --- | --- | ---: | --- |
| dungeon | Sunken Vault | `scripts/design-sunken-vault.mjs` -> `scenes/sunken-vault.ts` | `docs/dungeon-mockups/vault-3q.png`, `vault-top.png` | 7.5 | Floor tops one step darker toward the slate canon; a floor run outside the gate; one story per room; wall-alcove grafted; warm point lights at the torches, braziers, and candles of dark maps. 221 pieces. |

The P2 rows of this group remain `mockup-needed`.
