import type { PortAllowed } from './port-parity.js';

// The accepted differences of the Phase 4 ports (strategy section 7.2, rules J1 to J3). Each list is
// a `portParity` allowance (`tests/helpers/port-parity.ts`). The Red role writes this file, so the
// lists do not adapt to the Green work.
//
// Owner status. The five knight exceptions are the proposal of spec FR-8. The owner has not
// answered. The orchestrator accepted them as written, as an owner-pending default. The default is
// not an owner decision. An owner reversal changes this file and `tests/riven-knight.test.ts` in a
// new Red commit: a rejected item leaves this list and its line list below, and an added item joins
// both with a new row.

/** The identity of each knight exception, in the order of spec FR-8. */
export type KnightExceptionId = 'E1' | 'E2' | 'E3' | 'E4' | 'E5';

/** The `PortAllowed` key that carries each exception. */
export const EXCEPTION_KEYS: Readonly<Record<KnightExceptionId, keyof PortAllowed>> = {
  E1: 'omitBones',
  E2: 'extraBones',
  E3: 'extraClips',
  E4: 'rigid',
  E5: 'slotMap',
};

/**
 * The five knight exceptions, in one list.
 *  E1 omit the bone `plume`: the kind calls `k.skeleton` once, so a kind user cannot add a bone.
 *  E2 add the bones `knife.L` and `knife.R`: the kind gives each hand a grip bone.
 *  E3 add the clips `rest`, `cheer`, and `cast`: the kind gives every user these clips.
 *  E4 bind the `feathers` body to `head` and not to `plume`.
 *  E5 rename the slot `clothing` to `cloth`: the kind needs the slot `cloth`.
 */
export const KNIGHT_EXCEPTIONS: PortAllowed = {
  omitBones: ['plume'],
  extraBones: ['knife.L', 'knife.R'],
  extraClips: ['rest', 'cheer', 'cast'],
  rigid: ['feathers'],
  slotMap: { clothing: 'cloth' },
};

/** The goblin warrior has no exception: the port keeps every name. */
export const GOBLIN_EXCEPTIONS: PortAllowed = {};

const sorted = (lines: readonly string[]): readonly string[] => [...lines].sort();

/**
 * The exact `portParity` lines that a port shows when its exception is missing from the list and
 * every other exception stays. The picks of the chibi knight presets are royal `blue`, warden
 * `green`, and champion `red` in the slot `clothing`.
 */
export const EXCEPTION_LINES: Readonly<Record<KnightExceptionId, readonly string[]>> = {
  E1: sorted(["bone 'plume' is missing in the port"]),
  E2: sorted(["bone 'knife.L' is extra in the port", "bone 'knife.R' is extra in the port"]),
  E3: sorted(["clip 'rest' is extra in the port", "clip 'cheer' is extra in the port", "clip 'cast' is extra in the port"]),
  E4: sorted(["body 'feathers' rigid bone is 'head' in the port and 'plume' in the source"]),
  E5: sorted([
    "slot 'clothing' is missing in the port",
    "slot 'cloth' is extra in the port",
    "preset 'royal' slot 'clothing' pick is '(none)' in the port and 'blue' in the source",
    "preset 'royal' slot 'cloth' pick is 'blue' in the port and '(none)' in the source",
    "preset 'warden' slot 'clothing' pick is '(none)' in the port and 'green' in the source",
    "preset 'warden' slot 'cloth' pick is 'green' in the port and '(none)' in the source",
    "preset 'champion' slot 'clothing' pick is '(none)' in the port and 'red' in the source",
    "preset 'champion' slot 'cloth' pick is 'red' in the port and '(none)' in the source",
  ]),
};

/** The knight list without one exception (the other four stay). */
export function withoutException(id: KnightExceptionId): PortAllowed {
  const drop = EXCEPTION_KEYS[id];
  return Object.fromEntries(Object.entries(KNIGHT_EXCEPTIONS).filter(([key]) => key !== drop)) as PortAllowed;
}

/** The knight list with one exception only. */
export function onlyException(id: KnightExceptionId): PortAllowed {
  const keep = EXCEPTION_KEYS[id];
  return Object.fromEntries(Object.entries(KNIGHT_EXCEPTIONS).filter(([key]) => key === keep)) as PortAllowed;
}
