import {
  closeSync,
  constants,
  existsSync,
  fstatSync,
  lstatSync,
  openSync,
  readSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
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

/**
 * The one rule of a valid pack id: one safe path segment, at most 64 characters, and not a reserved
 * out/ folder name. The text of the problem, or null for a valid id. Resolution and the known pack
 * list both use this rule.
 */
function packIdProblem(id: string): string | null {
  if (id.length > MAX_PACK_ID_LENGTH)
    return `Invalid source pack id '${id.slice(0, MAX_PACK_ID_LENGTH)}...': use at most ${MAX_PACK_ID_LENGTH} characters.`;
  if (!PACK_ID_PATTERN.test(id))
    return `Invalid source pack id '${id}': use lower-case letters, digits, and hyphens only.`;
  if (RESERVED_PACK_IDS.has(id))
    return `Invalid source pack id '${id}': '${id}' is reserved for the out/${id}/ folder.`;
  return null;
}

export function checkPackId(id: string): void {
  const problem = packIdProblem(id);
  if (problem) throw new Error(problem);
}

export type PathKind = 'directory' | 'file' | 'any';

export interface ContainedPathOptions {
  /** The type that the target must have when it exists. */
  kind: PathKind;
  /** `allow`: a missing target, or a missing part of it, passes after the existing parents are checked. */
  missing?: 'allow' | 'refuse';
  /** The repository root. When it is given, the real path of `root` must sit inside the real path of it. */
  repoRoot?: string;
  /** `allow`: the root itself may be a link, because its real path is checked against the repository root. */
  rootLink?: 'allow' | 'refuse';
}

/** The reason that a guarded path was refused, and the path of the component that caused it. */
export class ContainedPathError extends Error {
  constructor(
    readonly reason: 'escape' | 'link' | 'type' | 'missing',
    readonly path: string,
  ) {
    super(`The path ${path} is refused: ${reason}.`);
  }
}

const insideOf = (base: string, real: string): boolean => {
  const from = relative(base, real);
  return from === '' || (from !== '..' && !from.startsWith(`..${sep}`) && !isAbsolute(from));
};

/**
 * The one guard of Forge for a path that a tool deletes or overwrites. Call it immediately before the
 * operation. It checks, with lstat, every component from `root` down to `target`: no component is a
 * link (a link that points nowhere is a link), and the target has the expected type. With a
 * repository root, the real path of `root` must also sit inside the real path of the repository.
 * A missing target passes only with `missing: 'allow'`, after its nearest existing parent is checked.
 * The guard throws a ContainedPathError. Forge is a local tool of one user: a process that races the
 * check against the operation is out of scope (docs/pack-layout.md, Threat model).
 */
export function assertContainedPath(target: string, root: string, options: ContainedPathOptions): void {
  const lexical = relative(root, target);
  if (lexical === '..' || lexical.startsWith(`..${sep}`) || isAbsolute(lexical))
    throw new ContainedPathError('escape', target);
  const rootStat = lstatSync(root, { throwIfNoEntry: false });
  if (!rootStat) throw new ContainedPathError('missing', root);
  if (rootStat.isSymbolicLink() && options.rootLink !== 'allow') throw new ContainedPathError('link', root);
  let rootReal: string;
  try {
    rootReal = realpathSync(root);
  } catch {
    throw new ContainedPathError('link', root);
  }
  if (options.repoRoot !== undefined) {
    let repoReal: string;
    try {
      repoReal = realpathSync(options.repoRoot);
    } catch {
      throw new ContainedPathError('missing', options.repoRoot);
    }
    if (!insideOf(repoReal, rootReal)) throw new ContainedPathError('escape', root);
  }
  const segments = lexical === '' ? [] : lexical.split(sep);
  let at = root;
  let st = rootStat;
  for (const [index, segment] of segments.entries()) {
    at = join(at, segment);
    const next = lstatSync(at, { throwIfNoEntry: false });
    if (!next) {
      if (options.missing === 'allow') return;
      throw new ContainedPathError('missing', at);
    }
    if (next.isSymbolicLink()) throw new ContainedPathError('link', at);
    if (index < segments.length - 1 && !next.isDirectory()) throw new ContainedPathError('type', at);
    st = next;
  }
  if (options.kind === 'directory' && !st.isDirectory()) throw new ContainedPathError('type', at);
  if (options.kind === 'file' && !st.isFile()) throw new ContainedPathError('type', at);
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
      if (id === DEFAULT_PACK_ID || packIdProblem(id) !== null) continue;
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

/**
 * The longest detail of a manifest error, in characters. The detail is the text after the colon and
 * before the final period. A longer detail is cut, and the suffix ` (truncated)` counts in the limit.
 */
const MAX_DETAIL_LENGTH = 200;
const TRUNCATED_SUFFIX = ' (truncated)';

function manifestError(id: string, message: string): Error {
  const detail = oneLine(message);
  const bounded =
    detail.length > MAX_DETAIL_LENGTH
      ? `${oneLine(detail.slice(0, MAX_DETAIL_LENGTH - TRUNCATED_SUFFIX.length))}${TRUNCATED_SUFFIX}`
      : detail;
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
 * Read at most `limit` bytes of a regular file through one file descriptor: open, fstat, read. The
 * function returns null when the file is not a regular file, or holds more than `limit` bytes. The
 * open never blocks on a pipe and never follows a link.
 */
function readLimited(file: string, limit: number): { text: string } | { problem: string } {
  const fd = openSync(file, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0) | (constants.O_NOFOLLOW ?? 0));
  try {
    const st = fstatSync(fd);
    if (!st.isFile()) return { problem: 'the file is not a regular file' };
    if (st.size > limit) return { problem: `the file is larger than ${limit} bytes` };
    const buffer = Buffer.alloc(limit + 1);
    let length = 0;
    for (;;) {
      const count = readSync(fd, buffer, length, buffer.length - length, null);
      if (count === 0) break;
      length += count;
      if (length > limit) return { problem: `the file is larger than ${limit} bytes` };
    }
    return { text: buffer.toString('utf8', 0, length) };
  } finally {
    closeSync(fd);
  }
}

/**
 * Read and check the manifest of a non-default pack. The file must be a regular file of at most
 * 64 KiB, read through one file descriptor. The text of an error holds no content of the file: a
 * manifest that links to another file would otherwise print the first bytes of that file.
 */
function readManifest(id: string, manifestFile: string): SourcePackManifest {
  let read: { text: string } | { problem: string };
  try {
    read = readLimited(manifestFile, MAX_MANIFEST_BYTES);
  } catch {
    throw manifestError(id, 'the file cannot be read');
  }
  if ('problem' in read) throw manifestError(id, read.problem);
  const text = read.text;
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

function leavesFolder(id: string, shown: string): Error {
  return new Error(`Source pack '${id}' has a link that leaves its folder: ${shown}.`);
}

/**
 * Check a path of a pack with the guard of Forge: no link in the path from the root to the entry, a
 * link that points nowhere counts as a link, a missing entry passes, and the real path of the root
 * sits inside the repository. A refusal of the guard becomes the link text of the pack.
 */
function guardEntry(
  id: string,
  rootDir: string,
  root: string,
  path: string,
  shown: string,
  rootLink = false,
): void {
  try {
    assertContainedPath(path, root, {
      kind: 'any',
      missing: 'allow',
      repoRoot: rootDir,
      rootLink: rootLink ? 'allow' : 'refuse',
    });
  } catch (error) {
    // A repository root that does not exist yet holds no entry: the default pack of an empty root.
    if (error instanceof ContainedPathError && error.reason === 'missing' && error.path === rootDir) return;
    if (error instanceof ContainedPathError) throw leavesFolder(id, shown);
    throw error;
  }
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
    // The two files that a tool writes: no link in the path from the repository root.
    guardEntry(id, rootDir, rootDir, pack.reviewsFile, 'docs/character-reviews.json', true);
    guardEntry(id, rootDir, rootDir, pack.avatarCatalogFile, 'docs/avatar-catalog.tsv', true);
    return pack;
  }
  const packsRoot = join(rootDir, 'packs');
  const packDir = join(packsRoot, id);
  // A link, also a link that points nowhere, gets the link text and not the unknown pack text.
  const folder = lstatSync(packDir, { throwIfNoEntry: false });
  if (folder?.isSymbolicLink()) throw leavesFolder(id, `packs/${id}`);
  if (!folder?.isDirectory())
    throw new Error(`Unknown source pack '${id}'. Known packs: ${listKnownPackIds(rootDir).join(', ')}.`);
  // The packs root stays inside the repository, and the pack folder is a real folder in it.
  guardEntry(id, rootDir, packsRoot, packDir, `packs/${id}`, true);
  const manifestFile = join(packDir, 'pack.json');
  const manifest = lstatSync(manifestFile, { throwIfNoEntry: false });
  if (manifest?.isSymbolicLink()) throw leavesFolder(id, `packs/${id}/pack.json`);
  if (!manifest) throw new Error(`Source pack '${id}' has no pack.json at packs/${id}/pack.json.`);
  // Each entry that a tool reads or writes: no link in the path from the pack folder, a missing entry passes.
  for (const entry of ['pack.json', 'assets', 'scenes', 'reviews.json', 'avatar-catalog.tsv'])
    guardEntry(id, rootDir, packDir, join(packDir, entry), `packs/${id}/${entry}`);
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
 * removed, and only when it sits at <output root>/<asset>/flat with no link in the path. The path is
 * checked with `assertContainedPath` immediately before the delete, and its real path must sit
 * directly under the real output root. The CLI passes the repository root as the third argument. A
 * symlink is never followed and never removed. The function returns without a delete when a check fails.
 */
export function removeFlatFolder(flatDir: string, outRoot: string, repoRoot?: string): void {
  const st = lstatSync(flatDir, { throwIfNoEntry: false });
  if (!st || st.isSymbolicLink() || !st.isDirectory() || basename(flatDir) !== 'flat') return;
  // The complete path, checked immediately before the delete: no link from the output root to the
  // flat folder, and (when the caller names the repository root) the output root sits inside it.
  try {
    assertContainedPath(flatDir, outRoot, {
      kind: 'directory',
      ...(repoRoot !== undefined ? { repoRoot } : {}),
    });
  } catch {
    return;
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
