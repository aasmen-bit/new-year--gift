"""Проверка Pixel Companions. Запуск: npm run build, npm run preview, затем python3 tests/companion.py"""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("URL", "http://localhost:4173/")
SHOTS = os.environ.get("SHOTS", "tests/shots")
os.makedirs(SHOTS, exist_ok=True)
results = []


def check(name, ok, extra=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f"  [{extra}]" if extra else ""))


def solve(p):
    p.wait_for_selector("#answer")
    for i, v in enumerate(["1", "2", "3"]):
        p.wait_for_selector(f".quiz__prompt:has-text('№ {i+1}')")
        p.fill("#answer", v); p.press("#answer", "Enter")
    p.wait_for_function("document.querySelector('.tree .toy')", timeout=20000)
    p.wait_for_selector(".shower", state="detached", timeout=12000)


def run_for(p, ms):
    p.clock.run_for(ms)
    p.wait_for_timeout(120)


def step_until(p, selector, max_ms, step=500):
    """Двигает часы по шагам, пока не появится элемент (реплика живёт всего 5–9 с)."""
    for _ in range(max_ms // step):
        if p.locator(selector).count():
            return True
        run_for(p, step)
    return p.locator(selector).count() > 0


def new_page(browser, **ctx):
    c = browser.new_context(**ctx)
    p = c.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: m.type == "error" and errors.append(m.text))
    return c, p, errors


def bubble(p):
    return p.inner_text(".cmp__bubble") if p.locator(".cmp__bubble").count() else ""


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for label, ctx in [("desk", dict(viewport={"width": 1280, "height": 800})),
                           ("m390", dict(viewport={"width": 390, "height": 760}, has_touch=True, is_mobile=True, device_scale_factor=2)),
                           ("m320", dict(viewport={"width": 320, "height": 640}, has_touch=True, is_mobile=True))]:
            c, p, errors = new_page(b, **ctx)
            p.clock.install()
            p.goto(URL)
            solve(p)
            p.wait_for_timeout(300)
            hs = lambda: p.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            # 1. подсветка вкладки
            check(f"{label}: при первом посещении подсвечен «Аватар» и есть подсказка",
                  p.locator(".toy--hint").count() == 1 and "Выбери своего помощника!" in p.inner_text(".toy__pointer")
                  and "Аватар" in p.inner_text(".toy--hint"))
            box = p.locator(".toy__pointer").bounding_box()
            vw = p.viewport_size["width"]
            check(f"{label}: подпись подсказки целиком на экране", box["x"] >= 0 and box["x"] + box["width"] <= vw, str(box))
            check(f"{label}: нет горизонтальной прокрутки на главной", hs())
            p.screenshot(path=f"{SHOTS}/{label}-1-hint.png")
            check(f"{label}: помощника ещё нет", p.locator(".cmp").count() == 0)
            run_for(p, 40000)
            check(f"{label}: без выбора помощник сам не появляется", p.locator(".cmp").count() == 0)
            # 2. выбор
            p.locator(".toy", has_text="Аватар").click()
            p.wait_for_selector(".avatar"); p.wait_for_timeout(300)
            p.click("[aria-label='Следующий персонаж']"); run_for(p, 800)
            name = p.inner_text(".av-name")
            p.click("text=Выбрать"); run_for(p, 1500)
            check(f"{label}: после «Выбрать» появилась плашка приветствия", p.locator(".cmp-toast").count() == 1, p.inner_text(".cmp-toast") if p.locator(".cmp-toast").count() else "")
            p.screenshot(path=f"{SHOTS}/{label}-2-greet.png")
            check(f"{label}: на странице выбора нет второго персонажа в углу", p.locator(".cmp").count() == 0)
            # 3. вернуться; подсказка исчезла
            p.click("text=Вернуться к ёлке"); p.wait_for_timeout(400)
            check(f"{label}: указатель на вкладку исчез после выбора", p.locator(".toy--hint, .toy__pointer").count() == 0)
            # 4. самостоятельное появление (15–25 с + тишина)
            run_for(p, 14000)
            check(f"{label}: раньше 15 с не появляется", p.locator(".cmp").count() == 0)
            check(f"{label}: до 40 с помощник сам приходит", step_until(p, ".cmp__bubble", 26000))
            check(f"{label}: помощник сам появился с репликой", p.locator(".cmp__bubble").count() == 1, bubble(p))
            p.wait_for_timeout(600)
            p.screenshot(path=f"{SHOTS}/{label}-3-appear.png")
            r = p.locator(".cmp__char").bounding_box()
            check(f"{label}: персонаж целиком в углу экрана", r["x"] >= 0 and r["y"] >= 0 and r["x"] + r["width"] <= vw and r["y"] + r["height"] <= p.viewport_size["height"] + 1, str(r))
            check(f"{label}: нет горизонтальной прокрутки с помощником", hs())
            # исчезает через 5–9 с
            run_for(p, 9500)
            p.wait_for_timeout(300)
            check(f"{label}: реплика исчезла, помощник ушёл", p.locator(".cmp").count() == 0)
            # 5. меню
            step_until(p, ".cmp__char", 5 * 60000, 1000)
            p.wait_for_timeout(700)
            p.click(".cmp__char"); p.wait_for_selector(".cmp__menu")
            labels = p.locator(".cmp__menu button").all_inner_texts()
            check(f"{label}: меню из пяти действий", labels == ["Поговорить со мной", "Покажи, что здесь есть", "Мне нужна подсказка", "Расскажи что-нибудь интересное", "Отдохни пока"], str(labels))
            p.screenshot(path=f"{SHOTS}/{label}-4-menu.png")
            seen = []
            for i in range(4):
                p.locator(".cmp__menu button").nth(i).click(); run_for(p, 100); p.wait_for_selector(".cmp__bubble"); p.wait_for_timeout(700)
                seen.append(bubble(p))
                if i == 1: p.screenshot(path=f"{SHOTS}/{label}-5-tour.png")
                p.click(".cmp__char"); p.wait_for_selector(".cmp__menu")
            check(f"{label}: каждое действие даёт свою реплику", len(set(seen)) == 4, " | ".join(seen))
            check(f"{label}: «Покажи, что здесь есть» называет игрушки", "«Письма»" in seen[1] and "{list}" not in seen[1])
            # повторы
            talk = []
            for i in range(5):
                p.locator(".cmp__menu button").nth(0).click(); run_for(p, 100); p.wait_for_selector(".cmp__bubble"); p.wait_for_timeout(300)
                talk.append(bubble(p)); p.click(".cmp__char"); p.wait_for_selector(".cmp__menu")
            check(f"{label}: одна реплика не идёт подряд", all(a != b2 for a, b2 in zip(talk, talk[1:])), str(len(set(talk))) + " разных из 5")
            # Escape
            p.keyboard.press("Escape"); p.wait_for_timeout(200)
            check(f"{label}: Escape закрывает меню", p.locator(".cmp__menu").count() == 0)
            # 6. отдых
            p.click(".cmp__char"); p.wait_for_selector(".cmp__menu")
            p.locator(".cmp__menu button").nth(4).click(); p.wait_for_timeout(700)
            run_for(p, 6000)
            check(f"{label}: «Отдохни пока» убирает помощника", p.locator(".cmp").count() == 0)
            run_for(p, 20 * 60000)
            check(f"{label}: во время отдыха сам не появляется", p.locator(".cmp").count() == 0)
            # память в хранилище
            mem = p.evaluate("""() => new Promise(r => { const q = indexedDB.open('new-year-gift'); q.onsuccess = () => { const g = q.result.transaction('content').objectStore('content').get('companion'); g.onsuccess = () => r(g.result); }; })""")
            check(f"{label}: память помощника записана отдельным ключом", bool(mem) and mem["greetedFor"] and mem["restUntil"] > 0 and len(mem["recent"]) > 0, str({k: (v if not isinstance(v, list) else len(v)) for k, v in mem.items()}))
            site = p.evaluate("""() => new Promise(r => { const q = indexedDB.open('new-year-gift'); q.onsuccess = () => { const g = q.result.transaction('content').objectStore('content').get('site'); g.onsuccess = () => r(g.result === undefined ? 'none' : 'site'); }; })""")
            check(f"{label}: память не смешана с содержимым сайта", site == "none")
            check(f"{label}: ошибок в консоли нет", not errors, "; ".join(errors[:3]))
            c.close()
        b.close()
    print(f"\n{sum(results)}/{len(results)} проверок пройдено")
    raise SystemExit(0 if all(results) else 1)


main()
