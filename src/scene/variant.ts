/**
 * The variant contract of the viewer (spec.md Decisions D1, D4, D5, D11).
 *
 * Pure: no DOM and no renderer at import. The variant rules live with the tint table they read
 * (`src/apk3d/avatar/tint.ts`); the route rule lives here.
 */
export { resolveVariant, variantKey } from '../apk3d/avatar/tint.js';
export type { TintChoice, VariantTable } from '../apk3d/avatar/tint.js';

/** The seeded map types, by slug (spec.md D19). */
const SEEDED_SLUGS: readonly string[] = ['labyrinth', 'village', 'grove', 'cave', 'tavern'];

/** A seed text: `0` or `[1-9][0-9]*` (spec.md D1). */
const SEED_TEXT = /^(?:0|[1-9][0-9]*)$/;

/** The largest seed: 2^32 - 1. */
const MAX_SEED = 4294967295;

/** A seeded map route: the slug of the type and the seed of the layout. */
export interface SeededRoute {
  readonly slug: string;
  readonly seed: number;
}

/**
 * The seeded map of a query string: `map=seeded/<slug>-<seed>`. Another query, an unknown slug,
 * or a seed that is not a canonical uint32 gives null. The query may carry other keys.
 */
export function resolveSeededRoute(query: string): SeededRoute | null {
  const map = new URLSearchParams(query).get('map');
  if (!map || !map.startsWith('seeded/')) return null;
  const rest = map.slice('seeded/'.length);
  const cut = rest.lastIndexOf('-');
  if (cut < 0) return null;
  const slug = rest.slice(0, cut);
  const raw = rest.slice(cut + 1);
  if (!SEEDED_SLUGS.includes(slug) || !SEED_TEXT.test(raw)) return null;
  const seed = Number(raw);
  if (seed > MAX_SEED) return null;
  return { slug, seed };
}
