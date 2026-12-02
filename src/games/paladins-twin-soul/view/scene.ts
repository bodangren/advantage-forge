/**
 * The chapel of Paladin's Twin Soul, the picked look "c2": a stone floor, a back wall with tall
 * stained-glass windows between stone columns, arches at the sides, an altar with candles, and wall
 * sconces. The 3D view builds it with `buildScene`; the 2D bake (demo/bake.ts) builds the same set.
 * The shades are not part of this set: `shadeActor` describes each one for the view.
 *
 * World meters: +Y up, +X right, +Z toward the camera. The camera stands at `SCENE_LAYOUT.camera`.
 */
import * as THREE from 'three';
import type { Stage3D } from '../../../apk3d/stage/index.js';
import type { ShadeKind } from '../core/index.js';

export { SCENE_LAYOUT, formationOf } from './scene-layout.js';

/** Every model of the scene: the avatar, the three shade kinds, the effects, and the chapel set. */
export const SCENE_MODELS: readonly string[] = [
  'avatar-base',
  'specter',
  'wraith',
  'ghost',
  'bolt',
  'soul',
  'wall',
  'floor',
  'pillar',
  'arch',
  'stained-glass-window',
  'torch-sconce',
  'candle-cluster',
  'altar',
];

/** Each shade kind has its own model. */
export const SHADE_MODEL: Readonly<Record<ShadeKind, string>> = {
  specter: 'specter',
  wraith: 'wraith',
  ghost: 'ghost',
};

/** What the view needs to build one shade: its id, its English word, its kind, and its model. */
export interface ShadeActorDef {
  id: string;
  term: string;
  kind: ShadeKind;
  model: string;
}

/** Describes one shade. It holds no field that tells the captor from a decoy (FR-7). */
export function shadeActor(def: { id: string; term: string; kind: string }): ShadeActorDef {
  const kind = (def.kind in SHADE_MODEL ? def.kind : 'specter') as ShadeKind;
  return { id: def.id, term: def.term, kind, model: SHADE_MODEL[kind] };
}

/** The chapel colors: a deep teal night behind warm candle light. */
const NIGHT = '#0f1a24';

interface Piece {
  model: string;
  at: readonly [number, number, number];
  scale: number;
  yaw?: number;
}

/** The static pieces of the chapel, in world meters. */
export const CHAPEL_PIECES: readonly Piece[] = [
  // The back wall: five tiles, with the tall windows in front of the seams.
  ...[-9.6, -4.8, 0, 4.8, 9.6].map((x): Piece => ({ model: 'wall', at: [x, 0, -4.6], scale: 2.4 })),
  ...[-7.2, -2.4, 2.4, 7.2].map((x): Piece => ({
    model: 'stained-glass-window',
    at: [x, 0.2, -3.95],
    scale: 1.4,
  })),
  // The columns between the windows.
  ...[-9.6, -4.8, 0, 4.8, 9.6].map((x): Piece => ({ model: 'pillar', at: [x, 0, -3.6], scale: 2 })),
  // The arches at both sides.
  { model: 'arch', at: [-5.6, 0, -1.2], scale: 1.6 },
  { model: 'arch', at: [5.6, 0, -1.2], scale: 1.6 },
  // The altar, with its candles.
  { model: 'altar', at: [0, 0, -3.0], scale: 1.1 },
  { model: 'candle-cluster', at: [-0.4, 1.14, -3.0], scale: 1.4 },
  { model: 'candle-cluster', at: [0.4, 1.14, -3.0], scale: 1.4 },
  // The wall sconces.
  { model: 'torch-sconce', at: [-3.6, 1.2, -3.95], scale: 1 },
  { model: 'torch-sconce', at: [3.6, 1.2, -3.95], scale: 1 },
  // The floor: a grid of stone tiles under the whole hall.
  ...[-8, -4, 0, 4, 8].flatMap((x) =>
    [-8, -4, 0, 4, 8].map((z): Piece => ({ model: 'floor', at: [x, 0, z], scale: 2 })),
  ),
];

/** The walking surface of a floor tile (`TOP` in assets/floor.ts), in meters at tile scale 1. */
const FLOOR_TOP_M = 0.08;

/**
 * The rendered walking surface of the chapel floor, in world meters: the tile top times the scale of
 * the floor pieces above. The paladin stands on this plane, and the 3D view unprojects the feet onto it.
 */
export const FLOOR_SURFACE_Y: number =
  FLOOR_TOP_M * (CHAPEL_PIECES.find((piece) => piece.model === 'floor')?.scale ?? 1);

/** Builds the static chapel on the stage: the pieces, the candle-lit light, and the night behind. */
export function buildScene(stage: Stage3D): void {
  const scene = stage.scene;
  scene.background = new THREE.Color(NIGHT);
  scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x4a3320, 1.35));
  const warm = new THREE.DirectionalLight(0xffd9a0, 1.6);
  warm.position.set(-3, 6, 5);
  warm.target.position.set(0, 1, 0);
  scene.add(warm, warm.target);
  for (const piece of CHAPEL_PIECES) {
    const gltf = stage.loader.get(stage.loader.modelPath(piece.model));
    if (!gltf) continue;
    const mesh = gltf.scene.clone();
    mesh.scale.setScalar(piece.scale);
    mesh.position.set(...piece.at);
    mesh.rotation.y = THREE.MathUtils.degToRad(piece.yaw ?? 0);
    scene.add(mesh);
  }
}
