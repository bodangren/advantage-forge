#!/usr/bin/env node
// Cut-out of the item icons of the subject theme art card (result 3).
//
//   node scripts/subject-theme-r3-cutout.mjs --requests <requests.json> --in <folder> --out <folder>
//        [--accepted <id=file,id=file>] [--check <folder>]
//
// Each source picture is a 1:1 Muse picture of one object on a flat ground of one key colour
// (green, magenta, or blue). The key colour of one item is the `ground` field of its request.
// The steps of one picture:
//   1. Key: the alpha comes from a chroma score of the key colour, with a soft threshold. A shadow
//      or a darker tone of the ground scores the same as the ground, so it leaves no ghost.
//   2. De-fringe: a pixel of the edge band takes the colour of the nearest solid pixel, and the
//      spill of the key colour is clamped in the band around the edge.
//   3. Clean: a tiny island of the key is removed. An inner hole stays transparent only where the
//      ground shows through, because the key runs on every pixel.
//   4. Fit: the box of the object is scaled to 205 px (a 10 percent margin on a 256 px square)
//      with the Lanczos filter and centred.
//   5. Check: the result is laid over a dark (#1f2937) and a light (#fff7ed) ground.
//
// The script writes only in the folders of --out and --check. It reads --in and --requests.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

/** The side of the item icon in px. */
export const SIZE = 256;

/** The longest side of the object in the icon: the icon minus a 10 percent margin on each side. */
export const FIT = 205;

/** The chroma score under which a pixel is solid, and over which a pixel is ground. */
export const SCORE_LOW = 30;
export const SCORE_HIGH = 120;

/** The width in source px of the edge band that gets the de-fringe. */
const BAND = 8;

/** The area in source px under which a solid island is noise. */
const MIN_ISLAND = 400;

/**
 * The chroma score of one pixel for one key colour. It is high on the ground at any brightness
 * and at most 0 on an object that holds no key colour.
 *
 * @param {number} r red
 * @param {number} g green
 * @param {number} b blue
 * @param {string} key the key colour: green, magenta, or blue
 * @returns {number} the score
 */
export const keyScore = (r, g, b, key) => {
  if (key === 'green') return g - Math.max(r, b);
  if (key === 'magenta') return Math.min(r, b) - g;
  return b - Math.max(r, g);
};

/** The name of the key colour of a ground hex. */
export const keyOf = (hex) => (hex === '#00ff00' ? 'green' : hex === '#ff00ff' ? 'magenta' : 'blue');

const smooth = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/**
 * The cut-out at source size. It returns raw RGBA pixels.
 *
 * @param {Buffer} png the source picture
 * @param {string} key the key colour
 * @returns {Promise<{data: Buffer, width: number, height: number}>} the RGBA pixels
 */
export const cutout = async (png, key) => {
  const { data: rgb, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const n = w * h;
  const alpha = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const s = keyScore(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2], key);
    alpha[i] = 1 - smooth((s - SCORE_LOW) / (SCORE_HIGH - SCORE_LOW));
  }
  // Remove tiny solid islands (noise of the ground).
  const label = new Int32Array(n);
  const stack = new Int32Array(n);
  for (let start = 0; start < n; start += 1) {
    if (label[start] || alpha[start] < 0.5) continue;
    let top = 0;
    let count = 0;
    const members = [];
    stack[top++] = start;
    label[start] = 1;
    while (top) {
      const p = stack[--top];
      members.push(p);
      count += 1;
      const x = p % w;
      const y = (p / w) | 0;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
        if (q >= 0 && !label[q] && alpha[q] >= 0.5) {
          label[q] = 1;
          stack[top++] = q;
        }
      }
    }
    if (count < MIN_ISLAND) for (const p of members) alpha[p] = 0;
  }
  // Core colour: the solid pixels keep their colour. The edge band takes the nearest solid colour.
  const out = Buffer.alloc(n * 4);
  const known = new Uint8Array(n);
  const color = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) {
    color[i * 3] = rgb[i * 3];
    color[i * 3 + 1] = rgb[i * 3 + 1];
    color[i * 3 + 2] = rgb[i * 3 + 2];
    known[i] = alpha[i] >= 0.995 ? 1 : 0;
  }
  // A pixel next to a non-solid pixel is not a core pixel: erode the known mask twice.
  for (let pass = 0; pass < 3; pass += 1) {
    const next = known.slice();
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const p = y * w + x;
        if (known[p] && (!known[p - 1] || !known[p + 1] || !known[p - w] || !known[p + w])) next[p] = 0;
      }
    }
    known.set(next);
  }
  // Grow the known colours outward into the unknown pixels with an average of the known neighbours.
  let remaining = true;
  for (let pass = 0; pass < BAND && remaining; pass += 1) {
    remaining = false;
    const grown = [];
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const p = y * w + x;
        if (known[p] || alpha[p] <= 0) continue;
        let r = 0;
        let g = 0;
        let b = 0;
        let c = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const q = p + dy * w + dx;
            if (known[q]) {
              r += color[q * 3];
              g += color[q * 3 + 1];
              b += color[q * 3 + 2];
              c += 1;
            }
          }
        }
        if (c) grown.push([p, r / c, g / c, b / c]);
        else remaining = true;
      }
    }
    for (const [p, r, g, b] of grown) {
      color[p * 3] = r;
      color[p * 3 + 1] = g;
      color[p * 3 + 2] = b;
      known[p] = 1;
    }
  }
  for (let i = 0; i < n; i += 1) {
    out[i * 4] = Math.round(color[i * 3]);
    out[i * 4 + 1] = Math.round(color[i * 3 + 1]);
    out[i * 4 + 2] = Math.round(color[i * 3 + 2]);
    out[i * 4 + 3] = Math.round(alpha[i] * 255);
  }
  // Spill: clamp the key channel in a band around the edge.
  const edge = await sharp(Buffer.from(Uint8Array.from({ length: n }, (_, i) => out[i * 4 + 3])), {
    raw: { width: w, height: h, channels: 1 },
  })
    .blur(BAND / 2)
    .raw()
    .toBuffer();
  for (let i = 0; i < n; i += 1) {
    if (out[i * 4 + 3] === 0 || edge[i] > 250) continue;
    const r = out[i * 4];
    const g = out[i * 4 + 1];
    const b = out[i * 4 + 2];
    const spill = Math.max(0, keyScore(r, g, b, key));
    if (!spill) continue;
    if (key === 'green') out[i * 4 + 1] = g - spill;
    else if (key === 'magenta') {
      out[i * 4] = r - spill;
      out[i * 4 + 2] = b - spill;
    } else out[i * 4 + 2] = b - spill;
  }
  return { data: out, width: w, height: h };
};

/**
 * The icon of one picture: cut out, trimmed, fitted, and centred on a transparent square.
 *
 * @param {Buffer} png the source picture
 * @param {string} key the key colour
 * @returns {Promise<Buffer>} the PNG of the icon
 */
export const icon = async (png, key) => {
  const { data, width, height } = await cutout(png, key);
  const full = sharp(data, { raw: { width, height, channels: 4 } });
  const trimmed = await full.png().toBuffer();
  const box = await sharp(trimmed).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 5 }).png().toBuffer();
  const fitted = await sharp(box)
    .resize(FIT, FIT, { fit: 'inside', kernel: 'lanczos3' })
    .png()
    .toBuffer();
  const meta = await sharp(fitted).metadata();
  return sharp({
    create: { width: SIZE, height: SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([
      {
        input: fitted,
        left: Math.round((SIZE - meta.width) / 2),
        top: Math.round((SIZE - meta.height) / 2),
      },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();
};

/**
 * One check picture: the icon over a flat ground.
 *
 * @param {Buffer} png the icon
 * @param {string} ground the ground colour
 * @returns {Promise<Buffer>} the PNG of the check picture
 */
export const over = (png, ground) =>
  sharp({ create: { width: SIZE, height: SIZE, channels: 3, background: ground } })
    .composite([{ input: png }])
    .png()
    .toBuffer();

/** The options of one call. */
export const parseArgs = (argv) => {
  const o = { requests: '', in: '', out: '', accepted: {}, check: '' };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i].replace(/^--/, '');
    if (key === 'accepted') {
      for (const pair of (argv[i + 1] ?? '').split(',').filter(Boolean)) {
        const [id, file] = pair.split('=');
        o.accepted[id] = file;
      }
    } else o[key] = argv[i + 1] ?? '';
  }
  return o;
};

const main = async () => {
  const o = parseArgs(process.argv.slice(2));
  const spec = JSON.parse(readFileSync(resolve(o.requests), 'utf8'));
  mkdirSync(resolve(o.out), { recursive: true });
  if (o.check) mkdirSync(resolve(o.check), { recursive: true });
  for (const request of spec.requests) {
    const file = o.accepted[request.id] ?? request.output_file;
    let source;
    try {
      source = readFileSync(join(resolve(o.in), file));
    } catch {
      console.log(`${request.id}: no source ${file}, skipped`);
      continue;
    }
    const png = await icon(source, keyOf(request.ground));
    writeFileSync(join(resolve(o.out), `${request.id}.png`), png);
    if (o.check) {
      writeFileSync(join(resolve(o.check), `${request.id}-dark.png`), await over(png, '#1f2937'));
      writeFileSync(join(resolve(o.check), `${request.id}-light.png`), await over(png, '#fff7ed'));
    }
    console.log(`${request.id}: ${file} -> ${request.id}.png`);
  }
};

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main().catch((e) => {
    console.error(`error: ${e.message}`);
    process.exit(1);
  });
}
