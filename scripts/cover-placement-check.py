#!/usr/bin/env python3
"""The placement check of the cover re-render request (2026-11-28).

The request folder holds no script, so this file tests the rule of the
`placement_check` block of `requests.json`:

    python3 -I scripts/cover-placement-check.py <requests.json> <row id> <picture> <measurements.json>

The picture is 1920 x 1280 px. The title banner of the front cover covers
x 960 to 1920 and y 0 to 512. The rule is:

  - the top of every head, face, and staff crystal is at y 560 or more;
  - the sword tip is at y 560 or more;
  - the head top is between y 525 and y 575 and the feet are at about y 1067;
  - no part of the heroes or of the fox is inside the banner zone.

The measurements come from a vision judge that reads the picture. The
script is the rule test: it takes the numbers of the judge and checks them
against the rule, and it reads the size of the picture from the file. The
judge writes the measurements file:

    {"heroes": [{"name": "boy", "head_top_y": 540, "sword_tip_y": 600,
                 "staff_crystal_top_y": null, "feet_y": 1060},
                {"name": "girl", "head_top_y": 545, "sword_tip_y": null,
                 "staff_crystal_top_y": 575, "feet_y": 1065}],
     "fox": {"name": "fox", "head_top_y": 880},
     "anything_in_banner_zone": false}

Every check prints one line. The exit code is 0 when the picture passes and
1 when it fails.
"""

import json
import sys

FEET_TOLERANCE = 60


def die(message):
    print("FAIL: " + message)
    return 1



try:
    from PIL import Image
except ImportError:  # the size check needs PIL, the rest does not
    Image = None


def mean_abs_difference(source_path, result_path, place):
    """The mean absolute difference over the area of the old picture, 0 to 255."""
    with Image.open(source_path) as source:
        picture = source.convert("RGB")
        if place.get("crop"):
            scaled = picture.crop((0, 0, place["width"], place["height"]))
        else:
            scaled = picture.resize((place["width"], place["height"]), Image.LANCZOS)
        old = list(scaled.getdata())
    with Image.open(result_path) as result:
        area = result.convert("RGB").crop(
            (place["x"], place["y"], place["x"] + place["width"], place["y"] + place["height"])
        )
        new = list(area.getdata())
    if not old or len(old) != len(new):
        return 255.0
    total = 0
    count = 0
    for a, b in zip(old, new):
        total += abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2])
        count += 3
    return total / count if count else 255.0


def headroom(argv):
    """The check of the cover headroom request of 2026-11-28."""
    if len(argv) != 5:
        print(__doc__)
        return 2
    requests_path, row_id, picture_path, measurements_path = argv[1:]
    try:
        with open(requests_path, "r", encoding="utf-8") as handle:
            spec = json.load(handle)
    except OSError as error:
        print("FAIL: cannot read the request file: " + str(error))
        return 1
    row = next((r for r in spec.get("rows", []) if r.get("id") == row_id), None)
    if row is None:
        print("FAIL: no row " + row_id + " in the request file")
        return 1
    try:
        with open(measurements_path, "r", encoding="utf-8") as handle:
            measurements = json.load(handle)
    except OSError as error:
        print("FAIL: cannot read the measurements file: " + str(error))
        return 1

    rule = spec["rule"]
    checks = row["machineChecks"]
    failures = 0

    width, height = checks["size_px"]
    if Image is None:
        print("FAIL: PIL is not available, the size check cannot run")
        return 1
    with Image.open(picture_path) as picture:
        size = picture.size
        mode = picture.mode
    if size != (width, height):
        failures += 1
        print("FAIL size: the picture is " + str(size[0]) + "x" + str(size[1]) + " px, the rule asks for "
              + str(width) + "x" + str(height) + " px")
    else:
        print("PASS size: " + str(width) + "x" + str(height) + " px")
    if mode not in ("RGB", "RGBA", "L"):
        failures += 1
        print("FAIL mode: the picture is " + mode + ", the rule asks for RGB")
    else:
        print("PASS mode: " + mode)

    head_target = rule["head_target_wide_y"]
    head_rule = rule["head_rule_wide_y"]
    geometry = measurements.get("head_top_from_geometry") or {}
    # The head top of the picture is exact: the old picture is scaled and placed, so the head top
    # of the source lands at a known row. The judge reads the same row from the picture, with a
    # reading error of about 40 px on a full-size picture.
    for name in ("boy", "girl"):
        exact = geometry.get(name)
        if exact is None:
            failures += 1
            print("FAIL " + name + ": no geometric head top")
            continue
        # The D formula of the request rounds the sky up, so the head top lands within 1 px
        # of the target.
        if exact < head_target - 1:
            failures += 1
            print("FAIL " + name + ": the head top is y " + ("%.1f" % exact)
                  + ", the target is " + str(head_target))
        else:
            print("PASS " + name + ": the head top is y " + ("%.1f" % exact)
                  + ", the target is " + str(head_target))
    for name in ("boy_head_top_y", "girl_head_top_y"):
        value = measurements.get(name)
        if value is None:
            failures += 1
            print("FAIL " + name.replace("_y", "") + ": the judge gave no head top")
            continue
        if value < head_rule:
            failures += 1
            print("FAIL " + name.replace("_y", "") + ": the judge read the head top at y " + str(value)
                  + ", the rule line is " + str(head_rule))
        else:
            print("PASS " + name.replace("_y", "") + ": the judge read the head top at y " + str(value)
                  + ", the rule line is " + str(head_rule))

    chin = measurements.get("fox_chin_y")
    fox_limit = rule["fox_head_bottom_max_wide_y"]
    if chin is None:
        failures += 1
        print("FAIL fox: the judge gave no chin")
    elif chin > fox_limit:
        failures += 1
        print("FAIL fox: the chin is at y " + str(chin) + ", the limit is " + str(fox_limit))
    else:
        print("PASS fox: the chin is at y " + str(chin) + ", the limit is " + str(fox_limit))

    if measurements.get("anything_in_banner_zone"):
        failures += 1
        print("FAIL banner zone: the judge saw a hero part inside the banner zone")
    else:
        print("PASS banner zone: the judge saw no hero part inside the banner zone")

    place = checks["unchanged_area"]["old_picture_placed_at"]
    scale = place["scale"]
    if row["operation"] == "crop":
        area = {"x": 0, "y": row["sky_extension_D_wide_px"], "width": width,
                "height": height - row["sky_extension_D_wide_px"], "crop": True}
    else:
        area = {"x": place["x"], "y": place["y"], "width": round(width * scale),
                "height": round(height * scale)}
    source_path = requests_path.replace("/requests.json", "/" + row["source"])
    diff = mean_abs_difference(source_path, picture_path, area)
    limit = checks["unchanged_area"]["max_mean_abs_diff_0_255"]
    if diff > limit:
        failures += 1
        print("FAIL old picture: the mean absolute difference over the old area is "
              + ("%.3f" % diff) + ", the limit is " + str(limit))
    else:
        print("PASS old picture: the mean absolute difference over the old area is "
              + ("%.3f" % diff) + ", the limit is " + str(limit))

    feet = measurements.get("feet_y")
    if feet is None:
        failures += 1
        print("FAIL feet: the judge gave no feet")
    elif feet >= height:
        failures += 1
        print("FAIL feet: the feet are at y " + str(feet) + ", the picture is " + str(height) + " px")
    else:
        print("PASS feet: the feet are at y " + str(feet) + ", the picture is " + str(height) + " px")

    if failures:
        print("RESULT: FAIL, " + str(failures) + " failed check(s)")
        return 1
    print("RESULT: PASS")
    return 0


def main(argv):
    if argv[1:2] == ["--headroom"]:
        return headroom([argv[0]] + argv[2:])
    if len(argv) != 5:
        print(__doc__)
        return 2
    requests_path, row_id, picture_path, measurements_path = argv[1:]
    try:
        with open(requests_path, "r", encoding="utf-8") as handle:
            spec = json.load(handle)
    except OSError as error:
        print("FAIL: cannot read the request file: " + str(error))
        return 1
    rows = spec.get("requests", [])
    row = next((r for r in rows if r.get("id") == row_id), None)
    if row is None:
        print("FAIL: no row " + row_id + " in the request file")
        return 1
    rule = row["placement_check"]
    try:
        with open(measurements_path, "r", encoding="utf-8") as handle:
            measurements = json.load(handle)
    except OSError as error:
        print("FAIL: cannot read the measurements file: " + str(error))
        return 1

    failures = 0
    width, height = rule["image_px"]
    try:
        from PIL import Image

        with Image.open(picture_path) as picture:
            size = picture.size
    except Exception as error:  # noqa: BLE001 - the message is the check
        return die("cannot read the picture: " + str(error))
    if size != (width, height):
        failures += 1
        print("FAIL size: the picture is " + str(size[0]) + "x" + str(size[1])
              + " px, the rule asks for " + str(width) + "x" + str(height) + " px")
    else:
        print("PASS size: " + str(width) + "x" + str(height) + " px")

    keep_clear = rule["keep_clear_above_y"]
    banner = rule["banner_zone_px"]
    banner_bottom = banner["y"][1]
    head_low, head_high = rule["hero_head_top_y"]
    feet_target = rule["hero_feet_y"]
    band_low = max(head_low, keep_clear)
    band_high = head_high
    print("RULE: the head top must be at once in " + str(head_low) + " to " + str(head_high)
          + " and at " + str(keep_clear) + " or more, so it must be "
          + str(band_low) + " to " + str(band_high))

    heroes = measurements.get("heroes") or []
    fox = measurements.get("fox")
    if not heroes:
        failures += 1
        print("FAIL heroes: the measurements hold no hero")
    for hero in heroes:
        name = hero.get("name", "hero")
        head = hero.get("head_top_y")
        if head is None:
            failures += 1
            print("FAIL " + name + ": the judge gave no head top")
            continue
        if head < keep_clear:
            failures += 1
            print("FAIL " + name + ": the head top is y " + str(head)
                  + ", it must be " + str(keep_clear) + " or more")
        else:
            print("PASS " + name + ": the head top is y " + str(head)
                  + ", the limit is " + str(keep_clear))
        if head < head_low or head > head_high:
            failures += 1
            print("FAIL " + name + ": the head top is y " + str(head)
                  + ", the rule asks for " + str(head_low) + " to " + str(head_high))
        else:
            print("PASS " + name + ": the head top is y " + str(head)
                  + ", the rule asks for " + str(head_low) + " to " + str(head_high))
        feet = hero.get("feet_y")
        if feet is None:
            failures += 1
            print("FAIL " + name + ": the judge gave no feet")
        elif abs(feet - feet_target) > FEET_TOLERANCE:
            failures += 1
            print("FAIL " + name + ": the feet are at y " + str(feet)
                  + ", the rule asks for about " + str(feet_target))
        else:
            print("PASS " + name + ": the feet are at y " + str(feet)
                  + ", the rule asks for about " + str(feet_target))
        for part in ("sword_tip_y", "staff_crystal_top_y"):
            value = hero.get(part)
            if value is None:
                continue
            if value < keep_clear:
                failures += 1
                print("FAIL " + name + ": the " + part.replace("_y", "")
                      + " is at y " + str(value) + ", it must be " + str(keep_clear) + " or more")
            else:
                print("PASS " + name + ": the " + part.replace("_y", "")
                      + " is at y " + str(value) + ", the limit is " + str(keep_clear))

    if fox:
        head = fox.get("head_top_y")
        if head is not None:
            if head < banner_bottom:
                failures += 1
                print("FAIL fox: the head top is y " + str(head)
                      + ", it is inside the banner zone that ends at y " + str(banner_bottom))
            else:
                print("PASS fox: the head top is y " + str(head)
                      + ", it is below the banner zone that ends at y " + str(banner_bottom))

    if measurements.get("anything_in_banner_zone"):
        failures += 1
        print("FAIL banner zone: the judge saw a hero part inside the banner zone")
    else:
        print("PASS banner zone: the judge saw no hero part inside the banner zone")

    if failures:
        print("RESULT: FAIL, " + str(failures) + " failed check(s)")
        return 1
    print("RESULT: PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
