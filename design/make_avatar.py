"""Режет лист поз на кадры персонажа. Запуск из папки gift: python3 design/make_avatar.py
Фон уже прозрачный: убираем только почти невидимую красную кайму (альфа < 100) и мелкий мусор.
Кадры выравниваются по стопам, чтобы смена позы не «прыгала»."""
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = 'design/avatar-source/girl-01-poses.png'
OUT = 'src/features/avatar/img/girl-01'
# ячейки листа: (x0, x1) по колонкам и (y0, y1) по рядам; имена кадров слева направо, сверху вниз
COLS = [(0, 330), (330, 640), (640, 915), (915, 1211)]
ROWS = [(0, 641), (641, 1299)]
NAMES = ['stand', 'hip', 'crossed', 'hair', 'hands', 'peace', 'pocket', 'wink']

sheet = np.array(Image.open(SRC).convert('RGBA'))
a = sheet[..., 3]
sheet[..., 3] = np.where(a >= 100, 255, 0)          # пиксель-арт: чёткий край
sheet[sheet[..., 3] == 0] = 0
mask = sheet[..., 3] > 0
lab, n = ndimage.label(mask)
sizes = ndimage.sum(mask, lab, range(1, n + 1))
for i, s in enumerate(sizes, 1):                      # мелкий мусор вне фигур
    if s < 400: sheet[lab == i] = 0

frames = []
for r, (y0, y1) in enumerate(ROWS):
    for c, (x0, x1) in enumerate(COLS):
        cell = sheet[y0:y1, x0:x1]
        ys, xs = np.nonzero(cell[..., 3])
        box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
        crop = cell[box[1]:box[3], box[0]:box[2]]
        # центр по ногам (нижняя треть), чтобы фигура не уезжала
        lo = crop[int(crop.shape[0] * .66):, :, 3] > 0
        cx = np.nonzero(lo.any(0))[0].mean()
        frames.append((crop, cx))

H = max(f.shape[0] for f, _ in frames)
left = max(cx for _, cx in frames)
right = max(f.shape[1] - cx for f, cx in frames)
W = int(np.ceil(left + right)) + 4
ox = int(np.ceil(left)) + 2
print('canvas', W, 'x', H)
for name, (crop, cx) in zip(NAMES, frames):
    canvas = np.zeros((H, W, 4), np.uint8)
    x = ox - int(round(cx)); y = H - crop.shape[0]
    canvas[y:y + crop.shape[0], x:x + crop.shape[1]] = crop
    Image.fromarray(canvas).save(f'{OUT}/{name}.webp', lossless=True, quality=100, method=6)
    print(name, crop.shape)
