/**
 * Web-weight models for the Monster Encounters demo: the full-quality Forge GLBs in out/ become
 * small runtime GLBs in demo/public/models/ (the "runtime model" output a real game needs).
 *
 *   node --import tsx scripts/demo-models.ts                all pack models (scripts/apk-pack-models.ts)
 *   node --import tsx scripts/demo-models.ts knight slime   some models
 *
 * Per model: drop the color-variant extras (the demo swaps preset textures itself), weld and
 * simplify the meshes toward a triangle budget within a shape-error limit, shrink the textures to
 * 512 px WebP, and compress the geometry with Meshopt. The preset atlases of the heroes and the
 * ghost (`PRESET_MODELS`) are exported beside them at the same size (demo/public/models/<model>/<preset>.webp).
 */
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO, type Document, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join as joinMeshes, joinPrimitives, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { PRESET_MODELS, allPackModels } from './apk-pack-models.js';

const ROOT = process.cwd();
const OUT = join(ROOT, 'out');
const DEST = join(ROOT, 'demo', 'public', 'models');

/** Characters in the demo, with a triangle budget each (the whole model, all bodies). */
const CHARACTERS: Record<string, number> = {
  knight: 14000,
  wizard: 14000,
  cleric: 14000,
  adventurer: 14000,
  ranger: 14000,
  paladin: 14000,
  skeleton: 12000,
  'giant-bat': 10000,
  mimic: 10000,
  'dragon-fire': 16000,
  // The mount of the griffin games (src/games/shared/griffin.ts).
  griffin: 16000,
  // Potion Rush customers (docs/game-potion-rush-3d.md): smaller on screen than the heroes.
  farmer: 8000,
  villager: 8000,
  innkeeper: 8000,
  guard: 8000,
  druid: 8000,
  'orc-warrior': 8000,
  'goblin-warrior': 8000,
  // Devourer Slime: the slime and the patrolling guards (guard is above).
  slime: 8000,
  bandit: 8000,
  // Hero vs. Zombie.
  zombie: 8000,
  // The Enchanted Library spirits: a simple, smooth form.
  ghost: 8000,
  // Magic Defense (the c2 look): the mages on the far ridge, the missile, and the avatar base (the student's fallback).
  'skeleton-mage': 10000,
  fireball: 4000,
  'avatar-base': 14000,
  // Paladin's Twin Soul (the c2 look): the three shade kinds, the paladin's bolt, and the free soul.
  specter: 8000,
  wraith: 8000,
  bolt: 2000,
  soul: 2500,
};
/**
 * Map pieces repeat many times (the vault has about a hundred floor tiles), so they get small
 * budgets and a looser error limit: their surface detail lives in the normal map anyway.
 * The Potion Rush ingredients ride the conveyor (small); Dragon Flight sees trees from the air
 * (more triangles).
 */
const INGREDIENTS = ['mushroom', 'apple', 'pumpkin', 'crystal-cluster', 'bread'];
const TREES = ['oak-tree', 'pine-tree', 'ancient-oak'];

function propBudget(name: string): number {
  if (INGREDIENTS.includes(name)) return 600;
  if (TREES.includes(name)) return 2500;
  if (/^(grass-ground|forest-ground|dirt-ground)$/.test(name)) return 300;
  if (name === 'farm-field') return 900;
  if (name === 'rampart') return 2000;
  if (/^(floor|floor-cracked|walkway|wood-floor)$/.test(name)) return 300;
  if (/^(wall|wall-corner|arch|door|gate|cell-bars|stairs)$/.test(name)) return 900;
  return 1500;
}
const PROP_ERROR = 0.02;
const CHARACTER_ERROR = 0.008;
const TEXTURE_SIZE = 512;
/** Customers, patrols, and the far field are small on screen: 384 px keeps a game under its byte budget (section 7.3). */
const SMALL_TEXTURE = ['farmer', 'villager', 'innkeeper', 'guard', 'druid', 'orc-warrior', 'goblin-warrior', 'bandit', 'farm-field'];
/**
 * The library bookcase carries four rows of books. Its full build is heavy, and the bevels of the
 * books block the plain simplifier, so the bookcase runtime file needs a triangle budget, a shape
 * error, and a texture size of its own to stay inside the set-piece byte limit of 200,000 bytes.
 */
const BOOKCASE = { budget: 8000, error: 0.02, texture: 128 };
/**
 * The books of the bookcase are separate bodies with many bevels, so the plain simplifier stops at
 * 61,282 triangles. The permissive pass of Meshopt drops them to the budget with a shape error
 * under a millimetre, so the bookcase alone uses it.
 */
const permissiveSimplifier = {
  ...MeshoptSimplifier,
  simplify: (
    indices: Uint32Array,
    positions: Float32Array,
    stride: number,
    target: number,
    error: number,
    flags?: string[],
  ): [Uint32Array, number] =>
    MeshoptSimplifier.simplify(indices, positions, stride, target, error, [
      ...((flags ?? []) as ('LockBorder' | 'Sparse' | 'Prune' | 'Permissive')[]),
      'Permissive',
    ]),
};

function triangles(doc: Document): number {
  let n = 0;
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      n += idx ? idx.getCount() / 3 : (prim.getAttribute('POSITION')?.getCount() ?? 0) / 3;
    }
  return Math.round(n);
}

/**
 * One skinned mesh per skeleton: Forge exports each body as its own skinned mesh (23 on the
 * knight), which costs a draw call each. A skinned mesh ignores its node transform (glTF), so
 * bodies bound to the same joint list can share one mesh; join() then merges their primitives.
 */
function mergeSkinned(doc: Document): void {
  const groups = new Map<string, Node[]>();
  for (const node of doc.getRoot().listNodes()) {
    const skin = node.getSkin();
    if (!node.getMesh() || !skin) continue;
    const key = skin.listJoints().map((j) => j.getName()).join('|');
    const list = groups.get(key) ?? [];
    list.push(node);
    groups.set(key, list);
  }
  for (const nodes of groups.values()) {
    const [first, ...rest] = nodes;
    const mesh = first!.getMesh()!;
    for (const node of rest) {
      const other = node.getMesh()!;
      for (const prim of other.listPrimitives()) mesh.addPrimitive(prim);
      node.setMesh(null);
      node.setSkin(null);
      other.dispose();
    }
    // join() skips skinned nodes, so merge this mesh's primitives by material here.
    const byMaterial = new Map<unknown, ReturnType<typeof mesh.listPrimitives>>();
    for (const prim of mesh.listPrimitives()) {
      const list = byMaterial.get(prim.getMaterial()) ?? [];
      list.push(prim);
      byMaterial.set(prim.getMaterial(), list);
    }
    for (const prims of byMaterial.values()) {
      if (prims.length < 2) continue;
      // Primitives with different attribute sets (a rigged prop such as the chest) stay separate.
      let joined: ReturnType<typeof joinPrimitives>;
      try {
        joined = joinPrimitives(prims);
      } catch {
        continue;
      }
      for (const prim of prims) {
        mesh.removePrimitive(prim);
        prim.dispose();
      }
      mesh.addPrimitive(joined);
    }
  }
}

async function build(name: string, budget: number, error: number): Promise<void> {
  const src = join(OUT, name, `${name}.glb`);
  if (!existsSync(src)) {
    console.log(`skip   ${name}: no ${src}`);
    return;
  }
  await MeshoptSimplifier.ready;
  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const doc = await io.read(src);
  // The color-variant materials and the tint mask are for engines that recolor in a shader; the
  // demo swaps one preset atlas instead, so they only cost bytes here.
  for (const ext of doc.getRoot().listExtensionsUsed())
    if (ext.extensionName === 'KHR_materials_variants') ext.dispose();
  const before = triangles(doc);
  const ratio = Math.min(1, budget / Math.max(1, before));
  const tex = name === 'bookcase' ? BOOKCASE.texture : SMALL_TEXTURE.includes(name) ? 384 : TEXTURE_SIZE;
  await doc.transform(dedup());
  mergeSkinned(doc);
  await doc.transform(
    flatten(),
    joinMeshes({ keepNamed: false }),
    weld(),
    simplify({
      simplifier: name === 'bookcase' ? permissiveSimplifier : MeshoptSimplifier,
      ratio,
      error,
      lockBorder: false,
    }),
    prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [tex, tex], quality: 82 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  const dest = join(DEST, `${name}.glb`);
  mkdirSync(DEST, { recursive: true });
  writeFileSync(dest, await io.writeBinary(doc));
  const kb = Math.round(statSync(dest).size / 1024);
  const full = Math.round(statSync(src).size / 1024);
  console.log(`model  ${name.padEnd(16)} ${String(before).padStart(6)} -> ${String(triangles(doc)).padStart(6)} tris  ${String(full).padStart(6)} -> ${String(kb).padStart(5)} KB`);
  if (PRESET_MODELS.includes(name)) {
    const tex = join(OUT, name, 'textures');
    const presets = readdirSync(tex).filter((f) => /^baseColor\.[\w-]+\.png$/.test(f));
    mkdirSync(join(DEST, name), { recursive: true });
    for (const f of presets) {
      const preset = f.slice('baseColor.'.length, -'.png'.length);
      await sharp(join(tex, f)).resize(TEXTURE_SIZE, TEXTURE_SIZE).webp({ quality: 82 }).toFile(join(DEST, name, `${preset}.webp`));
    }
    console.log(`preset ${name}: ${presets.map((f) => f.slice(10, -4)).join(', ')}`);
  }
}

async function main(): Promise<void> {
  const only = process.argv.slice(2);
  const models = allPackModels();
  const unknown = only.filter((n) => !models.includes(n));
  if (unknown.length) throw new Error(`not a pack model: ${unknown.join(', ')} (src/apk3d/contracts/model-pack.ts)`);
  // A character has a triangle budget of its own; every other model is a set piece.
  const jobs: [string, number, number][] = models.map((n) => (n in CHARACTERS ? [n, CHARACTERS[n]!, CHARACTER_ERROR] : n === 'bookcase' ? [n, BOOKCASE.budget, BOOKCASE.error] : [n, propBudget(n), PROP_ERROR]));
  for (const [name, budget, error] of jobs) if (!only.length || only.includes(name)) await build(name, budget, error);
}

void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
