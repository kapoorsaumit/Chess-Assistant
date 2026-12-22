"""Joins the rendered frames into the README animation, with captions below the board.

    python art/assemble.py frames_dir font.ttf
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

src, assets = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / "assets"
font = ImageFont.truetype(sys.argv[2], 30)
BAR = 76
frames, times = [], []
for key, sec, caption in json.loads((src / "timing.json").read_text()):
    shot = Image.open(src / f"{key}.png").convert("RGB")
    im = Image.new("RGB", (shot.width, shot.height + BAR), (20, 14, 11))
    im.paste(shot)
    learner = caption.startswith(("“Can I", "“Wait"))
    d = ImageDraw.Draw(im)
    d.text((im.width / 2, shot.height + BAR / 2), caption, font=font, anchor="mm",
           fill=(245, 236, 220) if learner else (255, 158, 128))
    frames.append(im)
    times.append(int(sec * 1000))
frames[0].save(assets / "hero-animated.webp", save_all=True, append_images=frames[1:], duration=times, loop=0, quality=80, method=6)
frames[times.index(1200)].save(assets / "hero.webp", quality=88, method=6)
print(len(frames), "frames", sum(times) / 1000, "s")
