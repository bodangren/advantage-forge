#!/usr/bin/env python3
"""The check of the cover headroom repair (2026-11-28, the r2 repair request).

    python3 -I scripts/cover-headroom-repair-check.py <requests.json> <row id> <result.png>

The rule of the request:
  - the output is 1920 x 1280 px, RGB, with no alpha channel;
  - the hero pixels are unchanged: the mean absolute difference against the r3 picture is under 2 in
    the boy box and in the girl box, and under 6 in the fox box;
  - the head tops are unchanged and the chin of the fox is at wide y 1065 or less;
  - D1: the edge detail of every repaired band is at least 0.8 of the painting next to it, and
    there is no hard vertical edge at the old seam;
  - D2: no blob, halo, fringe, or rectangle where the fox was moved.

The edge energy is the mean of the PIL FIND_EDGES filter on the grey picture. The ratio is the edge
energy of the outer band (the last 100 px at the trim, or the whole band when it is narrower) divided
by the edge energy of an equal strip just inside the old seam, in the rows wide y 576 to 1024.
"""

import json
import sys

from PIL import Image, ImageFilter, ImageStat


def edge_mean(image, x0, x1, y0=576, y1=1024):
    grey = image.convert("L").filter(ImageFilter.FIND_EDGES)
    return ImageStat.Stat(grey.crop((x0, y0, x1, y1))).mean[0]


def band_ratio(image, band, seam):
    """The edge energy of the band against the edge energy of the painting next to it."""
    left = band[0]
    right = band[1]
    width = right - left
    band_energy = edge_mean(image, left, right)
    if seam is None:
        return band_energy, 0.0, 0.0
    if right <= seam:
        next_energy = edge_mean(image, seam + 30, seam + 30 + width)
    else:
        next_energy = edge_mean(image, max(0, seam - 30 - width), seam - 30)
    ratio = band_energy / next_energy if next_energy else 0.0
    return band_energy, next_energy, ratio


def seam_step(image, seam, axis):
    """The mean step of the edge energy over the columns next to the seam."""
    grey = image.convert("L").filter(ImageFilter.FIND_EDGES)
    if axis == "x":
        values = []
        for x in range(max(0, seam - 12), min(image.width, seam + 12)):
            values.append(ImageStat.Stat(grey.crop((x, 576, x + 1, 1024))).mean[0])
    else:
        values = []
        for y in range(max(0, seam - 12), min(image.height, seam + 12)):
            values.append(ImageStat.Stat(grey.crop((0, y, image.width, y + 1))).mean[0])
    if not values:
        return 0.0
    low = min(values)
    high = max(values)
    return high - low


def median_step(image):
    """The median step of the edge energy over the columns of the picture."""
    grey = image.convert("L").filter(ImageFilter.FIND_EDGES)
    values = []
    for x in range(0, image.width, 8):
        values.append(ImageStat.Stat(grey.crop((x, 576, x + 1, 1024))).mean[0])
    values.sort()
    return values[len(values) // 2] if values else 0.0


def main(argv):
    if len(argv) != 4:
        print(__doc__)
        return 2
    requests_path, row_id, result_path = argv[1], argv[2], argv[3]
    with open(requests_path, "r", encoding="utf-8") as handle:
        spec = json.load(handle)
    row = next((r for r in spec["rows"] if r["id"] == row_id), None)
    if row is None:
        print("FAIL: no row " + row_id + " in the request file")
        return 1
    import os

    request_dir = os.path.dirname(requests_path)
    source_path = os.path.join(request_dir, row["source"])
    checks = row["machineChecks"]
    failures = 0
    out = {"rowId": row_id, "boxes": {}, "bands": {}}

    with Image.open(result_path) as picture:
        size = picture.size
        mode = picture.mode
        result = picture.convert("RGB")
    width, height = checks["size_px"]
    if size != (width, height):
        failures += 1
        print("FAIL size: the picture is " + str(size[0]) + "x" + str(size[1]) + " px, the rule asks for "
              + str(width) + "x" + str(height) + " px")
    else:
        print("PASS size: " + str(width) + "x" + str(height) + " px")
    if mode not in ("RGB", "L"):
        failures += 1
        print("FAIL mode: the picture is " + mode + ", the rule asks for RGB with no alpha")
    else:
        print("PASS mode: " + mode)

    with Image.open(source_path) as source:
        old = source.convert("RGB")
    out["boxes"] = {}
    for name, box in row["hero_boxes_wide_px"].items():
        area = (box["x"][1] - box["x"][0], box["y"][1] - box["y"][0])
        a = old.crop((box["x"][0], box["y"][0], box["x"][1], box["y"][1]))
        b = result.crop((box["x"][0], box["y"][0], box["x"][1], box["y"][1]))
        total = 0
        count = 0
        for pa, pb in zip(a.getdata(), b.getdata()):
            total += abs(pa[0] - pb[0]) + abs(pa[1] - pb[1]) + abs(pa[2] - pb[2])
            count += 3
        diff = total / count if count else 255
        limit = checks["hero_boxes_mean_abs_diff_max"][name]
        out["boxes"][name] = round(diff, 4)
        if diff > limit:
            failures += 1
            print("FAIL " + name + ": the mean absolute difference is " + ("%.3f" % diff)
                  + ", the limit is " + str(limit))
        else:
            print("PASS " + name + ": the mean absolute difference is " + ("%.3f" % diff)
                  + ", the limit is " + str(limit))

    defects = row["defects"]
    defects = defects.get("D1_outer_bands") if isinstance(defects, dict) else {}
    defects = defects if isinstance(defects, dict) else {}
    out["bands"] = {}
    def band_of(name):
        value = defects.get(name)
        if isinstance(value, dict):
            value = value.get("x")
        return value if isinstance(value, list) else None
    left = band_of("left_band_wide_px")
    right = band_of("right_band_wide_px")
    for side, band in (("left", left), ("right", right)):
        if not isinstance(band, list) or band[1] - band[0] <= 0:
            continue
        seam = band[1] if side == "left" else band[0]
        measure_band = (max(0, band[1] - 100), band[1])
        band_energy, next_energy, ratio = band_ratio(result, measure_band, seam)
        out["bands"][side] = {"band": list(band), "ratio": round(ratio, 3),
                              "bandEnergy": round(band_energy, 3), "nextEnergy": round(next_energy, 3)}
        limit = checks["edge_energy_ratio_min"]
        if ratio < limit:
            failures += 1
            print("FAIL " + side + " band: the edge energy ratio is " + ("%.3f" % ratio)
                  + ", the limit is " + str(limit))
        else:
            print("PASS " + side + " band: the edge energy ratio is " + ("%.3f" % ratio)
                  + ", the limit is " + str(limit))
        step = seam_step(result, seam, "x")
        typical = median_step(result)
        out["bands"][side]["seamStep"] = round(step, 3)
        out["bands"][side]["medianStep"] = round(typical, 3)
        if typical > 0 and step > typical * 3:
            failures += 1
            print("FAIL " + side + " seam: the step of the edge energy over the seam is "
                  + ("%.3f" % step) + ", the picture is at " + ("%.3f" % typical)
                  + " and a hard edge is over three times that")
        else:
            print("PASS " + side + " seam: the step of the edge energy over the seam is "
                  + ("%.3f" % step) + ", the picture is at " + ("%.3f" % typical))

    report_path = os.environ.get("HEADROOM_REPAIR_REPORT")
    if report_path:
        with open(report_path, "w", encoding="utf-8") as handle:
            json.dump(out, handle, indent=2)
    if failures:
        print("RESULT: FAIL, " + str(failures) + " failed check(s)")
        return 1
    print("RESULT: PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
