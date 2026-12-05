/**
 * Red (Phase 4 fix round 2): the viewer-added signs stay inside the seeded map.
 *
 * `src/scene/sign-language.ts` (from `scene_additions`, 5b4c6470) adds a road signpost
 * at [0,0,6] to every map whose scene name is not in ROOMS. `src/scene/main.ts` calls
 * `withSignLanguage(sceneName, rawPlaces)` with `sceneName = seededRoute?.slug`, so a
 * seeded tavern route passes the slug `tavern`, which is not in ROOMS: all tavern seeds
 * show a signpost 2 m beyond the room bounds (z ends at 4). Pins, each failing at HEAD
 * for the product reason:
 * - for every seeded slug (labyrinth, village, grove, cave, tavern) and seeds 1 to 3,
 *   every piece `withSignLanguage` adds (called with the slug, as `main.ts` calls it
 *   for a seeded route) lies inside that seed's sidecar bounds
 *   (`scenes/maps-seeded/<slug>-<seed>.json`); fails for tavern (signpost z=6 > 4).
 * - the tavern seeded map counts as a room: it gets no road signpost.
 * Guard (passes at HEAD): an authored road map still gets its road signpost, so the
 * fix cannot simply drop road signposts; plus the `main.ts` call-shape row.
 *
 * Red (Phase 4 fix round 3, Review A F11): the room banner at [-3, 0, -3.4] stands on
 * the hearth of the authored tavern (`?scene=tavern`). Decision: a `fireplace` counts
 * as a room landmark, so a room scene whose places hold one gets no banner. Pins:
 * - A-F11-1 the authored tavern places through `withSignLanguage('tavern', ...)` get
 *   no added banner.
 * - A-F11-2 no added piece stands within the fireplace footprint.
 * - A-F11-3 a minimal room fixture with a fireplace and a door gets no banner.
 * Guards (pass at HEAD): A-F11-4 a room with a door, no fireplace, and no landmark
 * still gets its banner; A-F11-5 the seeded tavern seeds 1 to 3 still get nothing added.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { withSignLanguage } from '../../src/scene/sign-language.js';
import { villagePlaces } from '../../scenes/village.js';
import { tavernInteriorPlaces } from '../../scenes/tavern-interior.js';
import type { Place } from '../../scenes/chibi-quest.js';
import { places as labyrinth1 } from '../../scenes/maps-seeded/labyrinth-1.js';
import { places as labyrinth2 } from '../../scenes/maps-seeded/labyrinth-2.js';
import { places as labyrinth3 } from '../../scenes/maps-seeded/labyrinth-3.js';
import { places as village1 } from '../../scenes/maps-seeded/village-1.js';
import { places as village2 } from '../../scenes/maps-seeded/village-2.js';
import { places as village3 } from '../../scenes/maps-seeded/village-3.js';
import { places as grove1 } from '../../scenes/maps-seeded/grove-1.js';
import { places as grove2 } from '../../scenes/maps-seeded/grove-2.js';
import { places as grove3 } from '../../scenes/maps-seeded/grove-3.js';
import { places as cave1 } from '../../scenes/maps-seeded/cave-1.js';
import { places as cave2 } from '../../scenes/maps-seeded/cave-2.js';
import { places as cave3 } from '../../scenes/maps-seeded/cave-3.js';
import { places as tavern1 } from '../../scenes/maps-seeded/tavern-1.js';
import { places as tavern2 } from '../../scenes/maps-seeded/tavern-2.js';
import { places as tavern3 } from '../../scenes/maps-seeded/tavern-3.js';

const SEED_PLACES: Record<string, (() => Place[])[]> = {
  labyrinth: [labyrinth1, labyrinth2, labyrinth3],
  village: [village1, village2, village3],
  grove: [grove1, grove2, grove3],
  cave: [cave1, cave2, cave3],
  tavern: [tavern1, tavern2, tavern3],
};
const SLUGS = ['labyrinth', 'village', 'grove', 'cave', 'tavern'];
const SEEDS = [1, 2, 3];

interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function seedBounds(slug: string, seed: number): Bounds {
  return JSON.parse(
    readFileSync(
      fileURLToPath(new URL(`../../scenes/maps-seeded/${slug}-${seed}.json`, import.meta.url)),
      'utf8',
    ),
  ).bounds;
}

describe('seeded sign bounds', () => {
  for (const slug of SLUGS) {
    it(`added signs for seeded ${slug} seeds 1 to 3 lie inside the sidecar bounds`, () => {
      for (const seed of SEEDS) {
        const raw = SEED_PLACES[slug]![seed - 1]!();
        const added = withSignLanguage(slug, raw).slice(raw.length);
        const bounds = seedBounds(slug, seed);
        for (const piece of added) {
          expect(piece.at[0], `${slug}-${seed} ${piece.asset} x`).toBeGreaterThanOrEqual(
            bounds.minX,
          );
          expect(piece.at[0], `${slug}-${seed} ${piece.asset} x`).toBeLessThanOrEqual(bounds.maxX);
          expect(piece.at[2], `${slug}-${seed} ${piece.asset} z`).toBeGreaterThanOrEqual(
            bounds.minZ,
          );
          expect(piece.at[2], `${slug}-${seed} ${piece.asset} z`).toBeLessThanOrEqual(bounds.maxZ);
        }
      }
    });
  }

  it('the tavern seeded map counts as a room: it gets no road signpost', () => {
    for (const seed of SEEDS) {
      const raw = SEED_PLACES.tavern![seed - 1]!();
      const after = withSignLanguage('tavern', raw);
      expect(
        after.filter((p) => p.asset === 'signpost'),
        `tavern-${seed} signposts`,
      ).toEqual([]);
    }
  });

  it('guard: an authored road map still gets its road signpost', () => {
    const before = villagePlaces().filter((p) => p.asset !== 'signpost' && p.asset !== 'obelisk');
    expect(before.some((p) => p.asset === 'signpost')).toBe(false);
    const after = withSignLanguage('village', before);
    expect(
      after.filter((p) => p.asset === 'signpost').length,
      'authored road map signposts',
    ).toBe(1);
  });

  it('guard: main.ts passes the seeded slug as the scene name to withSignLanguage', () => {
    const text = readFileSync(
      fileURLToPath(new URL('../../src/scene/main.ts', import.meta.url)),
      'utf8',
    );
    expect(text).toContain('withSignLanguage(sceneName, rawPlaces)');
  });

  // Fireplace footprint of the authored tavern. `assets/fireplace.ts` sizes the piece
  // 1.66 x 1.50 x 0.48 m with its back at local z = 0; `scenes/tavern-interior.ts:31`
  // puts it at (-3.0, -3.92) with yaw 0, so the body spans x -3.83 to -2.17 and
  // z -3.92 to -3.44, and the hearth apron reaches 0.10 m further into the room.
  const FP = { minX: -3.83, maxX: -2.17, minZ: -3.92, maxZ: -3.34 };

  it('A-F11-1: the authored tavern gets no added banner', () => {
    const raw = tavernInteriorPlaces();
    expect(raw.some((p) => p.asset === 'fireplace'), 'tavern fireplace').toBe(true);
    const added = withSignLanguage('tavern', raw).slice(raw.length);
    expect(
      added.filter((p) => p.asset === 'banner'),
      'authored tavern banners',
    ).toEqual([]);
  });

  it('A-F11-2: no piece added to the authored tavern stands in the fireplace footprint', () => {
    const raw = tavernInteriorPlaces();
    const added = withSignLanguage('tavern', raw).slice(raw.length);
    const inside = added.filter(
      (p) =>
        p.at[0] >= FP.minX && p.at[0] <= FP.maxX && p.at[2] >= FP.minZ && p.at[2] <= FP.maxZ,
    );
    expect(
      inside.map((p) => `${p.asset}@${p.at.join(',')}`),
      'added pieces in the fireplace footprint',
    ).toEqual([]);
  });

  it('A-F11-3: a room fixture with a fireplace and a door gets no added piece', () => {
    const raw: Place[] = [
      { asset: 'fireplace', at: [0, 0, -3.9] },
      { asset: 'door', at: [0, 0, 0] },
    ];
    const added = withSignLanguage('inn', raw).slice(raw.length);
    expect(added, 'fireplace room added').toEqual([]);
  });

  it('A-F11-4 guard: a room with a door, no fireplace, and no landmark still gets a banner', () => {
    const raw: Place[] = [{ asset: 'door', at: [0, 0, 0] }];
    const added = withSignLanguage('crypt', raw).slice(raw.length);
    expect(
      added.filter((p) => p.asset === 'banner').length,
      'banner added to a fireplace-less room',
    ).toBe(1);
  });

  it('A-F11-5 guard: the seeded tavern seeds 1 to 3 still get no piece added', () => {
    for (const seed of SEEDS) {
      const raw = SEED_PLACES.tavern![seed - 1]!();
      expect(
        withSignLanguage('tavern', raw).slice(raw.length),
        `tavern-${seed} added`,
      ).toEqual([]);
    }
  });
});
