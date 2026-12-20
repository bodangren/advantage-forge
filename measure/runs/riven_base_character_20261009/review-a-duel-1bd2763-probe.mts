// Review A duel side b probe: the five rows ADV-P31..P35 against mutants of the checker.
// Reads the checker from the repo at HEAD, writes mutants and fixtures under /tmp/opencode/review-a-probe/work.
// Run: heavy-run.sh node_modules/.bin/tsx measure/runs/riven_base_character_20261009/review-a-duel-1bd2763-probe.mts
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPO = '/home/daniebo/Desktop/advantage-forge';
const WORK = '/tmp/opencode/review-a-probe/work';
const require = createRequire(`${REPO}/package.json`);
const sharp = require('sharp');
const { recolor, slotTable } = await import(`${REPO}/src/variants.ts`);
const { rgb } = await import(`${REPO}/src/sdf/color.ts`);

const ASSET = 'avatar-base';
const SKY = '#7a826c';
const MOSS = '#64773f';
const ROSE = '#8f6a6e';
const hexBytes = (hex: string): number[] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
type Texel = { mask: number[]; base: number[]; preset: number[] };
type FSlot = { name: string; channel: string; default: string; options: Record<string, string> };

function glbOf(json: unknown): Buffer {
  const text = JSON.stringify(json);
  const body = Buffer.from(text + ' '.repeat((4 - (text.length % 4)) % 4), 'utf8');
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + body.length, 8);
  head.writeUInt32LE(body.length, 12);
  head.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([head, body]);
}

async function writeFixture(outDir: string, slots: FSlot[], choice: Record<string, string>, texels: Texel[]) {
  const folder = resolve(outDir, ASSET);
  mkdirSync(resolve(folder, 'textures'), { recursive: true });
  const table: Record<string, unknown> = {};
  for (const s of slots) {
    const options: Record<string, unknown> = {};
    for (const [n, h] of Object.entries(s.options)) options[n] = rgb(h);
    table[s.name] = { channel: s.channel, default: s.default, options };
  }
  writeFileSync(
    resolve(folder, `${ASSET}.glb`),
    glbOf({ asset: { version: '2.0' }, extras: { forgeVariants: { slots: table, presets: { moss: choice } } } }),
  );
  const count = texels.length;
  const raw = (channels: number, values: number[]) => {
    const data = Buffer.alloc(count * channels);
    for (let i = 0; i < count * channels; i++) data[i] = values[i]!;
    return data;
  };
  const png = (name: string, channels: number, values: number[]) =>
    sharp(raw(channels, values), { raw: { width: 8, height: count / 8, channels } })
      .png()
      .toFile(resolve(folder, 'textures', name));
  await png('tint-mask.png', 4, texels.flatMap((t) => t.mask));
  await png('baseColor.png', 3, texels.flatMap((t) => t.base));
  await png('baseColor.moss.png', 3, texels.flatMap((t) => t.preset));
}

const uniform = (mask: number[], base: number[], preset: number[]): Texel[] =>
  Array.from({ length: 64 }, () => ({ mask, base, preset }));
const ONE: FSlot[] = [{ name: 'cloth', channel: 'R', default: 'sky', options: { sky: SKY, moss: MOSS } }];

type Fx = { slots: FSlot[]; choice: Record<string, string>; texels: Texel[] };

function lowAnchor(anchors: number, shade: number, nudge?: { index: number; channel: number; amount: number }): Fx {
  const slots = slotTable({ cloth: { moss: MOSS, sky: SKY } });
  const moss = hexBytes(MOSS);
  const painted = hexBytes('#8a8a7c');
  const texels: Texel[] = [];
  for (let i = 0; i < anchors; i++) texels.push({ mask: [255, 0, 0, 0], base: [moss[0]!, moss[1]!, moss[2]! + shade], preset: moss });
  for (let i = anchors; i < 96; i++)
    texels.push({ mask: [nudge && i === nudge.index ? 252 : 255, 0, 0, 0], base: painted, preset: moss });
  const base = new Uint8Array(texels.flatMap((t) => t.base));
  const mask = new Uint8Array(texels.flatMap((t) => t.mask));
  const baked = recolor(base, mask, slots, { cloth: 'sky' });
  const out = texels.map((t, i) => {
    const preset = [baked[i * 3]!, baked[i * 3 + 1]!, baked[i * 3 + 2]!];
    if (nudge && i === nudge.index) preset[nudge.channel]! += nudge.amount;
    return { ...t, preset };
  });
  const slot: FSlot = { name: 'cloth', channel: 'R', default: 'moss', options: { moss: MOSS, sky: SKY } };
  return { slots: [slot], choice: { cloth: 'sky' }, texels: out };
}

function sharedFixture(): Fx {
  const slots = slotTable({ cloth: { sky: SKY, moss: MOSS }, trim: { sky: SKY, rose: ROSE } });
  const sky = hexBytes(SKY);
  const texels: Texel[] = [];
  for (let i = 0; i < 63; i++) texels.push({ mask: [255, 0, 0, 0], base: sky, preset: hexBytes(MOSS) });
  texels.push({ mask: [255, 255, 0, 0], base: sky, preset: hexBytes(MOSS) });
  const base = new Uint8Array(texels.flatMap((t) => t.base));
  const mask = new Uint8Array(texels.flatMap((t) => t.mask));
  const baked = recolor(base, mask, slots, { cloth: 'moss', trim: 'rose' });
  const out = texels.map((t, i) => ({
    ...t,
    preset: [baked[i * 3]! + (i === 63 ? 9 : 0), baked[i * 3 + 1]!, baked[i * 3 + 2]!],
  }));
  const fs: FSlot[] = [
    { name: 'cloth', channel: 'R', default: 'sky', options: { sky: SKY, moss: MOSS } },
    { name: 'trim', channel: 'G', default: 'sky', options: { sky: SKY, rose: ROSE } },
  ];
  return { slots: fs, choice: { cloth: 'moss', trim: 'rose' }, texels: out };
}

function chan9(channel: number): Fx {
  const moss = hexBytes(MOSS);
  const preset = [moss[0]!, moss[1]!, moss[2]!];
  preset[channel]! += 9;
  return { slots: ONE, choice: { cloth: 'moss' }, texels: uniform([255, 0, 0, 0], hexBytes(SKY), preset) };
}

type Run = { status: number | null; stdout: string };
type Row = { slot: string; anchors: number; anchorError: number; residual: number; verdict: string };
type Case = { fx: Fx; expect: (run: Run, rows: Row[]) => boolean };
function parseRows(stdout: string): Row[] {
  const rows: Row[] = [];
  for (const line of stdout.split('\n')) {
    const m = /^(\S+)\s+(\S+)\s+#\S+\s+#\S+\s+#\S+\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(ok|DRIFT)\b/.exec(line);
    if (m) rows.push({ slot: m[1]!, anchors: Number(m[4]), anchorError: Number(m[5]), residual: Number(m[7]), verdict: m[8]! });
  }
  return rows;
}
const cloth = (rows: Row[]) => rows.find((r) => r.slot === 'cloth');

const ROWS: Record<string, Case[]> = {
  'ADV-P31': [
    {
      fx: lowAnchor(15, 6),
      expect: (r, rows) => {
        const c = cloth(rows);
        return !!c && c.anchors === 15 && c.anchorError > 8 && c.residual === 0 && r.status === 0 && c.verdict === 'ok' &&
          r.stdout.includes('ok (no anchors (15); formula residual 0)');
      },
    },
  ],
  'ADV-P32': [
    {
      fx: lowAnchor(16, 6),
      expect: (r, rows) => {
        const c = cloth(rows);
        return !!c && c.anchors === 16 && c.residual === 0 && c.anchorError > 8 && r.status === 1 && c.verdict === 'DRIFT' &&
          r.stdout.includes(`DRIFT (anchor error ${c.anchorError})`) && !r.stdout.includes('no anchors');
      },
    },
  ],
  'ADV-P33': [0, 1, 2].flatMap((ch): Case[] => [
    {
      fx: lowAnchor(15, 0, { index: 50, channel: ch, amount: 9 }),
      expect: (r, rows) => {
        const c = cloth(rows);
        return !!c && c.anchors === 15 && c.residual === 9 && r.status === 1 &&
          r.stdout.includes(`DRIFT: ${ASSET}/moss/cloth`) && r.stdout.includes('DRIFT (no anchors (15); formula residual 9)');
      },
    },
    { fx: lowAnchor(15, 0, { index: 50, channel: ch, amount: 8 }), expect: (r) => r.status === 0 },
  ]),
  'ADV-P34': [
    {
      fx: sharedFixture(),
      expect: (r, rows) => {
        const c = cloth(rows);
        return !!c && c.anchors === 63 && c.anchorError < 2 && c.residual === 9 && r.status === 1 && c.verdict === 'DRIFT' &&
          r.stdout.includes(`${ASSET}/moss/cloth`);
      },
    },
  ],
  'ADV-P35': [1, 2].map((ch): Case => ({
    fx: chan9(ch),
    expect: (r, rows) => {
      const c = cloth(rows);
      return r.status === 1 && !!c && c.anchors === 64 && c.anchorError === 9;
    },
  })),
};

// ---------------------------------------------------------------- mutants
const SRC = readFileSync(`${REPO}/scripts/preset-colour-check.mjs`, 'utf8');
const rep = (from: string, to: string): string => {
  if (!SRC.includes(from)) throw new Error(`mutation anchor missing: ${from}`);
  return SRC.replace(from, to);
};
const MUTANTS: Record<string, string> = {
  M0_original: SRC,
  L5_low_limit_9: rep('decided = residual;', 'decided = residual - 1;'),
  L6_low_limit_16: rep('decided = residual;', 'decided = residual - 8;'),
  T1_threshold_15: rep('anchors >= 16', 'anchors >= 15'),
  T2_threshold_17: rep('anchors >= 16', 'anchors >= 17'),
  T3_threshold_1: rep('anchors >= 16', 'anchors >= 1'),
  T6_threshold_32: rep('anchors >= 16', 'anchors >= 32'),
  A2_anchor_by_residual: rep('decided = anchorError;', 'decided = residual;'),
  L13_low_adds_anchor_error: rep('decided = residual;', 'decided = Math.max(residual, anchorError);'),
  L14_low_anchor_error_alone: rep('decided = residual;', 'decided = anchorError;'),
  K5_shared_never_drifts: rep('const bad = decided > LIMIT || sharedResidual > LIMIT;', 'const bad = decided > LIMIT;'),
  A4_anchor_error_red_only: rep(
    'for (let c = 0; c < 3; c++) anchorError = Math.max(anchorError, Math.abs(p[c] - optBytes[c]));',
    'anchorError = Math.max(anchorError, Math.abs(p[0] - optBytes[0]));',
  ),
  A4b_anchor_error_red_green: rep(
    'for (let c = 0; c < 3; c++) anchorError = Math.max(anchorError, Math.abs(p[c] - optBytes[c]));',
    'for (let c = 0; c < 2; c++) anchorError = Math.max(anchorError, Math.abs(p[c] - optBytes[c]));',
  ),
  R1_residual_red_only: rep(
    'for (let c = 0; c < 3; c++) {\n          const expected',
    'for (let c = 0; c < 1; c++) {\n          const expected',
  ),
  R2_residual_red_green: rep(
    'for (let c = 0; c < 3; c++) {\n          const expected',
    'for (let c = 0; c < 2; c++) {\n          const expected',
  ),
  R8_residual_mask255_only: rep(
    'residual = Math.max(residual, err);',
    'if (mask[i * 4 + slot.channel] === 255) residual = Math.max(residual, err);',
  ),
  S1_shared_basis_note_off: rep('if (sharedResidual > LIMIT && decided <= LIMIT) basis', 'if (false) basis'),
  X1_basis_text_changed: rep('no anchors (${anchors}); formula residual ${residual}', 'low anchors (${anchors}); formula residual ${residual}'),
};

mkdirSync(WORK, { recursive: true });
for (const [mname, source] of Object.entries(MUTANTS)) {
  const killedBy: string[] = [];
  for (const [row, cases] of Object.entries(ROWS)) {
    let ok = true;
    for (const c of cases) {
      const root = mkdtempSync(`${WORK}/t-`);
      mkdirSync(`${root}/scripts`);
      writeFileSync(`${root}/scripts/preset-colour-check.mjs`, source);
      writeFileSync(`${root}/forge`, `#!/usr/bin/env sh\nprintf '%s\\n' '{"id":"chibi-quest","isDefault":true,"outDir":"out"}'\n`, { mode: 0o755 });
      symlinkSync(`${REPO}/node_modules`, `${root}/node_modules`, 'dir');
      await writeFixture(`${root}/out`, c.fx.slots, c.fx.choice, c.fx.texels);
      const res = spawnSync(process.execPath, ['scripts/preset-colour-check.mjs', ASSET], { cwd: root, encoding: 'utf8', timeout: 120000 });
      const run: Run = { status: res.status, stdout: res.stdout ?? '' };
      if (!c.expect(run, parseRows(run.stdout))) ok = false;
      rmSync(root, { recursive: true, force: true });
    }
    if (!ok) killedBy.push(row);
  }
  console.log(`${mname.padEnd(30)} rows failing: ${killedBy.length ? killedBy.join(', ') : 'NONE (survives)'}`);
}
