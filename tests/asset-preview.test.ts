import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const REPO = resolve(import.meta.dirname, '..');
let scratch = '';
let root = '';

function put(path: string, content: string) {
  const abs = join(root, path);
  mkdirSync(join(abs, '..'), { recursive: true });
  writeFileSync(abs, content);
}

function run(cmd: string, args: string[], env?: Record<string, string>) {
  return spawnSync(cmd, args, {
    cwd: root,
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });
}

function loadPreview(packId?: string, env?: Record<string, string>) {
  const args = ['scripts/asset-preview.mjs', ...(packId ? [`--pack=${packId}`] : [])];
  const result = run(process.execPath, args, env);
  expect(result.status, result.stderr || result.stdout).toBe(0);
  const text = readFileSync(join(root, 'out', 'preview', 'data.js'), 'utf8');
  const json = text.replace(/^window\.__ASSETS__ = /, '').replace(/;\n?$/, '');
  return JSON.parse(json) as {
    assets: Array<{ name: string; mock: { src: string; v: number } | null }>;
  };
}

function removePreviewFix() {
  const path = join(root, 'scripts/asset-preview.mjs');
  const text = readFileSync(path, 'utf8');
  const old = `    const stack = [abs];
    while (stack.length > 0) {
      const cur = stack.pop();
      for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
        const full = path.join(cur, entry.name);
        if (entry.isDirectory()) {
          if (!PACK.isDefault) stack.push(full);
          continue;
        }
        const m = /^(.+?)(?:-mock|_\\d+)\\.(?:jpg|png)$/.exec(entry.name)
          || (!PACK.isDefault && /^(.+)\\.(?:jpg|png)$/.exec(entry.name));
        if (m && !byName.has(m[1])) byName.set(m[1], { env, mock: full });
      }
    }`;
  const replacement = `    for (const f of fs.readdirSync(abs)) {
      const m = /^(.+?)(?:-mock|_\\d+)\\.(?:jpg|png)$/.exec(f);
      if (m && !byName.has(m[1])) byName.set(m[1], { env, mock: path.join(abs, f) });
    }`;
  expect(text.includes(old), 'fixture can revert the preview fix').toBe(true);
  writeFileSync(path, text.replace(old, replacement));
}

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'forge-asset-preview-'));
  root = join(scratch, 'repo');
  mkdirSync(root);
  for (const path of ['src', 'scripts', 'scenes', 'forge', 'package.json', 'tsconfig.json', 'render.html']) {
    cpSync(join(REPO, path), join(root, path), { recursive: true });
  }
  symlinkSync(join(REPO, 'node_modules'), join(root, 'node_modules'), 'dir');

  // Default pack fixture: suffixed mockup names only.
  put('assets/rogue.ts', 'export default {};\n');
  put('out/rogue/render.png', 'png');
  put('docs/hero-mockups/rogue-mock.jpg', 'jpg');
  put('docs/character-reviews.json', '{}\n');

  // Non-default pack fixture: plain-named mockup in a subfolder.
  put('packs/testpack/pack.json', JSON.stringify({
    id: 'testpack',
    audience: 'secondary',
    baseCharacter: 'none',
    fitContractPath: 'packs/testpack/fit.md',
    spritePackId: 'testpack',
  }));
  put('packs/testpack/fit.md', '# fit\n');
  put('packs/testpack/reviews.json', '{}\n');
  put('packs/testpack/assets/bar.ts', 'export default {};\n');
  put('out/testpack/bar/render.png', 'png');
  put('packs/testpack/mockups/game-set/bar.jpg', 'jpg');
});

afterEach(() => {
  rmSync(scratch, { recursive: true, force: true });
});

describe('asset preview mockups', () => {
  it('shows plain-named mockups from pack subfolders for a non-default pack', () => {
    const env = { FORGE_PACK: 'chibi-quest' }; // inherited env must not override explicit pack
    const data = loadPreview('testpack', env);
    const byName = new Map(data.assets.map((a) => [a.name, a]));
    expect(byName.has('bar'), 'bar row exists').toBe(true);
    expect(byName.get('bar')?.mock?.src).toContain('packs/testpack/mockups/game-set/bar.jpg');

    removePreviewFix();
    const broken = loadPreview('testpack', env);
    const brokenBar = broken.assets.find((a) => a.name === 'bar');
    expect(brokenBar, 'bar row exists after revert').toBeTruthy();
    expect(brokenBar?.mock).toBeNull();
  });

  it('keeps the default pack on suffixed mockup names only', () => {
    const env = { FORGE_PACK: 'testpack' }; // inherited env must not override explicit default
    const data = loadPreview('chibi-quest', env);
    const byName = new Map(data.assets.map((a) => [a.name, a]));
    expect(byName.has('rogue'), 'rogue row exists').toBe(true);
    expect(byName.get('rogue')?.mock?.src).toMatch(/rogue-mock\.jpg/);

    // A plain-named mockup would not be found by the default rule.
    put('docs/hero-mockups/plain.jpg', 'jpg');
    put('out/plain/render.png', 'png');
    put('assets/plain.ts', 'export default {};\n');
    const data2 = loadPreview('chibi-quest', env);
    const plain = data2.assets.find((a) => a.name === 'plain');
    expect(plain, 'plain row exists').toBeTruthy();
    expect(plain?.mock).toBeNull();
  });
});
