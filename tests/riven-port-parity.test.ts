import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { defineAsset } from '../src/asset.js';
import type { AssetDefinition } from '../src/asset.js';
import type { EquipDeclaration } from '../src/equip.js';
import { sdf } from '../src/index.js';
import { portParity } from './helpers/port-parity.js';
import type { PortAllowed } from './helpers/port-parity.js';

// Phase 3 Task 4, Red: the port check `portParity` and the porting recipe `packs/riven-lands/PORTING.md`
// (spec FR-7, strategy section 6.7, rows PP-*). The Red role writes the helper, so the [fixture] rows
// and the [guard] row pass at Red. The tags of the row titles:
//   [real]     the file packs/riven-lands/PORTING.md: each row fails at Red with `no porting doc`
//              (the file does not exist yet) and passes at Green.
//   [guard]    the two real avatar bases give no difference (PP-R1). It holds at Red and at Green.
//   [fixture]  the helper on small fixture assets: positive controls and one row for each difference.
//
// The grammar of PORTING.md that the [real] rows read (the Green role writes only that file):
//   - The headings are level-2 lines: `## Route A`, `## Route B`, `## Route C` in this order (text may
//     follow the letter after a space, a colon, or a dash), and the exact line `## Transfer table`.
//   - A section runs from its heading to the next level-2 heading. A fenced code block hides headings.
//   - The transfer table is a pipe table in the section `## Transfer table`. Its header cells are
//     `Item`, `Result`, and `Reason`. The `Item` cell is plain text. The `Result` cell is `unchanged`
//     or `new build`. Each row holds a reason. The table has 14 rows: 7 `unchanged` and 7 `new build`.
//   - A symbol is named when it stands in a backtick span (`rivenHumanoid`, `rivenHumanoid(...)`).
//   - The two refactor tools stand in a paragraph that says `refactor` and denies a port check.

const ROOT = resolve(import.meta.dirname, '..');
const DOC_PATH = 'packs/riven-lands/PORTING.md';
const HELPER_PATH = 'tests/helpers/port-parity.ts';
const NO_DOC = 'no porting doc: ';
const FIXTURE = { timeout: 60_000 };
const REAL = { timeout: 300_000 };

// ----------------------------------------------------------------------------- the document

/** Read PORTING.md. A missing file is the first failure of each [real] row, with the label of the strategy. */
function readDoc(): string {
  if (!existsSync(resolve(ROOT, DOC_PATH))) throw new Error(`${NO_DOC}${DOC_PATH} does not exist`);
  return readFileSync(resolve(ROOT, DOC_PATH), 'utf8');
}

interface Section {
  readonly heading: string;
  readonly line: number;
  readonly body: string;
}

/** The level-2 sections of the document. A fenced block hides its lines from the heading scan. */
function sectionsOf(doc: string): Section[] {
  const sections: Section[] = [];
  let fenced = false;
  let current: { heading: string; line: number; body: string[] } | undefined;
  const lines = doc.replace(/\r\n/g, '\n').split('\n');
  const close = () => {
    if (current) sections.push({ heading: current.heading, line: current.line, body: current.body.join('\n') });
  };
  lines.forEach((text, index) => {
    if (/^\s*(```|~~~)/.test(text)) fenced = !fenced;
    if (!fenced && /^## /.test(text) && !/^### /.test(text)) {
      close();
      current = { heading: text, line: index + 1, body: [] };
    } else current?.body.push(text);
  });
  close();
  return sections;
}

/** The section for a route: the heading starts with `## Route <letter>` and the next character is not a letter or digit. */
function routeSection(doc: string, letter: 'A' | 'B' | 'C'): Section {
  const re = new RegExp(`^## Route ${letter}(?![A-Za-z0-9])`);
  const found = sectionsOf(doc).filter((section) => re.test(section.heading));
  expect(found.length, `contract: the file must have exactly one heading '## Route ${letter}'`).toBe(1);
  return found[0]!;
}

function transferSection(doc: string): Section {
  const found = sectionsOf(doc).filter((section) => section.heading.trimEnd() === '## Transfer table');
  expect(found.length, "contract: the file must have exactly one heading '## Transfer table'").toBe(1);
  return found[0]!;
}

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** True when a backtick span of the text holds the symbol with identifier boundaries on both sides. */
function namesSymbol(text: string, symbol: string): boolean {
  const re = new RegExp(`(?<![A-Za-z0-9_])${escape(symbol)}(?![A-Za-z0-9_])`);
  return [...text.matchAll(/`([^`\n]+)`/g)].some((match) => re.test(match[1]!));
}

interface TransferRow {
  readonly item: string;
  readonly result: string;
  readonly reason: string;
}

const UNCHANGED_ITEMS = ['bone names', 'clip names', 'loop flags', 'sockets', 'option names', 'preset names', 'equip slot'] as const;
const NEW_BUILD_ITEMS = ['sizes', 'joints', 'fit scale', 'palette', 'surface', 'extra bone for a kind user', 'slot name that the kind demands'] as const;

const cells = (line: string): string[] => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());

/** The header and the rows of the first pipe table of a section. */
function readTransfer(doc: string): { header: string[]; rows: TransferRow[] } {
  const lines = transferSection(doc).body.split('\n');
  const first = lines.findIndex((text) => text.trim().startsWith('|'));
  expect(first, 'contract: the section has no pipe table').toBeGreaterThanOrEqual(0);
  const table: string[] = [];
  for (const text of lines.slice(first)) {
    if (!text.trim().startsWith('|')) break;
    table.push(text);
  }
  expect(table.length, 'contract: the table needs a header, a separator, and rows').toBeGreaterThan(2);
  expect(table[1]!, 'contract: the second table line is the separator').toMatch(/^\s*\|?\s*:?-{3,}/);
  const rows = table.slice(2).map((text) => {
    const [item = '', result = '', reason = ''] = cells(text);
    return { item, result, reason };
  });
  return { header: cells(table[0]!), rows };
}

// ----------------------------------------------------------------------------- the fixtures

type Clips = Record<string, boolean | undefined>;
interface Rig {
  /** Body name to its rigid bone (`undefined` for a skinned body). */
  bodies?: Record<string, string | undefined> | undefined;
  /** Bone name to its parent. `null` is no skeleton at all. */
  bones?: Record<string, string | undefined> | null | undefined;
  /** Clip name to its loop flag (`undefined` keeps the default, true). */
  clips?: Clips | undefined;
  variants?: Record<string, Record<string, string>> | undefined;
  presets?: Record<string, Record<string, string>> | undefined;
  equip?: string | undefined;
}

const COLORS = ['#aa3322', '#22aa33', '#2233aa', '#aaaa22', '#22aaaa'];

/** A small asset: only the facts that portParity reads. Nothing is meshed. */
function rig(spec: Rig = {}): AssetDefinition {
  const bodies = spec.bodies ?? { skin: undefined, hair: undefined };
  const bones = spec.bones === undefined ? { hips: undefined, head: 'hips', 'hand.L': 'hips' } : spec.bones;
  const variants = Object.fromEntries(
    Object.entries(spec.variants ?? {}).map(([slot, options]) => [slot, Object.fromEntries(Object.keys(options).map((option, i) => [option, COLORS[i % COLORS.length]!]))]),
  );
  return defineAsset({
    name: 'fixture',
    texture: false,
    ...(Object.keys(variants).length > 0 ? { variants } : {}),
    ...(spec.presets ? { presets: spec.presets } : {}),
    ...(spec.equip ? { equip: { slot: spec.equip } as unknown as EquipDeclaration } : {}),
    build(k) {
      for (const [name, bone] of Object.entries(bodies)) k.body(name, sdf.sphere(0.1), bone === undefined ? {} : { bone });
      if (bones) k.skeleton(Object.fromEntries(Object.entries(bones).map(([name, parent], i) => [name, { ...(parent ? { parent } : {}), at: [0, 0.1 * i, 0] as [number, number, number] }])));
      for (const [name, loop] of Object.entries(spec.clips ?? {}))
        k.animation(name, { duration: 1, ...(loop === undefined ? {} : { loop }), pose: () => ({}) });
    },
  });
}

/** A richer base, the same on both sides unless a row changes it. */
const BASE: Rig = {
  bodies: { skin: undefined, hair: undefined, feathers: 'plume', sword: 'hand.R' },
  bones: { hips: undefined, head: 'hips', plume: 'head', 'hand.L': 'hips', 'hand.R': 'hips' },
  clips: { idle: true, walk: true, attack: false, hit: false },
  variants: { eyes: { brown: '', blue: '', green: '' }, clothing: { sky: '', moss: '' } },
  presets: { royal: { eyes: 'blue', clothing: 'sky' }, warden: { eyes: 'green', clothing: 'moss' } },
  equip: 'chest',
};
const same = (change: Rig = {}, allowed: PortAllowed = {}, side: Rig = BASE) => portParity(rig(side), rig({ ...side, ...change }), allowed);
/** The port with one key of the base replaced by a changed copy. */
const with_ = <K extends keyof Rig>(key: K, value: Rig[K]): Rig => ({ [key]: value }) as Rig;

const joined = (lines: readonly string[]): string => lines.join('\n');

// ----------------------------------------------------------------------------- PP-R1 (guard)

describe('PP-R1 the two real avatar bases', () => {
  it('[guard] PP-R1 the Chibi Quest and the Riven avatar-base give no difference', async () => {
    const chibi = (await import(pathToFileURL(resolve(ROOT, 'assets/avatar-base.ts')).href)) as { default: AssetDefinition };
    const riven = (await import(pathToFileURL(resolve(ROOT, 'packs/riven-lands/assets/avatar-base.ts')).href)) as { default: AssetDefinition };
    const result = await portParity(chibi.default, riven.default);
    expect(result.differences).toEqual([]);
    expect(result.compared.bones, `compared bones=${result.compared.bones}`).toBeGreaterThanOrEqual(20);
    expect(result.compared.clips, `compared clips=${result.compared.clips}`).toBeGreaterThanOrEqual(8);
    expect(result.compared.slots, `compared slots=${result.compared.slots}`).toBeGreaterThanOrEqual(4);
    expect(result.compared.presets, `compared presets=${result.compared.presets}`).toBeGreaterThanOrEqual(4);
    expect(result.compared.bodies, `compared bodies=${result.compared.bodies}`).toBeGreaterThanOrEqual(1);
    expect(result.compared.options, `compared options=${result.compared.options}`).toBeGreaterThanOrEqual(4);
  }, REAL.timeout);
});

// ----------------------------------------------------------------------------- the helper on fixtures

describe('PP-G the helper portParity on fixture assets', () => {
  it('[fixture] PP-G0 two equal rigs give no difference, and the counts are the rig sizes', async () => {
    const result = await same();
    expect(result.differences).toEqual([]);
    expect(result.compared).toEqual({ bodies: 4, bones: 5, clips: 4, slots: 2, options: 5, presets: 2 });
  }, FIXTURE.timeout);

  it('[fixture] PP-G0 the helper file is a test helper under tests/helpers', () => {
    expect(existsSync(resolve(ROOT, HELPER_PATH))).toBe(true);
  });

  // PP-G1 bodies
  it('[fixture] PP-G1 a missing body fails and names it', async () => {
    const { differences } = await same(with_('bodies', { skin: undefined, feathers: 'plume', sword: 'hand.R' }));
    expect(differences).toEqual(["body 'hair' is missing in the port"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G1 an extra body fails and names it', async () => {
    const { differences } = await same(with_('bodies', { skin: undefined, hair: undefined, feathers: 'plume', sword: 'hand.R', cape: undefined }));
    expect(differences).toEqual(["body 'cape' is extra in the port"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G1 a listed extra body passes, and a listed omitted body passes', async () => {
    const extra = await same(with_('bodies', { skin: undefined, hair: undefined, feathers: 'plume', sword: 'hand.R', cape: undefined }), { extraBodies: ['cape'] });
    expect(extra.differences).toEqual([]);
    const omit = await same(with_('bodies', { skin: undefined, feathers: 'plume', sword: 'hand.R' }), { omitBodies: ['hair'] });
    expect(omit.differences).toEqual([]);
  }, FIXTURE.timeout);

  // PP-G2 rigid bone
  const RIGID_PORT = with_('bodies', { skin: undefined, hair: undefined, feathers: 'head', sword: 'hand.R' });
  it('[fixture] PP-G2 a changed rigid bone fails and names the body', async () => {
    const { differences } = await same(RIGID_PORT);
    expect(differences).toEqual(["body 'feathers' rigid bone is 'head' in the port and 'plume' in the source"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G2 a skinned body that becomes rigid fails, and the reverse fails', async () => {
    const toRigid = await same(with_('bodies', { skin: 'head', hair: undefined, feathers: 'plume', sword: 'hand.R' }));
    expect(toRigid.differences).toEqual(["body 'skin' rigid bone is 'head' in the port and '(none)' in the source"]);
    const toSkinned = await same(with_('bodies', { skin: undefined, hair: undefined, feathers: undefined, sword: 'hand.R' }));
    expect(toSkinned.differences).toEqual(["body 'feathers' rigid bone is '(none)' in the port and 'plume' in the source"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G2 a rigid allowance for that body passes', async () => {
    expect((await same(RIGID_PORT, { rigid: ['feathers'] })).differences).toEqual([]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G2 a rigid allowance for another body passes nothing and is itself unused', async () => {
    const { differences } = await same(RIGID_PORT, { rigid: ['sword'] });
    expect(differences).toEqual(["allowance rigid 'sword' matches no difference", "body 'feathers' rigid bone is 'head' in the port and 'plume' in the source"]);
  }, FIXTURE.timeout);

  // PP-G3 bones
  it('[fixture] PP-G3 an extra bone fails and names the bone', async () => {
    const { differences } = await same(with_('bones', { ...BASE.bones, 'knife.L': 'hand.L' }));
    expect(differences).toEqual(["bone 'knife.L' is extra in the port"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G3 an omitted bone fails and names the bone', async () => {
    const { plume: _plume, ...rest } = BASE.bones!;
    const { differences } = await same(with_('bones', rest));
    expect(differences).toEqual(["bone 'plume' is missing in the port"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G3 each passes only when listed, and only for that bone', async () => {
    const { plume: _plume, ...rest } = BASE.bones!;
    expect((await same(with_('bones', rest), { omitBones: ['plume'] })).differences).toEqual([]);
    expect((await same(with_('bones', { ...BASE.bones, 'knife.L': 'hand.L' }), { extraBones: ['knife.L'] })).differences).toEqual([]);
    const wrong = await same(with_('bones', { ...BASE.bones, 'knife.L': 'hand.L' }), { extraBones: ['knife.R'] });
    expect(wrong.differences).toEqual(["allowance extraBones 'knife.R' matches no difference", "bone 'knife.L' is extra in the port"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G3 a changed parent fails and names the bone, and an allowance cannot hide it', async () => {
    const port = with_('bones', { ...BASE.bones, 'hand.L': 'head' });
    const expected = ["bone 'hand.L' parent is 'head' in the port and 'hips' in the source"];
    expect((await same(port)).differences).toEqual(expected);
    expect((await same(port, { omitBones: ['hand.L'], extraBones: ['hand.L'] })).differences).toEqual([
      "allowance extraBones 'hand.L' matches no difference",
      "allowance omitBones 'hand.L' matches no difference",
      ...expected,
    ]);
  }, FIXTURE.timeout);

  // PP-G4 the five knight exceptions of spec FR-8
  const KNIGHT_PORT_BONES = (() => {
    const { plume: _plume, ...rest } = BASE.bones!;
    return rest;
  })();
  const EXCEPTIONS: { name: string; change: Rig; allowed: PortAllowed; line: string }[] = [
    { name: 'omit the bone plume', change: with_('bones', KNIGHT_PORT_BONES), allowed: { omitBones: ['plume'] }, line: "bone 'plume' is missing in the port" },
    {
      name: 'add the bones knife.L and knife.R',
      change: with_('bones', { ...BASE.bones, 'knife.L': 'hand.L', 'knife.R': 'hand.R' }),
      allowed: { extraBones: ['knife.L', 'knife.R'] },
      line: "bone 'knife.L' is extra in the port",
    },
    {
      name: 'add the clips rest, cheer, and cast',
      change: with_('clips', { ...BASE.clips, rest: true, cheer: false, cast: false }),
      allowed: { extraClips: ['rest', 'cheer', 'cast'] },
      line: "clip 'cast' is extra in the port",
    },
    { name: 'bind feathers to head', change: RIGID_PORT, allowed: { rigid: ['feathers'] }, line: "body 'feathers' rigid bone is 'head' in the port and 'plume' in the source" },
    {
      name: 'rename clothing to cloth',
      change: {
        variants: { eyes: BASE.variants!.eyes!, cloth: BASE.variants!.clothing! },
        presets: { royal: { eyes: 'blue', cloth: 'sky' }, warden: { eyes: 'green', cloth: 'moss' } },
      },
      allowed: { slotMap: { clothing: 'cloth' } },
      line: "slot 'clothing' is missing in the port",
    },
  ];
  it.each(EXCEPTIONS.map((x) => [x.name, x] as const))('[fixture] PP-G4 the exception passes alone: %s', async (_name, x) => {
    // `knife.R` needs `hand.R`, which the base holds. The exception passes with its own list.
    expect((await same(x.change, x.allowed)).differences).toEqual([]);
  }, FIXTURE.timeout);
  it.each(EXCEPTIONS.map((x) => [x.name, x] as const))('[fixture] PP-G4 the exception fails with an empty list: %s', async (_name, x) => {
    const { differences } = await same(x.change, {});
    expect(differences.length).toBeGreaterThan(0);
    expect(joined(differences)).toContain(x.line);
  }, FIXTURE.timeout);
  it('[fixture] PP-G4 all five exceptions together pass, and one more difference fails and names it', async () => {
    const all: Rig = {
      bodies: RIGID_PORT.bodies,
      bones: { ...KNIGHT_PORT_BONES, 'knife.L': 'hand.L', 'knife.R': 'hand.R' },
      clips: { ...BASE.clips, rest: true, cheer: false, cast: false },
      ...EXCEPTIONS[4]!.change,
    };
    const list: PortAllowed = { omitBones: ['plume'], extraBones: ['knife.L', 'knife.R'], extraClips: ['rest', 'cheer', 'cast'], rigid: ['feathers'], slotMap: { clothing: 'cloth' } };
    expect((await same(all, list)).differences).toEqual([]);
    const more = await same({ ...all, equip: 'head' }, list);
    expect(more.differences).toEqual(["equip slot is 'head' in the port and 'chest' in the source"]);
  }, FIXTURE.timeout);

  // PP-G5 clips
  it('[fixture] PP-G5 a missing clip fails and names it', async () => {
    const { differences } = await same(with_('clips', { idle: true, walk: true, attack: false }));
    expect(differences).toEqual(["clip 'hit' is missing in the port"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G5 an extra unlisted clip fails and names it, and a listed one passes', async () => {
    const port = with_('clips', { ...BASE.clips, taunt: false });
    expect((await same(port)).differences).toEqual(["clip 'taunt' is extra in the port"]);
    expect((await same(port, { extraClips: ['taunt'] })).differences).toEqual([]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G5 a changed loop flag fails and names the clip, in both directions', async () => {
    const toLoop = await same(with_('clips', { ...BASE.clips, attack: true }));
    expect(toLoop.differences).toEqual(["clip 'attack' loop flag is true in the port and false in the source"]);
    const toOnce = await same(with_('clips', { ...BASE.clips, walk: false }));
    expect(toOnce.differences).toEqual(["clip 'walk' loop flag is false in the port and true in the source"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G5 an omitted loop flag counts as true', async () => {
    expect((await same(with_('clips', { ...BASE.clips, walk: undefined }))).differences).toEqual([]);
  }, FIXTURE.timeout);

  // PP-G6 slots and options
  const SLOT_PORT = (change: Record<string, Record<string, string>>) => with_('variants', { ...BASE.variants, ...change });
  it('[fixture] PP-G6 a renamed slot without a slot map fails and names both slots', async () => {
    const port: Rig = { variants: { eyes: BASE.variants!.eyes!, cloth: BASE.variants!.clothing! }, presets: { royal: { eyes: 'blue', cloth: 'sky' }, warden: { eyes: 'green', cloth: 'moss' } } };
    const { differences } = await same(port);
    expect(differences).toContain("slot 'clothing' is missing in the port");
    expect(differences).toContain("slot 'cloth' is extra in the port");
  }, FIXTURE.timeout);

  it('[fixture] PP-G6 a slot map passes the rename and fails for another slot', async () => {
    const port: Rig = { variants: { eyes: BASE.variants!.eyes!, cloth: BASE.variants!.clothing! }, presets: { royal: { eyes: 'blue', cloth: 'sky' }, warden: { eyes: 'green', cloth: 'moss' } } };
    expect((await same(port, { slotMap: { clothing: 'cloth' } })).differences).toEqual([]);
    const wrong = await same(port, { slotMap: { eyes: 'cloth' } });
    expect(joined(wrong.differences)).toContain("slot 'clothing' is missing in the port");
  }, FIXTURE.timeout);

  it('[fixture] PP-G6 a missing slot fails and names it', async () => {
    const { differences } = await same({ variants: { eyes: BASE.variants!.eyes! }, presets: { royal: { eyes: 'blue' }, warden: { eyes: 'green' } } });
    expect(differences).toContain("slot 'clothing' is missing in the port");
  }, FIXTURE.timeout);

  it('[fixture] PP-G6 an extra slot fails and names it', async () => {
    const { differences } = await same(SLOT_PORT({ trim: { gold: '', iron: '' } }));
    expect(differences).toEqual(["slot 'trim' is extra in the port"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G6 a renamed option fails and names the slot and the option', async () => {
    const port = SLOT_PORT({ eyes: { brown: '', azure: '', green: '' } });
    const { differences } = await same({ ...port, presets: { royal: { eyes: 'azure', clothing: 'sky' }, warden: { eyes: 'green', clothing: 'moss' } } });
    expect(differences).toContain("slot 'eyes' option 'blue' is missing in the port");
    expect(differences).toContain("slot 'eyes' option 'azure' is extra in the port");
  }, FIXTURE.timeout);

  it('[fixture] PP-G6 a missing option fails and names it', async () => {
    const { differences } = await same({ ...SLOT_PORT({ eyes: { brown: '', green: '' } }), presets: { royal: { eyes: 'green', clothing: 'sky' }, warden: { eyes: 'green', clothing: 'moss' } } });
    expect(differences).toContain("slot 'eyes' option 'blue' is missing in the port");
  }, FIXTURE.timeout);

  it('[fixture] PP-G6 an extra option fails and names it', async () => {
    const { differences } = await same(SLOT_PORT({ eyes: { brown: '', blue: '', green: '', grey: '' } }));
    expect(differences).toEqual(["slot 'eyes' option 'grey' is extra in the port"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G6 a changed first (default) option fails and names the slot', async () => {
    const { differences } = await same(SLOT_PORT({ eyes: { blue: '', brown: '', green: '' } }));
    expect(differences).toContain("slot 'eyes' default option is 'blue' in the port and 'brown' in the source");
  }, FIXTURE.timeout);

  it('[fixture] PP-G6 a changed option order fails (M34)', async () => {
    const { differences } = await same(SLOT_PORT({ eyes: { brown: '', green: '', blue: '' } }));
    expect(differences).toEqual(["slot 'eyes' option order is brown, green, blue in the port and brown, blue, green in the source"]);
  }, FIXTURE.timeout);

  // PP-G7 presets
  it('[fixture] PP-G7 a missing preset fails and names it', async () => {
    const { differences } = await same(with_('presets', { royal: BASE.presets!.royal! }));
    expect(differences).toEqual(["preset 'warden' is missing in the port"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G7 an extra preset fails and names it', async () => {
    const { differences } = await same(with_('presets', { ...BASE.presets, champion: { eyes: 'brown', clothing: 'sky' } }));
    expect(differences).toEqual(["preset 'champion' is extra in the port"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G7 a changed pick fails and names the preset and the slot', async () => {
    const { differences } = await same(with_('presets', { royal: { eyes: 'green', clothing: 'sky' }, warden: BASE.presets!.warden! }));
    expect(differences).toEqual(["preset 'royal' slot 'eyes' pick is 'green' in the port and 'blue' in the source"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G7 a pick that the port drops fails and names the slot', async () => {
    const { differences } = await same(with_('presets', { royal: { eyes: 'blue' }, warden: BASE.presets!.warden! }));
    expect(differences).toEqual(["preset 'royal' slot 'clothing' pick is '(none)' in the port and 'sky' in the source"]);
  }, FIXTURE.timeout);

  // PP-G8 equip
  it('[fixture] PP-G8 a different equip slot fails and names both slots', async () => {
    expect((await same({ equip: 'head' })).differences).toEqual(["equip slot is 'head' in the port and 'chest' in the source"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G8 an equip block on one side only fails', async () => {
    expect((await same({ equip: undefined })).differences).toEqual(['equip block is missing in the port']);
    expect((await portParity(rig({ ...BASE, equip: undefined }), rig(BASE))).differences).toEqual(['equip block is extra in the port']);
  }, FIXTURE.timeout);

  it('[fixture] PP-G8 two assets without an equip block give no difference', async () => {
    const bare = { ...BASE, equip: undefined };
    expect((await portParity(rig(bare), rig(bare))).differences).toEqual([]);
  }, FIXTURE.timeout);

  // PP-G9 static props
  it('[fixture] PP-G9 one asset with a skeleton and one without fails', async () => {
    const prop = { bodies: { crate: undefined } };
    const missing = await portParity(rig({ ...prop, bones: { root: undefined }, clips: { idle: true } }), rig({ ...prop, bones: null }));
    expect(missing.differences).toContain('skeleton is missing in the port');
    const extra = await portParity(rig({ ...prop, bones: null }), rig({ ...prop, bones: { root: undefined }, clips: { idle: true } }));
    expect(extra.differences).toContain('skeleton is extra in the port');
  }, FIXTURE.timeout);

  it('[fixture] PP-G9 two assets without a skeleton give no difference and no crash', async () => {
    const prop = { bodies: { crate: undefined, lid: undefined }, bones: null } satisfies Rig;
    const result = await portParity(rig(prop), rig(prop));
    expect(result.differences).toEqual([]);
    expect(result.compared).toEqual({ bodies: 2, bones: 0, clips: 0, slots: 0, options: 0, presets: 0 });
  }, FIXTURE.timeout);

  // PP-G10 stability
  it('[fixture] PP-G10 the order of the keys does not change the result', async () => {
    const reorder = (spec: Rig): Rig => ({
      ...spec,
      bodies: Object.fromEntries(Object.entries(spec.bodies!).reverse()),
      bones: Object.fromEntries(Object.entries(spec.bones!).reverse()),
      clips: Object.fromEntries(Object.entries(spec.clips!).reverse()),
      presets: Object.fromEntries(Object.entries(spec.presets!).reverse().map(([name, picks]) => [name, Object.fromEntries(Object.entries(picks).reverse())])),
    });
    const equal = await portParity(rig(BASE), rig(reorder(BASE)));
    expect(equal.differences).toEqual([]);
    expect(equal.compared).toEqual((await same()).compared);
  }, FIXTURE.timeout);

  it('[fixture] PP-G10 each line is one line of text, and the lines are sorted and the same on each call', async () => {
    const port: Rig = {
      bodies: { skin: undefined, feathers: 'head', cape: undefined, sword: 'hand.R' },
      clips: { idle: true, walk: false, taunt: true },
      equip: 'head',
    };
    const first = await same(port);
    const second = await same(port);
    expect(first.differences.length, `differences=${first.differences.length}`).toBeGreaterThanOrEqual(6);
    expect(first.differences).toEqual(second.differences);
    expect(first.differences).toEqual([...first.differences].sort());
    for (const line of first.differences) {
      expect(line).not.toMatch(/[\r\n]/);
      expect(line).toMatch(/'[^']+'|^equip slot is /);
    }
    expect(new Set(first.differences).size).toBe(first.differences.length);
  }, FIXTURE.timeout);

  // PP-G11 allowances
  it('[fixture] PP-G11 an allowance that matches no difference fails and names it', async () => {
    const { plume: _plume, ...rest } = BASE.bones!;
    const { differences } = await same(with_('bones', rest), { omitBones: ['plumee'] });
    expect(differences).toContain("allowance omitBones 'plumee' matches no difference");
    expect(differences).toContain("bone 'plume' is missing in the port");
  }, FIXTURE.timeout);

  it('[fixture] PP-G11 an allowance on equal rigs fails, for each kind of list', async () => {
    const lists: [keyof PortAllowed, string][] = [
      ['omitBodies', 'omitBodies'],
      ['extraBodies', 'extraBodies'],
      ['rigid', 'rigid'],
      ['omitBones', 'omitBones'],
      ['extraBones', 'extraBones'],
      ['omitClips', 'omitClips'],
      ['extraClips', 'extraClips'],
    ];
    for (const [key, label] of lists) {
      const { differences } = await same({}, { [key]: ['ghost'] });
      expect(differences, `list ${key}`).toEqual([`allowance ${label} 'ghost' matches no difference`]);
    }
    expect((await same({}, { slotMap: { ghost: 'spook' } })).differences).toEqual(["allowance slotMap 'ghost' matches no difference"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G11 a repeated allowance fails and names it (M33)', async () => {
    const { plume: _plume, ...rest } = BASE.bones!;
    const { differences } = await same(with_('bones', rest), { omitBones: ['plume', 'plume'] });
    expect(differences).toEqual(["allowance omitBones 'plume' is repeated"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G11 a list for one kind does not allow the other kind', async () => {
    const { plume: _plume, ...rest } = BASE.bones!;
    const { differences } = await same(with_('bones', rest), { extraBones: ['plume'] });
    expect(differences).toEqual(["allowance extraBones 'plume' matches no difference", "bone 'plume' is missing in the port"]);
  }, FIXTURE.timeout);

  it('[fixture] PP-G11 an identity slot map entry matches no difference', async () => {
    expect((await same({}, { slotMap: { eyes: 'eyes' } })).differences).toEqual(["allowance slotMap 'eyes' matches no difference"]);
  }, FIXTURE.timeout);
});

// ----------------------------------------------------------------------------- PORTING.md rows

describe('PP-D the porting recipe packs/riven-lands/PORTING.md', () => {
  // PP-D1 headings
  it('[real] PP-D1 the file exists', () => {
    expect(readDoc().length, 'contract: the file is empty').toBeGreaterThan(200);
  });

  it.each(['A', 'B', 'C'] as const)('[real] PP-D1 the heading "## Route %s" exists once', (letter) => {
    const doc = readDoc();
    expect(routeSection(doc, letter).body.trim().length, `contract: Route ${letter} has no text`).toBeGreaterThan(40);
  });

  it('[real] PP-D1 the three routes stand in the order A, B, C', () => {
    const doc = readDoc();
    const [a, b, c] = (['A', 'B', 'C'] as const).map((letter) => routeSection(doc, letter).line);
    expect(a, 'contract: Route A before Route B').toBeLessThan(b!);
    expect(b, 'contract: Route B before Route C').toBeLessThan(c!);
  });

  it('[real] PP-D1 the heading "## Transfer table" exists and holds a table', () => {
    const { header, rows } = readTransfer(readDoc());
    expect(header.length, 'contract: the table has 3 columns').toBe(3);
    expect(rows.length, `transfer_rows=${rows.length}`).toBeGreaterThan(0);
  });

  // PP-D2 symbols
  it.each(['A', 'B', 'C'] as const)('[real] PP-D2 Route %s names portParity', (letter) => {
    expect(namesSymbol(routeSection(readDoc(), letter).body, 'portParity'), `contract: Route ${letter} names \`portParity\` in backticks`).toBe(true);
  });

  it.each(['rivenHumanoid', 'extra'])('[real] PP-D2 Route A names `%s`', (symbol) => {
    expect(namesSymbol(routeSection(readDoc(), 'A').body, symbol), `contract: Route A names \`${symbol}\``).toBe(true);
  });

  it.each(['headSwell', 'stretch', 'legStretch', 'headSwellPoint', 'stretchPoint', 'assets/parts/head-swell.ts'])('[real] PP-D2 Route C names `%s`', (symbol) => {
    expect(namesSymbol(routeSection(readDoc(), 'C').body, symbol), `contract: Route C names \`${symbol}\``).toBe(true);
  });

  it('[real] PP-D2 Route B names the pack copy of a family kind', () => {
    const body = routeSection(readDoc(), 'B').body;
    expect(body, 'contract: Route B names the goblin kind').toMatch(/goblin/i);
    expect(body, 'contract: Route B names the table of the copy').toMatch(/table/i);
  });

  // PP-D3 transfer table
  it('[real] PP-D3 the header cells are Item, Result, and Reason', () => {
    expect(readTransfer(readDoc()).header).toEqual(['Item', 'Result', 'Reason']);
  });

  it('[real] PP-D3 the table has 7 unchanged rows and 7 new build rows (transfer_unchanged=7, transfer_new=7)', () => {
    const { rows } = readTransfer(readDoc());
    const unchanged = rows.filter((row) => row.result === 'unchanged').length;
    const fresh = rows.filter((row) => row.result === 'new build').length;
    expect(`transfer_unchanged=${unchanged} transfer_new=${fresh} transfer_other=${rows.length - unchanged - fresh}`).toBe('transfer_unchanged=7 transfer_new=7 transfer_other=0');
  });

  it('[real] PP-D3 the unchanged rows carry the exact names', () => {
    const rows = readTransfer(readDoc()).rows.filter((row) => row.result === 'unchanged');
    expect(rows.map((row) => row.item).sort()).toEqual([...UNCHANGED_ITEMS].sort());
  });

  it('[real] PP-D3 the new build rows carry the exact names', () => {
    const rows = readTransfer(readDoc()).rows.filter((row) => row.result === 'new build');
    expect(rows.map((row) => row.item).sort()).toEqual([...NEW_BUILD_ITEMS].sort());
  });

  it('[real] PP-D3 each row holds a reason, and no item stands twice', () => {
    const { rows } = readTransfer(readDoc());
    expect(rows.length, `transfer_rows=${rows.length}`).toBe(14);
    for (const row of rows) expect(row.reason.length, `contract: row '${row.item}' has no reason`).toBeGreaterThan(5);
    expect(new Set(rows.map((row) => row.item)).size).toBe(rows.length);
  });

  // PP-D4 refactor tools
  it.each(['scripts/part-check.mjs', 'scripts/mesh-same.mjs'])('[real] PP-D4 the file names %s as a refactor check and not as a port check', (tool) => {
    const doc = readDoc().replace(/\r\n/g, '\n');
    const blocks = doc.split(/\n\s*\n/).filter((block) => block.includes(tool));
    expect(blocks.length, `contract: the file names ${tool}`).toBeGreaterThan(0);
    const good = blocks.filter((block) => /refactor/i.test(block) && /\b(not|no)\b[^.\n]*\bport check/i.test(block));
    expect(good.length, `contract: a paragraph with ${tool} says 'refactor' and denies a port check`).toBeGreaterThan(0);
  });

  // PP-D5 paths exist (A11)
  it('[real] PP-D5 each path-like token in backticks exists, and there are at least 3', () => {
    const doc = readDoc();
    const tokens = new Set<string>();
    for (const line of doc.replace(/\r\n/g, '\n').split('\n'))
      for (const match of line.matchAll(/`[^`]*`/g)) {
        const token = match[0].replaceAll('`', '');
        if (/^[A-Za-z0-9_.-]+\/([A-Za-z0-9_./-]+)?$/.test(token) && !/^[0-9.]+\/[0-9.]+$/.test(token)) tokens.add(token);
      }
    expect(tokens.size, `path_tokens=${tokens.size}`).toBeGreaterThanOrEqual(3);
    const missing = [...tokens].filter((token) => !existsSync(resolve(ROOT, token)));
    expect(missing, `contract: DRIFT candidate: ${missing.join(', ')} does not exist`).toEqual([]);
  });

  // PP-D6 the closing check
  it('[real] PP-D6 the file names tests/helpers/port-parity.ts in backticks', () => {
    expect(readDoc(), `contract: names \`${HELPER_PATH}\``).toContain(`\`${HELPER_PATH}\``);
  });

  it('[real] PP-D6 the file names the command ./forge check <name> --pack riven-lands', () => {
    expect(readDoc(), 'contract: names the command').toContain('./forge check <name> --pack riven-lands');
  });
});
