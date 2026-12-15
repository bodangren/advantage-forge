#!/usr/bin/env node
// Print files of the three reworked covers (subject_theme_art_20261215, Task 7).
//
//   node scripts/subject-theme-r7-print.mjs [--in out/subject-themes/7/accepted] [--out out/subject-themes/7/print]
//
// The method of Task 4: a centre crop of the 1344x1792 Muse original to the page ratio 210:285
// (1316x1786), then a sharp lanczos3 upscale to 2310x3135.
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const IN = resolve(ROOT, opt('--in', 'out/subject-themes/7/accepted'));
const OUT = resolve(ROOT, opt('--out', 'out/subject-themes/7/print'));
const FILES = ['math-p3-cover.png', 'math-p4-cover.png', 'zhongwen-book1-cover.png'];

const CROP = { width: 1316, height: 1786 };
const TARGET = { width: 2310, height: 3135 };

mkdirSync(OUT, { recursive: true });
for (const name of FILES) {
  const meta = await sharp(join(IN, name)).metadata();
  const left = Math.floor((meta.width - CROP.width) / 2);
  const top = Math.floor((meta.height - CROP.height) / 2);
  await sharp(join(IN, name))
    .extract({ left, top, ...CROP })
    .resize(TARGET.width, TARGET.height, { kernel: 'lanczos3' })
    .png()
    .toFile(join(OUT, name));
  const out = await sharp(join(OUT, name)).metadata();
  console.log(`${name}: ${meta.width}x${meta.height} -> crop ${CROP.width}x${CROP.height} at ${left},${top} -> ${out.width}x${out.height}`);
}
