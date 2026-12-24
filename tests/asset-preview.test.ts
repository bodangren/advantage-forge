import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '..');

function loadPreview(packId?: string) {
  const args = ['scripts/asset-preview.mjs', ...(packId ? [`--pack=${packId}`] : [])];
  const run = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });
  expect(run.status, run.stderr || run.stdout).toBe(0);
  const text = readFileSync(join(ROOT, 'out', 'preview', 'data.js'), 'utf8');
  const json = text.replace(/^window\.__ASSETS__ = /, '').replace(/;\n?$/, '');
  return JSON.parse(json) as {
    assets: Array<{ name: string; mock: { src: string; v: number } | null }>;
  };
}

describe('asset preview mockups', () => {
  it('shows plain-named mockups from pack subfolders for a non-default pack', () => {
    const data = loadPreview('riven-lands');
    const byName = new Map(data.assets.map((a) => [a.name, a]));
    // These assets have plain-named mockups in packs/riven-lands/mockups/game-set/.
    for (const name of ['wildflowers', 'plaster-wall-door', 'bush', 'oak-tree']) {
      const asset = byName.get(name);
      if (!asset) continue; // render may be absent in a partial checkout
      expect(asset.mock, `${name} mockup`).not.toBeNull();
      expect(asset.mock?.src).toContain('packs/riven-lands/mockups/game-set/');
    }
  });

  it('keeps the default pack on suffixed mockup names only', () => {
    const data = loadPreview();
    // Default pack mockups use the -mock/_N suffix convention.
    const withMock = data.assets.filter((a) => a.mock !== null);
    for (const asset of withMock) {
      expect(asset.mock?.src).toMatch(/-mock|_\d+\.(jpg|png)(\?|$)/);
    }
  });
});
