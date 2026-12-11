"""Contact sheet of Whitebrand and available dummy frames, grouped by animation.

    python tools/contact_sheet.py [out.png]

Each row is one animation (idle, stride, quick, ...). Every frame is drawn at its in-game scale
on a shared floor line, with its anchor marked, so size jumps and sliding are easy to spot.
"""
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw

root = Path(__file__).resolve().parent.parent
out = Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'contact-sheet.png'
source = (root / 'src' / 'sprites.ts').read_text(encoding='utf-8')
frames = re.findall(r'"([\w-]+)": \{\s*"x": ([\d.]+),\s*"y": ([\d.]+),\s*"scale": ([\d.]+)', source)

rows: dict[str, list] = {}
for name, x, y, scale in frames:
    rows.setdefault(name.split('-')[0], []).append((name, float(x), float(y), float(scale)))

for group in ('dummy-idle', 'dummy-hit', 'dummy-down'):
    images = sorted((root / 'public' / 'art').glob(f'{group}-*.webp'))
    if images:
        rows[group] = [(image.stem, .5, 480 / 512, 1) for image in images]

cell_w, cell_h, floor = 300, 300, 270
sheet = Image.new('RGB', (cell_w * max(len(r) for r in rows.values()), cell_h * len(rows)), (40, 40, 48))
draw = ImageDraw.Draw(sheet)
for row, (group, items) in enumerate(rows.items()):
    for col, (name, anchor, floor_anchor, scale) in enumerate(items):
        image = Image.open(root / 'public' / 'art' / f'{name}.webp').convert('RGBA')
        size = .55 * scale
        image = image.resize((max(1, round(image.width * size)), max(1, round(image.height * size))))
        left, top = col * cell_w, row * cell_h
        foot_x = left + cell_w // 2
        sheet.paste(image, (foot_x - round(anchor * image.width), top + floor - round(floor_anchor * image.height)), image)
        draw.line([(left, top + floor), (left + cell_w, top + floor)], fill=(255, 200, 0))
        draw.line([(foot_x, top + floor - 8), (foot_x, top + floor + 8)], fill=(255, 60, 60), width=2)
        draw.text((left + 4, top + 4), name, fill=(255, 255, 255))
sheet.save(out)
print(out)
