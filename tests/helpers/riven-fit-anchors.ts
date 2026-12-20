import { readFileSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOCKETS } from '../../src/equip.js';
import type { Socket } from '../../src/equip.js';
import type { FitTable } from './riven-fit-table.js';

// The reader and the checkers of the display scale and anchor table of packs/riven-lands/fit.md
// (Phase 3 Task 2, strategy section 6.6, rules A1 to A9). The Red role writes this file. The Green
// role writes only the table in fit.md, so the grammar cannot adapt to the table.

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Repo-relative path of the Riven Lands fit contract (matches pack.json fitContractPath). */
export const FIT_PATH = 'packs/riven-lands/fit.md';

/** Rule A1: the exact heading line of the anchors table. */
export const ANCHORS_HEADING = '## Display scale and anchors';

/** Rule A2: the header cells, in this order. */
export const ANCHOR_HEADER = ['Socket', 'Classes', 'Display scale', 'Fit shape', 'Anchor bone', 'Worn scales', 'Measured reason'] as const;

/** Rule A4: the token for the exact hand fit. It is never written as a decimal. */
export const RATIO_TOKEN = '1/0.72';
export const RATIO_VALUE = 1 / 0.72;

/** The 11 socket names of the fit contract (the keys of the chibi `SOCKETS`). */
export const SOCKET_NAMES: readonly string[] = Object.keys(SOCKETS);

/** The tolerance of rule A5 for a worn scale. */
export const SCALE_TOLERANCE = 1e-9;

/** The measure of the reference shield (strategy section 6.4): the chibi tower shield, 0.47 m, at 1.6 times. */
export const SHIELD_HALF_HEIGHT = (0.47 * 1.6) / 2;
export const GROUND_LIMIT = 0.015;
export const CHIN_LIMIT = 0.03;
export const REASON_TOLERANCE = 0.005;

export interface ScaleItem {
  /** The text of the item as written. */
  raw: string;
  value: number;
}

export interface AnchorRow {
  socket: string;
  classes: string;
  displayScale: ScaleItem[];
  fitShape: string;
  anchorBone: string;
  wornScales: ScaleItem[];
  measuredReason: string;
}

/** A table that holds the socket data of a pack: the `sockets` field of a `SocketTable`. */
export interface TableLike {
  readonly sockets: Readonly<Record<string, Socket>>;
}

const NUMBER_RE = /^-?[0-9]+(\.[0-9]+)?$/;

// ----------------------------------------------------------------------------- text reading

/** Lines with every fenced block (``` or ~~~) blanked, so a heading or a table in a fence does not count (rule A1). */
function visibleLines(text: string): string[] {
  const out: string[] = [];
  let fence: '```' | '~~~' | null = null;
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    const trimmed = line.trim();
    if (fence === null) {
      if (trimmed.startsWith('```')) {
        fence = '```';
        out.push('');
      } else if (trimmed.startsWith('~~~')) {
        fence = '~~~';
        out.push('');
      } else out.push(line);
    } else {
      if (trimmed.startsWith(fence)) fence = null;
      out.push('');
    }
  }
  return out;
}

const isHeading = (line: string): boolean => /^#{1,6}(\s|$)/.test(line.trim());

function splitRow(line: string): string[] {
  let text = line.trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|')) text = text.slice(0, -1);
  return text.split('|').map((cell) => cell.trim());
}

function isSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitRow(trimmed);
  return cells.length > 0 && cells.every((cell) => /^:?-+:?$/.test(cell));
}

/** One pair of backticks around a cell is removed (rule A3). */
function unquote(raw: string): string {
  const text = raw.trim();
  return text.length >= 2 && text.startsWith('`') && text.endsWith('`') ? text.slice(1, -1).trim() : text;
}

/** Rule A4: a list cell has items separated by `, `. An item is a plain number or the token `1/0.72`. */
function parseList(socket: string, column: string, raw: string): ScaleItem[] {
  const items = raw.split(', ');
  return items.map((item) => {
    if (item === RATIO_TOKEN) return { raw: item, value: RATIO_VALUE };
    if (!NUMBER_RE.test(item)) {
      throw new Error(`anchor row "${socket}": column "${column}": cell "${raw}" holds "${item}", which is not a plain number or the token ${RATIO_TOKEN}`);
    }
    return { raw: item, value: Number(item) };
  });
}

/**
 * Parse the anchors table of a fit contract text. The heading `## Display scale and anchors` and its
 * table must exist, or the message starts with `no anchor table`. The table is the first pipe table
 * after the heading and before the next heading. The parser checks the header, the separator, the
 * cell count of each row, and the grammar of the two list columns. It does not check the socket set.
 */
export function parseAnchorTable(text: string): AnchorRow[] {
  const lines = visibleLines(text);
  const headingIndex = lines.findIndex((line) => line.trim() === ANCHORS_HEADING);
  if (headingIndex < 0) throw new Error(`no anchor table: missing exact heading line "${ANCHORS_HEADING}"`);

  let headerIndex = -1;
  for (let i = headingIndex + 1; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (isHeading(line)) break;
    if (line.trim() !== '' && line.includes('|')) {
      headerIndex = i;
      break;
    }
  }
  if (headerIndex < 0) throw new Error(`no anchor table: missing pipe table under "${ANCHORS_HEADING}"`);

  const header = splitRow(lines[headerIndex] ?? '');
  if (header.join(' | ') !== ANCHOR_HEADER.join(' | ')) {
    throw new Error(`anchor table: header must be "${ANCHOR_HEADER.join(' | ')}", got "${header.join(' | ')}"`);
  }
  const separator = lines[headerIndex + 1];
  if (separator === undefined || !isSeparator(separator)) throw new Error('anchor table: missing separator line after the header');
  const separatorCells = splitRow(separator);
  if (separatorCells.length !== ANCHOR_HEADER.length) {
    throw new Error(`anchor table: separator has ${separatorCells.length} columns; header has ${ANCHOR_HEADER.length}`);
  }

  const rows: AnchorRow[] = [];
  for (let i = headerIndex + 2; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();
    if (trimmed === '' || isHeading(line) || !trimmed.includes('|')) break;
    const cells = splitRow(line);
    const socket = unquote(cells[0] ?? '');
    if (cells.length !== ANCHOR_HEADER.length) {
      throw new Error(`anchor table: row "${socket}" has ${cells.length} cells; the header has ${ANCHOR_HEADER.length}`);
    }
    rows.push({
      socket,
      classes: cells[1] ?? '',
      displayScale: parseList(socket, 'Display scale', cells[2] ?? ''),
      fitShape: cells[3] ?? '',
      anchorBone: unquote(cells[4] ?? ''),
      wornScales: parseList(socket, 'Worn scales', cells[5] ?? ''),
      measuredReason: cells[6] ?? '',
    });
  }
  return rows;
}

/** Read the anchors table of the fit contract (the real file by default). */
export function readAnchorTable(path: string = FIT_PATH): AnchorRow[] {
  const resolved = isAbsolute(path) ? path : resolve(ROOT, path);
  const text = readFileSync(resolved, 'utf8');
  try {
    return parseAnchorTable(text);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Keep the label first, so a reader of the failure sees `no anchor table` before the path.
    throw new Error(message.startsWith('no anchor table') ? `${message} (${path})` : `${path}: ${message}`);
  }
}

// ----------------------------------------------------------------------------- the rules

/** Rule A3: one row for each socket name. A missing, an unknown, or a duplicate socket is an error that names the socket. */
export function socketSetErrors(rows: readonly AnchorRow[], names: readonly string[] = SOCKET_NAMES): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (!names.includes(row.socket)) errors.push(`anchor row "${row.socket}": not a socket of the fit contract`);
    else if (seen.has(row.socket)) errors.push(`anchor row "${row.socket}": duplicate row`);
    seen.add(row.socket);
  }
  for (const name of names) if (!seen.has(name)) errors.push(`anchor row "${name}": missing row for the socket`);
  return errors;
}

/** Rule A6: the display scales of a socket, from its chibi worn scales. 2 gives 1.25, 1 gives 1, 1/0.45 gives 1. A repeat drops. */
export function expectedDisplayScales(chibiScales: readonly number[]): number[] {
  const out: number[] = [];
  for (const scale of chibiScales) {
    const value = Math.abs(scale - 2) < 1e-9 ? Math.round(scale / 1.6 / 0.05) * 0.05 : 1;
    const rounded = Math.round(value * 100) / 100;
    if (!out.some((v) => Math.abs(v - rounded) < 1e-9)) out.push(rounded);
  }
  return out;
}

const sameList = (a: readonly number[], b: readonly number[], tolerance: number): boolean =>
  a.length === b.length && a.every((v, i) => Math.abs(v - b[i]!) <= tolerance);

/** Rule A3 and the column `Anchor bone` (AN-3): the bone of the row equals the bone of the table. */
export function anchorBoneErrors(row: AnchorRow, table: TableLike): string[] {
  const socket = table.sockets[row.socket];
  if (!socket) return [`anchor row "${row.socket}": column "Anchor bone": the table has no such socket`];
  return row.anchorBone === socket.bone ? [] : [`anchor row "${row.socket}": column "Anchor bone": "${row.anchorBone}" differs from the bone "${socket.bone}" of the socket table`];
}

/** Rule A5 (AN-4): `Worn scales` equals the scales of the table in order within 1e-9. A hand fit is the token, never a decimal. */
export function wornScaleErrors(row: AnchorRow, table: TableLike): string[] {
  const socket = table.sockets[row.socket];
  if (!socket) return [`anchor row "${row.socket}": column "Worn scales": the table has no such socket`];
  const errors: string[] = [];
  const got = row.wornScales.map((item) => item.value);
  if (!sameList(got, socket.scales, SCALE_TOLERANCE)) {
    errors.push(`anchor row "${row.socket}": column "Worn scales": ${row.wornScales.map((i) => i.raw).join(', ')} differs from the scales ${socket.scales.join(', ')} of the socket table (in order)`);
  }
  socket.scales.forEach((scale, i) => {
    const item = row.wornScales[i];
    if (Math.abs(scale - RATIO_VALUE) <= SCALE_TOLERANCE && item !== undefined && item.raw !== RATIO_TOKEN) {
      errors.push(`anchor row "${row.socket}": column "Worn scales": the hand fit is written "${item.raw}"; it must be the token ${RATIO_TOKEN}`);
    }
  });
  return errors;
}

/** Rule A6 (AN-5): `Display scale` is the class factor of the chibi scales of the socket. */
export function displayScaleErrors(row: AnchorRow, chibiScales: readonly number[] = SOCKETS[row.socket as keyof typeof SOCKETS]?.scales ?? []): string[] {
  const expected = expectedDisplayScales(chibiScales);
  const got = row.displayScale.map((item) => item.value);
  return sameList(got, expected, SCALE_TOLERANCE)
    ? []
    : [`anchor row "${row.socket}": column "Display scale": ${row.displayScale.map((i) => i.raw).join(', ')} differs from the class factor ${expected.join(', ')}`];
}

/** Rule A7 (AN-6): `Classes`, `Fit shape`, and `Measured reason` are not empty and not `-`. */
export function textCellErrors(row: AnchorRow): string[] {
  const errors: string[] = [];
  for (const [column, cell] of [['Classes', row.classes], ['Fit shape', row.fitShape], ['Measured reason', row.measuredReason]] as const) {
    const text = cell.trim();
    if (text === '' || text === '-') errors.push(`anchor row "${row.socket}": column "${column}": the cell is empty`);
  }
  return errors;
}

/** Rule A9 (AN-9): no `Worn scales` list holds a chibi 2x scale or the chibi hand fit 1/0.45. */
export function chibiScaleErrors(row: AnchorRow): string[] {
  return row.wornScales
    .filter((item) => Math.abs(item.value - 2) < 1e-9 || Math.abs(item.value - 1 / 0.45) < 1e-3)
    .map((item) => `anchor row "${row.socket}": column "Worn scales": "${item.raw}" is a Chibi Quest scale`);
}

/** The clearances of the reference shield at the socket point (strategy section 6.4). */
export function shieldClearances(at: readonly number[], fit: FitTable): { ground: number; chin: number } {
  const head = fit.rows.get('head center');
  const radii = fit.rows.get('head radii');
  if (!head || head.y === null || !radii || radii.y === null) throw new Error('fit rows "head center" and "head radii" are required for the shield clearances');
  const chinY = head.y - radii.y;
  const y = at[1]!;
  return { ground: y - SHIELD_HALF_HEIGHT, chin: chinY - (y + SHIELD_HALF_HEIGHT) };
}

const LABELED = (label: string): RegExp => new RegExp(`${label} (-?[0-9]+(?:\\.[0-9]+)?) m(?![A-Za-z0-9])`);

/** Rule A8 (AN-8, AN-F10): the reason of the shield holds `ground clearance <n> m` and `chin clearance <n> m`. */
export function shieldReasonErrors(row: AnchorRow, expected: { ground: number; chin: number }): string[] {
  const errors: string[] = [];
  for (const [label, want, limit] of [['ground clearance', expected.ground, GROUND_LIMIT], ['chin clearance', expected.chin, CHIN_LIMIT]] as const) {
    const match = LABELED(label).exec(row.measuredReason);
    if (!match) {
      errors.push(`anchor row "${row.socket}": column "Measured reason": no "${label} <n> m" in "${row.measuredReason}"`);
      continue;
    }
    const value = Number(match[1]);
    if (Math.abs(value - want) > REASON_TOLERANCE) errors.push(`anchor row "${row.socket}": column "Measured reason": ${label} ${value} m differs from ${want.toFixed(3)} m by more than ${REASON_TOLERANCE}`);
    if (value < limit) errors.push(`anchor row "${row.socket}": column "Measured reason": ${label} ${value} m is below the limit ${limit} m`);
  }
  return errors;
}

/** Every rule on a parsed table, for one row. `fit` and `table` come from the real files or from a fixture. */
export function rowErrors(row: AnchorRow, table: TableLike, fit: FitTable): string[] {
  const errors = [...anchorBoneErrors(row, table), ...wornScaleErrors(row, table), ...displayScaleErrors(row), ...textCellErrors(row), ...chibiScaleErrors(row)];
  const socket = table.sockets[row.socket];
  if (row.socket === 'shield' && socket) errors.push(...shieldReasonErrors(row, shieldClearances(socket.at, fit)));
  return errors;
}

/** Every rule on a text. A parse failure is one error. The function never throws. */
export function anchorTextErrors(text: string, table: TableLike, fit: FitTable): string[] {
  let rows: AnchorRow[];
  try {
    rows = parseAnchorTable(text);
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  }
  const errors = socketSetErrors(rows);
  for (const row of rows) if (SOCKET_NAMES.includes(row.socket)) errors.push(...rowErrors(row, table, fit));
  return errors;
}

// ----------------------------------------------------------------------------- the direct comparison (AN-G2, AN-G3)

/** The parts of `RIVEN` that the direct comparison reads. */
export interface RivenLike {
  readonly head: readonly number[];
  readonly hip: readonly number[];
  readonly ankle: readonly number[];
  readonly torso: { readonly profile: readonly (readonly number[])[] };
}

/**
 * The direct comparison of the proportions of `RIVEN` with the rows of the fit table within 1e-6 m:
 * each head radius, the hip joint, the ankle joint, and the torso profile row by row. Each message
 * names the radius, the joint, or the torso row.
 */
export function directErrors(riven: RivenLike, fit: FitTable, tolerance = 1e-6): string[] {
  const errors: string[] = [];
  const row = (name: string) => {
    const r = fit.rows.get(name);
    if (!r) throw new Error(`fit row "${name}": missing required row`);
    return r;
  };
  const radii = row('head radii');
  (['x', 'y', 'z'] as const).forEach((axis, i) => {
    const want = radii[axis];
    if (want === null || Math.abs(riven.head[i]! - want) > tolerance) errors.push(`head radius ${axis}: RIVEN ${riven.head[i]} differs from fit.md ${want} by more than ${tolerance}`);
  });
  for (const [label, joint, name] of [['hip joint', riven.hip, 'hip'], ['ankle joint', riven.ankle, 'ankle']] as const) {
    const r = row(name);
    (['x', 'y', 'z'] as const).forEach((axis, i) => {
      const want = r[axis];
      if (want === null || Math.abs(joint[i]! - want) > tolerance) errors.push(`${label} ${axis}: RIVEN ${joint[i]} differs from fit.md ${want} by more than ${tolerance}`);
    });
  }
  if (riven.torso.profile.length !== fit.torso.length) {
    errors.push(`torso profile: RIVEN has ${riven.torso.profile.length} rows and fit.md has ${fit.torso.length}`);
  } else {
    riven.torso.profile.forEach((p, i) => {
      const f = fit.torso[i]!;
      if (Math.abs(p[0]! - f.radius) > tolerance || Math.abs(p[1]! - f.y) > tolerance) {
        errors.push(`torso row ${i + 1}: RIVEN (${p[0]}, ${p[1]}) differs from fit.md (${f.radius}, ${f.y}) by more than ${tolerance}`);
      }
    });
  }
  return errors;
}

// ----------------------------------------------------------------------------- fixtures

/** Cells of a fixture row, as text. */
export interface FixtureCells {
  socket: string;
  classes: string;
  displayScale: string;
  fitShape: string;
  anchorBone: string;
  wornScales: string;
  measuredReason: string;
}

/** The text of a worn scale as a cell: the hand fit is the token (rule A5). */
export function scaleCell(scales: readonly number[]): string {
  return scales.map((s) => (Math.abs(s - RATIO_VALUE) <= SCALE_TOLERANCE ? RATIO_TOKEN : String(s))).join(', ');
}

/** A valid row for each socket of a table, with distinct text in each cell (rule A7 and the shield rule A8). */
export function validFixtureCells(table: TableLike, fit: FitTable): FixtureCells[] {
  return SOCKET_NAMES.map((name) => {
    const socket = table.sockets[name]!;
    const clearances = name === 'shield' ? shieldClearances(socket.at, fit) : null;
    return {
      socket: name,
      classes: `classes of ${name}`,
      displayScale: expectedDisplayScales(SOCKETS[name as keyof typeof SOCKETS].scales).join(', '),
      fitShape: `shape of ${name}`,
      anchorBone: socket.bone,
      wornScales: scaleCell(socket.scales),
      measuredReason: clearances ? `ground clearance ${clearances.ground.toFixed(3)} m, chin clearance ${clearances.chin.toFixed(3)} m` : `reason of ${name}`,
    };
  });
}

/** A pipe table of the fixture rows, with the exact header. */
export function renderAnchorTable(cells: readonly FixtureCells[], header: readonly string[] = ANCHOR_HEADER, newline = '\n'): string {
  const lines = [`| ${header.join(' | ')} |`, `| ${header.map(() => '---').join(' | ')} |`];
  for (const c of cells) {
    lines.push(`| \`${c.socket}\` | ${c.classes} | ${c.displayScale} | ${c.fitShape} | ${c.anchorBone} | ${c.wornScales} | ${c.measuredReason} |`);
  }
  return lines.join(newline);
}

/** A fit contract text with the heading, one prose line, and the table. */
export function renderAnchorSection(cells: readonly FixtureCells[], newline = '\n'): string {
  return [ANCHORS_HEADING, '', 'Prose before the table.', '', renderAnchorTable(cells, ANCHOR_HEADER, newline), ''].join(newline);
}
