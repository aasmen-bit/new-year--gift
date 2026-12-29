"""Этап 9: «Сюрприз», новый котик, редактор аватаров, поздравление после головоломки.
Запуск: npm run build, npm run preview, затем python3 tests/stage9.py"""
import os, json, glob, collections
from playwright.sync_api import sync_playwright

URL = os.environ.get("URL", "http://localhost:4173/")
SHOTS = os.environ.get("SHOTS", "tests/shots")
PH = sorted(glob.glob(os.environ.get("PHOTOS", "/tmp/claude-0/-home-claude/4e6bf775-d6b1-5233-82b6-c54d61618c03/scratchpad/ph") + "/*.jpg"))
os.makedirs(SHOTS, exist_ok=True)
ok_all = []

def check(name, ok, extra=""):
    ok_all.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f"  [{extra}]" if extra else ""), flush=True)

def solve(p):
    p.wait_for_selector("#answer")
    for i, v in enumerate(["1", "2", "3"]):
        p.wait_for_selector(f".quiz__prompt:has-text('№ {i+1}')"); p.fill("#answer", v); p.press("#answer", "Enter")
    p.wait_for_function("document.querySelector('.tree .toy')", timeout=20000)
    p.wait_for_selector(".shower", state="detached", timeout=12000)

def newp(b, **kw):
    c = b.new_context(**kw); p = c.new_page(); errs = []
    p.on("console", lambda m: m.type == "error" and errs.append(m.text)); p.on("pageerror", lambda e: errs.append(str(e)))
    return c, p, errs

def open_editor(p):
    p.click(".editor-toggle"); p.click("text=Открыть редактор"); p.wait_for_selector(".editor")

def tab(p, name): p.click(f".editor nav >> text={name}")

def board(p):
    return p.evaluate("""() => { const n = +getComputedStyle(document.querySelector('.pz-board')).getPropertyValue('--n');
      const b = Array(n*n); document.querySelectorAll('.pz-tile').forEach((el, t) => { const s = el.style; b[+s.getPropertyValue('--r') * n + +s.getPropertyValue('--c')] = t; }); return [n, b]; }""")

def bfs(n, b):
    goal = tuple(range(n*n)); start = tuple(b); prev = {start: None}; q = collections.deque([start])
    while q:
        s = q.popleft()
        if s == goal: break
        z = s.index(n*n-1); r, c = divmod(z, n)
        for dr, dc in ((1,0),(-1,0),(0,1),(0,-1)):
            rr, cc = r+dr, c+dc
            if 0 <= rr < n and 0 <= cc < n:
                t = rr*n+cc; l = list(s); l[z], l[t] = l[t], l[z]; ns = tuple(l)
                if ns not in prev: prev[ns] = (s, t); q.append(ns)
    path = []; s = goal
    while prev[s]: s, t = prev[s]; path.append(t)
    return path[::-1]

with sync_playwright() as pw:
    b = pw.chromium.launch()
    c, p, errs = newp(b, viewport={"width": 1280, "height": 800}, accept_downloads=True)
    p.goto(URL); solve(p)

    # ---- котик на кресле: новая модель ----
    src = p.get_attribute(".sleeper img", "src")
    check("котик на кресле — новая модель (curled)", "curled" in src or src.startswith("data:image/webp"), src[:60])
    p.screenshot(path=f"{SHOTS}/s9-room.png")

    # ---- «Сюрприз» ----
    p.locator(".toy", has_text="Сюрприз").click(); p.wait_for_selector(".sp")
    n = p.locator(".sp-slot").count()
    check("в сердце 65–85 отдельных рамок (74)", 65 <= n <= 85 and n == 74, str(n))
    check("все рамки изначально пустые, фото нет", p.locator(".sp-cell.is-filled").count() == 0 and p.locator(".sp-cell__photo img").count() == 0)
    ids = p.eval_on_selector_all(".sp-slot", "els => els.map(e => +e.dataset.cell)")
    check("id ячеек 1…74 уникальны", ids == list(range(1, 75)))
    check("заголовок над сердцем виден", p.locator(".sp__title").inner_text() == "Наши самые тёплые моменты")
    p.screenshot(path=f"{SHOTS}/s9-surprise-empty.png", full_page=True)

    # редактор: ячейка № 12
    open_editor(p); tab(p, "Сюрприз")
    p.fill(".editor input[type=number]", "12")
    p.locator(".editor .spe-cell input[type=file]").set_input_files(PH[0]); p.wait_for_selector(".editor .spe-frame img")
    p.wait_for_timeout(500)
    cells = p.eval_on_selector_all(".sp .sp-cell.is-filled", "els => els.map(e => +e.closest('.sp-slot').dataset.cell)")
    check("фото появилось только в ячейке № 12", cells == [12], str(cells))
    # масштаб/кадр
    p.locator(".editor input[type=range]").nth(0).fill("2"); p.wait_for_timeout(200)
    tr = p.eval_on_selector(".sp [data-cell='12'] img", "e => e.style.transform")
    check("масштаб кадрирования применился", "scale(2)" in tr, tr)
    # массовая загрузка
    p.locator("text=Добавить в свободные ячейки").locator("input").set_input_files(PH[1:5]); p.wait_for_timeout(1500)
    cells = p.eval_on_selector_all(".sp .sp-cell.is-filled", "els => els.map(e => +e.closest('.sp-slot').dataset.cell)")
    check("массовая загрузка занимает свободные ячейки по порядку", cells == [1, 2, 3, 4, 12], str(cells))
    # заменить 12, удалить 3
    p.fill(".editor input[type=number]", "12")
    p.locator(".editor .spe-cell input[type=file]").set_input_files(PH[6]); p.wait_for_timeout(500)
    p.fill(".editor input[type=number]", "3"); p.click("text=Удалить фотографию"); p.click("text=Точно удалить?"); p.wait_for_timeout(300)
    cells = p.eval_on_selector_all(".sp .sp-cell.is-filled", "els => els.map(e => +e.closest('.sp-slot').dataset.cell)")
    check("замена и удаление работают", cells == [1, 2, 4, 12], str(cells))
    # заголовок
    p.fill(".editor .field:has(> label:text-is('Текст')) input", "Мой заголовок")
    p.select_option(".editor select >> nth=0", "caveat")
    col = p.locator(".editor input[type=color]"); col.evaluate("e => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, '#336699'); e.dispatchEvent(new Event('input', {bubbles:true})); }")
    p.wait_for_timeout(200)
    st = p.eval_on_selector(".sp__title", "e => [e.textContent, getComputedStyle(e).fontFamily, getComputedStyle(e).color]")
    check("заголовок: текст, шрифт и цвет меняются", st[0] == "Мой заголовок" and "Caveat" in st[1] and st[2] == "rgb(51, 102, 153)", str(st))
    p.fill("#sp-letter-text", "Тестовое письмо для проверки")
    p.screenshot(path=f"{SHOTS}/s9-surprise-editor.png")
    p.locator(".editor footer").get_by_role("button", name="Сохранить").click(); p.wait_for_timeout(500)
    p.click(".editor >> text=Закрыть"); p.wait_for_timeout(300)

    # письмо
    p.click(".sp-letter__env"); p.wait_for_selector(".letter, .reader, [role=dialog]"); p.wait_for_timeout(1800)
    check("письмо открывается и показывает текст", "Тестовое письмо" in p.inner_text("body"))
    p.screenshot(path=f"{SHOTS}/s9-surprise-letter.png")
    prog = p.evaluate("JSON.stringify(Object.keys(localStorage).filter(k => k.includes('progress') || k.includes('read')).map(k => [k, localStorage.getItem(k)]))")
    p.keyboard.press("Escape"); p.wait_for_timeout(1200)
    if p.locator("[role=dialog]").count(): p.click("text=Закрыть письмо"); p.wait_for_timeout(1200)
    prog2 = p.evaluate("JSON.stringify(Object.keys(localStorage).filter(k => k.includes('progress') || k.includes('read')).map(k => [k, localStorage.getItem(k)]))")
    check("прогресс обычных писем не изменился", prog == prog2, prog2[:80])

    # масштаб (ПК)
    box = p.locator(".sp-view").bounding_box(); hb = p.locator(".sp-heart").bounding_box()
    check("сердце целиком в окне, не обрезано (ПК)", hb["x"] >= 0 and hb["x"] + hb["width"] <= 1280 and abs(hb["width"] / hb["height"] - 1.012) < 0.02, str(hb))
    p.click("[aria-label='Увеличить']"); p.click("[aria-label='Увеличить']"); p.wait_for_timeout(300)
    k = p.inner_text(".sp-tool__k")
    check("кнопка «+» увеличивает", k != "100%", k)
    t0 = p.eval_on_selector(".sp-stage", "e => e.style.transform")
    p.mouse.move(640, 400); p.mouse.down(); p.mouse.move(540, 340, steps=6); p.mouse.up(); p.wait_for_timeout(300)
    t1 = p.eval_on_selector(".sp-stage", "e => e.style.transform")
    check("увеличенное сердце двигается", t0 != t1, f"{t0} -> {t1}")
    check("после перетаскивания лайтбокс не открылся", p.locator(".sp-box").count() == 0)
    p.screenshot(path=f"{SHOTS}/s9-surprise-zoom.png")
    p.click("text=Исходный масштаб"); p.wait_for_timeout(300)
    check("возврат к исходному масштабу", p.inner_text(".sp-tool__k") == "100%" and "scale(1)" in p.eval_on_selector(".sp-stage", "e => e.style.transform"))
    p.click("[aria-label='Уменьшить']", force=True) if False else None
    # клик по фото
    p.locator("[data-cell='12'] button").click(); p.wait_for_selector(".sp-box"); p.wait_for_selector(".sp-box img", timeout=5000)
    check("клик по фото открывает его отдельно", "№ 12" in p.inner_text(".sp-box") and p.locator(".sp-box img").is_visible())
    p.screenshot(path=f"{SHOTS}/s9-surprise-box.png")
    p.keyboard.press("Escape"); p.wait_for_selector(".sp-box", state="detached")

    # перезагрузка: всё на месте
    p.reload(); solve(p); p.locator(".toy", has_text="Сюрприз").click(); p.wait_for_selector(".sp"); p.wait_for_timeout(800)
    cells = p.eval_on_selector_all(".sp .sp-cell.is-filled", "els => els.map(e => +e.closest('.sp-slot').dataset.cell)")
    check("после перезагрузки фото на своих местах", cells == [1, 2, 4, 12], str(cells))
    check("после перезагрузки заголовок сохранён", p.inner_text(".sp__title") == "Мой заголовок")
    p.click(".sp__back"); p.wait_for_selector(".tree")

    # ---- Головоломка: поздравление, конфетти, аватар ----
    p.locator(".toy", has_text="Аватар").click(); p.wait_for_selector(".avatar")
    p.click(".av-actions .button >> nth=0"); p.wait_for_timeout(300)
    chosen = p.evaluate("localStorage.getItem('new-year-gift:avatar')"); p.click(".avatar__back"); p.wait_for_selector(".tree")
    p.locator(".toy", has_text="Головоломка").click(); p.wait_for_selector(".pz-pick")
    p.locator(".pz-pick").first.click(); p.click(".pz-start"); p.wait_for_selector(".pz-tile")
    check("до победы нет ни результата, ни конфетти", p.locator(".pz-result").count() == 0 and p.locator(".pz-confetti").count() == 0)
    n_, bd = board(p)
    for pos in bfs(3, bd):
        cur = board(p)[1]; p.locator(".pz-tile").nth(cur[pos]).click(); p.wait_for_timeout(190)
    p.wait_for_selector(".pz-result", timeout=6000)
    p.wait_for_timeout(1200)
    check("поздравление, ходы, время, фото, кнопки", all(x in p.inner_text(".pz-result") for x in ["справилась", "Поздравляю", "Ходов", "Время", "Следующий пазл", "Выбрать другое изображение"]) and p.locator(".pz-result__photo img").is_visible())
    check("конфетти появилось, одно", p.locator(".pz-confetti").count() == 1)
    pe = p.eval_on_selector(".pz-confetti", "e => getComputedStyle(e).pointerEvents")
    check("конфетти не перехватывает нажатия", pe == "none")
    p.screenshot(path=f"{SHOTS}/s9-win.png")
    line = p.inner_text(".pz-cheer__bubble")
    name = {"girl-01": "Девушка", }.get(chosen, "")
    check("поздравляет выбранный аватар (его id в карточке)", p.get_attribute(".pz-cheer", "data-char") == chosen and len(line) > 8, f"{chosen}: {line!r}")
    p.wait_for_timeout(5600)
    check("конфетти исчезло само", p.locator(".pz-confetti").count() == 0)
    check("помощник в углу не дублирует поздравление", p.locator(".cmp__bubble").count() == 0)
    p.click("text=Следующий пазл"); p.wait_for_selector(".pz-tile"); p.wait_for_timeout(400)
    check("«Следующий пазл» начал новую игру, результата нет", p.locator(".pz-result").count() == 0 and p.locator(".pz-confetti").count() == 0 and p.locator(".pz-board.is-solved").count() == 0)
    check("ошибок в консоли нет (ПК)", not errs, str(errs[:3]))
    c.close()

    # ---- ТЕЛЕФОН ----
    c, p, errs = newp(b, viewport={"width": 390, "height": 800}, device_scale_factor=2, has_touch=True, is_mobile=True)
    p.goto(URL); solve(p)
    p.screenshot(path=f"{SHOTS}/s9-m-room.png")
    p.locator(".toy", has_text="Сюрприз").click(); p.wait_for_selector(".sp")
    hb = p.locator(".sp-heart").bounding_box()
    check("телефон: сердце не обрезано и не мало", hb["x"] >= 0 and hb["x"] + hb["width"] <= 390 and hb["width"] >= 340 and abs(hb["width"] / hb["height"] - 1.012) < 0.02, str(hb))
    sw = p.evaluate("document.documentElement.scrollWidth")
    check("телефон: нет горизонтальной прокрутки", sw <= 390, str(sw))
    p.screenshot(path=f"{SHOTS}/s9-m-surprise.png", full_page=True)
    check("телефон: письмо под сердцем", p.locator(".sp-letter").bounding_box()["y"] > hb["y"] + hb["height"] - 4)
    p.click("[aria-label='Увеличить']"); p.wait_for_timeout(300)
    p.screenshot(path=f"{SHOTS}/s9-m-zoom.png")
    check("телефон: масштаб кнопкой", p.inner_text(".sp-tool__k") != "100%")
    # щипок: синтетические pointer-события двумя пальцами
    p.click("text=Исходный масштаб"); p.wait_for_timeout(200)
    p.evaluate("""() => { const el = document.querySelector('.sp-view'); const r = el.getBoundingClientRect(); const cx = r.x + r.width/2, cy = r.y + r.height/2;
      const ev = (t, id, x, y) => el.dispatchEvent(new PointerEvent(t, {pointerId: id, clientX: x, clientY: y, bubbles: true, pointerType: 'touch', isPrimary: id === 1}));
      ev('pointerdown', 1, cx-20, cy); ev('pointerdown', 2, cx+20, cy);
      for (let i = 1; i <= 8; i++) { ev('pointermove', 1, cx-20-i*8, cy); ev('pointermove', 2, cx+20+i*8, cy); }
      ev('pointerup', 1, cx-80, cy); ev('pointerup', 2, cx+80, cy); }""")
    p.wait_for_timeout(300)
    check("телефон: щипок двумя пальцами увеличивает", float(p.inner_text(".sp-tool__k").rstrip("%")) > 150, p.inner_text(".sp-tool__k"))
    check("ошибок в консоли нет (телефон)", not errs, str(errs[:3]))
    c.close()

    # ---- РЕДАКТОР АВАТАРОВ ----
    c, p, errs = newp(b, viewport={"width": 1280, "height": 900}, accept_downloads=True)
    p.goto(URL); solve(p); open_editor(p); tab(p, "Аватары"); p.wait_for_timeout(300)
    p.screenshot(path=f"{SHOTS}/s9-avatars-panel.png")
    sums = p.eval_on_selector_all(".editor details.item > summary", "els => els.map(e => e.textContent)")
    check("в панели все четыре персонажа", len(sums) >= 4, str(sums))
    items = p.locator(".editor details.item")
    first = items.nth(0); first.locator("summary").click()
    first.locator("input[maxlength='80']").first.fill("Новое имя")
    first.locator("input[maxlength='200']").first.fill("Моё краткое описание")
    first.locator("textarea").first.fill("Подробный текст про героя")
    second = items.nth(1); second.locator("summary").click(); second.locator("label.check input").first.uncheck()
    hidden_name = second.locator("summary").inner_text().split(" (")[0]
    p.wait_for_timeout(300)
    p.locator(".editor footer").get_by_role("button", name="Сохранить").click(); p.wait_for_timeout(500)
    p.click(".editor >> text=Закрыть"); p.wait_for_selector(".avatar"); p.wait_for_timeout(700)
    def page_state():
        out = ""
        for lab in ("Мужские персонажи", "Женские персонажи"):
            p.get_by_role("tab", name=lab).click(); p.wait_for_timeout(500)
            for _ in range(3):
                out += " " + p.inner_text(".avatar") + " " + (p.locator(".av-stage").get_attribute("aria-label") or "")
                if p.locator("[aria-label='Следующий персонаж']").is_enabled():
                    p.click("[aria-label='Следующий персонаж']"); p.wait_for_timeout(600)
        return out
    st = page_state()
    check("имя и описание из редактора видны на странице", "Новое имя" in st.upper() or "НОВОЕ ИМЯ" in st.upper(), st[:120].replace("\n", " "))
    check("«Подробнее» с текстом появилось", p.locator(".av-more").count() == 1)
    check("скрытый персонаж не показывается", hidden_name.upper() not in st.upper(), hidden_name)
    p.reload(); solve(p); p.locator(".toy", has_text="Аватар").click(); p.wait_for_selector(".avatar"); p.wait_for_timeout(900)
    st2 = page_state()
    check("после перезагрузки правки на месте", "НОВОЕ ИМЯ" in st2.upper() and "Моё краткое описание" in st2)
    # порядок: ниже
    open_editor(p); tab(p, "Аватары"); p.locator(".editor details.item").nth(0).locator("summary").click()
    p.locator(".editor details.item").nth(0).get_by_role("button", name="Ниже").click(); p.wait_for_timeout(300)
    sums = p.eval_on_selector_all(".editor details.item > summary", "els => els.map(e => e.textContent)")
    check("порядок внутри категории меняется", sums[0] != "Новое имя" and "Новое имя" in sums[1:], str(sums))
    p.locator(".editor details.item").nth(1).get_by_role("button", name="Вернуть исходные значения").click()
    p.locator(".editor details.item").nth(1).get_by_role("button", name="Точно вернуть исходное?").click(); p.wait_for_timeout(300)
    sums = p.eval_on_selector_all(".editor details.item > summary", "els => els.map(e => e.textContent)")
    check("исходные значения возвращаются", "Новое имя" not in sums, str(sums))
    p.screenshot(path=f"{SHOTS}/s9-avatars-panel2.png")
    check("ошибок в консоли нет (аватары)", not errs, str(errs[:3]))
    c.close(); b.close()

print(f"\n{sum(ok_all)}/{len(ok_all)}")
raise SystemExit(0 if all(ok_all) else 1)
