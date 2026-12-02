/**
 * The pure `computeLayout` contract of Paladin's Twin Soul (row V4).
 *
 * Covers the whole section 13 size matrix and both Helper cases, in Node, with
 * no browser. The HUD, scene, and card form stacked vertical bands with 0 px
 * squared overlap: HUD on top, scene in the middle, card at the bottom. The
 * scene share, the card cap, and the HUD cap hold. The cover shows
 * below 480 px high in landscape only, with the boundary at 479 and 480. Text
 * scale 150 changes the HUD and card caps. A walk that sees 0 sizes fails.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BACKGROUND_2D,
  CARD_MARGIN_PX,
  CARD_MAX_SHARE,
  CARD_MAX_WIDTH,
  COVER_BELOW,
  COVER_BOUNDARY,
  COVER_SIZES,
  HUD_MAX_PX,
  HUD_MAX_PX_AT_150,
  PLAYABLE_SIZES,
  RECT_TOL_PX,
  SCENE_SHARE,
  type MatrixSize,
} from './layout-spec.js';
import {
  CROWDED_MEANING,
  DEMO_STORY_IDS,
  LARGEST_STORY_ID,
  LONGEST_MEANING,
  LONGEST_TERM,
  SYNTHETIC_TERM,
  crowdedMeaningStory,
  longTermStory,
  soulsCapacityStory,
} from './stress-stories.js';
import { STORY } from './helpers.js';

const LAYOUT_PATH = '../../../src/games/paladins-twin-soul/view/layout.js';

interface PxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PlayLayout {
  kind: 'play';
  hud: PxRect;
  scene: PxRect;
  card: PxRect;
}

type Layout = { kind: 'cover' } | PlayLayout;

interface LayoutModule {
  computeLayout(input: { width: number; height: number; textScale: 100 | 150; cardHeight: number }): Layout;
}

async function loadLayout(): Promise<LayoutModule | null> {
  const path = LAYOUT_PATH;
  return (await import(path).catch(() => null)) as LayoutModule | null;
}

function overlap(a: PxRect, b: PxRect): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

/** A measured card height for the case: 150 changes it, as the HUD cap changes. */
function cardHeightFor(size: MatrixSize): number {
  const base = size.helper ? 150 : 120;
  return size.textScale === 150 ? Math.round(base * 1.5) : base;
}

describe('V4: computeLayout tiles every matrix size', () => {
  it('the walk visits every playable size of the matrix', () => {
    expect(PLAYABLE_SIZES.length, 'labeled playable matrix size count').toBe(12);
    const portrait = PLAYABLE_SIZES.filter((size) => size.height > size.width);
    const wide = PLAYABLE_SIZES.filter((size) => size.width > size.height);
    expect(portrait.length, 'labeled portrait matrix size count').toBeGreaterThan(0);
    expect(wide.length, 'labeled wide matrix size count').toBeGreaterThan(0);
    const helper = PLAYABLE_SIZES.filter((size) => size.helper);
    expect(helper.length, 'labeled Helper matrix size count').toBe(2);
    const scaled = PLAYABLE_SIZES.filter((size) => size.textScale === 150);
    expect(scaled.length, 'labeled 150 percent matrix size count').toBe(4);
  });

  it('the fixtures behind the walk exist', () => {
    const ids = [...DEMO_STORY_IDS];
    expect(ids.length, 'labeled demo story count').toBe(8);
    expect(ids, 'labeled largest-vocabulary story in the walk').toContain(LARGEST_STORY_ID);
    for (const id of ids) {
      const raw = readFileSync(join(process.cwd(), 'tests', 'fixtures', 'stories', id, 'story.json'), 'utf8');
      expect(JSON.parse(raw).vocabulary.length, `labeled vocabulary size of ${id}`).toBeGreaterThan(0);
    }
    const sizes = JSON.parse(
      readFileSync(
        join(process.cwd(), 'tests', 'fixtures', 'stories', LARGEST_STORY_ID, 'story.json'),
        'utf8',
      ),
    ).vocabulary.length as number;
    expect(sizes, 'labeled largest demo vocabulary').toBe(15);
  });

  it('the HUD, scene, and card stack as vertical bands with 0 px squared overlap', async () => {
    const mod = await loadLayout();
    expect(mod, 'view/layout.ts exists').not.toBeNull();
    for (const size of PLAYABLE_SIZES) {
      const label = `case=${size.width}x${size.height}@${size.textScale} helper=${size.helper ? 1 : 0}`;
      const layout = mod?.computeLayout({
        width: size.width,
        height: size.height,
        textScale: size.textScale,
        cardHeight: cardHeightFor(size),
      });
      expect(layout?.kind, `labeled playable kind at ${label}`).toBe('play');
      if (layout?.kind !== 'play') continue;
      const { hud, scene, card } = layout;
      expect(hud.x, `labeled HUD left at ${label}`).toBe(0);
      expect(hud.y, `labeled HUD top at ${label}`).toBe(0);
      expect(hud.width, `labeled HUD full width at ${label}`).toBe(size.width);
      expect(
        Math.abs(hud.x + hud.width - (scene.x + scene.width)) <= RECT_TOL_PX,
        `labeled scene full width at ${label}`,
      ).toBe(true);
      expect(overlap(hud, scene), `labeled HUD and scene overlap at ${label}`).toBe(0);
      expect(overlap(hud, card), `labeled HUD and card overlap at ${label}`).toBe(0);
      expect(overlap(scene, card), `labeled scene and card overlap at ${label}`).toBe(0);
      expect(
        Math.abs(scene.y - (hud.y + hud.height)) <= RECT_TOL_PX,
        `labeled scene band starts where the HUD band ends at ${label}`,
      ).toBe(true);
      expect(
        Math.abs(card.y - (scene.y + scene.height)) <= RECT_TOL_PX,
        `labeled card band starts where the scene band ends at ${label}`,
      ).toBe(true);
      expect(
        Math.abs(card.y + card.height - size.height) <= RECT_TOL_PX,
        `labeled card band ends at the viewport bottom at ${label}`,
      ).toBe(true);
      expect(
        Math.abs(card.x * 2 + card.width - size.width) <= RECT_TOL_PX * 2,
        `labeled card band centered at ${label}`,
      ).toBe(true);
      expect(
        Math.abs(hud.height + scene.height + card.height - size.height) <= RECT_TOL_PX,
        `labeled three bands span the viewport height at ${label}`,
      ).toBe(true);
    }
  });

  it('the scene share, the card cap, and the HUD cap hold', async () => {
    const mod = await loadLayout();
    expect(mod, 'view/layout.ts exists').not.toBeNull();
    for (const size of PLAYABLE_SIZES) {
      const label = `case=${size.width}x${size.height}@${size.textScale} helper=${size.helper ? 1 : 0}`;
      const layout = mod?.computeLayout({
        width: size.width,
        height: size.height,
        textScale: size.textScale,
        cardHeight: cardHeightFor(size),
      });
      if (layout?.kind !== 'play') continue;
      const playHeight = size.height - layout.hud.height;
      expect(
        layout.scene.height / playHeight >= SCENE_SHARE,
        `labeled scene share at least ${SCENE_SHARE} at ${label}`,
      ).toBe(true);
      expect(
        layout.card.height / playHeight <= CARD_MAX_SHARE,
        `labeled card cap at most ${CARD_MAX_SHARE} at ${label}`,
      ).toBe(true);
      const hudCap = size.textScale === 150 ? HUD_MAX_PX_AT_150 : HUD_MAX_PX;
      expect(layout.hud.height, `labeled HUD cap ${hudCap} at ${label}`).toBeLessThanOrEqual(hudCap);
      expect(layout.card.width, `labeled card width cap at ${label}`).toBeLessThanOrEqual(
        Math.min(size.width - CARD_MARGIN_PX, CARD_MAX_WIDTH),
      );
    }
  });

  it('the cover shows below 480 px high in landscape only, at 479 and 480', async () => {
    const mod = await loadLayout();
    expect(mod, 'view/layout.ts exists').not.toBeNull();
    for (const cover of COVER_SIZES) {
      const label = `case=${cover.width}x${cover.height}`;
      const layout = mod?.computeLayout({
        width: cover.width,
        height: cover.height,
        textScale: 100,
        cardHeight: 120,
      });
      expect(layout?.kind, `labeled cover kind at ${label}`).toBe('cover');
    }
    const at479 = mod?.computeLayout({
      width: COVER_BOUNDARY.cover.width,
      height: COVER_BOUNDARY.cover.height,
      textScale: 100,
      cardHeight: 120,
    });
    expect(at479?.kind, 'labeled 800x479 shows the cover').toBe('cover');
    const at480 = mod?.computeLayout({
      width: COVER_BOUNDARY.play.width,
      height: COVER_BOUNDARY.play.height,
      textScale: 100,
      cardHeight: 120,
    });
    expect(at480?.kind, 'labeled 800x480 plays').toBe('play');
    // A square viewport is not landscape: no cover.
    const square = mod?.computeLayout({ width: 500, height: 500, textScale: 100, cardHeight: 120 });
    expect(square?.kind, 'labeled square viewport plays').toBe('play');
    // Tall portrait below 480 px high is not landscape: no cover.
    const tall = mod?.computeLayout({ width: 320, height: 479, textScale: 100, cardHeight: 120 });
    expect(tall?.kind, 'labeled tall portrait plays').toBe('play');
  });

  it('text scale 150 changes the HUD and card caps', async () => {
    const mod = await loadLayout();
    expect(mod, 'view/layout.ts exists').not.toBeNull();
    const at100 = mod?.computeLayout({ width: 390, height: 844, textScale: 100, cardHeight: 120 });
    const at150 = mod?.computeLayout({ width: 390, height: 844, textScale: 150, cardHeight: 180 });
    if (at100?.kind !== 'play' || at150?.kind !== 'play') {
      expect(at100?.kind, 'labeled 390x844 plays at both scales').toBe('play');
      return;
    }
    expect(at150.hud.height, 'labeled HUD grows with text scale').toBeGreaterThanOrEqual(at100.hud.height);
    expect(at150.hud.height, `labeled HUD cap at 150 is ${HUD_MAX_PX_AT_150}`).toBeLessThanOrEqual(
      HUD_MAX_PX_AT_150,
    );
    const play150 = 844 - at150.hud.height;
    expect(at150.card.height / play150, 'labeled card cap holds at 150').toBeLessThanOrEqual(CARD_MAX_SHARE);
  });

  it('the threshold constant matches the strategy', () => {
    expect(COVER_BELOW, 'labeled cover threshold').toBe(480);
    expect(BACKGROUND_2D, 'labeled baked background id').toBe('background.paladins-twin-soul');
  });

  it('self-test: the stress fixtures match the fixture headers', () => {
    expect(STORY.vocabulary.length, 'labeled pip-is-brave vocabulary').toBe(13);
    expect(LONGEST_TERM, 'labeled longest demo term').toBe('comes near');
    expect(SYNTHETIC_TERM.length, 'labeled synthetic term length').toBe(14);
    expect(LONGEST_MEANING, 'labeled longest demo meaning').toBe('การทำงานเป็นทีม');
    expect(CROWDED_MEANING, 'labeled crowded meaning triples the longest').toBe(
      `${LONGEST_MEANING} / ${LONGEST_MEANING} / ${LONGEST_MEANING}`,
    );
    const long = longTermStory();
    expect(long.vocabulary[0]?.term, 'labeled synthetic term placed').toBe(SYNTHETIC_TERM);
    expect(long.vocabulary.length, 'labeled long-term story keeps its words').toBe(STORY.vocabulary.length);
    const crowded = crowdedMeaningStory();
    expect(crowded.vocabulary[0]?.translation, 'labeled crowded meaning placed').toBe(CROWDED_MEANING);
    const capacity = soulsCapacityStory();
    expect(capacity.vocabulary.length, 'labeled souls capacity story size').toBe(15);
  });
});
