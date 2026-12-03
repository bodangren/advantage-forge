/**
 * Red 1.2: variant in two maps (strategy rows VM0-VM2).
 *
 * VM0 fails first: each rock-wall piece of `crystal-cave` and `quarry`
 * carries `variant: 'red'`. VM1 and VM2 are guards that pass now: no other
 * piece holds an own `variant` key, and dropping `variant` yields the base
 * list read from `git show ae22b8e9:scenes/maps/<slug>.ts`.
 */
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const CRYSTAL_ROCK_WALLS = 24;
const QUARRY_ROCK_WALLS = 23;

function pieceObjects(text: string): string[] {
  return text.match(/^\s*\{ asset:.*?\},?\s*$/gm) ?? [];
}

function rockWallPieces(text: string): string[] {
  return pieceObjects(text).filter((p) => p.includes("asset: 'rock-wall'"));
}

describe('variant in two maps', () => {
  it('VM0: every rock-wall piece carries variant red', () => {
    for (const [slug, count] of [
      ['crystal-cave', CRYSTAL_ROCK_WALLS],
      ['quarry', QUARRY_ROCK_WALLS],
    ] as const) {
      const text = readFileSync(new URL(`../../scenes/maps/${slug}.ts`, import.meta.url), 'utf8');
      const pieces = rockWallPieces(text);
      const base = execFileSync('git', ['show', `ae22b8e9:scenes/maps/${slug}.ts`], {
        encoding: 'utf8',
      });
      expect(pieces.length).toBe(count);
      expect(pieces.length).toBe(rockWallPieces(base).length);
      for (const piece of pieces) {
        expect(piece).toContain("variant: 'red'");
      }
    }
  });

  it('VM1 guard: no other piece holds an own variant key', () => {
    for (const slug of ['crystal-cave', 'quarry'] as const) {
      const text = readFileSync(new URL(`../../scenes/maps/${slug}.ts`, import.meta.url), 'utf8');
      const others = pieceObjects(text).filter((p) => !p.includes("asset: 'rock-wall'"));
      expect(others.length).toBeGreaterThan(0);
      for (const piece of others) {
        expect(piece).not.toContain('variant');
      }
    }
  });

  it('VM2 guard: dropping variant yields the base list', () => {
    execFileSync('git', ['cat-file', '-e', 'ae22b8e9^{commit}']);
    for (const slug of ['crystal-cave', 'quarry'] as const) {
      const text = readFileSync(new URL(`../../scenes/maps/${slug}.ts`, import.meta.url), 'utf8');
      const base = execFileSync('git', ['show', `ae22b8e9:scenes/maps/${slug}.ts`], {
        encoding: 'utf8',
      });
      const stripped = text.replace(/, variant: 'red'/g, '').replace(/variant: 'red', /g, '');
      expect(stripped).toBe(base);
      const assetCount = base.split('asset:').length - 1;
      expect(assetCount).toBe(pieceObjects(base).length);
    }
  });
});
