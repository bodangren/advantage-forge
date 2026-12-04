/** The Magic Defense manifest, briefing, and catalog. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  GAME_LOADS,
  gameBudgetErrors,
  editionModelIndex,
  modelEditionOf,
  MODEL_PACKS,
  packVersion,
  modelPackSchema,
  unboundModelKeys,
  type ModelPack,
} from '../../../src/apk3d/contracts/index.js';
import { createI18n } from '../../../src/apk3d/i18n/catalog.js';
import { briefing } from '../../../src/games/magic-defense/briefing.js';
import { FILES_2D, MODELS_3D, manifest } from '../../../src/games/magic-defense/manifest.js';
import strings from '../../../src/games/magic-defense/strings.en.js';
import { MONSTER_KINDS } from '../../../src/games/magic-defense/core/index.js';
import { STORY } from './helpers.js';

const readPack = (id: string): ModelPack =>
  modelPackSchema.parse(
    JSON.parse(
      readFileSync(join(process.cwd(), 'demo', 'public', 'packs', id, packVersion(id), 'pack.json'), 'utf8'),
    ),
  );

/** The c2 look: four ramparts on grass, a far hill ridge, skeleton mages, fireballs, and the student. */
const C2_MODELS_3D = [
  'avatar-base',
  'fireball',
  'grass-ground',
  'hill-slope',
  'rampart',
  'skeleton-mage',
] as const;
const C2_FILES_2D = [
  'avatar-base.cast',
  'avatar-base.idle',
  'background.magic-defense',
  'fireball.fly',
  'prop.grass-ground',
  'prop.hill-slope',
  'prop.rampart',
  'skeleton-mage.attack',
  'skeleton-mage.death',
  'skeleton-mage.hit',
  'skeleton-mage.idle',
] as const;

describe('manifest', () => {
  it('is a valid story-mode turn game for both renderers', () => {
    expect(manifest).toMatchObject({
      id: 'magic-defense',
      inputMode: 'practice',
      simulation: 'turn',
      renderers: ['three', 'phaser'],
    });
    expect(manifest.needs.vocabulary).toBe(4);
    expect(manifest.briefingKey).toBe('magicDefense.briefing');
    expect(manifest.requiredAssetBindings).toEqual([...FILES_2D]);
    expect(manifest.requiredModelBindings).toEqual([...MODELS_3D]);
  });

  it('lists the c2 models and binds every model from the listed packs', () => {
    expect([...MODELS_3D].sort()).toEqual([...C2_MODELS_3D].sort());
    expect(manifest.packs).not.toContain('sunken-vault');
    const known = new Set<string>([...Object.keys(MODEL_PACKS), 'sunken-vault']);
    expect(manifest.packs.every((p) => known.has(p))).toBe(true);
    const edition = modelEditionOf(
      Object.fromEntries(manifest.packs.map((id) => [id, readPack(id)])),
      manifest.requiredModelBindings,
    );
    expect(unboundModelKeys(edition, manifest.requiredModelBindings)).toEqual([]);
    const index = editionModelIndex(edition);
    expect(manifest.requiredModelBindings.filter((k) => !index.path(k))).toEqual([]);
  });

  it('the proposed c2 model load fits the 6 MB game budget', () => {
    // The student's own avatar is the hero (spec shared constraints): the load lists avatar-base
    // and counts no preset hero. Review A F2 removed the preset hero flag and the unused heroes pack.
    const load = { models: [...C2_MODELS_3D], hero: false };
    const packs = Object.fromEntries(manifest.packs.map((id) => [id, readPack(id)]));
    expect(gameBudgetErrors('magic-defense', load, packs)).toEqual([]);
    const registered = GAME_LOADS['magic-defense'];
    expect(registered, 'the game registers its model load').toBeDefined();
    expect(registered!.models ?? [], 'the load lists avatar-base, the student avatar').toContain(
      'avatar-base',
    );
    expect(registered!.hero ?? false, 'no preset hero stands in for the student').toBe(false);
  });

  it('lists the c2 sprites and baked background, not the Monster Encounters files', () => {
    expect([...FILES_2D].sort()).toEqual([...C2_FILES_2D].sort());
    expect(FILES_2D).not.toContain('background.monster-encounters');
  });
});

describe('catalog and briefing', () => {
  const i18n = createI18n([strings]).scope('magicDefense');

  it('the briefing comes from catalog keys', () => {
    const b = briefing(i18n, STORY);
    expect(b.title).toBe('Magic Defense');
    expect(b.instructions).toHaveLength(3);
    expect(b.instructions.every((i) => i.title.length > 0 && i.description.length > 0)).toBe(true);
    expect(b.startPhase).toBe('playing');
  });

  it('has a name for every monster and hero', () => {
    for (const k of MONSTER_KINDS) expect(i18n.t(`monsters.${k}`)).not.toBe(`monsters.${k}`);
    for (const k of ['knight', 'wizard', 'cleric']) expect(i18n.t(`heroes.${k}`)).not.toBe(`heroes.${k}`);
  });
});
