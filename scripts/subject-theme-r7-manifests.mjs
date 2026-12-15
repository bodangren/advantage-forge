#!/usr/bin/env node
// Updates the result manifests for the seven reworked files (subject_theme_art_20261215, Task 7).
//
//   node scripts/subject-theme-r7-manifests.mjs [--root <folder>]
//
// It rewrites the rows of the four Lin sheets in `zhongwen/manifest-result-1.tsv` and of the three
// covers in `manifest-result-4.tsv` of both themes. Bytes, pixels and sha256 come from the file on disk.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const argRoot = process.argv.indexOf('--root');
const ROOT = argRoot >= 0 ? resolve(process.argv[argRoot + 1]) : join(homedir(), 'Desktop/handoff/subject-themes/art');

const NOTE = 'skin-tone rework 2026-12-15, Task 7';
const JOBS = [
  {
    manifest: 'zhongwen/manifest-result-1.tsv',
    theme: 'zhongwen',
    files: ['lin-3d-turnaround', 'lin-3d-poses', 'lin-flat-turnaround', 'lin-flat-poses'].map((n) => ({
      file: `characters/${n}.png`,
      promptId: n,
      result: `1 (${NOTE}; warm tan skin, light fuchsia clip, plum apron; builder look check done; independent look check pending)`,
    })),
  },
  {
    manifest: 'math/manifest-result-4.tsv',
    theme: 'math',
    files: ['math-p3-cover', 'math-p4-cover'].map((n) => ({
      file: `covers/${n}.png`,
      promptId: n,
      result: `ok (${NOTE}; May warm tan; print file upscaled from 1344x1792 Muse original, center crop 1316x1786 to 210:285; builder look check done; independent look check pending)`,
    })),
  },
  {
    manifest: 'zhongwen/manifest-result-4.tsv',
    theme: 'zhongwen',
    files: [
      {
        file: 'covers/zhongwen-book1-cover.png',
        promptId: 'zhongwen-book1-cover',
        result: `ok (${NOTE}; Lin warm tan, her mother medium brown; print file upscaled from 1344x1792 Muse original, center crop 1316x1786 to 210:285; builder look check done; independent look check pending)`,
      },
    ],
  },
];

for (const job of JOBS) {
  const path = join(ROOT, job.manifest);
  const lines = readFileSync(path, 'utf8').split('\n').filter((l) => l.length > 0);
  for (const f of job.files) {
    const disk = join(ROOT, job.theme, f.file);
    const buf = readFileSync(disk);
    const meta = await sharp(buf).metadata();
    const row = [f.file, buf.length, `${meta.width}x${meta.height}`, createHash('sha256').update(buf).digest('hex'), f.result, f.promptId].join('\t');
    const i = lines.findIndex((l) => l.startsWith(`${f.file}\t`));
    if (i < 0) throw new Error(`${f.file} is not in ${job.manifest}`);
    lines[i] = row;
    console.log(`${job.manifest}: ${f.file} ${buf.length} ${meta.width}x${meta.height}`);
  }
  writeFileSync(path, `${lines.join('\n')}\n`);
}
