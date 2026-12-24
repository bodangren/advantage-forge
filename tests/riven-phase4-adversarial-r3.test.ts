import { describe, expect, it } from 'vitest';
import chibiBaseDef from '../assets/avatar-base.js';
import towerShieldDef from '../assets/tower-shield.js';
import baseDef from '../packs/riven-lands/assets/avatar-base.js';
import goblinDef from '../packs/riven-lands/assets/goblin-warrior.js';
import knightDef from '../packs/riven-lands/assets/knight.js';
import { buildAsset } from '../src/asset.js';
import type { AssetDefinition } from '../src/asset.js';
import { CHIBI_SOCKET_TABLE, wearAsset } from '../src/equip.js';
import { THREE } from '../src/index.js';
import { readAnchorTable } from './helpers/riven-fit-anchors.js';

// Phase 4 adversarial rerun 3 rows (run 14355, track riven_base_character_20261009). The rerun
// attacks the stale-number class: a document states a number measured from a built asset, and a
// later base, knight, goblin, or Chibi Quest rework silently changes the live value. The prior
// rounds bound the fit.md head cell (ADV3-22c to ADV3-22f) and the knight eyes slot (ADV4-20 to
// ADV4-27). ADV3-19 binds only the arithmetic inside the shield cell. These rows bind what stayed
// unbound: the live chibi tower-shield worn height behind the shield cell (ADV4-28), and the three
// live heights that the Phase 5 measures record for the base, the knight, and the goblin warrior
// (ADV4-29). Each title starts with [adv]. No row edits a production file and no row runs a
// textured build.

const LONG = { timeout: 600_000 };

/** World-space bounds of every mesh, or of the meshes whose name starts with `prefix`. */
function worldBounds(root: THREE.Object3D, prefix?: string): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (prefix && !o.name.startsWith(prefix)) return;
    const pos = (o.geometry as THREE.BufferGeometry).getAttribute('position');
    if (!pos) return;
    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(o.matrixWorld);
      box.expandByPoint(v);
    }
  });
  return box;
}

describe('adversarial rerun 3: the shield cell keeps a live base number', () => {
  it('[adv] ADV4-28 the chibi tower shield is 0.47 m tall on the worn chibi base, and the shield cell states that live number', LONG, async () => {
    // The shield fit shape of packs/riven-lands/fit.md and the SHIELD_HALF_HEIGHT helper state
    // 0.47 m for the chibi tower shield (0.752 m at the Riven height ratio, half height 0.376 m).
    // ADV3-19 binds only the arithmetic of the cell text. This row binds the base number to the
    // live worn build, so a Chibi Quest shield rework cannot silently stale the Riven contract.
    const wornDef: AssetDefinition = wearAsset(chibiBaseDef, [{ name: 'tower-shield', def: towerShieldDef }], CHIBI_SOCKET_TABLE);
    const { root } = await buildAsset(wornDef, { textureSize: 0 });
    const box = worldBounds(root, 'tower-shield');
    expect(box.isEmpty(), 'the worn build carries the tower-shield meshes').toBe(false);
    const height = box.max.y - box.min.y;
    expect(height, `worn tower-shield height ${height} m`).toBeGreaterThan(0.4);
    expect(Math.abs(height - 0.47), `worn tower-shield height ${height} m vs the stated 0.47 m`).toBeLessThanOrEqual(0.005);
    const shieldRow = readAnchorTable().find((row) => row.socket === 'shield')!;
    expect(shieldRow.fitShape, 'the shield fit shape states the live 0.47 m').toContain('0.47 m becomes 0.752 m');
    expect(shieldRow.fitShape, 'the shield fit shape states the half height').toContain('half height is 0.376 m');
  });
});

describe('adversarial rerun 3: the recorded Phase 5 measures still match the live builds', () => {
  // The recorded heights of the three rigs. The art rounds of riven_game_set_20261009 gave the
  // base the sculpted body (1.607 m with hair) and reworked the goblin warrior (1.511 m, ear tips
  // to the boot soles). The knight keeps its Phase 5 measure of 1.931 m. A later rework that moves
  // a height must update the record; this row makes a silent move loud.
  const MEASURES = [
    ['base', baseDef, 1.607],
    ['knight', knightDef, 1.931],
    ['goblin', goblinDef, 1.511],
  ] as const;
  it('[adv] ADV4-29 the built Riven base, knight, and goblin warrior heights equal the recorded measures within 5 mm', LONG, async () => {
    expect(MEASURES.length, 'recorded measures checked').toBe(3);
    for (const [key, def, want] of MEASURES) {
      const { root } = await buildAsset(def, { textureSize: 0 });
      const box = worldBounds(root);
      expect(box.isEmpty(), `${key} build has meshes`).toBe(false);
      const height = box.max.y - box.min.y;
      expect(Math.abs(height - want), `${key} live height ${height.toFixed(4)} m vs the recorded ${want} m`).toBeLessThanOrEqual(0.005);
    }
  });
});
