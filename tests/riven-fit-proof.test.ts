import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildAsset, collectBodies } from '../src/asset.js';
import type { AssetDefinition, BuildOptions, BuildResult } from '../src/asset.js';
import { SOCKETS, jointOf, resolveEquip, validateEquip, wearAsset } from '../src/equip.js';
import type { EquipDeclaration, SocketTable, WornPiece } from '../src/equip.js';
import { checkEquip } from '../src/equip-check.js';
import type { EquipCheckOptions, EquipCheckResult } from '../src/equip-check.js';
import { defineAsset, sdf } from '../src/index.js';
import { readAnchorTable } from './helpers/riven-fit-anchors.js';
import { readFitTable } from './helpers/riven-fit-table.js';
import type { FitTable } from './helpers/riven-fit-table.js';

// Phase 3 Task 3, Red: the fit proof of the Riven socket table with two ported pieces, a chest piece
// (leather-armor) and a helmet (iron-helmet) (spec FR-4, strategy section 6.7, rows FP-*). The tags of
// the row titles:
//   [real]   the two Riven sources under packs/riven-lands/assets/: the row fails at Red with
//            `missing source: packs/riven-lands/assets/<piece>.ts` (the file does not exist yet) and
//            passes at Green.
//   [guard]  a control or a pin that passes at Red and at Green: the negative controls on the Riven
//            base (FP-C1 to FP-C3), the Riven chest scale list (FP-G1), and the three limits of
//            src/equip-check.ts (FP-G2).
// Each [real] row loads its piece first, so a missing source is the first failure. No row reads a
// missing file in a `beforeAll`: each row loads its own sources.

const ROOT = resolve(import.meta.dirname, '..');
const PACK = 'riven-lands';
const SOCKETS_PATH = `packs/${PACK}/sockets.ts`;
const BASE_PATH = `packs/${PACK}/assets/avatar-base.ts`;
const LONG = 300_000;
const CLI = 300_000;
const MISSING_SOURCE = 'missing source: ';
const CONTRACT = 'contract: ';
const NOT_APPLIED = 'table not applied: ';

type Vec = readonly number[];
type Table = SocketTable;

/** The two proof pieces and what the Chibi Quest piece of the same name declares (the plan: slot and hides equal). */
const PIECES = {
  'leather-armor': { slot: 'chest', socket: 'chest', hides: ['undershirt'], fitScale: 1.25, kept: ['hair', 'skin', 'pants', 'shoes'], hidden: 'undershirt' },
  'iron-helmet': { slot: 'head', socket: 'head', hides: ['hair'], fitScale: 1, kept: ['skin', 'undershirt', 'pants', 'shoes'], hidden: 'hair' },
} as const;
type PieceName = keyof typeof PIECES;
const PIECE_NAMES = Object.keys(PIECES) as PieceName[];
const EACH = PIECE_NAMES.map((name) => [name] as const);

const closeTo = (a: Vec, b: Vec, tolerance: number): boolean => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]!) <= tolerance);

// ----------------------------------------------------------------------------- sources

const sourceOf = (name: string): string => `packs/${PACK}/assets/${name}.ts`;

const piecePromises = new Map<string, Promise<AssetDefinition>>();
/** The Riven piece. A missing file is the first failure of each [real] row, with the label of the strategy. */
function rivenPiece(name: PieceName): Promise<AssetDefinition> {
  if (!existsSync(resolve(ROOT, sourceOf(name)))) throw new Error(`${MISSING_SOURCE}${sourceOf(name)}`);
  let promise = piecePromises.get(name);
  if (!promise) {
    promise = import(pathToFileURL(resolve(ROOT, sourceOf(name))).href).then((mod: { default: AssetDefinition }) => mod.default);
    piecePromises.set(name, promise);
  }
  return promise;
}

const chiblePromises = new Map<string, Promise<AssetDefinition>>();
/** The Chibi Quest piece of the same name. */
function chibiPiece(name: PieceName): Promise<AssetDefinition> {
  let promise = chiblePromises.get(name);
  if (!promise) {
    promise = import(pathToFileURL(resolve(ROOT, `assets/${name}.ts`)).href).then((mod: { default: AssetDefinition }) => mod.default);
    chiblePromises.set(name, promise);
  }
  return promise;
}

let tablePromise: Promise<Table> | undefined;
function rivenTable(): Promise<Table> {
  if (!existsSync(resolve(ROOT, SOCKETS_PATH))) throw new Error(`${MISSING_SOURCE}${SOCKETS_PATH}`);
  tablePromise ??= import(pathToFileURL(resolve(ROOT, SOCKETS_PATH)).href).then((mod: { default: Table }) => mod.default);
  return tablePromise;
}

let basePromise: Promise<AssetDefinition> | undefined;
function rivenBase(): Promise<AssetDefinition> {
  if (!existsSync(resolve(ROOT, BASE_PATH))) throw new Error(`${MISSING_SOURCE}${BASE_PATH}`);
  basePromise ??= import(pathToFileURL(resolve(ROOT, BASE_PATH)).href).then((mod: { default: AssetDefinition }) => mod.default);
  return basePromise;
}

let collectedPromise: Promise<Awaited<ReturnType<typeof collectBodies>>> | undefined;
function rivenCollected(): Promise<Awaited<ReturnType<typeof collectBodies>>> {
  collectedPromise ??= rivenBase().then((base) => collectBodies(base));
  return collectedPromise;
}

const fitRow = (fit: FitTable, name: string): Vec => {
  const row = fit.rows.get(name);
  if (!row) throw new Error(`${CONTRACT}fit.md has no row '${name}'`);
  return [row.x as number, row.y as number, row.z as number];
};

// The new optional last argument and option of the socket table (strategy I2), by their types.
const wearT = wearAsset as (base: AssetDefinition, pieces: readonly WornPiece[], table?: Table) => AssetDefinition;
const buildT = buildAsset as (asset: AssetDefinition, options?: BuildOptions & { sockets?: Table }) => Promise<BuildResult>;
const checkT = checkEquip as (piece: WornPiece, base: AssetDefinition, options?: EquipCheckOptions & { sockets?: Table }) => Promise<EquipCheckResult>;
const validate = validateEquip as (eq: EquipDeclaration, bodies: readonly string[], table?: Table) => void;
const resolveT = resolveEquip as (eq: EquipDeclaration, table?: Table) => ReturnType<typeof resolveEquip>;
const jointT = jointOf as (bone: string, table?: Table) => readonly [number, number, number];

function thrown(fn: () => unknown): string | null {
  try {
    fn();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return null;
}

// ----------------------------------------------------------------------------- the fit check, cached for each piece

const checks = new Map<string, Promise<EquipCheckResult>>();
/** `checkEquip` of a Riven piece on the Riven base with the Riven table. One run for each piece. */
async function fitCheck(name: PieceName): Promise<EquipCheckResult> {
  const def = await rivenPiece(name);
  let result = checks.get(name);
  if (!result) {
    result = Promise.all([rivenBase(), rivenTable()]).then(([base, table]) => checkT({ name, def }, base, { sockets: table }));
    checks.set(name, result);
  }
  return result;
}

/** The three limits of src/equip-check.ts, as the plan states them. */
const SHARE = 0.02;
const MIN_POINTS = 12;
const GAP_LIMIT = 0.02;
const FLOOR_LIMIT = 0.01;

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

// ============================================================================= FP-1 to FP-3: the sources

describe('the two Riven proof pieces: sources and declarations', () => {
  it.each(EACH)('[real] FP-1 %s: the source file exists and its default export has an equip block and the piece name', async (name) => {
    const def = await rivenPiece(name);
    expect(def.equip, `${CONTRACT}${sourceOf(name)} has no equip block`).toBeDefined();
    expect(def.name, `${CONTRACT}the name of ${sourceOf(name)}`).toBe(name);
  });

  it.each(EACH)('[real] FP-2 %s: the slot and the hides equal those of the Chibi Quest piece', async (name) => {
    const def = await rivenPiece(name);
    const chibi = await chibiPiece(name);
    const want = PIECES[name];
    // Controls: the Chibi Quest piece itself has the slot and the hides that the plan names.
    expect(chibi.equip?.slot, `${CONTRACT}the Chibi Quest slot of ${name}`).toBe(want.slot);
    expect([...(chibi.equip?.hides ?? [])], `${CONTRACT}the Chibi Quest hides of ${name}`).toEqual([...want.hides]);
    expect(def.equip?.slot, `${CONTRACT}slot of ${name}`).toBe(chibi.equip!.slot);
    expect([...(def.equip?.hides ?? [])], `${CONTRACT}hides of ${name}`).toEqual([...(chibi.equip!.hides ?? [])]);
  });

  it.each(EACH)('[real] FP-3 %s: the fitScale is the one of the Riven list, and it is a listed scale of its socket', async (name) => {
    const def = await rivenPiece(name);
    const table = await rivenTable();
    const want = PIECES[name];
    const scale = def.equip?.fitScale ?? 1;
    expect(scale, `${CONTRACT}fitScale of ${name}`).toBe(want.fitScale);
    const listed = table.sockets[want.socket]!.scales;
    expect(listed.some((v) => Math.abs(v - scale) <= 1e-9), `${CONTRACT}scale ${scale} is not in the Riven list ${JSON.stringify(listed)}`).toBe(true);
    expect(thrown(() => validate(def.equip!, ['body'], table)), `${CONTRACT}validateEquip refuses ${name} with the Riven table`).toBeNull();
    if (name === 'leather-armor') {
      // The chest piece of the chibi list (2) is not a Riven scale: the chibi table refuses 1.25.
      expect(thrown(() => validate(def.equip!, ['body'])), `${CONTRACT}the chibi table must refuse the Riven chest scale 1.25`).toMatch(/fit contract/);
    }
  });
});

// ============================================================================= FP-4 to FP-6: the fit check

describe('the two Riven proof pieces: the fit check on the Riven base with the Riven table', () => {
  it.each(EACH)('[real] FP-4 %s: checkEquip returns ok', async (name) => {
    const r = await fitCheck(name);
    expect(r.points, `${CONTRACT}points of the piece`).toBeGreaterThanOrEqual(300);
    expect(r.contacts.length, `${CONTRACT}contact count`).toBeGreaterThanOrEqual(3);
    expect(r.ok, `${CONTRACT}checkEquip is not ok for ${name}: gap ${r.gap}, floor ${r.floor}, failing ${r.contacts.filter((c) => c.fails).map((c) => c.base).join(',')}`).toBe(true);
  }, LONG);

  it.each(EACH)('[real] FP-5a %s: the show-through points are at most 2 percent of the points for each base body', async (name) => {
    const r = await fitCheck(name);
    expect(r.points, `${CONTRACT}points of the piece`).toBeGreaterThanOrEqual(300);
    expect(r.contacts.length, `${CONTRACT}contact count`).toBeGreaterThanOrEqual(3);
    const allowed = Math.max(MIN_POINTS, Math.round(r.points * SHARE));
    for (const c of r.contacts) {
      expect(c.fails, `${CONTRACT}the fails flag of ${c.base}`).toBe(false);
      expect(c.shows, `${CONTRACT}${c.base} shows through at ${c.shows} of ${r.points} points (allowed ${allowed})`).toBeLessThanOrEqual(allowed);
    }
  }, LONG);

  it.each(EACH)('[real] FP-5b %s: the gap to the base is at most 0.02 m', async (name) => {
    const r = await fitCheck(name);
    expect(r.gapLimit, `${CONTRACT}the gap limit`).toBe(GAP_LIMIT);
    expect(Number.isFinite(r.gap), `${CONTRACT}the gap is finite`).toBe(true);
    expect(r.gap, `${CONTRACT}gap ${r.gap} m of ${name}`).toBeLessThanOrEqual(GAP_LIMIT);
  }, LONG);

  it.each(EACH)('[real] FP-5c %s: the lowest worn point is at least 0.01 m below the ground, no lower', async (name) => {
    const r = await fitCheck(name);
    expect(Number.isFinite(r.floor), `${CONTRACT}the floor is finite`).toBe(true);
    expect(r.floor, `${CONTRACT}floor ${r.floor} m of ${name}`).toBeGreaterThanOrEqual(-FLOOR_LIMIT);
  }, LONG);

  it('[real] FP-6a leather-armor: the worn chest piece reaches down to the hem y plus 0.08 m and up to the shoulder y minus 0.08 m', async () => {
    const r = await fitCheck('leather-armor');
    const fit = readFitTable();
    const hem = fit.torso[fit.torso.length - 1]!.y;
    const shoulder = fitRow(fit, 'shoulder')[1]!;
    expect(r.bounds.min[1], `${CONTRACT}the bottom ${r.bounds.min[1]} m must reach ${hem + 0.08} m (hem ${hem} m)`).toBeLessThanOrEqual(hem + 0.08);
    expect(r.bounds.max[1], `${CONTRACT}the top ${r.bounds.max[1]} m must reach ${shoulder - 0.08} m (shoulder ${shoulder} m)`).toBeGreaterThanOrEqual(shoulder - 0.08);
  }, LONG);

  it('[real] FP-6b iron-helmet: the worn helmet reaches the crown y within 0.005 m and starts at or below the head center y', async () => {
    const r = await fitCheck('iron-helmet');
    const fit = readFitTable();
    const crown = fitRow(fit, 'crown')[1]!;
    const center = fitRow(fit, 'head center')[1]!;
    expect(Math.abs(r.bounds.max[1] - crown), `${CONTRACT}the top ${r.bounds.max[1]} m vs the crown ${crown} m`).toBeLessThanOrEqual(0.005);
    expect(r.bounds.min[1], `${CONTRACT}the bottom ${r.bounds.min[1]} m vs the head center ${center} m`).toBeLessThanOrEqual(center);
  }, LONG);
});

// ============================================================================= FP-7 to FP-9: the worn piece

describe('the two Riven proof pieces: the worn piece and the build', () => {
  it.each(EACH)('[real] FP-7 %s: the worn piece removes the base body that it hides and keeps the others', async (name) => {
    const def = await rivenPiece(name);
    const table = await rivenTable();
    const base = await rivenBase();
    const want = PIECES[name];
    const bare = (await rivenCollected()).pending.map((b) => b.name);
    // The control: the bare base has all five layers, so the names are the ones that this row uses.
    for (const layer of ['hair', 'skin', 'undershirt', 'pants', 'shoes']) expect(bare, `${CONTRACT}the Riven base has the body ${layer}`).toContain(layer);
    const worn = (await collectBodies(wearT(base, [{ name, def }], table))).pending.map((b) => b.name);
    expect(worn, `${CONTRACT}${name} must remove the base body ${want.hidden}`).not.toContain(want.hidden);
    for (const layer of want.kept) expect(worn, `${CONTRACT}${name} must keep the base body ${layer}`).toContain(layer);
    expect(worn.filter((n) => n.startsWith(`${name}:`)).length, `${CONTRACT}the worn bodies of ${name}`).toBeGreaterThan(0);
  }, LONG);

  it.each(EACH)('[real] FP-8 %s: each attach bone and each bone of a piece body exists in the Riven skeleton', async (name) => {
    const def = await rivenPiece(name);
    const table = await rivenTable();
    const base = await rivenBase();
    const { skeleton } = await rivenCollected();
    expect(Object.keys(skeleton ?? {}).length, `${CONTRACT}the Riven skeleton has bones`).toBeGreaterThanOrEqual(20);
    const bones = new Set<string>();
    for (const a of resolveT(def.equip!, table).attach) bones.add(a.bone);
    for (const b of (await collectBodies(def)).pending) {
      if (b.options.bone !== undefined) bones.add(b.options.bone);
      for (const t of b.shape.tags) bones.add(t.bone);
    }
    for (const b of (await collectBodies(wearT(base, [{ name, def }], table))).pending.filter((p) => p.name.startsWith(`${name}:`))) {
      if (b.options.bone !== undefined) bones.add(b.options.bone);
      for (const t of b.shape.tags) bones.add(t.bone);
    }
    expect(bones.size, `${CONTRACT}the bones that ${name} names`).toBeGreaterThan(0);
    for (const bone of bones) expect(skeleton![bone], `${CONTRACT}${name} names the bone '${bone}', which the Riven base lacks`).toBeDefined();
  }, LONG);

  it.each(EACH)('[real] FP-9 %s: buildAsset with the Riven table writes the attach on the Riven socket bone at the Riven socket point', async (name) => {
    const def = await rivenPiece(name);
    const table = await rivenTable();
    const want = PIECES[name];
    const { stats } = await buildT(def, { textureSize: 0, sockets: table });
    const attach = stats.equip!.attach;
    const socket = table.sockets[want.socket]!;
    expect(attach.length, `${CONTRACT}attach count`).toBe(1);
    expect(attach[0]!.bone, `${NOT_APPLIED}the attach bone`).toBe(socket.bone);
    const expected = resolveT(def.equip!, table).attach[0]!.position;
    expect(closeTo(attach[0]!.position, expected, 1e-6), `${NOT_APPLIED}attach ${JSON.stringify(attach[0]!.position)} vs ${JSON.stringify(expected)}`).toBe(true);
    // The position again, from the socket point, the joint, and the origin (no turn, rotate, or offset on these sockets).
    const eq = def.equip!;
    expect(socket.turns.length, `${CONTRACT}the socket has no turn`).toBe(0);
    expect(eq.rotate === undefined && eq.offset === undefined, `${CONTRACT}${name} uses no rotate or offset`).toBe(true);
    const joint = jointT(socket.bone, table);
    const origin = eq.origin ?? [0, 0, 0];
    const f = eq.fitScale ?? 1;
    const byHand = socket.at.map((v, i) => v - joint[i]! - origin[i]! / f);
    expect(closeTo(attach[0]!.position, byHand, 1e-5), `${NOT_APPLIED}attach ${JSON.stringify(attach[0]!.position)} vs the socket point ${JSON.stringify(byHand)}`).toBe(true);
    // The chibi table puts the same piece somewhere else: the proof tells the two tables apart.
    const chibi = resolveEquip(eq).attach[0]!.position;
    expect(closeTo(attach[0]!.position, chibi, 0.01), `${NOT_APPLIED}attach ${JSON.stringify(attach[0]!.position)} equals the chibi position ${JSON.stringify(chibi)}`).toBe(false);
  }, LONG);
});

// ============================================================================= FP-10: the workers

describe('the worn helmet in the real CLI (strategy gap 8)', () => {
  const OUT = join(ROOT, 'out', PACK, 'avatar-base+iron-helmet');

  function run(args: string[], workers: number): { status: number | null; stdout: string; output: string } {
    const env: Record<string, string | undefined> = { ...process.env, FORGE_SLOTS: '0', FORGE_WORKERS: String(workers) };
    delete env.FORGE_PACK;
    delete env.FORGE_DEBUG;
    const result = spawnSync('sh', [join(ROOT, 'forge'), ...args], { cwd: ROOT, env, encoding: 'utf8', timeout: CLI - 10_000 });
    return { status: result.status, stdout: result.stdout ?? '', output: `${result.stdout ?? ''}${result.stderr ?? ''}${result.error ? String(result.error) : ''}` };
  }
  const report = (r: { status: number | null; output: string }): string => `status ${r.status}\n${r.output.slice(-1500)}`;

  type Bounds = { min: number[]; max: number[] };
  const runs = new Map<number, Promise<Bounds>>();
  /** The worn helmet bounds of `build avatar-base --wear iron-helmet --pack riven-lands --fast`, one run for each worker count. */
  function wornRun(workers: number): Promise<Bounds> {
    let result = runs.get(workers);
    if (!result) {
      // The piece must exist before the build runs (the first failure is a missing source).
      rivenPiece('iron-helmet');
      rmSync(OUT, { recursive: true, force: true });
      const ran = run(['build', 'avatar-base', '--wear', 'iron-helmet', '--pack', PACK, '--fast'], workers);
      result = ran.status === 0 ? boundsOfGlb(join(OUT, 'avatar-base.glb'), 'iron-helmet:') : Promise.reject(new Error(`${CONTRACT}the build exits ${ran.status}\n${report(ran)}`));
      runs.set(workers, result);
    }
    return result;
  }

  /** The worn helmet in process with the Riven table (the oracle), and with the chibi table (the wrong placement). */
  let oracles: Promise<{ riven: Bounds; chibi: Bounds }> | undefined;
  function oracle(): Promise<{ riven: Bounds; chibi: Bounds }> {
    oracles ??= (async () => {
      const [def, base, table] = await Promise.all([rivenPiece('iron-helmet'), rivenBase(), rivenTable()]);
      const piece = { name: 'iron-helmet', def };
      const riven = boundsOfMeshes((await buildT(wearT(base, [piece], table), { textureSize: 0, sockets: table })).root, 'iron-helmet:');
      const chibi = boundsOfMeshes((await buildT(wearT(base, [piece]), { textureSize: 0 })).root, 'iron-helmet:');
      return { riven, chibi };
    })();
    return oracles;
  }

  it.each([
    ['one', 1],
    ['two', 2],
  ] as const)('[real] FP-10 FORGE_WORKERS=%s: build --wear iron-helmet --pack riven-lands places the worn helmet where the in-process oracle puts it', async (_label, workers) => {
    const worn = await wornRun(workers);
    const { riven, chibi } = await oracle();
    expect(Math.abs(riven.min[1]! - chibi.min[1]!), `${NOT_APPLIED}the oracle must differ from the chibi placement by 0.5 m in y`).toBeGreaterThanOrEqual(0.5);
    expect(closeTo(worn.min, riven.min, 0.005) && closeTo(worn.max, riven.max, 0.005), `${NOT_APPLIED}bounds ${JSON.stringify(worn)} vs oracle ${JSON.stringify(riven)} (FORGE_WORKERS=${workers})`).toBe(true);
    expect(Math.abs(worn.min[1]! - chibi.min[1]!), `${NOT_APPLIED}the worn helmet stands at the chibi height (FORGE_WORKERS=${workers})`).toBeGreaterThanOrEqual(0.5);
  }, CLI * 2);

  it('[real] FP-10 agreement: the worn helmet bounds of the local pool and of two workers agree within 1e-6 m', async () => {
    const one = await wornRun(1);
    const two = await wornRun(2);
    expect(closeTo(one.min, two.min, 1e-6) && closeTo(one.max, two.max, 1e-6), `${NOT_APPLIED}${JSON.stringify(one)} vs ${JSON.stringify(two)}`).toBe(true);
  }, CLI * 3);

  it.each(EACH)('[real] FP-11 %s: ./forge check --pack riven-lands exits 0 and its last line starts with "fit     ok:"', async (name) => {
    await rivenPiece(name);
    const ran = run(['check', name, '--pack', PACK], 1);
    expect(ran.status, `${CONTRACT}forge check ${name} exits ${ran.status}\n${report(ran)}`).toBe(0);
    const lines = ran.stdout.split('\n').filter((l) => l.trim() !== '');
    expect(lines.length, `${CONTRACT}the check prints lines`).toBeGreaterThan(0);
    expect(lines[lines.length - 1]!.startsWith('fit     ok:'), `${CONTRACT}last line of forge check ${name}: ${lines[lines.length - 1]}`).toBe(true);
  }, CLI);
});

// ============================================================================= FP-R1: the contract

describe('the proof pieces and the anchors table of fit.md', () => {
  it.each(EACH)('[real] FP-R1 %s: the Classes cell of its socket row lists the slot and the piece', async (name) => {
    const def = await rivenPiece(name);
    const rows = readAnchorTable();
    expect(rows.length, `${CONTRACT}anchor row count`).toBe(11);
    const row = rows.find((r) => r.socket === PIECES[name].socket);
    expect(row, `${CONTRACT}no anchor row for socket ${PIECES[name].socket}`).toBeDefined();
    const classes = row!.classes;
    expect(classes.startsWith(`${def.equip!.slot}:`), `${CONTRACT}Classes cell "${classes}" does not start with "${def.equip!.slot}:"`).toBe(true);
    expect(classes.includes(name), `${CONTRACT}Classes cell "${classes}" does not name ${name}`).toBe(true);
  });
});

// ============================================================================= guards and negative controls

/** A fixture piece that stands on the socket origin: its body is built in the piece frame. */
function fixturePiece(name: string, equip: EquipDeclaration, shape: () => ReturnType<typeof sdf.sphere>): AssetDefinition {
  return defineAsset({
    name,
    detail: 0.01,
    texture: false,
    equip,
    build(k) {
      k.body('shell', shape());
    },
  });
}

describe('guards: the Riven table and the limits of the fit check', () => {
  it('[guard] FP-G1 a chest piece with fitScale 2 fails validateEquip on the Riven chest and lists "Allowed: 1.25, 1."', async () => {
    const table = await rivenTable();
    const text = thrown(() => validate({ slot: 'chest', fitScale: 2, origin: [0, 0.34, 0], hides: ['undershirt'] }, ['body'], table));
    expect(text, `${CONTRACT}fitScale 2 must be refused on the Riven chest`).toContain("equip (slot 'chest'): fitScale 2 is not in the fit contract. Allowed: 1.25, 1.");
    // The same declaration passes with the chibi table, so the refusal comes from the Riven table.
    expect(thrown(() => validate({ slot: 'chest', fitScale: 2, origin: [0, 0.34, 0], hides: ['undershirt'] }, ['body'])), `${CONTRACT}the chibi table accepts 2`).toBeNull();
    expect(table.sockets.chest!.scales, `${CONTRACT}the Riven chest list`).toEqual([1.25, 1]);
    expect(SOCKETS.chest.scales, `${CONTRACT}the chibi chest list`).toEqual([2, 1]);
  });

  it('[guard] FP-G2 the three limits of src/equip-check.ts are the ones that this proof asserts', () => {
    const source = readFileSync(resolve(ROOT, 'src/equip-check.ts'), 'utf8');
    expect(source, `${CONTRACT}the show-through share`).toMatch(/options\.share \?\? 0\.02\b/);
    expect(source, `${CONTRACT}the show-through minimum`).toMatch(/options\.minPoints \?\? 12\b/);
    expect(source, `${CONTRACT}the gap limit`).toMatch(/options\.gap \?\? 0\.02\b/);
    expect(source, `${CONTRACT}the floor limit`).toMatch(/^const FLOOR = 0\.01;/m);
  });

  it('[guard] FP-C1 control 1: a helmet that is a ball of radius 0.30 m floating 0.65 m above the head center fails the gap limit on the Riven base', async () => {
    const base = await rivenBase();
    const table = await rivenTable();
    // A ball of 0.30 m at the head center itself goes into the shoulders (gap -0.05 m), so the ball floats: the origin sits 0.65 m below it.
    const ball = fixturePiece('ball-helm', { slot: 'head', hides: ['hair'], origin: [0, -0.65, 0] }, () => sdf.sphere(0.3).at(0, 0, 0));
    const r = await checkT({ name: 'ball-helm', def: ball }, base, { sockets: table });
    expect(r.points, 'points').toBeGreaterThanOrEqual(300);
    expect(r.gap, `gap ${r.gap} m must be above ${GAP_LIMIT} m`).toBeGreaterThan(GAP_LIMIT);
    expect(r.ok, 'the check is not ok').toBe(false);
  }, LONG);

  it('[guard] FP-C2 control 2: a helmet that is a ball of radius 0.05 m inside the head fails the show-through limit on the Riven base', async () => {
    const base = await rivenBase();
    const table = await rivenTable();
    const ball = fixturePiece('inner-helm', { slot: 'head', hides: ['hair'] }, () => sdf.sphere(0.05));
    const r = await checkT({ name: 'inner-helm', def: ball }, base, { sockets: table });
    expect(r.points, 'points').toBeGreaterThanOrEqual(100);
    const allowed = Math.max(MIN_POINTS, Math.round(r.points * SHARE));
    const failing = r.contacts.filter((c) => c.fails);
    expect(failing.length, `a base body must show through (allowed ${allowed} points)`).toBeGreaterThanOrEqual(1);
    expect(failing.every((c) => c.shows > allowed), 'each failing body shows above the allowed count').toBe(true);
    expect(r.ok, 'the check is not ok').toBe(false);
  }, LONG);

  it('[guard] FP-C3 control 3: a chest piece that hangs 0.1 m below the floor fails the floor limit on the Riven base', async () => {
    const base = await rivenBase();
    const table = await rivenTable();
    const fit = readFitTable();
    const hem = fit.torso[fit.torso.length - 1]!.y;
    // A thin post from the hem point down to 0.1 m below y = 0.
    const post = fixturePiece('low-chest', { slot: 'chest', fitScale: 1, hides: ['undershirt'] }, () => sdf.capsule([0, 0, 0], [0, -(hem + 0.1), 0], 0.02));
    const r = await checkT({ name: 'low-chest', def: post }, base, { sockets: table });
    expect(r.floor, `floor ${r.floor} m must be below ${-FLOOR_LIMIT} m`).toBeLessThan(-FLOOR_LIMIT);
    expect(r.floor, `floor ${r.floor} m is about 0.1 m below the ground`).toBeGreaterThan(-0.15);
    expect(r.ok, 'the check is not ok').toBe(false);
  }, LONG);
});
