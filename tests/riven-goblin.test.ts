import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, it } from 'vitest';
import chibi from '../assets/goblin-warrior.js';
import { buildAsset, collectBodies } from '../src/asset.js';
import type { AssetDefinition } from '../src/asset.js';
import { THREE } from '../src/index.js';
import { portParity } from './helpers/port-parity.js';
import { GOBLIN_EXCEPTIONS } from "./helpers/riven-port-allowances.js";
const ROOT = resolve(import.meta.dirname, '..');
const PACK = 'riven-lands';
const REAL = { timeout: 600_000 };
const CHECK_KILL_MS = 540_000;
function once<T>(work: () => Promise<T>): () => Promise<T> {
  let kept: Promise<T> | undefined;
  return () => (kept ??= work());
}

// ----------------------------------------------------------------------------- the sources

function requireSource(path: string): void {
  if (!existsSync(resolve(ROOT, path))) throw new Error(`missing source: ${path}`);
}

async function loadDefinition(path: string): Promise<AssetDefinition> {
  requireSource(path);
  const mod = (await import(pathToFileURL(resolve(ROOT, path)).href)) as { default?: AssetDefinition };
  if (!mod.default) throw new Error(`missing export: default of ${path}`);
  return mod.default;
}


const KIND = `packs/${PACK}/assets/parts/goblin-kind.ts`;
const WARRIOR = `packs/${PACK}/assets/goblin-warrior.ts`;
const REF = 'reference-designs/riven-goblin-warrior-20260925/riven-goblin-warrior-turnaround.png';
const extra = ['ear.L', 'ear.R', 'knot', 'dagger'];
const bones = ['hips', 'spine', 'chest', 'neck', 'head', ...extra,
  ...['upperarm', 'forearm', 'hand', 'leg', 'shin', 'foot'].flatMap(name => [`${name}.L`, `${name}.R`])].sort();
const clips = ['idle', 'walk', 'run', 'attack', 'hit', 'death', 'taunt'].sort();
const slots = ['clothing', 'eyes', 'scarf', 'skin'];
const presets = ['bog', 'cave', 'raider'];
const keys = (value: object | undefined) => Object.keys(value ?? {}).sort();
const kind = once(async () => {
  requireSource(KIND);
  const mod = await import(pathToFileURL(resolve(ROOT, KIND)).href);
  if (typeof mod.goblinAsset !== 'function') throw new Error('missing export: goblinAsset');
  if (!mod.RIVEN_GOBLIN?.joints) throw new Error('missing export: RIVEN_GOBLIN.joints');
  return mod.RIVEN_GOBLIN.joints as Record<string, number[]>;
});
const warrior = once(async () => {
  requireSource(WARRIOR);
  requireSource(KIND);
  return loadDefinition(WARRIOR);
});
const collect = async (def: AssetDefinition) => {
  const data = await collectBodies(def);
  if (!data.skeleton) throw new Error('contract: missing skeleton');
  return { ...data, skeleton: data.skeleton };
};
const port = once(async () => collect(await warrior()));
const original = once(() => collect(chibi));

type Bounds = { top: number; bottom: number; bone: string | undefined };
function figure(bounds: Bounds[]) {
  const bodies = bounds.filter(body => body.bone !== 'dagger');
  return { top: Math.max(...bodies.map(body => body.top)), bottom: Math.min(...bodies.map(body => body.bottom)) };
}
const measured = once(async () => {
  const { pending } = await port();
  const rigid = new Map(pending.map(body => [body.name, body.options.bone]));
  const { root } = await buildAsset(await warrior(), { textureSize: 0 });
  const bounds: Bounds[] = [];
  root.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const geometry = mesh.geometry as THREE.BufferGeometry;
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    bounds.push({ top: box.max.y, bottom: box.min.y, bone: rigid.get(mesh.name) });
  });
  return figure(bounds);
});
interface CheckRun {
  readonly status: number | null;
  readonly text: string;
}

/** `./forge check goblin-warrior --pack riven-lands`, once. The check never waits for a build slot. */
const forgeCheck = once(
  async (): Promise<CheckRun> =>
    new Promise<CheckRun>((done) => {
      requireSource(WARRIOR); requireSource(KIND);
      const env: NodeJS.ProcessEnv = { ...process.env, FORGE_SLOTS: '0' };
      delete env.FORGE_PACK;
      delete env.FORGE_DEBUG;
      const child = spawn('sh', [join(ROOT, 'forge'), 'check', 'goblin-warrior', '--pack', PACK], { cwd: ROOT, env });
      let text = '';
      child.stdout.on('data', (chunk: Buffer) => (text += chunk.toString('utf8')));
      child.stderr.on('data', (chunk: Buffer) => (text += chunk.toString('utf8')));
      const timer = setTimeout(() => child.kill('SIGKILL'), CHECK_KILL_MS);
      child.on('error', (error) => {
        clearTimeout(timer);
        done({ status: null, text: `${text}${String(error)}` });
      });
      child.on('close', (status) => {
        clearTimeout(timer);
        done({ status, text });
      });
    }),
);

const tail = (run: CheckRun): string => run.text.split('\n').slice(-25).join('\n');
const linesOf = (run: CheckRun): string[] => run.text.split('\n');

it('[guard] GB-G1 chibi contract', async () => {
  const data = await original();
  expect(keys(data.skeleton)).toEqual(bones);
  expect([...data.animations.keys()].sort()).toEqual(clips);
  expect(keys(chibi.variants)).toEqual(slots);
  expect(keys(chibi.presets)).toEqual(presets);
});
it('[fixture] GB-F1 count head bodies but not the dagger', () => {
  const tuft = { top: 1.4, bottom: 0, bone: undefined };
  const high = { top: 1.8, bottom: 1, bone: 'dagger' };
  expect(figure([tuft, high]).top).toBe(1.4);
  expect(figure([tuft, { ...high, bone: 'head' }]).top).toBe(1.8);
});
it('[real] GB-1a kind source', () => requireSource(KIND));
it('[real] GB-1b warrior name', async () => expect((await warrior()).name, 'contract: name').toBe('goblin-warrior'));
it('[real] GB-2 kind exports', async () => expect(await kind(), 'contract: joints').toBeTypeOf('object'));
it('[real] GB-3 full parity without exceptions', async () => {
  const result = await portParity(chibi, await warrior(), GOBLIN_EXCEPTIONS);
  expect(GOBLIN_EXCEPTIONS, 'contract: allowances').toEqual({});
  expect(result.compared, 'contract: compared').toMatchObject({ bones: 21, clips: 7, slots: 4, options: 12, presets: 3 });
  expect(result.differences, 'contract: parity').toEqual([]);
});
it('[real] GB-4a exact rig', async () => expect(keys((await port()).skeleton), 'contract: bones').toEqual(bones));
it.each(extra)('[real] GB-4b bone %s', async name => {
  expect(keys((await port()).skeleton), 'contract: bone').toContain(name);
});
it.each(clips)('[real] GB-5 clip %s', async name => {
  const { animations } = await port();
  expect(animations.size, 'contract: clips').toBe(7);
  expect(animations.has(name), `contract: ${name}`).toBe(true);
});
it('[real] GB-6a slots', async () => expect(keys((await warrior()).variants), 'contract: slots').toEqual(slots));
it('[real] GB-6b presets', async () => expect(keys((await warrior()).presets), 'contract: presets').toEqual(presets));
it('[real] GB-7a height', REAL, async () => {
  const { top } = await measured();
  expect(top, 'contract: height').toBeGreaterThanOrEqual(1.3);
  expect(top, 'contract: height').toBeLessThanOrEqual(1.65);
});
it('[real] GB-7b ground', REAL, async () => {
  const { bottom } = await measured();
  expect(bottom, 'contract: ground').toBeGreaterThanOrEqual(-0.01);
  expect(bottom, 'contract: ground').toBeLessThanOrEqual(0.005);
});
it.each(['shin.L', 'shin.R'])('[real] GB-8 split %s', async name => {
  expect((await port()).skeleton[name]?.split, 'contract: split').toBeGreaterThan(0);
});
it('[real] GB-9 rest joints match the table', async () => {
  const joints = await kind();
  const { skeleton } = await port();
  expect(keys(joints), 'contract: table keys').toEqual(bones);
  for (const name of bones) {
    const at = skeleton[name]?.at;
    expect(at, `contract: ${name}`).toHaveLength(3);
    expect(joints[name], `contract: table ${name}`).toHaveLength(3);
    at!.forEach((v, i) => expect(Math.abs(v - joints[name]![i]!), `contract: ${name}.${i}`).toBeLessThanOrEqual(1e-6));
  }
});
it('[real] GB-10 adult head joint', async () => {
  expect((await port()).skeleton.head?.at[1], 'contract: head').toBeGreaterThanOrEqual(1.5 * (await original()).skeleton.head!.at[1]);
});
it('[real] GB-11 turnaround', async () => {
  expect((await warrior()).reference, 'contract: reference').toBe(REF);
  expect(existsSync(resolve(ROOT, REF)), 'contract: reference file').toBe(true);
});
it('[real] GB-12a check exit', REAL, async () => {
  const run = await forgeCheck();
  expect(run.status, `check failed: ${tail(run)}`).toBe(0);
});
it('[real] GB-12b ground and clip result', REAL, async () => {
  const run = await forgeCheck();
  for (const re of [/^ground  ok: /, /^result  ok: /]) {
    expect(linesOf(run).filter(line => re.test(line)), `check failed: ${tail(run)}`).toHaveLength(1);
  }
});
it('[real] GB-12c no warnings', REAL, async () => expect((await forgeCheck()).text, 'check failed: warning').not.toContain('warning:'));

for (const [id, type, name] of [['N1', 'bone', 'knot'], ['N2', 'clip', 'taunt']] as const) {
  it(`[real] GB-${id} missing ${name}`, async () => {
    const def = await warrior();
    const changed: AssetDefinition = { ...def, build(k) {
      return def.build({ ...k,
        skeleton(rig) {
          const copy = { ...rig };
          if (type === 'bone') delete copy.knot;
          k.skeleton(copy);
        },
        animation(clip, value) {
          if (type !== 'clip' || clip !== name) k.animation(clip, value);
        },
      });
    } };
    const result = await portParity(chibi, changed, GOBLIN_EXCEPTIONS);
    expect(result.differences, 'contract: diagnostic').toEqual([`${type} '${name}' is missing in the port`]);
  });
}
