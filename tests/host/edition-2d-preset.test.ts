/**
 * The preset bindings of a 2D edition (track game_2d_parity_20260928, rows L1-L5).
 *
 * `presetBindings(pack, required, hero, look)` (in `src/host/edition-2d.ts`) returns the
 * extra bindings over `requiredAssetBindings`: `spriteSheetId(hero, clip, look)` for the
 * chosen hero, only when the look is not `default`. Only the chosen preset files load.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  assetPackSchema,
  CARTRIDGE_3D_RUNTIME_API_VERSION,
  validateEdition,
  type AssetPackManifest,
} from '../../src/apk3d/contracts/index.js';
import { SPRITE_PACK_ID, spriteSheetId } from '../../src/apk3d/contracts/model-pack.js';
import { spritePackRoot } from '../../src/apk3d/contracts/sprite-asset.js';
import { sheetBinding } from '../../src/apk3d/view2d/sheets.js';
import { FILES_2D, HERO_CLIPS_2D, manifest } from '../../src/games/potion-rush/manifest.js';
import { presetBindings } from '../../src/host/edition-2d.js';

const PACK = assetPackSchema.parse(
  JSON.parse(
    readFileSync(
      join(process.cwd(), 'demo', 'public', spritePackRoot(SPRITE_PACK_ID).slice(1), 'pack.json'),
      'utf8',
    ),
  ),
) as AssetPackManifest;
const HERO = 'wizard';

/** One look of the hero, taken from the pack (never hard-coded). */
function lookOf(hero: string): string {
  const key = Object.keys(PACK.files).find((id) => id.startsWith(`${hero}@`) && id.endsWith('.idle'));
  if (!key) throw new Error(`pack has no preset sheet for ${hero}`);
  return key.slice(hero.length + 1, -'.idle'.length);
}

const LOOK = lookOf(HERO);
/** The `<hero>.<clip>` ids the manifest requires for the hero. */
const requiredHeroClips = [...FILES_2D].filter((id) => id.startsWith(`${HERO}.`));
/** The expected preset keys, built with `spriteSheetId`. */
const expectedKeys = [...HERO_CLIPS_2D].map((clip) => spriteSheetId(HERO, clip, LOOK)).sort();

describe('preset bindings of a 2D edition (L1-L5)', () => {
  it('L1: one binding per required hero clip, each equal to its sheet binding', () => {
    const bindings = presetBindings(PACK, [...FILES_2D], HERO, LOOK);
    expect(Object.keys(bindings).sort()).toEqual(expectedKeys);
    expect(Object.keys(bindings).length).toBe(expectedKeys.length);
    for (const key of expectedKeys) {
      expect(bindings[key]).toEqual(sheetBinding(key, PACK.files[key]!));
    }
    expect(requiredHeroClips.length).toBe([...HERO_CLIPS_2D].length);
  });

  it('L2: every key names the chosen hero and look, and the set is not empty', () => {
    const bindings = presetBindings(PACK, [...FILES_2D], HERO, LOOK);
    const keys = Object.keys(bindings);
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      expect(key).toMatch(new RegExp(`^${HERO}@${LOOK}\\.`));
    }
  });

  it('L3: the look default binds nothing', () => {
    expect(presetBindings(PACK, [...FILES_2D], HERO, 'default')).toEqual({});
  });

  it('L4: a missing look, or a look of another hero, binds nothing and never throws', () => {
    const missing = 'no-such-look';
    expect(PACK.files[spriteSheetId(HERO, 'idle', missing)]).toBeUndefined();
    const foreign = lookOf('knight');
    expect(PACK.files[spriteSheetId(HERO, 'idle', foreign)]).toBeUndefined();
    let absent: Record<string, unknown> = {};
    let other: Record<string, unknown> = {};
    expect(() => {
      absent = presetBindings(PACK, [...FILES_2D], HERO, missing);
      other = presetBindings(PACK, [...FILES_2D], HERO, foreign);
    }).not.toThrow();
    expect(absent).toEqual({});
    expect(other).toEqual({});
    for (const key of [...Object.keys(absent), ...Object.keys(other)]) {
      expect(PACK.files[key]).toBeDefined();
    }
  });

  it('L5: clips come from required only; background, prop, and customer ids give no key', () => {
    const dropped = [...FILES_2D].filter((id) => id !== `${HERO}.idle`);
    const bindings = presetBindings(PACK, dropped, HERO, LOOK);
    expect(Object.keys(bindings).sort()).toEqual(
      expectedKeys.filter((key) => key !== spriteSheetId(HERO, 'idle', LOOK)).sort(),
    );
    for (const key of Object.keys(bindings)) {
      expect(key.startsWith('background.')).toBe(false);
      expect(key.startsWith('prop.')).toBe(false);
    }
    const edition = {
      id: 'standard',
      title: 'preset test',
      runtimeApiVersion: CARTRIDGE_3D_RUNTIME_API_VERSION,
      pack: PACK,
      bindings: {
        ...Object.fromEntries([...FILES_2D].map((id) => [id, sheetBinding(id, PACK.files[id]!)])),
        ...bindings,
      },
      tuning: { speed: 1, targetScale: 1, collisionScale: 1, intensity: 1 },
    };
    expect(() =>
      validateEdition(edition, [...FILES_2D, ...Object.keys(bindings)], CARTRIDGE_3D_RUNTIME_API_VERSION),
    ).not.toThrow();
    expect(manifest.budget.firstLoadBytes).toBe(4_000_000);
  });
});
