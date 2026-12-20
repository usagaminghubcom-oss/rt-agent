#!/usr/bin/env python3
"""Generate RT Agent launcher icons (PNG mipmaps) with Pillow."""
import glob
import os

from PIL import Image, ImageDraw, ImageFont

FONT_CANDIDATES = [
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/google-droid-sans-fonts/DroidSans-Bold.ttf',
]

DENSITIES = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}


def find_font():
    for p in FONT_CANDIDATES:
        if os.path.exists(p):
            return p
    found = glob.glob('/usr/share/fonts/**/*Bold*.ttf', recursive=True) + glob.glob('/usr/share/fonts/**/*.ttf', recursive=True)
    return found[0] if found else None


def gradient(w, h):
    img = Image.new('RGB', (w, h))
    px = img.load()
    c1 = (108, 140, 255)
    c2 = (56, 211, 159)
    for y in range(h):
        for x in range(w):
            t = (x + y) / (w + h - 2)
            px[x, y] = (
                int(c1[0] + (c2[0] - c1[0]) * t),
                int(c1[1] + (c2[1] - c1[1]) * t),
                int(c1[2] + (c2[2] - c1[2]) * t),
            )
    return img


def make_icon(size, font_path, round_shape=False):
    S = size * 4
    base = gradient(S, S)
    mask = Image.new('L', (S, S), 0)
    md = ImageDraw.Draw(mask)
    pad = int(S * 0.04)
    if round_shape:
        md.ellipse((pad, pad, S - pad, S - pad), fill=255)
    else:
        md.rounded_rectangle((pad, pad, S - pad, S - pad), radius=int(S * 0.24), fill=255)
    icon = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    icon.paste(base, (0, 0), mask)
    d = ImageDraw.Draw(icon)
    d.ellipse((int(S * 0.20), int(S * 0.20), int(S * 0.80), int(S * 0.80)), fill=(11, 16, 32, 46))
    if font_path:
        font = ImageFont.truetype(font_path, int(S * 0.40))
        text = 'RT'
        bbox = d.textbbox((0, 0), text, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        d.text(((S - tw) / 2 - bbox[0], (S - th) / 2 - bbox[1]), text, font=font, fill=(255, 255, 255, 255))
    else:
        cx, cy, r = S / 2, S / 2, S * 0.16
        d.polygon([(cx - r * 0.7, cy - r), (cx - r * 0.7, cy + r), (cx + r, cy)], fill=(255, 255, 255, 255))
    return icon.resize((size, size), Image.LANCZOS)


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    res = os.path.join(root, 'android', 'app', 'src', 'main', 'res')
    font_path = find_font()
    for name, px in DENSITIES.items():
        out_dir = os.path.join(res, 'mipmap-' + name)
        os.makedirs(out_dir, exist_ok=True)
        make_icon(px, font_path, False).save(os.path.join(out_dir, 'ic_launcher.png'))
        make_icon(px, font_path, True).save(os.path.join(out_dir, 'ic_launcher_round.png'))
        print('wrote', out_dir)


if __name__ == '__main__':
    main()
