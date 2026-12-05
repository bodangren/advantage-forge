# Adventure scenes: status, next scene, fit checks, camera and game layer

This document records the state of the 34 adventure blueprint rows.
The track is `asset_scenes_adventure_20260928`.
The blueprint list is `docs/fantasy-world-scene-blueprints.tsv`.
This document does not change any blueprint ID.

## Status words

- `mockup-needed`: the row has no labeled mockup.
- `mockup-ready`: the row has a labeled mockup and no scene source.
- `assembled`: the row has a scene source in `scenes/maps/`.
- `accepted`: the row has an acceptance record with a score.

## Reconciliation

The mockup column names files in `docs/map-mockups/`.
Each P2 row has four files there: `<slug>.md`, `<slug>.jpg`, `<slug>-top.png`, and `<slug>-3q.png`.
Each P2 row also has a generator `scripts/design-<slug>.mjs`.
Each P2 row has a scene source `scenes/maps/<slug>.ts`.
Every placed asset in each scene source exists as `assets/<name>.ts`.
The blueprint TSV says `accepted` for the crypt, labyrinth and catacombs rows.
The blueprint TSV still says `mockup-needed` for the other 30 P2 rows.
The TSV has only the status words `mockup-needed` and `accepted`.
The TSV has no `assembled` status word.
Phase 4 of the track records the crypt acceptance.
The rows `cave` and `labyrinth` also have seeded variants in `scenes/maps-seeded/`.

| Blueprint id | Mockup | Scene source | Status | Game consumer |
| --- | --- | --- | --- | --- |
| locations/adventure/abandoned-fort | map-mockups/abandoned-fort.* | scenes/maps/abandoned-fort.ts | assembled | — |
| locations/adventure/alchemy-lab | map-mockups/alchemy-lab.* | scenes/maps/alchemy-lab.ts | assembled | — |
| locations/adventure/ancient-ruin | map-mockups/ancient-ruin.* | scenes/maps/ancient-ruin.ts | assembled | — |
| locations/adventure/arcane-sanctum | map-mockups/arcane-sanctum.* | scenes/maps/arcane-sanctum.ts | assembled | — |
| locations/adventure/bandit-camp | map-mockups/bandit-camp.* | scenes/maps/bandit-camp.ts | assembled | — |
| locations/adventure/boss-arena | map-mockups/boss-arena.* | scenes/maps/boss-arena.ts | assembled | — |
| locations/adventure/bridge | map-mockups/bridge.* | scenes/maps/bridge.ts | assembled | — |
| locations/adventure/catacombs | map-mockups/catacombs.* | scenes/maps/catacombs.ts | accepted (score 7.0; slate arches stay cool (no warm arch option); the blind arches stand slightly off the walls; the niche moss reads small; the west hall is sparse; the side view is flat; see the track plan) | — |
| locations/adventure/cave | map-mockups/cave.* | scenes/maps/cave.ts; scenes/maps-seeded/cave-1..3.ts | assembled | — |
| locations/adventure/crypt | map-mockups/crypt.* | scenes/maps/crypt.ts | accepted (score 7.0; three torch glow pools leak outside the east wall in the 3q shot; bone piles read white; pillar caps read as blank squares from above; the side view is flat; see the track plan) | — |
| locations/adventure/crystal-cave | map-mockups/crystal-cave.* | scenes/maps/crystal-cave.ts | assembled | — |
| locations/adventure/dungeon | dungeon-mockups/vault-top.png, vault-3q.png | scenes/sunken-vault.ts | accepted (score 7.5; see the track plan) | Shadow Gate Dungeon; Dungeon Liberator; Monster Encounters |
| locations/adventure/fortress | map-mockups/fortress.* | scenes/maps/fortress.ts | assembled | — |
| locations/adventure/gatehouse | map-mockups/gatehouse.* | scenes/maps/gatehouse.ts | assembled | — |
| locations/adventure/goblin-camp | map-mockups/goblin-camp.* | scenes/maps/goblin-camp.ts | assembled | — |
| locations/adventure/harbor | map-mockups/harbor.* | scenes/maps/harbor.ts | assembled | — |
| locations/adventure/ice-cave | map-mockups/ice-cave.* | scenes/maps/ice-cave.ts | assembled | — |
| locations/adventure/labyrinth | map-mockups/labyrinth.* | scenes/maps/labyrinth.ts; scenes/maps-seeded/labyrinth-1..3.ts | accepted (score 7.0; marble veins read formal for a maze; the ring is warm cream, not grey, and thin; hedges stay lime and rounded (no colour slot); the seeded labyrinth shots are stale against the new outdoor light; see the track plan) | Labyrinth Goblin King |
| locations/adventure/lava-cave | map-mockups/lava-cave.* | scenes/maps/lava-cave.ts | assembled | — |
| locations/adventure/lighthouse | map-mockups/lighthouse.* | scenes/maps/lighthouse.ts | assembled | — |
| locations/adventure/mausoleum | map-mockups/mausoleum.* | scenes/maps/mausoleum.ts | assembled, not accepted (score 6.7; asset gap: no pale cool stone post/balustrade, urn, arch/gatehouse, or cool grey wall; see the track plan) | — |
| locations/adventure/mine | map-mockups/mine.* | scenes/maps/mine.ts | assembled | — |
| locations/adventure/observatory | map-mockups/observatory.* | scenes/maps/observatory.ts | assembled | — |
| locations/adventure/orc-camp | map-mockups/orc-camp.* | scenes/maps/orc-camp.ts | assembled | — |
| locations/adventure/pirate-cove | map-mockups/pirate-cove.* | scenes/maps/pirate-cove.ts | assembled | — |
| locations/adventure/portal-chamber | map-mockups/portal-chamber.* | scenes/maps/portal-chamber.ts | assembled | — |
| locations/adventure/quarry | map-mockups/quarry.* | scenes/maps/quarry.ts | assembled | — |
| locations/adventure/sewer | map-mockups/sewer.* | scenes/maps/sewer.ts | assembled | — |
| locations/adventure/shipwreck | map-mockups/shipwreck.* | scenes/maps/shipwreck.ts | assembled | — |
| locations/adventure/throne-room | map-mockups/throne-room.* | scenes/maps/throne-room.ts | assembled | — |
| locations/adventure/tomb | map-mockups/tomb.* | scenes/maps/tomb.ts | assembled | — |
| locations/adventure/treasure-vault | map-mockups/treasure-vault.* | scenes/maps/treasure-vault.ts | assembled | — |
| locations/adventure/witch-hut | map-mockups/witch-hut.* | scenes/maps/witch-hut.ts | assembled | — |
| locations/adventure/wizard-tower | map-mockups/wizard-tower.* | scenes/maps/wizard-tower.ts | assembled | — |

Counts: 4 accepted, 30 assembled, 0 mockup-ready, 0 mockup-needed.
The dash in the consumer column means no game in `src/games/` loads the scene source.
The scene viewer loads each scene source by slug (`src/scene/main.ts`).

## Selected scene: crypt (accepted)

The selected scene was `locations/adventure/crypt`.
The scene source is `scenes/maps/crypt.ts` (166 placements).
The mockup is `docs/map-mockups/crypt.md` with the JPG and the two PNG views.
The priority is P2.
All remaining adventure rows have priority P2.
The `dungeon` row has priority P0 and has status `accepted`.
The rows `cave` and `labyrinth` already have seeded variants.
The dungeon-family games consume the dungeon kit.
Shadow Gate Dungeon builds a dungeon room from the kit (`src/games/shadow-gate-dungeon/view/dungeon.ts`).
Dungeon Liberator builds a vault room from the kit (`src/games/dungeon-liberator/view/room.ts`).
The crypt reuses the same kit as the accepted Sunken Vault.
The crypt is an enclosed interior scene.
The interior fit rules in `docs/dungeon-mockups/fit-check.md` apply to the crypt.
The crypt needs no new asset.
All 18 distinct components exist.

| Component | Count | Source |
| --- | ---: | --- |
| bone-pile | 15 | assets/bone-pile.ts |
| brazier | 2 | assets/brazier.ts |
| candle-cluster | 16 | assets/candle-cluster.ts |
| chains | 2 | assets/chains.ts |
| floor | 31 | assets/floor.ts |
| floor-cracked | 11 | assets/floor-cracked.ts |
| gravestone | 12 | assets/gravestone.ts |
| iron-door | 1 | assets/iron-door.ts |
| ivy | 2 | assets/ivy.ts |
| pillar | 6 | assets/pillar.ts |
| sarcophagus | 8 | assets/sarcophagus.ts |
| skeleton | 5 | assets/skeleton.ts |
| statue | 3 | assets/statue.ts |
| torch-sconce | 14 | assets/torch-sconce.ts |
| urn | 11 | assets/urn.ts |
| wall | 14 | assets/wall.ts |
| wall-alcove | 9 | assets/wall-alcove.ts |
| wall-corner | 4 | assets/wall-corner.ts |

Needed additions: none.

## Selected scene: labyrinth (Cycle 2)

The selected scene is `locations/adventure/labyrinth`.
The scene source is `scenes/maps/labyrinth.ts` (182 placements).
The mockup is `docs/map-mockups/labyrinth.md` with the JPG.
The priority is P2.
This row is the only remaining assembled row with a game consumer.
The consumer is Labyrinth Goblin King (`src/games/labyrinth/`).
All other assembled rows have no game consumer.
All 10 distinct components exist in `out/`.
No asset addition is needed.

| Component | Count | Source |
| --- | ---: | --- |
| bone-pile | 6 | assets/bone-pile.ts |
| chest | 6 | assets/chest.ts |
| hedge | 48 | assets/hedge.ts |
| marble-floor | 64 | assets/marble-floor.ts |
| moss-tuft | 19 | assets/moss-tuft.ts |
| portal | 1 | assets/portal.ts |
| portal-frame | 1 | assets/portal-frame.ts |
| sandstone-wall | 31 | assets/sandstone-wall.ts |
| statue | 1 | assets/statue.ts |
| torch | 5 | assets/torch.ts |

Needed additions: none.

## Selected scene: catacombs (Cycle 3)

The selected scene is `locations/adventure/catacombs`.
The scene source is `scenes/maps/catacombs.ts` (295 placements).
The mockup is `docs/map-mockups/catacombs.md` with the JPG and the two PNG views.
The priority is P2.
All remaining adventure rows have priority P2.
The `dungeon` row has priority P0 and has status `accepted`.
No assembled row has a game consumer after the labyrinth cycle.
The catacombs serves the dungeon family games.
Shadow Gate Dungeon and Dungeon Liberator build their room from the same kit.
The catacombs shares that kit with the accepted Sunken Vault and the accepted crypt.
The catacombs needs no new asset.
All 19 distinct components exist in `out/`.
18 of the 19 components come from the accepted crypt kit.
Only `archway` is new to that kit, and it already exists in `out/`.

### Ranking of the candidates

The ranking uses three rules: catalog priority, reuse of an accepted kit, and few new components.
The priority rule separates nothing, because every open row has priority P2.
The kit rule and the component rule decide the row.

| Row | Priority | Components | From the accepted kit | New components | Asset source needed |
| --- | --- | ---: | ---: | ---: | --- |
| catacombs | P2 | 19 | 18 | 1 | no |
| mausoleum | P2 | 19 | 13 | 6 | no |
| portal-chamber | P2 | 14 | 9 | 5 | no |
| tomb | P2 | 24 | 13 | 11 | no |
| sewer | P2 | 19 | 10 | 9 | no |

The catacombs row reuses the accepted kit more than any other row.
Its one new component, `archway`, already exists as an asset source and as a built model.
No scene source of a shared asset changes in this cycle.

| Component | Count | Source |
| --- | ---: | --- |
| altar | 1 | assets/altar.ts |
| archway | 4 | assets/archway.ts |
| bone-pile | 46 | assets/bone-pile.ts |
| brazier | 8 | assets/brazier.ts |
| candle-cluster | 47 | assets/candle-cluster.ts |
| cell-bars | 1 | assets/cell-bars.ts |
| chains | 6 | assets/chains.ts |
| floor | 29 | assets/floor.ts |
| floor-cracked | 10 | assets/floor-cracked.ts |
| gravestone | 3 | assets/gravestone.ts |
| iron-door | 4 | assets/iron-door.ts |
| pillar | 8 | assets/pillar.ts |
| rubble | 6 | assets/rubble.ts |
| sarcophagus | 4 | assets/sarcophagus.ts |
| skeleton | 5 | assets/skeleton.ts |
| torch-sconce | 11 | assets/torch-sconce.ts |
| urn | 3 | assets/urn.ts |
| wall | 66 | assets/wall.ts |
| wall-alcove | 33 | assets/wall-alcove.ts |

Needed additions: none.

## Selected scene: mausoleum (Cycle 4)

The selected scene is `locations/adventure/mausoleum`.
The scene source is `scenes/maps/mausoleum.ts` (158 placements).
The mockup is `docs/map-mockups/mausoleum.md` with the JPG and the two PNG views.
The priority is P2.
All remaining adventure rows have priority P2.
The catacombs row is accepted, so no assembled row has a game consumer.
The mausoleum is a tomb room for the dungeon family.
It reuses 13 of its 19 components from the accepted kits: Sunken Vault, crypt, labyrinth and catacombs.
Six components are new to those kits: banner, candelabra, column, rug, stairs-stone and stone-floor.
All 19 exist as asset sources and as built models in `out/`.
No asset addition is needed.

### Ranking of the candidates

The ranking uses three rules: catalog priority, reuse of an accepted kit, and few new components.
The priority rule separates nothing, because every open row has priority P2.
The kit rule and the component rule decide the row.

| Row | Priority | Components | From the accepted kits | New components | Asset source needed |
| --- | --- | ---: | ---: | ---: | --- |
| mausoleum | P2 | 19 | 13 | 6 | no |
| tomb | P2 | 24 | 13 | 11 | no |
| sewer | P2 | 19 | 12 | 7 | no |
| portal-chamber | P2 | 14 | 9 | 5 | no |

The mausoleum and the tomb reuse the accepted kits most (13 each).
The mausoleum needs fewer new components than the tomb (6 against 11).
The portal-chamber needs one fewer new component (5), but it reuses four fewer accepted components (9).

| Component | Count | Source |
| --- | ---: | --- |
| arch | 3 | assets/arch.ts |
| banner | 4 | assets/banner.ts |
| brazier | 4 | assets/brazier.ts |
| candelabra | 6 | assets/candelabra.ts |
| candle-cluster | 10 | assets/candle-cluster.ts |
| cell-bars | 1 | assets/cell-bars.ts |
| column | 4 | assets/column.ts |
| floor-cracked | 7 | assets/floor-cracked.ts |
| iron-door | 1 | assets/iron-door.ts |
| pillar | 20 | assets/pillar.ts |
| rug | 2 | assets/rug.ts |
| sarcophagus | 8 | assets/sarcophagus.ts |
| stairs-stone | 1 | assets/stairs-stone.ts |
| statue | 7 | assets/statue.ts |
| stone-floor | 45 | assets/stone-floor.ts |
| urn | 4 | assets/urn.ts |
| wall | 19 | assets/wall.ts |
| wall-alcove | 6 | assets/wall-alcove.ts |
| wall-corner | 6 | assets/wall-corner.ts |

Needed additions: none.

## Fit checks

### Shared scale

- Units are meters.
- The ground plane is y = 0.
- Assets face +Z.
- The median humanoid is 1.00 m tall.
- The tallest humanoid is 1.21 m (guard).
- Tiles are 2 m × 2 m pieces.
- Dungeon floors sit flush at y = 0.08.
- Walls are 1.20 m high (two courses of 0.60 m).
- Portal openings are 1.0 m wide and 1.60 m tall.

### Palette source

- The palette source is `docs/dungeon-mockups/README.md`.
- The masonry source is `docs/dungeon-mockups/masonry.md`.
- Stone shadow is `#2a3547`.
- Mid stone is `#4a5d75`.
- Pale worn stone is `#7a8ba0`.
- Torch flame is `#ff9a3c`.
- Moss and crystal teal is `#3fae9a`.
- Gold is `#f4c542`.
- Wood brown is `#8a5a35`.
- A scene uses the palette of its mockup folder.
- A scene does not invent a new palette.

### Passage clearance

- An opening needs character height + 0.09 m (`docs/dungeon-mockups/fit-check.md`).
- The minimum flat-lintel opening is 1.30 m tall.
- The exit cell keeps at least 0.5 m from every wall footprint edge (rule D-EXIT).
- The 0.5 m rule comes from `measure/archive/map_variants_randomized_20261003/plan.md`.
- A piece counts as moved only at a move of at least 1.0 m (rule D-MOVE).
- The 1.0 m rule comes from the same archived plan.
- A path connects the entry to the exit and to each focal cell.
- No wall footprint covers a path cell, except a floor piece.

### Tile connections

- A wall segment is a full 2 m edge piece.
- A portal replaces one wall slot.
- A corner piece replaces the straight segment on each arm.
- Placing a corner and a straight on one edge doubles the corner mass.
- A T-junction leaves a cut-stone end face and a recessed pocket.
- The kit has no end-cap piece for a T-junction.
- Segment seams show every 2 m as joint lines.
- Block courses align across seams.
- Walls sink 0.09 m under the floor.
- No gap shows at any wall base.

## Camera and game layer

### Camera

- Games use a scrolling three-quarter camera.
- The camera shows a viewport, not the whole map.
- The camera elevation is 45 to 50 degrees.
- Fog of war hides unvisited tiles.
- Walls block line of sight on the 2 m tile grid.
- Review views: top, three-quarter, and side.
- Top view: azimuth 0, elevation 88, distance 36.
- Three-quarter view: azimuth 32, elevation 50, distance 46.
- Side view: azimuth 90, elevation 10, distance 40.
- The 2D Phaser view uses elevation 45 degrees and 64 px/m.

### Game layer a scene must record

- The entry cell.
- The exit cell.
- Each focal cell.
- The path cells from entry to exit and to each focal cell.
- The map bounds.
- A collision footprint for each placed asset.
- Current scene sources in `scenes/maps/` record placements only.
- Current scene sources record no entry, exit, focal, or path cells.
- Seeded maps record the game layer in a sidecar JSON file.
- The sidecar path is `scenes/maps-seeded/<slug>-<seed>.json`.
- The sidecar fields are `seed`, `bounds`, `entry`, `exit`, `focal`, and `path`.
- Path cells are `{x, z}` grid cells.
- Footprints live in `scenes/maps-seeded/footprints.json`.
- Each footprint entry is `{radius, restHeight, kind}`.
- The kind is `floor`, `wall`, `prop`, or `decor`.
- Phase 3 adds the same game layer to the selected scene.
