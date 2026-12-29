"""Сквозная проверка собранного сайта. Запуск: npm run build, npm run preview, затем python3 tests/e2e.py"""
import json, os, sys, base64, struct, zlib
from playwright.sync_api import sync_playwright

URL = os.environ.get("URL", "http://localhost:4173/")
SHOTS = os.environ.get("SHOTS", "tests/shots")
os.makedirs(SHOTS, exist_ok=True)
results = []

def check(name, ok, extra=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f"  [{extra}]" if extra else ""))

def png(path, w=600, h=400):
    row = b"\x00" + bytes((200, 90, 150)) * w
    def chunk(t, d): return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(row * h)) + chunk(b"IEND", b""))

def no_hscroll(p):
    return p.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

def answer(p, v):
    p.fill("#answer", v); p.press("#answer", "Enter")

def mood(p): return p.get_attribute(".cat", "data-mood")

def run(browser, label, **ctx_args):
    ctx = browser.new_context(**ctx_args)
    p = ctx.new_page()
    errors = []
    p.on("console", lambda m: m.type in ("error", "warning") and errors.append(m.text))
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(URL); p.wait_for_selector("#answer")
    p.wait_for_timeout(500)
    ph, q = p.locator(".photo").bounding_box(), p.locator(".quiz__card").bounding_box()
    if label == "desktop":
        check("ПК: фото слева, вопросы справа", ph["x"] + ph["width"] < q["x"])
    else:
        check(f"{label}: фото сверху, вопросы ниже", ph["y"] + ph["height"] < q["y"])
    check(f"{label}: нет горизонтальной прокрутки (вступление)", no_hscroll(p))
    p.screenshot(path=f"{SHOTS}/{label}-1-intro.png", full_page=True)

    p.click("button[type=submit]")
    check(f"{label}: пустой ответ обработан", "напиши" in p.inner_text("#feedback").lower())
    answer(p, "9")
    check(f"{label}: неверный ответ — грустный котик", mood(p) == "sad" and "1" in p.inner_text(".quiz__prompt"))
    p.screenshot(path=f"{SHOTS}/{label}-2-sad.png")
    for i, v in enumerate(["1", "2", "3"]):
        p.wait_for_selector(f".quiz__prompt:has-text('№ {i+1}')")
        answer(p, v)
        check(f"{label}: вопрос {i+1} принят, котик радуется", mood(p) == "happy")
        if i < 2: p.wait_for_selector(f".quiz__prompt:has-text('№ {i+2}')")
    p.wait_for_selector(".quiz__success")
    check(f"{label}: финальное сообщение и особая радость", "Поздравляю" in p.inner_text(".quiz__success") and mood(p) == "celebrate")
    p.wait_for_timeout(600); p.screenshot(path=f"{SHOTS}/{label}-3-success.png")
    check(f"{label}: переход не мгновенный", p.locator(".shower").count() == 0)
    p.wait_for_selector(".shower", timeout=6000)
    p.wait_for_timeout(2800); p.screenshot(path=f"{SHOTS}/{label}-4-falling.png")
    p.wait_for_function("document.querySelector('.tree')", timeout=12000)
    p.screenshot(path=f"{SHOTS}/{label}-5-covered.png")
    p.wait_for_selector(".shower", state="detached", timeout=8000)
    p.wait_for_timeout(500)
    check(f"{label}: цветы убраны, открыт основной сайт", p.locator(".tree .toy").count() == 6)
    check(f"{label}: нет горизонтальной прокрутки (ёлка)", no_hscroll(p))
    p.screenshot(path=f"{SHOTS}/{label}-6-tree.png", full_page=True)

    opened = 0
    for i in range(6):
        toy = p.locator(".toy").nth(i)
        name = toy.inner_text().strip()
        toy.click(); p.wait_for_selector("main h1")
        opened += (p.inner_text("main h1") == name) or (name == "Сюрприз" and p.locator(".sp").count() == 1)
        if i == 0:
            p.screenshot(path=f"{SHOTS}/{label}-7-section.png")
            p.go_back()
        else:
            (p.click(".pz-result__close") if p.locator(".pz-result__close").count() else None); p.click(".section__back, .letters__back, .year__back, .avatar__back, .pz__back, .sp__back")
        p.wait_for_selector(".tree")
    check(f"{label}: все игрушки открывают разделы и есть возврат", opened == 6, f"{opened}/6")
    p.locator(".toy").first.focus(); p.keyboard.press("Enter")
    check(f"{label}: первая игрушка открывает письма (с клавиатуры)", p.locator(".envelope").count() == 50)
    check(f"{label}: консоль без ошибок", not errors, "; ".join(errors[:3]))
    ctx.close()

def editor(browser, size, label):
    ctx = browser.new_context(viewport=size, accept_downloads=True)
    p = ctx.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pic = f"{SHOTS}/test-photo.png"; png(pic)
    def open_editor():
        p.click(".editor-toggle"); p.click("text=Открыть редактор"); p.wait_for_selector(".editor")
    p.goto(URL); p.wait_for_selector("#answer"); open_editor()
    p.screenshot(path=f"{SHOTS}/{label}-editor.png")
    p.locator(".editor__body input[type=file]").first.set_input_files(pic)
    p.wait_for_selector(".photo img")
    check(f"{label}: фото загружено и видно до сохранения", "несохранённые" in p.inner_text(".editor__status"))
    p.click("text=Отменить")
    check(f"{label}: отмена убирает несохранённое", p.locator(".photo img").count() == 0)
    p.locator(".editor__body input[type=file]").first.set_input_files(pic)
    p.wait_for_selector(".photo img")
    p.locator(".item summary").first.click()
    p.get_by_label("Вопрос", exact=True).first.fill("Какая дата?")
    p.get_by_label("Тип ответа").first.select_option("date")
    p.get_by_label("Правильная дата").fill("2026-12-31")
    p.get_by_role("button", name="Ниже").first.click()
    p.get_by_label("Заголовок", exact=True).fill("Мой заголовок")
    p.click(".editor footer >> text=Сохранить")
    p.wait_for_selector("text=Сохранено в этом браузере")
    check(f"{label}: сохранение подтверждается", True)
    p.click(".editor nav >> text=Котик")
    p.locator(".editor__body input[type=file]").first.set_input_files(pic)
    p.wait_for_selector(".cat__custom")
    check(f"{label}: картинка котика заменяется", True)
    p.click(".editor nav >> text=Ёлка")
    p.click("text=Добавить игрушку с разделом")
    check(f"{label}: игрушка добавляется", p.locator(".tree .toy").count() == 7)
    p.locator(".item summary").nth(0).click()
    p.get_by_label("Название игрушки").first.fill("Письмо")
    p.get_by_label("Показывать на ёлке").nth(0).uncheck()
    check(f"{label}: игрушка скрывается", p.locator(".tree .toy").count() == 6)
    p.click(".editor footer >> text=Сохранить"); p.wait_for_selector("text=Сохранено в этом браузере")
    p.reload(); p.wait_for_selector("#answer")
    p.wait_for_selector(".photo img"); p.wait_for_selector(".cat__custom")
    check(f"{label}: всё сохраняется после перезагрузки", p.inner_text("h1") == "Мой заголовок" and "№ 2" in p.inner_text(".quiz__prompt"))
    answer(p, "2"); p.wait_for_selector("#answer[type=date]")
    p.fill("#answer", "2026-12-31"); p.press("#answer", "Enter")
    check(f"{label}: ответ-дата принимается", mood(p) == "happy")

    open_editor()
    p.click(".editor nav >> text=Общее")
    with p.expect_download() as d: p.click("text=Экспортировать")
    backup = f"{SHOTS}/backup.json"; d.value.save_as(backup)
    data = json.load(open(backup))
    check(f"{label}: экспорт содержит настройки и файлы", data["format"] == "new-year-gift" and len(data["assets"]) == 2, f'{len(data["assets"])} файла')
    p.click("text=Восстановить исходное содержимое"); p.click("text=Да, вернуть исходное содержимое")
    p.click(".editor footer >> text=Сохранить"); p.wait_for_selector("text=Сохранено в этом браузере")
    check(f"{label}: восстановление исходного", p.locator(".photo img").count() == 0 and p.inner_text("h1") != "Мой заголовок")
    imp = p.locator(".editor__body input[type=file]")
    imp.set_input_files({"name": "x.json", "mimeType": "application/json", "buffer": b"{broken"})
    p.wait_for_selector("text=Это не JSON-файл")
    check(f"{label}: битый файл импорта отклонён", True)
    imp.set_input_files(backup); p.wait_for_selector(".photo img")
    p.click(".editor footer >> text=Сохранить"); p.wait_for_selector("text=Сохранено в этом браузере")
    p.reload(); p.wait_for_selector(".photo img")
    check(f"{label}: импорт восстанавливает содержимое", p.inner_text("h1") == "Мой заголовок")
    check(f"{label}: консоль без ошибок (редактор)", not errors, "; ".join(errors[:3]))
    check(f"{label}: нет горизонтальной прокрутки после правок", no_hscroll(p))
    ctx.close()

def pass_quiz(p):
    for i, v in enumerate("123"):
        p.wait_for_selector(f".quiz__prompt:has-text('№ {i+1}')"); answer(p, v)
    p.wait_for_selector(".shower", timeout=8000)

def to_letters(p):
    p.wait_for_selector(".shower", state="detached", timeout=20000)
    p.locator(".toy").first.click(); p.wait_for_selector(".letters__grid")

def read_letter(p, loc):
    loc.click(); p.wait_for_selector(".reader--reading", timeout=8000)
    text = p.inner_text(".letter__text")
    p.keyboard.press("Escape"); p.wait_for_selector(".reader", state="detached", timeout=8000)
    return text

def count(p): return p.inner_text(".shelf__count")

def reveal(browser, label, size):
    ctx = browser.new_context(viewport=size); p = ctx.new_page(); p.goto(URL); p.wait_for_selector("#answer")
    pass_quiz(p)
    # замер на каждом кадре: что закрыто цветами в момент раскрытия
    p.evaluate("""() => { window.log = []; const tick = () => {
      const s = document.querySelector('.shower');
      if (s) { const c = s.querySelectorAll('canvas'); const m = new DOMMatrix(getComputedStyle(c[1]).transform);
        const o = document.createElement('canvas'); o.width = 48; o.height = 48; const g = o.getContext('2d', {willReadFrequently: true});
        for (const x of c) { const r = x.getBoundingClientRect(); g.globalAlpha = +getComputedStyle(x).opacity; g.drawImage(x, r.left*48/innerWidth, r.top*48/innerHeight, r.width*48/innerWidth, r.height*48/innerHeight); }
        const d = g.getImageData(0,0,48,48).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 250;
        window.log.push({y: m.m42, cover: n/2304, home: !!document.querySelector('.tree'), falling: s.classList.contains('shower--falling'), op: +getComputedStyle(s).opacity, t: performance.now()}); }
      if (s) requestAnimationFrame(tick); }; tick(); }""")
    p.wait_for_selector(".shower", state="detached", timeout=20000)
    log = p.evaluate("window.log")
    full = [e for e in log if not e["home"]]
    first_home = next(e for e in log if e["home"])
    ys = [e["y"] for e in log if e["falling"]]
    check(f"{label}: сайт скрыт, пока экран не закрыт полностью", first_home["cover"] > 0.995 and max(e["cover"] for e in full) > 0.995, f'покрытие {first_home["cover"]:.3f}')
    check(f"{label}: завеса только опускается, без растворения", all(b >= a - 0.5 for a, b in zip(ys, ys[1:])) and all(e["op"] == 1 for e in log) and ys[-1] > size["height"], f"сдвиг до {ys[-1]:.0f}px")
    ctx.close()

def letters(browser, label, **ctx_args):
    ctx = browser.new_context(accept_downloads=True, **ctx_args); p = ctx.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: m.type in ("error", "warning") and errors.append(m.text))
    pic = f"{SHOTS}/test-photo.png"; png(pic)
    p.goto(URL); p.wait_for_selector("#answer"); pass_quiz(p); to_letters(p)
    ids = lambda: p.eval_on_selector_all(".letters__grid li", "e => e.map(x => x.dataset.id)")
    first = ids()
    check(f"{label}: ровно 50 конвертов с уникальными id", len(first) == 50 and len(set(first)) == 50)
    small = p.eval_on_selector_all(".envelope", "e => e.filter(x => x.offsetWidth < 44 || x.offsetHeight < 44).length")
    check(f"{label}: все конверты удобны для нажатия, нет прокрутки вбок", small == 0 and no_hscroll(p))
    env = p.locator('[data-id="letter-3"] .envelope')
    text3 = read_letter(p, env)
    p.wait_for_selector("text=1/50")
    check(f"{label}: письмо открывается, копилка считает", "№ 3" in text3 and p.locator(".jar__heart").count() == 1)
    p.click(".segments >> text=В копилке")
    jar_env = p.locator('.letters__jarlist [data-id="letter-3"] .envelope')
    read_letter(p, jar_env); p.wait_for_timeout(300)
    check(f"{label}: перечитывание не увеличивает счётчик", count(p) == "1/50")
    p.click(".segments >> text=Конверты")
    first = [i for i in first if i != "letter-3"]
    check(f"{label}: прочитанное письмо переехало из конвертов в копилку", ids() == first)
    p.click("text=Перемешать"); p.wait_for_selector("button:has-text('Перемешать'):not([disabled])")
    mixed = ids()
    check(f"{label}: перемешивание без потерь и дублей", mixed != first and sorted(mixed) == sorted(first))
    p.click(".segments >> text=В копилке")
    check(f"{label}: прогресс и тексты после перемешивания на месте", count(p) == "1/50" and read_letter(p, jar_env) == text3)
    p.click(".segments >> text=Конверты")
    p.screenshot(path=f"{SHOTS}/{label}-8-letters.png")

    # редактор: тексты, фото, порядок, добавление
    p.click(".letters__back"); p.wait_for_selector(".tree")
    p.click(".editor-toggle"); p.click("text=Открыть редактор"); p.wait_for_selector(".editor")
    p.click(".editor nav >> text=Письма"); p.wait_for_selector(".numbers")
    def peek(on):
        b = p.locator(".editor__peek")
        if b.is_visible() and (b.inner_text() == "Посмотреть сайт") == on: b.click()
    peek(False)
    p.locator(".numbers button").nth(6).click()
    p.get_by_label("Текст письма").fill("Первая строка\nВторая строка")
    p.locator(".editor__body input[type=file]").set_input_files([pic, pic])
    p.wait_for_function("document.querySelectorAll('.photo-item').length === 2")
    srcs = lambda: p.eval_on_selector_all(".photo-item img", "e => e.length")
    p.click("[aria-label='Фото 2: раньше']")
    check(f"{label}: несколько фото добавляются и переставляются", srcs() == 2)
    p.locator(".photo-item").first.locator("text=Убрать").click()
    check(f"{label}: фото удаляется", p.locator(".photo-item").count() == 1)
    p.locator(".editor__body input[type=file]").set_input_files(pic)
    p.wait_for_function("document.querySelectorAll('.photo-item').length === 2")
    p.click("text=Добавить 25")
    check(f"{label}: добавление писем", p.locator(".numbers button").count() == 75)
    p.click("text=Удалить письмо"); p.click("text=Точно удалить?")
    check(f"{label}: удаление письма", p.locator(".numbers button").count() == 74)
    p.get_by_label("Поздравительная надпись").fill("Ура, всё!")
    p.click(".editor footer >> text=Сохранить"); p.wait_for_selector("text=Сохранено в этом браузере")

    p.click(".editor nav >> text=Общее")
    with p.expect_download() as d: p.click("text=Экспортировать")
    backup = f"{SHOTS}/{label}-backup.json"; d.value.save_as(backup)
    data = json.load(open(backup))
    check(f"{label}: экспорт содержит письма, фото и прогресс", len(data["content"]["letters"]["items"]) == 74 and len(data["assets"]) == 2 and data["progress"]["opened"] == ["letter-3"])

    p.reload(); p.wait_for_selector("#answer"); pass_quiz(p); to_letters(p)
    check(f"{label}: после перезагрузки: количество, порядок, прогресс", len(ids()) == 73 and ids()[:49] == mixed and count(p) == "1/74")
    p.locator('[data-id="letter-7"] .envelope').click(); p.wait_for_selector(".reader--reading")
    p.wait_for_function("[...document.querySelectorAll('.letter__photo img')].filter(i => i.complete && i.naturalWidth).length === 2")
    fits = p.evaluate("""() => { const s = document.querySelector('.letter__scroll'), l = document.querySelector('.letter').getBoundingClientRect();
      return s.scrollWidth <= s.clientWidth && l.left >= 0 && l.right <= innerWidth && l.bottom <= innerHeight + 1; }""")
    check(f"{label}: письмо с фото: переносы строк, ничего не выходит за лист", fits and p.inner_text(".letter__text") == "Первая строка\nВторая строка")
    p.wait_for_timeout(700); p.screenshot(path=f"{SHOTS}/{label}-9-photo-letter.png")
    p.click(".reader__close"); p.wait_for_selector(".reader", state="detached")

    # импорт в чистом браузере, затем старая копия без писем
    other = browser.new_context(**ctx_args); q = other.new_page(); q.goto(URL + "#edit"); q.click("text=Открыть редактор")
    q.click(".editor nav >> text=Общее")
    q.locator(".editor__body input[type=file]").set_input_files(backup)
    q.wait_for_selector("text=Копия загружена")
    q.click(".editor footer >> text=Сохранить"); q.wait_for_selector("text=Сохранено в этом браузере")
    q.click(".editor nav >> text=Письма"); q.wait_for_selector(".numbers")
    check(f"{label}: импорт переносит письма и прогресс", q.locator(".numbers button").count() == 74 and q.locator("text=Прочитано в этом браузере: 2").count() + q.locator("text=Прочитано в этом браузере: 1").count() == 1)
    old = json.load(open(backup)); del old["content"]["letters"]; old.pop("progress"); old["assets"] = {}
    q.click(".editor nav >> text=Общее")
    q.locator(".editor__body input[type=file]").set_input_files({"name": "old.json", "mimeType": "application/json", "buffer": json.dumps(old).encode()})
    q.wait_for_selector("text=Копия загружена")
    q.click(".editor nav >> text=Письма"); q.wait_for_selector(".numbers")
    check(f"{label}: старая копия без писем не стирает письма", q.locator(".numbers button").count() == 74)
    other.close()
    check(f"{label}: консоль без ошибок (письма)", not errors, "; ".join(errors[:3]))
    ctx.close()

def finale(browser, label, total, **ctx_args):
    ctx = browser.new_context(**ctx_args); p = ctx.new_page(); p.goto(URL); p.wait_for_selector("#answer")
    # сохранение старой версии (без поля letters) + почти весь прогресс
    p.evaluate("""total => new Promise(res => { const r = indexedDB.open('new-year-gift', 1); r.onsuccess = () => {
      const tx = r.result.transaction('content', 'readwrite'), s = tx.objectStore('content');
      const old = {version: 1, intro: {title: 'Старое название'}};
      if (total !== 50) old.letters = {items: Array.from({length: total}, (_, i) => ({id: 'letter-' + (i+1), text: 'т', imageIds: []}))};
      s.put(old, 'site'); s.put({opened: Array.from({length: total - 1}, (_, i) => 'letter-' + (i+1)), order: []}, 'progress');
      tx.oncomplete = res; }; })""", total)
    p.reload(); p.wait_for_selector("#answer")
    check(f"{label}: старое сохранение открывается с новыми полями ({total})", p.inner_text("h1") == "Старое название")
    pass_quiz(p); to_letters(p)
    check(f"{label}: {total} писем, счётчик {total-1}/{total}", count(p) == f"{total-1}/{total}" and p.locator(".jar__heart").first.is_visible())
    read_letter(p, p.locator(f'[data-id="letter-{total}"] .envelope'))
    p.wait_for_selector(".finale", timeout=5000); p.wait_for_timeout(900)
    check(f"{label}: праздник после последнего письма, копилка полна ({total})", p.locator(".finale .jar__heart").count() == total)
    p.screenshot(path=f"{SHOTS}/{label}-10-finale-{total}.png")
    p.click("text=Вернуться к письмам")
    p.click(".segments >> text=В копилке")
    read_letter(p, p.locator(".letters__jarlist .envelope").first); p.wait_for_timeout(400)
    check(f"{label}: после праздника письма перечитываются, повтора нет ({total})", p.locator(".finale").count() == 0)
    ctx.close()

def takeout(browser, label, **ctx_args):
    ctx = browser.new_context(**ctx_args); p = ctx.new_page(); p.goto(URL); p.wait_for_selector("#answer")
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    pass_quiz(p); to_letters(p)
    grid = lambda: p.eval_on_selector_all(".letters__grid:not(.letters__jarlist) li", "e => e.map(x => x.dataset.id)")
    jar = lambda: p.eval_on_selector_all(".letters__jarlist li", "e => e.map(x => x.dataset.id)")
    everything = grid()
    texts = {}
    for n in (1, 2, 3):
        texts[n] = read_letter(p, p.locator(f'[data-id="letter-{n}"] .envelope'))
        p.wait_for_function(f"document.querySelectorAll('[data-id=\"letter-{n}\"]').length === 0")
    p.click(".segments >> text=В копилке")
    check(f"{label}: в копилке 3 письма, у каждого своя кнопка", jar() == ["letter-1", "letter-2", "letter-3"] and p.locator(".jarcard__out").count() == 3)
    p.click("[aria-label='Достать письмо № 2 из копилки']")
    check(f"{label}: достаётся только одно письмо", jar() == ["letter-1", "letter-3"] and count(p) == "2/50" and grid().count("letter-2") == 1)
    check(f"{label}: всего писем столько же, дублей нет", sorted(grid() + jar()) == sorted(everything))
    p.reload(); p.wait_for_selector("#answer"); pass_quiz(p); to_letters(p)
    check(f"{label}: возврат сохраняется после перезагрузки", count(p) == "2/50" and len(grid()) == 48)
    check(f"{label}: достанное письмо открывается с тем же текстом", read_letter(p, p.locator('[data-id="letter-2"] .envelope')) == texts[2])
    p.wait_for_timeout(1100)
    p.click(".segments >> text=В копилке")
    p.click("text=Достать все письма")
    check(f"{label}: «Достать все» опустошает копилку", count(p) == "0/50" and jar() == [] and p.locator(".jar__heart").count() == 0 and sorted(grid()) == sorted(everything))
    p.click(".letters__note >> text=Отменить")
    check(f"{label}: отмена возвращает письма в копилку", count(p) == "3/50" and len(jar()) == 3 and len(grid()) == 47)
    p.click("text=Достать все письма"); p.click(".segments >> text=Конверты")
    check(f"{label}: все 50 конвертов на месте и по порядку", grid() == everything)
    p.wait_for_timeout(1800)
    check(f"{label}: сердечки не остаются на экране", p.locator(".flying-heart").count() == 0)
    check(f"{label}: консоль без ошибок (копилка)", not errors, "; ".join(errors[:3]))
    ctx.close()

def room(browser, label, **ctx_args):
    ctx = browser.new_context(**ctx_args); p = ctx.new_page(); p.goto(URL); p.wait_for_selector("#answer")
    pass_quiz(p); p.wait_for_selector(".shower", state="detached", timeout=20000)
    out = p.evaluate("""() => ['.room__window', '.room__fireplace', '.room__tree', '.room__wreath'].filter(s => {
      const r = document.querySelector(s).getBoundingClientRect(), b = document.querySelector('.room').getBoundingClientRect();
      return r.width < 30 || r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1; })""")
    check(f"{label}: окно, камин, венок и ёлка целиком внутри комнаты", not out, ", ".join(out))
    hidden = p.evaluate("""() => { const h = document.querySelector('.room header p').getBoundingClientRect(), w = document.querySelector('.room__window').getBoundingClientRect();
      return h.bottom <= w.top + 4; }""")
    check(f"{label}: подзаголовок не наезжает на окно", hidden)
    ctx.close()

def year(browser, label, **ctx_args):
    ctx = browser.new_context(accept_downloads=True, **ctx_args); p = ctx.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda m: m.type in ("error", "warning") and errors.append(m.text))
    touch = ctx_args.get("has_touch", False)
    tap = lambda loc: loc.tap() if touch else loc.click()
    pics = []
    for n, (w, h) in enumerate([(900, 600), (400, 800), (500, 500)]):
        pics.append(f"{SHOTS}/y{n}.png"); png(pics[-1], w, h)
    def peek(on):
        b = p.locator(".editor__peek")
        if b.is_visible() and (b.inner_text() == "Посмотреть сайт") == on: b.click()
    def save():
        p.click(".editor footer >> text=Сохранить"); p.wait_for_selector("text=Сохранено в этом браузере")
    p.goto(URL + "#edit"); p.click("text=Открыть редактор"); p.wait_for_selector(".editor")
    p.click(".editor nav >> text=Наш год"); p.wait_for_selector(".year")
    check(f"{label}: пустая хронология показывает 4 сезона", p.locator(".ybanner").all_inner_texts() == ["Зима", "Весна", "Лето", "Осень"] and p.locator(".yempty").count() == 4)
    def add(title, date, time="", text=""):
        p.click("text=Добавить событие")
        p.get_by_label("Название события").fill(title)
        p.get_by_label("Дата", exact=True).fill(date)
        if time: p.get_by_label("Время (не обязательно)").fill(time)
        if text: p.get_by_label("Описание и воспоминание").fill(text)
    add("Осенняя прогулка", "2026-10-05")
    add("Летнее море", "2026-07-20")
    add("Первый снег", "2026-01-15")
    add("Декабрьский вечер", "2025-12-30")
    add("Весна вторая", "2026-04-10", "18:00")
    add("Весна первая", "2026-04-10", "09:30", "Очень длинное воспоминание " * 30 + "\n" + "Безпробелов" * 20)
    titles = lambda: p.locator(".yevent__label b").all_inner_texts()
    seasons = lambda: {s: p.locator(f".ystop.season--{s} .yevent__label b").all_inner_texts() for s in ("winter", "spring", "summer", "autumn")}
    check(f"{label}: сортировка по датам и времени", titles() == ["Декабрьский вечер", "Первый снег", "Весна первая", "Весна вторая", "Летнее море", "Осенняя прогулка"], str(titles()))
    check(f"{label}: распределение по сезонам", [len(v) for v in seasons().values()] == [2, 2, 1, 1])
    p.click(".events button:has-text('Летнее море')")
    p.get_by_label("Дата", exact=True).fill("2026-03-01")
    check(f"{label}: смена даты переносит событие", seasons()["spring"][0] == "Летнее море" and not seasons()["summer"])
    p.get_by_label("Сезон").select_option("summer")
    check(f"{label}: сезон назначается вручную", seasons()["summer"] == ["Летнее море"])
    p.get_by_label("Сезон").select_option("auto")
    p.get_by_label("Дата", exact=True).fill("2026-07-20")
    p.click(".events button:has-text('Весна первая')")
    p.locator(".editor__body .row > .file input[type=file]").set_input_files(pics)
    p.wait_for_function("document.querySelectorAll('.photo-item img').length === 3")
    srcs = lambda: p.eval_on_selector_all(".photo-item img", "e => e.map(x => x.src)")
    sizes = lambda: p.eval_on_selector_all(".photo-item img", "e => e.map(x => x.naturalWidth)")
    check(f"{label}: несколько фото загружаются", sizes() == [900, 400, 500], str(sizes()))
    p.click("[aria-label='Фото 2: раньше']"); p.wait_for_timeout(200)
    check(f"{label}: порядок фото меняется", sizes() == [400, 900, 500], str(sizes()))
    p.locator(".photo-item").nth(2).locator("input[type=file]").set_input_files(pics[0])
    p.wait_for_function("[...document.querySelectorAll('.photo-item img')][2]?.naturalWidth === 900")
    check(f"{label}: фото заменяется", p.locator(".photo-item").count() == 3)
    p.locator(".photo-item").nth(2).locator("text=Убрать").click()
    check(f"{label}: фото удаляется", p.locator(".photo-item").count() == 2)
    add("Лишнее", "2026-08-01")
    p.click("text=Удалить событие"); p.click("text=Точно удалить?")
    check(f"{label}: событие удаляется", "Лишнее" not in titles() and len(titles()) == 6)
    save()
    p.goto(URL); p.reload(); p.wait_for_selector("#answer"); pass_quiz(p)
    p.wait_for_selector(".shower", state="detached", timeout=20000)
    p.click(".toy:has-text('Наш год')"); p.wait_for_selector(".year")
    check(f"{label}: всё сохраняется после перезагрузки", len(titles()) == 6 and titles()[0] == "Декабрьский вечер")
    check(f"{label}: у получателя нет элементов редактирования", p.locator(".editor, .year input, .year textarea").count() == 0)
    p.wait_for_timeout(600)
    check(f"{label}: нет горизонтальной прокрутки (хронология)", no_hscroll(p))
    out = p.evaluate("""() => [...document.querySelectorAll('.yevent__node,.yevent__label,.ybanner,.yempty')].filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }).length""")
    check(f"{label}: узлы и подписи в пределах экрана", out == 0, str(out))
    xs = p.eval_on_selector_all(".yevent__node", "e => e.map(x => x.getBoundingClientRect().x)")
    check(f"{label}: цепочка идёт зигзагом", all((xs[i] < xs[i+1]) == (i % 2 == 0) for i in range(len(xs)-1)))
    for i in range(p.locator(".ystop").count()):
        p.locator(".ystop").nth(i).scroll_into_view_if_needed(); p.wait_for_timeout(120)
    p.wait_for_timeout(600); p.screenshot(path=f"{SHOTS}/{label}-11-year.png", full_page=True)
    first = p.locator(".yevent:has-text('Весна первая')"); first.scroll_into_view_if_needed(); p.wait_for_timeout(600)
    if not touch:
        first.hover(); p.wait_for_selector(".ypreview")
        r = p.locator(".ypreview").bounding_box()
        check(f"{label}: превью при наведении", "09:30" in p.inner_text(".ypreview") and r["x"] >= 0 and r["x"] + r["width"] <= p.viewport_size["width"] and no_hscroll(p))
        p.wait_for_timeout(500); p.screenshot(path=f"{SHOTS}/{label}-12-hover.png")
        p.mouse.move(2, 2)
        check(f"{label}: превью убирается", p.locator(".ypreview").count() == 0)
        last = p.locator(".yevent").last; last.scroll_into_view_if_needed(); p.wait_for_timeout(600); last.hover(); p.wait_for_selector(".ypreview")
        p.wait_for_timeout(300); r = p.locator(".ypreview").bounding_box()
        check(f"{label}: превью нижнего события целиком в окне", r["y"] >= 0 and r["y"] + r["height"] <= p.viewport_size["height"])
        p.mouse.move(2, 2); first.scroll_into_view_if_needed(); p.wait_for_timeout(300)
    tap(first); p.wait_for_selector(".ecard")
    check(f"{label}: карточка: название, дата, время, текст", all(t in p.inner_text(".ecard") for t in ["Весна первая", "10 апреля 2026", "09:30", "воспоминание"]) and p.locator(".ypreview").count() == 0)
    p.wait_for_function("[...document.querySelectorAll('.gallery img')].every(i => i.complete && i.naturalWidth)")
    main = lambda: p.eval_on_selector(".gallery__main img", "i => i.naturalWidth")
    a = main(); tap(p.locator("[aria-label='Следующее фото']")); p.wait_for_timeout(300); c = main()
    tap(p.locator("[aria-label='Показать фото 1']")); p.wait_for_timeout(400)
    check(f"{label}: несколько фото листаются", a == 400 and c == 900 and main() == 400, f"{a} {c}")
    fits = p.evaluate("""() => { const s = document.querySelector('.ecard__scroll'), r = document.querySelector('.ecard__sheet').getBoundingClientRect();
      return s.scrollWidth <= s.clientWidth && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1; }""")
    check(f"{label}: карточка помещается в экран", fits and no_hscroll(p))
    p.screenshot(path=f"{SHOTS}/{label}-13-card.png")
    p.keyboard.press("Escape")
    check(f"{label}: карточка закрывается", p.locator(".ecard").count() == 0)
    tap(first); tap(p.locator(".ecard__close"))
    check(f"{label}: закрытие кнопкой", p.locator(".ecard").count() == 0)

    # пароль и резервная копия
    p.click(".year__back"); p.click(".editor-toggle"); p.click("text=Открыть редактор"); p.click(".editor nav >> text=Общее")
    p.get_by_label("Новый пароль").fill("зима2027"); p.click("text=Задать пароль"); save()
    with p.expect_download() as d: p.click("text=Экспортировать")
    backup = f"{SHOTS}/{label}-year.json"; d.value.save_as(backup)
    data = json.load(open(backup))
    check(f"{label}: экспорт: события и фото, пароля открытым текстом нет", len(data["content"]["year"]["events"]) == 6 and len(data["assets"]) == 2 and "зима2027" not in open(backup, encoding="utf-8").read())
    p.reload(); p.wait_for_selector("#answer"); p.click(".editor-toggle")
    p.get_by_label("Пароль редактора").fill("не тот"); p.click("text=Открыть редактор")
    check(f"{label}: неверный пароль не пускает", p.locator(".editor").count() == 0 and p.locator("text=Пароль не подходит").count() == 1)
    p.get_by_label("Пароль редактора").fill("зима2027"); p.press("[aria-label='Пароль редактора']", "Enter"); p.wait_for_selector(".editor")
    check(f"{label}: верный пароль открывает редактор", True)

    other = browser.new_context(**ctx_args); q = other.new_page(); q.goto(URL + "#edit"); q.click("text=Открыть редактор")
    q.click(".editor nav >> text=Общее")
    q.locator(".editor__body input[type=file]").set_input_files(backup); q.wait_for_selector("text=Копия загружена")
    q.click(".editor footer >> text=Сохранить"); q.wait_for_selector("text=Сохранено в этом браузере")
    old = json.load(open(backup)); del old["content"]["year"]; del old["content"]["lock"]; old["assets"] = {}
    old["content"]["home"]["toys"] = [t for t in old["content"]["home"]["toys"] if t["name"] != "Наш год"]
    old["content"]["home"]["sections"] = [t for t in old["content"]["home"]["sections"] if t["title"] != "Наш год"]
    q.locator(".editor__body input[type=file]").set_input_files({"name": "old.json", "mimeType": "application/json", "buffer": json.dumps(old).encode()})
    q.wait_for_selector("text=Копия загружена")
    save_button = q.locator(".editor footer >> text=Сохранить")
    if save_button.is_enabled(): save_button.click()
    q.wait_for_timeout(500); q.goto(URL); q.reload(); q.wait_for_selector("#answer"); q.click(".editor-toggle")
    check(f"{label}: пароль переносится и переживает импорт старой копии", q.get_by_label("Пароль редактора").count() == 1)
    q.get_by_label("Пароль редактора").fill("зима2027"); q.press("[aria-label='Пароль редактора']", "Enter")
    q.click(".editor nav >> text=Наш год"); q.wait_for_selector(".year")
    check(f"{label}: восстановление и старая копия: события и фото на месте, игрушка одна", q.locator(".events button").count() == 6 and q.locator(".toy").count() == 0 and q.locator("text=нет игрушки").count() == 0)
    q.click(".events button:has-text('Весна первая')")
    q.wait_for_function("document.querySelectorAll('.photo-item img').length === 2")
    q.click(".editor nav >> text=Ёлка")
    check(f"{label}: после старой копии одна игрушка «Наш год»", q.locator(".tree .toy:has-text('Наш год')").count() == 1)
    other.close()
    check(f"{label}: консоль без ошибок (наш год)", not errors, "; ".join(errors[:3]))
    ctx.close()

PHONE = dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    if os.environ.get("ONLY") == "year":
        for label, kw in [("desktop", dict(viewport={"width": 1440, "height": 900})), ("tablet", dict(viewport={"width": 820, "height": 1180}, is_mobile=True, has_touch=True)), ("phone", PHONE), ("small-phone", dict(viewport={"width": 320, "height": 640}, is_mobile=True, has_touch=True)), ("calm-year", dict(viewport={"width": 390, "height": 844}, reduced_motion="reduce"))]:
            year(b, label, **kw)
        print(f"{sum(results)}/{len(results)}"); sys.exit(0)
    run(b, "desktop", viewport={"width": 1440, "height": 900})
    run(b, "phone", viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    run(b, "small-phone", viewport={"width": 320, "height": 640}, is_mobile=True, has_touch=True)
    editor(b, {"width": 1440, "height": 900}, "desktop")
    editor(b, {"width": 390, "height": 844}, "phone")
    reveal(b, "desktop", {"width": 1440, "height": 900})
    reveal(b, "phone", {"width": 390, "height": 844})
    letters(b, "desktop", viewport={"width": 1440, "height": 900})
    letters(b, "phone", **PHONE)
    letters(b, "small-phone", viewport={"width": 320, "height": 640}, is_mobile=True, has_touch=True)
    finale(b, "desktop", 50, viewport={"width": 1440, "height": 900})
    finale(b, "phone", 100, **PHONE)
    finale(b, "calm", 50, reduced_motion="reduce")
    takeout(b, "desktop", viewport={"width": 1440, "height": 900})
    takeout(b, "small-phone", viewport={"width": 320, "height": 640}, is_mobile=True, has_touch=True)
    for name, w, h in [("desktop", 1440, 900), ("wide", 1920, 900), ("phone", 390, 844), ("small-phone", 320, 640), ("landscape", 844, 390), ("tablet", 820, 1180)]:
        room(b, f"{name} {w}x{h}", viewport={"width": w, "height": h})
    year(b, "desktop", viewport={"width": 1440, "height": 900})
    year(b, "tablet", viewport={"width": 820, "height": 1180}, is_mobile=True, has_touch=True)
    year(b, "phone", **PHONE)
    year(b, "small-phone", viewport={"width": 320, "height": 640}, is_mobile=True, has_touch=True)
    year(b, "calm-year", viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    # уменьшенная анимация
    c = b.new_context(reduced_motion="reduce"); p = c.new_page(); p.goto(URL); p.wait_for_selector("#answer")
    for i, v in enumerate("123"):
        p.wait_for_selector(f".quiz__prompt:has-text('№ {i+1}')"); answer(p, v)
    p.wait_for_selector(".shower--calm", timeout=8000); p.wait_for_selector(".tree", timeout=5000)
    p.wait_for_selector(".shower", state="detached", timeout=4000)
    check("reduced-motion: спокойный переход без падения", True)
    b.close()
print(f"\n{sum(results)}/{len(results)} проверок пройдено")
sys.exit(0 if all(results) else 1)
