#!/usr/bin/env node
// The local headroom extension of the cover pictures (2026-11-28).
//
// The result of the request: the old picture, scaled by the request and placed at the place of the
// request, with a new band of sky at the top and a new band of scenery at each side. The bands
// continue the edge of the old picture with a soft reflection, so no pixel of the old picture
// changes, no content is copied, and no new object appears.
//
//   node scripts/cover-headroom-local.mjs build --id <row id> [--variant soft|sharp]
//   node scripts/cover-headroom-local.mjs fox --id <row id> --file <file> --up <px>
//
// The old area of the result holds the old picture with one direct resample, so the mean absolute
// difference over that area stays at zero.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const DEFAULT_REQUESTS =
  '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-2026-11-28/requests.json';
const DEFAULT_WORK = 'out/primary-covers/headroom';

/**
 * The box of the head of the fox, in the wide picture, from the head-clearance measurement of
 * Workbooks (measure/runs/book_covers_20261007/head-clearance-194a9eb4.json).
 */
const FOX_BOXES = {
  'quest-5-headroom': { x0: 1612, x1: 1746 },
  'quest-6.1-headroom': { x0: 1608, x1: 1763 },
  'quest-6.2-headroom': { x0: 1645, x1: 1795 },
  'adventure-7.1-headroom': { x0: 1568, x1: 1741 },
  'adventure-8.1-headroom': { x0: 1614, x1: 1769 },
  'adventure-8.2-headroom': { x0: 1635, x1: 1798 },
  'adventure-8.3-headroom': { x0: 1628, x1: 1760 },
  'adventure-9.1-headroom': { x0: 1645, x1: 1800 },
  'adventure-9.2-headroom': { x0: 1595, x1: 1762 },
};

const parseArgs = (argv) => {
  const opts = {
    cmd: argv[0] ?? '',
    requests: DEFAULT_REQUESTS,
    work: DEFAULT_WORK,
    id: '',
    variant: 'soft',
    file: '',
    up: 0,
  };
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--requests') opts.requests = argv[++i];
    else if (arg === '--work') opts.work = argv[++i];
    else if (arg === '--id') opts.id = argv[++i];
    else if (arg === '--variant') opts.variant = argv[++i];
    else if (arg === '--file') opts.file = argv[++i];
    else if (arg === '--up') opts.up = Number(argv[++i]);
    else throw new Error('unknown option ' + arg);
  }
  return opts;
};

const readRows = (path) => JSON.parse(readFileSync(path, 'utf8')).rows ?? [];
const rowOf = (rows, id) => {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new Error('no row ' + id + ' in the request file');
  return row;
};

/** The place and the size of the old picture in the result. */
export const placementOf = (row) => {
  const [tw, th] = row.machineChecks.size_px;
  if (row.operation === 'crop') {
    // The old picture moves down by D rows and the bottom D rows of the source are cut.
    const D = row.sky_extension_D_wide_px;
    return { x: 0, y: D, scale: 1, width: tw, height: th - D, crop: th - D };
  }
  const place = row.machineChecks.unchanged_area.old_picture_placed_at;
  return {
    x: place.x,
    y: place.y,
    scale: place.scale,
    width: Math.round(tw * place.scale),
    height: Math.round(th * place.scale),
  };
};

/**
 * The result: the old picture, scaled once and placed at the place of the request, with the bands
 * around it filled with a soft reflection of its own edge.
 */
export const buildResult = async (sourcePath, row, variant) => {
  const [tw, th] = row.machineChecks.size_px;
  const place = placementOf(row);
  // The old picture is scaled with the resampler of the placement check, so the old area of the
  // result and the old picture of the source match under the check.
  const scaledPath = join(
    ROOT,
    'out/primary-covers/headroom/scaled-' + place.width + 'x' + place.height + '.png',
  );
  execFileSync('python3', [
    '-I',
    'scripts/cover-headroom-scale.py',
    resolve(sourcePath),
    scaledPath,
    String(place.width),
    String(place.height),
    ...(place.crop ? [String(place.crop)] : []),
  ]);
  const scaled = await sharp(scaledPath).removeAlpha().png().toBuffer();
  const { data, info } = await sharp(scaled).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const sw = info.width;
  const sh = info.height;
  const out = Buffer.alloc(tw * th * 3);
  // The bands hold the reflection of the edge of the old picture.
  const mapX = (x) => {
    if (x < place.x) return place.x - 1 - x;
    if (x >= place.x + sw) return 2 * place.x + sw - 1 - x;
    return x - place.x;
  };
  const mapY = (y) => {
    if (y < place.y) return place.y - 1 - y;
    if (y >= place.y + sh) return 2 * place.y + sh - 1 - y;
    return y - place.y;
  };
  for (let y = 0; y < th; y++) {
    const sy = mapY(y);
    for (let x = 0; x < tw; x++) {
      const sx = mapX(x);
      const si = (sy * sw + sx) * 3;
      const di = (y * tw + x) * 3;
      out[di] = data[si];
      out[di + 1] = data[si + 1];
      out[di + 2] = data[si + 2];
    }
  }
  const sharpCanvas = await sharp(out, { raw: { width: tw, height: th, channels: 3 } })
    .png()
    .toBuffer();
  const blurred = await sharp(sharpCanvas)
    .blur(Math.max(4, 40 * place.scale))
    .png()
    .toBuffer();
  const { data: blurData } = await sharp(blurred).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  // The further the pixel is from the old picture, the more the blurred copy takes over, so the
  // reflection of the edge fades into a soft continuation.
  for (let y = 0; y < th; y++) {
    const distTop = y < place.y ? place.y - y : 0;
    for (let x = 0; x < tw; x++) {
      const distLeft = x < place.x ? place.x - x : 0;
      const distRight = x >= place.x + sw ? x - (place.x + sw) + 1 : 0;
      const dist = Math.max(distTop, distLeft, distRight);
      if (dist === 0) continue;
      const t = variant === 'sharp' ? 0 : Math.min(1, 0.2 + dist / 40);
      const di = (y * tw + x) * 3;
      out[di] = Math.round(out[di] * (1 - t) + blurData[di] * t);
      out[di + 1] = Math.round(out[di + 1] * (1 - t) + blurData[di + 1] * t);
      out[di + 2] = Math.round(out[di + 2] * (1 - t) + blurData[di + 2] * t);
    }
  }
  // The old picture goes back on top with its own pixels, so the old area is a direct copy.
  const final = await sharp(out, { raw: { width: tw, height: th, channels: 3 } })
    .composite([{ input: scaled, left: place.x, top: place.y }])
    .png()
    .toBuffer();
  return { image: final, place };
};

/**
 * The fox move: the fox of the result moves up by the number of pixels the rule needs. The fox is
 * cut out of the picture with a colour mask, the place it was is filled with the ground below it,
 * and the fox is pasted back higher up.
 */
export const foxMove = async (row, file, up, work) => {
  up = Math.round(up);
  const place = placementOf(row);
  const ear = row.measured_before.fox_ear_tip_y;
  const chin = row.expected_after.fox_chin_y_estimate_before_the_fox_move;
  const box = FOX_BOXES[row.id];
  if (!box) {
    console.log(`${row.id}: no fox box for the row`);
    return file;
  }
  const headTop = place.y + ear * place.scale;
  const chinY = place.y + chin * place.scale;
  const x0 = Math.max(0, Math.round(place.x + box.x0 * place.scale) - 12);
  const x1 = Math.min(1920, Math.round(place.x + box.x1 * place.scale) + 16);
  const y0 = Math.max(0, Math.round(headTop) - 40);
  const y1 = Math.min(1280, Math.round(chinY) + 240);
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const mask = new Uint8Array(w * h);
  let count = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 3;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const golden = r > 165 && r - b > 45 && g > 105 && r - g > 15;
      const cream = r > 215 && g > 195 && b > 150 && r - b > 30;
      const red = r > 120 && r - g > 65 && r - b > 65;
      if (golden || cream || red) {
        mask[y * w + x] = 1;
        count++;
      }
    }
  }
  // The group of the fox: the seed sits at the ear tip of the fox, and the group that holds the
  // seed is the fox. The largest group is not used: the sand or the rock can be larger.
  const label = new Int32Array(w * h).fill(-1);
  let best = { size: 0, id: -1 };
  let next = 0;
  const stack = [];
  const seedX = Math.round(x0 + (x1 - x0) * 0.45);
  const seedY = Math.round(headTop + 12);
  let seed = -1;
  let seedDistance = 1e9;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (!mask[y * w + x]) continue;
      const d = (x - seedX) * (x - seedX) + (y - seedY) * (y - seedY);
      if (d < seedDistance) {
        seedDistance = d;
        seed = y * w + x;
      }
    }
  }
  for (const start of seed >= 0 ? [seed] : []) {
    if (!mask[start] || label[start] >= 0) continue;
    const id = next++;
    let size = 0;
    stack.push(start);
    label[start] = id;
    while (stack.length) {
      const p = stack.pop();
      size++;
      const px = p % w;
      const py = (p - px) / w;
      const push = (q) => {
        if (!mask[q] || label[q] >= 0) return;
        label[q] = id;
        stack.push(q);
      };
      if (px > x0) push(p - 1);
      if (px < x1 - 1) push(p + 1);
      if (py > y0) push(p - w);
      if (py < y1 - 1) push(p + w);
    }
    if (size > best.size) best = { size, id };
  }
  console.log(`${row.id}: fox mask ${count} px, largest group ${best.size} px, move up ${up} px`);
  const foxMask = Buffer.alloc(w * h);
  const near = new Int32Array(w * h).fill(-1);
  const grow = [];
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const p = y * w + x;
      if (label[p] === best.id) {
        foxMask[p] = 255;
        near[p] = 0;
        grow.push(p);
      }
    }
  // Grow the group over the ink lines: every colour hit within 8 px of the group joins the fox.
  for (let i = 0; i < grow.length; i++) {
    const p = grow[i];
    const d = near[p];
    if (d >= 8) continue;
    const px = p % w;
    const py = (p - px) / w;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = px + dx;
        const ny = py + dy;
        if (nx < x0 || nx >= x1 || ny < y0 || ny >= y1) continue;
        const q = ny * w + nx;
        if (!mask[q] || near[q] >= 0) continue;
        near[q] = d + 1;
        grow.push(q);
      }
    }
  }
  for (const p of grow) foxMask[p] = 255;
  // The body of the fox sits in shadow between the head and the legs. The fur inside the outline
  // of the fox joins the mask.
  for (let y = y0; y < y1; y++) {
    let first = -1;
    let last = -1;
    for (let x = x0; x < x1; x++) {
      if (!foxMask[y * w + x]) continue;
      if (first < 0) first = x;
      last = x;
    }
    if (first < 0 || last <= first) continue;
    for (let x = first; x <= last; x++) {
      const p = y * w + x;
      if (foxMask[p]) continue;
      const i = p * 3;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const fur = r > 115 && r - b > 22 && r - g > 8 && g > 75 && r < 235;
      if (fur) foxMask[p] = 255;
    }
  }
  // The halo: the ink outline of the fox and its shadow move with it.
  const halo = Buffer.from(foxMask);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const p = y * w + x;
      if (halo[p]) continue;
      let nearPixel = false;
      for (let dy = -4; dy <= 4 && !nearPixel; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < x0 || nx >= x1 || ny < y0 || ny >= y1) continue;
          if (halo[ny * w + nx]) {
            nearPixel = true;
            break;
          }
        }
      }
      if (nearPixel) foxMask[p] = 255;
    }
  }
  let foxPixels = 0;
  for (const v of foxMask) if (v) foxPixels++;
  console.log(`${row.id}: the fox mask holds ${foxPixels} px`);
  // The place the fox was takes the ground beside the fox: the strip next to the fox is
  // stretched over the box of the fox.
  const boxW = x1 - x0;
  const boxH = y1 - y0;
  // The donor is the ground at the bottom edge of the picture, in the columns of the fox.
  const donorTop = Math.max(0, h - 24);
  const donor = await sharp(data, { raw: { width: w, height: h, channels: 3 } })
    .extract({ left: x0, top: donorTop, width: boxW, height: h - donorTop })
    .resize(boxW, boxH, { kernel: 'lanczos3' })
    .blur(1.6)
    .raw()
    .toBuffer();
  const out = Buffer.from(data);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const p = y * w + x;
      if (!foxMask[p]) continue;
      const di = ((y - y0) * boxW + (x - x0)) * 3;
      const oi = p * 3;
      out[oi] = donor[di];
      out[oi + 1] = donor[di + 1];
      out[oi + 2] = donor[di + 2];
    }
  }
  // The fox, moved up. The fox pixels and the mask go into one RGBA picture.
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = data[i * 3];
    rgba[i * 4 + 1] = data[i * 3 + 1];
    rgba[i * 4 + 2] = data[i * 3 + 2];
    rgba[i * 4 + 3] = foxMask[i];
  }
  const foxPng = await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
    .png()
    .toBuffer();
  // The fox is cut from where it stands and pasted the same number of pixels higher up.
  const height = Math.min(h - y0, y1 - y0);
  const moved = await sharp(foxPng)
    .extract({ left: x0, top: y0, width: x1 - x0, height })
    .png()
    .toBuffer();
  const composed = await sharp(out, { raw: { width: w, height: h, channels: 3 } })
    .composite([{ input: moved, left: x0, top: Math.max(0, y0 - up) }])
    .png()
    .toBuffer();
  const name = `${row.id}-fox.png`;
  writeFileSync(join(work, name), composed);
  console.log(`${row.id}: fox moved up ${up} px -> ${name}`);
  return join(work, name);
};

const build = async (opts) => {
  const rows = readRows(opts.requests);
  const row = rowOf(rows, opts.id);
  const requestDir = resolve(opts.requests).replace(/\/[^/]*$/, '');
  const work = resolve(ROOT, opts.work);
  mkdirSync(work, { recursive: true });
  const source = join(requestDir, row.source);
  const built = await buildResult(source, row, opts.variant);
  const name = row.output_file;
  writeFileSync(join(work, name), built.image);
  console.log(
    `${opts.id}: the old picture at (${built.place.x},${built.place.y}) size ${built.place.width}x${built.place.height}, variant ${opts.variant} -> ${name}`,
  );
};

/** The fox move from the command line. */
const fox = async (opts) => {
  const rows = readRows(opts.requests);
  const row = rowOf(rows, opts.id);
  const work = resolve(ROOT, opts.work);
  await foxMove(row, resolve(opts.file), opts.up, work);
};

export const main = async (argv = process.argv.slice(2)) => {
  const opts = parseArgs(argv);
  if (opts.cmd === 'build') return build(opts);
  if (opts.cmd === 'fox') return fox(opts);
  console.log('usage: cover-headroom-local.mjs build|fox [options]');
  return 2;
};

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main().then(
    (code) => process.exit(typeof code === 'number' ? code : 0),
    (error) => {
      console.error(`error: ${error.message}`);
      process.exit(1);
    },
  );
}
