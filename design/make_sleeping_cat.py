"""Спящий котик для кресла у ёлки.

Собирается из тех же кадров, что и котик со вступительной страницы (design/make_cat.py, design/cat-source.png):
голова с закрытыми глазами, туловище и лапки берутся из исходного рисунка, поэтому окрас, шерсть и пиксельная
сетка остаются теми же. Туловище сплющено в «буханку», голова склонена и лежит на лапках.

Результат — пять слоёв одного размера (их двигает CSS): body, head, head-ear (ухо дёрнуто), head-open (проснулся) и tail.
Запуск из папки gift:  python3 design/make_sleeping_cat.py
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
exec(open('design/make_cat.py').read().split('frames={')[0])  # base, closed(), ears(), W, H

OUT = 'src/features/cat/img'
CANVAS = (124, 160)  # высота, ширина в арт-пикселях (1 арт-пиксель = 6 px исходника)


def grid(a):
    """Исходный кадр -> сетка арт-пикселей (P = 6) без размытия по краям."""
    f = a.astype(np.float32)
    f[..., :3] *= f[..., 3:] / 255
    s = cv2.resize(f, (W // P, H // P), interpolation=cv2.INTER_AREA)
    al = s[..., 3:]
    rgb = np.where(al > 8, s[..., :3] / np.maximum(al, 1) * 255, 0)
    return np.dstack([rgb, np.where(al > 110, 255, 0)]).astype(np.uint8)


def crop(g, y0, y1, x0, x1):
    return g[y0:y1, x0:x1].copy()


def resize(g, w, h):
    f = g.astype(np.float32)
    f[..., :3] *= f[..., 3:] / 255
    s = cv2.resize(f, (w, h), interpolation=cv2.INTER_AREA)
    al = s[..., 3:]
    rgb = np.where(al > 8, s[..., :3] / np.maximum(al, 1) * 255, 0)
    return np.dstack([rgb, np.where(al > 120, 255, 0)]).astype(np.uint8)


def rotate(g, deg, pivot):
    pad = np.pad(g, ((0, 0), (0, 0), (0, 0)))
    M = cv2.getRotationMatrix2D(pivot, deg, 1)
    return cv2.warpAffine(pad, M, (g.shape[1], g.shape[0]), flags=cv2.INTER_NEAREST, borderValue=(0, 0, 0, 0))


def put(canvas, part, x, y):
    h, w = part.shape[:2]
    y0, x0 = max(y, 0), max(x, 0)
    y1, x1 = min(y + h, canvas.shape[0]), min(x + w, canvas.shape[1])
    if y1 <= y0 or x1 <= x0:
        return
    p = part[y0 - y:y1 - y, x0 - x:x1 - x]
    m = p[..., 3] > 0
    canvas[y0:y1, x0:x1][m] = p[m]


def outline(g, col=(24, 14, 16)):
    """Тонкий тёмный контур по краю, как у исходного рисунка."""
    a = g[..., 3] > 0
    edge = cv2.dilate(a.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & ~a
    edge &= cv2.dilate(a.astype(np.uint8), np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], np.uint8)).astype(bool)
    out = g.copy()
    out[edge] = (*col, 255)
    return out


gc = grid(closed(False))
ge = grid(ears(closed(False), 8, 0))
go = grid(base)

# --- туловище: грудка и бока сидящей кошки, сплющенные в «буханку» ----------------------
torso = crop(go, 108, 192, 26, 184)
body = resize(torso, 140, 40)
# передние лапки (из исходного рисунка) — подушка под подбородок
paws = resize(crop(go, 168, 192, 62, 140), 44, 11)

# --- голова: закрытые глаза, лёгкий наклон ----------------------------------------------
def head(g):
    h = crop(g, 0, 122, 28, 192)
    h = resize(h, 90, 68)
    return rotate(h, 10, (45, 58))


H1, H2 = head(gc), head(ge)

# --- хвост: пушистый, с полосками, свернулся у правого бока и кончиком смотрит вверх ----------
tail = np.zeros((*CANVAS, 4), np.uint8)
dark, mid, gold = [(58, 39, 36), (88, 58, 44), (206, 138, 78)]
ts = np.linspace(0, 1, 46)
pts = [(128 + 24 * np.sin(t * 2.1), 112 - 40 * t ** 1.15) for t in ts]
for i, (x, y) in enumerate(pts):
    r = 6.2 - 2.2 * (i / 45) ** 1.5
    cv2.circle(tail, (int(x), int(y)), int(round(r)), (*dark, 255), -1)
for i, (x, y) in enumerate(pts):
    r = 6.2 - 2.2 * (i / 45) ** 1.5
    if i % 9 in (3, 4):
        cv2.circle(tail, (int(x) - 1, int(y)), max(int(r) - 2, 1), (*gold, 255), -1)
    elif i % 9 in (6, 7):
        cv2.circle(tail, (int(x) - 1, int(y)), max(int(r) - 2, 1), (*mid, 255), -1)
tail = outline(tail)

C = np.zeros((*CANVAS, 4), np.uint8)
layers = {k: C.copy() for k in ('body', 'head', 'head-ear', 'head-open', 'tail')}
bx, by = 10, 80
put(layers['body'], body, bx, by)
put(layers['body'], paws, 52, 107)
layers['body'] = outline(layers['body'])
for k, hh in (('head', H1), ('head-ear', H2), ('head-open', head(go))):
    put(layers[k], hh, 20, 34)
    layers[k] = outline(layers[k])
layers['tail'] = tail

# палитра как у исходных кадров: без градиентов, чистые края
S = 3
for k, g in layers.items():
    im = Image.fromarray(g).resize((g.shape[1] * S, g.shape[0] * S), Image.NEAREST)
    im.quantize(96, method=Image.Quantize.FASTOCTREE).save(f'{OUT}/sleep-{k}.png', optimize=True)

prev = Image.new('RGBA', (CANVAS[1] * 4, CANVAS[0] * 4), (176, 158, 200, 255))
for k in ('tail', 'body', 'head'):
    prev.alpha_composite(Image.fromarray(layers[k]).resize(prev.size, Image.NEAREST))
prev.save(os.environ.get('PREVIEW', '/tmp/claude-0/s/sleep-preview.png'))
print('ok', CANVAS)
