#!/usr/bin/env node
// Annotate one headroom picture for the placement judge (2026-11-28).
//
//   node scripts/cover-headroom-annotate.mjs <requests.json> <row id> <picture> <out.png>
//
// It draws the banner zone of the front cover in red, the rule line y 548.1 and the target line
// y 568, the title card top y 1065.1 and the fox chin limit y 1045, and a y scale on the left edge.
// The judge reads the picture with this copy and writes the measurements that
// scripts/cover-placement-check.py tests.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

const argv = process.argv.slice(2);
if (argv.length !== 4) {
  console.error('usage: cover-headroom-annotate.mjs <requests.json> <row id> <picture> <out.png>');
  process.exit(2);
}
const [requestsPath, rowId, picturePath, outPath] = argv;
const spec = JSON.parse(readFileSync(resolve(requestsPath), 'utf8'));
const row = (spec.rows ?? []).find((r) => r.id === rowId);
if (!row) {
  console.error('no row ' + rowId + ' in the request file');
  process.exit(2);
}
const rule = spec.rule;
const [width, height] = row.machineChecks.size_px;
const front = row.machineChecks.front_half_x;
const bannerBottom = rule.banner_bottom_wide_y;
const headRule = rule.head_rule_wide_y;
const headTarget = rule.head_target_wide_y;
const titleTop = rule.title_card_top_wide_y;
const foxLimit = rule.fox_head_bottom_max_wide_y;

const label = (x, y, text, color, size = 26) =>
  `<text x="${x}" y="${y}" font-family="monospace" font-size="${size}" fill="${color}" font-weight="bold">${text}</text>`;

const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect x="${front[0]}" y="0" width="${front[1] - front[0]}" height="${bannerBottom}" fill="rgba(220,20,20,0.20)" stroke="rgba(220,20,20,0.95)" stroke-width="4"/>
  <line x1="${front[0]}" y1="0" x2="${front[0]}" y2="${height}" stroke="rgba(220,20,20,0.85)" stroke-width="4" stroke-dasharray="14 10"/>
  <line x1="0" y1="${headRule}" x2="${width}" y2="${headRule}" stroke="#39d353" stroke-width="5" stroke-dasharray="12 8"/>
  <line x1="0" y1="${headTarget}" x2="${width}" y2="${headTarget}" stroke="#ffd400" stroke-width="6"/>
  <line x1="0" y1="${foxLimit}" x2="${width}" y2="${foxLimit}" stroke="#ff7bff" stroke-width="5" stroke-dasharray="12 8"/>
  <line x1="0" y1="${titleTop}" x2="${width}" y2="${titleTop}" stroke="#4d8dff" stroke-width="6"/>
  ${label(1180, headRule - 8, 'y ' + headRule + ' rule', '#39d353', 26)}
  ${label(1180, headTarget - 8, 'y ' + headTarget + ' target', '#ffd400', 26)}
  ${label(1180, foxLimit - 8, 'y ' + foxLimit + ' fox chin limit', '#ff7bff', 26)}
  ${label(1180, titleTop - 8, 'y ' + titleTop + ' title card top', '#4d8dff', 26)}
  ${label(1180, 36, 'banner zone: x ' + front[0] + ' to ' + front[1] + ', y 0 to ' + bannerBottom, '#ff4040', 26)}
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
