/**
 * The 2D hero roster of the twenty `shownHero` games (track game_2d_parity_20260928, rows R0-R2).
 *
 * Each `shownHero` view lists six heroes in `HEROES_2D` (all of `MODEL_PACKS.heroes`), and
 * every default clip of every listed hero is in `FILES_2D` and in the 2D pack.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { assetPackSchema, type AssetPackManifest } from '../../src/apk3d/contracts/index.js';
import { MODEL_PACKS, SPRITE_PACK_ID } from '../../src/apk3d/contracts/model-pack.js';
import { spritePackRoot } from '../../src/apk3d/contracts/sprite-asset.js';
import {
  manifest as abyssalWell,
  HEROES_2D as abyssalWellHeroes,
  HERO_CLIPS_2D as abyssalWellClips,
  FILES_2D as abyssalWellFiles,
} from '../../src/games/abyssal-well/manifest.js';
import {
  manifest as alchemistsSynthesis,
  HEROES_2D as alchemistsSynthesisHeroes,
  HERO_CLIPS_2D as alchemistsSynthesisClips,
  FILES_2D as alchemistsSynthesisFiles,
} from '../../src/games/alchemists-synthesis/manifest.js';
import {
  manifest as astralMage,
  HEROES_2D as astralMageHeroes,
  HERO_CLIPS_2D as astralMageClips,
  FILES_2D as astralMageFiles,
} from '../../src/games/astral-mage/manifest.js';
import {
  manifest as dragonRider,
  HEROES_2D as dragonRiderHeroes,
  HERO_CLIPS_2D as dragonRiderClips,
  FILES_2D as dragonRiderFiles,
} from '../../src/games/dragon-rider/manifest.js';
import {
  manifest as dungeonLiberator,
  HEROES_2D as dungeonLiberatorHeroes,
  HERO_CLIPS_2D as dungeonLiberatorClips,
  FILES_2D as dungeonLiberatorFiles,
} from '../../src/games/dungeon-liberator/manifest.js';
import {
  manifest as enchantedLibrary,
  HEROES_2D as enchantedLibraryHeroes,
  HERO_CLIPS_2D as enchantedLibraryClips,
  FILES_2D as enchantedLibraryFiles,
} from '../../src/games/enchanted-library/manifest.js';
import {
  manifest as griffinRidersEscape,
  HEROES_2D as griffinRidersEscapeHeroes,
  HERO_CLIPS_2D as griffinRidersEscapeClips,
  FILES_2D as griffinRidersEscapeFiles,
} from '../../src/games/griffin-riders-escape/manifest.js';
import {
  manifest as griffinSkyJoust,
  HEROES_2D as griffinSkyJoustHeroes,
  HERO_CLIPS_2D as griffinSkyJoustClips,
  FILES_2D as griffinSkyJoustFiles,
} from '../../src/games/griffin-sky-joust/manifest.js';
import {
  manifest as gryphonPatrol,
  HEROES_2D as gryphonPatrolHeroes,
  HERO_CLIPS_2D as gryphonPatrolClips,
  FILES_2D as gryphonPatrolFiles,
} from '../../src/games/gryphon-patrol/manifest.js';
import {
  manifest as hauntedLibrary,
  HEROES_2D as hauntedLibraryHeroes,
  HERO_CLIPS_2D as hauntedLibraryClips,
  FILES_2D as hauntedLibraryFiles,
} from '../../src/games/haunted-library/manifest.js';
import {
  manifest as heroVsZombie,
  HEROES_2D as heroVsZombieHeroes,
  HERO_CLIPS_2D as heroVsZombieClips,
  FILES_2D as heroVsZombieFiles,
} from '../../src/games/hero-vs-zombie/manifest.js';
import {
  manifest as labyrinth,
  HEROES_2D as labyrinthHeroes,
  HERO_CLIPS_2D as labyrinthClips,
  FILES_2D as labyrinthFiles,
} from '../../src/games/labyrinth/manifest.js';
import {
  manifest as potionRush,
  HEROES_2D as potionRushHeroes,
  HERO_CLIPS_2D as potionRushClips,
  FILES_2D as potionRushFiles,
} from '../../src/games/potion-rush/manifest.js';
import {
  manifest as realmCarver,
  HEROES_2D as realmCarverHeroes,
  HERO_CLIPS_2D as realmCarverClips,
  FILES_2D as realmCarverFiles,
} from '../../src/games/realm-carver/manifest.js';
import {
  manifest as runeForgeChamber,
  HEROES_2D as runeForgeChamberHeroes,
  HERO_CLIPS_2D as runeForgeChamberClips,
  FILES_2D as runeForgeChamberFiles,
} from '../../src/games/rune-forge-chamber/manifest.js';
import {
  manifest as shadowGateDungeon,
  HEROES_2D as shadowGateDungeonHeroes,
  HERO_CLIPS_2D as shadowGateDungeonClips,
  FILES_2D as shadowGateDungeonFiles,
} from '../../src/games/shadow-gate-dungeon/manifest.js';
import {
  manifest as sorcererZiggurat,
  HEROES_2D as sorcererZigguratHeroes,
  HERO_CLIPS_2D as sorcererZigguratClips,
  FILES_2D as sorcererZigguratFiles,
} from '../../src/games/sorcerer-ziggurat/manifest.js';
import {
  manifest as spellweaversRun,
  HEROES_2D as spellweaversRunHeroes,
  HERO_CLIPS_2D as spellweaversRunClips,
  FILES_2D as spellweaversRunFiles,
} from '../../src/games/spellweavers-run/manifest.js';
import {
  manifest as stormCastleTower,
  HEROES_2D as stormCastleTowerHeroes,
  HERO_CLIPS_2D as stormCastleTowerClips,
  FILES_2D as stormCastleTowerFiles,
} from '../../src/games/storm-castle-tower/manifest.js';
import {
  manifest as villageGuardian,
  HEROES_2D as villageGuardianHeroes,
  HERO_CLIPS_2D as villageGuardianClips,
  FILES_2D as villageGuardianFiles,
} from '../../src/games/village-guardian/manifest.js';

const PACK = assetPackSchema.parse(
  JSON.parse(
    readFileSync(
      join(process.cwd(), 'demo', 'public', spritePackRoot(SPRITE_PACK_ID).slice(1), 'pack.json'),
      'utf8',
    ),
  ),
) as AssetPackManifest;
const HEROES_SOURCE = MODEL_PACKS.heroes;
if (!HEROES_SOURCE) throw new Error('model packs list no heroes');
const SIX = [...HEROES_SOURCE].sort();
const HERO_COUNT = 6;
const GAME_COUNT = 20;

const GAMES = [
  {
    id: 'abyssal-well',
    manifest: abyssalWell,
    heroes: abyssalWellHeroes,
    clips: abyssalWellClips,
    files: abyssalWellFiles,
  },
  {
    id: 'alchemists-synthesis',
    manifest: alchemistsSynthesis,
    heroes: alchemistsSynthesisHeroes,
    clips: alchemistsSynthesisClips,
    files: alchemistsSynthesisFiles,
  },
  {
    id: 'astral-mage',
    manifest: astralMage,
    heroes: astralMageHeroes,
    clips: astralMageClips,
    files: astralMageFiles,
  },
  {
    id: 'dragon-rider',
    manifest: dragonRider,
    heroes: dragonRiderHeroes,
    clips: dragonRiderClips,
    files: dragonRiderFiles,
  },
  {
    id: 'dungeon-liberator',
    manifest: dungeonLiberator,
    heroes: dungeonLiberatorHeroes,
    clips: dungeonLiberatorClips,
    files: dungeonLiberatorFiles,
  },
  {
    id: 'enchanted-library',
    manifest: enchantedLibrary,
    heroes: enchantedLibraryHeroes,
    clips: enchantedLibraryClips,
    files: enchantedLibraryFiles,
  },
  {
    id: 'griffin-riders-escape',
    manifest: griffinRidersEscape,
    heroes: griffinRidersEscapeHeroes,
    clips: griffinRidersEscapeClips,
    files: griffinRidersEscapeFiles,
  },
  {
    id: 'griffin-sky-joust',
    manifest: griffinSkyJoust,
    heroes: griffinSkyJoustHeroes,
    clips: griffinSkyJoustClips,
    files: griffinSkyJoustFiles,
  },
  {
    id: 'gryphon-patrol',
    manifest: gryphonPatrol,
    heroes: gryphonPatrolHeroes,
    clips: gryphonPatrolClips,
    files: gryphonPatrolFiles,
  },
  {
    id: 'haunted-library',
    manifest: hauntedLibrary,
    heroes: hauntedLibraryHeroes,
    clips: hauntedLibraryClips,
    files: hauntedLibraryFiles,
  },
  {
    id: 'hero-vs-zombie',
    manifest: heroVsZombie,
    heroes: heroVsZombieHeroes,
    clips: heroVsZombieClips,
    files: heroVsZombieFiles,
  },
  {
    id: 'labyrinth',
    manifest: labyrinth,
    heroes: labyrinthHeroes,
    clips: labyrinthClips,
    files: labyrinthFiles,
  },
  {
    id: 'potion-rush',
    manifest: potionRush,
    heroes: potionRushHeroes,
    clips: potionRushClips,
    files: potionRushFiles,
  },
  {
    id: 'realm-carver',
    manifest: realmCarver,
    heroes: realmCarverHeroes,
    clips: realmCarverClips,
    files: realmCarverFiles,
  },
  {
    id: 'rune-forge-chamber',
    manifest: runeForgeChamber,
    heroes: runeForgeChamberHeroes,
    clips: runeForgeChamberClips,
    files: runeForgeChamberFiles,
  },
  {
    id: 'shadow-gate-dungeon',
    manifest: shadowGateDungeon,
    heroes: shadowGateDungeonHeroes,
    clips: shadowGateDungeonClips,
    files: shadowGateDungeonFiles,
  },
  {
    id: 'sorcerer-ziggurat',
    manifest: sorcererZiggurat,
    heroes: sorcererZigguratHeroes,
    clips: sorcererZigguratClips,
    files: sorcererZigguratFiles,
  },
  {
    id: 'spellweavers-run',
    manifest: spellweaversRun,
    heroes: spellweaversRunHeroes,
    clips: spellweaversRunClips,
    files: spellweaversRunFiles,
  },
  {
    id: 'storm-castle-tower',
    manifest: stormCastleTower,
    heroes: stormCastleTowerHeroes,
    clips: stormCastleTowerClips,
    files: stormCastleTowerFiles,
  },
  {
    id: 'village-guardian',
    manifest: villageGuardian,
    heroes: villageGuardianHeroes,
    clips: villageGuardianClips,
    files: villageGuardianFiles,
  },
];

describe('2D hero roster (R0-R2)', () => {
  it('guard R0: the file system holds exactly 20 manifests with shownHero views', () => {
    const games = readdirSync(join(process.cwd(), 'src', 'games'), { withFileTypes: true }).filter((entry) =>
      entry.isDirectory(),
    );
    const shown = games.filter((entry) => {
      const view = join(process.cwd(), 'src', 'games', entry.name, 'view2d', 'game.ts');
      return existsSync(view) && readFileSync(view, 'utf8').includes('shownHero(');
    });
    expect(shown.length).toBe(GAME_COUNT);
    expect(GAMES.length).toBe(GAME_COUNT);
  });

  it.each(GAMES.map(({ id }) => id))('R1 %s: HEROES_2D is the six heroes of the model packs', (id) => {
    const game = GAMES.find((entry) => entry.id === id)!;
    expect([...game.heroes].sort()).toEqual(SIX);
    expect(game.heroes.length).toBe(HERO_COUNT);
  });

  it.each(GAMES.map(({ id }) => id))('R2 %s: every hero clip file is in FILES_2D and in the pack', (id) => {
    const game = GAMES.find((entry) => entry.id === id)!;
    const wanted = [...HEROES_SOURCE].flatMap((hero) => [...game.clips].map((clip) => `${hero}.${clip}`));
    const missing = wanted.filter((file) => !game.files.includes(file) || !PACK.files[file]);
    expect(missing).toEqual([]);
  });
});
