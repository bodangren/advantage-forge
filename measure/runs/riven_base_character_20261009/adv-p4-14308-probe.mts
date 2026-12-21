// Adversarial rerun probe (run 14308, head a02f77ba). Read-only: no production or test file changes.
// Run through heavy-run.sh: node --import tsx measure/runs/riven_base_character_20261009/adv-p4-14308-probe.mts
import * as THREE from 'three';
import baseDef from '../../../packs/riven-lands/assets/avatar-base.js';
import goblinDef from '../../../packs/riven-lands/assets/goblin-warrior.js';
import knightDef from '../../../packs/riven-lands/assets/knight.js';
import { RIVEN } from '../../../packs/riven-lands/assets/parts/humanoid-kind.js';
import { buildAsset, collectBodies, type AssetDefinition } from '../../../src/asset.js';
import { sdf } from '../../../src/index.js';
import { rgb, setMaskSlot, type Rgb } from '../../../src/sdf/color.js';
import { ratio, slotTable } from '../../../src/variants.js';

const DEFS = { base: baseDef, knight: knightDef, goblin: goblinDef } as const;
type Key = keyof typeof DEFS;

function once<T>(work: () => Promise<T>): () => Promise<T> {
  let kept: Promise<T> | undefined;
  return () => (kept ??= work());
}

function withSlotDefault(def: AssetDefinition, slot: string, color: string): AssetDefinition {
  const variants = def.variants;
  const options = variants?.[slot];
  if (!variants || !options) throw new Error(`no slot ${slot}`);
  const first = Object.keys(options)[0]!;
  return { ...def, variants: { ...variants, [slot]: { ...options, [first]: color } } };
}

const built = Object.fromEntries(Object.entries(DEFS).map(([k, d]) => [k, once(() => buildAsset(d, { textureSize: 0 }))])) as Record<Key, () => Promise<{ root: THREE.Group }>>;

async function coverage(def: AssetDefinition, root: THREE.Object3D, slot: string) {
  const masked = await collectBodies(def, { maskSlot: slot });
  root.updateMatrixWorld(true);
  const meshes = new Map<string, THREE.Mesh>();
  root.traverse((o) => { if (o instanceof THREE.Mesh) meshes.set(o.name, o); });
  const scan = (only?: Set<string>) => {
    let hits = 0, scanned = 0; const bodies: string[] = [];
    const v = new THREE.Vector3();
    setMaskSlot(slot);
    try {
      for (const body of masked.pending) {
        if (only && !only.has(body.name)) continue;
        const mesh = meshes.get(body.name); if (!mesh) continue;
        const pos = (mesh.geometry as THREE.BufferGeometry).getAttribute('position'); if (!pos) continue;
        const base = rgb(body.options.color ?? '#cccccc');
        let bodyHits = 0;
        for (let i = 0; i < pos.count; i++) {
          v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(mesh.matrixWorld);
          scanned++;
          const c = body.shape.color(v.x, v.y, v.z, base);
          if (c[0] + c[1] + c[2] > 1e-6) { hits++; bodyHits++; }
        }
        if (bodyHits > 0) bodies.push(`${body.name}:${bodyHits}`);
      }
    } finally { setMaskSlot(null); }
    return { hits, scanned, bodies };
  };
  return scan();
}

/** Count vertices whose final colour changes when the slot's default colour becomes #ff00ff. */
async function colourChange(def: AssetDefinition, root: THREE.Object3D, slot: string) {
  const original = await collectBodies(def);
  const changedDef = withSlotDefault(def, slot, '#ff00ff');
  root.updateMatrixWorld(true);
  const meshes = new Map<string, THREE.Mesh>();
  root.traverse((o) => { if (o instanceof THREE.Mesh) meshes.set(o.name, o); });
  // Evaluate original colours first (the last collectBodies set the default slot colours).
  const v = new THREE.Vector3();
  const samples: { body: string; x: number; y: number; z: number; base: Rgb; c0: Rgb }[] = [];
  for (const body of original.pending) {
    const mesh = meshes.get(body.name); if (!mesh) continue;
    const pos = (mesh.geometry as THREE.BufferGeometry).getAttribute('position'); if (!pos) continue;
    const base = rgb(body.options.color ?? '#cccccc');
    for (let i = 0; i < pos.count; i += 2) {
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(mesh.matrixWorld);
      samples.push({ body: body.name, x: v.x, y: v.y, z: v.z, base, c0: body.shape.color(v.x, v.y, v.z, base) });
    }
  }
  const changed = await collectBodies(changedDef);
  const changedByName = new Map(changed.pending.map((b) => [b.name, b]));
  let changedCount = 0; const bodies = new Set<string>();
  for (const s of samples) {
    const body = changedByName.get(s.body); if (!body) continue;
    // The body option color can itself be a tint reference: resolve it with the changed slot colors.
    const base1 = rgb(body.options.color ?? '#cccccc');
    const c1 = body.shape.color(s.x, s.y, s.z, base1);
    if (Math.abs(c1[0] - s.c0[0]) + Math.abs(c1[1] - s.c0[1]) + Math.abs(c1[2] - s.c0[2]) > 1e-6) {
      changedCount++; bodies.add(s.body);
    }
  }
  return { sampled: samples.length, changedCount, bodies: [...bodies] };
}

for (const key of Object.keys(DEFS) as Key[]) {
  const def = DEFS[key];
  console.log(`\n=== ${key} slots=${JSON.stringify(Object.keys(def.variants ?? {}))}`);
  for (const slot of Object.keys(def.variants ?? {})) {
    const opts = def.variants![slot]!;
    const names = Object.keys(opts);
    const colours = names.map((n) => rgb(opts[n] as string));
    let minPair = Infinity;
    for (let i = 0; i < colours.length; i++) for (let j = i + 1; j < colours.length; j++)
      minPair = Math.min(minPair, Math.abs(colours[i]![0] - colours[j]![0]) + Math.abs(colours[i]![1] - colours[j]![1]) + Math.abs(colours[i]![2] - colours[j]![2]));
    const { root } = await built[key]();
    const cov = await coverage(def, root, slot);
    const chg = await colourChange(def, root, slot);
    console.log(`  slot ${slot}: options=[${names.join(',')}] minPairLin=${minPair.toFixed(4)} maskHits=${cov.hits}/${cov.scanned} bodies=[${cov.bodies.join(',')}] colourChange=${chg.changedCount}/${chg.sampled} on [${chg.bodies.join(',')}]`);
  }
  const presets = def.presets ?? {};
  for (const [name, picks] of Object.entries(presets)) {
    const slots = Object.keys(def.variants ?? {});
    const missing = slots.filter((s) => !(s in picks));
    const unknown = Object.entries(picks).filter(([s, o]) => !(def.variants?.[s] && o in def.variants[s]!));
    const differs = Object.entries(picks).filter(([s, o]) => o !== Object.keys(def.variants?.[s] ?? {})[0]);
    console.log(`  preset ${name}: picks=${JSON.stringify(picks)} missingSlots=[${missing.join(',')}] unknown=${JSON.stringify(unknown)} differsFromDefault=[${differs.map(([s, o]) => `${s}:${o}`).join(',')}]`);
  }
}

// Knight iris details.
{
  const def = knightDef;
  const data = await collectBodies(def);
  const skin = data.pending.find((b) => b.name === 'skin')!;
  const [ex, ey] = RIVEN.eye;
  const points: [string, number, number][] = [['+x', ex + 0.008, ey], ['-x', -(ex + 0.008), ey]];
  const base: Rgb = [0.5, 0.5, 0.5];
  const hits = points.map(([, x, y]) => sdf.raycast(skin.shape, [x, y, 1], [0, 0, -1]));
  console.log('\n=== knight iris default');
  const defCols = hits.map((h) => h ? skin.shape.color(h[0], h[1], h[2], base) : null);
  console.log(`  points default colours ${JSON.stringify(defCols)} expected brown #5a4030 linear ${JSON.stringify(rgb('#5a4030'))}`);
  const masked = await collectBodies(def, { maskSlot: 'eyes' });
  const mskin = masked.pending.find((b) => b.name === 'skin')!;
  setMaskSlot('eyes');
  let masks: (Rgb | null)[];
  try { masks = hits.map((h) => h ? mskin.shape.color(h[0], h[1], h[2], [0, 0, 0]) : null); } finally { setMaskSlot(null); }
  console.log(`  iris masks ${JSON.stringify(masks)}`);
  const changed = await collectBodies(withSlotDefault(def, 'eyes', '#ff00ff'));
  const cskin = changed.pending.find((b) => b.name === 'skin')!;
  console.log(`  changed default #ff00ff iris colours ${JSON.stringify(hits.map((h) => h ? cskin.shape.color(h[0], h[1], h[2], base) : null))} expected ${JSON.stringify(rgb('#ff00ff'))}`);
  const slots = slotTable(def.variants);
  const eyes = slots.find((s) => s.name === 'eyes')!;
  for (const [preset, picks] of Object.entries(def.presets ?? {})) {
    const opt = picks.eyes!;
    const r = ratio(eyes, opt);
    const out = hits.map((h, i) => {
      const c = defCols[i]!;
      return [c[0] * (1 + (r[0] - 1) * 1), c[1] * (1 + (r[1] - 1) * 1), c[2] * (1 + (r[2] - 1) * 1)];
    });
    console.log(`  preset ${preset} eyes=${opt} expected linear ${JSON.stringify(eyes.options[opt])} recolour ${JSON.stringify(out)}`);
  }
}
