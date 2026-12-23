/**
 * The 2D geometry test (track `sentence_panel_20261223`, strategy sections 4 and 5):
 * - Sorcerer Ziggurat: the meaning line of the first ritual does not cover a word card.
 * - The round buttons that `StatusBar2D.icon` names are 44 px or more (a parsed radius, not a digit).
 *
 * The overlap is checked in the phone's two orientations. The strategy names 390 x 844; the
 * reported overlap (the screenshot of `sorcerer_thai_line_overlap_20261223`) is the landscape
 * phone, where the pinned word cards sit under the top panel. The portrait check stays as the
 * strategy wrote it.
 */
import { describe, expect, it } from 'vitest';
import {
  containerRect,
  FakeText,
  GAMES,
  intersects,
  MEANING,
  mount2d,
  read2dPanel,
  textRect,
  WORDS,
  type FakeContainer,
  type Rect,
} from './sentence-panel-harness.js';

const WORD_SET = new Set<string>(WORDS);

/** True when the container is the panel root or inside it. */
function inPanel(container: FakeContainer, roots: readonly FakeContainer[]): boolean {
  let current: FakeContainer | null = container;
  while (current) {
    if (roots.includes(current)) return true;
    current = current.parentContainer;
  }
  return false;
}

/** The on-screen rectangle of a world-space container (the camera scroll is subtracted). */
function screenRect(container: FakeContainer, scrollX: number, scrollY: number): Rect {
  const rect = containerRect(container);
  const left = rect.left - scrollX;
  const top = rect.top - scrollY;
  return { left, top, width: rect.width, height: rect.height, right: left + rect.width, bottom: top + rect.height };
}

function label(rect: Rect): string {
  return `x=${rect.left.toFixed(0)} y=${rect.top.toFixed(0)} w=${rect.width.toFixed(0)} h=${rect.height.toFixed(0)}`;
}

describe('Sorcerer Ziggurat 2D: the meaning line does not cover a word card', () => {
  for (const viewport of [
    { width: 390, height: 844, label: 'portrait 390x844' },
    { width: 844, height: 390, label: 'landscape 844x390' },
  ]) {
    it(`at ${viewport.label}, the first ritual's meaning clears every word card`, async () => {
      const mounted = await mount2d('sorcerer-ziggurat', MEANING, viewport);
      try {
        const scene = mounted.scene;
        const roots = read2dPanel(scene).roots;
        const meanings = scene.texts.filter((text) => !text.destroyed && text.text === MEANING);
        expect(
          meanings.length,
          `${viewport.label}: the meaning text of the first ritual is missing from the scene`,
        ).toBeGreaterThan(0);
        const tags = scene.containers.filter(
          (container) =>
            !container.destroyed &&
            container.width > 0 &&
            container.height > 0 &&
            !inPanel(container, roots) &&
            container.list.some((item) => item instanceof FakeText && WORD_SET.has(item.text)),
        );
        expect(tags.length, `${viewport.label}: the ritual word cards are missing (a vacuous pass)`).toBeGreaterThan(0);
        const covered: string[] = [];
        for (const tag of tags) {
          const words = tag.list
            .filter((item): item is FakeText => item instanceof FakeText && WORD_SET.has(item.text))
            .map((item) => item.text)
            .join(',');
          for (const meaning of meanings) {
            const tagRect = screenRect(tag, scene.camera.scrollX, scene.camera.scrollY);
            const meaningRect = textRect(meaning);
            if (intersects(tagRect, meaningRect)) {
              covered.push(`word card ${words} ${label(tagRect)} covers the meaning ${label(meaningRect)}`);
            }
          }
        }
        expect(covered, `${viewport.label}: the meaning line covers a word card`).toEqual([]);
      } finally {
        mounted.restore();
      }
    }, 30000);
  }
});

describe('2D round buttons: 44 px or more', () => {
  for (const id of GAMES) {
    it(`${id}: every named round button is at least 44 px across`, async () => {
      const mounted = await mount2d(id);
      try {
        const discs = mounted.scene.circles.filter((circle) => circle.name !== '');
        expect(discs.length, `${id}: no named round button was created (a vacuous pass)`).toBeGreaterThan(0);
        const small = discs
          .filter((disc) => 2 * disc.radius < 44)
          .map((disc) => `${disc.name}: radius ${disc.radius}, ${2 * disc.radius} px across`);
        expect(small, `${id}: a round button is under 44 px`).toEqual([]);
      } finally {
        mounted.restore();
      }
    }, 30000);
  }
});
