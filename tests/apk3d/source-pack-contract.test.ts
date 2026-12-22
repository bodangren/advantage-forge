/**
 * The launch pack contract (Phase 1 Task 1): `pack` in the launch context and in the model-pack
 * manifest. Rows T1-01 to T1-17 of the track test strategy, section 3. A Red row fails before the
 * contract exists; a Guard row passes before and after the contract, and a named mutation breaks it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as contracts from '../../src/apk3d/contracts/index.js';
import type { ModelPack } from '../../src/apk3d/contracts/model-asset.js';
import {
  assembleModelPack,
  editionModelIndex,
  modelEditionOf,
  type MeasuredModel,
} from '../../src/apk3d/contracts/model-pack.js';
import { SESSION_OPTIONS_DEFAULT, type SessionOptions } from '../../src/apk3d/factory/types.js';
import { readLaunchAvatar, starterLaunchAvatar } from '../../src/apk3d/avatar/launch.js';
import { DEFAULT_PACK_ID, listKnownPackIds } from '../../src/pack.js';

/** One measured model, as tests/apk3d/model-pack.test.ts builds it. */
const model = (name: string, extra: Partial<MeasuredModel> = {}): MeasuredModel => ({
  name,
  byteSize: 100_000,
  triangles: 4_000,
  textureSize: 512,
  skinned: false,
  clips: [],
  presets: [],
  forgeCommit: 'abc1234',
  ...extra,
});

/** A validated manifest without a `pack` key. Call it inside a test, so a missing symbol fails one row. */
const fixturePack = (): ModelPack => assembleModelPack('heroes', [model('knight', { skinned: true })]);

/** The manifest fixture with a Riven Lands `pack` value, parsed by the manifest schema. */
const rivenFixture = (): ModelPack =>
  contracts.modelPackSchema.parse({ ...fixturePack(), pack: 'riven-lands' });

/** The repository root, from this file at tests/apk3d/. */
const repo = new URL('../../', import.meta.url);

/** Every `pack.json` below a folder, recursively. */
function packJsonFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...packJsonFiles(path));
    else if (entry.name === 'pack.json') found.push(path);
  }
  return found;
}

/** The regression files of strategy section 3.5: the Green command runs them with no change. */
const REGRESSION_FILES = [
  'tests/apk3d/model-pack.test.ts',
  'tests/apk3d/budget.test.ts',
  'tests/apk3d/pack-loader.test.ts',
  'tests/apk3d/pack-bindings.test.ts',
  'tests/apk3d/sprite-parity.test.ts',
  'tests/apk3d/avatar-launch.test.ts',
  'tests/apk3d/monorepo-handoff.test.ts',
  'tests/apk3d/contracts.test.ts',
  'tests/apk3d/imports.test.ts',
  'tests/apk3d/factory.test.ts',
  'tests/pack.test.ts',
];

describe('launch pack contract', () => {
  it('T1-01 LAUNCH_PACK_IDS and launchPackSchema hold chibi-quest then riven-lands', () => {
    expect([...contracts.LAUNCH_PACK_IDS]).toEqual(['chibi-quest', 'riven-lands']);
    expect(contracts.launchPackSchema.options).toEqual(['chibi-quest', 'riven-lands']);
    expect(contracts.launchPackSchema.safeParse('nope').success).toBe(false);
  });

  it('T1-02 the default launch pack is chibi-quest, and a given pack wins', () => {
    expect(contracts.DEFAULT_LAUNCH_PACK).toBe('chibi-quest');
    expect(contracts.launchPackOf(undefined)).toBe('chibi-quest');
    expect(contracts.launchPackOf({})).toBe('chibi-quest');
    expect(contracts.launchPackOf({ pack: 'riven-lands' })).toBe('riven-lands');
  });

  it('T1-03 the reader gives the default for undefined and each id as given', () => {
    expect(contracts.readLaunchPack(undefined)).toEqual({ pack: 'chibi-quest' });
    expect(contracts.readLaunchPack('chibi-quest')).toEqual({ pack: 'chibi-quest' });
    expect(contracts.readLaunchPack('riven-lands')).toEqual({ pack: 'riven-lands' });
  });

  it('T1-04 the reader refuses a value that is not a launch pack id, with no fallback', () => {
    const bad: unknown[] = [
      '',
      'Riven-Lands',
      'riven_lands',
      'nope',
      ' riven-lands',
      '../riven-lands',
      null,
      5,
      {},
      [],
    ];
    for (const value of bad) {
      const read = contracts.readLaunchPack(value);
      expect('error' in read, String(value)).toBe(true);
      if ('error' in read) {
        expect(Object.keys(read)).toEqual(['error']);
        expect(read.error).toMatch(/^pack:/);
      }
    }
  });
});

describe('model pack manifest', () => {
  it('T1-05 a manifest with pack riven-lands parses and keeps the key', () => {
    const parsed = contracts.modelPackSchema.parse({ ...fixturePack(), pack: 'riven-lands' });
    expect(parsed.pack).toBe('riven-lands');
  });

  it('T1-06 a manifest without pack parses, and the output writes no pack key', () => {
    const parsed = contracts.modelPackSchema.parse(fixturePack());
    expect('pack' in parsed).toBe(false);
    expect(contracts.modelPackJson(parsed)).not.toContain('"pack":');
  });

  it('T1-07a a manifest pack of a wrong value fails at the pack path', () => {
    const bad: unknown[] = ['', 'nope', null, 5];
    for (const value of bad) {
      const result = contracts.modelPackSchema.safeParse({ ...fixturePack(), pack: value });
      expect(result.success, String(value)).toBe(false);
      if (!result.success) expect(result.error.issues.map((issue) => issue.path)).toEqual([['pack']]);
    }
  });

  it('T1-07b an unknown extra key and a wrong byteSize still fail', () => {
    const extra = contracts.modelPackSchema.safeParse({ ...fixturePack(), extra: 1 });
    expect(extra.success).toBe(false);
    if (!extra.success) expect(extra.error.issues.map((issue) => issue.code)).toContain('unrecognized_keys');
    const pack = fixturePack();
    const wrong = contracts.modelPackSchema.safeParse({ ...pack, byteSize: pack.byteSize + 1 });
    expect(wrong.success).toBe(false);
    if (!wrong.success) expect(wrong.error.issues.map((issue) => issue.path)).toEqual([['byteSize']]);
  });

  it('T1-08 every committed pack.json round-trips byte for byte', () => {
    const root = fileURLToPath(repo);
    const files = [
      ...packJsonFiles(join(root, 'demo/public/packs')),
      ...packJsonFiles(join(root, 'demo/public/avatar-pack')),
    ];
    // A4: an empty or partial scan must fail, so the count and the ids are both checked.
    expect(files.length).toBeGreaterThanOrEqual(12);
    const ids = new Set<string>();
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      const parsed = contracts.modelPackSchema.parse(JSON.parse(text));
      expect(contracts.modelPackJson(parsed), file).toBe(text);
      ids.add(parsed.id);
      if (!('pack' in parsed)) expect(text, file).not.toContain('"pack":');
    }
    for (const id of contracts.MODEL_PACK_IDS) expect([...ids], id).toContain(id);
    expect(files.some((file) => file.split(sep).includes('avatar-pack'))).toBe(true);
  });

  it('T1-09a a manifest with the explicit default pack parses', () => {
    expect(contracts.modelPackSchema.parse({ ...fixturePack(), pack: 'chibi-quest' }).pack).toBe(
      'chibi-quest',
    );
  });

  it('T1-09b assembly writes no pack key for the default', () => {
    expect('pack' in assembleModelPack('heroes', [model('knight')])).toBe(false);
  });

  it('T1-10a the manifest schema has exactly the six keys', () => {
    expect(Object.keys(contracts.modelPackSchema.shape).sort()).toEqual([
      'byteSize',
      'files',
      'id',
      'pack',
      'root',
      'version',
    ]);
  });

  it('T1-10b a Riven manifest carries no hash field', () => {
    expect(contracts.modelPackJson(rivenFixture())).not.toMatch(/sha256|hash/i);
  });

  it('T1-13 an edition keeps the pack of its manifest and resolves its files', () => {
    const riven = rivenFixture();
    const edition = modelEditionOf({ heroes: riven }, ['knight']);
    expect(edition.packs.heroes?.pack).toBe('riven-lands');
    expect(editionModelIndex(edition).path('knight')).toBe(`${riven.root}/knight.glb`);
  });
});

describe('launch context and pack drift', () => {
  it('T1-11a SessionOptions takes a launch pack, and a non-pack is a type error', () => {
    const o: SessionOptions = { helper: false, hero: 'knight', looks: {}, pack: 'riven-lands' };
    // @ts-expect-error 'nope' is not a launch pack id
    const bad: SessionOptions = { helper: false, hero: 'knight', looks: {}, pack: 'nope' };
    expect(o).toMatchObject({ pack: 'riven-lands' });
    expect(bad).toMatchObject({ pack: 'nope' });
    expect(contracts.readLaunchPack('riven-lands')).toEqual({ pack: 'riven-lands' });
  });

  it('T1-11b the session options default has no pack key', () => {
    expect('pack' in SESSION_OPTIONS_DEFAULT).toBe(false);
  });

  it('T1-12 the launch avatar schema still refuses a pack key', () => {
    const good = starterLaunchAvatar('knight');
    expect(good).toBeDefined();
    if (!good) throw new Error('no knight starter avatar');
    expect(readLaunchAvatar(good)).toEqual({ avatar: good });
    const withPack = readLaunchAvatar({ ...good, pack: 'riven-lands' });
    expect('error' in withPack).toBe(true);
    if ('error' in withPack) expect(withPack.error).toMatch(/^avatar:/);
  });

  it('T1-14 the launch pack ids match the source pack list of src/pack.ts', () => {
    expect([...contracts.LAUNCH_PACK_IDS]).toEqual(listKnownPackIds());
    expect(contracts.DEFAULT_LAUNCH_PACK).toBe(DEFAULT_PACK_ID);
  });

  it('T1-15 the pack contract imports only zod', () => {
    const text = readFileSync(new URL('../../src/apk3d/contracts/source-pack.ts', import.meta.url), 'utf8');
    const specifiers = [...text.matchAll(/(?:from\s+|import\s+)['"]([^'"]+)['"]/g)].map((match) => match[1]);
    expect(specifiers).toEqual(['zod']);
  });

  it('T1-16 the regression files of section 3.5 exist and do not import the new contract directly', () => {
    for (const file of REGRESSION_FILES) {
      const text = readFileSync(new URL(file, repo), 'utf8');
      expect(text.length, file).toBeGreaterThan(0);
      expect(text, file).not.toContain('contracts/source-pack.js');
    }
  });

  it('T1-17 factory types import LaunchPack from the contract file, not the barrel', () => {
    const text = readFileSync(new URL('../../src/apk3d/factory/types.ts', import.meta.url), 'utf8');
    const importsFrom = (specifier: string): string[] => {
      const escaped = specifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(`import\\s+(?:type\\s+)?\\{[^}]*\\}\\s+from\\s+'${escaped}';`, 'gs');
      return [...text.matchAll(pattern)].map((match) => match[0]);
    };
    expect(importsFrom('../contracts/source-pack.js').some((line) => /\bLaunchPack\b/.test(line))).toBe(true);
    expect(importsFrom('../contracts/index.js').join('\n')).not.toContain('LaunchPack');
  });
});
