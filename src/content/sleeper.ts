import { cleanEntries, type LineEntry } from './companion';

/** Реплики спящего котика на кресле. Правятся в редакторе («Реплики котика»). */
export interface SleeperSettings {
  lines: LineEntry[];
}

const TEXTS = [
  'Ой, ты меня разбудил...',
  'Мр-р... Я просто немного отдыхаю.',
  'Здесь так уютно, что совсем не хочется вставать.',
  'Не забудь немного отдохнуть и ты.',
  'Я присматриваю за ёлочкой!',
  'Тс-с... мне как раз снилась ёлка с рыбками.',
  'Ещё пять минуточек... и я снова на посту.',
  'Мур. Плед тёплый, камин тёплый — всё хорошо.',
];

export const defaultSleeper: SleeperSettings = {
  lines: TEXTS.map((text, i) => ({ id: `cat-${i + 1}`, text, enabled: true })),
};

export function cleanSleeper(raw: unknown, base: SleeperSettings = defaultSleeper): SleeperSettings {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  // нет поля — исходные реплики; поле есть (даже пустое) — как сохранил автор
  return { lines: Array.isArray(o.lines) ? cleanEntries(o.lines) : base.lines };
}
