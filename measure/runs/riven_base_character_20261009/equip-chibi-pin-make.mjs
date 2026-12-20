// The throwaway generator of tests/fixtures/equip-chibi-pin.json (track riven_base_character_20261009,
// Phase 3 Task 1, pin first). It reads the UNCHANGED src/equip.ts of the root it is given.
//
//   make   <root>            collect the declarations (synthetic list + every equip block of assets/)
//                            and print the pin text
//   replay <root> <pinfile>  read the declarations of a committed pin and print the pin text again
//
// Run it with the working directory set to <root>, with node_modules linked there:
//   cd <root> && node --import tsx <this file> make <root> > pin.json
// `replay` on a `git archive` of phase_base_sha must print the committed file byte for byte.
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [mode, rootArg, pinArg] = process.argv.slice(2);
if (!['make', 'replay'].includes(mode ?? '') || !rootArg) throw new Error('usage: make <root> | replay <root> <pinfile>');
const root = resolve(rootArg);
const equip = await import(pathToFileURL(join(root, 'src/equip.ts')).href);
const { BASE_JOINTS, SOCKETS, HAND_FIT, resolveEquip, validateEquip, jointOf } = equip;

const SYNTHETIC = [
  // One declaration for each of the 11 sockets.
  ['hair', { slot: 'hair', hides: ['hair'] }],
  ['head', { slot: 'head', origin: [0, 0.2, 0], hides: ['hair'] }],
  ['chest', { slot: 'chest', fitScale: 2, origin: [0, 0.05, 0], hides: ['undershirt'] }],
  ['shoulders', { slot: 'shoulders', fitScale: 2, origin: [0.12, 0.3, 0] }],
  ['back', { slot: 'back', fitScale: 2, origin: [0, 0.4, -0.1] }],
  ['hands', { slot: 'hands', fitScale: 2, origin: [0.1, 0.1, 0] }],
  ['waist', { slot: 'waist', fitScale: 2, origin: [0, 0.2, 0] }],
  ['feet', { slot: 'feet', fitScale: 2, origin: [0.07, 0.12, 0], hides: ['shoes'] }],
  ['grip.R', { slot: 'mainhand', fitScale: HAND_FIT, origin: [0, 0.1, 0] }],
  ['grip.L', { slot: 'offhand', fitScale: HAND_FIT, origin: [0, 0.1, 0] }],
  ['shield', { slot: 'offhand', hold: 'shield', fitScale: HAND_FIT, origin: [0, 0, 0.02], rotate: [0, 0, 0] }],
  // The mirrored pair (hands, feet) and the mirrored copy (shoulders), with the scale of 1.
  ['pair hands 1x', { slot: 'hands', origin: [0.05, 0.05, 0.01] }],
  ['pair feet 1x', { slot: 'feet', origin: [0.07, 0.12, 0] }],
  ['copy shoulders 1x', { slot: 'shoulders', origin: [0.1, 0.2, 0.02] }],
  // A body frame, a two-handed weapon, a display-only stand, and the hair forms.
  ['frame body', { slot: 'mainhand', frame: 'body', origin: [0, 0.05, -0.07] }],
  ['frame body offhand', { slot: 'offhand', frame: 'body', origin: [0.02, 0.05, -0.03] }],
  ['twoHanded', { slot: 'mainhand', fitScale: HAND_FIT, twoHanded: true, origin: [0, 0.2, 0] }],
  ['displayOnly', { slot: 'head', origin: [0, 0.2, 0], hides: ['hair'], displayOnly: ['stand'] }],
  ['fullHair', { slot: 'head', fullHair: true, origin: [0, 0.2, 0] }],
  ['tuckHair', { slot: 'head', tuckHair: true, origin: [0, 0.2, 0] }],
  ['capped default', { slot: 'head' }],
  // A piece with origin, rotate, and offset together, and a piece with rotate only.
  ['origin rotate offset', { slot: 'head', origin: [0.01, 0.05, -0.02], rotate: [-20, 15, 5], offset: [0.002, -0.003, 0.004] }],
  ['rotate only chest', { slot: 'chest', fitScale: 2, rotate: [10, -5, 3], offset: [0, 0.01, 0] }],
  ['grip rotate offset', { slot: 'mainhand', origin: [0, 0.12, 0.01], rotate: [0, 90, 0], offset: [0.003, 0, -0.002] }],
];

const VALIDATE_DECLS = [
  ['hair', { slot: 'hair' }],
  ['head', { slot: 'head' }],
  ['chest', { slot: 'chest' }],
  ['shoulders', { slot: 'shoulders' }],
  ['back', { slot: 'back' }],
  ['hands', { slot: 'hands' }],
  ['waist', { slot: 'waist' }],
  ['feet', { slot: 'feet' }],
  ['grip.R', { slot: 'mainhand' }],
  ['grip.L', { slot: 'offhand' }],
  ['shield', { slot: 'offhand', hold: 'shield' }],
];
const VALIDATE_SCALES = [0.65, 1, 1.25, 2, 1 / 0.45, 1 / 0.72];
const JOINT_BONES = [...Object.keys(BASE_JOINTS), 'knife.R', 'hand.R', 'shin.R', 'forearm.R', 'upperarm.R'];

const text = (eq) => JSON.stringify(resolveEquip(eq));
const outcome = (eq) => {
  try {
    validateEquip(eq, ['body']);
    return 'ok';
  } catch (error) {
    return error.message;
  }
};
const jointText = (bone) => {
  try {
    return JSON.stringify(jointOf(bone));
  } catch (error) {
    return `throws: ${error.message}`;
  }
};
const clone = (value) => JSON.parse(JSON.stringify(value));

let synthetic;
let real;
if (mode === 'replay') {
  const old = JSON.parse(readFileSync(resolve(pinArg), 'utf8'));
  synthetic = old.synthetic.map((e) => ({ name: e.name, declaration: e.declaration }));
  real = old.real.map((e) => ({ asset: e.asset, declaration: e.declaration }));
} else {
  synthetic = SYNTHETIC.map(([name, declaration]) => ({ name, declaration: clone(declaration) }));
  real = [];
  for (const file of readdirSync(join(root, 'assets')).filter((f) => f.endsWith('.ts')).sort()) {
    const mod = await import(pathToFileURL(join(root, 'assets', file)).href);
    const eq = mod.default?.equip;
    if (eq) real.push({ asset: file.replace(/\.ts$/, ''), declaration: clone(eq) });
  }
}

const pin = {
  note: 'Pinned from the unchanged src/equip.ts at 465a94d0 (track riven_base_character_20261009, Phase 3 Task 1). Do not edit by hand: regenerate with measure/runs/riven_base_character_20261009/equip-chibi-pin-make.mjs.',
  counts: { pin_synthetic: synthetic.length, pin_real: real.length },
  constants: { BASE_JOINTS: clone(BASE_JOINTS), SOCKETS: clone(SOCKETS), HAND_FIT },
  synthetic: synthetic.map((e) => ({ ...e, text: text(e.declaration) })),
  real: real.map((e) => ({ ...e, text: text(e.declaration) })),
  validate: VALIDATE_DECLS.flatMap(([socket, declaration]) =>
    VALIDATE_SCALES.map((fitScale) => ({ socket, declaration, fitScale, outcome: outcome({ ...declaration, fitScale }) })),
  ),
  joints: [...JOINT_BONES, 'no-such-bone', 'chest.R'].map((bone) => ({ bone, text: jointText(bone) })),
};
pin.counts.pin_validate = pin.validate.length;
pin.counts.pin_joints = pin.joints.length;
process.stdout.write(`${JSON.stringify(pin, null, 1)}\n`);
