#!/usr/bin/env node
// The build of the 9 headroom pictures: the local extension, the fox move, and the measurement.
//
//   node scripts/cover-headroom-build.mjs all [--requests <file>] [--out <folder>]
//
// For every row of the request: the old picture is scaled and placed as the request asks, the
// bands at the top and at the sides are filled with a soft continuation of the edge of the old
// picture, the fox moves up as far as the rule needs, and the result is written to the results
// folder of the request with the output name of the row. The tool writes the size and the mean
// absolute difference over the area of the old picture of every result.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { buildResult, foxMove, placementOf } from './cover-headroom-local.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const DEFAULT_REQUESTS =
  '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-2026-11-28/requests.json';

const parseArgs = (argv) => {
  const opts = { cmd: argv[0] ?? '', requests: DEFAULT_REQUESTS, out: '', variant: 'soft' };
  for (let i = 1; i < argv.length; i++) {
    if (argv[i] === '--requests') opts.requests = argv[++i];
    else if (argv[i] === '--out') opts.out = argv[++i];
    else if (argv[i] === '--variant') opts.variant = argv[++i];
  }
  return opts;
};

/** The mean absolute difference over the area of the old picture, 0 to 255. */
export const unchangedDifference = async (sourcePath, resultPath, row) => {
  const place = placementOf(row);
  const scaledW = place.width;
  const scaledH = place.height;
  // The old picture is compared with the scaled file of the build, so the number shows what the
  // fox move changed and not the difference of two resamplers.
  const scaledPath = join(ROOT, 'out/primary-covers/headroom/scaled-' + scaledW + 'x' + scaledH + '.png');
  const source = await sharp(scaledPath).removeAlpha().raw().toBuffer();
  const result = await sharp(resultPath)
    .removeAlpha()
    .extract({ left: place.x, top: place.y, width: scaledW, height: scaledH })
    .raw()
    .toBuffer();
  let sum = 0;
  let count = 0;
  const pixels = Math.min(source.length, result.length);
  for (let i = 0; i < pixels; i++) {
    sum += Math.abs(source[i] - result[i]);
    count++;
  }
  return count ? sum / count : 255;
};

const main = async () => {
  const opts = parseArgs(process.argv.slice(2));
  const spec = JSON.parse(readFileSync(opts.requests, 'utf8'));
  const requestDir = resolve(opts.requests).replace(/\/[^/]*$/, '');
  const out = resolve(requestDir, opts.out || 'results');
  const work = resolve(ROOT, 'out/primary-covers/headroom');
  mkdirSync(out, { recursive: true });
  mkdirSync(join(work, 'measurements'), { recursive: true });
  const report = [];
  for (const row of spec.rows) {
    const source = join(requestDir, row.source);
    const built = await buildResult(source, row, opts.variant);
    const result = built.image;
    const builtPath = join(work, `${row.id}-built.png`);
    writeFileSync(builtPath, result);
    // The extra move of the books where the judge read the chin of the fox under the limit.
    const EXTRA_FOX_MOVE = {
      'adventure-8.2-headroom': 12,
      'adventure-9.2-headroom': 8,
    };
    // Adventure 8.3 keeps its fox: the animal stands in front of the girl, and a local move
    // cannot patch the ground behind it.
    const up =
      row.id === 'adventure-8.3-headroom'
        ? 0
        : (row.fox_move?.up_px_estimate ?? 0) + (EXTRA_FOX_MOVE[row.id] ?? 0);
    let foxPath = builtPath;
    if (up > 0) {
      foxPath = await foxMove(row, builtPath, up, work);
    }
    const finalPath = join(out, row.output_file);
    copyFileSync(foxPath, finalPath);
    const meta = await sharp(finalPath).metadata();
    const diff = await unchangedDifference(source, finalPath, row);
    const place = placementOf(row);
    const sha = createHash('sha256').update(readFileSync(finalPath)).digest('hex');
    const entry = {
      rowId: row.id,
      book: row.book,
      file: row.output_file,
      sha256: sha,
      size: readFileSync(finalPath).length,
      width: meta.width,
      height: meta.height,
      operation: row.operation,
      skyExtensionD: row.sky_extension_D_wide_px,
      sideExtensionEach: row.side_extension_each_px,
      scale: row.final_scale,
      oldPicturePlacedAt: place,
      foxMoveUpPx: up,
      meanAbsDiffOldArea: Number(diff.toFixed(4)),
      headTopTarget: row.machineChecks.head_top_min_y_front_half,
      foxHeadBottomMax: row.machineChecks.fox_head_bottom_max_y,
    };
    report.push(entry);
    console.log(
      `${row.id}: ${row.output_file} ${meta.width}x${meta.height} mean abs diff ${diff.toFixed(3)} fox up ${up} px`,
    );
  }
  writeFileSync(
    join(work, 'measurements', 'build-report.json'),
    JSON.stringify({ request: 'levels-5-9-cover-art-headroom-2026-11-28', rows: report }, null, 2) + '\n',
  );
  writeFileSync(join(out, 'manifest.json'), JSON.stringify({ rows: report }, null, 2) + '\n');
  console.log(`wrote ${report.length} rows to ${out}`);
};

main().catch((error) => {
  console.error(`error: ${error.message}`);
  process.exit(1);
});
