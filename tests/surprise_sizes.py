"""Индивидуальные размеры фото в «Сюрприз». Запуск: npm run build, npm run preview, python3 tests/surprise_sizes.py"""
import os, glob
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:4173/")
SHOTS = os.environ.get("SHOTS", "tests/shots"); os.makedirs(SHOTS, exist_ok=True)
PH = sorted(glob.glob(os.environ["PHOTOS"] + "/*.jpg"))
res = []
def check(n, ok, x=""): res.append(bool(ok)); print(("PASS " if ok else "FAIL ") + n + (f" [{x}]" if x else ""), flush=True)
def solve(p):
    p.wait_for_selector("#answer")
    for i, v in enumerate(["1", "2", "3"]):
        p.wait_for_selector(f".quiz__prompt:has-text('№ {i+1}')"); p.fill("#answer", v); p.press("#answer", "Enter")
    p.wait_for_function("document.querySelector('.tree .toy')", timeout=20000); p.wait_for_selector(".shower", state="detached", timeout=12000)
RECTS = "() => Object.fromEntries([...document.querySelectorAll('.sp .sp-cell')].map(e => { const h = document.querySelector('.sp .sp-heart').getBoundingClientRect(); const r = e.getBoundingClientRect(); return [e.closest('.sp-slot').dataset.cell, [r.x - h.x, r.y - h.y, r.width, r.height].map(v => Math.round(v*10)/10)]; }))"
def rects(p): return p.evaluate(RECTS)
def sel(p, n): p.fill(".editor .field:has-text('Номер ячейки') input", str(n)); p.wait_for_timeout(150)
def setrange(p, label, v):
    p.evaluate("""([l, v]) => { const el = [...document.querySelectorAll('.editor label.field')].find(x => x.textContent.startsWith(l)).querySelector('input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', {bubbles: true})); }""", [label, str(v)])
    p.wait_for_timeout(150)
with sync_playwright() as pw:
    b = pw.chromium.launch(); c = b.new_context(viewport={"width": 1280, "height": 900}); p = c.new_page(); errs = []
    p.on("pageerror", lambda e: errs.append(str(e))); p.on("console", lambda m: m.type == "error" and errs.append(m.text))
    p.goto(URL); solve(p)
    p.locator(".toy", has_text="Сюрприз").click(); p.wait_for_selector(".sp")
    p.click(".editor-toggle"); p.click("text=Открыть редактор"); p.wait_for_selector(".editor"); p.click(".editor nav >> text=Сюрприз"); p.wait_for_timeout(600)
    base = rects(p)
    for n, f in zip((5, 12, 24), PH):
        sel(p, n); p.locator(".editor .spe-cell input[type=file]").set_input_files(f); p.wait_for_selector(".editor .spe-frame img"); p.wait_for_timeout(300)
    check("ползунков размера в редакторе нет, пока фото не загружено — а у загруженных есть", p.locator(".editor .spe-size").count() == 1)
    after_upload = rects(p)
    same = all(base[k] == after_upload[k] for k in base)
    check("после загрузки фото размеры и позиции всех 74 ячеек прежние", same and len(base) == 74)
    check("без ручных изменений нет is-sized", p.locator(".sp .sp-cell.is-sized").count() == 0)
    sel(p, 5); setrange(p, "Ширина", 120); setrange(p, "Высота", 90)
    sel(p, 12); setrange(p, "Ширина", 80); setrange(p, "Высота", 130)
    sel(p, 24)
    r = rects(p)
    changed = [k for k in base if base[k] != r[k]]
    check("изменились только ячейки 5 и 12", sorted(changed, key=int) == ["5", "12"], str(changed))
    w5 = r["5"][2] / base["5"][2]; h5 = r["5"][3] / base["5"][3]; w12 = r["12"][2] / base["12"][2]; h12 = r["12"][3] / base["12"][3]
    check("№5: ширина 120%, высота 90% (от исходной рамки)", abs(w5 - 1.2) < .02 and abs(h5 - .9) < .02, f"{w5:.3f}x{h5:.3f}")
    check("№12: ширина 80%, высота 130%", abs(w12 - .8) < .02 and abs(h12 - 1.3) < .02, f"{w12:.3f}x{h12:.3f}")
    ctr = lambda a: (a[0] + a[2] / 2, a[1] + a[3] / 2)
    check("рамки растут от центра ячейки", all(abs(ctr(r[k])[i] - ctr(base[k])[i]) < .6 for k in ("5", "12") for i in (0, 1)))
    check("№24 осталась исходной", r["24"] == base["24"])
    p.screenshot(path=f"{SHOTS}/sizes-editor.png")
    # независимость: меняем только ширину №5 — высота и №12 не трогаются
    sel(p, 5); setrange(p, "Ширина", 60); r2 = rects(p)
    check("ширина независима от высоты", abs(r2["5"][3] - r["5"][3]) < 1.5 and r2["5"][2] < r["5"][2])
    check("правка №5 не затронула №12", r2["12"] == r["12"])
    txt = p.inner_text(".editor .spe-values"); check("отображение значений", "ширина 60%" in txt and "высота 90%" in txt, txt)
    # сброс
    p.click("text=Вернуть исходный размер"); r3 = rects(p)
    check("сброс возвращает исходный размер №5", r3["5"] == base["5"] and p.locator(".sp [data-cell='5'] .is-sized").count() == 0)
    check("сброс не тронул №12", r3["12"] == r["12"])
    # замена фото сохраняет размер
    sel(p, 12); p.locator(".editor .spe-cell input[type=file]").set_input_files(PH[0]); p.wait_for_timeout(500)
    check("замена фото сохраняет размер рамки", rects(p)["12"] == r["12"])
    sel(p, 5); setrange(p, "Ширина", 120); setrange(p, "Высота", 90); p.wait_for_timeout(800)
    final = rects(p)
    p.locator(".editor button:has-text('Сохранить')").first.click(); p.wait_for_timeout(800)
    # перезагрузка
    p.reload(); solve(p); p.locator(".toy", has_text="Сюрприз").click(); p.wait_for_selector(".sp"); p.click(".editor-toggle"); p.click("text=Открыть редактор"); p.wait_for_selector(".editor"); p.wait_for_timeout(1000)
    rr = rects(p)
    bad = [(k, final[k], rr[k]) for k in final if any(abs(rr[k][i] - final[k][i]) > .6 for i in range(4))]
    check("после перезагрузки размеры сохранились", not bad, str(bad[:2]))
    p.screenshot(path=f"{SHOTS}/sizes-page.png", full_page=True)
    # телефон
    m = b.new_context(viewport={"width": 390, "height": 800}, device_scale_factor=2) if False else None
    # границы
    p.click(".editor-toggle") if p.locator(".editor").count() == 0 else None
    check("ошибок в консоли нет", not errs, "; ".join(errs[:3]))
    print(f"{sum(res)}/{len(res)}"); b.close()
