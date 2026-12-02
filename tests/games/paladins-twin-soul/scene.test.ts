/**
 * The chapel scene contract of Paladin's Twin Soul (rows V1, V5, V14).
 *
 * Default contract names (test-strategy.md section 15; Green owns the final code):
 * - `view/layout.ts`: `computeLayout(input)` returns `{ kind: 'cover' }` or
 *   `{ kind: 'play', hud, scene, card }`, each a rect in CSS px. `input` holds
 *   `width`, `height`, `textScale`, and `cardHeight` (the measured card height).
 * - `view/scene.ts`: `SCENE_LAYOUT` (formation slots for 6 and 4 as fractions of
 *   the scene rect, paladin slot, soul slots, camera), `SCENE_MODELS`, and
 *   `buildScene`. `SHADE_MODEL` maps each shade kind to a distinct model, and
 *   `shadeActor({ id, term, kind })` builds one shade with no captor field (FR-7).
 *   `SCENE_LAYOUT.camera` holds `position`, `target`, and `fov` in world meters.
 *   The camera stands higher than `PALADIN_HEAD_M` (1 m) and looks down 0 to 35
 *   degrees. The formation slots are fractions of the scene rect, with y growing
 *   downward, so a slot above the paladin slot has a smaller y.
 * - Hooks (3D `window.__apk3dGame.test`, 2D `window.__apk3dView2d`): `state()`,
 *   `dispatch(command)`, `busy()`, `scene()`.
 * - DOM: `button[data-shade-id]` with `data-shade-state` (`standing`, `faded`,
 *   or `diving`); `[data-control]` for HUD controls; `[data-prompt]` for the card.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import {
  C2_MODELS_3D,
  PALADIN_HEAD_M,
  PLAYABLE_SIZES,
  SHADE_KINDS,
  SOUL_CAPACITY_N,
  TARGET_PX,
} from './layout-spec.js';

const ROOT = process.cwd();
const GAME_DIR = join(ROOT, 'src/games/paladins-twin-soul');

const SCENE_PATH = '../../../src/games/paladins-twin-soul/view/scene.js';
const LAYOUT_PATH = '../../../src/games/paladins-twin-soul/view/layout.js';

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(path));
    else if (entry.isFile() && (path.endsWith('.ts') || path.endsWith('.css'))) files.push(path);
  }
  return files.sort();
}

function sourceFile(path: string): ts.SourceFile {
  return ts.createSourceFile(
    path,
    readFileSync(path, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
}

/** Every import/export specifier and every `import()` call of one file. */
function moduleSpecifiers(file: ts.SourceFile): string[] {
  const specs: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteralLike(node.moduleSpecifier)
    ) {
      specs.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const first = node.arguments[0];
      if (first && ts.isStringLiteralLike(first)) specs.push(first.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return specs;
}

describe('V1: the chapel leaves the shared battle stage', () => {
  it('no game file imports the battle stage, the vault hall, or the vault places', () => {
    const files = sourceFiles(GAME_DIR);
    expect(files.length, 'labeled scanned game file count').toBeGreaterThan(0);
    const hits: string[] = [];
    for (const path of files) {
      if (!path.endsWith('.ts')) continue;
      for (const spec of moduleSpecifiers(sourceFile(path))) {
        if (
          spec.includes('shared/battle/stage3d') ||
          spec.includes('shared/battle/stage2d') ||
          spec.includes('shared/battle/hall') ||
          spec.includes('shared/battle/vault-places')
        ) {
          hits.push(`${path}: ${spec}`);
        }
      }
    }
    expect(hits, 'battle stage imports in the chapel game').toEqual([]);
  });

  it('self-test: a comment that names the stage passes, real imports fail', () => {
    const passing = ts.createSourceFile(
      'passing.ts',
      '// this comment names shared/battle/stage3d but imports nothing\nconst a = 1;',
      ts.ScriptTarget.Latest,
      true,
    );
    const failingStatic = ts.createSourceFile(
      'failing-static.ts',
      "import { BattleStage } from '../../shared/battle/stage3d.js';",
      ts.ScriptTarget.Latest,
      true,
    );
    const failingReexport = ts.createSourceFile(
      'failing-reexport.ts',
      "export { BattleStage2D } from '../../shared/battle/stage2d.js';",
      ts.ScriptTarget.Latest,
      true,
    );
    const failingDynamic = ts.createSourceFile(
      'failing-dynamic.ts',
      "const stage = await import('../../shared/battle/stage3d.js');",
      ts.ScriptTarget.Latest,
      true,
    );
    const names = (file: ts.SourceFile): string[] => moduleSpecifiers(file);
    expect(names(passing)).toEqual([]);
    expect(names(failingStatic)).toEqual(['../../shared/battle/stage3d.js']);
    expect(names(failingReexport)).toEqual(['../../shared/battle/stage2d.js']);
    expect(names(failingDynamic)).toEqual(['../../shared/battle/stage3d.js']);
  });
});

describe('V5: the chapel scene contract', () => {
  it('the scene module exists and names the c2 models', async () => {
    const path = SCENE_PATH;
    const mod = (await import(path).catch(() => null)) as {
      SCENE_MODELS?: readonly string[];
      SCENE_LAYOUT?: unknown;
      SHADE_MODEL?: unknown;
      shadeActor?: unknown;
    } | null;
    expect(mod, 'view/scene.ts exists').not.toBeNull();
    const models = new Set(mod?.SCENE_MODELS ?? []);
    for (const name of C2_MODELS_3D) {
      expect(models.has(name), `labeled SCENE_MODELS holds ${name}`).toBe(true);
    }
    for (const kind of SHADE_KINDS) {
      expect(models.has(kind), `labeled SCENE_MODELS holds shade kind ${kind}`).toBe(true);
    }
  });

  it('the camera sits above the paladin head and looks slightly down', async () => {
    const mod = (await import(SCENE_PATH).catch(() => null)) as {
      SCENE_LAYOUT?: {
        camera: {
          position: readonly [number, number, number];
          target: readonly [number, number, number];
          fov: number;
        };
      };
    } | null;
    expect(mod, 'view/scene.ts exists').not.toBeNull();
    const camera = mod?.SCENE_LAYOUT?.camera;
    expect(camera, 'labeled SCENE_LAYOUT.camera exists').toBeDefined();
    // The camera stands above the head of the paladin (Q-V6): `PALADIN_HEAD_M` is
    // the Red contract number for the head height in world meters.
    expect(camera?.position[1] ?? 0, 'labeled camera height above the paladin head').toBeGreaterThan(
      PALADIN_HEAD_M,
    );
    expect(camera?.target[1] ?? 0, 'labeled camera look-at below the camera').toBeLessThan(
      camera?.position[1] ?? 0,
    );
    const dx = (camera?.target[0] ?? 0) - (camera?.position[0] ?? 0);
    const dy = (camera?.position[1] ?? 0) - (camera?.target[1] ?? 0);
    const dz = (camera?.target[2] ?? 0) - (camera?.position[2] ?? 0);
    const pitch = (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
    expect(pitch, 'labeled camera pitch above 0').toBeGreaterThan(0);
    expect(pitch, 'labeled camera pitch at most 35').toBeLessThanOrEqual(35);
  });

  it('formation slots stay inside the scene and above the paladin slot', async () => {
    const mod = (await import(SCENE_PATH).catch(() => null)) as {
      SCENE_LAYOUT?: {
        paladin: readonly [number, number];
        formation6: readonly (readonly [number, number])[];
        formation4: readonly (readonly [number, number])[];
      };
    } | null;
    expect(mod, 'view/scene.ts exists').not.toBeNull();
    const layout = mod?.SCENE_LAYOUT;
    expect(layout?.formation6.length, 'labeled six-shade formation size').toBe(6);
    expect(layout?.formation4.length, 'labeled four-shade formation size').toBe(4);
    for (const [index, slot] of (layout?.formation6 ?? []).entries()) {
      expect(slot[0], `labeled formation6[${index}] x inside 0 to 1`).toBeGreaterThanOrEqual(0);
      expect(slot[0], `labeled formation6[${index}] x inside 0 to 1`).toBeLessThanOrEqual(1);
      expect(slot[1], `labeled formation6[${index}] y inside 0 to 1`).toBeGreaterThanOrEqual(0);
      expect(slot[1], `labeled formation6[${index}] y inside 0 to 1`).toBeLessThanOrEqual(1);
      expect(slot[1], `labeled formation6[${index}] above the paladin slot`).toBeLessThan(
        layout?.paladin[1] ?? 1,
      );
    }
    // Two slot centers differ on at least one axis. The pixel distance holds live in V6.
    const slots = layout?.formation6 ?? [];
    for (let a = 0; a < slots.length; a += 1) {
      for (let b = a + 1; b < slots.length; b += 1) {
        const first = slots[a];
        const second = slots[b];
        expect(
          first?.[0] !== second?.[0] || first?.[1] !== second?.[1],
          `labeled slots ${a} and ${b} differ on one axis`,
        ).toBe(true);
      }
    }
  });

  it('two slot centers stay TARGET_PX apart at every matrix size', async () => {
    const scene = (await import(SCENE_PATH).catch(() => null)) as {
      SCENE_LAYOUT?: { formation6: readonly (readonly [number, number])[] };
    } | null;
    const layout = (await import(LAYOUT_PATH).catch(() => null)) as {
      computeLayout?: (input: {
        width: number;
        height: number;
        textScale: 100 | 150;
        cardHeight: number;
      }) => { kind: string; scene?: { x: number; y: number; width: number; height: number } };
    } | null;
    expect(scene, 'view/scene.ts exists').not.toBeNull();
    expect(layout, 'view/layout.ts exists').not.toBeNull();
    const slots = scene?.SCENE_LAYOUT?.formation6 ?? [];
    expect(slots.length, 'labeled six-shade formation size').toBe(6);
    for (const size of PLAYABLE_SIZES) {
      const label = `case=${size.width}x${size.height}@${size.textScale} helper=${size.helper ? 1 : 0}`;
      const computed = layout?.computeLayout?.({
        width: size.width,
        height: size.height,
        textScale: size.textScale,
        cardHeight: size.textScale === 150 ? 180 : 120,
      });
      expect(computed?.kind, `labeled playable kind at ${label}`).toBe('play');
      const rect = computed?.scene;
      expect(rect, `labeled scene rect at ${label}`).toBeDefined();
      if (!rect) continue;
      for (let a = 0; a < slots.length; a += 1) {
        for (let b = a + 1; b < slots.length; b += 1) {
          const first = slots[a];
          const second = slots[b];
          const dx = Math.abs((first?.[0] ?? 0) - (second?.[0] ?? 0)) * rect.width;
          const dy = Math.abs((first?.[1] ?? 0) - (second?.[1] ?? 0)) * rect.height;
          expect(
            Math.max(dx, dy),
            `labeled slots ${a} and ${b} at least ${TARGET_PX} px apart at ${label}`,
          ).toBeGreaterThanOrEqual(TARGET_PX);
        }
      }
    }
  });

  it('each shade kind maps to a distinct model and the actor takes no captor field', async () => {
    const mod = (await import(SCENE_PATH).catch(() => null)) as {
      SHADE_MODEL?: Record<string, string>;
      shadeActor?: (def: { id: string; term: string; kind: string }) => Record<string, unknown>;
    } | null;
    expect(mod, 'view/scene.ts exists').not.toBeNull();
    const models = Object.values(mod?.SHADE_MODEL ?? {});
    expect(models.length, 'labeled mapped shade kind count').toBe(SHADE_KINDS.length);
    expect(new Set(models).size, 'labeled distinct shade models').toBe(SHADE_KINDS.length);
    expect(typeof mod?.shadeActor, 'labeled shadeActor factory exists').toBe('function');
    const actor = mod?.shadeActor?.({ id: 'w1s1', term: 'brave', kind: 'specter' });
    expect(actor, 'labeled shade actor built').toBeDefined();
    expect('captor' in (actor ?? {}), 'labeled shade actor holds no captor field').toBe(false);
    expect('wordId' in (actor ?? {}), 'labeled shade actor holds no wordId field').toBe(false);
  });

  it('the souls capacity matches the largest demo vocabulary', () => {
    expect(SOUL_CAPACITY_N, 'labeled souls capacity').toBe(15);
  });
});

describe('V14: no monster, battle, or vault word stays in the game folder', () => {
  it('no game file holds a banned token as an identifier or string', () => {
    const banned = [
      /\bskeleton\b/iu,
      /\bmimic\b/iu,
      /\bdragon\b/iu,
      /\bmonster\b/iu,
      /\bbattle\b/iu,
      /\bheroTurn\b/u,
      /background\.monster-encounters/u,
    ];
    const files = sourceFiles(GAME_DIR);
    expect(files.length, 'labeled scanned game file count').toBeGreaterThan(0);
    const hits: string[] = [];
    for (const path of files) {
      const text = readFileSync(path, 'utf8');
      for (const token of banned) {
        if (token.test(text)) hits.push(`${path}: ${String(token)}`);
      }
    }
    expect(hits, 'banned monster, battle, and vault tokens in the chapel game').toEqual([]);
  });
});
