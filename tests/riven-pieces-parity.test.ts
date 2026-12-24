import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { collectBodies, type AssetDefinition } from '../src/asset.js';
import { validateEquip } from '../src/equip.js';
import table from '../packs/riven-lands/sockets.js';
import { portParity } from './helpers/port-parity.js';

const ROOT = resolve(import.meta.dirname, '..');
const PIECES = [
  'short-sword', 'round-shield', 'leather-cap', 'belt', 'boots', 'lantern-handheld',
  'studded-leather', 'chainmail', 'scale-armor', 'plate-armor', 'shoulder-armor', 'cape', 'cloak', 'mantle',
];

const load = async (path: string): Promise<AssetDefinition> =>
  ((await import(pathToFileURL(resolve(ROOT, path)).href)) as { default: AssetDefinition }).default;

describe('Riven avatar pieces', () => {
  it.each(PIECES)('%s keeps the names, slot and hold of its source and uses a Riven fit scale', async (id) => {
    const source = await load(`assets/${id}.ts`);
    const port = await load(`packs/riven-lands/assets/${id}.ts`);
    const result = await portParity(source, port);
    expect(result.differences).toEqual([]);
    const bodies = (await collectBodies(port)).pending.map((b) => b.name);
    expect(() => validateEquip(port.equip!, bodies, table)).not.toThrow();
  }, 60_000);
});
