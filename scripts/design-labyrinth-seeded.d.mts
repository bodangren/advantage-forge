// Types of scripts/design-labyrinth-seeded.mjs. The script is plain JavaScript; this file gives
// the test file and the callers the shape of the module.

import type { PlacedPiece, Sidecar } from './check-map-seeds.mjs';

export function generate(seed: number): { map: PlacedPiece[]; sidecar: Sidecar };
