import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { rgb, type Rgb } from '../src/sdf/color.js';
import { ratio, recolor, slotTable, type Slot } from '../src/variants.js';
import { spawnSync } from 'node:child_process';
import { cpSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { afterAll } from 'vitest';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'assets');
const PIN_PATH = path.join(ROOT, 'tests', 'fixtures', 'preset-pin.json');

/**
 * Preset entries the fix must move. Green fills this list only with entries its fix changes, each
 * with a reason. An empty list means the pin must not move at all.
 */
const INTENDED_CHANGES: readonly { asset: string; preset: string; slot: string; reason: string }[] = [];

const toByte = (c: number): number => {
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(Math.max(0, c), 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(v * 255)));
};
const linearToBytes = (color: Rgb): number[] => [toByte(color[0]), toByte(color[1]), toByte(color[2])];
/** k.tint(slot, -0.25): mix the slot color toward black by 0.25, in linear light. */
const darken = (color: Rgb): Rgb => [color[0] * 0.75, color[1] * 0.75, color[2] * 0.75];
const hex = (bytes: readonly number[]): string =>
  '#' + bytes.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const byteDiff = (a: string, b: string): number => {
  const parse = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const x = parse(a);
  const y = parse(b);
  return Math.max(...[0, 1, 2].map((i) => Math.abs(x[i]! - y[i]!)));
};
/** The sRGB bytes a slot color becomes after `recolor` with one option, mask fully on. */
function recolourOne(slot: Slot, option: string, color: Rgb): string {
  const mask = new Uint8Array(4);
  mask[slot.channel] = 255;
  const out = recolor(Uint8Array.from(linearToBytes(color)), mask, [slot], { [slot.name]: option });
  return hex([out[0]!, out[1]!, out[2]!]);
}

describe('preset colour contract: a texel at the slot default becomes the option', () => {
  // The saturated default of the ball and the kite panel A slots (sRGB #d9443a), with the ball
  // and kite options. A channel near zero in the default (the blue of yellow) makes this the
  // hardest case for a recolour formula.
  const slot: Slot = {
    name: 'panel',
    channel: 0,
    default: 'red',
    options: {
      red: rgb('#d9443a'),
      yellow: rgb('#f2c230'),
      orange: rgb('#e8892c'),
      green: rgb('#4f9a4a'),
      purple: rgb('#7b4a9e'),
      blue: rgb('#3f6fa8'),
      white: rgb('#f4f1ea'),
    },
  };

  it('recolours the exact default to the option within 3/255', () => {
    const failures: string[] = [];
    for (const option of Object.keys(slot.options)) {
      const out = recolourOne(slot, option, rgb('#d9443a'));
      const target = hex(linearToBytes(slot.options[option]!));
      const error = byteDiff(out, target);
      if (error > 3) failures.push(`${slot.name}/${option}: got ${out}, expected ${target} (${error}/255)`);
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('recolours the -0.25 shade to the option shade within 6/255', () => {
    const failures: string[] = [];
    for (const option of Object.keys(slot.options)) {
      const target = hex(linearToBytes(darken(slot.options[option]!)));
      const out = recolourOne(slot, option, darken(slot.options.red!));
      const error = byteDiff(out, target);
      if (error > 6) failures.push(`${slot.name}/${option}: got ${out}, expected ${target} (${error}/255)`);
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });
});

describe('preset colour contract: the baked preset atlases land on their option', () => {
  // The measuring script reads out/<asset>/textures and exits 1 when a preset slot drifts more
  // than 8/255. ball and kite are the two known drifted assets (acceptance findings N1, N2);
  // paint-splash and paint-pot are the clean controls.
  it('scripts/preset-colour-check.mjs exits 0 for ball, kite, paint-splash, paint-pot', () => {
    const assets = ['ball', 'kite', 'paint-splash', 'paint-pot'];
    let output = '';
    let status = 0;
    try {
      output = execFileSync(process.execPath, ['scripts/preset-colour-check.mjs', ...assets], {
        cwd: ROOT,
        encoding: 'utf8',
        timeout: 120_000,
      });
    } catch (error) {
      const e = error as { status?: number; stdout?: string; stderr?: string; message: string };
      status = e.status ?? 1;
      output = `${e.stdout ?? ''}${e.stderr ?? ''}${e.message}`;
    }
    expect(status, `preset-colour-check failed:\n${output}`).toBe(0);
  });
});

describe('preset colour contract: the pinned table of every variant asset', () => {
  const pin = JSON.parse(readFileSync(PIN_PATH, 'utf8')) as {
    assets: Record<string, { file: string; presets: Record<string, Record<string, { option: string; ratio: number[]; default: string; shade: string }>> }>;
  };

  it('keeps every pinned asset, preset, and slot, and reports each change by name', async () => {
    const pinAssetNames = new Set(Object.keys(pin.assets));
    const pinSlots = Object.values(pin.assets).reduce(
      (n, a) => n + Object.values(a.presets).reduce((m, p) => m + Object.keys(p).length, 0),
      0,
    );
    expect(pinAssetNames.size, 'the pin must cover the variant assets').toBeGreaterThan(300);
    expect(pinSlots, 'the pin must cover the preset slots').toBeGreaterThan(3000);
    const seen = new Set<string>();
    let compared = 0;
    const changes: string[] = [];
    const files = readdirSync(ASSETS)
      .filter((f) => f.endsWith('.ts'))
      .sort();
    for (const file of files) {
      const mod = (await import(pathToFileURL(path.join(ASSETS, file)).href)) as {
        default?: { name?: string; variants?: Record<string, unknown>; presets?: Record<string, unknown> };
      };
      const def = mod.default;
      if (!def?.variants || !def.presets) continue;
      const name = def.name ?? file.replace(/\.ts$/, '');
      const pinned = pin.assets[name];
      if (!pinned) {
        changes.push(`${name}: asset is not in the pin (regenerate with scripts/make-preset-pin.mjs)`);
        continue;
      }
      seen.add(name);
      const slots = slotTable(def.variants as Parameters<typeof slotTable>[0]);
      for (const [preset, choice] of Object.entries(def.presets as Record<string, Record<string, string>>)) {
        const pinPreset = pinned.presets[preset];
        if (!pinPreset) {
          changes.push(`${name}/${preset}: preset is not in the pin`);
          continue;
        }
        for (const slot of slots) {
          const option = choice[slot.name] ?? slot.default;
          const entry = pinPreset[slot.name];
          if (!entry) {
            changes.push(`${name}/${preset}/${slot.name}: slot is not in the pin`);
            continue;
          }
          const intended = INTENDED_CHANGES.some((c) => c.asset === name && c.preset === preset && c.slot === slot.name);
          const notes: string[] = [];
          if (entry.option !== option) notes.push(`option ${entry.option} -> ${option}`);
          const currentRatio = ratio(slot, option);
          for (let c = 0; c < 3; c++)
            if (Math.abs(currentRatio[c]! - entry.ratio[c]!) > 1 / 255)
              notes.push(`ratio[${'rgb'[c]}] ${entry.ratio[c]!.toFixed(3)} -> ${currentRatio[c]!.toFixed(3)}`);
          const defaultHex = recolourOne(slot, option, slot.options[slot.default]!);
          if (byteDiff(defaultHex, entry.default) > 1) notes.push(`default ${entry.default} -> ${defaultHex}`);
          const shadeHex = recolourOne(slot, option, darken(slot.options[slot.default]!));
          if (byteDiff(shadeHex, entry.shade) > 1) notes.push(`shade ${entry.shade} -> ${shadeHex}`);
          if (notes.length && !intended) changes.push(`${name}/${preset}/${slot.name}: ${notes.join('; ')}`);
          compared++;
        }
        for (const slot of Object.keys(pinPreset))
          if (!slots.some((s) => s.name === slot)) changes.push(`${name}/${preset}/${slot}: slot is gone from the asset`);
      }
    }
    for (const name of pinAssetNames) if (!seen.has(name)) changes.push(`${name}: pinned asset is gone from assets/`);
    expect(compared, 'every pinned preset slot must be compared').toBe(pinSlots);
    expect(changes, `preset pin changed:\n${changes.join('\n')}`).toEqual([]);
  }, 240_000);
});

// Phase 2 Task 4, Red 2: `--pack` for scripts/preset-colour-check.mjs (docs/pack-layout.md, Tools).
// Each row runs a copied script in a temporary repository tree, as tests/pack-adversarial.test.ts
// does. The tree holds the real `forge`, `src`, and the Riven manifest, and a tiny fixture asset
// (a GLB with a slot table and the texture files). The rows never read or write the real `out/`.
// Rows tagged [guard] describe the behaviour that exists before `--pack` and must keep passing.
// Rows tagged [pack] fail until the script takes `--pack`. No row builds a textured asset.
describe('preset colour contract: --pack reads the pack output folder', () => {
  const PACK = 'riven-lands';
  const ASSET = 'avatar-base';
  const FIXTURE_SKY = '#7a826c';
  const FIXTURE_MOSS = '#64773f';
  const SIZE = 8;
  let tree: string | undefined;

  /** One temporary repository tree for the file. Every row clears its `out/` folder first. */
  function getTree(): string {
    if (tree) return tree;
    const root = mkdtempSync(path.join(tmpdir(), 'preset-colour-pack-'));
    mkdirSync(path.join(root, 'scripts'));
    mkdirSync(path.join(root, 'packs', PACK), { recursive: true });
    cpSync(path.join(ROOT, 'src'), path.join(root, 'src'), { recursive: true });
    for (const file of ['forge', 'package.json', 'tsconfig.json']) copyFileSync(path.join(ROOT, file), path.join(root, file));
    copyFileSync(path.join(ROOT, 'scripts', 'preset-colour-check.mjs'), path.join(root, 'scripts', 'preset-colour-check.mjs'));
    copyFileSync(path.join(ROOT, 'packs', PACK, 'pack.json'), path.join(root, 'packs', PACK, 'pack.json'));
    symlinkSync(path.join(ROOT, 'node_modules'), path.join(root, 'node_modules'), 'dir');
    tree = root;
    return root;
  }
  afterAll(() => {
    if (tree) rmSync(tree, { recursive: true, force: true });
  });

  /** A GLB with only a JSON chunk: the header, the chunk length, the chunk type, and the padded JSON. */
  function glbOf(json: unknown): Buffer {
    const text = JSON.stringify(json);
    const body = Buffer.from(text + ' '.repeat((4 - (text.length % 4)) % 4), 'utf8');
    const head = Buffer.alloc(20);
    head.writeUInt32LE(0x46546c67, 0);
    head.writeUInt32LE(2, 4);
    head.writeUInt32LE(20 + body.length, 8);
    head.writeUInt32LE(body.length, 12);
    head.writeUInt32LE(0x4e4f534a, 16);
    return Buffer.concat([head, body]);
  }

  /**
   * One asset folder: the GLB slot table (slot `cloth` on channel R, default `sky`, preset `moss`
   * picks `moss`), the tint mask, the base color atlas at the slot default, and the preset atlas.
   * `drift` adds that many bytes to the red channel of the preset atlas, so the preset misses its option.
   */
  async function writeAsset(outDir: string, drift: number): Promise<void> {
    const folder = path.join(outDir, ASSET);
    mkdirSync(path.join(folder, 'textures'), { recursive: true });
    const sky = rgb(FIXTURE_SKY);
    const moss = rgb(FIXTURE_MOSS);
    writeFileSync(
      path.join(folder, `${ASSET}.glb`),
      glbOf({
        asset: { version: '2.0' },
        extras: { forgeVariants: { slots: { cloth: { channel: 'R', default: 'sky', options: { sky, moss } } }, presets: { moss: { cloth: 'moss' } } } },
      }),
    );
    const texels = SIZE * SIZE;
    const fill = (channels: number, value: readonly number[]): Buffer => {
      const data = Buffer.alloc(texels * channels);
      for (let i = 0; i < texels; i++) for (let c = 0; c < channels; c++) data[i * channels + c] = value[c]!;
      return data;
    };
    const write = (name: string, channels: 3 | 4, value: readonly number[]) =>
      sharp(fill(channels, value), { raw: { width: SIZE, height: SIZE, channels } }).png().toFile(path.join(folder, 'textures', name));
    const mossBytes = linearToBytes(moss);
    await write('tint-mask.png', 4, [255, 0, 0, 0]);
    await write('baseColor.png', 3, linearToBytes(sky));
    await write('baseColor.moss.png', 3, [Math.min(255, mossBytes[0]! + drift), mossBytes[1]!, mossBytes[2]!]);
  }

  /** Clear `out/`, then write the named folders: `out/` for the default pack and `out/riven-lands/` for the pack. */
  async function setOut(layout: { chibi?: number; riven?: number }): Promise<string> {
    const root = getTree();
    rmSync(path.join(root, 'out'), { recursive: true, force: true });
    if (layout.chibi !== undefined) await writeAsset(path.join(root, 'out'), layout.chibi);
    if (layout.riven !== undefined) await writeAsset(path.join(root, 'out', PACK), layout.riven);
    return root;
  }

  function runCheck(root: string, args: string[]): { status: number | null; stdout: string; stderr: string } {
    const env = { ...process.env, FORGE_SLOTS: '0', FORGE_WORKERS: '1' } as NodeJS.ProcessEnv;
    delete env.FORGE_PACK;
    delete env.FORGE_DEBUG;
    const result = spawnSync(process.execPath, ['scripts/preset-colour-check.mjs', ...args], { cwd: root, env, encoding: 'utf8', timeout: 120_000 });
    return { status: result.status, stdout: result.stdout ?? '', stderr: `${result.stderr ?? ''}${result.error ? String(result.error) : ''}` };
  }
  const report = (r: { status: number | null; stdout: string; stderr: string }): string => `status ${r.status}\nstdout:\n${r.stdout}\nstderr:\n${r.stderr}`;

  it('[guard] P0 the fixture is valid: a call without --pack reads out/<asset>/ as before and exits 0', async () => {
    const root = await setOut({ chibi: 0 });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(0);
    expect(result.stdout).toContain('result ok: every checked preset slot lands on its option');
    expect(result.stdout).toContain(`${ASSET}: every preset slot lands on its option within 8/255`);
  }, 120_000);

  it('[guard] P1 the fixture drift is real: a drifting out/<asset>/ exits 1 and names the slot', async () => {
    const root = await setOut({ chibi: 40 });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(1);
    expect(result.stdout).toContain(`DRIFT: ${ASSET}/moss/cloth`);
  }, 120_000);

  it('[guard] P2 a call without --pack never reads the pack folder: only out/riven-lands/<asset>/ exists, exit 2', async () => {
    const root = await setOut({ riven: 0 });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(2);
    expect(result.stderr).toContain(`missing out/${ASSET}/`);
    expect(result.stderr, 'the pack folder is not the one read').not.toContain(`out/${PACK}/`);
  }, 120_000);

  it('[pack] P3 --pack riven-lands reads out/riven-lands/<asset>/ and exits 0', async () => {
    const root = await setOut({ riven: 0 });
    const result = runCheck(root, [ASSET, '--pack', PACK]);
    expect(result.status, report(result)).toBe(0);
    expect(result.stdout).toContain('result ok: every checked preset slot lands on its option');
  }, 120_000);

  it('[pack] P4 --pack riven-lands before the asset name reads the same folder', async () => {
    const root = await setOut({ riven: 0 });
    const result = runCheck(root, ['--pack', PACK, ASSET]);
    expect(result.status, report(result)).toBe(0);
    expect(result.stdout).toContain(`${ASSET}: every preset slot lands on its option within 8/255`);
  }, 120_000);

  it('[pack] P5 --pack riven-lands ignores a drifting out/<asset>/ and checks the pack folder', async () => {
    const root = await setOut({ chibi: 40, riven: 0 });
    const result = runCheck(root, [ASSET, '--pack', PACK]);
    expect(result.status, report(result)).toBe(0);
    expect(result.stdout).not.toContain('DRIFT');
  }, 120_000);

  it('[pack] P6 --pack riven-lands reports drift of the pack folder and exits 1', async () => {
    const root = await setOut({ chibi: 0, riven: 40 });
    const result = runCheck(root, [ASSET, '--pack', PACK]);
    expect(result.status, report(result)).toBe(1);
    expect(result.stdout).toContain(`DRIFT: ${ASSET}/moss/cloth`);
  }, 120_000);

  it('[pack] P7 --pack riven-lands with no pack folder for the asset exits 2 and names the pack path', async () => {
    const root = await setOut({ chibi: 0 });
    const result = runCheck(root, [ASSET, '--pack', PACK]);
    expect(result.status, report(result)).toBe(2);
    expect(result.stderr).toContain(`missing out/${PACK}/${ASSET}/`);
  }, 120_000);

  it('[pack] P8 an unknown pack exits 1 with the pack text of docs/pack-layout.md', async () => {
    const root = await setOut({ chibi: 0, riven: 0 });
    const result = runCheck(root, [ASSET, '--pack', 'nope']);
    expect(result.status, report(result)).toBe(1);
    expect(result.stderr).toContain(`Unknown source pack 'nope'. Known packs: chibi-quest, ${PACK}.`);
    expect(result.stderr, 'the pack error comes before any texture read').not.toContain('missing out/');
    expect(result.stdout).not.toContain('result ok');
  }, 120_000);

  it.each([
    ['--pack as the last token', [ASSET, '--pack']],
    ['--pack alone', ['--pack']],
  ] as const)('[pack] P9 %s exits 2 with the usage line', async (_label, args) => {
    const root = await setOut({ chibi: 0, riven: 0 });
    const result = runCheck(root, [...args]);
    expect(result.status, report(result)).toBe(2);
    expect(result.stderr).toMatch(/usage: node scripts\/preset-colour-check\.mjs .*--pack <?id>?/);
    expect(result.stderr, 'a missing value is a usage error, not a texture error').not.toContain('missing out/');
    expect(result.stdout).not.toContain('result ok');
  }, 120_000);
});
