/**
 * F1 pin (review-a F1, review-c F1): the production portrait mask reader
 * (`maskMaterial` in `src/avatar-review/portraits.ts`, around line 126) reads
 * `material.userData.tint.tintMask.value`.
 *
 * The `userData.tint` contract as of f1b34259 (the shape before this track):
 *   `{ tintMask: { value: Texture }, tintScale: { value: Vector3[4] } }`
 * A composed tinted avatar must expose the real mask texture at that path.
 * At HEAD `compose.ts` stores the raw texture, so `.value` is undefined and
 * the portrait reader falls back to null (black masks).
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { composeAvatar, type AvatarModel, type VariantTable } from '../../src/apk3d/avatar/compose.js';

const table: VariantTable = {
  slots: {
    skin: { channel: 'R', default: 'fair', options: { fair: [0.8, 0.5, 0.4], deep: [0.1, 0.05, 0.02] } },
  },
  presets: {},
  mask: 'tintMask',
};

/** A base with a head bone, a skin body with a map, and the tint mask texture. */
function base(mask: THREE.Texture): AvatarModel {
  const scene = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = 'hips';
  scene.add(hips);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  const body = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: new THREE.Texture() }));
  body.name = 'skin';
  scene.add(body);
  return { scene, animations: [], variants: table, equip: null, tintMask: mask };
}

describe('portrait mask contract', () => {
  it('F1: a composed tinted material exposes the mask at userData.tint.tintMask.value', () => {
    const mask = new THREE.Texture();
    const avatar = composeAvatar(base(mask), { pieces: [], tints: { skin: 'deep' } });
    const tinted = avatar.materials.find((m) => (m as THREE.Material).userData.tint);
    expect(tinted).toBeDefined();
    const tint = (tinted as THREE.Material).userData.tint as {
      tintMask: { value: unknown };
      tintScale: { value: unknown[] };
    };
    expect(tint.tintMask.value).toBe(mask);
    expect(tint.tintScale.value).toHaveLength(4);
  });
});
