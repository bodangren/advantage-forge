// Types of scripts/check-map-seeds.mjs. The script is plain JavaScript; this file gives
// the test file and the callers the shape of the module.

import type { GridCell } from './lib/map-seed.mjs';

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
  kind: 'floor' | 'wall' | 'prop';
  estimated?: true;
}

/**
 * One entry for each failed rule. `rule` is floating, outside, in-wall, dead-end, count,
 * path-blocked, footprint, or disconnected. The CLI report adds `load` for a seed whose data
 * cannot load. `detail` joins the details of every violation of that rule.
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
export function loadMapData(type: string, seed: number): { map: PlacedPiece[]; sidecar: Sidecar };
