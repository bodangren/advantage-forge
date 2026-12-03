// Types of scripts/check-map-seeds.mjs. The script is plain JavaScript; this file gives
// the test file and the callers the shape of the module. The rules live in lib/map-seed.mjs.

import type { PlacedPiece, Sidecar } from './lib/map-seed.mjs';

export type { Footprint, PlacedPiece, RuleFailure, RuleReport, Sidecar } from './lib/map-seed.mjs';
export { checkRules } from './lib/map-seed.mjs';

export function loadMapData(type: string, seed: number): { map: PlacedPiece[]; sidecar: Sidecar };
