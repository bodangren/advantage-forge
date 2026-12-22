import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import avatarBase from '../assets/avatar-base.js';
import { HERO, humanoidAsset } from '../assets/parts/humanoid-kind.js';
import type { HumanoidKind, HumanoidProportions } from '../assets/parts/humanoid-kind.js';
import { collectBodies } from '../src/asset.js';
import type { AssetDefinition, Collected } from '../src/asset.js';
import { SOCKETS } from '../src/equip.js';
import { sdf } from '../src/index.js';
import type { AnimationDef, BoneDef, SkeletonDef } from '../src/rig.js';
import { readFitTable } from './helpers/riven-fit-table.js';
import type { FitTable } from './helpers/riven-fit-table.js';
import knightDef from '../packs/riven-lands/assets/knight.js';

// Phase 2 Task 1, Red 1: the skeleton, the joints, and the color slots of the Riven base.
// Real rows (tag [real]) read the two pack sources. They fail with "missing source" until Green
// writes them. Fixture rows (tag [fixture]) prove the checkers on the Chibi Quest base and on
// fit.md, so they pass at Red. Each real row loads its sources inside its own `it`.

// S4 reads the proportions that each pack kind passes to the shared factory. The wrapper passes
// every call through unchanged.
const passed = vi.hoisted((): unknown[] => []);
vi.mock('../assets/parts/humanoid-kind.js', async (original) => {
  const real = await original<typeof import('../assets/parts/humanoid-kind.js')>();
  return {
    ...real,
    humanoidAsset: (options: HumanoidKind) => {
      passed.push(options.proportions);
      return real.humanoidAsset(options);
    },
  };
});

type RivenOptions = HumanoidKind & { readonly body?: 'sculpted' };

const ROOT = resolve(import.meta.dirname, '..');
const KIND_PATH = 'packs/riven-lands/assets/parts/humanoid-kind.ts';
const BASE_PATH = 'packs/riven-lands/assets/avatar-base.ts';
const REFERENCE_PATH = 'reference-designs/riven-base-mockups-20261216/c-sheet-try1.png';
const TOLERANCE = 1e-6;
const LONG = { timeout: 300_000 };

type Vec = readonly number[];
type Variants = Readonly<Record<string, Readonly<Record<string, unknown>>>>;

interface RivenKindModule {
  RIVEN: HumanoidProportions;
  rivenHumanoid: unknown;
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

let rivenCollected: Promise<Collected> | undefined;
function collectRiven(): Promise<Collected> {
  rivenCollected ??= loadBase().then((def) => collectBodies(def));
  return rivenCollected;
}

let chibiCollected: Promise<Collected> | undefined;
function collectChibi(): Promise<Collected> {
  chibiCollected ??= collectBodies(avatarBase);
  return chibiCollected;
}

function skeletonOf(collected: Collected): SkeletonDef {
  expect(collected.skeleton, 'the asset calls k.skeleton').not.toBeNull();
  return collected.skeleton!;
}

// ----------------------------------------------------------------------------- the checkers

const near = (a: number, b: number): boolean => Math.abs(a - b) <= TOLERANCE;
const show = (v: Vec): string => `[${v.join(', ')}]`;

/** Bones that one skeleton lacks or adds, and parents that differ. Each message names the bone. */
function skeletonErrors(expected: SkeletonDef, actual: SkeletonDef): string[] {
  const errors: string[] = [];
  const want = Object.keys(expected);
  const got = Object.keys(actual);
  for (const bone of want) if (!got.includes(bone)) errors.push(`bone ${bone}: missing`);
  for (const bone of got) if (!want.includes(bone)) errors.push(`bone ${bone}: extra`);
  for (const bone of want) {
    const a = actual[bone];
    const e = expected[bone];
    if (a && e && a.parent !== e.parent) errors.push(`bone ${bone}: parent ${String(a.parent)} differs from ${String(e.parent)}`);
  }
  return errors;
}

/** Only `shin.L` and `shin.R` carry a split, and both equal the kind value above 0. */
function splitErrors(skeleton: SkeletonDef, split: number): string[] {
  const errors: string[] = [];
  if (!(split > 0)) errors.push(`RIVEN.split ${split} must be above 0`);
  for (const bone of ['shin.L', 'shin.R']) {
    const got = skeleton[bone]?.split;
    if (got === undefined) errors.push(`bone ${bone}: split is missing`);
    else if (!near(got, split)) errors.push(`bone ${bone}: split ${got} differs from RIVEN.split ${split}`);
  }
  for (const [bone, def] of Object.entries(skeleton)) {
    if (def.split !== undefined && bone !== 'shin.L' && bone !== 'shin.R') errors.push(`bone ${bone}: unexpected split ${def.split}`);
  }
  return errors;
}

/** Every `.R` joint mirrors its `.L` joint in x. */
function mirrorErrors(skeleton: SkeletonDef): { pairs: number; errors: string[] } {
  const errors: string[] = [];
  let pairs = 0;
  for (const [bone, left] of Object.entries(skeleton)) {
    if (!bone.endsWith('.L')) continue;
    const right = skeleton[`${bone.slice(0, -2)}.R`];
    if (!right) continue;
    pairs += 1;
    const ok = near(right.at[0], -left.at[0]) && near(right.at[1], left.at[1]) && near(right.at[2], left.at[2]);
    if (!ok) errors.push(`bone ${bone.slice(0, -2)}.R: at ${show(right.at)} does not mirror ${bone} at ${show(left.at)}`);
  }
  return { pairs, errors };
}

/** Clip names that differ, and loop flags that differ (a missing flag means a loop). */
function clipErrors(expected: ReadonlyMap<string, AnimationDef>, actual: ReadonlyMap<string, AnimationDef>): string[] {
  const errors: string[] = [];
  for (const name of expected.keys()) if (!actual.has(name)) errors.push(`clip ${name}: missing`);
  for (const name of actual.keys()) if (!expected.has(name)) errors.push(`clip ${name}: extra`);
  for (const [name, def] of expected) {
    const other = actual.get(name);
    if (other && (other.loop ?? true) !== (def.loop ?? true)) errors.push(`clip ${name}: loop ${String(other.loop ?? true)} differs from ${String(def.loop ?? true)}`);
  }
  return errors;
}

/** The bone of every socket exists in the skeleton. */
function socketErrors(skeleton: SkeletonDef): string[] {
  const errors: string[] = [];
  for (const [name, socket] of Object.entries(SOCKETS)) {
    if (!skeleton[socket.bone]) errors.push(`socket ${name}: bone ${socket.bone} is missing`);
  }
  return errors;
}

/** The skeleton bones that fit.md fixes, and the fit.md row of each (the left side; the right mirrors). */
const JOINTS: readonly (readonly [string, string])[] = [
  ['hips', 'bone hips'],
  ['chest', 'bone chest'],
  ['head', 'bone head'],
  ['cloak', 'bone cloak'],
  ['upperarm.L', 'shoulder'],
  ['forearm.L', 'elbow'],
  ['hand.L', 'wrist'],
  ['knife.L', 'grip'],
  ['leg.L', 'hip'],
  ['shin.L', 'knee'],
  ['foot.L', 'ankle'],
];

function fitCells(table: FitTable, row: string): [number, number, number] {
  const r = table.rows.get(row);
  if (!r || typeof r.x !== 'number' || typeof r.y !== 'number' || typeof r.z !== 'number') {
    throw new Error(`fit row "${row}": not a row of three numbers`);
  }
  return [r.x, r.y, r.z];
}

function jointErrors(skeleton: SkeletonDef, table: FitTable, joints: readonly (readonly [string, string])[]): string[] {
  const errors: string[] = [];
  for (const [bone, row] of joints) {
    const def = skeleton[bone];
    if (!def) {
      errors.push(`bone ${bone}: missing`);
      continue;
    }
    const want = fitCells(table, row);
    ['x', 'y', 'z'].forEach((axis, i) => {
      if (!near(def.at[i]!, want[i]!)) errors.push(`bone ${bone}: ${axis} ${def.at[i]} differs from fit row "${row}" ${want[i]}`);
    });
  }
  return errors;
}

interface Field {
  label: string;
  actual: Vec;
  expected: Vec;
}

/** The numbers of RIVEN that fit.md fixes (the kind and the bones of the skeleton read the same table). */
function fieldsOf(riven: HumanoidProportions, table: FitTable): Field[] {
  const eyes = table.rows.get('eyes');
  if (!eyes || typeof eyes.x !== 'number' || typeof eyes.y !== 'number') throw new Error('fit row "eyes": not a row with x and y');
  const centerY = fitCells(table, 'head center')[1];
  return [
    { label: 'headY', actual: [riven.headY], expected: [centerY] },
    { label: 'head', actual: riven.head, expected: fitCells(table, 'head radii') },
    { label: 'eye', actual: riven.eye, expected: [eyes.x, eyes.y] },
    { label: 'shoulder', actual: riven.shoulder, expected: fitCells(table, 'shoulder') },
    { label: 'elbow', actual: riven.elbow, expected: fitCells(table, 'elbow') },
    { label: 'wrist', actual: riven.wrist, expected: fitCells(table, 'wrist') },
    { label: 'grip', actual: riven.grip, expected: fitCells(table, 'grip') },
    { label: 'hip', actual: riven.hip, expected: fitCells(table, 'hip') },
    { label: 'knee', actual: riven.knee, expected: fitCells(table, 'knee') },
    { label: 'ankle', actual: riven.ankle, expected: fitCells(table, 'ankle') },
    { label: 'bones.hips', actual: riven.bones.hips, expected: fitCells(table, 'bone hips') },
    { label: 'bones.chest', actual: riven.bones.chest, expected: fitCells(table, 'bone chest') },
    { label: 'bones.head', actual: riven.bones.head, expected: fitCells(table, 'bone head') },
    { label: 'bones.cloak', actual: riven.bones.cloak, expected: fitCells(table, 'bone cloak') },
  ];
}

const FIELD_LABELS = [
  'headY',
  'head',
  'eye',
  'shoulder',
  'elbow',
  'wrist',
  'grip',
  'hip',
  'knee',
  'ankle',
  'bones.hips',
  'bones.chest',
  'bones.head',
  'bones.cloak',
] as const;

function fieldErrors(fields: readonly Field[]): string[] {
  const errors: string[] = [];
  for (const f of fields) {
    if (f.actual.length !== f.expected.length || f.actual.some((v, i) => !near(v, f.expected[i]!))) {
      errors.push(`RIVEN.${f.label}: ${show(f.actual)} differs from fit.md ${show(f.expected)}`);
    }
  }
  return errors;
}

/** The torso revolve of RIVEN equals the `Torso revolve` table of fit.md, row by row. */
function torsoErrors(profile: readonly (readonly [number, number])[], table: FitTable): string[] {
  const errors: string[] = [];
  if (profile.length !== table.torso.length) {
    errors.push(`torso profile: ${profile.length} rows differ from ${table.torso.length} rows of fit.md`);
  }
  table.torso.forEach((row, i) => {
    const got = profile[i];
    if (!got) return;
    if (!near(got[0], row.radius) || !near(got[1], row.y)) {
      errors.push(`torso row ${i + 1}: [${got[0]}, ${got[1]}] differs from fit.md [${row.radius}, ${row.y}]`);
    }
  });
  return errors;
}

const SLOT_NAMES = ['skin', 'hair', 'eyes', 'cloth'] as const;

/** The four slots exist, each has a first (default) option with the chibi name and a hex color. */
function slotErrors(variants: Variants | undefined, chibi: Variants): string[] {
  const errors: string[] = [];
  const got = variants ?? {};
  for (const slot of Object.keys(got)) if (!(SLOT_NAMES as readonly string[]).includes(slot)) errors.push(`slot ${slot}: unexpected`);
  for (const slot of SLOT_NAMES) {
    const options = got[slot];
    if (!options) {
      errors.push(`slot ${slot}: missing`);
      continue;
    }
    const names = Object.keys(options);
    if (names.length === 0) {
      errors.push(`slot ${slot}: no default option`);
      continue;
    }
    const chibiDefault = Object.keys(chibi[slot] ?? {})[0];
    if (names[0] !== chibiDefault) errors.push(`slot ${slot}: default option ${names[0]} differs from chibi ${String(chibiDefault)}`);
    const color = options[names[0]!];
    if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) errors.push(`slot ${slot}: default option ${names[0]} has color ${String(color)}, not #rrggbb`);
  }
  return errors;
}

// ----------------------------------------------------------------------------- fixtures

function without(skeleton: SkeletonDef, bone: string): SkeletonDef {
  return Object.fromEntries(Object.entries(skeleton).filter(([name]) => name !== bone));
}

function edited(skeleton: SkeletonDef, bone: string, patch: Partial<BoneDef>): SkeletonDef {
  return { ...skeleton, [bone]: { ...skeleton[bone]!, ...patch } };
}

function withoutSplit(skeleton: SkeletonDef, bone: string): SkeletonDef {
  const def = skeleton[bone]!;
  const plain: BoneDef = { ...(def.parent !== undefined ? { parent: def.parent } : {}), at: def.at };
  return { ...skeleton, [bone]: plain };
}

const asVariants = (def: AssetDefinition): Variants => (def.variants ?? {}) as Variants;

// ----------------------------------------------------------------------------- real rows

describe('riven skeleton: sources', () => {
  it('[real] S1 missing source: the pack kind file exists', () => {
    const missing = !existsSync(resolve(ROOT, KIND_PATH));
    expect(missing, `missing source: ${KIND_PATH}`).toBe(false);
  });

  it('[real] S2 missing source: the pack base file exists', () => {
    const missing = !existsSync(resolve(ROOT, BASE_PATH));
    expect(missing, `missing source: ${BASE_PATH}`).toBe(false);
  });

  it('[real] S3 the base is avatar-base and names the design C try 1 reference', async () => {
    const def = await loadBase();
    expect(def.name).toBe('avatar-base');
    expect(def.reference).toBe(REFERENCE_PATH);
    expect(existsSync(resolve(ROOT, REFERENCE_PATH)), `reference file ${REFERENCE_PATH}`).toBe(true);
  });

  it('[real] S4 the kind imports the shared kind and builds from RIVEN, with a full table', async () => {
    const kind = await loadKind();
    const text = readFileSync(resolve(ROOT, KIND_PATH), 'utf8');
    expect(text).toMatch(/from\s+['"]\.\.\/\.\.\/\.\.\/\.\.\/assets\/parts\/humanoid-kind\.js['"]/);
    expect(text, 'the pack kind does not copy the shared factory').not.toMatch(/export\s+function\s+humanoidAsset\b/);
    expect(typeof kind.rivenHumanoid, 'rivenHumanoid is a function').toBe('function');
    expect(Object.keys(kind.RIVEN).sort(), 'RIVEN is a full HumanoidProportions table').toEqual(Object.keys(HERO).sort());

    const options = { name: 'probe', description: 'probe', reference: REFERENCE_PATH, variants: knightDef.variants! };
    const pack = kind.rivenHumanoid as (options: RivenOptions) => AssetDefinition;
    const before = passed.length;
    pack(options);
    pack({ ...options, body: 'sculpted' });
    expect(passed.length - before, 'both kinds call the shared factory').toBe(2);
    const [plain, sculpted] = passed.slice(before) as [HumanoidProportions, HumanoidProportions];
    expect(plain, 'the plain kind builds from RIVEN').toBe(kind.RIVEN);
    // The sculpted body shrinks only the shared cone arms and fists, which sit inside its own limbs.
    const changed = (Object.keys(kind.RIVEN) as (keyof HumanoidProportions)[]).filter((key) => sculpted[key] !== kind.RIVEN[key]);
    expect(changed.sort(), 'the sculpted kind reads every other field from RIVEN').toEqual(['fist', 'limb']);
    expect([sculpted.limb.thigh, sculpted.limb.shin], 'the sculpted legs stay those of RIVEN').toEqual([kind.RIVEN.limb.thigh, kind.RIVEN.limb.shin]);
  });
});

describe('riven skeleton: bones, clips, sockets', () => {
  it('[real] S5 the bone names equal the Chibi Quest base', LONG, async () => {
    const chibi = skeletonOf(await collectChibi());
    expect(Object.keys(chibi).length, 'Chibi Quest bones counted').toBe(20);
    const riven = skeletonOf(await collectRiven());
    expect(skeletonErrors(chibi, riven).filter((e) => /missing|extra/.test(e))).toEqual([]);
    expect(Object.keys(riven).sort()).toEqual(Object.keys(chibi).sort());
  });

  it('[real] S6 the parents equal the Chibi Quest base', LONG, async () => {
    const chibi = skeletonOf(await collectChibi());
    const riven = skeletonOf(await collectRiven());
    expect(skeletonErrors(chibi, riven)).toEqual([]);
  });

  it('[real] S7 shin.L and shin.R have a split equal to RIVEN.split', LONG, async () => {
    const kind = await loadKind();
    const riven = skeletonOf(await collectRiven());
    expect(splitErrors(riven, kind.RIVEN.split)).toEqual([]);
  });

  it('[real] S8 the clip names and their order equal the Chibi Quest base', LONG, async () => {
    const chibi = await collectChibi();
    expect([...chibi.animations.keys()], 'Chibi Quest clips counted').toEqual(['idle', 'walk', 'run', 'attack', 'hit', 'rest', 'cheer', 'cast']);
    const riven = await collectRiven();
    expect([...riven.animations.keys()]).toEqual([...chibi.animations.keys()]);
  });

  it('[real] S9 the loop flags equal the Chibi Quest base', LONG, async () => {
    const chibi = await collectChibi();
    expect(chibi.animations.size, 'Chibi Quest clips counted').toBe(8);
    const riven = await collectRiven();
    expect(clipErrors(chibi.animations, riven.animations)).toEqual([]);
  });

  it('[real] S10 the bone of every socket exists', LONG, async () => {
    expect(Object.keys(SOCKETS).length, 'sockets counted').toBe(11);
    const riven = skeletonOf(await collectRiven());
    expect(socketErrors(riven)).toEqual([]);
  });

  it('[real] S11 each .R joint mirrors its .L joint in x', LONG, async () => {
    const riven = skeletonOf(await collectRiven());
    const { pairs, errors } = mirrorErrors(riven);
    expect(pairs, 'left and right pairs counted').toBe(7);
    expect(errors).toEqual([]);
  });

  it('[real] S12 no joint lies below y = 0', LONG, async () => {
    const riven = skeletonOf(await collectRiven());
    const bones = Object.entries(riven);
    expect(bones.length, 'bones counted').toBe(20);
    expect(bones.filter(([, def]) => def.at[1] < 0).map(([bone, def]) => `bone ${bone}: y ${def.at[1]} is below 0`)).toEqual([]);
  });
});

describe('riven skeleton: joints equal fit.md', () => {
  it.each(JOINTS)('[real] J %s equals the fit.md row "%s" within 1e-6', LONG, async (bone, row) => {
    const table = readFitTable();
    const riven = skeletonOf(await collectRiven());
    expect(jointErrors(riven, table, [[bone, row]])).toEqual([]);
  });
});

describe('riven skeleton: RIVEN equals fit.md', () => {
  it.each(FIELD_LABELS)('[real] R RIVEN.%s equals fit.md within 1e-6', async (label) => {
    const table = readFitTable();
    const kind = await loadKind();
    const field = fieldsOf(kind.RIVEN, table).find((f) => f.label === label);
    expect(field, `field ${label} is listed`).toBeDefined();
    expect(fieldErrors([field!])).toEqual([]);
  });

  it('[real] R15 the torso revolve of RIVEN equals the fit.md torso table', async () => {
    const table = readFitTable();
    const kind = await loadKind();
    expect(table.torso.length, 'torso rows counted').toBeGreaterThanOrEqual(5);
    expect(torsoErrors(kind.RIVEN.torso.profile, table)).toEqual([]);
  });
});

describe('riven skeleton: color slots and the face', () => {
  it('[real] V1 the slots are skin, hair, eyes, and cloth in the chibi order, each with a default option', async () => {
    const chibi = asVariants(avatarBase);
    expect(Object.keys(chibi), 'Chibi Quest slots counted').toEqual([...SLOT_NAMES]);
    const def = await loadBase();
    expect(Object.keys(asVariants(def))).toEqual([...SLOT_NAMES]);
    expect(slotErrors(asVariants(def), chibi)).toEqual([]);
  });

  it('[real] V2 the build does not throw for the blush stencil at x = 0.135 m, and the shared head covers it', LONG, async () => {
    // assets/parts/humanoid-kind.ts paints the blush at x = 0.135 m. Its faceZ throws on a null
    // raycast against the shared head, so the Riven cheek (face.cheekAt, face.cheekR) must cover
    // that x at face.blushY. The sculpted base passes the same head and face to the shared factory
    // (S4) and then replaces that head with its narrower one, so the knight, which keeps the shared
    // head, shows the surface.
    const kind = await loadKind();
    expect((await collectRiven()).pending.map((body) => body.name), 'the sculpted base builds').toContain('skin');
    const collected = await collectBodies(knightDef);
    const skin = collected.pending.find((body) => body.name === 'skin');
    expect(skin, 'the skin body is built').toBeDefined();
    const hit = sdf.raycast(skin!.shape, [0.135, kind.RIVEN.face.blushY, 1], [0, 0, -1]);
    expect(hit, `the skin body has a surface at x 0.135 and y ${kind.RIVEN.face.blushY}`).not.toBeNull();
    expect(hit![2], 'the surface lies on the front of the head').toBeGreaterThan(0);
  });
});

// ----------------------------------------------------------------------------- fixture rows

describe('riven skeleton: the checkers', () => {
  it('[fixture] G0 the Chibi Quest base passes every skeleton checker (positive control)', async () => {
    const chibi = await collectChibi();
    const skeleton = skeletonOf(chibi);
    expect(skeletonErrors(skeleton, skeleton)).toEqual([]);
    expect(splitErrors(skeleton, HERO.split)).toEqual([]);
    expect(clipErrors(chibi.animations, chibi.animations)).toEqual([]);
    expect(socketErrors(skeleton)).toEqual([]);
    const mirror = mirrorErrors(skeleton);
    expect(mirror.pairs, 'left and right pairs counted').toBe(7);
    expect(mirror.errors).toEqual([]);
  });

  it('[fixture] G1 a missing bone fails and names the bone', async () => {
    const skeleton = skeletonOf(await collectChibi());
    expect(skeletonErrors(skeleton, without(skeleton, 'shin.R'))).toEqual(['bone shin.R: missing']);
  });

  it('[fixture] G2 an extra bone fails and names the bone', async () => {
    const skeleton = skeletonOf(await collectChibi());
    const plume: BoneDef = { parent: 'head', at: [0, 1, 0] };
    expect(skeletonErrors(skeleton, { ...skeleton, plume })).toEqual(['bone plume: extra']);
  });

  it('[fixture] G3 a changed parent fails and names the bone', async () => {
    const skeleton = skeletonOf(await collectChibi());
    const errors = skeletonErrors(skeleton, edited(skeleton, 'forearm.L', { parent: 'chest' }));
    expect(errors).toEqual(['bone forearm.L: parent chest differs from upperarm.L']);
  });

  it('[fixture] G4 a missing split fails and names the bone and the value', async () => {
    const skeleton = skeletonOf(await collectChibi());
    expect(splitErrors(withoutSplit(skeleton, 'shin.L'), HERO.split)).toEqual(['bone shin.L: split is missing']);
    expect(splitErrors(edited(skeleton, 'shin.R', { split: 0.03 }), HERO.split)).toEqual([`bone shin.R: split 0.03 differs from RIVEN.split ${HERO.split}`]);
    expect(splitErrors(edited(skeleton, 'hips', { split: 0.01 }), HERO.split)).toEqual(['bone hips: unexpected split 0.01']);
    expect(splitErrors(skeleton, 0)).toContain('RIVEN.split 0 must be above 0');
  });

  it('[fixture] G5 a right joint that does not mirror fails and names the bone', async () => {
    const skeleton = skeletonOf(await collectChibi());
    const hand = skeleton['hand.R']!;
    const bent = edited(skeleton, 'hand.R', { at: [hand.at[0] + 0.01, hand.at[1], hand.at[2]] });
    const { errors } = mirrorErrors(bent);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^bone hand\.R: at \[/);
  });

  it('[fixture] G6 a changed loop flag, a missing clip, and an extra clip fail and name the clip', async () => {
    const chibi = await collectChibi();
    const attack = chibi.animations.get('attack')!;
    const idle = chibi.animations.get('idle')!;
    expect(attack.loop, 'the Chibi Quest attack is a one-shot').toBe(false);
    expect(clipErrors(chibi.animations, new Map(chibi.animations).set('attack', { ...attack, loop: true }))).toEqual(['clip attack: loop true differs from false']);
    expect(clipErrors(chibi.animations, new Map(chibi.animations).set('idle', { ...idle, loop: false }))).toEqual(['clip idle: loop false differs from true']);
    const noCast = new Map(chibi.animations);
    noCast.delete('cast');
    expect(clipErrors(chibi.animations, noCast)).toEqual(['clip cast: missing']);
    expect(clipErrors(chibi.animations, new Map(chibi.animations).set('taunt', idle))).toEqual(['clip taunt: extra']);
  });

  it('[fixture] G7 a socket whose bone is missing fails and names the socket', async () => {
    const skeleton = skeletonOf(await collectChibi());
    expect(socketErrors(without(skeleton, 'knife.R'))).toEqual(['socket grip.R: bone knife.R is missing']);
  });

  it('[fixture] G8 the joint map names 11 fit.md rows that exist, and a joint 0.001 m off fails and names the bone', () => {
    const table = readFitTable();
    expect(JOINTS.length, 'joints counted').toBe(11);
    for (const [, row] of JOINTS) expect(table.rows.has(row), `fit row "${row}" exists`).toBe(true);
    const fromTable: SkeletonDef = Object.fromEntries(JOINTS.map(([bone, row]): [string, BoneDef] => [bone, { at: fitCells(table, row) }]));
    expect(jointErrors(fromTable, table, JOINTS)).toEqual([]);
    const hand = fromTable['hand.L']!;
    const off = edited(fromTable, 'hand.L', { at: [hand.at[0], hand.at[1] + 0.001, hand.at[2]] });
    expect(jointErrors(off, table, JOINTS)).toEqual([`bone hand.L: y ${hand.at[1] + 0.001} differs from fit row "wrist" ${hand.at[1]}`]);
    expect(jointErrors(without(fromTable, 'cloak'), table, JOINTS)).toEqual(['bone cloak: missing']);
  });

  it('[fixture] G9 RIVEN fields that differ from fit.md fail and name the field; a table built from fit.md passes', () => {
    const table = readFitTable();
    expect(FIELD_LABELS.length, 'fields counted').toBe(14);
    const eyes = table.rows.get('eyes')!;
    const exact: HumanoidProportions = {
      ...HERO,
      headY: fitCells(table, 'head center')[1],
      head: fitCells(table, 'head radii'),
      eye: [eyes.x!, eyes.y!],
      shoulder: fitCells(table, 'shoulder'),
      elbow: fitCells(table, 'elbow'),
      wrist: fitCells(table, 'wrist'),
      grip: fitCells(table, 'grip'),
      hip: fitCells(table, 'hip'),
      knee: fitCells(table, 'knee'),
      ankle: fitCells(table, 'ankle'),
      bones: {
        ...HERO.bones,
        hips: fitCells(table, 'bone hips'),
        chest: fitCells(table, 'bone chest'),
        head: fitCells(table, 'bone head'),
        cloak: fitCells(table, 'bone cloak'),
      },
    };
    expect(fieldErrors(fieldsOf(exact, table))).toEqual([]);
    const radii = fitCells(table, 'head radii');
    const moved: HumanoidProportions = { ...exact, head: [radii[0], radii[1] + 0.005, radii[2]] };
    const errors = fieldErrors(fieldsOf(moved, table));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^RIVEN\.head: \[/);
    const chibiErrors = fieldErrors(fieldsOf(HERO, table));
    for (const label of FIELD_LABELS) expect(chibiErrors.some((e) => e.startsWith(`RIVEN.${label}:`)), `the chibi hero differs in ${label}`).toBe(true);
  });

  it('[fixture] G10 a torso row that differs from fit.md fails and names the row', () => {
    const table = readFitTable();
    const exact = table.torso.map((row): readonly [number, number] => [row.radius, row.y]);
    expect(exact.length, 'torso rows counted').toBeGreaterThanOrEqual(5);
    expect(torsoErrors(exact, table)).toEqual([]);
    const bent = exact.map((row, i): readonly [number, number] => (i === 3 ? [row[0] + 0.01, row[1]] : row));
    expect(torsoErrors(bent, table)).toEqual([`torso row 4: [${bent[3]![0]}, ${bent[3]![1]}] differs from fit.md [${exact[3]![0]}, ${exact[3]![1]}]`]);
    expect(torsoErrors(exact.slice(0, -1), table)).toEqual([`torso profile: ${exact.length - 1} rows differ from ${exact.length} rows of fit.md`]);
  });

  it('[fixture] G11 the slot checker names a missing slot, an empty slot, a renamed default, a wrong color, and an unexpected slot', () => {
    const chibi = asVariants(avatarBase);
    expect(slotErrors(chibi, chibi)).toEqual([]);
    const noCloth = Object.fromEntries(Object.entries(chibi).filter(([slot]) => slot !== 'cloth'));
    expect(slotErrors(noCloth, chibi)).toEqual(['slot cloth: missing']);
    expect(slotErrors({ ...chibi, eyes: {} }, chibi)).toEqual(['slot eyes: no default option']);
    expect(slotErrors({ ...chibi, hair: { black: '#231a17', brown: '#5a301d' } }, chibi)).toEqual(['slot hair: default option black differs from chibi brown']);
    expect(slotErrors({ ...chibi, skin: { fair: 'pink' } }, chibi)).toEqual(['slot skin: default option fair has color pink, not #rrggbb']);
    expect(slotErrors({ ...chibi, outfit: { plain: '#aaaaaa' } }, chibi)).toEqual(['slot outfit: unexpected']);
  });

  it('[fixture] G12 a base without the cloth slot fails before the skeleton check and names the slot', async () => {
    const chibi = asVariants(avatarBase);
    const noCloth = Object.fromEntries(Object.entries(chibi).filter(([slot]) => slot !== 'cloth')) as Record<string, Record<string, string>>;
    const kind = humanoidAsset({
      name: 'fixture-no-cloth',
      description: 'A fixture base without the cloth slot.',
      reference: 'docs/hero-mockups/rogue_001.jpg',
      variants: noCloth,
    });
    await expect(collectBodies(kind)).rejects.toThrow(/^k\.tint\('cloth'\): no such color slot\./);
  });
});
