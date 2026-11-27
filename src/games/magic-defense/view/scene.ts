/**
 * The scene of Magic Defense: the picked look "c2" (out/a28-mockups/1-magic-defense-c2.png, picked
 * by the PM on 2026-11-27): a row of castles on a grass plain, a far ridge with the skeleton mages,
 * the student's avatar in the foreground, and a warm sunset. One layout feeds the 3D view, the 2D
 * bake (demo/bake.ts), and the 2D view, so both renderers show the same scene.
 *
 * World meters: +Y up, +X right, +Z toward the camera. The camera looks from the front at a low
 * height (a side view of the plain). The layout holds four castle places (the picked look); the
 * core has three castles, or two in Helper mode, and `placesOf` spreads them over the row.
 */
import * as THREE from 'three';
import type { CameraPose, CameraRig, Stage3D } from '../../../apk3d/stage/index.js';

export type V3 = readonly [number, number, number];

/** The models of the scene: the castle, the ridge, the ground, the mage, the missile, and the avatar base. */
export const SCENE_MODELS: readonly string[] = [
  'avatar-base',
  'fireball',
  'grass-ground',
  'hill-slope',
  'rampart',
  'skeleton-mage',
];

/** The model scales in meters (the avatar is 0.9 m tall). */
export const SCALES = { castle: 0.4, hill: 2.2, mage: 1.3, fireball: 1.5, avatar: 1.1, grass: 2.2 } as const;

/** The grass-top node of `grass-ground.glb` is 0.081 m above the tile origin. Actors stand on it. */
const GRASS_TOP_M = 0.081;
export const GRASS_SURFACE_M = GRASS_TOP_M * SCALES.grass;

export const SCENE_LAYOUT = {
  /** The castle places in one row, ordered by x, all on the grass surface at the same depth. */
  castles: [
    [-2.85, GRASS_SURFACE_M, 0],
    [-0.95, GRASS_SURFACE_M, 0],
    [0.95, GRASS_SURFACE_M, 0],
    [2.85, GRASS_SURFACE_M, 0],
  ] as readonly V3[],
  /** The far ridge: its crest height and its depth behind the castles. */
  ridge: [0, 2.2, -5] as V3,
  /** The skeleton mages stand on the crest, one behind each castle place. */
  mages: [
    [-2.85, 2.2, -5],
    [-0.95, 2.2, -5],
    [0.95, 2.2, -5],
    [2.85, 2.2, -5],
  ] as readonly V3[],
  /** The student's avatar in the foreground, in front of the castles, feet on the grass. */
  avatar: [0, GRASS_SURFACE_M, 3] as V3,
  /** The height of a held missile over the plain, in meters. */
  missileHeight: 2.3,
  /** The side camera: level with the castles, centered on the row, a little above the plain. */
  camera: { position: [0, 1, 6.5] as V3, target: [0, 0.85, 0] as V3, fov: 38 },
  /** The warm light: a dusk sky from rose to gold, and a low sun behind the ridge. */
  sunset: {
    skyTop: '#e8605a',
    skyHorizon: '#ffb35a',
    sunColor: '#ffd27a',
    sunPosition: [3.5, 4.2, -12] as V3,
    ambientIntensity: 1.1,
    sunIntensity: 2.4,
  },
} as const;

/** A fixed pseudo-random number in [0, 1) for the pieces of the ridge (the same scene on every load). */
const noise = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Meters of the plain, castles included, the camera must show from side to side. */
const SPAN = 8.2;

/** The places of `count` castles over the row of the layout: the first and last place stay, the rest spread evenly. */
export function placesOf(count: number): { castles: V3[]; mages: V3[]; avatar: V3 } {
  const row = SCENE_LAYOUT.castles;
  const ridge = SCENE_LAYOUT.mages;
  const at = (list: readonly V3[], i: number): V3 => {
    if (count >= list.length) return list[Math.min(i, list.length - 1)]!;
    const k = count <= 1 ? 0.5 : i / (count - 1);
    const first = list[0]!;
    const last = list[list.length - 1]!;
    return [first[0] + (last[0] - first[0]) * k, first[1] + (last[1] - first[1]) * k, first[2]];
  };
  const castles = Array.from({ length: count }, (_, i) => at(row, i));
  const [ax, ay, az] = SCENE_LAYOUT.avatar;
  // The student stands between the two castles right of the middle (the picked look), or in the middle for two.
  const avatar: V3 =
    castles.length >= 3
      ? [(castles[castles.length - 2]![0] + castles[castles.length - 1]![0]) / 2, ay, az]
      : [ax, ay, az];
  return { castles, mages: Array.from({ length: count }, (_, i) => at(ridge, i)), avatar };
}

/** The camera of the layout: it backs away on a narrow screen so the whole row stays in view. */
export class SceneRig implements CameraRig {
  constructor(private readonly aspect: () => number) {}

  update(_dt: number, pose: CameraPose): void {
    const { position, target, fov } = SCENE_LAYOUT.camera;
    const tan = Math.tan((fov * Math.PI) / 360);
    const need = SPAN / 2 / (tan * Math.max(0.3, this.aspect()));
    const back = Math.max(position[2] - target[2], need);
    pose.pos.set(position[0], position[1], target[2] + back);
    pose.look.set(target[0], target[1], target[2]);
    pose.fov = fov;
  }
}

/**
 * Builds the static scene on a stage: the sky, the grass plain, the far ridge, and the sunset
 * light. The castles, the mages, the missiles, and the avatar are actors of the view.
 */
export function buildScene(stage: Stage3D, options: { castles?: boolean } = {}): void {
  const scene = stage.scene;
  const { sunset } = SCENE_LAYOUT;

  // The sky: a vertical gradient from the rose of the top to the gold at the horizon, on a big dome.
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(sunset.skyTop) },
        horizon: { value: new THREE.Color(sunset.skyHorizon) },
      },
      vertexShader:
        'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: [
        'uniform vec3 top; uniform vec3 horizon; varying float h;',
        'void main(){',
        '  float k = smoothstep(0.0, 0.55, h);',
        '  gl_FragColor = vec4(mix(horizon, top, k), 1.0);',
        '  #include <colorspace_fragment>',
        '}',
      ].join('\n'),
    }),
  );
  sky.position.y = 0;
  scene.background = new THREE.Color(sunset.skyHorizon);
  scene.add(sky);

  // The sun: a glowing disc low over the ridge.
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(2.6, 48),
    new THREE.MeshBasicMaterial({ color: sunset.sunColor, fog: false }),
  );
  sun.position.set(...sunset.sunPosition);
  scene.add(sun);
  const halo = new THREE.Mesh(
    new THREE.CircleGeometry(5.2, 48),
    new THREE.MeshBasicMaterial({
      color: sunset.sunColor,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      fog: false,
    }),
  );
  halo.position.set(sunset.sunPosition[0], sunset.sunPosition[1], sunset.sunPosition[2] - 0.2);
  scene.add(halo);

  scene.add(new THREE.HemisphereLight(0xffd9b0, 0x5a7a3a, sunset.ambientIntensity));
  stage.addSun(sunset.sunColor, sunset.sunIntensity, [-6, 7, 8], [0, 0.6, 0], 12);

  // The plain: tiles of grass ground along the row, in front of the ridge and out past the camera.
  const grass = stage.loader.get(stage.loader.modelPath('grass-ground'));
  if (grass) {
    for (let ix = -5; ix <= 5; ix++) {
      for (let iz = -2; iz <= 5; iz++) {
        const tile = grass.scene.clone();
        tile.position.set(ix * 4.4, 0, iz * 4.4);
        tile.scale.setScalar(SCALES.grass);
        tile.traverse((n) => ((n as THREE.Mesh).isMesh ? (n.receiveShadow = true) : undefined));
        scene.add(tile);
      }
    }
  } else {
    const plain = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 60),
      new THREE.MeshStandardMaterial({ color: 0x6fa83a, roughness: 1 }),
    );
    plain.rotation.x = -Math.PI / 2;
    plain.position.set(0, 0, -10);
    scene.add(plain);
  }

  // The far ridge: two rows of ramps that meet at the crest. The front row rises toward the ridge line,
  // the back row falls away behind it, so the mages stand on the line where the rows meet. The ramps
  // differ in size, but each one reaches the crest height at the line.
  const hill = stage.loader.get(stage.loader.modelPath('hill-slope'));
  const crest = SCENE_LAYOUT.ridge;
  if (hill) {
    for (const back of [false, true]) {
      let x = -12;
      for (let i = 0; x < 12; i++) {
        const size = SCALES.hill * (1 + 0.45 * noise(i + (back ? 40 : 0)));
        const piece = hill.scene.clone();
        piece.scale.setScalar(size);
        piece.position.set(x + size, crest[1] - size, crest[2] + (back ? -size : size));
        piece.rotation.y = back ? Math.PI : 0;
        piece.traverse((n) => {
          if (!(n instanceof THREE.Mesh)) return;
          n.castShadow = true;
          // The ridge stands against the low sun: a warmer, darker earth than the plain.
          n.material = (Array.isArray(n.material) ? n.material : [n.material]).map((m: THREE.Material) => {
            const copy = m.clone() as THREE.MeshStandardMaterial;
            copy.color.setRGB(0.82, 0.66, 0.52);
            return copy;
          })[0];
        });
        scene.add(piece);
        x += 2 * size;
      }
    }
  }

  if (options.castles) {
    const rampart = stage.loader.get(stage.loader.modelPath('rampart'));
    if (!rampart) return;
    for (const [x, y, z] of SCENE_LAYOUT.castles) {
      const castle = rampart.scene.clone();
      castle.scale.setScalar(SCALES.castle);
      castle.position.set(x, y, z);
      castle.traverse((n) =>
        (n as THREE.Mesh).isMesh ? ((n.castShadow = true), (n.receiveShadow = true)) : undefined,
      );
      scene.add(castle);
    }
  }
}
