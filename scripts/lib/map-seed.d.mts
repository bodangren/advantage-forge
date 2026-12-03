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
