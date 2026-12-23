/**
 * The sentence panel of the kit (track `sentence_panel_20261223`): the 2D fill-in, the
 * meaning-only panel of both views, the card block of the 2D view, and the hide of an empty panel.
 */
import { describe, expect, it } from 'vitest';
import { sentenceBar } from '../../src/apk3d/hud/index.js';
import { Card2D, WordPanel2D } from '../../src/apk3d/view2d/index.js';
import { createFakeScene, deepText, installDom, MEANING, read2dPanel, read3dPanel, WORDS } from '../games/shared/sentence-panel-harness.js';

const shown = (scene: ReturnType<typeof createFakeScene>): string[] => read2dPanel(scene).slotTexts.map((text) => text.text);

describe('sentence panel', () => {
  it('2D: writes the found words and blanks the others', () => {
    const dom = installDom();
    try {
      const scene = createFakeScene();
      const panel = new WordPanel2D(scene as never, 66);
      panel.sentence(WORDS, 1, false, MEANING);
      expect(shown(scene)).toEqual(['the', '_____', '___']);
      panel.sentence(WORDS, 3, false);
      expect(shown(scene)).toEqual([...WORDS]);
      expect(read2dPanel(scene).meanings).toEqual([]);
    } finally {
      dom.restore();
    }
  });

  it('shows the meaning only when there are no words, and nothing when there is no meaning', () => {
    const dom = installDom();
    try {
      const el = dom.document.createElement('div');
      sentenceBar(el as unknown as HTMLElement, [], 0, false, MEANING);
      expect(read3dPanel(el).meanings.map((meaning) => deepText(meaning))).toEqual([MEANING]);
      expect(read3dPanel(el).slots).toEqual([]);
      sentenceBar(el as unknown as HTMLElement, [], 0, false, undefined);
      expect(el.children).toEqual([]);

      const scene = createFakeScene();
      const panel = new WordPanel2D(scene as never, 66);
      panel.sentence([], 0, false, MEANING);
      expect(read2dPanel(scene).meanings.map((text) => text.text)).toEqual([MEANING]);
      expect(shown(scene)).toEqual([]);
      panel.sentence([], 0, false, '');
      expect(read2dPanel(scene).roots).toEqual([]);
      expect(panel.bottom).toBe(66);
    } finally {
      dom.restore();
    }
  });

  it('2D card: the block carries the panel marks', () => {
    const dom = installDom();
    try {
      const scene = createFakeScene();
      const card = new Card2D(scene as never, () => ({ x: 10, y: 10, width: 360, height: 300 }));
      card.begin();
      card.sentence(WORDS, 1, false, MEANING);
      expect(read2dPanel(scene).roots.length).toBe(1);
      expect(read2dPanel(scene).meanings.map((text) => text.text)).toEqual([MEANING]);
      expect(shown(scene)).toEqual(['the', '_____', '___']);
    } finally {
      dom.restore();
    }
  });

  it('2D: a wide Thai meaning wraps between words and keeps every letter', () => {
    const dom = installDom();
    try {
      const scene = createFakeScene();
      const long = Array.from({ length: 8 }, () => MEANING).join('');
      new WordPanel2D(scene as never, 66).sentence(WORDS, 0, false, long);
      const [meaning] = read2dPanel(scene).meanings;
      expect(meaning!.text).toContain('\n');
      expect(meaning!.text.replaceAll('\n', '')).toBe(long);
    } finally {
      dom.restore();
    }
  });
});
