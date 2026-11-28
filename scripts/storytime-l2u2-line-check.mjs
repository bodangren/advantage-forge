#!/usr/bin/env node
// Machine checks for the Storytime L2 unit 2 line art (r2, r3): size, 1-bit purity, shape
// overlap with the color file, and loose lines. Prints one JSON object to stdout.
//
//   node scripts/storytime-l2u2-line-check.mjs --line <line.png> --color <color.png> --dims <W> <H>
//
// overlap: intersection over union of the filled line mask (holes filled) and the non-white
// mask of the color file; the request bar is 0.85. gray: share of pixels with a gray value
// between 64 and 192; the request bar is 0.02. loose: a black connected component (8
// neighbors) other than the largest one whose neighboring white pixels are all outside
// white (reached from the border over white); the request bar is zero loose parts.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : '';
};
const linePath = opt('--line');
const colorPath = opt('--color');
const dims = [Number(opt('--dims') || 0), 0];

const grayOf = async (path) => {
  const { data, info } = await sharp(readFileSync(path)).grayscale().raw().toBuffer({
    resolveWithObject: true,
  });
  return { data: Buffer.from(data), w: info.width, h: info.height };
};

const rgbOf = async (path) => {
  const { data, info } = await sharp(readFileSync(path)).removeAlpha().raw().toBuffer({
    resolveWithObject: true,
  });
  return { data: Buffer.from(data), w: info.width, h: info.height, channels: info.channels };
};

const main = async () => {
  const line = await grayOf(linePath);
  const { data, w, h } = line;
  const n = w * h;
  const black = new Uint8Array(n);
  let grayCount = 0;
  let blackCount = 0;
  for (let i = 0; i < n; i++) {
    const v = data[i];
    if (v < 128) {
      black[i] = 1;
      blackCount++;
    }
    if (v >= 64 && v <= 192) grayCount++;
  }
  // Outside white: flood from the borders over non-black pixels.
  const outside = new Uint8Array(n);
  const stack = [];
  for (let x = 0; x < w; x++) {
    if (!black[x]) stack.push(x);
    if (!black[(h - 1) * w + x]) stack.push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    if (!black[y * w]) stack.push(y * w);
    if (!black[y * w + w - 1]) stack.push(y * w + w - 1);
  }
  while (stack.length) {
    const i = stack.pop();
    if (outside[i] || black[i]) continue;
    outside[i] = 1;
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) stack.push(i - 1);
    if (x < w - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - w);
    if (y < h - 1) stack.push(i + w);
  }
  // Filled line mask: black plus the white the border flood cannot reach.
  let filledCount = 0;
  const filled = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (black[i] || !outside[i]) {
      filled[i] = 1;
      filledCount++;
    }
  }
  // Black connected components over 8 neighbors.
  const seen = new Uint8Array(n);
  const compStack = new Int32Array(n);
  let components = 0;
  let largest = 0;
  const compSizes = [];
  for (let start = 0; start < n; start++) {
    if (seen[start] || !black[start]) continue;
    components++;
    let sp = 0;
    let size = 0;
    compStack[sp++] = start;
    seen[start] = 1;
    while (sp) {
      const i = compStack[--sp];
      size++;
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (seen[j] || !black[j]) continue;
          seen[j] = 1;
          compStack[sp++] = j;
        }
      }
    }
    compSizes.push(size);
    if (size > largest) largest = size;
  }
  // Loose parts: every component but the largest that touches only outside white.
  const seen2 = new Uint8Array(n);
  let looseParts = 0;
  let loosePixels = 0;
  for (let start = 0; start < n; start++) {
    if (seen2[start] || !black[start]) continue;
    let sp = 0;
    let size = 0;
    let interiorTouch = false;
    compStack[sp++] = start;
    seen2[start] = 1;
    while (sp) {
      const i = compStack[--sp];
      size++;
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (black[j]) {
            if (!seen2[j]) {
              seen2[j] = 1;
              compStack[sp++] = j;
            }
          } else if (!outside[j]) interiorTouch = true;
        }
      }
    }
    if (size < largest && !interiorTouch) {
      looseParts++;
      loosePixels += size;
    }
  }
  // Overlap with the color file: the non-white mask.
  let iou = null;
  if (colorPath) {
    const color = await rgbOf(colorPath);
    const cw = color.w;
    const ch = color.h;
    const cch = color.channels;
    let inter = 0;
    let union = 0;
    for (let y = 0; y < h; y++) {
      const cy = Math.min(ch - 1, Math.floor((y * ch) / h));
      for (let x = 0; x < w; x++) {
        const cx = Math.min(cw - 1, Math.floor((x * cw) / w));
        const o = (cy * cw + cx) * cch;
        const white =
          color.data[o] >= 245 &&
          color.data[o + 1] >= 245 &&
          color.data[o + 2] >= 245;
        const f = filled[y * w + x] === 1;
        const c = !white;
        if (f && c) inter++;
        if (f || c) union++;
      }
    }
    iou = union ? inter / union : 0;
  }
  const needW = Number(args[args.indexOf('--dims') + 1]) || 0;
  const needH = Number(args[args.indexOf('--dims') + 2]) || 0;
  console.log(
    JSON.stringify({
      file: linePath,
      width: w,
      height: h,
      sizeOk: !needW || (w === needW && h === needH),
      blackShare: blackCount / n,
      grayShare: grayCount / n,
      grayOk: grayCount / n <= 0.02,
      components,
      looseParts,
      loosePixels,
      looseOk: looseParts === 0,
      iou,
      iouOk: iou === null ? null : iou >= 0.85,
    }),
  );
};

main().catch((e) => {
  console.error(`error: ${e.message}`);
  process.exit(1);
});
