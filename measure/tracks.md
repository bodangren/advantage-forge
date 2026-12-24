# Project tracks

This registry gives each historical, current, and planned work item one Measure owner.

## Contents

- [Priority order](#priority-order)
- [Foundation and history](#foundation-and-history)
- [Asset production](#asset-production)
- [Games](#games)
- [Riven Lands pack](#riven-lands-pack)
- [Game kit: planned after 22 January 2027](#game-kit-planned-after-22-january-2027)
- [Riven Lands catalog](#riven-lands-catalog)
- [Shelved Tracks](#shelved-tracks)

## Priority order

Shelved 2026-11-27 by the PM board rule (at most 2 tracks In progress). The shelved tracks are under "## Shelved Tracks" and reopen by moving the line back in tracks.md order.

The Blender trial card was shelved on 2026-11-28, resumed the same day after the Storytime l2u2 card was delivered, and closed the same day.

The order of this list is the priority order (Daniel, 2026-11-27). These rows carry the open work now. The rows that moved out keep their QUEUE item on their own line. The item list comes from the retired `QUEUE.md` ([archive](./archive/QUEUE-2026-11-27.md)). The sections below keep their earlier order.

- [x] **Track: Science Advantage P3 Book 1 lesson 1: the 10 look pictures for Workbooks**
  *Link: [./tracks/workbooks_science_p3_l1_pictures_20261205/](./tracks/workbooks_science_p3_l1_pictures_20261205/)*
  *PM request 2026-12-05 14:40 ICT. Light card: one phase, one task per result, the free Forge pipeline only.*

- [ ] **Track: Book 1 art: Math P3/P4, Science P3/P4 and Zhongwen Book 1 student workbooks**
  *Link: [./tracks/book1_art_20261215/](./tracks/book1_art_20261215/)*
  *PM hand-off 2026-12-15 20:15 (Daniel, 2026-12-15). Light card: four phases, the Science photo model bake-off, Lesson 1 art, Lessons 2 to 14 art, and the hand-off with a cap of USD 40.*
  *Status: waits for Workbooks. The look check of the 26 slot pictures is done: 17 pass, 9 fail, no spend (commits `fd5bd472` and `3094b3b0`). The remakes and Lessons 2 to 14 start when Workbooks says that the picture list is final.*

- [~] **Track: SDF follow-ups**
  *Link: [./tracks/sdf_followups_20261224/](./tracks/sdf_followups_20261224/)*
  *Status: the specification is written and waits for its review. Lane: standard. Four open tasks. Each asset whose mesh moves gets a new look review before the merge.*

- [ ] **Track: HUD pulse follow-ups**
  *Link: [./tracks/hud_pulse_followups_20261224/](./tracks/hud_pulse_followups_20261224/)*
  *Status: planned. Four tasks: keep the tap area of a pulsing control still in Dragon Flight, Dragon Rider, Spellweaver's Run, and Potion Rush, and scope the pressed-button layer in `src/apk3d/hud/hud.css` to HUD controls. The lane is not set.*

- [ ] **Track: Lobby hero accessibility state**
  *Link: [./tracks/lobby_hero_aria_20261224/](./tracks/lobby_hero_aria_20261224/)*
  *Status: planned. One task: a hero change in the lobby updates `aria-checked`, not only the highlight (F3 of UX browser review run 16928).*

The scene review cards of 2026-11-29 are closed. The Sprouts classroom, Quest phone light, and scene additions cards moved to the archive.

## Foundation and history

The two history tracks of this section are under "## Shelved Tracks".

## Asset production

## Games

## Riven Lands pack

Execution order. The overview, the decisions, and the dependencies are in [riven-lands-roadmap.md](./riven-lands-roadmap.md).

- [ ] **Track: Riven Lands game set: characters**
  *Link: [./tracks/riven_game_characters_20261224/](./tracks/riven_game_characters_20261224/)*
  *Status: planned (`[ ]`). Body and stance pass. The two new faces pass on branch `riven-characters`, which is not merged.*

- [ ] **Track: Riven Lands game set: avatar pieces**
  *Link: [./tracks/riven_game_avatar_pieces_20261224/](./tracks/riven_game_avatar_pieces_20261224/)*
  *Status: planned (`[ ]`). Some pieces are built and on `master`.*

- [ ] **Track: Riven Lands game set: sunken vault**
  *Link: [./tracks/riven_game_sunken_vault_20261224/](./tracks/riven_game_sunken_vault_20261224/)*
  *Status: planned (`[ ]`).*

- [ ] **Track: Riven Lands game set: world follow-ups**
  *Link: [./tracks/riven_game_world_followups_20261224/](./tracks/riven_game_world_followups_20261224/)*
  *Status: planned (`[ ]`). Three follow-up assets, 13 extra models, and 23 extra avatar rows.*

- [ ] **Track: Riven Lands game skin: model packs, the 2D pack, the avatar pack, and the pack in the launch context**
  *Link: [./tracks/riven_game_skin_20261009/](./tracks/riven_game_skin_20261009/)*
  *Status: parked 2026-12-22 (limit of 2): Phase 1 accepted at 804e340a; Phase 2 starts after the game set.*

- [ ] **Track: Riven Lands base character follow-ups: gate G1, the knight polish, and the open debt**
  *Link: [./tracks/riven_base_followup_20261222/](./tracks/riven_base_followup_20261222/)*
  *Light card: the open rows of the archived base track. The base (6.5) and the goblin warrior (5.0) are below the bar; the game set art round owns their rework. Gate G1 (the design pick): design C, try 1 (PM decision, 2026-12-23); a reversal re-opens the design task.*
  *Status: planned (`[ ]`). Close TD-83 ADV3-F1 before the first shield or weapon port of the game set.*

## Game kit: planned after 22 January 2027

- [ ] **Track: Game kit: the child hears the English after a right answer**
  *Link: [./tracks/game_hear_english_20261223/](./tracks/game_hear_english_20261223/)*
  *Light card. Source: game kit review of 2026-12-23, section 2.5. Status: planned (`[ ]`). Do not start before 22 January 2027.*

- [ ] **Track: Game kit: common tools for words, sentences and results**
  *Link: [./tracks/game_common_tools_20261223/](./tracks/game_common_tools_20261223/)*
  *Light card. Source: game kit review of 2026-12-23, section 3b, part 3. Status: planned (`[ ]`). Do not start before 22 January 2027.*

- [ ] **Track: Game kit: one game shell for both views**
  *Link: [./tracks/game_shell_20261223/](./tracks/game_shell_20261223/)*
  *Light card. Source: game kit review of 2026-12-23, section 3b, part 4. Status: planned (`[ ]`). Do not start before 22 January 2027.*

- [ ] **Track: Game kit: a missed word comes back later**
  *Link: [./tracks/game_missed_word_20261223/](./tracks/game_missed_word_20261223/)*
  *Light card. Source: game kit review of 2026-12-23, section 3b, part 2. Status: planned (`[ ]`). Do not start before 22 January 2027.*

- [ ] **Track: Game kit: help for a child who is stuck**
  *Link: [./tracks/game_stuck_help_20261223/](./tracks/game_stuck_help_20261223/)*
  *Light card. Source: game kit review of 2026-12-23, section 3b, part 1. Status: planned (`[ ]`). Do not start before 22 January 2027.*

- [ ] **Track: Game kit: "Finish now" and a class time**
  *Link: [./tracks/game_finish_now_20261223/](./tracks/game_finish_now_20261223/)*
  *Light card. Source: game kit review of 2026-12-23, section 3b, part 5. Status: planned (`[ ]`). Do not start before 22 January 2027.*

- [ ] **Track: Game kit: a generator for new games**
  *Link: [./tracks/game_generator_20261223/](./tracks/game_generator_20261223/)*
  *Light card. Source: game kit review of 2026-12-23, section 3b, other new parts. Status: planned (`[ ]`). Do not start before 22 January 2027.*

## Riven Lands catalog

- [ ] **Track: Riven Lands heroes: 44 catalog rows outside the game set**
  *Link: [./tracks/riven_heroes_20261009/](./tracks/riven_heroes_20261009/)*

- [ ] **Track: Riven Lands enemies: 64 catalog rows outside the game set**
  *Link: [./tracks/riven_enemies_20261009/](./tracks/riven_enemies_20261009/)*

- [ ] **Track: Riven Lands monsters: 79 catalog rows outside the game set**
  *Link: [./tracks/riven_monsters_20261009/](./tracks/riven_monsters_20261009/)*

- [ ] **Track: Riven Lands NPCs: 110 catalog rows outside the game set**
  *Link: [./tracks/riven_npcs_20261009/](./tracks/riven_npcs_20261009/)*

- [ ] **Track: Riven Lands equipment: 27 catalog rows outside the game set**
  *Link: [./tracks/riven_equipment_20261009/](./tracks/riven_equipment_20261009/)*
  *QUEUE item 7: the first Riven Lands equipment family.*

- [ ] **Track: Riven Lands props: 101 catalog rows outside the game set**
  *Link: [./tracks/riven_props_20261009/](./tracks/riven_props_20261009/)*

- [ ] **Track: Riven Lands architecture: 82 catalog rows outside the game set**
  *Link: [./tracks/riven_architecture_20261009/](./tracks/riven_architecture_20261009/)*

- [ ] **Track: Riven Lands nature: 36 catalog rows outside the game set**
  *Link: [./tracks/riven_nature_20261009/](./tracks/riven_nature_20261009/)*

- [ ] **Track: Riven Lands scenes: the hamlet and the five P0 maps**
  *Link: [./tracks/riven_scenes_20261009/](./tracks/riven_scenes_20261009/)*

- [ ] **Track: Riven Lands wildlife: 63 catalog rows outside the game set**
  *Link: [./tracks/riven_wildlife_20261009/](./tracks/riven_wildlife_20261009/)*

- [ ] **Track: Riven Lands items: 59 catalog rows outside the game set**
  *Link: [./tracks/riven_items_20261009/](./tracks/riven_items_20261009/)*

- [ ] **Track: Riven Lands vehicles: 15 catalog rows outside the game set**
  *Link: [./tracks/riven_vehicles_20261009/](./tracks/riven_vehicles_20261009/)*

- [ ] **Track: Riven Lands effects geometry: 33 catalog rows outside the game set**
  *Link: [./tracks/riven_fx_geometry_20261009/](./tracks/riven_fx_geometry_20261009/)*

- [ ] **Track: A forge render does not overwrite the Vite cache of a running test suite**
  *Link: [./tracks/forge_vite_cache_20261222/](./tracks/forge_vite_cache_20261222/)*
  *Light card. Status: planned (`[ ]`). Until then, export `FORGE_VITE_CACHE="$HOME/.cache/forge-vite"` for forge runs.*

- [ ] **Track: Chibi Quest upkeep: small asset and game improvements on a rotation**
  *Link: [./tracks/chibi_quest_upkeep_20261222/](./tracks/chibi_quest_upkeep_20261222/)*
  *PM to Forge 2026-12-22 (Daniel, 2026-12-22). Light card: a daily top-40 asset pass and a weekly game-audit pass, score-led and capped. After the Book 1 pictures and the open Riven acceptances.*
  *Status: planned (`[ ]`). Never before the Book 1 pictures or the Riven acceptance. The game phase never before the asset list (Task 1).*

## Shelved Tracks

These tracks are not worked now. Their folders stay in `measure/tracks/`.

- [ ] **Track: Complete asset exports and game delivery**
  *Link: [./tracks/asset_delivery_20260928/](./tracks/asset_delivery_20260928/)*
  *Status: shelved, not done (orchestrator 2026-12-06: the second spec review failed with 2 Blockers and 11 Majors, measure/runs/asset_delivery_20260928/spec-review-4b2f05f3.json; the remaining work is bookkeeping with no consumer; TD-04 and TD-10 stay open in tech-debt.md).*

- [ ] **Track: Harden production coordination**
  *Link: [./tracks/asset_production_controls_20260928/](./tracks/asset_production_controls_20260928/)*
  *Status: shelved, not done (orchestrator 2026-12-06: spec review measure/runs/asset_production_controls_20260928/spec-review-71dc9ff6.json found criteria 2 and 4 delivered by later work and criteria 1 and 3 partly delivered; the four open gaps are in TD-06; reopen only if the OpenCode batch pipeline restarts).*

- [ ] **Track: Make monorepo master CI green before the cutover**
  *Link: [./tracks/monorepo_master_ci_20261006/](./tracks/monorepo_master_ci_20261006/)*
  *Status: shelved, not done (orchestrator 2026-12-06: the CI and every fix live in the monorepo, which Forge does not write; the monorepo session owns it through the PM).*

- [ ] **Track: Plan and accept adventure scenes**
  *Link: [./tracks/asset_scenes_adventure_20260928/](./tracks/asset_scenes_adventure_20260928/)*
  *Status: shelved, not done (orchestrator 2026-12-06: 4 of 34 rows accepted; the mausoleum is not accepted at 6.7 because of an asset gap; reopen when a game needs a scene or a pale stone kit exists).*

- [ ] **Track: Explicit state machines: audit the highest-risk flows and fix the top three**
  *Link: [./tracks/explicit_state_machines_20261129/](./tracks/explicit_state_machines_20261129/)*
  *Status: shelved, not done (PM board record 2026-11-30; second review-a remediation failed at branch `explicit-state-machines` SHA `c0f6ad54a0bc0e905d550d146513fe2d80281325`; F2-F6 retained and the round limit stops automatic work). Reopen only on a new PM decision.*
  *Evidence: [ranked audit](./reports/state-machines-2026-11-29.md), d084d825; review paths in the track plan.*

- [ ] **Track: Primary Advantage covers, levels 5 to 9: the layer repair of the fox (r5)**
  *Link: [./tracks/asset_covers_l5_9_layers_r5_20261129/](./tracks/asset_covers_l5_9_layers_r5_20261129/)*
  *Status: shelved, not done (stopped 2026-11-29 by the two-failure rule on Quest 5; 0.444 USD of 1.00 USD spent; reopens on a new method from the PM)*

- [ ] **Track: Chibi Sprouts, release 1 art**
  *Link: [./tracks/asset_chibi_sprouts_r1_20261022/](./tracks/asset_chibi_sprouts_r1_20261022/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*
  *QUEUE item 1: finish the remaining characters of release 1.*

- [ ] **Track: Rebuild Archer's Revenge as an aim and shoot game**
  *Link: [./tracks/game_archers_revenge_rebuild_20261029/](./tracks/game_archers_revenge_rebuild_20261029/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*
  *QUEUE item 3 (A-28): mockup c1 picked by the PM on 2026-11-27; third.*

- [ ] **Track: Rebuild Castle Defense as a tower defense game**
  *Link: [./tracks/game_castle_defense_rebuild_20261029/](./tracks/game_castle_defense_rebuild_20261029/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*
  *QUEUE item 3 (A-28): mockup c2 picked by the PM on 2026-11-27; fourth.*

- [ ] **Track: Rewrite Rune Match as a dual renderer game**
  *Link: [./tracks/game_rune_match_20260928/](./tracks/game_rune_match_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*
  *QUEUE item 4: finish the dual renderer port for the Advantage Play Kit.*

- [ ] **Track: Rewrite Labyrinth Goblin King as a dual renderer game**
  *Link: [./tracks/game_labyrinth_goblin_king_20260928/](./tracks/game_labyrinth_goblin_king_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*
  *QUEUE item 5: finish the dual renderer port.*

- [ ] **Track: Avatar system: fit the remaining equipment and set the GP price of the shop items**
  *Link: [./tracks/avatar_equipment_gp_20261127/](./tracks/avatar_equipment_gp_20261127/)*
  *Status: shelved, not done (fit task done 2026-11-28; price tasks wait for Daniel's price approval).*
  *QUEUE item 6: equipment fit and the GP-price shop items for Primary Advantage.*

- [ ] **Track: Port Devourer Slime to the monorepo**
  *Link: [./tracks/game_devourer_slime_port_20260928/](./tracks/game_devourer_slime_port_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*
  *QUEUE item 8: one of the remaining P0 game ports.*

- [ ] **Track: Port Dragon Flight to the monorepo**
  *Link: [./tracks/game_dragon_flight_port_20260928/](./tracks/game_dragon_flight_port_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*
  *QUEUE item 8: one of the remaining P0 game ports.*

- [ ] **Track: Port Potion Rush to the monorepo**
  *Link: [./tracks/game_potion_rush_port_20260928/](./tracks/game_potion_rush_port_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*
  *QUEUE item 8: one of the remaining P0 game ports.*

- [x] **Track: Rename the repository to advantage-forge and plan the pack layout**
  *Link: [./tracks/repo_rename_advantage_forge_20261002/](./tracks/repo_rename_advantage_forge_20261002/)*
  *Status: completed 2026-12-08 (all 17 tasks done; the link removal is commit 955507ae). Not archived yet.*

- [ ] **Track: Resolve dependency launcher reconciliation**
  *Link: [./tracks/measure_dependency_launcher_20260928/](./tracks/measure_dependency_launcher_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Produce P3 fx-geometry**
  *Link: [./tracks/asset_p3_fx_geometry_20260928/](./tracks/asset_p3_fx_geometry_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*
  *The open tasks stay deferred:backlog.*

- [ ] **Track: Produce P2 npcs**
  *Link: [./tracks/asset_p2_npcs_20260928/](./tracks/asset_p2_npcs_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Produce P2 wildlife**
  *Link: [./tracks/asset_p2_wildlife_20260928/](./tracks/asset_p2_wildlife_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Audit self-graded character ratings**
  *Link: [./tracks/asset_review_audit_20261005/](./tracks/asset_review_audit_20261005/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Restore asset quality gates**
  *Link: [./tracks/asset_quality_20260928/](./tracks/asset_quality_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Plan and accept settlements scenes**
  *Link: [./tracks/asset_scenes_settlements_20260928/](./tracks/asset_scenes_settlements_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Plan and accept wilderness scenes**
  *Link: [./tracks/asset_scenes_wilderness_20260928/](./tracks/asset_scenes_wilderness_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Sound library sources: ElvGames packs, CC-BY sites, and credits**
  *Link: [./tracks/audio_sources_expand_20261014/](./tracks/audio_sources_expand_20261014/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Remove the legacy games from the monorepo**
  *Link: [./tracks/legacy_games_removal_20261006/](./tracks/legacy_games_removal_20261006/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Abyssal Well as a dual renderer game**
  *Link: [./tracks/game_abyssal_well_20260928/](./tracks/game_abyssal_well_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Alchemists Synthesis as a dual renderer game**
  *Link: [./tracks/game_alchemists_synthesis_20260928/](./tracks/game_alchemists_synthesis_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Archers Revenge as a dual renderer game**
  *Link: [./tracks/game_archers_revenge_20260928/](./tracks/game_archers_revenge_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Astral Mage as a dual renderer game**
  *Link: [./tracks/game_astral_mage_20260928/](./tracks/game_astral_mage_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Castle Defense as a dual renderer game**
  *Link: [./tracks/game_castle_defense_20260928/](./tracks/game_castle_defense_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Dragon Rider as a dual renderer game**
  *Link: [./tracks/game_dragon_rider_20260928/](./tracks/game_dragon_rider_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Port Dungeon Liberator to the monorepo**
  *Link: [./tracks/game_dungeon_liberator_port_20260928/](./tracks/game_dungeon_liberator_port_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Enchanted Library as a dual renderer game**
  *Link: [./tracks/game_enchanted_library_20260928/](./tracks/game_enchanted_library_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Griffin Riders Escape as a dual renderer game**
  *Link: [./tracks/game_griffin_riders_escape_20260928/](./tracks/game_griffin_riders_escape_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Griffin Sky Joust as a dual renderer game**
  *Link: [./tracks/game_griffin_sky_joust_20260928/](./tracks/game_griffin_sky_joust_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Gryphon Patrol as a dual renderer game**
  *Link: [./tracks/game_gryphon_patrol_20260928/](./tracks/game_gryphon_patrol_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Haunted Library as a dual renderer game**
  *Link: [./tracks/game_haunted_library_20260928/](./tracks/game_haunted_library_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Port Hero vs. Zombie to the monorepo**
  *Link: [./tracks/game_hero_vs_zombie_port_20260928/](./tracks/game_hero_vs_zombie_port_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Magic Defense as a dual renderer game**
  *Link: [./tracks/game_magic_defense_20260928/](./tracks/game_magic_defense_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Port Monster Encounters to the monorepo**
  *Link: [./tracks/game_monster_encounters_port_20260928/](./tracks/game_monster_encounters_port_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Paladins Twin Soul as a dual renderer game**
  *Link: [./tracks/game_paladins_twin_soul_20260928/](./tracks/game_paladins_twin_soul_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Port the dual renderer into the monorepo**
  *Link: [./tracks/game_platform_port_20260928/](./tracks/game_platform_port_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Realm Carver as a dual renderer game**
  *Link: [./tracks/game_realm_carver_20260928/](./tracks/game_realm_carver_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite RPG Battle as a dual renderer game**
  *Link: [./tracks/game_rpg_battle_20260928/](./tracks/game_rpg_battle_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Rune Forge Chamber as a dual renderer game**
  *Link: [./tracks/game_rune_forge_chamber_20260928/](./tracks/game_rune_forge_chamber_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Shadow Gate Dungeon as a dual renderer game**
  *Link: [./tracks/game_shadow_gate_dungeon_20260928/](./tracks/game_shadow_gate_dungeon_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Sorcerer Ziggurat as a dual renderer game**
  *Link: [./tracks/game_sorcerer_ziggurat_20260928/](./tracks/game_sorcerer_ziggurat_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Spellweavers Run as a dual renderer game**
  *Link: [./tracks/game_spellweavers_run_20260928/](./tracks/game_spellweavers_run_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Storm Castle Tower as a dual renderer game**
  *Link: [./tracks/game_storm_castle_tower_20260928/](./tracks/game_storm_castle_tower_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Rewrite Village Guardian as a dual renderer game**
  *Link: [./tracks/game_village_guardian_20260928/](./tracks/game_village_guardian_20260928/)*
  *Status: shelved, not done (PM 2026-11-27); reopen by moving it back.*

- [ ] **Track: Preset pin gap for Science P3 wrappers**
  *Link: [./tracks/tests_preset_colour_pin_20261216/](./tracks/tests_preset_colour_pin_20261216/)*
  *Light card: one phase, one task per result. `tests/preset-colour.test.ts` fails on the pin file: `science-p3-ben` and `science-p3-lily` are missing from `tests/fixtures/preset-pin.json` (from commit `9af37d95`). Owner: `workbooks_science_p3_l1_pictures_20261205` (reopened Science P3 pictures card).*
  *Status: open. Task: add the two pins, or decide they stay unpinned, and make the test pass. The full suite has no other failing test.*

- [ ] **Track: Typecheck errors of TD-35**
  *Link: [./tracks/typecheck_td35_errors_20261216/](./tracks/typecheck_td35_errors_20261216/)*
  *Light card: one phase, one task per result. `pnpm typecheck` exits 2 with 53 pre-existing errors in 15 files under `assets/` and `tests/` (TD-35, `measure/tech-debt.md`:25).*
  *Status: open. Task: list the 15 files and the 53 errors in the card, group them by cause, and fix them, or record each as accepted.*

- [ ] **Track: GLB color variant export**
  *Link: [./tracks/glb_variant_export_20261224/](./tracks/glb_variant_export_20261224/)*
  *Light card: one phase, one task per result. `toGlb` in `src/gltf.ts` creates `KHRMaterialsVariants`, but its writer registers only `KHRMaterialsEmissiveStrength`. A built GLB may hold no `KHR_materials_variants`. No GLB was inspected.*
  *Status: planned. Task: confirm on one built GLB, register the extension with a test, and record the released files that would change.*

- [ ] **Track: Hero vs. Zombie 2D layout on a phone**
  *Link: [./tracks/game_2d_phone_layout_20261224/](./tracks/game_2d_phone_layout_20261224/)*
  *Light card: one phase, one task per result. Hero vs. Zombie in 2D at 390 x 844 draws a narrow landscape canvas in the middle of the screen. The words and controls are very small. The layout is older than the art change.*
  *Status: planned. No work now.*

## Archived Tracks

- [x] Riven Lands game set, world assets: 68 rows, completed 2026-12-25. The 68 world assets are built and reviewed: 65 pass and 3 (`brazier`, `cauldron`, `fireplace`) are on the world follow-ups card. Final acceptance passed at 0ec41ddf (run 17313). The merge of the world assets is `46d455e8`. The other four game set cards (characters, avatar pieces, sunken vault, world follow-ups) stay open on their own cards. Reviews A, B, and C passed at the final audit. No adversarial pass ran; the standard lane does not require one. The track moves to the archive.
  *Link: [./archive/riven_game_set_20261009/](./archive/riven_game_set_20261009/)*
  *Riven Lands game set, world slice: the 68 world assets, before any other production*

- [x] Sentence panel handoff with the HUD touch fixes, completed 2026-12-24. The handoff of Forge `8ecf630b` holds three kit files and the Haunted Library stylesheet, and it went to the Monorepo session (message `msg_2a883300b0019RznTRvI2nahFh`). The Monorepo apply and the real-phone tap are steps on the Monorepo side and are not done. Forge records the returned commit sha when it arrives. No review ran; this is a light card. The track moves to the archive.
  *Link: [./archive/panel_handoff_touch_fixes_20261224/](./archive/panel_handoff_touch_fixes_20261224/)*
  *Sentence panel handoff with the HUD touch fixes*

- [x] Release of the redrawn marks, completed 2026-12-24. The marks, items, backdrops, the cleric model and sprites, 14 Forge-only sources, and the Primary coin icon were redrawn and released in Forge. Review A round 2 passed (run 16856, at 9c0273dd), Review C passed (run 16805, at bd3f148b), UX browser review round 2 passed (run 16928, at ea32d2d0), and final acceptance passed (run 17006, at 32afc63f). The demo art is published on `gh-pages` (`b7c71ebd`, `ccd6fb02`, `9b17f60e`, `903c39f7`). The live step (website files, screenshots, and the live coin check) moved to the monorepo release card and is not done. No adversarial test ran. The track moves to the archive.
  *Link: [./archive/redrawn_marks_release_20261223/](./archive/redrawn_marks_release_20261223/)*
  *Release of the redrawn marks*

- [x] HUD touch follow-ups, completed 2026-12-24. The 3D HUD buttons answer a tap at any point of the drawn face while the pressed style shows (`6dd912ab`), the sound and story buttons have a 44 px tap area, and the joystick stays still on the sentence panel in 3D and 2D (`6dd912ab`). Final acceptance passed at bc42d9c4 (run 16927); merge `cb978be5`. No adversarial test ran. Two nits are recorded: F1, the `.btn:active::before` rule in `src/apk3d/hud/hud.css:328` reaches host buttons, carried to hud_pulse_followups_20261224; F2, a stale spec sentence, fixed in closeout. The real-phone tap is `deferred:monorepo` and is not done; the live step moves as one line to the monorepo release card. The track moves to the archive.
  *Link: [./archive/hud_touch_followups_20261223/](./archive/hud_touch_followups_20261223/)*
  *HUD touch follow-ups*

- [x] SDF union interior values, completed 2026-12-24. `union()` no longer skips a child whose box holds the point (`23a75556`), and the hard mirror keeps the reflected value on a face (`a7636e1b`). Final acceptance passed at 450879bd (run 16723). Review A failed on two limits that are carried to sdf_followups_20261224 with PM acceptance: F1, child bounds after scale then round, and F2, a face that two touching shapes share. The track moves to the archive.
  *Link: [./archive/sdf_union_interior_20261223/](./archive/sdf_union_interior_20261223/)*
  *SDF union interior values*

- [x] Sorcerer Ziggurat 2D: the Thai line is clear of the word cards, completed 2026-12-23. `sentence_panel_20261223` covers it (merge `086c96d2`). The 2D geometry test passes at 844 x 390 and 390 x 844.
  *Link: [./archive/sorcerer_thai_line_overlap_20261223/](./archive/sorcerer_thai_line_overlap_20261223/)*
  *Sorcerer Ziggurat 2D: the Thai line is clear of the word cards*

- [x] Browser tests close their browser when they end, completed 2026-12-23. Commit `88fca9b6`. The full suite passed at `8f44db18`, and the process check after the runs found no headless Chrome process.
  *Link: [./archive/browser_test_teardown_20261222/](./archive/browser_test_teardown_20261222/)*
  *Browser tests close their browser when they end*

- [x] One sentence panel for all sentence games, completed 2026-12-23. The 18 sentence games use one panel of the shared kit in 3D and 2D: the meaning on top and blanks. Merge `086c96d2`. Final acceptance passed at 32522a9a (run 15861). The touch proof is a tap in phone emulation; the real-phone tap follows the Monorepo port. The open touch findings are on the card hud_touch_followups_20261223. The track moves to the archive.
  *Link: [./archive/sentence_panel_20261223/](./archive/sentence_panel_20261223/)*
  *One sentence panel for all sentence games*

- [x] Riven Lands base character, fit contract, and porting recipe, completed 2026-12-22. Final acceptance passed at 8dfa3db5 (run 14861). The final-acceptance role gate passed on a0d8ac62; its full suite excluded `tests/preset-colour.test.ts`, a known failure of card tests_preset_colour_pin_20261216. Gate G5 did not pass: the knight rates 7.5, the base 6.5, and the goblin warrior 5.0. Gate G1 (the design pick) is pending with Daniel. The open rows are on the card riven_base_followup_20261222 and the game set card. The track moves to the archive.
  *Link: [./archive/riven_base_character_20261009/](./archive/riven_base_character_20261009/)*
  *Riven Lands base character, fit contract, and porting recipe*

- [x] Card2D: keep the action row of an over-tall feedback card reachable on phones, completed 2026-12-21. Fix commit fb543b21 changes `src/apk3d/view2d/card2d.ts`: an `arrange()` redraw while the feedback is open lays out the whole card again, and `fit()` keeps the card bottom inside the canvas. Debt commit 10adac9d resolves TD-87 in the debt archive. Phase acceptance passed at 458ef4b1 (run 13449) and Final acceptance passed at 458ef4b1 (run 13461). The Final acceptance role gate ran the Card2D browser smoke (10 of 10 passed), not the full suite. The full suite at 4b845cad holds two failures of other tracks: `tests/preset-colour.test.ts` and `tests/apk3d/no-unpolyfilled-builtins.test.ts` (Riven `src/equip.ts`). The Nits of the audits stay in the TD-81 row of `measure/tech-debt.md`. TD-93 (the desktop HUD strip over a tall card) stays Open in the TD-12 row and is not part of this track. The track moves to the archive.
  *Link: [./archive/game_card2d_overtall_card_20261219/](./archive/game_card2d_overtall_card_20261219/)*
  *Card2D: keep the action row of an over-tall feedback card reachable on phones*

- [x] Review Thai story content: the Thai gloss review of the four Forge demo packs, the phase gates, and the sentence review, completed 2026-12-19. Final acceptance passed at 403cda4b (run 12423). Phase 3 acceptance passed at e3f34c4b (run 11901) and Phase 4 acceptance at 033d8d91 (run 12411). The plan holds 15 done tasks, each with a commit SHA. The adversarial tests passed: Phase 3 duel tie (both sides pass) and Phase 4 round 2 (run 12352, 23 mutations, 15 gaps closed), with the full suite passing at 033d8d91. The four demo packs read reviewed: true with 99 approved entries, and no Thai text changed. The remaining Thai review of future packs and the late findings TD-88 to TD-97 stay open in TD-12; TD-87 stays in card game_card2d_overtall_card_20261219. The track moves to the archive.
  *Link: [./archive/game_thai_localization_20260928/](./archive/game_thai_localization_20260928/)*
  *Review Thai story content*

- [x] Subject theme art: Math Advantage Tally Town and Zhongwen Advantage Shophouse Lane, completed 2026-12-16. The card delivered 99 files (44 Math, 55 Zhongwen) for USD 1.31 of the USD 15 cap. An independent look check on openai/gpt-6.3-astra#high (run 11576) passed 98 of 99 files; the one fail (the Zhongwen night breakfast-shop backdrop) was remade and passed in run 11586. The track moves to the archive. No final acceptance role ran (light lane).
  *Link: [./archive/subject_theme_art_20261215/](./archive/subject_theme_art_20261215/)*
  *Subject theme art for Math Advantage Tally Town and Zhongwen Advantage Shophouse Lane: characters, wave 1 and wave 2 backdrops, items, and covers inside the Chibi Quest skin*

- [x] Plan deferred Forge capabilities: the scope decisions for LOD, realtime reduction, image projection, blend shapes, engine exporters, and IK, completed 2026-12-05. The plan at `docs/forge-capability-plan.md` (af6275c0) names the code today, the stale claims, the consumers, and one decision per capability. The reduction budget table and the IK README correction are the two build items. LOD and blend shapes wait for reopen triggers. Image projection and engine exporters are dropped. No production track was created. No final acceptance role ran (light lane).
  *Link: [./archive/asset_engine_backlog_20260928/](./archive/asset_engine_backlog_20260928/)*

- [x] Define companion media production: the companion media plan with proposals for interface art, portraits, layered backgrounds, audio, music, fonts, and tile contracts, completed 2026-12-05. The plan at `docs/companion-media-plan.md` (78800ccb) names the consumers, the Forge derivation limit, the owner, the review checks, and the license checks per category. Each category has one bounded proposal with counts, outputs, and a done-when. No production track was created; each proposal waits for an approved separate track. No final acceptance role ran (light lane).
  *Link: [./archive/asset_companion_backlog_20260928/](./archive/asset_companion_backlog_20260928/)*

- [x] Map variants and randomized maps: Piece color variants in maps and seeded randomized maps for the main map types, completed 2026-12-05. The final acceptance at `fafd435b` passed the four phases in one chain. The track seeds labyrinth, village, grove, cave, and tavern, commits the 45 seeded shots under `docs/map-mockups/`, and rebuilds the 109-card review page. The plan holds 53 done tasks, each with a commit SHA or a checkpoint. The open items are debt TD-82.
  *Link: [./archive/map_variants_randomized_20261003/](./archive/map_variants_randomized_20261003/)*
  *Piece color variants in maps and seeded randomized maps for the main map types*


- [x] 2D look and lobby parity: the six heroes, the chosen look, and the still selector backdrop, completed 2026-12-03. The twenty `shownHero` games list six heroes and their preset sheets, the 2D views wear the chosen look, and the no-WebGL2 selector shows a still pack backdrop behind the complete selector DOM. The final acceptance at `c8c02e62` passed all four spec criteria, and the adversarial round killed the mutations M1 to M19 with M15 recorded as a substitution. The plan holds 16 done tasks, each with a commit SHA. The open limits are TD-70 to TD-77: the Potion Rush portrait frame, the accessibility tree, the missing-pack gate, the skin-colour-only champion look, the mid-red gate exception, the role-gate timeout crash, the doctor lifecycle error, and the worktree-only suite failures. The track moves to the archive.
  *Link: [./archive/game_2d_parity_20260928/](./archive/game_2d_parity_20260928/)*
  *Complete 2D look and lobby parity*
- [x] Rebuild Paladin's Twin Soul as a chapel shooter, completed 2026-12-04. Final acceptance passed at 549d874c with both phases accepted. The chapel scene ships with one rules core and a 3D and a 2D view. The open findings moved to debt TD-78; the Phase 1 finding RA-PT-3 closed at TD-80 in the debt archive.
  *Link: [./archive/game_paladins_twin_soul_rebuild_20261029/](./archive/game_paladins_twin_soul_rebuild_20261029/)*
  *Rebuild Paladin's Twin Soul as a shooter in a haunted chapel with its own scene, off the Monster Encounters battle stage and without the battle monsters, with one rules core and a 3D and a 2D view*

- [x] Rebuild Magic Defense as a missile defense game, completed 2026-12-05. Final acceptance passed at 7e51f089 with both phases accepted. The side-view missile defense game ships with one rules core and a 3D and a 2D view. The 17 open Nits moved to debt TD-81.
  *Link: [./archive/game_magic_defense_rebuild_20261029/](./archive/game_magic_defense_rebuild_20261029/)*
  *Rebuild Magic Defense as a side-view missile defense game with its own scene, off the Monster Encounters battle stage, with one rules core and a 3D and a 2D view*

- [x] Typing Duel: a typing game for saved words and sentences, completed 2026-12-10. The Forge build finished its four phases. The PM waived the Phase 4 audit chain and final acceptance on 2026-12-10 12:35, because the shipped code is the monorepo port (PR #26, merge 40f2131) and Forge's copy does not ship. No Phase 4 acceptance or final acceptance result exists. The Thai catalog moved to a monorepo backlog line.
  *Link: [./archive/game_typing_duel_20261009/](./archive/game_typing_duel_20261009/)*
  *Typing Duel: a typing game for saved words and sentences (keyboard and touch)*

- [x] Test drift on master: every failure named, Forge causes fixed, and other owners recorded, completed 2026-11-30. The baseline held 9 failed files and 27 failed tests; the final full suite had 0 failed tests, 3761 passed and 38 skipped of 3799. The fix commits are 4b1b7337 (runner path), 762650a8 (tree hash scope and the two new Quest shelves), and 23d08a5f (named skips and debt rows). Workbooks owns TD-40 (picture list v7, commit 95043edc); the handoff owner owns TD-69 (cover brief moved to _old). TD-54 stays open with an inspection note. No final acceptance role ran (light lane).
  *Link: [./archive/test_drift_master_20261130/](./archive/test_drift_master_20261130/)*

- [x] Scene additions: the Sprouts and Quest places the two scene reviews name, completed 2026-11-30; all three phases merged at 601c1ab3. The Sprouts set gains a pastel sky and weather set, a school gate and bus stop with the built bus at street scale, a school health room, kindergarten zones, and a hand-washing area. The Quest set gains a world map hub, a hero home, a farmyard with the built animals, a healer clinic, and a village green. One sign language now marks entries, exits, and landmarks in every scene; the oak key light turns the crown shadow off the trail; the vault gate frames on entry and the arena rune sits on a quiet sand disc. The shared viewer edits were checked against a before/after Sprouts song still and Quest map render, and neither changed. Focused tests and the typecheck hold at the recorded baseline.
  *Link: [./archive/scene_additions_20261129/](./archive/scene_additions_20261129/)*

- [x] Quest phone light and performance: the quick wins, the low-end preset, and the measure, completed 2026-11-29; all four phases merged at bb541e45. With one measure script, the median map falls from 1,189,984 to 1,062,180 triangles; draws, textures and placements hold at 593, 75 and 213. Runtime draw calls fall from 976 to 355 on market-square and from 1820 to 320 on hamlet. The sky light rises to 1.2 and the sun falls to 2.0 in both light files; 12 day rooms turn bright; flames hold four live lights; rigged character scale is 1.0 in 16 generators; the hamlet apron, arrival, and market vendor are fixed; the dungeon check has no outside figure. The bush, wildflowers, well ring and fence gain 512 px baked atlases at 3,746, 2,442, 3,682 and 1,200 triangles while close-shot meshes stay. Coral-reef, arena, palace and watchtower hold 282, 320, 320 and 320 pieces. The Sprouts classroom result stays unchanged; outdoor songs change. `pnpm test` and `pnpm typecheck` keep unrelated baseline failures.
  *Link: [./archive/quest_phone_light_perf_20261129/](./archive/quest_phone_light_perf_20261129/)*

- [x] Sprouts classroom: the Thai primary classroom and the quick wins, completed 2026-11-29; Phase 1 merged at 9840bbb9 and Phases 2 to 4 at 7087a6b1. The shell kit gives the set louvre windows, two ceiling fans, a whiteboard, child-height desks and chairs, a cork board, the Thai national flag on a pole, and a low shelf. The live bookcase holds 2,020 triangles against 139,036 in the close-shot mesh. The middle aisle stays clear, the phone book-page view frames one desk and a lesson ball, and the report names the 12 song videos; week 1 changes in both cuts and goes to Verbal or Workbooks for re-render. The Thai flag stripe order and proportion still need Daniel's look before a customer-facing render.
  *Link: [./archive/sprouts_classroom_thai_20261129/](./archive/sprouts_classroom_thai_20261129/)*

- [x] Trial: Blender in the asset loop, completed 2026-11-28; the blind look judge gave both arms a mean of 6.67, and the readout recommends a Blender pass as a delivery optimizer only, not for authoring and not for re-unwrap plus re-bake. T7 vendored the Scenario Blender expert family from github.com/scenario-labs/skills at commit 3c4d18cd0be2e5280a5accebfeef9ddc98b9a15b (MIT) and kept it with a narrowed use: run bx_audit.deliverable() as a pre-delivery mesh check next to ./forge inspect. The scenario-blender-blockout skill was dropped, because it needs the Scenario plugin and Creative Units. The three arm A sources stay in assets/ under the bt- prefix.
  *Link: [./archive/asset_blender_trial_20261127/](./archive/asset_blender_trial_20261127/)*

- [x] Adopt Lumina SFX v1.5 as the second sound source, completed 2026-11-28; the skill from github.com/LuminaBench/lumina-sfx at commit 81939e56b880532b2cb094954a50c5aa7a2ea302 installs at project level with `scripts/lumina-setup.sh` and stays out of git, because the Lumina Open Game Audio License 1.0 forbids redistributing the recipes or a set of rendered sounds. The code is MIT. The earshot Chibi set stays the default; Lumina is for Magic Defense spell, impact and shield sounds and for events the earshot set misses. One recipe rendered to a WAV to prove the install.
  *Link: [./archive/adopt_lumina_sfx_20261128/](./archive/adopt_lumina_sfx_20261128/)*

- [x] Chibi Sprouts cast art: the five cut-outs and the 128 px idle sprites, completed 2026-11-28; the cut-outs and the idle sprite sets of Dad, Grandma, Grandpa, Tom and Lily passed the look judge at 7.5 or more, the PM accepted the delivery on the T8 gate record, and the ten delivery files sit in the main checkout out/ tree. The branch chibi-sprouts-cast-art was merged into master and the track moves to the archive.
  *Link: [./archive/chibi_sprouts_cast_art_20261127/](./archive/chibi_sprouts_cast_art_20261127/)*

- [x] Vendor the three.js VFX builder and debug profiler skills, completed 2026-11-28; the two skills from github.com/majidmanzarpour/threejs-game-skills at commit 8cbda8bbfeb9b47b4c683bc32edb9bf04e3e16e2 sit under `.claude/skills/`, each with the MIT licence and a `VENDORED.md` source line, and the Forge device floor. The two generator skills stayed out because they call paid generation services. The safety scan found no network call, no key, no paid service, no install script, and no binary file.
  *Link: [./archive/vendor_threejs_vfx_skills_20261128/](./archive/vendor_threejs_vfx_skills_20261128/)*

- [x] Primary Advantage covers, levels 7 to 9: the 5 re-render pictures, completed 2026-11-28; 5 new pictures for Adventure 7.1, 7.2, 8.1, 8.3, and 9.3 with 15 calls at 0.15 USD of the 0.25 USD stop, no hero face in the title banner zone in any of them, 0 of the 5 passing the head top window of the rule, and the check table and the spend log in `~/Desktop/handoff/levels-5-9-cover-art-rerender-2026-11-28/results/`.
  *Link: [./archive/asset_covers_l5_9_rerender_20261128/](./archive/asset_covers_l5_9_rerender_20261128/)*

- [x] Primary Advantage covers, levels 5 to 9: the headroom for the heroes and its repair, completed 2026-11-29; 9 wide pictures with the hero heads below the title banner at 0.27 USD of the 0.75 USD stop, then the repair of the outer bands and the fox scars at 0.237 USD of the 0.40 USD stop for both jobs, the edge energy of every repaired band now 1.17 to 1.68 of the painting next to it, and the results in `~/Desktop/handoff/levels-5-9-cover-art-headroom-2026-11-28/results/` and `~/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28/results/`.
  *Link: [./archive/asset_covers_l5_9_headroom_20261128/](./archive/asset_covers_l5_9_headroom_20261128/)*

- [x] Storytime Level 2 unit 2: the audit fix pictures, completed 2026-11-28; 27 accepted files of 21 rows for the M-2, M-3, M-4, M-5 and n-3 findings of the print audit, 27 paid calls at 0.27 USD of the 0.75 USD stop, and the manifest, the check table, and the spend log in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27/`.
  *Link: [./archive/asset_storytime_l2u2_audit_fix_20261128/](./archive/asset_storytime_l2u2_audit_fix_20261128/)*

- [x] Primary Advantage covers, levels 5 to 9: the 11 wide pictures, completed 2026-11-28; the 11 pictures of Quest 5 to Adventure 9.3 came from Muse at 1920 x 1280 px, 36 calls at 0.35 USD of the 0.40 USD stop, all 11 pictures pass the 7 checks of the request, and the results, the spend log, and the check table sit in `~/Desktop/handoff/levels-5-9-cover-art-results-2026-11-27/results/`.
  *Link: [./archive/workbooks_covers_l5_9_20261127/](./archive/workbooks_covers_l5_9_20261127/)*

- [x] Sound library: CC0 sound effects and music for the asset catalog and the games, completed 2026-11-27; the library holds the CC0 takes, the sound list, the tool, the review page, the review rounds, and the credits file, and `./measure/generate.sh` and `./measure/doctor.sh` pass at the closeout.
  *Link: [./archive/audio_sfx_library_20261013/](./archive/audio_sfx_library_20261013/)*

- [x] Fill every empty shelf in the games and scene maps, completed 2026-11-19; the empty shelf asset fills the five games and the seven scene maps, the floating items in the inn, school, and archive maps are fixed, the Phase 2 evidence is recorded, and the Green gate passed 240 tests. Archived 2026-11-27 by the PM board cleanup.
  *Link: [./archive/asset_filled_shelves_20261028/](./archive/asset_filled_shelves_20261028/)*

- [x] Chibi Quest battle teaser videos (16:9 and 9:16), completed 2026-11-27; the 45 second teaser was recorded again with the "Chibi Quest" corner badge and the end card "Play it now in Primary Advantage", the owner passed the audio and the Thai check, and both videos are public on YouTube: https://youtu.be/IvmqOZJS3iQ (16:9) and https://youtu.be/DuOicts5Sr4 (9:16 Short). No final acceptance role ran (light lane).
  *Link: [./archive/showcase_battle_teaser_20260930/](./archive/showcase_battle_teaser_20260930/)*
  *Chibi Quest battle teaser videos (16:9 and 9:16)*

- [x] Chibi Sprouts cast on the Kim base: Dad, Grandma, Grandpa, Tom and Lily, completed 2026-11-27; five Kim-base assets with one proportion pin and one look judge per character, the cast sheet, and PM acceptance of the cast on 2026-11-27. Phases 1 to 4 each hold a phase acceptance record and no final acceptance role ran (light lane). The PM granted a main-checkout test exception: 18 of 119 cast tests need git-ignored out/ inputs that exist only in the worktree forge-worktrees/sprouts-cast, where all 119 pass. Open items: TD-57 to TD-62, TD-66 to TD-68.
  *Link: [./archive/chibi_sprouts_cast_20261125/](./archive/chibi_sprouts_cast_20261125/)*
  *Finish the Chibi Sprouts release 1 cast on the approved Kim base: Dad, Grandma and Grandpa as adult variants, and Tom and Lily on a new child base, with one proportion pin and one independent look judge per character, and no customer-facing claim*

- [x] Chibi Sprouts redesign: new adult base on Teacher Kim, with Mom as the first trial, completed 2026-11-26; one SDF adult base on Kim's measured proportions, the Mom asset, a numeric proportion check, a song cut-out and a 128 px idle sprite, delivered after PM approval at T12. The two final acceptance records (7478b2af, cae3bdb1) read fail; the PM waived findings F1, F2 and F4 on 2026-11-26 and F3 was fixed in 8e002724, so no final acceptance record reads pass. Open items: TD-51, TD-52, TD-54, TD-55, TD-56. The cast track chibi_sprouts_cast_20261125 builds on this base.
  *Link: [./archive/chibi_sprouts_redesign_20261123/](./archive/chibi_sprouts_redesign_20261123/)*
  *Chibi Sprouts redesign: one new SDF adult base on Teacher Kim's measured proportions, with Mom as the first trial, a numeric proportion check over a level orthographic render, an independent look judge, and a PM stop before the song cut-out and the 128 px sprite*

- [x] Old-browser built-ins: every game and the host run on iOS 15.0+ and WebView 80+, completed 2026-11-23; 35 structuredClone calls, 8 array .at( calls, and 1 findLastIndex call replaced by local helpers, the committed scanner widened to src/, and a browser check with four built-ins deleted. Final acceptance PASS at 6dc919b5 with audited_head_sha equal to the pre-closeout HEAD; Phase 1 and Phase 2 accepted at 80ff5717, Phase 3 at 9e406e8c, and Phase 4 at 6dc919b5. The three-file gate (23 tests), the project gate (3397 passed, 10 skipped), and the browser check pass. Scope caveat: every game core and the host run without the four built-ins on iOS 15.0+ and WebView 80+; three 3D views use Element.replaceChildren (Chrome 86): WebView 80 to 85 would fail there; recorded as TD-50. TD-45 is fixed in Forge only and moved to the tech-debt archive; TD-47 and TD-49 stay open. T9 closeout stays deferred with SHA fc8e728e. No owner-acceptance or monorepo-sync claim is made.
  *Link: [./archive/old_browser_builtins_20261122/](./archive/old_browser_builtins_20261122/)*
  *Every game and the host run on iOS 15.0+ and WebView 80+: one local deep-copy helper replaces structuredClone, index math replaces Array.prototype.at and findLastIndex, and the committed scan of tests/apk3d/no-unpolyfilled-builtins.test.ts widens to src/ and fails on any ES2022+ built-in that the demo build does not polyfill*

- [x] Sound in the games: library takes for the game events, completed 2026-11-23; 31 game events map to the earshot Chibi set, with Ogg and MP3 per-browser choice, a synth fallback, preload wiring in 29 hosts, and a 17-file PM hand-off folder. Final acceptance PASS at 4aea1282; its audited_head_sha is an ancestor of the pre-closeout HEAD and no audio product path changed after the audit. adversarial-p5-4aea128 PASS; earlier adversarial rounds are superseded. The 20-file audio suite (231 tests) and the 14 hand-off checksums pass. Phase 6 T9 credits stays deferred by decision with deferral SHA 03bdf3e5. Open items carried to the PM: TD-44, TD-45 (fixed in Forge by old_browser_builtins_20261122, archived 2026-11-23; Forge only until the next sync), TD-46, TD-48, and the hand-off folder awaiting a dated PM answer. No owner-acceptance or full-suite claim is made.
  *Link: [./archive/audio_game_integration_20261014/](./archive/audio_game_integration_20261014/)*
  *Sound in the games: play the earshot Chibi sound set first for the game events, with an MP3 copy and a per-browser format choice, and the synthesized sounds as the fallback; approved library takes replace set files later*

- [x] Author game sound sets with earshot, completed 2026-11-21; pinned earshot at commit 7a7f7c5c and delivered seven 48 kHz Ogg files for the chibi set with a wrapper and tests. Final acceptance PASS at 5e6c7780 with audited_head_sha equal to the pre-closeout HEAD. The combined sound-set suite passed 86 of 86 tests at closeout; adversarial-abffa89 PASS and the earlier adversarial-7fbf58b fail was superseded. No full-suite or owner-acceptance claim is made. The venv, scratch render, doctor, and generated-facts checks all pass at closeout. Carried nits TD-41 (unpinned transitive pip dependencies) and TD-42 (venv removed before each interpreter attempt) stay open; the PROJECT_* and test gate commands were supplied per run by the orchestrator because gates.json holds only GENERATED_CHECK_COMMAND.
  *Link: [./archive/chore_earshot_sounds_20261121/](./archive/chore_earshot_sounds_20261121/)*
  *Pin earshot and add a wrapper that renders named game sound sets as 48 kHz Ogg files, with the first set for the Chibi games*

- [x] Refresh dependencies after the vulnerability audit, completed 2026-11-21; direct packages and the lockfile refreshed, a fail-closed audit gate added, and the two audit-gate suites pass 30 of 30 at final acceptance 2b22d9e1; audit findings fell from 0 critical / 4 high / 6 moderate / 1 low to 0/0/0/0; TypeScript 7.0.2 deferred; 38 tsc errors and 9 failed tests stay as pre-existing debt TD-35..TD-40.
  *Link: [./archive/chore_dependency_refresh_20261121/](./archive/chore_dependency_refresh_20261121/)*
  *Refresh dependencies after the vulnerability audit*

- [x] Plan and accept civic scenes, completed 2026-11-19; 30 civic P2 maps inventoried, independently judged at the 7.0 bar, the mill reworked and rerated, and all 30 TSV rows accepted; final acceptance PASS at 3e90457f
  *Link: [./archive/asset_scenes_civic_20260928/](./archive/asset_scenes_civic_20260928/)*
  *Plan and accept civic scenes*

- [x] Trial Hy4 Flash as the maker of simple 3D assets, completed 2026-11-18; 3 bathhouse props, each made twice from one brief, blind judge with vision, and a promotion of the winning arm; Hy4 won 2 of 3 assets under the default size ruling; spend 0 USD
  *Link: [./archive/asset_hy4_maker_trial_20261116/](./archive/asset_hy4_maker_trial_20261116/)*
  *Trial of opencode/hy4-flash-free as the maker of simple 3D asset files: 3 bathhouse props, each made twice from one brief, blind judge with vision, and a promotion of the winning arm*

- [x] Storytime Level 2 unit 2 run tooling (unpaid), completed 2026-11-08; Storytime Level 2 unit 2 run tooling (unpaid): the unit 2 guard entry with an empty cap, the judge batch unit 2 option, the unit 2 delivery writer, and the fix to the animal line-art sentence; spend 0 USD
  *Link: [./archive/asset_storytime_l2_unit2_tooling_20261108/](./archive/asset_storytime_l2_unit2_tooling_20261108/)*
  *Storytime Level 2 unit 2 run tooling (unpaid): the unit 2 guard entry with an empty cap, the judge batch unit 2 option, the unit 2 delivery writer, and the fix to the animal line-art sentence; spend 0 USD*

- [x] Storytime Level 2 unit 2 picture prep (unpaid), completed 2026-11-08; one Muse spec for each of the 229 unit 2 rows (unit 1 look, hair and clothes only), the element map, 10 new element sheet specs with 13 reused Forge element views and 24 reused unit 1 element files, and a hand-off folder with a prompt list, specs, and a MANIFEST with checksums; spend 0 USD
  *Link: [./archive/asset_storytime_l2_unit2_prep_20261108/](./archive/asset_storytime_l2_unit2_prep_20261108/)*
  *Storytime Level 2 unit 2 picture prep (unpaid): one Muse spec for each of the 229 unit 2 rows (unit 1 look, hair and clothes only), the element map, 10 new element sheet specs with 13 reused Forge element views and 24 reused unit 1 element files, and a hand-off folder with a prompt list, specs, and a MANIFEST with checksums; spend 0 USD*

- [x] Storytime Level 2 unit 2 paid pictures, completed 2026-11-09; 220 of 229 book rows (440 files) and 18 of 18 app family words delivered with Sonnet judge evidence (model evidence, not acceptance); 9 book rows wait for a PM decision; spend 4.50 USD (book 4.32, app 0.18).
  *Link: [./archive/asset_storytime_l2_unit2_pictures_20261108/](./archive/asset_storytime_l2_unit2_pictures_20261108/)*
  *Storytime Level 2 unit 2 paid pictures: 182 new book rows and 10 element sheets (expected 14.66 USD, stop 18.33 USD) and 18 app family words (expected 0.23 USD, stop 0.29 USD) with Muse, the frozen Sonnet judge, and two hand-off folders*

- [x] Storytime Level 2 unit 2 picture retries and the teacher cover front art, completed 2026-11-11; 4 of the 9 retried rows passed and were delivered in retry1 after 1 extra try each under the guard exception (cap 0.15 USD), the 9 version repairs give manifest version 1 with v1 pixels, 4 card line-art jobs delivered with line-width exceptions, the Teacher Book cover front art delivered (stop 0.10 USD), and the hat-pip line try 3 re-run (passes the 12 px gate, fails both judges; no delivery job); 228 of 229 unit 2 rows have a delivery job; Sonnet judge evidence (model evidence, not acceptance); spend 0.17 USD (item a 0.11, cover 0.06).
  *Link: [./archive/asset_storytime_l2_retries_cover_20261110/](./archive/asset_storytime_l2_retries_cover_20261110/)*
  *Storytime Level 2 unit 2 picture retries and the teacher cover front art: one extra try for 9 unit 2 book rows under a written guard exception (cap 0.15 USD) and one color front picture for the Teacher Book cover (stop 0.10 USD), with Muse, the frozen Sonnet judge, a retry delivery folder, and two hand-off folders*

- [x] Storytime Level 2 unit 2 look1: hat-pip owner job and the t-shirt redo, completed 2026-11-11; the hat-pip row is delivered on Daniel's words "Hat-pip image passes"; the T-shirt redo (color m2, line try 3) passed the frozen judge and the action check (model evidence, not acceptance); 2 Muse calls, 0.02 USD of the 0.10 USD stop.
  *Link: [./archive/asset_storytime_l2u2_look1_20261111/](./archive/asset_storytime_l2u2_look1_20261111/)*
  *Storytime Level 2 unit 2 look1: a hat-pip delivery job on Daniel's words (0 USD) and the redo of the "Put on your T-shirt" picture with Muse (stop 0.10 USD), with the frozen Sonnet judge plus an action check, a new delivery folder, and a new hand-off folder*

- [x] Storytime Level 2 card line-art retry (ham and family), completed 2026-11-07; family line art delivered (try 4, 12 px) with Sonnet judge evidence (model evidence, not acceptance); ham line art failed after 2 more tries, best try named, ham color file added for the greyscale fallback; spend 0.03 USD.
  *Link: [./archive/asset_storytime_l2_card_line_retry_20261107/](./archive/asset_storytime_l2_card_line_retry_20261107/)*

- [x] Storytime Level 2 family-word pictures (19 words), completed 2026-11-07; 19 of 19 color pictures delivered with Sonnet judge evidence (model evidence, not acceptance); delivered, awaiting Daniel's look on 11-16; spend 0.21 USD.
  *Link: [./archive/asset_storytime_l2_family_words_20261107/](./archive/asset_storytime_l2_family_words_20261107/)*

- [x] Storytime Level 2 card pictures (31 cards), completed 2026-11-06; 29 of 31 cards delivered (58 files) with Sonnet judge evidence (model evidence, not acceptance); delivered, awaiting Workbooks check; the ham and family line art failed after 3 tries; spend 0.74 USD.
  *Link: [./archive/asset_storytime_l2_cards_20261106/](./archive/asset_storytime_l2_cards_20261106/)*

- [x] Storytime Level 2 unit 1 book pictures and cover render, completed 2026-11-05; weeks 1 to 7 and the cover delivered and person-reviewed by Daniel; the 24 A-48 restart pictures (including week 8) delivered with Sonnet judge evidence (model evidence, not acceptance); restart spend 0.57 USD.
  *Link: [./archive/asset_storytime_l2_unit1_pictures_20261025/](./archive/asset_storytime_l2_unit1_pictures_20261025/)*

- [x] Game page dev server: serve the test story fixtures, completed 2026-10-21
  *Link: [./archive/qc_story_fixture_serve_20261021/](./archive/qc_story_fixture_serve_20261021/)*
  *Game page dev server: serve the test story fixtures*

- [x] Game XP: the end card shows the XP that the server awards, and no game shows XP, completed 2026-10-21
  *Link: [./archive/game_xp_end_card_20261020/](./archive/game_xp_end_card_20261020/)*
  *Game XP: the end card shows the XP that the server awards, and no game shows XP*

- [x] Avatar pack and RPG skin: an identical rebuild keeps its version, completed 2026-10-21
  *Link: [./archive/apk_skin_identical_rebuild_20261021/](./archive/apk_skin_identical_rebuild_20261021/)*
  *Avatar pack and RPG skin: an identical rebuild keeps its version*

- [x] Monorepo sync workflow: handoff, delivery, and record of Forge changes, completed 2026-10-20
  *Link: [./archive/apk_monorepo_sync_workflow_20261020/](./archive/apk_monorepo_sync_workflow_20261020/)*
  *Monorepo sync workflow: handoff, delivery, and record of Forge changes*

- [x] Compare six parallel Haiku 5.5 agents, one Sonnet high agent, and the orchestrator on one NPC (baker), completed 2026-10-09
  *Link: [./archive/asset_p2_npc_haiku_trial_20261009/](./archive/asset_p2_npc_haiku_trial_20261009/)*
  *Compare six parallel Haiku 5.5 agents, one Sonnet high agent, and the orchestrator on one NPC (baker)*

- [x] The three reward emblems become avatar pieces (reward-only), with a content-based avatar pack version (TD-24), completed 2026-10-06
  *Link: [./archive/avatar_reward_pieces_20261006/](./archive/avatar_reward_pieces_20261006/)*
  *The three reward emblems become avatar pieces (reward-only), with a content-based avatar pack version (TD-24)*

- [x] The student's avatar replaces the fixed hero in the games (3D: the composed avatar; 2D: the portrait), completed 2026-10-06
  *Link: [./archive/avatar_in_games_20261006/](./archive/avatar_in_games_20261006/)*
  *The student's avatar replaces the fixed hero in the games (3D: the composed avatar; 2D: the portrait)*

- [x] Release APK packs and games to the monorepo, completed 2026-10-06
  *Link: [./archive/apk_pack_release_20261006/](./archive/apk_pack_release_20261006/)*
  *Release APK packs and games to the monorepo*

- [x] Generate and validate model packs, completed 2026-10-04
  *Link: [./archive/game_model_packs_20260928/](./archive/game_model_packs_20260928/)*
  *Generate and validate model packs*

- [x] The griffin replaces the tinted fire dragon as the mount of the three griffin games, completed 2026-10-04
  *Link: [./archive/game_griffin_mount_20261004/](./archive/game_griffin_mount_20261004/)*
  *The griffin replaces the tinted fire dragon as the mount of the three griffin games*

- [x] Games read the student's saved vocabulary and sentences, chosen by memory state, instead of fixed stories, completed 2026-10-04
  *Link: [./archive/game_flashcard_input_20261004/](./archive/game_flashcard_input_20261004/)*
  *Games read the student's saved vocabulary and sentences, chosen by memory state, instead of fixed stories*

- [x] Migrate project management to Measure, completed 2026-10-02
  *Link: [./archive/measure_migration_20260928/](./archive/measure_migration_20260928/)*
  *Migrate project management to Measure*

- [x] History: Deliver the six 3D game cartridges, completed 2026-10-02
  *Link: [./archive/history_six_games_20260928/](./archive/history_six_games_20260928/)*
  *History: Deliver the six 3D game cartridges*

- [x] History: Add color variants and shared sprite output, completed 2026-10-02
  *Link: [./archive/history_recolors_sprites_20260928/](./archive/history_recolors_sprites_20260928/)*
  *History: Add color variants and shared sprite output*

- [x] History: Rebuild Forge as a code-first SDF asset engine, completed 2026-10-02
  *Link: [./archive/history_forge_engine_20260928/](./archive/history_forge_engine_20260928/)*
  *History: Rebuild Forge as a code-first SDF asset engine*

- [x] History: Build reusable scene kits and environment layouts, completed 2026-10-02
  *Link: [./archive/history_environment_kits_20260928/](./archive/history_environment_kits_20260928/)*
  *History: Build reusable scene kits and environment layouts*

- [x] History: Add the Phaser fallback and dual renderer platform, completed 2026-10-02
  *Link: [./archive/history_dual_renderer_20260928/](./archive/history_dual_renderer_20260928/)*
  *History: Add the Phaser fallback and dual renderer platform*

- [x] History: Deliver the reading game demo and story loop, completed 2026-10-02
  *Link: [./archive/history_demo_story_game_20260928/](./archive/history_demo_story_game_20260928/)*
  *History: Deliver the reading game demo and story loop*

- [x] History: Rebuild the chibi character and creature cast, completed 2026-10-02
  *Link: [./archive/history_character_cast_20260928/](./archive/history_character_cast_20260928/)*
  *History: Rebuild the chibi character and creature cast*

- [x] History: Build the Forge Bench trial and review system, completed 2026-10-02
  *Link: [./archive/history_bench_trials_20260928/](./archive/history_bench_trials_20260928/)*
  *History: Build the Forge Bench trial and review system*

- [x] History: Expand the reusable fantasy asset catalog, completed 2026-10-02
  *Link: [./archive/history_asset_catalog_20260928/](./archive/history_asset_catalog_20260928/)*
  *History: Expand the reusable fantasy asset catalog*

- [x] History: Build the local APK 3D cartridge platform, completed 2026-10-02
  *Link: [./archive/history_apk3d_platform_20260928/](./archive/history_apk3d_platform_20260928/)*
  *History: Build the local APK 3D cartridge platform*

- [x] History: Add rigging, animation, and clearance checks, completed 2026-10-02
  *Link: [./archive/history_animation_clearance_20260928/](./archive/history_animation_clearance_20260928/)*
  *History: Add rigging, animation, and clearance checks*

- [x] Produce P3 vehicles, completed 2026-10-02
  *Link: [./archive/asset_p3_vehicles_20260928/](./archive/asset_p3_vehicles_20260928/)*
  *Produce P3 vehicles*

- [x] Produce P2 items, completed 2026-10-02
  *Link: [./archive/asset_p2_items_20260928/](./archive/asset_p2_items_20260928/)*
  *Produce P2 items*

- [x] Complete P1 props, completed 2026-10-02
  *Link: [./archive/asset_p1_props_20260928/](./archive/asset_p1_props_20260928/)*
  *Complete P1 props*

- [x] Complete P1 equipment, completed 2026-10-02
  *Link: [./archive/asset_p1_equipment_20260928/](./archive/asset_p1_equipment_20260928/)*
  *Complete P1 equipment*

- [x] Complete every P0 and P1 asset row and the five P0 maps with Sonnet 5.5 agents, then report the P2 status, completed 2026-10-02
  *Link: [./archive/asset_p0p1_completion_20261002/](./archive/asset_p0p1_completion_20261002/)*
  *Complete every P0 and P1 asset row and the five P0 maps with Sonnet 5.5 agents, then report the P2 status*

- [x] Close the remaining P0 and P1 rows below their bars, and the deferred assets, completed 2026-10-02
  *Link: [./archive/asset_p0p1_closeout_20261002/](./archive/asset_p0p1_closeout_20261002/)*
  *Close the remaining P0 and P1 rows below their bars, and the deferred assets*

- [x] Accept the P0 asset set, completed 2026-10-02
  *Link: [./archive/asset_p0_acceptance_20260928/](./archive/asset_p0_acceptance_20260928/)*
  *Accept the P0 asset set*
- [x] Produce P2 monsters, completed 2026-10-05
  *Link: [./archive/asset_p2_monsters_20260928/](./archive/asset_p2_monsters_20260928/)*
  *Produce P2 monsters*

- [x] Player avatar system: base, equipment fit, pack, composer, completed 2026-10-04
  *Link: [./archive/avatar_system_20261001/](./archive/avatar_system_20261001/)*
  *Player avatar system: avatar base, equipment fit and declaration, avatar pack, portraits, composer*

- [x] Complete P1 structures, completed 2026-10-02
  *Link: [./archive/asset_p1_architecture_20260928/](./archive/asset_p1_architecture_20260928/)*
  *Complete P1 structures*

- [x] Complete P1 enemies, completed 2026-10-02
  *Link: [./archive/asset_p1_enemies_20260928/](./archive/asset_p1_enemies_20260928/)*
  *Complete P1 enemies*

- [x] Complete P1 nature, completed 2026-10-02
  *Link: [./archive/asset_p1_nature_20260928/](./archive/asset_p1_nature_20260928/)*
  *Complete P1 nature*

- [x] Complete P1 heroes, completed 2026-10-01
  *Link: [./archive/asset_p1_heroes_20260928/](./archive/asset_p1_heroes_20260928/)*
  *Complete P1 heroes*

- [x] Reusable equipment parts, completed 2026-10-01
  *Link: [./archive/asset_equipment_parts_20260930/](./archive/asset_equipment_parts_20260930/)*
  *Reusable equipment parts for catalog assets and avatar swaps*

- [x] Bring P0 and P1 world assets to their bars, completed 2026-10-01
  *Link: [./archive/asset_world_catchup_20261001/](./archive/asset_world_catchup_20261001/)*
  *Bring P0 and P1 world assets to their bars, game-used first*

- [x] Storytime Level 2 unit 2: line art for the 14 card pictures (r2) and 3 v4 audit pictures (r3), completed 2026-11-29; 14 of 14 line files accepted on attempt 1 and 6 of 6 r3 files accepted (skirt color on attempt 2 after a mirror fix), 21 paid calls at 0.21 USD (r2 0.14, r3 0.07) of the 0.48 USD combined stop, family total 0.48 USD of the 0.75 USD stop, and the manifests, the check tables, and the spend logs in `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-r2-2026-11-28/` and `~/Desktop/handoff/storytime-l2u2-audit-fix-pictures-r3-2026-11-29/`.
  *Link: [./archive/asset_storytime_l2u2_lineart_r2_20261129/](./archive/asset_storytime_l2u2_lineart_r2_20261129/)*

- [x] Re-pin the Storytime L2 picture list from Workbooks v4 to v7 and repoint the cover brief test to its _old folder, completed 2026-12-02; the code and test pins moved from v4 (196 rows, SHA 6d05dfc5...) to v7 (227 rows, SHA ba3956fc...), CS6 passes against the _old brief folder, the book-pictures file passes 142 of 142 with no skip, and TD-40 and TD-69 are closed.
  *Link: [./archive/storytime_picture_list_v7_20261202/](./archive/storytime_picture_list_v7_20261202/)*

- [x] Riven Lands pack layout stage 1: packs/riven-lands and the --pack option, completed 2026-12-08, archived 2026-12-09. The final acceptance at `806c4f83` passed the three phases in one chain. The track adds the pack resolver, the `--pack` option, `packs/riven-lands/`, the pack key in the scope tables, and `docs/pack-layout.md`. The plan holds 23 done tasks. The open items are debt TD-83 (the ratings writer lock and the strict-child guard gap F11) and TD-35. The Typing Duel and Magic Defense test exclusions have named owners.
  *Link: [./archive/riven_pack_layout_20261009/](./archive/riven_pack_layout_20261009/)*
  *Riven Lands pack layout stage 1: packs/riven-lands and the --pack option*
