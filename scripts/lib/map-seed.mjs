// Shared helpers for the seeded map generators and the check script.

const UINT32_LIMIT = 4294967296;
const SEED_TEXT = /^(0|[1-9][0-9]*)$/;

/** mulberry32 stream for a uint32 seed. Each call returns a number in [0, 1). */
export function createRng(seed) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_LIMIT;
  };
}

/** Parse a seed: canonical decimal text or an integer number in 0 to 2^32 - 1. Throws on bad input. */
export function parseSeed(raw) {
  let value;
  if (typeof raw === 'string' && SEED_TEXT.test(raw)) value = Number(raw);
  else if (typeof raw === 'number') value = raw;
  else throw new Error(`invalid seed: ${JSON.stringify(raw)}`);
  if (!Number.isInteger(value) || value < 0 || value >= UINT32_LIMIT) {
    throw new Error(`invalid seed: ${JSON.stringify(raw)}`);
  }
  return value;
}

const cellKey = (c) => `${c.x},${c.z}`;
const NEIGHBORS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** True when every target cell is reachable from `from` through edge-adjacent cells of the list. */
export function isConnected(cells, from, targets) {
  if (targets.length === 0) return false;
  const open = new Set(cells.map(cellKey));
  if (!open.has(cellKey(from))) return false;
  if (!targets.every((t) => open.has(cellKey(t)))) return false;
  const seen = new Set([cellKey(from)]);
  const queue = [from];
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const [dx, dz] of NEIGHBORS) {
      const next = { x: cell.x + dx, z: cell.z + dz };
      const key = cellKey(next);
      if (open.has(key) && !seen.has(key)) {
        seen.add(key);
        queue.push(next);
      }
    }
  }
  return targets.every((t) => seen.has(cellKey(t)));
}

const PIECE_LIMIT = 320;
const TILE_M = 2;
const FLOAT_TOLERANCE_M = 0.05;
const FLOAT_EPSILON_M = 1e-9;
const OVERLAP_FACTOR = 0.85;
// A goal landmark is walked into: it may cover the focal cell it stands on (rule path-blocked only).
const GOAL_ASSETS = ['portal'];

const cellOf = (cell) => ({ x: cell.x * TILE_M, z: cell.z * TILE_M });
const distance = (a, b) => Math.hypot(a.at[0] - b.x, a.at[2] - b.z);
const sameCell = (a, b) => a.x === b.x && a.z === b.z;
const own = (table, name) => (Object.hasOwn(table, name) ? table[name] : undefined);

// A piece scale is a number or [x, y, z]: x and z (the larger one) scale the footprint, y the height.
function scaleOf(piece) {
  const s = piece.scale ?? 1;
  return Array.isArray(s) ? { h: Math.max(s[0], s[2]), v: s[1] } : { h: s, v: s };
}

/**
 * Check one seeded map against the rules. Returns { ok, failures: [{ rule, detail }] }, one
 * entry for each failed rule with the details of every violation joined in the detail text.
 * The rule ids are floating, outside, in-wall, dead-end, count, path-blocked, footprint,
 * disconnected, and overlap (two pieces of kind prop, of any size, closer than 0.85 times their
 * summed scaled radii; decor, floors, and walls take no part). Kind decor (small scatter and wall
 * mounted dressing) never blocks a path cell; it still keeps rules floating and in-wall. The CLI
 * adds the id `load` for a seed whose data cannot load.
 */
export function checkRules(map, sidecar, footprints) {
  const byRule = new Map();
  const fail = (rule, detail) => {
    if (!byRule.has(rule)) byRule.set(rule, []);
    byRule.get(rule).push(detail);
  };
  const known = map.map((piece) => own(footprints, piece.asset));
  const reach = (i) => known[i].radius * scaleOf(map[i]).h;
  const floors = map.map((_, i) => i).filter((i) => known[i]?.kind === 'floor');

  if (map.length > PIECE_LIMIT) fail('count', `${map.length} pieces, limit ${PIECE_LIMIT}`);

  for (const asset of [...new Set(map.map((p) => p.asset))].sort()) {
    if (!own(footprints, asset)) fail('footprint', `no footprint entry for ${asset}`);
  }

  const { minX, maxX, minZ, maxZ } = sidecar.bounds;
  map.forEach((piece, i) => {
    const [x, y, z] = piece.at;
    if (x < minX || x > maxX || z < minZ || z > maxZ) {
      fail('outside', `${piece.asset} at (${x}, ${z}) is outside the bounds`);
    }
    if (!known[i]) return;
    let support = 0;
    for (const f of floors) {
      if (f === i) continue;
      const r = reach(f);
      if (Math.abs(x - map[f].at[0]) <= r && Math.abs(z - map[f].at[2]) <= r) {
        support = Math.max(support, map[f].at[1] + known[f].restHeight * scaleOf(map[f]).v);
      }
    }
    if (y > support + FLOAT_TOLERANCE_M + FLOAT_EPSILON_M) {
      fail('floating', `${piece.asset} at (${x}, ${z}) y ${y} floats above its support at ${support}`);
    }
    if (known[i].kind === 'prop' || known[i].kind === 'decor') {
      const w = map.findIndex(
        (m, j) => known[j]?.kind === 'wall' && Math.hypot(x - m.at[0], z - m.at[2]) < reach(j),
      );
      if (w >= 0) fail('in-wall', `${piece.asset} at (${x}, ${z}) is inside ${map[w].asset}`);
    }
  });

  // R10 compares pieces of kind prop only, of any size: decor, floors, and walls stay out.
  // A goal landmark (the portal) also keeps every wall off its footprint.
  const isGoal = (i) => GOAL_ASSETS.includes(map[i].asset);
  const solid = map
    .map((_, i) => i)
    .filter((i) => known[i]?.kind === 'prop' || (known[i]?.kind === 'wall' && map.some((_, g) => isGoal(g))));
  for (let a = 0; a < solid.length; a += 1) {
    for (let b = a + 1; b < solid.length; b += 1) {
      const [i, j] = [solid[a], solid[b]];
      const wallAndGoal = (known[i].kind === 'wall' && isGoal(j)) || (known[j].kind === 'wall' && isGoal(i));
      if ((known[i].kind === 'wall' || known[j].kind === 'wall') && !wallAndGoal) continue;
      const d = Math.hypot(map[i].at[0] - map[j].at[0], map[i].at[2] - map[j].at[2]);
      if (d < OVERLAP_FACTOR * (reach(i) + reach(j))) {
        fail(
          'overlap',
          `${map[i].asset} at (${map[i].at[0]}, ${map[i].at[2]}) overlaps ${map[j].asset} at (${map[j].at[0]}, ${map[j].at[2]})`,
        );
      }
    }
  }

  const key = (c) => `${c.x},${c.z}`;
  const pathKeys = new Set(sidecar.path.map(key));
  const ends = [sidecar.entry, sidecar.exit, ...sidecar.focal];
  for (const cell of sidecar.path) {
    const neighbors = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].filter(([dx, dz]) => pathKeys.has(key({ x: cell.x + dx, z: cell.z + dz })));
    if (neighbors.length <= 1 && !ends.some((end) => sameCell(end, cell))) {
      fail('dead-end', `path cell (${cell.x}, ${cell.z}) is a dead end`);
    }
    const centre = cellOf(cell);
    const isFocal = sidecar.focal.some((f) => sameCell(f, cell));
    const b = map.findIndex(
      (p, i) =>
        known[i] &&
        (known[i].kind === 'wall' || known[i].kind === 'prop') &&
        !(isFocal && GOAL_ASSETS.includes(p.asset)) &&
        distance(p, centre) < reach(i),
    );
    if (b >= 0) fail('path-blocked', `${map[b].asset} covers path cell (${cell.x}, ${cell.z})`);
  }

  const unreachable = [sidecar.exit, ...sidecar.focal].filter(
    (t) => !isConnected(sidecar.path, sidecar.entry, [t]),
  );
  if (unreachable.length > 0) {
    const names = unreachable.map((t) => `(${t.x}, ${t.z})`).join(', ');
    fail(
      'disconnected',
      `the path from the entry (${sidecar.entry.x}, ${sidecar.entry.z}) does not reach ${names}`,
    );
  }

  const failures = [...byRule].map(([rule, details]) => ({ rule, detail: details.join('; ') }));
  return { ok: failures.length === 0, failures };
}

/**
 * Check a rejected.json table: an object whose keys are slugs of `slugs` and whose values are
 * integers in 0 to 2^32 - 1. Throws an error that names the first bad entry. The review page
 * script repeats this rule (it is copied alone), so change both together.
 */
export function validateRejected(table, slugs) {
  if (typeof table !== 'object' || table === null || Array.isArray(table)) {
    throw new Error('rejected.json must hold a JSON object of slug to seed');
  }
  for (const [slug, seed] of Object.entries(table)) {
    if (!slugs.includes(slug)) throw new Error(`rejected.json entry ${JSON.stringify(slug)}: unknown slug`);
    if (typeof seed !== 'number' || !Number.isInteger(seed) || seed < 0 || seed >= UINT32_LIMIT) {
      throw new Error(
        `rejected.json entry ${JSON.stringify(slug)}: the seed ${JSON.stringify(seed)} is not an integer in 0 to ${UINT32_LIMIT - 1}`,
      );
    }
  }
  return table;
}
