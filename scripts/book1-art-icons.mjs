#!/usr/bin/env node
// Cut the 4x3 icon sheet of Zhongwen Book 1 Lesson 1 into 12 transparent 512x512 icons.
//   node scripts/book1-art-icons.mjs --sheet <sheet.png> --dest <book folder>
// Writes <dest>/icons/zhongwen-b1-l1-icon-01.png ... -12.png and adds manifest rows.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const SHEET = 'zhongwen-b1-l1-icons.png';
const PREFIX = 'zhongwen-b1-l1-icon-';
const CANVAS = 512;
const MARGIN = 0.06;
const WHITE_LO = 12;
const WHITE_HI = 48;
const MANIFEST_HEAD = 'file\tbytes\tpixels\tsha256\tprompt_id\n';

const parseArgs = (argv) => {
  const o = { sheet: '', dest: '' };
  for (let i = 0; i < argv.length; i += 1) {
    if (!['--sheet', '--dest'].includes(argv[i])) throw new Error(`unknown option ${argv[i]}`);
    o[argv[i].slice(2)] = argv[i + 1] ?? '';
    i += 1;
  }
  if (!o.sheet) throw new Error('the call needs --sheet');
  if (!o.dest) throw new Error('the call needs --dest');
  return o;
};

const findComponents = (data, width, height) => {
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    const d = Math.max(255 - r, 255 - g, 255 - b);
    mask[i] = d > 24 ? 1 : 0;
  }
  const label = new Int32Array(width * height).fill(-1);
  const comps = [];
  const stack = new Int32Array(width * height);
  for (let start = 0; start < width * height; start += 1) {
    if (!mask[start] || label[start] !== -1) continue;
    const id = comps.length;
    let top = 0;
    stack[top++] = start;
    label[start] = id;
    let minX = width;
    let maxX = -1;
    let minY = height;
    let maxY = -1;
    let area = 0;
    while (top > 0) {
      const p = stack[--top];
      const x = p % width;
      const y = (p - x) / width;
      area += 1;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x > 0 && mask[p - 1] && label[p - 1] === -1) {
        label[p - 1] = id;
        stack[top++] = p - 1;
      }
      if (x < width - 1 && mask[p + 1] && label[p + 1] === -1) {
        label[p + 1] = id;
        stack[top++] = p + 1;
      }
      if (y > 0 && mask[p - width] && label[p - width] === -1) {
        label[p - width] = id;
        stack[top++] = p - width;
      }
      if (y < height - 1 && mask[p + width] && label[p + width] === -1) {
        label[p + width] = id;
        stack[top++] = p + width;
      }
    }
    comps.push({ id, minX, maxX, minY, maxY, area });
  }
  return comps;
};

const main = async () => {
  const o = parseArgs(process.argv.slice(2));
  const sheetFile = resolve(o.sheet);
  const destDir = resolve(o.dest);
  const iconsDir = join(destDir, 'icons');
  mkdirSync(iconsDir, { recursive: true });
  const { data, info } = await sharp(sheetFile).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const comps = findComponents(data, width, height);
  // Keep the 12 largest components (grid icons); drop noise specks.
  const big = comps
    .filter((c) => c.area > Math.max(200, (width * height) / 200000))
    .sort((a, b) => b.area - a.area)
    .slice(0, 12);
  if (big.length !== 12) throw new Error(`expected 12 icons, found ${big.length} (all components ${comps.length})`);
  // Sort into 3 rows by y centroid, then 4 columns by x centroid.
  const centroidY = (c) => (c.minY + c.maxY) / 2;
  const centroidX = (c) => (c.minX + c.maxX) / 2;
  big.sort((a, b) => centroidY(a) - centroidY(b));
  const sorted = [];
  for (let r = 0; r < 3; r += 1) {
    const row = big.slice(r * 4, r * 4 + 4).sort((a, b) => centroidX(a) - centroidX(b));
    sorted.push(...row);
  }
  const rows = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const c = sorted[i];
    const boxW = c.maxX - c.minX + 1;
    const boxH = c.maxY - c.minY + 1;
    const margin = Math.max(4, Math.round(Math.min(boxW, boxH) * 0.04));
    const half = Math.floor(margin / 2) * 2;
    const evenMargin = half < 2 ? 2 : half;
    let left = c.minX - evenMargin;
    let top = c.minY - evenMargin;
    let right = c.maxX + evenMargin;
    let bottom = c.maxY + evenMargin;
    left = Math.max(0, left);
    top = Math.max(0, top);
    right = Math.min(width - 1, right);
    bottom = Math.min(height - 1, bottom);
    const cw = right - left + 1;
    const ch = bottom - top + 1;
    const rgba = Buffer.alloc(cw * ch * 4);
    for (let y = 0; y < ch; y += 1) {
      for (let x = 0; x < cw; x += 1) {
        const si = ((top + y) * width + (left + x)) * 3;
        const r = data[si];
        const g = data[si + 1];
        const b = data[si + 2];
        const d = Math.max(255 - r, 255 - g, 255 - b);
        let a = (d - WHITE_LO) / (WHITE_HI - WHITE_LO);
        a = a < 0 ? 0 : a > 1 ? 1 : a;
        const di = (y * cw + x) * 4;
        if (a <= 0) {
          rgba[di] = 0;
          rgba[di + 1] = 0;
          rgba[di + 2] = 0;
          rgba[di + 3] = 0;
        } else {
          // De-fringe: remove the white contribution from soft edge pixels.
          const fg = (channel) => {
            const v = (channel - (1 - a) * 255) / a;
            return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
          };
          rgba[di] = fg(r);
          rgba[di + 1] = fg(g);
          rgba[di + 2] = fg(b);
          rgba[di + 3] = Math.round(a * 255);
        }
      }
    }
    const maxSide = Math.floor(CANVAS * (1 - 2 * MARGIN));
    const scale = Math.min(maxSide / cw, maxSide / ch);
    const tw = Math.max(1, Math.round(cw * scale));
    const th = Math.max(1, Math.round(ch * scale));
    const resized = await sharp(rgba, { raw: { width: cw, height: ch, channels: 4 } })
      .resize(tw, th, { kernel: 'lanczos3', fit: 'fill' })
      .png()
      .toBuffer();
    const outBuf = await sharp({
      create: { width: CANVAS, height: CANVAS, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: resized, left: Math.round((CANVAS - tw) / 2), top: Math.round((CANVAS - th) / 2) }])
      .png()
      .withMetadata({ density: 300 })
      .toBuffer();
    const nn = String(i + 1).padStart(2, '0');
    const name = `${PREFIX}${nn}.png`;
    const outFile = join(iconsDir, name);
    writeFileSync(outFile, outBuf);
    const sha256 = createHash('sha256').update(outBuf).digest('hex');
    rows.push({
      file: `icons/${name}`,
      bytes: String(outBuf.length),
      pixels: `${CANVAS}x${CANVAS}`,
      sha256,
      prompt_id: `${PREFIX}${nn}`,
    });
    console.log(
      `${name}: box ${cw}x${ch}+${left}+${top} (comp area ${c.area}) -> ${tw}x${th} in ${CANVAS}x${CANVAS}, ${outBuf.length} B, ${sha256.slice(0, 12)}`,
    );
  }
  const manifestFile = join(destDir, 'manifest.tsv');
  const old = readFileSync(manifestFile, 'utf8')
    .split('\n')
    .filter((l) => l.trim() && !l.startsWith('file\t'))
    .map((l) => {
      const c = l.split('\t');
      return { file: c[0] ?? '', bytes: c[1] ?? '', pixels: c[2] ?? '', sha256: c[3] ?? '', prompt_id: c[4] ?? '' };
    })
    .filter((r) => r.prompt_id && !r.file.startsWith('icons/'));
  const merged = [...old, ...rows].sort((a, b) => a.prompt_id.localeCompare(b.prompt_id));
  const text =
    MANIFEST_HEAD + merged.map((r) => [r.file, r.bytes, r.pixels, r.sha256, r.prompt_id].join('\t')).join('\n') + '\n';
  writeFileSync(manifestFile, text);
  console.log(`manifest ${manifestFile}: ${merged.length} rows`);
};

main().then(
  () => process.exit(0),
  (e) => {
    console.error(`error: ${e.message}`);
    process.exit(1);
  },
);
