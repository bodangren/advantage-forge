/**
 * The chosen-look fallback of the 2D hero (track game_2d_parity_20260928, rows P1-P7).
 *
 * Presets stay out of FILES_2D. `Actor2D` gains one option, `preset` (the chosen look;
 * absent or `default` means the default sheets). The option builds each key with
 * `spriteSheetId` and uses `<hero>.<clip>` when the preset sheet is missing from
 * `edition.bindings`. A missing sprite shows the default look. It never shows a blank figure.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type * as Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import {
  assetPackSchema,
  CARTRIDGE_3D_RUNTIME_API_VERSION,
  spritePackRoot,
  type AssetPackManifest,
  type RuntimeEdition,
} from '../../src/apk3d/contracts/index.js';
import {
  MODEL_PACKS,
  SPRITE_PACK_ID,
  packVersion,
  spriteSheetId,
} from '../../src/apk3d/contracts/model-pack.js';
import { animationKeyOf, sheetBinding, sheetBindings, textureKeyOf } from '../../src/apk3d/view2d/sheets.js';
import { Actor2D, type Actor2DOptions } from '../../src/apk3d/view2d/actor.js';

vi.mock('../../src/apk3d/view2d/figure.js', () => {
  class Figure2D {
    static built: unknown[][] = [];
    readonly sprite = {
      anims: { currentAnim: null as { key: string } | null },
      destroy(): void {},
      setOrigin(): void {},
      setPosition(): void {},
      setDepth(): void {},
      setTintMode(): unknown {
        return this;
      },
      setTint(): unknown {
        return this;
      },
      play(): void {},
      once(): void {},
    };
    constructor(...args: unknown[]) {
      (Figure2D.built as unknown[][]).push(args);
    }
    face(): void {}
    rest(): void {}
    play(): Promise<void> {
      return Promise.resolve();
    }
    seconds(): number {
      return 0;
    }
    update(): { x: number; y: number } {
      return { x: 0, y: 0 };
    }
  }
  return { Figure2D, SPRITE_PPM: 64, figureTexture: () => null, silhouetteCanvas: () => null };
});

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
const HEROES = [...HEROES_SOURCE];
const PROJECTION = { elevation: 45, ppm: 64, uMin: -5, vMax: 4, width: 640, height: 512 };
const EDITION_ID = 'standard';

function editionWith(keys: readonly string[]): RuntimeEdition {
  const bindings = sheetBindings(PACK, keys);
  return {
    id: EDITION_ID,
    title: 'preset test',
    runtimeApiVersion: CARTRIDGE_3D_RUNTIME_API_VERSION,
    pack: PACK,
    bindings,
    tuning: { speed: 1, targetScale: 1, collisionScale: 1, intensity: 1 },
  } as unknown as RuntimeEdition;
}

/** A fake Phaser scene: records `add.sprite` keys and every `anims.exists`/`anims.get` key. */
function fakeScene() {
  const sprites: string[] = [];
  const asked: string[] = [];
  const anims = new Map<string, { duration: number }>();
  const sprite = () => ({
    anims: { currentAnim: null as { key: string } | null },
    destroy(): void {},
    setOrigin(): void {},
    setPosition(): void {},
    setDepth(): void {},
    setTintMode(): unknown {
      return this;
    },
    setTint(): unknown {
      return this;
    },
    play(): void {},
    once(_event: string, done?: () => void): void {
      if (done) queueMicrotask(done);
    },
  });
  const scene = {
    add: {
      sprite: (_x: number, _y: number, key: string) => {
        sprites.push(key);
        return sprite();
      },
    },
    anims: {
      exists: (key: string) => {
        asked.push(key);
        return anims.has(key);
      },
      get: (key: string) => {
        asked.push(key);
        return anims.get(key);
      },
    },
    time: { delayedCall: (): void => {} },
  } as unknown as Phaser.Scene;
  return { scene, sprites, asked, anims };
}

/** The `preset` option (absent until Green adds it to `Actor2DOptions`). */
function withPreset(options: Actor2DOptions, preset: string): Actor2DOptions {
  return { ...options, preset } as Actor2DOptions;
}

/** One look of a hero, taken from the pack (never hard-coded). */
function lookOf(hero: string): string {
  const key = Object.keys(PACK.files).find((id) => id.startsWith(`${hero}@`) && id.endsWith('.idle'));
  if (!key) throw new Error(`pack has no preset sheet for ${hero}`);
  return key.slice(hero.length + 1, -'.idle'.length);
}

describe('preset sprite key (P1-P7)', () => {
  it('P1: the sprite uses the preset sheet when it is bound', () => {
    const hero = 'knight';
    const look = lookOf(hero);
    const edition = editionWith([`${hero}.idle`, spriteSheetId(hero, 'idle', look)]);
    const { scene, sprites } = fakeScene();
    new Actor2D(scene, edition, hero, PROJECTION, withPreset({ dirs: 1, clips: ['idle'] }, look));
    expect(sprites).not.toContain('__MISSING');
    expect(sprites[0]).toBe(textureKeyOf(edition, spriteSheetId(hero, 'idle', look)));
  });

  it('guard P2: a preset sheet in the pack but not in bindings uses the default sheet', () => {
    const hero = 'knight';
    const look = lookOf(hero);
    expect(PACK.files[spriteSheetId(hero, 'idle', look)]).toBeDefined();
    const edition = editionWith([`${hero}.idle`]);
    expect(edition.bindings[spriteSheetId(hero, 'idle', look)]).toBeUndefined();
    const { scene, sprites, asked } = fakeScene();
    new Actor2D(scene, edition, hero, PROJECTION, withPreset({ dirs: 1, clips: ['idle'] }, look));
    expect(sprites).not.toContain('__MISSING');
    expect(sprites[0]).toBe(textureKeyOf(edition, `${hero}.idle`));
    expect(asked).toEqual([animationKeyOf(edition, `${hero}.idle`, 'idle.s')]);
  });

  it('guard P3: a preset the pack lacks uses the default sheet', () => {
    const hero = 'knight';
    const look = 'no-such-look';
    expect(PACK.files[spriteSheetId(hero, 'idle', look)]).toBeUndefined();
    const edition = editionWith([`${hero}.idle`]);
    const { scene, sprites, asked } = fakeScene();
    new Actor2D(scene, edition, hero, PROJECTION, withPreset({ dirs: 1, clips: ['idle'] }, look));
    expect(sprites).not.toContain('__MISSING');
    expect(sprites[0]).toBe(textureKeyOf(edition, `${hero}.idle`));
    expect(asked).toEqual([animationKeyOf(edition, `${hero}.idle`, 'idle.s')]);
  });

  it('P4: with the preset bound, play, clipSeconds, and the idle loop ask the preset key', async () => {
    const hero = 'knight';
    const look = lookOf(hero);
    const presetIdle = spriteSheetId(hero, 'idle', look);
    const edition = editionWith([`${hero}.idle`, presetIdle]);
    const { scene, asked, anims } = fakeScene();
    anims.set(animationKeyOf(edition, presetIdle, 'idle.s'), { duration: 1000 });
    const actor = new Actor2D(
      scene,
      edition,
      hero,
      PROJECTION,
      withPreset({ dirs: 1, clips: ['idle'] }, look),
    );
    asked.length = 0;
    actor.loop('idle');
    actor.clipSeconds('idle');
    await actor.play('idle');
    expect(asked).toEqual([
      animationKeyOf(edition, presetIdle, 'idle.s'),
      animationKeyOf(edition, presetIdle, 'idle.s'),
      animationKeyOf(edition, presetIdle, 'idle.s'),
    ]);
  });

  it('guard P4-unbound: without the preset in bindings, all three ask the default key', async () => {
    const hero = 'knight';
    const look = lookOf(hero);
    const edition = editionWith([`${hero}.idle`]);
    const { scene, asked, anims } = fakeScene();
    anims.set(animationKeyOf(edition, `${hero}.idle`, 'idle.s'), { duration: 1000 });
    const actor = new Actor2D(
      scene,
      edition,
      hero,
      PROJECTION,
      withPreset({ dirs: 1, clips: ['idle'] }, look),
    );
    asked.length = 0;
    actor.loop('idle');
    expect(actor.clipSeconds('idle')).toBe(1);
    await actor.play('idle');
    const def = animationKeyOf(edition, `${hero}.idle`, 'idle.s');
    expect(asked).toEqual([def, def, def]);
  });

  it('guard P5: an avatar session builds the figure once and never adds a sprite', async () => {
    const { Figure2D } = await import('../../src/apk3d/view2d/figure.js');
    const built = (Figure2D as unknown as { built: unknown[][] }).built;
    built.length = 0;
    const hero = 'knight';
    const look = lookOf(hero);
    const edition = editionWith([`${hero}.idle`, spriteSheetId(hero, 'idle', look)]);
    const { scene, sprites } = fakeScene();
    const figure = {
      image: null,
      ready: Promise.resolve(false),
      size: 64,
      ppm: 64,
      origin: { x: 0.5, y: 1 },
      facing: 1 as const,
    };
    new Actor2D(scene, edition, hero, PROJECTION, withPreset({ dirs: 1, clips: ['idle'], figure }, look));
    expect(sprites).toEqual([]);
    expect(built.length).toBe(1);
  });

  it('guard P6: the look default (even with a trap key) uses the default sheet', () => {
    const hero = 'knight';
    const trapKey = `${hero}@default.idle`;
    expect(PACK.files[trapKey]).toBeUndefined();
    // A real trap file in the fixture pack: when the look is `default`, the actor must
    // never resolve it, neither for the sprite nor for the animation lookup.
    const trapFile = { ...PACK.files[`${hero}.idle`]!, id: trapKey };
    const packWithTrap = { ...PACK, files: { ...PACK.files, [trapKey]: trapFile } };
    const bindings = sheetBindings(packWithTrap, [`${hero}.idle`]);
    bindings[trapKey] = sheetBinding(trapKey, trapFile);
    const edition = {
      ...editionWith([`${hero}.idle`]),
      pack: packWithTrap,
      bindings,
    } as unknown as RuntimeEdition;
    const { scene, sprites, asked, anims } = fakeScene();
    anims.set(animationKeyOf(edition, `${hero}.idle`, 'idle.s'), { duration: 1000 });
    const actor = new Actor2D(
      scene,
      edition,
      hero,
      PROJECTION,
      withPreset({ dirs: 1, clips: ['idle'] }, 'default'),
    );
    expect(sprites).not.toContain('__MISSING');
    expect(sprites[0]).toBe(textureKeyOf(edition, `${hero}.idle`));
    asked.length = 0;
    actor.loop('idle');
    expect(actor.clipSeconds('idle')).toBe(1);
    const def = animationKeyOf(edition, `${hero}.idle`, 'idle.s');
    expect(asked).toEqual([def, def]);
    const { scene: scene2, sprites: sprites2 } = fakeScene();
    new Actor2D(scene2, edition, hero, PROJECTION, { dirs: 1, clips: ['idle'] });
    expect(sprites2[0]).toBe(textureKeyOf(edition, `${hero}.idle`));
  });

  it('guard P7: a look of another hero, and a model outside the six, use the default sheet', () => {
    const hero = 'knight';
    const other = HEROES.find((h) => h !== hero)!;
    const foreign = lookOf(other);
    expect(PACK.files[spriteSheetId(hero, 'idle', foreign)]).toBeUndefined();
    const outside = 'skeleton';
    expect(PACK.files[`${outside}.idle`]).toBeDefined();
    expect(PACK.files[spriteSheetId(outside, 'idle', lookOf(hero))]).toBeUndefined();
    const edition = editionWith([`${hero}.idle`, `${outside}.idle`]);
    const { scene, sprites, asked } = fakeScene();
    new Actor2D(scene, edition, hero, PROJECTION, withPreset({ dirs: 1, clips: ['idle'] }, foreign));
    expect(sprites[0]).toBe(textureKeyOf(edition, `${hero}.idle`));
    expect(asked).toEqual([animationKeyOf(edition, `${hero}.idle`, 'idle.s')]);
    const { scene: scene2, sprites: sprites2, asked: asked2 } = fakeScene();
    new Actor2D(scene2, edition, outside, PROJECTION, withPreset({ dirs: 1, clips: ['idle'] }, lookOf(hero)));
    expect(sprites2).not.toContain('__MISSING');
    expect(sprites2[0]).toBe(textureKeyOf(edition, `${outside}.idle`));
    expect(asked2).toEqual([animationKeyOf(edition, `${outside}.idle`, 'idle.s')]);
    expect(HEROES.length).toBe(6);
  });

  it('pack check: the sprite pack version is the version table', () => {
    expect(PACK.version).toBe(packVersion(SPRITE_PACK_ID));
  });
});
