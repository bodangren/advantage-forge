/**
 * The one loop test of the sentence panel (track `sentence_panel_20261223`, strategy section 3):
 * 18 games, each in its 3D view and its 2D view, so 36 cases. Each case mounts the game's own
 * `createGame` / `createGameConfig` through the shared harness and reads the panel markers only.
 *
 * A case fails for one of three reasons, and its message says which: the panel is missing, the
 * meaning is missing or wrong, or a blank shows an answer word before it is found.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { GAMES, MEANING, ORDER_GAME, WORDS, deepText, mount2d, mount3d, read2dPanel, read3dPanel } from './sentence-panel-harness.js';

const WORDS_SET = new Set<string>(WORDS);
let ran = 0;

afterAll(() => {
  // A4: an empty or shortened table must not pass by running no cases.
  expect(GAMES.length, 'the table holds the 18 game ids of the specification').toBe(18);
  expect(new Set(GAMES).size, 'the table holds each game once').toBe(18);
  expect(ran, 'all 36 cases ran (18 games x 3D and 2D)').toBe(36);
});

describe('3D view', () => {
  for (const id of GAMES) {
    it(`${id}: the meaning shows and no answer word shows before it is found`, async () => {
      ran++;
      const mounted = await mount3d(id);
      try {
        const panel = read3dPanel(mounted.hudEl);
        expect(
          panel.roots.length,
          `${id} 3D panel: the root marker [data-sentence-panel] is missing under hud.el`,
        ).toBeGreaterThan(0);
        expect(panel.meanings.length, `${id} 3D meaning: the line [data-sentence-meaning] is missing`).toBeGreaterThan(0);
        const meanings = panel.meanings.map((element) => deepText(element));
        expect(
          meanings.filter((text) => text !== MEANING),
          `${id} 3D meaning: the line does not show the sentence translation`,
        ).toEqual([]);
        if (id !== ORDER_GAME) {
          expect(panel.slots.length, `${id} 3D blank: the panel has fewer slots than the sentence has words`).toBeGreaterThanOrEqual(
            WORDS.length,
          );
          expect(
            panel.slots.filter((slot) => slot.kind === 'found').map((slot) => slot.text),
            `${id} 3D blank: the start state already shows a found word (found must be 0)`,
          ).toEqual([]);
          expect(
            panel.slots.filter((slot) => WORDS_SET.has(slot.text.trim())).map((slot) => slot.text),
            `${id} 3D blank: a blank shows an answer word before it is found`,
          ).toEqual([]);
        }
      } finally {
        await mounted.restore();
      }
      const noMeaning = await mount3d(id, '');
      try {
        const panel = read3dPanel(noMeaning.hudEl);
        expect(
          panel.meanings.map((element) => deepText(element)),
          `${id} 3D meaning: the line shows when the item has no meaning`,
        ).toEqual([]);
      } finally {
        await noMeaning.restore();
      }
    }, 30000);
  }
});

describe('2D view', () => {
  for (const id of GAMES) {
    it(`${id}: the meaning shows and no answer word shows before it is found`, async () => {
      ran++;
      const mounted = await mount2d(id);
      try {
        const panel = read2dPanel(mounted.scene);
        expect(
          panel.roots.length,
          `${id} 2D panel: the container named 'sentence-panel' is missing`,
        ).toBeGreaterThan(0);
        expect(
          panel.meanings.length,
          `${id} 2D meaning: the text named 'sentence-meaning' is missing`,
        ).toBeGreaterThan(0);
        expect(
          panel.meanings.filter((text) => text.text !== MEANING).map((text) => text.text),
          `${id} 2D meaning: the text does not show the sentence translation`,
        ).toEqual([]);
        if (id !== ORDER_GAME) {
          expect(panel.slotTexts.length, `${id} 2D blank: the panel has no word slots`).toBeGreaterThanOrEqual(
            WORDS.length,
          );
          expect(
            panel.slotTexts.filter((text) => WORDS_SET.has(text.text.trim())).map((text) => text.text),
            `${id} 2D blank: the panel shows an answer word before it is found`,
          ).toEqual([]);
        }
      } finally {
        mounted.restore();
      }
      const noMeaning = await mount2d(id, '');
      try {
        const panel = read2dPanel(noMeaning.scene);
        expect(
          panel.meanings.map((text) => text.text),
          `${id} 2D meaning: the text shows when the item has no meaning`,
        ).toEqual([]);
      } finally {
        noMeaning.restore();
      }
    }, 30000);
  }
});
