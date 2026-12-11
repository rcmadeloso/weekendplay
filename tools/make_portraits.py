"""Interim HUD portraits cropped from the existing art. Replace with real portraits when available.
    python tools/make_portraits.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

art = Path(__file__).resolve().parent.parent / 'public' / 'art'


def portrait(source: str, box_of, out: str):
    image = Image.open(art / source).convert('RGBA')
    left, top, size = box_of(image)
    crop = image.crop((left, top, left + size, top + size)).resize((128, 128), Image.LANCZOS)
    tile = Image.new('RGBA', crop.size, (34, 30, 40, 255))
    tile.alpha_composite(crop)
    tile.save(art / out, quality=88)
    print(out, (left, top, size))


def head_box(image):
    pixels = np.asarray(image).astype(float)
    hair = (pixels[:, :, :3].mean(2) > 200) & (np.ptp(pixels[:, :, :3], 2) < 40) & (pixels[:, :, 3] > 128)
    hair[int(image.height * .45):] = False
    ys, xs = np.nonzero(hair)
    cx, cy = np.median(xs), np.percentile(ys, 60)
    size = int(image.height * .3)
    return int(cx - size / 2), max(0, int(cy - size * .4)), size


portrait('idle.webp', head_box, 'portrait-player.webp')
portrait('dummy.webp', lambda image: (image.width // 2 - int(image.width * .45), 0, int(image.width * .9)), 'portrait-dummy.webp')
