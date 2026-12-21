import { describe, expect, it } from 'vitest';
import baseDef from '../packs/riven-lands/assets/avatar-base.js';
import goblinDef from '../packs/riven-lands/assets/goblin-warrior.js';
import knightDef from '../packs/riven-lands/assets/knight.js';
import { RIVEN } from '../packs/riven-lands/assets/parts/humanoid-kind.js';
import { buildAsset, collectBodies } from '../src/asset.js';
import type { AssetDefinition } from '../src/asset.js';
import { THREE, sdf } from '../src/index.js';
import { rgb, setMaskSlot } from '../src/sdf/color.js';
import type { Rgb } from '../src/sdf/color.js';
import { ratio, slotTable } from '../src/variants.js';

// Phase 4 adversarial rerun rows (run 14308, track riven_base_character_20261009). The rerun confirms
// the ADV4-F1 remediation (commit 63a6a21f) and attacks the remediated slots, presets, and build
// determinism. Each title starts with [adv]. No row edits a production file and no row runs a
// textured build.

const LONG = { timeout: 600_000 };

function once<T>(work: () => Promise<T>): () => Promise<T> {
  let kept: Promise<T> | undefined;
  return () => (kept ??= work());
}

const collected = {
  base: once(() => collectBodies(baseDef)),
  knight: once(() => collectBodies(knightDef)),
  goblin: once(() => collectBodies(goblinDef)),
};

const built = {
  base: once(() => buildAsset(baseDef, { textureSize: 0 })),
  knight: once(() => buildAsset(knightDef, { textureSize: 0 })),
  goblin: once(() => buildAsset(goblinDef, { textureSize: 0 })),
};

type AssetKey = 'base' | 'knight' | 'goblin';
const DEFS: Readonly<Record<AssetKey, AssetDefinition>> = { base: baseDef, knight: knightDef, goblin: goblinDef };

/** A copy of the definition with the default option of one slot set to `color`. */
function withSlotDefault(def: AssetDefinition, slot: string, color: string): AssetDefinition {
  const variants = def.variants;
  const options = variants?.[slot];
  if (!variants || !options) throw new Error(`the asset has no slot '${slot}'`);
  const first = Object.keys(options)[0]!;
  return { ...def, variants: { ...variants, [slot]: { ...options, [first]: color } } };
}

interface Coverage {
  readonly hits: number;
  readonly scanned: number;
  readonly bodies: readonly string[];
  readonly fine: boolean;
}

/** The same hit-count method as ADV4-20: a coarse vertex scan, then a full scan when it sees nothing. */
async function slotCoverage(def: AssetDefinition, root: THREE.Object3D, slot: string, carriers: readonly string[] = []): Promise<Coverage> {
  const masked = await collectBodies(def, { maskSlot: slot });
  root.updateMatrixWorld(true);
  const meshes = new Map<string, THREE.Mesh>();
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) meshes.set(o.name, o);
  });
  const scan = (strideOf: (count: number) => number, only?: ReadonlySet<string>): { hits: number; scanned: number; bodies: string[] } => {
    let hits = 0;
    let scanned = 0;
    const bodies: string[] = [];
    const v = new THREE.Vector3();
    setMaskSlot(slot);
    try {
      for (const body of masked.pending) {
        if (only && !only.has(body.name)) continue;
        const mesh = meshes.get(body.name);
        if (!mesh) continue;
        const pos = (mesh.geometry as THREE.BufferGeometry).getAttribute('position');
        if (!pos) continue;
        const base = rgb(body.options.color ?? '#cccccc');
        const step = Math.max(1, strideOf(pos.count));
        let bodyHits = 0;
        for (let i = 0; i < pos.count; i += step) {
          v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(mesh.matrixWorld);
          scanned++;
          const c = body.shape.color(v.x, v.y, v.z, base);
          if (c[0] + c[1] + c[2] > 1e-6) {
            hits++;
            bodyHits++;
          }
        }
        if (bodyHits > 0) bodies.push(body.name);
      }
    } finally {
      setMaskSlot(null);
    }
    return { hits, scanned, bodies };
  };
  const coarse = scan((n) => Math.floor(n / 120));
  if (coarse.hits === 0) {
    const fine = scan(() => 1);
    return { ...fine, fine: true };
  }
  let hits = coarse.hits;
  let scanned = coarse.scanned;
  const bodies = new Set(coarse.bodies);
  const missing = carriers.filter((name) => !bodies.has(name));
  if (missing.length > 0) {
    const extra = scan(() => 1, new Set(missing));
    hits += extra.hits;
    scanned += extra.scanned;
    for (const name of extra.bodies) bodies.add(name);
  }
  return { hits, scanned, bodies: [...bodies], fine: missing.length > 0 };
}

interface MaskHit {
  readonly body: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly mask: Rgb;
  readonly color: Rgb;
}

/** Full vertex scan of one slot's tint mask, with each masked vertex's default-mode colour. */
async function scanSlotMask(def: AssetDefinition, root: THREE.Object3D, slot: string): Promise<{
  scanned: number;
  hits: MaskHit[];
  sides: { positive: number; negative: number };
  bodies: Record<string, number>;
}> {
  const plain = await collectBodies(def);
  const masked = await collectBodies(def, { maskSlot: slot });
  root.updateMatrixWorld(true);
  const meshes = new Map<string, THREE.Mesh>();
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) meshes.set(o.name, o);
  });
  const found: { body: string; x: number; y: number; z: number; mask: Rgb }[] = [];
  let scanned = 0;
  const v = new THREE.Vector3();
  setMaskSlot(slot);
  try {
    for (const body of masked.pending) {
      const mesh = meshes.get(body.name);
      if (!mesh) continue;
      const pos = (mesh.geometry as THREE.BufferGeometry).getAttribute('position');
      if (!pos) continue;
      const base = rgb(body.options.color ?? '#cccccc');
      for (let i = 0; i < pos.count; i++) {
        v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(mesh.matrixWorld);
        scanned++;
        const m = body.shape.color(v.x, v.y, v.z, base);
        if (m[0] + m[1] + m[2] > 1e-6) found.push({ body: body.name, x: v.x, y: v.y, z: v.z, mask: m });
      }
    }
  } finally {
    setMaskSlot(null);
  }
  // collectBodies set the default slot colours; evaluate each masked vertex's default-mode colour.
  const plainByName = new Map(plain.pending.map((b) => [b.name, b]));
  const hits: MaskHit[] = [];
  const bodies: Record<string, number> = {};
  let positive = 0;
  let negative = 0;
  for (const f of found) {
    const body = plainByName.get(f.body);
    if (!body) continue;
    const base = rgb(body.options.color ?? '#cccccc');
    const color = body.shape.color(f.x, f.y, f.z, base);
    hits.push({ ...f, color });
    bodies[f.body] = (bodies[f.body] ?? 0) + 1;
    if (f.x > 0) positive++;
    else if (f.x < 0) negative++;
  }
  return { scanned, hits, sides: { positive, negative }, bodies };
}

function l1(a: Rgb, b: Rgb): number {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
}

async function irisPoints(def: AssetDefinition): Promise<{ hits: [number, number, number][]; masked: Rgb[]; colors: Rgb[] }> {
  const data = await collectBodies(def);
  const skin = data.pending.find((body) => body.name === 'skin');
  expect(skin, `${def.name} has a skin body`).toBeDefined();
  const [ex, ey] = RIVEN.eye;
  const base: Rgb = [0.5, 0.5, 0.5];
  const hits = [1, -1].map((sx) => {
    const h = sdf.raycast(skin!.shape, [sx * (ex + 0.008), ey, 1], [0, 0, -1]);
    expect(h, `${def.name} iris surface at x ${sx}`).not.toBeNull();
    return h as [number, number, number];
  });
  const colors = hits.map((h) => skin!.shape.color(h[0], h[1], h[2], base));
  const maskedData = await collectBodies(def, { maskSlot: 'eyes' });
  const maskedSkin = maskedData.pending.find((body) => body.name === 'skin')!;
  setMaskSlot('eyes');
  let masks: Rgb[];
  try {
    masks = hits.map((h) => maskedSkin.shape.color(h[0], h[1], h[2], [0, 0, 0]));
  } finally {
    setMaskSlot(null);
  }
  return { hits, masked: masks, colors };
}

// ----------------------------------------------------------------------------- all knight slots reach the mask

const KNIGHT_CARRIERS: Readonly<Record<string, readonly string[]>> = {
  eyes: ['skin'],
  hair: ['skin', 'hair'],
  skin: ['skin'],
  cloth: ['feathers', 'tabard', 'scarf', 'cape', 'shield-face'],
};

describe('adversarial rerun: every knight colour slot reaches the tint mask', () => {
  it('[adv] ADV4-21 all four knight colour slots reach the tint mask on their carrier bodies, including eyes', LONG, async () => {
    expect(Object.keys(knightDef.variants ?? {}), 'knight slots').toEqual(['eyes', 'hair', 'skin', 'cloth']);
    const { root } = await built.knight();
    for (const slot of Object.keys(knightDef.variants ?? {})) {
      const carriers = KNIGHT_CARRIERS[slot];
      expect(carriers, `carriers of the knight slot ${slot}`).toBeDefined();
      const coverage = await slotCoverage(knightDef, root, slot, carriers!);
      expect(coverage.scanned, `knight slot ${slot} vertices scanned`).toBeGreaterThan(100);
      expect(coverage.hits, `knight slot ${slot}: tint-mask vertex hits (bodies ${coverage.bodies.join(', ') || '(none)'})`).toBeGreaterThan(0);
      for (const carrier of carriers!) {
        expect(coverage.bodies, `knight slot ${slot} carrier body '${carrier}' (bodies ${coverage.bodies.join(', ')})`).toContain(carrier);
      }
    }
  });
});

// ----------------------------------------------------------------------------- knight eyes mask, default, presets

describe('adversarial rerun: the knight eyes slot reaches both irises for the default and every preset', () => {
  it('[adv] ADV4-22 the knight eyes mask covers the left and the right iris on the built mesh', LONG, async () => {
    const { root } = await built.knight();
    const scan = await scanSlotMask(knightDef, root, 'eyes');
    expect(scan.scanned, 'knight vertices scanned').toBeGreaterThan(40_000);
    expect(scan.hits.length, 'eyes tint-mask vertex hits').toBeGreaterThanOrEqual(2);
    expect(scan.sides.positive, 'left-side (x > 0) eyes mask hits').toBeGreaterThan(0);
    expect(scan.sides.negative, 'right-side (x < 0) eyes mask hits').toBeGreaterThan(0);
    expect(Object.keys(scan.bodies), 'bodies with the eyes mask').toEqual(['skin']);
    const maskedData = await collectBodies(knightDef, { maskSlot: 'eyes' });
    const maskedSkin = maskedData.pending.find((body) => body.name === 'skin')!;
    const plain = await collected.knight();
    const skin = plain.pending.find((body) => body.name === 'skin')!;
    const [ex, ey] = RIVEN.eye;
    const maskedVals: Rgb[] = [];
    setMaskSlot('eyes');
    try {
      for (const sx of [1, -1]) {
        const h = sdf.raycast(skin.shape, [sx * (ex + 0.008), ey, 1], [0, 0, -1]);
        expect(h, `iris surface at x ${sx}`).not.toBeNull();
        maskedVals.push(maskedSkin.shape.color(h![0], h![1], h![2], [0, 0, 0]));
      }
    } finally {
      setMaskSlot(null);
    }
    for (const [i, m] of maskedVals.entries()) {
      expect(Math.min(...m), `iris mask at side ${i === 0 ? 'x > 0' : 'x < 0'}`).toBeGreaterThan(0.99);
    }
  });

  it('[adv] ADV4-23 the knight iris default colour is the eyes slot default #5a4030 at both eyes', LONG, async () => {
    const eyes = knightDef.variants?.eyes;
    expect(Object.keys(eyes ?? {}), 'knight eyes options').toEqual(['brown', 'blue', 'green']);
    expect(Object.entries(eyes!)[0], 'knight eyes default option and colour').toEqual(['brown', '#5a4030']);
    // Frozen tests/riven-variants.test.ts V2 pins the Riven base eyes default to brown #5a4030.
    expect(Object.entries(baseDef.variants?.eyes ?? {})[0], 'base eyes default option and colour').toEqual(['brown', '#5a4030']);
    const expected = rgb('#5a4030');
    const points = await irisPoints(knightDef);
    for (const [i, c] of points.colors.entries()) {
      for (let k = 0; k < 3; k++) expect(c[k], `iris default colour channel ${k} at side ${i}`).toBeCloseTo(expected[k]!, 6);
      expect(l1(c, rgb('#3a2a1c')), 'the pre-fix fixed iris colour #3a2a1c is gone').toBeGreaterThan(0.01);
    }
    const changed = await collectBodies(withSlotDefault(knightDef, 'eyes', '#ff00ff'));
    const changedSkin = changed.pending.find((body) => body.name === 'skin')!;
    const pink = rgb('#ff00ff');
    const base: Rgb = [0.5, 0.5, 0.5];
    for (const [i, h] of points.hits.entries()) {
      const c = changedSkin.shape.color(h[0], h[1], h[2], base);
      for (let k = 0; k < 3; k++) expect(c[k], `iris colour with eyes default #ff00ff channel ${k} at side ${i}`).toBeCloseTo(pink[k]!, 6);
    }
  });

  const KNIGHT_PRESETS = [
    ['royal', 'blue'],
    ['warden', 'green'],
    ['champion', 'brown'],
  ] as const;
  it.each(KNIGHT_PRESETS)('[adv] ADV4-24 the knight preset %s (eyes %s) recolours both irises to the option colour', LONG, async (preset, option) => {
    const picks = knightDef.presets?.[preset];
    expect(picks, `knight preset ${preset}`).toBeDefined();
    expect(picks?.eyes, `preset ${preset} eyes pick`).toBe(option);
    const eyeSlot = slotTable(knightDef.variants).find((s) => s.name === 'eyes')!;
    const optionColor = eyeSlot.options[option];
    expect(optionColor, `eyes option ${option}`).toBeDefined();
    const r = ratio(eyeSlot, option);
    const points = await irisPoints(knightDef);
    const defaultColor = eyeSlot.options[eyeSlot.default]!;
    for (const [i, c] of points.colors.entries()) {
      const m = points.masked[i]!;
      const got = [0, 1, 2].map((k) => c[k]! * (1 + m[k]! * (r[k]! - 1)));
      for (let k = 0; k < 3; k++) expect(got[k]!, `preset ${preset} iris channel ${k} at side ${i} equals option ${option}`).toBeCloseTo(optionColor![k]!, 6);
      if (option !== eyeSlot.default) {
        expect(l1(optionColor!, defaultColor), `preset ${preset} eyes option ${option} differs from the default eyes colour`).toBeGreaterThan(0.01);
        expect(l1(got as unknown as Rgb, c), `preset ${preset} changes the iris colour from the default`).toBeGreaterThan(0.01);
      }
    }
  });
});

// ----------------------------------------------------------------------------- base and goblin eye presets

describe('adversarial rerun: the base and goblin eye presets recolour both irises', () => {
  for (const key of ['base', 'goblin'] as const) {
    it(`[adv] ADV4-25 the ${key} eye presets recolour the pure iris on both sides to the option colour`, LONG, async () => {
      const def = DEFS[key];
      const { root } = await built[key]();
      const eyes = slotTable(def.variants).find((s) => s.name === 'eyes')!;
      const defaultColor = eyes.options[eyes.default]!;
      const scan = await scanSlotMask(def, root, 'eyes');
      expect(scan.sides.positive, `${key} eyes mask hits on the left`).toBeGreaterThan(0);
      expect(scan.sides.negative, `${key} eyes mask hits on the right`).toBeGreaterThan(0);
      const pure = scan.hits.filter((h) => Math.min(...h.mask) > 0.99 && l1(h.color, defaultColor) < 1e-6);
      const left = pure.filter((h) => h.x > 0);
      const right = pure.filter((h) => h.x < 0);
      expect(left.length, `${key} pure iris vertices at x > 0`).toBeGreaterThan(0);
      expect(right.length, `${key} pure iris vertices at x < 0`).toBeGreaterThan(0);
      const presets = def.presets ?? {};
      expect(Object.keys(presets).length, `${key} presets`).toBeGreaterThanOrEqual(3);
      for (const [name, pick] of Object.entries(presets)) {
        const option = pick.eyes;
        expect(option, `${key} preset ${name} has an eyes pick`).toBeDefined();
        const optionColor = eyes.options[option!];
        expect(optionColor, `${key} preset ${name} eyes option ${String(option)}`).toBeDefined();
        const r = ratio(eyes, option!);
        for (const [side, hit] of [['left', left[0]!], ['right', right[0]!]] as const) {
          const got = [0, 1, 2].map((k) => hit.color[k]! * (1 + hit.mask[k]! * (r[k]! - 1)));
          for (let k = 0; k < 3; k++) {
            expect(got[k]!, `${key} preset ${name} ${side} iris channel ${k} equals option ${option}`).toBeCloseTo(optionColor![k]!, 6);
          }
        }
        if (option !== eyes.default) {
          expect(l1(optionColor!, defaultColor), `${key} preset ${name} eyes ${option} changes the iris from the default`).toBeGreaterThan(0.01);
        }
      }
    });
  }
});

// ----------------------------------------------------------------------------- slot options and presets

describe('adversarial rerun: slot options and presets name distinct colours and leave no slot unused', () => {
  it('[adv] ADV4-26 every slot option has a distinct colour and every preset names every slot and changes the look', () => {
    for (const key of ['base', 'knight', 'goblin'] as const) {
      const def = DEFS[key];
      const variants = def.variants ?? {};
      const slotNames = Object.keys(variants);
      expect(slotNames.length, `${key} slots`).toBe(4);
      for (const slot of slotNames) {
        const options = variants[slot]!;
        const names = Object.keys(options);
        expect(names.length, `${key} slot ${slot} options`).toBeGreaterThanOrEqual(2);
        for (let i = 0; i < names.length; i++) {
          for (let j = i + 1; j < names.length; j++) {
            const a = rgb(options[names[i]!]!);
            const b = rgb(options[names[j]!]!);
            expect(l1(a, b), `${key} slot ${slot}: options ${names[i]} and ${names[j]} have distinct colours`).toBeGreaterThan(0.01);
          }
        }
      }
      const presets = def.presets ?? {};
      expect(Object.keys(presets).length, `${key} presets`).toBeGreaterThanOrEqual(3);
      const exercised = new Set<string>();
      for (const [name, picks] of Object.entries(presets)) {
        expect(Object.keys(picks).sort(), `${key} preset ${name} names every slot`).toEqual([...slotNames].sort());
        let differs = 0;
        for (const slot of slotNames) {
          const option = picks[slot]!;
          const options = variants[slot]!;
          expect(Object.keys(options), `${key} preset ${name} slot ${slot} pick ${option}`).toContain(option);
          const defaultName = Object.keys(options)[0]!;
          if (option !== defaultName) {
            differs++;
            exercised.add(slot);
          }
        }
        expect(differs, `${key} preset ${name} differs from the default look in at least one slot`).toBeGreaterThan(0);
      }
      for (const slot of slotNames) {
        expect([...exercised], `${key} slot ${slot} has a non-default pick in some preset`).toContain(slot);
      }
    }
  });
});

// ----------------------------------------------------------------------------- build determinism

function meshBuffers(root: THREE.Object3D): Map<string, { pos: Buffer; col: Buffer }> {
  root.updateMatrixWorld(true);
  const out = new Map<string, { pos: Buffer; col: Buffer }>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    const pos = g.getAttribute('position');
    const col = g.getAttribute('color');
    if (!pos || !col) return;
    const bytes = (attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Buffer => {
      const array = attr.array as unknown as Float32Array;
      return Buffer.from(new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
    };
    out.set(o.name, { pos: bytes(pos), col: bytes(col) });
  });
  return out;
}

describe('adversarial rerun: two knight vertex-colour builds agree mesh by mesh', () => {
  it('[adv] ADV4-27 two vertex-colour builds of the knight have identical positions and vertex colours', LONG, async () => {
    const first = await built.knight();
    const second = await buildAsset(knightDef, { textureSize: 0 });
    const a = meshBuffers(first.root);
    const b = meshBuffers(second.root);
    expect(a.size, 'knight meshes in build 1').toBeGreaterThanOrEqual(20);
    expect([...b.keys()].sort(), 'knight mesh names in build 2').toEqual([...a.keys()].sort());
    for (const [name, one] of a) {
      const two = b.get(name)!;
      expect(one.pos.length, `${name} position bytes`).toBe(two.pos.length);
      expect(one.col.length, `${name} colour bytes`).toBe(two.col.length);
      expect(Buffer.compare(one.pos, two.pos), `${name}: position buffer differs between two builds`).toBe(0);
      expect(Buffer.compare(one.col, two.col), `${name}: colour buffer differs between two builds`).toBe(0);
    }
  });
});
