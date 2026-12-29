/** Вкладка «Сюрприз»: сердце из отдельных фоторамок, заголовок над ним и письмо под ним. */

/**
 * Форма сердца. `#` — рамка, `.` — пусто. Ячейки нумеруются слева направо и сверху вниз, начиная с 1.
 * Номер ячейки — её постоянный id: на нём держатся загруженные фотографии, поэтому эти строки
 * НЕЛЬЗЯ менять, если сайт уже наполнен (иначе фотографии «съедут»). Ячеек здесь 74.
 */
export const HEART_ROWS = [
  '.###...###.',
  '#####.#####',
  '###########',
  '###########',
  '###########',
  '.#########.',
  '..#######..',
  '...#####...',
  '....###....',
  '.....#.....',
] as const;

export const HEART_COLS = HEART_ROWS[0].length;

export interface HeartCell {
  id: number;
  row: number;
  col: number;
}

export const HEART_CELLS: HeartCell[] = (() => {
  const out: HeartCell[] = [];
  HEART_ROWS.forEach((line, row) => [...line].forEach((ch, col) => ch === '#' && out.push({ id: out.length + 1, row, col })));
  return out;
})();

export const CELL_COUNT = HEART_CELLS.length;

export type SurpriseFont = 'marck' | 'caveat' | 'badscript' | 'pacifico' | 'display' | 'body';

/** Шрифты заголовка. Первые четыре — рукописные и каллиграфические, все с кириллицей. */
export const SURPRISE_FONTS: { id: SurpriseFont; label: string; css: string }[] = [
  { id: 'marck', label: 'Каллиграфия (Marck Script)', css: "'Marck Script', 'Brush Script MT', cursive" },
  { id: 'caveat', label: 'Рукопись (Caveat)', css: "'Caveat', 'Segoe Script', cursive" },
  { id: 'badscript', label: 'Школьная пропись (Bad Script)', css: "'Bad Script', 'Segoe Script', cursive" },
  { id: 'pacifico', label: 'Мягкая кисть (Pacifico)', css: "'Pacifico', 'Brush Script MT', cursive" },
  { id: 'display', label: 'Книжный (Yeseva One)', css: "'Yeseva One', Georgia, serif" },
  { id: 'body', label: 'Простой (Nunito)', css: "'Nunito', system-ui, sans-serif" },
];

export type SurpriseAlign = 'left' | 'center' | 'right';

export interface SurpriseTitle {
  text: string;
  /** Множитель размера: 0.6 … 1.8 (1 — обычный; на телефоне подстраивается под ширину экрана). */
  size: number;
  color: string;
  font: SurpriseFont;
  align: SurpriseAlign;
}

/** Фотография в ячейке: кадрирование как у остальных фото сайта (масштаб и точка кадра). */
export interface SurprisePhoto {
  assetId: string;
  /** 1 … 3 */
  zoom: number;
  /** 0 … 100, точка кадра */
  x: number;
  y: number;
  /**
   * Свой размер рамки в % от исходного (100 — как задумано дизайном сердца). Ширина и высота независимы.
   * Поля нет, пока размер не менялся вручную: такая ячейка выглядит ровно как раньше.
   */
  w?: number;
  h?: number;
}

/** Пределы ползунков размера, % от исходного. */
export const SIZE_MIN = 50;
export const SIZE_MAX = 180;
export const SIZE_DEFAULT = 100;

export interface SurpriseLetter {
  /** Надпись на листе письма. */
  title: string;
  text: string;
}

export interface SurpriseDisplay {
  /** Рамки слегка повёрнуты, как напечатанные фотографии. */
  tilt: boolean;
  /** Показывать пустые рамки (иначе пустые ячейки не видны посетителю). */
  showEmpty: boolean;
  /** Номера в пустых рамках — удобно, пока сердце наполняется. */
  showNumbers: boolean;
  /** Зазор между рамками, 0 … 10 (в % от стороны ячейки). */
  gap: number;
  /** Подсказка про увеличение под сердцем. */
  hint: boolean;
}

export interface SurpriseSettings {
  /** Раздел, вместо обычной страницы которого показывается «Сюрприз». */
  sectionId: string;
  title: SurpriseTitle;
  /** Ключ — id ячейки (строкой). Хранятся только заполненные. */
  photos: Record<string, SurprisePhoto>;
  letter: SurpriseLetter;
  display: SurpriseDisplay;
}

export const defaultSurprise: SurpriseSettings = {
  sectionId: 's4',
  title: { text: 'Наши самые тёплые моменты', size: 1, color: '#8e3b59', font: 'marck', align: 'center' },
  photos: {},
  letter: { title: 'Для тебя', text: 'Здесь будет письмо. Его можно полностью переписать в редакторе, на вкладке «Сюрприз».' },
  display: { tilt: true, showEmpty: true, showNumbers: false, gap: 4, hint: true },
};

const num = (v: unknown, min: number, max: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d);
const str = (v: unknown, max: number, d: string) => (typeof v === 'string' ? v.slice(0, max) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const obj = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);

/** Приводит настройки к допустимому виду (старые сохранения без «Сюрприза», импорт, ручная правка файла). */
export function cleanSurprise(raw: unknown, base: SurpriseSettings = defaultSurprise): SurpriseSettings {
  const o = obj(raw);
  const t = obj(o.title);
  const l = obj(o.letter);
  const d = obj(o.display);
  const photos: Record<string, SurprisePhoto> = {};
  for (const [key, v] of Object.entries(obj(o.photos))) {
    const id = Number(key);
    const p = obj(v);
    // ячейки с чужим номером (например, из файла с другой формой сердца) отбрасываются
    if (!Number.isInteger(id) || id < 1 || id > CELL_COUNT || typeof p.assetId !== 'string' || !p.assetId) continue;
    const photo: SurprisePhoto = { assetId: p.assetId, zoom: num(p.zoom, 1, 3, 1), x: num(p.x, 0, 100, 50), y: num(p.y, 0, 100, 50) };
    // размер хранится только если он отличается от исходного
    const w = Math.round(num(p.w, SIZE_MIN, SIZE_MAX, SIZE_DEFAULT));
    const h = Math.round(num(p.h, SIZE_MIN, SIZE_MAX, SIZE_DEFAULT));
    if (w !== SIZE_DEFAULT) photo.w = w;
    if (h !== SIZE_DEFAULT) photo.h = h;
    photos[String(id)] = photo;
  }
  return {
    sectionId: typeof o.sectionId === 'string' && o.sectionId ? o.sectionId : base.sectionId,
    title: {
      text: str(t.text, 200, base.title.text),
      size: num(t.size, 0.6, 1.8, base.title.size),
      color: isColor(t.color) ? t.color : base.title.color,
      font: SURPRISE_FONTS.some((f) => f.id === t.font) ? (t.font as SurpriseFont) : base.title.font,
      align: t.align === 'left' || t.align === 'right' || t.align === 'center' ? t.align : base.title.align,
    },
    photos,
    letter: { title: str(l.title, 120, base.letter.title), text: str(l.text, 20000, base.letter.text) },
    display: {
      tilt: bool(d.tilt, base.display.tilt),
      showEmpty: bool(d.showEmpty, base.display.showEmpty),
      showNumbers: bool(d.showNumbers, base.display.showNumbers),
      gap: num(d.gap, 0, 10, base.display.gap),
      hint: bool(d.hint, base.display.hint),
    },
  };
}
