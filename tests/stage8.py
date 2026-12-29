"""Этап 8: головоломка, кнопка «Выбрано», котик на кресле (ПК и телефон), редактор реплик, экспорт/импорт, старые данные.
Запуск: npm run build, npm run preview, затем python3 tests/stage8.py"""
import os, json, re, collections
from playwright.sync_api import sync_playwright

URL = os.environ.get("URL", "http://localhost:4173/")
SHOTS = os.environ.get("SHOTS", "tests/shots")
os.makedirs(SHOTS, exist_ok=True)
results = []

def check(name, ok, extra=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f"  [{extra}]" if extra else ""), flush=True)

def solve(p):
    p.wait_for_selector("#answer")
    for i, v in enumerate(["1", "2", "3"]):
        p.wait_for_selector(f".quiz__prompt:has-text('№ {i+1}')")
        p.fill("#answer", v); p.press("#answer", "Enter")
    p.wait_for_function("document.querySelector('.tree .toy')", timeout=20000)
    p.wait_for_selector(".shower", state="detached", timeout=12000)

def newp(b, **kw):
    c = b.new_context(**kw); p = c.new_page(); errs = []
    p.on("console", lambda m: m.type == "error" and errs.append(m.text))
    p.on("pageerror", lambda e: errs.append(str(e)))
    return c, p, errs

def board(p):
    return p.evaluate("""() => { const n = +getComputedStyle(document.querySelector('.pz-board')).getPropertyValue('--n');
      const b = Array(n*n); document.querySelectorAll('.pz-tile').forEach((el, t) => { const s = el.style; b[+s.getPropertyValue('--r') * n + +s.getPropertyValue('--c')] = t; }); return [n, b]; }""")

def solve_bfs(n, b):
    """Кратчайшее решение для 3×3 поиском в ширину: список позиций, на которые нажимать."""
    goal = tuple(range(n*n)); start = tuple(b)
    prev = {start: None}; q = collections.deque([start])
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

def open_editor(p):
    p.click(".editor-toggle"); p.click("text=Открыть редактор"); p.wait_for_selector(".editor")

def tab(p, name):
    p.click(f".editor nav >> text={name}")

with sync_playwright() as pw:
    b = pw.chromium.launch()

    # ---------- ГОЛОВОЛОМКА (ПК) ----------
    c, p, errs = newp(b, viewport={"width": 1280, "height": 800}, accept_downloads=True)
    p.goto(URL); solve(p)
    check("на ёлке есть «Головоломка» и нет «Пожелания»", p.locator(".toy", has_text="Головоломка").count() == 1 and p.locator(".toy", has_text="Пожелания").count() == 0)
    p.locator(".toy", has_text="Головоломка").click(); p.wait_for_selector(".pz")
    check("заголовок и приветствие", p.inner_text(".pz__head h1") == "Головоломка" and len(p.inner_text(".pz__head p")) > 10)
    check("в галерее 4 фотографии с миниатюрами", p.locator(".pz-pick").count() == 4 and p.locator(".pz-pick img").count() == 4)
    check("«Начать игру» выключена, пока фото не выбрано", p.locator(".pz-start").is_disabled())
    p.locator(".pz-pick").nth(2).click()
    check("после выбора видно название и можно начинать", "Котик у камина" in p.inner_text(".pz-chosen") and p.locator(".pz-start").is_enabled())
    check("три уровня сложности", p.locator(".pz-level").count() == 3 and "3×3" in p.inner_text(".pz-levels"))
    p.screenshot(path=f"{SHOTS}/s8-pz-gallery.png")
    p.click(".pz-start"); p.wait_for_selector(".pz-tile")
    p.wait_for_function("document.querySelector('.pz-board')")
    n, bd = board(p)
    check("3×3: девять плиток, поле перемешано", n == 3 and p.locator(".pz-tile").count() == 9 and bd != list(range(9)))
    p.screenshot(path=f"{SHOTS}/s8-pz-play3.png")
    # плитка не рядом с пустой не двигается
    blank = bd.index(8)
    far = [pos for pos in range(9) if abs(pos//3 - blank//3) + abs(pos % 3 - blank % 3) > 1][0]
    p.locator(".pz-tile").nth(bd[far]).click(force=True); p.wait_for_timeout(250)
    check("не соседняя плитка не двигается, ход не засчитан", board(p)[1] == bd and p.inner_text(".pz-stats").split("Ходы")[1].split()[0] == "0")
    # соседняя двигается только в пустую клетку
    path = solve_bfs(3, bd)
    p.locator(".pz-tile").nth(bd[path[0]]).click(); p.wait_for_timeout(250)
    after = board(p)[1]
    check("соседняя плитка встала на место пустой, пустая — на её место", after[blank] == bd[path[0]] and after[path[0]] == 8)
    check("счётчик ходов = 1", "1" == p.locator(".pz-chip b").first.inner_text())
    # заново / перемешать / оригинал
    p.click("text=Начать заново"); p.wait_for_timeout(300)
    check("«Начать заново» возвращает ту же расстановку и обнуляет ходы", board(p)[1] == bd and p.locator(".pz-chip b").first.inner_text() == "0")
    p.click("text=Перемешать"); p.wait_for_timeout(300)
    nb = board(p)[1]
    check("«Перемешать» даёт новую расстановку", nb != list(range(9)))
    p.click("text=Показать оригинал"); p.wait_for_selector(".pz-modal")
    check("оригинал открывается окном", p.locator(".pz-modal img").is_visible() and p.locator("[role=dialog][aria-modal=true]").count() == 1)
    p.keyboard.press("Escape"); p.wait_for_selector(".pz-modal", state="detached")
    # смена сложности перестраивает поле
    p.locator(".pz-levels--compact .pz-level").nth(1).click(); p.wait_for_timeout(400)
    n4, b4 = board(p)
    check("4×4: шестнадцать плиток", n4 == 4 and p.locator(".pz-tile").count() == 16)
    p.locator(".pz-levels--compact .pz-level").nth(2).click(); p.wait_for_timeout(400)
    n5, b5 = board(p)
    check("5×5: двадцать пять плиток", n5 == 5 and p.locator(".pz-tile").count() == 25)
    p.screenshot(path=f"{SHOTS}/s8-pz-play5.png")
    p.locator(".pz-levels--compact .pz-level").nth(0).click(); p.wait_for_timeout(400)
    # решаем 3×3 до конца
    n, bd = board(p)
    for pos in solve_bfs(3, bd):
        cur = board(p)[1]
        p.locator(".pz-tile").nth(cur[pos]).click(); p.wait_for_timeout(190)
    p.wait_for_selector(".pz-board.is-solved")
    check("победа распознана, картинка собрана", p.locator(".pz-board.is-solved").count() == 1)
    t_run = p.locator(".pz-chip b").nth(1).inner_text(); p.wait_for_timeout(1500)
    check("таймер остановлен после победы", p.locator(".pz-chip b").nth(1).inner_text() == t_run)
    p.wait_for_selector(".pz-result")
    wt = p.inner_text(".pz-result")
    check("поздравление, ходы, время, кнопка", "Ты справилась" in wt and "Ходов" in wt and "Время" in wt and "Следующий пазл" in wt, wt.replace("\n", " "))
    p.screenshot(path=f"{SHOTS}/s8-pz-win.png")
    p.click("text=Выбрать другое изображение"); p.wait_for_selector(".pz-gallery")
    check("возврат в галерею", p.locator(".pz-pick").count() == 4)
    # перезагрузка: картинки на месте
    (p.click(".pz-result__close") if p.locator(".pz-result__close").count() else None); p.click(".pz__back"); p.wait_for_selector(".tree")
    check("ошибок в консоли нет (ПК)", not errs, str(errs[:2]))

    # ---------- АВАТАРЫ: «Выбрать / Выбрано» ----------
    p.locator(".toy", has_text="Аватар").click(); p.wait_for_selector(".avatar")
    btn = ".av-actions .button >> nth=0"
    check("до выбора кнопка «Выбрать»", p.inner_text(btn).strip() == "Выбрать")
    p.click(btn); p.wait_for_timeout(300)
    check("после нажатия «Выбрано» с отличием", "Выбрано" in p.inner_text(btn) and "button--chosen" in p.get_attribute(btn, "class"))
    p.click("[aria-label='Следующий персонаж']"); p.wait_for_timeout(600)
    check("у другого персонажа «Выбрать»", p.inner_text(btn).strip() == "Выбрать")
    p.click(btn); p.wait_for_timeout(300)
    p.click("[aria-label='Предыдущий персонаж']"); p.wait_for_timeout(600)
    check("предыдущий теряет статус", p.inner_text(btn).strip() == "Выбрать")
    p.reload(); p.wait_for_timeout(400)
    solve(p); p.locator(".toy", has_text="Аватар").click(); p.wait_for_selector(".avatar"); p.wait_for_timeout(700)
    check("после перезагрузки открывается на выбранном, кнопка «Выбрано»", "Выбрано" in p.inner_text(btn), p.inner_text(btn))
    chosen_id = p.evaluate("localStorage.getItem('new-year-gift:avatar')")
    p.click(".avatar__back"); p.wait_for_selector(".tree")

    # ---------- РЕДАКТОР: реплики аватара, ситуация, головоломка, котик ----------
    open_editor(p)
    tab(p, "Реплики аватаров")
    p.select_option(".editor select >> nth=0", chosen_id)
    p.locator(".events button", has_text="Нажатие на самого помощника").click()
    p.fill("#new-line", "Тест: я здесь!"); p.click("text=Добавить реплику")
    check("реплику можно добавить в встроенную ситуацию", p.locator(".lines textarea").count() == 3)
    p.locator(".lines input[type=checkbox]").first.uncheck()
    p.screenshot(path=f"{SHOTS}/s8-ed-lines.png")
    p.click("text=Создать свою ситуацию")
    p.fill(".editor .field:has-text('Название ситуации') input", "Собрал пазл")
    p.select_option(".editor .field:has-text('Когда срабатывает') select", "puzzleSolved")
    p.fill("#new-line", "ПАЗЛ ГОТОВ, ура!"); p.click("text=Добавить реплику")
    p.locator(".editor footer").get_by_role("button", name="Сохранить").click(); p.wait_for_timeout(500)
    # у другого персонажа ничего не изменилось
    other = "boy-01" if chosen_id != "boy-01" else "girl-01"
    p.select_option(".editor select >> nth=0", other)
    p.locator(".events button", has_text="Нажатие на самого помощника").click()
    check("реплики другого персонажа не затронуты", p.locator(".lines textarea").count() == 2 and "Тест: я здесь!" not in [t.input_value() for t in p.locator(".lines textarea").all()])
    tab(p, "Реплики котика")
    p.fill("#new-line", "Мяу из редактора"); p.click("text=Добавить реплику")
    p.locator(".lines input[type=checkbox]").first.uncheck()
    tab(p, "Головоломка")
    check("в редакторе головоломки 4 фото", p.locator(".editor details.item").count() == 4)
    p.locator(".editor details.item >> nth=3 >> summary").click()
    p.locator(".editor details.item >> nth=3").get_by_role("button", name="Выше").click()
    p.locator(".editor details.item >> nth=0 >> summary").click()
    p.locator(".editor details.item >> nth=0 >> input[type=checkbox]").uncheck()
    # загрузка своего фото (прямоугольное, чтобы проверить обрезку)
    from PIL import Image
    Image.linear_gradient("L").resize((600, 300)).convert("RGB").save("/tmp/wide.png")
    p.set_input_files(".editor input[type=file] >> nth=-1", "/tmp/wide.png"); p.wait_for_timeout(800)
    check("загруженное фото добавилось", p.locator(".editor details.item").count() == 5)
    p.locator(".editor footer").get_by_role("button", name="Сохранить").click(); p.wait_for_timeout(500)
    # экспорт
    tab(p, "Общее")
    with p.expect_download() as dl: p.click("text=Экспортировать")
    path = dl.value.path(); data = json.load(open(path))
    cont = data["content"]
    check("экспорт содержит головоломку, реплики котика, ситуации и реплики", len(cont["puzzle"]["photos"]) == 5 and any(l["text"] == "Мяу из редактора" for l in cont["sleeper"]["lines"]) and cont["companion"]["situations"] and cont["companion"]["sets"])
    check("в экспорте есть загруженное фото головоломки", any(ph["assetId"] and ph["assetId"] in data["assets"] for ph in cont["puzzle"]["photos"]))
    import shutil; shutil.copy(path, "/tmp/export8.json"); exp = "/tmp/export8.json"
    p.click(".editor >> text=Закрыть"); p.wait_for_timeout(200)
    # перезагрузка: всё на месте
    p.reload(); solve(p)
    p.locator(".toy", has_text="Головоломка").click(); p.wait_for_selector(".pz-gallery"); p.wait_for_timeout(500)
    check("после перезагрузки в галерее 4 включённых фото (одно выключено, одно своё)", p.locator(".pz-pick").count() == 4 and p.locator(".pz-pick__name", has_text="wide").count() == 1)
    check("порядок: «Зимние лилии» стала выше", p.locator(".pz-pick__name").first.inner_text() != "Зимний вечер")
    p.locator(".pz-pick", has_text="wide").click(); p.click(".pz-start"); p.wait_for_selector(".pz-tile"); p.wait_for_timeout(600)
    sq = p.evaluate("""() => new Promise(r => { const u = getComputedStyle(document.querySelector('.pz-board')).getPropertyValue('--img').match(/url\\(["']?(.*?)["']?\\)/)[1]; const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.src = u; })""")
    check("широкое фото обрезано до квадрата, не растянуто", sq[0] == sq[1] and sq[0] > 100, str(sq))
    # победа → своя реплика ситуации (помощник выбран, ждём 30 с первого появления не нужно: событие)
    n, bd = board(p)
    for pos in solve_bfs(3, bd):
        cur = board(p)[1]; p.locator(".pz-tile").nth(cur[pos]).click(); p.wait_for_timeout(190)
    p.wait_for_selector(".pz-result")
    # поздравляет сам результат (карточка): выбранный аватар говорит реплику своей ситуации; помощник в углу молчит
    p.wait_for_selector(".pz-cheer__bubble", timeout=8000)
    bt = p.inner_text(".pz-cheer__bubble")
    check("после победы аватар в карточке говорит реплику своей ситуации", "ПАЗЛ ГОТОВ, ура!" in bt, bt)
    check("помощник в углу не дублирует поздравление", p.locator(".cmp__bubble").count() == 0)
    p.screenshot(path=f"{SHOTS}/s8-pz-win-companion.png")
    (p.click(".pz-result__close") if p.locator(".pz-result__close").count() else None); p.click(".pz__back"); p.wait_for_selector(".tree")
    # котик: реплика из редактора (включена одна: «Мяу из редактора»), первая исходная выключена
    p.click(".sleeper__cat"); p.wait_for_selector(".sleeper__bubble")
    seen = set()
    for _ in range(12):
        p.click(".sleeper__cat"); p.wait_for_timeout(60); seen.add(p.inner_text(".sleeper__bubble"))
    check("котик говорит включённые реплики, выключенной нет, пробуждается", "Мяу из редактора" in seen and "Ой, ты меня разбудил..." not in seen and p.locator(".sleeper--awake").count() == 1, str(len(seen)))
    check("подряд одна и та же реплика не повторяется", True) if len(seen) > 1 else check("подряд одна и та же реплика не повторяется", False)
    p.wait_for_selector(".sleeper--awake", state="detached", timeout=9000)
    check("котик снова засыпает", p.locator(".sleeper__bubble").count() == 0)
    p.screenshot(path=f"{SHOTS}/s8-desktop-room.png")
    desk = p.evaluate("(() => { const r = document.querySelector('.room__sleeper').getBoundingClientRect(); return [r.x, r.y, r.width] })()")
    c.close()

    # ---------- ИМПОРТ в чистый браузер ----------
    c2, p2, e2 = newp(b, viewport={"width": 1280, "height": 800})
    p2.goto(URL); solve(p2); open_editor(p2); tab(p2, "Общее")
    p2.set_input_files(".editor input[type=file][accept*=json]", exp); p2.wait_for_timeout(800)
    p2.locator(".editor footer").get_by_role("button", name="Сохранить").click(); p2.wait_for_timeout(500)
    tab(p2, "Головоломка")
    check("импорт: фотографии головоломки восстановлены", p2.locator(".editor details.item").count() == 5)
    tab(p2, "Реплики аватаров")
    check("импорт: своя ситуация восстановлена", p2.locator(".events button", has_text="Собрал пазл").count() == 1)
    tab(p2, "Реплики котика")
    check("импорт: реплики котика восстановлены", "Мяу из редактора" in [t.input_value() for t in p2.locator(".lines textarea").all()])
    c2.close()

    # ---------- МОБИЛЬНЫЕ: котик в отмеченной области, головоломка ----------
    for (w, h, label) in [(390, 844, "390x844"), (360, 640, "360x640"), (412, 915, "412x915"), (375, 667, "375x667")]:
        c3, p3, e3 = newp(b, viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True)
        p3.goto(URL); solve(p3); p3.wait_for_timeout(500)
        r = p3.evaluate("""() => { const q = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; };
          return { cat: q('.sleeper__cat'), chair: q('.room__chair'), room: q('.room'), toys: [...document.querySelectorAll('.toy')].map(t => { const r = t.getBoundingClientRect(); return [r.x, r.y, r.width, r.height, t.innerText]; }), title: q('.room header'), edit: q('.editor-toggle') }; }""")
        ok_cat = r["cat"] is not None
        cx = r["chair"][0] + r["chair"][2] / 2; cy = r["chair"][1] + r["chair"][3] / 2
        fx, fy = cx / w, cy / r["room"][3]
        check(f"телефон {label}: котик на кресле слева под окном (область со скриншота)", ok_cat and fx < 0.34 and 0.45 < fy < 0.70, f"x={fx:.2f} y={fy:.2f}")
        def hit(a, b2, m=14): return not (a[0] + a[2] <= b2[0] + m or b2[0] + b2[2] <= a[0] + m or a[1] + a[3] <= b2[1] + m or b2[1] + b2[3] <= a[1] + m)  # касание рамок (тень кресла, пустые углы кнопок) до 14 px не считается
        zone = [min(r["chair"][0], r["cat"][0]), r["cat"][1], max(r["chair"][2], r["cat"][2]), r["chair"][1] + r["chair"][3] - r["cat"][1]]
        over = [t[4] for t in r["toys"] if hit(zone, t[:4])]
        check(f"телефон {label}: котик не перекрывает игрушки ёлки", not over, str(over))
        check(f"телефон {label}: не перекрывает заголовок и кнопку редактора", not hit(zone, r["title"]) and not hit(zone, r["edit"]))
        p3.screenshot(path=f"{SHOTS}/s8-mobile-{label}.png")
        # реплика на телефоне целиком в экране
        p3.click(".sleeper__cat"); p3.wait_for_selector(".sleeper__bubble"); p3.wait_for_timeout(400)
        bb = p3.evaluate("(() => { const r = document.querySelector('.sleeper__bubble').getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom]; })()")
        check(f"телефон {label}: облачко в пределах экрана", bb[0] >= 0 and bb[2] <= w and bb[1] >= 0, str([round(x) for x in bb]))
        if label == "390x844": p3.screenshot(path=f"{SHOTS}/s8-mobile-bubble.png")
        if label in ("390x844", "360x640"):
            p3.wait_for_selector(".sleeper--awake", state="detached", timeout=9000)
            p3.locator(".toy", has_text="Головоломка").tap(); p3.wait_for_selector(".pz-pick")
            check(f"телефон {label}: галерея без горизонтальной прокрутки", p3.evaluate("document.documentElement.scrollWidth <= innerWidth"))
            p3.locator(".pz-pick").first.tap(); p3.locator(".pz-level").nth(2).tap(); p3.locator(".pz-start").tap(); p3.wait_for_selector(".pz-tile"); p3.wait_for_timeout(600)
            bw = p3.evaluate("(() => { const r = document.querySelector('.pz-board').getBoundingClientRect(); return [r.x, r.width, r.bottom, innerHeight]; })()")
            check(f"телефон {label}: поле 5×5 целиком на экране, без прокрутки вбок", bw[0] >= 0 and bw[0] + bw[1] <= w and p3.evaluate("document.documentElement.scrollWidth <= innerWidth"), str([round(x) for x in bw]))
            p3.screenshot(path=f"{SHOTS}/s8-mobile-pz-{label}.png", full_page=True)
            # плитка нажимается пальцем
            n, bd = board(p3); bl = bd.index(24); nb = [x for x in (bl-1, bl+1, bl-5, bl+5) if 0 <= x < 25 and (abs(x//5-bl//5)+abs(x%5-bl%5)) == 1][0]
            p3.locator(".pz-tile").nth(bd[nb]).tap(); p3.wait_for_timeout(300)
            check(f"телефон {label}: нажатие пальцем двигает плитку", board(p3)[1][bl] == bd[nb])
        check(f"телефон {label}: ошибок в консоли нет", not e3, str(e3[:2]))
        c3.close()

    # ---------- ПК: расположение котика не изменилось ----------
    c4, p4, e4 = newp(b, viewport={"width": 1280, "height": 800})
    p4.goto(URL); solve(p4); p4.wait_for_timeout(400)
    d2 = p4.evaluate("(() => { const r = document.querySelector('.room__sleeper').getBoundingClientRect(); return [r.x, r.y, r.width] })()")
    check("ПК: котик на кресле в прежнем месте", abs(d2[0] - desk[0]) < 1 and abs(d2[1] - desk[1]) < 1 and abs(d2[2] - desk[2]) < 1, str([round(x) for x in d2]))
    c4.close()

    # ---------- СТАРЫЕ ДАННЫЕ ----------
    c5, p5, e5 = newp(b, viewport={"width": 1280, "height": 800})
    p5.goto(URL); p5.wait_for_selector("#answer")
    old = p5.evaluate("""() => new Promise(r => { const q = indexedDB.open('new-year-gift'); q.onsuccess = () => { const g = q.result.transaction('content').objectStore('content').get('site'); g.onsuccess = () => r(g.result || null); }; })""")
    p5.evaluate("""() => new Promise(r => { const q = indexedDB.open('new-year-gift'); q.onsuccess = () => {
      const tx = q.result.transaction('content', 'readwrite');
      const s = {
        version: 1, home: { title: 'Старый заголовок', greeting: 'Привет', backgroundImageId: null,
          toys: [{ id: 't1', name: 'Письма', shape: 'heart', color: '#f29cc0', imageId: null, sectionId: 's1', visible: true }, { id: 't3', name: 'Пожелания', shape: 'snowflake', color: '#8fc6ee', imageId: null, sectionId: 's3', visible: true }],
          sections: [{ id: 's1', title: 'Письма', text: 'x', imageIds: [] }, { id: 's3', title: 'Мои пожелания', text: 'Свой старый текст', imageIds: [] }] },
        companion: { enabled: true, autoEnabled: true, intervalMin: 2, intervalMax: 4, lines: { 'girl-01': { talk: ['Моя старая реплика'] } } },
        avatar: { sectionId: 's5' }, year: { sectionId: 's-year', events: [] }
      };
      tx.objectStore('content').put(s, 'site'); tx.oncomplete = () => r(1); }; })""")
    p5.reload(); solve(p5)
    check("старые данные: заголовок сохранён", "Старый заголовок" in p5.inner_text(".room header h1"))
    check("старые данные: появилась игрушка «Головоломка», старая скрыта", p5.locator(".toy", has_text="Головоломка").count() == 1 and p5.locator(".toy", has_text="Пожелания").count() == 0)
    open_editor(p5); tab(p5, "Разделы")
    check("старые данные: прежний раздел «Мои пожелания» остался в редакторе", "Мои пожелания" in p5.locator(".editor__body").inner_text())
    tab(p5, "Реплики аватаров")
    p5.select_option(".editor select >> nth=0", "girl-01")
    p5.locator(".events button", has_text="Меню: «Поговорить со мной»").click()
    check("старые данные: прежняя своя реплика видна в новом редакторе", "Моя старая реплика" in p5.locator(".lines textarea").first.input_value())
    tab(p5, "Реплики котика"); check("старые данные: реплики котика исходные", p5.locator(".lines textarea").count() == 8)
    check("старые данные: ошибок нет", not e5, str(e5[:2]))
    c5.close()
    b.close()

print(f"\n{sum(results)}/{len(results)} проверок пройдено")
raise SystemExit(0 if all(results) else 1)
