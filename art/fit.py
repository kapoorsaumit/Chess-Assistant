"""Makes the flat pictures fill a square: python art/fit.py png_dir assets/pieces"""
import sys
from pathlib import Path

from PIL import Image

HEIGHT = dict(p=.70, n=.84, b=.88, r=.78, q=.93, k=.96)
src, out = Path(sys.argv[1]), Path(sys.argv[2])
for f in sorted(src.glob("??.png")):
    im = Image.open(f).convert("RGBA")
    im = im.crop(im.getchannel("A").point(lambda a: 255 * (a > 20)).getbbox())
    h = round(224 * HEIGHT[f.stem[1]])
    w = min(212, round(im.width * h / im.height * (1.12 if f.stem[1] in "qkb" else 1)))
    im = im.resize((w, h), Image.LANCZOS)
    c = Image.new("RGBA", (224, 224))
    c.paste(im, ((224 - w) // 2, 224 - h - 4))
    c.save(out / f"{f.stem}.webp", quality=88, method=6)
