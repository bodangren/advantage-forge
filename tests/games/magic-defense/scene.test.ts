/** The c2 scene contract and the architecture that keeps both views off the shared battle stage. */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import { BACKGROUND_FILE, PROJECTION } from '../../../src/games/magic-defense/view2d/projection.gen.js';

const ROOT = process.cwd();
const GAME_DIR = join(ROOT, 'src/games/magic-defense');
const C2_MODELS_3D = [
  'avatar-base',
  'fireball',
  'grass-ground',
  'hill-slope',
  'rampart',
  'skeleton-mage',
] as const;

type V3 = readonly [number, number, number];
interface SceneContractModule {
  SCENE_LAYOUT: {
    castles: readonly V3[];
    ridge: V3;
    mages: readonly V3[];
    avatar: V3;
    missileHeight: number;
    camera: { position: V3; target: V3; fov: number };
    sunset: {
      skyTop: string;
      skyHorizon: string;
      sunColor: string;
      sunPosition: V3;
      ambientIntensity: number;
      sunIntensity: number;
    };
  };
  SCENE_MODELS: readonly string[];
  /** The grass surface in meters: every castle and the avatar stand on it, not under it. */
  GRASS_SURFACE_M: number;
}

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(path));
    else if (entry.isFile() && path.endsWith('.ts')) files.push(path);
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

function namedImports(path: string): Map<string, string[]> {
  const imports = new Map<string, string[]>();
  for (const statement of sourceFile(path).statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteralLike(statement.moduleSpecifier) ||
      !statement.importClause?.namedBindings
    )
      continue;
    if (!ts.isNamedImports(statement.importClause.namedBindings)) continue;
    imports.set(
      statement.moduleSpecifier.text,
      statement.importClause.namedBindings.elements.map(
        (element) => (element.propertyName ?? element.name).text,
      ),
    );
  }
  return imports;
}

function rgb(hex: string): readonly [number, number, number] {
  expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

describe('c2 scene architecture', () => {
  it('V1: no Magic Defense file imports stage3d or stage2d', () => {
    const files = sourceFiles(GAME_DIR);
    expect(files.length, 'the scan must find TypeScript source').toBeGreaterThan(0);
    const forbidden: string[] = [];
    for (const path of files) {
      for (const specifier of moduleSpecifiers(sourceFile(path))) {
        if (!specifier.startsWith('.')) continue;
        const target = resolve(dirname(path), specifier.replace(/\.js$/, '.ts'));
        if (
          target === join(GAME_DIR, '../shared/battle/stage3d.ts') ||
          target === join(GAME_DIR, '../shared/battle/stage2d.ts')
        ) {
          forbidden.push(`${relative(ROOT, path)} -> ${specifier}`);
        }
      }
    }
    expect(forbidden, 'Magic Defense must own its scene').toEqual([]);
  });

  it('the 3D view uses the shared core, event driver, and c2 scene contract', () => {
    const imports = namedImports(join(GAME_DIR, 'view/game.ts'));
    expect(imports.get('../core/index.js') ?? []).toContain('createMagicDefense');
    expect(imports.get('./driver.js') ?? []).toContain('MagicDefensePlayer');
    expect(imports.get('./scene.js') ?? [], 'the 3D view must import ./scene.js').toContain('SCENE_LAYOUT');
  });

  it('the 2D view uses the same core, event driver, and c2 scene contract', () => {
    const imports = namedImports(join(GAME_DIR, 'view2d/game.ts'));
    expect(imports.get('../core/index.js') ?? []).toContain('createMagicDefense');
    expect(imports.get('../view/driver.js') ?? []).toContain('MagicDefensePlayer');
    expect(imports.get('../view/scene.js') ?? [], 'the 2D view must import ../view/scene.js').toContain(
      'SCENE_LAYOUT',
    );
  });

  it('the 2D projection uses the Magic Defense background', () => {
    expect(BACKGROUND_FILE).toBe('background.magic-defense');
    expect(PROJECTION.elevation).toBeGreaterThan(0);
    expect(PROJECTION.ppm).toBeGreaterThan(0);
  });

  it('the shared 3D layout puts four castles in a row under a side camera and sunset', async () => {
    const loaders = import.meta.glob<SceneContractModule>('../../../src/games/magic-defense/view/scene.ts');
    const load = Object.values(loaders)[0];
    expect(load, 'create src/games/magic-defense/view/scene.ts with the c2 layout').toBeTypeOf('function');
    if (!load) return;

    const { SCENE_LAYOUT: layout, SCENE_MODELS, GRASS_SURFACE_M } = await load();
    expect([...SCENE_MODELS].sort()).toEqual([...C2_MODELS_3D].sort());
    expect(layout.castles).toHaveLength(4);
    expect(GRASS_SURFACE_M, 'the scene names its grass surface (labeled meters)').toBeGreaterThan(0);
    // Review C F3 and A F3: the castles stand on the grass surface, not at the tile origin.
    expect(
      layout.castles.every(
        ([x, y, z]) => Number.isFinite(x) && Math.abs(y - GRASS_SURFACE_M) <= 0.005 && Number.isFinite(z),
      ),
      'every castle stands on the grass surface within 0.005 m',
    ).toBe(true);
    const castleX = layout.castles.map(([x]) => x);
    const castleZ = layout.castles.map(([, , z]) => z);
    expect(new Set(castleX).size).toBe(4);
    expect(castleX).toEqual([...castleX].sort((a, b) => a - b));
    expect(new Set(castleZ).size).toBe(1);

    expect(layout.ridge[2]).toBeLessThan(castleZ[0]!);
    expect(layout.mages).toHaveLength(4);
    expect(
      layout.mages.every(([x, y, z]) => Number.isFinite(x) && y >= layout.ridge[1] && z === layout.ridge[2]),
    ).toBe(true);
    expect(layout.avatar[2]).toBeGreaterThan(castleZ[0]!);
    expect(layout.missileHeight).toBeGreaterThan(0);

    const camera = layout.camera;
    expect(camera.position[0]).toBe(camera.target[0]);
    expect(camera.position[2]).toBeGreaterThan(camera.target[2]);
    expect(camera.position[1]).toBeGreaterThan(camera.target[1]);
    expect(camera.fov).toBeGreaterThan(0);
    expect(camera.fov).toBeLessThan(90);

    const sunset = layout.sunset;
    const top = rgb(sunset.skyTop);
    const horizon = rgb(sunset.skyHorizon);
    const sun = rgb(sunset.sunColor);
    expect(top[0]).toBeGreaterThan(top[2]);
    expect(horizon[0]).toBeGreaterThan(horizon[1]);
    expect(horizon[1]).toBeGreaterThan(horizon[2]);
    expect(sun[0]).toBeGreaterThanOrEqual(sun[1]);
    expect(sun[1]).toBeGreaterThan(sun[2]);
    expect(sunset.sunPosition[1]).toBeGreaterThan(layout.ridge[1]);
    expect(sunset.ambientIntensity).toBeGreaterThan(0);
    expect(sunset.sunIntensity).toBeGreaterThan(0);
  });
});
