#!/usr/bin/env python3
"""Build the r3 cover layers with local mattes and one background plate per book.

    /tmp/opencode/cover-matte-venv/bin/python -I scripts/cover-layers-r3.py matte "Quest 5"
    /tmp/opencode/cover-matte-venv/bin/python -I scripts/cover-layers-r3.py guide "Quest 5"
    /tmp/opencode/cover-matte-venv/bin/python -I scripts/cover-layers-r3.py compose "Quest 5"
    /tmp/opencode/cover-matte-venv/bin/python -I scripts/cover-layers-r3.py proof "Quest 5"

The matte method is rembg u2net on each character crop. Small components are removed.
Holes are filled. A 1 px Gaussian edge gives the final alpha matte.
"""

import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from rembg import new_session, remove
from scipy import ndimage

ROOT = Path("/home/daniebo/Desktop/advantage-forge")
R3 = Path("/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-r3-2026-11-29")
R2 = Path("/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-r2-2026-11-28")
HEADROOM = Path("/home/daniebo/Desktop/handoff/levels-5-9-cover-art-headroom-2026-11-28")
WORK = ROOT / "out/primary-covers/headroom-r3"
WIDTH = 1920
HEIGHT = 1280
SESSION = None
MATTE_MODEL = "u2net"


def load_rows(book):
    repair = json.loads((R2 / "requests.json").read_text())
    headroom = json.loads((HEADROOM / "requests.json").read_text())
    row = next(row for row in repair["rows"] if row["book"] == book)
    head = next(row for row in headroom["rows"] if row["book"] == book)
    return row, head


def placement(head):
    if head["operation"] == "crop":
        sky = head["sky_extension_D_wide_px"]
        return {"x": 0, "y": sky, "scale": 1.0, "width": WIDTH, "height": HEIGHT - sky}
    place = head["machineChecks"]["unchanged_area"]["old_picture_placed_at"]
    return {
        "x": place["x"],
        "y": place["y"],
        "scale": place["scale"],
        "width": round(WIDTH * place["scale"]),
        "height": round(HEIGHT * place["scale"]),
    }


def source_path(book):
    return R3 / "references" / f"PA-{book.replace(' ', '-')}-wide-r3.png"


def approved_path(book):
    return R2 / "references" / f"PA-{book.replace(' ', '-')}-first-approved.png"


def book_dir(row):
    path = WORK / row["id"]
    path.mkdir(parents=True, exist_ok=True)
    return path


def alpha_path(row, name):
    return book_dir(row) / f"{row['id']}-alpha-{name}.png"


def layer_path(row, name):
    return book_dir(row) / f"{row['id']}-layer-{name}.png"


def get_session():
    global SESSION
    if SESSION is None:
        SESSION = new_session(MATTE_MODEL)
    return SESSION


def clean_components(binary, min_area=40):
    labels, count = ndimage.label(binary)
    if count == 0:
        return binary
    sizes = np.bincount(labels.ravel())
    keep = np.zeros(count + 1, dtype=bool)
    keep[1:] = sizes[1:] >= min_area
    return keep[labels]


def make_matte(image, box, name):
    pad = 28
    x0 = max(0, box["x"][0] - pad)
    y0 = max(0, box["y"][0] - pad)
    x1 = min(WIDTH, box["x"][1] + pad)
    y1 = min(HEIGHT, box["y"][1] + pad)
    crop = image.crop((x0, y0, x1, y1)).convert("RGB")
    cut = remove(crop, session=get_session(), alpha_matting=False, post_process_mask=True)
    alpha = np.asarray(cut.getchannel("A"), dtype=np.uint8)
    binary = ndimage.binary_fill_holes(alpha > 24)
    binary = clean_components(binary)
    if name == "fox":
        binary = ndimage.binary_erosion(binary, iterations=2)
    soft = np.asarray(
        Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(1.0)), dtype=np.uint8
    )
    matte = np.where(binary, soft, 0).astype(np.uint8)
    core = ndimage.binary_erosion(binary, iterations=1)
    matte[core] = np.maximum(matte[core], 250)
    full = np.zeros((HEIGHT, WIDTH), dtype=np.uint8)
    full[y0:y1, x0:x1] = matte
    return full, {"crop": [x0, y0, x1, y1], "pixels": int((full > 32).sum())}


def shifted(mask, dx=0, dy=0):
    out = np.zeros_like(mask)
    x0 = max(0, dx)
    y0 = max(0, dy)
    x1 = min(WIDTH, WIDTH + dx)
    y1 = min(HEIGHT, HEIGHT + dy)
    if x1 <= x0 or y1 <= y0:
        return out
    out[y0:y1, x0:x1] = mask[y0 - dy : y1 - dy, x0 - dx : x1 - dx]
    return out


def command_matte(book):
    row, head = load_rows(book)
    image = Image.open(source_path(book)).convert("RGB")
    report = {"book": book, "method": f"rembg {MATTE_MODEL} crop; hole fill; 1 px feather", "mattes": {}}
    for name in ("boy", "girl", "fox"):
        matte, info = make_matte(image, row["hero_boxes_wide_px"][name], name)
        Image.fromarray(matte).save(alpha_path(row, name))
        rgba = np.dstack([np.asarray(image), matte])
        Image.fromarray(rgba, "RGBA").save(layer_path(row, name))
        info["top"] = int(np.where(matte > 32)[0].min())
        info["bottom"] = int(np.where(matte > 32)[0].max())
        report["mattes"][name] = info
        print(f"{row['id']}: {name} matte {info['pixels']} px, top y {info['top']}")
    (book_dir(row) / "matte-report.json").write_text(json.dumps(report, indent=2) + "\n")


def load_mattes(row):
    return {
        name: np.asarray(Image.open(alpha_path(row, name)).convert("L"), dtype=np.uint8)
        for name in ("boy", "girl", "fox")
    }


def inpaint(image, mask):
    array = np.asarray(image.convert("RGB"))
    binary = ((mask > 32) * 255).astype(np.uint8)
    filled = cv2.inpaint(array, binary, 7, cv2.INPAINT_NS)
    return Image.fromarray(filled)


def guide_mask(row, head):
    move = int(head.get("fox_move", {}).get("up_px_estimate", 0))
    mask = np.zeros((HEIGHT, WIDTH), dtype=np.uint8)
    expand = {
        "boy": (110, 90, 45, 55),
        "girl": (90, 130, 45, 55),
        "fox": (90, 110, 100, 75),
    }
    for name, (left, right, top, bottom) in expand.items():
        box = row["hero_boxes_wide_px"][name]
        x0 = max(0, box["x"][0] - left)
        y0 = max(0, box["y"][0] - top)
        x1 = min(WIDTH, box["x"][1] + right)
        y1 = min(HEIGHT, box["y"][1] + bottom)
        mask[y0:y1, x0:x1] = 255
        if name == "fox" and move:
            shifted_mask = np.zeros_like(mask)
            shifted_mask[y0 + move : min(HEIGHT, y1 + move), x0:x1] = 255
            mask = np.maximum(mask, shifted_mask)
    return ndimage.maximum_filter(mask, size=9)


def approved_mask(row, head):
    place = placement(head)
    mask = guide_mask(row, head)
    placed = mask[
        place["y"] : place["y"] + place["height"],
        place["x"] : place["x"] + place["width"],
    ]
    return np.asarray(
        Image.fromarray(placed).resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)
    )


def command_guide(book):
    row, head = load_rows(book)
    mattes = load_mattes(row)
    r3_image = Image.open(source_path(book)).convert("RGB")
    approved = Image.open(approved_path(book)).convert("RGB")
    r3_mask = guide_mask(row, head)
    app_mask = approved_mask(row, head)
    r3_guide = inpaint(r3_image, r3_mask)
    app_guide = inpaint(approved, app_mask)
    r3_file = book_dir(row) / f"{row['id']}-guide-r3.png"
    app_file = book_dir(row) / f"{row['id']}-guide-approved.png"
    r3_guide.save(r3_file)
    app_guide.save(app_file)
    print(f"{row['id']}: wrote {r3_file.name} and {app_file.name}")


def rectangle_mask(x0, y0, x1, y1, feather=3):
    mask = np.zeros((HEIGHT, WIDTH), dtype=np.float32)
    mask[y0:y1, x0:x1] = 1
    if feather:
        mask = ndimage.gaussian_filter(mask, sigma=feather)
    return np.clip(mask, 0, 1)


def blend(base, plate, alpha):
    a = alpha[..., None]
    return np.clip(base * (1 - a) + plate * a, 0, 255).astype(np.uint8)


def composite_layer(base, row, name, move_up=0):
    layer = np.asarray(Image.open(layer_path(row, name)).convert("RGBA"), dtype=np.float32)
    if move_up:
        shifted_layer = np.zeros_like(layer)
        shifted_layer[: HEIGHT - move_up] = layer[move_up:]
        layer = shifted_layer
    alpha_array = layer[..., 3].copy()
    rgb = blend(base, layer[..., :3], alpha_array / 255.0)
    return rgb, alpha_array.astype(np.uint8)


def command_compose(book):
    row, head = load_rows(book)
    mattes = load_mattes(row)
    plate_file = book_dir(row) / f"{row['id']}-plate-a1.png"
    if not plate_file.exists():
        raise SystemExit(f"missing plate: {plate_file}")
    r3 = np.asarray(Image.open(source_path(book)).convert("RGB"), dtype=np.uint8)
    plate = np.asarray(
        Image.open(plate_file).convert("RGB").resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS),
        dtype=np.uint8,
    )
    out = r3.copy()
    defects = row.get("defects", {})
    bands = defects.get("D1_outer_bands", {}) if isinstance(defects, dict) else {}
    if not isinstance(bands, dict):
        bands = {}
    region = np.zeros((HEIGHT, WIDTH), dtype=np.float32)
    for key in ("left_band_wide_px", "right_band_wide_px"):
        value = bands.get(key)
        if isinstance(value, dict):
            x0, x1 = value["x"]
            region = np.maximum(region, rectangle_mask(x0, 0, x1, HEIGHT, 1))
    top = bands.get("top_sky_wide_px")
    if isinstance(top, dict):
        y0, y1 = top["y"]
        region = np.maximum(region, rectangle_mask(0, y0, WIDTH, y1, 1))
    source_move = int(head.get("fox_move", {}).get("up_px_estimate", 0))
    old_fox = shifted(mattes["fox"], dy=source_move)
    scar = np.maximum(ndimage.maximum_filter(old_fox, size=17), ndimage.maximum_filter(mattes["fox"], size=9))
    heroes = np.maximum(ndimage.maximum_filter(mattes["boy"], size=7), ndimage.maximum_filter(mattes["girl"], size=7))
    scar[heroes > 32] = 0
    scar_alpha = ndimage.gaussian_filter((scar > 32).astype(np.float32), sigma=2)
    local_scar = np.asarray(inpaint(Image.fromarray(r3), scar), dtype=np.uint8)
    scar_plate = np.clip(plate * 0.05 + local_scar * 0.95, 0, 255).astype(np.uint8)
    out = blend(out, plate, region)
    out = blend(out, scar_plate, scar_alpha)
    move_up = 8 if book == "Adventure 7.1" else 0
    final_fox_alpha = None
    for name in ("fox", "boy", "girl"):
        out, alpha = composite_layer(out, row, name, move_up if name == "fox" else 0)
        if name == "fox":
            final_fox_alpha = alpha
    for name in ("boy", "girl"):
        box = row["hero_boxes_wide_px"][name]
        out[box["y"][0] : box["y"][1], box["x"][0] : box["x"][1]] = r3[
            box["y"][0] : box["y"][1], box["x"][0] : box["x"][1]
        ]
    fox_core = final_fox_alpha > 32
    fox_ring = ndimage.maximum_filter(fox_core, size=13) & ~fox_core
    dark_ring = fox_ring & (np.max(out, axis=2) < 40)
    if dark_ring.any():
        out = cv2.inpaint(out, (dark_ring * 255).astype(np.uint8), 3, cv2.INPAINT_TELEA)
    output = book_dir(row) / f"cover-wide-{book.replace(' ', '-')}-r5-1920x1280.png"
    Image.fromarray(out, "RGB").save(output)
    Image.fromarray(final_fox_alpha).save(book_dir(row) / f"{row['id']}-alpha-fox-final.png")
    report = {
        "book": book,
        "rowId": row["id"],
        "source": str(source_path(book)),
        "plate": str(plate_file),
        "output": str(output),
        "matteMethod": f"rembg {MATTE_MODEL} crop; hole fill; 1 px feather",
        "sourceFoxMoveUpPx": source_move,
        "repairFoxMoveUpPx": move_up,
        "foxChinY": row["fox_chin_now_wide_y"] - move_up,
        "foxAlpha": str(book_dir(row) / f"{row['id']}-alpha-fox-final.png"),
        "headTops": {
            name: row["hero_boxes_wide_px"][name]["y"][0] for name in ("boy", "girl")
        },
    }
    (book_dir(row) / "build.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"{row['id']}: wrote {output}")


def command_proof(book):
    row, _ = load_rows(book)
    result = Image.open(book_dir(row) / f"cover-wide-{book.replace(' ', '-')}-r5-1920x1280.png").convert("RGB")
    proof = book_dir(row) / "proof"
    proof.mkdir(exist_ok=True)
    fox = row["hero_boxes_wide_px"]["fox"]
    crop_box = (
        max(0, fox["x"][0] - 80),
        max(0, fox["y"][0] - 100),
        min(WIDTH, fox["x"][1] + 80),
        min(HEIGHT, fox["y"][1] + 40),
    )
    result.crop(crop_box).save(proof / f"{row['id']}-fox-1x1.png")
    alpha = Image.open(book_dir(row) / f"{row['id']}-alpha-fox-final.png").convert("L")
    layer = np.asarray(Image.open(layer_path(row, "fox")).convert("RGBA"), dtype=np.uint8)
    if row["book"] == "Adventure 7.1":
        moved = np.zeros_like(layer)
        moved[: HEIGHT - 8] = layer[8:]
        layer = moved
    checker = Image.new("RGB", (WIDTH, HEIGHT), "#808080")
    draw = ImageDraw.Draw(checker)
    for y in range(0, HEIGHT, 32):
        for x in range(0, WIDTH, 32):
            if (x // 32 + y // 32) % 2 == 0:
                draw.rectangle((x, y, x + 31, y + 31), fill="#c0c0c0")
    checker.paste(Image.fromarray(layer, "RGBA"), (0, 0), Image.fromarray(layer[..., 3]))
    left = result.crop(crop_box)
    right = checker.crop(crop_box)
    sheet = Image.new("RGB", (left.width, left.height * 2), "white")
    sheet.paste(left, (0, 0))
    sheet.paste(right, (0, left.height))
    sheet.save(proof / f"{row['id']}-matte-edge.png")
    bands = row.get("defects", {}).get("D1_outer_bands", {})
    if isinstance(bands, dict):
        for side in ("left", "right"):
            value = bands.get(f"{side}_band_wide_px")
            if isinstance(value, dict):
                x0, x1 = value["x"]
                result.crop((x0, 0, x1, HEIGHT)).save(proof / f"{row['id']}-{side}-band-1x1.png")
    print(f"{row['id']}: wrote proof crops")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=("matte", "guide", "compose", "proof"))
    parser.add_argument("book")
    args = parser.parse_args()
    {"matte": command_matte, "guide": command_guide, "compose": command_compose, "proof": command_proof}[args.command](args.book)


if __name__ == "__main__":
    main()
