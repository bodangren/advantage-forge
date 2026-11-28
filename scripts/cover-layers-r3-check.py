#!/usr/bin/env python3
"""Check one r3 layer-repaired cover picture.

    python3 -I scripts/cover-layers-r3-check.py <r2 requests.json> <row id> <r3 source.png> <result.png> <build.json>

The script checks size, RGB mode, hero boxes, head tops, fox chin, band detail, seams,
mirror axes, and dark pixels outside the fox matte.
"""

import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter, ImageStat

WIDTH = 1920
HEIGHT = 1280


def mean_diff(a, b):
    return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3.0


def edge_mean(image, x0, x1, y0=576, y1=1024):
    grey = image.convert("L").filter(ImageFilter.FIND_EDGES)
    return ImageStat.Stat(grey.crop((x0, y0, x1, y1))).mean[0]


def band_ratio(image, band, seam):
    left, right = band
    width = right - left
    band_energy = edge_mean(image, left, right)
    if right <= seam:
        next_energy = edge_mean(image, seam + 30, seam + 30 + width)
    else:
        next_energy = edge_mean(image, max(0, seam - 30 - width), seam - 30)
    return band_energy, next_energy, band_energy / next_energy if next_energy else 0.0


def seam_step(image, seam, axis="x", y0=576, y1=1024):
    grey = image.convert("L").filter(ImageFilter.FIND_EDGES)
    values = []
    if axis == "x":
        for x in range(max(0, seam - 12), min(image.width, seam + 12)):
            values.append(ImageStat.Stat(grey.crop((x, y0, x + 1, y1))).mean[0])
    else:
        for y in range(max(0, seam - 12), min(image.height, seam + 12)):
            values.append(ImageStat.Stat(grey.crop((0, y, image.width, y + 1))).mean[0])
    return max(values) - min(values) if values else 0.0


def median_step(image):
    grey = image.convert("L").filter(ImageFilter.FIND_EDGES)
    values = []
    for x in range(0, image.width, 8):
        values.append(ImageStat.Stat(grey.crop((x, 576, x + 1, 1024))).mean[0])
    values.sort()
    return values[len(values) // 2] if values else 0.0


def mirror_scores(image, side, k=50):
    scores = []
    if side == "right":
        for axis in range(WIDTH - 260, WIDTH - k):
            left = image.crop((axis - k, 0, axis, HEIGHT))
            right = image.crop((axis, 0, axis + k, HEIGHT)).transpose(Image.FLIP_LEFT_RIGHT)
            scores.append((axis, mean_diff(left, right)))
    else:
        for axis in range(k, 260):
            left = image.crop((axis - k, 0, axis, HEIGHT))
            right = image.crop((axis, 0, axis + k, HEIGHT)).transpose(Image.FLIP_LEFT_RIGHT)
            scores.append((axis, mean_diff(left, right)))
    return scores


def mirror_report(image, side):
    scores = mirror_scores(image, side)
    axis, best = min(scores, key=lambda item: item[1])
    values = sorted(value for _, value in scores)
    median = values[len(values) // 2]
    ratio = best / median if median else 1.0
    return {"axis": axis, "best": round(best, 3), "median": round(median, 3), "ratio": round(ratio, 3), "pass": ratio >= 0.55}


def dark_ring_count(result, alpha):
    core = alpha.point(lambda value: 255 if value > 32 else 0)
    ring = core.filter(ImageFilter.MaxFilter(13))
    outside = ImageChops.subtract(ring, core)
    count = 0
    for pixel, mask in zip(result.getdata(), outside.getdata()):
        if mask and max(pixel) < 40:
            count += 1
    return count


def main(argv):
    if len(argv) != 6:
        print(__doc__)
        return 2
    requests_path, row_id, source_path, result_path, build_path = argv[1:]
    spec = json.loads(Path(requests_path).read_text())
    row = next((item for item in spec["rows"] if item["id"] == row_id), None)
    if row is None:
        print("FAIL: no row " + row_id)
        return 1
    build = json.loads(Path(build_path).read_text())
    failures = 0
    report = {"rowId": row_id, "boxes": {}, "bands": {}, "mirror": {}, "checks": []}

    def check(name, passed, detail):
        nonlocal failures
        report["checks"].append({"name": name, "pass": bool(passed), "detail": detail})
        if not passed:
            failures += 1
        print(("PASS " if passed else "FAIL ") + name + ": " + detail)

    with Image.open(result_path) as picture:
        size = picture.size
        mode = picture.mode
        result = picture.convert("RGB")
    check("size", size == (WIDTH, HEIGHT), f"{size[0]}x{size[1]} px")
    check("mode", mode == "RGB", mode)
    with Image.open(source_path) as source:
        old = source.convert("RGB")
    for name in ("boy", "girl", "fox"):
        box = row["hero_boxes_wide_px"][name]
        area = (box["x"][0], box["y"][0], box["x"][1], box["y"][1])
        diff = mean_diff(old.crop(area), result.crop(area))
        limit = 2 if name in ("boy", "girl") else 6
        report["boxes"][name] = round(diff, 4)
        check(name + " box", diff <= limit, f"mean absolute difference {diff:.3f}, limit {limit}")
    for name in ("boy", "girl"):
        expected = row["hero_boxes_wide_px"][name]["y"][0]
        actual = build.get("headTops", {}).get(name, expected)
        check(name + " head top", actual >= 568 and abs(actual - expected) <= 1, f"wide y {actual}, r3 y {expected}, target 568")
    chin = build["foxChinY"]
    chin_limit = 1056 if row["book"] == "Adventure 7.1" else 1065
    check("fox chin", chin <= chin_limit, f"wide y {chin}, limit {chin_limit}")
    if row["book"] == "Adventure 7.1":
        move = build.get("repairFoxMoveUpPx", 0)
        check("Adventure 7.1 fox lift", move >= 8, f"raised {move} wide px, minimum 8")
    defects = row.get("defects", {})
    bands = defects.get("D1_outer_bands", {}) if isinstance(defects, dict) else {}
    if not isinstance(bands, dict):
        bands = {}
    typical = median_step(result)
    for side in ("left", "right"):
        value = bands.get(f"{side}_band_wide_px")
        if not isinstance(value, dict):
            continue
        band = value["x"]
        seam = band[1] if side == "left" else band[0]
        measure_band = (max(0, band[1] - 100), band[1]) if side == "left" else (band[0], min(WIDTH, band[0] + 100))
        band_energy, next_energy, ratio = band_ratio(result, measure_band, seam)
        step = seam_step(result, seam)
        report["bands"][side] = {"ratio": round(ratio, 3), "seamStep": round(step, 3), "medianStep": round(typical, 3)}
        check(side + " band detail", ratio >= 0.8, f"edge energy ratio {ratio:.3f}, limit 0.8")
        check(side + " seam", typical <= 0 or step <= typical * 3, f"step {step:.3f}, picture median {typical:.3f}")
    top = bands.get("top_sky_wide_px")
    if isinstance(top, dict):
        y0, y1 = top["y"]
        top_energy = edge_mean(result, 0, WIDTH, y0, y1)
        next_energy = edge_mean(result, 0, WIDTH, y1 + 30, min(HEIGHT, y1 + 30 + (y1 - y0)))
        ratio = top_energy / next_energy if next_energy else 0.0
        step = seam_step(result, y1, "y", 0, WIDTH)
        report["bands"]["top"] = {"ratio": round(ratio, 3), "seamStep": round(step, 3)}
        check("top sky detail", ratio >= 0.8, f"edge energy ratio {ratio:.3f}, limit 0.8")
        check("top sky seam", step <= max(12.0, typical * 3), f"step {step:.3f}, picture median {typical:.3f}")
    for side in ("left", "right"):
        mirror = mirror_report(result, side)
        report["mirror"][side] = mirror
        check(side + " mirror", mirror["pass"], f"best axis {mirror['axis']}, score {mirror['best']:.3f}, median {mirror['median']:.3f}, ratio {mirror['ratio']:.3f}")
    alpha = Image.open(build["foxAlpha"]).convert("L")
    dark = dark_ring_count(result, alpha)
    report["darkPixelsOutsideFox"] = dark
    check("fox matte dark ring", dark == 0, f"{dark} pixels darker than 40 within 6 px outside the fox matte")
    report["failures"] = failures
    report["result"] = "PASS" if failures == 0 else "FAIL"
    report_path = os.environ.get("COVER_LAYER_REPORT")
    if report_path:
        Path(report_path).write_text(json.dumps(report, indent=2) + "\n")
    print("RESULT: " + report["result"])
    return 0 if failures == 0 else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
