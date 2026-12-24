import { collectBodies } from '../../src/asset.js';
import type { AssetDefinition } from '../../src/asset.js';

// The port check `portParity` (Phase 3 Task 4, spec FR-7, strategy section 6.7). It compares a Chibi
// Quest source with its Riven Lands port and lists each difference as one line of text. The Red role
// writes this file, so the rules of the check do not adapt to the Green work.
//
// What it compares (spec FR-7):
//   - the body names, and the rigid bone of each body (the `bone` option of `k.body`);
//   - the bone names and the parent of each bone;
//   - the clip names and the loop flag of each clip (`loop` defaults to true);
//   - the slot names, the option names of each slot in order (the first option is the default), and
//     the preset names with the pick of each preset;
//   - the `equip` slot and hold, and whether the `equip` block exists.
// It does not compare sizes, joints, colors, fit scale, or meshes: a port builds those anew.
//
// Each allowed difference is listed in the test that calls it (the `allowed` argument). A listed item
// that matches no difference, and a repeated item, are differences themselves, so a list cannot
// grow silently. Bodies made with `k.add` (hand-built three.js objects) are not bodies of this
// check: they carry no rigid bone and no skin tag.

/** The differences that the caller accepts. Each entry must match one real difference. */
export interface PortAllowed {
  /** Bodies of the Chibi Quest source that the port omits. */
  readonly omitBodies?: readonly string[];
  /** Bodies of the port that the Chibi Quest source lacks. */
  readonly extraBodies?: readonly string[];
  /** Bodies whose rigid bone differs. */
  readonly rigid?: readonly string[];
  /** Bones of the Chibi Quest source that the port omits. */
  readonly omitBones?: readonly string[];
  /** Bones of the port that the Chibi Quest source lacks. */
  readonly extraBones?: readonly string[];
  /** Clips of the Chibi Quest source that the port omits. */
  readonly omitClips?: readonly string[];
  /** Clips of the port that the Chibi Quest source lacks. */
  readonly extraClips?: readonly string[];
  /** Chibi Quest slot name to Riven slot name, for a slot that the port renames. */
  readonly slotMap?: Readonly<Record<string, string>>;
}

/** The size of each compared group, counted on the Chibi Quest source. */
export interface PortCompared {
  readonly bodies: number;
  readonly bones: number;
  readonly clips: number;
  readonly slots: number;
  readonly options: number;
  readonly presets: number;
}

export interface PortParityResult {
  /** One line of text for each difference, sorted. An empty list means the port matches. */
  readonly differences: readonly string[];
  readonly compared: PortCompared;
}

interface Facts {
  readonly hasSkeleton: boolean;
  readonly bodies: ReadonlyMap<string, string | undefined>;
  readonly bones: ReadonlyMap<string, string | undefined>;
  readonly clips: ReadonlyMap<string, boolean>;
  /** Slot name to the option names in declaration order. */
  readonly slots: ReadonlyMap<string, readonly string[]>;
  readonly presets: ReadonlyMap<string, ReadonlyMap<string, string>>;
  readonly equipSlot: string | undefined;
  /** How a hand slot holds the piece; an omitted `hold` is `grip`. */
  readonly equipHold: string;
  readonly hasEquip: boolean;
}

async function factsOf(def: AssetDefinition): Promise<Facts> {
  const collected = await collectBodies(def);
  const bodies = new Map<string, string | undefined>();
  for (const body of collected.pending) bodies.set(body.name, body.options.bone);
  const bones = new Map<string, string | undefined>();
  for (const [name, bone] of Object.entries(collected.skeleton ?? {})) bones.set(name, bone.parent);
  const clips = new Map<string, boolean>();
  for (const [name, clip] of collected.animations) clips.set(name, clip.loop ?? true);
  const slots = new Map<string, readonly string[]>();
  for (const [name, options] of Object.entries(def.variants ?? {})) slots.set(name, Object.keys(options));
  const presets = new Map<string, ReadonlyMap<string, string>>();
  for (const [name, picks] of Object.entries(def.presets ?? {})) presets.set(name, new Map(Object.entries(picks)));
  return {
    hasSkeleton: collected.skeleton !== null,
    bodies,
    bones,
    clips,
    slots,
    presets,
    equipSlot: def.equip?.slot,
    equipHold: def.equip?.hold ?? 'grip',
    hasEquip: def.equip !== undefined,
  };
}

/** Compare two key sets: each key on one side only is a difference, unless the allowance lists it. */
function compareNames(
  kind: string,
  chibi: Iterable<string>,
  riven: Iterable<string>,
  omit: Allowance,
  extra: Allowance,
  lines: string[],
): string[] {
  const chibiSet = new Set(chibi);
  const rivenSet = new Set(riven);
  const both: string[] = [];
  for (const name of chibiSet) {
    if (rivenSet.has(name)) both.push(name);
    else if (!omit.use(name)) lines.push(`${kind} '${name}' is missing in the port`);
  }
  for (const name of rivenSet) if (!chibiSet.has(name) && !extra.use(name)) lines.push(`${kind} '${name}' is extra in the port`);
  return both;
}

/** A list of allowed names. `use` marks a name as matched. `unused` and `repeated` feed the check of the list itself. */
class Allowance {
  private readonly used = new Set<string>();
  private readonly seen = new Set<string>();
  private readonly repeats = new Set<string>();
  constructor(
    private readonly label: string,
    private readonly names: readonly string[] = [],
  ) {
    for (const name of names) {
      if (this.seen.has(name)) this.repeats.add(name);
      this.seen.add(name);
    }
  }
  use(name: string): boolean {
    if (!this.seen.has(name)) return false;
    this.used.add(name);
    return true;
  }
  problems(): string[] {
    const lines: string[] = [];
    for (const name of this.repeats) lines.push(`allowance ${this.label} '${name}' is repeated`);
    for (const name of this.seen) if (!this.used.has(name)) lines.push(`allowance ${this.label} '${name}' matches no difference`);
    return lines;
  }
}

/**
 * Compare a Chibi Quest source with its Riven Lands port. The result lists each difference that no
 * allowance names, each unused allowance, and each repeated allowance.
 */
export async function portParity(chibiDef: AssetDefinition, rivenDef: AssetDefinition, allowed: PortAllowed = {}): Promise<PortParityResult> {
  const [chibi, riven] = await Promise.all([factsOf(chibiDef), factsOf(rivenDef)]);
  const lines: string[] = [];
  const omitBodies = new Allowance('omitBodies', allowed.omitBodies);
  const extraBodies = new Allowance('extraBodies', allowed.extraBodies);
  const rigid = new Allowance('rigid', allowed.rigid);
  const omitBones = new Allowance('omitBones', allowed.omitBones);
  const extraBones = new Allowance('extraBones', allowed.extraBones);
  const omitClips = new Allowance('omitClips', allowed.omitClips);
  const extraClips = new Allowance('extraClips', allowed.extraClips);
  const slotMapKeys = Object.keys(allowed.slotMap ?? {});
  const slotMapUsed = new Set<string>();

  // Bodies and the rigid bone of each body.
  for (const name of compareNames('body', chibi.bodies.keys(), riven.bodies.keys(), omitBodies, extraBodies, lines)) {
    const was = chibi.bodies.get(name);
    const now = riven.bodies.get(name);
    if (was !== now && !rigid.use(name)) lines.push(`body '${name}' rigid bone is '${now ?? '(none)'}' in the port and '${was ?? '(none)'}' in the source`);
  }

  // Bones and the parent of each bone.
  if (chibi.hasSkeleton !== riven.hasSkeleton) lines.push(chibi.hasSkeleton ? 'skeleton is missing in the port' : 'skeleton is extra in the port');
  for (const name of compareNames('bone', chibi.bones.keys(), riven.bones.keys(), omitBones, extraBones, lines)) {
    const was = chibi.bones.get(name);
    const now = riven.bones.get(name);
    if (was !== now) lines.push(`bone '${name}' parent is '${now ?? '(none)'}' in the port and '${was ?? '(none)'}' in the source`);
  }

  // Clips and the loop flag of each clip.
  for (const name of compareNames('clip', chibi.clips.keys(), riven.clips.keys(), omitClips, extraClips, lines)) {
    const was = chibi.clips.get(name);
    const now = riven.clips.get(name);
    if (was !== now) lines.push(`clip '${name}' loop flag is ${now} in the port and ${was} in the source`);
  }

  // Slots, mapped by the slot map, and the options of each slot in order.
  const mapped = (slot: string): string => {
    const target = allowed.slotMap?.[slot];
    if (target === undefined) return slot;
    slotMapUsed.add(slot);
    return target;
  };
  const slotPairs = new Map<string, string>();
  for (const slot of chibi.slots.keys()) slotPairs.set(slot, mapped(slot));
  const claimed = new Set(slotPairs.values());
  for (const [slot, target] of slotPairs) {
    if (!riven.slots.has(target)) lines.push(`slot '${slot}' is missing in the port${target === slot ? '' : ` (mapped to '${target}')`}`);
  }
  for (const slot of riven.slots.keys()) if (!claimed.has(slot)) lines.push(`slot '${slot}' is extra in the port`);
  for (const [slot, target] of slotPairs) {
    const was = chibi.slots.get(slot)!;
    const now = riven.slots.get(target);
    if (!now) continue;
    for (const option of was) if (!now.includes(option)) lines.push(`slot '${slot}' option '${option}' is missing in the port`);
    for (const option of now) if (!was.includes(option)) lines.push(`slot '${slot}' option '${option}' is extra in the port`);
    const sameSet = was.length === now.length && was.every((option) => now.includes(option));
    if (sameSet && was.join('\u0000') !== now.join('\u0000')) lines.push(`slot '${slot}' option order is ${now.join(', ')} in the port and ${was.join(', ')} in the source`);
    if (was[0] !== undefined && now[0] !== undefined && was[0] !== now[0]) lines.push(`slot '${slot}' default option is '${now[0]}' in the port and '${was[0]}' in the source`);
  }
  for (const key of slotMapKeys) if (!slotMapUsed.has(key)) lines.push(`allowance slotMap '${key}' matches no difference`);
  for (const [key, target] of Object.entries(allowed.slotMap ?? {})) {
    if (key === target) lines.push(`allowance slotMap '${key}' matches no difference`);
  }

  // Presets and the pick of each preset, on the mapped slot names.
  const slotName = (slot: string): string => allowed.slotMap?.[slot] ?? slot;
  for (const name of compareNames('preset', chibi.presets.keys(), riven.presets.keys(), new Allowance('preset'), new Allowance('preset'), lines)) {
    const was = new Map([...chibi.presets.get(name)!].map(([slot, pick]) => [slotName(slot), pick] as const));
    const now = riven.presets.get(name)!;
    for (const slot of new Set([...was.keys(), ...now.keys()])) {
      if (was.get(slot) !== now.get(slot))
        lines.push(`preset '${name}' slot '${slot}' pick is '${now.get(slot) ?? '(none)'}' in the port and '${was.get(slot) ?? '(none)'}' in the source`);
    }
  }

  // The equip block and its slot.
  if (chibi.hasEquip !== riven.hasEquip) lines.push(chibi.hasEquip ? 'equip block is missing in the port' : 'equip block is extra in the port');
  else {
    if (chibi.equipSlot !== riven.equipSlot) lines.push(`equip slot is '${riven.equipSlot}' in the port and '${chibi.equipSlot}' in the source`);
    if (chibi.equipHold !== riven.equipHold) lines.push(`equip hold is '${riven.equipHold}' in the port and '${chibi.equipHold}' in the source`);
  }

  // The lists themselves: a repeated or an unused item is a difference.
  for (const allowance of [omitBodies, extraBodies, rigid, omitBones, extraBones, omitClips, extraClips]) lines.push(...allowance.problems());

  const optionCount = [...chibi.slots.values()].reduce((sum, options) => sum + options.length, 0);
  return {
    differences: [...new Set(lines)].sort(),
    compared: {
      bodies: chibi.bodies.size,
      bones: chibi.bones.size,
      clips: chibi.clips.size,
      slots: chibi.slots.size,
      options: optionCount,
      presets: chibi.presets.size,
    },
  };
}
