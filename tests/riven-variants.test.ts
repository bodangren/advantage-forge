import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import chibiBase from '../assets/avatar-base.js';
import type { AssetDefinition } from '../src/asset.js';
import { STARTER_SETS } from '../src/apk3d/avatar/starters.js';
import type { StarterSet } from '../src/apk3d/avatar/starters.js';

// Phase 2 Task 4, Red 1: the color slots, the options, and the presets of the Riven base.
// Real rows (tag [real]) read `packs/riven-lands/assets/avatar-base.ts`. The four default options
// of Task 1 already exist, so the default and slot-name rows pass at Red. The option, preset, and
// starter rows fail with a labeled message until Green adds the options and the presets.
// Fixture rows (tag [fixture]) prove each checker on inline data, so they pass at Red.
// No row builds the base: the textured build and the GLB checks belong to Green and the
// command check. Each real row loads the source inside its own `it`.

const ROOT = resolve(import.meta.dirname, '..');
const BASE_PATH = 'packs/riven-lands/assets/avatar-base.ts';
const SLOT_NAMES = ['skin', 'hair', 'eyes', 'cloth'] as const;
const EPSILON = 1e-9;
const HEX = /^#[0-9a-fA-F]{6}$/;

type Options = Readonly<Record<string, unknown>>;
type Variants = Readonly<Record<string, Options>>;
type Presets = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** The default option of each slot at Task 1: the chibi name and the Riven color. The plan says they stay unchanged. */
const DEFAULTS: Readonly<Record<(typeof SLOT_NAMES)[number], readonly [string, string]>> = {
  skin: ['fair', '#8c583c'],
  hair: ['brown', '#3d2f26'],
  eyes: ['brown', '#5a4030'],
  cloth: ['sky', '#7a826c'],
};

// ----------------------------------------------------------------------------- source loading

async function loadBase(): Promise<AssetDefinition> {
  const missing = !existsSync(resolve(ROOT, BASE_PATH));
  expect(missing, `missing source: ${BASE_PATH}`).toBe(false);
  const mod = (await import(pathToFileURL(resolve(ROOT, BASE_PATH)).href)) as { default: AssetDefinition };
  return mod.default;
}

const variantsOf = (def: AssetDefinition): Variants => (def.variants ?? {}) as Variants;
const presetsOf = (def: AssetDefinition): Presets | undefined => def.presets as Presets | undefined;
const CHIBI_VARIANTS = variantsOf(chibiBase);
const CHIBI_PRESETS = (presetsOf(chibiBase) ?? {}) as Presets;
const PRESET_NAMES = Object.keys(CHIBI_PRESETS);

// ----------------------------------------------------------------------------- the checkers

/** HSL saturation of a #rrggbb color, 0 to 1. A grey, a black, and a white have saturation 0. */
function hslSaturation(color: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return 0;
  const lightness = (max + min) / 2;
  return delta / (1 - Math.abs(2 * lightness - 1));
}

/** The slot names equal the chibi slot names, in the chibi order. Each message names the slot. */
function slotErrors(riven: Variants, chibi: Variants): string[] {
  const errors: string[] = [];
  const want = Object.keys(chibi);
  const got = Object.keys(riven);
  for (const slot of got) if (!want.includes(slot)) errors.push(`slot ${slot}: unexpected`);
  for (const slot of want) if (!got.includes(slot)) errors.push(`slot ${slot}: missing`);
  if (errors.length === 0 && got.join(',') !== want.join(',')) errors.push(`slot order [${got.join(', ')}] differs from [${want.join(', ')}]`);
  return errors;
}

/** The default (first) option of each slot keeps its Task 1 name and color. */
function defaultErrors(riven: Variants): string[] {
  const errors: string[] = [];
  for (const slot of SLOT_NAMES) {
    const options = riven[slot];
    const first = options ? Object.keys(options)[0] : undefined;
    if (first === undefined) {
      errors.push(`slot ${slot}: no default option`);
      continue;
    }
    const [name, color] = DEFAULTS[slot];
    if (first !== name) errors.push(`slot ${slot}: default option ${first} differs from ${name}`);
    const got = options![first];
    if (typeof got !== 'string' || got.toLowerCase() !== color) errors.push(`slot ${slot}: default option ${first} color ${String(got)} differs from ${color}`);
  }
  return errors;
}

/** The option names of one slot equal the chibi names, in the chibi order. Each message names the slot and the option. */
function optionErrors(slot: string, riven: Variants, chibi: Variants): string[] {
  const errors: string[] = [];
  const have = riven[slot];
  const base = chibi[slot];
  if (!have || !base) return [`slot ${slot}: not comparable`];
  const want = Object.keys(base);
  const got = Object.keys(have);
  for (const option of want) if (!got.includes(option)) errors.push(`slot ${slot}: option ${option} missing`);
  for (const option of got) if (!want.includes(option)) errors.push(`slot ${slot}: option ${option} extra`);
  if (errors.length === 0 && got.join(',') !== want.join(',')) errors.push(`slot ${slot}: option order [${got.join(', ')}] differs from [${want.join(', ')}]`);
  return errors;
}

/** Each Riven option is a #rrggbb color with a saturation at or below the chibi option of the same name. */
function saturationErrors(slot: string, riven: Variants, chibi: Variants): string[] {
  const errors: string[] = [];
  const have = riven[slot];
  const base = chibi[slot];
  if (!have || !base) return [`slot ${slot}: not comparable`];
  for (const [option, chibiColor] of Object.entries(base)) {
    const color = have[option];
    if (color === undefined) {
      errors.push(`slot ${slot}: option ${option} missing, so its saturation is not comparable`);
      continue;
    }
    if (typeof color !== 'string' || !HEX.test(color)) {
      errors.push(`slot ${slot}: option ${option} color ${String(color)} is not #rrggbb`);
      continue;
    }
    const mine = hslSaturation(color);
    const theirs = hslSaturation(String(chibiColor));
    if (mine > theirs + EPSILON) errors.push(`slot ${slot}: option ${option} saturation ${mine.toFixed(4)} is above the chibi ${theirs.toFixed(4)}`);
  }
  return errors;
}

/** The preset names equal the chibi preset names. A base with no presets fails and says so. */
function presetNameErrors(riven: Presets | undefined, chibi: Presets): string[] {
  const errors: string[] = [];
  const got = Object.keys(riven ?? {});
  if (got.length === 0) errors.push(`presets: none declared, the chibi base has ${Object.keys(chibi).length}`);
  for (const name of Object.keys(chibi)) if (!got.includes(name)) errors.push(`preset ${name}: missing`);
  for (const name of got) if (!(name in chibi)) errors.push(`preset ${name}: extra`);
  return errors;
}

/** Each pick of one preset equals the chibi pick of the same preset and slot. */
function presetPickErrors(name: string, riven: Presets | undefined, chibi: Presets): string[] {
  const have = riven?.[name];
  const base = chibi[name];
  if (!have) return [`preset ${name}: missing`];
  if (!base) return [`preset ${name}: extra`];
  const errors: string[] = [];
  for (const slot of new Set([...Object.keys(base), ...Object.keys(have)])) {
    if (have[slot] !== base[slot]) errors.push(`preset ${name}: slot ${slot} picks ${String(have[slot])} but the chibi picks ${String(base[slot])}`);
  }
  return errors;
}

/** Each pick of one preset names a slot and an option that the Riven variants declare. */
function presetOptionErrors(name: string, riven: Presets | undefined, variants: Variants): string[] {
  const have = riven?.[name];
  if (!have) return [`preset ${name}: missing`];
  const errors: string[] = [];
  for (const [slot, option] of Object.entries(have)) {
    const options = variants[slot];
    if (!options) errors.push(`preset ${name}: names unknown slot ${slot}`);
    else if (!(option in options)) errors.push(`preset ${name}: slot ${slot} names missing option ${option}`);
  }
  return errors;
}

/** Each tints pair of one starter set names an option that the Riven variants declare. */
function tintErrors(set: StarterSet, variants: Variants): string[] {
  const errors: string[] = [];
  for (const [slot, option] of Object.entries(set.tints)) {
    if (!variants[slot]?.[option]) errors.push(`starter ${set.id}: ${slot} option ${option} is not a Riven option`);
  }
  return errors;
}

/** A real row asserts the checker output with the messages as the assertion label, so a failure shows each message. */
function none(errors: string[]): void {
  expect(errors, errors.join('\n')).toEqual([]);
}

// ----------------------------------------------------------------------------- fixtures

/** A muted copy of a #rrggbb color: each channel moves halfway to the mean, so the saturation drops. */
function muted(color: string): string {
  const ch = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const mean = (ch[0]! + ch[1]! + ch[2]!) / 3;
  return '#' + ch.map((v) => Math.round((v + mean) / 2).toString(16).padStart(2, '0')).join('');
}

/** A complete valid Riven variants fixture: the chibi names and order, muted colors, the Task 1 defaults first. */
function goodVariants(): Variants {
  const out: Record<string, Record<string, unknown>> = {};
  for (const slot of SLOT_NAMES) {
    const options: Record<string, unknown> = {};
    for (const [option, color] of Object.entries(CHIBI_VARIANTS[slot]!)) options[option] = muted(String(color));
    options[Object.keys(options)[0]!] = DEFAULTS[slot][1];
    out[slot] = options;
  }
  return out;
}
const GOOD_VARIANTS = goodVariants();
const GOOD_PRESETS: Presets = JSON.parse(JSON.stringify(CHIBI_PRESETS)) as Presets;

function withSlot(variants: Variants, slot: string, options: Options): Variants {
  return { ...variants, [slot]: options };
}
function withoutOption(variants: Variants, slot: string, option: string): Variants {
  return withSlot(variants, slot, Object.fromEntries(Object.entries(variants[slot]!).filter(([name]) => name !== option)));
}
function renamedSlot(variants: Variants, from: string, to: string): Variants {
  return Object.fromEntries(Object.entries(variants).map(([name, options]) => [name === from ? to : name, options]));
}
function withPick(presets: Presets, preset: string, slot: string, option: string): Presets {
  return { ...presets, [preset]: { ...presets[preset]!, [slot]: option } };
}

/** For each slot: the second option and the last option, so a middle and an end option are each removed once. */
const REMOVAL_CASES: [string, string][] = SLOT_NAMES.flatMap((slot) => {
  const names = Object.keys(CHIBI_VARIANTS[slot]!);
  return [
    [slot, names[1]!],
    [slot, names[names.length - 1]!],
  ] as [string, string][];
});

// ----------------------------------------------------------------------------- real rows

describe('riven variants: slots and defaults (Task 1 already supplies these)', () => {
  it('[real] V1 the slot names are skin, hair, eyes, cloth, in the chibi order', async () => {
    const def = await loadBase();
    expect(Object.keys(variantsOf(def)), 'slot names of the Riven base').toEqual([...SLOT_NAMES]);
    none(slotErrors(variantsOf(def), CHIBI_VARIANTS));
  });

  it('[real] V2 the four default options of Task 1 stay unchanged', async () => {
    const def = await loadBase();
    expect(SLOT_NAMES.length, 'four slots are checked').toBe(4);
    none(defaultErrors(variantsOf(def)));
  });
});

describe('riven variants: option names and order equal the chibi base', () => {
  it.each([...SLOT_NAMES])('[real] V3 slot %s has the chibi option names in the chibi order', async (slot) => {
    const def = await loadBase();
    expect(Object.keys(CHIBI_VARIANTS[slot]!).length, `chibi ${slot} options`).toBeGreaterThan(1);
    none(optionErrors(slot, variantsOf(def), CHIBI_VARIANTS));
  });
});

describe('riven variants: each option is no more saturated than the chibi option', () => {
  it.each([...SLOT_NAMES])('[real] V4 slot %s: HSL saturation at or below the chibi option of the same name', async (slot) => {
    const def = await loadBase();
    none(saturationErrors(slot, variantsOf(def), CHIBI_VARIANTS));
  });

  it('[real] V5 the default option of each slot is below the chibi default in saturation (cloth sky is sage)', async () => {
    const def = await loadBase();
    const errors: string[] = [];
    for (const slot of SLOT_NAMES) {
      const [name] = DEFAULTS[slot];
      const mine = hslSaturation(String(variantsOf(def)[slot]?.[name]));
      const theirs = hslSaturation(String(CHIBI_VARIANTS[slot]![name]));
      if (!(mine <= theirs + EPSILON)) errors.push(`slot ${slot}: default ${name} saturation ${mine.toFixed(4)} is above the chibi ${theirs.toFixed(4)}`);
    }
    none(errors);
  });
});

describe('riven variants: presets equal the chibi base', () => {
  it('[real] V6 the preset names equal the chibi preset names', async () => {
    const def = await loadBase();
    expect(PRESET_NAMES.length, 'chibi presets').toBeGreaterThan(0);
    none(presetNameErrors(presetsOf(def), CHIBI_PRESETS));
  });

  it.each(PRESET_NAMES)('[real] V7 preset %s: every pick equals the chibi pick', async (name) => {
    const def = await loadBase();
    none(presetPickErrors(name, presetsOf(def), CHIBI_PRESETS));
  });

  it.each(PRESET_NAMES)('[real] V8 preset %s: every pick names a Riven slot and option', async (name) => {
    const def = await loadBase();
    none(presetOptionErrors(name, presetsOf(def), variantsOf(def)));
  });
});

describe('riven variants: the starter sets resolve on the Riven options', () => {
  it('[real] V9 the starter sets are listed, so the starter rows are not vacuous', () => {
    expect(STARTER_SETS.length, 'starter sets').toBeGreaterThanOrEqual(15);
    for (const set of STARTER_SETS) expect(Object.keys(set.tints).sort(), `starter ${set.id} tints`).toEqual([...SLOT_NAMES].sort());
  });

  it.each(STARTER_SETS.map((set) => [set.id, set] as const))('[real] V10 starter %s: every tints pair names an existing Riven option', async (_id, set) => {
    const def = await loadBase();
    none(tintErrors(set, variantsOf(def)));
  });
});

// ----------------------------------------------------------------------------- fixture rows

describe('riven variants: checkers on fixtures', () => {
  it('[fixture] G0 positive control: the good fixture passes every checker', () => {
    none(slotErrors(GOOD_VARIANTS, CHIBI_VARIANTS));
    none(defaultErrors(GOOD_VARIANTS));
    for (const slot of SLOT_NAMES) {
      none(optionErrors(slot, GOOD_VARIANTS, CHIBI_VARIANTS));
      none(saturationErrors(slot, GOOD_VARIANTS, CHIBI_VARIANTS));
    }
    none(presetNameErrors(GOOD_PRESETS, CHIBI_PRESETS));
    for (const name of PRESET_NAMES) {
      none(presetPickErrors(name, GOOD_PRESETS, CHIBI_PRESETS));
      none(presetOptionErrors(name, GOOD_PRESETS, GOOD_VARIANTS));
    }
    for (const set of STARTER_SETS) none(tintErrors(set, GOOD_VARIANTS));
  });

  it('[fixture] G1 the chibi base is a valid reference: four slots, more than one option each, and presets', () => {
    expect(Object.keys(CHIBI_VARIANTS)).toEqual([...SLOT_NAMES]);
    for (const slot of SLOT_NAMES) expect(Object.keys(CHIBI_VARIANTS[slot]!).length, `chibi ${slot} options`).toBeGreaterThan(1);
    expect(PRESET_NAMES.length, 'chibi presets').toBeGreaterThan(0);
  });

  it('[fixture] G2 the HSL saturation function matches hand values', () => {
    expect(hslSaturation('#808080')).toBe(0);
    expect(hslSaturation('#000000')).toBe(0);
    expect(hslSaturation('#ffffff')).toBe(0);
    expect(hslSaturation('#ff0000')).toBeCloseTo(1, 9);
    expect(hslSaturation('#c99a78')).toBeCloseTo(3 / 7, 9);
    expect(hslSaturation('#5f84ad')).toBeCloseTo(156 / 484, 9);
  });

  it.each(['outfit', 'clothing'])('[fixture] G3 a slot named %s instead of cloth fails and names the slot', (name) => {
    const errors = slotErrors(renamedSlot(GOOD_VARIANTS, 'cloth', name), CHIBI_VARIANTS);
    expect(errors).toContain(`slot ${name}: unexpected`);
    expect(errors).toContain('slot cloth: missing');
  });

  it.each(['outfit', 'clothing'])('[fixture] G4 an extra slot named %s fails and names the slot', (name) => {
    const errors = slotErrors({ ...GOOD_VARIANTS, [name]: { plain: '#808080' } }, CHIBI_VARIANTS);
    expect(errors).toEqual([`slot ${name}: unexpected`]);
  });

  it('[fixture] G5 a changed slot order fails', () => {
    const swapped: Variants = { hair: GOOD_VARIANTS.hair!, skin: GOOD_VARIANTS.skin!, eyes: GOOD_VARIANTS.eyes!, cloth: GOOD_VARIANTS.cloth! };
    expect(slotErrors(swapped, CHIBI_VARIANTS)).toEqual(['slot order [hair, skin, eyes, cloth] differs from [skin, hair, eyes, cloth]']);
  });

  it.each(REMOVAL_CASES)('[fixture] G6 slot %s without option %s fails and names both', (slot, option) => {
    const errors = optionErrors(slot, withoutOption(GOOD_VARIANTS, slot, option), CHIBI_VARIANTS);
    expect(errors).toEqual([`slot ${slot}: option ${option} missing`]);
  });

  it.each([...SLOT_NAMES])('[fixture] G7 slot %s with an extra option fails and names both', (slot) => {
    const extra = withSlot(GOOD_VARIANTS, slot, { ...GOOD_VARIANTS[slot]!, mauve: '#887788' });
    expect(optionErrors(slot, extra, CHIBI_VARIANTS)).toEqual([`slot ${slot}: option mauve extra`]);
  });

  it('[fixture] G8 the same options in another order fail and name the slot', () => {
    const names = Object.keys(GOOD_VARIANTS.hair!);
    const reordered = Object.fromEntries([...names.slice(1), names[0]!].map((name) => [name, GOOD_VARIANTS.hair![name]]));
    const errors = optionErrors('hair', withSlot(GOOD_VARIANTS, 'hair', reordered), CHIBI_VARIANTS);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^slot hair: option order \[/);
  });

  it('[fixture] G9 a changed default option name or color fails and names the slot', () => {
    const renamed = withSlot(GOOD_VARIANTS, 'skin', { pale: DEFAULTS.skin[1], ...Object.fromEntries(Object.entries(GOOD_VARIANTS.skin!).slice(1)) });
    expect(defaultErrors(renamed)).toEqual(['slot skin: default option pale differs from fair']);
    const recolored = withSlot(GOOD_VARIANTS, 'cloth', { ...GOOD_VARIANTS.cloth!, sky: '#5f84ad' });
    expect(defaultErrors(recolored)).toEqual(['slot cloth: default option sky color #5f84ad differs from #7a826c']);
    expect(defaultErrors(withSlot(GOOD_VARIANTS, 'eyes', {}))).toEqual(['slot eyes: no default option']);
  });

  it('[fixture] G10 saturation: equal to the chibi passes, above it fails with the slot, the option, and both values', () => {
    const equal = withSlot(GOOD_VARIANTS, 'hair', { ...GOOD_VARIANTS.hair!, black: CHIBI_VARIANTS.hair!.black });
    none(saturationErrors('hair', equal, CHIBI_VARIANTS));
    // The chibi teal is #2f6f6a. With its red channel lowered to 0x1f the color is more saturated.
    const above = withSlot(GOOD_VARIANTS, 'hair', { ...GOOD_VARIANTS.hair!, teal: '#1f6f6a' });
    const errors = saturationErrors('hair', above, CHIBI_VARIANTS);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^slot hair: option teal saturation 0\.\d{4} is above the chibi 0\.\d{4}$/);
  });

  it('[fixture] G11 a color that is not #rrggbb fails and names the slot and the option', () => {
    const bad = withSlot(GOOD_VARIANTS, 'eyes', { ...GOOD_VARIANTS.eyes!, blue: 'blue' });
    expect(saturationErrors('eyes', bad, CHIBI_VARIANTS)).toEqual(['slot eyes: option blue color blue is not #rrggbb']);
  });

  it('[fixture] G12 a missing option makes the saturation check fail, not pass vacuously', () => {
    const errors = saturationErrors('skin', withoutOption(GOOD_VARIANTS, 'skin', 'deep'), CHIBI_VARIANTS);
    expect(errors).toEqual(['slot skin: option deep missing, so its saturation is not comparable']);
  });

  it('[fixture] G13 a base with no presets fails the preset name check and says so', () => {
    expect(presetNameErrors(undefined, CHIBI_PRESETS)).toContain(`presets: none declared, the chibi base has ${PRESET_NAMES.length}`);
    expect(presetNameErrors({}, CHIBI_PRESETS)[0]).toMatch(/^presets: none declared/);
  });

  it('[fixture] G14 a missing and an extra preset each fail and name the preset', () => {
    const first = PRESET_NAMES[0]!;
    const rest: Presets = Object.fromEntries(Object.entries(GOOD_PRESETS).filter(([name]) => name !== first));
    expect(presetNameErrors(rest, CHIBI_PRESETS)).toEqual([`preset ${first}: missing`]);
    expect(presetNameErrors({ ...GOOD_PRESETS, meadow: GOOD_PRESETS[first]! }, CHIBI_PRESETS)).toEqual(['preset meadow: extra']);
  });

  it('[fixture] G15 a changed pick fails and names the preset and the slot', () => {
    const name = PRESET_NAMES[0]!;
    const want = CHIBI_PRESETS[name]!.cloth;
    expect(want, `the fixture needs a preset ${name} whose cloth pick is not sky`).not.toBe('sky');
    const changed = withPick(GOOD_PRESETS, name, 'cloth', 'sky');
    expect(presetPickErrors(name, changed, CHIBI_PRESETS)).toEqual([`preset ${name}: slot cloth picks sky but the chibi picks ${want}`]);
  });

  it('[fixture] G16 a preset that names a missing option fails and names the preset, the slot, and the option', () => {
    const name = PRESET_NAMES[0]!;
    const ghost = withPick(GOOD_PRESETS, name, 'hair', 'ghost');
    expect(presetOptionErrors(name, ghost, GOOD_VARIANTS)).toEqual([`preset ${name}: slot hair names missing option ghost`]);
    const cloth = CHIBI_PRESETS[name]!.cloth!;
    const trimmed = withoutOption(GOOD_VARIANTS, 'cloth', cloth);
    expect(presetOptionErrors(name, GOOD_PRESETS, trimmed)).toEqual([`preset ${name}: slot cloth names missing option ${cloth}`]);
  });

  it('[fixture] G17 a preset that names an unknown slot fails and names the slot', () => {
    const name = PRESET_NAMES[0]!;
    const outfit = withPick(GOOD_PRESETS, name, 'outfit', 'sky');
    expect(presetOptionErrors(name, outfit, GOOD_VARIANTS)).toEqual([`preset ${name}: names unknown slot outfit`]);
  });

  it('[fixture] G18 a starter pair that is not a Riven option fails and names the starter, the slot, and the option', () => {
    const set = STARTER_SETS[0]!;
    const option = set.tints.eyes;
    const errors = tintErrors(set, withoutOption(GOOD_VARIANTS, 'eyes', option));
    expect(errors).toEqual([`starter ${set.id}: eyes option ${option} is not a Riven option`]);
  });
});
