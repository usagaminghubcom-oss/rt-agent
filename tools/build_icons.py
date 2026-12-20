#!/usr/bin/env python3
"""Build RT Agent launcher icons (PNG mipmaps) from the app logo (logo.png)."""
import os

from PIL import Image, ImageDraw

DENSITIES = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}


def load_logo(root):
    src = Image.open(os.path.join(root, 'logo.png')).convert('RGB')
    S = max(src.size)
    base = Image.new('RGB', (S, S), (255, 255, 255))
    base.paste(src, ((S - src.size[0]) // 2, (S - src.size[1]) // 2))
    return base


def square_icon(base, px):
    pad = int(px * 0.06)
    tile = Image.new('RGB', (px, px), (255, 255, 255))
    tile.paste(base.resize((px - 2 * pad, px - 2 * pad), Image.LANCZOS), (pad, pad))
    return tile


def round_icon(base, px):
    big = px * 4
    pad = int(big * 0.06)
    tile = Image.new('RGB', (big, big), (255, 255, 255))
    tile.paste(base.resize((big - 2 * pad, big - 2 * pad), Image.LANCZOS), (pad, pad))
    mask = Image.new('L', (big, big), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, big - 1, big - 1), fill=255)
    out = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    out.paste(tile, (0, 0), mask)
    return out.resize((px, px), Image.LANCZOS)


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    res = os.path.join(root, 'android', 'app', 'src', 'main', 'res')
    base = load_logo(root)
    for name, px in DENSITIES.items():
        out_dir = os.path.join(res, 'mipmap-' + name)
        os.makedirs(out_dir, exist_ok=True)
        square_icon(base, px).save(os.path.join(out_dir, 'ic_launcher.png'))
        round_icon(base, px).save(os.path.join(out_dir, 'ic_launcher_round.png'))
        print('wrote', out_dir)


if __name__ == '__main__':
    main()
