/**
 * Red 1.1: the `Place.variant` contract (strategy rows V0-V8, K0-K1, V3b, W1, PL0, Y0).
 *
 * Fixtures (linear RGB written by hand): T-ROCK = one slot `rock`, default
 * `grey`, options `grey`, `red`, `ice`, no presets, mask `'tint'`. T-PRESET =
 * one slot `body` (options `a`, `b`), preset `night` = `{body: 'b'}`, mask
 * `'tint'`. T-TWO = two slots, no presets.
 *
 * Failing-first rows (V0-V2, V4-V8, K0-K1) import `src/scene/variant.ts`
 * dynamically so each row fails at the unresolved import while the guard
 * rows of this file still run. Guard rows (V3b, PL0) pass now and carry the
 * breakage proof the strategy names. W1 fails first on the missing `main.ts`
 * calls. Y0 fails first at TYPE (Place has no `variant` yet).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { tintScales, type VariantTable } from '../../src/apk3d/avatar/tint.js';
import { withSignLanguage } from '../../src/scene/sign-language.js';
import { arrivalDressing } from '../../src/scene/arrival.js';
import type { Place } from '../../scenes/chibi-quest.js';

const VARIANT_URL = '../../src/scene/variant.js';

const GREY: readonly [number, number, number] = [0.205, 0.173, 0.14];
const RED: readonly [number, number, number] = [0.462, 0.1, 0.042];
const ICE: readonly [number, number, number] = [0.348, 0.564, 0.744];

const T_ROCK: VariantTable = {
  slots: { rock: { channel: 'R', default: 'grey', options: { grey: GREY, red: RED, ice: ICE } } },
  presets: {},
  mask: 'tint',
};

const T_PRESET: VariantTable = {
  slots: {
    body: {
      channel: 'G',
      default: 'a',
      options: { a: [0.5, 0.5, 0.5], b: [0.25, 0.125, 0.0625] },
    },
  },
  presets: { night: { body: 'b' } },
  mask: 'tint',
};

const T_TWO: VariantTable = {
  slots: {
    body: { channel: 'R', default: 'a', options: { a: [0.5, 0.5, 0.5], b: [0.4, 0.4, 0.4] } },
    trim: { channel: 'G', default: 'x', options: { x: [0.3, 0.3, 0.3], y: [0.2, 0.2, 0.2] } },
  },
  presets: {},
  mask: 'tint',
};

const T_ROCK_NO_MASK: VariantTable = { ...T_ROCK, mask: null };

function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

describe('resolveVariant', () => {
  it('V0: an absent variant resolves to null (renders as before)', async () => {
    const { resolveVariant, variantKey } = await import(VARIANT_URL);
    expect(resolveVariant(T_ROCK, undefined)).toBe(null);
    expect(variantKey('rock-wall', undefined)).toBe('rock-wall');
  });

  it('V1: unknown variants give null, no throw', async () => {
    const { resolveVariant } = await import(VARIANT_URL);
    for (const raw of ['nope', 'RED', ' red']) {
      expect(resolveVariant(T_ROCK, raw)).toBe(null);
      expect(resolveVariant(T_PRESET, raw)).toBe(null);
    }
    expect(() => tintScales(T_ROCK, resolveVariant(T_ROCK, 'red')!)).not.toThrow();
  });

  it('V2: a preset name on an asset with presets resolves', async () => {
    const { resolveVariant } = await import(VARIANT_URL);
    expect(resolveVariant(T_PRESET, 'night')).toBe('night');
    expect(() => tintScales(T_PRESET, resolveVariant(T_PRESET, 'night')!)).not.toThrow();
  });

  it('V3: core case: option red on a one-slot asset with no presets', async () => {
    const { resolveVariant } = await import(VARIANT_URL);
    expect(resolveVariant(T_ROCK, 'red')).toEqual({ rock: 'red' });
    const ratio: readonly [number, number, number] = [
      RED[0]! / GREY[0]!,
      RED[1]! / GREY[1]!,
      RED[2]! / GREY[2]!,
    ];
    expect(tintScales(T_ROCK, resolveVariant(T_ROCK, 'red')!)[0]).toEqual(ratio);
    expect(tintScales(T_ROCK, resolveVariant(T_ROCK, 'red')!)[0]).not.toEqual([1, 1, 1]);
    expect(resolveVariant(T_ROCK, 'grey')).toEqual({ rock: 'grey' });
    expect(tintScales(T_ROCK, resolveVariant(T_ROCK, 'grey')!)).toEqual([
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
    ]);
  });

  it('V4: an option name on an asset with presets falls back', async () => {
    const { resolveVariant } = await import(VARIANT_URL);
    expect(resolveVariant(T_PRESET, 'b')).toBe(null);
  });

  it('V5: two slots and no presets fall back', async () => {
    const { resolveVariant } = await import(VARIANT_URL);
    expect(resolveVariant(T_TWO, 'red')).toBe(null);
    expect(resolveVariant(T_TWO, 'body')).toBe(null);
  });

  it('V5 adversarial: an option of either slot on a two-slot asset falls back', async () => {
    const { resolveVariant } = await import(VARIANT_URL);
    expect(resolveVariant(T_TWO, 'b')).toBe(null);
    expect(resolveVariant(T_TWO, 'y')).toBe(null);
  });

  it('V6: a null table resolves to null', async () => {
    const { resolveVariant } = await import(VARIANT_URL);
    expect(resolveVariant(null, 'red')).toBe(null);
  });

  it('V7: a table with a null mask resolves to null', async () => {
    const { resolveVariant } = await import(VARIANT_URL);
    expect(resolveVariant(T_ROCK_NO_MASK, 'red')).toBe(null);
  });

  it('V8: prototype names give null, no throw', async () => {
    const { resolveVariant } = await import(VARIANT_URL);
    for (const raw of ['constructor', '__proto__', 'toString', 'hasOwnProperty', '']) {
      expect(resolveVariant(T_ROCK, raw)).toBe(null);
      expect(resolveVariant(T_PRESET, raw)).toBe(null);
    }
  });
});

describe('variantKey', () => {
  it('K0: equal for equal input, differs across asset and variant', async () => {
    const { variantKey } = await import(VARIANT_URL);
    expect(variantKey('rock-wall', 'red')).toBe(variantKey('rock-wall', 'red'));
    expect(variantKey('rock-wall', 'red')).not.toBe(variantKey('rock-wall', undefined));
    expect(variantKey('rock-wall', 'red')).not.toBe(variantKey('rock-wall', 'ice'));
    expect(variantKey('rock-wall', 'red')).not.toBe(variantKey('stone-wall', 'red'));
  });

  it('K1: no join collision across separators', async () => {
    const { variantKey } = await import(VARIANT_URL);
    for (const sep of ['-', ':', '/', '|', '@', '#', ' ']) {
      expect(variantKey(`a${sep}b`, 'c')).not.toBe(variantKey('a', `b${sep}c`));
    }
  });

  it('K1 adversarial: adjacent names cannot collide without a separator', async () => {
    const { variantKey } = await import(VARIANT_URL);
    expect(variantKey('ab', 'c')).not.toBe(variantKey('a', 'bc'));
  });

  it('K2: keys are disjoint for arbitrary asset names', async () => {
    const { variantKey } = await import(VARIANT_URL);
    expect(variantKey('a', 'b')).not.toBe(variantKey('1:a|1:b', undefined));
  });
});

describe('variant guards', () => {
  it('V3b guard: rock-wall pins fixture T-ROCK to the real asset', () => {
    const text = stripComments(readFileSync(new URL('../../assets/rock-wall.ts', import.meta.url), 'utf8'));
    expect(text).toContain('variants:');
    expect(text).toContain("red: '#b5593a'");
    expect(text).not.toContain('presets:');
  });

  it('PL0 guard: the pipeline keeps a piece with variant red', () => {
    type VariantPlace = Place & { variant?: string };
    const input = [{ asset: 'rock-wall', at: [0, 0, 0], variant: 'red' }] as VariantPlace[];
    const signed = withSignLanguage('meadow', input);
    expect(signed[0]).toBe(input[0]);
    expect((signed[0] as VariantPlace).variant).toBe('red');
    const dressed = arrivalDressing('meadow', input);
    expect(dressed[0]).toBe(input[0]);
    expect((dressed[0] as VariantPlace).variant).toBe('red');
  });

  it('W1: main.ts reads the seeded glob and calls the variant route', () => {
    const text = stripComments(readFileSync(new URL('../../src/scene/main.ts', import.meta.url), 'utf8'));
    expect(text).toContain('scenes/maps-seeded/*.ts');
    expect(text).toContain('resolveSeededRoute(');
    expect(text).toContain('resolveVariant(');
    expect(text).toContain('variantKey(');
  });

  it('Y0: Place carries an optional variant', () => {
    const p: Place = { asset: 'rock-wall', at: [0, 0, 0], variant: 'red' };
    const q: Place = { asset: 'rock-wall', at: [0, 0, 0] };
    expect(p.variant).toBe('red');
    expect(q.variant).toBe(undefined);
  });
});
