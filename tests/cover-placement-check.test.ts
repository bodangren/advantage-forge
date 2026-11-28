import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

const REQUESTS = '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-rerender-2026-11-28/requests.json';
const PICTURE =
  '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-results-2026-11-27/results/cover-wide-adventure-7.1-1920x1280.png';
const SCRIPT = 'scripts/cover-placement-check.py';

const run = (picture: string, measurements: unknown) => {
  const dir = mkdtempSync(join(tmpdir(), 'placement-'));
  const file = join(dir, 'measurements.json');
  writeFileSync(file, JSON.stringify(measurements));
  try {
    const out = execFileSync('python3', ['-I', SCRIPT, REQUESTS, 'adventure-7.1', picture, file], {
      encoding: 'utf8',
    });
    return { code: 0, out };
  } catch (error) {
    const e = error as { status?: number; stdout?: string };
    return { code: e.status ?? 1, out: e.stdout ?? '' };
  }
};

const GOOD = {
  heroes: [
    { name: 'boy', head_top_y: 565, sword_tip_y: 600, staff_crystal_top_y: null, feet_y: 1065 },
    { name: 'girl', head_top_y: 570, sword_tip_y: null, staff_crystal_top_y: 600, feet_y: 1070 },
  ],
  fox: { name: 'fox', head_top_y: 880 },
  anything_in_banner_zone: false,
};

describe('the placement check of the cover re-render', () => {
  it('passes a picture whose heroes stand inside the rule', () => {
    const result = run(PICTURE, GOOD);
    expect(result.code).toBe(0);
    expect(result.out).toContain('RESULT: PASS');
  });

  it('fails a picture with a hero head in the banner zone', () => {
    const bad = JSON.parse(JSON.stringify(GOOD));
    bad.heroes[0].head_top_y = 225;
    bad.anything_in_banner_zone = true;
    const result = run(PICTURE, bad);
    expect(result.code).toBe(1);
    expect(result.out).toContain('RESULT: FAIL');
    expect(result.out).toContain('the head top is y 225');
  });

  it('fails a picture whose feet are not at the rule height', () => {
    const bad = JSON.parse(JSON.stringify(GOOD));
    bad.heroes[1].feet_y = 1180;
    const result = run(PICTURE, bad);
    expect(result.code).toBe(1);
    expect(result.out).toContain('the feet are at y 1180');
  });

  it('fails a picture of the wrong size', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'placement-'));
    const small = join(dir, 'small.png');
    await sharp({ create: { width: 800, height: 600, channels: 3, background: '#ffffff' } })
      .png()
      .toFile(small);
    const result = run(small, GOOD);
    expect(result.code).toBe(1);
    expect(result.out).toContain('FAIL size');
  });
});
