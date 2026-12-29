import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { defaultAvatar, type AvatarProfile, type AvatarSettings } from '../../content/avatars';
import { readAsset } from '../../storage/assets';
import { categories, characters as base, type Character, type Gender } from './characters';

/**
 * Список персонажей с правками из редактора. Исходные записи (characters.ts) не меняются:
 * здесь они «одеваются» в тексты, порядок, видимость и замену кадров из content.avatar.
 */
export interface Roster {
  settings: AvatarSettings;
  /** Все персонажи в нужном порядке, в том числе скрытые. */
  all: Character[];
  find: (id: string | null | undefined) => Character | undefined;
  /** Персонажи категории; скрытые — только если includeHidden (редактор). */
  inCategory: (g: Gender, includeHidden?: boolean) => Character[];
}

const profileOf = (s: AvatarSettings, id: string): AvatarProfile => s.profiles[id] ?? {};

/** Адреса заменённых кадров: файл читается из хранилища один раз на id. */
function useFrameUrls(ids: string[]): Record<string, string> {
  const key = [...new Set(ids)].sort().join('|');
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    const want = key ? key.split('|') : [];
    let alive = true;
    const made: string[] = [];
    (async () => {
      const next: Record<string, string> = {};
      for (const id of want) {
        const blob = await readAsset(id);
        if (!blob) continue;
        const url = URL.createObjectURL(blob);
        made.push(url);
        next[id] = url;
      }
      if (alive) setUrls(next);
      else made.forEach((u) => URL.revokeObjectURL(u));
    })();
    return () => {
      alive = false;
      // адреса освобождаются позже: картинка на экране ещё может ими пользоваться
      setTimeout(() => made.forEach((u) => URL.revokeObjectURL(u)), 15_000);
    };
  }, [key]);
  return urls;
}

export function buildRoster(settings: AvatarSettings, urls: Record<string, string> = {}): Roster {
  const order = (id: string) => {
    const i = settings.order.indexOf(id);
    return i < 0 ? 1e6 : i;
  };
  const dressed: Character[] = base.map((ch) => {
    const p = profileOf(settings, ch.id);
    const frames = { ...ch.frames } as Character['frames'];
    for (const [frame, assetId] of Object.entries(p.images ?? {})) if (frame in frames && urls[assetId]) frames[frame] = urls[assetId];
    const standSwapped = frames.stand !== ch.frames.stand;
    const info = {
      long: p.long ?? '',
      character: p.character ?? ch.traits?.character ?? '',
      manner: p.manner ?? ch.traits?.manner ?? '',
      extras: p.extras ?? '',
    };
    return {
      ...ch,
      name: p.name || ch.name,
      description: p.short || ch.description,
      info,
      chip: p.chip,
      badge: p.badge,
      hidden: !!p.hidden,
      frames,
      // «закрытые глаза» нарисованы под исходный кадр: на чужом изображении они были бы мимо
      rig: ch.rig && standSwapped ? { ...ch.rig, blink: undefined } : ch.rig,
    };
  });
  // порядок: по списку order, остальные — как в исходнике (стабильная сортировка)
  const all = dressed
    .map((c, i) => ({ c, i }))
    .sort((a, b) => order(a.c.id) - order(b.c.id) || a.i - b.i)
    .map((x) => x.c);
  return {
    settings,
    all,
    find: (id) => all.find((c) => c.id === id),
    inCategory: (g, includeHidden) => all.filter((c) => c.gender === g && (includeHidden || !c.hidden)),
  };
}

const RosterContext = createContext<Roster>(buildRoster(defaultAvatar));

export function RosterProvider({ settings, children }: { settings: AvatarSettings; children: ReactNode }) {
  const ids = Object.values(settings.profiles).flatMap((p) => Object.values(p.images ?? {}));
  const urls = useFrameUrls(ids);
  const roster = useMemo(() => buildRoster(settings, urls), [settings, urls]);
  return <RosterContext.Provider value={roster}>{children}</RosterContext.Provider>;
}

export const useRoster = () => useContext(RosterContext);

export const categoryChip = (g: Gender) => categories.find((c) => c.id === g)!.single;
