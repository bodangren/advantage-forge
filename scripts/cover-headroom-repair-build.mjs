// The repair build of the cover headroom pictures (2026-11-28, the r2 repair request).
//
// One paid edit call per book paints the extended scene again with the fox moved. The model output
// is aligned to the geometry of the r3 picture, and the r3 picture keeps every pixel outside the
// repaired areas: the outer bands, the sky on top, and the scar where the fox was.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const HEADROOM = '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-2026-11-28';
const REPAIR = '/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28';
const WORK = resolve(ROOT, 'out/primary-covers/headroom-r2');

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

/** The place of the old picture in the model output, searched around the place of the request. */
const findPlacement = async (modelPath, sourcePath, want) => {
  const model = await sharp(modelPath).removeAlpha().resize(1920, 1280, { fit: 'fill' }).raw().toBuffer();
  const { data: src, info } = await sharp(sourcePath).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = 1920;
  let best = { mad: 999, scale: want.scale, x: want.x, y: want.y };
  for (let s = want.scale - 0.05; s <= want.scale + 0.051; s += 0.01) {
    const w = Math.round(1920 * s);
    const h = Math.round(1280 * s);
    const scaled = await sharp(src, { raw: { width: info.width, height: info.height, channels: 3 } })
      .resize(w, h, { kernel: 'lanczos3' })
      .raw()
      .toBuffer();
    for (let dy = -30; dy <= 31; dy += 6) {
      for (let dx = -30; dx <= 31; dx += 6) {
        const x = Math.round(want.x + dx);
        const y = Math.round(want.y + dy);
        let sum = 0;
        let n = 0;
        for (let yy = 0; yy < h; yy += 7) {
          const my = y + yy;
          if (my < 0 || my >= 1280) continue;
          for (let xx = 0; xx < w; xx += 7) {
            const mx = x + xx;
            if (mx < 0 || mx >= W) continue;
            const si = (yy * w + xx) * 3;
            const mi = (my * W + mx) * 3;
            sum += Math.abs(scaled[si] - model[mi]) + Math.abs(scaled[si + 1] - model[mi + 1]);
            n += 2;
          }
        }
        const value = n ? sum / n : 255;
        if (value < best.mad) best = { mad: value, scale: s, x, y };
      }
    }
  }
  return best;
};

const run = async () => {
  mkdirSync(WORK, { recursive: true });
  const report = [];
  for (const row of repair.rows) {
    const head = headroomByBook.get(row.book);
    const source = `${REPAIR}/${row.source}`;
    const approved = `${REPAIR}/references/PA-${row.book.replace(/ /g, '-')}-first-approved.png`;
    const rawPath = resolve(ROOT, `out/primary-covers/headroom-r2/${row.id}-zoom-a1.png`);
    const want = head.machineChecks.unchanged_area.old_picture_placed_at;
    const place = await findPlacement(rawPath, approved, {
      scale: want.scale,
      x: want.x,
      y: want.y,
    });
    const model = await sharp(rawPath).removeAlpha().resize(1920, 1280, { fit: 'fill' }).raw().toBuffer();
    const r3 = await sharp(source).removeAlpha().resize(1920, 1280, { fit: 'fill' }).raw().toBuffer();
    const out = Buffer.from(r3);
    const W = 1920;
    // The model's pixel for a pixel of the result.
    const k = place.scale / want.scale;
    const modelX = (x) => Math.round(place.x + (x - want.x) * k);
    const modelY = (y) => Math.round(place.y + (y - want.y) * k);
    const copy = (x0, y0, x1, y1, featherPx) => {
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * W + x) * 3;
          let t = 1;
          if (x1 - x < featherPx) t = Math.min(t, (x1 - x) / featherPx);
          if (x - x0 < featherPx) t = Math.min(t, (x - x0) / featherPx);
          if (y1 - y < featherPx) t = Math.min(t, (y1 - y) / featherPx);
          if (y - y0 < featherPx) t = Math.min(t, (y - y0) / featherPx);
          if (t <= 0) continue;
          const mx = modelX(x);
          const my = modelY(y);
          if (mx < 0 || mx >= W || my < 0 || my >= 1280) continue;
          const mi = (my * W + mx) * 3;
          out[i] = Math.round(r3[i] * (1 - t) + model[mi] * t);
          out[i + 1] = Math.round(r3[i + 1] * (1 - t) + model[mi + 1] * t);
          out[i + 2] = Math.round(r3[i + 2] * (1 - t) + model[mi + 2] * t);
        }
      }
    };
    const defects = row.defects ?? {};
    const left = defects.D1_outer_bands?.left_band_wide_px?.x;
    const right = defects.D1_outer_bands?.right_band_wide_px?.x;
    const top = defects.D1_outer_bands?.top_sky_wide_px?.y;
    if (left) copy(0, 0, left[1], 1280, 24);
    if (right) copy(right[0], 0, 1920, 1280, 24);
    if (top) copy(0, 0, 1920, top[1], 24);
    // The scar of the fox: the place where the fox was before the move.
    const foxBox = row.hero_boxes_wide_px?.fox;
    const foxMove = head.fox_move?.up_px_estimate ?? 0;
    if (foxBox) {
      copy(
        foxBox.x[0],
        foxBox.y[0] + foxMove,
        foxBox.x[1],
        foxBox.y[1] + foxMove,
        8,
      );
    }
    const outPath = join(WORK, row.output_file);
    writeFileSync(
      outPath,
      await sharp(out, { raw: { width: W, height: 1280, channels: 3 } }).png().toBuffer(),
    );
    const boxes = {};
    for (const [name, box] of Object.entries(row.hero_boxes_wide_px ?? {})) {
      const a = await sharp(source)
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
    report.push({ rowId: row.id, file: row.output_file, placement: place, boxes });
    console.log(
      `${row.id}: the model fits at mad ${place.mad.toFixed(1)}, scale ${place.scale} at (${place.x},${place.y}); the hero boxes ${JSON.stringify(boxes)}`,
    );
  }
  writeFileSync(join(WORK, 'repair-report.json'), JSON.stringify(report, null, 2) + '\n');
};

run().catch((error) => {
  console.error(`error: ${error.message}`);
  process.exit(1);
});
