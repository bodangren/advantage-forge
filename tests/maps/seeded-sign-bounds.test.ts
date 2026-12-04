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
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { withSignLanguage } from '../../src/scene/sign-language.js';
import { villagePlaces } from '../../scenes/village.js';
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
});
