/**
 * The unreviewed warning in the host views (test strategy rows UW2 to UW13, seam S3).
 *
 * The views run as real code on the small DOM stub (tests/host/dom-stub.ts). The test packs are
 * synthetic clones of the base fixture `pip-is-brave`: no demo row is assumed unreviewed, and no
 * Thai literal is typed here (H6). The test writes no file and runs no importer (H7).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  parseStoryInput,
  toStoryIndexEntry,
  type Catalog,
  type StoryIndexEntry,
  type StoryInput,
} from '../../src/apk3d/contracts/index.js';
import { esc } from '../../src/apk3d/hud/index.js';
import { createI18n, mergeCatalogs } from '../../src/apk3d/i18n/catalog.js';
import { literalTextAssignments, missingKeys, scanKeys, stripComments } from '../../src/apk3d/i18n/scan.js';
import { Reader } from '../../src/host/reader.js';
import { Selector } from '../../src/host/selector.js';
import hostStrings from '../../src/host/strings.en.js';
import type { RawStory } from '../apk3d/thai-hash.js';
import { createDocumentStub, enclosingOpeningTag, renderedText, StubNode } from './dom-stub.js';

const ROOT = process.cwd();
const t = createI18n([hostStrings]).t;

const doc = createDocumentStub();
beforeAll(() => {
  vi.stubGlobal('document', doc.document);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------- synthetic packs and rows

const baseRaw = (): RawStory =>
  JSON.parse(
    readFileSync(join(ROOT, 'tests', 'fixtures', 'stories', 'pip-is-brave', 'story.json'), 'utf8'),
  ) as RawStory;

const hasTranslation = (entry: { translation?: string | undefined }): boolean =>
  typeof entry.translation === 'string' && entry.translation.trim() !== '';

/** A base pack with the generated flag: no marker, generated text reads unreviewed (rule 5). */
const generatedRaw = (): RawStory => {
  const raw = baseRaw();
  raw.source = { ...raw.source, translationsGenerated: true };
  return raw;
};

/** A base pack with model origin and no flag: model text with no review field is unreviewed (rule 4). */
const unreviewedModelRaw = (): RawStory => {
  const raw = baseRaw();
  for (const entry of raw.paragraphs) if (hasTranslation(entry)) entry.origin = 'model';
  for (const entry of raw.vocabulary) if (hasTranslation(entry)) entry.origin = 'model';
  for (const entry of raw.sentences) if (hasTranslation(entry)) entry.origin = 'model';
  return raw;
};

/** A pack with a documented approval and every counted entry explicitly approved (flag true). */
const fullyApprovedRaw = (): RawStory => {
  const raw = baseRaw();
  raw.source = {
    ...raw.source,
    translationsGenerated: true,
    review: {
      approved: true,
      reviewer: 'Daniel',
      date: '2026-12-16',
      recordPath: 'docs/thai-review-record.md',
    },
  };
  for (const entry of raw.paragraphs) {
    if (!hasTranslation(entry)) continue;
    entry.origin = 'model';
    entry.review = 'approved';
  }
  for (const entry of raw.vocabulary) {
    if (!hasTranslation(entry)) continue;
    entry.origin = 'model';
    entry.review = 'approved';
  }
  for (const entry of raw.sentences) {
    if (!hasTranslation(entry)) continue;
    entry.origin = 'model';
    entry.review = 'approved';
  }
  return raw;
};

const packBase = (): StoryInput => parseStoryInput(baseRaw(), 'base pack');
const packGenerated = (): StoryInput => parseStoryInput(generatedRaw(), 'generated pack');
const packUnreviewedModel = (): StoryInput =>
  parseStoryInput(unreviewedModelRaw(), 'unreviewed model pack');
const packApproved = (): StoryInput => parseStoryInput(fullyApprovedRaw(), 'approved pack');

const row = (
  id: string,
  reviewed: boolean,
  options: { title?: string; cover?: string } = {},
): StoryIndexEntry => ({
  id,
  title: options.title ?? `Story ${id}`,
  level: 'A0',
  series: 'Test',
  lesson: 1,
  ...(options.cover === undefined ? {} : { cover: options.cover }),
  reviewed,
});

// ---------------------------------------------------------------- view helpers

const selectorWarningText = (): string => t('host.selector.unreviewed');
const selectorNeedle = (): string => esc(selectorWarningText());
const readerWarningText = (): string => t('host.reader.unreviewed');
const readerNeedle = (): string => esc(readerWarningText());

const occurrences = (haystack: string, needle: string): number => {
  if (!needle) return 0;
  let count = 0;
  let from = 0;
  for (;;) {
    const at = haystack.indexOf(needle, from);
    if (at < 0) return count;
    count += 1;
    from = at + needle.length;
  }
};

/** The markup of one story card, cut at its `data-story` marker and closing button tag. */
const cardHtml = (html: string, id: string): string => {
  const marker = `data-story="${id}"`;
  const at = html.indexOf(marker);
  expect(at, `the card of ${id} is rendered`).toBeGreaterThanOrEqual(0);
  const open = html.lastIndexOf('<', at);
  expect(open, `the opening tag of the card of ${id}`).toBeGreaterThanOrEqual(0);
  const close = html.indexOf('</button>', at);
  expect(close, `the closing tag of the card of ${id}`).toBeGreaterThanOrEqual(0);
  return html.slice(open, close + '</button>'.length);
};

const makeSelectorWithPack = (
  pack: StoryInput,
  indexRow: StoryIndexEntry,
): { selector: Selector; node: StubNode } => {
  const node = new StubNode('div');
  const selector = new Selector(
    node as unknown as HTMLElement,
    t,
    (entry) => (entry.cover ? `covers/${entry.cover}` : null),
    {
      story() {},
      change() {},
      hero() {},
      read() {},
      tap() {},
    },
    { level: 'A0', story: pack.id },
    () => ({}),
  );
  selector.setStory(pack);
  selector.setStories([indexRow]);
  return { selector, node };
};

const makeReader = (): { reader: Reader; node: StubNode } => {
  const node = new StubNode('div');
  const reader = new Reader(node as unknown as HTMLElement, t, (id, name) => `file/${id}/${name}`, {
    next() {},
    back() {},
    tap() {},
    page() {},
  });
  return { reader, node };
};

const showReader = (reader: Reader, pack: StoryInput, mode: 'read' | 'lookback', paragraph?: number): void => {
  if (paragraph === undefined) reader.show(pack, mode, 'Monster Encounters');
  else reader.show(pack, mode, 'Monster Encounters', paragraph);
};

const selectorHtml = (rows: StoryIndexEntry[]): string => {
  const node = new StubNode('div');
  const selector = new Selector(
    node as unknown as HTMLElement,
    t,
    (entry) => (entry.cover ? `covers/${entry.cover}` : null),
    {
      story() {},
      change() {},
      hero() {},
      read() {},
      tap() {},
    },
    { level: 'A0' },
    () => ({}),
  );
  selector.setStories(rows);
  return renderedText(node);
};

// ---------------------------------------------------------------- G6 rows

describe('the unreviewed warning in the host views (G6)', () => {
  it('UW2 selector warns when an index row is unreviewed and shows no warning when it is reviewed', () => {
    const html = selectorHtml([
      row('pack-a', false, { title: 'Alpha <One> & Two', cover: 'img-a.webp' }),
      row('pack-b', true, { title: 'Beta "Two"' }),
    ]);
    const needle = selectorNeedle();
    const cardA = cardHtml(html, 'pack-a');
    const cardB = cardHtml(html, 'pack-b');
    expect(cardA, 'the unreviewed row card holds the selector warning').toContain(needle);
    expect(cardB, 'the reviewed row card shows no selector warning').not.toContain(needle);
  });

  it('UW3 three rows give exactly one selector warning inside the unreviewed card', () => {
    const rows = [
      row('pack-t1', true, { title: 'First reviewed' }),
      row('pack-f', false, { title: 'Middle unreviewed' }),
      row('pack-t2', true, { title: 'Last reviewed' }),
    ];
    const html = selectorHtml(rows);
    const needle = selectorNeedle();
    expect(occurrences(html, needle), 'the warning appears exactly once').toBe(1);
    expect(cardHtml(html, 'pack-f'), 'the warning sits in the unreviewed card').toContain(needle);
    expect(cardHtml(html, 'pack-t1'), 'the first reviewed card holds no warning').not.toContain(needle);
    expect(cardHtml(html, 'pack-t2'), 'the last reviewed card holds no warning').not.toContain(needle);
  });

  it('UW4 the unreviewed card shows no approved label after the warning is removed', () => {
    const html = selectorHtml([row('pack-u', false, { title: 'Unreviewed story' })]);
    const needle = selectorNeedle();
    const card = cardHtml(html, 'pack-u');
    expect(card, 'the unreviewed card holds the warning before it is removed').toContain(needle);
    const cleaned = card.replaceAll(needle, '');
    expect(cleaned, 'no approved word remains on the unreviewed card').not.toMatch(/approved/i);
    for (const mark of ['\u2713', '\u2714', '\u2705']) {
      expect(cleaned.includes(mark), `no ${mark} mark remains on the unreviewed card`).toBe(false);
    }
  });

  it('UW5 every selector card keeps its id, escaped title, level pill, and cover rules', () => {
    const rows = [
      row('pack-cover', false, { title: 'Alpha <One> & Two', cover: 'img-a.webp' }),
      row('pack-plain', true, { title: 'Beta "Two"' }),
    ];
    const html = selectorHtml(rows);
    for (const entry of rows) {
      const card = cardHtml(html, entry.id);
      expect(card, `${entry.id} keeps its data-story id`).toContain(`data-story="${entry.id}"`);
      expect(card, `${entry.id} keeps its escaped title`).toContain(esc(entry.title));
      expect(card, `${entry.id} keeps its level pill`).toContain(`<span class="pill">${esc(entry.level)}</span>`);
    }
    const withCover = cardHtml(html, 'pack-cover');
    expect(withCover, 'the row with a cover shows the cover image').toContain('src="covers/img-a.webp"');
    const withoutCover = cardHtml(html, 'pack-plain');
    expect(withoutCover, 'the row without a cover shows the plain cover').toContain('plain-cover');
    expect(withoutCover, 'the row without a cover shows no image').not.toContain('<img');
  });

  it('UW6 reader warns in read mode for an unapproved pack', () => {
    const needle = readerNeedle();
    for (const [label, pack] of [
      ['generated flag pack', packGenerated()],
      ['unreviewed model pack with no flag', packUnreviewedModel()],
    ] as const) {
      expect(toStoryIndexEntry(pack).reviewed, `${label} derives unreviewed`).toBe(false);
      const { reader, node } = makeReader();
      showReader(reader, pack, 'read');
      expect(renderedText(node), `read mode warning for the ${label}`).toContain(needle);
    }
  });

  it('UW7 reader warns in lookback mode for an unapproved pack with and without a paragraph index', () => {
    const needle = readerNeedle();
    for (const [label, pack] of [
      ['generated flag pack', packGenerated()],
      ['unreviewed model pack with no flag', packUnreviewedModel()],
    ] as const) {
      expect(toStoryIndexEntry(pack).reviewed, `${label} derives unreviewed`).toBe(false);
      const { reader, node } = makeReader();
      showReader(reader, pack, 'lookback');
      expect(renderedText(node), `lookback warning for the ${label} without a paragraph`).toContain(needle);
      showReader(reader, pack, 'lookback', 0);
      expect(renderedText(node), `lookback warning for the ${label} with a paragraph`).toContain(needle);
    }
  });

  it('UW8 reader shows no warning in read mode and in lookback mode for an approved pack', () => {
    const needle = readerNeedle();
    // Control first: the warning shows for an unapproved pack.
    const control = makeReader();
    showReader(control.reader, packGenerated(), 'read');
    expect(renderedText(control.node), 'control: the unapproved pack shows the warning').toContain(needle);

    const approvedPacks = [
      ['base pack with workbook default', packBase()],
      ['documented approval with every entry approved', packApproved()],
    ] as const;
    for (const [label, pack] of approvedPacks) {
      expect(toStoryIndexEntry(pack).reviewed, `${label} derives reviewed`).toBe(true);
      for (const mode of ['read', 'lookback'] as const) {
        const { reader, node } = makeReader();
        showReader(reader, pack, mode);
        expect(renderedText(node), `${mode} mode shows no warning for the ${label}`).not.toContain(needle);
      }
    }
  });

  it('UW9 showing an approved pack after an unapproved pack clears the reader warning', () => {
    const needle = readerNeedle();
    const { reader, node } = makeReader();
    showReader(reader, packGenerated(), 'read');
    expect(renderedText(node), 'control: the unapproved pack shows the warning').toContain(needle);
    showReader(reader, packBase(), 'read');
    const second = renderedText(node);
    expect(second, 'the approved pack output holds no warning').not.toContain(needle);
    for (const child of node.appendedChildren) {
      const text = typeof child === 'string' ? child : renderedText(child);
      expect(text, 'no recorded child text holds the warning').not.toContain(needle);
    }
  });

  it('UW10a index false and pack approved: the selector warns and the reader does not', () => {
    const pack = packApproved();
    expect(toStoryIndexEntry(pack).reviewed, 'the pack derives reviewed').toBe(true);
    const { node } = makeSelectorWithPack(pack, row(pack.id, false, { title: 'Synthetic pack' }));
    expect(cardHtml(renderedText(node), pack.id), 'the selector card holds the warning').toContain(selectorNeedle());
    const { reader, node: readerNode } = makeReader();
    showReader(reader, pack, 'read');
    expect(renderedText(readerNode), 'the reader shows no warning for the approved pack').not.toContain(readerNeedle());
  });

  it('UW10b index true and pack not approved: the selector does not warn and the reader warns', () => {
    const pack = packGenerated();
    expect(toStoryIndexEntry(pack).reviewed, 'the pack derives unreviewed').toBe(false);
    const { node } = makeSelectorWithPack(pack, row(pack.id, true, { title: 'Synthetic pack' }));
    expect(cardHtml(renderedText(node), pack.id), 'the selector card shows no warning').not.toContain(selectorNeedle());
    for (const mode of ['read', 'lookback'] as const) {
      const { reader, node: readerNode } = makeReader();
      showReader(reader, pack, mode);
      expect(renderedText(readerNode), `the reader warns in ${mode} mode`).toContain(readerNeedle());
    }
  });

  it('UW10c index false and pack not approved: both views warn', () => {
    const pack = packGenerated();
    expect(toStoryIndexEntry(pack).reviewed, 'the pack derives unreviewed').toBe(false);
    const { node } = makeSelectorWithPack(pack, row(pack.id, false, { title: 'Synthetic pack' }));
    expect(cardHtml(renderedText(node), pack.id), 'the selector card holds the warning').toContain(selectorNeedle());
    const { reader, node: readerNode } = makeReader();
    showReader(reader, pack, 'read');
    expect(renderedText(readerNode), 'the reader warns for the unreviewed pack').toContain(readerNeedle());
  });

  it('UW10d index true and pack approved: neither view warns', () => {
    // Control first: both views warn for unreviewed input.
    const controlApproved = packApproved();
    const controlSelector = makeSelectorWithPack(
      controlApproved,
      row(controlApproved.id, false, { title: 'Control' }),
    );
    expect(
      cardHtml(renderedText(controlSelector.node), controlApproved.id),
      'control: the selector warns for an unreviewed row',
    ).toContain(selectorNeedle());
    const controlPack = packGenerated();
    const controlReader = makeReader();
    showReader(controlReader.reader, controlPack, 'read');
    expect(renderedText(controlReader.node), 'control: the reader warns for an unreviewed pack').toContain(
      readerNeedle(),
    );

    const pack = packApproved();
    expect(toStoryIndexEntry(pack).reviewed, 'the pack derives reviewed').toBe(true);
    const { node } = makeSelectorWithPack(pack, row(pack.id, true, { title: 'Synthetic pack' }));
    expect(cardHtml(renderedText(node), pack.id), 'the selector card shows no warning').not.toContain(selectorNeedle());
    for (const mode of ['read', 'lookback'] as const) {
      const { reader, node: readerNode } = makeReader();
      showReader(reader, pack, mode);
      expect(renderedText(readerNode), `the reader shows no warning in ${mode} mode`).not.toContain(readerNeedle());
    }
  });

  it('UW11 Reader.show takes four parameters or fewer and main.ts passes no index row', () => {
    expect(Reader.prototype.show.length, 'Reader.show parameter count').toBeLessThanOrEqual(4);
    const source = stripComments(readFileSync(join(ROOT, 'src', 'host', 'main.ts'), 'utf8'));
    const calls = callArgs(source, 'reader.show');
    expect(calls.length, 'main.ts has two reader.show calls').toBe(2);
    for (const args of calls) {
      expect(args.length, 'a reader.show call passes three or four arguments').toBeGreaterThanOrEqual(3);
      expect(args.length, 'a reader.show call passes no fifth argument').toBeLessThanOrEqual(4);
      expect(args[0], 'the first argument is the story').toBe('story');
      expect(args[1], 'the second argument is the read or lookback mode').toMatch(/^'(?:read|lookback)'$/);
      expect(args[2], 'the third argument is the game title').toContain('gameTitle');
      for (const arg of args) {
        expect(arg, 'no reader.show argument names an index row').not.toMatch(/\b(?:row|reviewed)\b/);
      }
    }
  });

  it('UW12 the opening tag of the element that holds the warning has no hidden attribute or display none', () => {
    const selectorHtmlText = selectorHtml([row('pack-vis', false, { title: 'Visible warning' })]);
    const selectorCard = cardHtml(selectorHtmlText, 'pack-vis');
    const selectorText = selectorNeedle();
    expect(selectorCard, 'the selector warning appears before its tag is checked').toContain(selectorText);
    const selectorTag = enclosingOpeningTag(selectorCard, selectorText);
    expect(selectorTag, 'the selector warning sits inside an element').not.toBeNull();
    expect(openingTagIsHidden(selectorTag!), 'the selector warning element is not hidden').toBe(false);

    const { reader, node } = makeReader();
    showReader(reader, packGenerated(), 'read');
    const readerOutput = renderedText(node);
    const readerText = readerNeedle();
    expect(readerOutput, 'the reader warning appears before its tag is checked').toContain(readerText);
    const readerTag = enclosingOpeningTag(readerOutput, readerText);
    expect(readerTag, 'the reader warning sits inside an element').not.toBeNull();
    expect(openingTagIsHidden(readerTag!), 'the reader warning element is not hidden').toBe(false);
  });

  it('UW13 host t literals resolve in the catalogs and host views assign no literal text to innerHTML', async () => {
    const catalogFiles = [
      ...walkTs(join(ROOT, 'src', 'games')),
      ...walkTs(join(ROOT, 'src', 'host')),
    ].filter((file) => /strings\.en\.ts$/.test(file));
    expect(catalogFiles.length, 'the catalog files under src/games and src/host').toBeGreaterThan(0);
    const catalogs: Catalog[] = [];
    for (const file of catalogFiles) {
      const module = (await import(pathToFileURL(file).href)) as { default?: Catalog; strings?: Catalog };
      const catalog = module.default ?? module.strings;
      expect(catalog, `${file} exports a catalog`).toBeDefined();
      catalogs.push(catalog!);
    }
    const merged = mergeCatalogs(...catalogs);
    const hostFiles = walkTs(join(ROOT, 'src', 'host'));
    expect(hostFiles.length, 'the host source files').toBeGreaterThan(0);
    const missing: string[] = [];
    const literals: string[] = [];
    for (const file of hostFiles) {
      if (/strings\.en\.ts$/.test(file)) continue;
      const source = readFileSync(file, 'utf8');
      const scan = scanKeys(source);
      for (const { key, line } of missingKeys(merged, scan, [''])) {
        missing.push(`${file}:${line}: t('${key}')`);
      }
      for (const { line, text } of literalTextAssignments(source)) {
        literals.push(`${file}:${line}: ${text}`);
      }
    }
    expect(missing, 'every t literal in src/host exists in the catalogs').toEqual([]);
    expect(literals, 'no src/host view assigns literal text to innerHTML or textContent').toEqual([]);
  });
});

// ---------------------------------------------------------------- source helpers

const walkTs = (dir: string): string[] => {
  let files: string[] = [];
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }
  for (const name of entries) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files = files.concat(walkTs(path));
    else if (path.endsWith('.ts') && !path.endsWith('.d.ts')) files.push(path);
  }
  return files;
};

/** Extracts the top-level argument strings of every `name(...)` call in a source string. */
const callArgs = (source: string, name: string): string[][] => {
  const calls: string[][] = [];
  let from = 0;
  for (;;) {
    const at = source.indexOf(name, from);
    if (at < 0) return calls;
    let i = at + name.length;
    if (source[i] !== '(') {
      from = at + name.length;
      continue;
    }
    i += 1;
    let depth = 1;
    let quote: string | null = null;
    let current = '';
    const args: string[] = [];
    for (; i < source.length; i += 1) {
      const ch = source[i]!;
      if (quote) {
        current += ch;
        if (ch === quote && source[i - 1] !== '\\') quote = null;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch;
        current += ch;
        continue;
      }
      if (ch === '(' || ch === '[' || ch === '{') {
        depth += 1;
        current += ch;
        continue;
      }
      if (ch === ')' || ch === ']' || ch === '}') {
        if (depth === 1) {
          args.push(current.trim());
          i += 1;
          break;
        }
        depth -= 1;
        current += ch;
        continue;
      }
      if (ch === ',' && depth === 1) {
        args.push(current.trim());
        current = '';
        continue;
      }
      current += ch;
    }
    calls.push(args);
    from = i;
  }
};

/** True when an opening tag carries a `hidden` attribute or an inline `display:none` style. */
const openingTagIsHidden = (tag: string): boolean => {
  const attributes = tag.replace(/^<[a-zA-Z][\w-]*/, '').replace(/\/?>$/, '');
  if (/(?:^|\s)hidden(?:\s|=|$)/i.test(attributes)) return true;
  return /display\s*:\s*none/i.test(attributes);
};
