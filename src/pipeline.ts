import { existsSync, readdirSync } from 'node:fs';
import { basename, isAbsolute, join } from 'node:path';
import { buildAsset, type AssetContext, type AssetDefinition, type BuildResult } from './asset.js';
import type { SocketTable } from './equip.js';
import { toGlb } from './gltf.js';
import { REPO_ROOT, type ResolvedSourcePack } from './pack.js';

export const ROOT = REPO_ROOT;
export const ASSET_DIR = join(ROOT, 'assets');
export const OUT_DIR = join(ROOT, 'out');

/** The assets folder of a pack as the text of an error: assets/ for the default pack. */
function assetsFolderText(pack?: ResolvedSourcePack): string {
  return !pack || pack.isDefault ? 'assets/' : `packs/${pack.id}/assets/`;
}

export function listAssets(pack?: ResolvedSourcePack): string[] {
  const dir = pack ? pack.assetsDir : ASSET_DIR;
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.ts') && !f.startsWith('_'))
    .map((f) => basename(f, '.ts'))
    .sort();
}

/**
 * An asset name is one file name: not empty, not an absolute path, no path separator, and no
 * dot-dot segment. A name that walks out of assets/ would read and write outside the repository,
 * so it is refused before any path is built from it.
 */
export function checkAssetName(name: string): void {
  if (name.trim() === '') throw new Error('An asset name is required.');
  if (isAbsolute(name))
    throw new Error(`Invalid asset name '${name}': an asset name is not an absolute path.`);
  if (name.includes('/') || name.includes('\\'))
    throw new Error(`Invalid asset name '${name}': an asset name has no path separator.`);
  // A name with no separator is one segment, so the dot-dot segment is the name itself.
  if (name === '.' || name === '..')
    throw new Error(`Invalid asset name '${name}': an asset name has no dot-dot segment.`);
}

export function assetPath(name: string, pack?: ResolvedSourcePack): string {
  checkAssetName(name);
  const file = join(pack ? pack.assetsDir : ASSET_DIR, `${name}.ts`);
  if (!existsSync(file)) {
    const known = listAssets(pack);
    throw new Error(
      `No asset '${name}' in ${assetsFolderText(pack)}. Known assets: ${known.join(', ') || '(none)'}.`,
    );
  }
  return file;
}

export function checkDefinition(mod: unknown, name: string, pack?: ResolvedSourcePack): AssetDefinition {
  const def = (mod as { default?: AssetDefinition }).default;
  if (!def || typeof def.build !== 'function')
    throw new Error(`${assetsFolderText(pack)}${name}.ts must \`export default defineAsset({ ... })\`.`);
  return def;
}

export async function buildToGlb(
  def: AssetDefinition,
  source?: string,
  textureSize?: number,
  wear?: readonly { readonly name: string; readonly source: string }[],
  worn?: NonNullable<AssetContext['worn']>,
  errorScale?: number,
  sockets?: SocketTable,
): Promise<{ result: BuildResult; glb: Uint8Array }> {
  const result = await buildAsset(def, {
    ...(source ? { source } : {}),
    ...(textureSize !== undefined ? { textureSize } : {}),
    ...(wear && wear.length > 0 ? { wear } : {}),
    ...(worn ? { worn } : {}),
    ...(errorScale ? { errorScale } : {}),
    ...(sockets ? { sockets } : {}),
  });
  const glb = await toGlb(result.root);
  return { result, glb };
}

export type BuildStats = BuildResult['stats'];
