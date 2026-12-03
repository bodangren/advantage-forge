// Types of scripts/check-map-seeds.mjs. The script is plain JavaScript; this file gives
// the test file and the callers the shape of the module.

import type { GridCell } from './lib/map-seed.mjs';

export interface PlacedPiece {
  asset: string;
  at: [number, number, number];
  yaw?: number;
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

export interface RuleFailure {
  rule: string;
  detail: string;
}

export interface RuleReport {
  ok: boolean;
  failures: RuleFailure[];
}

export function checkRules(
  map: readonly PlacedPiece[],
  sidecar: Sidecar,
  footprints: Record<string, Footprint>,
): RuleReport;
export function loadMapData(type: string, seed: number): { map: PlacedPiece[]; sidecar: Sidecar };
