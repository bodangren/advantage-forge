import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  attemptsOf,
  CAP_USD,
  MARGIN_USD,
  MAX_TRIES,
  NAMES,
  parseArgs,
  passesOf,
  readRows,
  readSpendRows,
  spendOf,
} from '../scripts/storytime-l2u2-audit-fix-muse.mjs';

const REQUEST_DIR = join(
  process.env.HOME ?? '',
  'Desktop/handoff/storytime-l2u2-audit-fix-pictures-2026-11-27',
);
const REQUESTS = join(REQUEST_DIR, 'requests.json');

describe('the options of the audit fix run', () => {
  it('keeps the hard stop of this request', () => {
    const options = parseArgs(['render']);
    expect(options.cap).toBe(0.75);
    expect(options.cap).toBe(CAP_USD);
    expect(options.margin).toBe(MARGIN_USD);
    expect(options.maxTries).toBe(MAX_TRIES);
  });

  it('reads the ids, the kind, and the folders', () => {
    const options = parseArgs([
      'render',
      '--ids',
      'u2fix-card-man, u2fix-card-pan',
      '--kind',
      'color',
      '--work',
      'out/storytime/l2u2-audit-fix',
    ]);
    expect(options.cmd).toBe('render');
    expect(options.ids).toEqual(['u2fix-card-man', 'u2fix-card-pan']);
    expect(options.kind).toBe('color');
    expect(options.work).toBe('out/storytime/l2u2-audit-fix');
  });

  it('refuses an unknown option', () => {
    expect(() => parseArgs(['render', '--nope', '1'])).toThrow();
  });
});

describe('the spend log of the request', () => {
  it('sums the cost of every call', () => {
    const rows = [
      { time: '1', row_id: 'a', kind: 'color', attempt: 1, model: 'm', cost: 0.01, file: '', result: 'ok' },
      {
        time: '2',
        row_id: 'b',
        kind: 'color',
        attempt: 1,
        model: 'm',
        cost: 0.01,
        file: '',
        result: 'failed: network error',
      },
    ];
    expect(spendOf(rows)).toBeCloseTo(0.02, 6);
  });

  it('counts a failed call as an attempt and not as a pass', () => {
    const rows = [
      { time: '1', row_id: 'a', kind: 'color', attempt: 1, model: 'm', cost: 0.01, file: '', result: 'ok' },
      {
        time: '2',
        row_id: 'a',
        kind: 'color',
        attempt: 2,
        model: 'm',
        cost: 0,
        file: 'none',
        result: 'failed: HTTP 500',
      },
    ];
    expect(attemptsOf(rows, 'a', 'color')).toBe(2);
    expect(passesOf(rows, 'a', 'color')).toBe(1);
  });

  it('reads no row of a missing log file', () => {
    expect(readSpendRows('/tmp/opencode/no-such-spend-log.tsv')).toEqual([]);
  });
});

describe('the rows of the request file', () => {
  const rows = readRows(REQUESTS);

  it('holds 21 rows: 19 render rows and 2 reuse rows', () => {
    expect(rows).toHaveLength(21);
    const render = rows.filter((r) => !r.reuse);
    const reuse = rows.filter((r) => r.reuse);
    expect(render).toHaveLength(19);
    expect(reuse).toHaveLength(2);
  });

  it('names a delivery file for every render row and every reuse row', () => {
    for (const row of rows) {
      expect(Object.keys(NAMES)).toContain(row.id);
    }
  });

  it('gives every render row a check list', () => {
    for (const row of rows) {
      expect(row.checks.length).toBeGreaterThan(0);
    }
  });

  it('keeps the file name of the request file unchanged', () => {
    const raw = readFileSync(REQUESTS, 'utf8');
    expect(raw).toContain('u2fix-card-egg');
    expect(raw).toContain('l2-w12-story-page-dad-said-get-off-fix1');
  });
});
