/** Настройки помощников, которые правятся в редакторе, и список ситуаций для реплик. */

/** Одна реплика: можно включать и отключать, не удаляя. */
export interface LineEntry {
  id: string;
  text: string;
  enabled: boolean;
}

/** Своя ситуация, созданная в редакторе («Реплики аватаров»). */
export interface Situation {
  id: string;
  name: string;
  description: string;
  /** Событие сайта из EVENTS ('' — ситуация только заготовлена, сама не срабатывает). */
  event: string;
  /** Уточнение события: номер письма, раздел, имя своего события. Пусто — любое. */
  param: string;
}

export interface CompanionSettings {
  /** Выключатель целиком: помощников нет, подсказки про вкладку тоже. */
  enabled: boolean;
  /** Самостоятельные появления и реакции на действия. Нажатие на помощника работает всегда. */
  autoEnabled: boolean;
  /** Устарело и не используется: интервал фиксирован (30 секунд, features/companion/config.ts). Поля остаются, чтобы старые сохранения и импорт читались. */
  intervalMin: number;
  intervalMax: number;
  /** Устаревший формат своих реплик (списки строк): персонаж → ситуация → список. Читается, пока для ситуации нет записи в `sets`. */
  lines: Record<string, Partial<Record<LineCategory, string[]>>>;
  /** Собственные ситуации. */
  situations: Situation[];
  /** Реплики из редактора: персонаж → ситуация (встроенная или своя) → список. Чего здесь нет, берётся из `lines` или исходных. */
  sets: Record<string, Record<string, LineEntry[]>>;
}

/**
 * Встроенные ситуации. `event` — если ситуация наступает по событию из companionBus ('event'), его имя.
 * Остальные срабатывают из самого помощника (переходы между страницами, нажатия, простой).
 */
export const LINE_CATEGORIES = [
  { id: 'first', label: 'Первое появление помощника', hint: 'Первый раз, когда помощник появляется сам.' },
  { id: 'greet', label: 'Приветствие посетителя', hint: 'Сразу после того, как посетитель выбрал этого персонажа.' },
  { id: 'call', label: 'Когда помощника позвали обратно', hint: 'После кнопки «Позвать помощника».' },
  { id: 'general', label: 'Общие реплики', hint: 'Самостоятельные появления в любом разделе.' },
  { id: 'home', label: 'Нахождение на главной странице', hint: 'Самостоятельное появление, когда посетитель на главной.' },
  { id: 'tree', label: 'Нахождение рядом с ёлкой', hint: 'Самостоятельное появление у ёлки; чередуется с «главной страницей».' },
  { id: 'letters', label: 'Нахождение в разделе «Письма»', hint: 'Самостоятельное появление, пока открыт раздел писем.' },
  { id: 'onHome', label: 'Открытие главной после вступления', hint: 'Один раз за визит, когда после вступления открылась ёлка.' },
  { id: 'onTree', label: 'Нажатие на игрушку ёлки', hint: 'Открыт раздел (кроме писем, головоломки и аватара).' },
  { id: 'onLetters', label: 'Открытие раздела «Письма»', hint: 'Посетитель зашёл в письма.' },
  { id: 'onLetter', label: 'Открытие письма', hint: 'Реплика звучит после закрытия письма. Для конкретного письма создайте свою ситуацию.' },
  { id: 'onBack', label: 'Возвращение на главную страницу', hint: 'Посетитель вернулся из раздела к ёлке.' },
  { id: 'onPuzzle', label: 'Посещение раздела «Головоломка»', hint: 'Посетитель зашёл в головоломку.' },
  { id: 'puzzleSolved', label: 'Успешное завершение головоломки', hint: 'Картинка собрана.', event: 'puzzleSolved' },
  { id: 'tap', label: 'Нажатие на самого помощника', hint: 'Над меню действий.' },
  { id: 'idle', label: 'Длительное отсутствие активности', hint: 'Посетитель давно ничего не нажимал, помощник появляется сам.' },
  { id: 'talk', label: 'Меню: «Поговорить со мной»', hint: '' },
  { id: 'tour', label: 'Меню: «Покажи, что здесь есть»', hint: '{list} заменяется названиями игрушек на ёлке.' },
  { id: 'hintHome', label: 'Запрос подсказки: на ёлке', hint: 'Меню: «Мне нужна подсказка».' },
  { id: 'hintLetters', label: 'Запрос подсказки: в письмах', hint: 'Меню: «Мне нужна подсказка».' },
  { id: 'hintOther', label: 'Запрос подсказки: в других разделах', hint: 'Меню: «Мне нужна подсказка».' },
  { id: 'fact', label: 'Меню: «Расскажи что-нибудь интересное»', hint: '' },
  { id: 'rest', label: 'Меню: «Отдохни пока»', hint: '' },
] as const satisfies readonly { id: string; label: string; hint: string; event?: string }[];

export type LineCategory = (typeof LINE_CATEGORIES)[number]['id'];

/**
 * События, к которым можно привязать свою ситуацию. Сайт сообщает о них через companionBus.emit({ type: 'event', name, param }).
 * Новое событие: добавить строку сюда, вызвать emit в нужном месте кода — больше ничего менять не нужно.
 */
export const EVENTS = [
  { id: '', label: 'Не привязана (заготовка)' },
  { id: 'puzzleStart', label: 'Начата игра в головоломку' },
  { id: 'puzzleSolved', label: 'Головоломка собрана' },
  { id: 'letter', label: 'Открыто письмо', param: 'letter' },
  { id: 'section', label: 'Открыт раздел сайта', param: 'section' },
  { id: 'comeback', label: 'Посетитель вернулся после долгого отсутствия' },
  { id: 'custom', label: 'Своё событие из кода', param: 'text' },
] as const;

export type EventId = (typeof EVENTS)[number]['id'];

const CATEGORY_IDS: string[] = LINE_CATEGORIES.map((c) => c.id);
const EVENT_IDS: string[] = EVENTS.map((e) => e.id);

export const defaultCompanion: CompanionSettings = { enabled: true, autoEnabled: true, intervalMin: 2, intervalMax: 4, lines: {}, situations: [], sets: {} };

const rid = () => Math.random().toString(36).slice(2, 10);

/** Приводит список реплик к допустимому виду; id уникальны. */
export function cleanEntries(raw: unknown): LineEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: LineEntry[] = [];
  for (const item of raw) {
    // строка вместо записи — тоже допустима (ручная правка файла)
    const o = typeof item === 'string' ? { text: item } : item;
    if (typeof o !== 'object' || o === null) continue;
    const r = o as Record<string, unknown>;
    if (typeof r.text !== 'string') continue;
    let id = typeof r.id === 'string' && r.id ? r.id : `l-${rid()}`;
    while (seen.has(id)) id += '-2';
    seen.add(id);
    out.push({ id, text: r.text.slice(0, 400), enabled: typeof r.enabled === 'boolean' ? r.enabled : true });
  }
  return out;
}

/** Приводит настройки к допустимому виду (старые сохранения, импорт). */
export function cleanCompanion(raw: unknown, base: CompanionSettings = defaultCompanion): CompanionSettings {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const intervalMin = Math.min(30, Math.max(1.5, num(o.intervalMin, base.intervalMin)));
  const intervalMax = Math.min(60, Math.max(intervalMin, num(o.intervalMax, base.intervalMax)));
  const lines: CompanionSettings['lines'] = {};
  if (typeof o.lines === 'object' && o.lines !== null)
    for (const [cid, cats] of Object.entries(o.lines as Record<string, unknown>)) {
      if (typeof cats !== 'object' || cats === null) continue;
      for (const [cat, list] of Object.entries(cats as Record<string, unknown>))
        if (CATEGORY_IDS.includes(cat) && Array.isArray(list))
          (lines[cid] ??= {})[cat as LineCategory] = list.filter((s): s is string => typeof s === 'string');
    }
  const situations: Situation[] = [];
  if (Array.isArray(o.situations)) {
    const seen = new Set<string>(CATEGORY_IDS);
    for (const s of o.situations) {
      if (typeof s !== 'object' || s === null) continue;
      const r = s as Record<string, unknown>;
      const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
      let id = str(r.id, 40) || `s-${rid()}`;
      while (seen.has(id)) id += '-2';
      seen.add(id);
      const event = str(r.event, 30);
      situations.push({ id, name: str(r.name, 120), description: str(r.description, 400), event: EVENT_IDS.includes(event) ? event : '', param: str(r.param, 80) });
    }
  }
  const sets: CompanionSettings['sets'] = {};
  if (typeof o.sets === 'object' && o.sets !== null)
    for (const [cid, bySit] of Object.entries(o.sets as Record<string, unknown>)) {
      if (typeof bySit !== 'object' || bySit === null) continue;
      for (const [sit, list] of Object.entries(bySit as Record<string, unknown>)) {
        const entries = cleanEntries(list);
        if (entries.length) (sets[cid] ??= {})[sit] = entries;
      }
    }
  return {
    enabled: typeof o.enabled === 'boolean' ? o.enabled : base.enabled,
    autoEnabled: typeof o.autoEnabled === 'boolean' ? o.autoEnabled : base.autoEnabled,
    intervalMin,
    intervalMax,
    lines,
    situations,
    sets,
  };
}
