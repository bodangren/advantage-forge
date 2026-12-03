/**
 * Measure the static cost of every Quest map with one method, before and after a change.
 * Run from the Forge root: node_modules/.bin/tsx scripts/measure-map-cost.ts <out.json>
 *
 * For each map in scenes/maps/*.ts the script calls places(), then sums the exported
 * triangle count from out/<asset>/stats.json for every placement. Mesh draws and
 * texture counts come from the GLB header: one draw per mesh primitive per placement,
 * one texture per distinct image in each used asset. Animated characters stay in the
 * count, as they are in the viewer.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Place } from '../scenes/chibi-quest.js';

const root = resolve(import.meta.dirname, '..');
const outFile = process.argv[2] ?? 'out/map-cost.json';

type GLBHeader = { meshPrimitives: number; textures: number };
const assetCache = new Map<string, { triangles: number; primitives: number; textures: number }>();

function assetCost(name: string) {
  const hit = assetCache.get(name);
  if (hit) return hit;
  let triangles = 0;
  let primitives = 0;
  let textures = 0;
  try {
    const stats = JSON.parse(readFileSync(join(root, 'out', name, 'stats.json'), 'utf8'));
    triangles = Number(stats.triangles) || 0;
  } catch {
    triangles = 0;
  }
  try {
    const glb = readFileSync(join(root, 'out', name, `${name}.glb`));
    const jsonLength = glb.readUInt32LE(12);
    const gltf = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8'));
    primitives = (gltf.meshes ?? []).reduce((sum: number, m: { primitives?: unknown[] }) => sum + (m.primitives?.length ?? 0), 0);
    textures = (gltf.textures ?? []).length;
  } catch {
    primitives = 0;
    textures = 0;
  }
  const cost = { triangles, primitives, textures };
  assetCache.set(name, cost);
  return cost;
}

function measure(name: string, places: Place[]) {
  let triangles = 0;
  let draws = 0;
  let missing = 0;
  const assets = new Set<string>();
  let textureCount = 0;
  for (const place of places) {
    const cost = assetCost(place.asset);
    if (cost.triangles === 0 && cost.primitives === 0) missing += 1;
    triangles += cost.triangles;
    draws += cost.primitives;
    assets.add(place.asset);
  }
  for (const asset of assets) textureCount += assetCost(asset).textures;
  return { map: name, placements: places.length, triangles, draws, textures: textureCount, assets: assets.size, missing };
}

const files = readdirSync(join(root, 'scenes/maps')).filter((f) => f.endsWith('.ts')).sort();
const maps = [];
for (const file of files) {
  const name = basename(file, '.ts');
  const mod = await import(pathToFileURL(join(root, 'scenes/maps', file)).href);
  maps.push(measure(name, (mod as { places: () => Place[] }).places()));
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}
const standaloneFiles = [
  ['hamlet', 'scenes/chibi-quest.ts', 'chibiQuestPlaces'],
  ['village', 'scenes/village.ts', 'villagePlaces'],
  ['forest', 'scenes/old-oak-clearing.ts', 'oldOakClearingPlaces'],
  ['tavern', 'scenes/tavern-interior.ts', 'tavernInteriorPlaces'],
  ['blacksmith', 'scenes/blacksmith-shop.ts', 'blacksmithShopPlaces'],
  ['dungeon', 'scenes/dungeon-check.ts', 'dungeonCheckPlaces'],
  ['vault', 'scenes/sunken-vault.ts', 'sunkenVaultPlaces'],
] as const;
const standalone = [];
for (const [name, file, fn] of standaloneFiles) {
  const mod = await import(pathToFileURL(join(root, file)).href) as Record<string, () => Place[]>;
  standalone.push(measure(name, mod[fn]()));
}

const summary = {
  maps: maps.length,
  medianPlacements: median(maps.map((m) => m.placements)),
  medianTriangles: median(maps.map((m) => m.triangles)),
  medianDraws: median(maps.map((m) => m.draws)),
  medianTextures: median(maps.map((m) => m.textures)),
  totalMissing: maps.reduce((s, m) => s + m.missing, 0),
};
const payload = { generatedAt: new Date().toISOString(), summary, maps, standalone };
writeFileSync(resolve(root, outFile), `${JSON.stringify(payload, null, 2)}\n`);
console.log(JSON.stringify(summary));
