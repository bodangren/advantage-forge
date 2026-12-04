/**
 * The Paladin's Twin Soul cartridge manifest (section 2.1 of docs/apk3d-cartridge.md).
 *
 * `inputMode` is 'practice': the evidence needs the input id and level. The core also accepts the
 * APK `VocabularyInput`, so the APK port can switch this to 'sentence'. The 3D and 2D views use
 * the chapel scene of the picked look (view/scene.ts) and the student's avatar as the paladin.
 */
import {
  APK3D_CAPABILITIES,
  CARTRIDGE_3D_RUNTIME_API_VERSION,
  validateCartridge3DManifest,
} from '../../apk3d/contracts/index.js';

/** The 2D clips of the student's avatar, the three shade kinds, the bolt, and the free soul. */
export const AVATAR_CLIPS_2D = ['idle', 'cast', 'cheer', 'hit'] as const;
export const SHADE_CLIPS_2D = ['idle', 'hit', 'death'] as const;
const SHADE_KINDS_2D = ['specter', 'wraith', 'ghost'] as const;

/** Every 2D file the game uses: the baked chapel, the avatar, the shades, the bolt, and the soul. */
export const FILES_2D: readonly string[] = [
  'background.paladins-twin-soul',
  ...AVATAR_CLIPS_2D.map((c) => `avatar-base.${c}`),
  ...SHADE_KINDS_2D.flatMap((kind) => SHADE_CLIPS_2D.map((c) => `${kind}.${c}`)),
  'bolt.fly',
  'soul.float',
];

/** The models the 3D view loads, by Forge asset name: the chapel set (view/scene.ts), the shades, and the avatar. */
export const MODELS_3D: readonly string[] = [
  'altar',
  'arch',
  'avatar-base',
  'bolt',
  'candle-cluster',
  'floor',
  'ghost',
  'pillar',
  'soul',
  'specter',
  'stained-glass-window',
  'torch-sconce',
  'wall',
  'wraith',
];

export const manifest = validateCartridge3DManifest({
  id: 'paladins-twin-soul',
  title: 'Paladin’s Twin Soul',
  description: 'Find the shade that holds the matching word and free the paladin’s twin soul.',
  runtimeApiVersion: CARTRIDGE_3D_RUNTIME_API_VERSION,
  renderers: ['three', 'phaser'],
  inputMode: 'practice',
  simulation: 'turn',
  orientation: 'any',
  levels: ['Pre-A1', 'A0', 'A0+', 'A1'],
  needs: { vocabulary: 4 },
  requiredAssetBindings: [...FILES_2D],
  requiredModelBindings: [...MODELS_3D],
  packs: ['chapel', 'dungeon-monsters', 'missile-defense', 'potion-shop', 'sunken-vault'],
  capabilities: [...APK3D_CAPABILITIES],
  device: {},
  budget: { firstLoadBytes: 4_000_000, totalBytes: 6_000_000 },
  briefingKey: 'paladinsTwinSoul.briefing',
});
