"""Режет листы поз трёх новых персонажей на кадры. Запуск из папки gift:  python3 design/make_avatars.py
Для каждого персонажа: прозрачный фон -> кадры одного размера (ноги на одной линии, чтобы поза не «прыгала»)
-> увеличение в 2 раза без сглаживания (пиксели остаются чёткими) -> lossless webp.
Дополнительно рисуется «моргание»: прозрачный слой только с закрытыми глазами, он накладывается на голову.

Фон:
  boy-01  — исходник на чёрном фоне без прозрачности: фон = почти чёрные пиксели (макс. канал <= 5), связанные с краем;
            тёмные детали одежды не трогаются (у них канал выше), мелкие дыры внутри фигуры закрашиваются.
  boy-02, girl-02 — у исходников уже есть альфа-силуэт со свечением; берём только плотную часть (альфа >= 128),
            получается чёткий край по собственной тёмной обводке рисунка, без ореола.
"""
import json
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

SRC = 'design/avatar-source'
OUT = 'src/features/avatar/img'


def mask_black(rgb):
    """Фон = почти чёрные пиксели. Мелкие «дыры» внутри фигуры (тёмная одежда) возвращаем, крупные просветы остаются прозрачными."""
    m = rgb.max(2) > 5
    inv = ~m
    lab, n = ndimage.label(inv)
    sizes = ndimage.sum(inv, lab, range(1, n + 1))
    for i, s in enumerate(sizes, 1):
        if s < 60:
            m[lab == i] = True
    return m


def mask_alpha(rgba):
    return rgba[..., 3] >= 128


def clean(mask, min_area):
    lab, n = ndimage.label(mask)
    sizes = ndimage.sum(mask, lab, range(1, n + 1))
    for i, s in enumerate(sizes, 1):
        if s < min_area:
            mask[lab == i] = False
    return mask


def find_cells(mask, region, expected):
    """Фигуры в области region=(x0,y0,x1,y1): связные группы (после раздувания), слева направо."""
    x0, y0, x1, y1 = region
    sub = np.zeros_like(mask)
    sub[y0:y1, x0:x1] = mask[y0:y1, x0:x1]
    lab, n = ndimage.label(ndimage.binary_dilation(sub, iterations=6))
    boxes = []
    for sl in ndimage.find_objects(lab):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if h * w > 4000:
            boxes.append((sl[1].start, sl[0].start, sl[1].stop, sl[0].stop))
    boxes.sort()
    assert len(boxes) == expected, (region, len(boxes), boxes)
    return boxes


CHARS = {
    'boy-01': dict(
        file='boy-01-poses.png', mode='black',
        # два ряда по четыре позы, имена слева направо и сверху вниз
        cells=[((0, 0, 1536, 505), 4), ((0, 505, 1536, 1024), 4)],
        names=['stand', 'crossed', 'neck', 'side', 'walk', 'sit', 'squat', 'flex'],
        neck=(242, 95),                    # где голова отделяется от тела (координаты листа, поза stand)
        eyes=[(225, 57, 237, 63), (247, 57, 260, 63)],
    ),
    'boy-02': dict(
        file='boy-02-poses.png', mode='alpha',
        cells=[((0, 0, 768, 1024), 1), ((768, 0, 1536, 1024), 1)],
        names=['stand', 'crossed'],
        scale=1,                           # исходные фигуры уже по 1000 px в высоту
        neck=(495, 172),
        eyes=[(447, 90, 467, 99), (424, 91, 437, 102)],
    ),
    'girl-02': dict(
        file='girl-02-sheet.png', mode='alpha',
        # верхний ряд справа от большой фигуры: пять поз в рост
        cells=[((520, 0, 1536, 458), 5)],
        names=['stand', 'ear', 'peace', 'kick', 'shy'],
        neck=(625, 94),
        eyes=[(608, 51, 622, 58), (628, 58, 642, 67)],
    ),
}


def skin_color(img, box):
    """Цвет кожи рядом с глазом: медиана светлых «кожных» пикселей вокруг рамки."""
    x0, y0, x1, y1 = box
    pad = 3
    ring = img[max(0, y0 - pad):y1 + pad, max(0, x0 - pad):x1 + pad, :3].reshape(-1, 3).astype(int)
    r, g, b = ring[:, 0], ring[:, 1], ring[:, 2]
    ok = (r > 170) & (r >= g) & (g >= b - 5) & (g > 110)
    pool = ring[ok]
    return np.median(pool, axis=0).astype(np.uint8) if len(pool) else np.array([232, 190, 165], np.uint8)


def closed_eyes(frame, eyes, off, width):
    """Слой «глаза закрыты»: прозрачный, кроме века и ресницы. frame — RGBA в масштабе листа (до увеличения).
    Всё «глазное» (тёмное и белок) в рамке закрашивается цветом кожи, ресница — линия по нижнему краю глаза."""
    ox, oy = off
    base = frame.copy()
    out = frame.copy()
    for (x0, y0, x1, y1) in eyes:
        x0, y0, x1, y1 = x0 + ox, y0 + oy, x1 + ox, y1 + oy
        skin = skin_color(out, (x0, y0, x1, y1))
        reg = out[y0:y1, x0:x1]
        rgb = reg[..., :3].astype(int)
        lum = rgb.sum(2)
        sl = int(skin.astype(int).sum())
        eye = (lum < sl * 0.74) | (((rgb.max(2) - rgb.min(2)) < 30) & (lum > sl * 0.9))
        eye &= reg[..., 3] > 0
        if not eye.any():
            continue
        dark = eye & (lum < sl * 0.5)                      # зрачок и ресницы: по ним ставится линия века
        if dark.sum() < 3:
            dark = eye
        lash = rgb[dark].mean(0).astype(int) * 0.8
        reg[eye, :3] = skin
        cols = sorted(set(np.nonzero(dark)[1]))
        ys = [np.nonzero(dark[:, x])[0].mean() for x in cols]
        k, c = np.polyfit(cols, ys, 1) if len(cols) > 2 else (0.0, float(np.mean(ys)))
        k = float(np.clip(k, -0.35, 0.35))
        c = float(np.mean(ys) - k * np.mean(cols)) + 0.7   # чуть ниже центра: закрытое веко
        xa, xb = cols[0], cols[-1] + 1
        im = Image.fromarray(out)
        d = ImageDraw.Draw(im)
        d.line([(x0 + xa, y0 + k * xa + c), (x0 + xb - 1, y0 + k * (xb - 1) + c)], fill=tuple(int(v) for v in lash) + (255,), width=width)
        out = np.array(im)
    diff = np.any(out != base, axis=2)
    layer = np.zeros_like(out)
    layer[diff] = out[diff]
    return layer


def build(cid, cfg):
    SCALE = cfg.get('scale', 2)
    rgba = np.array(Image.open(f"{SRC}/{cfg['file']}").convert('RGBA'))
    m = mask_black(rgba[..., :3]) if cfg['mode'] == 'black' else mask_alpha(rgba)
    m = clean(m, 300)
    sheet = rgba.copy()
    sheet[..., 3] = np.where(m, 255, 0)
    sheet[~m] = 0

    boxes = []
    for region, n in cfg['cells']:
        boxes += find_cells(m, region, n)
    crops = []
    for (x0, y0, x1, y1) in boxes:
        cell = sheet[y0:y1, x0:x1]
        ys, xs = np.nonzero(cell[..., 3])
        bx = (x0 + xs.min(), y0 + ys.min(), x0 + xs.max() + 1, y0 + ys.max() + 1)
        crop = sheet[bx[1]:bx[3], bx[0]:bx[2]].copy()
        lo = crop[int(crop.shape[0] * .66):, :, 3] > 0
        cx = np.nonzero(lo.any(0))[0].mean()
        crops.append((crop, cx, bx))

    H = max(c.shape[0] for c, _, _ in crops) + 2
    left = max(cx for _, cx, _ in crops)
    right = max(c.shape[1] - cx for c, cx, _ in crops)
    W = int(np.ceil(left + right)) + 6
    ox = int(np.ceil(left)) + 3
    print(cid, 'canvas', W, 'x', H, '(x%d = %d x %d)' % (SCALE, W * SCALE, H * SCALE))

    outdir = f'{OUT}/{cid}'
    import os
    os.makedirs(outdir, exist_ok=True)

    def up(a):
        return np.repeat(np.repeat(a, SCALE, 0), SCALE, 1)

    def save(a, name):
        Image.fromarray(up(a)).save(f'{outdir}/{name}.webp', lossless=True, quality=100, method=6)

    placed = {}
    assert len(crops) == len(cfg['names'])
    for name, (crop, cx, bx) in zip(cfg['names'], crops):
        canvas = np.zeros((H, W, 4), np.uint8)
        x = ox - int(round(cx))
        y = H - 1 - crop.shape[0]
        canvas[y:y + crop.shape[0], x:x + crop.shape[1]] = crop
        save(canvas, name)
        placed[name] = (canvas, (x - bx[0], y - bx[1]))   # сдвиг: координаты листа -> координаты кадра
        print('  ', name, crop.shape[:2])

    # моргание и точка отделения головы — по позе stand
    stand, off = placed['stand']
    save(closed_eyes(stand, cfg['eyes'], off, 3 - SCALE), 'blink')
    nx, ny = cfg['neck']
    rig = {'cut': round(float((ny + off[1]) / H), 4), 'pivotX': round(float((nx + off[0]) / W), 4)}
    print('  rig', rig, 'size', [W * SCALE, H * SCALE])
    return {'size': [W * SCALE, H * SCALE], **rig}


if __name__ == '__main__':
    info = {cid: build(cid, cfg) for cid, cfg in CHARS.items()}
    print(json.dumps(info, indent=1))
