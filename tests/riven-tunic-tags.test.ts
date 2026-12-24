import { describe, expect, it } from 'vitest';
import { collectBodies } from '../src/asset.js';
import avatarBase from '../packs/riven-lands/assets/avatar-base.js';

// The tunic takes its bone tags from the skin point under each vertex. Far from the skin, that
// projection could land inside the head, so the clip check saw a held item in the head.
const FAR: readonly (readonly [number, number, number])[] = [
  [-0.3, 1.5, 0.45],
  [-0.45, 1.7, 0.3],
  [0, 2.2, 0.6],
];

describe('Riven tunic skin tags', () => {
  it('no tag holds a point that is far from the body', async () => {
    const { pending } = await collectBodies(avatarBase);
    const tunic = pending.find((body) => body.name === 'undershirt')!;
    for (const point of FAR) {
      expect(tunic.shape.dist(...point), `point ${point.join(' ')} is far`).toBeGreaterThan(0.3);
      for (const tag of tunic.shape.tags) expect(tag.dist(...point), `tag ${tag.bone} at ${point.join(' ')}`).toBeGreaterThan(0.1);
    }
  }, 60_000);
});
