import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { buildAsset, collectBodies, defineAsset } from '../src/asset.js';
import type { AssetDefinition, BuildOptions } from '../src/asset.js';
import { checkEquip } from '../src/equip-check.js';
import { BASE_JOINTS, CHIBI_SOCKET_TABLE, HAND_FIT, SOCKETS, resolveEquip, socketTableOf, validateEquip, wearAsset } from '../src/equip.js';
import type { EquipDeclaration, SocketTable, WornPiece } from '../src/equip.js';
import { sdf } from '../src/index.js';
import { resolveSourcePack } from '../src/pack.js';
import type { ResolvedSourcePack } from '../src/pack.js';
import fixtureBase from './fixtures/equip-pack/avatar-base.js';
import fixtureHelm from './fixtures/equip-pack/helm.js';
import { portParity } from './helpers/port-parity.js';
import type { PortAllowed } from './helpers/port-parity.js';
import { readAnchorTable } from './helpers/riven-fit-anchors.js';
import { readFitTable } from './helpers/riven-fit-table.js';

// Phase 3 adversarial rows (run 13561, track riven_base_character_20261009). The adversarial role
// writes this file. It attacks the Riven socket table, the fit anchors, the fit proof pieces, and the
// port check portParity with packs/riven-lands/PORTING.md. Each title starts with [adv].
//
//   [adv]               a plain row: it passes on the audited head and kills a named mutation.
//   [adv][defect ...]   an `it.fails` row: its body states the right behavior, and the body fails on
//                       the audited head, so the row pins a defect. When Green fixes the defect, vitest
//                       reports "Expect test to fail", and the row must become a plain `it`.
//   [adv][known ...]    the same `it.fails` form for a finding that the tech debt registry already
//                       holds (TD-83, Phase 3 review B F2). The row is evidence, not a new finding.

const ROOT = resolve(import.meta.dirname, '..');
const SOCKETS_PATH = 'packs/riven-lands/sockets.ts';
const LONG = 300_000;
const SOCKET_NAMES = Object.keys(SOCKETS) as (keyof typeof SOCKETS)[];
const HAND_SOCKETS = ['grip.R', 'grip.L', 'shield'] as const;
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

type Loose = { joints: Record<string, unknown>; sockets: Record<string, Record<string, unknown>> };

// ----------------------------------------------------------------------------- helpers

const tempRoots: string[] = [];
function makeRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'riven-p3-adv-'));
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

/** A temporary root with the pack riven-lands (a manifest and a placeholder sockets.ts). */
function rivenRoot(): { root: string; pack: ResolvedSourcePack } {
  const root = makeRoot();
  writeText(root, 'packs/riven-lands/pack.json', `${JSON.stringify(RIVEN_MANIFEST, null, 2)}\n`);
  writeText(root, SOCKETS_PATH, '// placeholder\n');
  return { root, pack: resolveSourcePack('riven-lands', root, {}) };
}

async function rejected(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return null;
}
function thrown(fn: () => unknown): string | null {
  try {
    fn();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return null;
}

/** A valid loose table: a deep copy of the chibi table. */
const looseTable = (): Loose => structuredClone({ joints: BASE_JOINTS, sockets: SOCKETS }) as unknown as Loose;

/** Load a table through socketTableOf on a temporary Riven pack. The loader call count comes back too. */
async function loadTable(table: unknown): Promise<{ message: string | null; calls: number; result: SocketTable | null }> {
  const { pack } = rivenRoot();
  const loader = vi.fn(async () => ({ default: table }));
  let result: SocketTable | null = null;
  const message = await rejected(
    socketTableOf(pack, loader).then((t) => {
      result = t;
    }),
  );
  return { message, calls: loader.mock.calls.length, result };
}

/** The real Riven table, loaded through socketTableOf with an import loader. */
async function rivenTable(): Promise<SocketTable> {
  const pack = resolveSourcePack('riven-lands', ROOT, {});
  return socketTableOf(pack, (path) => import(pathToFileURL(path).href));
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

const closeTo = (a: readonly number[], b: readonly number[], tolerance: number): boolean => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]!) <= tolerance);

// ============================================================================= hostile pack ids

describe('adversarial: hostile pack ids reach socketTableOf', () => {
  const BAD_IDS: readonly [string, unknown][] = [
    ['a parent step', '..'],
    ['a dot', '.'],
    ['a path with a parent step', 'riven-lands/../x'],
    ['a leading space', ' riven-lands'],
    ['a trailing newline', 'riven-lands\n'],
    ['a NUL byte', 'riven\u0000lands'],
    ['a Cyrillic letter', 'r\u0456ven-lands'],
    ['the prototype key', '__proto__'],
    ['an upper-case letter', 'Riven-lands'],
    ['65 characters', 'a'.repeat(65)],
    ['a backslash path', 'riven\\..\\x'],
  ];
  it.each(BAD_IDS)('[adv] ADV3-1 the id with %s throws before any load', async (_name, id) => {
    const { pack } = rivenRoot();
    const loader = vi.fn(async () => ({ default: looseTable() }));
    const message = await rejected(socketTableOf({ ...pack, id: id as string }, loader));
    expect(message, 'a hostile id must throw').not.toBeNull();
    expect(message).toMatch(/^Invalid source pack id /);
    expect(loader.mock.calls.length, 'loader_calls').toBe(0);
  });

  it('[adv] ADV3-2 an id that is not a string throws before any load', async () => {
    const { pack } = rivenRoot();
    const loader = vi.fn(async () => ({ default: looseTable() }));
    for (const id of [5, null, undefined, ['riven-lands'], { toString: () => 'riven-lands' }]) {
      const message = await rejected(socketTableOf({ ...pack, id: id as unknown as string }, loader));
      expect(message, `id ${String(id)} must throw`).not.toBeNull();
    }
    expect(loader.mock.calls.length, 'loader_calls').toBe(0);
  });

  it('[adv] ADV3-3 the valid id constructor (an Object prototype name) finds no sockets.ts and loads nothing', async () => {
    const { root, pack } = rivenRoot();
    const loader = vi.fn(async () => ({ default: looseTable() }));
    const message = await rejected(socketTableOf({ ...pack, id: 'constructor', rootDir: root }, loader));
    expect(message).toBe("Source pack 'constructor' has no sockets.ts at packs/constructor/sockets.ts.");
    expect(loader.mock.calls.length, 'loader_calls').toBe(0);
  });

  it('[adv] ADV3-4 a pack folder that is a link to a folder inside the tree is refused with the link text and no load (closes the test gap of review B F1)', async () => {
    const { root, pack } = rivenRoot();
    renameSync(join(root, 'packs/riven-lands'), join(root, 'packs/real-folder'));
    symlinkSync(join(root, 'packs/real-folder'), join(root, 'packs/riven-lands'), 'dir');
    const loader = vi.fn(async () => ({ default: looseTable() }));
    const message = await rejected(socketTableOf(pack, loader));
    expect(message).toBe("Source pack 'riven-lands' has a link that leaves its folder: packs/riven-lands/sockets.ts.");
    expect(loader.mock.calls.length, 'loader_calls').toBe(0);
  });

  it('[adv] ADV3-5 a packs root that is a link to a folder outside the tree is refused with the link text and no load (closes the test gap of review B F1)', async () => {
    const { root, pack } = rivenRoot();
    const outside = makeRoot();
    renameSync(join(root, 'packs'), join(outside, 'packs'));
    symlinkSync(join(outside, 'packs'), join(root, 'packs'), 'dir');
    const loader = vi.fn(async () => ({ default: looseTable() }));
    const message = await rejected(socketTableOf(pack, loader));
    expect(message).toBe("Source pack 'riven-lands' has a link that leaves its folder: packs/riven-lands/sockets.ts.");
    expect(loader.mock.calls.length, 'loader_calls').toBe(0);
  });
});

// ============================================================================= hostile socket tables

describe('adversarial: hostile socket tables reach the table check', () => {
  it('[adv] ADV3-6 the control: a deep copy of the chibi table loads with one loader call', async () => {
    const { message, calls } = await loadTable(looseTable());
    expect(message).toBeNull();
    expect(calls, 'loader_calls').toBe(1);
  });

  const BAD_FIELDS: readonly [string, string, string, unknown][] = [
    ['at with Infinity', 'head', 'at', [0, Number.POSITIVE_INFINITY, 0]],
    ['at with -Infinity', 'feet', 'at', [Number.NEGATIVE_INFINITY, 0, 0]],
    ['at with a numeric string', 'waist', 'at', [0, '1', 0]],
    ['at with 4 numbers', 'back', 'at', [0, 1, 0, 0]],
    ['at as an object', 'hair', 'at', { 0: 0, 1: 1, 2: 0, length: 3 }],
    ['a scale of Infinity', 'chest', 'scales', [Number.POSITIVE_INFINITY]],
    ['a scale of NaN', 'chest', 'scales', [Number.NaN]],
    ['a negative scale after a good one', 'chest', 'scales', [1.25, -1]],
    ['a scale as a string', 'grip.R', 'scales', ['1']],
    ['scales as a number', 'shield', 'scales', 1],
    ['a turn angle of Infinity', 'grip.L', 'turns', [['x', Number.POSITIVE_INFINITY]]],
    ['a turn angle of NaN', 'grip.L', 'turns', [['y', Number.NaN]]],
    ['a turn with one item', 'grip.L', 'turns', [['x']]],
    ['turns as a string', 'grip.R', 'turns', 'x'],
    ['hides as a string', 'head', 'hides', 'hair'],
    ['a bone that is not a string', 'chest', 'bone', 7],
  ];
  it.each(BAD_FIELDS)('[adv] ADV3-7 %s throws and names the socket and the field', async (_name, socket, field, value) => {
    const table = looseTable();
    table.sockets[socket]![field] = value;
    const { message } = await loadTable(table);
    expect(message, 'a bad field must throw').toContain(`Source pack 'riven-lands' sockets.ts: socket '${socket}' field '${field}' is not valid.`);
  });

  const BAD_JOINTS: readonly [string, string, unknown, string, string][] = [
    ['a joint with NaN', 'chest', [0, Number.NaN, 0], 'chest', 'chest'],
    ['a joint with Infinity', 'head', [0, Number.POSITIVE_INFINITY, 0], 'hair', 'head'],
    ['a joint with 2 numbers', 'hand.L', [0.2, 0.7], 'shield', 'hand.L'],
    ['a joint as a string', 'cloak', '0,1,0', 'back', 'cloak'],
    ['a missing joint', 'shin.L', undefined, 'feet', 'shin.L'],
  ];
  it.each(BAD_JOINTS)('[adv] ADV3-8 %s throws and names the first socket of the bone', async (_name, joint, value, socket, bone) => {
    const table = looseTable();
    if (value === undefined) delete table.joints[joint];
    else table.joints[joint] = value;
    const { message } = await loadTable(table);
    expect(message).toBe(`Source pack 'riven-lands' sockets.ts: socket '${socket}' bone '${bone}' has no joint.`);
  });

  it('[adv] ADV3-9 a socket that only the prototype holds counts as missing', async () => {
    const table = looseTable();
    const own = { ...table.sockets };
    delete own.waist;
    const sockets = Object.assign(Object.create({ waist: table.sockets.waist }), own) as Record<string, unknown>;
    const { message } = await loadTable({ joints: table.joints, sockets });
    expect(message).toBe("Source pack 'riven-lands' sockets.ts: socket 'waist' is missing.");
  });

  it('[adv] ADV3-10 a joint that only the prototype holds counts as no joint', async () => {
    const table = looseTable();
    const own = { ...table.joints };
    delete own.hips;
    const joints = Object.assign(Object.create({ hips: [0, 0.2, 0] }), own) as Record<string, unknown>;
    const { message } = await loadTable({ joints, sockets: table.sockets });
    expect(message).toBe("Source pack 'riven-lands' sockets.ts: socket 'waist' bone 'hips' has no joint.");
  });

  it('[adv] ADV3-11 a socket bone named toString with no joint row throws, and the Object prototype does not give it a joint', async () => {
    const table = looseTable();
    table.sockets.chest!.bone = 'toString';
    const { message } = await loadTable(table);
    expect(message).toBe("Source pack 'riven-lands' sockets.ts: socket 'chest' bone 'toString' has no joint.");
  });

  it.each([
    ['sockets as an array', (t: Loose) => ({ joints: t.joints, sockets: Object.values(t.sockets) })],
    ['joints as null', (t: Loose) => ({ joints: null, sockets: t.sockets })],
    ['an array as the table', (t: Loose) => [t.joints, t.sockets]],
  ] as const)('[adv] ADV3-12 %s throws the table-shape text', async (_name, make) => {
    const { message } = await loadTable(make(looseTable()));
    expect(message).toBe("Source pack 'riven-lands' sockets.ts must default-export an object with joints and sockets.");
  });

  it.fails('[adv][known TD-83 P3-B-F2] ADV3-13 a table with a function field is refused at load, with the pack in the text (strategy I7)', async () => {
    const table = looseTable();
    table.sockets.head!.note = () => 'not data';
    const { message } = await loadTable(table);
    expect(message, 'a table with a function must not load').not.toBeNull();
    expect(message).toContain("Source pack 'riven-lands' sockets.ts");
  });

  it.fails('[adv][known TD-83 P3-B-F2] ADV3-14 a getter field cannot change a checked scale list after the load (strategy I7: plain data)', async () => {
    const table = looseTable();
    let reads = 0;
    Object.defineProperty(table.sockets.chest!, 'scales', {
      enumerable: true,
      get: () => (reads++ === 0 ? [1.25, 1] : [2]),
    });
    const { message, result } = await loadTable(table);
    expect(message, 'the first read is a valid list').toBeNull();
    // A plain-data table keeps the list that the check read: the chibi scale 2 stays refused.
    expect(thrown(() => validateEquip({ slot: 'chest', fitScale: 2 }, ['body'], result!))).not.toBeNull();
  });

  it.fails(
    '[adv][known TD-83 P3-B-F2] ADV3-15 a table with a function field gives the same build result with FORGE_WORKERS=1 and with FORGE_WORKERS=2',
    async () => {
      const table = looseTable();
      for (const name of ['hair', 'head']) table.sockets[name]!.at = [0, 2.675, 0];
      table.sockets.head!.note = () => 'not data';
      const sockets = table as unknown as SocketTable;
      const helm: WornPiece = { name: 'helm', def: fixtureHelm };
      const source = resolve(ROOT, 'tests/fixtures/equip-pack/avatar-base.ts');
      const wear = [{ name: 'helm', source: resolve(ROOT, 'tests/fixtures/equip-pack/helm.ts') }];
      const run = (workers: number) =>
        withWorkers(workers, () => rejected(buildAsset(wearAsset(fixtureBase, [helm], sockets), { textureSize: 0, source, wear, sockets } as BuildOptions)));
      const one = await run(1);
      const two = await run(2);
      expect(one, 'the local pool builds the base').toBeNull();
      expect(two, 'the worker pool must give the result of the local pool').toBe(one);
    },
    LONG,
  );
});

// ============================================================================= chibi pin drift

describe('adversarial: the chibi table does not drift when the Riven table loads', () => {
  interface Pin {
    readonly constants: { readonly BASE_JOINTS: unknown; readonly SOCKETS: unknown; readonly HAND_FIT: number };
    readonly synthetic: readonly { readonly declaration: EquipDeclaration; readonly text: string }[];
    readonly validate: readonly { readonly declaration: EquipDeclaration; readonly fitScale: number; readonly outcome: string }[];
  }
  const pin = JSON.parse(readFileSync(resolve(ROOT, 'tests/fixtures/equip-chibi-pin.json'), 'utf8')) as Pin;

  it('[adv] ADV3-16 after the Riven table loads and resolves a piece, the chibi constants equal the pin and the default calls give the pinned text', async () => {
    const riven = await rivenTable();
    for (const name of SOCKET_NAMES) resolveEquip(DECLARATION[name]!, riven);
    expect(JSON.parse(JSON.stringify(BASE_JOINTS))).toEqual(pin.constants.BASE_JOINTS);
    expect(JSON.parse(JSON.stringify(SOCKETS))).toEqual(pin.constants.SOCKETS);
    expect(HAND_FIT).toBe(pin.constants.HAND_FIT);
    expect(CHIBI_SOCKET_TABLE.joints).toBe(BASE_JOINTS);
    expect(CHIBI_SOCKET_TABLE.sockets).toBe(SOCKETS);
    expect(pin.synthetic.length, 'pin_synthetic').toBeGreaterThanOrEqual(20);
    for (const entry of pin.synthetic) expect(JSON.stringify(resolveEquip(entry.declaration))).toBe(entry.text);
    expect(pin.validate.length, 'pin_validate').toBe(66);
    for (const entry of pin.validate) {
      const outcome = thrown(() => validateEquip({ ...entry.declaration, fitScale: entry.fitScale }, ['body'])) ?? 'ok';
      expect(outcome).toBe(entry.outcome);
    }
  });

  it('[adv] ADV3-17 the Riven table and the chibi table give a different point for each socket, so a chibi fallback cannot pass', async () => {
    const riven = await rivenTable();
    let moved = 0;
    for (const name of SOCKET_NAMES) {
      const a = riven.sockets[name]!.at;
      const b = SOCKETS[name].at;
      if (!closeTo(a, b, 0.005)) moved++;
    }
    expect(moved, 'sockets_moved').toBe(11);
  });
});

// ============================================================================= fit anchors

describe('adversarial: the fit anchors of fit.md and sockets.ts agree', () => {
  it('[adv] ADV3-18 the shield point is the wrist plus 1.6 times the chibi offset, exactly, and the fit.md offset text matches the chibi offset', async () => {
    const riven = await rivenTable();
    const fit = readFitTable();
    const wrist = fit.rows.get('wrist')!;
    const offset = SOCKETS.shield.at.map((v, i) => v - BASE_JOINTS['hand.L']![i]!);
    const expected = [wrist.x!, wrist.y!, wrist.z!].map((v, i) => v + 1.6 * offset[i]!);
    expect(closeTo(riven.sockets.shield!.at, expected, 1e-12), `shield ${JSON.stringify(riven.sockets.shield!.at)} vs ${JSON.stringify(expected)}`).toBe(true);
    const shieldRow = readAnchorTable().find((row) => row.socket === 'shield')!;
    const match = /chibi offset \((-?[\d.]+), (-?[\d.]+), (-?[\d.]+)\)/.exec(shieldRow.measuredReason);
    expect(match, 'the shield reason names the chibi offset').not.toBeNull();
    expect(closeTo(match!.slice(1, 4).map(Number), offset, 5e-4), `fit.md offset ${match![0]} vs ${JSON.stringify(offset)}`).toBe(true);
    expect(shieldRow.measuredReason).toContain('1.6 times');
  });

  it('[adv] ADV3-19 the shield fit shape states the chibi tower shield at the height ratio: 0.752 m and the half height 0.376 m', () => {
    const shieldRow = readAnchorTable().find((row) => row.socket === 'shield')!;
    const full = /([\d.]+) m becomes ([\d.]+) m/.exec(shieldRow.fitShape);
    expect(full, 'the fit shape names the two heights').not.toBeNull();
    expect(Number(full![2])).toBeCloseTo(Number(full![1]) * 1.6, 9);
    const half = /half height is ([\d.]+) m/.exec(shieldRow.fitShape);
    expect(Number(half![1])).toBeCloseTo(Number(full![2]) / 2, 9);
  });

  it('[adv] ADV3-20 each point that a measured reason or a fit shape names equals the point of sockets.ts (a fit.md anchor cannot change alone)', async () => {
    const riven = await rivenTable();
    const rows = readAnchorTable();
    expect(rows.length, 'anchor_rows').toBe(11);
    let checked = 0;
    for (const row of rows) {
      const at = riven.sockets[row.socket]!.at;
      const text = `${row.measuredReason} ${row.fitShape}`;
      const point = /the point sits at (?:x (-?[\d.]+) and )?y (-?[\d.]+)/.exec(row.measuredReason);
      const sits = /sits at y (-?[\d.]+)/.exec(row.measuredReason);
      const radiusAt = /radius ([\d.]+) at y (-?[\d.]+)/.exec(text);
      if (point) {
        if (point[1] !== undefined) expect(Number(point[1]), `${row.socket} x`).toBeCloseTo(at[0], 9);
        expect(Number(point[2]), `${row.socket} y`).toBeCloseTo(at[1], 9);
        checked++;
      } else if (radiusAt) {
        expect(Number(radiusAt[2]), `${row.socket} y`).toBeCloseTo(at[1], 9);
        checked++;
      } else if (sits) {
        expect(Number(sits[1]), `${row.socket} y`).toBeCloseTo(at[1], 9);
        checked++;
      }
    }
    // Every socket but the shield names its point in words; the shield has the clearance rule (AN-8).
    expect(checked, 'points_checked').toBe(10);
  });

  it('[adv] ADV3-21 the waist radius of fit.md is the smallest torso radius between the hip and the chest, and the waist point sits on it', async () => {
    const riven = await rivenTable();
    const fit = readFitTable();
    const hipY = fit.rows.get('hip')!.y!;
    const chestY = fit.rows.get('bone chest')!.y!;
    const band = fit.torso.filter((row) => row.y >= hipY && row.y <= chestY);
    expect(band.length, 'band_rows').toBeGreaterThanOrEqual(3);
    const smallest = band.reduce((best, row) => (row.radius < best.radius ? row : best));
    const waist = readAnchorTable().find((row) => row.socket === 'waist')!;
    const match = /radius ([\d.]+) at y (-?[\d.]+)/.exec(waist.fitShape)!;
    expect(Number(match[1])).toBeCloseTo(smallest.radius, 9);
    expect(Number(match[2])).toBeCloseTo(smallest.y, 9);
    expect(riven.sockets.waist!.at[1]).toBeCloseTo(smallest.y, 9);
  });

  it('[adv] ADV3-22 the hair and head fit shapes both hold the head radii unchanged; the head fit shape states no 0.01 m clearance and names the crown rule', () => {
    const fit = readFitTable();
    const radii = fit.rows.get('head radii')!;
    const want = [radii.x!, radii.y!, radii.z!];
    const crownY = fit.rows.get('crown')!.y!;
    const rows = readAnchorTable();
    const shapeOf = (socket: string) => rows.find((row) => row.socket === socket)!.fitShape;
    const radiiOf = (socket: string) => {
      const match = /radii (-?[\d.]+), (-?[\d.]+), (-?[\d.]+)/.exec(shapeOf(socket));
      expect(match, `${socket} fit shape names radii`).not.toBeNull();
      return match!.slice(1, 4).map(Number);
    };
    expect(closeTo(radiiOf('hair'), want, 1e-9)).toBe(true);
    // The head radii are the head radii of the table: a head shape with radii plus 0.01 m fails here.
    expect(closeTo(radiiOf('head'), want, 1e-9)).toBe(true);
    // The old clearance text is gone.
    expect(shapeOf('head')).not.toContain('0.01 m of clearance');
    // The crown rule: the helmet top within 0.005 m of the crown y of the `crown` row.
    const rule = /top within 0\.005 m of the crown at y (-?[\d.]+) m/.exec(shapeOf('head'));
    expect(rule, 'head fit shape names the crown rule').not.toBeNull();
    expect(Number(rule![1])).toBeCloseTo(crownY, 9);
  });

  // ADV3-22b and ADV3-22c pin the head row to the built iron helmet (Review C of run 13614).
  // The cavity and dome numbers come from the text of iron-helmet.ts, not from a copy in this file.
  const helmetNumbers = (source: string) => {
    const read = (name: 'CAV' | 'DOME') => {
      const match = new RegExp(
        `const ${name} = \\{ y: ([^,]+), rx: (-?[\\d.]+), ry: (-?[\\d.]+), rz: (-?[\\d.]+) \\}`,
      ).exec(source);
      expect(match, `iron-helmet.ts declares const ${name}`).not.toBeNull();
      return { y: match![1]!.trim(), rx: match![2]!, ry: match![3]!, rz: match![4]! };
    };
    return { cav: read('CAV'), dome: read('DOME') };
  };
  const headCellWants = (source: string) => {
    const { cav, dome } = helmetNumbers(source);
    const wall = (Number(dome.rx) - Number(cav.rx)).toFixed(3);
    return { radii: `radii ${cav.rx}, ${cav.ry}, ${cav.rz}`, wall: new RegExp(`wall(?: thickness)? ${wall.replace('.', '\\.')} m`) };
  };
  const headCellOf = () => readAnchorTable().find((row) => row.socket === 'head')!.fitShape;

  it('[adv] ADV3-22b the head fit shape names the iron helmet cavity radii and the wall thickness of iron-helmet.ts, and no longer claims a clearance range', () => {
    const source = readFileSync(resolve(ROOT, 'packs/riven-lands/assets/iron-helmet.ts'), 'utf8');
    const cell = headCellOf();
    const wants = headCellWants(source);
    expect(wants.radii).toBe('radii 0.138, 0.152, 0.156');
    expect(cell, 'cavity radii').toContain(wants.radii);
    expect(cell, 'wall thickness').toMatch(wants.wall);
    expect(cell).not.toContain('clears the sides by');
    expect(cell).not.toContain('0.006 to 0.022');
    // A mutation of a CAV or DOME number in a scratch copy of the source changes what the cell must say.
    const mutatedCav = source.replace(/(const CAV = \{ y: [^,]+, rx: )0\.138/, '$10.139');
    expect(mutatedCav).not.toBe(source);
    expect(cell, 'a CAV rx mutation fails the radii').not.toContain(headCellWants(mutatedCav).radii);
    const mutatedDome = source.replace(/(const DOME = \{ y: [^,]+, rx: )0\.16,/, '$10.17,');
    expect(mutatedDome).not.toBe(source);
    expect(cell, 'a DOME rx mutation fails the wall').not.toMatch(headCellWants(mutatedDome).wall);
  });

  it('[adv] ADV3-22c the head fit shape states the largest side gap, the hidden contact of the live check, and the crown rule of the iron helmet only', () => {
    const cell = headCellOf();
    expect(cell, 'largest side gap').toContain('0.008 m');
    expect(cell, 'hidden contact points').toContain('223 points');
    expect(cell, 'hidden contact depth').toContain('1.5 cm');
    expect(cell, 'crown rule of the iron helmet').toContain('iron helmet top within 0.005 m of the crown');
  });

  // ADV3-22d to ADV3-22f (run 13622) bind each remaining number of the head row to iron-helmet.ts or to
  // the live fit check. Without them, a DOME ry or rz change, a center change, a band change, or a crown
  // hole (a cavity top above the dome top, which the crest hides from FP-6b) passes every row.
  const HELMET_SOURCE = 'packs/riven-lands/assets/iron-helmet.ts';
  /** A number of the head cell, by a pattern with one capture group. */
  const cellNumber = (cell: string, pattern: RegExp, what: string): number => {
    const match = pattern.exec(cell);
    expect(match, `the head fit shape states ${what}`).not.toBeNull();
    return Number(match![1]);
  };
  /** The worn frame of iron-helmet.ts: its HC, and the worn y of a piece-frame y expression (`HC`, `HC + n`, `HC - n`). */
  const helmetFrame = (source: string, headY: number) => {
    const hc = /const HC = (-?[\d.]+);/.exec(source);
    expect(hc, 'iron-helmet.ts declares const HC').not.toBeNull();
    expect(source, 'equip.origin is the head center HC').toContain("equip: { slot: 'head', origin: [0, HC, 0]");
    const HC = Number(hc![1]);
    const worn = (expr: string): number => {
      const match = /^HC(?:\s*([+-])\s*([\d.]+))?$/.exec(expr);
      expect(match, `the y expression '${expr}' has the form HC, HC + n, or HC - n`).not.toBeNull();
      return headY + (match![1] === '-' ? -1 : 1) * Number(match![2] ?? 0);
    };
    return { HC, worn };
  };

  it('[adv] ADV3-22d the dome radii, the two centers, the dome top, the side gap, and the head center of the head fit shape equal iron-helmet.ts and the fit table', () => {
    const source = readFileSync(resolve(ROOT, HELMET_SOURCE), 'utf8');
    const cell = headCellOf();
    const fit = readFitTable();
    const headY = fit.rows.get('head center')!.y!;
    const radii = fit.rows.get('head radii')!;
    const { cav, dome } = helmetNumbers(source);
    const { worn } = helmetFrame(source, headY);
    // The head ellipsoid center of the cell is the `head center` row.
    expect(cellNumber(cell, /center at y (-?[\d.]+) m/, 'the head ellipsoid center')).toBeCloseTo(headY, 9);
    // The dome radii of the cell are DOME of the source.
    const domeText = /dome has radii (-?[\d.]+), (-?[\d.]+), (-?[\d.]+) m/.exec(cell);
    expect(domeText, 'the head fit shape states the dome radii').not.toBeNull();
    expect(domeText!.slice(1, 4).map(Number)).toEqual([Number(dome.rx), Number(dome.ry), Number(dome.rz)]);
    // The wall thickness of the cell is DOME.rx - CAV.rx, so its axis is X.
    expect(cell).toMatch(/\(wall thickness [\d.]+ m along X\)/);
    // Both centers: the worn y of DOME.y and of CAV.y.
    const centers = cellNumber(cell, /Both centers sit at y (-?[\d.]+) m/, 'the worn y of both centers');
    expect(worn(dome.y), 'the worn dome center').toBeCloseTo(centers, 9);
    expect(worn(cav.y), 'the worn cavity center').toBeCloseTo(centers, 9);
    // The dome top: the worn dome center plus DOME.ry, to the millimeter of the text.
    const domeTop = worn(dome.y) + Number(dome.ry);
    expect(Math.abs(cellNumber(cell, /The dome reaches y (-?[\d.]+) m/, 'the dome top') - domeTop), `the dome top ${domeTop}`).toBeLessThanOrEqual(0.0005);
    // The crown is closed in the source: the cavity top lies below the dome top.
    expect(worn(cav.y) + Number(cav.ry), 'the cavity top must lie below the dome top').toBeLessThan(domeTop);
    // The largest side gap: the larger of the X and Z gaps between the cavity and the head ellipsoid.
    const sideGap = Math.max(Number(cav.rx) - radii.x!, Number(cav.rz) - radii.z!);
    expect(cellNumber(cell, /largest side gap is (-?[\d.]+) m/, 'the largest side gap').toFixed(3)).toBe(sideGap.toFixed(3));
    // The departure from the Chibi Quest clearance names a real clearance, and the rule for other items stays.
    expect(cell).toContain('departs from the 0.01 m helmet clearance in `docs/equipment-fit.md`');
    expect(readFileSync(resolve(ROOT, 'docs/equipment-fit.md'), 'utf8')).toContain('the head ellipsoid + 0.01 m clearance');
    expect(cell).toContain('Other head items need not reach the crown.');
  });

  it('[adv] ADV3-22e the head fit shape states the live fit check of iron-helmet: the hidden contact count, its depth, the nearest distance, and the dome top', async () => {
    const cell = headCellOf();
    const def = ((await import(pathToFileURL(resolve(ROOT, HELMET_SOURCE)).href)) as { default: AssetDefinition }).default;
    const base = ((await import(pathToFileURL(resolve(ROOT, 'packs/riven-lands/assets/avatar-base.ts')).href)) as { default: AssetDefinition }).default;
    const r = await checkEquip({ name: 'iron-helmet', def }, base, { sockets: await rivenTable() });
    expect(r.ok, 'the live fit check of iron-helmet').toBe(true);
    const skin = r.contacts.find((c) => c.base === 'skin')!;
    const cm = (m: number) => (m * 100).toFixed(1);
    const hidden = /hidden contact at (\d+) points \(up to (-?[\d.]+) cm\)/.exec(cell);
    expect(hidden, 'the head fit shape states the hidden contact').not.toBeNull();
    expect(skin.hidden, 'the live hidden contact count').toBe(Number(hidden![1]));
    expect(cm(skin.hiddenDepth), 'the live hidden contact depth').toBe(hidden![2]);
    const nearest = /nearest distance of (-?[\d.]+) cm/.exec(cell);
    expect(nearest, 'the head fit shape states the nearest distance').not.toBeNull();
    expect(cm(skin.nearest), 'the live nearest distance').toBe(nearest![1]);
    expect(skin.hidden > 0 && skin.nearest < 0, 'the built skin enters the wall').toBe(true);
    expect(cell).toContain('The built skin enters the wall');
    // bounds.max is rounded to the millimeter, as the text is.
    expect(Math.abs(r.bounds.max[1] - cellNumber(cell, /The dome reaches y (-?[\d.]+) m/, 'the dome top')), `the live top ${r.bounds.max[1]}`).toBeLessThanOrEqual(0.0005);
  }, LONG);

  it('[adv] ADV3-22f the worn iron helmet has no hole in its crown: each vertical line beside the crest meets the shell (FP-6b reads only the top, which the crest holds)', async () => {
    const source = readFileSync(resolve(ROOT, HELMET_SOURCE), 'utf8');
    const def = ((await import(pathToFileURL(resolve(ROOT, HELMET_SOURCE)).href)) as { default: AssetDefinition }).default;
    const { HC } = helmetFrame(source, 0);
    const solidOn = (dist: (x: number, y: number, z: number) => number, x: number, z: number): boolean => {
      for (let y = HC; y <= HC + 0.25; y += 0.0005) if (dist(x, y, z) < 0) return true;
      return false;
    };
    // Lines at 0.03 m and 0.06 m from the axis, every 45 degrees; the crest is about 0.026 m wide.
    const lines: [number, number][] = [];
    for (const r of [0.03, 0.06]) for (let deg = 0; deg < 360; deg += 45) lines.push([r * Math.sin((deg * Math.PI) / 180), r * Math.cos((deg * Math.PI) / 180)]);
    const bodies = (await collectBodies(def)).pending;
    expect(bodies.map((b) => b.name)).toEqual(['iron']);
    const open = lines.filter(([x, z]) => !solidOn(bodies[0]!.shape.dist, x, z));
    expect(open, 'the crown lines with no shell').toEqual([]);
    // Control: the same scan finds the hole of a dome whose cavity top (ry 0.17) lies above the dome top.
    const { cav, dome } = helmetNumbers(source);
    const outer = sdf.ellipsoid([Number(dome.rx), Number(dome.ry), Number(dome.rz)]).at(0, HC, 0);
    const holed = outer.subtract(sdf.ellipsoid([Number(cav.rx), 0.17, Number(cav.rz)]).at(0, HC, 0));
    expect(lines.filter(([x, z]) => !solidOn(holed.dist, x, z)).length, 'the control finds the hole').toBeGreaterThan(0);
  }, LONG);

  it('[adv] ADV3-23 the hand scales are 1 and the exact 1/0.72; 1.40 and the chibi 1/0.45 fail each hand socket; 1 and 1/0.72 pass', async () => {
    const riven = await rivenTable();
    for (const name of HAND_SOCKETS) {
      expect(riven.sockets[name]!.scales[0]).toBe(1);
      expect(riven.sockets[name]!.scales[1]).toBe(1 / 0.72);
      const eq = DECLARATION[name]!;
      expect(thrown(() => validateEquip({ ...eq, fitScale: 1.4 }, ['body'], riven)), `${name} 1.40`).toContain('Allowed: 1, 1.3889.');
      expect(thrown(() => validateEquip({ ...eq, fitScale: 1 / 0.45 }, ['body'], riven)), `${name} 1/0.45`).not.toBeNull();
      expect(thrown(() => validateEquip({ ...eq, fitScale: 1 }, ['body'], riven)), `${name} 1`).toBeNull();
      expect(thrown(() => validateEquip({ ...eq, fitScale: 1 / 0.72 }, ['body'], riven)), `${name} 1/0.72`).toBeNull();
    }
  });
});

// ============================================================================= fit proof pieces

describe('adversarial: the fit proof pieces use the Riven scales', () => {
  async function piece(name: string): Promise<AssetDefinition> {
    return ((await import(pathToFileURL(resolve(ROOT, `packs/riven-lands/assets/${name}.ts`)).href)) as { default: AssetDefinition }).default;
  }

  it('[adv] ADV3-24 leather-armor declares the chest scale 1.25 exactly; the Riven table accepts it and the chibi table refuses it', async () => {
    const riven = await rivenTable();
    const eq = (await piece('leather-armor')).equip!;
    expect(eq.slot).toBe('chest');
    expect(Object.is(eq.fitScale, 1.25), `fitScale ${eq.fitScale}`).toBe(true);
    expect(eq.fitScale).toBe(riven.sockets.chest!.scales[0]);
    expect(thrown(() => validateEquip(eq, ['body'], riven))).toBeNull();
    expect(thrown(() => validateEquip(eq, ['body']))).toContain('fitScale 1.25 is not in the fit contract');
  });

  it('[adv] ADV3-25 iron-helmet declares the head scale 1 (or none), and 1.25 on the same declaration fails the Riven head', async () => {
    const riven = await rivenTable();
    const eq = (await piece('iron-helmet')).equip!;
    expect(eq.slot).toBe('head');
    expect(eq.fitScale ?? 1).toBe(1);
    expect(thrown(() => validateEquip(eq, ['body'], riven))).toBeNull();
    expect(thrown(() => validateEquip({ ...eq, fitScale: 1.25 }, ['body'], riven))).toContain('Allowed: 1.');
  });
});

// ============================================================================= portParity

type Clips = Record<string, boolean | undefined>;
interface Rig {
  bodies?: Record<string, string | undefined>;
  bones?: Record<string, string | undefined> | null;
  joints?: Record<string, [number, number, number]>;
  size?: number;
  clips?: Clips;
  variants?: Record<string, Record<string, string>>;
  presets?: Record<string, Record<string, string>>;
  equip?: Partial<EquipDeclaration>;
}

/** A small asset with only the facts that portParity reads. */
function rig(spec: Rig = {}): AssetDefinition {
  const bodies = spec.bodies ?? { skin: undefined, hair: undefined };
  const bones = spec.bones === undefined ? { hips: undefined, head: 'hips', 'hand.L': 'hips' } : spec.bones;
  return defineAsset({
    name: 'fixture',
    texture: false,
    ...(spec.variants ? { variants: spec.variants } : {}),
    ...(spec.presets ? { presets: spec.presets } : {}),
    ...(spec.equip ? { equip: spec.equip as EquipDeclaration } : {}),
    build(k) {
      for (const [name, bone] of Object.entries(bodies)) k.body(name, sdf.sphere(spec.size ?? 0.1), bone === undefined ? {} : { bone });
      if (bones)
        k.skeleton(
          Object.fromEntries(
            Object.entries(bones).map(([name, parent], i) => [name, { ...(parent ? { parent } : {}), at: spec.joints?.[name] ?? ([0, 0.1 * i, 0] as [number, number, number]) }]),
          ),
        );
      for (const [name, loop] of Object.entries(spec.clips ?? {})) k.animation(name, { duration: 1, ...(loop === undefined ? {} : { loop }), pose: () => ({}) });
    },
  });
}

const BASE: Rig = {
  bodies: { skin: undefined, hair: undefined, sword: 'hand.R' },
  bones: { hips: undefined, head: 'hips', 'hand.L': 'hips', 'hand.R': 'hips' },
  clips: { idle: true, walk: true, attack: false },
  variants: { eyes: { brown: '#6e4020', blue: '#2f6aa8' }, cloth: { sky: '#88aadd', moss: '#557733' } },
  presets: { royal: { eyes: 'blue', cloth: 'sky' }, warden: { eyes: 'brown', cloth: 'moss' } },
  equip: { slot: 'offhand', hold: 'shield' },
};
const port = (change: Rig, allowed: PortAllowed = {}, base: Rig = BASE) => portParity(rig(base), rig({ ...base, ...change }), allowed);

describe('adversarial: portParity and the transfer table of PORTING.md', () => {
  it('[adv] ADV3-26 the control: the base against itself gives no difference', async () => {
    expect((await port({})).differences).toEqual([]);
  });

  // Each `unchanged` row of the transfer table must be a difference that portParity reports.
  const UNCHANGED_CASES: readonly [string, Rig][] = [
    ['bone names', { bones: { hips: undefined, head: 'hips', 'hand.L': 'hips', 'hand.Right': 'hips' } }],
    ['clip names', { clips: { idle: true, walk: true, strike: false } }],
    ['loop flags', { clips: { idle: true, walk: false, attack: false } }],
    ['option names', { variants: { eyes: { brown: '#6e4020', blue: '#2f6aa8', green: '#3d7a35' }, cloth: BASE.variants!.cloth! } }],
    ['preset names', { presets: { royal: BASE.presets!.royal!, keeper: BASE.presets!.warden! } }],
    ['equip slot', { equip: { slot: 'chest' } }],
    ['sockets', { equip: { slot: 'offhand' } }],
  ];
  it('[adv] ADV3-27 the unchanged rows of the transfer table are the 7 cases of this row (row names exact)', () => {
    const doc = readFileSync(resolve(ROOT, 'packs/riven-lands/PORTING.md'), 'utf8');
    const section = doc.split(/^## /m).find((part) => part.startsWith('Transfer table'))!;
    const rows = section
      .split('\n')
      .filter((line) => line.startsWith('|'))
      .slice(2)
      .map((line) => line.split('|').map((cell) => cell.trim()));
    const unchanged = rows.filter((cells) => cells[2] === 'unchanged').map((cells) => cells[1]);
    expect(unchanged.length, 'transfer_unchanged').toBe(7);
    expect([...unchanged].sort()).toEqual(UNCHANGED_CASES.map(([name]) => name).sort());
    expect(rows.length, 'transfer_rows').toBe(14);
  });

  it.each(UNCHANGED_CASES.filter(([name]) => name !== 'sockets'))('[adv] ADV3-28 a change of the unchanged item "%s" is a difference with an empty allowance', async (_name, change) => {
    expect((await port(change)).differences.length).toBeGreaterThan(0);
  });

  it.fails('[adv][defect ADV3-F1] ADV3-29 a port that drops hold: shield moves the piece from the shield socket to grip.L, and portParity must report it (transfer row "sockets | unchanged")', async () => {
    const result = await port({ equip: { slot: 'offhand' } });
    expect(result.differences.length, `differences ${JSON.stringify(result.differences)}`).toBeGreaterThan(0);
  });

  it('[adv] ADV3-30 the new build items (sizes, joints, palette) are not differences', async () => {
    const changes: Rig[] = [
      { size: 0.16 },
      { joints: { hips: [0, 0.8, 0], head: [0, 1.3, -0.01], 'hand.L': [0.2, 0.76, 0.03], 'hand.R': [-0.2, 0.76, 0.03] } },
      { variants: { eyes: { brown: '#5a4a3a', blue: '#4a5a6a' }, cloth: { sky: '#6a7a8a', moss: '#4a5a3a' } } },
    ];
    for (const change of changes) expect((await port(change)).differences).toEqual([]);
  });

  it('[adv] ADV3-31 a hidden extra bone cannot hide behind the wrong list, and an unused allowance stays visible', async () => {
    const extra = { bones: { ...BASE.bones!, plume: 'head' } };
    const wrongList = await port(extra, { omitBones: ['plume'] });
    expect(wrongList.differences).toContain("bone 'plume' is extra in the port");
    expect(wrongList.differences).toContain("allowance omitBones 'plume' matches no difference");
    const bodyList = await port(extra, { extraBodies: ['plume'] });
    expect(bodyList.differences).toContain("bone 'plume' is extra in the port");
    expect((await port(extra, { extraBones: ['plume'] })).differences).toEqual([]);
  });

  it('[adv] ADV3-32 a changed loop flag cannot be allowed by an extraClips or omitClips entry', async () => {
    const changed = { clips: { idle: true, walk: true, attack: true } };
    const result = await port(changed, { extraClips: ['attack'], omitClips: ['attack'] });
    expect(result.differences).toContain("clip 'attack' loop flag is true in the port and false in the source");
  });

  it.fails('[adv][defect ADV3-F2] ADV3-33 a slot map that folds two source slots into one port slot hides a dropped slot, and portParity must report it', async () => {
    const source: Rig = {
      ...BASE,
      variants: { eyes: BASE.variants!.eyes!, cloth: BASE.variants!.cloth!, clothing: BASE.variants!.cloth! },
      presets: { royal: { eyes: 'blue', cloth: 'sky', clothing: 'sky' }, warden: { eyes: 'brown', cloth: 'moss', clothing: 'moss' } },
    };
    // The port has one slot `cloth`. The source slots `cloth` and `clothing` both land on it.
    const result = await portParity(rig(source), rig(BASE), { slotMap: { clothing: 'cloth' } });
    expect(result.differences.length, `differences ${JSON.stringify(result.differences)}`).toBeGreaterThan(0);
  });

  it.fails('[adv][defect ADV3-F3] ADV3-34 a slot named constructor gives no false difference when a slot map is present', async () => {
    const woods = { oak: '#775533', ash: '#999988' };
    const source: Rig = {
      ...BASE,
      variants: { ...BASE.variants!, constructor: woods },
      presets: { royal: { ...BASE.presets!.royal!, constructor: 'oak' }, warden: { ...BASE.presets!.warden!, constructor: 'ash' } },
    };
    const renamed: Rig = {
      ...source,
      variants: { eyes: BASE.variants!.eyes!, outfit: BASE.variants!.cloth!, constructor: woods },
      presets: { royal: { eyes: 'blue', outfit: 'sky', constructor: 'oak' }, warden: { eyes: 'brown', outfit: 'moss', constructor: 'ash' } },
    };
    const result = await portParity(rig(source), rig(renamed), { slotMap: { cloth: 'outfit' } });
    expect(result.differences).toEqual([]);
  });

  it('[adv] ADV3-35 the symbols that PORTING.md names for the routes are real exports', async () => {
    const kind = (await import(pathToFileURL(resolve(ROOT, 'packs/riven-lands/assets/parts/humanoid-kind.ts')).href)) as Record<string, unknown>;
    const swell = (await import(pathToFileURL(resolve(ROOT, 'assets/parts/head-swell.ts')).href)) as Record<string, unknown>;
    expect(typeof kind.rivenHumanoid).toBe('function');
    for (const name of ['headSwell', 'stretch', 'legStretch', 'headSwellPoint', 'stretchPoint']) expect(typeof swell[name], name).toBe('function');
    const helper = (await import('./helpers/port-parity.js')) as Record<string, unknown>;
    expect(typeof helper.portParity).toBe('function');
  });
});
