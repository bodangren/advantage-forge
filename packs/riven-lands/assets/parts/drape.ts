import { Sdf } from '../../../../src/index.js';

/**
 * A hanging cloth wall for the Riven Lands capes and cloaks, in worn meters. It is rigid on the
 * cloak bone, so it hangs behind the arms: each row gives the half-width and the back depth of an
 * oval round the back of the body, and the z where the cloth ends at the front.
 */

/** A row: height, half-width, depth of the oval, front edge z. Rows ascend in height. */
export type DrapeRow = readonly [y: number, a: number, b: number, front: number];

/** The z of the oval's axis. */
export const DRAPE_Z = -0.015;

export interface DrapeOptions {
  readonly wall?: number;
  /** Vertical folds: the count round the whole oval and the depth at the hem. */
  readonly folds?: number;
  readonly fold?: number;
  /** How far the hem points hang below the hem scallops. */
  readonly wave?: number;
}

/** The fold value in [-1, 1] at a worn point. */
export const foldAt = (x: number, z: number, folds: number) => Math.cos(Math.atan2(x, DRAPE_Z - z) * folds);

export function drape(rows: readonly DrapeRow[], options: DrapeOptions = {}): Sdf {
  const wall = options.wall ?? 0.009;
  const folds = options.folds ?? 9;
  const fold = options.fold ?? 0.012;
  const wave = options.wave ?? 0.025;
  const bottom = rows[0]![0];
  const top = rows[rows.length - 1]![0];
  const dist = (x: number, y: number, z: number) => {
    const wy = Math.max(bottom, Math.min(top, y));
    let i = 1;
    while (i < rows.length - 1 && rows[i]![0] < wy) i++;
    const lo = rows[i - 1]!;
    const hi = rows[i]!;
    const t = (wy - lo[0]) / (hi[0] - lo[0]);
    const at = (j: 1 | 2 | 3) => lo[j] + (hi[j] - lo[j]) * t;
    const a = at(1);
    const b = at(2);
    const dz = z - DRAPE_Z;
    const r = Math.hypot(x, dz);
    const f = Math.hypot(x / a, dz / b);
    const surface = f < 1e-6 ? Math.min(a, b) : r / f;
    const lower = Math.max(0, Math.min(1, (top - 0.1 - wy) / (top - 0.1 - bottom)));
    const c = foldAt(x, z, folds);
    const side = Math.abs(r - surface - fold * c * lower) - wall / 2;
    const hem = bottom + wave * (0.5 + 0.5 * c);
    return Math.max(side * 0.85, y - top, hem - y, z - at(3));
  };
  const wide = Math.max(...rows.map((row) => row[1])) + fold + wall;
  const deep = Math.max(...rows.map((row) => row[2])) + fold + wall;
  const front = Math.max(...rows.map((row) => row[3]));
  return new Sdf(dist, { min: [-wide, bottom - 0.01, DRAPE_Z - deep], max: [wide, top + 0.01, front + 0.01] });
}
