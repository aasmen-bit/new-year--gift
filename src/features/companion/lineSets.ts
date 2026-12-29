import { LINE_CATEGORIES, type CompanionSettings, type LineEntry } from '../../content/companion';
import { defaultLines, fallbackLines } from './lines';

export const isBuiltin = (sitId: string) => LINE_CATEGORIES.some((c) => c.id === sitId);

export type Source = 'own' | 'legacy' | 'default' | 'none';

/**
 * Реплики ситуации для персонажа в том виде, в котором их показывает редактор и берёт помощник:
 * 1) свой список из редактора (`sets`), 2) реплики, сохранённые прежним редактором (`lines`), 3) исходные.
 * У своей ситуации исходных нет.
 */
export function effectiveEntries(s: CompanionSettings, charId: string, sitId: string): { entries: LineEntry[]; source: Source } {
  const own = s.sets[charId]?.[sitId];
  if (own?.length) return { entries: own, source: 'own' };
  const legacy = (s.lines[charId] as Record<string, string[] | undefined> | undefined)?.[sitId]?.map((t) => t.trim()).filter(Boolean);
  if (legacy?.length) return { entries: legacy.map((text, i) => ({ id: `legacy-${i}`, text, enabled: true })), source: 'legacy' };
  if (isBuiltin(sitId)) {
    const base = ((defaultLines[charId] ?? fallbackLines) as Record<string, string[]>)[sitId] ?? [];
    return { entries: base.map((text, i) => ({ id: `def-${i}`, text, enabled: true })), source: 'default' };
  }
  return { entries: [], source: 'none' };
}

const texts = (entries: LineEntry[]) => entries.filter((e) => e.enabled).map((e) => e.text.trim()).filter(Boolean);

/**
 * Реплики, которые можно показать сейчас. Если все реплики ситуации отключены — пусто (облачко не показывается).
 * Если у своей ситуации у этого персонажа вообще нет реплик, берутся его обычные «Общие реплики».
 */
export function activeLines(s: CompanionSettings, charId: string, sitId: string): string[] {
  const { entries } = effectiveEntries(s, charId, sitId);
  if (entries.length) return texts(entries);
  return isBuiltin(sitId) ? [] : texts(effectiveEntries(s, charId, 'general').entries);
}

/** Для списка в редакторе: сколько реплик включено из скольких. */
export function counts(s: CompanionSettings, charId: string, sitId: string): [number, number] {
  const { entries } = effectiveEntries(s, charId, sitId);
  return [entries.filter((e) => e.enabled && e.text.trim()).length, entries.length];
}

/** Изменить список реплик: первый же правка превращает исходные реплики в обычные записи, которые можно править. */
export function editEntries(s: CompanionSettings, charId: string, sitId: string, change: (list: LineEntry[]) => LineEntry[]) {
  const next = change(effectiveEntries(s, charId, sitId).entries.map((e) => ({ ...e })));
  if (next.length) (s.sets[charId] ??= {})[sitId] = next;
  else if (s.sets[charId]) {
    delete s.sets[charId][sitId];
    if (!Object.keys(s.sets[charId]).length) delete s.sets[charId];
  }
  // реплики прежнего редактора теперь лежат в `sets` (или удалены) и в старом виде больше не нужны
  if (s.lines[charId]) {
    delete (s.lines[charId] as Record<string, unknown>)[sitId];
    if (!Object.keys(s.lines[charId]).length) delete s.lines[charId];
  }
}

/** Вернуть исходные реплики ситуации (для своей ситуации — очистить список). */
export function resetEntries(s: CompanionSettings, charId: string, sitId: string) {
  if (s.sets[charId]) {
    delete s.sets[charId][sitId];
    if (!Object.keys(s.sets[charId]).length) delete s.sets[charId];
  }
  if (s.lines[charId]) {
    delete (s.lines[charId] as Record<string, unknown>)[sitId];
    if (!Object.keys(s.lines[charId]).length) delete s.lines[charId];
  }
}

/**
 * Реплики, подходящие под событие сайта: сначала свои ситуации, привязанные к нему (с заполненными репликами этого персонажа),
 * потом встроенная ситуация с тем же событием (например, «Успешное завершение головоломки»).
 * Пустой список — показывать нечего.
 */
export function eventLines(s: CompanionSettings, charId: string, name: string, param: string): string[] {
  const mine = s.situations.filter((x) => x.event === name && (!x.param.trim() || x.param.trim() === param));
  const filled = mine.filter((x) => effectiveEntries(s, charId, x.id).entries.length);
  if (filled.length) return filled.flatMap((x) => activeLines(s, charId, x.id));
  const builtin = LINE_CATEGORIES.filter((c) => (c as { event?: string }).event === name).flatMap((c) => activeLines(s, charId, c.id));
  if (builtin.length) return builtin;
  return mine.length ? activeLines(s, charId, mine[0].id) : [];
}
