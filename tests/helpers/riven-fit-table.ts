import { readFileSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Repo-relative path of the Riven Lands fit contract (matches pack.json fitContractPath). */
export const FIT_PATH = 'packs/riven-lands/fit.md';

export const REQUIRED_ROWS = [
  'head center',
  'head radii',
  'crown',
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
  'bone hips',
  'bone chest',
  'bone head',
  'bone cloak',
] as const;

export interface FitRange {
  min: number;
  max: number;
}

export const RANGES = {
  height: { min: 1.55, max: 1.65 },
  headRadius: { min: 0.15, max: 0.17 },
  headCount: { min: 4.75, max: 5.25 },
  headShape: { min: 0.75, max: 1.0 },
  legShare: { min: 0.45, max: 0.55 },
} as const satisfies Record<string, FitRange>;

export type FitCell = number | null;

export interface FitRow {
  name: string;
  x: FitCell;
  y: FitCell;
  z: FitCell;
}

export interface TorsoRow {
  radius: number;
  y: number;
}

export interface FitTable {
  rows: Map<string, FitRow>;
  torso: TorsoRow[];
}

export interface FitMeasures {
  height: number;
  headRadius: number;
  headCount: number;
  headShape: { x: number; z: number };
  legShare: number;
}

type Constraint = 'number' | 'zero' | 'positive' | 'nonnegative' | 'dash';

const MATRIX: Record<string, { x: Constraint; y: Constraint; z: Constraint }> = {
  'head center': { x: 'zero', y: 'number', z: 'zero' },
  'head radii': { x: 'positive', y: 'positive', z: 'positive' },
  crown: { x: 'dash', y: 'number', z: 'dash' },
  eyes: { x: 'positive', y: 'number', z: 'dash' },
  shoulder: { x: 'positive', y: 'number', z: 'number' },
  elbow: { x: 'positive', y: 'number', z: 'number' },
  wrist: { x: 'positive', y: 'number', z: 'number' },
  grip: { x: 'positive', y: 'number', z: 'number' },
  hip: { x: 'positive', y: 'number', z: 'number' },
  knee: { x: 'positive', y: 'number', z: 'number' },
  ankle: { x: 'positive', y: 'number', z: 'number' },
  'foot heel': { x: 'positive', y: 'nonnegative', z: 'number' },
  'foot toe': { x: 'positive', y: 'nonnegative', z: 'number' },
  'bone hips': { x: 'zero', y: 'number', z: 'number' },
  'bone chest': { x: 'zero', y: 'number', z: 'number' },
  'bone head': { x: 'zero', y: 'number', z: 'number' },
  'bone cloak': { x: 'zero', y: 'number', z: 'number' },
};

const NUMBER_RE = /^-?[0-9]+(\.[0-9]+)?$/;
const TOLERANCE = 1e-9;

function visibleLines(text: string): string[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let fence: '```' | '~~~' | null = null;
  for (const line of lines) {
    const trimmed = line.trim();
    if (fence === null) {
      if (trimmed.startsWith('```')) {
        fence = '```';
        out.push('');
        continue;
      }
      if (trimmed.startsWith('~~~')) {
        fence = '~~~';
        out.push('');
        continue;
      }
      out.push(line);
    } else {
      if (trimmed.startsWith(fence)) fence = null;
      out.push('');
    }
  }
  return out;
}

function isHeading(line: string): boolean {
  return /^#{1,6}(\s|$)/.test(line.trim());
}

function findHeading(lines: string[], heading: string): number {
  for (let i = 0; i < lines.length; i++) {
    if ((lines[i] ?? '').trim() === heading) return i;
  }
  return -1;
}

function splitRow(line: string): string[] {
  let text = line.trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|')) text = text.slice(0, -1);
  return text.split('|').map((cell) => cell.trim());
}

function isSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitRow(trimmed);
  return cells.length > 0 && cells.every((cell) => /^:?-+:?$/.test(cell));
}

interface LocatedTable {
  header: string[];
  dataLines: string[];
}

function locateTable(
  lines: string[],
  heading: string,
  missingHeadingMessage: string,
  missingTableMessage: string,
): LocatedTable {
  const headingIndex = findHeading(lines, heading);
  if (headingIndex < 0) throw new Error(missingHeadingMessage);

  let headerIndex = -1;
  for (let i = headingIndex + 1; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (isHeading(line)) break;
    const trimmed = line.trim();
    if (trimmed !== '' && trimmed.includes('|')) {
      headerIndex = i;
      break;
    }
  }
  if (headerIndex < 0) throw new Error(missingTableMessage);

  const headerLine = lines[headerIndex] ?? '';
  const header = splitRow(headerLine);
  return { header, dataLines: [] };
}

function collectDataLines(lines: string[], headerIndex: number): string[] {
  const data: string[] = [];
  for (let i = headerIndex + 2; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();
    if (trimmed === '' || isHeading(line) || !trimmed.includes('|')) break;
    data.push(line);
  }
  return data;
}

function checkSeparator(
  tableLabel: string,
  lines: string[],
  headerIndex: number,
  headerLength: number,
): void {
  const separator = lines[headerIndex + 1];
  if (separator === undefined || !isSeparatorLine(separator)) {
    throw new Error(`${tableLabel}: missing separator line after the header`);
  }
  const cells = splitRow(separator);
  if (cells.length !== headerLength) {
    throw new Error(`${tableLabel}: separator has ${cells.length} columns; header has ${headerLength}`);
  }
}

function normalizeName(raw: string): string {
  let name = raw.trim();
  if (name.length >= 2 && name.startsWith('`') && name.endsWith('`')) {
    name = name.slice(1, -1).trim();
  }
  return name;
}

function parseFitCell(name: string, column: string, raw: string): FitCell {
  if (raw === '-') return null;
  if (!NUMBER_RE.test(raw)) {
    throw new Error(
      `fit row "${name}": column "${column}": value "${raw}" is not a plain number or "-"`,
    );
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    throw new Error(`fit row "${name}": column "${column}": value "${raw}" is not a finite number`);
  }
  return value;
}

function checkConstraint(
  name: string,
  column: 'x' | 'y' | 'z',
  raw: string,
  cell: FitCell,
  constraint: Constraint,
): void {
  if (constraint === 'dash') {
    if (cell !== null) {
      throw new Error(
        `fit row "${name}": column "${column}": value "${raw}" is not allowed; this cell requires "-"`,
      );
    }
    return;
  }
  if (cell === null) {
    throw new Error(
      `fit row "${name}": column "${column}": "-" is not allowed; this cell requires a number`,
    );
  }
  if (constraint === 'zero' && cell !== 0) {
    throw new Error(`fit row "${name}": column "${column}": value ${cell} must be 0`);
  }
  if (constraint === 'positive' && !(cell > 0)) {
    throw new Error(`fit row "${name}": column "${column}": value ${cell} must be above 0`);
  }
  if (constraint === 'nonnegative' && !(cell >= 0)) {
    throw new Error(`fit row "${name}": column "${column}": value ${cell} must be 0 or more`);
  }
}

function parseBaseRows(lines: string[]): Map<string, FitRow> {
  const located = locateTable(
    lines,
    '## The base (1x)',
    'no proportion table: missing exact heading line "## The base (1x)"',
    'no proportion table: missing pipe table under "## The base (1x)"',
  );
  const expectedHeader = ['Measure', 'x', 'y', 'z'];
  if (located.header.join(' | ') !== expectedHeader.join(' | ')) {
    throw new Error(
      `base table: header must be "${expectedHeader.join(' | ')}", got "${located.header.join(' | ')}"`,
    );
  }
  const headingIndex = findHeading(lines, '## The base (1x)');
  let headerIndex = -1;
  for (let i = headingIndex + 1; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (isHeading(line)) break;
    const trimmed = line.trim();
    if (trimmed !== '' && trimmed.includes('|')) {
      headerIndex = i;
      break;
    }
  }
  if (headerIndex < 0) {
    throw new Error('no proportion table: missing pipe table under "## The base (1x)"');
  }
  checkSeparator('base table', lines, headerIndex, located.header.length);

  const rows = new Map<string, FitRow>();
  for (const line of collectDataLines(lines, headerIndex)) {
    const cells = splitRow(line);
    const name = normalizeName(cells[0] ?? '');
    if (cells.length !== 4) {
      throw new Error(`fit row "${name}": expected 4 cells, got ${cells.length}`);
    }
    if (name === '') throw new Error('fit row "": row name is empty');
    if (rows.has(name)) throw new Error(`fit row "${name}": duplicate row name`);
    const rawX = cells[1] ?? '';
    const rawY = cells[2] ?? '';
    const rawZ = cells[3] ?? '';
    const x = parseFitCell(name, 'x', rawX);
    const y = parseFitCell(name, 'y', rawY);
    const z = parseFitCell(name, 'z', rawZ);
    const spec = MATRIX[name];
    if (spec) {
      checkConstraint(name, 'x', rawX, x, spec.x);
      checkConstraint(name, 'y', rawY, y, spec.y);
      checkConstraint(name, 'z', rawZ, z, spec.z);
    }
    rows.set(name, { name, x, y, z });
  }
  for (const required of REQUIRED_ROWS) {
    if (!rows.has(required)) {
      throw new Error(`fit row "${required}": missing required row`);
    }
  }
  return rows;
}

function parseTorso(lines: string[]): TorsoRow[] {
  const located = locateTable(
    lines,
    '## Torso revolve',
    'no torso table: missing exact heading line "## Torso revolve"',
    'no torso table: missing pipe table under "## Torso revolve"',
  );
  const expectedHeader = ['Radius', 'y'];
  if (located.header.join(' | ') !== expectedHeader.join(' | ')) {
    throw new Error(
      `torso table: header must be "${expectedHeader.join(' | ')}", got "${located.header.join(' | ')}"`,
    );
  }
  const headingIndex = findHeading(lines, '## Torso revolve');
  let headerIndex = -1;
  for (let i = headingIndex + 1; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (isHeading(line)) break;
    const trimmed = line.trim();
    if (trimmed !== '' && trimmed.includes('|')) {
      headerIndex = i;
      break;
    }
  }
  if (headerIndex < 0) {
    throw new Error('no torso table: missing pipe table under "## Torso revolve"');
  }
  checkSeparator('torso table', lines, headerIndex, located.header.length);

  const rows: TorsoRow[] = [];
  let rowNumber = 0;
  for (const line of collectDataLines(lines, headerIndex)) {
    rowNumber += 1;
    const cells = splitRow(line);
    if (cells.length !== 2) {
      throw new Error(`torso table row ${rowNumber}: expected 2 cells, got ${cells.length}`);
    }
    const parseTorsoNumber = (column: string, raw: string): number => {
      if (raw === '-' || !NUMBER_RE.test(raw)) {
        throw new Error(
          `torso table row ${rowNumber}: column "${column}": value "${raw}" is not a plain number`,
        );
      }
      const value = Number(raw);
      if (!Number.isFinite(value)) {
        throw new Error(
          `torso table row ${rowNumber}: column "${column}": value "${raw}" is not a finite number`,
        );
      }
      return value;
    };
    const radius = parseTorsoNumber('Radius', cells[0] ?? '');
    const y = parseTorsoNumber('y', cells[1] ?? '');
    rows.push({ radius, y });
  }
  return rows;
}

export function parseFitTable(text: string): FitTable {
  const lines = visibleLines(text);
  const rows = parseBaseRows(lines);
  const torso = parseTorso(lines);
  return { rows, torso };
}

export function readFitTable(path: string = FIT_PATH): FitTable {
  const resolved = isAbsolute(path) ? path : resolve(ROOT, path);
  const text = readFileSync(resolved, 'utf8');
  try {
    return parseFitTable(text);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${path}: ${message}`);
  }
}

function requireRow(table: FitTable, name: string): FitRow {
  const row = table.rows.get(name);
  if (!row) throw new Error(`fit row "${name}": missing required row`);
  return row;
}

function requireNumber(row: FitRow, column: 'x' | 'y' | 'z'): number {
  const value = row[column];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`fit row "${row.name}": column "${column}": value is not a finite number`);
  }
  return value;
}

export function measuresOf(table: FitTable): FitMeasures {
  const crownY = requireNumber(requireRow(table, 'crown'), 'y');
  const radii = requireRow(table, 'head radii');
  const radiiX = requireNumber(radii, 'x');
  const radiiY = requireNumber(radii, 'y');
  const radiiZ = requireNumber(radii, 'z');
  const hipY = requireNumber(requireRow(table, 'hip'), 'y');
  return {
    height: crownY,
    headRadius: radiiY,
    headCount: crownY / (2 * radiiY),
    headShape: { x: radiiX / radiiY, z: radiiZ / radiiY },
    legShare: hipY / crownY,
  };
}

export function rangeErrors(table: FitTable): string[] {
  const errors: string[] = [];
  const measures = measuresOf(table);
  const checkRange = (label: string, value: number, range: FitRange): void => {
    if (value < range.min - TOLERANCE || value > range.max + TOLERANCE) {
      errors.push(`${label}: value ${value} is outside the range ${range.min} to ${range.max}`);
    }
  };
  checkRange('height', measures.height, RANGES.height);
  checkRange('head radius', measures.headRadius, RANGES.headRadius);
  checkRange('head count', measures.headCount, RANGES.headCount);
  checkRange('head shape x', measures.headShape.x, RANGES.headShape);
  checkRange('head shape z', measures.headShape.z, RANGES.headShape);
  checkRange('leg share', measures.legShare, RANGES.legShare);

  const yOf = (name: string): number => requireNumber(requireRow(table, name), 'y');
  const descending = (upper: string, lower: string): void => {
    const upperY = yOf(upper);
    const lowerY = yOf(lower);
    if (!(lowerY < upperY)) {
      errors.push(
        `${lower}: y ${lowerY} must be below ${upper}: y ${upperY} (values must descend without a tie)`,
      );
    }
  };
  descending('shoulder', 'elbow');
  descending('elbow', 'wrist');
  descending('wrist', 'grip');
  descending('hip', 'knee');
  descending('knee', 'ankle');
  const ankleY = yOf('ankle');
  if (!(ankleY > 0)) errors.push(`ankle: y ${ankleY} must be above 0`);

  const crownY = yOf('crown');
  const headCenterY = yOf('head center');
  const headRadiusY = requireNumber(requireRow(table, 'head radii'), 'y');
  const eyesY = yOf('eyes');
  const chinY = headCenterY - headRadiusY;
  if (!(eyesY > chinY)) errors.push(`eyes: y ${eyesY} must be above the chin y ${chinY}`);
  if (!(eyesY < crownY)) errors.push(`eyes: y ${eyesY} must be below the crown y ${crownY}`);

  const expectedCrown = headCenterY + headRadiusY;
  if (Math.abs(crownY - expectedCrown) > 1e-6) {
    errors.push(
      `crown: y ${crownY} must equal head center y ${headCenterY} plus head radii y ${headRadiusY} within 1e-6`,
    );
  }

  const torso = table.torso;
  if (torso.length < 5) {
    errors.push(`torso table: ${torso.length} rows, minimum is 5 rows`);
  }
  if (torso.length > 0) {
    const first = torso[0]!;
    const last = torso[torso.length - 1]!;
    if (first.radius !== 0) {
      errors.push(`torso row 1: radius ${first.radius} must be 0 (first radius must be 0)`);
    }
    if (last.radius !== 0) {
      errors.push(
        `torso row ${torso.length}: radius ${last.radius} must be 0 (last radius must be 0)`,
      );
    }
    for (let i = 1; i < torso.length - 1; i++) {
      const row = torso[i]!;
      if (!(row.radius > 0)) {
        errors.push(`torso row ${i + 1}: radius ${row.radius} must be above 0`);
      }
    }
    for (let i = 0; i < torso.length - 1; i++) {
      const upper = torso[i]!;
      const lower = torso[i + 1]!;
      if (!(lower.y < upper.y)) {
        errors.push(
          `torso row ${i + 2}: y ${lower.y} must be below torso row ${i + 1} y ${upper.y} (torso y values must descend without a tie)`,
        );
      }
    }
  }

  const heel = requireRow(table, 'foot heel');
  const toe = requireRow(table, 'foot toe');
  const heelY = requireNumber(heel, 'y');
  const toeY = requireNumber(toe, 'y');
  const heelZ = requireNumber(heel, 'z');
  const toeZ = requireNumber(toe, 'z');
  if (!(heelY < ankleY)) errors.push(`foot heel: y ${heelY} must be below ankle y ${ankleY}`);
  if (!(toeY < ankleY)) errors.push(`foot toe: y ${toeY} must be below ankle y ${ankleY}`);
  if (!(toeZ > heelZ)) errors.push(`foot toe: z ${toeZ} must be above foot heel z ${heelZ}`);

  return errors;
}
