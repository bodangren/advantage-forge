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
        const sheets = [...text.matchAll(/spriteSheetId\(\s*([^,]+?),([^,]+?),([^)]+?)\)/g)];
        expect(sheets.length).toBeGreaterThan(0);
        for (const [, heroArg, , lookArg] of sheets) {
          expect(heroArg!.trim()).not.toMatch(/^['"`]/);
          expect(lookArg!.trim()).not.toMatch(/^['"`]/);
        }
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
      expect(text).toMatch(/\.split\(['"]@['"]\)/);
      expect(text).toContain('HEROES_2D');
      expect(text).toContain('spriteSheetId(');
    },
  );
});
