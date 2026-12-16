import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as fitHelper from './helpers/riven-fit-table.js';
import {
  FIT_PATH,
  REQUIRED_ROWS,
  RANGES,
  measuresOf,
  parseFitTable,
  rangeErrors,
  readFitTable,
} from './helpers/riven-fit-table.js';
import type { FitMeasures, FitRow, FitTable } from './helpers/riven-fit-table.js';

const ROOT = resolve(import.meta.dirname, '..');

const GOOD = [
  '## The base (1x)',
  '',
  '| Measure | x | y | z |',
  '| --- | --- | --- | --- |',
  '| head center | 0 | 1.44 | 0 |',
  '| head radii | 0.13 | 0.16 | 0.15 |',
  '| crown | - | 1.6 | - |',
  '| eyes | 0.05 | 1.46 | - |',
  '| shoulder | 0.18 | 1.32 | 0.02 |',
  '| elbow | 0.22 | 1.06 | 0.02 |',
  '| wrist | 0.24 | 0.84 | 0.03 |',
  '| grip | 0.25 | 0.8 | 0.04 |',
  '| hip | 0.09 | 0.8 | 0 |',
  '| knee | 0.09 | 0.44 | 0.02 |',
  '| ankle | 0.09 | 0.08 | 0 |',
  '| foot heel | 0.09 | 0 | -0.06 |',
  '| foot toe | 0.09 | 0 | 0.14 |',
  '| bone hips | 0 | 0.82 | 0 |',
  '| bone chest | 0 | 1.15 | 0 |',
  '| bone head | 0 | 1.42 | 0 |',
  '| bone cloak | 0 | 1.25 | -0.02 |',
  '',
  '## Torso revolve',
  '',
  '| Radius | y |',
  '| --- | --- |',
  '| 0 | 1.38 |',
  '| 0.1 | 1.32 |',
  '| 0.14 | 1.18 |',
  '| 0.13 | 1.0 |',
  '| 0.12 | 0.86 |',
  '| 0 | 0.82 |',
  '',
].join('\n');

const STUB =
  '# Riven Lands equipment fit\n\n' +
  'This file is a stub. The track `riven_base_character_20261009` owns the real fit contract for Riven Lands.\n\n' +
  'The fit contract of Chibi Quest is in `docs/equipment-fit.md`.\n';

const STUB_SHA256 = '12b7d0f51899df4ba4163e125c61bdbe98cb973801ff894507f6ac307323ff72';

interface MeasuresInput {
  height: number;
  headRadius: number;
  headShapeX: number;
  headShapeZ: number;
  legShare: number;
}

const DEFAULT_MEASURES: MeasuresInput = {
  height: 1.6,
  headRadius: 0.16,
  headShapeX: 0.8125,
  headShapeZ: 0.9375,
  legShare: 0.5,
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function rx(text: string): RegExp {
  return new RegExp(`^${escapeRegExp(text)}$`);
}

function cellsOfLine(line: string): string[] {
  let text = line.trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|')) text = text.slice(0, -1);
  return text.split('|').map((cell) => cell.trim());
}

function normalizeRowName(raw: string): string {
  let name = raw.trim();
  if (name.length >= 2 && name.startsWith('`') && name.endsWith('`')) {
    name = name.slice(1, -1).trim();
  }
  return name;
}

function errorOf(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('expected an error, but the call returned');
}

function rowOf(table: FitTable, name: string): FitRow {
  const row = table.rows.get(name);
  if (!row) throw new Error(`fit row "${name}": missing from parsed table`);
  return row;
}

function numberCell(table: FitTable, name: string, column: 'x' | 'y' | 'z'): number {
  const value = rowOf(table, name)[column];
  if (typeof value !== 'number') {
    throw new Error(`fit row "${name}": column "${column}": not a number`);
  }
  return value;
}

function expectSameTable(actual: FitTable, expected: FitTable): void {
  expect(actual.rows.size).toBe(expected.rows.size);
  for (const name of REQUIRED_ROWS) {
    expect(actual.rows.get(name)).toEqual(expected.rows.get(name));
  }
  expect(actual.torso).toEqual(expected.torso);
}

function formatNumber(value: number): string {
  const text = String(value);
  if (!/^-?[0-9]+(\.[0-9]+)?$/.test(text)) {
    throw new Error(`test helper value "${text}" is not a plain decimal number`);
  }
  return text;
}

function makeTable(overrides: Partial<MeasuresInput> = {}): string {
  const m = { ...DEFAULT_MEASURES, ...overrides };
  const radiusX = m.headRadius * m.headShapeX;
  const radiusZ = m.headRadius * m.headShapeZ;
  const headCenterY = m.height - m.headRadius;
  const hipY = m.legShare * m.height;
  const eyesY = m.height - 0.14;
  return [
    '## The base (1x)',
    '',
    '| Measure | x | y | z |',
    '| --- | --- | --- | --- |',
    `| head center | 0 | ${formatNumber(headCenterY)} | 0 |`,
    `| head radii | ${formatNumber(radiusX)} | ${formatNumber(m.headRadius)} | ${formatNumber(radiusZ)} |`,
    `| crown | - | ${formatNumber(m.height)} | - |`,
    `| eyes | 0.05 | ${formatNumber(eyesY)} | - |`,
    '| shoulder | 0.18 | 1.32 | 0.02 |',
    '| elbow | 0.22 | 1.06 | 0.02 |',
    '| wrist | 0.24 | 0.84 | 0.03 |',
    '| grip | 0.25 | 0.8 | 0.04 |',
    `| hip | 0.09 | ${formatNumber(hipY)} | 0 |`,
    '| knee | 0.09 | 0.44 | 0.02 |',
    '| ankle | 0.09 | 0.08 | 0 |',
    '| foot heel | 0.09 | 0 | -0.06 |',
    '| foot toe | 0.09 | 0 | 0.14 |',
    '| bone hips | 0 | 0.82 | 0 |',
    '| bone chest | 0 | 1.15 | 0 |',
    '| bone head | 0 | 1.42 | 0 |',
    '| bone cloak | 0 | 1.25 | -0.02 |',
    '',
    '## Torso revolve',
    '',
    '| Radius | y |',
    '| --- | --- |',
    '| 0 | 1.38 |',
    '| 0.1 | 1.32 |',
    '| 0.14 | 1.18 |',
    '| 0.13 | 1.0 |',
    '| 0.12 | 0.86 |',
    '| 0 | 0.82 |',
    '',
  ].join('\n');
}

function edit(text: string, name: string, column: 'x' | 'y' | 'z', value: string): string {
  const index = column === 'x' ? 1 : column === 'y' ? 2 : 3;
  const lines = text.split('\n');
  let changed = false;
  const out = lines.map((line) => {
    if (changed || !line.includes('|')) return line;
    const cells = cellsOfLine(line);
    if (cells.length !== 4 || normalizeRowName(cells[0] ?? '') !== name) return line;
    cells[index] = value;
    changed = true;
    return `| ${cells.join(' | ')} |`;
  });
  if (!changed) throw new Error(`test edit: row "${name}" not found`);
  return out.join('\n');
}

function editTorsoRow(
  text: string,
  rowNumber: number,
  column: 'radius' | 'y',
  value: string,
): string {
  const index = column === 'radius' ? 0 : 1;
  const lines = text.split('\n');
  const start = lines.findIndex((line) => line.trim() === '## Torso revolve');
  if (start < 0) throw new Error('test edit: missing torso heading');
  let count = 0;
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();
    if (trimmed === '' || !trimmed.includes('|')) continue;
    const cells = cellsOfLine(trimmed);
    if (cells.every((cell) => /^:?-+:?$/.test(cell))) continue;
    if (normalizeRowName(cells[0] ?? '') === 'Radius') continue;
    count += 1;
    if (count === rowNumber) {
      const updated = [...cells];
      updated[index] = value;
      lines[i] = `| ${updated.join(' | ')} |`;
      return lines.join('\n');
    }
  }
  throw new Error(`test edit: torso row ${rowNumber} not found`);
}

function withTorsoRows(text: string, rows: Array<[string, string]>): string {
  const splitAt = text.indexOf('## Torso revolve');
  if (splitAt < 0) throw new Error('test helper: missing torso heading');
  const head = text.slice(0, splitAt);
  const torso = [
    '## Torso revolve',
    '',
    '| Radius | y |',
    '| --- | --- |',
    ...rows.map(([radius, y]) => `| ${radius} | ${y} |`),
    '',
  ].join('\n');
  return head + torso;
}

function withBaseRowOrder(text: string, order: string[]): string {
  const lines = text.split('\n');
  const tableStart = lines.findIndex((line) => line.trim().startsWith('| Measure |'));
  if (tableStart < 0) throw new Error('test helper: missing base header');
  const header = lines[tableStart] ?? '';
  const separator = lines[tableStart + 1] ?? '';
  const dataLines: string[] = [];
  let end = tableStart + 2;
  while (end < lines.length) {
    const line = lines[end] ?? '';
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#') || !trimmed.includes('|')) break;
    dataLines.push(line);
    end += 1;
  }
  const byName = new Map<string, string>();
  for (const line of dataLines) {
    const cells = cellsOfLine(line);
    byName.set(normalizeRowName(cells[0] ?? ''), line);
  }
  if (order.length !== byName.size || byName.size !== REQUIRED_ROWS.length) {
    throw new Error('test helper: base row order does not cover every fit row');
  }
  const reordered = order.map((name) => {
    const line = byName.get(name);
    if (!line) throw new Error(`test helper: unknown row "${name}"`);
    return line;
  });
  return [...lines.slice(0, tableStart), header, separator, ...reordered, ...lines.slice(end)].join(
    '\n',
  );
}

function replaceOnce(text: string, search: string, replacement: string): string {
  if (!text.includes(search)) throw new Error(`test helper: "${search}" not found`);
  return text.replace(search, replacement);
}

function rangePattern(
  label: string,
  value: number,
  min: number,
  max: number,
): RegExp {
  return new RegExp(
    `^${escapeRegExp(label)}: value ${escapeRegExp(String(value))} is outside the range ${escapeRegExp(String(min))} to ${escapeRegExp(String(max))}$`,
  );
}

describe('Phase 1 fit table contract', () => {
  describe('Real fit.md cases', () => {
    it('N1 [real] the real fit.md parses without an error', () => {
      const table = readFitTable();
      expect(table.rows).toBeInstanceOf(Map);
    });

    it('N2 [real] the table holds the 17 required fit rows', () => {
      const table = readFitTable();
      expect(table.rows.size).toBeGreaterThanOrEqual(17);
      expect(REQUIRED_ROWS.length).toBe(17);
      for (const name of REQUIRED_ROWS) {
        expect(table.rows.has(name)).toBe(true);
      }
    });

    it('N3 [real] the required cells hold 48 numbers and 3 dashes, all finite', () => {
      const table = readFitTable();
      let numbers = 0;
      let dashes = 0;
      const nonFinite: string[] = [];
      for (const name of REQUIRED_ROWS) {
        const row = table.rows.get(name);
        expect(row).toBeDefined();
        if (!row) continue;
        for (const column of ['x', 'y', 'z'] as const) {
          const cell = row[column];
          if (cell === null) {
            dashes += 1;
          } else {
            numbers += 1;
            if (!Number.isFinite(cell)) nonFinite.push(`${name}.${column}`);
          }
        }
      }
      expect(numbers).toBe(48);
      expect(dashes).toBe(3);
      expect(nonFinite).toEqual([]);
    });

    it('N4 [real] the height (crown y) lies in 1.55 to 1.65', () => {
      const table = readFitTable();
      const measures = measuresOf(table);
      expect(measures.height).toBeGreaterThanOrEqual(1.55 - 1e-9);
      expect(measures.height).toBeLessThanOrEqual(1.65 + 1e-9);
    });

    it('N5 [real] the head radius lies in 0.15 to 0.17', () => {
      const table = readFitTable();
      const measures = measuresOf(table);
      expect(measures.headRadius).toBeGreaterThanOrEqual(0.15 - 1e-9);
      expect(measures.headRadius).toBeLessThanOrEqual(0.17 + 1e-9);
    });

    it('N6 [real] the head count lies in 4.75 to 5.25', () => {
      const table = readFitTable();
      const measures = measuresOf(table);
      expect(measures.headCount).toBeGreaterThanOrEqual(4.75 - 1e-9);
      expect(measures.headCount).toBeLessThanOrEqual(5.25 + 1e-9);
    });

    it('N7 [real] the head shape x and z lie in 0.75 to 1.0', () => {
      const table = readFitTable();
      const measures = measuresOf(table);
      expect(measures.headShape.x).toBeGreaterThanOrEqual(0.75 - 1e-9);
      expect(measures.headShape.x).toBeLessThanOrEqual(1.0 + 1e-9);
      expect(measures.headShape.z).toBeGreaterThanOrEqual(0.75 - 1e-9);
      expect(measures.headShape.z).toBeLessThanOrEqual(1.0 + 1e-9);
    });

    it('N8 [real] the leg share lies in 0.45 to 0.55', () => {
      const table = readFitTable();
      const measures = measuresOf(table);
      expect(measures.legShare).toBeGreaterThanOrEqual(0.45 - 1e-9);
      expect(measures.legShare).toBeLessThanOrEqual(0.55 + 1e-9);
    });

    it('N9 [real] shoulder, elbow, wrist, and grip y descend without a tie', () => {
      const table = readFitTable();
      const y = (name: string): number => numberCell(table, name, 'y');
      expect(y('shoulder')).toBeGreaterThan(y('elbow'));
      expect(y('elbow')).toBeGreaterThan(y('wrist'));
      expect(y('wrist')).toBeGreaterThan(y('grip'));
    });

    it('N10 [real] hip, knee, and ankle y descend without a tie and the ankle is above 0', () => {
      const table = readFitTable();
      const y = (name: string): number => numberCell(table, name, 'y');
      expect(y('hip')).toBeGreaterThan(y('knee'));
      expect(y('knee')).toBeGreaterThan(y('ankle'));
      expect(y('ankle')).toBeGreaterThan(0);
    });

    it('N11 [real] the eyes y lies above the chin and below the crown', () => {
      const table = readFitTable();
      const eyes = numberCell(table, 'eyes', 'y');
      const center = numberCell(table, 'head center', 'y');
      const radius = numberCell(table, 'head radii', 'y');
      const crown = numberCell(table, 'crown', 'y');
      expect(eyes).toBeGreaterThan(center - radius);
      expect(eyes).toBeLessThan(crown);
    });

    it('N12 [real] the torso table has 5 or more rows with zero ends and descending y', () => {
      const table = readFitTable();
      expect(table.torso.length).toBeGreaterThanOrEqual(5);
      const torso = table.torso;
      expect(torso[0]!.radius).toBe(0);
      expect(torso[torso.length - 1]!.radius).toBe(0);
      for (let i = 1; i < torso.length - 1; i++) {
        expect(torso[i]!.radius).toBeGreaterThan(0);
      }
      for (let i = 0; i < torso.length - 1; i++) {
        expect(torso[i]!.y).toBeGreaterThan(torso[i + 1]!.y);
      }
    });

    it('N13 [real] the midline rows have x equal to 0 and the left rows have x above 0', () => {
      const table = readFitTable();
      const midline = ['head center', 'bone hips', 'bone chest', 'bone head', 'bone cloak'];
      const left = [
        'eyes',
        'shoulder',
        'elbow',
        'wrist',
        'grip',
        'hip',
        'knee',
        'ankle',
        'foot heel',
        'foot toe',
      ];
      expect(midline.length).toBe(5);
      expect(left.length).toBe(10);
      for (const name of midline) {
        expect(numberCell(table, name, 'x')).toBe(0);
      }
      for (const name of left) {
        expect(numberCell(table, name, 'x')).toBeGreaterThan(0);
      }
    });

    it('N14 [real] the crown y equals head center y plus head radii y within 1e-6', () => {
      const table = readFitTable();
      const crown = numberCell(table, 'crown', 'y');
      const expected =
        numberCell(table, 'head center', 'y') + numberCell(table, 'head radii', 'y');
      expect(Math.abs(crown - expected)).toBeLessThanOrEqual(1e-6);
    });

    it('N15 [real] the foot rows stay above the ground and below the ankle with toe ahead of heel', () => {
      const table = readFitTable();
      const ankle = numberCell(table, 'ankle', 'y');
      for (const name of ['foot heel', 'foot toe']) {
        const y = numberCell(table, name, 'y');
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(ankle);
      }
      expect(numberCell(table, 'foot toe', 'z')).toBeGreaterThan(
        numberCell(table, 'foot heel', 'z'),
      );
    });
  });

  describe('Guard fixture cases', () => {
    it('G0 [fixture] the golden table parses and passes every range, order, and consistency rule', () => {
      const table = parseFitTable(GOOD);
      expect(table.rows.size).toBe(17);
      expect(table.torso.length).toBe(6);
      const measures = measuresOf(table);
      expect(measures.height).toBe(1.6);
      expect(measures.headRadius).toBe(0.16);
      expect(measures.headCount).toBe(5);
      expect(measures.headShape.x).toBe(0.8125);
      expect(measures.headShape.z).toBe(0.9375);
      expect(measures.legShare).toBe(0.5);
      expect(rangeErrors(table)).toEqual([]);
    });

    it('G1 [fixture] the 078f60c3 stub text throws no proportion table and matches its sha256', () => {
      expect(Buffer.byteLength(STUB, 'utf8')).toBe(200);
      expect(createHash('sha256').update(STUB).digest('hex')).toBe(STUB_SHA256);
      expect(errorOf(() => parseFitTable(STUB))).toMatch(
        rx('no proportion table: missing exact heading line "## The base (1x)"'),
      );
    });

    it('G2 [fixture] rows in a shuffled order parse to the same values and each row is distinct', () => {
      const good = parseFitTable(GOOD);
      const tuples = REQUIRED_ROWS.map((name) => {
        const row = rowOf(good, name);
        return JSON.stringify([row.x, row.y, row.z]);
      });
      expect(new Set(tuples).size).toBe(REQUIRED_ROWS.length);

      const shuffled = withBaseRowOrder(GOOD, [
        'bone cloak',
        'bone head',
        'bone chest',
        'bone hips',
        'eyes',
        'head radii',
        'hip',
        'knee',
        'ankle',
        'grip',
        'wrist',
        'elbow',
        'shoulder',
        'foot toe',
        'foot heel',
        'crown',
        'head center',
      ]);
      expect(shuffled.indexOf('| bone hips |')).toBeGreaterThan(-1);
      expect(shuffled.indexOf('| hip |')).toBeGreaterThan(-1);
      expect(shuffled.indexOf('| bone hips |')).toBeLessThan(shuffled.indexOf('| hip |'));
      expect(shuffled.indexOf('| bone head |')).toBeGreaterThan(-1);
      expect(shuffled.indexOf('| head center |')).toBeGreaterThan(-1);
      expect(shuffled.indexOf('| bone head |')).toBeLessThan(shuffled.indexOf('| head center |'));

      const parsed = parseFitTable(shuffled);
      expectSameTable(parsed, good);
      expect(numberCell(parsed, 'hip', 'y')).toBe(0.8);
      expect(numberCell(parsed, 'bone hips', 'y')).toBe(0.82);
      expect(numberCell(parsed, 'head center', 'y')).toBe(1.44);
      expect(numberCell(parsed, 'bone head', 'y')).toBe(1.42);
    });

    it('G3 [fixture] a CRLF copy parses to the same values as the LF table', () => {
      const lf = parseFitTable(GOOD);
      const crlf = parseFitTable(GOOD.replace(/\n/g, '\r\n'));
      expectSameTable(crlf, lf);
    });

    it('G4 [fixture] extra content does not change the parsed table', () => {
      const decoy = [
        '```md',
        '## The base (1x)',
        '',
        '| Measure | x | y | z |',
        '| --- | --- | --- | --- |',
        '| head center | 9 | 9 | 9 |',
        '```',
        '',
      ].join('\n');
      const prose = 'These measures come from the 1.6 m and 5-head brief.\n\n';
      const withProse = replaceOnce(GOOD, '## The base (1x)\n\n', `## The base (1x)\n\n${prose}`);
      const phase3 = [
        '',
        '## Fit anchors',
        '',
        '| Socket | Classes | Display scale | Fit shape | Anchor bone | Worn scales | Measured reason |',
        '| --- | --- | --- | --- | --- | --- | --- |',
        '| head | hair, head | 1 | head | head | 1 | test |',
        '',
      ].join('\n');
      const extra = decoy + withProse + phase3;
      expectSameTable(parseFitTable(extra), parseFitTable(GOOD));
    });

    it('G5 [fixture] a duplicate fit row fails and names the row', () => {
      const duplicate = replaceOnce(
        GOOD,
        '| hip | 0.09 | 0.8 | 0 |',
        '| hip | 0.09 | 0.8 | 0 |\n| hip | 0.08 | 0.79 | 0 |',
      );
      expect(errorOf(() => parseFitTable(duplicate))).toMatch(
        rx('fit row "hip": duplicate row name'),
      );
    });

    it('G6 [fixture] the helper exports exist and FIT_PATH equals the pack fitContractPath', () => {
      const names = [
        'FIT_PATH',
        'parseFitTable',
        'readFitTable',
        'REQUIRED_ROWS',
        'RANGES',
        'measuresOf',
        'rangeErrors',
      ];
      for (const name of names) {
        expect(Object.prototype.hasOwnProperty.call(fitHelper, name)).toBe(true);
      }
      const manifest = JSON.parse(
        readFileSync(resolve(ROOT, 'packs/riven-lands/pack.json'), 'utf8'),
      ) as { fitContractPath?: string };
      expect(FIT_PATH).toBe(manifest.fitContractPath);
      expect(RANGES.height).toEqual({ min: 1.55, max: 1.65 });
      expect(RANGES.headRadius).toEqual({ min: 0.15, max: 0.17 });
      expect(RANGES.headCount).toEqual({ min: 4.75, max: 5.25 });
      expect(RANGES.headShape).toEqual({ min: 0.75, max: 1.0 });
      expect(RANGES.legShare).toEqual({ min: 0.45, max: 0.55 });

      const snapshot = (table: FitTable): unknown => {
        const rows: Record<string, FitRow> = {};
        for (const [name, row] of table.rows) rows[name] = row;
        return { rows, torso: table.torso };
      };
      const outcome = (action: () => unknown): unknown => {
        try {
          return { ok: true, value: action() };
        } catch (error) {
          return { ok: false, message: error instanceof Error ? error.message : String(error) };
        }
      };
      const defaultOutcome = outcome(() => snapshot(readFitTable()));
      const explicitOutcome = outcome(() => snapshot(readFitTable(FIT_PATH)));
      expect(defaultOutcome).toEqual(explicitOutcome);
    });
  });

  describe('Format fixture cases', () => {
    it('F1 [fixture] a unit suffix fails and names the fit row, the column, and the raw cell', () => {
      const text = edit(GOOD, 'head radii', 'x', '0.16 m');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('fit row "head radii": column "x": value "0.16 m" is not a plain number or "-"'),
      );
    });

    it('F2 [fixture] a decimal comma fails and names the fit row', () => {
      const text = edit(GOOD, 'head radii', 'x', '0,16');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('fit row "head radii": column "x": value "0,16" is not a plain number or "-"'),
      );
    });

    const BAD_NUMBER_FORMS: ReadonlyArray<readonly [string, string]> = [
      ['plus sign', '+0.16'],
      ['leading dot', '.16'],
      ['trailing dot', '16.'],
      ['exponent', '1e-1'],
      ['NaN', 'NaN'],
      ['Infinity', 'Infinity'],
      ['hex', '0x10'],
      ['empty cell', ''],
      ['en dash', '–0.16'],
      ['Unicode minus', '−0.16'],
      ['double dot', '0.16.1'],
    ];
    for (const [label, raw] of BAD_NUMBER_FORMS) {
      it(`F3 [fixture] the ${label} form fails and names the fit row`, () => {
        const text = edit(GOOD, 'head radii', 'x', raw);
        expect(errorOf(() => parseFitTable(text))).toMatch(
          new RegExp(
            `^fit row "head radii": column "x": value "${escapeRegExp(raw)}" is not a plain number or "-"$`,
          ),
        );
      });
    }

    it('F4 [fixture] a dash in a required cell fails and names the row and column', () => {
      const text = edit(GOOD, 'head center', 'y', '-');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('fit row "head center": column "y": "-" is not allowed; this cell requires a number'),
      );
    });

    it('F4 [fixture] a dash in a does-not-apply cell passes', () => {
      const table = parseFitTable(GOOD);
      expect(rowOf(table, 'crown').x).toBeNull();
      expect(rowOf(table, 'crown').z).toBeNull();
      expect(rangeErrors(table)).toEqual([]);
    });

    it('F4 [fixture] a number in a does-not-apply cell fails and names the cell', () => {
      const text = edit(GOOD, 'crown', 'x', '0.1');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('fit row "crown": column "x": value "0.1" is not allowed; this cell requires "-"'),
      );
    });

    it('F5 [fixture] a negative head radius fails and names the fit row', () => {
      const text = edit(GOOD, 'head radii', 'x', '-0.13');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('fit row "head radii": column "x": value -0.13 must be above 0'),
      );
    });

    it('F5 [fixture] a left-side x of 0 fails and names the fit row', () => {
      const text = edit(GOOD, 'hip', 'x', '0');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('fit row "hip": column "x": value 0 must be above 0'),
      );
    });

    it('F5 [fixture] a negative left-side x fails and names the fit row', () => {
      const text = edit(GOOD, 'hip', 'x', '-0.09');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('fit row "hip": column "x": value -0.09 must be above 0'),
      );
    });

    it('F5 [fixture] a midline x of 0.1 fails and names the fit row', () => {
      const text = edit(GOOD, 'bone hips', 'x', '0.1');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('fit row "bone hips": column "x": value 0.1 must be 0'),
      );
    });

    it('F6 [fixture] a data line with 3 cells fails and names the fit row', () => {
      const text = replaceOnce(GOOD, '| hip | 0.09 | 0.8 | 0 |', '| hip | 0.09 | 0.8 |');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('fit row "hip": expected 4 cells, got 3'),
      );
    });

    it('F7 [fixture] a base header with only three columns fails and names the table', () => {
      const text = replaceOnce(GOOD, '| Measure | x | y | z |', '| Measure | x | y |');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('base table: header must be "Measure | x | y | z", got "Measure | x | y"'),
      );
    });

    it('F7 [fixture] a base header with swapped columns fails and names the table', () => {
      const text = replaceOnce(GOOD, '| Measure | x | y | z |', '| Measure | y | x | z |');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('base table: header must be "Measure | x | y | z", got "Measure | y | x | z"'),
      );
    });

    it('F7 [fixture] a torso header with z in place of y fails and names the torso table', () => {
      const text = replaceOnce(GOOD, '| Radius | y |', '| Radius | z |');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('torso table: header must be "Radius | y", got "Radius | z"'),
      );
    });

    it('F7 [fixture] a missing separator line fails and names the table', () => {
      const text = replaceOnce(GOOD, '| --- | --- | --- | --- |\n', '');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('base table: missing separator line after the header'),
      );
    });

    it('F8 [fixture] the heading ### The base (1x) gives no proportion table', () => {
      const text = replaceOnce(GOOD, '## The base (1x)', '### The base (1x)');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('no proportion table: missing exact heading line "## The base (1x)"'),
      );
    });

    it('F8 [fixture] the heading ## The base (1X) gives no proportion table', () => {
      const text = replaceOnce(GOOD, '## The base (1x)', '## The base (1X)');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('no proportion table: missing exact heading line "## The base (1x)"'),
      );
    });

    it('F8 [fixture] the heading ## The base gives no proportion table', () => {
      const text = replaceOnce(GOOD, '## The base (1x)', '## The base');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('no proportion table: missing exact heading line "## The base (1x)"'),
      );
    });

    it('F8 [fixture] a missing ## Torso revolve heading fails and names it', () => {
      const text = replaceOnce(GOOD, '## Torso revolve', '## Torso');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('no torso table: missing exact heading line "## Torso revolve"'),
      );
    });
  });

  describe('Range fixture cases', () => {
    const R1_CASES: ReadonlyArray<readonly [string, Partial<MeasuresInput>]> = [
      ['height 0.001 inside the low edge', { height: 1.551 }],
      ['height 0.001 inside the high edge', { height: 1.649 }],
      ['head radius 0.001 inside the low edge', { headRadius: 0.151, height: 1.58 }],
      ['head radius 0.001 inside the high edge', { headRadius: 0.169, height: 1.62 }],
      [
        'head count 0.001 inside the low edge',
        { headRadius: 0.17, height: 4.751 * 2 * 0.17 },
      ],
      [
        'head count 0.001 inside the high edge',
        { headRadius: 0.15, height: 5.249 * 2 * 0.15 },
      ],
      ['head shape 0.001 inside the low edge', { headShapeX: 0.751 }],
      ['head shape 0.001 inside the high edge', { headShapeZ: 0.999 }],
      ['leg share 0.001 inside the low edge', { legShare: 0.451 }],
      ['leg share 0.001 inside the high edge', { legShare: 0.549 }],
    ];
    for (const [label, input] of R1_CASES) {
      it(`R1 [fixture] ${label} passes`, () => {
        const table = parseFitTable(makeTable(input));
        expect(rangeErrors(table)).toEqual([]);
      });
    }

    interface R2Case {
      label: string;
      errorLabel: string;
      input: Partial<MeasuresInput>;
      valueOf: (measures: FitMeasures) => number;
      min: number;
      max: number;
    }
    const R2_CASES: ReadonlyArray<R2Case> = [
      {
        label: 'height 0.0001 below the low edge fails',
        errorLabel: 'height',
        input: { height: 1.5499 },
        valueOf: (m) => m.height,
        min: 1.55,
        max: 1.65,
      },
      {
        label: 'height 0.0001 above the high edge fails',
        errorLabel: 'height',
        input: { height: 1.6501 },
        valueOf: (m) => m.height,
        min: 1.55,
        max: 1.65,
      },
      {
        label: 'head radius 0.0001 below the low edge fails',
        errorLabel: 'head radius',
        input: { headRadius: 0.1499, height: 1.57 },
        valueOf: (m) => m.headRadius,
        min: 0.15,
        max: 0.17,
      },
      {
        label: 'head radius 0.0001 above the high edge fails',
        errorLabel: 'head radius',
        input: { headRadius: 0.1701, height: 1.63 },
        valueOf: (m) => m.headRadius,
        min: 0.15,
        max: 0.17,
      },
      {
        label: 'head count 0.0001 below the low edge fails',
        errorLabel: 'head count',
        input: { headRadius: 0.17, height: 4.7499 * 2 * 0.17 },
        valueOf: (m) => m.headCount,
        min: 4.75,
        max: 5.25,
      },
      {
        label: 'head count 0.0001 above the high edge fails',
        errorLabel: 'head count',
        input: { headRadius: 0.15, height: 5.2501 * 2 * 0.15 },
        valueOf: (m) => m.headCount,
        min: 4.75,
        max: 5.25,
      },
      {
        label: 'head shape x 0.0001 below the low edge fails',
        errorLabel: 'head shape x',
        input: { headShapeX: 0.7499 },
        valueOf: (m) => m.headShape.x,
        min: 0.75,
        max: 1,
      },
      {
        label: 'head shape z 0.0001 above the high edge fails',
        errorLabel: 'head shape z',
        input: { headShapeZ: 1.0001 },
        valueOf: (m) => m.headShape.z,
        min: 0.75,
        max: 1,
      },
      {
        label: 'leg share 0.0001 below the low edge fails',
        errorLabel: 'leg share',
        input: { legShare: 0.4499 },
        valueOf: (m) => m.legShare,
        min: 0.45,
        max: 0.55,
      },
      {
        label: 'leg share 0.0001 above the high edge fails',
        errorLabel: 'leg share',
        input: { legShare: 0.5501 },
        valueOf: (m) => m.legShare,
        min: 0.45,
        max: 0.55,
      },
    ];
    for (const testCase of R2_CASES) {
      it(`R2 [fixture] ${testCase.label}`, () => {
        const table = parseFitTable(makeTable(testCase.input));
        const measures = measuresOf(table);
        const errors = rangeErrors(table);
        const pattern = rangePattern(
          testCase.errorLabel,
          testCase.valueOf(measures),
          testCase.min,
          testCase.max,
        );
        expect(errors.some((line) => pattern.test(line))).toBe(true);
        expect(errors.every((line) => !line.includes('\n'))).toBe(true);
      });
    }

    const R3_CASES: ReadonlyArray<readonly [string, string]> = [
      ['height at the low edge', makeTable({ height: 1.55 })],
      ['height at the high edge', makeTable({ height: 1.65 })],
      ['head radius at the low edge', makeTable({ headRadius: 0.15, height: 1.56 })],
      ['head radius at the high edge', makeTable({ headRadius: 0.17, height: 1.63 })],
      [
        'head count at the low edge (radius 0.168421052631579)',
        makeTable({ headRadius: 0.168421052631579, height: 1.6 }),
      ],
      [
        'head count at the high edge (radius 0.152380952380952)',
        makeTable({ headRadius: 0.152380952380952, height: 1.6 }),
      ],
      ['head shape x at the low edge', edit(GOOD, 'head radii', 'x', '0.12')],
      ['head shape z at the high edge', edit(GOOD, 'head radii', 'z', '0.16')],
      [
        'head shape radii 0.12, 0.16, 0.16 at both edges',
        edit(edit(GOOD, 'head radii', 'x', '0.12'), 'head radii', 'z', '0.16'),
      ],
      ['leg share at the low edge', makeTable({ legShare: 0.45 })],
      ['leg share at the high edge', makeTable({ legShare: 0.55 })],
    ];
    for (const [label, text] of R3_CASES) {
      it(`R3 [fixture] ${label} passes`, () => {
        const table = parseFitTable(text);
        expect(rangeErrors(table)).toEqual([]);
      });
    }

    it('R3 [fixture] the head shape radii 0.12, 0.16, 0.16 give exactly 0.75 and 1', () => {
      const table = parseFitTable(
        edit(edit(GOOD, 'head radii', 'x', '0.12'), 'head radii', 'z', '0.16'),
      );
      const measures = measuresOf(table);
      expect(measures.headShape.x).toBe(0.75);
      expect(measures.headShape.z).toBe(1);
      expect(rangeErrors(table)).toEqual([]);
    });

    it('R4 [fixture] height comes from crown: crown 1.7 with center and radii unchanged fails and names height', () => {
      const table = parseFitTable(edit(GOOD, 'crown', 'y', '1.7'));
      expect(measuresOf(table).height).toBe(1.7);
      const errors = rangeErrors(table);
      expect(errors.some((line) => rx('height: value 1.7 is outside the range 1.55 to 1.65').test(line))).toBe(true);
    });

    it('R5 [fixture] head count is 5.0 for crown 1.6 and radius 0.16', () => {
      const measures = measuresOf(parseFitTable(GOOD));
      expect(measures.headCount).toBeCloseTo(5.0, 12);
    });

    it('R5 [fixture] head count is 4.7059 and fails for crown 1.6 and radius 0.17', () => {
      const table = parseFitTable(edit(GOOD, 'head radii', 'y', '0.17'));
      const measures = measuresOf(table);
      expect(measures.headCount).toBeCloseTo(4.705882352941177, 12);
      const errors = rangeErrors(table);
      const pattern = rangePattern('head count', measures.headCount, 4.75, 5.25);
      expect(errors.some((line) => pattern.test(line))).toBe(true);
      expect(errors.every((line) => !line.includes('\n'))).toBe(true);
    });

    it('R6 [fixture] leg share comes from hip: a changed knee y does not change the leg share', () => {
      const base = parseFitTable(GOOD);
      const table = parseFitTable(edit(GOOD, 'knee', 'y', '0.4'));
      expect(measuresOf(table).legShare).toBe(measuresOf(base).legShare);
      expect(measuresOf(table).legShare).toBe(0.5);
      expect(rangeErrors(table)).toEqual([]);
    });
  });

  describe('Order and consistency fixture cases', () => {
    it('O1 [fixture] elbow y equal to shoulder y fails and names both rows', () => {
      const table = parseFitTable(edit(GOOD, 'elbow', 'y', '1.32'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) =>
          rx('elbow: y 1.32 must be below shoulder: y 1.32 (values must descend without a tie)').test(line),
        ),
      ).toBe(true);
    });

    it('O1 [fixture] wrist y equal to elbow y fails and names both rows', () => {
      const table = parseFitTable(edit(GOOD, 'wrist', 'y', '1.06'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) =>
          rx('wrist: y 1.06 must be below elbow: y 1.06 (values must descend without a tie)').test(line),
        ),
      ).toBe(true);
    });

    it('O1 [fixture] grip y equal to wrist y fails and names both rows', () => {
      const table = parseFitTable(edit(GOOD, 'grip', 'y', '0.84'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) =>
          rx('grip: y 0.84 must be below wrist: y 0.84 (values must descend without a tie)').test(line),
        ),
      ).toBe(true);
    });

    it('O2 [fixture] knee y equal to hip y fails', () => {
      const table = parseFitTable(edit(GOOD, 'knee', 'y', '0.8'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) =>
          rx('knee: y 0.8 must be below hip: y 0.8 (values must descend without a tie)').test(line),
        ),
      ).toBe(true);
    });

    it('O2 [fixture] ankle y of 0 fails', () => {
      const table = parseFitTable(edit(GOOD, 'ankle', 'y', '0'));
      const errors = rangeErrors(table);
      expect(errors.some((line) => rx('ankle: y 0 must be above 0').test(line))).toBe(true);
    });

    it('O3 [fixture] eyes y equal to the chin fails', () => {
      const table = parseFitTable(edit(GOOD, 'eyes', 'y', '1.28'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) => rx('eyes: y 1.28 must be above the chin y 1.28').test(line)),
      ).toBe(true);
    });

    it('O3 [fixture] eyes y equal to the crown fails', () => {
      const table = parseFitTable(edit(GOOD, 'eyes', 'y', '1.6'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) => rx('eyes: y 1.6 must be below the crown y 1.6').test(line)),
      ).toBe(true);
    });

    it('O3 [fixture] eyes y between the chin and the crown passes', () => {
      const table = parseFitTable(edit(GOOD, 'eyes', 'y', '1.4'));
      expect(rangeErrors(table)).toEqual([]);
    });

    it('O4 [fixture] a torso table with 4 rows fails and names the row count', () => {
      const text = withTorsoRows(GOOD, [
        ['0', '1.38'],
        ['0.1', '1.32'],
        ['0.13', '1.0'],
        ['0', '0.82'],
      ]);
      const errors = rangeErrors(parseFitTable(text));
      expect(
        errors.some((line) => rx('torso table: 4 rows, minimum is 5 rows').test(line)),
      ).toBe(true);
    });

    it('O4 [fixture] an ascending torso y fails and names the row', () => {
      const table = parseFitTable(editTorsoRow(GOOD, 2, 'y', '1.4'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) =>
          rx(
            'torso row 2: y 1.4 must be below torso row 1 y 1.38 (torso y values must descend without a tie)',
          ).test(line),
        ),
      ).toBe(true);
    });

    it('O4 [fixture] an equal torso y fails and names the row', () => {
      const table = parseFitTable(editTorsoRow(GOOD, 2, 'y', '1.38'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) =>
          rx(
            'torso row 2: y 1.38 must be below torso row 1 y 1.38 (torso y values must descend without a tie)',
          ).test(line),
        ),
      ).toBe(true);
    });

    it('O4 [fixture] a first torso radius above 0 fails and names the row', () => {
      const table = parseFitTable(editTorsoRow(GOOD, 1, 'radius', '0.05'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) =>
          rx('torso row 1: radius 0.05 must be 0 (first radius must be 0)').test(line),
        ),
      ).toBe(true);
    });

    it('O4 [fixture] a negative torso radius fails and names the row', () => {
      const table = parseFitTable(editTorsoRow(GOOD, 2, 'radius', '-0.1'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) => rx('torso row 2: radius -0.1 must be above 0').test(line)),
      ).toBe(true);
    });

    it('O4 [fixture] a last torso radius above 0 fails and names the row', () => {
      const table = parseFitTable(editTorsoRow(GOOD, 6, 'radius', '0.05'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) =>
          rx('torso row 6: radius 0.05 must be 0 (last radius must be 0)').test(line),
        ),
      ).toBe(true);
    });

    it('O5 [fixture] a foot toe behind the heel fails', () => {
      const table = parseFitTable(edit(GOOD, 'foot toe', 'z', '-0.08'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) =>
          rx('foot toe: z -0.08 must be above foot heel z -0.06').test(line),
        ),
      ).toBe(true);
    });

    it('O5 [fixture] a foot heel y below 0 fails', () => {
      const text = edit(GOOD, 'foot heel', 'y', '-0.01');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('fit row "foot heel": column "y": value -0.01 must be 0 or more'),
      );
    });

    it('O5 [fixture] a foot heel y at the ankle y fails', () => {
      const table = parseFitTable(edit(GOOD, 'foot heel', 'y', '0.08'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) => rx('foot heel: y 0.08 must be below ankle y 0.08').test(line)),
      ).toBe(true);
    });

    it('O5 [fixture] a foot heel y above the ankle y fails', () => {
      const table = parseFitTable(edit(GOOD, 'foot heel', 'y', '0.1'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) => rx('foot heel: y 0.1 must be below ankle y 0.08').test(line)),
      ).toBe(true);
    });

    it('O6 [fixture] crown 1.62 with center 1.44 and radius 0.16 fails and names crown', () => {
      const table = parseFitTable(edit(GOOD, 'crown', 'y', '1.62'));
      const errors = rangeErrors(table);
      expect(
        errors.some((line) =>
          rx(
            'crown: y 1.62 must equal head center y 1.44 plus head radii y 0.16 within 1e-6',
          ).test(line),
        ),
      ).toBe(true);
    });
  });
});
