/**
 * The kit panel test (track `sentence_panel_20261223`, strategy sections 2 and 3): the shared
 * panel fills in the found words from 1 to n and hides the meaning line when the item has no
 * meaning, in the 3D HUD (a DOM widget) and in the 2D HUD (a Phaser container).
 *
 * The panel is read through the same markers the loop test reads: root `[data-sentence-panel]` /
 * `setName('sentence-panel')`, meaning `[data-sentence-meaning]` / `setName('sentence-meaning')`,
 * and the 3D word slots as `<span class="found|blank">`.
 */
import { describe, expect, it } from 'vitest';
import { sentenceBar } from '../../../src/apk3d/hud/index.js';
import { WordPanel2D } from '../../../src/apk3d/view2d/index.js';
import {
  createFakeScene,
  deepText,
  installDom,
  MEANING,
  read2dPanel,
  read3dPanel,
  WORDS,
} from './sentence-panel-harness.js';

describe('3D kit panel', () => {
  it('fills in the found words from 1 to n and blanks the rest', () => {
    const dom = installDom();
    try {
      const el = dom.document.createElement('div');
      dom.document.body.append(el);
      for (let found = 0; found <= WORDS.length; found++) {
        sentenceBar(el as unknown as HTMLElement, WORDS, found, false, MEANING);
        const panel = read3dPanel(el);
        expect(panel.roots.length, `found ${found}: the panel root [data-sentence-panel] is missing`).toBe(1);
        expect(panel.meanings.map((element) => deepText(element)), `found ${found}: the meaning line is missing`).toEqual([
          MEANING,
        ]);
        expect(
          panel.slots.map((slot) => slot.kind),
          `found ${found}: the slots do not follow the found count`,
        ).toEqual(WORDS.map((_word, index) => (index < found ? 'found' : 'blank')));
        expect(
          panel.slots.slice(0, found).map((slot) => slot.text.trim()),
          `found ${found}: the found slots do not show the sentence words in order`,
        ).toEqual(WORDS.slice(0, found));
        expect(
          panel.slots.slice(found).filter((slot) => (WORDS as readonly string[]).includes(slot.text.trim())),
          `found ${found}: a blank shows an answer word`,
        ).toEqual([]);
      }
    } finally {
      dom.restore();
    }
  });

  it('hides the meaning line when the item has no meaning', () => {
    const dom = installDom();
    try {
      const el = dom.document.createElement('div');
      dom.document.body.append(el);
      sentenceBar(el as unknown as HTMLElement, WORDS, 0, false, '');
      const panel = read3dPanel(el);
      expect(panel.meanings.map((element) => deepText(element)), 'the meaning line shows for an item with no meaning').toEqual(
        [],
      );
    } finally {
      dom.restore();
    }
  });
});

describe('2D kit panel', () => {
  it('fills in the found words from 1 to n and blanks the rest', () => {
    const dom = installDom();
    try {
      const scene = createFakeScene();
      const panel = new WordPanel2D(scene as never, 66);
      for (let found = 0; found <= WORDS.length; found++) {
        panel.sentence(WORDS, found, false, MEANING);
        const read = read2dPanel(scene);
        expect(read.roots.length, `found ${found}: the container named 'sentence-panel' is missing`).toBe(1);
        expect(read.meanings.map((text) => text.text), `found ${found}: the meaning text is missing`).toEqual([MEANING]);
        expect(
          read.slotTexts.slice(0, found).map((text) => text.text.trim()),
          `found ${found}: the found slots do not show the sentence words in order`,
        ).toEqual(WORDS.slice(0, found));
        expect(
          read.slotTexts.slice(found).filter((text) => (WORDS as readonly string[]).includes(text.text.trim())).map((text) => text.text),
          `found ${found}: an unfound word shows in the panel`,
        ).toEqual([]);
      }
    } finally {
      dom.restore();
    }
  });

  it('hides the meaning text when the item has no meaning', () => {
    const dom = installDom();
    try {
      const scene = createFakeScene();
      const panel = new WordPanel2D(scene as never, 66);
      panel.sentence(WORDS, 0, false, '');
      const read = read2dPanel(scene);
      expect(read.meanings.map((text) => text.text), 'the meaning text shows for an item with no meaning').toEqual([]);
    } finally {
      dom.restore();
    }
  });
});
