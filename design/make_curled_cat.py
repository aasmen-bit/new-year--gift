"""Как получен спрайт src/features/cat/img/curled.webp (этап 9).

Исходник — картинка пользователя (свернувшийся спящий черепаховый котик, пиксель-арт).
Шаги: обрезать по непрозрачной области, уменьшить до ширины 760 px (LANCZOS, с премультипликацией
альфы, чтобы не было ореолов), обнулить почти прозрачные пиксели (alpha < 10), сохранить в WebP.
Запуск: python3 design/make_curled_cat.py исходник.png
"""
import sys
from PIL import Image
import numpy as np

src = Image.open(sys.argv[1]).convert("RGBA")
box = src.getchannel("A").point(lambda a: 255 if a > 10 else 0).getbbox()
im = src.crop(box)
w = 760
h = round(im.height * w / im.width)
a = np.asarray(im).astype("float32")
a[..., :3] *= a[..., 3:4] / 255
pm = Image.fromarray(a.astype("uint8"), "RGBA").resize((w, h), Image.LANCZOS)
b = np.asarray(pm).astype("float32")
alpha = b[..., 3:4]
b[..., :3] = np.where(alpha > 0, b[..., :3] * 255 / np.maximum(alpha, 1), 0)
b[alpha[..., 0] < 10] = 0
Image.fromarray(np.clip(b, 0, 255).astype("uint8"), "RGBA").save("src/features/cat/img/curled.webp", quality=92, method=6)
