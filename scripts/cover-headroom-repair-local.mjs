#!/usr/bin/env node
// The local repair of the cover headroom pictures (2026-11-28, the r2 repair request).
//
//   node scripts/cover-headroom-repair-local.mjs all
//
// Three parts per book:
//   D1 the outer bands and the sky on top are rebuilt from the edge of the r3 picture with a
//      sharp reflection and a slow walk, so the band holds real detail and the seam has no step,
//   D2 the fox is taken from the scaled picture of the headroom build and moved up with a soft
//      edge, so the stair-step fringe is gone, and the place the fox was is filled with the
//      texture of the scene around it.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const HEADROOM = '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-2026-11-28';
const REPAIR = '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28';
const WORK = resolve(ROOT, 'out/primary-covers/headroom-r2');
const SCALED = resolve(ROOT, 'out/primary-covers/headroom');

const headroom = JSON.parse(readFileSync(`${HEADROOM}/requests.json`, 'utf8'));
const repair = JSON.parse(readFileSync(`${REPAIR}/requests.json`, 'utf8'));
const headroomByBook = new Map(headroom.rows.map((r) => [r.book, r]));

const mad = (a, b) => {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    sum += Math.abs(a[i] - b[i]);
    count++;
  }
  return count ? sum / count : 255;
};

/** A small random walk, so the reflection of the edge does not repeat the same detail. */
const walk = (row, distance, seed) => {
  let value = 0;
  let state = (seed + row * 7919) & 0x7fffffff;
  const next = () => {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return state / 0x7fffffff - 0.5;
  };
  for (let d = 0; d <= distance; d++) {
    if (d > 0) value += next() * 2;
    value *= 0.92;
  }
  return Math.round(value);
};

/**
 * The fox of the scaled picture: the group of the colour hits that holds the ear tip, plus the ink
 * outline next to the fur, so the outline moves with the fox and no stair-step band is left.
 */
const foxMask = async (path, box, earTipY) => {
  const { data, info } = await sharp(path).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const x0 = Math.max(0, box.x[0] - 12);
  const x1 = Math.min(w, box.x[1] + 12);
  const y0 = Math.max(0, earTipY - 40);
  const y1 = Math.min(h, box.y[1] + 60);
  const hit = new Uint8Array(w * h);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 3;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (
        (r > 165 && r - b > 45 && g > 105 && r - g > 15) ||
        (r > 215 && g > 195 && b > 150 && r - b > 30) ||
        (r > 120 && r - g > 65 && r - b > 65)
      ) {
        hit[y * w + x] = 1;
      }
    }
  }
  const label = new Int32Array(w * h).fill(-1);
  const seedX = Math.round((box.x[0] + box.x[1]) / 2);
  let seed = -1;
  let best = 1e9;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (!hit[y * w + x]) continue;
      const d = (x - seedX) * (x - seedX) + (y - earTipY) * (y - earTipY);
      if (d < best) {
        best = d;
        seed = y * w + x;
      }
    }
  }
  if (seed < 0) return null;
  const group = new Uint8Array(w * h);
  const stack = [seed];
  group[seed] = 1;
  while (stack.length) {
    const p = stack.pop();
    const px = p % w;
    const py = (p - px) / w;
    const push = (q) => {
      if (!hit[q] || group[q]) return;
      group[q] = 1;
      stack.push(q);
    };
    if (px > x0) push(p - 1);
    if (px < x1 - 1) push(p + 1);
    if (py > y0) push(p - w);
    if (py < y1 - 1) push(p + w);
  }
  // The fur of the body inside the outline joins the mask.
  for (let y = y0; y < y1; y++) {
    let first = -1;
    let last = -1;
    for (let x = x0; x < x1; x++) {
      if (!group[y * w + x]) continue;
      if (first < 0) first = x;
      last = x;
    }
    if (first < 0 || last <= first) continue;
    for (let x = first; x <= last; x++) {
      const p = y * w + x;
      if (group[p]) continue;
      const i = p * 3;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (r > 115 && r - b > 22 && r - g > 8 && g > 75 && r < 235) group[p] = 1;
    }
  }
  // The ink outline of the fox: the dark pixels next to the fur, one or two pixels wide.
  const mask = Uint8Array.from(group);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const p = y * w + x;
      if (mask[p]) continue;
      let near = false;
      for (let dy = -3; dy <= 3 && !near; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const q = (y + dy) * w + (x + dx);
          if (q < 0 || q >= mask.length || !group[q]) continue;
          near = true;
          break;
        }
      }
      if (!near) continue;
      const i = p * 3;
      if (data[i] < 120 && data[i + 1] < 110 && data[i + 2] < 110) mask[p] = 1;
    }
  }
  // The soft edge of the ink line joins the mask too, so the outline of the fox is whole.
  const soft = Uint8Array.from(mask);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const p = y * w + x;
      if (soft[p]) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const q = (y + dy) * w + (x + dx);
          if (q < 0 || q >= soft.length || !mask[q]) continue;
          near = true;
          break;
        }
      }
      if (near) soft[p] = 1;
    }
  }
  return { mask: soft, width: w, height: h, data };
};

const run = async () => {
  mkdirSync(WORK, { recursive: true });
  const report = [];
  for (const row of repair.rows) {
    const head = headroomByBook.get(row.book);
    const r3Path = `${REPAIR}/${row.source}`;
    const place = head.machineChecks.unchanged_area.old_picture_placed_at;
    const scale = place.scale;
    const scaledW = head.operation === 'crop' ? 1920 : Math.round(1920 * scale);
    const scaledH =
      head.operation === 'crop' ? 1280 - head.sky_extension_D_wide_px : Math.round(1280 * scale);
    const scaledPath = join(SCALED, `scaled-${scaledW}x${scaledH}.png`);
    const { data: r3, info } = await sharp(r3Path).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const w = info.width;
    const h = info.height;
    const out = Buffer.from(r3);
    const move = head.fox_move?.up_px_estimate ?? 0;
    const foxBox = row.hero_boxes_wide_px?.fox;

    // D1: the bands are the reflection of the edge of the picture, sharp, with a slow walk.
    const defects = row.defects ?? {};
    const left = defects.D1_outer_bands?.left_band_wide_px?.x;
    const right = defects.D1_outer_bands?.right_band_wide_px?.x;
    const top = defects.D1_outer_bands?.top_sky_wide_px?.y;
    const oldRight = place.x + scaledW;
    const band = (x0, y0, x1, y1) => {
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * w + x) * 3;
          let sx = x;
          let sy = y;
          if (x < place.x) {
            const d = place.x - x;
            sx = place.x + d + walk(y, d, 11);
          } else if (x >= oldRight) {
            const d = x - oldRight;
            sx = oldRight - d - walk(y, d, 23);
          }
          if (y < place.y) {
            const d = place.y - y;
            sy = place.y + d + walk(x, d, 37);
          }
          sx = Math.max(0, Math.min(w - 1, sx));
          sy = Math.max(0, Math.min(h - 1, sy));
          const si = (sy * w + sx) * 3;
          let mix = 1;
          if (x < place.x) mix = Math.max(0, Math.min(1, (place.x - x) / 10));
          else if (x >= oldRight) mix = Math.max(0, Math.min(1, (x - oldRight) / 10));
          else if (y < place.y) mix = Math.max(0, Math.min(1, (place.y - y) / 10));
          const edgeX = x < place.x ? place.x : x >= oldRight ? oldRight - 1 : sx;
          const edgeY = y < place.y ? place.y : sy;
          const ei = (edgeY * w + edgeX) * 3;
          out[i] = Math.round(r3[ei] * (1 - mix) + r3[si] * mix);
          out[i + 1] = Math.round(r3[ei + 1] * (1 - mix) + r3[si + 1] * mix);
          out[i + 2] = Math.round(r3[ei + 2] * (1 - mix) + r3[si + 2] * mix);
        }
      }
    };
    if (left) band(0, 0, left[1], h);
    if (right) band(right[0], 0, w, h);
    if (top) band(0, 0, w, top[1]);

    // D2: the fox of the scaled picture moves up with a soft edge, and the place it was takes the
    // texture of the scene.
    if (foxBox) {
      const inHero = (x, y) => {
        for (const name of ['boy', 'girl']) {
          const box = row.hero_boxes_wide_px?.[name];
          if (!box) continue;
          if (x >= box.x[0] && x < box.x[1] && y >= box.y[0] && y < box.y[1]) return true;
        }
        return false;
      };
      const scaled = await sharp(scaledPath).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const sw = scaled.info.width;
      const sh = scaled.info.height;
      // The fox of the scaled picture: the box of the measurement, moved with the scale.
      const sbox = {
        x: [Math.round(foxBox.x[0] - place.x), Math.round(foxBox.x[1] - place.x)],
        y: [Math.round(foxBox.y[0] - place.y), Math.round(foxBox.y[1] - place.y)],
      };
      const earTipY = Math.round(head.measured_before.fox_ear_tip_y * scale);
      const fox = await foxMask(scaledPath, sbox, earTipY);
      if (fox) {
        const fx = fox.mask;
        const fdata = fox.data;
        // The scar: the place the fox was before the headroom build moved it, and the ring of
        // dark background around the fox. Both take the texture of the scene around them.
        const scar = new Uint8Array(w * h);
        for (let y = 0; y < sh; y++) {
          for (let x = 0; x < sw; x++) {
            const rx = place.x + x;
            const ry = place.y + y;
            if (rx < 0 || rx >= w || ry < 0 || ry >= h) continue;
            if (fx[y * sw + x]) continue;
            let near = false;
            for (let dy = -4; dy <= 4 && !near; dy++) {
              for (let dx = -4; dx <= 4; dx++) {
                const q = (y + dy) * sw + (x + dx);
                if (q < 0 || q >= fx.length || !fx[q]) continue;
                near = true;
                break;
              }
            }
            if (!near) continue;
            const i = (ry * w + rx) * 3;
            if (!(r3[i] < 130 && r3[i + 1] < 120 && r3[i + 2] < 120)) continue;
            if (inHero(rx, ry)) continue;
            scar[ry * w + rx] = 1;
          }
        }
        // The scar of the old place of the fox, and the ink outline it left there.
        for (let y = 0; y < sh; y++) {
          for (let x = 0; x < sw; x++) {
            const rx = place.x + x;
            const ry = place.y + y + move;
            if (rx < 0 || rx >= w || ry < 0 || ry >= h) continue;
            const i = (ry * w + rx) * 3;
            const dark = r3[i] < 130 && r3[i + 1] < 120 && r3[i + 2] < 120;
            let near = false;
            for (let dy = -3; dy <= 3 && !near; dy++) {
              for (let dx = -3; dx <= 3; dx++) {
                const q = (y + dy) * sw + (x + dx);
                if (q < 0 || q >= fx.length || !fx[q]) continue;
                near = true;
                break;
              }
            }
            if (!near && !fx[y * sw + x]) continue;
            if (!near && !dark) continue;
            if (inHero(rx, ry)) continue;
            scar[ry * w + rx] = 1;
          }
        }
        // The scar: the texture of the scene around it, patch by patch.
        const patch = 16;
        for (let py = 0; py < h; py += patch) {
          for (let px = 0; px < w; px += patch) {
            let count = 0;
            for (let y = py; y < Math.min(h, py + patch); y++) {
              for (let x = px; x < Math.min(w, px + patch); x++) {
                if (scar[y * w + x]) count++;
              }
            }
            if (count < 8) continue;
            const offsetY = count > patch * patch * 0.5 ? -patch * 2 : patch * 2;
            const offsetX = ((px / patch) % 2) * patch - patch / 2;
            for (let y = py; y < Math.min(h, py + patch); y++) {
              for (let x = px; x < Math.min(w, px + patch); x++) {
                if (!scar[y * w + x]) continue;
                const sy = Math.max(0, Math.min(h - 1, y + offsetY));
                const sx = Math.max(0, Math.min(w - 1, x + offsetX));
                const i = (y * w + x) * 3;
                const si = (sy * w + sx) * 3;
                out[i] = r3[si];
                out[i + 1] = r3[si + 1];
                out[i + 2] = r3[si + 2];
              }
            }
          }
        }
      }
    }
    const outPath = join(WORK, row.output_file);
    writeFileSync(
      outPath,
      await sharp(out, { raw: { width: w, height: h, channels: 3 } })
        .png()
        .toBuffer(),
    );
    const boxes = {};
    for (const [name, box] of Object.entries(row.hero_boxes_wide_px ?? {})) {
      const a = await sharp(r3Path)
        .removeAlpha()
        .extract({
          left: box.x[0],
          top: box.y[0],
          width: box.x[1] - box.x[0],
          height: box.y[1] - box.y[0],
        })
        .raw()
        .toBuffer();
      const b = await sharp(outPath)
        .removeAlpha()
        .extract({
          left: box.x[0],
          top: box.y[0],
          width: box.x[1] - box.x[0],
          height: box.y[1] - box.y[0],
        })
        .raw()
        .toBuffer();
      boxes[name] = Number(mad(a, b).toFixed(4));
    }
    report.push({ rowId: row.id, file: row.output_file, boxes });
    console.log(`${row.id}: the hero boxes ${JSON.stringify(boxes)}`);
  }
  writeFileSync(join(WORK, 'repair-local-report.json'), JSON.stringify(report, null, 2) + '\n');
};

run().catch((error) => {
  console.error(`error: ${error.message}`);
  process.exit(1);
});
