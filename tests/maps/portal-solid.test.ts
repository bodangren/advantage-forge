/**
 * Red fix 2 (A-F11): the portal is a solid prop.
 *
 * D-PORTAL: the portal stays kind `prop` in `footprints.json`; R1, R3 and R10 apply
 * to it; the only exception is R7 for the one path cell that is a focal target
 * covered by that focal piece itself. At HEAD the portal is kind `floor`, so a
 * torch standing on top of it passes R1, a portal at a wall centre passes R3 and
 * R10, and 51 of 52 dungeon layouts collide with the portal once it is treated
 * as the prop it is. The `checkRules` pins below fail at HEAD for the product
 * reason; the geometric scan forces the portal to prop per the decision, so it
 * fails at HEAD no matter how the table reads.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkRules, loadMapData } from '../../scripts/check-map-seeds.mjs';
import { DECOR } from './decor-list.js';

const OVERLAP_FACTOR = 0.85;
/** D-R10c: R10 applies to every wall/prop pair, of any size (no radius threshold). */
const PORTAL_SCAN_SEEDS = 52;
const SEED_MAX = 4294967295;

interface Footprint {
  radius: number;
  restHeight: number;
  kind: 'floor' | 'wall' | 'prop';
}

interface Piece {
  asset: string;
  at: [number, number, number];
  scale?: number;
}

const FOOTPRINTS = JSON.parse(
  readFileSync(new URL('../../scenes/maps-seeded/footprints.json', import.meta.url), 'utf8'),
) as Record<string, Footprint>;

function cleanSidecar() {
  return {
    seed: 1,
    bounds: { minX: -10, maxX: 10, minZ: -8, maxZ: 8 },
    entry: { x: 5, z: 0 },
    exit: { x: 6, z: 0 },
    focal: [{ x: 5, z: 0 }],
    path: [{ x: 5, z: 0 }, { x: 6, z: 0 }],
  };
}

function rulesOf(map: Piece[], sidecar: ReturnType<typeof cleanSidecar>): string[] {
  return checkRules(map, sidecar, FOOTPRINTS).failures.map((f: { rule: string }) => f.rule);
}

describe('portal classification', () => {
  it('A-F11: footprints.json keeps the portal kind prop', () => {
    expect(FOOTPRINTS.portal!.kind).toBe('prop');
  });

  it('A-F11: a torch standing on top of the portal fails R1', () => {
    const top = FOOTPRINTS.portal!.restHeight;
    const map: Piece[] = [
      { asset: 'stone-floor', at: [0, 0, 0] },
      { asset: 'portal', at: [0, 0, 0] },
      { asset: 'torch', at: [0, top, 0] },
    ];
    const report = checkRules(map, cleanSidecar(), FOOTPRINTS);
    expect(report.ok).toBe(false);
    expect(rulesOf(map, cleanSidecar())).toEqual(['floating']);
  });

  it('A-F11: a portal at a wall centre fails R3 and R10', () => {
    const map: Piece[] = [
      { asset: 'stone-floor', at: [0, 0, 0] },
      { asset: 'stone-wall', at: [0, 0, 0] },
      { asset: 'portal', at: [0, 0, 0] },
    ];
    const report = checkRules(map, cleanSidecar(), FOOTPRINTS);
    expect(report.ok).toBe(false);
    expect(rulesOf(map, cleanSidecar()).sort()).toEqual(['in-wall', 'overlap']);
  });
});

describe('dungeon portal collisions', () => {
  /** R10 pairs that involve the portal, with the portal forced to prop per D-PORTAL. */
  function portalOverlaps(map: Piece[]): string[] {
    const out: string[] = [];
    const propPortal: Footprint = { ...FOOTPRINTS.portal!, kind: 'prop' };
    const fpOf = (asset: string): Footprint => (asset === 'portal' ? propPortal : FOOTPRINTS[asset]!);
    const solid = map.filter((p) => {
      const fp = fpOf(p.asset);
      return fp && (fp.kind === 'wall' || fp.kind === 'prop') && !DECOR.includes(p.asset);
    });
    for (let a = 0; a < solid.length; a += 1) {
      for (let b = a + 1; b < solid.length; b += 1) {
        const left = solid[a]!;
        const right = solid[b]!;
        if (left.asset !== 'portal' && right.asset !== 'portal') continue;
        const leftFp = fpOf(left.asset);
        const rightFp = fpOf(right.asset);
        if (leftFp.kind === 'wall' && rightFp.kind === 'wall') continue;
        const d = Math.hypot(left.at[0] - right.at[0], left.at[2] - right.at[2]);
        if (d < OVERLAP_FACTOR * (leftFp.radius * (left.scale ?? 1) + rightFp.radius * (right.scale ?? 1))) {
          out.push(`${left.asset} vs ${right.asset} d=${d.toFixed(2)}`);
        }
      }
    }
    return out;
  }

  it('A-F11: 52 dungeon layouts keep the portal clear of every solid piece', () => {
    const seeds = [0, ...Array.from({ length: 50 }, (_, i) => i + 1), SEED_MAX];
    expect(seeds.length).toBe(PORTAL_SCAN_SEEDS);
    const bad: string[] = [];
    for (const seed of seeds) {
      const { map } = loadMapData('dungeon', seed);
      const overlaps = portalOverlaps(map as Piece[]);
      if (overlaps.length > 0) bad.push(`seed ${seed}: ${overlaps.slice(0, 2).join('; ')}`);
    }
    expect(bad, 'dungeon portal collisions').toEqual([]);
  });

  it('A-F11: the only portal-covered path cell is the portal focal cell itself', () => {
    for (const seed of [1, 2, 3]) {
      const { map, sidecar } = loadMapData('dungeon', seed);
      const portal = (map as Piece[]).find((p) => p.asset === 'portal');
      expect(portal, `portal piece for seed ${seed}`).toBeDefined();
      const cell = { x: Math.round(portal!.at[0] / 2), z: Math.round(portal!.at[2] / 2) };
      expect(sidecar.focal, `portal focal for seed ${seed}`).toContainEqual(cell);
      // The R7 rule exempts floor kind, so a floor portal covers nothing. With the
      // portal as prop (D-PORTAL), the one covered cell must be the focal cell itself.
      const portalFp = FOOTPRINTS.portal!;
      const covered =
        portalFp.kind === 'floor'
          ? []
          : sidecar.path.filter(
              (c: { x: number; z: number }) =>
                Math.hypot(c.x * 2 - portal!.at[0], c.z * 2 - portal!.at[2]) < portalFp.radius,
            );
      expect(covered, `portal-covered path cells for seed ${seed}`).toEqual([cell]);
    }
  });
});
