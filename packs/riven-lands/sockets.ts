import { BASE_JOINTS, SOCKETS, type SocketTable } from '../../src/equip.js';
import type { Vec3 } from '../../src/sdf/core.js';
import { RIVEN } from './assets/parts/humanoid-kind.js';

/**
 * The socket table of the Riven Lands pack (spec FR-4). The joints come from `RIVEN`, the
 * proportions of the Riven base, so a change of the base moves the table. Most socket points come
 * from the same measures as the rows of `packs/riven-lands/fit.md`: the head center, the torso hem
 * and neck opening, the shoulder, the wrist, the narrowest torso row between the hip and the chest,
 * the ankle, and the grip. The shield point is the wrist plus 1.6 times the chibi offset, within
 * 5 mm. The turns, the mirror, and the hides stay the chibi socket's, because the part frames of
 * `docs/equipment-parts.md` are the same in both packs. The scales are the Riven fit list of FR-4.
 */

const pt = (x: number, y: number, z: number): Vec3 => [x, y, z];
const copy = (v: Vec3): Vec3 => [v[0], v[1], v[2]];
const profile = RIVEN.torso.profile;
const hem = profile[profile.length - 1]![1];
const neck = profile[0]![1];
const band = profile.filter(([, y]) => y >= RIVEN.hip[1] && y <= RIVEN.bones.chest[1]);
const waist = band.reduce((best, row) => (row[0] < best[0] ? row : best));
const chibiShield = SOCKETS.shield.at.map((v, i) => v - BASE_JOINTS['hand.L']![i]!);
const shield = pt(RIVEN.wrist[0] + 1.6 * chibiShield[0]!, RIVEN.wrist[1] + 1.6 * chibiShield[1]!, RIVEN.wrist[2] + 1.6 * chibiShield[2]!);
const SCALES = { one: [1], armor: [1.25, 1], hand: [1, 1 / 0.72] };

const table: SocketTable = {
  joints: {
    hips: copy(RIVEN.bones.hips),
    chest: copy(RIVEN.bones.chest),
    head: copy(RIVEN.bones.head),
    cloak: copy(RIVEN.bones.cloak),
    'upperarm.L': copy(RIVEN.shoulder),
    'forearm.L': copy(RIVEN.elbow),
    'hand.L': copy(RIVEN.wrist),
    'knife.L': copy(RIVEN.grip),
    'shin.L': copy(RIVEN.knee),
  },
  sockets: {
    hair: { ...SOCKETS.hair, at: pt(0, RIVEN.headY, 0), scales: SCALES.one },
    head: { ...SOCKETS.head, at: pt(0, RIVEN.headY, 0), scales: SCALES.one },
    chest: { ...SOCKETS.chest, at: pt(0, hem, 0), scales: SCALES.armor },
    shoulders: { ...SOCKETS.shoulders, at: copy(RIVEN.shoulder), scales: SCALES.armor },
    back: { ...SOCKETS.back, at: pt(0, neck, 0), scales: SCALES.armor },
    hands: { ...SOCKETS.hands, at: copy(RIVEN.wrist), scales: SCALES.armor },
    waist: { ...SOCKETS.waist, at: pt(0, waist[1], 0), scales: SCALES.armor },
    feet: { ...SOCKETS.feet, at: copy(RIVEN.ankle), scales: SCALES.armor },
    'grip.R': { ...SOCKETS['grip.R'], at: pt(-RIVEN.grip[0], RIVEN.grip[1], RIVEN.grip[2]), scales: SCALES.hand },
    'grip.L': { ...SOCKETS['grip.L'], at: copy(RIVEN.grip), scales: SCALES.hand },
    shield: { ...SOCKETS.shield, at: shield, scales: SCALES.hand },
  },
};

export default table;
