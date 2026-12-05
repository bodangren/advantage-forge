/**
 * Red 1.2: the instanced variant contract (strategy rows N0-N4).
 *
 * Seam (not yet built): an optional fourth constructor argument that carries
 * the variant tables and the tint masks:
 * `{ tables: Record<asset, VariantTable>, masks: Record<asset, THREE.Texture> }`.
 * Green groups instances by `variantKey(asset, variant)` with one cloned
 * material per pair and tints the variant mesh through `tintScales` (the
 * `applyTint` path). The legacy three-argument call keeps one mesh and one
 * shared material per asset.
 *
 * N1 fails first (one mesh and one material at Red). N0 and N2-N4 are guards
 * that pass now and carry the breakage proof the strategy names.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { InstancedSet, type Placement } from '../../src/apk3d/stage/instanced.js';
import { tintScales, type VariantTable } from '../../src/apk3d/avatar/tint.js';

const GREY: readonly [number, number, number] = [0.205, 0.173, 0.14];
const RED: readonly [number, number, number] = [0.462, 0.1, 0.042];
const ICE: readonly [number, number, number] = [0.348, 0.564, 0.744];

const T_ROCK: VariantTable = {
  slots: { rock: { channel: 'R', default: 'grey', options: { grey: GREY, red: RED, ice: ICE } } },
  presets: {},
  mask: 'tint',
};

type Models = (asset: string) => { scene: THREE.Group };

function maskTexture(): THREE.DataTexture {
  const mask = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  mask.needsUpdate = true;
  return mask;
}

function part(withMap: boolean): THREE.Mesh {
  const material = new THREE.MeshStandardMaterial({ color: 0x7d7468, roughness: 0.9 });
  if (withMap) material.map = maskTexture();
  return new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
}

/** One group per asset; `twoPart` assets hold two mesh parts. */
function modelMap(
  twoPart: string[],
  withMap = true,
): { groups: Record<string, THREE.Group>; models: Models } {
  const groups: Record<string, THREE.Group> = {};
  for (const asset of ['a', 'b', 'c', 'rock-wall']) {
    const group = new THREE.Group();
    group.add(part(withMap));
    if (twoPart.includes(asset)) group.add(part(withMap));
    groups[asset] = group;
  }
  return { groups, models: (asset: string) => ({ scene: groups[asset]! }) };
}

function expectedMatrix(p: Placement): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    THREE.MathUtils.degToRad(p.yaw ?? 0),
  );
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...p.at),
    q,
    new THREE.Vector3().setScalar(p.scale ?? 1),
  );
}

/** Instance matrices round through float32 storage; compare at that precision. */
function storedElements(m: THREE.Matrix4): number[] {
  return [...new Float32Array(m.elements)];
}

function instancedMeshes(set: InstancedSet): THREE.InstancedMesh[] {
  return set.group.children.filter((c): c is THREE.InstancedMesh => c instanceof THREE.InstancedMesh);
}

describe('InstancedSet variants', () => {
  it('N0 guard: the legacy call builds one mesh per part with shared materials', () => {
    const MESH_COUNT = 4;
    const MATERIAL_COUNT = 4;
    const list: Placement[] = [
      { asset: 'a', at: [0, 0, 0] },
      { asset: 'a', at: [2, 0, 0], yaw: 90, scale: 2 },
      { asset: 'b', at: [4, 0, 0], yaw: 180 },
      { asset: 'c', at: [6, 0, 0] },
      { asset: 'c', at: [8, 0, 0], scale: 0.5 },
      { asset: 'c', at: [10, 0, 0], yaw: 270 },
    ];
    const { models } = modelMap(['b']);
    for (const set of [
      new InstancedSet(list, models as never),
      new InstancedSet(list, models as never, new Set(['c'])),
    ]) {
      const meshes = instancedMeshes(set);
      expect(meshes.length).toBe(MESH_COUNT);
      expect(new Set(meshes.map((m) => m.material as THREE.Material)).size).toBe(MATERIAL_COUNT);
      expect(set.placementsOf('a')).toEqual(list.slice(0, 2));
      expect(set.placementsOf('b')).toEqual(list.slice(2, 3));
      expect(set.placementsOf('c')).toEqual(list.slice(3, 6));
      const tmp = new THREE.Matrix4();
      const owners = ['a', 'b', 'b', 'c'];
      const perMesh = [2, 1, 1, 3];
      meshes.forEach((mesh, k) => {
        const asset = owners[k]!;
        expect(mesh.count).toBe(perMesh[k]);
        const slice = set.placementsOf(asset);
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, tmp);
          expect(storedElements(tmp)).toEqual(storedElements(expectedMatrix(slice[i]!)));
        }
      });
      for (const material of meshes.map((m) => m.material as THREE.Material)) {
        expect(material.userData.tint).toBe(undefined);
      }
      set.dispose();
    }
  });

  it('N1: one red variant builds two meshes with two materials, only red tinted', () => {
    const list = [
      { asset: 'rock-wall', at: [0, 0, 0] } as Placement,
      { asset: 'rock-wall', at: [2, 0, 0], variant: 'red' } as Placement,
    ];
    const { models } = modelMap([]);
    const seam = { tables: { 'rock-wall': T_ROCK }, masks: { 'rock-wall': maskTexture() } };
    const set = new InstancedSet(list, models as never, new Set(), seam as never);
    const meshes = instancedMeshes(set);
    expect(meshes.length).toBe(2);
    expect(new Set(meshes.map((m) => m.material as THREE.Material)).size).toBe(2);
    const tinted = meshes.filter(
      (m) => (m.material as THREE.MeshStandardMaterial).userData.tint !== undefined,
    );
    expect(tinted.length).toBe(1);
    const scales = tintScales(T_ROCK, { rock: 'red' });
    const tintScale = (tinted[0]!.material as THREE.MeshStandardMaterial).userData.tint
      .tintScale as THREE.Vector3[];
    expect(tintScale.map((v) => v.toArray())).toEqual(scales.map((s) => [...s]));
    expect(meshes.reduce((n, m) => n + m.count, 0)).toBe(2);
    set.dispose();
  });

  it('N2 guard: placementsOf keeps both placements in input order', () => {
    const list = [
      { asset: 'rock-wall', at: [0, 0, 0] } as Placement,
      { asset: 'rock-wall', at: [2, 0, 0], variant: 'red' } as Placement,
    ];
    const { models } = modelMap([]);
    const set = new InstancedSet(list, models as never);
    expect(set.placementsOf('rock-wall')).toEqual(list);
    const meshes = instancedMeshes(set);
    expect(meshes.reduce((n, m) => n + m.count, 0)).toBe(2);
    const tmp = new THREE.Matrix4();
    const positions: string[] = [];
    for (const mesh of meshes) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, tmp);
        positions.push([tmp.elements[12], tmp.elements[13], tmp.elements[14]].join(','));
      }
    }
    expect(positions.sort()).toEqual(['0,0,0', '2,0,0']);
    set.dispose();
  });

  it('N3 guard: an unknown variant with a valid table and mask builds the untinted default', () => {
    const textured = modelMap([], true);
    const sourceMaterial = (textured.groups['rock-wall']!.children[0] as THREE.Mesh)
      .material as THREE.Material;
    const seam = { tables: { 'rock-wall': T_ROCK }, masks: { 'rock-wall': maskTexture() } };
    let set: InstancedSet | undefined;
    expect(() => {
      set = new InstancedSet(
        [{ asset: 'rock-wall', at: [0, 0, 0], variant: 'nope' } as Placement],
        textured.models as never,
        new Set(),
        seam as never,
      );
    }).not.toThrow();
    const meshes = instancedMeshes(set!);
    expect(meshes.length).toBe(1);
    expect(meshes[0]!.count).toBe(1);
    expect(meshes[0]!.material as THREE.Material).toBe(sourceMaterial);
    expect((meshes[0]!.material as THREE.Material).userData.tint).toBe(undefined);
    set!.dispose();
  });

  it('N3b guard: a valid variant on a model with no map builds the untinted default', () => {
    const flat = modelMap([], false);
    const sourceMaterial = (flat.groups['rock-wall']!.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
    expect(sourceMaterial.map).toBe(null);
    const seam = { tables: { 'rock-wall': T_ROCK }, masks: { 'rock-wall': maskTexture() } };
    const set = new InstancedSet(
      [{ asset: 'rock-wall', at: [0, 0, 0], variant: 'red' } as Placement],
      flat.models as never,
      new Set(),
      seam as never,
    );
    const meshes = instancedMeshes(set);
    expect(meshes.length).toBe(1);
    expect(meshes[0]!.count).toBe(1);
    expect((meshes[0]!.material as THREE.Material).userData.tint).toBe(undefined);
    set.dispose();
  });

  it('N4 guard: cutaway hides and restores a tinted red placement and a default one', () => {
    const PIECE_COUNT = 3;
    const list = [
      { asset: 'rock-wall', at: [0, 0, 0] } as Placement,
      { asset: 'rock-wall', at: [4, 0, 0], variant: 'red' } as Placement,
      { asset: 'rock-wall', at: [8, 0, 0] } as Placement,
    ];
    const { models } = modelMap([], true);
    const seam = { tables: { 'rock-wall': T_ROCK }, masks: { 'rock-wall': maskTexture() } };
    const set = new InstancedSet(list, models as never, new Set(), seam as never);
    const meshes = instancedMeshes(set);
    expect(meshes.length).toBe(2);
    const red = meshes.find((m) => (m.material as THREE.Material).userData.tint !== undefined)!;
    const plain = meshes.find((m) => (m.material as THREE.Material).userData.tint === undefined)!;
    expect(red.count).toBe(1);
    expect(plain.count).toBe(2);
    const tmp = new THREE.Matrix4();
    const read = (mesh: THREE.InstancedMesh): number[][] => {
      const out: number[][] = [];
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, tmp);
        out.push([...tmp.elements]);
      }
      return out;
    };
    const beforeRed = read(red);
    const beforePlain = read(plain);
    set.cutaway([[3, -1, 5, 1]]);
    const cutRed = read(red);
    expect(cutRed[0]![0]).toBe(0);
    expect(cutRed[0]![5]).toBe(0);
    expect(cutRed[0]![10]).toBe(0);
    expect(read(plain)).toEqual(beforePlain);
    set.cutaway([]);
    expect(read(red)).toEqual(beforeRed);
    expect(read(plain)).toEqual(beforePlain);
    expect(meshes.reduce((n, m) => n + m.count, 0)).toBe(PIECE_COUNT);
    set.dispose();
  });

  it('A-F5: two red placements share one mesh and one material with the right matrices', () => {
    const list = [
      { asset: 'rock-wall', at: [0, 0, 0] } as Placement,
      { asset: 'rock-wall', at: [2, 0, 0], yaw: 90, variant: 'red' } as Placement,
      { asset: 'rock-wall', at: [4, 0, 0], scale: 2, variant: 'red' } as Placement,
    ];
    const { groups, models } = modelMap([], true);
    const sourceMaterial = (groups['rock-wall']!.children[0] as THREE.Mesh).material as THREE.Material;
    const seam = { tables: { 'rock-wall': T_ROCK }, masks: { 'rock-wall': maskTexture() } };
    const set = new InstancedSet(list, models as never, new Set(), seam as never);
    const meshes = instancedMeshes(set);
    expect(meshes.length).toBe(2);
    const red = meshes.find((m) => (m.material as THREE.Material).userData.tint !== undefined)!;
    const plain = meshes.find((m) => (m.material as THREE.Material).userData.tint === undefined)!;
    expect(red.count).toBe(2);
    expect(plain.count).toBe(1);
    expect(plain.material as THREE.Material).toBe(sourceMaterial);
    const scales = tintScales(T_ROCK, { rock: 'red' });
    const tintScale = (red.material as THREE.MeshStandardMaterial).userData.tint.tintScale as THREE.Vector3[];
    expect(tintScale.map((v) => v.toArray())).toEqual(scales.map((s) => [...s]));
    const tmp = new THREE.Matrix4();
    const redSlice = set.placementsOf('rock-wall').filter((p) => p.variant === 'red');
    for (let i = 0; i < red.count; i++) {
      red.getMatrixAt(i, tmp);
      expect(storedElements(tmp)).toEqual(storedElements(expectedMatrix(redSlice[i]!)));
    }
    plain.getMatrixAt(0, tmp);
    expect(storedElements(tmp)).toEqual(storedElements(expectedMatrix(set.placementsOf('rock-wall')[0]!)));
    set.dispose();
  });

  it('A-F4: dispose releases owned variant materials and keeps shared sources', () => {
    const list = [
      { asset: 'rock-wall', at: [0, 0, 0] } as Placement,
      { asset: 'rock-wall', at: [2, 0, 0], variant: 'red' } as Placement,
    ];
    const { groups, models } = modelMap([], true);
    const sourceMaterial = (groups['rock-wall']!.children[0] as THREE.Mesh).material as THREE.Material;
    const seam = { tables: { 'rock-wall': T_ROCK }, masks: { 'rock-wall': maskTexture() } };
    const set = new InstancedSet(list, models as never, new Set(), seam as never);
    const meshes = instancedMeshes(set);
    const owned = meshes.map((m) => m.material as THREE.Material).find((m) => m !== sourceMaterial)!;
    expect(owned).toBeDefined();
    let ownedDisposed = 0;
    let sourceDisposed = 0;
    owned.addEventListener('dispose', () => {
      ownedDisposed += 1;
    });
    sourceMaterial.addEventListener('dispose', () => {
      sourceDisposed += 1;
    });
    set.dispose();
    expect(ownedDisposed).toBe(1);
    expect(sourceDisposed).toBe(0);
  });
});
