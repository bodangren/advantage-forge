/**
 * The 2D first-load budget of the twenty `shownHero` games (track game_2d_parity_20260928,
 * rows B1-B2, gap-closing round: this file passes at Red).
 *
 * Only the chosen hero and its one preset load: `FILES_2D` holds default clips, and the
 * host binds only the chosen preset files. The first case sums the whole `FILES_2D` of each
 * game with six default heroes against `manifest.budget.firstLoadBytes`; the second case
 * adds one hero's largest preset set. The oracle proves the sum can detect a breach: the
 * same `FILES_2D` plus every preset id of the six heroes exceeds the Potion Rush budget.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { assetPackSchema } from '../../src/apk3d/contracts/index.js';
import { MODEL_PACKS, SPRITE_PACK_ID } from '../../src/apk3d/contracts/model-pack.js';
import { spritePackRoot } from '../../src/apk3d/contracts/sprite-asset.js';
import {
  FILES_2D as abyssalWellFiles,
  HERO_CLIPS_2D as abyssalWellClips,
  manifest as abyssalWell,
} from '../../src/games/abyssal-well/manifest.js';
import {
  FILES_2D as alchemistsSynthesisFiles,
  HERO_CLIPS_2D as alchemistsSynthesisClips,
  manifest as alchemistsSynthesis,
} from '../../src/games/alchemists-synthesis/manifest.js';
import {
  FILES_2D as astralMageFiles,
  HERO_CLIPS_2D as astralMageClips,
  manifest as astralMage,
} from '../../src/games/astral-mage/manifest.js';
import {
  FILES_2D as dragonRiderFiles,
  HERO_CLIPS_2D as dragonRiderClips,
  manifest as dragonRider,
} from '../../src/games/dragon-rider/manifest.js';
import {
  FILES_2D as dungeonLiberatorFiles,
  HERO_CLIPS_2D as dungeonLiberatorClips,
  manifest as dungeonLiberator,
} from '../../src/games/dungeon-liberator/manifest.js';
import {
  FILES_2D as enchantedLibraryFiles,
  HERO_CLIPS_2D as enchantedLibraryClips,
  manifest as enchantedLibrary,
} from '../../src/games/enchanted-library/manifest.js';
import {
  FILES_2D as griffinRidersEscapeFiles,
  HERO_CLIPS_2D as griffinRidersEscapeClips,
  manifest as griffinRidersEscape,
} from '../../src/games/griffin-riders-escape/manifest.js';
import {
  FILES_2D as griffinSkyJoustFiles,
  HERO_CLIPS_2D as griffinSkyJoustClips,
  manifest as griffinSkyJoust,
} from '../../src/games/griffin-sky-joust/manifest.js';
import {
  FILES_2D as gryphonPatrolFiles,
  HERO_CLIPS_2D as gryphonPatrolClips,
  manifest as gryphonPatrol,
} from '../../src/games/gryphon-patrol/manifest.js';
import {
  FILES_2D as hauntedLibraryFiles,
  HERO_CLIPS_2D as hauntedLibraryClips,
  manifest as hauntedLibrary,
} from '../../src/games/haunted-library/manifest.js';
import {
  FILES_2D as heroVsZombieFiles,
  HERO_CLIPS_2D as heroVsZombieClips,
  manifest as heroVsZombie,
} from '../../src/games/hero-vs-zombie/manifest.js';
import {
  FILES_2D as labyrinthFiles,
  HERO_CLIPS_2D as labyrinthClips,
  manifest as labyrinth,
} from '../../src/games/labyrinth/manifest.js';
import {
  FILES_2D as potionRushFiles,
  HERO_CLIPS_2D as potionRushClips,
  manifest as potionRush,
} from '../../src/games/potion-rush/manifest.js';
import {
  FILES_2D as realmCarverFiles,
  HERO_CLIPS_2D as realmCarverClips,
  manifest as realmCarver,
} from '../../src/games/realm-carver/manifest.js';
import {
  FILES_2D as runeForgeChamberFiles,
  HERO_CLIPS_2D as runeForgeChamberClips,
  manifest as runeForgeChamber,
} from '../../src/games/rune-forge-chamber/manifest.js';
import {
  FILES_2D as shadowGateDungeonFiles,
  HERO_CLIPS_2D as shadowGateDungeonClips,
  manifest as shadowGateDungeon,
} from '../../src/games/shadow-gate-dungeon/manifest.js';
import {
  FILES_2D as sorcererZigguratFiles,
  HERO_CLIPS_2D as sorcererZigguratClips,
  manifest as sorcererZiggurat,
} from '../../src/games/sorcerer-ziggurat/manifest.js';
import {
  FILES_2D as spellweaversRunFiles,
  HERO_CLIPS_2D as spellweaversRunClips,
  manifest as spellweaversRun,
} from '../../src/games/spellweavers-run/manifest.js';
import {
  FILES_2D as stormCastleTowerFiles,
  HERO_CLIPS_2D as stormCastleTowerClips,
  manifest as stormCastleTower,
} from '../../src/games/storm-castle-tower/manifest.js';
import {
  FILES_2D as villageGuardianFiles,
  HERO_CLIPS_2D as villageGuardianClips,
  manifest as villageGuardian,
} from '../../src/games/village-guardian/manifest.js';

const PACK = assetPackSchema.parse(
  JSON.parse(
    readFileSync(
      join(process.cwd(), 'demo', 'public', spritePackRoot(SPRITE_PACK_ID).slice(1), 'pack.json'),
      'utf8',
    ),
  ),
);
const HEROES_SOURCE = MODEL_PACKS.heroes;
if (!HEROES_SOURCE) throw new Error('model packs list no heroes');
const HEROES = [...HEROES_SOURCE];
const GAME_COUNT = 20;

const GAMES = [
  { id: 'abyssal-well', manifest: abyssalWell, clips: abyssalWellClips, files: abyssalWellFiles },
  {
    id: 'alchemists-synthesis',
    manifest: alchemistsSynthesis,
    clips: alchemistsSynthesisClips,
    files: alchemistsSynthesisFiles,
  },
  { id: 'astral-mage', manifest: astralMage, clips: astralMageClips, files: astralMageFiles },
  { id: 'dragon-rider', manifest: dragonRider, clips: dragonRiderClips, files: dragonRiderFiles },
  {
    id: 'dungeon-liberator',
    manifest: dungeonLiberator,
    clips: dungeonLiberatorClips,
    files: dungeonLiberatorFiles,
  },
  {
    id: 'enchanted-library',
    manifest: enchantedLibrary,
    clips: enchantedLibraryClips,
    files: enchantedLibraryFiles,
  },
  {
    id: 'griffin-riders-escape',
    manifest: griffinRidersEscape,
    clips: griffinRidersEscapeClips,
    files: griffinRidersEscapeFiles,
  },
  {
    id: 'griffin-sky-joust',
    manifest: griffinSkyJoust,
    clips: griffinSkyJoustClips,
    files: griffinSkyJoustFiles,
  },
  { id: 'gryphon-patrol', manifest: gryphonPatrol, clips: gryphonPatrolClips, files: gryphonPatrolFiles },
  { id: 'haunted-library', manifest: hauntedLibrary, clips: hauntedLibraryClips, files: hauntedLibraryFiles },
  { id: 'hero-vs-zombie', manifest: heroVsZombie, clips: heroVsZombieClips, files: heroVsZombieFiles },
  { id: 'labyrinth', manifest: labyrinth, clips: labyrinthClips, files: labyrinthFiles },
  { id: 'potion-rush', manifest: potionRush, clips: potionRushClips, files: potionRushFiles },
  { id: 'realm-carver', manifest: realmCarver, clips: realmCarverClips, files: realmCarverFiles },
  {
    id: 'rune-forge-chamber',
    manifest: runeForgeChamber,
    clips: runeForgeChamberClips,
    files: runeForgeChamberFiles,
  },
  {
    id: 'shadow-gate-dungeon',
    manifest: shadowGateDungeon,
    clips: shadowGateDungeonClips,
    files: shadowGateDungeonFiles,
  },
  {
    id: 'sorcerer-ziggurat',
    manifest: sorcererZiggurat,
    clips: sorcererZigguratClips,
    files: sorcererZigguratFiles,
  },
  {
    id: 'spellweavers-run',
    manifest: spellweaversRun,
    clips: spellweaversRunClips,
    files: spellweaversRunFiles,
  },
  {
    id: 'storm-castle-tower',
    manifest: stormCastleTower,
    clips: stormCastleTowerClips,
    files: stormCastleTowerFiles,
  },
  {
    id: 'village-guardian',
    manifest: villageGuardian,
    clips: villageGuardianClips,
    files: villageGuardianFiles,
  },
];

/** The `FILES_2D` of a game with six default heroes (presets stay out of `FILES_2D`). */
function sixHeroFiles(game: (typeof GAMES)[number]): string[] {
  const heroSet = new Set<string>(HEROES);
  const shared = [...game.files].filter((id) => !heroSet.has(id.split('.')[0]!));
  return [...shared, ...HEROES.flatMap((hero) => [...game.clips].map((clip) => `${hero}.${clip}`))];
}

function byteSize(ids: readonly string[]): number {
  return ids.reduce((sum, id) => sum + PACK.files[id]!.byteSize, 0);
}

/** The byteSize sum of the largest preset set of a hero (0 when the pack names no preset). */
function largestPresetIds(hero: string): string[] {
  const byPreset = new Map<string, string[]>();
  for (const id of Object.keys(PACK.files)) {
    if (!id.startsWith(`${hero}@`)) continue;
    const preset = id.slice(hero.length + 1).split('.')[0]!;
    byPreset.set(preset, [...(byPreset.get(preset) ?? []), id]);
  }
  let largest: string[] = [];
  for (const ids of byPreset.values()) {
    if (byteSize(ids) > byteSize(largest)) largest = ids;
  }
  return largest;
}

/** The game files no hero owns (background, enemies, props): they load with every look. */
function sharedFiles(game: (typeof GAMES)[number]): string[] {
  const heroSet = new Set<string>(HEROES);
  return [...game.files].filter((id) => !heroSet.has(id.split('.')[0]!));
}

describe('2D first-load budget (B1-B2)', () => {
  it('guard B1: the whole six-hero FILES_2D of each of the 20 games stays under its budget', () => {
    expect(GAMES.length).toBe(GAME_COUNT);
    for (const game of GAMES) {
      const ids = sixHeroFiles(game);
      const missing = ids.filter((id) => !PACK.files[id]);
      expect(missing, `${game.id} unresolved`).toEqual([]);
      expect(byteSize(ids), `${game.id} bytes`).toBeLessThanOrEqual(game.manifest.budget.firstLoadBytes);
    }
  });

  it('guard B1: one hero plus its largest preset set plus shared files stays under the budget', () => {
    expect(GAMES.length).toBe(GAME_COUNT);
    for (const game of GAMES) {
      const shared = sharedFiles(game);
      for (const hero of HEROES) {
        const defaults = [...game.clips].map((clip) => `${hero}.${clip}`);
        const preset = largestPresetIds(hero);
        expect(preset.length, `${game.id} ${hero} has a preset set`).toBeGreaterThan(0);
        const ids = [...shared, ...defaults, ...preset];
        const missing = ids.filter((id) => !PACK.files[id]);
        expect(missing, `${game.id} ${hero} resolves`).toEqual([]);
        const bytes = byteSize(ids);
        const budget = game.manifest.budget.firstLoadBytes;
        expect(
          bytes,
          `${game.id} ${hero} with preset and shared files: ${bytes} of ${budget} (margin ${budget - bytes})`,
        ).toBeLessThanOrEqual(budget);
      }
    }
  });

  it('guard B2 oracle: FILES_2D plus every preset of the six heroes exceeds the Potion Rush budget', () => {
    const game = GAMES.find((entry) => entry.id === 'potion-rush')!;
    const ids = sixHeroFiles(game);
    const presets = Object.keys(PACK.files).filter((id) => HEROES.some((hero) => id.startsWith(`${hero}@`)));
    expect(presets.length).toBeGreaterThan(0);
    expect(byteSize(ids)).toBeGreaterThan(2500000);
    expect(byteSize(ids)).toBeLessThanOrEqual(2600000);
    expect(byteSize([...ids, ...presets])).toBeGreaterThan(game.manifest.budget.firstLoadBytes);
  });
});
