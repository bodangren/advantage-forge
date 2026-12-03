/**
 * Red 2.3 (gap_closing): the move/fixed table and guard for Phase 3.
 *
 * Per type it pins the sidecar path ends (entry, exit, focal grid cells), the
 * fixed pieces (asset plus world position in the authored map), and the movable
 * kinds (asset names Phase 3 generators may move). Grid cells are integer
 * indices; world position is `cell * 2` metres (the 2 m tile, strategy d3).
 * `fixedViolations` reports every pinned element the sidecar moved.
 */
export interface GridCell {
  x: number;
  z: number;
}

export interface FixedPiece {
  asset: string;
  at: readonly [number, number, number];
}

export interface TypePin {
  /** Plan type name (`dungeon`, `village`, `forest`, `cave`, `tavern`). */
  type: string;
  /** Slug used in files, cards, queries, and `--reject` (strategy D19). */
  slug: string;
  entry: GridCell;
  exit: GridCell;
  focal: GridCell[];
  /** Movable kinds: dressing, props, and zone positions. */
  movable: string[];
  /** Fixed pieces: asset plus world position in the authored map. */
  fixed: FixedPiece[];
}

function pin(
  type: string,
  slug: string,
  entry: GridCell,
  exit: GridCell,
  focal: GridCell[],
  movable: string[],
  fixed: FixedPiece[],
): TypePin {
  return { type, slug, entry, exit, focal, movable, fixed };
}

export const MOVE_FIXED: Record<string, TypePin> = {
  dungeon: pin(
    'dungeon',
    'labyrinth',
    { x: 1, z: 0 },
    { x: 3, z: 4 },
    [{ x: 3, z: -4 }],
    ['moss-tuft', 'bone-pile', 'torch'],
    [
      { asset: 'portal', at: [0, 0, 0.3] },
      { asset: 'statue', at: [7, 0, -7.55] },
      { asset: 'chest', at: [7, 0, 7.55] },
    ],
  ),
  village: pin(
    'village',
    'village',
    { x: -2, z: -1 },
    { x: 7, z: 3 },
    [{ x: 0, z: -1 }],
    ['barrel', 'crate', 'bush-lite'],
    [
      { asset: 'well-lite', at: [-2.6, 0, -1.4] },
      { asset: 'shop-stall', at: [0.2, 0, -4.1] },
      { asset: 'shop-stall', at: [3.1, 0, -4.1] },
    ],
  ),
  forest: pin(
    'forest',
    'grove',
    { x: 0, z: 4 },
    { x: 0, z: -3 },
    [{ x: 1, z: 1 }],
    ['fern', 'bush-lite', 'lantern'],
    [
      { asset: 'ancient-tree', at: [0, 0, -0.8] },
      { asset: 'altar', at: [0, 0, 2.6] },
      { asset: 'obelisk', at: [0, 0, -5.3] },
    ],
  ),
  cave: pin(
    'cave',
    'cave',
    { x: -4, z: 3 },
    { x: 4, z: -3 },
    [{ x: 0, z: 0 }],
    ['boulder', 'rock-cluster', 'lantern'],
    [
      { asset: 'rock-wall', at: [-9, 0, -7.55] },
      { asset: 'rock-wall', at: [9, 0, -7.55] },
      { asset: 'boulder', at: [-6.6, 0, -3.4] },
    ],
  ),
  tavern: pin(
    'tavern',
    'tavern',
    { x: -2, z: 1 },
    { x: 2, z: -2 },
    [{ x: -1, z: -1 }],
    ['mug', 'bottle', 'stool'],
    [
      { asset: 'fireplace', at: [-3.0, 0, -3.92] },
      { asset: 'round-table', at: [-3.0, 0, -1.7] },
      { asset: 'counter', at: [3.0, 0, -1.6] },
    ],
  ),
};

export interface PinnedSidecar {
  entry: GridCell;
  exit: GridCell;
  focal: GridCell[];
  path: GridCell[];
}

function cellEq(a: GridCell, b: GridCell): boolean {
  return a.x === b.x && a.z === b.z;
}

export const POSITION_TOLERANCE_M = 0.01;

function near(a: readonly [number, number, number], b: readonly [number, number, number]): boolean {
  return Math.abs(a[0] - b[0]) <= POSITION_TOLERANCE_M
    && Math.abs(a[1] - b[1]) <= POSITION_TOLERANCE_M
    && Math.abs(a[2] - b[2]) <= POSITION_TOLERANCE_M;
}

/**
 * Lists every pinned element the seeded output moved: the entry, the exit,
 * each missing focal cell (`focal:<index>`), each missing path end
 * (`path-end:<x>,<z>`), and each fixed piece absent from the placed list
 * (`fixed:<asset>`). The placed list is required: a caller must pass the
 * generated map's fixed pieces, so the guard never passes without reading
 * them. An unchanged sidecar with the pinned pieces gives `[]`.
 */
export function fixedViolations(
  sidecar: PinnedSidecar,
  pinned: TypePin,
  placed: readonly FixedPiece[],
): string[] {
  const out: string[] = [];
  if (!cellEq(sidecar.entry, pinned.entry)) out.push('entry');
  if (!cellEq(sidecar.exit, pinned.exit)) out.push('exit');
  pinned.focal.forEach((cell, index) => {
    if (!sidecar.focal.some((c) => cellEq(c, cell))) out.push(`focal:${index}`);
  });
  for (const end of [pinned.entry, pinned.exit, ...pinned.focal]) {
    if (!sidecar.path.some((c) => cellEq(c, end))) out.push(`path-end:${end.x},${end.z}`);
  }
  for (const piece of pinned.fixed) {
    if (!placed.some((p) => p.asset === piece.asset && near(p.at, piece.at))) {
      out.push(`fixed:${piece.asset}`);
    }
  }
  return out;
}
