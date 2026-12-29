"""Pixel Companions: сохранение после перезагрузки, письма, окна поверх, редактор. Запуск как companion.py."""
import os, re
from playwright.sync_api import sync_playwright
import importlib.util, sys
spec = importlib.util.spec_from_file_location("c1", os.path.join(os.path.dirname(__file__), "companion.py"))
src = open(spec.origin, encoding="utf-8").read().replace("\nmain()\n", "\n")
ns = {}
exec(compile(src, "companion.py", "exec"), ns)
solve, run_for, step_until, new_page, bubble, URL, SHOTS = (ns[k] for k in ["solve", "run_for", "step_until", "new_page", "bubble", "URL", "SHOTS"])
results = []


def check(name, ok, extra=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f"  [{extra}]" if extra else ""))


GIRL2_GREET = ["Ура, мы теперь команда! Я буду показывать тебе тут всё-всё!", "Привет-привет! Столько всего интересного, не терпится начать!"]
GIRL2_LETTERS = ["Письма! Обожаю читать письма!", "Здесь столько конвертов! Какой откроем первым?"]
GIRL2_LETTER = ["Ну как тебе? Правда здорово? Давай следующее!", "Вот это да! Хочется читать ещё и ещё!"]


def wait_gone(p, sel, max_ms=14000):
    for _ in range(max_ms // 500):
        if not p.locator(sel).count(): return True
        run_for(p, 500)
    return False


with sync_playwright() as pw:
    b = pw.chromium.launch()
    c, p, errors = new_page(b, viewport={"width": 1280, "height": 800})
    p.clock.install(); p.goto(URL); solve(p)
    p.locator(".toy", has_text="Аватар").click(); p.wait_for_selector(".avatar"); p.wait_for_timeout(300)
    p.click("[aria-label='Следующий персонаж']"); run_for(p, 800)
    p.click("text=Выбрать"); run_for(p, 1500)
    greet = p.inner_text(".cmp-toast")
    check("приветствие после выбора из списка приветствий персонажа", greet in GIRL2_GREET, greet)
    # выбор уже сохранён отдельно: второй раз «Выбрать» не здоровается заново
    p.click("text=Выбрано"); run_for(p, 12000)  # после выбора кнопка называется «Выбрано»
    check("повторное «Выбрать» того же персонажа не повторяет приветствие", p.locator(".cmp-toast").count() == 0)
    p.click("text=Вернуться к ёлке"); p.wait_for_timeout(300)
    # --- перезагрузка ---
    p.reload(); p.clock.install(); solve(p); p.wait_for_timeout(400)
    check("после перезагрузки подсвечивать вкладку больше не нужно", p.locator(".toy--hint, .toy__pointer").count() == 0)
    mem = p.evaluate("""() => new Promise(r => { const q = indexedDB.open('new-year-gift'); q.onsuccess = () => { const g = q.result.transaction('content').objectStore('content').get('companion'); g.onsuccess = () => r(g.result); }; })""")
    check("память пережила перезагрузку", mem and mem["greetedFor"] == "girl-02", str(mem and mem["greetedFor"]))
    saved = p.evaluate("localStorage.getItem('new-year-gift:companion')")
    check("есть запасная копия памяти в localStorage", bool(saved) and '"girl-02"' in saved)
    check("после перезагрузки приходит тот же выбранный персонаж", step_until(p, ".cmp[data-char='girl-02']", 60000, 1000))
    t = bubble(p)
    # главная после вступления: первая реакция (экран вступления закончился, пауза 20 с между репликами соблюдается)
    check("после перезагрузки приветствие не повторяется", t not in GIRL2_GREET, t)
    wait_gone(p, ".cmp")
    # --- письма ---
    run_for(p, 25000)
    p.locator(".toy", has_text="Письма").click(); p.wait_for_selector(".letters")
    ok = step_until(p, ".cmp__bubble", 5000)
    check("переход в письма: помощник реагирует", ok and bubble(p) in GIRL2_LETTERS, bubble(p))
    p.screenshot(path=f"{SHOTS}/flow-letters.png")
    wait_gone(p, ".cmp"); run_for(p, 25000)
    p.locator('[data-id="letter-3"] .envelope').click(); p.wait_for_selector(".reader--reading", timeout=8000)
    run_for(p, 2500)
    check("при открытом письме помощника нет", p.locator(".cmp").count() == 0)
    run_for(p, 40000)
    check("самостоятельные появления не прерывают чтение письма", p.locator(".cmp").count() == 0)
    p.click(".reader__close"); p.wait_for_selector(".reader", state="detached")
    ok = step_until(p, ".cmp__bubble", 9000)
    check("после чтения письма помощник реагирует", ok and bubble(p) in GIRL2_LETTER, bubble(p))
    wait_gone(p, ".cmp")
    # --- возврат на главную и «Наш год» ---
    run_for(p, 25000)
    p.click("text=Вернуться к ёлке"); p.wait_for_selector(".tree")
    ok = step_until(p, ".cmp__bubble", 5000)
    GIRL2_BACK = ["Мы снова у ёлки! А что ещё не открывали?", "Вернулись! Осталось ещё столько всего!"]
    check("возвращение к ёлке: реакция", ok and bubble(p) in GIRL2_BACK, bubble(p))
    check("страницы сменились, помощник на месте и не сломан", p.locator(".cmp").count() <= 1 and not errors, "; ".join(errors[:2]))

    # --- редактор ---
    p.goto(URL + "#edit"); p.reload(); p.clock.install()
    p.wait_for_selector(".gate"); p.click("text=Открыть редактор"); p.wait_for_selector(".editor")
    p.click(".editor nav >> text=Помощники"); p.wait_for_selector("text=Помощники включены")
    p.screenshot(path=f"{SHOTS}/flow-editor.png")
    p.click(".editor nav >> text=Реплики аватаров")
    p.locator(".editor button[aria-pressed]", has_text="Приветствие посетителя").click()
    p.get_by_label("Реплика 1", exact=True).fill("Моя первая реплика")
    check("правка реплик делает черновик несохранённым", p.locator(".editor__status--dirty").count() == 1)
    p.click("text=Сохранить"); p.wait_for_selector(".editor__status--saved")
    p.click(".editor nav >> text=Помощники"); p.locator("input[type=checkbox]").nth(0).click()  # «Помощники включены» → выкл
    p.click("text=Сохранить"); p.wait_for_selector(".editor__status--saved")
    p.click("text=Закрыть"); p.wait_for_timeout(300)
    p.reload(); p.clock.install(); solve(p)
    run_for(p, 3 * 60000)
    check("выключенные в редакторе помощники не появляются", p.locator(".cmp").count() == 0)
    saved = p.evaluate("""() => new Promise(r => { const q = indexedDB.open('new-year-gift'); q.onsuccess = () => { const g = q.result.transaction('content').objectStore('content').get('site'); g.onsuccess = () => r(g.result.companion); }; })""")
    check("настройки помощников и свои реплики записаны в содержимое", saved and saved["enabled"] is False and list(saved["sets"].values())[0]["greet"][0]["text"] == "Моя первая реплика", str(saved)[:120])
    c.close()
    b.close()
print(f"\n{sum(results)}/{len(results)} проверок пройдено")
raise SystemExit(0 if all(results) else 1)
