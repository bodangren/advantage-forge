/**
 * The Magic Defense cartridge manifest (section 2.1 of docs/apk3d-cartridge.md).
 *
 * `inputMode` is 'practice': the evidence needs the input id and level. The core also accepts the
 * APK `VocabularyInput`. The game has its own scene, the picked look "c2": four castles on a grass
 * plain, a far ridge, skeleton mages, fireball missiles, and the student's avatar. The models are
 * the `SCENE_MODELS` of `view/scene.ts`; the 2D files are the sprites and the baked background of
 * the same scene (`view2d/`).
 */
import { APK3D_CAPABILITIES, CARTRIDGE_3D_RUNTIME_API_VERSION, validateCartridge3DManifest } from '../../apk3d/contracts/index.js';

/** The clips the 2D view plays: the avatar casts, the skeleton mage throws, is hit, and falls; the fireball flies. */
export const AVATAR_CLIPS_2D = ['idle', 'cast'] as const;
export const MAGE_CLIPS_2D = ['idle', 'attack', 'hit', 'death'] as const;
export const PROPS_2D = ['rampart', 'hill-slope', 'grass-ground'] as const;

/** Every 2D file the game uses: the baked background, the three prop stills, and the sprite clips. */
export const FILES_2D: readonly string[] = [
  'background.magic-defense',
  ...PROPS_2D.map((p) => `prop.${p}`),
  'fireball.fly',
  ...AVATAR_CLIPS_2D.map((c) => `avatar-base.${c}`),
  ...MAGE_CLIPS_2D.map((c) => `skeleton-mage.${c}`),
];

/** The models the 3D view loads, by Forge asset name (the `SCENE_MODELS` of the scene; the student's avatar loads on top). */
export const MODELS_3D: readonly string[] = ['avatar-base', 'fireball', 'grass-ground', 'hill-slope', 'rampart', 'skeleton-mage'];

export const manifest = validateCartridge3DManifest({
  id: 'magic-defense',
  title: 'Magic Defense',
  description: 'A missile shows a meaning: cast the right English word to break it before it hits the castle.',
  runtimeApiVersion: CARTRIDGE_3D_RUNTIME_API_VERSION,
  renderers: ['three', 'phaser'],
  inputMode: 'practice',
  simulation: 'turn',
  orientation: 'any',
  levels: ['Pre-A1', 'A0', 'A0+', 'A1'],
  needs: { vocabulary: 4 },
  requiredAssetBindings: [...FILES_2D],
  requiredModelBindings: [...MODELS_3D],
  packs: ['missile-defense', 'flight-land', 'heroes'],
  capabilities: [...APK3D_CAPABILITIES],
  device: {},
  budget: { firstLoadBytes: 4_000_000, totalBytes: 6_000_000 },
  briefingKey: 'magicDefense.briefing',
});
