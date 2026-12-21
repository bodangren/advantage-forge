import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import chibiGoblin from '../assets/goblin-warrior.js';
import baseDef from '../packs/riven-lands/assets/avatar-base.js';
import goblinDef from '../packs/riven-lands/assets/goblin-warrior.js';
import knightDef from '../packs/riven-lands/assets/knight.js';
import { RIVEN } from '../packs/riven-lands/assets/parts/humanoid-kind.js';
import { RIVEN_GOBLIN } from '../packs/riven-lands/assets/parts/goblin-kind.js';
import table from '../packs/riven-lands/sockets.js';
import { buildAsset, collectBodies, defineAsset } from '../src/asset.js';
import type { AssetDefinition, Collected } from '../src/asset.js';
import { THREE, sdf } from '../src/index.js';
import { buildToGlb } from '../src/pipeline.js';
import { rgb, setMaskSlot } from '../src/sdf/color.js';
import type { Rgb } from '../src/sdf/color.js';
import { avatarModelOf, nodeName } from '../src/apk3d/avatar/compose.js';
import type { VariantTable } from '../src/apk3d/avatar/tint.js';
import { slotTable } from '../src/variants.js';
import { portParity } from './helpers/port-parity.js';
import { GOBLIN_EXCEPTIONS, KNIGHT_EXCEPTIONS } from './helpers/riven-port-allowances.js';

// Phase 4 adversarial rows (run 14194, track riven_base_character_20261009). The adversarial role
// writes this file. It attacks the Phase 4 deliverables: the Riven knight (Route A), the Riven goblin
// warrior and its kind (Route B), the base rework, and PORTING.md Route B. Each title starts with [adv].
//
//   [adv]               a plain row: it passes on the audited head and kills a named mutation.
//   [adv][defect ...]   an `it.fails` row: its body states the right behavior, and the body fails on
//                       the audited head, so the row pins a live defect. When Green fixes the defect,
//                       vitest reports "Expect test to fail", and the row must become a plain `it`.
//
// The rows never edit a production file. Every heavy build runs once through `once` and is called
// inside its own `it`, never in `beforeAll`. No row runs a textured build.

const ROOT = resolve(import.meta.dirname, '..');
const PORTING = resolve(ROOT, 'packs/riven-lands/PORTING.md');
const LONG = { timeout: 600_000 };

function once<T>(work: () => Promise<T>): () => Promise<T> {
  let kept: Promise<T> | undefined;
  return () => (kept ??= work());
}

const collected = {
  base: once(() => collectBodies(baseDef)),
  knight: once(() => collectBodies(knightDef)),
  goblin: once(() => collectBodies(goblinDef)),
  chibiGoblin: once(() => collectBodies(chibiGoblin)),
};

const built = {
  base: once(() => buildAsset(baseDef, { textureSize: 0 })),
  knight: once(() => buildAsset(knightDef, { textureSize: 0 })),
  goblin: once(() => buildAsset(goblinDef, { textureSize: 0 })),
  chibiGoblin: once(() => buildAsset(chibiGoblin, { textureSize: 0 })),
};

const buildGlb = (def: AssetDefinition, path: string) => buildToGlb(def, path, 0, undefined, undefined, undefined, table);
const glb = {
  base: once(() => buildGlb(baseDef, 'packs/riven-lands/assets/avatar-base.ts')),
  base2: once(() => buildGlb(baseDef, 'packs/riven-lands/assets/avatar-base.ts')),
  knight: once(() => buildGlb(knightDef, 'packs/riven-lands/assets/knight.ts')),
  knight2: once(() => buildGlb(knightDef, 'packs/riven-lands/assets/knight.ts')),
  goblin: once(() => buildGlb(goblinDef, 'packs/riven-lands/assets/goblin-warrior.ts')),
  goblin2: once(() => buildGlb(goblinDef, 'packs/riven-lands/assets/goblin-warrior.ts')),
};

const parseGlb = (bytes: Uint8Array) => new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '');

const parsed = {
  base: once(async () => avatarModelOf(await parseGlb((await glb.base()).glb))),
  knight: once(async () => avatarModelOf(await parseGlb((await glb.knight()).glb))),
  goblin: once(async () => avatarModelOf(await parseGlb((await glb.goblin()).glb))),
};

type AssetKey = 'base' | 'knight' | 'goblin';
const DEFS: Readonly<Record<AssetKey, AssetDefinition>> = { base: baseDef, knight: knightDef, goblin: goblinDef };

// ----------------------------------------------------------------------------- body bindings

interface Binding {
  readonly name: string;
  readonly rigid: string | undefined;
  readonly tags: readonly string[];
}

function bindingsOf(data: Collected): Map<string, Binding> {
  const out = new Map<string, Binding>();
  for (const body of data.pending) {
    const tags = [...new Set(body.shape.tags.map((t) => t.bone))].sort();
    out.set(body.name, { name: body.name, rigid: body.options.bone, tags });
  }
  return out;
}

/** Every body must bind to a skeleton bone by a rigid option or by a shape tag, and the bone must exist. */
function bindingProblems(label: string, data: Collected): { problems: string[]; bindings: Map<string, Binding> } {
  const bindings = bindingsOf(data);
  const bones = new Set(Object.keys(data.skeleton ?? {}));
  const problems: string[] = [];
  for (const b of bindings.values()) {
    if (b.rigid === undefined && b.tags.length === 0) problems.push(`${label} body '${b.name}' has no bone binding`);
    if (b.rigid !== undefined && !bones.has(b.rigid)) problems.push(`${label} body '${b.name}' rigid bone '${b.rigid}' is not in the skeleton`);
    for (const tag of b.tags) if (!bones.has(tag)) problems.push(`${label} body '${b.name}' tag '${tag}' is not in the skeleton`);
  }
  return { problems, bindings };
}

function expectRigid(problems: string[], bindings: Map<string, Binding>, body: string, bone: string): void {
  const b = bindings.get(body);
  if (!b) problems.push(`missing body '${body}'`);
  else if (b.rigid !== bone) problems.push(`body '${body}' rigid bone is '${b.rigid ?? '(none)'}' and must be '${bone}'`);
}

function expectTags(problems: string[], bindings: Map<string, Binding>, body: string, bones: readonly string[]): void {
  const b = bindings.get(body);
  if (!b) problems.push(`missing body '${body}'`);
  else if (JSON.stringify(b.tags) !== JSON.stringify([...bones].sort())) problems.push(`body '${body}' tags are [${b.tags.join(', ')}] and must be [${[...bones].sort().join(', ')}]`);
}

function expectRigidOrTag(problems: string[], bindings: Map<string, Binding>, body: string, bone: string): void {
  const b = bindings.get(body);
  if (!b) problems.push(`missing body '${body}'`);
  else if (b.rigid !== bone && !b.tags.includes(bone)) problems.push(`body '${body}' does not bind to '${bone}' (rigid '${b.rigid ?? '(none)'}', tags [${b.tags.join(', ')}])`);
}

describe('adversarial: every body of the Phase 4 rigs binds to a skeleton bone', () => {
  it('[adv] ADV4-3 the knight bodies bind to their bones, the cape to cloak and the feathers rigidly to head', LONG, async () => {
    const data = await collected.knight();
    expect(data.pending.length, 'knight bodies').toBeGreaterThanOrEqual(20);
    const { problems, bindings } = bindingProblems('knight', data);
    expectTags(problems, bindings, 'cape', ['cloak']);
    expectTags(problems, bindings, 'tabard', ['leg.L', 'leg.R']);
    expectTags(problems, bindings, 'greaves', ['shin.L', 'foot.L', 'shin.R', 'foot.R']);
    expectTags(problems, bindings, 'gauntlets', ['forearm.L', 'hand.L', 'forearm.R', 'hand.R']);
    expectTags(problems, bindings, 'tassets', ['leg.L', 'leg.R']);
    expectTags(problems, bindings, 'leggings', ['leg.L', 'leg.R']);
    expectTags(problems, bindings, 'mail', ['hips', 'upperarm.L', 'upperarm.R']);
    expectRigid(problems, bindings, 'helm', 'head');
    expectRigid(problems, bindings, 'helm-gold', 'head');
    expectRigid(problems, bindings, 'feathers', 'head');
    expectRigid(problems, bindings, 'hair', 'head');
    expectRigid(problems, bindings, 'cuirass', 'chest');
    expectRigid(problems, bindings, 'scarf', 'chest');
    expectRigid(problems, bindings, 'sword', 'hand.R');
    expectRigid(problems, bindings, 'hilt', 'hand.R');
    expectRigid(problems, bindings, 'grip', 'hand.R');
    expectRigid(problems, bindings, 'shield', 'forearm.L');
    expectRigid(problems, bindings, 'shield-face', 'forearm.L');
    expectRigid(problems, bindings, 'shield-gold', 'forearm.L');
    expect(problems, `binding problems: ${problems.join(' | ')}`).toEqual([]);
  });

  it('[adv] ADV4-4 the goblin bodies bind to their bones, the scarf to chest and knot and the dagger bodies to dagger', LONG, async () => {
    const data = await collected.goblin();
    expect(data.pending.length, 'goblin bodies').toBeGreaterThanOrEqual(10);
    const { problems, bindings } = bindingProblems('goblin', data);
    expectTags(problems, bindings, 'scarf', ['chest', 'knot']);
    expectTags(problems, bindings, 'tunic', ['spine']);
    expectTags(problems, bindings, 'leather', ['spine']);
    expectTags(problems, bindings, 'pouch', ['spine']);
    expectTags(problems, bindings, 'pants', ['hips', 'leg.L', 'leg.R']);
    expectTags(problems, bindings, 'boots', ['foot.L', 'foot.R']);
    expectTags(problems, bindings, 'wraps', ['forearm.L', 'forearm.R']);
    expectTags(problems, bindings, 'pauldron', ['upperarm.L']);
    expectTags(problems, bindings, 'pauldron-rim', ['upperarm.L']);
    expectTags(problems, bindings, 'brass', ['spine', 'upperarm.L']);
    expectTags(problems, bindings, 'teeth', ['head']);
    expectRigid(problems, bindings, 'blade', 'dagger');
    expectRigid(problems, bindings, 'hilt', 'dagger');
    for (const bone of ['head', 'neck', 'ear.L', 'ear.R', 'upperarm.L', 'forearm.L', 'hand.L', 'upperarm.R', 'forearm.R', 'hand.R']) {
      expectRigidOrTag(problems, bindings, 'skin', bone);
    }
    expect(problems, `binding problems: ${problems.join(' | ')}`).toEqual([]);
  });

  it('[adv] ADV4-5 the base bodies bind to their bones and the hair is rigid on head', LONG, async () => {
    const data = await collected.base();
    expect(data.pending.length, 'base bodies').toBeGreaterThanOrEqual(4);
    const { problems, bindings } = bindingProblems('base', data);
    expectRigid(problems, bindings, 'hair', 'head');
    for (const bone of ['head', 'neck', 'hips', 'spine', 'chest', 'upperarm.L', 'forearm.L', 'hand.L', 'leg.L', 'shin.L', 'foot.L']) {
      expectRigidOrTag(problems, bindings, 'skin', bone);
    }
    expectTags(problems, bindings, 'pants', ['hips', 'leg.L', 'shin.L', 'leg.R', 'shin.R']);
    expectTags(problems, bindings, 'shoes', ['foot.L', 'shin.L', 'foot.R', 'shin.R']);
    expect(problems, `binding problems: ${problems.join(' | ')}`).toEqual([]);
  });
});

// ----------------------------------------------------------------------------- skeleton joints

describe('adversarial: the knight and base skeletons share the joints', () => {
  it('[adv] ADV4-6 the knight joints, parents, splits, and tails equal the Riven base, apart from the left guard pose', LONG, async () => {
    const knight = (await collected.knight()).skeleton!;
    const base = (await collected.base()).skeleton!;
    expect(Object.keys(base).length, 'base bones').toBe(20);
    expect(Object.keys(knight).length, 'knight bones').toBe(20);
    // The knight holds the shield arm in the guard pose (`knight.ts` pose option); only the left
    // arm chain may move, and only a little. All other joints equal the Riven base.
    const GUARD_ARM = new Set(['upperarm.L', 'forearm.L', 'hand.L', 'knife.L']);
    const problems: string[] = [];
    const moved: string[] = [];
    let equal = 0;
    for (const name of Object.keys(base)) {
      const a = knight[name];
      const b = base[name];
      if (!a) {
        problems.push(`the knight has no bone '${name}'`);
        continue;
      }
      if (a.parent !== b!.parent) problems.push(`bone '${name}' parent is '${a.parent ?? '(none)'}' and the base has '${b!.parent ?? '(none)'}'`);
      if (a.split !== b!.split) problems.push(`bone '${name}' split is ${a.split ?? '(none)'} and the base has ${b!.split ?? '(none)'}`);
      if (JSON.stringify(a.tail ?? null) !== JSON.stringify(b!.tail ?? null)) problems.push(`bone '${name}' tail is ${JSON.stringify(a.tail ?? null)} and the base has ${JSON.stringify(b!.tail ?? null)}`);
      let delta = 0;
      for (let i = 0; i < 3; i++) delta = Math.max(delta, Math.abs((a.at[i] ?? Number.NaN) - (b!.at[i] ?? Number.NaN)));
      if (delta <= 1e-6) equal++;
      else if (!GUARD_ARM.has(name)) problems.push(`bone '${name}' at ${JSON.stringify(a.at)} and the base has ${JSON.stringify(b!.at)}`);
      else if (delta > 0.1) problems.push(`bone '${name}' moved ${delta.toFixed(3)} m from the base, beyond the guard pose`);
      else moved.push(name);
    }
    expect(problems, `joint problems: ${problems.join(' | ')}`).toEqual([]);
    expect(equal, 'joints that equal the base').toBeGreaterThanOrEqual(16);
    expect(moved.length, `guard-pose joints moved: [${moved.join(', ')}]`).toBeGreaterThanOrEqual(1);
  });
});

// ----------------------------------------------------------------------------- clip poses

const CLIP_COUNTS: Readonly<Record<AssetKey, number>> = { base: 8, knight: 11, goblin: 7 };
const ROTATE_LIMIT = 360;
const MOVE_LIMIT = 1.6;
const SCALE_MIN = 0.01;
const SCALE_MAX = 4;

function clipProblems(data: Collected): { clips: number; problems: string[]; maxRotate: number; maxMove: number } {
  const bones = new Set(Object.keys(data.skeleton ?? {}));
  const problems: string[] = [];
  let maxRotate = 0;
  let maxMove = 0;
  for (const [name, anim] of data.animations) {
    if (!Number.isFinite(anim.duration) || anim.duration <= 0) problems.push(`clip '${name}' has duration ${anim.duration}`);
    for (let frame = 0; frame <= 32; frame++) {
      const phase = frame / 32;
      const pose = anim.pose(phase * anim.duration, phase);
      if (!pose || typeof pose !== 'object') {
        problems.push(`clip '${name}' phase ${phase} returned no pose`);
        continue;
      }
      for (const [bone, value] of Object.entries(pose)) {
        if (!bones.has(bone)) {
          problems.push(`clip '${name}' names bone '${bone}' which is not in the skeleton`);
          continue;
        }
        for (const key of ['rotate', 'move', 'scale'] as const) {
          const arr = value[key];
          if (arr === undefined) continue;
          if (arr.length !== 3) problems.push(`clip '${name}' bone '${bone}' ${key} has length ${arr.length}`);
          for (let axis = 0; axis < arr.length; axis++) {
            const x = arr[axis]!;
            if (!Number.isFinite(x)) {
              problems.push(`clip '${name}' bone '${bone}' ${key}[${axis}] is ${x}`);
              continue;
            }
            if (key === 'rotate') {
              maxRotate = Math.max(maxRotate, Math.abs(x));
              if (Math.abs(x) > ROTATE_LIMIT) problems.push(`clip '${name}' bone '${bone}' rotate[${axis}] is ${x}, beyond ${ROTATE_LIMIT} deg`);
            } else if (key === 'move') {
              maxMove = Math.max(maxMove, Math.abs(x));
              if (Math.abs(x) > MOVE_LIMIT) problems.push(`clip '${name}' bone '${bone}' move[${axis}] is ${x}, beyond ${MOVE_LIMIT} m`);
            } else if (x < SCALE_MIN || x > SCALE_MAX) {
              problems.push(`clip '${name}' bone '${bone}' scale[${axis}] is ${x}, outside ${SCALE_MIN} to ${SCALE_MAX}`);
            }
          }
        }
      }
    }
  }
  return { clips: data.animations.size, problems, maxRotate, maxMove };
}

describe('adversarial: every clip pose names a skeleton bone and stays in range', () => {
  for (const key of ['base', 'knight', 'goblin'] as const) {
    it(`[adv] ADV4-${key === 'base' ? 7 : key === 'knight' ? 8 : 9} the ${key} clips name only skeleton bones with finite values in range`, LONG, async () => {
      const data = await collected[key]();
      expect(Object.keys(data.skeleton ?? {}).length, `${key} skeleton bones`).toBeGreaterThanOrEqual(20);
      expect(data.animations.size, `${key} clips`).toBe(CLIP_COUNTS[key]);
      const { clips, problems, maxRotate, maxMove } = clipProblems(data);
      expect(clips, `${key} clips sampled`).toBe(CLIP_COUNTS[key]);
      expect(maxRotate, `${key} sampled rotate limit`).toBeLessThanOrEqual(ROTATE_LIMIT);
      expect(maxMove, `${key} sampled move limit`).toBeLessThanOrEqual(MOVE_LIMIT);
      expect(problems, `${key} clip problems: ${problems.slice(0, 12).join(' | ')}`).toEqual([]);
    });
  }
});

// ----------------------------------------------------------------------------- tint mask coverage

interface Coverage {
  readonly hits: number;
  readonly scanned: number;
  readonly bodies: readonly string[];
  readonly fine: boolean;
}

/**
 * Count the vertices of the built meshes whose color belongs to `slot` in mask mode. A coarse scan
 * runs first; when it sees nothing, a full scan confirms the slot is absent (so a tiny region such as
 * an iris is not reported as absent).
 */
async function slotCoverage(def: AssetDefinition, root: THREE.Object3D, slot: string, carriers: readonly string[] = []): Promise<Coverage> {
  const masked = await collectBodies(def, { maskSlot: slot });
  root.updateMatrixWorld(true);
  const meshes = new Map<string, THREE.Mesh>();
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) meshes.set(o.name, o);
  });
  const scan = (
    strideOf: (count: number) => number,
    only?: ReadonlySet<string>,
  ): { hits: number; scanned: number; bodies: string[] } => {
    let hits = 0;
    let scanned = 0;
    const bodies: string[] = [];
    const v = new THREE.Vector3();
    setMaskSlot(slot);
    try {
      for (const body of masked.pending) {
        if (only && !only.has(body.name)) continue;
        const mesh = meshes.get(body.name);
        if (!mesh) continue;
        const pos = (mesh.geometry as THREE.BufferGeometry).getAttribute('position');
        if (!pos) continue;
        const base = rgb(body.options.color ?? '#cccccc');
        const step = Math.max(1, strideOf(pos.count));
        let bodyHits = 0;
        for (let i = 0; i < pos.count; i += step) {
          v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(mesh.matrixWorld);
          scanned++;
          const c = body.shape.color(v.x, v.y, v.z, base);
          if (c[0] + c[1] + c[2] > 1e-6) {
            hits++;
            bodyHits++;
          }
        }
        if (bodyHits > 0) bodies.push(body.name);
      }
    } finally {
      setMaskSlot(null);
    }
    return { hits, scanned, bodies };
  };
  const coarse = scan((n) => Math.floor(n / 120));
  if (coarse.hits === 0) {
    const fine = scan(() => 1);
    return { ...fine, fine: true };
  }
  let hits = coarse.hits;
  let scanned = coarse.scanned;
  const bodies = new Set(coarse.bodies);
  const missing = carriers.filter((name) => !bodies.has(name));
  if (missing.length > 0) {
    // A carrier body the coarse stride missed gets a full scan before the slot is called present.
    const extra = scan(() => 1, new Set(missing));
    hits += extra.hits;
    scanned += extra.scanned;
    for (const name of extra.bodies) bodies.add(name);
  }
  return { hits, scanned, bodies: [...bodies], fine: missing.length > 0 };
}

describe('adversarial: each declared colour slot reaches the tint mask of the built rig', () => {
  const BASE_CARRIERS: Readonly<Record<string, readonly string[]>> = { skin: ['skin'], hair: ['hair'], eyes: ['skin'], cloth: ['undershirt'] };

  it('[adv] ADV4-10 all four base colour slots reach the tint mask on their carrier bodies', LONG, async () => {
    expect(Object.keys(baseDef.variants ?? {}), 'base slots').toEqual(['skin', 'hair', 'eyes', 'cloth']);
    const { root } = await built.base();
    for (const slot of Object.keys(baseDef.variants ?? {})) {
      const carriers = BASE_CARRIERS[slot]!;
      const coverage = await slotCoverage(baseDef, root, slot, carriers);
      expect(coverage.scanned, `base slot ${slot} vertices scanned`).toBeGreaterThan(100);
      expect(coverage.hits, `base slot ${slot}: tint-mask vertex hits (bodies ${coverage.bodies.join(', ') || '(none)'})`).toBeGreaterThan(0);
      for (const carrier of carriers) expect(coverage.bodies, `base slot ${slot} carrier body '${carrier}' (bodies ${coverage.bodies.join(', ')})`).toContain(carrier);
    }
  });

  const GOBLIN_CARRIERS: Readonly<Record<string, readonly string[]>> = { eyes: ['skin'], skin: ['skin'], clothing: ['tunic'], scarf: ['scarf'] };

  it('[adv] ADV4-11 all four goblin colour slots reach the tint mask on their carrier bodies', LONG, async () => {
    expect(Object.keys(goblinDef.variants ?? {}), 'goblin slots').toEqual(['eyes', 'skin', 'clothing', 'scarf']);
    const { root } = await built.goblin();
    for (const slot of Object.keys(goblinDef.variants ?? {})) {
      const carriers = GOBLIN_CARRIERS[slot]!;
      const coverage = await slotCoverage(goblinDef, root, slot, carriers);
      expect(coverage.scanned, `goblin slot ${slot} vertices scanned`).toBeGreaterThan(100);
      expect(coverage.hits, `goblin slot ${slot}: tint-mask vertex hits (bodies ${coverage.bodies.join(', ') || '(none)'})`).toBeGreaterThan(0);
      for (const carrier of carriers) expect(coverage.bodies, `goblin slot ${slot} carrier body '${carrier}' (bodies ${coverage.bodies.join(', ')})`).toContain(carrier);
    }
  });

  const KNIGHT_CARRIERS: Readonly<Record<string, readonly string[]>> = {
    skin: ['skin'],
    hair: ['hair'],
    cloth: ['feathers', 'cape', 'tabard', 'scarf', 'shield-face'],
  };

  it('[adv] ADV4-12 the knight hair, skin, and cloth slots reach the tint mask on their carrier bodies', LONG, async () => {
    expect(Object.keys(knightDef.variants ?? {}), 'knight slots').toEqual(['eyes', 'hair', 'skin', 'cloth']);
    const { root } = await built.knight();
    for (const slot of ['skin', 'hair', 'cloth']) {
      const carriers = KNIGHT_CARRIERS[slot]!;
      const coverage = await slotCoverage(knightDef, root, slot, carriers);
      expect(coverage.scanned, `knight slot ${slot} vertices scanned`).toBeGreaterThan(100);
      expect(coverage.hits, `knight slot ${slot}: tint-mask vertex hits (bodies ${coverage.bodies.join(', ') || '(none)'})`).toBeGreaterThan(0);
      for (const carrier of carriers) expect(coverage.bodies, `knight slot ${slot} carrier body '${carrier}' (bodies ${coverage.bodies.join(', ')})`).toContain(carrier);
    }
  });
});

// ----------------------------------------------------------------------------- built rigs

describe('adversarial: the built rigs carry every source bone', () => {
  for (const key of ['base', 'knight', 'goblin'] as const) {
    it(`[adv] ADV4-13 all ${key} skinned meshes share a skeleton with every source bone`, LONG, async () => {
      const data = await collected[key]();
      const frame = await built[key]();
      const expected = Object.keys(data.skeleton ?? {}).sort();
      expect(expected.length, `${key} source bones`).toBeGreaterThanOrEqual(20);
      const skeletons = new Set<THREE.Skeleton>();
      let skinned = 0;
      frame.root.traverse((o) => {
        if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
          const mesh = o as THREE.SkinnedMesh;
          skinned++;
          skeletons.add(mesh.skeleton);
        }
      });
      expect(skinned, `${key} skinned meshes`).toBeGreaterThanOrEqual(data.pending.length - 1);
      expect(skeletons.size, `${key} distinct skeletons`).toBe(1);
      const names = [...skeletons][0]!.bones.map((b) => b.name).sort();
      expect(names, `${key} built skeleton bone names`).toEqual(expected);
    });
  }
});

// ----------------------------------------------------------------------------- GLB slot table, bones, clips

function variantProblems(label: string, def: AssetDefinition, actual: VariantTable | null): string[] {
  const problems: string[] = [];
  if (!actual) return [`${label}: the GLB has no forgeVariants table`];
  const slots = slotTable(def.variants);
  const sourceNames = Object.keys(def.variants ?? {});
  const glbNames = Object.keys(actual.slots);
  if (JSON.stringify(glbNames) !== JSON.stringify(sourceNames)) problems.push(`${label}: GLB slot names [${glbNames.join(', ')}] and source [${sourceNames.join(', ')}]`);
  for (const slot of slots) {
    const g = actual.slots[slot.name];
    if (!g) {
      problems.push(`${label}: GLB is missing slot '${slot.name}'`);
      continue;
    }
    if (g.channel !== 'RGBA'[slot.channel]) problems.push(`${label}: slot '${slot.name}' channel '${g.channel}' and source '${'RGBA'[slot.channel]}'`);
    if (g.default !== slot.default) problems.push(`${label}: slot '${slot.name}' default '${g.default}' and source '${slot.default}'`);
    const glbOptions = Object.keys(g.options);
    if (JSON.stringify(glbOptions) !== JSON.stringify(Object.keys(slot.options))) problems.push(`${label}: slot '${slot.name}' options [${glbOptions.join(', ')}] and source [${Object.keys(slot.options).join(', ')}]`);
    for (const [option, color] of Object.entries(slot.options)) {
      const gv = g.options[option];
      if (!gv) continue;
      if (gv.length !== 3) {
        problems.push(`${label}: slot '${slot.name}' option '${option}' has ${gv.length} channels`);
        continue;
      }
      for (let i = 0; i < 3; i++) {
        if (!Number.isFinite(gv[i]) || Math.abs(gv[i]! - color[i]!) > 2e-5) problems.push(`${label}: slot '${slot.name}' option '${option}' channel ${i} is ${gv[i]} and source ${color[i]}`);
      }
    }
  }
  const sourcePresets = def.presets ?? {};
  if (JSON.stringify(Object.keys(actual.presets)) !== JSON.stringify(Object.keys(sourcePresets))) {
    problems.push(`${label}: GLB preset names [${Object.keys(actual.presets).join(', ')}] and source [${Object.keys(sourcePresets).join(', ')}]`);
  }
  for (const [name, picks] of Object.entries(sourcePresets)) {
    if (JSON.stringify(actual.presets[name]) !== JSON.stringify(picks)) problems.push(`${label}: preset '${name}' in the GLB is ${JSON.stringify(actual.presets[name])} and source ${JSON.stringify(picks)}`);
  }
  if (actual.mask !== null) problems.push(`${label}: a vertex-colour GLB has a tint mask name '${actual.mask}'`);
  return problems;
}

describe('adversarial: each Phase 4 GLB carries the source slot table, bones, and clips', () => {
  const GLB_ROW: Readonly<Record<AssetKey, number>> = { base: 14, goblin: 15, knight: 16 };
  for (const key of ['base', 'goblin', 'knight'] as const) {
    it(`[adv] ADV4-${GLB_ROW[key]} the ${key} GLB matches the source slots, presets, bones, and clips`, LONG, async () => {
      const def = DEFS[key];
      const data = await collected[key]();
      const model = await parsed[key]();
      expect(def.variants !== undefined, `${key} source has variants`).toBe(true);
      expect(slotTable(def.variants).length, `${key} source slots`).toBe(4);
      const problems = variantProblems(key, def, model.variants);
      expect(problems, `GLB differences: ${problems.join(' | ')}`).toEqual([]);
      const bones = model.scene.getObjectsByProperty('isBone', true).map((b) => b.name).sort();
      const expectedBones = Object.keys(data.skeleton ?? {}).map(nodeName).sort();
      expect(expectedBones.length, `${key} source bones`).toBeGreaterThanOrEqual(20);
      expect(bones, `${key} GLB bone node names`).toEqual(expectedBones);
      const clips = model.animations.map((a) => a.name).sort();
      const expectedClips = [...data.animations.keys()].sort();
      expect(expectedClips.length, `${key} source clips`).toBe(CLIP_COUNTS[key]);
      expect(clips, `${key} GLB clip names`).toEqual(expectedClips);
    });
  }
});

// ----------------------------------------------------------------------------- determinism

describe('adversarial: two builds of the same source are byte-identical', () => {
  for (const key of ['base', 'knight', 'goblin'] as const) {
    it(`[adv] ADV4-17 two vertex-colour GLB builds of ${key} are byte-identical`, LONG, async () => {
      const first = await glb[key]();
      const second = await glb[`${key}2` as 'base2' | 'knight2' | 'goblin2']();
      expect(first.glb.length, `${key} GLB bytes`).toBeGreaterThan(1000);
      expect(second.glb.length, `${key} GLB bytes (second build)`).toBe(first.glb.length);
      expect(Buffer.compare(Buffer.from(first.glb), Buffer.from(second.glb)), `${key}: two builds of the same source must be byte-identical`).toBe(0);
    });
  }
});

// ----------------------------------------------------------------------------- allowance lists

type Slots = Record<string, Record<string, string>>;
type Presets = Record<string, Record<string, string>>;

const FIXTURE_COLORS = ['#aa3322', '#22aa33', '#2233aa'];
const colorMap = (options: readonly string[]): Record<string, string> => Object.fromEntries(options.map((o, i) => [o, FIXTURE_COLORS[i % FIXTURE_COLORS.length]!]));

/** A small pair whose port differs from its source only by the five knight exceptions plus one lookalike of each. */
function allowanceFixture(side: 'source' | 'port'): AssetDefinition {
  const port = side === 'port';
  const slot = port ? 'cloth' : 'clothing';
  const variants: Slots = {
    eyes: colorMap(['brown', 'blue', 'green']),
    [slot]: colorMap(['red', 'blue', 'green']),
  };
  const presets: Presets = { royal: { eyes: 'blue', [slot]: 'blue' } };
  return defineAsset({
    name: `fixture-allowance-${side}`,
    texture: false,
    variants,
    presets,
    build(k) {
      k.body('skin', sdf.sphere(0.1));
      k.body('feathers', sdf.sphere(0.1), { bone: port ? 'head' : 'plume' });
      if (port) k.body('feathers2', sdf.sphere(0.1), { bone: 'head' });
      const bones: Record<string, { parent?: string; at: [number, number, number] }> = {
        hips: { at: [0, 0.2, 0] },
        head: { parent: 'hips', at: [0, 0.5, 0] },
      };
      if (port) {
        bones['knife.L'] = { parent: 'head', at: [0.2, 0.3, 0] };
        bones['knife.L2'] = { parent: 'head', at: [0.25, 0.3, 0] };
      } else {
        bones.plume = { parent: 'head', at: [0, 0.9, 0] };
      }
      k.skeleton(bones);
      for (const clip of port ? ['idle', 'rest', 'rest2'] : ['idle']) k.animation(clip, { duration: 1, pose: () => ({}) });
    },
  });
}

describe('adversarial: the knight allowance list is exact and cannot hide a difference', () => {
  it('[adv] ADV4-1 an allowance name that is a prefix of another name hides nothing (fixture)', async () => {
    const allowed = {
      omitBones: ['plume'],
      extraBones: ['knife.L'],
      extraClips: ['rest'],
      rigid: ['feathers'],
      slotMap: { clothing: 'cloth' },
    };
    const result = await portParity(allowanceFixture('source'), allowanceFixture('port'), allowed);
    expect(result.differences, `differences ${JSON.stringify(result.differences)}`).toEqual([
      "body 'feathers2' is extra in the port",
      "bone 'knife.L2' is extra in the port",
      "clip 'rest2' is extra in the port",
    ]);
  }, 60_000);

  it('[adv] ADV4-2 the knight exceptions applied to the goblin pair cannot hide the goblin differences', LONG, async () => {
    const goblin = await portParity(chibiGoblin, goblinDef, GOBLIN_EXCEPTIONS);
    expect(goblin.differences, 'the goblin pair with its empty allowance').toEqual([]);
    const misused = await portParity(chibiGoblin, goblinDef, KNIGHT_EXCEPTIONS);
    expect(misused.compared.bones, 'compared bones').toBe(21);
    expect(misused.differences.length, `differences ${JSON.stringify(misused.differences)}`).toBeGreaterThan(0);
    for (const line of [
      "allowance omitBones 'plume' matches no difference",
      "allowance extraBones 'knife.L' matches no difference",
      "allowance extraBones 'knife.R' matches no difference",
      "allowance extraClips 'rest' matches no difference",
      "allowance extraClips 'cheer' matches no difference",
      "allowance extraClips 'cast' matches no difference",
      "allowance rigid 'feathers' matches no difference",
      "slot 'clothing' is missing in the port (mapped to 'cloth')",
      "slot 'clothing' is extra in the port",
    ]) expect(misused.differences, `missing line: ${line}`).toContain(line);
  });
});

// ----------------------------------------------------------------------------- PORTING.md Route B (defect rows, it.fails)

function routeB(doc: string): string {
  const start = doc.indexOf('## Route B:');
  expect(start, 'PORTING.md has a Route B heading').toBeGreaterThanOrEqual(0);
  const next = doc.indexOf('\n## ', start + 1);
  return doc.slice(start, next === -1 ? undefined : next);
}

async function headFraction(data: Collected, root: THREE.Object3D): Promise<number> {
  const rigid = new Map(data.pending.map((body) => [body.name, body.options.bone]));
  root.updateMatrixWorld(true);
  let top = -Infinity;
  const v = new THREE.Vector3();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || rigid.get(o.name) === 'dagger') return;
    const pos = (o.geometry as THREE.BufferGeometry).getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(o.matrixWorld);
      if (v.y > top) top = v.y;
    }
  });
  const head = data.skeleton?.head?.at[1];
  expect(head, 'the goblin skeleton has the head joint').toBeDefined();
  expect(top, 'the goblin height').toBeGreaterThan(0.5);
  return head! / top;
}

describe('adversarial: PORTING.md Route B states the goblin kind as it is built', () => {
  it.fails('[adv][defect ADV4-F2] ADV4-18 PORTING.md Route B states the RIVEN_GOBLIN.scale value that the source exports', () => {
    const doc = readFileSync(PORTING, 'utf8');
    const hit = /RIVEN_GOBLIN\.scale\W+which is (-?\d+(?:\.\d+)?)/.exec(routeB(doc));
    expect(hit, 'Route B names the value of RIVEN_GOBLIN.scale').not.toBeNull();
    expect(Number(hit![1]), `PORTING.md Route B says ${hit![1]} and RIVEN_GOBLIN.scale is ${String(RIVEN_GOBLIN.scale)}`).toBe(RIVEN_GOBLIN.scale);
  });

  it.fails('[adv][defect ADV4-F2] ADV4-19 PORTING.md Route B does not claim the goblin keeps the Chibi Quest head and body ratios', async () => {
    const doc = readFileSync(PORTING, 'utf8');
    if (/keeps the Chibi Quest head and body ratios/.test(routeB(doc))) {
      const riven = await headFraction(await collected.goblin(), (await built.goblin()).root);
      const chibi = await headFraction(await collected.chibiGoblin(), (await built.chibiGoblin()).root);
      expect(Math.abs(riven - chibi), `head joint y over height: Riven ${riven.toFixed(3)} and Chibi ${chibi.toFixed(3)}`).toBeLessThanOrEqual(0.05);
    }
  }, LONG.timeout);
});

// ----------------------------------------------------------------------------- knight eyes slot (defect row, it.fails)

/** A copy of the definition with one slot's default option colour changed. */
function withSlotDefault(def: AssetDefinition, slot: string, color: string): AssetDefinition {
  const variants = def.variants;
  const options = variants?.[slot];
  if (!variants || !options) throw new Error(`the asset has no slot '${slot}'`);
  const first = Object.keys(options)[0]!;
  return { ...def, variants: { ...variants, [slot]: { ...options, [first]: color } } };
}

describe('adversarial: the knight eyes slot recolours the knight', () => {
  it.fails('[adv][defect ADV4-F1] ADV4-20 the knight eyes slot reaches the tint mask and changes the painted iris colour', async () => {
    const data = await collected.knight();
    expect(Object.keys(knightDef.variants ?? {}), 'knight slots').toContain('eyes');
    const skin = data.pending.find((body) => body.name === 'skin');
    expect(skin, 'the knight has a skin body').toBeDefined();
    const { root } = await built.knight();
    const coverage = await slotCoverage(knightDef, root, 'eyes');
    expect(coverage.scanned, 'knight skin vertices scanned').toBeGreaterThan(100);
    expect(coverage.hits, `eyes slot tint-mask vertex hits (bodies ${coverage.bodies.join(', ') || '(none)'})`).toBeGreaterThan(0);
    const [ex, ey] = RIVEN.eye;
    // Offset from the pupil center: the pupil and the lid paint sit on the eye axis.
    const hit = sdf.raycast(skin!.shape, [ex + 0.008, ey, 1], [0, 0, -1]);
    expect(hit, 'the skin shape has a front surface at the iris point').not.toBeNull();
    const base: Rgb = [0.5, 0.5, 0.5];
    const normal = skin!.shape.color(hit![0], hit![1], hit![2], base);
    const changedDef = withSlotDefault(knightDef, 'eyes', '#ff00ff');
    const changed = await collectBodies(changedDef);
    const changedSkin = changed.pending.find((body) => body.name === 'skin')!;
    const other = changedSkin.shape.color(hit![0], hit![1], hit![2], base);
    const eyed = (await collectBodies(knightDef, { maskSlot: 'eyes' })).pending.find((body) => body.name === 'skin')!;
    setMaskSlot('eyes');
    let irisMask: Rgb;
    try {
      irisMask = eyed.shape.color(hit![0], hit![1], hit![2], [0, 0, 0]);
    } finally {
      setMaskSlot(null);
    }
    expect(JSON.stringify(irisMask), 'the iris vertex belongs to the eyes slot mask').not.toBe(JSON.stringify([0, 0, 0]));
    expect(JSON.stringify(other), `iris colour with eyes default #ff00ff ${JSON.stringify(other)} and default ${JSON.stringify(normal)}`).not.toBe(JSON.stringify(normal));
  }, LONG.timeout);
});
