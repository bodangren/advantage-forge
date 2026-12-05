// Types of scripts/lib/map-seed.mjs. The script is plain JavaScript; this file gives
// the test file and the callers the shape of the module.

export interface GridCell {
  x: number;
  z: number;
}

export function createRng(seed: number): () => number;
export function parseSeed(raw: unknown): number;
export function isConnected(
  cells: readonly GridCell[],
  from: GridCell,
  targets: readonly GridCell[],
): boolean;

export interface PlacedPiece {
  asset: string;
  at: [number, number, number];
  yaw?: number;
  /** A number, or [x, y, z]: the larger of x and z scales the footprint, y the height. */
  scale?: number | [number, number, number];
  variant?: string;
}

export interface Sidecar {
  seed: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  entry: GridCell;
  exit: GridCell;
  focal: GridCell[];
  path: GridCell[];
}

export interface Footprint {
  radius: number;
  restHeight: number;
  kind: 'floor' | 'wall' | 'prop' | 'decor';
  estimated?: true;
}

/**
 * One entry for each failed rule. `rule` is floating, outside, in-wall, dead-end, count,
 * path-blocked, footprint, disconnected, or overlap (pieces of kind prop only; decor takes no part). The CLI report adds `load` for a seed
 * whose data cannot load. `detail` joins the details of every violation of that rule.
 */
export interface RuleFailure {
  rule: string;
  detail: string;
}

export interface RuleReport {
  ok: boolean;
  failures: RuleFailure[];
}

/** One entry for each failed rule, with the details of every violation joined. */
export function checkRules(
  map: readonly PlacedPiece[],
  sidecar: Sidecar,
  footprints: Record<string, Footprint>,
): RuleReport;

/** Throws an error naming the first bad rejected.json entry (unknown slug, or a seed that is not a uint32 integer). */
export function validateRejected(table: unknown, slugs: readonly string[]): Record<string, number>;
