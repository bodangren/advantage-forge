// Types of scripts/storytime-l2u2-audit-fix-muse.mjs. The script is plain JavaScript; this file
// gives the test file and the callers the shape of the module.

export interface AuditFixRow {
  id: string;
  replacesRowId: string;
  finding: string;
  use: string;
  sizeClass: string;
  aspect: string;
  printSize: number[];
  references: string[];
  colorPrompt: string | null;
  linePrompt: string | null;
  colorSource?: string;
  lineArt: boolean;
  lineOnly?: boolean;
  reuse?: string;
  alsoServes?: string;
  newVersion: string;
  checks: string[];
}

export interface AuditFixRequests {
  version: number;
  folder: string;
  spendNow: string;
  note: string;
  rows: AuditFixRow[];
}

export interface SpendRow {
  time: string;
  row_id: string;
  kind: string;
  attempt: number;
  model: string;
  cost: number;
  file: string;
  result: string;
}

export interface DeliveryNames {
  color?: string;
  line?: string;
}

export interface AuditFixOptions {
  cmd: string;
  requests: string;
  work: string;
  out: string;
  ids: string[];
  kind: string;
  cap: number;
  margin: number;
  maxTries: number;
  colorAttempt: number;
  plan: string;
}

export const CAP_USD: number;
export const MARGIN_USD: number;
export const MAX_TRIES: number;
export const NAMES: Record<string, DeliveryNames>;
export const REUSE_SOURCES: Record<string, string[]>;
export const parseArgs: (argv: string[]) => AuditFixOptions;
export const readRows: (path: string) => AuditFixRow[];
export const readSpendRows: (path: string) => SpendRow[];
export const spendOf: (rows: SpendRow[]) => number;
export const attemptsOf: (rows: SpendRow[], rowId: string, kind: string) => number;
export const passesOf: (rows: SpendRow[], rowId: string, kind: string) => number;
export const lastPassOf: (rows: SpendRow[], rowId: string, kind: string) => SpendRow | null;
