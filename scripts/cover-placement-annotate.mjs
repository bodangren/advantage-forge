#!/usr/bin/env node
// Annotate one cover picture for the placement judge (2026-11-28).
//
//   node scripts/cover-placement-annotate.mjs <requests.json> <row id> <picture> <out.png>
//
// It draws the banner zone of the front cover in red, the limit line y 560 in
// yellow, the head top band y 525 to 575 in green, the feet line y 1067 in
// blue, and a y scale on the left edge. The judge reads the picture with this
// copy and writes the measurements that scripts/cover-placement-check.py tests.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

const argv = process.argv.slice(2);
if (argv.length !== 4) {
  console.error('usage: cover-placement-annotate.mjs <requests.json> <row id> <picture> <out.png>');
  process.exit(2);
}
const [requestsPath, rowId, picturePath, outPath] = argv;
const spec = JSON.parse(readFileSync(resolve(requestsPath), 'utf8'));
const row = (spec.requests ?? []).find((r) => r.id === rowId);
if (!row) {
  console.error('no row ' + rowId + ' in the request file');
  process.exit(2);
}
const rule = row.placement_check;
const [width, height] = rule.image_px;
const banner = rule.banner_zone_px;
const [bandLow, bandHigh] = rule.hero_head_top_y;
const keepClear = rule.keep_clear_above_y;
const feet = rule.hero_feet_y;

const label = (x, y, text, color, size = 26) =>
  `<text x="${x}" y="${y}" font-family="monospace" font-size="${size}" fill="${color}" font-weight="bold">${text}</text>`;

const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect x="${banner.x[0]}" y="${banner.y[0]}" width="${banner.x[1] - banner.x[0]}" height="${banner.y[1] - banner.y[0]}" fill="rgba(220,20,20,0.22)" stroke="rgba(220,20,20,0.95)" stroke-width="4"/>
  <line x1="${banner.x[0]}" y1="0" x2="${banner.x[0]}" y2="${height}" stroke="rgba(220,20,20,0.9)" stroke-width="4" stroke-dasharray="14 10"/>
  <line x1="0" y1="${keepClear}" x2="${width}" y2="${keepClear}" stroke="#ffd400" stroke-width="6"/>
  <line x1="0" y1="${bandLow}" x2="${width}" y2="${bandLow}" stroke="#39d353" stroke-width="4" stroke-dasharray="12 8"/>
  <line x1="0" y1="${bandHigh}" x2="${width}" y2="${bandHigh}" stroke="#39d353" stroke-width="4" stroke-dasharray="12 8"/>
  <line x1="0" y1="${feet}" x2="${width}" y2="${feet}" stroke="#4d8dff" stroke-width="5"/>
  ${label(1210, keepClear - 10, 'y ' + keepClear + ' limit', '#ffd400', 30)}
  ${label(1210, bandLow - 8, 'y ' + bandLow + ' head top low', '#39d353', 24)}
  ${label(1210, bandHigh + 28, 'y ' + bandHigh + ' head top high', '#39d353', 24)}
  ${label(1210, feet - 10, 'y ' + feet + ' feet', '#4d8dff', 24)}
  ${label(1210, 40, 'banner zone: x 960 to 1920, y 0 to ' + banner.y[1], '#ff4040', 26)}
  ${Array.from({ length: Math.floor(height / 128) + 1 }, (_, i) => i * 128)
    .map(
      (y) =>
        `<line x1="0" y1="${y}" x2="46" y2="${y}" stroke="#000000" stroke-width="3"/>${label(50, y + 20, String(y), '#000000', 22)}`,
    )
    .join('')}
</svg>`;

await sharp(resolve(picturePath))
  .resize(width, height, { fit: 'fill' })
  .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
  .png()
  .toFile(resolve(outPath));
console.log('annotated ' + rowId + ' -> ' + outPath);
