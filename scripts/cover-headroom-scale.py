#!/usr/bin/env python3
"""The scale of the old cover picture for the headroom build (2026-11-28).

    python3 -I scripts/cover-headroom-scale.py <source> <out> <width> <height> [crop rows]

The old picture of a cover is scaled with the same resampler as the placement check, so the old
area of the result and the old picture of the source match under the check. With the crop rows the
source is cut at the top rows and kept at its own size, which is the crop operation of the
request.
"""

import sys

from PIL import Image


def main(argv):
    if len(argv) not in (5, 6):
        print(__doc__)
        return 2
    source_path, out_path, width, height = argv[1], argv[2], int(argv[3]), int(argv[4])
    crop = int(argv[5]) if len(argv) == 6 else 0
    with Image.open(source_path) as source:
        picture = source.convert("RGB")
        if crop:
            scaled = picture.crop((0, 0, picture.width, crop))
        else:
            scaled = picture.resize((width, height), Image.LANCZOS)
        scaled.save(out_path)
    print("scaled " + source_path + " -> " + out_path)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
