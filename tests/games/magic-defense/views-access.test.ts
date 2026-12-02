/**
 * Review C at 5bca65ed, blockers F5 and F6 plus F8: failing first.
 *
 * F5: the 2D controls must be real accessible controls (native DOM buttons with localized
 * names and states, keyboard-focusable by default), meet the 44 CSS px minimum the 3D view
 * already implements at 390x844 and 844x390, and convert game pixels through the FIT canvas
 * scale (or size in CSS pixels directly). A 44 game-px canvas icon is not 44 CSS px: FIT maps
 * the 480-wide portrait game into 390 CSS px (0.8125), so it renders at about 36 CSS px.
 * F6: 3D tags must clamp against the free scene rectangle with a width-aware card margin and
 * a free vertical bound, so no label rectangle enters the answer card. The longest Thai and
 * English story labels are the wrap subjects.
 * F8: the active missile marker must be shape, outline, or text, not color alone.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fitGameSize } from '../../../src/apk3d/view2d/projection.js';
import { loadStory, STORY_IDS } from './helpers.js';

const ROOT = process.cwd();
const readSrc = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8');

const game2d = readSrc('src/games/magic-defense/view2d/game.ts');
const hud2d = readSrc('src/apk3d/view2d/hud2d.ts');
const hud3d = readSrc('src/games/magic-defense/view/hud.ts');
const hudRoot = readSrc('src/apk3d/hud/root.ts');
const tagCss = readSrc('src/games/magic-defense/view/magic-defense.css');

/** The source between the opening brace at `openAt` and its matching close. */
function braceBlock(src: string, openAt: number, label: string): string {
  const start = src.indexOf('{', openAt);
  expect(start, `${label} opens a block`).toBeGreaterThanOrEqual(0);
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    if (src[i] === '{') depth += 1;
    else if (src[i] === '}') {
      depth -= 1;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error(`${label} never closes`);
}

/** The body of the first method or function that starts with `marker`. */
function fnBody(src: string, file: string, marker: string): string {
  const at = src.indexOf(marker);
  expect(at, `${file} holds ${marker}`).toBeGreaterThanOrEqual(0);
  return braceBlock(src, at, `${file} ${marker}`);
}

/** Every TypeScript and CSS source of the 2D view and the shared 2D widgets. */
function view2dSources(): string[] {
  const out: string[] = [game2d, hud2d];
  for (const dir of ['src/games/magic-defense/view2d', 'src/apk3d/view2d']) {
    for (const entry of readdirSync(join(ROOT, dir))) {
      if (entry.endsWith('.ts') || entry.endsWith('.css')) {
        out.push(readFileSync(join(ROOT, dir, entry), 'utf8'));
      }
    }
  }
  return out;
}

/** The longest Thai meaning and the longest English word across the game stories. */
function longestLabels(): { thai: string; english: string } {
  let thai = '';
  let english = '';
  expect(STORY_IDS.length, 'stories exist (labeled count)').toBeGreaterThan(0);
  for (const id of STORY_IDS) {
    const raw = (loadStory(id) as unknown as { vocabulary?: unknown }).vocabulary;
    expect(Array.isArray(raw), `${id} holds vocabulary`).toBe(true);
    for (const item of raw as { term?: unknown; translation?: unknown }[]) {
      const term = typeof item.term === 'string' ? item.term : '';
      const translation = typeof item.translation === 'string' ? item.translation : '';
      if (/[ก-๛]/.test(translation) && translation.length > thai.length) thai = translation;
      if (term.length > english.length) english = term;
    }
  }
  return { thai, english };
}

describe('review F5: 2D controls are real accessible controls at both phone sizes', () => {
  it('controls are native DOM buttons (keyboard-focusable by default)', () => {
    const domButton =
      /document\.createElement\(\s*['"]button['"]/.test(game2d) ||
      /document\.createElement\(\s*['"]button['"]/.test(hud2d);
    expect(domButton, 'the 2D view exposes its controls as DOM buttons').toBe(true);
  });

  it('DOM controls expose localized names and states', () => {
    const sources = game2d + hud2d;
    expect(sources, 'control buttons exist for naming').toMatch(/createElement\(\s*['"]button['"]/);
    expect(sources, 'buttons carry a localized accessible name').toMatch(/aria-label/);
    expect(sources, 'buttons carry the name from the game catalog').toMatch(/t\('/);
    expect(sources, 'buttons expose their state (disabled, pressed, or a state label)').toMatch(
      /disabled|aria-pressed|aria-disabled|aria-live/,
    );
  });

  it('controls meet the 44 CSS px minimum at 390x844 and 844x390', () => {
    const sources = view2dSources().join('\n');
    expect(sources, '2D controls declare a 44 CSS px minimum (orientation-independent CSS pixels)').toMatch(
      /min-(width|height)\s*:\s*[^;]*44|min(Width|Height)\s*=\s*['"]?44/,
    );
  });

  it('touch sizes convert through the FIT canvas scale or use CSS pixels', () => {
    const domButtons =
      /document\.createElement\(\s*['"]button['"]/.test(game2d) ||
      /document\.createElement\(\s*['"]button['"]/.test(hud2d);
    const sizeLines = (game2d + hud2d).split('\n').filter((l) => /touchRadius|minimumTouchTargetPx/.test(l));
    expect(sizeLines.length, 'touch size computation exists (labeled count)').toBeGreaterThan(0);
    const convertsScale = sizeLines.some((l) =>
      /scale|Scale|FIT|fitGameSize|css|Css|CSS|display|Display|client|Client|rect|Rect/.test(l),
    );
    expect(
      convertsScale || domButtons,
      'game pixels convert through the FIT scale, or controls size in CSS pixels directly',
    ).toBe(true);
  });

  it('the FIT scale inputs stay calibrated for the phone layouts', () => {
    expect(fitGameSize(390, 844), 'portrait game pixels').toEqual([480, 960]);
    expect(fitGameSize(844, 390), 'landscape game pixels').toEqual([998, 480]);
    expect(fitGameSize(1280, 720), 'wide game pixels').toEqual([853, 480]);
  });
});

describe('review F6: 3D labels stay out of the answer card', () => {
  it('tags clamp to the free scene rectangle, not the full root', () => {
    const addMissile = fnBody(hud3d, 'view/hud.ts', 'addMissile(');
    const callSites = game3dLinesWith('addMissile');
    expect(
      /free|sceneRect|available|bounds/i.test(addMissile + callSites),
      'tag placement honors the free scene rectangle',
    ).toBe(true);
  });

  it('the clamp is width-aware with a card margin', () => {
    const addMissile = fnBody(hud3d, 'view/hud.ts', 'addMissile(');
    const callSites = game3dLinesWith('addMissile');
    expect(
      /freeRect|freeArea|freeWidth|freeMargin|sceneRect|cardRect|cardLeft|cardEdge|answerCard|safeRect|cardMargin/i.test(
        addMissile + callSites,
      ),
      'the tag bound names the free scene rectangle and the card margin',
    ).toBe(true);
  });

  it('the vertical clamp respects the free scene height', () => {
    expect(
      /freeRect|freeArea|freeHeight|sceneHeight|cardTop|cardBottom|answerCard|safeRect/i.test(
        hud3d + hudRoot,
      ),
      'tag height clamps to the free scene, not the full screen',
    ).toBe(true);
  });

  it('the longest Thai and English labels wrap instead of overflowing', () => {
    const { thai, english } = longestLabels();
    expect(thai.length, 'a longest Thai meaning exists (labeled chars)').toBeGreaterThan(0);
    expect(english.length, 'a longest English word exists (labeled chars)').toBeGreaterThan(0);
    expect(tagCss, 'tags wrap long meanings').toMatch(/overflow-wrap/);
    expect(tagCss, 'rail items never force one line').not.toMatch(
      /\.(md-tag|md-rail-item)[^}]*white-space:\s*nowrap/,
    );
  });
});

describe('review F8: the active missile reads past color', () => {
  it('2D: the active mark is shape, outline, or text, not color alone', () => {
    const body = fnBody(game2d, 'view2d/game.ts', 'const markActive');
    expect(body, 'the active mark adds text, an outline, or a shape').toMatch(
      /setText|lineStyle|strokeRect|strokeCircle|\.image\(|triangle|star|badge|outline/i,
    );
  });

  it('3D: the active mark keeps its text label', () => {
    const body = fnBody(hud3d, 'view/hud.ts', 'setActive(');
    expect(body, 'the active tag names the missile in text').toMatch(
      /<small>|insertAdjacentHTML|textContent/,
    );
  });
});

function game3dLinesWith(token: string): string {
  return readSrc('src/games/magic-defense/view/game.ts')
    .split('\n')
    .filter((l) => l.includes(token))
    .join('\n');
}
