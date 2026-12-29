/**
 * Правки аватаров, сделанные в редакторе («Аватары»). Исходные персонажи лежат в features/avatar/characters.ts
 * и не меняются: здесь только то, что автор переписал. Пустое поле означает «как в исходнике»,
 * поэтому любой текст можно вернуть к исходному, просто очистив его.
 */

export const PROFILE_TEXT_KEYS = ['name', 'short', 'long', 'character', 'manner', 'extras', 'chip', 'badge'] as const;
export type ProfileTextKey = (typeof PROFILE_TEXT_KEYS)[number];

export const PROFILE_LIMITS: Record<ProfileTextKey, number> = { name: 80, short: 200, long: 1500, character: 400, manner: 400, extras: 600, chip: 60, badge: 40 };

export interface AvatarProfile {
  name?: string;
  /** Краткое описание под именем. */
  short?: string;
  /** Подробное описание (в раскрывающемся блоке «Подробнее»). */
  long?: string;
  character?: string;
  manner?: string;
  extras?: string;
  /** Подпись категории над именем («Женский персонаж»). */
  chip?: string;
  /** Метка «Твой выбор» на карточке выбранного персонажа. */
  badge?: string;
  /** Персонаж скрыт от посетителей (из списка выбора), данные и реплики остаются. */
  hidden?: boolean;
  /** Замена кадров: имя кадра → id загруженного файла. */
  images?: Record<string, string>;
}

export interface AvatarLabels {
  select: string;
  selected: string;
  demo: string;
}

export interface AvatarSettings {
  /** Раздел, вместо обычной страницы которого показывается выбор персонажа. */
  sectionId: string;
  /** Порядок персонажей: id по порядку. Внутри категории сортируется по нему; чего нет в списке — после, в исходном порядке. */
  order: string[];
  profiles: Record<string, AvatarProfile>;
  labels: AvatarLabels;
  /** Снежинки по бокам карточки. */
  decor: boolean;
}

export const defaultLabels: AvatarLabels = { select: 'Выбрать', selected: '✓ Выбрано', demo: 'Посмотреть анимацию' };

export const defaultAvatar: AvatarSettings = { sectionId: 's5', order: [], profiles: {}, labels: defaultLabels, decor: true };

const obj = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Пустой профиль не хранится. */
export function cleanProfile(raw: unknown): AvatarProfile | null {
  const o = obj(raw);
  const p: AvatarProfile = {};
  for (const k of PROFILE_TEXT_KEYS) if (typeof o[k] === 'string' && (o[k] as string).trim()) p[k] = (o[k] as string).slice(0, PROFILE_LIMITS[k]);
  if (o.hidden === true) p.hidden = true;
  const images: Record<string, string> = {};
  for (const [frame, id] of Object.entries(obj(o.images))) if (typeof id === 'string' && id && frame.length <= 24) images[frame] = id;
  if (Object.keys(images).length) p.images = images;
  return Object.keys(p).length ? p : null;
}

/**
 * @param knownIds id персонажей, которые есть на сайте: правки для неизвестных id отбрасываются.
 */
export function cleanAvatar(raw: unknown, knownIds: string[], base: AvatarSettings = defaultAvatar): AvatarSettings {
  const o = obj(raw);
  const profiles: Record<string, AvatarProfile> = {};
  for (const [id, v] of Object.entries(obj(o.profiles))) {
    if (!knownIds.includes(id)) continue;
    const p = cleanProfile(v);
    if (p) profiles[id] = p;
  }
  const order = (Array.isArray(o.order) ? o.order : []).filter((id): id is string => typeof id === 'string' && knownIds.includes(id));
  const lab = obj(o.labels);
  const label = (k: keyof AvatarLabels) => (typeof lab[k] === 'string' && (lab[k] as string).trim() ? (lab[k] as string).slice(0, 40) : base.labels[k]);
  return {
    sectionId: typeof o.sectionId === 'string' && o.sectionId ? o.sectionId : base.sectionId,
    order: [...new Set(order)],
    profiles,
    labels: { select: label('select'), selected: label('selected'), demo: label('demo') },
    decor: typeof o.decor === 'boolean' ? o.decor : base.decor,
  };
}
