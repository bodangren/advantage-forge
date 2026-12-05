# Companion media production plan

This plan covers seven categories from the companion backlog in `docs/fantasy-world-asset-catalog.md:90`.
Each category names the game consumers, the Forge derivation limit, the owner, the review checks, the license checks, and one bounded proposal.
A proposal needs an approved separate track before production work starts (see the spec of track `asset_companion_backlog_20260928`).
This document is internal planning. It states no customer-facing claim, price, or date.

Consumers in this plan use two evidence rules.
A consumer entry names a file path in this repository or the monorepo sync record in `docs/apk-port.md`.
A derivation entry states what a Forge source render can supply and what code or an outside source must supply.

## 1. Interface art

Interface art means the pictures on buttons, panels, cards, and slots.
The kit draws most interface frames in CSS today.
Forge renders supply the pictogram icons and the item views.

### Consumers now

- The game HUD draws banners, cards, answer buttons, and pip meters in `src/apk3d/hud/widgets.ts` and `src/apk3d/hud/board.ts`.
- The theme tokens and the shared buttons live in `src/apk3d/hud/theme.css` and `src/apk3d/hud/hud.css`.
- The 2D HUD pieces live in `src/apk3d/view2d/hud2d.ts` and `src/apk3d/view2d/card2d.ts`.
- The app pages in Primary Advantage use the kit icons and slot icons from `demo/public/rpg/kit/icons/` (19 files at this writing).
- The same pages use the item views from `demo/public/rpg/items/` (142 files at this writing).
- The monorepo receives both sets through the skin sync (`docs/apk-port.md:119-125`).

### Forge derivation

- Forge sources can supply front-view pictogram renders of items, equipment, and props.
- `scripts/rpg-skin.ts` already renders these icons at 192 px from the asset sources.
- Forge sources cannot supply button frames, panel frames, or pressed and disabled states.
- CSS owns the frame shape, the nine-slice scaling, and the state colors in `src/apk3d/hud/theme.css`.
- Forge sources cannot supply text or text layout inside an interface picture.

### Owner

Forge owns the icon renders and the kit interface code in `src/apk3d/hud/` and `src/apk3d/view2d/`.
The monorepo owns the app-page CSS that consumes the icons.

### Review checks

- A reviewer checks that each icon reads at 24 px, 32 px, and 48 px.
- A reviewer checks that the icon silhouette matches the source asset in `assets/`.
- A reviewer checks that the alpha edge has no dark fringe and no cut pixels.
- A reviewer checks that the file size stays in the skin pack budget in `scripts/rpg-skin.ts`.
- A reviewer checks that no text sits inside the image.

### License checks

- A Forge render derives from a first-party asset source in `assets/`.
- The skin record in `demo/public/rpg/skin.json` and `out/rpg-skin/checked.json` holds the source revision for each file.
- An outside icon set needs a permitted license from the shared list in the audio section below.

### Proposal: complete the app-page icon set

- Scope: one icon for each `ready` row in `docs/avatar-catalog.tsv` that has no icon in `demo/public/rpg/kit/icons/`.
- The batch also re-renders the 19 current icons at the same size.
- Output: `demo/public/rpg/kit/icons/<id>.webp` through `scripts/rpg-skin.ts`, with the revision record in `out/rpg-skin/checked.json`.
- Done when: every `ready` row has one icon file. Each icon also passes the review checks above, and the skin version rises by the existing rule.
- Size: S. The render path exists and the batch only adds source rows.

## 2. Portraits

A portrait in this category is a flat composition of the avatar or of a character.
The avatar portrait is a stack of 512x512 layers with tint masks.
An NPC portrait in the skin is a still view or a sprite strip, not a layer stack.

### Consumers now

- The phone HUD, the dashboard, the profile page, the shop, and the class list use the avatar portrait (`docs/avatar-system.md:345`).
- The 2D games draw the student's portrait from the layers (`docs/avatar-system.md:406-413`).
- The app pages use the hero portraits and the NPC and boss views from `scripts/rpg-skin.ts`.
- The avatar pack stores the layers in `out/packs/avatar/<version>/portraits/` (`docs/avatar-system.md:244`).

### Forge derivation

- Forge sources supply the full avatar portrait pipeline today.
- `src/avatar-review/portraits.ts` renders each layer at the fixed portrait camera in `PORTRAIT_CAMERA`.
- `scripts/avatar-portraits.ts` writes the color layer and the tint-mask layer for the pack.
- `src/apk3d/avatar/portrait.ts` composes a loadout portrait on the client with no 3D.
- Forge sources cannot supply a speaking portrait with mouth shapes, because no asset source holds mouth-shape poses.
- Forge sources cannot supply a layered portrait for the Riven Lands pack, because that pack has no base character yet.

### Owner

Forge owns the avatar base, the portrait renderer, and the pack script in this repository.
The monorepo owns the pages that display the portraits.

### Review checks

- The reviewer runs `scripts/avatar-portraits.ts --check` and compares each starter set with the 3D render at the portrait camera.
- The reviewer runs the hair check (`scripts/avatar-portraits.ts --hair`) for each capped or tucked hair form.
- A layer passes with zero clipped pixels at the frame edge.
- A layer passes in the size budget: under 48 KB for color and under 24 KB for the mask (`docs/avatar-system.md:244`).
- The reviewer checks the draw order in `PORTRAIT_ORDER` against the worn loadout.

### License checks

- A portrait layer derives from first-party asset sources in `assets/`.
- The pack version record in `src/apk3d/avatar/pack-version.ts` holds the content version for the layers.
- An outside portrait set needs a permitted license and a credit record before it enters a pack.

### Proposal: NPC and boss portrait stills for the app pages

- Scope: two stills (idle and talk) for each of the 5 NPCs and each of the 4 bosses in `scripts/rpg-skin.ts`.
- The stills use the current strip cell size.
- Output: `demo/public/rpg/kit/npc/<npc>-<pose>.webp` and `demo/public/rpg/kit/boss/<boss>-<pose>.webp` through the skin script.
- Done when: all 18 stills exist, each still passes the review checks above, and the pages show the talk pose in the dialogue card.
- Size: M. The strip path exists, but the talk pose needs a pose check per character.

## 3. Layered backgrounds

A layered background is a set of scene renders at different depths.
Each layer scrolls at its own parallax factor in a 2D view.
A single baked background is not a layered background.

### Consumers now

- The 2D pack holds 10 single baked backgrounds in `demo/public/assets/apk/primary-chibi-2d/v1/backgrounds/`.
- `scripts/apk2d-bake.ts` renders each background from the 3D set code of the game.
- `scripts/apk2d-pack.ts` writes the projection to `src/games/<game>/view2d/projection.gen.ts` for each background.
- The host selector shows `backgrounds/monster-encounters.png` behind the selector DOM when WebGL2 is absent (`docs/apk-2d3d-program.md:98-105`).
- The app pages show scene backdrops for 13 places in `demo/public/rpg/backdrops/` (`<place>-d.webp` and `<place>-p.webp`).
- The flight games in family 3 of `docs/apk-2d3d-program.md:164` (dragon-flight, dragon-rider, and the griffin games) scroll the world and need parallax layers.

### Forge derivation

- Forge scene sources in `scenes/maps/` can supply one render per depth layer at a clean camera.
- A layer holds the scene subset that sits at that depth, with alpha outside the subset.
- Forge sources cannot supply a painted sky, clouds, or weather, because no asset source holds those elements as layers.
- Forge sources cannot supply a seamless wrap continuation, because the scene source must author the wrap edge.
- A render cannot supply depth blur or fog, because the runtime applies those effects.

### Owner

Forge owns the scene sources, the bake script, and the 2D pack in this repository.
The monorepo consumes the packed backgrounds through the APK.

### Review checks

- The reviewer checks that the layers register at the shared projection in `background.json`.
- The reviewer checks that the alpha edge of each layer has no cut pixels and no fringe.
- A wrap layer passes a seam check: the left edge pixels match the right edge pixels within the stated tolerance.
- The reviewer checks the first-load size of the game against the budget in `docs/apk3d-cartridge.md` section 7.3.
- The reviewer compares a 2D screenshot at two scroll positions with the 3D scene render.

### License checks

- A layer derives from first-party scene sources in `scenes/maps/` and asset sources in `assets/`.
- The pack record in `demo/public/assets/apk/primary-chibi-2d/v1/pack.json` holds the version for the set.
- An outside background image needs a permitted license and a credit record before it enters a pack.

### Proposal: parallax layers for Dragon Flight

- Scope: three depth layers (far, mid, near) for one game, `dragon-flight`, from its 3D set code.
- Output: `out/apk2d/backgrounds/dragon-flight/layer-far.png`, `layer-mid.png`, and `layer-near.png`, then pack entries `background.dragon-flight-far`, `background.dragon-flight-mid`, and `background.dragon-flight-near` in the 2D pack.
- Done when: the 2D view scrolls the three layers at three parallax factors in a QC screenshot pair. The far layer also passes the seam check.
- Size: M. The bake path exists, but the layer subsets and the wrap edge need new scene work.

## 4. Audio

Audio in this category means short sound effects and ambience loops.
Music has its own section below.
Forge model sources name the events, but no model source holds a sound.

### Consumers now

- The games play sounds by event name through `src/apk3d/audio/bus.ts`, with a synthesized fallback.
- `src/apk3d/audio/chibi.ts` wires the earshot Chibi set from `sounds/chibi/` into the game hosts.
- `src/apk3d/audio/chibi-events.gen.ts` holds the generated event-to-file map.
- The library holds the takes in `audio/<category>/` with one manifest per category in `audio/manifest/`.
- The want list holds 356 rows in `docs/sound-effects-list.tsv`, with a wanted take count per row.
- `scripts/sfx-library.mjs` cuts, levels, and records each take, and `audio/review.tsv` holds the review marks.

### Forge derivation

- Forge sources cannot derive a recorded sound, because the repository holds no audio recording source for effects.
- The catalog families in `docs/fantasy-world-asset-catalog.tsv` supply the category names and the used-by game names for each row.
- The earshot recipes in `sounds/sets/chibi.json` supply the first-party UI set in `sounds/chibi/` (14 files at this writing).
- An outside source must supply every other take.

### Owner

Forge owns the library, the want list, and the library tool in this repository.
An outside source supplies the take files under the license checks below.

### Review checks

- A take passes its length class. The classes are short 0.03 to 1.5 s, medium 0.2 to 4 s, long 0.5 to 12 s, and loop 8 to 90 s.
- A take passes the level rule: -16 dBFS RMS for effects and a peak at -1 dBFS or lower.
- A loop take passes a seam check at the folded head and tail.
- A take passes the rated-G content rule: no spoken words, no gore, and no realistic screams of pain or fear.
- The owner listens to each new take, because the agents choose takes by metadata and probe spans only.

### License checks

- Permitted licenses are CC0, CC-BY 3.0 and 4.0, OGA-BY 3.0 and 4.0, and the bought ElvGames packs under their stated terms.
- NC, ND, SA, GPL, and personal-use licenses are not permitted (owner decision, 2026-10-14).
- Each take needs a manifest row in `audio/manifest/<category>.tsv` with the source entry, the author, and the license.
- `node scripts/sfx-library.mjs credits` writes `audio/CREDITS.md` from the manifests.
- The credit record lives in `audio/CREDITS.md` and states the author, the license, the source URL, and the modification.

### Proposal: close the miss rows in the want list

- Scope: the rows with no take and the rows with fewer takes than wanted in `docs/sound-effects-list.tsv`.
- The count at the 2026-10-14 record in track `audio_sources_expand_20261014` was 89 and 95 rows; the proposal recounts at its start.
- Output: take files in `audio/<category>/`, manifest rows in `audio/manifest/<category>.tsv`, review marks in `audio/review.tsv`, and a regenerated `audio/CREDITS.md`.
- Done when: each P0 row has at least one accepted take or a written reason in the track plan. The credits file then matches the manifests.
- Size: M. The tool path exists; the search and the listening review set the pace.

## 5. Music

Music means the loop themes and the short jingles in the want list.
The music rows are rows 344-357 of `docs/sound-effects-list.tsv` (14 rows).

### Consumers now

- The AudioBus moods `calm`, `battle`, and `boss` are synthesized today in `src/apk3d/audio/bus.ts`.
- The want list names the consumers per row: `rpg-battle` and `monster-encounters` (battle), Guild Mode (boss), and `enchanted-library` and `potion-rush` (calm).
- The want list names the selector and the launcher for `music/title`, and hamlet scenes for `music/town`.
- It also names the dungeon games, the avatar shop, the tavern scenes, the flight games, and the ship scenes for the other rows.
- The library holds 21 music files in `audio/music/` with 21 rows in `audio/manifest/music.tsv`.
- At this writing, `music/battle` holds 2 of 3 wanted takes, `music/calm` holds 2 of 3, and `music/dungeon` holds 1 of 2.

### Forge derivation

- Forge sources cannot derive music, because no asset source holds notes, recordings, or a score.
- A Forge source can supply only the mood name and the consumer game name for a row.
- An outside source must supply every music file, or a composer must compose new files.

### Owner

An outside source owns the music supply for this category.
Forge owns the library rows, the manifest, and the credits record for the accepted files.

### Review checks

- A music take passes the length rule: 20 to 300 s, or 5 to 10 s for a jingle row.
- A music take passes the level rule: -18 dBFS RMS and a peak at -1 dBFS or lower.
- A loop theme passes a seam check at the loop point.
- A take passes the rated-G content rule: no spoken words and no horror-level sounds.
- The owner listens to each new theme before the game hosts use the file.

### License checks

- The permitted license list is the same list as in the audio section above.
- Music files stay in git (owner decision in track `audio_sources_expand_20261014`).
- Each file needs a manifest row in `audio/manifest/music.tsv` with the source entry, the author, and the license.
- The credit record lives in `audio/CREDITS.md`, regenerated by the credits command.

### Proposal: complete the P0 music rows

- Scope: three takes that close the wanted counts for `music/battle`, `music/calm`, and `music/dungeon`.
- Output: three files in `audio/music/` (`battle-3.mp3`, `calm-3.mp3`, `dungeon-2.mp3` under the current naming), three manifest rows, and a regenerated `audio/CREDITS.md`.
- Done when: each P0 row meets the wanted take count in `docs/sound-effects-list.tsv`. Each file also passes the seam check, and the credits file matches the manifest.
- Size: S. The scope is three files, but each file needs a listening review.

## 6. Fonts

The kit uses Fredoka for Latin text and Mitr for Thai text.
The font files are woff2 files with an OFL text beside each family.
No other font family is in the kit at this writing.

### Consumers now

- `src/apk3d/hud/theme.css` declares Fredoka (variable, weight 300 to 700) and Mitr 500 and 600 for the Thai block U+0E00 to U+0E7F.
- The files live in `src/apk3d/hud/fonts/`: `fredoka-latin.woff2`, `mitr-500-thai.woff2`, and `mitr-600-thai.woff2`.
- The 2D HUD uses the same stacks in `src/apk3d/view2d/hud2d.ts` and `src/apk3d/hud/board.ts`.
- The showcase pages hold copies in `src/showcase/fonts/` and `src/showcase/battle/fonts/`.
- The skin copies two woff2 files to `demo/public/rpg/fonts/`: Fredoka from `src/apk3d/hud/fonts/` and Mitr 500 from `src/showcase/battle/fonts/` (`scripts/rpg-skin.ts:150-151`).
- At this writing, `demo/public/rpg/fonts/` holds 2 of the 3 kit woff2 files; the Mitr 600 file is absent there.

### Forge derivation

- Forge sources cannot derive a font, because no asset source holds glyph outlines.
- A render at a fixed size is not a font, because the runtime must shape Thai text at each size from the font file.
- An outside source supplies each font file under the license checks below.
- Subsetting a font to the Latin and Thai ranges is a file preparation step, not a Forge render.

### Owner

The monorepo owns the app theme and the font choice for the Primary Advantage pages.
Forge owns the kit copies in `src/apk3d/hud/fonts/` and the skin copy rule in `scripts/rpg-skin.ts`.

### Review checks

- A reviewer checks that an OFL text file sits beside each woff2 file.
- A reviewer checks that the unicode range covers Latin and the Thai block U+0E00 to U+0E7F.
- A reviewer checks that the declared weights match the weights the CSS uses.
- A reviewer checks that Thai text renders with no fallback glyphs on a device with no system Thai font.
- The Rune Match board re-measures each word after the font loads (`docs/apk3d-cartridge.md:636`).

### License checks

- The SIL Open Font License 1.1 is permitted for Fredoka and Mitr.
- Each copy keeps its OFL text: `OFL-Fredoka.txt` and `OFL-Mitr.txt` in `src/apk3d/hud/fonts/`.
- A new family needs the OFL 1.1 license or a license with the same permissions.
- A proprietary or paid font license needs a money decision before the file enters the repository.
- The license record lives beside the files, one OFL text per family per folder.

### Proposal: one font inventory and one copy rule

- Scope: an inventory of every woff2 copy in `src/apk3d/hud/fonts/`, `src/showcase/fonts/`, `src/showcase/battle/fonts/`, `demo/public/rpg/fonts/`, and `demo/public/assets/`, with the source folder for each copy.
- Output: the inventory table in this document, then one edit to `scripts/rpg-skin.ts` so each skin font copies from the kit folder in `src/apk3d/hud/fonts/`.
- Done when: each copy in the inventory matches the kit file by hash or carries a written reason. An OFL text also sits beside each woff2 file.
- Size: S. The work is a count, a hash check, and one script edit.

## 7. Complete tile contracts

A tile contract states the tile size, the grid, the neighbor scheme, and the file naming.
The 2D pack holds single ground tiles today, but no contract states how the tiles join.
The catalog states that the plan does not assume complete autotile sheets (`docs/fantasy-world-asset-catalog.md:10`).

### Consumers now

- The 2D pack holds single tiles in `demo/public/assets/apk/primary-chibi-2d/v1/props/`: `grass-ground.png`, `forest-ground.png`, `dirt-ground.png`, `farm-field.png`, `floor.png`, and `river-straight.png`, among others.
- `scripts/apk2d-sprites.ts` renders these tiles at the shared 2D camera (45 degrees elevation, 64 px per meter).
- The catalog holds 29 landscape part rows in `docs/fantasy-world-asset-catalog.tsv:35-63`, all at priority P1.
- The 2D arena and scroller views place the tiles: `src/apk3d/view2d/arena.ts` and the Dragon Flight land chunks.
- The seeded map work assembled maps from scene sources in `scenes/maps/` (track `map_variants_randomized_20261003`, archived).

### Forge derivation

- Forge landscape sources can supply a tile render for each part in the scheme at the shared camera.
- A square ground source registers on the tile grid with no gap at the tile edge.
- Forge sources cannot supply the neighbor rule, because the rule is a kit and game decision in code.
- Forge sources cannot supply every diagonal transition, because some transitions need a source shape that the catalog does not hold yet.
- A render cannot guarantee a seamless edge, because the texture paint at the edge decides the seam.

### Owner

Forge owns the landscape sources and the 2D pack in this repository.
The monorepo owns the pack contract consumption in the kit and the games.

### Review checks

- The contract states the tile size in pixels and in meters, and the camera that renders each tile.
- A reviewer checks edge continuity: adjacent tiles share the edge pixels within the stated tolerance.
- A reviewer checks that the part set is complete for the named neighbor scheme.
- A reviewer checks that a test grid of 20 by 20 tiles shows no holes and no see-through corners.
- The reviewer checks the first-load size of the tile set against the game budget in `docs/apk3d-cartridge.md` section 7.3.

### License checks

- A tile derives from a first-party landscape source in `assets/`.
- The pack record in `demo/public/assets/apk/primary-chibi-2d/v1/pack.json` holds the version for the set.
- An outside tile set needs a permitted license and a credit record before it enters a pack.

### Proposal: contract and one pilot terrain

- Scope: the contract table for tile size, grid, neighbor scheme, naming, and seam tolerance.
- The scope also holds one complete terrain set for `grass-ground` under a 13-part scheme.
- The 13 parts are 1 center, 4 edges, 4 outer corners, and 4 inner corners.
- Output: the contract table in this document and 13 renders in `out/apk2d/tiles/grass-ground/`.
- The output also holds pack entries `tile.grass-ground.<part>` in the 2D pack and a seam check script beside `scripts/apk2d-sprites.ts`.
- Done when: the seam check passes for all 13 parts. A 20 by 20 test grid screenshot then shows no holes, and the pack version rises by the existing rule.
- Size: M for the pilot. The full set for all 29 landscape rows is L and needs its own track after the pilot.

## Unresolved decisions

Each decision below has a default that applies now.
The PM can reverse a default that the PM owns.
A decision that needs money, deletion, a new public claim or date, or Thai text goes to Daniel.

1. **Tile neighbor scheme.** Decision: 13-part scheme, the full 47-part scheme, or another named scheme.
   Default: the 13-part scheme for the pilot terrain. Decider: PM.
2. **Tile size and camera.** Decision: keep 64 px per meter at 45 degrees elevation, or set a new tile size.
   Default: keep the current 2D pack camera. Decider: PM.
3. **Parallax factors and wrap layers.** Decision: the scroll factor per layer and the layers that must wrap.
   Default: factors 0.2, 0.5, and 0.8, with a wrap requirement on the far layer only. Decider: PM with the game owner.
4. **Portrait poses for NPCs and bosses.** Decision: idle and talk stills only, or mouth shapes for speaking portraits.
   Default: idle and talk stills only. Decider: PM.
5. **Interface frames.** Decision: CSS frames only, or rendered nine-slice frames from Forge sources.
   Default: CSS frames only; Forge renders supply pictograms. Decider: PM.
6. **Audio sources that need an account.** Decision: use Freesound or another keyed source for takes that no-key sources miss.
   Default: proceed with the no-key permitted sources first, and record a reason for each row that stays empty. Decider: PM; Daniel decides if a paid plan or a paid source enters the proposal.
7. **Music supply.** Decision: library takes only, or commissioned music for a theme.
   Default: library takes only. Decider: PM for library takes; Daniel decides any commission or purchase, because commissioning spends money.
8. **A font for the Riven Lands edition.** Decision: keep Fredoka and Mitr, or add a display family.
   Default: keep Fredoka and Mitr. Decider: PM for an OFL family; Daniel decides any paid font license.
9. **Thai text inside images.** Decision: any Thai string as pixels inside an icon, portrait, or background.
   Default: no Thai text inside images; Thai stays as DOM text in Mitr. Decider: Daniel, under the Thai text gate.
10. **Production order and track creation.** Decision: the order of the seven proposals, and the approval of each separate production track.
    Default order: fonts inventory, audio miss rows, tile pilot, portraits, layered backgrounds, interface icons, and music P0 completion.
    Decider: PM approves each track; Daniel decides only if a proposal needs money, deletion, a new public claim or date, or Thai text.
