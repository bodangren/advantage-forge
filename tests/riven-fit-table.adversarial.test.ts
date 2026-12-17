import { describe, expect, it } from 'vitest';
import {
  REQUIRED_ROWS,
  parseFitTable,
  rangeErrors,
  readFitTable,
} from './helpers/riven-fit-table.js';
import type { FitTable } from './helpers/riven-fit-table.js';

const VALID = [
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
  '| 0 | 1.27 |',
  '| 0.1 | 1.26 |',
  '| 0.14 | 1.18 |',
  '| 0.13 | 1.0 |',
  '| 0.12 | 0.86 |',
  '| 0 | 0.78 |',
  '',
].join('\n');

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

function replaceOnce(text: string, search: string, replacement: string): string {
  const index = text.indexOf(search);
  if (index < 0) throw new Error(`adversarial edit: "${search}" not found`);
  if (text.indexOf(search, index + search.length) >= 0) {
    throw new Error(`adversarial edit: "${search}" is not unique`);
  }
  return text.slice(0, index) + replacement + text.slice(index + search.length);
}

function mapBaseRow(
  text: string,
  name: string,
  change: (line: string) => string | null,
): string {
  let changed = false;
  const lines = text.split('\n').map((line) => {
    if (changed || !line.includes('|')) return line;
    const cells = cellsOfLine(line);
    if (cells.length !== 4 || normalizeRowName(cells[0] ?? '') !== name) return line;
    changed = true;
    const next = change(line);
    return next === null ? null : next;
  });
  if (!changed) throw new Error(`adversarial edit: row "${name}" not found`);
  return lines.filter((line): line is string => line !== null).join('\n');
}

function editRow(
  text: string,
  name: string,
  column: 'x' | 'y' | 'z',
  value: string,
): string {
  const index = column === 'x' ? 1 : column === 'y' ? 2 : 3;
  return mapBaseRow(text, name, (line) => {
    const cells = cellsOfLine(line);
    cells[index] = value;
    return `| ${cells.join(' | ')} |`;
  });
}

function removeRow(text: string, name: string): string {
  return mapBaseRow(text, name, () => null);
}

function editTorsoTop(text: string, y: number): string {
  return replaceOnce(text, '| 0 | 1.27 |', `| 0 | ${y} |`);
}

function errorOf(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('expected an error, but the call returned');
}

function numberCell(table: FitTable, name: string, column: 'x' | 'y' | 'z'): number {
  const row = table.rows.get(name);
  if (!row) throw new Error(`fit row "${name}": missing from parsed table`);
  const value = row[column];
  if (typeof value !== 'number') {
    throw new Error(`fit row "${name}": column "${column}": not a number`);
  }
  return value;
}

function torsoClearsHead(table: FitTable): boolean {
  const chinY = numberCell(table, 'head center', 'y') - numberCell(table, 'head radii', 'y');
  const top = table.torso[0];
  return top !== undefined && top.y < chinY;
}

describe('Phase 1 adversarial fit table probes', () => {
  describe('ADV-1 required-row completeness (kills M15)', () => {
    it('ADV-1 [fixture] control: the valid fixture parses with 17 rows and no range error', () => {
      const table = parseFitTable(VALID);
      expect(table.rows.size).toBe(17);
      expect(REQUIRED_ROWS.length).toBe(17);
      expect(rangeErrors(table)).toEqual([]);
    });

    for (const name of REQUIRED_ROWS) {
      it(`ADV-1 [fixture] a missing ${name} row fails and names the row`, () => {
        const text = removeRow(VALID, name);
        expect(errorOf(() => parseFitTable(text))).toMatch(
          rx(`fit row "${name}": missing required row`),
        );
      });
    }

    it('ADV-1 [fixture] the four midline bone rows are required even though rangeErrors does not read them', () => {
      const midline = ['bone hips', 'bone chest', 'bone head', 'bone cloak'];
      expect(midline.length).toBe(4);
      for (const name of midline) {
        const without = removeRow(VALID, name);
        expect(errorOf(() => parseFitTable(without))).toMatch(
          rx(`fit row "${name}": missing required row`),
        );
      }
    });
  });

  describe('ADV-2 foot height matrix (kills M16)', () => {
    for (const name of ['foot heel', 'foot toe']) {
      it(`ADV-2 [fixture] ${name} y below ground fails and names the row`, () => {
        const text = editRow(VALID, name, 'y', '-0.01');
        expect(errorOf(() => parseFitTable(text))).toMatch(
          rx(`fit row "${name}": column "y": value -0.01 must be 0 or more`),
        );
      });
    }
  });

  describe('ADV-3 foot toe below ankle (kills M17)', () => {
    for (const y of ['0.08', '0.09']) {
      it(`ADV-3 [fixture] foot toe y ${y} at or above ankle y 0.08 fails`, () => {
        const table = parseFitTable(editRow(VALID, 'foot toe', 'y', y));
        const errors = rangeErrors(table);
        expect(errors.length).toBeGreaterThan(0);
        expect(
          errors.some((line) => rx(`foot toe: y ${y} must be below ankle y 0.08`).test(line)),
        ).toBe(true);
        expect(errors.every((line) => !line.includes('\n'))).toBe(true);
      });
    }
  });

  describe('ADV-4 table separators (kills M18 and M19)', () => {
    it('ADV-4 [fixture] a short base separator fails and names both column counts', () => {
      const text = replaceOnce(VALID, '| --- | --- | --- | --- |', '| --- | --- | --- |');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('base table: separator has 3 columns; header has 4'),
      );
    });

    it('ADV-4 [fixture] a long base separator fails and names both column counts', () => {
      const text = replaceOnce(
        VALID,
        '| --- | --- | --- | --- |',
        '| --- | --- | --- | --- | --- |',
      );
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('base table: separator has 5 columns; header has 4'),
      );
    });

    it('ADV-4 [fixture] a missing torso separator fails and names the torso table', () => {
      const text = replaceOnce(VALID, '| Radius | y |\n| --- | --- |\n', '| Radius | y |\n');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('torso table: missing separator line after the header'),
      );
    });

    it('ADV-4 [fixture] a long torso separator fails and names both column counts', () => {
      const text = replaceOnce(
        VALID,
        '| Radius | y |\n| --- | --- |',
        '| Radius | y |\n| --- | --- | --- |',
      );
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('torso table: separator has 3 columns; header has 2'),
      );
    });
  });

  describe('ADV-5 eyes x sign (kills M21)', () => {
    for (const x of ['0', '-0.05']) {
      it(`ADV-5 [fixture] eyes x ${x} fails and names the row`, () => {
        const text = editRow(VALID, 'eyes', 'x', x);
        expect(errorOf(() => parseFitTable(text))).toMatch(
          rx(`fit row "eyes": column "x": value ${x} must be above 0`),
        );
      });
    }
  });

  describe('ADV-6 torso-to-head clearance on the real fit.md (kills F-MUT-1)', () => {
    it('ADV-6 [real] the real fit.md passes rangeErrors with the torso top below the chin and hem below the hip', () => {
      const table = readFitTable();
      expect(rangeErrors(table)).toEqual([]);
      expect(table.torso.length).toBeGreaterThanOrEqual(5);
      const hipY = numberCell(table, 'hip', 'y');
      const hem = table.torso[table.torso.length - 1];
      expect(hem).toBeDefined();
      if (!hem) throw new Error('expected a torso hem row');
      expect(torsoClearsHead(table)).toBe(true);
      expect(hem.y).toBeLessThan(hipY);
      expect(hem.y).toBeGreaterThan(0);
    });

    it('ADV-6 [fixture] a torso top at or above the chin fails the clearance predicate', () => {
      const chinY = 1.44 - 0.16;
      for (const topY of [1.28, 1.31]) {
        const table = parseFitTable(editTorsoTop(VALID, topY));
        expect(table.torso.length).toBeGreaterThanOrEqual(5);
        expect(table.torso[0]?.y).toBeGreaterThanOrEqual(chinY);
        expect(torsoClearsHead(table)).toBe(false);
      }
    });
  });

  describe('ADV-7 crown tolerance boundary (1e-6 m)', () => {
    it('ADV-7 [fixture] a crown 0.5e-6 m above center plus radius passes', () => {
      const table = parseFitTable(editRow(VALID, 'crown', 'y', '1.6000005'));
      expect(rangeErrors(table)).toEqual([]);
    });

    it('ADV-7 [fixture] a crown 2e-6 m above center plus radius fails and names crown', () => {
      const table = parseFitTable(editRow(VALID, 'crown', 'y', '1.600002'));
      const errors = rangeErrors(table);
      expect(errors.length).toBeGreaterThan(0);
      expect(
        errors.some((line) =>
          rx(
            'crown: y 1.600002 must equal head center y 1.44 plus head radii y 0.16 within 1e-6',
          ).test(line),
        ),
      ).toBe(true);
      expect(errors.every((line) => !line.includes('\n'))).toBe(true);
    });
  });

  describe('ADV-8 numeric extremes', () => {
    it('ADV-8 [fixture] a 400-digit base cell overflows to Infinity and fails', () => {
      const huge = '9'.repeat(400);
      const text = editRow(VALID, 'head radii', 'x', huge);
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx(`fit row "head radii": column "x": value "${huge}" is not a finite number`),
      );
    });

    it('ADV-8 [fixture] a tiny positive cell that underflows to zero fails the positive rule', () => {
      const tiny = `0.${'0'.repeat(400)}1`;
      const text = editRow(VALID, 'eyes', 'x', tiny);
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('fit row "eyes": column "x": value 0 must be above 0'),
      );
    });

    it('ADV-8 [fixture] a 400-digit torso radius overflows to Infinity and fails', () => {
      const huge = '9'.repeat(400);
      const text = replaceOnce(VALID, '| 0.14 | 1.18 |', `| ${huge} | 1.18 |`);
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx(`torso table row 3: column "Radius": value "${huge}" is not a finite number`),
      );
    });
  });

  describe('ADV-9 row names (C4)', () => {
    it('ADV-9 [fixture] a backticked duplicate of hip fails and names hip', () => {
      const text = replaceOnce(
        VALID,
        '| hip | 0.09 | 0.8 | 0 |',
        '| hip | 0.09 | 0.8 | 0 |\n| `hip` | 0.09 | 0.79 | 0 |',
      );
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('fit row "hip": duplicate row name'),
      );
    });

    it('ADV-9 [fixture] a differently cased row name does not satisfy the required lower-case row', () => {
      const text = replaceOnce(VALID, '| hip | 0.09 | 0.8 | 0 |', '| `Hip` | 0.09 | 0.8 | 0 |');
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('fit row "hip": missing required row'),
      );
    });
  });

  describe('ADV-10 fenced blocks (C2)', () => {
    it('ADV-10 [fixture] a tilde fence with decoy headings and tables is ignored', () => {
      const decoy = [
        '~~~md',
        '## The base (1x)',
        '| Measure | x | y | z |',
        '| --- | --- | --- | --- |',
        '| head center | 9 | 9 | 9 |',
        '## Torso revolve',
        '| Radius | y |',
        '| --- | --- |',
        '| 0.5 | 9 |',
        '~~~',
        '',
      ].join('\n');
      const parsed = parseFitTable(decoy + VALID);
      expect(parsed.rows.size).toBe(17);
      expect(parsed.torso.length).toBe(6);
      expect(rangeErrors(parsed)).toEqual([]);
    });

    it('ADV-10 [fixture] an unclosed fence before the tables fails closed with no proportion table', () => {
      const text = '```md\n' + VALID;
      expect(errorOf(() => parseFitTable(text))).toMatch(
        rx('no proportion table: missing exact heading line "## The base (1x)"'),
      );
    });
  });
});
