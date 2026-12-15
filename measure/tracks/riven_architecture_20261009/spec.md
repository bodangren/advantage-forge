# Riven Lands architecture

## Purpose

Build the Riven Lands treatment of the architecture rows outside the game set: 82 catalog rows (5 P0, 77 P1).
The Chibi Quest counterpart is `asset_p1_architecture_20260928`.

## Owner decisions (2026-10-09)

- Scope order: the game set first, then the rest of the catalog by family.
- Game set: one track, `riven_game_set_20261009`, builds every asset that the 28 games and the avatar pack load (89 game rows, 142 avatar pieces, and the sunken vault). It comes after the base character and before the game skin and every family track. The family tracks build only the rows outside the game set.
- Base figure: about 1.6 m tall and 5 heads tall. Not chibi.
- Skeleton: the same bone, clip, and socket names as Chibi Quest. Only joint positions and proportions change.
- Track split: foundation tracks, the game set, and one production track per catalog family.
- Build work starts after the Primary Advantage cutover is complete. Track creation and planning may start now.

## Art direction

Riven Lands is the asset pack for secondary students (grades 7 to 12) in Reading Advantage. It keeps the
gameplay meaning, the map positions, the pivots, and the interaction points of Chibi Quest. Only the
proportions and the surface treatment change (`docs/pack-layout.md`, `docs/hamlet-mockups/README.md`).

- Architecture: tall, narrow gables, heavy stone footings, exposed timber braces, dark slate roofs, rugged ground, gnarled trees, and muted earth colors.
- Characters: no chibi proportions, no gore, and no realistic horror detail. Soft, color-matched edges and smooth shading. The face, the ears, and the key gear read at 128 pixels.
- Palette example (goblin warrior): olive skin, dark earth cloth, brown leather, and bronze metal.
- Content: rated G (owner, 2026-10-04).
- References: `docs/hamlet-mockups/riven-lands-v2.png` and `reference-designs/riven-goblin-warrior-20260925/`.

## Family notes

The game set (`riven_game_set_20261009`) builds the 25 game rows of this family: altar, arch, barn, cottage, dirt-ground, door, farm-field, fence, forest-ground, gate, grass-ground, pillar, plaster-wall, river-straight, stairs, wall-corner, well, wood-floor, cell-bars, floor, floor-cracked, plaster-wall-door, plaster-wall-window, wall, walkway. This track builds the other 82 catalog rows and reuses the kinds and parts that the game set ported.

Ground tiles stay 0.3 m slabs with the top at y = 0. The game set builds 25 pieces, 7 of them kit pieces with no catalog row. The hamlet components (`docs/hamlet-mockups/components.tsv`) have a Riven Lands concept map.

## Functional requirements

- FR-1: Each source lives in `packs/riven-lands/assets/<name>.ts` with the same file name and the same catalog ID as the Chibi Quest source. Shared parts live in `packs/riven-lands/assets/parts/`.
- FR-2: Each row has an mmx mockup in the Riven Lands language in `packs/riven-lands/mockups/architecture/` before the build (the Chibi Quest mockups are in `docs/hamlet-mockups/`).
- FR-3: Each accepted asset has a textured GLB, a turnaround (`render.png`), and sprites at 128 px in 8 directions that read in `sprites/preview.png`.
- FR-4: World assets keep the footprint, the pivot, and the interaction points of the Chibi Quest source, so the shared scene layouts and game places stay valid.
- FR-5: Ground tiles stay 0.3 m slabs with the top at y = 0.

## Acceptance criteria

- An independent reviewer agent rates each batch from review cards (`scripts/review-cards.py`, `scripts/record-reviews.py`). The builder never rates its own work (owner, 2026-10-05). A row that stays below the bar after three reviews goes on the follow-up list. The bar for this family is 7.0.
- Ratings and notes go in `packs/riven-lands/reviews.json`, not in `docs/character-reviews.json`.
- Builds have no `warning:` lines; each source passes the per-asset type check; textured builds run one at a time (the machine holds 7.1 GiB).
- The plan records evidence (render, review card, rating) and remaining limits for each batch.
- Each builder agent builds one asset and one narrow step per run, with a triangle budget.

## Sources

- `docs/fantasy-world-asset-catalog.tsv` (family `architecture`)
- `measure/tracks/asset_p1_architecture_20260928/` (the Chibi Quest plan and evidence)
- `docs/pack-layout.md` and `measure/riven-lands-roadmap.md`

## Out of scope

- The game rows and the avatar pieces (`riven_game_set_20261009`).
- Chibi Quest sources stay unchanged. A fix found during a port goes to the Chibi Quest family track.
- Delivery to the games and the packs (`riven_game_skin_20261009`).
