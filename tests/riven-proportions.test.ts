import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { HumanoidProportions } from '../assets/parts/humanoid-kind.js';
import { buildAsset, collectBodies } from '../src/asset.js';
import type { AssetDefinition } from '../src/asset.js';
import { THREE, sdf } from '../src/index.js';
import type { Sdf } from '../src/sdf/core.js';
import { RANGES, measuresOf, readFitTable } from './helpers/riven-fit-table.js';
import type { FitRange } from './helpers/riven-fit-table.js';

// Phase 2 Task 1, Red 2: the built Riven base lies in the ranges of Measures (spec.md). Real rows
// (tag [real]) build the base in process without textures and fail with "missing source" until
// Green writes the pack sources. Fixture rows (tag [fixture]) prove the checkers on numbers and on
// small three.js meshes, so they pass at Red. Each real row loads and builds inside its own `it`.

const ROOT = resolve(import.meta.dirname, '..');
const KIND_PATH = 'packs/riven-lands/assets/parts/humanoid-kind.ts';
const BASE_PATH = 'packs/riven-lands/assets/avatar-base.ts';
const RAY_TOLERANCE = 1e-4; // the crown by sdf.raycast on the skin body
const MESH_TOLERANCE = 0.005; // the crown in the mesh (the mesh cell is 0.005 m)
const FLOOR = -0.001; // no body reaches below this y
const RADIUS_TOLERANCE = 1e-6;
const LONG = { timeout: 300_000 };

type Extent = { minY: number; maxY: number };

interface RivenKindModule {
  RIVEN: HumanoidProportions;
}

// ----------------------------------------------------------------------------- source loading

function requireSources(): void {
  const missing = [KIND_PATH, BASE_PATH].filter((path) => !existsSync(resolve(ROOT, path)));
  expect(missing, `missing source: ${missing.join(', ')}`).toEqual([]);
}

async function loadKind(): Promise<RivenKindModule> {
  requireSources();
  return (await import(pathToFileURL(resolve(ROOT, KIND_PATH)).href)) as RivenKindModule;
}

async function loadBase(): Promise<AssetDefinition> {
  requireSources();
  const mod = (await import(pathToFileURL(resolve(ROOT, BASE_PATH)).href)) as { default: AssetDefinition };
  return mod.default;
}

interface Built {
  riven: HumanoidProportions;
  hipY: number;
  skinShape: Sdf;
  extents: Map<string, Extent>;
}

let builtOnce: Promise<Built> | undefined;
function built(): Promise<Built> {
  builtOnce ??= (async () => {
    const kind = await loadKind();
    const def = await loadBase();
    const collected = await collectBodies(def);
    const skin = collected.pending.find((body) => body.name === 'skin');
    expect(skin, 'the base has a body named skin').toBeDefined();
    const hip = collected.skeleton?.['leg.L'];
    expect(hip, 'the base has the bone leg.L').toBeDefined();
    const { root } = await buildAsset(def, { textureSize: 0 });
    return { riven: kind.RIVEN, hipY: hip!.at[1], skinShape: skin!.shape, extents: extentsOf(root) };
  })();
  return builtOnce;
}

// ----------------------------------------------------------------------------- the checkers

/** The lowest and highest y of the mesh of each named body (the vertices are in the character frame). */
function extentsOf(root: THREE.Object3D): Map<string, Extent> {
  const out = new Map<string, Extent>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const position = (object.geometry as THREE.BufferGeometry).getAttribute('position');
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < position.count; i += 1) {
      const y = position.getY(i);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    out.set(object.name, { minY, maxY });
  });
  return out;
}

/** The height is the top of the `skin` body. The hair and the gear do not count. */
function heightOf(extents: ReadonlyMap<string, Extent>): number {
  const skin = extents.get('skin');
  if (!skin) throw new Error(`height: no body named skin among ${[...extents.keys()].join(', ') || '(no bodies)'}`);
  return skin.maxY;
}

interface Measures {
  height: number;
  headRadius: number;
  headCount: number;
  headShapeX: number;
  headShapeZ: number;
  legShare: number;
}

function measuresOfBuild(height: number, head: readonly [number, number, number], hipY: number): Measures {
  return {
    height,
    headRadius: head[1],
    headCount: height / (2 * head[1]),
    headShapeX: head[0] / head[1],
    headShapeZ: head[2] / head[1],
    legShare: hipY / height,
  };
}

/** One message per measure outside its range (inclusive, with a tolerance of 1e-9). Each names the measure, the value, and the range. */
function proportionErrors(m: Measures): string[] {
  const errors: string[] = [];
  const check = (label: string, value: number, range: FitRange): void => {
    if (value < range.min - 1e-9 || value > range.max + 1e-9) errors.push(`${label}: value ${value} is outside the range ${range.min} to ${range.max}`);
  };
  check('height', m.height, RANGES.height);
  check('head radius', m.headRadius, RANGES.headRadius);
  check('head count', m.headCount, RANGES.headCount);
  check('head shape x', m.headShapeX, RANGES.headShape);
  check('head shape z', m.headShapeZ, RANGES.headShape);
  check('leg share', m.legShare, RANGES.legShare);
  return errors;
}

/** The direct comparison: each radius of RIVEN.head equals the fit.md radius within 1e-6. Each message names the radius. */
function radiusErrors(head: readonly [number, number, number], table: ReturnType<typeof readFitTable>): string[] {
  const row = table.rows.get('head radii');
  if (!row || row.x === null || row.y === null || row.z === null) throw new Error('fit row "head radii": not a row of three numbers');
  const errors: string[] = [];
  (['x', 'y', 'z'] as const).forEach((axis, i) => {
    const want = row[axis] as number;
    if (Math.abs(head[i]! - want) > RADIUS_TOLERANCE) errors.push(`head radius ${axis}: RIVEN ${head[i]} differs from fit.md ${want} by more than ${RADIUS_TOLERANCE}`);
  });
  return errors;
}

/** The built crown differs from the fit.md crown by at most `tolerance`. */
function crownErrors(label: string, built: number, crown: number, tolerance: number): string[] {
  const diff = Math.abs(built - crown);
  return diff <= tolerance + 1e-12 ? [] : [`crown (${label}): built ${built} differs from fit.md ${crown} by ${diff}, above ${tolerance}`];
}

/** No body reaches below `FLOOR`. */
function floorErrors(extents: ReadonlyMap<string, Extent>): string[] {
  return [...extents].filter(([, e]) => e.minY < FLOOR).map(([name, e]) => `body ${name}: lowest y ${e.minY} is below ${FLOOR}`);
}

function box(name: string, y0: number, y1: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, y1 - y0, 0.2).translate(0, (y0 + y1) / 2, 0));
  mesh.name = name;
  return mesh;
}

const fitMeasures = (): Measures => {
  const table = readFitTable();
  const m = measuresOf(table);
  return { height: m.height, headRadius: m.headRadius, headCount: m.headCount, headShapeX: m.headShape.x, headShapeZ: m.headShape.z, legShare: m.legShare };
};

// ----------------------------------------------------------------------------- real rows

describe('riven proportions: the built base', () => {
  it('[real] P0 missing source: the pack kind and the pack base exist', () => {
    const missing = [KIND_PATH, BASE_PATH].filter((path) => !existsSync(resolve(ROOT, path)));
    expect(missing, `missing source: ${missing.join(', ')}`).toEqual([]);
  });

  it('[real] P1 the height (the top of the skin body in the mesh) lies in the range', LONG, async () => {
    const b = await built();
    const height = heightOf(b.extents);
    expect(Number.isFinite(height), 'the height is a number').toBe(true);
    expect(proportionErrors(measuresOfBuild(height, b.riven.head as [number, number, number], b.hipY)).filter((e) => e.startsWith('height:'))).toEqual([]);
  });

  it('[real] P2 the head radius lies in the range', LONG, async () => {
    const b = await built();
    const m = measuresOfBuild(heightOf(b.extents), b.riven.head as [number, number, number], b.hipY);
    expect(proportionErrors(m).filter((e) => e.startsWith('head radius:'))).toEqual([]);
  });

  it('[real] P3 the head count (the height divided by twice the head radius) lies in the range', LONG, async () => {
    const b = await built();
    const m = measuresOfBuild(heightOf(b.extents), b.riven.head as [number, number, number], b.hipY);
    expect(proportionErrors(m).filter((e) => e.startsWith('head count:'))).toEqual([]);
  });

  it('[real] P4 the head shape in x and in z lies in the range', LONG, async () => {
    const b = await built();
    const m = measuresOfBuild(heightOf(b.extents), b.riven.head as [number, number, number], b.hipY);
    expect(proportionErrors(m).filter((e) => e.startsWith('head shape'))).toEqual([]);
  });

  it('[real] P5 the leg share (the hip joint y divided by the height) lies in the range', LONG, async () => {
    const b = await built();
    const m = measuresOfBuild(heightOf(b.extents), b.riven.head as [number, number, number], b.hipY);
    expect(proportionErrors(m).filter((e) => e.startsWith('leg share:'))).toEqual([]);
  });

  it.each(['x', 'y', 'z'] as const)('[real] P6 head radius %s of RIVEN equals fit.md within 1e-6', async (axis) => {
    const kind = await loadKind();
    const errors = radiusErrors(kind.RIVEN.head as [number, number, number], readFitTable());
    expect(errors.filter((e) => e.startsWith(`head radius ${axis}:`))).toEqual([]);
  });

  it('[real] P7 the built crown by sdf.raycast on the skin body equals the fit.md crown within 1e-4', LONG, async () => {
    const b = await built();
    const crown = measuresOf(readFitTable()).height;
    const hit = sdf.raycast(b.skinShape, [0, 2.5, 0], [0, -1, 0]);
    expect(hit, 'the ray from above meets the skin body').not.toBeNull();
    expect(crownErrors('raycast', hit![1], crown, RAY_TOLERANCE)).toEqual([]);
  });

  it('[real] P8 the crown in the skin mesh differs from the fit.md crown by 0.005 m or less', LONG, async () => {
    const b = await built();
    const crown = measuresOf(readFitTable()).height;
    expect(crownErrors('mesh', heightOf(b.extents), crown, MESH_TOLERANCE)).toEqual([]);
  });

  it('[real] P9 the height ignores the hair body: the build has both bodies and the height is the skin top', LONG, async () => {
    const b = await built();
    const hair = b.extents.get('hair');
    const skin = b.extents.get('skin');
    expect(hair, 'the build has a body named hair').toBeDefined();
    expect(skin, 'the build has a body named skin').toBeDefined();
    expect(heightOf(b.extents)).toBe(skin!.maxY);
  });

  it('[real] P10 no body reaches below y = -0.001', LONG, async () => {
    const b = await built();
    expect(b.extents.size, 'bodies counted').toBeGreaterThanOrEqual(5);
    expect(floorErrors(b.extents)).toEqual([]);
  });
});

// ----------------------------------------------------------------------------- fixture rows

describe('riven proportions: the checkers', () => {
  it('[fixture] G0 the fit.md numbers pass the five ranges (positive control)', () => {
    const m = fitMeasures();
    expect(Number.isFinite(m.height) && Number.isFinite(m.headCount) && Number.isFinite(m.legShare), 'measures are numbers').toBe(true);
    expect(proportionErrors(m)).toEqual([]);
  });

  it.each([
    ['height', { height: 1.7 }, /^height: value 1\.7 is outside the range 1\.55 to 1\.65$/],
    ['head radius', { headRadius: 0.2 }, /^head radius: value 0\.2 is outside the range 0\.15 to 0\.17$/],
    ['head count', { headCount: 3.5 }, /^head count: value 3\.5 is outside the range 4\.75 to 5\.25$/],
    ['head shape x', { headShapeX: 1.025 }, /^head shape x: value 1\.025 is outside the range 0\.75 to 1$/],
    ['head shape z', { headShapeZ: 0.7 }, /^head shape z: value 0\.7 is outside the range 0\.75 to 1$/],
    ['leg share', { legShare: 0.22 }, /^leg share: value 0\.22 is outside the range 0\.45 to 0\.55$/],
  ] as const)('[fixture] G1 a %s outside its range fails and names the measure, the value, and the range', (_label, change, pattern) => {
    const errors = proportionErrors({ ...fitMeasures(), ...change });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(pattern);
  });

  it('[fixture] G2 a chibi base fails the head shape and the leg share, and the range edges pass', () => {
    const chibi = measuresOfBuild(0.94, [0.205, 0.2, 0.19], 0.195);
    const labels = proportionErrors(chibi).map((e) => e.split(':')[0]);
    expect(labels).toEqual(expect.arrayContaining(['height', 'head count', 'head shape x', 'leg share']));
    expect(proportionErrors({ ...fitMeasures(), height: 1.55, legShare: 0.45, headShapeX: 0.75, headShapeZ: 1 })).toEqual([]);
  });

  it.each([
    ['x', [0.14, 0.16, 0.15]],
    ['y', [0.13, 0.165, 0.15]],
    ['z', [0.13, 0.16, 0.16]],
  ] as const)('[fixture] G3 a head radius %s changed inside the range fails the direct comparison, and the ranges still pass', (axis, head) => {
    const table = readFitTable();
    const errors = radiusErrors(head as unknown as [number, number, number], table);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(new RegExp(`^head radius ${axis}: RIVEN ${head[['x', 'y', 'z'].indexOf(axis)]} differs from fit\\.md [0-9.]+ by more than 0\\.000001$`));
    const m = fitMeasures();
    expect(proportionErrors(measuresOfBuild(m.height, head as unknown as [number, number, number], 0.78))).toEqual([]);
    expect(radiusErrors([0.13, 0.16, 0.15], table), 'the fit.md radii pass the comparison').toEqual([]);
  });

  it('[fixture] G4 a hair body taller than the skin does not change the height', () => {
    const root = new THREE.Group();
    root.add(box('skin', 0, 1.6), box('hair', 1.3, 1.67), box('shoes', -0.0005, 0.05));
    const extents = extentsOf(root);
    expect(extents.size, 'bodies counted').toBe(3);
    expect(extents.get('hair')!.maxY).toBeCloseTo(1.67, 6);
    expect(heightOf(extents)).toBeCloseTo(1.6, 6);
  });

  it('[fixture] G5 a build without a skin body fails the height and names the bodies it has', () => {
    const root = new THREE.Group();
    root.add(box('hair', 1.3, 1.67));
    expect(() => heightOf(extentsOf(root))).toThrow(/^height: no body named skin among hair$/);
    expect(() => heightOf(new Map())).toThrow(/^height: no body named skin among \(no bodies\)$/);
  });

  it('[fixture] G6 the crown checks accept the edge and fail a crown past the tolerance', () => {
    expect(crownErrors('mesh', 1.605, 1.6, MESH_TOLERANCE)).toEqual([]);
    expect(crownErrors('mesh', 1.6051, 1.6, MESH_TOLERANCE)).toHaveLength(1);
    expect(crownErrors('mesh', 1.6051, 1.6, MESH_TOLERANCE)[0]).toMatch(/^crown \(mesh\): built 1\.6051 differs from fit\.md 1\.6 by [0-9.]+, above 0\.005$/);
    expect(crownErrors('raycast', 1.6001, 1.6, RAY_TOLERANCE)).toEqual([]);
    expect(crownErrors('raycast', 1.6002, 1.6, RAY_TOLERANCE)).toHaveLength(1);
  });

  it('[fixture] G7 a body below y = -0.001 fails and names the body', () => {
    const root = new THREE.Group();
    root.add(box('skin', 0, 1.6), box('shoes', -0.002, 0.05), box('pants', -0.0005, 0.9));
    const errors = floorErrors(extentsOf(root));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^body shoes: lowest y -0\.002\d* is below -0\.001$/);
  });

  it('[fixture] G8 the skin raycast reads the top of a sphere shape within 1e-4', () => {
    const ball = sdf.sphere(0.5).at(0, 1.1, 0);
    const hit = sdf.raycast(ball, [0, 2.5, 0], [0, -1, 0]);
    expect(hit).not.toBeNull();
    expect(crownErrors('raycast', hit![1], 1.6, RAY_TOLERANCE)).toEqual([]);
  });
});
