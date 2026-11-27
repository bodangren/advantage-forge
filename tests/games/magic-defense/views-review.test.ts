/**
 * Review A and C gaps of Phase 2 (Views), failing first.
 *
 * Each case pins the contract that the remediation Green round must build, at 390x844 and
 * 844x390 alike. No case snapshots Green's current output: every failure below names the
 * missing contract (a removed actor, a separate flight state, the grass surface, the sunset
 * sky, a localized control name, a clamped label, a registered model).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { GAME_LOADS } from '../../../src/apk3d/contracts/index.js';
import { HEROES } from '../../../src/games/shared/battle/stage2d.js';
import { manifest as magicDefense } from '../../../src/games/magic-defense/manifest.js';
import { manifest as monsterEncounters } from '../../../src/games/monster-encounters/manifest.js';
import { manifest as potionRush } from '../../../src/games/potion-rush/manifest.js';
import { manifest as villageGuardian } from '../../../src/games/village-guardian/manifest.js';
import { SCALES, SCENE_LAYOUT, SCENE_MODELS } from '../../../src/games/magic-defense/view/scene.js';
import { BACKGROUND_FILE, PROJECTION } from '../../../src/games/magic-defense/view2d/projection.gen.js';
import strings from '../../../src/games/magic-defense/strings.en.js';

const ROOT = process.cwd();
const readSrc = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8');

const game3d = readSrc('src/games/magic-defense/view/game.ts');
const hud3d = readSrc('src/games/magic-defense/view/hud.ts');
const game2d = readSrc('src/games/magic-defense/view2d/game.ts');
const scene2d = readSrc('src/games/magic-defense/view2d/scene2d.ts');

/** The source between the opening brace at `openAt` and its matching close. */
function braceBlock(src: string, openAt: number, label: string): string {
  const start = src.indexOf('{', openAt);
  expect(start, `${label} opens a block`).toBeGreaterThanOrEqual(0);
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    if (src[i] === '{') depth += 1;
    else if (src[i] === '}') {
      depth -= 1;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error(`${label} never closes`);
}

/** The body of the first method or function that starts with `marker`. */
function fnBody(src: string, file: string, marker: string): string {
  const at = src.indexOf(marker);
  expect(at, `${file} holds ${marker}`).toBeGreaterThanOrEqual(0);
  return braceBlock(src, at, `${file} ${marker}`);
}

/** The grass surface in meters: the grass-top node height times the tile scale. */
function grassSurfaceM(): number {
  const buf = readFileSync(join(ROOT, 'demo/public/models/grass-ground.glb'));
  expect(buf.subarray(0, 4).toString('utf8'), 'the grass model is a GLB').toBe('glTF');
  const jsonLength = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLength).toString('utf8')) as {
    nodes?: { name?: string; translation?: readonly number[] }[];
  };
  const nodes = json.nodes ?? [];
  expect(nodes.length, 'the grass model holds nodes (labeled count)').toBeGreaterThan(0);
  const top = nodes.find((n) => n.name === 'grass-top');
  const topY = top?.translation?.[1];
  expect(topY, 'the grass-top node names its surface height').toBeTypeOf('number');
  return (topY as number) * SCALES.grass;
}

type RGB = readonly [number, number, number];

/** The baked 2D backdrop as grid of RGB triples (palette and true-color PNGs decode). */
function backgroundImage(): {
  width: number;
  height: number;
  at: (x: number, y: number) => RGB;
} {
  const buf = readFileSync(
    join(ROOT, 'demo/public/assets/apk/primary-chibi-2d/v1/backgrounds/magic-defense.png'),
  );
  expect(buf.subarray(1, 4).toString('utf8'), 'the 2D backdrop is a PNG').toBe('PNG');
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colorType = buf[25]!;
  expect([2, 3, 6].includes(colorType), `the backdrop color type decodes (got ${colorType})`).toBe(true);
  let pos = 8;
  const idat: Buffer[] = [];
  let palette: Buffer | null = null;
  while (pos < buf.length) {
    const length = buf.readUInt32BE(pos);
    const type = buf.subarray(pos + 4, pos + 8).toString('utf8');
    const data = buf.subarray(pos + 8, pos + 8 + length);
    if (type === 'PLTE') palette = Buffer.from(data);
    else if (type === 'IDAT') idat.push(Buffer.from(data));
    pos += 12 + length;
  }
  expect(idat.length, 'the backdrop holds image data (labeled chunks)').toBeGreaterThan(0);
  const raw = inflateSync(Buffer.concat(idat));
  const channels = colorType === 3 ? 1 : colorType === 2 ? 3 : 4;
  const stride = width * channels;
  const rgb = new Uint8Array(width * height * 3);
  let p = 0;
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[p++]!;
    const row = raw.subarray(p, p + stride);
    p += stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? row[i - channels]! : 0;
      const b = prev[i]!;
      const c = i >= channels ? prev[i - channels]! : 0;
      let v = row[i]!;
      if (filter === 1) v = (v + a) & 255;
      else if (filter === 2) v = (v + b) & 255;
      else if (filter === 3) v = (v + ((a + b) >> 1)) & 255;
      else if (filter === 4) {
        const q = a + b - c;
        const pa = Math.abs(q - a);
        const pb = Math.abs(q - b);
        const pc = Math.abs(q - c);
        v = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      }
      row[i] = v;
    }
    prev = Uint8Array.from(row);
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 3;
      if (colorType === 3) {
        const pal = palette!;
        const k = row[x]! * 3;
        rgb[o] = pal[k]!;
        rgb[o + 1] = pal[k + 1]!;
        rgb[o + 2] = pal[k + 2]!;
      } else {
        rgb[o] = row[x * channels]!;
        rgb[o + 1] = row[x * channels + 1]!;
        rgb[o + 2] = row[x * channels + 2]!;
      }
    }
  }
  return {
    width,
    height,
    at: (x, y) => [rgb[(y * width + x) * 3]!, rgb[(y * width + x) * 3 + 1]!, rgb[(y * width + x) * 3 + 2]!],
  };
}

/** A warm sunset pixel: strong red well above blue (the c2 rose-to-gold sky). */
const isSunset = (c: RGB): boolean => c[0] > 150 && c[0] - c[2] > 40;

describe('review F1: a replaced missile removes its old actor', () => {
  it('3D: throwMissile drops the replaced actor before it sets the new one', () => {
    const body = fnBody(game3d, 'view/game.ts', 'async throwMissile(missile: HeldMissile');
    const setAt = body.indexOf('missiles.set');
    expect(setAt, 'throwMissile keeps the new missile').toBeGreaterThanOrEqual(0);
    const drop = body.search(/dropMissile\(enemy\.id\)|missiles\.delete\(enemy\.id\)/);
    expect(drop, 'throwMissile drops the replaced missile of the same enemy').toBeGreaterThanOrEqual(0);
    expect(drop, 'the drop runs before the set').toBeLessThan(setAt);
  });

  it('2D: throwMissile destroys the replaced actor before it sets the new one', () => {
    const body = fnBody(scene2d, 'view2d/scene2d.ts', 'async throwMissile(');
    const setAt = body.indexOf('this.missiles.set');
    expect(setAt, 'throwMissile keeps the new missile').toBeGreaterThanOrEqual(0);
    const drop = body.search(/dropMissile\(enemyId\)|this\.missiles\.delete\(enemyId\)|\.destroy\(\)/);
    expect(drop, 'throwMissile destroys the replaced missile of the same enemy').toBeGreaterThanOrEqual(0);
    expect(drop, 'the drop runs before the set').toBeLessThan(setAt);
  });
});

describe('review F2: flight, held, and impact are separate missile states', () => {
  it('3D: the missile view tracks its flight state', () => {
    const block = fnBody(game3d, 'view/game.ts', 'interface MissileView');
    expect(block, 'MissileView names a flight-state field (state, mode, or status)').toMatch(
      /^\s*(state|mode|status)\??:/m,
    );
  });

  it('3D: only held missiles bob', () => {
    const frame = fnBody(game3d, 'view/game.ts', 'stage.onFrame(');
    expect(frame, 'the frame bob skips missiles that are not held').toMatch(/if\s*\(/);
  });

  it('3D: the throw flight leaves the held state until the flight ends', () => {
    const body = fnBody(game3d, 'view/game.ts', 'async throwMissile(missile: HeldMissile');
    const tweenAt = body.indexOf('tween');
    expect(tweenAt, 'the throw still flies on a tween').toBeGreaterThanOrEqual(0);
    expect(body.slice(tweenAt), 'the held state starts after the flight tween').toMatch(
      /(state|mode)\s*[:=]/,
    );
  });

  it('3D: the impact dive restores the held state after the missile re-forms', () => {
    const body = fnBody(game3d, 'view/game.ts', 'async castleHit(');
    const reformAt = body.indexOf('grow(');
    expect(reformAt, 'the missile re-forms above a standing castle').toBeGreaterThanOrEqual(0);
    expect(body.slice(reformAt), 'the re-formed missile is held again').toMatch(/(state|mode|phase)\s*=\s*/);
  });

  it('2D: the throw flight does not bob mid-flight', () => {
    const body = fnBody(scene2d, 'view2d/scene2d.ts', 'async throwMissile(');
    const setAt = body.indexOf('this.missiles.set');
    const glideAt = body.indexOf('await this.glide');
    expect(setAt, 'the throw keeps its missile').toBeGreaterThanOrEqual(0);
    expect(glideAt, 'the throw still flies on a glide').toBeGreaterThanOrEqual(0);
    const update = fnBody(scene2d, 'view2d/scene2d.ts', 'update(dt: number');
    const flightGuard = /fly|flight|inFlight/i.test(update);
    expect(
      setAt > glideAt || flightGuard,
      'the missile joins the bob only after its flight (set after the glide, or the update skips in-flight missiles)',
    ).toBe(true);
  });
});

describe('review F3: actors stand on the grass surface', () => {
  const TOLERANCE_M = 0.005;

  it('the avatar stands on the grass surface', () => {
    const surface = grassSurfaceM();
    expect(surface, 'the grass surface sits above the plain (labeled meters)').toBeGreaterThan(0);
    expect(
      Math.abs(SCENE_LAYOUT.avatar[1] - surface),
      `avatar y ${SCENE_LAYOUT.avatar[1]} vs grass surface ${surface}`,
    ).toBeLessThanOrEqual(TOLERANCE_M);
  });

  it('the castles stand on the grass surface', () => {
    const surface = grassSurfaceM();
    const ys = SCENE_LAYOUT.castles.map(([, y]) => y);
    expect(ys.length, 'the layout holds castle places (labeled count)').toBeGreaterThan(0);
    for (const y of ys) {
      expect(Math.abs(y - surface), `castle y ${y} vs grass surface ${surface}`).toBeLessThanOrEqual(
        TOLERANCE_M,
      );
    }
  });
});

describe('review F4: the 2D view shows the c2 sunset', () => {
  it('the 2D view binds the c2 background, not Monster Encounters', () => {
    expect(BACKGROUND_FILE, 'the baked c2 background id').toBe('background.magic-defense');
    expect(BACKGROUND_FILE, 'not the Monster Encounters background').not.toBe(
      'background.monster-encounters',
    );
  });

  it('the baked background shows sunset sky past the top strip', () => {
    const img = backgroundImage();
    expect(img.width, 'backdrop width (labeled px)').toBeGreaterThan(0);
    const bandWarm = (topPct: number, bottomPct: number): number => {
      const y0 = Math.floor((img.height * topPct) / 100);
      const y1 = Math.floor((img.height * bottomPct) / 100);
      let warm = 0;
      let total = 0;
      for (let y = y0; y < y1; y += 4) {
        for (let x = 0; x < img.width; x += 4) {
          total += 1;
          if (isSunset(img.at(x, y))) warm += 1;
        }
      }
      expect(total, `band ${topPct}-${bottomPct}% holds samples (labeled count)`).toBeGreaterThan(0);
      return warm / total;
    };
    let deepestTop = -1;
    for (let b = 0; b < 20; b++) {
      if (bandWarm(b * 5, (b + 1) * 5) >= 0.1) deepestTop = b * 5;
    }
    expect(deepestTop, 'sunset bands reach down the frame (labeled pct)').toBeGreaterThanOrEqual(0);
    expect(
      deepestTop,
      `the sky fills past the top strip, deepest warm band top ${deepestTop}%`,
    ).toBeGreaterThanOrEqual(25);
  });

  it('the 2D projection looks along the plain, not down at it', () => {
    expect(PROJECTION.elevation, 'projection elevation (labeled degrees)').toBeLessThan(45);
  });
});

describe('review F5: controls at 390x844 and 844x390 expose names, states, and sized targets', () => {
  const hudStrings = (strings.magicDefense as unknown as { hud?: Record<string, unknown> }).hud ?? {};

  it('the catalog names the mute control and its state', () => {
    expect(typeof hudStrings['mute'], 'hud.mute names the mute control').toBe('string');
    expect((hudStrings['mute'] as string).length, 'hud.mute is not empty (labeled chars)').toBeGreaterThan(0);
    const stateKey = ['muted', 'unmuted', 'muteOn', 'muteOff', 'soundOn', 'soundOff'].find(
      (k) => typeof hudStrings[k] === 'string' && (hudStrings[k] as string).length > 0,
    );
    expect(stateKey, 'the catalog names the mute state (muted/unmuted or on/off)').toBeTruthy();
  });

  it('3D: the mute control announces the mute name, not the story name', () => {
    const lines = hud3d.split('\n').filter((l) => l.includes('<button') && l.includes('data-mute'));
    expect(lines.length, 'a mute button exists (labeled count)').toBeGreaterThan(0);
    for (const line of lines) {
      expect(line, 'the mute name comes from the mute strings').toMatch(/t\('mute/);
      expect(line, 'the mute name never reads the story strings').not.toMatch(/t\('story'\)/);
    }
  });

  it('3D: the storm control keeps its name with the mana readout hidden', () => {
    const lines = hud3d.split('\n').filter((l) => l.includes('<button') && l.includes('data-storm'));
    expect(lines.length, 'a storm button exists (labeled count)').toBeGreaterThan(0);
    for (const line of lines) {
      expect(line, 'the storm button exposes its name past the portrait CSS').toMatch(
        /aria-label=.*?t\('(storm|stormButton)/,
      );
    }
  });

  it('2D: every status icon carries a localized name', () => {
    const calls = [...game2d.matchAll(/status\.icon\(([^)]*)\)/g)].map((m) => m[1] ?? '');
    expect(calls.length, 'status icons exist (labeled count)').toBeGreaterThanOrEqual(2);
    for (const args of calls) {
      expect(args, `icon(${args}) passes a localized name`).toMatch(/t\('/);
    }
  });

  it('2D: the storm control shows its ready state', () => {
    expect(game2d, 'the storm icon is kept for state updates').toMatch(/stormIcon/);
  });

  it('the views size controls from the composition minimum', () => {
    const views = game3d + hud3d + game2d + scene2d;
    expect(views, 'controls read minimumTouchTargetPx').toMatch(/minimumTouchTargetPx/);
  });
});

describe('review F6: long Thai labels stay inside the scene', () => {
  it('3D: missile tags clamp to the scene width', () => {
    const body = fnBody(hud3d, 'view/hud.ts', 'addMissile(');
    expect(body, 'held tags clamp sideways (keepX) or pin to the screen').toMatch(
      /keepX:\s*true|pin:\s*true/,
    );
  });

  it('2D: missile labels clamp to the battle area', () => {
    const frame = fnBody(
      game2d,
      'view2d/game.ts',
      'for (const [id, label] of labels) {\n        const at = stage.missilePoint(id);',
    );
    expect(frame, 'labels clamp inside the battle rect').toMatch(/Math\.(min|max)|clamp|battle/);
  });
});

describe('review A-F2: avatar-base load and the generic hero binding', () => {
  const load = GAME_LOADS['magic-defense']!;

  it('GAME_LOADS lists avatar-base for magic-defense', () => {
    expect(load.models ?? [], 'the registered models (labeled list)').toContain('avatar-base');
  });

  it('magic-defense counts no preset hero', () => {
    expect(load.hero ?? false, 'the student avatar replaces the preset hero').toBe(false);
  });

  it('the generic rule binds every named and loaded model with no skip', () => {
    const wanted = new Set([...SCENE_MODELS, ...(load.models ?? []), ...(load.hero ? [...HEROES] : [])]);
    const missing = [...wanted].filter((m) => !magicDefense.requiredModelBindings.includes(m));
    expect(missing, 'models no pack binds').toEqual([]);
  });

  it('the other hero games still bind the preset heroes', () => {
    const guards = [
      ['potion-rush', potionRush],
      ['village-guardian', villageGuardian],
      ['monster-encounters', monsterEncounters],
    ] as const;
    expect(guards.length, 'guard games (labeled count)').toBeGreaterThan(0);
    for (const [id, m] of guards) {
      expect(GAME_LOADS[id]?.hero ?? false, `${id} still counts a preset hero`).toBe(true);
      for (const h of HEROES) {
        expect(m.requiredModelBindings, `${id} binds ${h}`).toContain(h);
      }
    }
  });
});

describe('nonblocking: 2D card parity and the QC gate', () => {
  it('2D: blocked words reach the card as disabled choices', () => {
    const body = fnBody(game2d, 'view2d/game.ts', 'showRound(');
    expect(body, 'the 2D card renders blocked words disabled').toMatch(/disabled/);
  });

  it('2D: the active missile reads past a scale change', () => {
    const body = fnBody(game2d, 'view2d/game.ts', 'const markActive');
    expect(body, 'the active mark changes more than scale').toMatch(
      /border|recolor|tint|stroke|flash|outline/,
    );
  });

  it('QC: the player fails when the wrong spell or the storm never happens', () => {
    const shot = readSrc('scripts/apk3d-shot.ts');
    const body = fnBody(shot, 'scripts/apk3d-shot.ts', 'async function playMagicDefense(');
    expect(body, 'the gate throws when an expected action is missing').toMatch(
      /if\s*\(\s*!(wrongDone|stormDone)[\s\S]{0,120}?throw/,
    );
  });
});
