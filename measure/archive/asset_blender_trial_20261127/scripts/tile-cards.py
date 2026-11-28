"""Tile T5 judge cards: mockup row + 4 shared-camera views, one PNG per card.

Usage: python3 tile-cards.py <mockup.jpg> <views-dir> <out.png> <left-label>
Layout mirrors the Hy4 judge cards: row 1 = mockup + front/three-quarter/side/back,
row 2 would be sprites (static props: reuse row 1 views at 128px strip? No:
Hy4 cards show an 8-direction sprite preview; forge already wrote sprites for
arm A. For arm B there are no sprites; fairness demands identical card content,
so both cards show the same 4 views + a 128px downscale legibility strip).
Keep it simple and identical: row 1 mockup + 4 views; row 2 = the 4 views again
at 128 px to test small-size read. Labels show only the random card code.
"""

import sys

from PIL import Image

mockup, views_dir, out_png, _label = sys.argv[1:5]

mock = Image.open(mockup).convert("RGB").resize((512, 512))
views = [Image.open(f"{views_dir}/{v}.png").convert("RGB").resize((512, 512)) for v in ("front", "three-quarter", "side", "back")]
small = [v.resize((128, 128), Image.LANCZOS) for v in views]

card = Image.new("RGB", (512 * 5, 512 + 128), (20, 20, 20))
card.paste(mock, (0, 0))
for i, v in enumerate(views):
    card.paste(v, ((i + 1) * 512, 0))
for i, v in enumerate(small):
    card.paste(v, ((i + 1) * 512, 512))
card.save(out_png)
print(f"CARD-OK {out_png}")
