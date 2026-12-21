import { Bone, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import baseDef from '../../packs/riven-lands/assets/avatar-base.js';
import armor from '../../packs/riven-lands/assets/leather-armor.js';
import helmet from '../../packs/riven-lands/assets/iron-helmet.js';
import table from '../../packs/riven-lands/sockets.js';
import { collectBodies, type AssetDefinition } from '../../src/asset.js';
import { SOCKETS } from '../../src/equip.js';
import { buildToGlb } from '../../src/pipeline.js';
import { avatarModelOf, composeAvatar, loadoutErrors, nodeName, tintScales, type AvatarPiece } from '../../src/apk3d/avatar/compose.js';
import { STARTER_SETS } from '../../src/apk3d/avatar/starters.js';

async function load(def: AssetDefinition) {
  const source = `packs/riven-lands/assets/${def.name}.ts`;
  const { glb } = await buildToGlb(def, source, 0, undefined, undefined, undefined, table);
  return avatarModelOf(await new GLTFLoader().parseAsync(new Uint8Array(glb).buffer, ''));
}

async function build() {
  const base = await load(baseDef);
  const pieces = [{ id: armor.name, model: await load(armor) }, { id: helmet.name, model: await load(helmet) }] as const;
  return { base, pieces, dress: () => composeAvatar(base, { pieces }) };
}
let pending: ReturnType<typeof build> | undefined;
const fixtures = () => pending ??= build();

function onBone(piece: AvatarPiece, bone: string) {
  const eq = piece.model.equip!;
  return { ...piece, model: { ...piece.model, equip: { ...eq, attach: [{ ...eq.attach[0]!, bone }] } } };
}

it('[guard] CP-0 loads three vertex-color GLBs with the Riven skeleton', async () => {
  const { base, pieces } = await fixtures();
  const bones = base.scene.getObjectsByProperty('isBone', true);
  expect(bones).toHaveLength(20);
  const { skeleton } = await collectBodies(baseDef);
  expect(bones.map(b => b.name).sort()).toEqual(Object.keys(skeleton!).map(nodeName).sort());
  for (const model of [base, ...pieces.map(p => p.model)]) expect(model.tintMask).toBeNull();
}, 600_000);

it('[guard] CP-1 accepts both pieces', async () => {
  expect(loadoutErrors((await fixtures()).pieces)).toEqual([]);
});

it('[guard] CP-2 attaches both holders and resolves a dotted GLB bone', async () => {
  const { base, pieces, dress } = await fixtures();
  const { model } = dress();
  for (const name of ['leather-armor@chest', 'iron-helmet@head']) expect(model.getObjectByName(name)).toBeDefined();
  // Neither real attachment has a dot. Probe the loader's name conversion separately.
  const probe = composeAvatar(base, { pieces: [onBone(pieces[1], 'hand.L')] });
  expect(probe.model.getObjectByName('iron-helmet@hand.L')?.parent?.name).toBe('handL');
});

for (const [index, def, socket] of [[0, armor, 'chest'], [1, helmet, 'head']] as const) {
  it(`[guard] CP-3 ${def.name} attaches to the base bone`, async () => {
    const { base, pieces, dress } = await fixtures();
    const { model } = dress();
    const attachments = pieces[index].model.equip!.attach;
    expect(attachments).toHaveLength(1);
    for (const { bone } of attachments) {
      const parent = model.getObjectByName(nodeName(bone));
      expect(parent).toBeInstanceOf(Bone);
      expect(model.getObjectByName(`${def.name}@${bone}`)?.parent).toBe(parent);
    }
    const probe = composeAvatar(base, { pieces: [onBone(pieces[index], 'hand.L')] });
    expect(probe.model.getObjectByName(`${def.name}@hand.L`)?.parent).toBe(probe.model.getObjectByName('handL'));
  });

  it(`[guard] CP-4 ${def.name} origin meets the Riven socket`, async () => {
    const { dress } = await fixtures();
    const target = new Vector3(...table.sockets[socket]!.at);
    expect(target.distanceTo(new Vector3(...SOCKETS[socket].at))).toBeGreaterThan(0.05);
    const { root } = dress();
    root.updateMatrixWorld(true);
    const holder = root.getObjectByName(`${def.name}@${socket}`)!;
    const point = new Vector3(...(def.equip!.origin ?? [0, 0, 0])).applyMatrix4(holder.matrixWorld);
    expect(point.distanceTo(target)).toBeLessThanOrEqual(0.005);
  });
}

it('[guard] CP-5a the helmet hides hair but keeps skin visible', async () => {
  const { model } = (await fixtures()).dress();
  const hair = model.getObjectByName('hair')!;
  expect(hair.visible).toBe(false);
  hair.traverseVisible(() => { throw new Error('visible hair subtree'); });
  expect(model.getObjectByName('skin')?.visible).toBe(true);
});

it('[guard] CP-5b the armor hides the undershirt', async () => {
  expect((await fixtures()).dress().model.getObjectByName('undershirt')?.visible).toBe(false);
});

it('[guard] CP-6 covers all starter sets', async () => {
  await fixtures();
  expect(STARTER_SETS).toHaveLength(15);
});
for (const set of STARTER_SETS) {
  it(`[guard] CP-6 ${set.id}`, async () => {
    const scales = tintScales((await fixtures()).base.variants!, set.tints);
    expect(scales).toHaveLength(4);
    for (const rgb of scales) {
      expect(rgb).toHaveLength(3);
      expect(rgb.every(v => Number.isFinite(v) && v > 0)).toBe(true);
    }
  });
}
for (const preset of ['sunny', 'forest', 'night', 'frost']) {
  it(`[guard] CP-7 ${preset}`, async () => {
    expect(tintScales((await fixtures()).base.variants!, preset)).toHaveLength(4);
  });
}

it('[fixture] CP-8 names the missing bone', async () => {
  const { base, pieces } = await fixtures();
  expect(() => composeAvatar(base, { pieces: [onBone(pieces[1], 'plume')] }))
    .toThrowError(/^iron-helmet: the base has no bone 'plume'$/);
});

it('[fixture] CP-9a rejects a hair option in cloth', async () => {
  const variants = (await fixtures()).base.variants!;
  expect(variants.slots.hair!.options.teal).toBeDefined();
  const knight = STARTER_SETS.find(set => set.id === 'knight')!;
  expect(() => tintScales(variants, { ...knight.tints, cloth: 'teal' })).toThrowError(/^no option 'teal' in color slot 'cloth'$/);
});

it('[fixture] CP-9b names the unknown slot', async () => {
  const { base } = await fixtures();
  expect(() => tintScales(base.variants!, { outfit: 'sky' })).toThrowError(/^no color slot 'outfit'$/);
});
