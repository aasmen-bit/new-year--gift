"""Проверка четырёх персонажей «Аватара». Запуск: npm run build, npm run preview, затем python3 tests/avatars.py"""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("URL", "http://localhost:4173/")
SHOTS = os.environ.get("SHOTS", "tests/shots")
os.makedirs(SHOTS, exist_ok=True)
results = []


def check(name, ok, extra=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f"  [{extra}]" if extra else ""))


def open_avatar(p):
    p.goto(URL); p.wait_for_selector("#answer")
    for v in ["1", "2", "3"]:
        p.wait_for_selector(f".quiz__prompt:has-text('№ {['1','2','3'].index(v)+1}')")
        p.fill("#answer", v); p.press("#answer", "Enter")
    p.wait_for_function("document.querySelector('.tree .toy')", timeout=20000)
    p.wait_for_selector(".shower", state="detached", timeout=12000)
    p.locator(".toy", has_text="Аватар").click()
    p.wait_for_selector(".avatar")
    p.wait_for_timeout(500)


def run(browser, label, **ctx):
    c = browser.new_context(**ctx)
    p = c.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: m.type in ("error", "warning") and errors.append(m.text))
    open_avatar(p)
    hs = lambda: p.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    # --- женские: два персонажа, первая на месте ---
    check(f"{label}: открыта первая девушка, в категории 2 персонажа",
          "1 / 2" in p.inner_text(".av-count") and "Девушка в белой рубашке" in p.inner_text(".av-name"))
    p.screenshot(path=f"{SHOTS}/{label}-avatar-girl1.png")
    p.click("[aria-label='Следующий персонаж']"); p.wait_for_timeout(700)
    check(f"{label}: стрелка → вторая девушка", "Девушка с рыжими волосами" in p.inner_text(".av-name") and "2 / 2" in p.inner_text(".av-count"))
    p.screenshot(path=f"{SHOTS}/{label}-avatar-girl2.png")
    p.click("[aria-label='Следующий персонаж']"); p.wait_for_timeout(700)
    check(f"{label}: цикл по кругу — снова первая", "Девушка в белой рубашке" in p.inner_text(".av-name"))

    # --- мужские ---
    p.click("#av-tab-male"); p.wait_for_timeout(600)
    check(f"{label}: мужская категория не пуста", "1 / 2" in p.inner_text(".av-count") and p.locator(".av-empty").count() == 0)
    names = []
    for i in range(2):
        p.wait_for_timeout(600)
        names.append(p.inner_text(".av-name"))
        p.screenshot(path=f"{SHOTS}/{label}-avatar-boy{i+1}.png")
        if i == 0: p.click("[aria-label='Следующий персонаж']")
    check(f"{label}: два разных парня", names == ["Парень в белой рубашке", "Парень в куртке с нашивками"], str(names))

    # --- кадры: загружены, не растянуты ---
    for cid_name in ["Парень в белой рубашке", "Парень в куртке с нашивками"]:
        while p.inner_text(".av-name") != cid_name:
            p.click("[aria-label='Следующий персонаж']"); p.wait_for_timeout(500)
        p.wait_for_timeout(500)
        imgs = p.evaluate("""[...document.querySelectorAll('.av-breathe img')].map(i => [i.naturalWidth, i.naturalHeight, i.complete])""")
        check(f"{label}: {cid_name}: все картинки загружены", len(imgs) > 1 and all(i[2] and i[0] > 0 for i in imgs), f"{len(imgs)} шт.")
        box = p.locator(".av-breathe").bounding_box()
        w, h = p.evaluate("(() => { const i = document.querySelector('.av-breathe img'); return [i.naturalWidth, i.naturalHeight]; })()")
        check(f"{label}: {cid_name}: пропорции сохранены", abs(box["width"] / box["height"] - w / h) < 0.02, f"{box['width']/box['height']:.3f} vs {w/h:.3f}")

    # --- выбор, анимации, запоминание ---
    p.click("text=Выбрать"); p.wait_for_timeout(300)
    check(f"{label}: «Выбрать» отмечает персонажа", p.locator(".av-badge").count() == 1)
    check(f"{label}: при выборе идёт анимация радости", p.locator(".av-hopper.is-hop").count() == 1)
    p.wait_for_timeout(2400)
    p.click("text=Посмотреть анимацию")
    seen = set()
    for _ in range(40):
        seen.add(p.evaluate("document.querySelector('.av-breathe .av-frame.is-cur')?.dataset.frame"))
        p.wait_for_timeout(250)
    check(f"{label}: демонстрация проходит по кадрам", len(seen - {None}) >= 2, str(sorted(x for x in seen if x)))
    # голова
    moved = set()
    for _ in range(60):
        moved.add(p.evaluate("document.querySelector('.av-rig__head')?.dataset.head ?? 'none'"))
        p.wait_for_timeout(300)
    check(f"{label}: голова двигается в ожидании", len(moved) >= 2, str(sorted(moved)))
    p.reload(); p.wait_for_selector("#answer", timeout=3000)
    check(f"{label}: консоль без ошибок", not errors, "; ".join(errors[:3]))
    c.close()


def reduced_and_blink(browser):
    c = browser.new_context(reduced_motion="reduce", viewport={"width": 390, "height": 800})
    p = c.new_page(); errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    open_avatar(p)
    p.click("#av-tab-male"); p.wait_for_timeout(500)
    check("reduced motion: нет моргания и движения головы",
          p.evaluate("[...document.querySelectorAll('.av-rig__blink.is-on')].length") == 0 and
          p.evaluate("getComputedStyle(document.querySelector('.av-rig__sway')).animationName") == "none")
    check("reduced motion: нет ошибок", not errors, "; ".join(errors[:2]))
    c.close()
    c = browser.new_context(viewport={"width": 1000, "height": 800})
    p = c.new_page(); open_avatar(p)
    p.click("#av-tab-male"); p.wait_for_timeout(500)
    on = 0
    for _ in range(120):
        on += p.evaluate("document.querySelectorAll('.av-rig__blink.is-on').length")
        p.wait_for_timeout(100)
    check("моргание происходит само", on > 0, f"{on} кадров из 120")
    c.close()


with sync_playwright() as pw:
    b = pw.chromium.launch()
    run(b, "desktop", viewport={"width": 1280, "height": 900})
    run(b, "phone", viewport={"width": 390, "height": 800}, device_scale_factor=2, has_touch=True)
    run(b, "narrow", viewport={"width": 320, "height": 640})
    reduced_and_blink(b)
    b.close()
print(f"\n{sum(results)}/{len(results)} проверок пройдено")
raise SystemExit(0 if all(results) else 1)
