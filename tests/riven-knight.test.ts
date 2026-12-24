import { spawn } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import chibiKnight from '../assets/knight.js';
import { buildAsset, collectBodies, defineAsset } from '../src/asset.js';
import type { AssetContext, AssetDefinition, BodyOptions, Collected } from '../src/asset.js';
import type { EquipDeclaration } from '../src/equip.js';
import { THREE, sdf } from '../src/index.js';
import type { Sdf } from '../src/sdf/core.js';
import type { SkeletonDef } from '../src/rig.js';
import { RIVEN } from '../packs/riven-lands/assets/parts/humanoid-kind.js';
import { portParity } from './helpers/port-parity.js';
import type { PortAllowed } from './helpers/port-parity.js';
import { EXCEPTION_KEYS, EXCEPTION_LINES, KNIGHT_EXCEPTIONS, onlyException, withoutException } from './helpers/riven-port-allowances.js';
import type { KnightExceptionId } from './helpers/riven-port-allowances.js';

// Phase 4 Task 1, Red: the Riven knight, Route A (spec FR-8, strategy section 7.3, rows KN-*).
// The Green role writes `packs/riven-lands/assets/knight.ts` and its Riven parts. The tags of the
// row titles:
//   [real]     reads the Riven knight source. Each row fails first with `missing source: <path>` while
//              the file does not exist, and holds at Green. No row meshes with textures.
//   [guard]    a fact that holds at Red and must stay true: the chibi facts (KN-G2), and the ADV3-F1
//              guard that each Riven source declares the `equip.hold` of its Chibi Quest source (KN-G1).
//   [fixture]  the helper and the guard on small inline assets. They pass at Red.
//
// The owner has not answered the five exceptions of spec FR-8. The orchestrator accepted them as an
// owner-pending default (plan.md, Phase 4 Task 1). The list is `KNIGHT_EXCEPTIONS`, one place, in
// `tests/helpers/riven-port-allowances.ts`. This file pins exactly those five and no other.
//
// Cost rules (strategy J9, J10): one in-process definition load, one `collectBodies`, one
// `buildAsset` with `textureSize: 0`, and one `./forge check` child process, each kept in a promise
// by `once`. Each row calls them inside its own `it`, never in `beforeAll`, so a missing source
// fails every row with the same labeled message.

const ROOT = resolve(import.meta.dirname, '..');
const PACK = 'riven-lands';
const KNIGHT_PATH = `packs/${PACK}/assets/knight.ts`;
const BASE_PATH = `packs/${PACK}/assets/avatar-base.ts`;
const ASSETS_DIR = `packs/${PACK}/assets`;
const REFERENCE = 'docs/hero-mockups/knight_001.jpg';
const TOLERANCE = 1e-6;
const FIXTURE = { timeout: 60_000 };
const REAL = { timeout: 600_000 };
const CHECK_KILL_MS = 540_000;

const HERO_CLIPS = ['idle', 'walk', 'run', 'attack', 'attack2', 'hit', 'death', 'victory'] as const;
const KIND_CLIPS = ['rest', 'cheer', 'cast'] as const;
const IDS: readonly KnightExceptionId[] = ['E1', 'E2', 'E3', 'E4', 'E5'];

type Vec = readonly number[];
type Extent = { minY: number; maxY: number };

/** One promise for each piece of heavy work. A rejected promise fails each row that awaits it with the same message. */
function once<T>(work: () => Promise<T>): () => Promise<T> {
  let kept: Promise<T> | undefined;
  return () => (kept ??= work());
}

// ----------------------------------------------------------------------------- the sources

function requireSource(path: string): void {
  if (!existsSync(resolve(ROOT, path))) throw new Error(`missing source: ${path}`);
}

async function loadDefinition(path: string): Promise<AssetDefinition> {
  requireSource(path);
  const mod = (await import(pathToFileURL(resolve(ROOT, path)).href)) as { default?: AssetDefinition };
  if (!mod.default) throw new Error(`missing export: default of ${path}`);
  return mod.default;
}

const rivenKnight = once(() => loadDefinition(KNIGHT_PATH));
const rivenBase = once(() => loadDefinition(BASE_PATH));

async function collectLabeled(def: AssetDefinition, label: string): Promise<Collected> {
  try {
    return await collectBodies(def);
  } catch (error) {
    throw new Error(`check failed: collectBodies of ${label}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

const knightCollected = once(async () => collectLabeled(await rivenKnight(), 'the Riven knight'));
const baseCollected = once(async () => collectLabeled(await rivenBase(), 'the Riven avatar-base'));
const chibiCollected = once(() => collectBodies(chibiKnight));

function skeletonOf(collected: Collected, who: string): SkeletonDef {
  if (collected.skeleton === null) throw new Error(`contract: ${who} calls k.skeleton`);
  return collected.skeleton;
}

// ----------------------------------------------------------------------------- the build and the check

interface Figure {
  /** The mesh extent in y of each body (the mesh name is the body name). */
  readonly extents: ReadonlyMap<string, Extent>;
  /** The lowest y of every mesh. */
  readonly lowest: number;
}

function figureOf(root: THREE.Object3D): Figure {
  const extents = new Map<string, Extent>();
  let lowest = Infinity;
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const position = (object.geometry as THREE.BufferGeometry).getAttribute('position');
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < position.count; i += 1) {
      minY = Math.min(minY, position.getY(i));
      maxY = Math.max(maxY, position.getY(i));
    }
    extents.set(object.name, { minY, maxY });
    lowest = Math.min(lowest, minY);
  });
  return { extents, lowest };
}

async function buildFigure(def: AssetDefinition): Promise<Figure> {
  const { root } = await buildAsset(def, { textureSize: 0 });
  return figureOf(root);
}

const knightFigure = once(async () => buildFigure(await rivenKnight()));
const baseFigure = once(async () => buildFigure(await rivenBase()));

function skinTop(figure: Figure, who: string): number {
  const skin = figure.extents.get('skin');
  if (!skin) throw new Error(`contract: ${who} has no mesh named skin among ${[...figure.extents.keys()].join(', ') || '(no meshes)'}`);
  return skin.maxY;
}

interface CheckRun {
  readonly status: number | null;
  readonly text: string;
}

/** `./forge check knight --pack riven-lands`, once. The check never waits for a build slot. */
const forgeCheck = once(
  async (): Promise<CheckRun> =>
    new Promise<CheckRun>((done) => {
      requireSource(KNIGHT_PATH);
      const env: NodeJS.ProcessEnv = { ...process.env, FORGE_SLOTS: '0' };
      delete env.FORGE_PACK;
      delete env.FORGE_DEBUG;
      const child = spawn('sh', [join(ROOT, 'forge'), 'check', 'knight', '--pack', PACK], { cwd: ROOT, env });
      let text = '';
      child.stdout.on('data', (chunk: Buffer) => (text += chunk.toString('utf8')));
      child.stderr.on('data', (chunk: Buffer) => (text += chunk.toString('utf8')));
      const timer = setTimeout(() => child.kill('SIGKILL'), CHECK_KILL_MS);
      child.on('error', (error) => {
        clearTimeout(timer);
        done({ status: null, text: `${text}${String(error)}` });
      });
      child.on('close', (status) => {
        clearTimeout(timer);
        done({ status, text });
      });
    }),
);

const tail = (run: CheckRun): string => run.text.split('\n').slice(-25).join('\n');
const linesOf = (run: CheckRun): string[] => run.text.split('\n');

// ----------------------------------------------------------------------------- the checkers

const near = (a: Vec, b: Vec): boolean => a.length === b.length && a.every((value, i) => Math.abs(value - b[i]!) <= TOLERANCE);
const show = (v: Vec): string => `[${v.join(', ')}]`;

/** The portParity call of a row: the Chibi Quest knight against a Riven definition. */
const parityOf = (riven: AssetDefinition, allowed: PortAllowed) => portParity(chibiKnight, riven, allowed);

type Slots = NonNullable<AssetDefinition['variants']>;
type Presets = NonNullable<AssetDefinition['presets']>;

/** The same object with one key renamed and the key order kept. */
const renameKey = <T>(source: Readonly<Record<string, T>>, from: string, to: string): Record<string, T> =>
  Object.fromEntries(Object.entries(source).map(([key, value]) => [key === from ? to : key, value]));

interface Hooks {
  /** Change the skeleton definition that the build passes to k.skeleton. */
  readonly skeleton?: (def: SkeletonDef) => SkeletonDef;
  /** Change the options of one body. */
  readonly body?: (name: string, options: BodyOptions) => BodyOptions;
  /** Clips that the build drops. */
  readonly dropClips?: readonly string[];
  /** Map the slot name of a k.tint call. */
  readonly tintSlot?: (slot: string) => string;
}

/** A build context that applies the hooks and forwards everything else. */
function wrapContext(k: AssetContext, hooks: Hooks): AssetContext {
  return {
    body: (name, shape: Sdf, options = {}) => k.body(name, shape, hooks.body ? hooks.body(name, options) : options),
    add: (name, object) => k.add(name, object),
    group: (name, options, fn) => k.group(name, options, (inner) => fn(wrapContext(inner, hooks))),
    skeleton: (def) => k.skeleton(hooks.skeleton ? hooks.skeleton(def) : def),
    animation: (name, def) => {
      if (!hooks.dropClips?.includes(name)) k.animation(name, def);
    },
    tint: ((slot: string, arg?: unknown) => k.tint(hooks.tintSlot ? hooks.tintSlot(slot) : slot, arg as never)) as AssetContext['tint'],
    ...(k.worn ? { worn: k.worn } : {}),
  };
}

/** The real knight definition with one injected change. The build, the slots, and the presets are the real ones. */
function inject(
  real: AssetDefinition,
  change: {
    hooks?: Hooks;
    after?: (k: AssetContext) => void;
    variants?: (slots: Slots) => Slots;
    presets?: (presets: Presets) => Presets;
  },
): AssetDefinition {
  const variants = real.variants && change.variants ? change.variants(real.variants) : real.variants;
  const presets = real.presets && change.presets ? change.presets(real.presets) : real.presets;
  return {
    ...real,
    ...(variants ? { variants } : {}),
    ...(presets ? { presets } : {}),
    async build(k) {
      await real.build(change.hooks ? wrapContext(k, change.hooks) : k);
      change.after?.(k);
    },
  };
}

// ----------------------------------------------------------------------------- KN-1 and KN-2

describe('KN-1 and KN-2 the source', () => {
  it('[real] KN-1 the source packs/riven-lands/assets/knight.ts exists, is named knight, and has a build function', REAL, async () => {
    const def = await rivenKnight();
    expect(def.name, 'contract: the default export is named knight').toBe('knight');
    expect(typeof def.build, 'contract: the default export has a build function').toBe('function');
  });

  it('[real] KN-2 collectBodies resolves, with no Duplicate animation error', REAL, async () => {
    const collected = await knightCollected();
    expect(collected.pending.length, `contract: collected bodies=${collected.pending.length}`).toBeGreaterThan(0);
    expect(collected.animations.size, `contract: collected clips=${collected.animations.size}`).toBeGreaterThan(0);
  });
});

// ----------------------------------------------------------------------------- KN-3, KN-4, KN-5

describe('KN-3 to KN-5 the five exceptions', () => {
  it('[real] KN-3 portParity with the five exceptions gives no difference, and it compares the whole knight', REAL, async () => {
    const riven = await rivenKnight();
    const result = await parityOf(riven, KNIGHT_EXCEPTIONS);
    // The counts first: a call that compares nothing must not pass.
    expect(result.compared.bones, 'contract: compared bones').toBe(19);
    expect(result.compared.clips, 'contract: compared clips').toBe(8);
    expect(result.compared.slots, 'contract: compared slots').toBe(4);
    expect(result.compared.options, 'contract: compared options').toBe(12);
    expect(result.compared.presets, 'contract: compared presets').toBe(3);
    expect(result.compared.bodies, `contract: compared bodies=${result.compared.bodies}`).toBeGreaterThanOrEqual(20);
    expect(result.differences, 'contract: differences outside the five exceptions').toEqual([]);
  });

  it.each(IDS.map((id) => [id] as const))(
    '[real] KN-4 the exception %s alone: without it the differences equal its line list exactly',
    REAL,
    async (id) => {
      const riven = await rivenKnight();
      const result = await parityOf(riven, withoutException(id));
      expect(result.differences, `contract: lines of ${id} (${String(EXCEPTION_KEYS[id])})`).toEqual(EXCEPTION_LINES[id]);
    },
  );

  it('[real] KN-5 the allowance list holds exactly five items, with the values of the owner-pending default', REAL, async () => {
    // The list means something only next to a knight that exists, so the row reads the source first.
    await rivenKnight();
    expect(Object.keys(KNIGHT_EXCEPTIONS).sort(), 'contract: the five keys').toEqual(['extraBones', 'extraClips', 'omitBones', 'rigid', 'slotMap']);
    expect(KNIGHT_EXCEPTIONS.omitBones, 'contract: omitBones').toEqual(['plume']);
    expect(KNIGHT_EXCEPTIONS.extraBones, 'contract: extraBones').toEqual(['knife.L', 'knife.R']);
    expect(KNIGHT_EXCEPTIONS.extraClips, 'contract: extraClips').toEqual(['rest', 'cheer', 'cast']);
    expect(KNIGHT_EXCEPTIONS.rigid, 'contract: rigid').toEqual(['feathers']);
    expect(KNIGHT_EXCEPTIONS.slotMap, 'contract: slotMap').toEqual({ clothing: 'cloth' });
    expect(Object.values(EXCEPTION_KEYS).sort(), 'contract: one line list for each key').toEqual(Object.keys(KNIGHT_EXCEPTIONS).sort());
  });
});

// ----------------------------------------------------------------------------- KN-6 to KN-8

describe('KN-6 to KN-8 clips, presets, slots, and bones', () => {
  it.each(HERO_CLIPS.map((name) => [name] as const))('[real] KN-6 the knight has the hero clip %s', REAL, async (name) => {
    const collected = await knightCollected();
    expect([...collected.animations.keys()], `contract: clip '${name}' is missing`).toContain(name);
  });

  it('[real] KN-6 the clip set has 11 names: the 8 hero clips and the kind clips rest, cheer, and cast', REAL, async () => {
    const names = [...(await knightCollected()).animations.keys()].sort();
    expect(names, 'contract: clip names').toEqual([...HERO_CLIPS, ...KIND_CLIPS].sort());
    expect(names.length, `contract: clips=${names.length}`).toBe(11);
  });

  it('[real] KN-7a the preset names are royal, warden, and champion', REAL, async () => {
    const riven = await rivenKnight();
    expect(Object.keys(riven.presets ?? {}).sort(), 'contract: preset names').toEqual(['champion', 'royal', 'warden']);
  });

  it.each([
    ['eyes', 'eyes'],
    ['hair', 'hair'],
    ['skin', 'skin'],
    ['cloth', 'clothing'],
  ] as const)('[real] KN-7b the Riven slot %s has the options of the chibi slot %s, in order', REAL, async (slot, chibiSlot) => {
    const riven = await rivenKnight();
    const was = chibiKnight.variants?.[chibiSlot];
    expect(was, `contract: the chibi knight has the slot ${chibiSlot}`).toBeDefined();
    const now = riven.variants?.[slot];
    expect(now, `contract: the Riven knight has the slot ${slot}`).toBeDefined();
    expect(Object.keys(now!), `contract: options of ${slot}`).toEqual(Object.keys(was!));
  });

  it('[real] KN-8 the bone names and the parent of each bone equal the Riven avatar-base skeleton', REAL, async () => {
    const knight = skeletonOf(await knightCollected(), 'the knight');
    const base = skeletonOf(await baseCollected(), 'the avatar-base');
    expect(Object.keys(base).length, `contract: base bones=${Object.keys(base).length}`).toBe(20);
    const table = (skeleton: SkeletonDef) =>
      Object.entries(skeleton)
        .map(([name, bone]) => [name, bone.parent ?? null] as const)
        .sort(([a], [b]) => a.localeCompare(b));
    expect(table(knight), 'contract: bones and parents').toEqual(table(base));
  });
});

// ----------------------------------------------------------------------------- KN-9 to KN-11

describe('KN-9 to KN-11 the feathers, the joints, and the reference', () => {
  it('[real] KN-9 the feathers body is rigid on head', REAL, async () => {
    const feathers = (await knightCollected()).pending.find((body) => body.name === 'feathers');
    expect(feathers, 'contract: the knight has a body named feathers').toBeDefined();
    expect(feathers!.options.bone, 'contract: rigid bone of feathers').toBe('head');
  });

  const ankleR: Vec = [-RIVEN.ankle[0], RIVEN.ankle[1], RIVEN.ankle[2]];
  it.each([
    ['hips', 'hips', RIVEN.bones.hips],
    ['head', 'head', RIVEN.bones.head],
    ['foot.L', 'ankle', RIVEN.ankle],
    ['foot.R', 'ankle mirrored in x', ankleR],
  ] as const)('[real] KN-10 the joint %s equals the RIVEN %s within 1e-6 m', REAL, async (bone, label, want) => {
    const skeleton = skeletonOf(await knightCollected(), 'the knight');
    const joint = skeleton[bone];
    expect(joint, `contract: the knight has the bone ${bone}`).toBeDefined();
    expect(near(joint!.at, want), `contract: ${bone} at ${show(joint!.at)} and RIVEN ${label} ${show(want)}`).toBe(true);
  });

  it('[real] KN-11 the reference is the knight mockup', REAL, async () => {
    expect((await rivenKnight()).reference, 'contract: reference').toBe(REFERENCE);
  });

  it('[real] KN-11 the reference file exists', REAL, async () => {
    await rivenKnight();
    expect(existsSync(resolve(ROOT, REFERENCE)), `contract: ${REFERENCE} exists`).toBe(true);
  });
});

// ----------------------------------------------------------------------------- KN-12

describe('KN-12 ./forge check knight --pack riven-lands', () => {
  it('[real] KN-12a the check exits 0', REAL, async () => {
    const run = await forgeCheck();
    expect(run.status, `check failed: exit ${run.status}\n${tail(run)}`).toBe(0);
  });

  it('[real] KN-12b the text holds one ground ok line and one result ok line', REAL, async () => {
    const run = await forgeCheck();
    const ground = linesOf(run).filter((line) => /^ground {2}ok: /.test(line));
    const result = linesOf(run).filter((line) => /^result {2}ok: /.test(line));
    expect(`check_ground_ok=${ground.length} check_result_ok=${result.length}`, `check failed: lines\n${tail(run)}`).toBe('check_ground_ok=1 check_result_ok=1');
  });

  it('[real] KN-12c the text holds no warning line', REAL, async () => {
    const run = await forgeCheck();
    const warnings = linesOf(run).filter((line) => line.includes('warning:'));
    expect(warnings, 'check failed: warning lines').toEqual([]);
  });
});

// ----------------------------------------------------------------------------- KN-13

describe('KN-13 one in-process build without textures', () => {
  it('[real] KN-13 the top of the skin mesh equals the top of the Riven base skin mesh within 0.005 m', REAL, async () => {
    const knight = skinTop(await knightFigure(), 'the knight');
    const base = skinTop(await baseFigure(), 'the avatar-base');
    expect(Math.abs(knight - base), `contract: knight skin top ${knight} and base skin top ${base}`).toBeLessThanOrEqual(0.005);
  });

  it('[real] KN-13 the lowest point of the figure lies in -0.01 to 0.005 m', REAL, async () => {
    const { lowest } = await knightFigure();
    expect(lowest, `contract: lowest point ${lowest}`).toBeGreaterThanOrEqual(-0.01);
    expect(lowest, `contract: lowest point ${lowest}`).toBeLessThanOrEqual(0.005);
  });
});

// ----------------------------------------------------------------------------- KN-N

describe('KN-N one injected change gives exactly its line', () => {
  const CASES: readonly (readonly [string, string, (real: AssetDefinition) => AssetDefinition, readonly string[]])[] = [
    [
      'KN-N1',
      'a new bone tail',
      (real) => inject(real, { hooks: { skeleton: (def) => ({ ...def, tail: { parent: 'hips', at: [0, 0.8, -0.12] } }) } }),
      ["bone 'tail' is extra in the port"],
    ],
    [
      'KN-N2',
      'a new clip dance',
      (real) => inject(real, { after: (k) => k.animation('dance', { duration: 1, pose: () => ({}) }) }),
      ["clip 'dance' is extra in the port"],
    ],
    [
      'KN-N3',
      'the scarf bound to head',
      (real) => inject(real, { hooks: { body: (name, options) => (name === 'scarf' ? { ...options, bone: 'head' } : options) } }),
      ["body 'scarf' rigid bone is 'head' in the port and 'chest' in the source"],
    ],
    [
      'KN-N4',
      'the slot cloth renamed to livery',
      (real) =>
        inject(real, {
          hooks: { tintSlot: (slot) => (slot === 'cloth' ? 'livery' : slot) },
          variants: (slots) => renameKey(slots, 'cloth', 'livery') as Slots,
          presets: (presets) =>
            Object.fromEntries(Object.entries(presets).map(([name, picks]) => [name, renameKey(picks, 'cloth', 'livery')])) as Presets,
        }),
      [
        "slot 'clothing' is missing in the port (mapped to 'cloth')",
        "slot 'livery' is extra in the port",
        "preset 'royal' slot 'cloth' pick is '(none)' in the port and 'blue' in the source",
        "preset 'royal' slot 'livery' pick is 'blue' in the port and '(none)' in the source",
        "preset 'warden' slot 'cloth' pick is '(none)' in the port and 'green' in the source",
        "preset 'warden' slot 'livery' pick is 'green' in the port and '(none)' in the source",
        "preset 'champion' slot 'cloth' pick is '(none)' in the port and 'red' in the source",
        "preset 'champion' slot 'livery' pick is 'red' in the port and '(none)' in the source",
      ],
    ],
    [
      'KN-N5',
      'the clip attack2 dropped',
      (real) => inject(real, { hooks: { dropClips: ['attack2'] } }),
      ["clip 'attack2' is missing in the port"],
    ],
    [
      'KN-N6',
      'the cloth option blue renamed to navy',
      (real) =>
        inject(real, {
          variants: (slots) => ({ ...slots, cloth: renameKey(slots.cloth ?? {}, 'blue', 'navy') }),
          presets: (presets) => ({ ...presets, royal: { ...presets.royal, cloth: 'navy' } }),
        }),
      [
        "slot 'clothing' option 'blue' is missing in the port",
        "slot 'clothing' option 'navy' is extra in the port",
        "preset 'royal' slot 'cloth' pick is 'navy' in the port and 'blue' in the source",
      ],
    ],
  ];

  it.each(CASES.map(([id, what, make, lines]) => [id, what, make, lines] as const))(
    '[real] %s %s on the real knight gives exactly its line with the five exceptions',
    REAL,
    async (_id, _what, make, lines) => {
      const real = await rivenKnight();
      const result = await parityOf(make(real), KNIGHT_EXCEPTIONS);
      expect(result.differences, 'contract: lines of the injected change').toEqual([...lines].sort());
    },
  );
});

// ----------------------------------------------------------------------------- KN-G1, KN-G2 (guards)

interface Source {
  readonly file: string;
  readonly def: AssetDefinition;
  /** The Chibi Quest source of the same file name, when one exists. */
  readonly chibi?: AssetDefinition;
}

/** The files whose `equip.hold` differs from the Chibi Quest source. It reads the value, not the text (a kind option `hold` is an arm pose). */
const holdFindings = (sources: readonly Source[]): string[] => sources.filter(({ def, chibi }) => def.equip?.hold !== chibi?.equip?.hold).map(({ file }) => file);

describe('KN-G guards', () => {
  it('[guard] KN-G1 each top-level Riven source declares the equip.hold of its Chibi Quest source', REAL, async () => {
    const dir = resolve(ROOT, ASSETS_DIR);
    const files = readdirSync(dir)
      .filter((file) => file.endsWith('.ts') && statSync(join(dir, file)).isFile())
      .sort();
    expect(files.length, `sources=${files.length}`).toBeGreaterThanOrEqual(4);
    const sources: Source[] = [];
    for (const file of files) {
      const mod = (await import(pathToFileURL(join(dir, file)).href)) as { default?: AssetDefinition };
      expect(mod.default, `${file} has a default asset export`).toBeDefined();
      const source = resolve(ROOT, 'assets', file);
      const chibi = existsSync(source) ? ((await import(pathToFileURL(source).href)) as { default: AssetDefinition }).default : undefined;
      sources.push({ file, def: mod.default!, ...(chibi ? { chibi } : {}) });
    }
    expect(holdFindings(sources), 'sources whose equip.hold differs from the Chibi Quest source').toEqual([]);
  });

  it('[guard] KN-G2 the chibi facts are real: plume, clothing, feathers on plume, 8 clips, no knife.L', REAL, async () => {
    const collected = await chibiCollected();
    const skeleton = skeletonOf(collected, 'the chibi knight');
    expect(Object.keys(skeleton), 'the chibi knight has the bone plume').toContain('plume');
    expect(Object.keys(skeleton), 'the chibi knight has no knife.L').not.toContain('knife.L');
    expect(Object.keys(chibiKnight.variants ?? {}), 'the chibi knight has the slot clothing').toContain('clothing');
    expect(collected.pending.find((body) => body.name === 'feathers')?.options.bone, 'feathers is rigid on plume').toBe('plume');
    expect(collected.animations.size, `chibi clips=${collected.animations.size}`).toBe(8);
  });
});

// ----------------------------------------------------------------------------- fixtures

const FIXTURE_SLOTS: Record<string, string[]> = {
  eyes: ['brown', 'blue', 'green'],
  hair: ['black', 'auburn', 'blond'],
  skin: ['fair', 'tan', 'brown'],
  clothing: ['red', 'blue', 'green'],
};
const FIXTURE_PICKS: Record<string, Record<string, string>> = {
  royal: { eyes: 'blue', hair: 'blond', skin: 'fair', clothing: 'blue' },
  warden: { eyes: 'green', hair: 'auburn', skin: 'tan', clothing: 'green' },
  champion: { eyes: 'brown', hair: 'black', skin: 'brown', clothing: 'red' },
};
const FIXTURE_COLORS = ['#aa3322', '#22aa33', '#2233aa'];
const FIXTURE_LOOPING = new Set(['idle', 'walk', 'run', 'rest']);

/**
 * A small knight: only the facts that portParity reads. The port side applies the changes of the
 * exceptions that the set names. Nothing is meshed.
 */
function fixtureKnight(changed: ReadonlySet<KnightExceptionId>): AssetDefinition {
  const slotName = changed.has('E5') ? 'cloth' : 'clothing';
  const rename = (slot: string): string => (slot === 'clothing' ? slotName : slot);
  const variants = Object.fromEntries(
    Object.entries(FIXTURE_SLOTS).map(([slot, options]) => [rename(slot), Object.fromEntries(options.map((option, i) => [option, FIXTURE_COLORS[i]!]))]),
  );
  const presets = Object.fromEntries(
    Object.entries(FIXTURE_PICKS).map(([name, picks]) => [name, Object.fromEntries(Object.entries(picks).map(([slot, pick]) => [rename(slot), pick]))]),
  );
  const clips = [...HERO_CLIPS, ...(changed.has('E3') ? KIND_CLIPS : [])];
  return defineAsset({
    name: 'fixture-knight',
    texture: false,
    variants,
    presets,
    build(k) {
      k.body('skin', sdf.sphere(0.1));
      k.body('feathers', sdf.sphere(0.1), { bone: changed.has('E4') ? 'head' : 'plume' });
      k.body('sword', sdf.sphere(0.1), { bone: 'hand.R' });
      const bones: Record<string, { parent?: string; at: [number, number, number] }> = {
        hips: { at: [0, 0.2, 0] },
        head: { parent: 'hips', at: [0, 0.5, 0] },
        cloak: { parent: 'hips', at: [0, 0.4, -0.1] },
        'hand.L': { parent: 'hips', at: [0.2, 0.3, 0] },
        'hand.R': { parent: 'hips', at: [-0.2, 0.3, 0] },
      };
      if (!changed.has('E1')) bones.plume = { parent: 'head', at: [0, 0.9, 0] };
      if (changed.has('E2')) {
        bones['knife.L'] = { parent: 'hand.L', at: [0.2, 0.28, 0.04] };
        bones['knife.R'] = { parent: 'hand.R', at: [-0.2, 0.28, 0.04] };
      }
      k.skeleton(bones);
      for (const name of clips) k.animation(name, { duration: 1, loop: FIXTURE_LOOPING.has(name), pose: () => ({}) });
    },
  });
}

const NONE: ReadonlySet<KnightExceptionId> = new Set();
const ALL: ReadonlySet<KnightExceptionId> = new Set(IDS);

describe('KN-F fixtures', () => {
  it('[fixture] KN-F1 the guard of KN-G1 flags a source with equip.hold and names it, and passes a source without it', () => {
    const shield = defineAsset({
      name: 'fixture-shield',
      texture: false,
      equip: { slot: 'offhand', hold: 'shield' } as unknown as EquipDeclaration,
      build(k) {
        k.body('plate', sdf.sphere(0.1));
      },
    });
    const plain = defineAsset({
      name: 'fixture-plain',
      texture: false,
      equip: { slot: 'chest' } as unknown as EquipDeclaration,
      build(k) {
        k.body('plate', sdf.sphere(0.1));
      },
    });
    const bare = defineAsset({
      name: 'fixture-bare',
      texture: false,
      build(k) {
        k.body('plate', sdf.sphere(0.1));
      },
    });
    expect(holdFindings([{ file: 'fixture-shield.ts', def: shield }]), 'the guard names the source').toEqual(['fixture-shield.ts']);
    expect(holdFindings([{ file: 'fixture-plain.ts', def: plain }, { file: 'fixture-bare.ts', def: bare }]), 'no hold, no finding').toEqual([]);
    expect(holdFindings([{ file: 'a.ts', def: plain }, { file: 'fixture-shield.ts', def: shield }, { file: 'b.ts', def: bare }]), 'one of three').toEqual(['fixture-shield.ts']);
    expect(holdFindings([{ file: 'kept.ts', def: shield, chibi: shield }]), 'the same hold as the source, no finding').toEqual([]);
    expect(holdFindings([{ file: 'dropped.ts', def: plain, chibi: shield }]), 'a dropped hold').toEqual(['dropped.ts']);
  }, FIXTURE.timeout);

  it('[fixture] KN-F2 the fixture knight pair with no change gives no difference and the counts of the knight', async () => {
    const result = await portParity(fixtureKnight(NONE), fixtureKnight(NONE));
    expect(result.differences).toEqual([]);
    expect(result.compared).toMatchObject({ bones: 6, clips: 8, slots: 4, options: 12, presets: 3 });
  }, FIXTURE.timeout);

  it.each(IDS.map((id) => [id] as const))('[fixture] KN-F3 the exception %s alone passes on the fixture pair', async (id) => {
    const result = await portParity(fixtureKnight(NONE), fixtureKnight(new Set([id])), onlyException(id));
    expect(result.differences).toEqual([]);
  }, FIXTURE.timeout);

  it.each(IDS.map((id) => [id] as const))('[fixture] KN-F4 the line list of %s equals the lines of portParity on the fixture pair', async (id) => {
    const result = await portParity(fixtureKnight(NONE), fixtureKnight(ALL), withoutException(id));
    expect(result.differences).toEqual(EXCEPTION_LINES[id]);
  }, FIXTURE.timeout);

  it('[fixture] KN-F5 the five exceptions together pass on the fixture pair, and the list is the only allowance', async () => {
    const full = await portParity(fixtureKnight(NONE), fixtureKnight(ALL), KNIGHT_EXCEPTIONS);
    expect(full.differences).toEqual([]);
    const bare = await portParity(fixtureKnight(NONE), fixtureKnight(ALL), {});
    expect(bare.differences.length, `bare differences=${bare.differences.length}`).toBe(EXCEPTION_LINES.E1.length + EXCEPTION_LINES.E2.length + EXCEPTION_LINES.E3.length + EXCEPTION_LINES.E4.length + EXCEPTION_LINES.E5.length);
  }, FIXTURE.timeout);
});
