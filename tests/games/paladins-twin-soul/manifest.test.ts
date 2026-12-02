/** The manifest, the catalog, and the briefing of Paladin's Twin Soul (row V2). */
import { describe, expect, it } from 'vitest';
import { createI18n } from '../../../src/apk3d/i18n/catalog.js';
import { briefing } from '../../../src/games/paladins-twin-soul/briefing.js';
import * as manifestModule from '../../../src/games/paladins-twin-soul/manifest.js';
import { FILES_2D, MODELS_3D, manifest } from '../../../src/games/paladins-twin-soul/manifest.js';
import strings from '../../../src/games/paladins-twin-soul/strings.en.js';
import { BANNED_MODELS, C2_MODELS_3D, SHADE_KINDS } from './layout-spec.js';
import { STORY } from './helpers.js';

describe('manifest', () => {
  it('is a story game with both renderers and a turn simulation', () => {
    expect(manifest.id).toBe('paladins-twin-soul');
    expect(manifest.inputMode).toBe('practice');
    expect(manifest.simulation).toBe('turn');
    expect([...manifest.renderers].sort()).toEqual(['phaser', 'three']);
    expect(manifest.needs.vocabulary).toBeLessThanOrEqual(STORY.vocabulary.length);
    expect(manifest.requiredAssetBindings).toEqual([...FILES_2D]);
    expect(manifest.requiredModelBindings).toEqual([...MODELS_3D]);
  });

  it('the briefing reads only catalog keys', () => {
    const i18n = createI18n([strings]).scope('paladinsTwinSoul');
    const b = briefing(i18n, STORY);
    expect(b.title).toBe('Paladin’s Twin Soul');
    expect(b.instructions).toHaveLength(3);
    expect(b.startPhase).toBe('playing');
    expect(manifest.briefingKey).toBe('paladinsTwinSoul.briefing');
  });
});

describe('V2: the manifest lists the picked look', () => {
  it('MODELS_3D holds the avatar, the three shade kinds, and the chapel models', () => {
    const models = new Set(MODELS_3D);
    expect(models.has('avatar-base'), 'labeled MODELS_3D holds avatar-base').toBe(true);
    for (const kind of SHADE_KINDS) {
      expect(models.has(kind), `labeled MODELS_3D holds shade kind ${kind}`).toBe(true);
    }
    for (const name of C2_MODELS_3D) {
      expect(models.has(name), `labeled MODELS_3D holds c2 model ${name}`).toBe(true);
    }
  });

  it('FILES_2D holds the baked background and the clips of the look', () => {
    const files = new Set(FILES_2D);
    expect(files.has('background.paladins-twin-soul'), 'labeled FILES_2D holds the baked background').toBe(
      true,
    );
    expect(
      [...files].filter((name) => name.startsWith('avatar-base.')).length,
      'labeled avatar-base clip count',
    ).toBeGreaterThan(0);
    for (const kind of SHADE_KINDS) {
      expect(
        [...files].filter((name) => name.startsWith(`${kind}.`)).length,
        `labeled ${kind} clip count`,
      ).toBeGreaterThan(0);
    }
    expect(
      [...files].filter((name) => name.startsWith('bolt.')).length,
      'labeled bolt file count',
    ).toBeGreaterThan(0);
    expect(
      [...files].filter((name) => name.startsWith('soul.')).length,
      'labeled soul file count',
    ).toBeGreaterThan(0);
  });

  it('neither list holds a battle monster, a preset hero, or the old vault', () => {
    const names = new Set([...MODELS_3D, ...FILES_2D]);
    const hits = [...BANNED_MODELS].filter((name) => names.has(name));
    expect(hits, 'banned battle, hero, and vault names in the manifest lists').toEqual([]);
  });

  it('the old battle clip tables leave the manifest', () => {
    const moduleRecord = manifestModule as unknown as Record<string, unknown>;
    expect('ENEMY_CLIPS_2D' in moduleRecord, 'labeled ENEMY_CLIPS_2D removed').toBe(false);
    expect('HERO_CLIPS_2D' in moduleRecord, 'labeled HERO_CLIPS_2D removed').toBe(false);
  });
});
