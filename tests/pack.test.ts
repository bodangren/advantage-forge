import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

// Phase 1 Red rows for the source pack contract. The pack module arrives in
// Phase 2, so resolver rows load it lazily and each row fails alone at Red.

interface SourcePackManifest {
  id: string;
  audience: string;
  baseCharacter: string;
  fitContractPath: string;
  spritePackId: string;
}

interface ResolvedPack {
  id: string;
  manifest: SourcePackManifest;
  isDefault: boolean;
  rootDir: string;
  assetsDir: string;
  partsDir: string;
  scenesDir: string;
  outDir: string;
  reviewsFile: string;
  avatarCatalogFile: string;
  manifestFile: string | null;
}

interface PackModule {
  DEFAULT_PACK_ID: string;
  PACK_ID_PATTERN: RegExp;
  RESERVED_PACK_IDS: ReadonlySet<string>;
  DEFAULT_SOURCE_PACK: SourcePackManifest;
  sourcePackManifestSchema: { safeParse: (value: unknown) => { success: boolean } };
  REPO_ROOT: string;
  findRepoRoot: (startDir: string) => string;
  checkPackId: (id: string) => void;
  listKnownPackIds: (rootDir?: string) => string[];
  resolveSourcePack: (
    requestedId?: string,
    rootDir?: string,
    env?: Readonly<Record<string, string | undefined>>,
  ) => ResolvedPack;
  sourcePackOutDir: (pack: ResolvedPack, outName: string) => string;
  removeFlatFolder: (flatDir: string, outRoot: string) => void;
}

interface PipelineModule {
  ROOT: string;
  ASSET_DIR: string;
  OUT_DIR: string;
  listAssets: (pack?: ResolvedPack) => string[];
  assetPath: (name: string, pack?: ResolvedPack) => string;
  checkDefinition: (mod: unknown, name: string, pack?: ResolvedPack) => unknown;
}

const ROOT = resolve(import.meta.dirname, '..');

const loadPack = async (): Promise<PackModule> => {
  // @ts-ignore -- src/pack.ts is created in Phase 2. The lazy import keeps each row alive at Red.
  const mod: unknown = await import('../src/pack.js');
  return mod as PackModule;
};

const loadPipeline = async (): Promise<PipelineModule> => {
  const mod: unknown = await import('../src/pipeline.js');
  return mod as PipelineModule;
};

const DEFAULT_MANIFEST: SourcePackManifest = {
  id: 'chibi-quest',
  audience: 'primary',
  baseCharacter: 'avatar-base',
  fitContractPath: 'docs/equipment-fit.md',
  spritePackId: 'primary-chibi-2d',
};

function manifestFor(id: string): SourcePackManifest {
  return {
    id,
    audience: 'secondary',
    baseCharacter: 'humanoid-kind',
    fitContractPath: `packs/${id}/fit.md`,
    spritePackId: 'secondary-riven-2d',
  };
}

const RIVEN_MANIFEST: SourcePackManifest = manifestFor('riven-lands');

const PACK_KEYS_SORTED = [
  'assetsDir',
  'avatarCatalogFile',
  'id',
  'isDefault',
  'manifest',
  'manifestFile',
  'outDir',
  'partsDir',
  'reviewsFile',
  'rootDir',
  'scenesDir',
];

const DEFAULT_PACK_PATHS = {
  id: 'chibi-quest',
  isDefault: true,
  assetsDir: 'assets',
  partsDir: 'assets/parts',
  scenesDir: 'scenes',
  outDir: 'out',
  reviewsFile: 'docs/character-reviews.json',
  avatarCatalogFile: 'docs/avatar-catalog.tsv',
  manifestFile: null,
};

const RIVEN_PACK_PATHS = {
  id: 'riven-lands',
  isDefault: false,
  assetsDir: 'packs/riven-lands/assets',
  partsDir: 'packs/riven-lands/assets/parts',
  scenesDir: 'packs/riven-lands/scenes',
  outDir: 'out/riven-lands',
  reviewsFile: 'packs/riven-lands/reviews.json',
  avatarCatalogFile: 'packs/riven-lands/avatar-catalog.tsv',
  manifestFile: 'packs/riven-lands/pack.json',
};

function makeRoot(): string {
  return mkdtempSync(join(tmpdir(), 'forge-pack-'));
}

function cleanupRoot(root: string): void {
  if (!root.startsWith(tmpdir())) throw new Error(`Refusing to remove a path outside the temp folder: ${root}`);
  rmSync(root, { recursive: true, force: true });
}

function writeFile(root: string, path: string, content: string): void {
  const target = join(root, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}

function withoutKey(obj: SourcePackManifest, key: string): Partial<SourcePackManifest> {
  const copy: Record<string, unknown> = { ...obj };
  delete copy[key];
  return copy as Partial<SourcePackManifest>;
}

function writePack(root: string, id: string, manifest: SourcePackManifest = manifestFor(id)): void {
  writeFile(root, `packs/${id}/pack.json`, `${JSON.stringify(manifest, null, 2)}\n`);
}

function throwMessage(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('Expected the call to throw, but it returned.');
}

function invalidIdMessage(id: string): string {
  return `Invalid source pack id '${id}': use lower-case letters, digits, and hyphens only.`;
}

function reservedIdMessage(id: string): string {
  return `Invalid source pack id '${id}': '${id}' is reserved for the out/${id}/ folder.`;
}

function runForge(args: string[], extraEnv: Record<string, string> = {}) {
  const env: Record<string, string | undefined> = { ...process.env, FORGE_SLOTS: '0' };
  delete env.FORGE_PACK;
  Object.assign(env, extraEnv);
  return spawnSync(join(ROOT, 'forge'), args, {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 120_000,
    env,
  });
}

describe('riven pack layout contract', () => {
  it('PACK-01 default resolver returns the eleven default fields on an empty root', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      const mod = await loadPack();
      const pack = mod.resolveSourcePack(undefined, root, {});
      expect(Object.keys(pack).sort()).toEqual(PACK_KEYS_SORTED);
      expect(pack.id).toBe('chibi-quest');
      expect(pack.isDefault).toBe(true);
      expect(pack.manifest).toEqual(DEFAULT_MANIFEST);
      expect(pack.manifest).toEqual(mod.DEFAULT_SOURCE_PACK);
      expect(pack.rootDir).toBe(root);
      expect(pack.assetsDir).toBe(join(root, 'assets'));
      expect(pack.partsDir).toBe(join(root, 'assets', 'parts'));
      expect(pack.scenesDir).toBe(join(root, 'scenes'));
      expect(pack.outDir).toBe(join(root, 'out'));
      expect(pack.reviewsFile).toBe(join(root, 'docs', 'character-reviews.json'));
      expect(pack.avatarCatalogFile).toBe(join(root, 'docs', 'avatar-catalog.tsv'));
      expect(pack.manifestFile).toBeNull();
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-01b findRepoRoot and pipeline roots name the repository root', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      mkdirSync(join(root, 'assets'), { recursive: true });
      writeFileSync(join(root, 'package.json'), '{}\n');
      const start = join(root, 'packs', 'riven-lands', 'assets', 'parts');
      mkdirSync(start, { recursive: true });
      const mod = await loadPack();
      const pl = await loadPipeline();
      expect(mod.findRepoRoot(start)).toBe(root);
      expect(mod.REPO_ROOT).toBe(resolve(import.meta.dirname, '..'));
      expect(pl.ROOT).toBe(mod.REPO_ROOT);
      expect(pl.ASSET_DIR).toBe(join(mod.REPO_ROOT, 'assets'));
      expect(pl.OUT_DIR).toBe(join(mod.REPO_ROOT, 'out'));
      const pack = mod.resolveSourcePack(undefined, undefined, {});
      expect(pack.rootDir).toBe(mod.REPO_ROOT);
      expect(pack.assetsDir).toBe(join(mod.REPO_ROOT, 'assets'));
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-02 a fixture riven-lands pack returns the pack paths', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writePack(root, 'riven-lands', RIVEN_MANIFEST);
      const mod = await loadPack();
      const pack = mod.resolveSourcePack('riven-lands', root, {});
      expect(Object.keys(pack).sort()).toEqual(PACK_KEYS_SORTED);
      expect(pack.id).toBe('riven-lands');
      expect(pack.isDefault).toBe(false);
      expect(pack.manifest).toEqual(RIVEN_MANIFEST);
      expect(typeof pack.rootDir).toBe('string');
      expect(isAbsolute(pack.rootDir)).toBe(true);
      expect(pack.assetsDir).toBe(join(root, 'packs', 'riven-lands', 'assets'));
      expect(pack.partsDir).toBe(join(root, 'packs', 'riven-lands', 'assets', 'parts'));
      expect(pack.scenesDir).toBe(join(root, 'packs', 'riven-lands', 'scenes'));
      expect(pack.outDir).toBe(join(root, 'out', 'riven-lands'));
      expect(pack.reviewsFile).toBe(join(root, 'packs', 'riven-lands', 'reviews.json'));
      expect(pack.avatarCatalogFile).toBe(join(root, 'packs', 'riven-lands', 'avatar-catalog.tsv'));
      expect(pack.manifestFile).toBe(join(root, 'packs', 'riven-lands', 'pack.json'));
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-02b a varied valid manifest with audience primary resolves its own values', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      const alphaManifest: SourcePackManifest = {
        id: 'alpha',
        audience: 'primary',
        baseCharacter: 'avatar-base',
        fitContractPath: 'docs/equipment-fit.md',
        spritePackId: 'primary-chibi-2d',
      };
      writePack(root, 'alpha', alphaManifest);
      const mod = await loadPack();
      expect(mod.sourcePackManifestSchema.safeParse(alphaManifest).success).toBe(true);
      const pack = mod.resolveSourcePack('alpha', root, {});
      expect(Object.keys(pack).sort()).toEqual(PACK_KEYS_SORTED);
      expect(pack.id).toBe('alpha');
      expect(pack.isDefault).toBe(false);
      expect(pack.manifest).toEqual(alphaManifest);
      expect(typeof pack.rootDir).toBe('string');
      expect(isAbsolute(pack.rootDir)).toBe(true);
      expect(pack.assetsDir).toBe(join(root, 'packs', 'alpha', 'assets'));
      expect(pack.partsDir).toBe(join(root, 'packs', 'alpha', 'assets', 'parts'));
      expect(pack.scenesDir).toBe(join(root, 'packs', 'alpha', 'scenes'));
      expect(pack.outDir).toBe(join(root, 'out', 'alpha'));
      expect(pack.reviewsFile).toBe(join(root, 'packs', 'alpha', 'reviews.json'));
      expect(pack.avatarCatalogFile).toBe(join(root, 'packs', 'alpha', 'avatar-catalog.tsv'));
      expect(pack.manifestFile).toBe(join(root, 'packs', 'alpha', 'pack.json'));
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-03 explicit chibi-quest equals the default and reads no manifest file', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writeFile(root, 'packs/chibi-quest/pack.json', '{not json');
      const mod = await loadPack();
      const pack = mod.resolveSourcePack('chibi-quest', root, {});
      expect(pack.id).toBe('chibi-quest');
      expect(pack.isDefault).toBe(true);
      expect(pack.manifest).toEqual(DEFAULT_MANIFEST);
      expect(pack.assetsDir).toBe(join(root, 'assets'));
      expect(pack.partsDir).toBe(join(root, 'assets', 'parts'));
      expect(pack.scenesDir).toBe(join(root, 'scenes'));
      expect(pack.outDir).toBe(join(root, 'out'));
      expect(pack.reviewsFile).toBe(join(root, 'docs', 'character-reviews.json'));
      expect(pack.avatarCatalogFile).toBe(join(root, 'docs', 'avatar-catalog.tsv'));
      expect(pack.manifestFile).toBeNull();
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-04 sourcePackOutDir builds default and pack folders with suffix names intact', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writePack(root, 'riven-lands', RIVEN_MANIFEST);
      const mod = await loadPack();
      const fallback = mod.resolveSourcePack(undefined, root, {});
      const pack = mod.resolveSourcePack('riven-lands', root, {});
      const cases: [ResolvedPack, string, string][] = [
        [fallback, 'rogue', join(root, 'out', 'rogue')],
        [
          fallback,
          'avatar-base+knight-helm+capped',
          join(root, 'out', 'avatar-base+knight-helm+capped'),
        ],
        [pack, 'pack-smoke', join(root, 'out', 'riven-lands', 'pack-smoke')],
        [
          pack,
          'avatar-base+knight-helm+capped+tucked+reduced',
          join(root, 'out', 'riven-lands', 'avatar-base+knight-helm+capped+tucked+reduced'),
        ],
      ];
      for (const [owner, outName, expected] of cases) {
        const result = mod.sourcePackOutDir(owner, outName);
        expect(result).toBe(expected);
        expect(relative(owner.outDir, result).split(sep)).not.toContain('..');
      }
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-05 FORGE_PACK only selects the environment pack', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writePack(root, 'riven-lands', RIVEN_MANIFEST);
      const mod = await loadPack();
      const fromEnv = mod.resolveSourcePack(undefined, root, { FORGE_PACK: 'riven-lands' });
      expect(fromEnv.id).toBe('riven-lands');
      expect(fromEnv.isDefault).toBe(false);
      expect(mod.resolveSourcePack(undefined, root, { FORGE_PACK: '' }).isDefault).toBe(true);
      expect(mod.resolveSourcePack(undefined, root, {}).isDefault).toBe(true);
      expect(mod.resolveSourcePack(undefined, root, { FORGE_PACK: undefined }).isDefault).toBe(true);
      for (const bad of ['  ', 'riven-lands ', 'BAD']) {
        expect(throwMessage(() => mod.resolveSourcePack(undefined, root, { FORGE_PACK: bad }))).toBe(
          invalidIdMessage(bad),
        );
      }
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-06 the pack option wins over FORGE_PACK', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writePack(root, 'riven-lands', RIVEN_MANIFEST);
      const mod = await loadPack();
      expect(mod.resolveSourcePack('chibi-quest', root, { FORGE_PACK: 'riven-lands' }).isDefault).toBe(true);
      const pack = mod.resolveSourcePack('riven-lands', root, { FORGE_PACK: 'chibi-quest' });
      expect(pack.id).toBe('riven-lands');
      expect(pack.isDefault).toBe(false);
      expect(throwMessage(() => mod.resolveSourcePack('BAD', root, { FORGE_PACK: 'riven-lands' }))).toBe(
        invalidIdMessage('BAD'),
      );
      expect(throwMessage(() => mod.resolveSourcePack('', root, { FORGE_PACK: 'riven-lands' }))).toBe(
        invalidIdMessage(''),
      );
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-07 an unknown id gives the exact unknown pack message', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writePack(root, 'riven-lands', RIVEN_MANIFEST);
      const mod = await loadPack();
      expect(throwMessage(() => mod.resolveSourcePack('nope', root, {}))).toBe(
        "Unknown source pack 'nope'. Known packs: chibi-quest, riven-lands.",
      );
    } finally {
      cleanupRoot(root);
    }
  });

  it.each([
    { label: '../x', id: '../x' },
    { label: 'a/b', id: 'a/b' },
    { label: 'UPPER', id: 'UPPER' },
    { label: 'a.b', id: 'a.b' },
    { label: '', id: '' },
    { label: '..', id: '..' },
    { label: 'riven-lands\\n', id: 'riven-lands\n' },
    { label: ' riven-lands', id: ' riven-lands' },
  ])('PACK-08 invalid id "$label" throws the exact invalid-id text', async ({ id }) => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      const mod = await loadPack();
      expect(throwMessage(() => mod.checkPackId(id))).toBe(invalidIdMessage(id));
      expect(throwMessage(() => mod.resolveSourcePack(id, root, {}))).toBe(invalidIdMessage(id));
      expect(() => mod.checkPackId('riven-lands')).not.toThrow();
      expect(mod.PACK_ID_PATTERN.source).toBe('^[a-z0-9-]+$');
      expect(mod.PACK_ID_PATTERN.flags).toBe('');
    } finally {
      cleanupRoot(root);
    }
  });

  it.each([
    { suffix: 'a', id: 'packs', fixture: 'a missing manifest' },
    { suffix: 'b', id: 'preview', fixture: 'invalid JSON' },
    { suffix: 'c', id: 'review', fixture: 'a schema-invalid manifest' },
  ])('PACK-09$suffix reserved id "$id" with $fixture throws the exact reserved text', async ({ id, fixture }) => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      if (fixture === 'a missing manifest') {
        mkdirSync(join(root, 'packs', id), { recursive: true });
      } else if (fixture === 'invalid JSON') {
        writeFile(root, `packs/${id}/pack.json`, '{not json');
      } else {
        writeFile(root, `packs/${id}/pack.json`, `${JSON.stringify({ id })}\n`);
      }
      const mod = await loadPack();
      expect(throwMessage(() => mod.checkPackId(id))).toBe(reservedIdMessage(id));
      expect(throwMessage(() => mod.resolveSourcePack(id, root, {}))).toBe(reservedIdMessage(id));
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-09d RESERVED_PACK_IDS holds packs, preview and review', async () => {
    expect.hasAssertions();
    const mod = await loadPack();
    expect([...mod.RESERVED_PACK_IDS].sort()).toEqual(['packs', 'preview', 'review']);
  });

  it('PACK-10 an asset name as pack id gives the exact unknown pack message', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writePack(root, 'riven-lands', RIVEN_MANIFEST);
      writeFile(root, 'assets/rogue.ts', 'export default {};\n');
      const mod = await loadPack();
      expect(throwMessage(() => mod.resolveSourcePack('rogue', root, {}))).toBe(
        "Unknown source pack 'rogue'. Known packs: chibi-quest, riven-lands.",
      );
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-11 a pack folder without pack.json gives the exact no-manifest message', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      mkdirSync(join(root, 'packs', 'ghost', 'assets'), { recursive: true });
      const mod = await loadPack();
      expect(throwMessage(() => mod.resolveSourcePack('ghost', root, {}))).toBe(
        "Source pack 'ghost' has no pack.json at packs/ghost/pack.json.",
      );
      expect(mod.listKnownPackIds(root)).toEqual(['chibi-quest']);
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-12 invalid JSON in pack.json gives the invalid manifest prefix', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writeFile(root, 'packs/broken/pack.json', '{not json');
      const mod = await loadPack();
      const message = throwMessage(() => mod.resolveSourcePack('broken', root, {}));
      expect(message.startsWith('Invalid pack.json at packs/broken/pack.json: ')).toBe(true);
      expect(message).toMatch(/^Invalid pack\.json at packs\/broken\/pack\.json: .+\.$/);
      expect(message).not.toContain(root);
    } finally {
      cleanupRoot(root);
    }
  });

  it.each([
    { suffix: 'a', label: 'an unknown key', bad: { ...RIVEN_MANIFEST, extra: 'x' } },
    { suffix: 'b', label: 'a missing id', bad: withoutKey(RIVEN_MANIFEST, 'id') },
    { suffix: 'c', label: 'a missing audience', bad: withoutKey(RIVEN_MANIFEST, 'audience') },
    { suffix: 'd', label: 'a missing baseCharacter', bad: withoutKey(RIVEN_MANIFEST, 'baseCharacter') },
    { suffix: 'e', label: 'a missing fitContractPath', bad: withoutKey(RIVEN_MANIFEST, 'fitContractPath') },
    { suffix: 'f', label: 'a missing spritePackId', bad: withoutKey(RIVEN_MANIFEST, 'spritePackId') },
    { suffix: 'g', label: 'audience tertiary', bad: { ...RIVEN_MANIFEST, audience: 'tertiary' } },
    { suffix: 'h', label: 'sprite pack id Secondary_Riven', bad: { ...RIVEN_MANIFEST, spritePackId: 'Secondary_Riven' } },
    { suffix: 'i', label: 'an empty baseCharacter', bad: { ...RIVEN_MANIFEST, baseCharacter: '' } },
    { suffix: 'j', label: 'an empty fitContractPath', bad: { ...RIVEN_MANIFEST, fitContractPath: '' } },
    { suffix: 'k', label: 'id riven_lands', bad: { ...RIVEN_MANIFEST, id: 'riven_lands' } },
  ])('PACK-13$suffix schema rejects $label', async ({ bad }) => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writeFile(root, 'packs/riven-lands/pack.json', `${JSON.stringify(bad, null, 2)}\n`);
      const mod = await loadPack();
      expect(mod.sourcePackManifestSchema.safeParse(bad).success).toBe(false);
      expect(mod.sourcePackManifestSchema.safeParse(RIVEN_MANIFEST).success).toBe(true);
      expect(throwMessage(() => mod.resolveSourcePack('riven-lands', root, {}))).toMatch(
        /^Invalid pack\.json at packs\/riven-lands\/pack\.json: [\s\S]+\.$/,
      );
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-14 a manifest id that differs from the folder names both ids', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writePack(root, 'alpha', { ...manifestFor('alpha'), id: 'beta' });
      const mod = await loadPack();
      const message = throwMessage(() => mod.resolveSourcePack('alpha', root, {}));
      expect(message).toMatch(/^Invalid pack\.json at packs\/alpha\/pack\.json: [\s\S]+\.$/);
      expect(message).toContain('beta');
      expect(message).toContain('alpha');
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-15 a valid pack without an assets folder gives an empty list and the pack error text', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writePack(root, 'riven-lands', RIVEN_MANIFEST);
      const mod = await loadPack();
      const pl = await loadPipeline();
      const pack = mod.resolveSourcePack('riven-lands', root, {});
      expect(pl.listAssets(pack)).toEqual([]);
      expect(throwMessage(() => pl.assetPath('x', pack))).toBe(
        "No asset 'x' in packs/riven-lands/assets/. Known assets: (none).",
      );
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-15b listAssets reads only top-level pack assets in sorted order', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writePack(root, 'riven-lands', RIVEN_MANIFEST);
      writeFile(root, 'packs/riven-lands/assets/b.ts', 'export default {};\n');
      writeFile(root, 'packs/riven-lands/assets/a.ts', 'export default {};\n');
      writeFile(root, 'packs/riven-lands/assets/_hidden.ts', 'export default {};\n');
      writeFile(root, 'packs/riven-lands/assets/notes.md', 'notes\n');
      writeFile(root, 'packs/riven-lands/assets/parts/c.ts', 'export default {};\n');
      const mod = await loadPack();
      const pl = await loadPipeline();
      const pack = mod.resolveSourcePack('riven-lands', root, {});
      expect(pl.listAssets(pack)).toEqual(['a', 'b']);
      expect(pl.listAssets()).toContain('rogue');
      expect(pl.listAssets()).toEqual(pl.listAssets(mod.resolveSourcePack(undefined, undefined, {})));
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-16 the CLI gives the pack error before the asset error and builds nothing', { timeout: 150_000 }, async () => {
    expect.hasAssertions();
    const evilOut = join(ROOT, 'out', 'evil');
    const evilAtRoot = join(ROOT, 'evil');
    expect(existsSync(evilOut)).toBe(false);
    expect(existsSync(evilAtRoot)).toBe(false);
    const result = runForge(['render', '../evil', '--pack', 'BAD']);
    expect(result.stderr).toBe(`${invalidIdMessage('BAD')}\n`);
    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(existsSync(evilOut)).toBe(false);
    expect(existsSync(evilAtRoot)).toBe(false);
  });

  it('PACK-16b the CLI keeps only the asset error for a valid pack', { timeout: 150_000 }, async () => {
    expect.hasAssertions();
    const result = runForge(['render', '../evil', '--pack', 'riven-lands']);
    expect(result.stderr).toBe("Invalid asset name '../evil': an asset name has no path separator.\n");
    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
  });

  it('PACK-17a pack-paths prints the nine default JSON values only', { timeout: 150_000 }, async () => {
    expect.hasAssertions();
    const result = runForge(['pack-paths']);
    expect(result.status).toBe(0);
    expect(result.stdout.endsWith('\n')).toBe(true);
    expect(result.stdout.endsWith('\n\n')).toBe(false);
    const parsed = JSON.parse(result.stdout) as Record<string, unknown>;
    expect(Object.keys(parsed).sort()).toEqual(Object.keys(DEFAULT_PACK_PATHS).sort());
    expect(parsed).toEqual(DEFAULT_PACK_PATHS);
    for (const value of Object.values(parsed)) {
      if (typeof value === 'string') expect(value.startsWith('/')).toBe(false);
    }
  });

  it('PACK-17b pack-paths with the pack option prints the pack JSON values', { timeout: 150_000 }, async () => {
    expect.hasAssertions();
    const result = runForge(['pack-paths', '--pack', 'riven-lands']);
    expect(result.status).toBe(0);
    expect(result.stdout.endsWith('\n')).toBe(true);
    expect(result.stdout.endsWith('\n\n')).toBe(false);
    expect(JSON.parse(result.stdout)).toEqual(RIVEN_PACK_PATHS);
  });

  it('PACK-17c pack-paths honours FORGE_PACK and the pack option wins', { timeout: 150_000 }, async () => {
    expect.hasAssertions();
    const fromEnv = runForge(['pack-paths'], { FORGE_PACK: 'riven-lands' });
    expect(fromEnv.status).toBe(0);
    expect(fromEnv.stdout.endsWith('\n')).toBe(true);
    expect(fromEnv.stdout.endsWith('\n\n')).toBe(false);
    expect(JSON.parse(fromEnv.stdout)).toEqual(RIVEN_PACK_PATHS);
    const fromOption = runForge(['pack-paths', '--pack', 'chibi-quest'], { FORGE_PACK: 'riven-lands' });
    expect(fromOption.status).toBe(0);
    expect(fromOption.stdout.endsWith('\n')).toBe(true);
    expect(fromOption.stdout.endsWith('\n\n')).toBe(false);
    expect(JSON.parse(fromOption.stdout)).toEqual(DEFAULT_PACK_PATHS);
  });

  it('PACK-17d pack-paths with an extra positional exits 1 with no stdout', { timeout: 150_000 }, async () => {
    expect.hasAssertions();
    const result = runForge(['pack-paths', 'rogue']);
    expect(result.stderr).toBe('pack-paths takes no asset name.\n');
    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
  });

  it('PACK-17e pack-paths with an unknown pack exits 1 with no stdout', { timeout: 150_000 }, async () => {
    expect.hasAssertions();
    const result = runForge(['pack-paths', '--pack', 'nope']);
    expect(result.stderr).toBe("Unknown source pack 'nope'. Known packs: chibi-quest, riven-lands.\n");
    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
  });

  it('PACK-17f list honours the pack option and the default', { timeout: 150_000 }, async () => {
    expect.hasAssertions();
    const packResult = runForge(['list', '--pack', 'riven-lands']);
    expect(packResult.status).toBe(0);
    const packLines = packResult.stdout.split('\n');
    expect(packLines).toContain('pack-smoke');
    expect(packLines).not.toContain('rogue');
    const defaultResult = runForge(['list']);
    expect(defaultResult.status).toBe(0);
    const defaultLines = defaultResult.stdout.split('\n');
    expect(defaultLines).toContain('rogue');
    expect(defaultLines).not.toContain('pack-smoke');
  });

  it('PACK-18a removeFlatFolder removes the default flat folder only', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      const mod = await loadPack();
      writeFile(root, 'out/rogue/flat/front.png', 'x\n');
      writeFile(root, 'out/rogue/render.png', 'x\n');
      mod.removeFlatFolder(join(root, 'out', 'rogue', 'flat'), join(root, 'out'));
      expect(existsSync(join(root, 'out', 'rogue', 'flat'))).toBe(false);
      expect(existsSync(join(root, 'out', 'rogue', 'render.png'))).toBe(true);
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-18b removeFlatFolder removes the pack flat folder only', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      const mod = await loadPack();
      writeFile(root, 'out/riven-lands/pack-smoke/flat/front.png', 'x\n');
      writeFile(root, 'out/riven-lands/other/flat/front.png', 'x\n');
      writeFile(root, 'out/other-pack/x/flat/front.png', 'x\n');
      mod.removeFlatFolder(
        join(root, 'out', 'riven-lands', 'pack-smoke', 'flat'),
        join(root, 'out', 'riven-lands'),
      );
      expect(existsSync(join(root, 'out', 'riven-lands', 'pack-smoke', 'flat'))).toBe(false);
      expect(existsSync(join(root, 'out', 'riven-lands', 'other', 'flat'))).toBe(true);
      expect(existsSync(join(root, 'out', 'other-pack', 'x', 'flat'))).toBe(true);
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-18c removeFlatFolder keeps a flat folder with the wrong parent', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      const mod = await loadPack();
      writeFile(root, 'out/riven-lands/pack-smoke/flat/front.png', 'x\n');
      writeFile(root, 'out/a/b/c/flat/front.png', 'x\n');
      mod.removeFlatFolder(
        join(root, 'out', 'riven-lands', 'pack-smoke', 'flat'),
        join(root, 'out'),
      );
      mod.removeFlatFolder(join(root, 'out', 'a', 'b', 'c', 'flat'), join(root, 'out'));
      expect(existsSync(join(root, 'out', 'riven-lands', 'pack-smoke', 'flat'))).toBe(true);
      expect(existsSync(join(root, 'out', 'a', 'b', 'c', 'flat'))).toBe(true);
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-18d removeFlatFolder keeps a symlink flat folder and its target file', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      const mod = await loadPack();
      writeFile(root, 'target/keep.txt', 'x\n');
      mkdirSync(join(root, 'out', 'rogue'), { recursive: true });
      symlinkSync(join(root, 'target'), join(root, 'out', 'rogue', 'flat'), 'dir');
      mod.removeFlatFolder(join(root, 'out', 'rogue', 'flat'), join(root, 'out'));
      expect(lstatSync(join(root, 'out', 'rogue', 'flat')).isSymbolicLink()).toBe(true);
      expect(existsSync(join(root, 'target', 'keep.txt'))).toBe(true);
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-18e removeFlatFolder keeps a target behind a symlinked asset folder', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      const mod = await loadPack();
      writeFile(root, 'elsewhere/asset/flat/f.png', 'x\n');
      mkdirSync(join(root, 'out', 'riven-lands'), { recursive: true });
      symlinkSync(join(root, 'elsewhere', 'asset'), join(root, 'out', 'riven-lands', 'pack-smoke'), 'dir');
      mod.removeFlatFolder(
        join(root, 'out', 'riven-lands', 'pack-smoke', 'flat'),
        join(root, 'out', 'riven-lands'),
      );
      expect(existsSync(join(root, 'elsewhere', 'asset', 'flat', 'f.png'))).toBe(true);
      expect(lstatSync(join(root, 'out', 'riven-lands', 'pack-smoke')).isSymbolicLink()).toBe(true);
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-18f removeFlatFolder keeps the output root and ignores a missing folder', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      const mod = await loadPack();
      mkdirSync(join(root, 'out'), { recursive: true });
      writeFile(root, 'out/keep.txt', 'x\n');
      expect(() => mod.removeFlatFolder(join(root, 'out'), join(root, 'out'))).not.toThrow();
      expect(existsSync(join(root, 'out'))).toBe(true);
      expect(() =>
        mod.removeFlatFolder(join(root, 'out', 'rogue', 'flat'), join(root, 'out')),
      ).not.toThrow();
      expect(existsSync(join(root, 'out', 'keep.txt'))).toBe(true);
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-19a assetPath keeps the full default error message', async () => {
    expect.hasAssertions();
    const pl = await loadPipeline();
    const known = pl.listAssets();
    const message = throwMessage(() => pl.assetPath('no-such-asset'));
    expect(message).toBe(
      `No asset 'no-such-asset' in assets/. Known assets: ${known.join(', ') || '(none)'}.`,
    );
  });

  it('PACK-19b checkDefinition keeps the exact default error text', async () => {
    expect.hasAssertions();
    const pl = await loadPipeline();
    expect(throwMessage(() => pl.checkDefinition({}, 'x'))).toBe(
      'assets/x.ts must `export default defineAsset({ ... })`.',
    );
  });

  it('PACK-19c assetPath returns the pack file and gives the pack error text', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writePack(root, 'riven-lands', RIVEN_MANIFEST);
      writeFile(root, 'packs/riven-lands/assets/zeta.ts', 'export default {};\n');
      writeFile(root, 'packs/riven-lands/assets/pack-smoke.ts', 'export default {};\n');
      writeFile(root, 'packs/riven-lands/assets/alpha.ts', 'export default {};\n');
      const mod = await loadPack();
      const pl = await loadPipeline();
      const pack = mod.resolveSourcePack('riven-lands', root, {});
      expect(pl.assetPath('pack-smoke', pack)).toBe(
        join(root, 'packs', 'riven-lands', 'assets', 'pack-smoke.ts'),
      );
      expect(throwMessage(() => pl.assetPath('nope-asset', pack))).toBe(
        "No asset 'nope-asset' in packs/riven-lands/assets/. Known assets: alpha, pack-smoke, zeta.",
      );
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-19d checkDefinition names the pack asset path', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writePack(root, 'riven-lands', RIVEN_MANIFEST);
      const mod = await loadPack();
      const pl = await loadPipeline();
      const pack = mod.resolveSourcePack('riven-lands', root, {});
      expect(throwMessage(() => pl.checkDefinition({}, 'pack-smoke', pack))).toBe(
        'packs/riven-lands/assets/pack-smoke.ts must `export default defineAsset({ ... })`.',
      );
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-20a listKnownPackIds puts the default first and sorts the rest', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writePack(root, 'zeta');
      writePack(root, 'alpha');
      writePack(root, 'riven-lands', RIVEN_MANIFEST);
      const mod = await loadPack();
      expect(mod.listKnownPackIds(root)).toEqual(['chibi-quest', 'alpha', 'riven-lands', 'zeta']);
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-20b listKnownPackIds omits ghost, bad id, loose and reserved folders', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      mkdirSync(join(root, 'packs', 'ghost'), { recursive: true });
      writeFile(root, 'packs/Bad_Name/pack.json', '{}\n');
      writeFile(root, 'packs/readme.md', 'notes\n');
      writePack(root, 'packs');
      writePack(root, 'preview');
      writePack(root, 'review');
      const mod = await loadPack();
      expect(mod.listKnownPackIds(root)).toEqual(['chibi-quest']);
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-20c listKnownPackIds gives only the default without a packs folder', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      const mod = await loadPack();
      expect(mod.listKnownPackIds(root)).toEqual(['chibi-quest']);
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-20d listKnownPackIds keeps a pack with invalid JSON in the list', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writeFile(root, 'packs/broken/pack.json', '{not json');
      const mod = await loadPack();
      expect(mod.listKnownPackIds(root)).toEqual(['chibi-quest', 'broken']);
    } finally {
      cleanupRoot(root);
    }
  });

  it('PACK-20e listKnownPackIds lists a chibi-quest folder once', async () => {
    expect.hasAssertions();
    const root = makeRoot();
    try {
      writePack(root, 'chibi-quest', DEFAULT_MANIFEST);
      const mod = await loadPack();
      expect(mod.listKnownPackIds(root)).toEqual(['chibi-quest']);
    } finally {
      cleanupRoot(root);
    }
  });
});
