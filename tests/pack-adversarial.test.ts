import { spawnSync } from 'node:child_process';
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync,
  symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { removeFlatFolder, resolveSourcePack, sourcePackOutDir } from '../src/pack.js';

const REPO = resolve(import.meta.dirname, '..');
const PACK = 'riven-lands';
const PACK_DIR = `packs/${PACK}`;
const ASSET = 'pack-smoke';
const OUTPUT = `out/${PACK}/${ASSET}`;
const TIMEOUT = 90_000;
const manifest = (id = PACK) => ({
  id, audience: 'secondary', baseCharacter: 'humanoid-kind',
  fitContractPath: 'fit.md', spritePackId: 'secondary-riven-2d',
});

let scratch: string;
let root: string;
function put(path: string, content: string) {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}
function text(path: string) {
  return readFileSync(join(root, path), 'utf8');
}
function run(program: string, args: string[], extraEnv: Record<string, string> = {}, timeout = 30_000) {
  const env = { ...process.env, FORGE_SLOTS: '0', FORGE_WORKERS: '1', FORGE_VITE_CACHE: join(scratch, 'vite') };
  for (const key of ['FORGE_PACK', 'FORGE_DEBUG', 'DISPLAY', 'GIT_DIR', 'GIT_WORK_TREE']) {
    delete (env as NodeJS.ProcessEnv)[key];
  }
  const result = spawnSync(program, args, { cwd: root, env: { ...env, ...extraEnv }, encoding: 'utf8', timeout });
  expect(result.error, `${program} ${args.join(' ')}`).toBeUndefined();
  expect(result.signal).toBeNull();
  return result;
}
function forge(args: string[], env?: Record<string, string>, timeout?: number) {
  return run(join(root, 'forge'), args, env, timeout);
}
function nodeScript(script: string, args: string[], env?: Record<string, string>) {
  return run(process.execPath, [script, ...args], env);
}
function refusal(result: ReturnType<typeof run>, message: string, code = 1) {
  expect(result.status, result.stderr).toBe(code);
  expect(result.stdout).toBe('');
  expect(result.stderr).toBe(`${message}\n`);
}
function success(result: ReturnType<typeof run>) {
  expect(result.status, result.stderr).toBe(0);
  expect(result.stderr).toBe('');
}
function initGit() {
  success(run('git', ['init', '-q']));
  success(run('git', ['add', `${PACK_DIR}/assets/${ASSET}.ts`]));
  success(run('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
    '-c', 'commit.gpgsign=false', 'commit', '-qm', 'fixture']));
}

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'forge-pack-adversarial-'));
  root = join(scratch, 'repo');
  mkdirSync(root);
  // The tools run their real entry points in a separate tree. Only dependencies are shared.
  for (const path of ['src', 'scripts', 'scenes', 'forge', 'package.json', 'tsconfig.json', 'render.html']) {
    cpSync(join(REPO, path), join(root, path), { recursive: true });
  }
  symlinkSync(join(REPO, 'node_modules'), join(root, 'node_modules'), 'dir');
  put(`${PACK_DIR}/pack.json`, JSON.stringify(manifest()));
  put(`${PACK_DIR}/reviews.json`, '{}\n');
  put(`${PACK_DIR}/assets/${ASSET}.ts`, readFileSync(join(REPO, PACK_DIR, 'assets', `${ASSET}.ts`), 'utf8'));
  put('assets/rogue.ts', 'export default {};\n');
  put('docs/character-reviews.json', '{}\n');
}, TIMEOUT);

afterEach(() => {
  rmSync(scratch, { recursive: true, force: true });
});

describe('pack integration boundaries', () => {
  it('ADV-1 ADV-2: equals and repeated options select the last pack', () => {
    const spaced = forge(['pack-paths', '--pack', PACK]);
    success(spaced);
    for (const args of [['--pack=riven-lands'], ['--pack', 'chibi-quest', '--pack', PACK]]) {
      const result = forge(['pack-paths', ...args]);
      success(result);
      expect(JSON.parse(result.stdout)).toEqual(JSON.parse(spaced.stdout));
      expect(JSON.parse(result.stdout).id).toBe(PACK);
    }
    expect(existsSync(join(root, 'out'))).toBe(false);
  }, TIMEOUT);

  it('ADV-3: a missing option value fails before a build', () => {
    const result = forge(['build', ASSET, '--fast', '--pack']);
    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr.trim().split('\n')).toHaveLength(1);
    expect(result.stderr).toMatch(/--pack/);
    expect(existsSync(join(root, 'out'))).toBe(false);
  }, TIMEOUT);

  it('ADV-4 ADV-7: whitespace and non-ASCII letters fail the pack id rule', () => {
    for (const id of ['riven-lands\n', 'riven-lands ', '   ', 'rivén', 'ＲＩＶＥＮ']) {
      expect(() => resolveSourcePack(undefined, root, { FORGE_PACK: id })).toThrow(
        `Invalid source pack id '${id}': use lower-case letters, digits, and hyphens only.`,
      );
    }
  });

  it('ADV-6 / R2 B-F3: the manifest accepts exactly 64 KiB and refuses a larger regular file', () => {
    const path = `${PACK_DIR}/pack.json`;
    const valid = JSON.stringify(manifest());
    put(path, valid.padEnd(65_536, ' '));
    expect(resolveSourcePack(PACK, root, {}).manifest).toEqual(manifest());
    put(path, valid.padEnd(65_537, ' '));
    expect(() => resolveSourcePack(PACK, root, {})).toThrow(
      `Invalid pack.json at ${path}: the file is larger than 65536 bytes.`,
    );
    rmSync(join(root, path));
    mkdirSync(join(root, path));
    expect(() => resolveSourcePack(PACK, root, {})).toThrow(
      `Invalid pack.json at ${path}: the file is not a regular file.`,
    );
  });

  it('R2 B-F3 / R3 C-F10: the 64-character id boundary also applies to the known list', () => {
    const valid = 'a'.repeat(64);
    const invalid = 'b'.repeat(65);
    put(`packs/${valid}/pack.json`, JSON.stringify(manifest(valid)));
    put(`packs/${invalid}/pack.json`, JSON.stringify(manifest(invalid)));
    expect(resolveSourcePack(valid, root, {}).id).toBe(valid);
    expect(() => resolveSourcePack(invalid, root, {})).toThrow(
      `Invalid source pack id '${invalid.slice(0, 64)}...': use at most 64 characters.`,
    );
    refusal(forge(['pack-paths', '--pack', 'unknown']), `Unknown source pack 'unknown'. Known packs: chibi-quest, ${valid}, ${PACK}.`);
  }, TIMEOUT);

  it('R2 B-F5: a schema error uses a fixed sentence', () => {
    put(`${PACK_DIR}/pack.json`, JSON.stringify({ ...manifest(), audience: 'middle-school' }));
    refusal(forge(['pack-paths', '--pack', PACK]),
      `Invalid pack.json at ${PACK_DIR}/pack.json: audience is not an allowed value.`);
  }, TIMEOUT);

  it('ADV-5 / R2 B-F2: a linked manifest is not a regular pack entry', () => {
    const manifestFile = `${PACK_DIR}/pack.json`;
    put('manifest-copy.json', JSON.stringify(manifest()));
    rmSync(join(root, manifestFile));
    symlinkSync(join(root, 'manifest-copy.json'), join(root, manifestFile));
    refusal(forge(['pack-paths', '--pack', PACK]),
      `Source pack '${PACK}' has a link that leaves its folder: ${manifestFile}.`);
  }, TIMEOUT);

  it('ADV-8 / M-12: output-name composition retains the selected pack and wear suffixes', () => {
    const pack = resolveSourcePack(PACK, root, {});
    expect(sourcePackOutDir(pack, 'pack-smoke+hat+capped')).toBe(join(root, 'out', PACK, 'pack-smoke+hat+capped'));
  });

  it('R2 B-F1: flat cleanup ignores files and removes only the flat folder', () => {
    const flat = join(root, OUTPUT, 'flat');
    const out = join(root, 'out', PACK);
    put(`${OUTPUT}/flat`, 'Not a directory.\n');
    removeFlatFolder(flat, out, root);
    expect(text(`${OUTPUT}/flat`)).toBe('Not a directory.\n');
    rmSync(flat);
    put(`${OUTPUT}/flat/image.png`, 'Fixture.\n');
    put(`${OUTPUT}/image.png`, 'Keep.\n');
    removeFlatFolder(flat, out, root);
    expect(existsSync(flat)).toBe(false);
    expect(text(`${OUTPUT}/image.png`)).toBe('Keep.\n');
  });

  it('ADV-9: debug mode prints the startup line before the JSON', () => {
    const result = forge(['pack-paths', '--pack', PACK], { FORGE_DEBUG: '1' });
    success(result);
    const [first, ...rest] = result.stdout.split('\n');
    expect(first).toMatch(/^\[\d+ ms\] cli start$/);
    const payload = JSON.parse(rest.join('\n'));
    expect(payload.id).toBe(PACK);
    expect(payload.outDir).toBe(`out/${PACK}`);
  }, TIMEOUT);

  it('ADV-10: all eight tools reject an invalid pack selection before work', () => {
    const invalid = 'Riven Lands';
    const cases: [string, ...string[]][] = [
      [process.execPath, 'scripts/part-check.mjs', 'compare', ASSET],
      [process.execPath, 'scripts/mesh-same.mjs', ASSET],
      ['python3', 'scripts/review-cards.py', 'cards', ASSET],
      ['python3', 'scripts/record-reviews.py', 'input.json'],
      [process.execPath, 'scripts/set-review.mjs', ASSET, 'entry.json'],
      [process.execPath, 'scripts/commit-review-entry.mjs', ASSET],
      [process.execPath, 'scripts/character-review.mjs'],
      [process.execPath, 'scripts/asset-preview.mjs'],
    ];
    for (const [program, ...args] of cases) {
      refusal(run(program, [...args, '--pack', invalid]),
        `Invalid source pack id '${invalid}': use lower-case letters, digits, and hyphens only.`);
    }
    expect(existsSync(join(root, 'cards'))).toBe(false);
    expect(existsSync(join(root, 'out'))).toBe(false);
    expect(text(`${PACK_DIR}/reviews.json`)).toBe('{}\n');
  }, TIMEOUT);

  it('ADV-11: check does not fall back to a default asset', () => {
    refusal(forge(['check', 'rogue', '--pack', PACK]),
      `No asset 'rogue' in ${PACK_DIR}/assets/. Known assets: ${ASSET}.`);
    expect(existsSync(join(root, 'out'))).toBe(false);
  }, TIMEOUT);

  it('M-17: successful build starts Vite; unknown pack does not', () => {
    const result = forge(['build', ASSET, '--pack', PACK, '--fast'], { FORGE_DEBUG: '1' });
    success(result);
    expect(result.stdout).toMatch(/^\[\d+ ms\] vite server created$/m);
    expect(existsSync(join(root, OUTPUT, `${ASSET}.glb`))).toBe(true);
    const failed = forge(['build', ASSET, '--pack', 'unknown', '--fast'], { FORGE_DEBUG: '1' });
    expect(failed.status).toBe(1);
    expect(failed.stderr).toBe(`Unknown source pack 'unknown'. Known packs: chibi-quest, ${PACK}.\n`);
    expect(failed.stdout).toMatch(/^\[\d+ ms\] cli start\n$/);
    expect(readdirSync(join(root, 'out'))).toEqual([PACK]);
  }, TIMEOUT);

  it('M-18: a wear piece that exists only in the default pack is not loaded', () => {
    put('assets/hat.ts', 'export default {};\n');
    const result = forge(['build', ASSET, '--pack', PACK, '--fast', '--wear', 'hat']);
    expect(result.status).toBe(1);
    expect(result.stderr.split('\n')).toContain(
      `BUILD FAILED: No asset 'hat' in ${PACK_DIR}/assets/. Known assets: ${ASSET}.`,
    );
    expect(existsSync(join(root, 'out', PACK, `${ASSET}+hat`, `${ASSET}+hat.glb`))).toBe(false);
  }, TIMEOUT);

  it('R2 A-F1 C-F1: even an empty positional counts', () => {
    for (const args of [[''], ['', 'extra']]) {
      refusal(forge(['pack-paths', ...args]), 'pack-paths takes no asset name.');
    }
  }, TIMEOUT);

  it('R2 A-F2 C-F3: preview ratings and state belong to the selected pack', () => {
    put('bench/sonnet/state.tsv', 'asset\tstatus\tscore\ttier\nfarmhouse\taccepted\t7.5\tP0\n');
    put('assets/farmhouse.ts', 'export default {};\n');
    put(`${PACK_DIR}/assets/farmhouse.ts`, 'export default {};\n');
    put('out/farmhouse/render.png', 'fixture');
    put(`out/${PACK}/farmhouse/render.png`, 'fixture');
    function data() {
      const raw = text('out/preview/data.js');
      expect(raw).toMatch(/^window\.__ASSETS__ = .+;\n$/);
      return JSON.parse(raw.slice('window.__ASSETS__ = '.length, -2)).assets;
    }
    success(nodeScript('scripts/asset-preview.mjs', ['--pack', PACK]));
    expect(data()).toEqual([expect.objectContaining({ name: 'farmhouse', score: null, status: null, source: true })]);
    success(nodeScript('scripts/asset-preview.mjs', ['--pack', 'chibi-quest']));
    expect(data()).toEqual([expect.objectContaining({ name: 'farmhouse', score: 7.5, status: 'accepted', source: true })]);
  }, TIMEOUT);

  it('R2 A-F3 C-F2 / R3 C-F9: mesh-same forwards the equals form and keeps the last option', () => {
    initGit();
    for (const args of [[`--pack=${PACK}`], ['--pack', 'unknown', '--pack', PACK]]) {
      const result = nodeScript('scripts/mesh-same.mjs', [ASSET, ...args]);
      success(result);
      expect(result.stdout).toMatch(/^SAME pack-smoke: \d+ triangles, \d+ bodies, identical GLB data\n$/);
      expect(readdirSync(join(root, PACK_DIR, 'assets'))).toEqual([`${ASSET}.ts`]);
      expect(readdirSync(join(root, 'out', PACK))).toEqual([]);
    }
    refusal(nodeScript('scripts/mesh-same.mjs', [ASSET, '--pack=-unknown']),
      `Unknown source pack '-unknown'. Known packs: chibi-quest, ${PACK}.`);
  }, TIMEOUT);

  it('R3 B-F8 A-R2-F1: a failed mesh comparison preserves an existing temporary source', () => {
    initGit();
    const existing = `${PACK_DIR}/assets/tmp-mesh-b-${ASSET}.ts`;
    put(existing, 'Existing source fixture.\n');
    const result = nodeScript('scripts/mesh-same.mjs', [ASSET, '--pack', PACK]);
    refusal(result, `mesh-same: ${existing} exists already; remove it by hand, the tool removes only what it creates`, 2);
    expect(text(existing)).toBe('Existing source fixture.\n');
    expect(existsSync(join(root, PACK_DIR, 'assets', `tmp-mesh-a-${ASSET}.ts`))).toBe(false);
    expect(readdirSync(join(root, 'out', PACK))).toEqual([]);
  }, TIMEOUT);

  it('R2 B-F6: avatar-pack and rpg-skin refuse a non-default environment pack', () => {
    const guarded: [string, string][] = [['scripts/avatar-pack.ts', '--report'], ['scripts/rpg-skin.ts', '--check']];
    for (const [script, arg] of guarded) {
      const result = run(process.execPath, ['--import', 'tsx', script, arg], { FORGE_PACK: PACK });
      refusal(result, `${script}: FORGE_PACK other than chibi-quest is not supported in stage 1`, 2);
    }
    expect(existsSync(join(root, 'out'))).toBe(false);
  }, TIMEOUT);

  it('R2 B-F4: both tools refuse a blank asset name', () => {
    refusal(nodeScript('scripts/mesh-same.mjs', ['   ', '--pack', PACK]),
      'mesh-same: An asset name is required.', 2);
    refusal(nodeScript('scripts/part-check.mjs', ['save', '   ', '--pack', PACK]),
      'part-check: An asset name is required.', 2);
    expect(existsSync(join(root, 'out'))).toBe(false);
  }, TIMEOUT);

  it('R3 B-F5: the manifest must be a regular file, not a named pipe', () => {
    const path = `${PACK_DIR}/pack.json`;
    rmSync(join(root, path));
    success(run('mkfifo', [path]));
    refusal(forge(['pack-paths', '--pack', PACK], {}, 5_000),
      `Invalid pack.json at ${path}: the file is not a regular file.`);
  }, TIMEOUT);

  it('R5 B-F1 / R6 F10: an implicit output root must be a real folder', () => {
    mkdirSync(join(root, 'output-copy'));
    symlinkSync(join(root, 'output-copy'), join(root, 'out'), 'dir');
    refusal(forge(['build', ASSET, '--pack', PACK, '--fast']),
      'output folder is a link: out');
    for (const script of ['scripts/character-review.mjs', 'scripts/asset-preview.mjs']) {
      refusal(nodeScript(script, ['--pack', PACK]), 'output folder is a link: out');
    }
    expect(readdirSync(join(root, 'output-copy'))).toEqual([]);
  }, TIMEOUT);

  it('R6 F10: an asset output must be a real folder', () => {
    mkdirSync(join(root, 'out', PACK), { recursive: true });
    mkdirSync(join(root, 'output-copy'));
    symlinkSync(join(root, 'output-copy'), join(root, OUTPUT), 'dir');
    refusal(forge(['build', ASSET, '--pack', PACK, '--fast']),
      `output folder is a link: ${OUTPUT}`);
    expect(readdirSync(join(root, 'output-copy'))).toEqual([]);
  }, TIMEOUT);

  it('R4 B-F9 / R5 C-F19: a linked output file receives a one-line refusal', () => {
    put('stats-copy.json', '{}\n');
    mkdirSync(join(root, OUTPUT), { recursive: true });
    symlinkSync(join(root, 'stats-copy.json'), join(root, OUTPUT, 'stats.json'));
    const result = forge(['build', ASSET, '--pack', PACK, '--fast']);
    expect(result.status).toBe(1);
    expect(result.stderr).toBe(`output folder is a link: ${OUTPUT}/stats.json\n`);
    expect(text('stats-copy.json')).toBe('{}\n');
  }, TIMEOUT);

  it('R6 F10: explicit sprite and cutout roots can be outside the fixture repository', () => {
    const cutouts = join(scratch, 'cutouts');
    const sprites = join(scratch, 'sprites');
    success(forge(['cutout', ASSET, '--pack', PACK, '--fast', '--out', cutouts,
      '--canvas', '128x128', '--ppm', '128', '--views', 'front', '--ss', '1'], {}, 60_000));
    expect(readFileSync(join(cutouts, ASSET, 'front.png')).subarray(0, 8))
      .toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    success(forge(['sprites', ASSET, '--pack', PACK, '--fast', '--into', sprites,
      '--size', '64', '--dirs', '1', '--ss', '1'], {}, 60_000));
    expect(readFileSync(join(sprites, 'preview.png')).subarray(0, 8))
      .toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }, 150_000);
});
