/**
 * A set built from many copies of a few models (floors, walls, pillars, trees): one instanced
 * mesh per model part, so a whole map is a few draw calls. Pieces inside a cutaway box are
 * hidden, so walls never block the camera's view of the action.
 *
 * A placement may name a variant of its asset. The placements of one look of one asset share
 * one instanced mesh and one material: the default look keeps the material of the model, a
 * variant look gets a tinted copy of it. The variant rules are the ones of
 * `resolveVariant`: an asset with presets takes a preset name, an asset without presets and
 * with one color slot takes an option of that slot, and any other name falls back to the
 * default colors. Without the variant data (no table, no mask, or a material without a map)
 * a piece keeps the default colors.
 */
import * as THREE from 'three';
import type { GLTF } from './loader.js';
import { applyTint } from '../avatar/compose.js';
import {
  resolveVariant,
  tintScales,
  variantKey,
  type TintChoice,
  type VariantTable,
} from '../avatar/tint.js';

export interface Placement {
  asset: string;
  at: readonly [number, number, number];
  /** Degrees about +Y. */
  yaw?: number;
  scale?: number;
  /** The look of the asset: a preset name, or an option of its color slot. */
  variant?: string;
}

/** A box on the ground [minX, minZ, maxX, maxZ]. */
export type CutBox = readonly [number, number, number, number];

/** The variant data of the assets: the slot tables and the tint masks. */
export interface VariantData {
  /** The variant table of each asset. */
  readonly tables?: Readonly<Record<string, VariantTable>>;
  /** The tint mask of each asset. */
  readonly masks?: Readonly<Record<string, THREE.Texture>>;
}

export class InstancedSet {
  readonly group = new THREE.Group();
  private readonly parts: { mesh: THREE.InstancedMesh; origins: THREE.Vector3[]; matrices: THREE.Matrix4[] }[] = [];
  private readonly byAsset = new Map<string, Placement[]>();
  /** The material copies this set owns: the tinted ones it made for the variant looks. */
  private readonly owned: THREE.Material[] = [];

  /**
   * `models(asset)` returns the loaded model or undefined (a missing model leaves a gap).
   * Assets in `flat` receive shadows but do not cast them (floors).
   * `variants` holds the slot tables and the tint masks of the assets, for the variant looks.
   */
  constructor(
    placements: readonly Placement[],
    models: (asset: string) => GLTF | undefined,
    flat: ReadonlySet<string> = new Set(),
    variants?: VariantData,
  ) {
    for (const p of placements) this.byAsset.set(p.asset, [...(this.byAsset.get(p.asset) ?? []), p]);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (const [asset, list] of this.byAsset) {
      const g = models(asset);
      if (!g) continue;
      g.scene.updateMatrixWorld(true);
      const nodes: THREE.Mesh[] = [];
      g.scene.traverse((node) => {
        if (node instanceof THREE.Mesh) nodes.push(node);
      });
      // One group per look of the asset: the default look and every variant of it.
      const groups = new Map<string, Placement[]>();
      for (const p of list) {
        const key = variantKey(asset, p.variant);
        const group = groups.get(key);
        if (group) group.push(p);
        else groups.set(key, [p]);
      }
      for (const group of groups.values()) {
        const variant = group[0]!.variant;
        const table = variants?.tables?.[asset];
        const choice = table ? resolveVariant(table, variant) : null;
        const mask = choice ? variants?.masks?.[asset] : undefined;
        for (const node of nodes) {
          const mesh = new THREE.InstancedMesh(
            node.geometry,
            this.lookMaterial(node, choice, table, mask),
            group.length,
          );
          const origins: THREE.Vector3[] = [];
          const matrices: THREE.Matrix4[] = [];
          group.forEach((p, i) => {
            q.setFromAxisAngle(up, THREE.MathUtils.degToRad(p.yaw ?? 0));
            s.setScalar(p.scale ?? 1);
            const at = new THREE.Vector3(...p.at);
            m.compose(at, q, s).multiply(node.matrixWorld);
            mesh.setMatrixAt(i, m);
            origins.push(at);
            matrices.push(m.clone());
          });
          mesh.castShadow = !flat.has(asset);
          mesh.receiveShadow = true;
          mesh.frustumCulled = false; // the instances span the whole map
          this.group.add(mesh);
          this.parts.push({ mesh, origins, matrices });
        }
      }
    }
  }

  /**
   * The material of one look: the material of the model, or a tinted copy of it. A copy
   * belongs to this set, so `dispose` releases it. The material of the model belongs to the
   * caller and stays.
   */
  private lookMaterial(
    node: THREE.Mesh,
    choice: TintChoice | null,
    table: VariantTable | undefined,
    mask: THREE.Texture | undefined,
  ): THREE.Material | THREE.Material[] {
    if (!choice || !table || !mask) return node.material;
    const copy = (material: THREE.Material): THREE.Material => {
      const own = material.clone();
      if (own instanceof THREE.MeshStandardMaterial && own.map) {
        applyTint(own, mask, tintScales(table, choice));
      }
      this.owned.push(own);
      return own;
    };
    return Array.isArray(node.material) ? node.material.map(copy) : copy(node.material);
  }

  /** The placements of one asset (to put lights at torches, for example). */
  placementsOf(asset: string): readonly Placement[] {
    return this.byAsset.get(asset) ?? [];
  }

  /** Shows every piece except those whose origin is inside one of the boxes. */
  cutaway(boxes: readonly CutBox[]): void {
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const { mesh, origins, matrices } of this.parts) {
      origins.forEach((o, i) => {
        const cut = boxes.some(([x0, z0, x1, z1]) => o.x >= x0 && o.x <= x1 && o.z >= z0 && o.z <= z1);
        mesh.setMatrixAt(i, cut ? hidden : matrices[i]!);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Releases the meshes and the material copies this set owns. The model keeps its own. */
  dispose(): void {
    for (const { mesh } of this.parts) mesh.dispose();
    for (const material of this.owned) material.dispose();
    this.owned.length = 0;
    this.group.removeFromParent();
  }
}
