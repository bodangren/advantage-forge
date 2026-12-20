import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import * as THREE from 'three';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { buildAsset, collectBodies } from '../src/asset.js';
import type { AssetDefinition, BuildOptions, BuildResult } from '../src/asset.js';
import * as equipModule from '../src/equip.js';
import { BASE_JOINTS, HAND_FIT, SOCKETS, jointOf, resolveEquip, validateEquip, wearAsset, wornMatrices } from '../src/equip.js';
import type { EquipDeclaration, ResolvedEquip, Socket, WornPiece } from '../src/equip.js';
import { checkEquip } from '../src/equip-check.js';
import type { EquipCheckOptions } from '../src/equip-check.js';
import { resolveSourcePack } from '../src/pack.js';
import type { ResolvedSourcePack } from '../src/pack.js';
import type { Vec3 } from '../src/sdf/core.js';
import fixtureBase from './fixtures/equip-pack/avatar-base.js';
import fixtureHelm from './fixtures/equip-pack/helm.js';
import fixturePlate from './fixtures/equip-pack/plate.js';
import { readFitTable } from './helpers/riven-fit-table.js';
import type { FitTable } from './helpers/riven-fit-table.js';

// Phase 3 Task 1, Red: the per-pack socket table (spec FR-4). The tags of the row titles:
//   [pin]     the chibi pin: it passes at Red and at Green (the unchanged engine gives the pinned text).
//   [guard]   a control that passes at Red and at Green (it proves a fixture or a "never loads" rule).
//   [real]    new behavior: it fails at Red with a labeled message, and passes at Green.
// Each [real] message starts with `missing source: `, `missing export: `, `table not applied: `, or
// `contract: ` (strategy I9), so the Red proof can group the failures. No row reads a missing file in a
// `beforeAll`: each row loads its own sources.

const ROOT = resolve(import.meta.dirname, '..');
const SOCKETS_PATH = 'packs/riven-lands/sockets.ts';
const FIXTURE_DIR = resolve(ROOT, 'tests/fixtures/equip-pack');
const LONG = 300_000;
const CLI = 180_000;

const MISSING_EXPORT = 'missing export: ';
const MISSING_SOURCE = 'missing source: ';
const NOT_APPLIED = 'table not applied: ';
const CONTRACT = 'contract: ';

type Vec = Vec3;

/** The shape of a socket table (spec FR-4: `{ joints, sockets }`, the shapes of BASE_JOINTS and SOCKETS). */
interface Table {
  readonly joints: Readonly<Record<string, Vec>>;
  readonly sockets: Readonly<Record<string, Socket>>;
}
/** A table that a row edits before it hands the table to the loader: any field may be wrong. */
interface Loose {
  joints: Record<string, unknown>;
  sockets: Record<string, Record<string, unknown>>;
}
type Load = (path: string) => Promise<unknown>;

interface NewApi {
  CHIBI_SOCKET_TABLE: Table;
  socketTableOf: (pack: ResolvedSourcePack, load: Load) => Promise<Table>;
}

// The new optional last argument (strategy I2). Each call below passes the table by name.
const validate = validateEquip as (eq: EquipDeclaration, bodies: readonly string[], table?: Table) => void;
const resolveT = resolveEquip as (eq: EquipDeclaration, table?: Table) => ResolvedEquip;
const jointT = jointOf as (bone: string, table?: Table) => Vec;
const wornT = wornMatrices as (eq: EquipDeclaration, table?: Table) => ReturnType<typeof wornMatrices>;
const wearT = wearAsset as (base: AssetDefinition, pieces: readonly WornPiece[], table?: Table) => AssetDefinition;
const buildT = buildAsset as (asset: AssetDefinition, options?: BuildOptions & { sockets?: Table }) => Promise<BuildResult>;
const checkT = checkEquip as (piece: WornPiece, base: AssetDefinition, options?: EquipCheckOptions & { sockets?: Table }) => ReturnType<typeof checkEquip>;

function need<K extends keyof NewApi>(name: K): NewApi[K] {
  const value = (equipModule as unknown as Partial<NewApi>)[name];
  if (value === undefined) throw new Error(`${MISSING_EXPORT}src/equip.ts does not export ${name}`);
  return value as NewApi[K];
}

// ----------------------------------------------------------------------------- the chibi pin

interface Declared {
  readonly declaration: EquipDeclaration;
  readonly text: string;
}
interface Pin {
  readonly counts: { readonly pin_synthetic: number; readonly pin_real: number; readonly pin_validate: number; readonly pin_joints: number };
  readonly constants: { readonly BASE_JOINTS: unknown; readonly SOCKETS: unknown; readonly HAND_FIT: number };
  readonly synthetic: readonly (Declared & { readonly name: string })[];
  readonly real: readonly (Declared & { readonly asset: string })[];
  readonly validate: readonly { readonly socket: string; readonly declaration: EquipDeclaration; readonly fitScale: number; readonly outcome: string }[];
  readonly joints: readonly { readonly bone: string; readonly text: string }[];
}
const pin = JSON.parse(readFileSync(resolve(ROOT, 'tests/fixtures/equip-chibi-pin.json'), 'utf8')) as Pin;

const textOf = (eq: EquipDeclaration, table?: Table): string => JSON.stringify(table ? resolveT(eq, table) : resolveEquip(eq));
const outcomeOf = (eq: EquipDeclaration, table?: Table): string => {
  try {
    validate(eq, ['body'], table);
    return 'ok';
  } catch (error) {
    return (error as Error).message;
  }
};
const jointTextOf = (bone: string, table?: Table): string => {
  try {
    return JSON.stringify(table ? jointT(bone, table) : jointOf(bone));
  } catch (error) {
    return `throws: ${(error as Error).message}`;
  }
};

// ----------------------------------------------------------------------------- helpers

const closeTo = (a: readonly number[], b: readonly number[], tolerance: number): boolean => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]!) <= tolerance);
const sub = (a: readonly number[], b: readonly number[]): number[] => a.map((v, i) => v - b[i]!);

function thrown(fn: () => unknown): string | null {
  try {
    fn();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return null;
}
async function rejected(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return null;
}

const SOCKET_NAMES = Object.keys(SOCKETS) as (keyof typeof SOCKETS)[];
/** One declaration for each socket (default fit scale 1, no origin). */
const DECLARATION: Record<string, EquipDeclaration> = {
  hair: { slot: 'hair' },
  head: { slot: 'head' },
  chest: { slot: 'chest' },
  shoulders: { slot: 'shoulders' },
  back: { slot: 'back' },
  hands: { slot: 'hands' },
  waist: { slot: 'waist' },
  feet: { slot: 'feet' },
  'grip.R': { slot: 'mainhand' },
  'grip.L': { slot: 'offhand' },
  shield: { slot: 'offhand', hold: 'shield' },
};
/** The Riven fit-scale list of spec FR-4, in order. */
const RIVEN_SCALES: Record<string, readonly number[]> = {
  hair: [1],
  head: [1],
  chest: [1.25, 1],
  shoulders: [1.25, 1],
  back: [1.25, 1],
  hands: [1.25, 1],
  waist: [1.25, 1],
  feet: [1.25, 1],
  'grip.R': [1, 1 / 0.72],
  'grip.L': [1, 1 / 0.72],
  shield: [1, 1 / 0.72],
};

const tempRoots: string[] = [];
function makeRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'equip-pack-'));
  tempRoots.push(root);
  return root;
}
function writeText(root: string, path: string, text: string): void {
  mkdirSync(resolve(root, path, '..'), { recursive: true });
  writeFileSync(join(root, path), text);
}
afterAll(() => {
  for (const root of tempRoots) rmSync(root, { recursive: true, force: true });
});

const RIVEN_MANIFEST = {
  id: 'riven-lands',
  audience: 'secondary',
  baseCharacter: 'humanoid-kind',
  fitContractPath: 'packs/riven-lands/fit.md',
  spritePackId: 'secondary-riven-2d',
};

/** A temporary repository root that holds the pack riven-lands (a manifest only), and the pack of it. */
function rivenRoot(): { root: string; pack: ResolvedSourcePack } {
  const root = makeRoot();
  writeText(root, 'packs/riven-lands/pack.json', `${JSON.stringify(RIVEN_MANIFEST, null, 2)}\n`);
  return { root, pack: resolveSourcePack('riven-lands', root, {}) };
}

/** The fixture table: the chibi table, with the head point 2 m up and the chest list 1.25, 1. */
function fixtureTable(): Table {
  const table = structuredClone({ joints: BASE_JOINTS, sockets: SOCKETS }) as unknown as Loose;
  for (const name of ['hair', 'head']) table.sockets[name]!.at = [0, 2.675, 0];
  table.sockets.chest!.scales = [1.25, 1];
  return table as unknown as Table;
}
const looseTable = (): Loose => structuredClone(fixtureTable()) as unknown as Loose;
const helmPiece: WornPiece = { name: 'helm', def: fixtureHelm };
const plateAsset = fixturePlate;

const loaderOf = (result: unknown) => vi.fn<Load>(async () => result);

// ----------------------------------------------------------------------------- Riven sources

let rivenPromise: Promise<Table> | undefined;
async function rivenTable(): Promise<Table> {
  if (!existsSync(resolve(ROOT, SOCKETS_PATH))) throw new Error(`${MISSING_SOURCE}${SOCKETS_PATH}`);
  rivenPromise ??= import(pathToFileURL(resolve(ROOT, SOCKETS_PATH)).href).then((mod: { default: Table }) => mod.default);
  return rivenPromise;
}

let rivenBuilt: Promise<Awaited<ReturnType<typeof collectBodies>>> | undefined;
function rivenCollected(): Promise<Awaited<ReturnType<typeof collectBodies>>> {
  rivenBuilt ??= import(pathToFileURL(resolve(ROOT, 'packs/riven-lands/assets/avatar-base.ts')).href).then((mod: { default: AssetDefinition }) => collectBodies(mod.default));
  return rivenBuilt;
}

const fitRow = (fit: FitTable, name: string): Vec => {
  const row = fit.rows.get(name);
  if (!row) throw new Error(`${CONTRACT}fit.md has no row '${name}'`);
  return [row.x as number, row.y as number, row.z as number];
};

/** Strategy section 6.4: each socket point, computed from the rows of fit.md. */
function expectedAt(fit: FitTable): Record<string, Vec> {
  const head = fitRow(fit, 'head center');
  const hipY = fitRow(fit, 'hip')[1];
  const chestY = fitRow(fit, 'bone chest')[1];
  const torso = fit.torso;
  const inBand = torso.filter((r) => r.y >= hipY && r.y <= chestY);
  const waist = inBand.reduce((best, r) => (r.radius < best.radius ? r : best));
  const grip = fitRow(fit, 'grip');
  const wrist = fitRow(fit, 'wrist');
  const chibiOffset = sub(SOCKETS.shield.at, BASE_JOINTS['hand.L']!);
  return {
    hair: [0, head[1], 0],
    head: [0, head[1], 0],
    chest: [0, torso[torso.length - 1]!.y, 0],
    shoulders: fitRow(fit, 'shoulder'),
    back: [0, torso[0]!.y, 0],
    hands: wrist,
    waist: [0, waist.y, 0],
    feet: fitRow(fit, 'ankle'),
    'grip.L': grip,
    'grip.R': [-grip[0], grip[1], grip[2]],
    shield: [wrist[0] + 1.6 * chibiOffset[0]!, wrist[1] + 1.6 * chibiOffset[1]!, wrist[2] + 1.6 * chibiOffset[2]!],
  };
}
/** The nine joints of BASE_JOINTS and the fit.md row of each (strategy section 6.4). */
const JOINT_ROW: Record<string, string> = {
  hips: 'bone hips',
  chest: 'bone chest',
  head: 'bone head',
  cloak: 'bone cloak',
  'upperarm.L': 'shoulder',
  'forearm.L': 'elbow',
  'hand.L': 'wrist',
  'knife.L': 'grip',
  'shin.L': 'knee',
};

// ----------------------------------------------------------------------------- bounds of a worn piece

function boundsOfMeshes(root: THREE.Object3D, prefix: string): { min: number[]; max: number[] } {
  const box = new THREE.Box3();
  let found = 0;
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.name.startsWith(prefix)) {
      box.union(new THREE.Box3().setFromBufferAttribute(o.geometry.getAttribute('position') as THREE.BufferAttribute));
      found++;
    }
  });
  if (found === 0) throw new Error(`${CONTRACT}no mesh named '${prefix}...' in the build`);
  return { min: box.min.toArray(), max: box.max.toArray() };
}
async function boundsOfGlb(file: string, prefix: string): Promise<{ min: number[]; max: number[] }> {
  const doc = await new NodeIO().readBinary(new Uint8Array(readFileSync(file)));
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let found = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    if (!mesh.getName().startsWith(prefix)) continue;
    for (const prim of mesh.listPrimitives()) {
      const a = prim.getAttribute('POSITION')!;
      found++;
      a.getMin([0, 0, 0]).forEach((v, i) => (min[i] = Math.min(min[i]!, v)));
      a.getMax([0, 0, 0]).forEach((v, i) => (max[i] = Math.max(max[i]!, v)));
    }
  }
  if (found === 0) throw new Error(`${CONTRACT}no mesh named '${prefix}...' in ${file}`);
  return { min, max };
}

async function withWorkers<T>(count: number, run: () => Promise<T>): Promise<T> {
  const old = process.env.FORGE_WORKERS;
  process.env.FORGE_WORKERS = String(count);
  try {
    return await run();
  } finally {
    if (old === undefined) delete process.env.FORGE_WORKERS;
    else process.env.FORGE_WORKERS = old;
  }
}

// ============================================================================= [pin] rows

describe('the chibi pin (EQ-P1 to EQ-P5): the unchanged engine gives the pinned text', () => {
  it.each(pin.synthetic.map((e) => [e.name, e] as const))('[pin] EQ-P1 resolveEquip of the synthetic declaration %s gives the pinned text', (_name, entry) => {
    expect(pin.counts.pin_synthetic, 'pin_synthetic').toBeGreaterThanOrEqual(20);
    expect(textOf(entry.declaration)).toBe(entry.text);
  });

  it('[pin] EQ-P2 resolveEquip of each real declaration gives the pinned text', () => {
    expect(pin.counts.pin_real, 'pin_real').toBeGreaterThanOrEqual(165);
    expect(pin.real.length).toBe(pin.counts.pin_real);
    const changed = pin.real.filter((e) => textOf(e.declaration) !== e.text).map((e) => e.asset);
    expect(changed).toEqual([]);
  });

  it('[pin] EQ-P3 validateEquip gives the pinned outcome for each of the 66 socket and scale pairs', () => {
    expect(pin.counts.pin_validate, 'pin_validate').toBe(66);
    expect(pin.validate.length).toBe(66);
    const changed = pin.validate.filter((e) => outcomeOf({ ...e.declaration, fitScale: e.fitScale }) !== e.outcome).map((e) => `${e.socket} ${e.fitScale}`);
    expect(changed).toEqual([]);
  });

  it('[pin] EQ-P4 jointOf gives the pinned values and the exact unknown-bone text', () => {
    expect(pin.counts.pin_joints, 'pin_joints').toBe(pin.joints.length);
    expect(pin.joints.length).toBeGreaterThanOrEqual(16);
    const changed = pin.joints.filter((e) => jointTextOf(e.bone) !== e.text).map((e) => e.bone);
    expect(changed).toEqual([]);
    expect(jointTextOf('no-such-bone')).toBe("throws: No joint position for bone 'no-such-bone'.");
  });

  it('[pin] EQ-P5 BASE_JOINTS equals the literal copy of the pin', () => {
    expect(JSON.parse(JSON.stringify(BASE_JOINTS))).toEqual(pin.constants.BASE_JOINTS);
  });

  it('[pin] EQ-P5 SOCKETS equals the literal copy of the pin', () => {
    expect(JSON.parse(JSON.stringify(SOCKETS))).toEqual(pin.constants.SOCKETS);
  });

  it('[pin] EQ-P5 HAND_FIT equals the literal copy of the pin', () => {
    expect(HAND_FIT).toBe(pin.constants.HAND_FIT);
    expect(HAND_FIT).toBe(1 / 0.45);
  });
});

// ============================================================================= [guard] rows

describe('the fixtures and the never-load rules hold at Red and at Green', () => {
  it('[guard] EQ-G1 the fixture helm stands at the chibi head point when no table is given', async () => {
    const { pending } = await collectBodies(wearAsset(fixtureBase, [helmPiece]));
    const shell = pending.find((b) => b.name === 'helm:shell')!;
    expect(shell.shape.bounds.min[1]).toBeCloseTo(0.675, 3);
    expect(shell.options.bone).toBe('head');
  }, LONG);

  it('[guard] EQ-G2 the fixture table is a valid table of 11 sockets that moves only the head point and the chest list', () => {
    const table = fixtureTable();
    expect(Object.keys(table.sockets).length).toBe(11);
    expect(Object.keys(table.sockets).sort()).toEqual([...SOCKET_NAMES].sort());
    for (const [name, socket] of Object.entries(table.sockets)) expect(table.joints[socket.bone] ?? table.joints[socket.bone.replace(/\.R$/, '.L')], name).toBeDefined();
    expect(table.sockets.head!.at).toEqual([0, 2.675, 0]);
    expect(table.sockets.chest!.scales).toEqual([1.25, 1]);
    expect(table.sockets.shield).toEqual(SOCKETS.shield);
  });

  it('[guard] EQ-G3 the fixture chest piece is valid for the Riven list and invalid for the chibi list', () => {
    expect(plateAsset.equip?.fitScale).toBe(1.25);
    expect(thrown(() => validateEquip(plateAsset.equip!, ['plate']))).toMatch(/fitScale 1.25 is not in the fit contract/);
  });
});

// ============================================================================= EQ-P6, EQ-P7

describe('the explicit chibi table gives the same output as no table', () => {
  it.each(pin.synthetic.map((e) => [e.name, e] as const))('[real] EQ-P6 resolveEquip of %s with CHIBI_SOCKET_TABLE gives the pinned text', (_name, entry) => {
    const chibi = need('CHIBI_SOCKET_TABLE');
    expect(textOf(entry.declaration, chibi), `${CONTRACT}explicit chibi table differs from the pin`).toBe(entry.text);
  });

  it('[real] EQ-P6 each real declaration with CHIBI_SOCKET_TABLE gives the pinned text', () => {
    const chibi = need('CHIBI_SOCKET_TABLE');
    expect(pin.counts.pin_real, 'pin_real').toBeGreaterThanOrEqual(165);
    const changed = pin.real.filter((e) => textOf(e.declaration, chibi) !== e.text).map((e) => e.asset);
    expect(changed, `${CONTRACT}explicit chibi table changes these assets`).toEqual([]);
  });

  it('[real] EQ-P6 validateEquip with CHIBI_SOCKET_TABLE gives the pinned outcome for the 66 pairs', () => {
    const chibi = need('CHIBI_SOCKET_TABLE');
    expect(pin.validate.length).toBe(66);
    const changed = pin.validate.filter((e) => outcomeOf({ ...e.declaration, fitScale: e.fitScale }, chibi) !== e.outcome).map((e) => `${e.socket} ${e.fitScale}`);
    expect(changed, `${CONTRACT}explicit chibi table changes these pairs`).toEqual([]);
  });

  it('[real] EQ-P6 jointOf with CHIBI_SOCKET_TABLE gives the pinned values and texts', () => {
    const chibi = need('CHIBI_SOCKET_TABLE');
    expect(pin.joints.length).toBeGreaterThanOrEqual(16);
    const changed = pin.joints.filter((e) => jointTextOf(e.bone, chibi) !== e.text).map((e) => e.bone);
    expect(changed, `${CONTRACT}explicit chibi table changes these joints`).toEqual([]);
  });

  it('[real] EQ-P7 CHIBI_SOCKET_TABLE deep-equals { joints: BASE_JOINTS, sockets: SOCKETS }', () => {
    expect(need('CHIBI_SOCKET_TABLE'), `${CONTRACT}the chibi table differs from the chibi constants`).toEqual({ joints: BASE_JOINTS, sockets: SOCKETS });
  });

  it('[real] EQ-P7 socketTableOf returns the chibi table for the default pack with the same identity', async () => {
    const socketTableOf = need('socketTableOf');
    const chibi = need('CHIBI_SOCKET_TABLE');
    const pack = resolveSourcePack(undefined, ROOT, {});
    expect(pack.isDefault).toBe(true);
    const result = await socketTableOf(pack, loaderOf({ default: fixtureTable() }));
    expect(result === chibi, `${CONTRACT}the default pack must return CHIBI_SOCKET_TABLE itself`).toBe(true);
  });
});

// ============================================================================= EQ-L: the loader

describe('socketTableOf: the loader', () => {
  const noFile = (id: string) => `Source pack '${id}' has no sockets.ts at packs/${id}/sockets.ts.`;
  const link = (id: string) => `Source pack '${id}' has a link that leaves its folder: packs/${id}/sockets.ts.`;

  it('[real] EQ-L1 the default pack returns the chibi table and the loader has 0 calls', async () => {
    const socketTableOf = need('socketTableOf');
    const chibi = need('CHIBI_SOCKET_TABLE');
    const load = loaderOf({ default: fixtureTable() });
    const result = await socketTableOf(resolveSourcePack(undefined, ROOT, {}), load);
    expect(load.mock.calls.length, `${CONTRACT}load_calls`).toBe(0);
    expect(result === chibi, `${CONTRACT}the default pack returns the chibi table`).toBe(true);
  });

  it('[real] EQ-L2 a Riven pack with a sockets.ts calls the loader once with the absolute path and returns the table of the module', async () => {
    const socketTableOf = need('socketTableOf');
    const { root, pack } = rivenRoot();
    writeText(root, SOCKETS_PATH, '// placeholder: the loader below does not read it\n');
    const table = fixtureTable();
    const load = loaderOf({ default: table });
    const result = await socketTableOf(pack, load);
    expect(load.mock.calls.length, `${CONTRACT}load_calls`).toBe(1);
    expect(load.mock.calls[0]![0]).toBe(join(root, 'packs', 'riven-lands', 'sockets.ts'));
    expect(result).toEqual(table);
  });

  it('[real] EQ-L3 a Riven pack without a sockets.ts throws the exact text and the loader has 0 calls', async () => {
    const socketTableOf = need('socketTableOf');
    const { pack } = rivenRoot();
    const load = loaderOf({ default: fixtureTable() });
    expect(await rejected(socketTableOf(pack, load)), `${CONTRACT}the no-file text`).toBe(noFile('riven-lands'));
    expect(load.mock.calls.length, `${CONTRACT}load_calls`).toBe(0);
  });

  it('[real] EQ-L4 security: a sockets.ts link to a file outside the pack folder throws the link text and the loader has 0 calls', async () => {
    const socketTableOf = need('socketTableOf');
    const { root, pack } = rivenRoot();
    writeText(root, 'outside.ts', 'export default {};\n');
    symlinkSync(join(root, 'outside.ts'), join(root, SOCKETS_PATH));
    const load = loaderOf({ default: fixtureTable() });
    expect(await rejected(socketTableOf(pack, load)), `${CONTRACT}the link text`).toBe(link('riven-lands'));
    expect(load.mock.calls.length, `${CONTRACT}load_calls`).toBe(0);
  });

  it('[real] EQ-L5 a sockets.ts link to a file inside the pack folder throws the link text', async () => {
    const socketTableOf = need('socketTableOf');
    const { root, pack } = rivenRoot();
    writeText(root, 'packs/riven-lands/inside.ts', 'export default {};\n');
    symlinkSync(join(root, 'packs/riven-lands/inside.ts'), join(root, SOCKETS_PATH));
    const load = loaderOf({ default: fixtureTable() });
    expect(await rejected(socketTableOf(pack, load)), `${CONTRACT}the link text`).toBe(link('riven-lands'));
    expect(load.mock.calls.length, `${CONTRACT}load_calls`).toBe(0);
  });

  it('[real] EQ-L5 a sockets.ts link that points nowhere throws the link text', async () => {
    const socketTableOf = need('socketTableOf');
    const { root, pack } = rivenRoot();
    symlinkSync(join(root, 'packs/riven-lands/nowhere.ts'), join(root, SOCKETS_PATH));
    const load = loaderOf({ default: fixtureTable() });
    expect(await rejected(socketTableOf(pack, load)), `${CONTRACT}the link text`).toBe(link('riven-lands'));
    expect(load.mock.calls.length, `${CONTRACT}load_calls`).toBe(0);
  });

  it('[real] EQ-L6 a sockets.ts folder throws the no-file text and the loader has 0 calls', async () => {
    const socketTableOf = need('socketTableOf');
    const { root, pack } = rivenRoot();
    mkdirSync(join(root, SOCKETS_PATH), { recursive: true });
    const load = loaderOf({ default: fixtureTable() });
    expect(await rejected(socketTableOf(pack, load)), `${CONTRACT}the no-file text`).toBe(noFile('riven-lands'));
    expect(load.mock.calls.length, `${CONTRACT}load_calls`).toBe(0);
  });

  it.each([['../x'], ['a/b'], ['A'], ['']])('[real] EQ-L7 security: the pack id %j throws the bad-id text and the loader has 0 calls', async (id) => {
    const socketTableOf = need('socketTableOf');
    const { pack } = rivenRoot();
    const load = loaderOf({ default: fixtureTable() });
    const bad: ResolvedSourcePack = { ...pack, id };
    expect(await rejected(socketTableOf(bad, load)), `${CONTRACT}the bad-id text`).toBe(`Invalid source pack id '${id}': use lower-case letters, digits, and hyphens only.`);
    expect(load.mock.calls.length, `${CONTRACT}load_calls`).toBe(0);
  });

  it.each([
    ['no default export', {}],
    ['a null default', { default: null }],
    ['a default that is not an object', { default: 5 }],
  ])('[real] EQ-L8 a module with %s throws and names sockets.ts', async (_name, mod) => {
    const socketTableOf = need('socketTableOf');
    const { root, pack } = rivenRoot();
    writeText(root, SOCKETS_PATH, '// placeholder\n');
    const message = await rejected(socketTableOf(pack, loaderOf(mod)));
    expect(message, `${CONTRACT}a bad module must throw`).not.toBeNull();
    expect(message, `${CONTRACT}the text names the pack and the file`).toContain("Source pack 'riven-lands' sockets.ts");
  });

  /** A table that the loader returns for a Riven pack with a sockets.ts file. */
  async function loadTable(table: unknown): Promise<string | null> {
    const socketTableOf = need('socketTableOf');
    const { root, pack } = rivenRoot();
    writeText(root, SOCKETS_PATH, '// placeholder\n');
    return rejected(socketTableOf(pack, loaderOf({ default: table })));
  }

  it('[real] EQ-L9 the valid fixture table loads without an error', async () => {
    expect(await loadTable(fixtureTable()), `${CONTRACT}a valid table must load`).toBeNull();
  });

  it.each(SOCKET_NAMES.map((n) => [n]))('[real] EQ-L9 a table without the socket %s throws and names the socket', async (name) => {
    const table = looseTable();
    delete table.sockets[name];
    expect(await loadTable(table), `${CONTRACT}the missing-socket text`).toBe(`Source pack 'riven-lands' sockets.ts: socket '${name}' is missing.`);
  });

  it('[real] EQ-L9 a table with the extra socket halo throws and names the socket', async () => {
    const table = looseTable();
    table.sockets.halo = structuredClone(table.sockets.head!);
    expect(await loadTable(table), `${CONTRACT}the unknown-socket text`).toBe("Source pack 'riven-lands' sockets.ts: socket 'halo' is not a socket of the fit contract.");
  });

  it('[real] EQ-L9 a table with the own key __proto__ throws and names it', async () => {
    const table = looseTable();
    Object.defineProperty(table.sockets, '__proto__', { value: structuredClone(table.sockets.head!), enumerable: true, configurable: true, writable: true });
    expect(await loadTable(table), `${CONTRACT}the unknown-socket text`).toBe("Source pack 'riven-lands' sockets.ts: socket '__proto__' is not a socket of the fit contract.");
  });

  it('[real] EQ-L9 a socket bone without a joint throws and names the socket and the bone', async () => {
    const table = looseTable();
    table.sockets.chest!.bone = 'torso';
    expect(await loadTable(table), `${CONTRACT}the no-joint text`).toBe("Source pack 'riven-lands' sockets.ts: socket 'chest' bone 'torso' has no joint.");
  });

  it('[real] EQ-L9 the bone knife.R needs the joint knife.L: a table without it throws and names the bone', async () => {
    const table = looseTable();
    delete table.joints['knife.L'];
    table.sockets['grip.L']!.bone = 'hand.L';
    expect(await loadTable(table), `${CONTRACT}the no-joint text`).toBe("Source pack 'riven-lands' sockets.ts: socket 'grip.R' bone 'knife.R' has no joint.");
  });

  it('[real] EQ-L9 the bone knife.R passes with the joint knife.L and no joint knife.R', async () => {
    const table = looseTable();
    expect(table.joints['knife.R']).toBeUndefined();
    expect(table.joints['knife.L']).toBeDefined();
    expect(await loadTable(table), `${CONTRACT}knife.R is the mirror of knife.L`).toBeNull();
  });

  const BAD_FIELDS: readonly [string, string, string, unknown][] = [
    ['at with 2 numbers', 'chest', 'at', [0, 1]],
    ['at with NaN', 'chest', 'at', [0, Number.NaN, 0]],
    ['empty scales', 'chest', 'scales', []],
    ['a scale of 0', 'chest', 'scales', [0]],
    ['a negative scale', 'chest', 'scales', [-1]],
    ['a turn with the axis w', 'chest', 'turns', [['w', 10]]],
    ['a hides value that is not a base layer', 'chest', 'hides', ['boots']],
    ['a mirror value other than pair and copy', 'shoulders', 'mirror', 'both'],
  ];
  it.each(BAD_FIELDS)('[real] EQ-L10 %s throws and names the socket and the field', async (_name, socket, field, value) => {
    const table = looseTable();
    table.sockets[socket]![field] = value;
    const message = await loadTable(table);
    expect(message, `${CONTRACT}a bad field must throw`).not.toBeNull();
    expect(message, `${CONTRACT}the text names the socket and the field`).toContain(`Source pack 'riven-lands' sockets.ts: socket '${socket}' field '${field}'`);
  });
});

// ============================================================================= Riven table rows

describe('the Riven table (packs/riven-lands/sockets.ts)', () => {
  it('[real] EQ-R0 the table has 11 sockets, and the names equal the keys of SOCKETS', async () => {
    const table = await rivenTable();
    expect(Object.keys(table.sockets).length, `${CONTRACT}socket_count`).toBe(11);
    expect(Object.keys(table.sockets).sort()).toEqual([...SOCKET_NAMES].sort());
  });

  it('[real] EQ-L11 socketTableOf of the real riven-lands pack returns the table of sockets.ts', async () => {
    const socketTableOf = need('socketTableOf');
    const direct = await rivenTable();
    const pack = resolveSourcePack('riven-lands', ROOT, {});
    const load = vi.fn<Load>((path) => import(pathToFileURL(path).href));
    const result = await socketTableOf(pack, load);
    expect(load.mock.calls.length, `${CONTRACT}load_calls`).toBe(1);
    expect(load.mock.calls[0]![0]).toBe(join(ROOT, 'packs', 'riven-lands', 'sockets.ts'));
    expect(result).toEqual(direct);
  });

  it.each(SOCKET_NAMES.map((n) => [n]))('[real] EQ-R1 the socket %s keeps the chibi bone, and the bone exists in the Riven skeleton', async (name) => {
    const table = await rivenTable();
    const { skeleton } = await rivenCollected();
    expect(table.sockets[name]?.bone, `${CONTRACT}bone of ${name}`).toBe(SOCKETS[name].bone);
    expect(skeleton![table.sockets[name]!.bone], `bone ${SOCKETS[name].bone} of the Riven skeleton`).toBeDefined();
  }, LONG);

  it('[real] EQ-J1 the joint key set equals the keys of BASE_JOINTS (count 9)', async () => {
    const table = await rivenTable();
    expect(Object.keys(BASE_JOINTS).length).toBe(9);
    expect(Object.keys(table.joints).sort(), `${CONTRACT}joint keys`).toEqual(Object.keys(BASE_JOINTS).sort());
  });

  it.each(Object.entries(JOINT_ROW))('[real] EQ-J1 the joint %s equals the fit.md row %s and the built skeleton within 1e-6 m', async (bone, row) => {
    const table = await rivenTable();
    const fit = readFitTable();
    const { skeleton } = await rivenCollected();
    const joint = table.joints[bone];
    expect(joint, `${CONTRACT}joint ${bone}`).toBeDefined();
    expect(closeTo(joint!, fitRow(fit, row), 1e-6), `${CONTRACT}${bone} ${JSON.stringify(joint)} vs fit.md '${row}' ${JSON.stringify(fitRow(fit, row))}`).toBe(true);
    expect(closeTo(joint!, skeleton![bone]!.at, 1e-6), `${CONTRACT}${bone} vs skeleton ${JSON.stringify(skeleton![bone]!.at)}`).toBe(true);
  }, LONG);

  it.each(SOCKET_NAMES.map((n) => [n]))('[real] EQ-A1 the socket %s point equals the point of the fit.md rows', async (name) => {
    const table = await rivenTable();
    const expected = expectedAt(readFitTable())[name]!;
    const tolerance = name === 'shield' ? 0.005 : 1e-6;
    const at = table.sockets[name]!.at;
    expect(closeTo(at, expected, tolerance), `${CONTRACT}${name} at ${JSON.stringify(at)} vs ${JSON.stringify(expected)} within ${tolerance}`).toBe(true);
  });

  it('[real] EQ-A11 the shield keeps 0.015 m of ground clearance and 0.03 m of chin clearance', async () => {
    const table = await rivenTable();
    const fit = readFitTable();
    const half = (0.47 * 1.6) / 2;
    const chinY = fitRow(fit, 'head center')[1] - fitRow(fit, 'head radii')[1];
    const y = table.sockets.shield!.at[1];
    expect(y - half, `${CONTRACT}ground clearance`).toBeGreaterThanOrEqual(0.015);
    expect(chinY - (y + half), `${CONTRACT}chin clearance`).toBeGreaterThanOrEqual(0.03);
  });

  it.each(SOCKET_NAMES.map((n) => [n]))('[real] EQ-S1 the socket %s keeps the turns, the mirror, and the hides of the chibi socket', async (name) => {
    const table = await rivenTable();
    const riven = table.sockets[name]!;
    const chibi = SOCKETS[name] as Socket;
    expect(riven.turns, `${CONTRACT}turns of ${name}`).toEqual(chibi.turns);
    expect(riven.mirror, `${CONTRACT}mirror of ${name}`).toEqual(chibi.mirror);
    expect(riven.hides, `${CONTRACT}hides of ${name}`).toEqual(chibi.hides);
  });

  it.each(SOCKET_NAMES.map((n) => [n]))('[real] EQ-C1 the scales of the socket %s equal the Riven list of spec FR-4 in order', async (name) => {
    const table = await rivenTable();
    const scales = table.sockets[name]!.scales;
    const expected = RIVEN_SCALES[name]!;
    expect(scales.length, `${CONTRACT}scale count of ${name}`).toBe(expected.length);
    expect(closeTo(scales, expected, 1e-12), `${CONTRACT}${name} scales ${JSON.stringify(scales)} vs ${JSON.stringify(expected)}`).toBe(true);
  });

  it('[real] EQ-N1 the table survives structuredClone and a JSON round trip', async () => {
    const table = await rivenTable();
    let cloned: unknown;
    expect(() => (cloned = structuredClone(table)), `${CONTRACT}the table holds a value that workerData cannot clone`).not.toThrow();
    expect(cloned).toEqual(table);
    expect(JSON.parse(JSON.stringify(table)), `${CONTRACT}a JSON round trip changes the table`).toEqual(table);
  });

  it('[real] EQ-H1 a head piece resolves at the attach position (0, 0.14, 0.01), not at the chibi position', async () => {
    const table = await rivenTable();
    const riven = resolveT({ slot: 'head' }, table).attach[0]!.position;
    const chibi = resolveEquip({ slot: 'head' }).attach[0]!.position;
    expect(closeTo(riven, [0, 0.14, 0.01], 1e-6), `${NOT_APPLIED}head attach ${JSON.stringify(riven)}`).toBe(true);
    expect(Math.abs(riven[1] - chibi[1]), `${NOT_APPLIED}the Riven head position differs from the chibi position`).toBeGreaterThanOrEqual(0.05);
  });

  it.each(SOCKET_NAMES.map((n) => [n]))('[real] EQ-H2 the asset origin of the socket %s lands on its point in the character frame', async (name) => {
    const table = await rivenTable();
    const at = table.sockets[name]!.at;
    const resolved = resolveT(DECLARATION[name]!, table);
    const land = (a: ResolvedEquip['attach'][number]): number[] =>
      new THREE.Vector3(0, 0, 0)
        .applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...a.position), new THREE.Quaternion(...a.quaternion), new THREE.Vector3(...a.scale)))
        .add(new THREE.Vector3(...jointT(a.bone, table)))
        .toArray();
    expect(closeTo(land(resolved.attach[0]!), at, 1e-6), `${NOT_APPLIED}${name} lands on ${JSON.stringify(land(resolved.attach[0]!))}, not ${JSON.stringify(at)}`).toBe(true);
    if (table.sockets[name]!.mirror) {
      expect(resolved.attach.length).toBe(2);
      expect(resolved.attach[1]!.bone, `${CONTRACT}the mirrored bone of ${name}`).toBe(table.sockets[name]!.bone.replace(/\.L$/, '.R'));
      expect(closeTo(land(resolved.attach[1]!), [-at[0], at[1], at[2]], 1e-6), `${NOT_APPLIED}the mirror of ${name}`).toBe(true);
    }
  });

  it('[real] EQ-J2 jointOf mirrors hand.L for hand.R with the Riven table, and an unknown bone throws the exact text', async () => {
    const table = await rivenTable();
    expect(jointT('hand.R', table), `${NOT_APPLIED}hand.R of the Riven table`).toEqual([-0.2, 0.76, 0.03]);
    expect(jointT('hips', table)).toEqual([0, 0.8, 0]);
    expect(thrown(() => jointT('torso', table)), `${NOT_APPLIED}an unknown bone`).toBe("No joint position for bone 'torso'.");
  });

  it('[real] EQ-J2 jointOf mirrors hand.L for hand.R with the explicit chibi table', () => {
    const chibi = need('CHIBI_SOCKET_TABLE');
    expect(jointT('hand.R', chibi)).toEqual([-0.205, 0.238, 0.03]);
    expect(thrown(() => jointT('torso', chibi))).toBe("No joint position for bone 'torso'.");
  });

  it('[real] EQ-D1 the table derives from RIVEN: a moved shoulder and head move upperarm.L, shoulders, and head by the same amount', async () => {
    const kindPath = resolve(ROOT, 'packs/riven-lands/assets/parts/humanoid-kind.ts');
    if (!existsSync(resolve(ROOT, SOCKETS_PATH))) throw new Error(`${MISSING_SOURCE}${SOCKETS_PATH}`);
    const socketsUrl = pathToFileURL(resolve(ROOT, SOCKETS_PATH)).href;
    const load = async (tag: string): Promise<Table> => ((await import(/* @vite-ignore */ `${socketsUrl}?d1=${tag}`)) as { default: Table }).default;
    try {
      vi.resetModules();
      const before = await load('before');
      vi.doMock(kindPath, async () => {
        const actual = (await vi.importActual(kindPath)) as { RIVEN: { headY: number; shoulder: readonly [number, number, number] } };
        const [sx, sy, sz] = actual.RIVEN.shoulder;
        return { ...actual, RIVEN: { ...actual.RIVEN, headY: actual.RIVEN.headY + 0.05, shoulder: [sx, sy + 0.05, sz] } };
      });
      vi.resetModules();
      const after = await load('after');
      expect(after.joints['upperarm.L']![1] - before.joints['upperarm.L']![1], `${CONTRACT}upperarm.L moves with RIVEN.shoulder`).toBeCloseTo(0.05, 9);
      expect(after.sockets.shoulders!.at[1] - before.sockets.shoulders!.at[1], `${CONTRACT}shoulders.at moves with RIVEN.shoulder`).toBeCloseTo(0.05, 9);
      expect(after.sockets.head!.at[1] - before.sockets.head!.at[1], `${CONTRACT}head.at moves with RIVEN.headY`).toBeCloseTo(0.05, 9);
    } finally {
      vi.doUnmock(kindPath);
      vi.resetModules();
    }
  }, LONG);
});

// ============================================================================= EQ-V: the scale rows

describe('validateEquip with a table', () => {
  it('[real] EQ-V1 a chest piece passes 1.25 and throws 2 with the Riven table, and the chibi table does the reverse', async () => {
    const table = await rivenTable();
    const chibi = need('CHIBI_SOCKET_TABLE');
    expect(thrown(() => validate({ slot: 'chest', fitScale: 1.25 }, ['b'], table)), `${NOT_APPLIED}1.25 on the Riven chest`).toBeNull();
    expect(thrown(() => validate({ slot: 'chest', fitScale: 2 }, ['b'], table)), `${NOT_APPLIED}2 on the Riven chest`).toBe("equip (slot 'chest'): fitScale 2 is not in the fit contract. Allowed: 1.25, 1.");
    expect(thrown(() => validate({ slot: 'chest', fitScale: 2 }, ['b'], chibi))).toBeNull();
    expect(thrown(() => validate({ slot: 'chest', fitScale: 1.25 }, ['b'], chibi))).toBe("equip (slot 'chest'): fitScale 1.25 is not in the fit contract. Allowed: 2, 1.");
  });

  it.each([['hair'], ['head']])('[real] EQ-V2 the slot %s passes 1 and throws 1.25 with Allowed: 1.', async (slot) => {
    const table = await rivenTable();
    const eq = DECLARATION[slot]!;
    expect(thrown(() => validate({ ...eq, fitScale: 1 }, ['b'], table))).toBeNull();
    expect(thrown(() => validate({ ...eq, fitScale: 1.25 }, ['b'], table)), `${NOT_APPLIED}1.25 on ${slot}`).toBe(`equip (slot '${slot}'): fitScale 1.25 is not in the fit contract. Allowed: 1.`);
  });

  it.each([['grip.R'], ['grip.L'], ['shield']])('[real] EQ-V3 the socket %s passes 1/0.72, throws 1.40 with the Allowed list, and refuses the chibi hand fit', async (name) => {
    const table = await rivenTable();
    const chibi = need('CHIBI_SOCKET_TABLE');
    const eq = DECLARATION[name]!;
    expect(thrown(() => validate({ ...eq, fitScale: 1 / 0.72 }, ['b'], table)), `${NOT_APPLIED}1/0.72 on ${name}`).toBeNull();
    expect(thrown(() => validate({ ...eq, fitScale: 1.4 }, ['b'], table)), `${NOT_APPLIED}1.40 on ${name}`).toBe(`equip (slot '${eq.slot}'): fitScale 1.4 is not in the fit contract. Allowed: 1, 1.3889.`);
    expect(thrown(() => validate({ ...eq, fitScale: 1 / 0.45 }, ['b'], table)), `${NOT_APPLIED}1/0.45 on ${name}`).toMatch(/^equip \(slot '\w+'\): fitScale 2\.2222222222\d* is not in the fit contract\. Allowed: 1, 1\.3889\.$/);
    expect(thrown(() => validate({ ...eq, fitScale: 1 / 0.45 }, ['b'], chibi))).toBeNull();
  });

  it.each([
    ['grip.R', 1 / 0.72],
    ['chest', 1.25],
  ] as const)('[real] EQ-V4 the 0.5 percent edge of the socket %s: 1.004 times %s passes and 1.006 times it throws', async (name, scale) => {
    const table = await rivenTable();
    const eq = DECLARATION[name]!;
    expect(thrown(() => validate({ ...eq, fitScale: scale * 1.004 }, ['b'], table)), `${NOT_APPLIED}1.004 times ${scale}`).toBeNull();
    expect(thrown(() => validate({ ...eq, fitScale: scale * 1.006 }, ['b'], table)), `${NOT_APPLIED}1.006 times ${scale}`).toMatch(/is not in the fit contract/);
  });

  it('[real] EQ-V5 the hides rule comes from the table: a fixture table with chest.hides empty rejects undershirt', () => {
    const table = looseTable();
    table.sockets.chest!.hides = [];
    expect(thrown(() => validate({ slot: 'chest', fitScale: 1.25, hides: ['undershirt'] }, ['b'], table as unknown as Table)), `${NOT_APPLIED}the hides rule reads the chibi table`).toBe(
      "equip (slot 'chest'): cannot hide 'undershirt'. This slot hides: nothing.",
    );
  });

  it('[guard] EQ-V6 the Riven list holds 20 socket and scale pairs', () => {
    expect(Object.values(RIVEN_SCALES).reduce((n, list) => n + list.length, 0)).toBe(20);
  });

  const PAIRS = Object.entries(RIVEN_SCALES).flatMap(([name, list]) => list.map((scale) => [name, scale] as const));
  it.each(PAIRS)('[real] EQ-V6 the socket %s passes validateEquip with the Riven scale %s', async (name, scale) => {
    const table = await rivenTable();
    expect(thrown(() => validate({ ...DECLARATION[name]!, fitScale: scale }, ['b'], table)), `${NOT_APPLIED}${name} ${scale}`).toBeNull();
  });
});

// ============================================================================= EQ-W: the build paths in process

describe('the table reaches every build path in process', () => {
  const lowest = (b: { bounds: { min: readonly number[] } }) => b.bounds.min[1]!;

  it('[real] EQ-W1 wearAsset with a table places the worn helm at the fixture head point', async () => {
    const table = fixtureTable();
    const withTable = (await collectBodies(wearT(fixtureBase, [helmPiece], table))).pending.find((b) => b.name === 'helm:shell')!;
    const without = (await collectBodies(wearT(fixtureBase, [helmPiece]))).pending.find((b) => b.name === 'helm:shell')!;
    expect(lowest(withTable.shape) - lowest(without.shape), `${NOT_APPLIED}the worn helm differs by 2 m`).toBeGreaterThanOrEqual(1.5);
    expect(wornT(fixtureHelm.equip!, table)[0]!.matrix.elements[13], `${NOT_APPLIED}wornMatrices reads the chibi sockets`).toBeGreaterThan(2);
  }, LONG);

  it('[real] EQ-W2 checkEquip with the sockets option reports the bounds at the fixture head point', async () => {
    const table = fixtureTable();
    const withTable = await checkT(helmPiece, fixtureBase, { sockets: table });
    const without = await checkT(helmPiece, fixtureBase);
    expect(withTable.bounds.min[1] - without.bounds.min[1], `${NOT_APPLIED}checkEquip ignores the sockets option`).toBeGreaterThanOrEqual(1.5);
  }, LONG);

  it('[real] EQ-W3 buildAsset with the sockets option writes the attach at the fixture point, and validates a 1.25 chest piece with the table', async () => {
    const table = fixtureTable();
    const { stats } = await buildT(fixtureHelm, { textureSize: 0, sockets: table });
    const position = stats.equip!.attach[0]!.position;
    expect(closeTo(position, [0, 1.995, 0.01], 1e-6), `${NOT_APPLIED}attach ${JSON.stringify(position)}`).toBe(true);
    expect(Math.abs(position[1] - resolveEquip(fixtureHelm.equip!).attach[0]!.position[1]), `${NOT_APPLIED}the chibi position is used`).toBeGreaterThanOrEqual(1.5);
    expect(await rejected(buildT(plateAsset, { textureSize: 0, sockets: table })), `${NOT_APPLIED}the build validates with the chibi table`).toBeNull();
    expect(await rejected(buildAsset(plateAsset, { textureSize: 0 })), `${CONTRACT}the chibi table refuses 1.25`).toMatch(/fit contract/);
  }, LONG);

  it('[real] EQ-W4 the worker pool places the worn helm at the fixture point with FORGE_WORKERS=1 and with FORGE_WORKERS=2', async () => {
    const table = fixtureTable();
    const baseSource = join(FIXTURE_DIR, 'avatar-base.ts');
    const wear = [{ name: 'helm', source: join(FIXTURE_DIR, 'helm.ts') }];
    const run = (workers: number) => withWorkers(workers, async () => boundsOfMeshes((await buildT(wearT(fixtureBase, [helmPiece], table), { textureSize: 0, source: baseSource, wear, sockets: table })).root, 'helm:'));
    const one = await run(1);
    const two = await run(2);
    expect(one.min[1], `${NOT_APPLIED}the local pool places the helm at the chibi height`).toBeGreaterThan(2);
    expect(two.min[1], `${NOT_APPLIED}a worker without the table places the helm at the chibi height`).toBeGreaterThan(2);
    expect(closeTo(two.min, one.min, 1e-6) && closeTo(two.max, one.max, 1e-6), `${NOT_APPLIED}the two runs differ: ${JSON.stringify(one)} vs ${JSON.stringify(two)}`).toBe(true);
  }, LONG);
});

// ============================================================================= EQ-X: the CLI in a temporary tree

describe('the CLI loads the table once per run', () => {
  const PACK = 'riven-lands';
  let tree: string | undefined;

  function getTree(): string {
    if (tree) return tree;
    const root = makeRoot();
    for (const dir of ['assets', `packs/${PACK}/assets`]) mkdirSync(join(root, dir), { recursive: true });
    cpSync(join(ROOT, 'src'), join(root, 'src'), { recursive: true });
    for (const file of ['forge', 'package.json', 'tsconfig.json']) copyFileSync(join(ROOT, file), join(root, file));
    copyFileSync(join(ROOT, 'packs', PACK, 'pack.json'), join(root, 'packs', PACK, 'pack.json'));
    for (const name of ['avatar-base', 'helm', 'plate', 'crate']) copyFileSync(join(FIXTURE_DIR, `${name}.ts`), join(root, 'packs', PACK, 'assets', `${name}.ts`));
    // The default pack sits one folder level higher than a pack folder: the import path of src/ is shorter.
    for (const name of ['crate', 'helm'])
      writeFileSync(join(root, 'assets', `${name}.ts`), readFileSync(join(FIXTURE_DIR, `${name}.ts`), 'utf8').replace("'../../../src/index.js'", "'../src/index.js'"));
    symlinkSync(join(ROOT, 'node_modules'), join(root, 'node_modules'), 'dir');
    tree = root;
    return root;
  }

  /** The text of a fixture sockets.ts: the chibi table with the head 2 m up; it appends one line to the marker when it loads. */
  function socketsText(at: string, marker: string, throwsOnLoad: boolean): string {
    const rel = relative(join(getTree(), at, '..'), join(getTree(), 'src/equip.js')).split('\\').join('/');
    return [
      "import { appendFileSync } from 'node:fs';",
      `import { BASE_JOINTS, SOCKETS } from '${rel.startsWith('.') ? rel : `./${rel}`}';`,
      `appendFileSync(${JSON.stringify(marker)}, 'load\\n');`,
      throwsOnLoad ? "throw new Error('sockets.ts must not load');" : '',
      'const sockets = structuredClone(SOCKETS) as Record<string, any>;',
      'sockets.hair.at = [0, 2.675, 0];',
      'sockets.head.at = [0, 2.675, 0];',
      'sockets.chest.scales = [1.25, 1];',
      'export default { joints: structuredClone(BASE_JOINTS), sockets };',
      '',
    ].join('\n');
  }

  function run(args: string[], workers = 1): { status: number | null; output: string } {
    const root = getTree();
    const env: Record<string, string | undefined> = { ...process.env, FORGE_SLOTS: '0', FORGE_WORKERS: String(workers) };
    delete env.FORGE_PACK;
    delete env.FORGE_DEBUG;
    const result = spawnSync('sh', [join(root, 'forge'), ...args], { cwd: root, env, encoding: 'utf8', timeout: CLI - 10_000 });
    return { status: result.status, output: `${result.stdout ?? ''}${result.stderr ?? ''}${result.error ? String(result.error) : ''}` };
  }

  /** A clean tree state: no output, no sockets.ts, no marker. Returns the marker path. */
  function reset(): string {
    const root = getTree();
    rmSync(join(root, 'out'), { recursive: true, force: true });
    rmSync(join(root, 'packs', PACK, 'sockets.ts'), { force: true });
    rmSync(join(root, 'packs', 'chibi-quest'), { recursive: true, force: true });
    rmSync(join(root, 'outside.ts'), { force: true });
    const marker = join(root, 'marker.txt');
    rmSync(marker, { force: true });
    return marker;
  }
  const markerLines = (marker: string): number => (existsSync(marker) ? readFileSync(marker, 'utf8').split('\n').filter(Boolean).length : 0);
  const statsOf = (name: string): { equip: { attach: { position: number[] }[] } } => JSON.parse(readFileSync(join(getTree(), 'out', PACK, name, 'stats.json'), 'utf8'));
  const report = (r: { status: number | null; output: string }): string => `status ${r.status}\n${r.output.slice(-1500)}`;

  it('[real] EQ-X1 check of a piece with --pack riven-lands and no sockets.ts exits 1 and prints the no-file text', () => {
    const marker = reset();
    const result = run(['check', 'helm', '--pack', PACK]);
    expect(result.status, `${CONTRACT}exit code\n${report(result)}`).toBe(1);
    expect(result.output, `${CONTRACT}the no-file text\n${report(result)}`).toContain("Source pack 'riven-lands' has no sockets.ts at packs/riven-lands/sockets.ts.");
    expect(markerLines(marker)).toBe(0);
  }, CLI);

  it('[real] EQ-X2 security: a sockets.ts link to a file outside the pack folder exits 1, prints the link text, and loads nothing', () => {
    const marker = reset();
    const root = getTree();
    writeFileSync(join(root, 'outside.ts'), `import { appendFileSync } from 'node:fs';\nappendFileSync(${JSON.stringify(marker)}, 'load\\n');\nexport default {};\n`);
    symlinkSync(join(root, 'outside.ts'), join(root, 'packs', PACK, 'sockets.ts'));
    const result = run(['check', 'helm', '--pack', PACK]);
    expect(result.status, `${CONTRACT}exit code\n${report(result)}`).toBe(1);
    expect(result.output, `${CONTRACT}the link text\n${report(result)}`).toContain("Source pack 'riven-lands' has a link that leaves its folder: packs/riven-lands/sockets.ts.");
    expect(markerLines(marker), `${CONTRACT}marker_lines: the CLI imported the link target`).toBe(0);
  }, CLI);

  it('[guard] EQ-X3 a build of a non-equip asset of the pack exits 0 with a sockets.ts that throws at import, and loads nothing', () => {
    const marker = reset();
    writeFileSync(join(getTree(), 'packs', PACK, 'sockets.ts'), socketsText(`packs/${PACK}/sockets.ts`, marker, true));
    const result = run(['build', 'crate', '--pack', PACK, '--fast']);
    expect(result.status, report(result)).toBe(0);
    expect(markerLines(marker), 'marker_lines').toBe(0);
    expect(existsSync(join(getTree(), 'out', PACK, 'crate', 'crate.glb'))).toBe(true);
  }, CLI);

  it('[guard] EQ-X4 the default pack never loads a sockets.ts: the build is the same with a throwing packs/chibi-quest/sockets.ts', () => {
    const marker = reset();
    const root = getTree();
    const first = run(['build', 'helm', '--fast']);
    expect(first.status, report(first)).toBe(0);
    const before = readFileSync(join(root, 'out', 'helm', 'helm.glb'));
    rmSync(join(root, 'out'), { recursive: true, force: true });
    writeText(root, 'packs/chibi-quest/sockets.ts', socketsText('packs/chibi-quest/sockets.ts', marker, true));
    const second = run(['build', 'helm', '--fast']);
    expect(second.status, report(second)).toBe(0);
    expect(Buffer.compare(readFileSync(join(root, 'out', 'helm', 'helm.glb')), before), 'glb_cmp').toBe(0);
    expect(markerLines(marker), 'marker_lines').toBe(0);
  }, CLI * 2);

  it('[real] EQ-X5 build of a piece with --pack riven-lands writes the fixture attach position and loads the table once', () => {
    const marker = reset();
    writeFileSync(join(getTree(), 'packs', PACK, 'sockets.ts'), socketsText(`packs/${PACK}/sockets.ts`, marker, false));
    const result = run(['build', 'helm', '--pack', PACK, '--fast']);
    expect(result.status, `${CONTRACT}exit code\n${report(result)}`).toBe(0);
    const position = statsOf('helm').equip.attach[0]!.position;
    expect(closeTo(position, [0, 1.995, 0.01], 1e-6), `${NOT_APPLIED}attach ${JSON.stringify(position)}`).toBe(true);
    expect(markerLines(marker), `${NOT_APPLIED}marker_lines`).toBe(1);
  }, CLI);

  /** The worn helm bounds of `build avatar-base --wear helm --pack riven-lands --fast`, one result for each worker count. */
  type Worn = { bounds: { min: number[]; max: number[] }; lines: number };
  const wornRuns = new Map<number, Promise<Worn>>();
  function wornRun(workers: number): Promise<Worn> {
    let result = wornRuns.get(workers);
    if (!result) {
      const marker = reset();
      writeFileSync(join(getTree(), 'packs', PACK, 'sockets.ts'), socketsText(`packs/${PACK}/sockets.ts`, marker, false));
      const ran = run(['build', 'avatar-base', '--wear', 'helm', '--pack', PACK, '--fast'], workers);
      // Everything that a later run removes is read now: the marker and the GLB.
      const lines = markerLines(marker);
      const file = join(getTree(), 'out', PACK, 'avatar-base+helm', 'avatar-base.glb');
      result = (ran.status === 0 ? boundsOfGlb(file, 'helm:') : Promise.reject(new Error(`${CONTRACT}the build exits ${ran.status}\n${report(ran)}`))).then((bounds) => ({ bounds, lines }));
      wornRuns.set(workers, result);
    }
    return result;
  }
  const oracle = async () => {
    const table = fixtureTable();
    return boundsOfMeshes((await buildT(wearT(fixtureBase, [helmPiece], table), { textureSize: 0, sockets: table })).root, 'helm:');
  };

  it.each([
    ['X6', 1],
    ['X7', 2],
  ] as const)('[real] EQ-%s build --wear places the helm at the fixture point and loads the table once with FORGE_WORKERS=%i', async (_id, workers) => {
    const worn = await wornRun(workers);
    const expected = await oracle();
    expect(worn.bounds.min[1], `${NOT_APPLIED}the worn helm stands at the chibi height with FORGE_WORKERS=${workers}`).toBeGreaterThan(2);
    expect(closeTo(worn.bounds.min, expected.min, 0.005) && closeTo(worn.bounds.max, expected.max, 0.005), `${NOT_APPLIED}bounds ${JSON.stringify(worn.bounds)} vs oracle ${JSON.stringify(expected)}`).toBe(true);
    expect(worn.lines, `${NOT_APPLIED}marker_lines with FORGE_WORKERS=${workers}`).toBe(1);
  }, CLI * 2);

  it('[real] EQ-X8 the worn helm bounds of the local pool and of two workers agree within 1e-6 m', async () => {
    const one = await wornRun(1);
    const two = await wornRun(2);
    expect(one.bounds.min[1], `${NOT_APPLIED}the local pool places the helm at the chibi height`).toBeGreaterThan(2);
    expect(closeTo(one.bounds.min, two.bounds.min, 1e-6) && closeTo(one.bounds.max, two.bounds.max, 1e-6), `${NOT_APPLIED}${JSON.stringify(one.bounds)} vs ${JSON.stringify(two.bounds)}`).toBe(true);
  }, CLI * 3);
});
