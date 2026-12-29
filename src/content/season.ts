import type { Season, YearEvent } from './types';

export const SEASONS: { id: Season; title: string }[] = [
  { id: 'winter', title: 'Зима' },
  { id: 'spring', title: 'Весна' },
  { id: 'summer', title: 'Лето' },
  { id: 'autumn', title: 'Осень' },
];

const month = (date: string) => Number(date.slice(5, 7));

/** Назначенный вручную сезон, иначе по месяцу. Без даты — зима. */
export function seasonOf(e: Pick<YearEvent, 'date' | 'season'>): Season {
  if (e.season !== 'auto') return e.season;
  const m = month(e.date);
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
}

/** По дате и времени; зимой декабрь идёт первым, события без даты — в конце. */
function key(e: YearEvent) {
  const rank = !e.date ? 2 : seasonOf(e) === 'winter' && month(e.date) === 12 ? 0 : 1;
  return `${rank} ${e.date} ${e.time}`;
}

export function bySeason(events: YearEvent[]) {
  return SEASONS.map((s) => ({
    ...s,
    events: events.filter((e) => seasonOf(e) === s.id).sort((a, b) => key(a).localeCompare(key(b))),
  }));
}

export function formatDate(date: string, year = true) {
  if (!date) return 'Дата не указана';
  const [y, m, d] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', ...(year && { year: 'numeric' }) }).format(new Date(y, m - 1, d));
}
