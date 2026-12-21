// Adversarial rerun 3 probe (run 14355, head e09b7230). Read-only: no production or test file changes.
// Run through heavy-run.sh: node --import tsx measure/runs/riven_base_character_20261009/adv-p4-14355-probe.mts
//
// Purpose: compare every document number measured from the built base, knight, or goblin against
// the live in-process fast build, and measure the chibi tower shield worn height that fit.md:82
// and tests/helpers/riven-fit-anchors.ts:33-34 state as 0.47 m.
import * as THREE from 'three';
import chibiBaseDef from '../../../assets/avatar-base.js';
import towerShieldDef from '../../../assets/tower-shield.js';
import baseDef from '../../../packs/riven-lands/assets/avatar-base.js';
import goblinDef from '../../../packs/riven-lands/assets/goblin-warrior.js';
import knightDef from '../../../packs/riven-lands/assets/knight.js';
import { RIVEN_GOBLIN } from '../../../packs/riven-lands/assets/parts/goblin-kind.js';
import { buildAsset } from '../../../src/asset.js';
import { CHIBI_SOCKET_TABLE, wearAsset } from '../../../src/equip.js';

function stats(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  let triangles = 0;
  let meshes = 0;
  const v = new THREE.Vector3();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    meshes++;
    const g = o.geometry as THREE.BufferGeometry;
    const pos = g.getAttribute('position');
    if (!pos) return;
    if (g.index) triangles += g.index.count / 3;
    else triangles += pos.count / 3;
    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(o.matrixWorld);
      box.expandByPoint(v);
    }
  });
  return { meshes, triangles: Math.round(triangles), min: box.min, max: box.max, height: box.max.y };
}

const out: Record<string, unknown> = {};

// 1. The three Phase 4 rigs: live fast-build measures (plan Phase 5 records height and triangles
//    from the round-3 textured builds: base 1.612 m / 39308, knight 1.931 m / 74251, goblin
//    1.545 m / 40440).
for (const [key, def] of [['base', baseDef], ['knight', knightDef], ['goblin', goblinDef]] as const) {
  const { root } = await buildAsset(def, { textureSize: 0 });
  out[key] = stats(root);
}

// 2. The goblin head joint and scale (plan Phase 4 Task 2 records 0.79 m for the scaled copy era;
//    the round 3 rework moved joints, so measure the live table value).
out.goblinHeadJoint = RIVEN_GOBLIN.joints.head;
out.goblinScale = RIVEN_GOBLIN.scale;

// 3. The chibi tower shield worn height: fit.md:82 and tests/helpers/riven-fit-anchors.ts:33-34
//    state 0.47 m (0.752 m at the Riven height ratio). Dress the chibi base with the shield
//    through the default chibi table and measure the shield mesh bounds in the worn frame.
const wornDef = wearAsset(chibiBaseDef, [{ name: 'tower-shield', def: towerShieldDef }], CHIBI_SOCKET_TABLE);
const worn = await buildAsset(wornDef, { textureSize: 0 });
out.worn = stats(worn.root);
// The shield meshes carry the piece name prefix.
const shieldBox = new THREE.Box3();
{
  const v = new THREE.Vector3();
  worn.root.updateMatrixWorld(true);
  worn.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.name.startsWith('tower-shield')) return;
    const pos = (o.geometry as THREE.BufferGeometry).getAttribute('position');
    if (!pos) return;
    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(o.matrixWorld);
      shieldBox.expandByPoint(v);
    }
  });
}
out.towerShieldWorn = {
  min: shieldBox.min,
  max: shieldBox.max,
  height: shieldBox.max.y - shieldBox.min.y,
  expect: 0.47,
};

console.log(JSON.stringify(out, (k, v) => (v instanceof THREE.Vector3 ? [+v.x.toFixed(6), +v.y.toFixed(6), +v.z.toFixed(6)] : v), 2));
