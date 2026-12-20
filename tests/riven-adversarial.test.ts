import { spawnSync } from 'node:child_process';
import { cpSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import type { HumanoidProportions } from '../assets/parts/humanoid-kind.js';
import { buildAsset } from '../src/asset.js';
import type { AssetDefinition } from '../src/asset.js';
import { lowestPoint } from '../src/grounding.js';
import { rgb, type Rgb } from '../src/sdf/color.js';
import { recolor, slotTable, type Slot } from '../src/variants.js';

// Phase 2 adversarial rows for the Riven base and for the preset colour checker.
//
// The clip rows build the Riven base in process and measure the built motion, not the table.
// The checker rows run a copied script in a temporary repository tree with a fixture atlas, so
// no row reads or writes the real out/ folder and no row builds a textured asset.
//
// Row tags: [clip] the built Riven motion, [checker] scripts/preset-colour-check.mjs, [probe] a
// boundary that the current implementation does not hold yet (an it.fails row).

const ROOT = resolve(import.meta.dirname, '..');
const PACK = 'riven-lands';
const ASSET = 'avatar-base';
const KIND_PATH = 'packs/riven-lands/assets/parts/humanoid-kind.ts';
const BASE_PATH = 'packs/riven-lands/assets/avatar-base.ts';
const LONG = { timeout: 300_000 };
const CHECKER_TIMEOUT = 120_000;
const CHECKER_OPTS = { timeout: CHECKER_TIMEOUT };

// ------------------------------------------------------------------------------- the built base

interface Built {
  root: THREE.Object3D;
  meshes: THREE.SkinnedMesh[];
  /** The rest-pose floor of the built base, in meters. */
  rest: number;
  /** The rest height of the hips bone, in meters. */
  hipsY: number;
  /** The left ankle bone. */
  footL: THREE.Object3D;
}

let builtOnce: Promise<Built> | undefined;

/** The built Riven base, in the rest pose. */
function built(): Promise<Built> {
  builtOnce ??= (async () => {
    const mod = (await import(pathToFileURL(resolve(ROOT, BASE_PATH)).href)) as { default: AssetDefinition };
    const { root } = await buildAsset(mod.default, { textureSize: 0 });
    const meshes: THREE.SkinnedMesh[] = [];
    root.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh);
    });
    const skeletons = [...new Set(meshes.map((m) => m.skeleton))];
    skeletons.forEach((s) => s.pose());
    root.updateMatrixWorld(true);
    const hips = root.getObjectByName('hips');
    const footL = root.getObjectByName('foot.L');
    if (!hips) throw new Error('the Riven base has no hips bone');
    if (!footL) throw new Error('the Riven base has no foot.L bone');
    return { root, meshes, rest: lowestPoint(root, meshes).min, hipsY: hips.position.y, footL };
  })();
  return builtOnce;
}

async function rivenKind(): Promise<{ RIVEN: HumanoidProportions }> {
  return (await import(pathToFileURL(resolve(ROOT, KIND_PATH)).href)) as { RIVEN: HumanoidProportions };
}

/** One frame of one clip: the phase, the world z of the left ankle, and the lowest point of the body. */
interface Frame {
  phase: number;
  z: number;
  low: number;
}

/** The frames of one clip, posed one after the other on the built base. */
function frames(b: Built, clipName: string, count = 28): Frame[] {
  const clip = b.root.animations.find((c) => c.name === clipName);
  if (!clip) throw new Error(`the Riven base has no clip ${clipName}`);
  const skeletons = [...new Set(b.meshes.map((m) => m.skeleton))];
  skeletons.forEach((s) => s.pose());
  b.root.updateMatrixWorld(true);
  const mixer = new THREE.AnimationMixer(b.root);
  const action = mixer.clipAction(clip);
  action.reset().play();
  const out: Frame[] = [];
  const v = new THREE.Vector3();
  for (let f = 0; f < count; f++) {
    const phase = f / (count - 1);
    mixer.setTime(phase * clip.duration * 0.9999);
    b.root.updateMatrixWorld(true);
    b.footL.getWorldPosition(v);
    out.push({ phase, z: v.z, low: lowestPoint(b.root, b.meshes).min });
  }
  action.stop();
  mixer.uncacheClip(clip);
  return out;
}

// ------------------------------------------------------------------------------- checker fixture

interface FixtureSlot {
  name: string;
  channel: 'R' | 'G' | 'B' | 'A';
  default: string;
  options: Record<string, string>;
}

interface Texel {
  /** The tint mask, four channels, 0 to 255. */
  readonly mask: readonly [number, number, number, number];
  /** The base colour, three channels, 0 to 255. */
  readonly base: readonly [number, number, number];
  /** The preset colour, three channels, 0 to 255. */
  readonly preset: readonly [number, number, number];
}

const SKY = '#7a826c';
const MOSS = '#64773f';
const ROSE = '#8f6a6e';

const hexBytes = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toLinear = (b: number): number => {
  const c = b / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const toByte = (c: number): number => {
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(Math.max(0, c), 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(v * 255)));
};
const linearToBytes = (color: Rgb): [number, number, number] => [toByte(color[0]), toByte(color[1]), toByte(color[2])];

/** 64 texels that all carry the same mask, the same base colour, and the same preset colour. */
function uniformTexels(
  mask: readonly [number, number, number, number],
  base: readonly [number, number, number],
  preset: readonly [number, number, number],
): Texel[] {
  return Array.from({ length: 64 }, () => ({ mask, base, preset }));
}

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

let tree: string | undefined;
let stubTrees: string[] = [];

/** One temporary repository tree for the checker. It holds the real forge, src, and the pack manifest. */
function getTree(): string {
  if (tree) return tree;
  const root = mkdtempSync(resolve(tmpdir(), 'riven-adversarial-'));
  mkdirSync(resolve(root, 'scripts'));
  mkdirSync(resolve(root, 'packs', PACK), { recursive: true });
  cpSync(resolve(ROOT, 'src'), resolve(root, 'src'), { recursive: true });
  for (const file of ['forge', 'package.json', 'tsconfig.json']) copyFileSync(resolve(ROOT, file), resolve(root, file));
  copyFileSync(resolve(ROOT, 'scripts', 'preset-colour-check.mjs'), resolve(root, 'scripts', 'preset-colour-check.mjs'));
  copyFileSync(resolve(ROOT, 'packs', PACK, 'pack.json'), resolve(root, 'packs', PACK, 'pack.json'));
  symlinkSync(resolve(ROOT, 'node_modules'), resolve(root, 'node_modules'), 'dir');
  tree = root;
  return root;
}
afterAll(() => {
  if (tree) rmSync(tree, { recursive: true, force: true });
  for (const root of stubTrees) rmSync(root, { recursive: true, force: true });
});

/** A stub of ./forge pack-paths: it records FORGE_DEBUG and prints a prefix line and the pack JSON. */
const STUB_FORGE = `#!/usr/bin/env sh
if [ -n "\${FORGE_DEBUG:-}" ]; then
  printf '%s' "\${FORGE_DEBUG}" > "\${STUB_DEBUG_FILE:-/dev/null}"
fi
if [ -n "\${STUB_PREFIX:-}" ]; then
  printf '%s\\n' "\${STUB_PREFIX}"
fi
printf '%s\\n' "\${STUB_JSON:-}"
`;

/** The pack JSON of the riven-lands pack, as ./forge pack-paths prints it. */
const PACK_JSON = '{"id": "riven-lands", "isDefault": false, "outDir": "out/riven-lands"}';

/** One temporary repository tree whose forge is the stub, so the checker reads a chosen stdout. */
function makeStubTree(): string {
  const root = mkdtempSync(resolve(tmpdir(), 'riven-adversarial-stub-'));
  mkdirSync(resolve(root, 'scripts'));
  mkdirSync(resolve(root, 'packs', PACK), { recursive: true });
  cpSync(resolve(ROOT, 'src'), resolve(root, 'src'), { recursive: true });
  for (const file of ['package.json', 'tsconfig.json']) copyFileSync(resolve(ROOT, file), resolve(root, file));
  copyFileSync(resolve(ROOT, 'scripts', 'preset-colour-check.mjs'), resolve(root, 'scripts', 'preset-colour-check.mjs'));
  copyFileSync(resolve(ROOT, 'packs', PACK, 'pack.json'), resolve(root, 'packs', PACK, 'pack.json'));
  symlinkSync(resolve(ROOT, 'node_modules'), resolve(root, 'node_modules'), 'dir');
  writeFileSync(resolve(root, 'forge'), STUB_FORGE, { mode: 0o755 });
  stubTrees.push(root);
  return root;
}

/**
 * One asset folder: the GLB slot table, the tint mask, the base colour atlas, and the preset
 * atlas. Every texel comes from `texels`.
 */
async function writeFixture(
  outDir: string,
  slots: readonly FixtureSlot[],
  choice: Readonly<Record<string, string>>,
  texels: readonly Texel[],
): Promise<void> {
  const folder = resolve(outDir, ASSET);
  mkdirSync(resolve(folder, 'textures'), { recursive: true });
  const table: Record<string, { channel: string; default: string; options: Record<string, Rgb> }> = {};
  for (const slot of slots) {
    const options: Record<string, Rgb> = {};
    for (const [name, hex] of Object.entries(slot.options)) options[name] = rgb(hex);
    table[slot.name] = { channel: slot.channel, default: slot.default, options };
  }
  writeFileSync(
    resolve(folder, `${ASSET}.glb`),
    glbOf({ asset: { version: '2.0' }, extras: { forgeVariants: { slots: table, presets: { moss: choice } } } }),
  );
  const width = 8;
  const count = texels.length;
  const raw = (channels: 3 | 4, values: readonly number[]): Buffer => {
    const data = Buffer.alloc(count * channels);
    for (let i = 0; i < count; i++) for (let c = 0; c < channels; c++) data[i * channels + c] = values[i * channels + c]!;
    return data;
  };
  const mask = texels.flatMap((t) => [...t.mask]);
  const base = texels.flatMap((t) => [...t.base]);
  const preset = texels.flatMap((t) => [...t.preset]);
  const png = (name: string, channels: 3 | 4, values: readonly number[]): Promise<unknown> =>
    sharp(raw(channels, values), { raw: { width, height: count / width, channels } })
      .png()
      .toFile(resolve(folder, 'textures', name));
  await png('tint-mask.png', 4, mask);
  await png('baseColor.png', 3, base);
  await png('baseColor.moss.png', 3, preset);
}

/** Clear `out/`, then write the fixture into the default pack folder and, when asked, the pack folder. */
async function setOut(
  slots: readonly FixtureSlot[],
  choice: Readonly<Record<string, string>>,
  texels: readonly Texel[],
  layout: { chibi?: boolean; riven?: boolean },
  root: string = getTree(),
): Promise<string> {
  rmSync(resolve(root, 'out'), { recursive: true, force: true });
  if (layout.chibi) await writeFixture(resolve(root, 'out'), slots, choice, texels);
  if (layout.riven) await writeFixture(resolve(root, 'out', PACK), slots, choice, texels);
  return root;
}

interface CheckRun {
  status: number | null;
  stdout: string;
  stderr: string;
}

function runCheck(root: string, args: readonly string[], env: Readonly<Record<string, string>> = {}): CheckRun {
  const full: NodeJS.ProcessEnv = { ...process.env, FORGE_SLOTS: '0', FORGE_WORKERS: '1' };
  delete full.FORGE_DEBUG;
  delete full.FORGE_PACK;
  Object.assign(full, env);
  const result = spawnSync(process.execPath, ['scripts/preset-colour-check.mjs', ...args], {
    cwd: root,
    env: full,
    encoding: 'utf8',
    timeout: 120_000,
  });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: `${result.stderr ?? ''}${result.error ? String(result.error) : ''}`,
  };
}

const report = (r: CheckRun): string => `status ${r.status}\nstdout:\n${r.stdout}\nstderr:\n${r.stderr}`;

/** One printed slot row: the slot, the option, the counts, the errors, the residual, and the verdict. */
interface SlotRow {
  slot: string;
  option: string;
  texels: number;
  anchors: number;
  anchorError: number;
  meanError: number;
  residual: number;
  verdict: string;
  note: string;
}

function slotRows(stdout: string): SlotRow[] {
  const rows: SlotRow[] = [];
  for (const line of stdout.split('\n')) {
    const m = /^(\S+)\s+(\S+)\s+#\S+\s+#\S+\s+#\S+\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(ok|DRIFT)\b/.exec(line);
    if (m) {
      rows.push({
        slot: m[1]!,
        option: m[2]!,
        texels: Number(m[3]),
        anchors: Number(m[4]),
        anchorError: Number(m[5]),
        meanError: Number(m[6]),
        residual: Number(m[7]),
        verdict: m[8]!,
        note: '',
      });
      continue;
    }
    const n = /^(\S+)\s+(\S+)\s+(\d+)\s+no fully masked texel/.exec(line);
    if (n) {
      rows.push({
        slot: n[1]!,
        option: n[2]!,
        texels: Number(n[3]),
        anchors: 0,
        anchorError: 0,
        meanError: 0,
        residual: 0,
        verdict: 'note',
        note: 'no fully masked texel (soft mask or no surface)',
      });
    }
  }
  return rows;
}

const ONE_SLOT: FixtureSlot[] = [{ name: 'cloth', channel: 'R', default: 'sky', options: { sky: SKY, moss: MOSS } }];

// ------------------------------------------------------------------------------- the clip rows

describe('riven adversarial: the built motion', () => {
  it('[clip] ADV-C1 the walk clip keeps the body on the floor in every frame', LONG, async () => {
    const b = await built();
    const walk = frames(b, 'walk');
    const highest = Math.max(...walk.map((f) => f.low)) - b.rest;
    const lowest = Math.min(...walk.map((f) => f.low)) - b.rest;
    expect(highest, `the walk clip floats ${highest.toFixed(4)} m above the rest floor`).toBeLessThanOrEqual(0.015);
    expect(lowest, `the walk clip sinks ${(-lowest).toFixed(4)} m below the rest floor`).toBeGreaterThanOrEqual(-0.015);
  });

  it('[clip] ADV-C2 the stance foot slides back under the body from the heel strike to the toe-off', LONG, async () => {
    const b = await built();
    const walk = frames(b, 'walk');
    const zs = walk.map((f) => f.z);
    const front = Math.max(...zs);
    const back = Math.min(...zs);
    const iFront = zs.indexOf(front);
    const iBack = zs.indexOf(back);
    expect(front - back, `the left foot travels ${(front - back).toFixed(4)} m in the walk clip`).toBeGreaterThanOrEqual(0.1);
    expect(
      walk[iBack]!.z - walk[iFront]!.z,
      `the left foot travels ${(walk[iBack]!.z - walk[iFront]!.z).toFixed(4)} m from the heel strike to the toe-off`,
    ).toBeLessThanOrEqual(-0.1);
    // The planted foot only moves backwards. A foot that slides forward under the body is a fault.
    for (let f = iFront + 1; f <= iBack; f++) {
      expect(
        walk[f]!.z - walk[f - 1]!.z,
        `the left foot moves forward by ${(walk[f]!.z - walk[f - 1]!.z).toFixed(4)} m at phase ${walk[f]!.phase.toFixed(3)}`,
      ).toBeLessThanOrEqual(0.001);
    }
  });

  it('[clip] ADV-C3 RIVEN.clips.leg is the hips-to-ground length of the built base', LONG, async () => {
    const b = await built();
    const kind = await rivenKind();
    const ground = b.hipsY - b.rest;
    expect(ground, 'the hips bone stands above the rest floor').toBeGreaterThan(0);
    expect(
      Math.abs(kind.RIVEN.clips.leg - ground),
      `RIVEN.clips.leg ${kind.RIVEN.clips.leg} differs from the hips-to-ground length ${ground.toFixed(4)} m of the built base`,
    ).toBeLessThanOrEqual(0.02);
  });
});

// ------------------------------------------------------------------------------- the checker rows

describe('riven adversarial: the preset colour checker', () => {
  it('[checker] ADV-P1 a drift of 9/255 on the option is drift and exits 1', CHECKER_OPTS, async () => {
    const moss = hexBytes(MOSS);
    const texels = uniformTexels([255, 0, 0, 0], hexBytes(SKY), [moss[0] + 9, moss[1], moss[2]]);
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(1);
    expect(result.stdout).toContain(`DRIFT: ${ASSET}/moss/cloth`);
    const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(row!.anchors, 'every texel of the default is an anchor').toBe(64);
    expect(row!.anchorError, 'the anchor error of the drifted slot').toBe(9);
  });

  it('[checker] ADV-P2 a base colour 6/255 off the default stays an anchor and its drift is reported', CHECKER_OPTS, async () => {
    const sky = hexBytes(SKY);
    const moss = hexBytes(MOSS);
    const base: [number, number, number] = [sky[0] + 6, sky[1], sky[2]];
    const texels = uniformTexels([255, 0, 0, 0], base, moss);
    texels[0] = { mask: [255, 0, 0, 0], base, preset: [0, 0, 0] };
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(1);
    const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(row!.anchors, 'every texel of a shaded default is an anchor').toBe(64);
    expect(row!.anchorError, 'the anchor error of the shaded default').toBeGreaterThan(8);
    expect(result.stdout).toContain('anchor error');
  });

  it('[checker] ADV-P3 the formula residual sums every slot that masks the texel', CHECKER_OPTS, async () => {
    const sky = rgb(SKY);
    const moss = rgb(MOSS);
    const rose = rgb(ROSE);
    const slots: FixtureSlot[] = [
      { name: 'cloth', channel: 'R', default: 'sky', options: { sky: SKY, moss: MOSS } },
      { name: 'alt', channel: 'R', default: 'sky', options: { sky: SKY, rose: ROSE } },
    ];
    // Both slots mask the same channel, so the recolour formula mixes both ratios on every texel.
    const factors = [0, 1, 2].map(
      (c) => 1 + (moss[c]! / Math.max(sky[c]!, 1e-4) - 1) + (rose[c]! / Math.max(sky[c]!, 1e-4) - 1),
    );
    const base = linearToBytes(sky);
    const preset = factors.map((f, c) => toByte(toLinear(base[c]!) * Math.max(0, f))) as [number, number, number];
    const texels = uniformTexels([255, 0, 0, 0], base, preset);
    const root = await setOut(slots, { cloth: 'moss', alt: 'rose' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    const cloth = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    const alt = slotRows(result.stdout).find((r) => r.slot === 'alt');
    expect(cloth, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(alt, `the printed alt row:\n${result.stdout}`).toBeDefined();
    expect(cloth!.residual, 'the formula residual of the cloth slot').toBe(0);
    expect(alt!.residual, 'the formula residual of the alt slot').toBe(0);
  });

  it('[probe] ADV-P4 FORGE_DEBUG=1 must not break the checker', CHECKER_OPTS, async () => {
    // The checker reads the pack paths from `./forge pack-paths`. With FORGE_DEBUG=1 the CLI
    // prints a timing line before its JSON, so the JSON parse fails and the checker exits 1.
    const texels = uniformTexels([255, 0, 0, 0], hexBytes(SKY), hexBytes(MOSS));
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET], { FORGE_DEBUG: '1' });
    expect(result.status, report(result)).toBe(0);
    expect(result.stderr, 'the debug line must not reach the checker').not.toContain('cli start');
  });

  it('[checker] ADV-P5 --pack reads the pack folder and not the default folder', CHECKER_OPTS, async () => {
    const sky = hexBytes(SKY);
    const moss = hexBytes(MOSS);
    const clean = uniformTexels([255, 0, 0, 0], sky, moss);
    const drifting = uniformTexels([255, 0, 0, 0], sky, [moss[0] + 40, moss[1], moss[2]]);
    const root = getTree();
    rmSync(resolve(root, 'out'), { recursive: true, force: true });
    await writeFixture(resolve(root, 'out'), ONE_SLOT, { cloth: 'moss' }, drifting);
    await writeFixture(resolve(root, 'out', PACK), ONE_SLOT, { cloth: 'moss' }, clean);
    const result = runCheck(root, [ASSET, '--pack', PACK]);
    expect(result.status, report(result)).toBe(0);
    expect(result.stdout).toContain('result ok: every checked preset slot lands on its option');
  });

  it('[checker] ADV-P6 FORGE_PACK names the pack folder when --pack is absent', CHECKER_OPTS, async () => {
    const sky = hexBytes(SKY);
    const moss = hexBytes(MOSS);
    const clean = uniformTexels([255, 0, 0, 0], sky, moss);
    const drifting = uniformTexels([255, 0, 0, 0], sky, [moss[0] + 40, moss[1], moss[2]]);
    const root = getTree();
    rmSync(resolve(root, 'out'), { recursive: true, force: true });
    await writeFixture(resolve(root, 'out'), ONE_SLOT, { cloth: 'moss' }, drifting);
    await writeFixture(resolve(root, 'out', PACK), ONE_SLOT, { cloth: 'moss' }, clean);
    const withPack = runCheck(root, [ASSET], { FORGE_PACK: PACK });
    expect(withPack.status, report(withPack)).toBe(0);
    const withoutPack = runCheck(root, [ASSET]);
    expect(withoutPack.status, report(withoutPack)).toBe(1);
  });

  it('[checker] ADV-P7 the --pack=<id> form reads the same folder as --pack <id>', CHECKER_OPTS, async () => {
    const sky = hexBytes(SKY);
    const moss = hexBytes(MOSS);
    const clean = uniformTexels([255, 0, 0, 0], sky, moss);
    const drifting = uniformTexels([255, 0, 0, 0], sky, [moss[0] + 40, moss[1], moss[2]]);
    const root = getTree();
    rmSync(resolve(root, 'out'), { recursive: true, force: true });
    await writeFixture(resolve(root, 'out'), ONE_SLOT, { cloth: 'moss' }, drifting);
    await writeFixture(resolve(root, 'out', PACK), ONE_SLOT, { cloth: 'moss' }, clean);
    const equals = runCheck(root, [ASSET, `--pack=${PACK}`]);
    const spaced = runCheck(root, [ASSET, '--pack', PACK]);
    expect(equals.status, report(equals)).toBe(0);
    expect(equals.stdout, 'both forms read the same folder').toBe(spaced.stdout);
  });

  it('[probe] ADV-P8 a texel that two slots mask is reported when it drifts', CHECKER_OPTS, async () => {
    // The trim option is 5/255 below the moss option on the red channel, so the shared texel can
    // be 9/255 from the cloth option and 14/255 from the trim option at the same time.
    const sky = hexBytes(SKY);
    const moss = hexBytes(MOSS);
    const slots: FixtureSlot[] = [
      { name: 'cloth', channel: 'R', default: 'sky', options: { sky: SKY, moss: MOSS } },
      { name: 'trim', channel: 'G', default: 'sky', options: { sky: SKY, moss: '#5f6f3f' } },
    ];
    const texels = uniformTexels([255, 0, 0, 0], sky, moss);
    texels[0] = { mask: [255, 255, 0, 0], base: sky, preset: [moss[0] + 9, moss[1], moss[2]] };
    const root = await setOut(slots, { cloth: 'moss', trim: 'moss' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(1);
    expect(result.stdout).toContain(`DRIFT: ${ASSET}/moss/`);
    // The shared texel is in the count, out of the anchors, in the mean, and in the residual.
    const cloth = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    const trim = slotRows(result.stdout).find((r) => r.slot === 'trim');
    expect(cloth, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(trim, `the printed trim row:\n${result.stdout}`).toBeDefined();
    expect(cloth!.texels, 'the shared texel is in the count of the cloth slot').toBe(64);
    expect(cloth!.anchors, 'the shared texel is not an anchor of the cloth slot').toBe(63);
    expect(cloth!.meanError, 'the mean of the cloth slot holds the shared texel').toBeCloseTo(9 / 64, 9);
    expect(cloth!.residual, 'the formula residual holds the shared texel').toBeGreaterThan(0);
    expect(trim!.texels, 'the shared texel is in the count of the trim slot').toBe(1);
    expect(trim!.anchors, 'the shared texel is not an anchor of the trim slot').toBe(0);
    expect(trim!.meanError, 'the mean error of the trim slot').toBe(14);
  });

  it('[checker] ADV-P9 a missing input exits 2 with the checker text', CHECKER_OPTS, async () => {
    const root = getTree();
    rmSync(resolve(root, 'out'), { recursive: true, force: true });
    mkdirSync(resolve(root, 'out', ASSET), { recursive: true });
    writeFileSync(resolve(root, 'out', ASSET, `${ASSET}.glb`), glbOf({ asset: { version: '2.0' } }));
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(2);
    expect(result.stderr).toContain('preset-colour-check:');
    expect(result.stderr).toContain('tint-mask.png');
  });

  it('[checker] ADV-P10 a texel at the 0.98 mask threshold is checked', CHECKER_OPTS, async () => {
    // 250 of 255 is 0.9804, so the texel is inside the mask threshold of the checker.
    const moss = hexBytes(MOSS);
    const texels = uniformTexels([250, 0, 0, 0], hexBytes(SKY), [moss[0] + 20, moss[1], moss[2]]);
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(1);
    const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(row!.texels, 'the texel at the threshold is counted').toBe(64);
    expect(row!.anchorError, 'the anchor error of the texel at the threshold').toBe(20);
  });

  it('[checker] ADV-P11 a texel below the 0.98 mask threshold is not checked', CHECKER_OPTS, async () => {
    // 249 of 255 is 0.9765, so the texel is a soft edge and no slot owns it.
    const moss = hexBytes(MOSS);
    const texels = uniformTexels([249, 0, 0, 0], hexBytes(SKY), [moss[0] + 20, moss[1], moss[2]]);
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(0);
    const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(row!.note, 'the soft edge gives no fully masked texel').toContain('no fully masked texel');
  });

  it('[checker] ADV-P12 a drift of exactly 8/255 is not a drift', CHECKER_OPTS, async () => {
    // The checker reports a drift above 8/255, so 8/255 still lands on the option.
    const moss = hexBytes(MOSS);
    const texels = uniformTexels([255, 0, 0, 0], hexBytes(SKY), [moss[0] + 8, moss[1], moss[2]]);
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(0);
    const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(row!.anchorError, 'the anchor error of the slot').toBe(8);
    expect(row!.verdict, 'the verdict of the slot').toBe('ok');
  });

  it('[checker] ADV-P13 16 anchor texels make the anchor error decide', CHECKER_OPTS, async () => {
    // 16 anchors with a drift of 20 and 80 texels without a drift. The anchor error decides, so
    // the slot drifts. The mean error stays under the limit.
    const sky = hexBytes(SKY);
    const moss = hexBytes(MOSS);
    const texels: Texel[] = [];
    for (let i = 0; i < 16; i++) texels.push({ mask: [255, 0, 0, 0], base: sky, preset: [moss[0] + 20, moss[1], moss[2]] });
    for (let i = 0; i < 80; i++)
      texels.push({ mask: [255, 0, 0, 0], base: [sky[0] + 30, sky[1], sky[2]], preset: moss });
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(1);
    const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(row!.anchors, 'the anchor count of the slot').toBe(16);
    expect(row!.meanError, 'the mean error of the slot stays under the limit').toBeLessThan(8);
  });

  it(
    '[checker] ADV-P14 a stored colour 25/255 off the formula exits 1 because the formula decides a low-anchor slot',
    CHECKER_OPTS,
    async () => {
      // 15 anchors hold a colour 20/255 off the option and 81 texels of a shaded base hold the flat
      // option, 25/255 off the formula of their base. The mean of the stored colours stays under the
      // limit, so a mean decision exits 0 and hides the drift. The formula of docs/color-variants.md
      // decides a slot with fewer than 16 anchors, so this slot must exit 1 with DRIFT.
      const sky = hexBytes(SKY);
      const moss = hexBytes(MOSS);
      const texels: Texel[] = [];
      for (let i = 0; i < 15; i++) texels.push({ mask: [255, 0, 0, 0], base: sky, preset: [moss[0] + 20, moss[1], moss[2]] });
      for (let i = 0; i < 81; i++)
        texels.push({ mask: [255, 0, 0, 0], base: [sky[0] + 30, sky[1], sky[2]], preset: moss });
      const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { chibi: true });
      const result = runCheck(root, [ASSET]);
      expect(result.status, report(result)).toBe(1);
      const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
      expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
      expect(row!.anchors, 'the anchor count of the slot').toBe(15);
      expect(row!.meanError, 'the mean error stays under the limit, so the mean cannot decide').toBeLessThan(8);
      expect(row!.residual, 'the stored colour is 25/255 off the formula').toBeGreaterThan(8);
      expect(result.stdout, 'the drift is reported').toContain(`DRIFT: ${ASSET}/moss/cloth`);
    },
  );

  it('[checker] ADV-P15 a texel that another slot masks at 5/255 is not an anchor', CHECKER_OPTS, async () => {
    // The other slot blends into this texel, so the texel is not an anchor of the cloth slot. It
    // still counts in the count of the slot.
    const moss = hexBytes(MOSS);
    const texels = uniformTexels([255, 5, 0, 0], hexBytes(SKY), moss);
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(0);
    const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(row!.texels, 'the texel is in the count of the slot').toBe(64);
    expect(row!.anchors, 'the texel is not an anchor of the slot').toBe(0);
  });

  it('[checker] ADV-P16 a base 7/255 off the default is not an anchor', CHECKER_OPTS, async () => {
    // The anchor rule holds the default texel within 6/255 of the slot default, so 7/255 is out.
    const sky = hexBytes(SKY);
    const moss = hexBytes(MOSS);
    const base: [number, number, number] = [sky[0] + 7, sky[1], sky[2]];
    const texels = uniformTexels([255, 0, 0, 0], base, moss);
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(0);
    const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(row!.texels, 'the texel is in the count of the slot').toBe(64);
    expect(row!.anchors, 'the texel is not an anchor of the slot').toBe(0);
  });

  it('[checker] ADV-P17 a plain line before the pack JSON does not stop the checker', CHECKER_OPTS, async () => {
    const texels = uniformTexels([255, 0, 0, 0], hexBytes(SKY), hexBytes(MOSS));
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { riven: true }, makeStubTree());
    const result = runCheck(root, [ASSET], { STUB_PREFIX: 'forge: starting', STUB_JSON: PACK_JSON });
    expect(result.status, report(result)).toBe(0);
    expect(result.stdout).toContain('result ok: every checked preset slot lands on its option');
  });

  it('[checker] ADV-P18 a pack JSON with a nested object does not stop the checker', CHECKER_OPTS, async () => {
    const texels = uniformTexels([255, 0, 0, 0], hexBytes(SKY), hexBytes(MOSS));
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { riven: true }, makeStubTree());
    const nested = '{"id": "riven-lands", "outDir": "out/riven-lands", "nested": {"a": 1}}';
    const result = runCheck(root, [ASSET], { STUB_PREFIX: 'forge: starting', STUB_JSON: nested });
    expect(result.status, report(result)).toBe(0);
    expect(result.stdout).toContain('result ok: every checked preset slot lands on its option');
  });

  it('[checker] ADV-P19 the pack-paths child runs without FORGE_DEBUG', CHECKER_OPTS, async () => {
    // The CLI prints a timing line on stdout with FORGE_DEBUG, so the child of the checker runs
    // without it and the JSON stays clean.
    const texels = uniformTexels([255, 0, 0, 0], hexBytes(SKY), hexBytes(MOSS));
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { riven: true }, makeStubTree());
    const marker = resolve(root, 'forge-debug.txt');
    const result = runCheck(root, [ASSET], { FORGE_DEBUG: '1', STUB_DEBUG_FILE: marker, STUB_JSON: PACK_JSON });
    expect(result.status, report(result)).toBe(0);
    expect(existsSync(marker), 'the child of the checker must not see FORGE_DEBUG').toBe(false);
  });

  it('[probe] ADV-P20 a correct asset whose slots overlap is not reported as drift', CHECKER_OPTS, async () => {
    // Two slots mask every texel. The recolour formula of src/variants.ts mixes both ratios, so
    // the stored texel is the blend and the formula residual is 0. The checker must not call that
    // drift: the blend is the correct colour of a texel that two slots own.
    const sky = rgb(SKY);
    const moss = rgb(MOSS);
    const rose = rgb(ROSE);
    const slots: FixtureSlot[] = [
      { name: 'cloth', channel: 'R', default: 'sky', options: { sky: SKY, moss: MOSS } },
      { name: 'trim', channel: 'G', default: 'sky', options: { sky: SKY, rose: ROSE } },
    ];
    const factors = [0, 1, 2].map(
      (c) => 1 + (moss[c]! / Math.max(sky[c]!, 1e-4) - 1) + (rose[c]! / Math.max(sky[c]!, 1e-4) - 1),
    );
    const base = linearToBytes(sky);
    const blend = factors.map((f, c) => toByte(toLinear(base[c]!) * Math.max(0, f))) as [number, number, number];
    const texels = uniformTexels([255, 255, 0, 0], base, blend);
    const root = await setOut(slots, { cloth: 'moss', trim: 'rose' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(0);
    for (const row of slotRows(result.stdout)) expect(row.residual, `the formula residual of the ${row.slot} slot`).toBe(0);
  });

  it('[checker] ADV-P23 a shared texel with a residual of exactly 8/255 is not a drift', CHECKER_OPTS, async () => {
    // The checker reports a drift above 8/255, so a shared texel 8/255 from the blend of the two
    // slots still lands on the blend.
    const sky = rgb(SKY);
    const moss = rgb(MOSS);
    const rose = rgb(ROSE);
    const slots: FixtureSlot[] = [
      { name: 'cloth', channel: 'R', default: 'sky', options: { sky: SKY, moss: MOSS } },
      { name: 'trim', channel: 'G', default: 'sky', options: { sky: SKY, rose: ROSE } },
    ];
    const factors = [0, 1, 2].map(
      (c) => 1 + (moss[c]! / Math.max(sky[c]!, 1e-4) - 1) + (rose[c]! / Math.max(sky[c]!, 1e-4) - 1),
    );
    const base = linearToBytes(sky);
    const blend = factors.map((f, c) => toByte(toLinear(base[c]!) * Math.max(0, f))) as [number, number, number];
    const texels = uniformTexels([255, 255, 0, 0], base, blend);
    texels[0] = { mask: [255, 255, 0, 0], base, preset: [blend[0] + 8, blend[1], blend[2]] };
    const root = await setOut(slots, { cloth: 'moss', trim: 'rose' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(0);
    const cloth = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(cloth, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(cloth!.residual, 'the formula residual of the shared texel').toBe(8);
    expect(cloth!.verdict, 'the verdict of the slot').toBe('ok');
  });

  it('[checker] ADV-P24 a slot on the A channel shares its texels with a slot on the R channel', CHECKER_OPTS, async () => {
    // The tint mask has four channels and a slot may own the A channel, so the shared rule must
    // read the A channel too: the texel holds the blend of the two slots, not the option of one.
    const sky = rgb(SKY);
    const moss = rgb(MOSS);
    const belt = rgb('#5f6f3f');
    const slots: FixtureSlot[] = [
      { name: 'cloth', channel: 'R', default: 'sky', options: { sky: SKY, moss: MOSS } },
      { name: 'belt', channel: 'A', default: 'sky', options: { sky: SKY, moss: '#5f6f3f' } },
    ];
    const factors = [0, 1, 2].map(
      (c) => 1 + (moss[c]! / Math.max(sky[c]!, 1e-4) - 1) + (belt[c]! / Math.max(sky[c]!, 1e-4) - 1),
    );
    const base = linearToBytes(sky);
    const blend = factors.map((f, c) => toByte(toLinear(base[c]!) * Math.max(0, f))) as [number, number, number];
    const texels = uniformTexels([255, 0, 0, 255], base, blend);
    const root = await setOut(slots, { cloth: 'moss', belt: 'moss' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(0);
    const cloth = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    const beltRow = slotRows(result.stdout).find((r) => r.slot === 'belt');
    expect(cloth, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(beltRow, `the printed belt row:\n${result.stdout}`).toBeDefined();
    expect(cloth!.residual, 'the formula residual of the cloth slot').toBe(0);
    expect(beltRow!.residual, 'the formula residual of the belt slot').toBe(0);
  });

  it('[checker] ADV-P25 a non-zero alpha channel with no slot on it keeps the texel out of the anchors', CHECKER_OPTS, async () => {
    // The anchor rule asks that only the slot channel is non-zero, so a non-zero alpha channel
    // keeps the texel out of the anchors even when no slot owns the alpha channel.
    const texels = uniformTexels([255, 0, 0, 255], hexBytes(SKY), hexBytes(MOSS));
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(0);
    const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(row!.texels, 'the texel is in the count of the slot').toBe(64);
    expect(row!.anchors, 'the texel is not an anchor of the slot').toBe(0);
  });

  it('[checker] ADV-P26 the deciding mean runs over the texels one slot owns alone', CHECKER_OPTS, async () => {
    // 15 owned texels and 15 shared texels. The owned texels hold the option and the shared
    // texels hold the blend of the two slots, so the deciding mean of the cloth slot must not
    // count the shared texels: they have no single option.
    const sky = rgb(SKY);
    const moss = rgb(MOSS);
    const rose = rgb(ROSE);
    const slots: FixtureSlot[] = [
      { name: 'cloth', channel: 'R', default: 'sky', options: { sky: SKY, moss: MOSS } },
      { name: 'trim', channel: 'G', default: 'sky', options: { sky: SKY, rose: ROSE } },
    ];
    const factors = [0, 1, 2].map(
      (c) => 1 + (moss[c]! / Math.max(sky[c]!, 1e-4) - 1) + (rose[c]! / Math.max(sky[c]!, 1e-4) - 1),
    );
    const base = linearToBytes(sky);
    const blend = factors.map((f, c) => toByte(toLinear(base[c]!) * Math.max(0, f))) as [number, number, number];
    const texels: Texel[] = [];
    for (let i = 0; i < 15; i++) texels.push({ mask: [255, 0, 0, 0], base, preset: hexBytes(MOSS) });
    for (let i = 0; i < 9; i++) texels.push({ mask: [255, 255, 0, 0], base, preset: blend });
    const root = await setOut(slots, { cloth: 'moss', trim: 'rose' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(0);
    const cloth = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(cloth, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(cloth!.anchors, 'the owned texels are the anchors of the cloth slot').toBe(15);
    expect(cloth!.verdict, 'the verdict of the cloth slot').toBe('ok');
  });

  it(
    '[probe] ADV-P27 a slot with painted texels is not a drift when the bake follows the formula',
    CHECKER_OPTS,
    async () => {
      // A slot can carry texels that are not the slot default (a hem band, an iris white). The
      // recolour formula of src/variants.ts multiplies the base colour by option / default, so
      // the stored preset texel of a painted texel is the painted option, not the option. With
      // fewer than 16 anchors the checker compares the mean of the owned texels with the option
      // and reports the painting as a drift.
      const slots = slotTable({ cloth: { sky: SKY, moss: MOSS } });
      const painted = hexBytes('#8a8a7c');
      const texels: Texel[] = [];
      for (let i = 0; i < 8; i++) texels.push({ mask: [255, 0, 0, 0], base: hexBytes(SKY), preset: hexBytes(MOSS) });
      for (let i = 0; i < 88; i++) texels.push({ mask: [255, 0, 0, 0], base: painted, preset: hexBytes(MOSS) });
      // the preset atlas is the output of the product recolour function
      const base = new Uint8Array(texels.flatMap((t) => [...t.base]));
      const mask = new Uint8Array(texels.flatMap((t) => [...t.mask]));
      const preset = recolor(base, mask, slots, { cloth: 'moss' });
      const baked = texels.map((t, i) => ({
        ...t,
        preset: [preset[i * 3]!, preset[i * 3 + 1]!, preset[i * 3 + 2]!] as [number, number, number],
      }));
      const root = await setOut(ONE_SLOT, { cloth: 'moss' }, baked, { chibi: true });
      const result = runCheck(root, [ASSET]);
      const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
      expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
      expect(row!.residual, 'the stored texels match the recolour formula').toBe(0);
      expect(row!.anchors, 'the default texels are the anchors of the slot').toBe(8);
      expect(result.status, report(result)).toBe(0);
      expect(result.stdout, 'a correctly baked slot is not a drift').not.toContain('DRIFT');
    },
  );

  it('[checker] ADV-P30 15 default texels 40/255 off the formula make the low-anchor slot drift', CHECKER_OPTS, async () => {
    // Drift control for ADV-P27: 15 default texels hold a colour 40/255 off the formula and 81
    // shaded texels hold the formula of their base, baked by the product recolour function. The mean
    // of the 96 stored colours stays under the limit, so the mean rule that this fix replaced exits 0
    // and hides the drift. The formula residual of 40 must exit 1 with DRIFT.
    const slots = slotTable({ cloth: { sky: SKY, moss: MOSS } });
    const sky = hexBytes(SKY);
    const shaded: [number, number, number] = [sky[0] - 7, sky[1], sky[2]];
    const texels: Texel[] = [];
    for (let i = 0; i < 15; i++) texels.push({ mask: [255, 0, 0, 0], base: sky, preset: hexBytes(MOSS) });
    for (let i = 0; i < 81; i++) texels.push({ mask: [255, 0, 0, 0], base: shaded, preset: hexBytes(MOSS) });
    const base = new Uint8Array(texels.flatMap((t) => [...t.base]));
    const mask = new Uint8Array(texels.flatMap((t) => [...t.mask]));
    const baked = recolor(base, mask, slots, { cloth: 'moss' });
    // the preset atlas is the output of the product recolour function, then 15 default texels are
    // stored 40/255 off it on red
    const fixture = texels.map((t, i) => ({
      ...t,
      preset:
        i < 15
          ? ([baked[i * 3]! + 40, baked[i * 3 + 1]!, baked[i * 3 + 2]!] as [number, number, number])
          : ([baked[i * 3]!, baked[i * 3 + 1]!, baked[i * 3 + 2]!] as [number, number, number]),
    }));
    const root = await setOut(ONE_SLOT, { cloth: 'moss' }, fixture, { chibi: true });
    const result = runCheck(root, [ASSET]);
    const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(row!.anchors, 'the 15 default texels are the anchors of the slot').toBe(15);
    expect(row!.meanError, 'the mean error of the stored colours stays under the limit').toBeLessThan(8);
    expect(row!.residual, 'the 15 default texels are 40/255 off the formula').toBeGreaterThanOrEqual(40);
    expect(result.status, report(result)).toBe(1);
    expect(result.stdout, 'the drift is reported').toContain(`DRIFT: ${ASSET}/moss/cloth`);
  });

  it('[checker] ADV-P28 a texel another slot masks softly is judged by the blend', CHECKER_OPTS, async () => {
    // The formula adds the contribution of every slot that masks a texel, as far as the mask
    // covers it (docs/color-variants.md), so a texel that another slot masks below the 0.98
    // threshold is a blend too. The checker must not decide such a texel against the option of
    // one slot.
    const sky = rgb(SKY);
    const moss = rgb(MOSS);
    const rose = rgb(ROSE);
    const slots: FixtureSlot[] = [
      { name: 'cloth', channel: 'R', default: 'sky', options: { sky: SKY, moss: MOSS } },
      { name: 'trim', channel: 'G', default: 'sky', options: { sky: SKY, rose: ROSE } },
    ];
    const factors = [0, 1, 2].map(
      (c) => 1 + (moss[c]! / Math.max(sky[c]!, 1e-4) - 1) + (rose[c]! / Math.max(sky[c]!, 1e-4) - 1) * (200 / 255),
    );
    const base = linearToBytes(sky);
    const blend = factors.map((f, c) => toByte(toLinear(base[c]!) * Math.max(0, f))) as [number, number, number];
    const texels = uniformTexels([255, 200, 0, 0], base, blend);
    const root = await setOut(slots, { cloth: 'moss', trim: 'rose' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(0);
    const cloth = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(cloth, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(cloth!.anchors, 'the soft edge texel is not an anchor').toBe(0);
    expect(cloth!.verdict, 'the verdict of the cloth slot').toBe('ok');
  });

  it('[checker] ADV-P29 the printed formula residual is the largest over every eligible texel', CHECKER_OPTS, async () => {
    // The docstring of the checker says the formula residual is the max per-channel error over
    // every eligible texel. One texel that the slot owns alone sits 8 of 255 from the formula and
    // one shared texel sits 5 of 255 from it, so the printed residual is 8 and not the 5 of the
    // shared texel. Both errors are at or under the limit of 8, so the slot does not drift.
    const sky = rgb(SKY);
    const moss = rgb(MOSS);
    const rose = rgb(ROSE);
    const slots: FixtureSlot[] = [
      { name: 'cloth', channel: 'R', default: 'sky', options: { sky: SKY, moss: MOSS } },
      { name: 'trim', channel: 'G', default: 'sky', options: { sky: SKY, rose: ROSE } },
    ];
    const factors = [0, 1, 2].map(
      (c) => 1 + (moss[c]! / Math.max(sky[c]!, 1e-4) - 1) + (rose[c]! / Math.max(sky[c]!, 1e-4) - 1),
    );
    const base = linearToBytes(sky);
    const blend = factors.map((f, c) => toByte(toLinear(base[c]!) * Math.max(0, f))) as [number, number, number];
    const texels: Texel[] = [];
    for (let i = 0; i < 31; i++) texels.push({ mask: [255, 0, 0, 0], base, preset: hexBytes(MOSS) });
    texels.push({ mask: [255, 0, 0, 0], base, preset: [hexBytes(MOSS)[0] + 8, hexBytes(MOSS)[1], hexBytes(MOSS)[2]] });
    for (let i = 0; i < 32; i++)
      texels.push({ mask: [255, 255, 0, 0], base, preset: [blend[0] + 5, blend[1], blend[2]] });
    const root = await setOut(slots, { cloth: 'moss', trim: 'rose' }, texels, { chibi: true });
    const result = runCheck(root, [ASSET]);
    expect(result.status, report(result)).toBe(0);
    const cloth = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(cloth, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(cloth!.residual, 'the printed formula residual of the cloth slot').toBe(8);
    expect(cloth!.verdict, 'the verdict of the cloth slot').toBe('ok');
  });

  // Rows ADV-P31 to ADV-P35 (Phase 2 adversarial round 4) pin the rule that ADV-P27 and ADV-P30 test:
  // a slot with fewer than 16 anchors decides on the formula residual alone, and a slot with 16
  // anchors or more decides on the anchor error. Every preset atlas below is the output of the
  // product recolour function of src/variants.ts, except the one texel that a row moves on purpose.

  /**
   * One cloth slot whose default is the moss green and whose chosen option is the brighter sky
   * colour. `anchors` texels sit `shade`/255 off the default on blue, so they stay anchors, and the
   * other texels of the 96 hold a painted surface. A shade of 6 gives these anchors an anchor error
   * of 10 against the option, although the bake follows the formula: the brighter option amplifies
   * the shade. `nudge` moves one painted texel, at a mask of 252/255, off the formula.
   */
  async function lowAnchorFixture(
    anchors: number,
    shade: number,
    nudge?: { index: number; channel: 0 | 1 | 2; amount: number },
  ): Promise<string> {
    const slots = slotTable({ cloth: { moss: MOSS, sky: SKY } });
    const moss = hexBytes(MOSS);
    const painted = hexBytes('#8a8a7c');
    const texels: Texel[] = [];
    for (let i = 0; i < anchors; i++)
      texels.push({ mask: [255, 0, 0, 0], base: [moss[0], moss[1], moss[2] + shade], preset: moss });
    for (let i = anchors; i < 96; i++)
      texels.push({ mask: [nudge && i === nudge.index ? 252 : 255, 0, 0, 0], base: painted, preset: moss });
    const base = new Uint8Array(texels.flatMap((t) => [...t.base]));
    const mask = new Uint8Array(texels.flatMap((t) => [...t.mask]));
    const baked = recolor(base, mask, slots, { cloth: 'sky' });
    const fixture = texels.map((t, i) => {
      const preset: [number, number, number] = [baked[i * 3]!, baked[i * 3 + 1]!, baked[i * 3 + 2]!];
      if (nudge && i === nudge.index) preset[nudge.channel] += nudge.amount;
      return { ...t, preset };
    });
    const slot: FixtureSlot = { name: 'cloth', channel: 'R', default: 'moss', options: { moss: MOSS, sky: SKY } };
    return setOut([slot], { cloth: 'sky' }, fixture, { chibi: true });
  }

  it('[checker] ADV-P31 15 shaded anchors decide on the formula and not on the anchor error', CHECKER_OPTS, async () => {
    // The 15 anchors hold the anchor error 10, over the limit, and the bake follows the formula to
    // the byte. A slot with fewer than 16 anchors decides on the formula residual alone, so it must
    // not drift. A rule that adds the anchor error, or that moves the threshold down, drifts here.
    const result = runCheck(await lowAnchorFixture(15, 6), [ASSET]);
    const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(row!.anchors, 'the anchor count of the slot').toBe(15);
    expect(row!.anchorError, 'the anchor error is over the limit, so an anchor rule would drift').toBeGreaterThan(8);
    expect(row!.residual, 'the stored texels match the recolour formula').toBe(0);
    expect(result.status, report(result)).toBe(0);
    expect(row!.verdict, 'the verdict of the slot').toBe('ok');
    expect(result.stdout, 'the printed basis names the formula').toContain('ok (no anchors (15); formula residual 0)');
  });

  it('[checker] ADV-P32 16 shaded anchors decide on the anchor error', CHECKER_OPTS, async () => {
    // The same fixture with 16 anchors. The anchor error decides, so the slot drifts although the
    // formula residual is 0. A threshold above 16 sends this slot to the formula, and so does a
    // rule that decides the anchor branch with the formula residual. This row pins the documented
    // anchor rule of the checker header. That rule reports a drift for a correct bake when a shaded
    // anchor meets a brighter option (finding ADV-19 of run 13085, tech debt), so a change of the
    // rule must change this row.
    const result = runCheck(await lowAnchorFixture(16, 6), [ASSET]);
    const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(row, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(row!.anchors, 'the anchor count of the slot').toBe(16);
    expect(row!.residual, 'the stored texels match the recolour formula').toBe(0);
    expect(row!.anchorError, 'the anchor error of the shaded anchors').toBeGreaterThan(8);
    expect(result.status, report(result)).toBe(1);
    expect(row!.verdict, 'the verdict of the slot').toBe('DRIFT');
    expect(result.stdout, 'the printed basis names the anchor error').toContain(`DRIFT (anchor error ${row!.anchorError})`);
    expect(result.stdout, 'the printed basis does not name the formula').not.toContain('no anchors');
  });

  it(
    '[checker] ADV-P33 one painted texel 9/255 off the formula drifts a low-anchor slot on every channel',
    CHECKER_OPTS,
    async () => {
      // 15 default texels hold the exact option, and 81 painted texels follow the formula except the
      // texel at index 50 (mask 252/255), which is stored off the formula on one channel. The anchors
      // hold no error, so only the formula residual of that painted texel can report it. The limit
      // is 8/255, so 9 drifts on the red, the green and the blue channel and 8 does not.
      for (const channel of [0, 1, 2] as const) {
        const bad = runCheck(await lowAnchorFixture(15, 0, { index: 50, channel, amount: 9 }), [ASSET]);
        const row = slotRows(bad.stdout).find((r) => r.slot === 'cloth');
        expect(row, `channel ${channel}, the printed cloth row:\n${bad.stdout}`).toBeDefined();
        expect(row!.anchors, `channel ${channel}: the default texels are the anchors`).toBe(15);
        expect(row!.residual, `channel ${channel}: the printed residual is the painted texel`).toBe(9);
        expect(bad.status, `channel ${channel}: ${report(bad)}`).toBe(1);
        expect(bad.stdout, `channel ${channel}: the drift is reported`).toContain(`DRIFT: ${ASSET}/moss/cloth`);
        expect(bad.stdout, `channel ${channel}: the printed basis`).toContain('DRIFT (no anchors (15); formula residual 9)');
        const edge = runCheck(await lowAnchorFixture(15, 0, { index: 50, channel, amount: 8 }), [ASSET]);
        expect(edge.status, `channel ${channel}, 8/255: ${report(edge)}`).toBe(0);
      }
    },
  );

  it('[checker] ADV-P34 a shared texel 9/255 off the blend drifts a slot with 16 anchors or more', CHECKER_OPTS, async () => {
    // 63 texels belong to the cloth slot alone and sit on the default, so the cloth slot has 63
    // anchors and an anchor error of 0. One texel is masked by the cloth and the trim slot and is
    // stored 9/255 off the blend of the two. Only the shared residual can drift the cloth slot, and
    // ADV-P8 cannot say so: its trim slot has a single texel and no anchors, so the trim slot drifts
    // there whatever the shared rule does.
    const slots = slotTable({ cloth: { sky: SKY, moss: MOSS }, trim: { sky: SKY, rose: ROSE } });
    const sky = hexBytes(SKY);
    const texels: Texel[] = [];
    for (let i = 0; i < 63; i++) texels.push({ mask: [255, 0, 0, 0], base: sky, preset: hexBytes(MOSS) });
    texels.push({ mask: [255, 255, 0, 0], base: sky, preset: hexBytes(MOSS) });
    const base = new Uint8Array(texels.flatMap((t) => [...t.base]));
    const mask = new Uint8Array(texels.flatMap((t) => [...t.mask]));
    const baked = recolor(base, mask, slots, { cloth: 'moss', trim: 'rose' });
    const fixture = texels.map((t, i) => ({
      ...t,
      preset: [baked[i * 3]! + (i === 63 ? 9 : 0), baked[i * 3 + 1]!, baked[i * 3 + 2]!] as [number, number, number],
    }));
    const fixtureSlots: FixtureSlot[] = [
      { name: 'cloth', channel: 'R', default: 'sky', options: { sky: SKY, moss: MOSS } },
      { name: 'trim', channel: 'G', default: 'sky', options: { sky: SKY, rose: ROSE } },
    ];
    const root = await setOut(fixtureSlots, { cloth: 'moss', trim: 'rose' }, fixture, { chibi: true });
    const result = runCheck(root, [ASSET]);
    const cloth = slotRows(result.stdout).find((r) => r.slot === 'cloth');
    expect(cloth, `the printed cloth row:\n${result.stdout}`).toBeDefined();
    expect(cloth!.anchors, 'the owned texels are the anchors of the cloth slot').toBe(63);
    expect(cloth!.anchorError, 'the anchors hold no error').toBeLessThan(2);
    expect(cloth!.residual, 'the shared texel is 9/255 off the blend').toBe(9);
    expect(result.status, report(result)).toBe(1);
    expect(cloth!.verdict, 'the shared texel drifts the cloth slot').toBe('DRIFT');
    expect(result.stdout, 'the drift is reported').toContain(`${ASSET}/moss/cloth`);
  });

  it('[checker] ADV-P35 a drift of 9/255 on the green or the blue channel of an anchor exits 1', CHECKER_OPTS, async () => {
    // ADV-P1 drifts the red channel only. The anchor error is the largest error over the three
    // channels, so a drift on the green or the blue channel of the anchors must report too.
    const moss = hexBytes(MOSS);
    for (const channel of [1, 2] as const) {
      const preset: [number, number, number] = [moss[0], moss[1], moss[2]];
      preset[channel] += 9;
      const root = await setOut(ONE_SLOT, { cloth: 'moss' }, uniformTexels([255, 0, 0, 0], hexBytes(SKY), preset), {
        chibi: true,
      });
      const result = runCheck(root, [ASSET]);
      expect(result.status, `channel ${channel}: ${report(result)}`).toBe(1);
      const row = slotRows(result.stdout).find((r) => r.slot === 'cloth');
      expect(row, `channel ${channel}, the printed cloth row:\n${result.stdout}`).toBeDefined();
      expect(row!.anchors, `channel ${channel}: every texel is an anchor`).toBe(64);
      expect(row!.anchorError, `channel ${channel}: the anchor error`).toBe(9);
    }
  });
});


describe('riven adversarial: the recolour formula', () => {
  it('[formula] ADV-P21 the recolour adds the slots of a shared texel and keeps the mask coverage', async () => {
    // docs/color-variants.md:40: "Add the slots' contributions; do not multiply them, so a soft
    // edge between two slots gets the blend of the two recolors."
    const sky = rgb(SKY);
    const moss = rgb(MOSS);
    const rose = rgb(ROSE);
    const slots: Slot[] = [
      { name: 'cloth', channel: 0, default: 'sky', options: { sky, moss } },
      { name: 'trim', channel: 1, default: 'sky', options: { sky, rose } },
    ];
    const base = hexBytes(SKY);
    // Texel 0 is fully in cloth and half in trim, texel 1 is fully in cloth only.
    const mask = new Uint8Array([255, 128, 0, 0, 255, 0, 0, 0]);
    const out = recolor(new Uint8Array([...base, ...base]), mask, slots, { cloth: 'moss', trim: 'rose' });
    const expected = (c: number, mCloth: number, mTrim: number) =>
      toByte(toLinear(base[c]!) * Math.max(0, 1 + (moss[c]! / sky[c]! - 1) * mCloth + (rose[c]! / sky[c]! - 1) * mTrim));
    for (let c = 0; c < 3; c++) {
      expect(out[c], `the shared texel, channel ${c}`).toBe(expected(c, 1, 128 / 255));
      expect(out[3 + c], `the cloth only texel, channel ${c}`).toBe(expected(c, 1, 0));
    }
  });

  it('[formula] ADV-P22 the slot table gives the slots the mask channels in order', async () => {
    // docs/color-variants.md:5: "At most 4 color slots (one channel of the tint mask: R, G, B, A
    // in order)."
    const slots = slotTable({
      cloth: { sky: SKY, moss: MOSS },
      trim: { sky: SKY, rose: ROSE },
    });
    expect(slots.map((s) => s.name)).toEqual(['cloth', 'trim']);
    expect(slots.map((s) => s.channel)).toEqual([0, 1]);
    expect(slots[0]!.default).toBe('sky');
    expect(slots[1]!.default).toBe('sky');
  });
});
