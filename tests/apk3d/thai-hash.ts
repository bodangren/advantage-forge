/**
 * Thai and projection hashes for the story packs.
 *
 * The definitions and the baseline table come from the test strategy of track
 * `game_thai_localization_20260928` (section 5). Rows DM6 and WI9 use them.
 *
 * The helper reads the raw JSON of a pack. It holds no Thai character: it never types Thai text,
 * it only hashes what the pack files already hold (H6).
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const DEMO_DIR = join(process.cwd(), 'demo', 'public', 'stories');
export const FIXTURE_DIR = join(process.cwd(), 'tests', 'fixtures', 'stories');

/** The four demo packs, in the order of the demo index. */
export const DEMO_IDS = [
  'lilys-toy-box',
  'mias-balloon-animals',
  'mia-is-a-big-bear',
  'aunt-anna-and-the-band',
] as const;

/** The nine fixture packs. */
export const FIXTURE_IDS = [
  'fun-day-at-the-beach',
  'pip-and-the-red-car',
  'pip-is-brave',
  'pip-sees-colors',
  'pip-the-curious-puppy-feels',
  'pips-happy-night',
  'squeaky-the-small-mouse',
  'the-new-student',
  'the-school-garden',
] as const;

/** One entry of a raw story file. The helper reads files, so it holds no contract type. */
export type RawEntry = {
  id?: string | undefined;
  translation?: string | undefined;
  origin?: string | undefined;
  review?: string | undefined;
};

/** One raw story file. */
export type RawStory = {
  paragraphs: RawEntry[];
  vocabulary: RawEntry[];
  sentences: RawEntry[];
  source: Record<string, unknown>;
  [key: string]: unknown;
};

/** The two hashes of one pack in the baseline table. */
export type Baseline = {
  thaiHash: string;
  projectionHash: string;
};

/**
 * The baseline table of the test strategy (section 5), keyed by `kind/id`. The values were computed
 * from `git show 078f60c3:<path>` and hold for the tree at `5217c621` too.
 */
export const BASELINE: Record<string, Baseline> = {
  'demo/aunt-anna-and-the-band': {
    thaiHash: 'af5d8011ee0f34c0f167b63e2af89797d833b689dd8a601fb5655ead2a2e98aa',
    projectionHash: '9d88c870783e33dd37996cf3bb15877ee49a63f548698f9bff9b4d1abeef0d0c',
  },
  'demo/lilys-toy-box': {
    thaiHash: '76c3ec50286616c80b025a8ddbb35b83886707c1ab34636e49587ce3fcf04274',
    projectionHash: '5cfc135642875e91009f1d740ed7eafb0eba2ae68b29f2545f7c150ecc264e5b',
  },
  'demo/mia-is-a-big-bear': {
    thaiHash: 'df0fcea809367517c18eca68d1bab6c6d41d793b6afffe0052fab4670185ad4a',
    projectionHash: 'e9db019b98668e431d3ff03f9fb05c9c8ce7698e4e9d3ef8d421a0746ae3fbe9',
  },
  'demo/mias-balloon-animals': {
    thaiHash: 'a108baf2633c48262a235555ce3daac5afe58af404c2b2ceacc293b9af3461c9',
    projectionHash: '6b56a0aa40735fc931b0ce9a38fde7b352e681ec6880cad02fe026df433a8b5d',
  },
  'fixture/fun-day-at-the-beach': {
    thaiHash: '66a9dcdf9cb796bb883657a0513a3e3bab95d85adf4353b93d1da7167746455d',
    projectionHash: 'cc0e45b38aca59cfe0074bc08555ca22c858e4fba1ba447c028f781a41de935f',
  },
  'fixture/pip-and-the-red-car': {
    thaiHash: '8359b7db1d49d6941c52a143f6c4b9333c7668fd3a97d378115daccc86537ec3',
    projectionHash: '44628df2a589488501d5ec7e5f8289fa5c547bc5d55f3239b0557ad707d71d83',
  },
  'fixture/pip-is-brave': {
    thaiHash: '22f43c2f55a050760d1d2ac3b27446ed9b8becf0b14c19913047569bd1c12a77',
    projectionHash: '5ab1da7e8648ac1f268b509d624df75ea978381058bd6ec40cd72c070cd7e453',
  },
  'fixture/pip-sees-colors': {
    thaiHash: 'bbb7343a7487065d0ba7246a8c8644fd0bd570482480ad181252047ee3fbaba4',
    projectionHash: '80a9f54684cd36b1a1bd36363cdcdf8b8157b819a5c23224816e585119d1f629',
  },
  'fixture/pip-the-curious-puppy-feels': {
    thaiHash: '864c8e9b66e65cd9b8d74472b29b29fba1ec1b48cdf44eefaf9657aa4b3e9813',
    projectionHash: 'b0bfee6971ac7e2ec4e56da3568b44c70dc285e9a2c2fbdc3be6c0d1b0f5c40e',
  },
  'fixture/pips-happy-night': {
    thaiHash: '9ac5541373d7f43f7460df1545a2d38236080bf63f57d5cd3b314d580918c05b',
    projectionHash: '8dc341aa086c51bbddca70fce473c05d629cb059be3c96e84c3c45cef25e268f',
  },
  'fixture/squeaky-the-small-mouse': {
    thaiHash: '8b2b072f943c0a8803fa32003d8be034e0e21c4d69db01d1d187a0b0eb061a24',
    projectionHash: 'bb934760f9992862bb18233e83bbe3987109c042bbd06841dacad646090ba74f',
  },
  'fixture/the-new-student': {
    thaiHash: 'a7811cf8a2b1a9ee0357828351b2fbe1fd6c0ba4668726f407c5db52fed7e38d',
    projectionHash: 'eb09b5d98c9d13257be22ac4c3e2de7b34b16c9c96c88ae90c84ddad4140c6a8',
  },
  'fixture/the-school-garden': {
    thaiHash: '2483a5c9a59b3374331c4103fc86b332e3c9d090e1f6f9718a89ec47a5fcb69d',
    projectionHash: 'c009bbf868b9ffa25dbd8a9811e0f42d7bd22a55e9da954cffb475d513bd1bb8',
  },
};

const sha256 = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');

/**
 * The hash over the Thai translations of a pack. The entries list holds `['paragraph', index,
 * translation ?? null]` for each paragraph, then `['vocabulary', id, translation]` for each word,
 * then `['sentence', id, translation ?? null]` for each sentence, each list in file order.
 */
export function thaiHash(story: RawStory): string {
  const entries: (string | number | null)[][] = [];
  story.paragraphs.forEach((p, i) => entries.push(['paragraph', i, p.translation ?? null]));
  story.vocabulary.forEach((w) => entries.push(['vocabulary', w.id ?? null, w.translation ?? null]));
  story.sentences.forEach((s) => entries.push(['sentence', s.id ?? null, s.translation ?? null]));
  return sha256(JSON.stringify(entries));
}

/** The object with every key sorted, at every level. */
const sortKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      out[key] = sortKeys((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
};

/**
 * The hash over the canonical JSON of the pack without the marker fields: `origin` and `review`
 * are dropped from every paragraph, word, and sentence, and `review` and `translationsGenerated`
 * are dropped from `source`. A migration that changes only metadata keeps this hash.
 */
export function projectionHash(story: RawStory): string {
  const copy = JSON.parse(JSON.stringify(story)) as Record<string, unknown>;
  for (const key of ['paragraphs', 'vocabulary', 'sentences'] as const) {
    const list = copy[key];
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      if (entry === null || typeof entry !== 'object') continue;
      const row = entry as Record<string, unknown>;
      delete row.origin;
      delete row.review;
    }
  }
  const source = copy.source;
  if (source !== null && typeof source === 'object') {
    const row = source as Record<string, unknown>;
    delete row.review;
    delete row.translationsGenerated;
  }
  return sha256(JSON.stringify(sortKeys(copy)));
}

/** The raw JSON of a pack file. */
export function readStory(dir: string, id: string): RawStory {
  return JSON.parse(readFileSync(join(dir, id, 'story.json'), 'utf8')) as RawStory;
}

/** The raw JSON of a demo pack. */
export const demoStory = (id: string): RawStory => readStory(DEMO_DIR, id);

/** The raw JSON of a fixture pack. */
export const fixtureStory = (id: string): RawStory => readStory(FIXTURE_DIR, id);
