#!/usr/bin/env python3
"""SNOW DRIFT 3D V4.20 — launcher icons + splash screens from the gold alpine emblem.

Source art: games/snow-drift-3d/emblems/emblem_1_gold_alpine.png (in-game emblem, 1024²).
Rewrites (same names/sizes as the Capacitor 8 template, so `npx cap sync` never restores the default Ionic art):
  res/mipmap-*/ic_launcher.png          legacy square icon (rounded corners, obsidian emblem plate)
  res/mipmap-*/ic_launcher_round.png    circular icon
  res/mipmap-*/ic_launcher_foreground.png  adaptive-icon foreground (transparent + emblem at 86 %)
  res/values/ic_launcher_background.xml    background = exact emblem plate colour (#212226)
  res/drawable*/splash.png              obsidian gradient + centred emblem at the template's pixel sizes

Usage: python3 mobile/tools/make_icons.py
"""
import os, glob
from PIL import Image, ImageDraw, ImageFilter

MOBILE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(MOBILE)
RES = os.path.join(MOBILE, 'android', 'app', 'src', 'main', 'res')
EMBLEM = os.path.join(ROOT, 'emblems', 'emblem_1_gold_alpine.png')
BG = (33, 34, 38)          # emblem plate colour (#212226)


def rounded(im, radius_frac=0.22):
    w, h = im.size
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1], radius=int(min(w, h) * radius_frac), fill=255)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0)); out.paste(im.convert('RGB'), (0, 0), mask)
    return out


def circle(im):
    w, h = im.size
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, w - 1, h - 1], fill=255)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0)); out.paste(im.convert('RGB'), (0, 0), mask)
    return out


def splash(w, h, emblem, frac):
    """Obsidian radial gradient + centred emblem (frac = emblem height / min(w,h))."""
    base = Image.new('RGB', (w, h), (11, 15, 22))
    px = base.load()
    cx, cy = w / 2, h * 0.42
    maxd = (w * w + h * h) ** 0.5 / 2
    # cheap radial vignette: centred warm-cool obsidian glow
    small = Image.new('RGB', (w // 8 or 1, h // 8 or 1)); sp = small.load()
    for y in range(small.size[1]):
        for x in range(small.size[0]):
            dx = (x * 8 - cx) / maxd; dy = (y * 8 - cy) / maxd
            d = min(1.0, (dx * dx + dy * dy) ** 0.5)
            t = (1 - d) ** 2
            sp[x, y] = (int(11 + 17 * t), int(15 + 19 * t), int(22 + 24 * t))
    base = small.resize((w, h), Image.BICUBIC)
    e = emblem.convert('RGB'); es = int(min(w, h) * frac)
    e = e.resize((es, es), Image.LANCZOS)
    ox, oy = (w - es) // 2, int((h - es) / 2) - int(h * 0.02)
    # soft glow behind the emblem
    glow = Image.new('RGB', (w, h), (0, 0, 0)); glow.paste(e, (ox, oy))
    glow = glow.filter(ImageFilter.GaussianBlur(max(2, es // 14)))
    base = Image.blend(base, glow, 0.22)
    # feathered rounded mask → the emblem plate melts into the obsidian gradient (no visible square edge)
    pad = max(1, int(es * 0.045))
    mask = Image.new('L', (es, es), 0)
    ImageDraw.Draw(mask).rounded_rectangle([pad, pad, es - pad - 1, es - pad - 1], radius=int(es * 0.10), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(max(1, es * 0.035)))
    base.paste(e, (ox, oy), mask)
    return base


def main():
    em = Image.open(EMBLEM).convert('RGB')
    # exact plate colour from the corner of the emblem → adaptive background blends seamlessly
    r, g, b = em.getpixel((8, 8))
    for p in sorted(glob.glob(os.path.join(RES, 'mipmap-*/ic_launcher.png'))):
        size = Image.open(p).size[0]
        im = em.resize((size, size), Image.LANCZOS)
        rounded(im).save(p)
    for p in sorted(glob.glob(os.path.join(RES, 'mipmap-*/ic_launcher_round.png'))):
        size = Image.open(p).size[0]
        im = em.resize((size, size), Image.LANCZOS)
        circle(im).save(p)
    for p in sorted(glob.glob(os.path.join(RES, 'mipmap-*/ic_launcher_foreground.png'))):
        size = Image.open(p).size[0]
        canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        es = int(size * 0.86); e = em.resize((es, es), Image.LANCZOS).convert('RGBA')
        canvas.paste(e, ((size - es) // 2, (size - es) // 2))
        canvas.save(p)
    with open(os.path.join(RES, 'values', 'ic_launcher_background.xml'), 'w', encoding='utf-8') as f:
        f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#%02X%02X%02X</color>\n</resources>\n' % (r, g, b))
    for p in sorted(glob.glob(os.path.join(RES, 'drawable*/splash.png'))):
        w, h = Image.open(p).size
        frac = 0.36 if w >= h else 0.30
        splash(w, h, em, frac).save(p)
    print('icons+splash regenerated from', os.path.basename(EMBLEM), '· plate colour #%02X%02X%02X' % (r, g, b))


if __name__ == '__main__':
    main()
