#!/usr/bin/env node
// Ink Blot boss front picture and strips of the subject theme art card (result 9, Task 9).
//
//   node scripts/subject-theme-r9-strips.mjs --src <muse.png> --out <work folder> [--deliver <folder>]
//
// The input is ONE Muse picture of the Ink Blot on a flat green key ground (`#00ff00`). The
// steps:
//   1. Cut-out: the method of `scripts/subject-theme-r3-cutout.mjs` (soft key, de-fringe).
//   2. Front picture: the cut-out fitted into 512x512 with a margin of 8 percent, WebP with alpha.
//   3. Strips: every frame is made by code from the same cut-out. No image model draws a frame.
//      The cut-out is split in two layers, the puddle (the rows from the top of the puddle down)
//      and the body (all rows above, with a short fade over the first rows of the puddle). The
//      body is warped (squash and stretch, spread at the base, tilt, drip zone length) around
//      its anchor on the ground. Droplets are ellipses of the ink colour with a plum highlight.
//   4. The frame is drawn at 4 times the size and reduced with a box filter, so every frame has
//      the same edge quality.
// Each strip is one row of 8 frames of 160x160 (the frame size is the strip height). The puddle
// sits on the same baseline row and the same centre column in every frame.
//
// The script writes only in --out (work files) and in --deliver (the four WebP files).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { cutout } from './subject-theme-r3-cutout.mjs';

/** The frame size in px (the strip height). */
export const CELL = 160;
/** The number of frames in a strip. */
export const FRAMES = 8;
/** The supersampling factor of the frame drawing. */
export const SS = 4;
/** The row under the last row of the puddle (the baseline): the puddle fills the rows above. */
export const BASE = 130;
/** The height of the creature (body and puddle) in the frame in px. */
export const CREATURE_H = 96;
/** The side of the front picture in px, and its margin share. */
export const FRONT = 512;
export const FRONT_MARGIN = 0.08;
/** The first row of the puddle in the cut-out, as a share of the creature height. */
export const PUDDLE_TOP = 0.932;
/** The rows of the body layer that fade out over the puddle, in px of the frame. */
const FADE = 1.4;
/** The share of the body height that is the drip zone (it has its own length). */
const DRIP = 0.14;

/** The ink colours of the creature. */
const INK = [28, 25, 23];
const PLUM = [134, 25, 143];

const N = CELL * SS;

// ----- layers -----

/**
 * One float layer with premultiplied colour (0 to 255) and alpha (0 to 1).
 *
 * @param {number} w width
 * @param {number} h height
 * @returns {{w: number, h: number, d: Float32Array}} the layer
 */
const newLayer = (w, h) => ({ w, h, d: new Float32Array(w * h * 4) });

/**
 * A layer from straight RGBA bytes.
 *
 * @param {Buffer} raw the bytes
 * @param {number} w width
 * @param {number} h height
 * @returns {{w: number, h: number, d: Float32Array}} the layer
 */
const fromRaw = (raw, w, h) => {
  const l = newLayer(w, h);
  for (let i = 0; i < w * h; i += 1) {
    const a = raw[i * 4 + 3] / 255;
    l.d[i * 4] = raw[i * 4] * a;
    l.d[i * 4 + 1] = raw[i * 4 + 1] * a;
    l.d[i * 4 + 2] = raw[i * 4 + 2] * a;
    l.d[i * 4 + 3] = a;
  }
  return l;
};

/** Bilinear sample of a premultiplied layer, written into `out` (4 floats). */
const sample = (l, x, y, out) => {
  out[0] = out[1] = out[2] = out[3] = 0;
  const fx = x - 0.5;
  const fy = y - 0.5;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  for (let j = 0; j < 2; j += 1) {
    const yy = y0 + j;
    if (yy < 0 || yy >= l.h) continue;
    const wy = j ? ty : 1 - ty;
    for (let i = 0; i < 2; i += 1) {
      const xx = x0 + i;
      if (xx < 0 || xx >= l.w) continue;
      const wgt = wy * (i ? tx : 1 - tx);
      const o = (yy * l.w + xx) * 4;
      out[0] += l.d[o] * wgt;
      out[1] += l.d[o + 1] * wgt;
      out[2] += l.d[o + 2] * wgt;
      out[3] += l.d[o + 3] * wgt;
    }
  }
};

/** Composites `src` over `dst` (both premultiplied, same size). */
const over = (dst, src) => {
  for (let i = 0; i < dst.d.length; i += 4) {
    const k = 1 - src.d[i + 3];
    dst.d[i] = src.d[i] + dst.d[i] * k;
    dst.d[i + 1] = src.d[i + 1] + dst.d[i + 1] * k;
    dst.d[i + 2] = src.d[i + 2] + dst.d[i + 2] * k;
    dst.d[i + 3] = src.d[i + 3] + dst.d[i + 3] * k;
  }
};

/** A white flash: every colour moves toward white by the share `k`, the alpha stays. */
const flash = (l, k) => {
  if (!k) return;
  for (let i = 0; i < l.d.length; i += 4) {
    const a = l.d[i + 3];
    l.d[i] = l.d[i] * (1 - k) + 255 * a * k;
    l.d[i + 1] = l.d[i + 1] * (1 - k) + 255 * a * k;
    l.d[i + 2] = l.d[i + 2] * (1 - k) + 255 * a * k;
  }
};

/**
 * Draws an anti-aliased ellipse. Units are px of the frame; the layer holds SS times as many.
 *
 * @param {{w: number, h: number, d: Float32Array}} l the layer
 * @param {number} cx centre x
 * @param {number} cy centre y
 * @param {number} rx radius along the axis
 * @param {number} ry radius across the axis
 * @param {number} angle axis angle in radians
 * @param {number[]} color the colour
 * @param {number} alpha the opacity
 */
const ellipse = (l, cx, cy, rx, ry, angle, color, alpha = 1) => {
  if (rx <= 0.05 || ry <= 0.05) return;
  const R = Math.max(rx, ry) * SS + 2;
  const ccx = cx * SS;
  const ccy = cy * SS;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const rmin = Math.min(rx, ry) * SS;
  for (let y = Math.max(0, Math.floor(ccy - R)); y <= Math.min(l.h - 1, Math.ceil(ccy + R)); y += 1) {
    for (let x = Math.max(0, Math.floor(ccx - R)); x <= Math.min(l.w - 1, Math.ceil(ccx + R)); x += 1) {
      const dx = x + 0.5 - ccx;
      const dy = y + 0.5 - ccy;
      const u = (dx * c + dy * s) / (rx * SS);
      const v = (-dx * s + dy * c) / (ry * SS);
      const d = Math.sqrt(u * u + v * v);
      const cov = Math.min(1, Math.max(0, (1 - d) * rmin + 0.5)) * alpha;
      if (cov <= 0) continue;
      const o = (y * l.w + x) * 4;
      const k = 1 - cov;
      l.d[o] = color[0] * cov + l.d[o] * k;
      l.d[o + 1] = color[1] * cov + l.d[o + 1] * k;
      l.d[o + 2] = color[2] * cov + l.d[o + 2] * k;
      l.d[o + 3] = cov + l.d[o + 3] * k;
    }
  }
};

/**
 * One ink droplet: a dark ellipse along its velocity with a small plum highlight.
 *
 * @param {object} l the layer
 * @param {number} x centre x in px
 * @param {number} y centre y in px
 * @param {number} r radius in px
 * @param {number} vx x velocity (stretch direction)
 * @param {number} vy y velocity
 * @param {number} flat 1 for a flat splat on the ground, 0 for a flying droplet
 */
const droplet = (l, x, y, r, vx = 0, vy = 0, flat = 0) => {
  const speed = Math.hypot(vx, vy);
  const stretch = flat ? 1 : 1 + Math.min(0.5, speed * 0.07);
  const angle = flat ? 0 : Math.atan2(vy, vx);
  const rx = flat ? r * 1.5 : r * stretch;
  const ry = flat ? r * 0.55 : r / Math.sqrt(stretch);
  ellipse(l, x, y, rx, ry, angle, INK);
  if (!flat && r >= 1.6) ellipse(l, x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.3, -0.6, PLUM, 0.95);
  if (flat && r >= 1.4) ellipse(l, x - r * 0.4, y - r * 0.12, r * 0.5, r * 0.18, 0, PLUM, 0.9);
};

// ----- the creature -----

/**
 * The trimmed cut-out of the creature.
 *
 * @param {Buffer} png the Muse picture on a green ground
 * @returns {Promise<Buffer>} the trimmed RGBA PNG
 */
export const trimmedCutout = async (png) => {
  const { data, width, height } = await cutout(png, 'green');
  // The creature holds no green: clamp the green channel of every visible pixel to the red or blue.
  for (let i = 0; i < width * height; i += 1) {
    const o = i * 4;
    if (data[o + 3] > 0 && data[o + 1] > Math.max(data[o], data[o + 2])) data[o + 1] = Math.max(data[o], data[o + 2]);
  }
  const full = await sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();
  return sharp(full).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 5 }).png().toBuffer();
};

/**
 * The front picture: the cut-out fitted into the square with a margin and centred.
 *
 * @param {Buffer} cut the trimmed cut-out
 * @returns {Promise<Buffer>} the WebP file
 */
export const frontPicture = async (cut) => {
  const box = Math.round(FRONT * (1 - 2 * FRONT_MARGIN));
  const { data, info } = await sharp(cut)
    .resize(box, box, { fit: 'inside', kernel: 'lanczos3' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  // The filter can ring a faint green into an almost clear edge pixel: clamp the green channel again.
  for (let i = 0; i < data.length; i += 4) if (data[i + 1] > Math.max(data[i], data[i + 2])) data[i + 1] = Math.max(data[i], data[i + 2]);
  const fitted = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
  const m = { width: info.width, height: info.height };
  return sharp({ create: { width: FRONT, height: FRONT, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: fitted, left: Math.round((FRONT - m.width) / 2), top: Math.round((FRONT - m.height) / 2) }])
    .webp({ lossless: true, effort: 6 })
    .toBuffer();
};

/**
 * The layers of the creature at the working scale (SS times the frame size).
 *
 * @param {Buffer} cut the trimmed cut-out
 * @returns {Promise<object>} the body layer, the puddle layer, and the geometry
 */
export const makeLayers = async (cut) => {
  const H = CREATURE_H * SS;
  const { data, info } = await sharp(cut).resize({ height: H, kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const full = fromRaw(data, W, H);
  const split = Math.round(H * PUDDLE_TOP);
  const fade = FADE * SS;
  const body = newLayer(W, H);
  const puddle = newLayer(W, H);
  for (let y = 0; y < H; y += 1) {
    const kb = y < split ? 1 : Math.max(0, 1 - (y - split + 1) / fade);
    for (let x = 0; x < W; x += 1) {
      const o = (y * W + x) * 4;
      if (y >= split) for (let c = 0; c < 4; c += 1) puddle.d[o + c] = full.d[o + c];
      if (kb > 0) for (let c = 0; c < 4; c += 1) body.d[o + c] = full.d[o + c] * kb;
    }
  }
  // The body anchor: the bottom of the body layer, in the middle of the body rows above the puddle.
  let x0 = W;
  let x1 = 0;
  for (let y = 0; y < split; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (full.d[(y * W + x) * 4 + 3] > 0.5) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
      }
    }
  }
  // The body layer ends where the fade ends; the anchor row is the split row.
  return { body, puddle, W, H, split, axs: (x0 + x1) / 2, cxFull: W / 2 };
};

/** The drawing of one body in a pose. Every field has a neutral default. */
const NEUTRAL = { sx: 1, sy: 1, spread: 0, rot: 0, dx: 0, dy: 0, dz: 1, flash: 0, clip: 0, pw: 1, ph: 1 };

/**
 * Warps the body layer into a new frame layer.
 *
 * @param {object} L the layers
 * @param {object} p the pose
 * @returns {object} the frame layer of the body
 */
const warpBody = (L, p) => {
  const out = newLayer(N, N);
  const px = [0, 0, 0, 0];
  const ax = N / 2 + (L.axs - L.cxFull);
  const ay = BASE * SS - (L.H - L.split);
  const Hb = L.split;
  const dripSrc = DRIP * Hb;
  const th = (p.rot * Math.PI) / 180;
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  const total = Hb * p.sy;
  const dripDest = Math.min(dripSrc * p.sy * p.dz, total * 0.6);
  const yClip = BASE * SS - p.clip * SS;
  for (let Y = 0; Y < N; Y += 1) {
    const clipA = p.clip ? Math.min(1, Math.max(0, (yClip - Y) / SS + 0.5)) : 1;
    if (clipA <= 0) continue;
    for (let X = 0; X < N; X += 1) {
      const u = X - ax - p.dx * SS;
      const v = ay + p.dy * SS - Y;
      const u2 = u * cs - v * sn;
      const v2 = u * sn + v * cs;
      if (v2 < 0 || v2 > total) continue;
      const s = v2 <= dripDest ? (v2 * dripSrc) / dripDest : dripSrc + ((v2 - dripDest) * (Hb - dripSrc)) / (total - dripDest);
      const wf = p.sx * (1 + p.spread * Math.pow(Math.max(0, 1 - s / Hb), 1.5));
      sample(L.body, L.axs + u2 / wf, Hb - s, px);
      if (px[3] <= 0) continue;
      const o = (Y * N + X) * 4;
      out.d[o] = px[0] * clipA;
      out.d[o + 1] = px[1] * clipA;
      out.d[o + 2] = px[2] * clipA;
      out.d[o + 3] = px[3] * clipA;
    }
  }
  flash(out, p.flash);
  return out;
};

/**
 * Scales the puddle layer about the middle of the baseline into a new frame layer.
 *
 * @param {object} L the layers
 * @param {number} pw width scale
 * @param {number} ph height scale
 * @returns {object} the frame layer of the puddle
 */
const warpPuddle = (L, pw, ph) => {
  const out = newLayer(N, N);
  const px = [0, 0, 0, 0];
  const yb = BASE * SS;
  for (let Y = 0; Y < N; Y += 1) {
    const sy = L.H - (yb - Y) / ph;
    if (sy < 0 || sy >= L.H) continue;
    for (let X = 0; X < N; X += 1) {
      const sx = L.cxFull + (X - N / 2) / pw;
      if (sx < 0 || sx >= L.W) continue;
      sample(L.puddle, sx, sy, px);
      if (px[3] <= 0) continue;
      const o = (Y * N + X) * 4;
      for (let c = 0; c < 4; c += 1) out.d[o + c] = px[c];
    }
  }
  return out;
};

/**
 * Reduces a frame layer to the frame size with a box filter and returns straight RGBA bytes.
 *
 * @param {object} layer the layer of N x N
 * @returns {Buffer} the RGBA bytes of CELL x CELL
 */
const reduce = (layer) => {
  const out = Buffer.alloc(CELL * CELL * 4);
  const area = SS * SS;
  for (let y = 0; y < CELL; y += 1) {
    for (let x = 0; x < CELL; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let j = 0; j < SS; j += 1) {
        for (let i = 0; i < SS; i += 1) {
          const o = ((y * SS + j) * N + x * SS + i) * 4;
          r += layer.d[o];
          g += layer.d[o + 1];
          b += layer.d[o + 2];
          a += layer.d[o + 3];
        }
      }
      const o = (y * CELL + x) * 4;
      if (a > 1e-4) {
        out[o] = Math.round(Math.min(255, r / a));
        out[o + 1] = Math.round(Math.min(255, g / a));
        out[o + 2] = Math.round(Math.min(255, b / a));
        out[o + 3] = Math.round(Math.min(1, a / area) * 255);
      }
    }
  }
  return out;
};

// ----- the poses -----

/** The idle loop: one period of breathing, sway and drips in 8 frames. Frame 8 flows into frame 1. */
export const idlePose = (f) => {
  const t = (2 * Math.PI * f) / FRAMES;
  const breath = Math.sin(t);
  const sway = Math.sin(t + 0.8);
  return {
    ...NEUTRAL,
    sy: 1 + 0.045 * breath,
    sx: 1 - 0.03 * breath,
    rot: 1.7 * sway,
    dx: 1.2 * sway,
    dz: 1 + 0.16 * Math.sin(2 * t + 1.2),
  };
};

/** The hit poses: a flinch to the right, a white flash on frames 2 and 3, recovery by frame 8. */
const HIT = [
  {},
  { sy: 0.85, sx: 1.13, rot: 9, dx: 3, spread: 0.1, flash: 0.34, dz: 1.3, pw: 1.04 },
  { sy: 0.8, sx: 1.18, rot: 12, dx: 5, spread: 0.16, flash: 0.24, dz: 1.5, pw: 1.07 },
  { sy: 1.07, sx: 0.95, rot: -5, dx: -1.5, dz: 1.3, pw: 1.03 },
  { sy: 0.95, sx: 1.04, rot: 3, dx: 0.8, dz: 0.9 },
  { sy: 1.025, sx: 0.985, rot: -1.5, dx: -0.4, dz: 1.1 },
  { sy: 0.99, sx: 1.005, rot: 0.6, dx: 0.2 },
  {},
];

/** The spray of the hit: [x, y, vx, vy, radius] at the start, in px of the frame. */
const SPRAY = [
  [92, 62, 3.4, -4.4, 3.0],
  [96, 70, 4.6, -2.6, 2.4],
  [70, 58, -2.6, -4.2, 2.6],
  [64, 68, -3.8, -2.2, 2.0],
  [88, 50, 1.4, -5.2, 1.8],
  [100, 78, 3.6, -0.6, 1.6],
];

/** The ground row where a droplet lands, in px. */
const GROUND = BASE - 2;

/**
 * The droplets of one frame of a spray that starts at frame `start` (index from 0).
 *
 * @param {object} l the layer
 * @param {number} f the frame index
 * @param {number} start the first frame of the spray
 * @param {number} scale the scale of the radii
 * @param {number} count how many droplets of the list
 * @param {number} g the gravity in px per frame squared
 */
const spray = (l, f, start, scale, count, g = 1.5) => {
  const t = f - start + 0.5;
  if (t < 0) return;
  for (const [x0, y0, vx, vy, r] of SPRAY.slice(0, count)) {
    const x = x0 + vx * t;
    const y = y0 + vy * t + 0.5 * g * t * t;
    const vyNow = vy + g * t;
    if (y < GROUND - 0.5) droplet(l, x, y, r * scale, vx, vyNow);
    else if (y < GROUND + 7 && f - start < 6) {
      // a flat splat on the ground that shrinks away
      const landed = Math.max(0, t - Math.sqrt(Math.max(0, 2 * (GROUND - y0) / g + 0)));
      const shrink = Math.max(0, 1 - landed * 0.45);
      if (shrink > 0.3) droplet(l, x, GROUND + 1, r * scale * 0.9 * shrink, 0, 0, 1);
    }
  }
};

/** The death poses: a flinch, a sag, a melt into the puddle. Frame 8 is the puddle only. */
const DEATH = [
  {},
  { sy: 0.88, sx: 1.1, rot: 8, dx: 3, spread: 0.08, flash: 0.3, dz: 1.3, pw: 1.04 },
  { sy: 0.78, sx: 1.15, rot: 5, dx: 2, spread: 0.12, dz: 1.2, pw: 1.18, ph: 1.12 },
  { sy: 0.6, sx: 1.28, rot: 2, dx: 0.5, spread: 0.2, dz: 1.0, pw: 1.4, ph: 1.3 },
  { sy: 0.42, sx: 1.42, rot: 0, spread: 0.35, dz: 0.8, dy: 1, clip: 1.5, pw: 1.6, ph: 1.5 },
  { sy: 0.3, sx: 1.6, rot: 0, spread: 0.5, dz: 0.6, dy: 17, clip: 1.5, pw: 1.75, ph: 1.65 },
  { sy: 0.16, sx: 1.75, rot: 0, spread: 0.6, dz: 0.5, dy: 9, clip: 1.5, pw: 1.85, ph: 1.8 },
  null,
];

/**
 * One frame of a strip.
 *
 * @param {object} L the layers
 * @param {'idle'|'hit'|'death'} action the action
 * @param {number} f the frame index, 0 to 7
 * @returns {Buffer} the RGBA bytes of CELL x CELL
 */
export const renderFrame = (L, action, f) => {
  const frame = newLayer(N, N);
  if (action === 'idle') {
    const p = { ...idlePose(f) };
    over(frame, warpPuddle(L, 1, 1));
    over(frame, warpBody(L, p));
    return reduce(frame);
  }
  if (action === 'hit') {
    const p = { ...NEUTRAL, ...HIT[f] };
    over(frame, warpPuddle(L, p.pw, p.ph));
    over(frame, warpBody(L, p));
    if (f >= 1 && f <= 6) spray(frame, f, 1, 1.2, 6);
    return reduce(frame);
  }
  const p = DEATH[f] ? { ...NEUTRAL, ...DEATH[f] } : null;
  if (!p) {
    // frame 8: the puddle only, with a few droplets on the ground
    over(frame, warpPuddle(L, 1.9, 1.9));
    droplet(frame, 22, BASE - 5, 2.3, 0, 0, 1);
    droplet(frame, 139, BASE - 4, 2.0, 0, 0, 1);
    droplet(frame, 118, BASE - 1.8, 1.5, 0, 0, 1);
    droplet(frame, 43, BASE - 1.6, 1.2, 0, 0, 1);
    return reduce(frame);
  }
  over(frame, warpBody(L, p));
  over(frame, warpPuddle(L, p.pw, p.ph));
  if (f >= 1 && f <= 3) spray(frame, f, 1, 0.9, 4, 1.4);
  if (f >= 4 && f <= 6) {
    // late drops from the sagging body fall to the puddle
    const t = f - 4;
    droplet(frame, 56 - t * 1.5, 100 + t * 9, 1.9, 0, 4);
    droplet(frame, 108 + t * 1.5, 96 + t * 10, 1.6, 0, 4);
  }
  return reduce(frame);
};

/**
 * One strip: the 8 frames in one row.
 *
 * @param {object} L the layers
 * @param {'idle'|'hit'|'death'} action the action
 * @returns {{frames: Buffer[], strip: Buffer}} the frames and the raw RGBA bytes of the strip
 */
export const renderStrip = (L, action) => {
  const frames = [];
  for (let f = 0; f < FRAMES; f += 1) frames.push(renderFrame(L, action, f));
  const strip = Buffer.alloc(CELL * FRAMES * CELL * 4);
  for (let f = 0; f < FRAMES; f += 1) {
    for (let y = 0; y < CELL; y += 1) {
      frames[f].copy(strip, (y * CELL * FRAMES + f * CELL) * 4, y * CELL * 4, (y + 1) * CELL * 4);
    }
  }
  return { frames, strip };
};

/** The WebP of a strip (lossless, with alpha). */
const stripWebp = (raw) =>
  sharp(raw, { raw: { width: CELL * FRAMES, height: CELL, channels: 4 } })
    .webp({ lossless: true, effort: 6 })
    .toBuffer();

// ----- checks and previews -----

const GROUNDS = { dark: '#1f2937', light: '#fff7ed' };

/** A picture over a flat ground. */
const onGround = (input, w, h, color) =>
  sharp({ create: { width: w, height: h, channels: 3, background: color } })
    .composite([{ input }])
    .png()
    .toBuffer();

/**
 * Contact sheet: the three strips at 1x and the front picture, on the dark and on the light ground.
 *
 * @param {Buffer[]} strips the strip WebP files (idle, hit, death)
 * @param {Buffer} front the front WebP
 * @returns {Promise<Buffer>} the PNG
 */
const contactSheet = async (strips, front) => {
  const W = 1280 + 512 + 3 * 16;
  const rowH = 512 + 16;
  const parts = [];
  let i = 0;
  for (const [, color] of Object.entries(GROUNDS)) {
    const top = i * rowH;
    parts.push({ input: await sharp({ create: { width: W, height: 512, channels: 3, background: color } }).png().toBuffer(), left: 0, top });
    for (let k = 0; k < 3; k += 1) parts.push({ input: strips[k], left: 16, top: top + 16 + k * 168 });
    parts.push({ input: front, left: 1280 + 32, top });
    i += 1;
  }
  return sharp({ create: { width: W, height: 2 * rowH, channels: 3, background: '#808080' } })
    .composite(parts)
    .png()
    .toBuffer();
};

/**
 * A zoomed contact sheet of the frames of one strip (3x, two rows of 4 frames) on the dark ground.
 *
 * @param {Buffer[]} frames the 8 frames (RGBA bytes)
 * @param {string} color the ground colour
 * @returns {Promise<Buffer>} the PNG
 */
const zoomSheet = async (frames, color) => {
  const Z = 3;
  const z = CELL * Z;
  const parts = [];
  for (let f = 0; f < FRAMES; f += 1) {
    const big = await sharp(frames[f], { raw: { width: CELL, height: CELL, channels: 4 } })
      .resize(z, z, { kernel: 'nearest' })
      .png()
      .toBuffer();
    parts.push({ input: big, left: (f % 4) * (z + 4), top: Math.floor(f / 4) * (z + 4) });
  }
  return sharp({ create: { width: 4 * (z + 4), height: 2 * (z + 4), channels: 3, background: color } })
    .composite(parts)
    .png()
    .toBuffer();
};

/**
 * An animated GIF preview of one strip on the dark ground at 2x (for the PM; not delivered).
 *
 * @param {Buffer[]} frames the 8 frames (RGBA bytes)
 * @param {number} delay the delay of a frame in ms
 * @returns {Promise<Buffer>} the GIF
 */
const gifPreview = async (frames, delay) => {
  const pages = [];
  for (const f of frames) {
    const big = await sharp(f, { raw: { width: CELL, height: CELL, channels: 4 } })
      .resize(CELL * 2, CELL * 2, { kernel: 'nearest' })
      .png()
      .toBuffer();
    pages.push(await onGround(big, CELL * 2, CELL * 2, GROUNDS.dark));
  }
  return sharp(pages, { join: { animated: true } })
    .gif({ loop: 0, delay: pages.map(() => delay) })
    .toBuffer();
};

/** The options of one run. */
const parseArgs = (argv) => {
  const o = { src: '', out: '', deliver: '' };
  for (let i = 0; i < argv.length; i += 2) o[argv[i].replace(/^--/, '')] = argv[i + 1] ?? '';
  return o;
};

const main = async () => {
  const o = parseArgs(process.argv.slice(2));
  if (!o.src || !o.out) throw new Error('usage: --src <muse.png> --out <folder> [--deliver <folder>]');
  const out = resolve(o.out);
  mkdirSync(join(out, 'frames'), { recursive: true });
  const cut = await trimmedCutout(readFileSync(resolve(o.src)));
  writeFileSync(join(out, 'cutout.png'), cut);
  for (const [name, color] of Object.entries(GROUNDS)) {
    const m = await sharp(cut).metadata();
    writeFileSync(join(out, `cutout-${name}.png`), await onGround(cut, m.width, m.height, color));
  }
  const front = await frontPicture(cut);
  const L = await makeLayers(cut);
  const files = { 'ink-blot-front.webp': front };
  const stripFiles = [];
  for (const action of ['idle', 'hit', 'death']) {
    const { frames, strip } = renderStrip(L, action);
    const webp = await stripWebp(strip);
    files[`ink-blot-${action}-strip.webp`] = webp;
    stripFiles.push(webp);
    try {
      writeFileSync(join(out, `preview-${action}.gif`), await gifPreview(frames, action === 'death' ? 140 : 110));
    } catch (e) {
      console.log(`no gif preview for ${action}: ${e.message}`);
    }
    for (const [name, color] of Object.entries(GROUNDS)) {
      writeFileSync(join(out, `zoom-${action}-${name}.png`), await zoomSheet(frames, color));
    }
    for (let f = 0; f < FRAMES; f += 1) {
      writeFileSync(
        join(out, 'frames', `${action}-${f + 1}.png`),
        await sharp(frames[f], { raw: { width: CELL, height: CELL, channels: 4 } }).png().toBuffer(),
      );
    }
  }
  for (const [name, buf] of Object.entries(files)) writeFileSync(join(out, name), buf);
  writeFileSync(join(out, 'contact.png'), await contactSheet(stripFiles, front));
  if (o.deliver) {
    mkdirSync(resolve(o.deliver), { recursive: true });
    for (const [name, buf] of Object.entries(files)) writeFileSync(join(resolve(o.deliver), name), buf);
  }
  for (const [name, buf] of Object.entries(files)) {
    const m = await sharp(buf).metadata();
    console.log(`${name}: ${m.width}x${m.height} ${m.format} ${buf.length} bytes alpha=${m.hasAlpha}`);
  }
};

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main().catch((e) => {
    console.error(`error: ${e.stack ?? e.message}`);
    process.exit(1);
  });
}
