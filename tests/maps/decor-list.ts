/**
 * Red fix 5 refine (D-R10d): the decor asset list.
 *
 * D-R10d adds a `decor` footprints kind for small scatter and attached dressing
 * that never blocks: a piece is decor when a person or another prop could stand
 * where it stands without a visible collision, or it is mounted on a wall. R10
 * ignores decor, and so does R7 path walkability; R1 and R3 still apply. Every
 * asset below is placed by at least one of the five seeded generators.
 */
export const DECOR: string[] = [
  'torch',
  'torch-sconce',
  'candle-cluster',
  'wildflowers-lite',
  'mushroom',
  'mushroom-cluster',
  'glowing-mushroom',
  'river-rock',
  'bone-pile',
  'monster-bone',
  'moss-tuft',
  'moss',
  'pumpkin',
  'crystal-focus',
];
