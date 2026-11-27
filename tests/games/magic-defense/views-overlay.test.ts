/**
 * Review A at 0f3df319, blocker A-R3-1: the new 2D DOM game controls cover the host story
 * reader and stay interactive while the game is paused, failing first.
 *
 * (1) The controls layer must stack below host overlays, pinned against the reader's own
 * z-index (host.css `.reader.over-game`), not a copied number. (2) While the game is paused
 * or the reader is open the controls must go non-interactive with `disabled` or `inert`, so
 * both pointer and keyboard input stop (CSS `pointer-events` alone leaves keyboard access).
 * (3) Closing the reader / resume must restore them (open-then-close sequence). The host
 * pauses the game under the reader (`openStory` pauses, reader close resumes); the game must
 * wire that state to its controls instead of removing them only on shutdown.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const readSrc = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8');

const game2d = readSrc('src/games/magic-defense/view2d/game.ts');
const gameCss = readSrc('src/games/magic-defense/view2d/magic-defense-2d.css');
const hostCss = readSrc('src/host/host.css');

/** A z-index parsed from a CSS rule, or 0 when the rule sets none (auto stacks by DOM order). */
function zIndexOf(css: string, selector: string, label: string): number {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rule = new RegExp(`${escaped}\\s*\\{[^}]*\\}`, 's').exec(css);
  expect(rule, `${label} exists`).not.toBeNull();
  const z = /z-index\s*:\s*(-?\d+)/.exec(rule![0]);
  return z ? Number.parseInt(z[1]!, 10) : 0;
}

describe('review A-R3-1: 2D controls stay below the story reader', () => {
  it('the controls layer stacks below the host reader layer', () => {
    const readerZ = zIndexOf(hostCss, '.reader.over-game', 'the host reader overlay rule');
    expect(readerZ, 'the reader names its own z-index (labeled px)').toBeGreaterThan(0);
    const controlsZ = zIndexOf(gameCss, '.md2d-controls', 'the 2D controls rule');
    expect(controlsZ, `controls z ${controlsZ} stays below reader z ${readerZ} (labeled px)`).toBeLessThan(
      readerZ,
    );
  });
});

describe('review A-R3-1: controls go non-interactive while paused or the reader is open', () => {
  // Assignments that actually stop keyboard input (a `disabled` or `inert` control cannot be
  // focused or activated; `pointer-events` alone cannot stop the keyboard).
  const suppressLines = game2d
    .split('\n')
    .filter((l) => /(\.disabled\s*=|setAttribute\(\s*['"](disabled|aria-disabled)['"]|\.inert\s*=)/.test(l));

  it('a controls-suppress path exists', () => {
    expect(suppressLines.length, 'suppress assignments exist (labeled count)').toBeGreaterThan(0);
  });

  it('suppression is tied to pause or the open reader', () => {
    expect(
      suppressLines.some((l) => /pause|resume|reader|Reader|paused|hidden|over-game/.test(l)),
      'a suppress assignment reads the paused or reader-open state',
    ).toBe(true);
  });

  it('closing the reader and resume restore the controls', () => {
    const restoreLines = game2d
      .split('\n')
      .filter((l) =>
        /(\.disabled\s*=|removeAttribute\(\s*['"]disabled['"]|classList\.(remove|toggle)|inert\s*=|aria-disabled)/.test(
          l,
        ),
      );
    expect(restoreLines.length, 'restore assignments exist (labeled count)').toBeGreaterThan(0);
    expect(
      restoreLines.some((l) => /resume|close|enable|restore|reader|Reader|paused|hidden|over-game/.test(l)),
      'a restore assignment runs on resume or reader close (open-then-close restores)',
    ).toBe(true);
  });
});
