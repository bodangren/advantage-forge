import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { collectBodies } from '../src/asset.js';
import type { AssetDefinition } from '../src/asset.js';
import { BASE_JOINTS, SOCKETS, validateEquip } from '../src/equip.js';
import type { EquipDeclaration, SocketTable } from '../src/equip.js';
import { sdf } from '../src/index.js';
import {
  ANCHORS_HEADING,
  ANCHOR_HEADER,
  FIT_PATH,
  RATIO_TOKEN,
  RATIO_VALUE,
  SOCKET_NAMES,
  anchorBoneErrors,
  anchorTextErrors,
  chibiScaleErrors,
  directErrors,
  displayScaleErrors,
  expectedDisplayScales,
  parseAnchorTable,
  readAnchorTable,
  renderAnchorSection,
  renderAnchorTable,
  rowErrors,
  shieldClearances,
  shieldReasonErrors,
  socketSetErrors,
  textCellErrors,
  validFixtureCells,
  wornScaleErrors,
} from './helpers/riven-fit-anchors.js';
import type { AnchorRow, FixtureCells, RivenLike } from './helpers/riven-fit-anchors.js';
import { parseFitTable, rangeErrors, readFitTable } from './helpers/riven-fit-table.js';

// Phase 3 Task 2, Red: the display scale and anchor table of packs/riven-lands/fit.md (spec FR-4,
// strategy section 6.6, rules A1 to A9). The tags of the row titles:
//   [real]     the real fit.md: it fails at Red with `no anchor table` (the file has no such table
//              yet) and passes at Green.
//   [guard]    the base rows of fit.md against RIVEN, sockets.ts, and the built base: they pass at
//              Red and at Green.
//   [fixture]  the helper on text that the test builds: it passes at Red and at Green.
// Each [real] row reads the table first, so a missing table is the first failure. No row reads a
// missing file in a `beforeAll`: each row loads its own sources.

const ROOT = resolve(import.meta.dirname, '..');
const SOCKETS_PATH = 'packs/riven-lands/sockets.ts';
const KIND_PATH = 'packs/riven-lands/assets/parts/humanoid-kind.ts';
const BASE_PATH = 'packs/riven-lands/assets/avatar-base.ts';
const LONG = 300_000;
const CONTRACT = 'contract: ';
const MISSING_SOURCE = 'missing source: ';

type Vec = readonly number[];

// ----------------------------------------------------------------------------- sources

let tablePromise: Promise<SocketTable> | undefined;
function rivenTable(): Promise<SocketTable> {
  if (!existsSync(resolve(ROOT, SOCKETS_PATH))) throw new Error(`${MISSING_SOURCE}${SOCKETS_PATH}`);
  tablePromise ??= import(pathToFileURL(resolve(ROOT, SOCKETS_PATH)).href).then((mod: { default: SocketTable }) => mod.default);
  return tablePromise;
}

let rivenPromise: Promise<RivenLike> | undefined;
function rivenKind(): Promise<RivenLike> {
  if (!existsSync(resolve(ROOT, KIND_PATH))) throw new Error(`${MISSING_SOURCE}${KIND_PATH}`);
  rivenPromise ??= import(pathToFileURL(resolve(ROOT, KIND_PATH)).href).then((mod: { RIVEN: RivenLike }) => mod.RIVEN);
  return rivenPromise;
}

let collectedPromise: Promise<Awaited<ReturnType<typeof collectBodies>>> | undefined;
function rivenCollected(): Promise<Awaited<ReturnType<typeof collectBodies>>> {
  if (!existsSync(resolve(ROOT, BASE_PATH))) throw new Error(`${MISSING_SOURCE}${BASE_PATH}`);
  collectedPromise ??= import(pathToFileURL(resolve(ROOT, BASE_PATH)).href).then((mod: { default: AssetDefinition }) => collectBodies(mod.default));
  return collectedPromise;
}

const fitText = (): string => readFileSync(resolve(ROOT, FIT_PATH), 'utf8');
const closeTo = (a: Vec, b: Vec, tolerance: number): boolean => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]!) <= tolerance);

/** The row of a socket, or a labeled failure. */
function rowOf(rows: readonly AnchorRow[], socket: string): AnchorRow {
  const row = rows.find((r) => r.socket === socket);
  if (!row) throw new Error(`${CONTRACT}anchor row "${socket}" is missing`);
  return row;
}

/** The declaration that uses a socket, for `validateEquip`. */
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

/** Each backticked path in a text that does not exist (the A11 scan of the strategy). */
function driftCandidates(text: string, exists: (path: string) => boolean): string[] {
  const out = new Set<string>();
  for (const match of text.matchAll(/`([^`]*)`/g)) {
    const token = match[1]!;
    if (/^[A-Za-z0-9_.-]+\/([A-Za-z0-9_./-]+)?$/.test(token) && !/^[0-9.]+\/[0-9.]+$/.test(token) && !exists(token)) out.add(token);
  }
  return [...out].sort();
}

/** The joints of BASE_JOINTS and the fit.md row of each (strategy section 6.4). */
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

// ============================================================================= real rows

describe('riven fit anchors: the real fit.md', () => {
  it('[real] AN-1 the real fit.md has the heading, the header, and 11 data rows', () => {
    const rows = readAnchorTable();
    expect(rows.length, `${CONTRACT}anchor_row_count`).toBe(11);
    const lines = fitText().replace(/\r\n/g, '\n').split('\n');
    expect(lines.filter((line) => line.trim() === ANCHORS_HEADING).length, `${CONTRACT}heading_count`).toBe(1);
    expect(lines.some((line) => line.trim() === `| ${ANCHOR_HEADER.join(' | ')} |`), `${CONTRACT}the header line`).toBe(true);
  });

  it('[real] AN-2 the row names equal the keys of SOCKETS (count 11 first)', () => {
    const rows = readAnchorTable();
    expect(SOCKET_NAMES.length, `${CONTRACT}socket_count`).toBe(11);
    expect(rows.length, `${CONTRACT}anchor_row_count`).toBe(11);
    expect(rows.map((r) => r.socket).sort()).toEqual([...SOCKET_NAMES].sort());
    expect(socketSetErrors(rows), `${CONTRACT}socket set`).toEqual([]);
  });

  it.each(SOCKET_NAMES.map((n) => [n]))('[real] AN-3 the anchor bone of %s equals the bone of sockets.ts', async (name) => {
    const rows = readAnchorTable();
    const table = await rivenTable();
    expect(anchorBoneErrors(rowOf(rows, name), table), `${CONTRACT}anchor bone of ${name}`).toEqual([]);
  });

  it.each(SOCKET_NAMES.map((n) => [n]))('[real] AN-4 the worn scales of %s equal the scales of sockets.ts, and a hand row holds the token', async (name) => {
    const rows = readAnchorTable();
    const table = await rivenTable();
    const row = rowOf(rows, name);
    expect(row.wornScales.length, `${CONTRACT}worn scale count of ${name}`).toBeGreaterThan(0);
    expect(wornScaleErrors(row, table), `${CONTRACT}worn scales of ${name}`).toEqual([]);
    if (name === 'grip.R' || name === 'grip.L' || name === 'shield') {
      expect(row.wornScales.map((i) => i.raw), `${CONTRACT}the hand fit is the token`).toEqual(['1', RATIO_TOKEN]);
    }
  });

  it.each(SOCKET_NAMES.map((n) => [n]))('[real] AN-5 the display scale of %s is the class factor of the chibi scales', (name) => {
    const rows = readAnchorTable();
    const row = rowOf(rows, name);
    expect(row.displayScale.length, `${CONTRACT}display scale count of ${name}`).toBeGreaterThan(0);
    expect(displayScaleErrors(row), `${CONTRACT}display scale of ${name}`).toEqual([]);
  });

  it.each(SOCKET_NAMES.map((n) => [n]))('[real] AN-6 the classes, the fit shape, and the measured reason of %s are not empty', (name) => {
    const rows = readAnchorTable();
    expect(textCellErrors(rowOf(rows, name)), `${CONTRACT}text cells of ${name}`).toEqual([]);
  });

  it.each(SOCKET_NAMES.map((n) => [n]))('[real] AN-7 validateEquip with the Riven table passes each worn scale of %s', async (name) => {
    const rows = readAnchorTable();
    const table = await rivenTable();
    const row = rowOf(rows, name);
    expect(row.wornScales.length, `${CONTRACT}worn scale count of ${name}`).toBeGreaterThan(0);
    for (const item of row.wornScales) {
      const eq: EquipDeclaration = { ...DECLARATION[name]!, fitScale: item.value };
      expect(() => validateEquip(eq, ['body'], table), `${CONTRACT}${name} fitScale ${item.raw}`).not.toThrow();
    }
  });

  it('[real] AN-8 the shield reason holds the ground clearance and the chin clearance, each within 0.005 m of the measure and above its limit', async () => {
    const rows = readAnchorTable();
    const table = await rivenTable();
    const row = rowOf(rows, 'shield');
    expect(shieldReasonErrors(row, shieldClearances(table.sockets.shield!.at, readFitTable())), `${CONTRACT}shield reason`).toEqual([]);
  });

  it('[real] AN-9 no worn scale list holds 2 or 1/0.45 (count 11 rows first)', () => {
    const rows = readAnchorTable();
    expect(rows.length, `${CONTRACT}anchor_row_count`).toBe(11);
    for (const row of rows) expect(chibiScaleErrors(row), `${CONTRACT}chibi scale in ${row.socket}`).toEqual([]);
  });

  it('[real] AN-A11 every backticked path of fit.md exists (the anchors table first)', () => {
    readAnchorTable();
    expect(driftCandidates(fitText(), (p) => existsSync(resolve(ROOT, p))), `${CONTRACT}DRIFT candidate`).toEqual([]);
  });
});

// ============================================================================= guards (hold at Red)

describe('riven fit anchors: the base rows against sockets.ts, RIVEN, and the built base', () => {
  it.each(Object.entries(JOINT_ROW))('[guard] AN-G1 the joint %s of sockets.ts equals the fit.md row %s and the built skeleton within 1e-6 m', async (bone, rowName) => {
    const table = await rivenTable();
    const fit = readFitTable();
    const { skeleton } = await rivenCollected();
    const row = fit.rows.get(rowName)!;
    const want = [row.x as number, row.y as number, row.z as number];
    const joint = table.joints[bone]!;
    expect(closeTo(joint, want, 1e-6), `${bone} ${JSON.stringify(joint)} vs fit.md '${rowName}' ${JSON.stringify(want)}`).toBe(true);
    expect(closeTo(joint, skeleton![bone]!.at, 1e-6), `${bone} vs the skeleton ${JSON.stringify(skeleton![bone]!.at)}`).toBe(true);
  }, LONG);

  it('[guard] AN-G1 the joint key set of sockets.ts equals the keys of BASE_JOINTS (count 9)', async () => {
    const table = await rivenTable();
    expect(Object.keys(BASE_JOINTS).length).toBe(9);
    expect(Object.keys(table.joints).sort()).toEqual(Object.keys(BASE_JOINTS).sort());
  });

  it('[guard] AN-G2 the head radii, the hip joint, the ankle joint, and the torso profile of RIVEN equal the fit.md rows within 1e-6 m', async () => {
    const riven = await rivenKind();
    expect(directErrors(riven, readFitTable())).toEqual([]);
  });

  it('[guard] AN-G2 the built skeleton joints leg.L and foot.L equal the hip and ankle rows of fit.md within 1e-6 m', async () => {
    const { skeleton } = await rivenCollected();
    const fit = readFitTable();
    for (const [bone, rowName] of [['leg.L', 'hip'], ['foot.L', 'ankle']] as const) {
      const row = fit.rows.get(rowName)!;
      expect(closeTo(skeleton![bone]!.at, [row.x as number, row.y as number, row.z as number], 1e-6), `${bone} vs fit.md '${rowName}'`).toBe(true);
    }
  }, LONG);

  it('[guard] AN-G2 the built crown by sdf.raycast on the skin body equals the fit.md crown within 1e-4', async () => {
    const collected = await rivenCollected();
    const skin = collected.pending.find((body) => body.name === 'skin');
    expect(skin, 'the base has a body named skin').toBeDefined();
    const hit = sdf.raycast(skin!.shape, [0, 2.5, 0], [0, -1, 0]);
    expect(hit, 'the ray hits the skin').not.toBeNull();
    expect(Math.abs(hit![1] - (readFitTable().rows.get('crown')!.y as number))).toBeLessThanOrEqual(1e-4);
  }, LONG);

  // A fit.md that changes one head radius inside the range fails the direct comparison, and the
  // range check does not see it (strategy AN-G3).
  const RADIUS_EDITS: readonly [string, string, string, string][] = [
    ['x', 'head radii', '| head radii | 0.13 | 0.16 | 0.15 |', '| head radii | 0.14 | 0.16 | 0.15 |'],
    ['z', 'head radii', '| head radii | 0.13 | 0.16 | 0.15 |', '| head radii | 0.13 | 0.16 | 0.14 |'],
  ];
  it.each(RADIUS_EDITS)('[guard] AN-G3 a fit.md with the head radius %s changed inside the range fails the direct comparison and names the radius', async (axis, _row, from, to) => {
    const riven = await rivenKind();
    const text = fitText();
    expect(text.includes(from), `the fit.md row "${from}" is the Phase 1 row`).toBe(true);
    const edited = parseFitTable(text.replace(from, to));
    expect(rangeErrors(edited), 'the range check still passes').toEqual([]);
    const errors = directErrors(riven, edited);
    expect(errors.length, 'one radius differs').toBe(1);
    expect(errors[0], 'the message names the radius').toMatch(new RegExp(`^head radius ${axis}: RIVEN `));
  });

  it('[guard] AN-G3 a fit.md with the head radius y and the head center y changed together (the crown stays) fails the direct comparison and names the radius', async () => {
    const riven = await rivenKind();
    const text = fitText();
    const centerFrom = '| head center | 0 | 1.44 | 0 |';
    const radiiFrom = '| head radii | 0.13 | 0.16 | 0.15 |';
    expect(text.includes(centerFrom) && text.includes(radiiFrom), 'the Phase 1 rows exist').toBe(true);
    const edited = parseFitTable(text.replace(centerFrom, '| head center | 0 | 1.445 | 0 |').replace(radiiFrom, '| head radii | 0.13 | 0.155 | 0.15 |'));
    expect(rangeErrors(edited), 'the range check still passes').toEqual([]);
    const errors = directErrors(riven, edited);
    expect(errors.some((e) => e.startsWith('head radius y: RIVEN ')), 'the message names the radius y').toBe(true);
  });
});

// ============================================================================= fixtures (hold at Red)

/** The tables and the fit rows that every fixture uses: the real sockets.ts and the real base rows. */
async function context() {
  const table = await rivenTable();
  const fit = readFitTable();
  return { table, fit, cells: validFixtureCells(table, fit) };
}

const withCell = (cells: readonly FixtureCells[], socket: string, field: keyof FixtureCells, value: string): FixtureCells[] =>
  cells.map((c) => (c.socket === socket ? { ...c, [field]: value } : c));

describe('riven fit anchors: the helper on fixture text', () => {
  it('[fixture] AN-F1 a complete valid table passes every rule', async () => {
    const { table, fit, cells } = await context();
    expect(cells.length, `${CONTRACT}fixture_rows`).toBe(11);
    expect(anchorTextErrors(renderAnchorSection(cells), table, fit)).toEqual([]);
  });

  it('[fixture] AN-F1 the valid table gives a hand row with the token and the armor display scale 1.25, 1', async () => {
    const { table, fit, cells } = await context();
    const rows = parseAnchorTable(renderAnchorSection(cells));
    expect(rowOf(rows, 'grip.R').wornScales.map((i) => i.raw)).toEqual(['1', RATIO_TOKEN]);
    expect(rowOf(rows, 'grip.R').wornScales[1]!.value).toBe(RATIO_VALUE);
    expect(rowOf(rows, 'chest').displayScale.map((i) => i.value)).toEqual([1.25, 1]);
    expect(rowOf(rows, 'head').displayScale.map((i) => i.value)).toEqual([1]);
    for (const row of rows) expect(rowErrors(row, table, fit), `row ${row.socket}`).toEqual([]);
  });

  it('[fixture] AN-F2 rows in a shuffled order and in a reversed order parse to the same values', () => {
    const cells: FixtureCells[] = SOCKET_NAMES.map((name, i) => ({
      socket: name,
      classes: `classes ${i}`,
      displayScale: `1.${i + 10}`,
      fitShape: `shape ${i}`,
      anchorBone: `bone${i}`,
      wornScales: `1.${i + 1}${i + 2}, ${i + 2}`,
      measuredReason: `reason ${i}`,
    }));
    expect(new Set(cells.map((c) => c.wornScales)).size, `${CONTRACT}distinct_numbers`).toBe(11);
    const key = (rows: AnchorRow[]) => Object.fromEntries(rows.map((r) => [r.socket, r]));
    const plain = key(parseAnchorTable(renderAnchorSection(cells)));
    const reversed = key(parseAnchorTable(renderAnchorSection([...cells].reverse())));
    const shuffled = key(parseAnchorTable(renderAnchorSection(cells.map((_, i) => cells[(i * 7 + 3) % cells.length]!))));
    expect(reversed).toEqual(plain);
    expect(shuffled).toEqual(plain);
    expect(plain.chest!.wornScales.map((i) => i.value)).toEqual([1.34, 4]);
  });

  it('[fixture] AN-F3 a CRLF copy gives the same parse as the LF text', async () => {
    const { cells } = await context();
    const lf = parseAnchorTable(renderAnchorSection(cells));
    const crlf = parseAnchorTable(renderAnchorSection(cells, '\r\n'));
    expect(crlf.length).toBe(11);
    expect(crlf).toEqual(lf);
  });

  it('[fixture] AN-F4 prose, a fenced decoy table, a fenced heading, and a table before the heading do not change the result', async () => {
    const { table, fit, cells } = await context();
    const decoy = withCell(cells, 'chest', 'anchorBone', 'decoy-bone');
    const section = renderAnchorTable(cells);
    const text = [
      renderAnchorTable(decoy),
      '',
      '```',
      ANCHORS_HEADING,
      renderAnchorTable(decoy),
      '```',
      '',
      ANCHORS_HEADING,
      '',
      'Prose between the heading and the table.',
      '',
      '~~~',
      renderAnchorTable(decoy),
      '~~~',
      '',
      section,
      '',
      '## Next section',
      '',
      renderAnchorTable(decoy),
      '',
    ].join('\n');
    expect(parseAnchorTable(text)).toEqual(parseAnchorTable(renderAnchorSection(cells)));
    expect(anchorTextErrors(text, table, fit)).toEqual([]);
  });

  it('[fixture] AN-F4 a table after the next heading, and a heading that sits only in a fence, give no anchor table', async () => {
    const { cells } = await context();
    const afterHeading = [ANCHORS_HEADING, '', 'Prose.', '', '## Other', '', renderAnchorTable(cells), ''].join('\n');
    expect(() => parseAnchorTable(afterHeading)).toThrow(/^no anchor table/);
    const fenced = ['```', ANCHORS_HEADING, renderAnchorTable(cells), '```', ''].join('\n');
    expect(() => parseAnchorTable(fenced)).toThrow(/^no anchor table/);
    expect(() => parseAnchorTable('# Riven Lands equipment fit\n\nThe stub text.\n')).toThrow(/^no anchor table: missing exact heading line/);
  });

  it('[fixture] AN-F5 a missing row, an unknown row halo, and a duplicate row each fail and name the socket', async () => {
    const { table, fit, cells } = await context();
    const missing = anchorTextErrors(renderAnchorSection(cells.filter((c) => c.socket !== 'chest')), table, fit);
    expect(missing.some((e) => e.includes('"chest"') && e.includes('missing row')), `missing: ${missing.join(' | ')}`).toBe(true);
    const unknown = anchorTextErrors(renderAnchorSection([...cells, { ...cells[0]!, socket: 'halo' }]), table, fit);
    expect(unknown.some((e) => e.includes('"halo"') && e.includes('not a socket')), `unknown: ${unknown.join(' | ')}`).toBe(true);
    const duplicate = anchorTextErrors(renderAnchorSection([...cells, cells.find((c) => c.socket === 'head')!]), table, fit);
    expect(duplicate.some((e) => e.includes('"head"') && e.includes('duplicate')), `duplicate: ${duplicate.join(' | ')}`).toBe(true);
  });

  it('[fixture] AN-F5 a table with a header and no data rows lists all 11 sockets as missing (count first)', () => {
    const text = [ANCHORS_HEADING, '', renderAnchorTable([]), ''].join('\n');
    const rows = parseAnchorTable(text);
    expect(rows.length, `${CONTRACT}anchor_row_count`).toBe(0);
    expect(socketSetErrors(rows).length, `${CONTRACT}missing_count`).toBe(11);
  });

  it('[fixture] AN-F6 a header with a missing column, a swapped column, or a 6-cell data row fails and names the table', async () => {
    const { table, fit, cells } = await context();
    const missing = anchorTextErrors([ANCHORS_HEADING, '', renderAnchorTable(cells, ANCHOR_HEADER.filter((h) => h !== 'Classes')), ''].join('\n'), table, fit);
    expect(missing.length).toBe(1);
    expect(missing[0]).toMatch(/^anchor table: header must be /);
    const swapped = [...ANCHOR_HEADER];
    [swapped[1], swapped[2]] = [swapped[2]!, swapped[1]!];
    const swappedErrors = anchorTextErrors([ANCHORS_HEADING, '', renderAnchorTable(cells, swapped), ''].join('\n'), table, fit);
    expect(swappedErrors[0]).toMatch(/^anchor table: header must be /);
    const short = renderAnchorSection(cells).split('\n').map((line) => (line.startsWith('| `chest`') ? '| `chest` | classes | 1.25, 1 | shape | chest | 1.25, 1 |' : line)).join('\n');
    const shortErrors = anchorTextErrors(short, table, fit);
    expect(shortErrors.length).toBe(1);
    expect(shortErrors[0]).toMatch(/^anchor table: row "chest" has 6 cells/);
  });

  it('[fixture] AN-F6 a table without the separator line fails and names the table', () => {
    const text = [ANCHORS_HEADING, '', `| ${ANCHOR_HEADER.join(' | ')} |`, '| `head` | a | 1 | b | head | 1 | c |', ''].join('\n');
    expect(() => parseAnchorTable(text)).toThrow(/^anchor table: missing separator line/);
  });

  const BAD_LIST_CELLS: readonly [string, string, string][] = [
    ['a decimal comma', 'chest', '1,25'],
    ['a unit suffix', 'chest', '1.25x'],
    ['an empty cell', 'chest', ''],
    ['a lone dash', 'chest', '-'],
    ['the ratio written 1/0.45', 'grip.L', '1, 1/0.45'],
    ['a plus sign', 'chest', '+1.25, 1'],
    ['a missing space after the comma', 'chest', '1.25,1'],
  ];
  it.each(BAD_LIST_CELLS)('[fixture] AN-F7 %s in Worn scales fails and names the socket and the column', async (_name, socket, cell) => {
    const { table, fit, cells } = await context();
    const errors = anchorTextErrors(renderAnchorSection(withCell(cells, socket, 'wornScales', cell)), table, fit);
    expect(errors.length, `errors: ${errors.join(' | ')}`).toBeGreaterThan(0);
    expect(errors.some((e) => e.includes(`"${socket}"`) && e.includes('"Worn scales"')), `errors: ${errors.join(' | ')}`).toBe(true);
  });

  const WRONG_HAND_CELLS: readonly [string, string][] = [
    ['1, 1.40', '1.40'],
    ['1, 1.39', '1.39'],
    ['1, 1.3889', '1.3889'],
  ];
  it.each(WRONG_HAND_CELLS)('[fixture] AN-F7 a hand row with the decimal worn scales "%s" fails and names the socket and the column', async (cell) => {
    const { table, fit, cells } = await context();
    for (const socket of ['grip.R', 'grip.L', 'shield']) {
      const errors = anchorTextErrors(renderAnchorSection(withCell(cells, socket, 'wornScales', cell)), table, fit);
      expect(errors.some((e) => e.includes(`"${socket}"`) && e.includes('"Worn scales"')), `${socket}: ${errors.join(' | ')}`).toBe(true);
    }
  });

  it('[fixture] AN-F7 the token 1/0.72 is the exact reciprocal of 0.72: 1.39 sits inside the engine tolerance and 1.40 outside it', () => {
    expect(RATIO_VALUE).toBe(1 / 0.72);
    // validateEquip allows a 0.5 percent difference (src/equip.ts), so only the exact comparison of rule A5 rejects 1.39.
    expect(Math.abs(RATIO_VALUE - 1.39)).toBeLessThanOrEqual(RATIO_VALUE * 0.005);
    expect(Math.abs(RATIO_VALUE - 1.4)).toBeGreaterThan(RATIO_VALUE * 0.005);
    expect(Math.abs(RATIO_VALUE - 1.39)).toBeGreaterThan(1e-9);
  });

  it('[fixture] AN-F8 a head row with the worn scale 0.65 and a grip row with 1.40 each fail at validateEquip and list the allowed values', async () => {
    const { table, fit, cells } = await context();
    expect(() => validateEquip({ slot: 'head', fitScale: 0.65 }, ['body'], table)).toThrow("equip (slot 'head'): fitScale 0.65 is not in the fit contract. Allowed: 1.");
    expect(() => validateEquip({ slot: 'mainhand', fitScale: 1.4 }, ['body'], table)).toThrow("equip (slot 'mainhand'): fitScale 1.4 is not in the fit contract. Allowed: 1, 1.3889.");
    const headErrors = anchorTextErrors(renderAnchorSection(withCell(cells, 'head', 'wornScales', '0.65')), table, fit);
    expect(headErrors.some((e) => e.includes('"head"') && e.includes('"Worn scales"')), headErrors.join(' | ')).toBe(true);
    const gripErrors = anchorTextErrors(renderAnchorSection(withCell(cells, 'grip.R', 'wornScales', '1, 1.40')), table, fit);
    expect(gripErrors.some((e) => e.includes('"grip.R"') && e.includes('"Worn scales"')), gripErrors.join(' | ')).toBe(true);
  });

  it('[fixture] AN-F8 the Riven table passes each listed scale of the valid fixture at validateEquip', async () => {
    const { table, cells } = await context();
    const rows = parseAnchorTable(renderAnchorSection(cells));
    let checked = 0;
    for (const row of rows) {
      for (const item of row.wornScales) {
        expect(() => validateEquip({ ...DECLARATION[row.socket]!, fitScale: item.value }, ['body'], table), `${row.socket} ${item.raw}`).not.toThrow();
        checked += 1;
      }
    }
    expect(checked, `${CONTRACT}checked_scales`).toBe(20);
  });

  it('[fixture] AN-F9 the worn scales of chest in the order "1, 1.25" fail', async () => {
    const { table, fit, cells } = await context();
    const errors = anchorTextErrors(renderAnchorSection(withCell(cells, 'chest', 'wornScales', '1, 1.25')), table, fit);
    expect(errors.some((e) => e.includes('"chest"') && e.includes('"Worn scales"')), errors.join(' | ')).toBe(true);
    const display = anchorTextErrors(renderAnchorSection(withCell(cells, 'chest', 'displayScale', '1, 1.25')), table, fit);
    expect(display.some((e) => e.includes('"chest"') && e.includes('"Display scale"')), display.join(' | ')).toBe(true);
  });

  it('[fixture] AN-F9 a chibi 2 in the Worn scales or in the Display scale of an armor row fails (AN-5 and AN-9 controls)', async () => {
    const { table, fit, cells } = await context();
    const worn = anchorTextErrors(renderAnchorSection(withCell(cells, 'chest', 'wornScales', '2, 1')), table, fit);
    expect(worn.some((e) => e.includes('"chest"') && e.includes('Chibi Quest scale')), worn.join(' | ')).toBe(true);
    const display = anchorTextErrors(renderAnchorSection(withCell(cells, 'shoulders', 'displayScale', '2, 1')), table, fit);
    expect(display.some((e) => e.includes('"shoulders"') && e.includes('"Display scale"')), display.join(' | ')).toBe(true);
    const hand = anchorTextErrors(renderAnchorSection(withCell(cells, 'shield', 'displayScale', '1, 1.39')), table, fit);
    expect(hand.some((e) => e.includes('"shield"') && e.includes('"Display scale"')), hand.join(' | ')).toBe(true);
  });

  it('[fixture] AN-F10 a shield reason with a wrong number, a missing label, or a clearance below its limit fails', async () => {
    const { table, fit, cells } = await context();
    const expected = shieldClearances(table.sockets.shield!.at, fit);
    expect(expected.ground, `${CONTRACT}ground clearance of the table`).toBeGreaterThanOrEqual(0.015);
    expect(expected.chin, `${CONTRACT}chin clearance of the table`).toBeGreaterThanOrEqual(0.03);
    const run = (reason: string) => anchorTextErrors(renderAnchorSection(withCell(cells, 'shield', 'measuredReason', reason)), table, fit);
    const wrong = run(`ground clearance 0.9 m, chin clearance ${expected.chin.toFixed(3)} m`);
    expect(wrong.some((e) => e.includes('"shield"') && e.includes('ground clearance')), wrong.join(' | ')).toBe(true);
    const wrongChin = run(`ground clearance ${expected.ground.toFixed(3)} m, chin clearance 0.5 m`);
    expect(wrongChin.some((e) => e.includes('"shield"') && e.includes('chin clearance')), wrongChin.join(' | ')).toBe(true);
    const noLabel = run(`chin clearance ${expected.chin.toFixed(3)} m`);
    expect(noLabel.some((e) => e.includes('"shield"') && e.includes('no "ground clearance <n> m"')), noLabel.join(' | ')).toBe(true);
    const noUnit = run(`ground clearance ${expected.ground.toFixed(3)}, chin clearance ${expected.chin.toFixed(3)} m`);
    expect(noUnit.some((e) => e.includes('no "ground clearance <n> m"')), noUnit.join(' | ')).toBe(true);
    const plain = run('The shield clears the body.');
    expect(plain.length, `${CONTRACT}error_count`).toBe(2);
  });

  it('[fixture] AN-F10 a clearance below its limit fails even when it equals the measure', async () => {
    const { cells } = await context();
    const row = parseAnchorTable(renderAnchorSection(withCell(cells, 'shield', 'measuredReason', 'ground clearance 0.01 m, chin clearance 0.02 m')))[SOCKET_NAMES.indexOf('shield')]!;
    expect(row.socket).toBe('shield');
    const errors = shieldReasonErrors(row, { ground: 0.01, chin: 0.02 });
    expect(errors.length, `errors: ${errors.join(' | ')}`).toBe(2);
    expect(errors[0]).toContain('below the limit 0.015 m');
    expect(errors[1]).toContain('below the limit 0.03 m');
    expect(shieldReasonErrors(row, { ground: 0.4, chin: 0.1 }).length).toBe(4);
  });

  it('[fixture] AN-F11 a fixture sockets.ts table with a different bone fails AN-3 and names the socket', async () => {
    const { table, fit, cells } = await context();
    const changed: SocketTable = { joints: table.joints, sockets: { ...table.sockets, chest: { ...table.sockets.chest!, bone: 'hips' } } };
    const text = renderAnchorSection(cells);
    const errors = anchorTextErrors(text, changed, fit);
    expect(errors.length, `errors: ${errors.join(' | ')}`).toBe(1);
    expect(errors[0]).toMatch(/^anchor row "chest": column "Anchor bone": /);
    const rows = parseAnchorTable(text);
    expect(anchorBoneErrors(rowOf(rows, 'chest'), table)).toEqual([]);
    expect(anchorBoneErrors(rowOf(rows, 'chest'), changed).length).toBe(1);
  });

  it('[fixture] AN-F11 a fixture table with a different scale list fails the worn scale rule and names the socket', async () => {
    const { table, fit, cells } = await context();
    const changed: SocketTable = { joints: table.joints, sockets: { ...table.sockets, back: { ...table.sockets.back!, scales: [1.3, 1] } } };
    const errors = anchorTextErrors(renderAnchorSection(cells), changed, fit);
    expect(errors.some((e) => e.startsWith('anchor row "back": column "Worn scales"')), errors.join(' | ')).toBe(true);
  });

  it('[fixture] AN-F12 an empty Classes cell, an empty Fit shape cell, and a dash in Measured reason each fail and name the cell', async () => {
    const { table, fit, cells } = await context();
    for (const [field, column] of [['classes', 'Classes'], ['fitShape', 'Fit shape'], ['measuredReason', 'Measured reason']] as const) {
      for (const cell of ['', '-']) {
        const errors = anchorTextErrors(renderAnchorSection(withCell(cells, 'waist', field, cell)), table, fit);
        expect(errors.some((e) => e.includes('"waist"') && e.includes(`"${column}"`)), `${column} "${cell}": ${errors.join(' | ')}`).toBe(true);
      }
    }
  });

  it('[fixture] AN-F13 expectedDisplayScales gives 1.25 for a 2x class, 1 for a 1x class, and 1 for the chibi hand fit', () => {
    expect(expectedDisplayScales([2, 1])).toEqual([1.25, 1]);
    expect(expectedDisplayScales([1])).toEqual([1]);
    expect(expectedDisplayScales([1, 1 / 0.45])).toEqual([1]);
    expect(expectedDisplayScales([2])).toEqual([1.25]);
  });

  it('[fixture] AN-F14 the chibi SOCKETS give 11 sockets and the chibi scale lists of the strategy', () => {
    expect(Object.keys(SOCKETS).length, `${CONTRACT}socket_count`).toBe(11);
    expect(SOCKETS.chest.scales).toEqual([2, 1]);
    expect(SOCKETS['grip.R'].scales).toEqual([1, 1 / 0.45]);
  });

  it('[fixture] AN-F15 the A11 scan skips a ratio, flags a missing path, and accepts an existing path', () => {
    const text = 'A ratio `1/0.72`, a real path `src/equip.ts`, and a missing path `src/missing-anchor-file.ts`.';
    expect(driftCandidates(text, (p) => existsSync(resolve(ROOT, p)))).toEqual(['src/missing-anchor-file.ts']);
  });

  it('[fixture] AN-F16 a table without a Socket cell backtick parses to the same name as one with backticks', () => {
    const cells: FixtureCells = { socket: 'head', classes: 'a', displayScale: '1', fitShape: 'b', anchorBone: 'head', wornScales: '1', measuredReason: 'c' };
    const withTicks = parseAnchorTable(renderAnchorSection([cells]));
    const plain = parseAnchorTable(renderAnchorSection([cells]).replace('`head`', 'head'));
    expect(plain).toEqual(withTicks);
    expect(plain[0]!.socket).toBe('head');
  });
});
