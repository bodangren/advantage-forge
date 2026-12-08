#!/usr/bin/env python3
"""Review cards for an independent reviewer: one PNG per asset.

Row 1: the mockup (the reference panel of out/<name>/render.png) and the four turnaround views.
An asset without a mockup shows a dark "no mockup" panel in the mockup slot and the whole sheet
as the views.
Row 2: the 8-direction sprite preview at 128 px, and the three-quarter row of one motion strip
(sit, then walk, swim, fly, hop, idle, or the first strip found; strips older than the GLB are skipped).
An asset with a `sit` clip has a sitting mockup and a standing rest pose; the card shows the sit.
An asset whose mockup shows an action (owner decision of 2026-10-08) names the matching clip with
`<name>=<clip>`, for example `squirrel=run`; the card shows that strip.

Usage: python3 scripts/review-cards.py <out-dir> <name>[=<clip>] [<name>[=<clip>] ...] [--pack <id>]
Run `./forge all <name>` first, so the render, the sprites, and the strips are the final ones.

--pack <id> reads the asset folders of a source pack (docs/pack-layout.md): <pack output folder>/<name>.
The card output folder stays the given <out-dir>. The paths come from `./forge pack-paths`;
FORGE_PACK reaches the resolver through the environment.
"""
import argparse
import json
import os
import subprocess
import sys

from PIL import Image, ImageDraw

H = 360  # the height of one view panel
GAP = 4  # the gap between the panels of the render sheet
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_ROOT = os.path.join(ROOT, 'out')  # the output folder of the pack; main() sets the pack value
PACK_FLAG = ''  # ' --pack <id>' for a pack the user named, for the hint texts


def pack_paths(pack_id: str | None) -> dict:
    """The paths of the source pack, from `./forge pack-paths`. The option goes through only when it is given."""
    command = [os.path.join(ROOT, 'forge'), 'pack-paths'] + ([] if pack_id is None else [f'--pack={pack_id}'])
    run = subprocess.run(command, cwd=ROOT, capture_output=True, text=True)
    if run.returncode == 0:
        try:
            return json.loads(run.stdout)
        except ValueError:
            pass
    sys.stderr.write(run.stdout if run.returncode == 0 else run.stderr)
    sys.exit(1)


def views_height(name: str) -> int | None:
    """The height of the view rows of the render sheet, or None when it cannot be read."""
    view_dir = f'{OUT_ROOT}/{name}/views'
    if not os.path.isdir(view_dir):
        return None
    views = sorted(f for f in os.listdir(view_dir) if f.endswith('.png'))
    if not views:
        return None
    with Image.open(os.path.join(view_dir, views[0])) as first:
        size = first.width
    cols = min(4, len(views))
    rows = -(-len(views) // cols)
    return rows * size + (rows - 1) * GAP


def no_mockup_panel() -> Image.Image:
    """A dark panel for the mockup slot of an asset without a reference image."""
    panel = Image.new('RGB', (H, H), (30, 30, 34))
    draw = ImageDraw.Draw(panel)
    box = draw.textbbox((0, 0), 'no mockup')
    draw.text(
        ((H - (box[2] - box[0])) // 2, (H - (box[3] - box[1])) // 2),
        'no mockup',
        fill=(235, 235, 235),
    )
    return panel


def card(name: str, out_dir: str, pose_clip: str | None = None) -> str:
    render = Image.open(f'{OUT_ROOT}/{name}/render.png').convert('RGB')
    w, h = render.size
    rows = views_height(name)
    if rows is not None and h <= rows:
        # The sheet holds no reference row, so the whole sheet is the views.
        views = render
        ref = no_mockup_panel()
    else:
        views = render.crop((0, h // 2, w, h))
        ref = render.crop((w * 3 // 8, 0, w * 5 // 8, h // 2))
        ref = ref.resize((H, H))
    views = views.resize((int(views.width * H / views.height), H))
    row1 = Image.new('RGB', (H + views.width, H), (30, 30, 34))
    row1.paste(ref, (0, 0))
    row1.paste(views, (H, 0))

    sprites = Image.open(f'{OUT_ROOT}/{name}/sprites/preview.png').convert('RGB')
    sprites = sprites.resize((int(sprites.width * 300 / sprites.height), 300))
    clip = None
    anim_dir = f'{OUT_ROOT}/{name}/anim'
    strips = sorted(f for f in os.listdir(anim_dir) if f.endswith('.png')) if os.path.isdir(anim_dir) else []
    # Only strips from the current build: a strip older than the GLB is left over from an earlier clip set.
    glb = f'{OUT_ROOT}/{name}/{name}.glb'
    if os.path.exists(glb):
        built = os.path.getmtime(glb) - 600
        if strips and not any(os.path.getmtime(f'{anim_dir}/{f}') >= built for f in strips):
            # A `--fast` build after `forge all` replaces the final GLB and the views (vertex colors).
            print(f'warning: {name}: every clip strip is older than the GLB; run ./forge all {name}{PACK_FLAG} again', file=sys.stderr)
        strips = [f for f in strips if os.path.getmtime(f'{anim_dir}/{f}') >= built]
    if pose_clip and f'{pose_clip}.png' not in strips:
        sys.exit(f'{name}: no current strip for the clip {pose_clip}; run ./forge all {name}{PACK_FLAG}')
    for c in ((pose_clip,) if pose_clip else ('sit', 'walk', 'swim', 'fly', 'hop', 'idle')):
        if f'{c}.png' in strips:
            clip = c
            break
    if clip is None and strips:
        clip = strips[0][:-4]
    row2_w = row1.width
    row2 = Image.new('RGB', (row2_w, 300), (30, 30, 34))
    row2.paste(sprites, (0, 0))
    if clip:
        strip = Image.open(f'{anim_dir}/{clip}.png').convert('RGB')
        strip = strip.crop((0, 0, strip.width, strip.height // 2))
        room = row2_w - sprites.width
        strip = strip.resize((room, int(strip.height * room / strip.width)))
        row2.paste(strip, (sprites.width, (300 - strip.height) // 2))

    out = Image.new('RGB', (row1.width, H + 300 + 28), (20, 20, 22))
    ImageDraw.Draw(out).text((8, 8), f'{name}   (row 2: sprites 128 px, clip: {clip or "none"})', fill=(235, 235, 235))
    out.paste(row1, (0, 28))
    out.paste(row2, (0, 28 + H))
    path = os.path.join(out_dir, f'{name}.png')
    out.save(path)
    return path


def main() -> None:
    global OUT_ROOT, PACK_FLAG
    ap = argparse.ArgumentParser(usage='python3 scripts/review-cards.py <out-dir> <name>[=<clip>]... [--pack <id>]')
    ap.add_argument('out_dir')
    ap.add_argument('names', nargs='+')
    ap.add_argument('--pack', default=None)
    a = ap.parse_args()
    out_dir, names = a.out_dir, a.names
    paths = pack_paths(a.pack)
    OUT_ROOT = os.path.join(ROOT, paths['outDir'])
    # The hint names the pack of this run: the option, or the pack of FORGE_PACK, or nothing for the default.
    PACK_FLAG = f' --pack {a.pack}' if a.pack is not None else ('' if paths['isDefault'] else f" --pack {paths['id']}")
    os.makedirs(out_dir, exist_ok=True)
    for n in names:
        name, _, clip = n.partition('=')
        print(card(name, out_dir, clip or None))


if __name__ == '__main__':
    main()
