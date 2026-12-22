# Riven Lands game set brief (draft)

Status: draft. It comes from the Phase 1 recount of 2026-12-22. It becomes `packs/riven-lands/briefs/game-set.md`.
Track: `riven_game_set_20261009`. The parent deliverable: the Riven Lands treatment of every asset the games and the avatar pack load.

## Scope and counts

- Game rows in the spec: 89 (heroes 7, enemies 5, npcs 4, monsters 5, props 27, architecture 25, nature 15, equipment 1). The table below has one row for each.
- Distinct models loaded by the game manifests today: 99 over 30 manifests.
- 2D sprite pack: 435 files, 32 actor names, 21 presets on 7 actors (adventurer, cleric, ghost, knight, paladin, ranger, wizard).
- Avatar catalog: 165 ready rows. The spec says 142.
- Sunken vault: `scenes/sunken-vault.ts` is present. `vault-places.ts` stays unchanged (`src/games/shared/battle/vault-places.ts`).

## Differences from the spec

The script `recount.mjs` writes these from the sources. Details: `recount-report.md`.

| Item | Spec | Source today | Detail | File |
| --- | --- | --- | --- | --- |
| game rows | 89 | 99 loaded (+13) | the spec lists 86 loaded models and 3 heroes for the 2D pack only. The manifests load 99 distinct models. 13 loaded models are not in the spec: avatar-base, bolt, bookcase, fireball, ghost, hill-slope, rampart, skeleton-mage, soul, specter, stained-glass-window, vial, wraith. The 3 heroes are not loaded, as the spec says. | `src/games/*/manifest.ts` |
| game manifests | 28 | 30 | 30 game manifests declare MODELS_3D. The spec says 28 games. | `src/games/*/manifest.ts` |
| avatar pieces | 142 | 165 | the spec slot table sums to 142 and names 10 slots. The catalog has 165 ready rows. Rows in slots outside the spec table: accessory 10, tool 13. | `docs/avatar-catalog.tsv` |
| 2D pack | no count in the spec | 435 files, 32 actors, 21 presets on 7 actors | the spec names presets only. The pack holds 435 files over 32 actor names and 7 preset actors. | `demo/public/assets/apk/primary-chibi-2d/v1/pack.json` |

Scope note: the spec scope table lists 89 rows. The manifests load 13 models that the table does not list. This draft keeps the 89 requested rows in the main tables. The appendix gives the 13 extra models. A scope decision must say whether they join this track.

## Rules used in the tables

- **Source path:** `assets/<id>.ts`, or `assets/parts/<id>.ts` when the source is a part. Every path in the table exists.
- **Kind:** the `*-kind` part module that the source imports. When the source imports no kind, the cell names its other part modules, or says `own shapes`.
- **Palette:** `recount.mjs` maps each hex color of the source to the nearest named Riven color. It ranks the names by use, keeps up to six, and pads to three with the family default. The named Riven palette: stone-grey (#7d7a72), dark-slate (#3c4248), slate-blue (#4a5560), moss-green (#5a6b45), deep-forest (#39483a), olive (#6b6b45), dried-grass (#8a7a4a), earth-brown (#6b5540), dark-earth (#4a3b2c), clay (#8a5a44), timber (#7a5a3a), dark-timber (#4e3826), bronze (#8a6a3a), dark-bronze (#5e4728), dark-cloth (#33302e), charcoal (#262626), bone (#b5a98a), iron (#5a5a5c), rust (#7a4a34), deep-water (#34495a), burgundy (#5e3434), muted-gold (#9a8a55), pale-linen (#a89a80).
- **Triangle budget:** the triangle count of the built Chibi Quest GLB in `out/<id>/stats.json`. All 89 rows have that file on 2026-12-22. When a build is absent, the builder records the budget from its first fast build before the port, and the review uses that number.
- **Riven reference:** `reference-designs/<folder>` when a folder names the row, else the shared hamlet mockup `docs/hamlet-mockups/riven-lands-v2.png` when `docs/hamlet-mockups/components.tsv` lists the row, else none.

## Characters (21 rows)

| Id | Family | Chibi Quest source | Kind | Palette | Triangle budget |
| --- | --- | --- | --- | --- | ---: |
| adventurer (2D pack only) | heroes | `assets/adventurer.ts` | own shapes (parts: adventurer-lantern, adventurer-map, adventurer-sword) | bone, dark-timber, rust, stone-grey, charcoal, clay | 62,848 |
| cleric | heroes | `assets/cleric.ts` | own shapes (parts: cleric-book, cleric-hammer) | bone, rust, dark-timber, slate-blue, charcoal, muted-gold | 85,058 |
| druid | heroes | `assets/druid.ts` | own shapes (parts: druid-cap, druid-staff) | bone, clay, moss-green, dark-bronze, dark-timber, rust | 76,174 |
| knight | heroes | `assets/knight.ts` | own shapes (parts: knight-helm) | bone, charcoal, clay, muted-gold, rust, dark-slate | 69,744 |
| paladin (2D pack only) | heroes | `assets/paladin.ts` | own shapes (parts: paladin-hammer, paladin-shield) | bone, muted-gold, charcoal, dark-bronze, stone-grey, clay | 54,530 |
| ranger (2D pack only) | heroes | `assets/ranger.ts` | own shapes (parts: ranger-bow) | bone, charcoal, deep-forest, muted-gold, rust, dark-timber | 55,702 |
| wizard | heroes | `assets/wizard.ts` | own shapes (parts: wizard-hat, wizard-staff) | bone, dark-bronze, dark-timber, charcoal, clay, dark-cloth | 64,318 |
| bandit | enemies | `assets/bandit.ts` | own shapes | charcoal, bone, dark-timber, dark-slate, rust, muted-gold | 38,572 |
| goblin-warrior | enemies | `assets/goblin-warrior.ts` | goblin-kind | bronze, clay, muted-gold, stone-grey, bone, burgundy | 30,374 |
| orc-warrior | enemies | `assets/orc-warrior.ts` | own shapes | charcoal, dark-bronze, bone, clay, dark-timber, muted-gold | 74,816 |
| skeleton | enemies | `assets/skeleton.ts` | own shapes | bone, charcoal, clay, rust, dark-slate, dark-timber | 49,384 |
| zombie | enemies | `assets/zombie.ts` | own shapes | bone, muted-gold, stone-grey, charcoal, dried-grass, pale-linen | 32,460 |
| farmer | npcs | `assets/farmer.ts` | own shapes | bone, charcoal, muted-gold, rust, clay, dark-timber | 36,568 |
| guard | npcs | `assets/guard.ts` | own shapes | bone, charcoal, dark-timber, slate-blue, stone-grey, iron | 43,898 |
| innkeeper | npcs | `assets/innkeeper.ts` | own shapes | bone, clay, charcoal, muted-gold, pale-linen, rust | 42,444 |
| villager | npcs | `assets/villager.ts` | own shapes | bone, muted-gold, charcoal, rust, dark-timber, dried-grass | 44,540 |
| dragon-fire | monsters | `assets/dragon-fire.ts` | dragon-kind | muted-gold, bone, clay, dark-cloth, rust | 39,470 |
| giant-bat | monsters | `assets/giant-bat.ts` | bat-kind | muted-gold, bone, iron, burgundy, clay, dark-bronze | 52,352 |
| griffin | monsters | `assets/griffin.ts` | griffin-kind | bone, muted-gold, dark-bronze, pale-linen, rust, slate-blue | 47,860 |
| mimic | monsters | `assets/mimic.ts` | own shapes | bone, muted-gold, charcoal, dark-timber, rust, dark-slate | 40,470 |
| slime | monsters | `assets/slime.ts` | slime-kind | bone, moss-green, dark-slate, iron, muted-gold, rust | 15,431 |

## World assets (68 rows)

| Id | Family | Chibi Quest source | Kind | Palette | Triangle budget | Riven reference |
| --- | --- | --- | --- | --- | ---: | --- |
| apple | props | `assets/apple.ts` | own shapes | clay, dark-bronze, moss-green, bone, muted-gold, pale-linen | 3,104 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| barrel | props | `assets/barrel.ts` | own shapes | bronze, muted-gold, rust, charcoal, dark-slate | 14,796 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| bottle | props | `assets/bottle.ts` | own shapes | bone, burgundy, rust, dark-bronze, charcoal, clay | 1,998 | none |
| brazier | props | `assets/brazier.ts` | own shapes | bronze, muted-gold, bone, dark-slate, charcoal, clay | 6,700 | none |
| bread | props | `assets/bread.ts` | own shapes | bronze, bone, muted-gold, rust | 3,620 | none |
| cauldron | props | `assets/cauldron.ts` | own shapes | muted-gold, charcoal, stone-grey, bone, slate-blue, clay | 3,820 | none |
| chains | props | `assets/chains.ts` | own shapes | stone-grey, dark-cloth, dark-slate, slate-blue, charcoal, deep-water | 8,484 | none |
| chandelier | props | `assets/chandelier.ts` | own shapes | bone, slate-blue, timber | 5,786 | none |
| counter | props | `assets/counter.ts` | own shapes | muted-gold, dark-bronze, dark-timber, bone, bronze, rust | 3,934 | none |
| crate | props | `assets/crate.ts` | own shapes | muted-gold, rust, dark-slate, dark-timber, bone, slate-blue | 5,086 | none |
| fireplace | props | `assets/fireplace.ts` | own shapes | bone, charcoal, bronze, dark-bronze, muted-gold, dark-cloth | 6,300 | none |
| hay-bale | props | `assets/hay-bale.ts` | own shapes | bone, bronze, muted-gold | 1,864 | none |
| pumpkin | props | `assets/pumpkin.ts` | own shapes | moss-green, muted-gold, bone, deep-forest, bronze, rust | 7,046 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| round-table | props | `assets/round-table.ts` | own shapes | clay, muted-gold, bone, dark-timber | 5,500 | none |
| sack | props | `assets/sack.ts` | own shapes | bone, dark-bronze, muted-gold, pale-linen, bronze, dark-timber | 4,286 | none |
| sarcophagus | props | `assets/sarcophagus.ts` | own shapes | slate-blue, stone-grey, charcoal, dark-slate, muted-gold, deep-water | 7,614 | none |
| shelf | props | `assets/shelf.ts` | own shapes | dark-bronze, dark-timber, muted-gold, bone | 1,092 | none |
| stool | props | `assets/stool.ts` | own shapes | clay, muted-gold, bone, dark-timber | 3,600 | none |
| treasure-chest | props | `assets/treasure-chest.ts` | own shapes | charcoal, timber, bronze, dark-slate, dark-timber, muted-gold | 31,530 | none |
| workbench | props | `assets/workbench.ts` | own shapes | bone, clay, muted-gold, slate-blue, dark-slate, bronze | 4,700 | none |
| bone-pile | props | `assets/bone-pile.ts` | own shapes | bone, bronze, charcoal | 2,430 | none |
| campfire-out | props | `assets/campfire-out.ts` | own shapes | bone, stone-grey, dark-cloth, slate-blue, charcoal, iron | 2,700 | none |
| candle-cluster | props | `assets/candle-cluster.ts` | own shapes | bone, muted-gold, slate-blue, stone-grey, charcoal, dark-slate | 2,582 | none |
| gold-pile | props | `assets/gold-pile.ts` | own shapes | bone, bronze, stone-grey, rust | 3,600 | none |
| hanging-cage | props | `assets/hanging-cage.ts` | own shapes | dark-slate, charcoal, clay, stone-grey, dark-timber | 3,400 | none |
| rubble | props | `assets/rubble.ts` | own shapes | stone-grey, slate-blue, dark-slate, deep-water, pale-linen | 2,894 | none |
| torch-sconce | props | `assets/torch-sconce.ts` | own shapes | dark-slate, stone-grey, bronze, charcoal, clay, muted-gold | 2,600 | none |
| altar | architecture | `assets/altar.ts` | own shapes | stone-grey, charcoal, muted-gold, clay, dark-slate, slate-blue | 4,170 | none |
| arch | architecture | `assets/arch.ts` | own shapes | stone-grey, slate-blue, dark-slate, bone, charcoal, deep-water | 2,296 | none |
| barn | architecture | `assets/barn.ts` | own shapes | bone, burgundy, charcoal, clay, muted-gold, rust | 17,480 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| cottage | architecture | `assets/cottage.ts` | own shapes | bone, muted-gold, bronze, clay, dark-slate, dark-timber | 10,734 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| dirt-ground | architecture | `assets/dirt-ground.ts` | own shapes | muted-gold, stone-grey, dark-bronze, dark-timber, bone, clay | 348 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| door | architecture | `assets/door.ts` | own shapes | stone-grey, slate-blue, charcoal, clay, dark-cloth, dark-slate | 4,854 | none |
| farm-field | architecture | `assets/farm-field.ts` | own shapes | dark-bronze, dark-timber, muted-gold, timber, bone, bronze | 11,036 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| fence | architecture | `assets/fence.ts` | own shapes | timber, bone, charcoal | 5,072 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| forest-ground | architecture | `assets/forest-ground.ts` | own shapes | bone, clay, moss-green, dark-bronze, charcoal, dark-timber | 1,890 | none |
| gate | architecture | `assets/gate.ts` | own shapes | stone-grey, charcoal, dark-timber, muted-gold, slate-blue, deep-water | 5,400 | none |
| grass-ground | architecture | `assets/grass-ground.ts` | own shapes | dried-grass, bone, dark-timber, moss-green, pale-linen, rust | 28 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| pillar | architecture | `assets/pillar.ts` | own shapes | stone-grey, slate-blue, dark-slate, bone, deep-forest, deep-water | 1,934 | none |
| plaster-wall | architecture | `assets/plaster-wall.ts` | own shapes | bone, dark-bronze, dark-timber, rust | 5,508 | none |
| river-straight | architecture | `assets/river-straight.ts` | own shapes | bone, dried-grass, earth-brown, moss-green, bronze, dark-timber | 2,574 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| stairs | architecture | `assets/stairs.ts` | own shapes | stone-grey, slate-blue, dark-slate, bone, charcoal, deep-water | 2,984 | none |
| wall-corner | architecture | `assets/wall-corner.ts` | own shapes | stone-grey, slate-blue, dark-slate, deep-water | 2,598 | none |
| well | architecture | `assets/well.ts` | own shapes | charcoal, bone, bronze, clay, dark-timber, rust | 19,366 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| wood-floor | architecture | `assets/wood-floor.ts` | own shapes | dark-timber, muted-gold, bone, clay, charcoal, dark-bronze | 5,522 | none |
| cell-bars | architecture | `assets/cell-bars.ts` | own shapes | dark-slate, slate-blue, stone-grey, clay, bone, charcoal | 4,800 | none |
| floor | architecture | `assets/floor.ts` | own shapes | stone-grey, slate-blue, dark-slate, charcoal, pale-linen | 5,646 | none |
| floor-cracked | architecture | `assets/floor-cracked.ts` | own shapes | charcoal, stone-grey, slate-blue, deep-water, dark-slate, dark-cloth | 1,114 | none |
| plaster-wall-door | architecture | `assets/plaster-wall-door.ts` | own shapes | bone, dark-bronze, clay, dark-timber, muted-gold, slate-blue | 6,344 | none |
| plaster-wall-window | architecture | `assets/plaster-wall-window.ts` | own shapes | bone, charcoal, dark-bronze, dark-slate, dark-timber, rust | 2,766 | none |
| wall | architecture | `assets/wall.ts` | own shapes | stone-grey, slate-blue, bone, dark-cloth, dark-slate, deep-forest | 2,626 | none |
| walkway | architecture | `assets/walkway.ts` | own shapes | charcoal, dark-timber, dark-bronze, deep-forest, rust, bronze | 1,982 | none |
| boulder | nature | `assets/boulder.ts` | own shapes | bone, dried-grass, iron, stone-grey, dark-cloth, moss-green | 7,350 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| bush | nature | `assets/bush.ts` | own shapes | moss-green, deep-forest, bone, muted-gold, stone-grey | 25,618 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| crystal-cluster | nature | `assets/crystal-cluster.ts` | own shapes | stone-grey, bone, dark-slate, deep-water, slate-blue | 1,966 | none |
| dead-tree | nature | `assets/dead-tree.ts` | own shapes | moss-green, clay, muted-gold, bone, dark-bronze, dark-cloth | 2,346 | none |
| fern | nature | `assets/fern.ts` | own shapes | moss-green, muted-gold, dark-cloth, deep-forest | 9,964 | none |
| mushroom | nature | `assets/mushroom.ts` | own shapes | bone, moss-green, muted-gold, clay, deep-forest, bronze | 2,456 | none |
| oak-tree | nature | `assets/oak-tree.ts` | own shapes | deep-forest, moss-green, muted-gold, rust, bronze, bone | 13,656 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| pine-tree | nature | `assets/pine-tree.ts` | own shapes | muted-gold, rust, bone, bronze, deep-forest, charcoal | 33,660 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| rock-cluster | nature | `assets/rock-cluster.ts` | own shapes | moss-green, bone, muted-gold, dark-bronze, deep-forest, iron | 5,594 | none |
| tall-grass | nature | `assets/tall-grass.ts` | own shapes | moss-green, bone, muted-gold, dark-cloth | 2,292 | none |
| wildflowers | nature | `assets/wildflowers.ts` | own shapes | bone, muted-gold, clay, deep-forest, moss-green, dried-grass | 28,780 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |
| ancient-oak | nature | `assets/ancient-oak.ts` | own shapes | moss-green, bone, clay, stone-grey, dark-bronze, deep-forest | 12,200 | none |
| moss-tuft | nature | `assets/moss-tuft.ts` | own shapes | stone-grey, bone, dark-cloth, deep-water | 1,800 | none |
| mushroom-cluster | nature | `assets/mushroom-cluster.ts` | own shapes | slate-blue, stone-grey, deep-forest, pale-linen, bone, dark-slate | 2,850 | none |
| tree-stump | nature | `assets/tree-stump.ts` | own shapes | bone, bronze, clay, dark-bronze, moss-green, dried-grass | 3,978 | none |
| lantern (catalog: equipment/tools and props/furniture) | equipment | `assets/lantern.ts` | own shapes | bone, muted-gold, dark-slate | 6,702 | `docs/hamlet-mockups/riven-lands-v2.png (shared hamlet mockup)` |

## Kinds to port, in build order

1. `humanoid-kind` (`packs/riven-lands/assets/parts/humanoid-kind.ts`): present from `riven_base_character_20261009`. It serves `avatar-base` and the knight.
2. `goblin-kind` (`packs/riven-lands/assets/parts/goblin-kind.ts`): present. It serves `goblin-warrior`. PORTING.md says a later task must change its shapes to match the adult turnaround.
3. `dragon-kind`: for `dragon-fire`. To port.
4. `bat-kind`: for `giant-bat`. To port.
5. `griffin-kind`: for `griffin`. To port.
6. `slime-kind`: for `slime`. To port.

`mimic` imports no kind. It uses its own shapes. The other characters import no kind either. They import equipment part modules and build their figures with own shapes.

## Avatar pieces by slot

The order follows the plan: head, mainhand, offhand, chest, hair, hands, back, feet, waist, shoulders. Slots marked `*` are outside the spec slot table.

| Slot | Ready rows | Ids |
| --- | ---: | --- |
| head | 25 | cloth-hood, leather-cap, circlet, horned-helmet, iron-helmet, steel-helmet, crown, rogue-hood, wizard-hat, witch-hat, bard-hat, duelist-hat, treasure-hunter-hat, explorer-hat, druid-cap, shaman-cap, swashbuckler-bandana, knight-helm, guardian-helm, gladiator-helmet, shield-maiden-helm, dragoon-helm, fighter-cap, spear-warden-crest, spear-warden-helm |
| mainhand | 72 | axe, club, dagger, hand-axe, javelin, mace, quarterstaff, short-sword, shortbow, sickle, sling, spear, throwing-axe, throwing-knife, wand, whip, battle-axe, crossbow, crystal-focus, falchion, flail, katana, long-sword, longbow, morningstar, rapier, ritual-dagger, rune-stone, scimitar, staff, trident, warhammer, glaive, great-axe, greatsword, halberd, heavy-crossbow, magic-scepter, maul, pike, scythe, adventurer-sword, gladiator-sword, rogue-dagger, swashbuckler-dagger, shield-maiden-axe, spear-warden-javelin, mage-wand, apprentice-wand, graveyard-staff, echo-staff, witch-broom, treasure-hunter-whip, fighter-sword, captain-sword, samurai-katana, duelist-rapier, swashbuckler-sabre, barbarian-axe, guardian-hammer, paladin-hammer, wizard-staff, druid-staff, shaman-staff, enchanter-staff, archer-bow, ranger-bow, warrior-sword, cleric-hammer, spear-warden-spear, dragoon-lance, clockwork-soldier-halberd |
| offhand | 26 | buckler, lantern-handheld, round-shield, kite-shield, orb, spellbook, tome, grimoire, tower-shield, fighter-buckler, gladiator-shield, shield-maiden-shield, captain-shield, adventurer-lantern, treasure-hunter-torch, adventurer-map, explorer-map, enchanter-scroll, shaman-feather, witch-potion, skeleton-knight-shield, paladin-shield, mage-spellbook, cleric-book, warlock-book, guardian-shield |
| chest | 5 | leather-armor, studded-leather, chainmail, scale-armor, plate-armor |
| hair | 4 | avatar-hair-swept, avatar-hair-short, avatar-hair-long, avatar-hair-ponytail |
| hands | 3 | bracers, gloves, gauntlets |
| back | 3 | cape, cloak, mantle |
| feet | 2 | boots, greaves |
| waist | 1 | belt |
| shoulders | 1 | shoulder-armor |
| accessory * | 10 * | backpack, belt-pouch, satchel, scabbard, amulet, bracelet, brooch, necklace, pendant, apprentice-glasses |
| tool * | 13 * | compass, drum, fishing-pole, flute, horn, lockpick, map, mining-pick, quiver, scroll, spyglass, lute, bard-lute |

Total: 165 ready rows. The spec table covers 142.

## Review batches

Build order: props, architecture, nature, then the lantern. Each batch has 5 to 12 rows. 8 batches.

| Batch | Family | Rows | Count |
| ---: | --- | --- | ---: |
| 1 | props | apple, barrel, bottle, brazier, bread, cauldron, chains, chandelier, counter, crate, fireplace, hay-bale | 12 |
| 2 | props | pumpkin, round-table, sack, sarcophagus, shelf, stool, treasure-chest, workbench | 8 |
| 3 | props | bone-pile, campfire-out, candle-cluster, gold-pile, hanging-cage, rubble, torch-sconce | 7 |
| 4 | architecture | altar, arch, barn, cottage, dirt-ground, door, farm-field, fence, forest-ground | 9 |
| 5 | architecture | gate, grass-ground, pillar, plaster-wall, river-straight, stairs, wall-corner, well | 8 |
| 6 | architecture | wood-floor, cell-bars, floor, floor-cracked, plaster-wall-door, plaster-wall-window, walkway, wall | 8 |
| 7 | nature | boulder, bush, crystal-cluster, dead-tree, fern, mushroom, oak-tree, pine-tree | 8 |
| 8 | nature + equipment | rock-cluster, tall-grass, wildflowers, ancient-oak, moss-tuft, mushroom-cluster, tree-stump, lantern | 8 |

The equipment family has one row, the lantern. It joins the last nature batch, so that batch has 8 rows. Every other batch holds one family.

## Appendix: models loaded by the manifests outside the spec table

These 13 models appear in `MODELS_3D`. The spec table does not list them.

| Id | Family (catalog) | Chibi Quest source | Kind | Palette | Triangle budget | Loaded by |
| --- | --- | --- | --- | --- | ---: | --- |
| avatar-base | uncatalogued | `assets/avatar-base.ts` | humanoid-kind | bone, stone-grey, clay, dark-bronze, dark-timber, rust | 23,352 | magic-defense, paladins-twin-soul, typing-duel |
| bolt | equipment | `assets/bolt.ts` | own shapes | muted-gold, bone, rust, timber | 2,704 | paladins-twin-soul |
| bookcase | props | `assets/bookcase.ts` | own shapes | clay, dark-bronze, muted-gold, slate-blue, bone, dark-timber | 139,036 | enchanted-library, haunted-library |
| fireball | fx-geometry | `assets/fireball.ts` | own shapes | clay, muted-gold, bone, rust | 9,956 | magic-defense |
| ghost | enemies | `assets/ghost.ts` | spirit-kind | bone, charcoal, timber | 13,450 | enchanted-library, paladins-twin-soul |
| hill-slope | architecture | `assets/hill-slope.ts` | own shapes | bone, dark-timber, moss-green, pale-linen, dark-bronze, iron | 3,114 | magic-defense |
| rampart | architecture | `assets/rampart.ts` | own shapes | bone, clay, stone-grey, dark-bronze, muted-gold, charcoal | 3,604 | magic-defense |
| skeleton-mage | enemies | `assets/skeleton-mage.ts` | own shapes | bone, charcoal, muted-gold, stone-grey, dark-slate, dark-timber | 43,728 | magic-defense |
| soul | uncatalogued | `assets/soul.ts` | own shapes | bone, timber, dark-earth | unbuilt | paladins-twin-soul |
| specter | enemies | `assets/specter.ts` | own shapes | bone, slate-blue, charcoal, dark-cloth, deep-water, stone-grey | 45,884 | paladins-twin-soul |
| stained-glass-window | architecture | `assets/stained-glass-window.ts` | own shapes | bone, slate-blue, clay, dark-cloth, moss-green, muted-gold | 15,804 | paladins-twin-soul |
| vial | props | `assets/vial.ts` | own shapes | bone, charcoal, clay, moss-green, muted-gold, deep-forest | 1,334 | alchemists-synthesis |
| wraith | enemies | `assets/wraith.ts` | own shapes | bone, charcoal, iron, dark-bronze, stone-grey | 36,746 | paladins-twin-soul |
