import { defaultContent } from './defaults';
import type { Question, SiteContent, YearEvent } from './types';
import { SEASONS } from './season';
import { cleanAvatar } from './avatars';
import { cleanCompanion } from './companion';
import { cleanPhotos } from './puzzle';
import { cleanSleeper } from './sleeper';
import { cleanSurprise } from './surprise';
import { characters } from '../features/avatar/characters';

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Приводит произвольные данные (старое сохранение, импорт) к форме образца. */
function shape<T>(value: unknown, sample: T): T {
  if (Array.isArray(sample)) return (Array.isArray(value) ? value : sample) as T;
  if (isObj(sample)) {
    const src = isObj(value) ? value : {};
    return Object.fromEntries(
      Object.entries(sample).map(([k, v]) => [k, shape(src[k], v)]),
    ) as T;
  }
  if (sample === null) return (typeof value === 'string' ? value : null) as T;
  return (typeof value === typeof sample ? value : sample) as T;
}

const list = <T,>(items: T[], sample: T): T[] => items.filter(isObj).map((i) => shape(i, sample));
const strings = (a: unknown[]) => a.filter((s): s is string => typeof s === 'string');

export function normalizeContent(raw: unknown, base: SiteContent = defaultContent): SiteContent {
  const c = shape(raw, base);
  c.version = 1;
  c.companion = cleanCompanion(isObj(raw) ? raw.companion : undefined, base.companion);
  c.sleeper = cleanSleeper(isObj(raw) ? raw.sleeper : undefined, base.sleeper);
  // головоломка: список фотографий проверяется; в сохранении без этого поля остаются исходные картинки
  const rawPuzzle = isObj(raw) && isObj(raw.puzzle) ? raw.puzzle : null;
  const txt = (v: unknown, d: string) => (typeof v === 'string' ? v.slice(0, 400) : d);
  c.puzzle = {
    sectionId: rawPuzzle && typeof rawPuzzle.sectionId === 'string' && rawPuzzle.sectionId ? rawPuzzle.sectionId : base.puzzle.sectionId,
    photos: rawPuzzle && Array.isArray(rawPuzzle.photos) ? cleanPhotos(rawPuzzle.photos) : base.puzzle.photos,
    // сохранения без этих полей получают поздравление по умолчанию
    winTitle: txt(rawPuzzle?.winTitle, base.puzzle.winTitle),
    winText: txt(rawPuzzle?.winText, base.puzzle.winText),
  };
  // аватары: правки только для существующих персонажей; в старых сохранениях их нет — всё как в исходнике
  c.avatar = cleanAvatar(isObj(raw) ? raw.avatar : undefined, characters.map((x) => x.id), base.avatar);
  c.surprise = cleanSurprise(isObj(raw) ? raw.surprise : undefined, base.surprise);
  c.intro.questions = list(c.intro.questions, { id: '', prompt: '', type: 'text', answers: [] as string[] })
    .map((q) => ({
      ...q,
      type: (['number', 'text', 'date'].includes(q.type) ? q.type : 'text') as Question['type'],
      answers: strings(q.answers),
    }));
  if (!c.intro.questions.length) c.intro.questions = base.intro.questions;
  c.home.toys = list(c.home.toys, { ...defaultContent.home.toys[0], imageId: null });
  c.home.sections = list(c.home.sections, { id: '', title: '', text: '', imageIds: [] as string[] })
    .map((s) => ({ ...s, imageIds: strings(s.imageIds) }));
  c.flowers.colors = strings(c.flowers.colors);
  if (!c.flowers.colors.length) c.flowers.colors = base.flowers.colors;
  c.flowers.customImageIds = strings(c.flowers.customImageIds);
  c.flowers.density = Math.min(1.4, Math.max(0.6, c.flowers.density));
  c.flowers.fallSeconds = Math.min(10, Math.max(3, c.flowers.fallSeconds));
  // id должны быть уникальными: на них держится прогресс чтения
  const seen = new Set<string>();
  c.letters.items = list(c.letters.items, { id: '', text: '', imageIds: [] as string[] }).map((l, i) => {
    let id = l.id || `letter-x${i}`;
    while (seen.has(id)) id += '-2';
    seen.add(id);
    return { ...l, id, imageIds: strings(l.imageIds) };
  });
  // раздел писем раньше назывался «Поздравление»: в старых сохранениях переименовываем,
  // своё название, заданное в редакторе, не трогаем
  const mail = lettersSectionId(c);
  for (const s of c.home.sections) {
    if (s.id !== mail || s.title !== 'Поздравление') continue;
    s.title = 'Письма';
    if (s.text === 'Здесь появится твоё поздравление.') s.text = 'Здесь живут письма с пожеланиями.';
  }
  for (const t of c.home.toys) if (t.sectionId === mail && t.name === 'Поздравление') t.name = 'Письма';
  const ids = new Set<string>();
  c.year.events = list(c.year.events, { id: '', title: '', date: '', time: '', text: '', imageIds: [] as string[], season: 'auto' as string })
    .map((e, i) => {
      let id = e.id || `event-x${i}`;
      while (ids.has(id)) id += '-2';
      ids.add(id);
      return {
        ...e,
        id,
        date: /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date : '',
        time: /^\d{2}:\d{2}$/.test(e.time) ? e.time : '',
        imageIds: strings(e.imageIds),
        season: (SEASONS.some((s) => s.id === e.season) ? e.season : 'auto') as YearEvent['season'],
      };
    });
  // сохранение, сделанное до появления «Нашего года»: добавляем раздел и игрушку один раз
  if (isObj(raw) && !isObj(raw.year)) addYear(c);
  // сохранение, сделанное до «Аватара»: вкладка «Мечты» превращается в «Аватар»
  if (isObj(raw) && !isObj(raw.avatar)) addAvatar(c);
  // сохранение, сделанное до «Головоломки»: вкладка «Пожелания» превращается в «Головоломку»
  if (isObj(raw) && !isObj(raw.puzzle)) addPuzzle(c);
  // сохранение, сделанное до «Сюрприза»: раздел и игрушка уже есть (раньше это была заглушка), остальное — по умолчанию
  if (isObj(raw) && !isObj(raw.surprise)) addSurprise(c);
  return c;
}

function addYear(c: SiteContent) {
  const id = c.year.sectionId;
  if (!c.home.sections.some((s) => s.id === id)) c.home.sections.push({ ...defaultContent.home.sections.find((s) => s.id === 's-year')!, id });
  // 12 — число мест на ёлке
  if (!c.home.toys.some((t) => t.sectionId === id) && c.home.toys.length < 12)
    c.home.toys.push({ ...defaultContent.home.toys.find((t) => t.id === 't-year')!, sectionId: id });
}

const DREAMS_TEXT = 'Здесь будет список общих планов.';

/**
 * «Мечты» → «Аватар». Ничего не удаляется: если в старом разделе есть свои правки
 * (название, текст, картинки), он остаётся в списке разделов, игрушка к нему скрывается,
 * а «Аватар» получает новый раздел и новую игрушку.
 */
function addAvatar(c: SiteContent) {
  const dreams = c.home.sections.find((s) => s.id === 's5');
  const untouched = !!dreams && dreams.title === 'Мечты' && dreams.text === DREAMS_TEXT && !dreams.imageIds.length;
  const fresh = defaultContent.home.sections.find((s) => s.id === 's5')!;
  const toy = defaultContent.home.toys.find((t) => t.id === 't5')!;
  if (c.avatar.sectionId === 's5' && dreams && !untouched && dreams.title !== fresh.title) c.avatar.sectionId = 's-avatar';
  const id = c.avatar.sectionId;
  if (dreams && untouched && id === 's5') {
    dreams.title = fresh.title;
    dreams.text = fresh.text;
    for (const t of c.home.toys) if (t.sectionId === id && t.name === 'Мечты') t.name = toy.name;
  } else if (!c.home.sections.some((s) => s.id === id)) {
    c.home.sections.push({ ...fresh, id });
  }
  if (!c.home.toys.some((t) => t.sectionId === id)) {
    for (const t of c.home.toys) if (t.sectionId === 's5' && id !== 's5') t.visible = false;
    c.home.toys.push({ ...toy, id: id === 's5' ? toy.id : 't-avatar', sectionId: id });
  }
}

const WISHES_TEXT = 'Здесь будут пожелания на новый год.';

/**
 * «Пожелания» → «Головоломка». Ничего не удаляется: если в старом разделе есть свои правки
 * (название, текст, картинки), он остаётся в списке разделов, игрушка к нему скрывается,
 * а «Головоломка» получает новый раздел и новую игрушку.
 */
function addPuzzle(c: SiteContent) {
  const wishes = c.home.sections.find((s) => s.id === 's3');
  const untouched = !!wishes && wishes.title === 'Пожелания' && wishes.text === WISHES_TEXT && !wishes.imageIds.length;
  const fresh = defaultContent.home.sections.find((s) => s.id === 's3')!;
  const toy = defaultContent.home.toys.find((t) => t.id === 't3')!;
  if (c.puzzle.sectionId === 's3' && wishes && !untouched && wishes.title !== fresh.title) c.puzzle.sectionId = 's-puzzle';
  const id = c.puzzle.sectionId;
  if (wishes && untouched && id === 's3') {
    wishes.title = fresh.title;
    wishes.text = fresh.text;
    for (const t of c.home.toys) if (t.sectionId === id && t.name === 'Пожелания') t.name = toy.name;
  } else if (!c.home.sections.some((s) => s.id === id)) {
    c.home.sections.push({ ...fresh, id });
  }
  if (!c.home.toys.some((t) => t.sectionId === id)) {
    for (const t of c.home.toys) if (t.sectionId === 's3' && id !== 's3') t.visible = false;
    c.home.toys.push({ ...toy, id: id === 's3' ? toy.id : 't-puzzle', sectionId: id });
  }
}

/**
 * Раньше игрушка «Сюрприз» вела в пустую заглушку (раздел s4). Теперь заглушка становится страницей сердца.
 * Если автор успел написать в разделе свой текст, он остаётся в разделе (его видно в «Разделах»), а страница
 * «Сюрприз» использует то же название. Если раздела или игрушки нет, они добавляются.
 */
function addSurprise(c: SiteContent) {
  const id = c.surprise.sectionId;
  const fresh = defaultContent.home.sections.find((s) => s.id === 's4')!;
  const toy = defaultContent.home.toys.find((t) => t.id === 't4')!;
  const stub = c.home.sections.find((s) => s.id === id);
  if (stub && stub.title === 'Сюрприз' && stub.text === 'Этот раздел пока готовится.') stub.text = fresh.text;
  else if (!stub) c.home.sections.push({ ...fresh, id });
  if (!c.home.toys.some((t) => t.sectionId === id) && c.home.toys.length < 12) c.home.toys.push({ ...toy, id: id === 's4' ? toy.id : 't-surprise', sectionId: id });
}

export function surpriseSectionId(c: SiteContent): string | undefined {
  return c.home.sections.some((s) => s.id === c.surprise.sectionId) ? c.surprise.sectionId : undefined;
}

export function puzzleSectionId(c: SiteContent): string | undefined {
  return c.home.sections.some((s) => s.id === c.puzzle.sectionId) ? c.puzzle.sectionId : undefined;
}

export function avatarSectionId(c: SiteContent): string | undefined {
  return c.home.sections.some((s) => s.id === c.avatar.sectionId) ? c.avatar.sectionId : undefined;
}

export function yearSectionId(c: SiteContent): string | undefined {
  return c.home.sections.some((s) => s.id === c.year.sectionId) ? c.year.sectionId : undefined;
}

/** Раздел писем. Если выбранный удалён — берётся раздел первой игрушки. */
export function lettersSectionId(c: SiteContent): string | undefined {
  const has = (id?: string) => c.home.sections.some((s) => s.id === id);
  return has(c.letters.sectionId) ? c.letters.sectionId : c.home.toys[0]?.sectionId;
}

/** Все файлы, на которые ссылается содержимое (для уборки и экспорта). */
export function assetIds(c: SiteContent): string[] {
  return [
    c.intro.photo.assetId,
    c.home.backgroundImageId,
    ...Object.values(c.cat.images),
    ...c.home.toys.map((t) => t.imageId),
    ...c.home.sections.flatMap((s) => s.imageIds),
    ...c.flowers.customImageIds,
    ...c.letters.items.flatMap((l) => l.imageIds),
    ...c.year.events.flatMap((e) => e.imageIds),
    ...c.puzzle.photos.map((p) => p.assetId),
    ...Object.values(c.surprise.photos).map((p) => p.assetId),
    ...Object.values(c.avatar.profiles).flatMap((p) => Object.values(p.images ?? {})),
  ].filter((id): id is string => !!id);
}

export const newId = () => Math.random().toString(36).slice(2, 10);
