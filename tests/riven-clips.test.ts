import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import avatarBase from '../assets/avatar-base.js';
import { HERO } from '../assets/parts/humanoid-kind.js';
import type { HumanoidProportions } from '../assets/parts/humanoid-kind.js';
import { buildAsset, collectBodies, defineAsset } from '../src/asset.js';
import type { AssetDefinition } from '../src/asset.js';
import { checkGround } from '../src/clip-check.js';
import type { GroundResult } from '../src/clip-check.js';
import { sdf } from '../src/index.js';
import type { AnimationDef } from '../src/rig.js';
import { readFitTable } from './helpers/riven-fit-table.js';

// Phase 2 Task 3: the Riven base clips. The shared clips play on the Riven joints through
// RIVEN.clips (leg, stride, lift, heelZ, toeZ, and reach). Real rows (tag [real]) build the
// Riven base in process and read RIVEN from the pack kind. Fixture rows (tag [fixture]) prove
// checkGround and the checkers on small fixture assets.

const ROOT = resolve(import.meta.dirname, '..');
const KIND_PATH = 'packs/riven-lands/assets/parts/humanoid-kind.ts';
const BASE_PATH = 'packs/riven-lands/assets/avatar-base.ts';
const CLIP_NAMES = ['idle', 'walk', 'run', 'attack', 'hit', 'rest', 'cheer', 'cast'] as const;
const TOLERANCE = 0.015;
const FLOOR_TOLERANCE = 0.015;
const DURATION_MIN_RATIO = 0.5;
const DURATION_MAX_RATIO = 2;
const TOL = 1e-6;
const LONG = { timeout: 300_000 };
const FIXTURE_TIMEOUT = { timeout: 60_000 };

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

interface BuiltBase {
  root: THREE.Object3D;
  ground: GroundResult;
  clips: ReadonlyMap<string, AnimationDef>;
}

let baseOnce: Promise<BuiltBase> | undefined;
function builtBase(): Promise<BuiltBase> {
  baseOnce ??= (async () => {
    const def = await loadBase();
    const collected = await collectBodies(def);
    const { root } = await buildAsset(def, { textureSize: 0 });
    const ground = checkGround(root, { tolerance: TOLERANCE });
    return { root, ground, clips: collected.animations };
  })();
  return baseOnce;
}

let chibiOnce: Promise<ReadonlyMap<string, AnimationDef>> | undefined;
function chibiClips(): Promise<ReadonlyMap<string, AnimationDef>> {
  chibiOnce ??= collectBodies(avatarBase).then((collected) => collected.animations);
  return chibiOnce;
}

// ----------------------------------------------------------------------------- the checkers

/** One message per sink, or a tolerance mismatch. Each message names the clip and the sink. */
function groundErrors(r: GroundResult, tolerance: number): string[] {
  const errors: string[] = [];
  if (r.tolerance !== tolerance) errors.push(`ground tolerance: ${r.tolerance} differs from ${tolerance}`);
  for (const s of r.sinks) {
    errors.push(
      `clip ${s.clip}: part ${s.part} sinks to y ${s.lowest}, ${r.rest - s.lowest} below the rest floor ${r.rest} (tolerance ${tolerance})`,
    );
  }
  if (!r.ok && r.sinks.length === 0) errors.push('ground check: ok is false with no sink');
  return errors;
}

/** The rest-pose floor lies within `tolerance` of y = 0. */
function floorErrors(rest: number, tolerance: number): string[] {
  if (!Number.isFinite(rest)) return [`rest-pose floor: ${rest} is not a finite number`];
  return Math.abs(rest) <= tolerance + 1e-12
    ? []
    : [`rest-pose floor: lowest y ${rest} lies outside y = 0 by more than ${tolerance}`];
}

/** The clip duration lies within 0.5 to 2 times the chibi duration. */
function durationErrors(clip: string, riven: number, chibi: number): string[] {
  if (!(riven > 0) || !(chibi > 0)) {
    return [`clip ${clip}: durations riven ${riven} and chibi ${chibi} must be above 0`];
  }
  const ratio = riven / chibi;
  if (ratio < DURATION_MIN_RATIO - 1e-12 || ratio > DURATION_MAX_RATIO + 1e-12) {
    return [`clip ${clip}: duration ${riven} is ${ratio} times the chibi duration ${chibi}, outside ${DURATION_MIN_RATIO} to ${DURATION_MAX_RATIO}`];
  }
  return [];
}

type ClipsTable = HumanoidProportions['clips'];
const CLIP_FIELDS = ['leg', 'stride', 'lift', 'heelZ', 'toeZ', 'reach'] as const;

/** RIVEN.clips sets the six retarget fields with usable values. Each message names the field and the value. */
function clipFieldErrors(clips: Partial<ClipsTable> | undefined): string[] {
  const errors: string[] = [];
  const c = (clips ?? {}) as Partial<Record<(typeof CLIP_FIELDS)[number], unknown>>;
  for (const field of CLIP_FIELDS) {
    if (c[field] === undefined) errors.push(`RIVEN.clips.${field}: missing`);
  }
  if (errors.length > 0) return errors;
  for (const field of ['leg', 'stride', 'lift', 'heelZ', 'toeZ'] as const) {
    const value = c[field];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      errors.push(`RIVEN.clips.${field}: ${String(value)} is not a finite number`);
    }
  }
  if (typeof c.reach !== 'function') errors.push(`RIVEN.clips.reach: ${String(c.reach)} is not a function`);
  if (errors.length > 0) return errors;
  for (const field of ['leg', 'stride', 'lift', 'toeZ'] as const) {
    const value = c[field] as number;
    if (!(value > 0)) errors.push(`RIVEN.clips.${field}: ${value} must be above 0`);
  }
  const heelZ = c.heelZ as number;
  if (!(heelZ < 0)) errors.push(`RIVEN.clips.heelZ: ${heelZ} must be behind the ankle (below 0)`);
  return errors;
}

/** heelZ and toeZ equal the fit.md foot heel and foot toe z within 1e-6. */
function footZErrors(clips: ClipsTable, table: ReturnType<typeof readFitTable>): string[] {
  const errors: string[] = [];
  const heel = table.rows.get('foot heel');
  const toe = table.rows.get('foot toe');
  if (!heel || typeof heel.z !== 'number') throw new Error('fit row "foot heel": not a row with z');
  if (!toe || typeof toe.z !== 'number') throw new Error('fit row "foot toe": not a row with z');
  if (Math.abs(clips.heelZ - heel.z) > TOL) {
    errors.push(`RIVEN.clips.heelZ: ${clips.heelZ} differs from fit.md foot heel z ${heel.z}`);
  }
  if (Math.abs(clips.toeZ - toe.z) > TOL) {
    errors.push(`RIVEN.clips.toeZ: ${clips.toeZ} differs from fit.md foot toe z ${toe.z}`);
  }
  return errors;
}

/** reach maps the chibi right shoulder frame to the Riven right shoulder within 1e-6. */
function reachErrors(clips: ClipsTable, riven: HumanoidProportions): string[] {
  const want = [-riven.shoulder[0], riven.shoulder[1], riven.shoulder[2]];
  const got = clips.reach([-HERO.shoulder[0], HERO.shoulder[1], HERO.shoulder[2]]);
  const errors: string[] = [];
  (['x', 'y', 'z'] as const).forEach((axis, i) => {
    const value = got[i];
    if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value - want[i]!) > TOL) {
      errors.push(
        `RIVEN.clips.reach: the chibi right shoulder maps to ${axis} ${String(value)} of [${got.join(', ')}], not to the Riven right shoulder ${axis} ${want[i]} of [${want.join(', ')}]`,
      );
    }
  });
  return errors;
}

/** RIVEN.clips is a retarget of the chibi table, not a copy of it. */
function retuneErrors(clips: ClipsTable): string[] {
  const errors: string[] = [];
  for (const field of ['leg', 'stride', 'heelZ', 'toeZ'] as const) {
    if (clips[field] === HERO.clips[field]) {
      errors.push(`RIVEN.clips.${field}: ${clips[field]} still equals the chibi value`);
    }
  }
  if (clips.lift === undefined) errors.push('RIVEN.clips.lift: missing (the chibi default is stride)');
  if (clips.reach === HERO.clips.reach) errors.push('RIVEN.clips.reach: still the chibi identity function');
  return errors;
}

// ----------------------------------------------------------------------------- fixtures

/**
 * A fixture asset: a box on one bone, with one one-shot clip for each entry.
 * `ground: false` keeps the clip as written, so a sinking clip is not lifted by groundClip.
 */
function sinkFixture(name: string, clips: readonly (readonly [string, number])[]): AssetDefinition {
  return defineAsset({
    name,
    detail: 0.02,
    texture: false,
    build(k) {
      k.skeleton({ hips: { at: [0, 0.2, 0] } });
      k.body('body', sdf.box([0.1, 0.2, 0.1]).at(0, 0.1, 0), { bone: 'hips' });
      for (const [clip, sink] of clips) {
        k.animation(clip, {
          duration: 1,
          loop: false,
          ground: false,
          pose: (_t, p) => ({ hips: { move: [0, -sink * p, 0] } }),
        });
      }
    },
  });
}

async function builtFixture(def: AssetDefinition): Promise<THREE.Object3D> {
  const { root } = await buildAsset(def, { textureSize: 0 });
  return root;
}

// ----------------------------------------------------------------------------- real rows

describe('riven clips: sources', () => {
  it('[real] C0 missing source: the pack kind and the pack base exist', () => {
    const missing = [KIND_PATH, BASE_PATH].filter((path) => !existsSync(resolve(ROOT, path)));
    expect(missing, `missing source: ${missing.join(', ')}`).toEqual([]);
  });
});

describe('riven clips: the built base', () => {
  it('[real] C1 the base has the clips idle, walk, run, attack, hit, rest, cheer, and cast', LONG, async () => {
    const b = await builtBase();
    expect(CLIP_NAMES.length, 'clips expected').toBe(8);
    expect([...b.clips.keys()]).toEqual([...CLIP_NAMES]);
  });

  it('[real] C2 checkGround is ok for the whole base at tolerance 0.015 m', LONG, async () => {
    const b = await builtBase();
    expect(b.ground.tolerance).toBe(TOLERANCE);
    expect(b.ground.sinks.length, 'sinks counted').toBe(0);
    expect(groundErrors(b.ground, TOLERANCE)).toEqual([]);
    expect(b.ground.ok).toBe(true);
  });

  it('[real] C3 the rest-pose floor lies within 0.015 m of y = 0', LONG, async () => {
    const b = await builtBase();
    expect(Number.isFinite(b.ground.rest), 'the rest-pose floor is a number').toBe(true);
    expect(floorErrors(b.ground.rest, FLOOR_TOLERANCE)).toEqual([]);
  });

  it.each(CLIP_NAMES)('[real] C4 %s: checkGround with a one-clip filter is ok at tolerance 0.015 m', LONG, async (name) => {
    const b = await builtBase();
    const r = checkGround(b.root, { tolerance: TOLERANCE, clips: [name] });
    expect(r.tolerance).toBe(TOLERANCE);
    expect(groundErrors(r, TOLERANCE)).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it.each(CLIP_NAMES)('[real] C5 %s: duration is 0.5 to 2 times the chibi duration', async (name) => {
    const b = await builtBase();
    const chibi = await chibiClips();
    const rivenClip = b.clips.get(name);
    const chibiClip = chibi.get(name);
    expect(rivenClip, `the Riven base has the clip ${name}`).toBeDefined();
    expect(chibiClip, `the chibi base has the clip ${name}`).toBeDefined();
    expect(durationErrors(name, rivenClip!.duration, chibiClip!.duration)).toEqual([]);
  });
});

describe('riven clips: RIVEN.clips retarget', () => {
  it('[real] C6 RIVEN.clips sets leg, stride, lift, heelZ, toeZ, and reach', async () => {
    const kind = await loadKind();
    expect(kind.RIVEN.clips, 'RIVEN has a clips table').toBeDefined();
    expect(clipFieldErrors(kind.RIVEN.clips)).toEqual([]);
  });

  it('[real] C7 heelZ and toeZ equal the fit.md foot heel and foot toe z within 1e-6', async () => {
    const kind = await loadKind();
    const table = readFitTable();
    expect(table.rows.has('foot heel'), 'fit row "foot heel" exists').toBe(true);
    expect(table.rows.has('foot toe'), 'fit row "foot toe" exists').toBe(true);
    expect(footZErrors(kind.RIVEN.clips, table)).toEqual([]);
  });

  it('[real] C8 reach maps the chibi right shoulder frame to the Riven right shoulder within 1e-6', async () => {
    const kind = await loadKind();
    expect(reachErrors(kind.RIVEN.clips, kind.RIVEN)).toEqual([]);
  });

  it('[real] C9 RIVEN.clips retunes the chibi values and does not copy them', async () => {
    const kind = await loadKind();
    expect(retuneErrors(kind.RIVEN.clips)).toEqual([]);
  });
});

// ----------------------------------------------------------------------------- fixture rows

describe('riven clips: checkGround on fixture assets', () => {
  it('[fixture] G0 positive control: a fixture clip within the 0.015 m tolerance passes checkGround', FIXTURE_TIMEOUT, async () => {
    const root = await builtFixture(sinkFixture('clips-fixture-ok', [['bob', 0.01]]));
    const r = checkGround(root, { tolerance: TOLERANCE });
    expect(r.tolerance).toBe(TOLERANCE);
    expect(r.sinks.map((s) => s.clip)).toEqual([]);
    expect(groundErrors(r, TOLERANCE)).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it('[fixture] G1 a fixture clip that sinks 0.03 m fails checkGround and names the clip', FIXTURE_TIMEOUT, async () => {
    const root = await builtFixture(sinkFixture('clips-fixture-sink', [['sink', 0.03]]));
    const r = checkGround(root, { tolerance: TOLERANCE });
    expect(r.ok).toBe(false);
    expect(r.sinks.length, 'sinks counted').toBe(1);
    expect(r.sinks[0]!.clip).toBe('sink');
    expect(r.sinks[0]!.part).toBe('body');
    expect(r.sinks[0]!.lowest).toBeCloseTo(-0.03, 3);
    const errors = groundErrors(r, TOLERANCE);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^clip sink: part body sinks to y -0\.0\d+, 0\.0\d+ below the rest floor [^\s]+ \(tolerance 0\.015\)$/);
  });

  it('[fixture] G2 a one-clip filter checks only the named clip', FIXTURE_TIMEOUT, async () => {
    const root = await builtFixture(sinkFixture('clips-fixture-filter', [['walk', 0.03], ['idle', 0]]));
    const all = checkGround(root, { tolerance: TOLERANCE });
    expect(all.ok).toBe(false);
    expect(all.sinks.map((s) => s.clip), 'the full check names only walk').toEqual(['walk']);
    const fine = checkGround(root, { tolerance: TOLERANCE, clips: ['idle'] });
    expect(fine.sinks.map((s) => s.clip)).toEqual([]);
    expect(fine.ok).toBe(true);
    const bad = checkGround(root, { tolerance: TOLERANCE, clips: ['walk'] });
    expect(bad.ok).toBe(false);
    expect(bad.sinks.map((s) => s.clip)).toEqual(['walk']);
    expect(groundErrors(bad, TOLERANCE)).toHaveLength(1);
  });

  it('[fixture] G3 the tolerance edge: 0.010 m passes and 0.016 m fails at tolerance 0.015 m', FIXTURE_TIMEOUT, async () => {
    const root = await builtFixture(sinkFixture('clips-fixture-edge', [['within', 0.01], ['over', 0.016]]));
    const r = checkGround(root, { tolerance: TOLERANCE });
    expect(r.ok).toBe(false);
    expect(r.sinks.map((s) => s.clip), 'only the clip over the tolerance sinks').toEqual(['over']);
    expect(r.sinks[0]!.lowest).toBeCloseTo(-0.016, 3);
  });

  it('[fixture] G4 the rest-pose floor check accepts 0.015 m and rejects 0.0151 m', () => {
    expect(floorErrors(0, FLOOR_TOLERANCE)).toEqual([]);
    expect(floorErrors(FLOOR_TOLERANCE, FLOOR_TOLERANCE)).toEqual([]);
    expect(floorErrors(-FLOOR_TOLERANCE, FLOOR_TOLERANCE)).toEqual([]);
    const errors = floorErrors(0.0151, FLOOR_TOLERANCE);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^rest-pose floor: lowest y 0\.0151 lies outside y = 0 by more than 0\.015$/);
    expect(floorErrors(Number.NaN, FLOOR_TOLERANCE)).toEqual(['rest-pose floor: NaN is not a finite number']);
  });

  it('[fixture] G5 the duration checker accepts the edges 0.5x and 2x and rejects outside them', () => {
    expect(durationErrors('test', 0.5, 1)).toEqual([]);
    expect(durationErrors('test', 2, 1)).toEqual([]);
    expect(durationErrors('test', 1, 1)).toEqual([]);
    const low = durationErrors('test', 0.49, 1);
    expect(low).toHaveLength(1);
    expect(low[0]).toMatch(/^clip test: duration 0\.49 is 0\.49 times the chibi duration 1, outside 0\.5 to 2$/);
    const high = durationErrors('test', 2.01, 1);
    expect(high).toHaveLength(1);
    expect(high[0]).toMatch(/^clip test: duration 2\.01 is 2\.01 times the chibi duration 1, outside 0\.5 to 2$/);
    expect(durationErrors('test', 0, 1)).toHaveLength(1);
  });

  it('[fixture] G6 the RIVEN.clips field checker names a missing field, a wrong type, and a bad sign', () => {
    expect(clipFieldErrors(undefined)).toEqual(CLIP_FIELDS.map((field) => `RIVEN.clips.${field}: missing`));
    const good: ClipsTable = {
      leg: 0.79,
      stride: 2.2,
      lift: 2,
      heelZ: -0.055,
      toeZ: 0.165,
      reach: (p) => p,
    };
    expect(clipFieldErrors(good)).toEqual([]);
    expect(clipFieldErrors({ ...good, leg: Number.NaN })).toEqual(['RIVEN.clips.leg: NaN is not a finite number']);
    expect(clipFieldErrors({ ...good, reach: 1 as unknown as ClipsTable['reach'] })).toEqual(['RIVEN.clips.reach: 1 is not a function']);
    expect(clipFieldErrors({ ...good, heelZ: 0.055 })).toEqual(['RIVEN.clips.heelZ: 0.055 must be behind the ankle (below 0)']);
    expect(clipFieldErrors({ ...good, toeZ: -0.1 })).toEqual(['RIVEN.clips.toeZ: -0.1 must be above 0']);
  });

  it('[fixture] G7 the retarget checkers name a heelZ that differs from fit.md and a reach that stays at the chibi shoulder', async () => {
    const kind = await loadKind();
    const table = readFitTable();
    const chibiLike: ClipsTable = { ...HERO.clips };
    const footErrors = footZErrors(chibiLike, table);
    expect(footErrors).toHaveLength(2);
    expect(footErrors[0]).toMatch(/^RIVEN\.clips\.heelZ: -0\.045 differs from fit\.md foot heel z -0\.055$/);
    expect(footErrors[1]).toMatch(/^RIVEN\.clips\.toeZ: 0\.11 differs from fit\.md foot toe z 0\.165$/);
    const reach = reachErrors({ ...kind.RIVEN.clips, reach: (p) => p }, kind.RIVEN);
    expect(reach.length, 'axis errors counted').toBeGreaterThanOrEqual(2);
    expect(reach[0]).toMatch(/^RIVEN\.clips\.reach: the chibi right shoulder maps to x -0\.13 of \[/);
    expect(retuneErrors(chibiLike).length).toBeGreaterThanOrEqual(4);
  });
});
