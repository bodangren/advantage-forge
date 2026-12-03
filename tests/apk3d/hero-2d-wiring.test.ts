/**
 * The 2D wiring of the twenty `shownHero` games (track game_2d_parity_20260928, rows W0-W2).
 *
 * Form A builds the hero with `new Actor2D(` (fifteen games) and passes `preset` to the
 * player call; Form B builds the hero sprite by hand (five games) with `spriteSheetId`.
 * Every view strips the `@preset` part before the `HEROES_2D` check and adds the preset
 * keys to its `needed` list. The scan derives the game list from the file system and
 * strips comments first, so a word in a comment never satisfies a row.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { stripComments } from './audio-wiring-parser.js';

const GAMES_DIR = join(process.cwd(), 'src', 'games');
const GAME_COUNT = 20;
const FORM_A_COUNT = 15;
const FORM_B_COUNT = 5;

interface ViewFile {
  game: string;
  text: string;
}

function viewFiles(): ViewFile[] {
  return readdirSync(GAMES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(GAMES_DIR, entry.name, 'view2d', 'game.ts'))
    .filter((path) => existsSync(path))
    .map((path) => ({
      game: path.split('/').slice(-3, -2)[0]!,
      text: stripComments(readFileSync(path, 'utf8')),
    }))
    .filter(({ text }) => text.includes('shownHero('));
}

/** Each `new Actor2D(` call with its full argument text (balanced parentheses). */
function actorCalls(text: string): string[] {
  const calls: string[] = [];
  const start = /new Actor2D\(/g;
  let found: RegExpExecArray | null;
  while ((found = start.exec(text)) !== null) {
    let depth = 0;
    let i = found.index + 'new Actor2D'.length;
    for (; i < text.length; i++) {
      if (text[i] === '(') depth++;
      else if (text[i] === ')') {
        depth--;
        if (depth === 0) {
          calls.push(text.slice(found.index, i + 1));
          break;
        }
      }
    }
  }
  return calls;
}

/** True for a hand-built hero sprite view: no `new Actor2D(` call at all. */
function isFormB(text: string): boolean {
  return actorCalls(text).length === 0;
}

/** The `heroSheet` definition: a brace body ends at the closing `};`, a one-line
 * expression body ends at its semicolon, so a regression that returns the default
 * sheet cannot hide behind the `spriteSheetId` calls later in the file. */
function afterArrow(text: string, start: number, arrow: number): string {
  if (
    text
      .slice(arrow + 2)
      .trimStart()
      .startsWith('{')
  )
    return text.slice(start, text.indexOf('\n  };', start));
  return text.slice(start, text.indexOf(';', arrow));
}

describe('2D view wiring of the shownHero games (W0-W2)', () => {
  it('guard W0: exactly 20 shownHero views: 15 Form A and 5 Form B', () => {
    const views = viewFiles();
    expect(views.length).toBe(GAME_COUNT);
    const formB = views.filter(({ text }) => isFormB(text));
    const formA = views.filter(({ text }) => !isFormB(text));
    expect(formA.length).toBe(FORM_A_COUNT);
    expect(formB.length).toBe(FORM_B_COUNT);
  });

  it.each(viewFiles().map(({ game }) => game))(
    'W1 %s: the hero call carries a non-literal preset',
    (game) => {
      const { text } = viewFiles().find((view) => view.game === game)!;
      if (isFormB(text)) {
        // The shown hero sheet comes from `heroSheet`: it builds the preset sheet id with
        // `spriteSheetId(hero, clip, look)`, keeps the bound sheet, and falls back to the
        // default sheet. A preload mapping elsewhere in the file must not satisfy this row.
        const start = text.indexOf('const heroSheet');
        expect(start, `${game} heroSheet builds the shown hero sheet`).toBeGreaterThanOrEqual(0);
        const arrow = text.indexOf('=>', start);
        const body = afterArrow(text, start, arrow);
        expect(body, `${game} heroSheet builds the preset sheet`).toMatch(
          /spriteSheetId\(\s*(heroId|hero)\s*,[^,]+,\s*look\s*\)/,
        );
        expect(body, `${game} heroSheet checks the host bindings`).toContain('bindings');
        expect(body, `${game} heroSheet falls back to the default sheet`).toMatch(/hero(Id)?\}\./);
        // The rendered rider uses that path for its texture and its animation.
        expect(text, `${game} rider renders the hero sheet texture`).toMatch(
          /heroSheet\(\s*['"](idle|run)['"]\)/,
        );
        expect(text, `${game} rider plays the hero sheet animation`).toMatch(
          /animationKeyOf\(edition,\s*heroSheet\(/,
        );
        return;
      }
      const player = actorCalls(text).filter((call) => /[{,]\s*figure\s*[:,}]/.test(call));
      expect(player.length).toBeGreaterThan(0);
      for (const call of player) {
        expect(call).toMatch(/preset\s*:/);
        expect(call).not.toMatch(/preset\s*:\s*['"`]/);
      }
    },
  );

  it.each(viewFiles().map(({ game }) => game))(
    'W2 %s: needed strips @ before the roster check and adds preset keys',
    (game) => {
      const { text } = viewFiles().find((view) => view.game === game)!;
      // The `presetIds` list builds preset sheet ids with the chosen look.
      const presetStart = text.indexOf('const presetIds');
      expect(presetStart, `${game} presetIds list`).toBeGreaterThanOrEqual(0);
      const presetBody = text.slice(presetStart, text.indexOf(';', presetStart));
      expect(presetBody, `${game} presetIds builds preset sheets`).toContain('spriteSheetId(');
      expect(presetBody, `${game} presetIds uses the chosen look`).toContain('look');
      // The actual `needed` initializer spreads that list, strips `@` before the roster
      // check, and keeps only bound files. Tokens elsewhere in the file do not count.
      const neededStart = text.indexOf('const needed');
      expect(neededStart, `${game} needed initializer`).toBeGreaterThanOrEqual(0);
      const neededBody = text.slice(neededStart, text.indexOf('edition.bindings[id]', neededStart));
      expect(neededBody, `${game} needed adds the preset keys`).toContain('presetIds');
      expect(neededBody, `${game} needed strips @ before the roster check`).toMatch(/split\(['"]@['"]\)/);
      expect(neededBody, `${game} needed checks the roster`).toContain('HEROES_2D');
    },
  );
});
