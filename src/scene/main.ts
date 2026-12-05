import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { chibiQuestPlaces, type Place } from '../../scenes/chibi-quest.js';
import { dungeonCheckPlaces } from '../../scenes/dungeon-check.js';
import { sunkenVaultPlaces } from '../../scenes/sunken-vault.js';

import { LIVE_FLAME_LIMIT, pickFlameLights, type FlamePlacement } from './flame-lights.js';
import { DEFAULT_SHADOW_MAP_SIZE, PHONE_PRESET, isLowEndPhone } from './phone-preset.js';
import { InstancedSet } from '../apk3d/stage/instanced.js';
import { avatarModelOf } from '../apk3d/avatar/compose.js';
import type { VariantTable } from '../apk3d/avatar/tint.js';
import {
  resolveSeededRoute,
  resolveVariant,
  seededFileKey,
  seededStatus,
  variantKey,
  type SeededStatus,
} from './variant.js';
import { withSignLanguage } from './sign-language.js';
import { keyLightPosition, type LightGroup } from './key-light.js';
import { arrivalDressing, arrivalFor } from './arrival.js';
import { oldOakClearingPlaces } from '../../scenes/old-oak-clearing.js';
import { tavernInteriorPlaces } from '../../scenes/tavern-interior.js';
import { villagePlaces } from '../../scenes/village.js';
import { blacksmithShopPlaces } from '../../scenes/blacksmith-shop.js';
import './hamlet.css';

// New maps: scenes/maps/<slug>.ts exports places(); the scene name is the slug (?scene=<slug>).
// Lighting groups for the new maps are set here by the orchestrator, not by map agents.
const NEW_DARK = new Set(['crypt', 'crystal-cave', 'mine', 'boss-arena', 'treasure-vault', 'tomb', 'sewer', 'ice-cave', 'lava-cave', 'prison', 'cave', 'underground-city']);
const NEW_INTERIOR = new Set(['library', 'alchemy-lab', 'inn', 'arcane-sanctum', 'wizard-tower', 'throne-room', 'portal-chamber', 'apothecary', 'armory', 'temple', 'guild-hall', 'bakery', 'general-store', 'warehouse', 'school', 'cathedral', 'archive', 'bank', 'bathhouse', 'courthouse', 'theater', 'classroom']);
// Day rooms use the bright backdrop. The sanctum, the wizard tower and the portal chamber stay dark.
const BRIGHT_ROOMS = new Set(['school', 'bakery', 'general-store', 'library', 'inn', 'bank', 'guild-hall', 'theater', 'courthouse', 'bathhouse', 'archive', 'warehouse',
  // The catacombs mockup is a bright warm cutaway room on a pale backdrop, not a dark interior.
  'catacombs',
  // The mausoleum mockup is a bright marble hall, not a dark tomb.
  'mausoleum',
  // New Sprouts rooms use the same bright interior light as the Thai classroom.
  'storytime-school-health', 'storytime-kindergarten', 'storytime-handwash',
  'quest-hero-home', 'quest-healer-clinic']);

const FLAT = new Set([
  'grass-ground',
  'dirt-ground',
  'dirt-road-straight',
  'dirt-road-corner',
  'dirt-road-t-junction',
  'forest-ground',
  'footpath-straight',
  'footpath-corner',
  'river-straight',
  'river-bend',
  'river-bank',
  'floor',
  'floor-cracked',
  'storytime-sun-patch',
  'stone-floor',
  'wood-floor',
  'marble-floor',
  'cobble-floor',
  'stone-ground',
  'desert-ground',
  'meadow-ground',
  'snow-ground',
  'marsh-ground',
  // The weather set is a backdrop: it must not cast hard shadows onto itself or the cast.
  'storytime-sky-day',
  'storytime-sky-overcast',
  'storytime-sky-night',
  'storytime-hill-line',
  'storytime-rain',
  'storytime-moon',
  'storytime-stars',
]);
let activeFlat: ReadonlySet<string> = FLAT;

const params = new URLSearchParams(location.search);
// A seeded map takes the slug of its type: ?map=seeded/<slug>-<seed> (spec.md D5).
const seededRoute = resolveSeededRoute(location.search);
const sceneName = seededRoute?.slug ?? params.get('scene') ?? 'hamlet';
const dark = sceneName === 'dungeon' || sceneName === 'vault' || NEW_DARK.has(sceneName);
// Interior cutaways (roof off, two or three walls standing): a warm room light from the camera
// side, so the standing walls face the light, on a dark backdrop as in the mockups.
const interior = sceneName === 'tavern' || sceneName === 'blacksmith' || NEW_INTERIOR.has(sceneName);
// Bright daylight rooms: light backdrop, no fog, stronger fill.
const bright = sceneName === 'classroom' || BRIGHT_ROOMS.has(sceneName);
const clean = params.has('clean');
const lowEnd = isLowEndPhone(params);
const useInstancing = params.get('instanced') !== '0';

const root = document.createElement('div');
root.className = 'hamlet';
root.innerHTML = `
  <canvas></canvas>
  <header class="hud">
    <div>
      <h1>Chibi Quest hamlet</h1>
      <p class="status"></p>
    </div>
    <div class="views">
      <button type="button" data-view="map">Map</button>
      <button type="button" data-view="top">Top</button>
      <button type="button" data-view="south">South</button>
    </div>
  </header>`;
document.body.append(root);
const hud = root.querySelector<HTMLElement>('.hud')!;
if (clean) hud.hidden = true;

const canvas = root.querySelector('canvas')!;
const statusEl = root.querySelector<HTMLElement>('.status')!;
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(lowEnd ? PHONE_PRESET.pixelRatio : clean ? 1 : Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const backdrop = dark ? '#0e141d' : bright ? '#f4f1ea' : interior ? '#16110d' : '#cfe6f4';
scene.background = new THREE.Color(backdrop);
if (!bright) scene.fog = new THREE.Fog(backdrop, dark ? 34 : 42, dark ? 80 : 78);

const camera = new THREE.PerspectiveCamera(32, 1, 0.4, 180);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.target.set(0, 0.4, 1);
controls.maxPolarAngle = Math.PI * 0.49;
controls.update();

scene.add(
  dark
    ? new THREE.HemisphereLight(0xa9c2ec, 0x1a2433, 0.9)
    : interior
      ? new THREE.HemisphereLight(bright ? 0xf2f5ff : 0xfff0dc, bright ? 0xd9d9d2 : 0x4a3524, bright ? 1.35 : 0.9)
      : new THREE.HemisphereLight(0xd7ecff, 0xb49a72, 1.2),
);
const sun = new THREE.DirectionalLight(dark ? 0xffe2b8 : bright ? 0xfff1dc : interior ? 0xffd9a8 : 0xfff3df, dark ? 2.2 : bright ? 2.2 : interior ? 2.6 : 2.0);
const lightGroup: LightGroup = dark ? 'dark' : bright ? 'bright' : interior ? 'interior' : 'outdoor';
sun.position.set(...keyLightPosition(sceneName, lightGroup));
sun.castShadow = true;
sun.shadow.mapSize.set(lowEnd ? PHONE_PRESET.shadowMapSize : DEFAULT_SHADOW_MAP_SIZE, lowEnd ? PHONE_PRESET.shadowMapSize : DEFAULT_SHADOW_MAP_SIZE);
sun.shadow.camera.left = -26;
sun.shadow.camera.right = 26;
sun.shadow.camera.top = 24;
sun.shadow.camera.bottom = -24;
sun.shadow.camera.near = 8;
sun.shadow.camera.far = 80;
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 2;
scene.add(sun, sun.target);
sun.target.position.set(0, 0, 2);

const loader = new GLTFLoader();
/** A loaded asset: the model, its variant table, and its tint mask. */
interface LoadedAsset {
  readonly scene: THREE.Object3D;
  readonly variants: VariantTable | null;
  readonly tintMask: THREE.Texture | null;
}
const cache = new Map<string, LoadedAsset | null>();
/** Skinned rigs and pieces with per-instance edits stay as separate objects. */
const skinnedAssets = new Set<string>();
const SEPARATE_ASSETS = new Set(['stepping-stone']);

/** Hide small mesh gaps beneath the separate terrain tiles. */
function addTerrainUnderlays(places: readonly Place[]): void {
  const terrain = places.filter((place) => FLAT.has(place.asset));
  if (terrain.length === 0) return;
  const xs = terrain.map((place) => place.at[0]);
  const zs = terrain.map((place) => place.at[2]);
  const minX = Math.min(...xs) - 1;
  const maxX = Math.max(...xs) + 1;
  const minZ = Math.min(...zs) - 1;
  const maxZ = Math.max(...zs) + 1;
  const riverBed = new THREE.Mesh(
    new THREE.PlaneGeometry(maxX - minX, 2),
    new THREE.MeshStandardMaterial({ color: 0x257d9e, roughness: 0.9 }),
  );
  riverBed.rotation.x = -Math.PI / 2;
  riverBed.position.set((minX + maxX) / 2, 0.03, 12);
  scene.add(riverBed);
}

async function loadAsset(name: string): Promise<LoadedAsset | null> {
  const hit = cache.get(name);
  if (hit !== undefined) return hit;
  const res = await fetch(`/out/${name}/${name}.glb`);
  if (!res.ok) {
    cache.set(name, null);
    return null;
  }
  const gltf = await loader.parseAsync(await res.arrayBuffer(), '');
  // The slot table and the tint mask of the asset stay with its model (spec.md D3).
  const model = await avatarModelOf(gltf);
  model.scene.traverse((node) => {
    if ((node as THREE.SkinnedMesh).isSkinnedMesh) skinnedAssets.add(name);
  });
  cache.set(name, model);
  return model;
}

/** Warm point lights at the flames of dark maps, so torches cast light pools as in the mockups. */
const FLAMES: Record<string, { intensity: number; range: number }> = {
  'torch-sconce': { intensity: 8, range: 7 },
  brazier: { intensity: 10, range: 8 },
  'candle-cluster': { intensity: 2, range: 3 },
};

let glowTexture: THREE.CanvasTexture | undefined;
function flameGlow(): THREE.CanvasTexture {
  if (glowTexture) return glowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,196,122,0.95)');
  gradient.addColorStop(0.4, 'rgba(255,142,64,0.42)');
  gradient.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  glowTexture = new THREE.CanvasTexture(canvas);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

/** Four live lights at most, nearest the hero. The other flames keep a sprite and a floor pool. */
function addFlame(flames: readonly FlamePlacement[]): void {
  const live = new Set(pickFlameLights(flames, [target.x, target.y, target.z], LIVE_FLAME_LIMIT));
  for (const flame of flames) {
    const { place, top } = flame;
    const warm = FLAMES[place.asset]!;
    const x = place.at[0];
    const y = place.at[1];
    const z = place.at[2];
    if (live.has(flame)) {
      const light = new THREE.PointLight(0xffa04a, warm.intensity, warm.range, 2);
      light.position.set(x, y + top * 0.9, z);
      scene.add(light);
      continue;
    }
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameGlow(), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    sprite.position.set(x, y + top * 0.9, z);
    sprite.scale.set(0.8, 0.8, 1);
    scene.add(sprite);
    const poolSize = Math.min(warm.range * 0.45, 2.4);
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(poolSize, poolSize),
      new THREE.MeshBasicMaterial({ map: flameGlow(), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, y + 0.02, z);
    scene.add(pool);
  }
}

function addPlace(source: THREE.Object3D, place: Place): void {
  // Skinned rigs need SkeletonUtils.clone: Object3D.clone leaves the skinned
  // mesh bound to the source skeleton, so rigged figures never render.
  let skinned = false;
  source.traverse((node) => {
    if ((node as THREE.SkinnedMesh).isSkinnedMesh) skinned = true;
  });
  const object = skinned ? skeletonClone(source) : source.clone(true);
  object.position.set(place.at[0], place.at[1], place.at[2]);
  object.rotation.y = THREE.MathUtils.degToRad(place.yaw ?? 0);
  if (place.scale !== undefined && place.scale !== 1) object.scale.setScalar(place.scale);
  if (place.asset === 'stepping-stone') {
    object.traverse((node) => {
      if (node instanceof THREE.Mesh && node.name === 'grass') node.visible = false;
    });
  }
  const flat = activeFlat.has(place.asset);
  object.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = !flat;
    node.receiveShadow = true;
  });
  scene.add(object);
}

function frame(azimuth: number, elevation: number, distance: number, target: THREE.Vector3): void {
  const az = THREE.MathUtils.degToRad(azimuth);
  const el = THREE.MathUtils.degToRad(elevation);
  camera.position.set(
    target.x + distance * Math.sin(az) * Math.cos(el),
    target.y + distance * Math.sin(el),
    target.z + distance * Math.cos(az) * Math.cos(el),
  );
  controls.target.copy(target);
  controls.update();
}

// The arrival looks past the well toward the stalls. A small target offset keeps the route clear.
const hamletArrival = sceneName === 'hamlet';
const arrival = arrivalFor(sceneName, hamletArrival);
const target = new THREE.Vector3(
  Number(params.get('tx') ?? arrival.target[0]),
  Number(params.get('ty') ?? arrival.target[1]),
  Number(params.get('tz') ?? arrival.target[2]),
);
const views: Record<string, () => void> = {
  map: () => frame(32, 50, 46, target),
  top: () => frame(0, 88, 42, target),
  south: () => frame(0, 18, 28, target),
};

root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((button) => {
  button.onclick = () => views[button.dataset.view ?? 'map']?.();
});

/** The places of an authored scene: the hand-built scenes and the hamlet. */
function authoredPlaces(name: string): Place[] {
  if (name === 'dungeon') return dungeonCheckPlaces();
  if (name === 'vault') return sunkenVaultPlaces();
  if (name === 'forest') return oldOakClearingPlaces();
  if (name === 'tavern') return tavernInteriorPlaces();
  if (name === 'village') return villagePlaces();
  if (name === 'blacksmith') return blacksmithShopPlaces();
  return chibiQuestPlaces();
}

async function build(): Promise<void> {
  const seededFile = seededRoute ? SEEDED_MAPS[seededFileKey(seededRoute.slug, seededRoute.seed)] : undefined;
  // A seeded route never falls back to the authored map: a missing seed file is a gap.
  const newMap = seededRoute ? seededFile : NEW_MAPS[`/scenes/maps/${sceneName}.ts`];
  const rawPlaces = newMap ? (await newMap()).places() : seededRoute ? [] : authoredPlaces(sceneName);
  const places = arrivalDressing(sceneName, withSignLanguage(sceneName, rawPlaces));
  const names = [...new Set(places.map((place) => place.asset))];
  // A sky shot is a still backdrop: nothing in it should cast a hard shadow onto the ridge.
  activeFlat = sceneName.startsWith('storytime-') ? new Set([...FLAT, ...names]) : FLAT;
  await Promise.all(names.map((name) => loadAsset(name)));
  // The variant seam of the instanced set: the table and the tint mask of every asset that a
  // placement varies. A variant the asset does not define falls back to the default colors.
  const tables: Record<string, VariantTable> = {};
  const masks: Record<string, THREE.Texture> = {};
  for (const place of places) {
    const model = cache.get(place.asset);
    if (!model?.variants || !model.tintMask) continue;
    if (!resolveVariant(model.variants, place.variant)) continue;
    tables[place.asset] = model.variants;
    masks[place.asset] = model.tintMask;
  }
  // Repeated static scenery is instanced by geometry and material. Skinned figures,
  // stepping stones with per-instance edits and ?instanced=0 stay as separate objects.
  const staticPlaces = new Set(
    useInstancing ? places.filter((place) => !skinnedAssets.has(place.asset) && !SEPARATE_ASSETS.has(place.asset)) : [],
  );
  let instancedMeshes = 0;
  if (staticPlaces.size > 0) {
    const set = new InstancedSet(
      [...staticPlaces],
      (asset) => {
        const model = cache.get(asset);
        return model
          ? ({ scene: model.scene } as unknown as import('three/addons/loaders/GLTFLoader.js').GLTF)
          : undefined;
      },
      activeFlat,
      { tables, masks },
    );
    set.group.traverse((node) => {
      if (node instanceof THREE.InstancedMesh) {
        node.computeBoundingSphere();
        node.frustumCulled = true;
      }
    });
    scene.add(set.group);
    instancedMeshes = set.group.children.length;
  }
  const missing = new Set<string>();
  const flames: FlamePlacement[] = [];
  let shown = 0;
  for (const place of places) {
    const model = cache.get(place.asset);
    if (!model) {
      if (place.optional) missing.add(place.asset);
      continue;
    }
    if (!staticPlaces.has(place)) addPlace(model.scene, place);
    if (dark && FLAMES[place.asset]) {
      const top = new THREE.Box3().setFromObject(model.scene).max.y * (place.scale ?? 1);
      flames.push({ place, top });
    }
    shown += 1;
  }
  if (dark) addFlame(flames);
  window.__hamletInstanced = {
    staticPieces: staticPlaces.size,
    separatePieces: places.length - staticPlaces.size,
    instancedMeshes,
    // The looks of the map: one per asset and variant.
    looks: new Set(places.map((place) => variantKey(place.asset, place.variant))).size,
  };
  if (sceneName === 'hamlet' || sceneName === 'village') addTerrainUnderlays(places);
  const waiting = [...missing].sort();
  // The status of the requested seeded map: ready, or missing-seed with its slug and seed.
  const seeded = seededRoute
    ? seededStatus(seededRoute.slug, seededRoute.seed, new Set(Object.keys(SEEDED_MAPS)))
    : null;
  statusEl.textContent =
    seeded?.status === 'missing-seed'
      ? `Seeded map ${seeded.slug}-${seeded.seed} is missing.`
      : waiting.length > 0
        ? `${shown} pieces. Waiting for ${waiting.join(', ')}.`
        : `${shown} pieces.`;
  window.__hamletSeeded = seeded;
  window.__hamletMissing = waiting;
  window.__hamletLights = {
    point: scene.children.filter((child) => child instanceof THREE.PointLight).length,
    sprites: scene.children.filter((child) => child instanceof THREE.Sprite).length,
  };
  window.__hamletReady = true;
}

function resize(): void {
  const rect = canvas.parentElement!.getBoundingClientRect();
  const width = Math.max(1, Math.floor(rect.width));
  const height = Math.max(1, Math.floor(rect.height));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function tick(): void {
  resize();
  controls.update();
  renderer.render(scene, camera);
  window.__hamletStats = {
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    pixelRatio: renderer.getPixelRatio(),
    shadowMap: sun.shadow.mapSize.x,
  };
  requestAnimationFrame(tick);
}

// The map folders of the viewer: a glob per folder, keyed by the path of the file.
// The seeded maps live in scenes/maps-seeded/<slug>-<seed>.ts (?map=seeded/<slug>-<seed>).
type MapModule = () => Promise<{ places: () => Place[] }>;
const NEW_MAPS = import.meta.glob('/scenes/maps/*.ts') as Record<string, MapModule>;
const SEEDED_MAPS = import.meta.glob('/scenes/maps-seeded/*.ts') as Record<string, MapModule>;

const az = Number(params.get('az') ?? arrival.az);
const el = Number(params.get('el') ?? arrival.el);
const dist = Number(params.get('dist') ?? arrival.dist);
frame(az, el, dist, target);
void build();
tick();

declare global {
  interface Window {
    __hamletReady?: boolean;
    __hamletMissing?: string[];
    __hamletSeeded?: SeededStatus | null;
    __hamletLights?: { point: number; sprites: number };
    __hamletInstanced?: {
      staticPieces: number;
      separatePieces: number;
      instancedMeshes: number;
      looks: number;
    };
    __hamletStats?: { calls: number; triangles: number; pixelRatio: number; shadowMap: number };
  }
}
