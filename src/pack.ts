import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative } from 'node:path';
import { z } from 'zod';

/**
 * Source packs (docs/pack-layout.md). A source pack is one Forge source tree: asset sources, parts,
 * scenes, and build outputs. The default pack, chibi-quest, lives at the repository root and has no
 * manifest file. Every other pack lives in packs/<id>/ and has a pack.json manifest. This module
 * is the one resolver: the asset loader, the CLI, and the tools that call `forge pack-paths` use it.
 */

export const DEFAULT_PACK_ID = 'chibi-quest';

/** One pack id: lower-case letters, digits, and hyphens. It is one path segment, so it cannot walk. */
export const PACK_ID_PATTERN = /^[a-z0-9-]+$/;

/** The limits of the input: the longest pack id, and the largest pack.json file in bytes. */
export const MAX_PACK_ID_LENGTH = 64;
export const MAX_MANIFEST_BYTES = 64 * 1024;

/** The folders that share the out/ namespace with a pack output folder. */
export const RESERVED_PACK_IDS: ReadonlySet<string> = new Set(['packs', 'preview', 'review']);

export const sourcePackManifestSchema = z
  .object({
    id: z.string().max(MAX_PACK_ID_LENGTH).regex(PACK_ID_PATTERN),
    audience: z.enum(['primary', 'secondary']),
    baseCharacter: z.string().min(1),
    fitContractPath: z.string().min(1),
    spritePackId: z.string().max(MAX_PACK_ID_LENGTH).regex(PACK_ID_PATTERN),
  })
  .strict();

export type SourcePackManifest = z.infer<typeof sourcePackManifestSchema>;

/** The built-in manifest record of the default pack. No file holds it in stage 1. */
export const DEFAULT_SOURCE_PACK: SourcePackManifest = {
  id: DEFAULT_PACK_ID,
  audience: 'primary',
  baseCharacter: 'avatar-base',
  fitContractPath: 'docs/equipment-fit.md',
  spritePackId: 'primary-chibi-2d',
};

/** A resolved pack. Every path field is absolute. `manifestFile` is null for the default pack. */
export interface ResolvedSourcePack {
  id: string;
  manifest: SourcePackManifest;
  isDefault: boolean;
  rootDir: string;
  assetsDir: string;
  partsDir: string;
  scenesDir: string;
  outDir: string;
  reviewsFile: string;
  avatarCatalogFile: string;
  manifestFile: string | null;
}

export function findRepoRoot(startDir: string): string {
  let dir = startDir;
  while (!existsSync(join(dir, 'assets')) || !existsSync(join(dir, 'package.json'))) {
    const parent = dirname(dir);
    if (parent === dir) return process.cwd();
    dir = parent;
  }
  return dir;
}

export const REPO_ROOT = findRepoRoot(import.meta.dirname);

/** A pack id is one safe path segment, at most 64 characters, and not a reserved out/ folder name. */
export function checkPackId(id: string): void {
  if (id.length > MAX_PACK_ID_LENGTH)
    throw new Error(
      `Invalid source pack id '${id.slice(0, MAX_PACK_ID_LENGTH)}...': use at most ${MAX_PACK_ID_LENGTH} characters.`,
    );
  if (!PACK_ID_PATTERN.test(id))
    throw new Error(`Invalid source pack id '${id}': use lower-case letters, digits, and hyphens only.`);
  if (RESERVED_PACK_IDS.has(id))
    throw new Error(`Invalid source pack id '${id}': '${id}' is reserved for the out/${id}/ folder.`);
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * The default id first, then each folder id under packs/ that holds a pack.json, in sorted order.
 * The function reads no manifest content: a broken manifest still counts as a known pack.
 */
export function listKnownPackIds(rootDir: string = REPO_ROOT): string[] {
  const packsDir = join(rootDir, 'packs');
  const found: string[] = [];
  if (isDirectory(packsDir)) {
    for (const id of readdirSync(packsDir)) {
      if (id === DEFAULT_PACK_ID || !PACK_ID_PATTERN.test(id) || RESERVED_PACK_IDS.has(id)) continue;
      if (isDirectory(join(packsDir, id)) && existsSync(join(packsDir, id, 'pack.json'))) found.push(id);
    }
  }
  return [DEFAULT_PACK_ID, ...found.sort()];
}

/** One line of text: the message of a manifest error never holds a line break or a double period. */
function oneLine(text: string): string {
  return text
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/, '');
}

/** The longest detail text of a manifest error, in characters. */
const MAX_DETAIL_LENGTH = 200;

function manifestError(id: string, message: string): Error {
  const detail = oneLine(message);
  const bounded =
    detail.length > MAX_DETAIL_LENGTH ? `${oneLine(detail.slice(0, MAX_DETAIL_LENGTH))}...` : detail;
  return new Error(`Invalid pack.json at packs/${id}/pack.json: ${bounded}.`);
}

const MANIFEST_KEYS: ReadonlySet<string> = new Set(Object.keys(sourcePackManifestSchema.shape));

/**
 * One fixed sentence for each schema issue. The text names a key of the schema only: it never holds a
 * key name or a value of the manifest file, so a manifest that links to another file prints nothing of it.
 */
function issueText(issue: z.core.$ZodIssue): string {
  const key =
    typeof issue.path[0] === 'string' && MANIFEST_KEYS.has(issue.path[0]) ? issue.path[0] : 'manifest';
  switch (issue.code) {
    case 'unrecognized_keys':
      return `the file holds ${issue.keys.length} key(s) that the schema does not name`;
    case 'invalid_type':
      return `${key} is missing or has the wrong type`;
    case 'invalid_value':
      return `${key} is not an allowed value`;
    case 'too_small':
      return `${key} must not be empty`;
    case 'too_big':
      return `${key} is too long`;
    case 'invalid_format':
      return `${key} has the wrong format`;
    default:
      return `${key} is not valid`;
  }
}

/**
 * Read and check the manifest of a non-default pack. The file must be a regular file of at most
 * 64 KiB. The text of an error holds no content of the file: a manifest that links to another file
 * would otherwise print the first bytes of that file.
 */
function readManifest(id: string, manifestFile: string): SourcePackManifest {
  let text: string;
  try {
    const st = statSync(manifestFile);
    if (!st.isFile()) throw manifestError(id, 'the file is not a regular file');
    if (st.size > MAX_MANIFEST_BYTES)
      throw manifestError(id, `the file is larger than ${MAX_MANIFEST_BYTES} bytes`);
    text = readFileSync(manifestFile, 'utf8');
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Invalid pack.json')) throw error;
    throw manifestError(id, 'the file cannot be read');
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    const at = /\(line (\d+) column (\d+)\)/.exec(error instanceof Error ? error.message : '');
    throw manifestError(id, `the file is not valid JSON${at ? ` (line ${at[1]} column ${at[2]})` : ''}`);
  }
  const parsed = sourcePackManifestSchema.safeParse(raw);
  if (!parsed.success) throw manifestError(id, parsed.error.issues.map(issueText).join('; '));
  if (parsed.data.id !== id)
    throw manifestError(id, `the manifest id '${parsed.data.id}' differs from the folder id '${id}'`);
  return parsed.data;
}

/**
 * A link may not leave its folder. An existing entry must have a real path inside the real path of
 * the folder; a link that points outside, or a link that points nowhere, is refused. A missing entry is
 * fine: the loader reads an empty folder and a tool creates the file.
 */
function checkInside(id: string, folder: string, path: string, shown: string): void {
  if (!lstatSync(path, { throwIfNoEntry: false })) return;
  let inside = false;
  try {
    const from = relative(realpathSync(folder), realpathSync(path));
    inside = from === '' || (!from.startsWith('..') && !isAbsolute(from));
  } catch {
    inside = false;
  }
  if (!inside) throw new Error(`Source pack '${id}' has a link that leaves its folder: ${shown}.`);
}

/**
 * The pack of a run. The id comes from the requested id (the --pack value), then from FORGE_PACK
 * when it is not empty, then the default. The id is checked first, so a bad id never reaches the
 * file system. The default pack reads no manifest file. Any other pack needs packs/<id>/pack.json.
 */
export function resolveSourcePack(
  requestedId?: string,
  rootDir: string = REPO_ROOT,
  env: Readonly<Record<string, string | undefined>> = process.env,
): ResolvedSourcePack {
  const id = typeof requestedId === 'string' ? requestedId : env.FORGE_PACK || DEFAULT_PACK_ID;
  checkPackId(id);
  if (id === DEFAULT_PACK_ID) {
    const pack: ResolvedSourcePack = {
      id,
      manifest: { ...DEFAULT_SOURCE_PACK },
      isDefault: true,
      rootDir,
      assetsDir: join(rootDir, 'assets'),
      partsDir: join(rootDir, 'assets', 'parts'),
      scenesDir: join(rootDir, 'scenes'),
      outDir: join(rootDir, 'out'),
      reviewsFile: join(rootDir, 'docs', 'character-reviews.json'),
      avatarCatalogFile: join(rootDir, 'docs', 'avatar-catalog.tsv'),
      manifestFile: null,
    };
    // The two files that a tool writes stay inside the repository.
    checkInside(id, rootDir, pack.reviewsFile, 'docs/character-reviews.json');
    checkInside(id, rootDir, pack.avatarCatalogFile, 'docs/avatar-catalog.tsv');
    return pack;
  }
  const packDir = join(rootDir, 'packs', id);
  if (!isDirectory(packDir))
    throw new Error(`Unknown source pack '${id}'. Known packs: ${listKnownPackIds(rootDir).join(', ')}.`);
  // The pack folder stays inside packs/, and each entry of the pack stays inside the pack folder.
  checkInside(id, join(rootDir, 'packs'), packDir, `packs/${id}`);
  const manifestFile = join(packDir, 'pack.json');
  if (!existsSync(manifestFile))
    throw new Error(`Source pack '${id}' has no pack.json at packs/${id}/pack.json.`);
  for (const entry of ['pack.json', 'assets', 'scenes', 'reviews.json', 'avatar-catalog.tsv'])
    checkInside(id, packDir, join(packDir, entry), `packs/${id}/${entry}`);
  return {
    id,
    manifest: readManifest(id, manifestFile),
    isDefault: false,
    rootDir,
    assetsDir: join(packDir, 'assets'),
    partsDir: join(packDir, 'assets', 'parts'),
    scenesDir: join(packDir, 'scenes'),
    outDir: join(rootDir, 'out', id),
    reviewsFile: join(packDir, 'reviews.json'),
    avatarCatalogFile: join(packDir, 'avatar-catalog.tsv'),
    manifestFile,
  };
}

/** The output folder of one asset run. The function joins only: the caller checks the name. */
export function sourcePackOutDir(pack: ResolvedSourcePack, outName: string): string {
  return join(pack.outDir, outName);
}

/**
 * Remove the flat folder of this run before the views are written. Only a real folder named flat is
 * removed, and only when it sits at <output root>/<asset>/flat with no link in the path: the output
 * root, the asset folder, and the flat folder are each checked with lstat. Its real path must sit
 * directly under the real output root. A symlink is never followed and never removed.
 */
export function removeFlatFolder(flatDir: string, outRoot: string): void {
  const st = lstatSync(flatDir, { throwIfNoEntry: false });
  if (!st || st.isSymbolicLink() || !st.isDirectory() || basename(flatDir) !== 'flat') return;
  // The output root and the asset folder are real folders: a link in either one ends the run.
  for (const folder of [outRoot, dirname(flatDir)]) {
    const link = lstatSync(folder, { throwIfNoEntry: false });
    if (!link || link.isSymbolicLink() || !link.isDirectory()) return;
  }
  let parent: string;
  try {
    parent = realpathSync(dirname(flatDir));
  } catch {
    return;
  }
  if (dirname(parent) !== realpathSync(outRoot)) return;
  rmSync(realpathSync(flatDir), { recursive: true, force: true });
}
