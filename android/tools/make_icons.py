"""生成 APP 图标（桌面图标各密度 + 自适应图标前景）。运行：python make_icons.py"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.abspath(__file__))
RES = os.path.normpath(os.path.join(ROOT, '..', 'res'))

BG = (27, 29, 34, 255)      # 深墨 #1b1d22
RING = (201, 164, 92, 255)  # 旧金 #c9a45c
INK = (244, 236, 220, 255)  # 米白 #f4ecdc

FONT_CANDIDATES = [
    'C:/Windows/Fonts/STKAITI.TTF',
    'C:/Windows/Fonts/simkai.ttf',
    'C:/Windows/Fonts/msyhbd.ttc',
    'C:/Windows/Fonts/simhei.ttf',
]


def load_font(size):
    for f in FONT_CANDIDATES:
        if os.path.exists(f):
            try:
                return ImageFont.truetype(f, size)
            except Exception:
                pass
    return ImageFont.load_default()


def draw_text_centered(d, box, ch, fnt, fill):
    x0, y0, x1, y1 = box
    bb = d.textbbox((0, 0), ch, font=fnt)
    w, h = bb[2] - bb[0], bb[3] - bb[1]
    tx = (x0 + x1) / 2 - w / 2 - bb[0]
    ty = (y0 + y1) / 2 - h / 2 - bb[1]
    d.text((tx, ty), ch, font=fnt, fill=fill)


GLYPH = '禄'  # 图标主字


def legacy(size):
    """桌面图标：圆角方形深墨底 + 金环 + 「禄」字。"""
    s = size * 4  # 4 倍超采样后缩小，边缘更干净
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 0.235), fill=BG)
    pad = s * 0.105
    lw = max(2, int(s * 0.024))
    d.ellipse([pad, pad, s - pad, s - pad], outline=RING, width=lw)
    draw_text_centered(d, (0, 0, s, s), GLYPH, load_font(int(s * 0.52)), INK)
    return img.resize((size, size), Image.LANCZOS)


def foreground(size):
    """自适应图标前景（108dp 画布，透明底）：内容收在中央安全区内。"""
    s = size * 4
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = s * 0.195
    lw = max(2, int(s * 0.020))
    d.ellipse([pad, pad, s - pad, s - pad], outline=RING, width=lw)
    draw_text_centered(d, (0, 0, s, s), GLYPH, load_font(int(s * 0.40)), INK)
    return img.resize((size, size), Image.LANCZOS)


DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}

for name, k in DENS.items():
    d = os.path.join(RES, 'mipmap-' + name)
    os.makedirs(d, exist_ok=True)
    legacy(int(48 * k)).save(os.path.join(d, 'ic_launcher.png'))
    foreground(int(108 * k)).save(os.path.join(d, 'ic_fg.png'))
    print('icon', name, int(48 * k), int(108 * k))
