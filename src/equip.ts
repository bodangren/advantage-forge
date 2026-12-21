import { lstatSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import type { AssetContext, AssetDefinition, BodyOptions } from './asset.js';
import { ContainedPathError, assertContainedPath, checkPackId, type ResolvedSourcePack } from './pack.js';
import { mixRgb, rgb, type Rgb } from './sdf/color.js';
import { halfSpace, type Sdf, type Vec3 } from './sdf/core.js';

/**
 * Equipment on the avatar (docs/avatar-system.md section 5; the sockets in docs/equipment-parts.md).
 *
 * An equipment asset declares one `equip` block: its slot, the point of the asset that sits on the
 * slot's socket, the turn from the asset's axes into the socket's axes, and its fit scale (display
 * size / worn size). The forge validates the block when the asset builds, resolves it into a
 * bone-local transform for every bone the piece attaches to, and writes the result to the GLB root
 * extras (`forgeEquip`). A composer then only adds the piece to the bone with that transform.
 */

export type EquipSlot = 'hair' | 'head' | 'chest' | 'shoulders' | 'back' | 'hands' | 'waist' | 'feet' | 'mainhand' | 'offhand';

/** How a hand slot holds the piece: in the fist (`grip`), or strapped to the forearm (`shield`). */
export type EquipHold = 'grip' | 'shield';

/** The base bodies that a piece can hide while it is worn. Skin and pants always show. */
export type BaseLayer = 'hair' | 'undershirt' | 'shoes';

export interface EquipDeclaration {
  readonly slot: EquipSlot;
  /** Hand slots only: `grip` (default) or `shield` (offhand only). */
  readonly hold?: EquipHold;
  /**
   * `socket` (default): `origin` and `rotate` place the socket frame. `body`: they place the
   * character axes at the socket point instead, for an item that is not a pointing item (a
   * crossbow held level, a lantern that hangs, a book, a bow): it is worn as the asset shows it.
   */
  readonly frame?: 'socket' | 'body';
  /** Display size / worn size: 1 for hero parts, 2 for the 2x catalog armor, 1 / 0.45 for catalog weapons. Default 1. */
  readonly fitScale?: number;
  /**
   * Where the socket frame stands in the asset (display meters): the point of the asset that sits
   * on the socket. Default the asset origin. For a standalone of a part, this is the move of its
   * rest pose (`addPart(k, part, { pose: (s) => s.at(0, LIFT, 0) })` gives `origin: [0, LIFT, 0]`).
   */
  readonly origin?: Vec3;
  /**
   * How the socket frame is turned in the asset, in degrees about X, then Y, then Z (as
   * `Sdf.rotate`): a shape built in the socket frame, turned by `rotate`, and moved to `origin`
   * stands as the asset shows it. For a standalone of a part, this is the turn of its rest pose.
   * Default none (the asset's axes are the socket's axes).
   */
  readonly rotate?: Vec3;
  /** A small shift in worn meters, in the socket frame, after the turn. */
  readonly offset?: Vec3;
  /** Base bodies hidden while the piece is worn. */
  readonly hides?: readonly BaseLayer[];
  /**
   * Head pieces only: the piece sits over the full hair (an open circlet or crown). By default a
   * head piece that keeps the hair caps it: the hair builds its capped form (`capsHair`).
   */
  readonly fullHair?: boolean;
  /**
   * Head pieces only: the piece covers the nape or the cheeks (a hood with a mantle, a helmet with
   * a neck or cheek guard), so the locks of a capped style would come through it. The hair builds
   * its tucked form: the cap only (`hairOf`).
   */
  readonly tuckHair?: boolean;
  /** Bodies of the asset that only the display shows (a stand); the worn piece leaves them out. */
  readonly displayOnly?: readonly string[];
  /** Mainhand weapons only: the piece fills both hand slots. */
  readonly twoHanded?: boolean;
}

/**
 * The rest positions (character frame, meters) of the hero skeleton bones that sockets use, from
 * `assets/avatar-base.ts` (the rogue's skeleton). Rest bones have no rotation, so a bone frame is
 * the character frame moved to the joint. `tests/equip.test.ts` checks them against the base.
 */
export const BASE_JOINTS: Readonly<Record<string, Vec3>> = {
  hips: [0, 0.2, 0],
  chest: [0, 0.33, 0],
  head: [0, 0.48, -0.01],
  cloak: [0, 0.41, -0.13],
  'upperarm.L': [0.13, 0.385, 0],
  'forearm.L': [0.18, 0.332, 0.012],
  'hand.L': [0.205, 0.238, 0.03],
  'knife.L': [0.232, 0.172, 0.022],
  'shin.L': [0.083, 0.1325, 0],
};

type Turn = readonly ['x' | 'y' | 'z', number];

export interface Socket {
  /** The bone (the left one of a mirrored socket). */
  readonly bone: string;
  /** The socket point in the character frame, rest pose. */
  readonly at: Vec3;
  /** The socket axes: turns (in order) from the part's local axes into the character axes. */
  readonly turns: readonly Turn[];
  /**
   * Also worn on the `.R` bone, mirrored: `pair` keeps the +X half of the asset (the asset shows
   * a pair; the +X one is the left), `copy` the whole asset (the asset shows the left one).
   */
  readonly mirror?: 'pair' | 'copy';
  /** The fit scales that the fit contract allows (docs/equipment-fit.md). */
  readonly scales: readonly number[];
  /** Base bodies that a piece in this socket may hide. */
  readonly hides: readonly BaseLayer[];
}

/** 1 / the hand fit of real-world catalog weapons and shields (docs/equipment-fit.md). */
export const HAND_FIT = 1 / 0.45;

const mirrorX = (p: Vec3): Vec3 => [-p[0], p[1], p[2]];

/**
 * The sockets. The part local frames are in docs/equipment-parts.md: a head piece has its origin
 * at the head center of the 1x hero base; a 2x chest piece has its hem center on the origin; a
 * hand-held piece has the grip center at the origin, the shaft along +Y with the business end up,
 * and the flat toward +Z; a shield has the center of its back plane at the origin, the face toward
 * +Z, and the top toward +Y.
 */
export const SOCKETS = {
  // A hair style replaces the base hair; a head piece over it hides, caps, or keeps it (`hairOf`).
  hair: { bone: 'head', at: [0, 0.675, 0], turns: [], scales: [1], hides: ['hair'] },
  head: { bone: 'head', at: [0, 0.675, 0], turns: [], scales: [1], hides: ['hair'] },
  chest: { bone: 'chest', at: [0, 0.152, 0], turns: [], scales: [2, 1], hides: ['undershirt'] },
  shoulders: { bone: 'upperarm.L', at: [0.13, 0.385, 0], turns: [], mirror: 'copy', scales: [2, 1], hides: [] },
  // The neck opening center of the hero torso (the cape's collar goes here), on the cloak bone.
  back: { bone: 'cloak', at: [0, 0.47, 0], turns: [], scales: [2, 1], hides: [] },
  hands: { bone: 'forearm.L', at: [0.205, 0.238, 0.03], turns: [], mirror: 'pair', scales: [2, 1], hides: [] },
  waist: { bone: 'hips', at: [0, 0.29, 0], turns: [], scales: [2, 1], hides: [] },
  feet: { bone: 'shin.L', at: [0.098, 0.07, 0], turns: [], mirror: 'pair', scales: [2, 1], hides: ['shoes'] },
  // The fist holds the grip with the business end forward and 20 degrees up, the flat outward:
  // a forward swing of the arm raises the blade, and the side view shows the whole flat.
  'grip.R': { bone: 'knife.R', at: mirrorX(BASE_JOINTS['knife.L']!), turns: [['y', -90], ['x', 70]], scales: [1, HAND_FIT], hides: [] },
  'grip.L': { bone: 'knife.L', at: BASE_JOINTS['knife.L']!, turns: [['y', 90], ['x', 70]], scales: [1, HAND_FIT], hides: [] },
  // The hero shield hold (the knight base's shieldPose turn) on the outside of the lower forearm;
  // the back plane is in front of and outside the fist, low enough that a 0.45 m shield clears the
  // jaw and the ground. On the
  // hand bone, so that a clip can turn the shield away from the head with the wrist.
  shield: { bone: 'hand.L', at: [0.262, 0.25, 0.075], turns: [['z', -4], ['x', 4], ['y', 38]], scales: [1, HAND_FIT], hides: [] },
} as const satisfies Record<string, Socket>;

export type SocketName = keyof typeof SOCKETS;

/** The joints and the sockets of one source pack (the shapes of `BASE_JOINTS` and `SOCKETS`). */
export interface SocketTable {
  readonly joints: Readonly<Record<string, Vec3>>;
  readonly sockets: Readonly<Record<string, Socket>>;
}

/** The Chibi Quest table: the default of every call that takes a table. */
export const CHIBI_SOCKET_TABLE: SocketTable = { joints: BASE_JOINTS, sockets: SOCKETS };

/** Load the module of a pack's `sockets.ts`: the absolute path in, a module with a `default` export out. */
export type SocketTableLoader = (path: string) => Promise<unknown>;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Check a loaded socket table: the 11 sockets of the fit contract, each with a valid bone, point,
 * turns, mirror, scales, and hides, and a joint for its bone (a `.R` bone uses the `.L` joint).
 * The first problem throws, and the text names the pack, the socket, and the field.
 */
function checkSocketTable(id: string, raw: unknown): SocketTable {
  const where = `Source pack '${id}' sockets.ts`;
  if (!isRecord(raw) || !isRecord(raw.joints) || !isRecord(raw.sockets)) throw new Error(`${where} must default-export an object with joints and sockets.`);
  const joints = raw.joints;
  const sockets = raw.sockets;
  for (const name of Object.keys(SOCKETS)) if (!Object.prototype.hasOwnProperty.call(sockets, name)) throw new Error(`${where}: socket '${name}' is missing.`);
  for (const key of Object.keys(sockets)) if (!Object.prototype.hasOwnProperty.call(SOCKETS, key)) throw new Error(`${where}: socket '${key}' is not a socket of the fit contract.`);
  const finite3 = (v: unknown): v is readonly [number, number, number] =>
    Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));
  for (const name of Object.keys(SOCKETS)) {
    const s = sockets[name];
    const bad = (field: string) => new Error(`${where}: socket '${name}' field '${field}' is not valid.`);
    if (!isRecord(s)) throw new Error(`${where}: socket '${name}' is not an object.`);
    if (typeof s.bone !== 'string') throw bad('bone');
    if (!finite3(s.at)) throw bad('at');
    if (!Array.isArray(s.turns) || !s.turns.every((t) => Array.isArray(t) && t.length === 2 && ['x', 'y', 'z'].includes(t[0] as string) && typeof t[1] === 'number' && Number.isFinite(t[1]))) throw bad('turns');
    if (s.mirror !== undefined && s.mirror !== 'pair' && s.mirror !== 'copy') throw bad('mirror');
    if (!Array.isArray(s.scales) || s.scales.length === 0 || !s.scales.every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0)) throw bad('scales');
    if (!Array.isArray(s.hides) || !s.hides.every((h) => h === 'hair' || h === 'undershirt' || h === 'shoes')) throw bad('hides');
    const left = Object.prototype.hasOwnProperty.call(joints, s.bone) ? joints[s.bone] : s.bone.endsWith('.R') && Object.prototype.hasOwnProperty.call(joints, s.bone.replace(/\.R$/, '.L')) ? joints[s.bone.replace(/\.R$/, '.L')] : undefined;
    if (!finite3(left)) throw new Error(`${where}: socket '${name}' bone '${s.bone}' has no joint.`);
  }
  return raw as unknown as SocketTable;
}

/**
 * The socket table of a pack. The default pack gets the Chibi Quest table and loads no file. Another
 * pack loads `packs/<id>/sockets.ts` through `load` (the absolute path) after the pack id and the
 * path are checked, and the loaded table is validated.
 */
export async function socketTableOf(pack: ResolvedSourcePack, load: SocketTableLoader): Promise<SocketTable> {
  if (pack.isDefault) return CHIBI_SOCKET_TABLE;
  checkPackId(pack.id);
  const shown = `packs/${pack.id}/sockets.ts`;
  const folder = join(pack.rootDir, 'packs', pack.id);
  const file = join(folder, 'sockets.ts');
  const st = lstatSync(file, { throwIfNoEntry: false });
  if (st?.isSymbolicLink()) throw new Error(`Source pack '${pack.id}' has a link that leaves its folder: ${shown}.`);
  if (!st?.isFile()) throw new Error(`Source pack '${pack.id}' has no sockets.ts at ${shown}.`);
  try {
    assertContainedPath(file, folder, { kind: 'file', repoRoot: pack.rootDir, rootLink: 'refuse' });
  } catch (error) {
    if (error instanceof ContainedPathError) throw new Error(`Source pack '${pack.id}' has a link that leaves its folder: ${shown}.`);
    throw error;
  }
  const mod = (await load(file)) as { default?: unknown } | null;
  return checkSocketTable(pack.id, mod?.default);
}

/** The socket of a declaration. */
export function socketOf(eq: Pick<EquipDeclaration, 'slot' | 'hold'>): SocketName {
  if (eq.slot === 'mainhand') return 'grip.R';
  if (eq.slot === 'offhand') return eq.hold === 'shield' ? 'shield' : 'grip.L';
  return eq.slot;
}

/** One bone that a worn piece attaches to, with the bone-local transform (three.js TRS). */
export interface EquipAttach {
  readonly bone: string;
  readonly position: Vec3;
  /** [x, y, z, w]. */
  readonly quaternion: readonly [number, number, number, number];
  /** Uniform 1 / fitScale; negative x on a mirrored copy. */
  readonly scale: Vec3;
  /** `+x`: show only the part of the piece where x >= 0 in the asset frame (one of a pair). */
  readonly half: '+x' | null;
}

/** The `forgeEquip` record in the GLB root extras and in stats.json. */
export interface ResolvedEquip {
  readonly slot: EquipSlot;
  readonly socket: SocketName;
  readonly fitScale: number;
  readonly hides: readonly BaseLayer[];
  /** What the piece does to the hair (the base's or a hair style's): the composer shows that form. */
  readonly hair: 'full' | 'capped' | 'tucked' | 'hidden';
  readonly displayOnly: readonly string[];
  readonly twoHanded: boolean;
  readonly attach: readonly EquipAttach[];
}

const SLOTS: readonly EquipSlot[] = ['hair', 'head', 'chest', 'shoulders', 'back', 'hands', 'waist', 'feet', 'mainhand', 'offhand'];

/** Check a declaration against the fit contract. `bodies`: the asset's body names. Throws on the first error. */
export function validateEquip(eq: EquipDeclaration, bodies: readonly string[], table: SocketTable = CHIBI_SOCKET_TABLE): void {
  const where = `equip (slot '${eq.slot}')`;
  if (!SLOTS.includes(eq.slot)) throw new Error(`equip: unknown slot '${eq.slot}'. Slots: ${SLOTS.join(', ')}.`);
  if (eq.hold !== undefined) {
    if (eq.slot !== 'mainhand' && eq.slot !== 'offhand') throw new Error(`${where}: 'hold' is only for mainhand and offhand.`);
    if (eq.hold === 'shield' && eq.slot !== 'offhand') throw new Error(`${where}: a shield is held in the offhand.`);
  }
  // Every table (the chibi table and a loaded one, which `checkSocketTable` checked) has every socket.
  const socket: Socket = table.sockets[socketOf(eq)]!;
  const f = eq.fitScale ?? 1;
  if (!socket.scales.some((s) => Math.abs(s - f) <= s * 0.005))
    throw new Error(`${where}: fitScale ${f} is not in the fit contract. Allowed: ${socket.scales.map((s) => +s.toFixed(4)).join(', ')}.`);
  for (const v of [eq.origin, eq.rotate, eq.offset])
    if (v !== undefined && (v.length !== 3 || v.some((n) => !Number.isFinite(n)))) throw new Error(`${where}: origin, rotate, and offset take three numbers.`);
  for (const h of eq.hides ?? [])
    if (!(socket.hides as readonly string[]).includes(h))
      throw new Error(`${where}: cannot hide '${h}'. This slot hides: ${socket.hides.join(', ') || 'nothing'}.`);
  if (eq.twoHanded && eq.slot !== 'mainhand') throw new Error(`${where}: only a mainhand piece is two-handed.`);
  if (eq.fullHair && eq.slot !== 'head') throw new Error(`${where}: only a head piece keeps the full hair.`);
  if (eq.fullHair && (eq.hides ?? []).includes('hair')) throw new Error(`${where}: a piece that hides the hair cannot keep the full hair.`);
  if (eq.tuckHair && eq.slot !== 'head') throw new Error(`${where}: only a head piece tucks the hair.`);
  if (eq.tuckHair && (eq.fullHair || (eq.hides ?? []).includes('hair'))) throw new Error(`${where}: a piece that tucks the hair cannot also keep or hide it.`);
  if (eq.frame !== undefined && eq.frame !== 'socket' && eq.frame !== 'body') throw new Error(`${where}: frame is 'socket' or 'body'.`);
  for (const name of eq.displayOnly ?? [])
    if (!bodies.includes(name)) throw new Error(`${where}: displayOnly names '${name}', which is not a body. Bodies: ${bodies.join(', ')}.`);
  if (bodies.length > 0 && bodies.every((b) => (eq.displayOnly ?? []).includes(b))) throw new Error(`${where}: every body is displayOnly.`);
}

const turnMatrix = (turns: readonly Turn[]): THREE.Matrix4 => {
  const m = new THREE.Matrix4();
  // Each turn applies after the ones before it (about the fixed axes), so it multiplies on the left.
  for (const [axis, deg] of turns) {
    const r = deg * THREE.MathUtils.DEG2RAD;
    m.premultiply(axis === 'x' ? new THREE.Matrix4().makeRotationX(r) : axis === 'y' ? new THREE.Matrix4().makeRotationY(r) : new THREE.Matrix4().makeRotationZ(r));
  }
  return m;
};

/**
 * The worn transforms of a piece: asset frame (display meters) to the character frame (worn
 * meters) in the rest pose, one per bone. The second one, on a mirrored socket, is the mirror of
 * the first across x = 0 (a negative determinant).
 */
export function wornMatrices(eq: EquipDeclaration, table: SocketTable = CHIBI_SOCKET_TABLE): { bone: string; matrix: THREE.Matrix4; half: '+x' | null }[] {
  const socket: Socket = table.sockets[socketOf(eq)]!;
  const f = eq.fitScale ?? 1;
  const [ox, oy, oz] = eq.origin ?? [0, 0, 0];
  const [rx, ry, rz] = eq.rotate ?? [0, 0, 0];
  const [dx, dy, dz] = eq.offset ?? [0, 0, 0];
  const w = new THREE.Matrix4()
    .makeTranslation(...socket.at)
    .multiply(turnMatrix(eq.frame === 'body' ? [] : socket.turns))
    .multiply(new THREE.Matrix4().makeTranslation(dx, dy, dz))
    .multiply(new THREE.Matrix4().makeScale(1 / f, 1 / f, 1 / f))
    .multiply(turnMatrix([['x', rx], ['y', ry], ['z', rz]]).invert())
    .multiply(new THREE.Matrix4().makeTranslation(-ox, -oy, -oz));
  const half: '+x' | null = socket.mirror === 'pair' ? '+x' : null;
  const out = [{ bone: socket.bone, matrix: w, half }];
  if (socket.mirror) out.push({ bone: socket.bone.replace(/\.L$/, '.R'), matrix: new THREE.Matrix4().makeScale(-1, 1, 1).multiply(w), half });
  return out;
}

/** The rest position of a socket bone (the `.R` bones are the mirrors of the `.L` ones). */
export function jointOf(bone: string, table: SocketTable = CHIBI_SOCKET_TABLE): Vec3 {
  const joints = table.joints;
  const left = joints[bone] ?? (bone.endsWith('.R') ? joints[bone.replace(/\.R$/, '.L')] : undefined);
  if (!left) throw new Error(`No joint position for bone '${bone}'.`);
  return joints[bone] ? left : mirrorX(left);
}

const r6 = (v: number) => Math.round(v * 1e6) / 1e6 + 0;

/** Resolve a declaration into the record for the GLB extras: one bone-local transform per bone. */
export function resolveEquip(eq: EquipDeclaration, table: SocketTable = CHIBI_SOCKET_TABLE): ResolvedEquip {
  const attach = wornMatrices(eq, table).map(({ bone, matrix, half }) => {
    const [jx, jy, jz] = jointOf(bone, table);
    const local = new THREE.Matrix4().makeTranslation(-jx, -jy, -jz).multiply(matrix);
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    local.decompose(p, q, s);
    return {
      bone,
      position: [r6(p.x), r6(p.y), r6(p.z)] as Vec3,
      quaternion: [r6(q.x), r6(q.y), r6(q.z), r6(q.w)] as const,
      scale: [r6(s.x), r6(s.y), r6(s.z)] as Vec3,
      half,
    };
  });
  return {
    slot: eq.slot,
    socket: socketOf(eq),
    fitScale: eq.fitScale ?? 1,
    hides: [...(eq.hides ?? [])],
    hair: hairOf(eq),
    displayOnly: [...(eq.displayOnly ?? [])],
    twoHanded: eq.twoHanded ?? false,
    attach,
  };
}

// ---------------------------------------------------------------- wearing pieces on a base

export interface WornPiece {
  readonly name: string;
  readonly def: AssetDefinition;
}

const toHex = (c: Rgb): string => {
  const s = (v: number) => {
    const x = Math.max(0, Math.min(1, v));
    const e = x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
    return Math.round(e * 255).toString(16).padStart(2, '0');
  };
  return `#${s(c[0])}${s(c[1])}${s(c[2])}`;
};

/**
 * A base (the avatar) wearing equipment pieces, as one rigged asset: for the fit check, the clip
 * clearance check, and review renders (`forge render avatar-base --wear iron-helmet,short-sword`).
 * Every piece body is posed with its worn transform and bound rigidly to its bone; a mirrored slot
 * adds the mirrored copy on the `.R` bone. Base bodies that a piece hides are left out. A piece's
 * color slots take their default colors (the base keeps its own slots).
 */
export function wearAsset(base: AssetDefinition, pieces: readonly WornPiece[], table: SocketTable = CHIBI_SOCKET_TABLE): AssetDefinition {
  const missing = pieces.filter((p) => !p.def.equip);
  if (missing.length > 0) throw new Error(`No equip block in: ${missing.map((p) => p.name).join(', ')}.`);
  const hidden = new Set(pieces.flatMap((p) => p.def.equip!.hides ?? []));
  const worn = { capHair: capsHair(pieces), tuckHair: tucksHair(pieces) };
  const def: AssetDefinition = {
    name: [base.name, ...pieces.map((p) => p.name)].join('+'),
    ...(base.detail !== undefined ? { detail: base.detail } : {}),
    ...(base.skinBlend !== undefined ? { skinBlend: base.skinBlend } : {}),
    ...(base.texture !== undefined ? { texture: base.texture } : {}),
    ...(base.variants ? { variants: base.variants } : {}),
    ...(base.presets ? { presets: base.presets } : {}),
    async build(k) {
      await base.build({ ...k, worn, body: (name, shape, options) => (hidden.has(name as BaseLayer) ? undefined : k.body(name, shape, options)) });
      for (const piece of pieces) await wearPiece(k, piece, worn, table);
    },
  };
  return def;
}

/** The asset built in a worn state (`k.worn`): the avatar pack builds the capped hair this way. */
export function wornAs(def: AssetDefinition, worn: NonNullable<AssetContext['worn']>): AssetDefinition {
  return { ...def, build: (k) => def.build({ ...k, worn }) };
}

/**
 * What a piece does to the hair: a head piece hides it, caps it (the default), tucks it
 * (`tuckHair`), or keeps it full (`fullHair`).
 */
export function hairOf(eq: EquipDeclaration): ResolvedEquip['hair'] {
  if ((eq.hides ?? []).includes('hair')) return 'hidden';
  if (eq.slot !== 'head' || eq.fullHair) return 'full';
  return eq.tuckHair ? 'tucked' : 'capped';
}

/**
 * A worn head piece that keeps the hair caps it unless it declares `fullHair`: the hair (the
 * base's, or a worn hair style's) builds its capped form, a thin cap above the cap line and the
 * style's low locks, so it stays under the brim. A piece that tucks the hair also caps it.
 */
export function capsHair(pieces: readonly WornPiece[]): boolean {
  return pieces.some((p) => p.def.equip !== undefined && (hairOf(p.def.equip) === 'capped' || hairOf(p.def.equip) === 'tucked'));
}

/** A worn head piece that tucks the hair: the hair builds its tucked form, the cap without locks. */
export function tucksHair(pieces: readonly WornPiece[]): boolean {
  return pieces.some((p) => p.def.equip !== undefined && hairOf(p.def.equip) === 'tucked');
}

async function wearPiece(k: AssetContext, piece: WornPiece, wear: AssetContext['worn'], table: SocketTable): Promise<void> {
  const eq = piece.def.equip!;
  const f = eq.fitScale ?? 1;
  const skip = new Set(eq.displayOnly ?? []);
  const worn = wornMatrices(eq, table);
  const slotColor = (slot: string): Rgb => {
    const options = piece.def.variants?.[slot];
    const first = options ? Object.values(options)[0] : undefined;
    if (first === undefined) throw new Error(`${piece.name}: no color slot '${slot}'.`);
    return rgb(first);
  };
  const tint = ((slot: string, arg: number | { readonly color: string; readonly follow: number } = 0) => {
    if (typeof arg === 'object') return arg.color;
    const c = slotColor(slot);
    return toHex(arg >= 0 ? mixRgb(c, [1, 1, 1], arg) : mixRgb(c, [0, 0, 0], -arg));
  }) as AssetContext['tint'];
  const context = (frame: THREE.Matrix4): AssetContext => ({
    body(name, shape, options = {}) {
      if (skip.has(name)) return;
      const local = shape.transform(frame.elements);
      for (const [i, { bone, matrix, half }] of worn.entries()) {
        const cut = half ? local.intersect(halfSpace([-1, 0, 0], 0)) : local;
        const shape = cut.transform(matrix.elements);
        k.body(`${piece.name}:${name}${i > 0 ? '.R' : ''}`, shape, wornOptions(piece.def, options, f, bone, matrix, shape));
      }
    },
    add() {
      throw new Error(`${piece.name}: k.add is not supported in a worn piece.`);
    },
    group(_name, options, fn) {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(...(options.at ?? [0, 0, 0])),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...((options.rotate ?? [0, 0, 0]).map((d) => d * THREE.MathUtils.DEG2RAD) as unknown as Vec3))),
        new THREE.Vector3(1, 1, 1),
      );
      fn(context(frame.clone().multiply(m)));
    },
    skeleton() {
      throw new Error(`${piece.name}: an equipment piece has no skeleton.`);
    },
    animation() {
      throw new Error(`${piece.name}: an equipment piece has no clips.`);
    },
    tint,
    ...(wear ? { worn: wear } : {}),
  });
  await piece.def.build(context(new THREE.Matrix4()));
}

/** The largest side of a shape's bounds (meters). */
function wornExtent(shape: Sdf): number {
  const b = shape.bounds;
  return Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]);
}

/** Body options of a worn piece body: sizes in meters shrink with the fit scale; a bump follows the piece. */
function wornOptions(def: AssetDefinition, o: BodyOptions, f: number, bone: string, matrix: THREE.Matrix4, shape: Sdf): BodyOptions {
  const { bump, ...rest } = o;
  const inv = matrix.clone().invert();
  const p = new THREE.Vector3();
  return {
    ...rest,
    bone,
    // The worn piece is smaller, so it needs finer cells; 3 mm keeps the review builds quick, and
    // loose shape bounds (turned boxes grow) keep the grid under about 380 cells a side.
    detail: Math.max(0.003, (o.detail ?? def.detail ?? 0.006) / f, wornExtent(shape) / 380),
    ...(o.maxError !== undefined ? { maxError: o.maxError / f } : {}),
    ...(bump ? { bump: (x: number, y: number, z: number) => bump(...p.set(x, y, z).applyMatrix4(inv).toArray()) / f } : {}),
  };
}

export type { Sdf };
