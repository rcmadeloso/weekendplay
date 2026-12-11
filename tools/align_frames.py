"""Re-anchor character frames so the head sits at the same spot in every pose.

Run after adding or regenerating frames in public/art:
    python tools/align_frames.py

Reads the current anchors and scales from src/sprites.ts, finds the head in each
frame (the bright white hair), and rewrites each "x" anchor so the head lands
the first neutral pose’s head offset from the anchor. Scales are left as they are.
Prints how far each head moved so choreography offsets can absorb the change.
"""
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parent.parent
sprites_ts = root / 'src' / 'sprites.ts'
art = root / 'public' / 'art'

source = sprites_ts.read_text(encoding='utf-8')
entries = re.findall(r'"([\w-]+)": \{\s*"x": ([\d.]+),\s*"y": ([\d.]+),\s*"scale": ([\d.]+)\s*\}', source)
if not entries:
    sys.exit('No frames found in src/sprites.ts')


def head_x(image: Image.Image) -> float:
    pixels = np.asarray(image.convert('RGBA')).astype(float)
    rgb, alpha = pixels[:, :, :3], pixels[:, :, 3]
    hair = (rgb.mean(2) > 200) & (rgb.max(2) - rgb.min(2) < 40) & (alpha > 128)
    hair[int(image.height * .45):] = False
    hair[:, :int(image.width * .23)] = False
    hair[:, int(image.width * .75):] = False
    xs = np.nonzero(hair)[1]
    if len(xs) < 50:
        raise ValueError('could not find the head')
    return float(np.median(xs))


idle_name, idle_x, _, idle_scale = next((entry for entry in entries if entry[0] == 'idle-0'), entries[0])
idle_image = Image.open(art / f'{idle_name}.webp')
neutral_head_x = (head_x(idle_image) - float(idle_x) * idle_image.width) * float(idle_scale)

lines = ['export const sprites = {']
for name, x, y, scale in entries:
    image = Image.open(art / f'{name}.webp')
    x, scale = float(x), float(scale)
    width = image.width * scale
    old = (head_x(image) - x * image.width) * scale
    anchor = (head_x(image) * scale - neutral_head_x) / width
    print(f'{name:10} head was {old:+6.1f}px, moved {old - neutral_head_x:+6.1f}px')
    lines.append(f'  "{name}": {{ "x": {anchor:.4f}, "y": {y}, "scale": {scale} }},')
lines += ['} as const', '', 'export type Pose = keyof typeof sprites', '']
sprites_ts.write_text('\n'.join(lines), encoding='utf-8')
