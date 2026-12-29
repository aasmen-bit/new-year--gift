import { useCallback, useEffect, useRef, useState } from 'react';
import { loadProgress, saveProgress } from './db';

/**
 * Прогресс чтения — это действие посетителя, а не настройка сайта:
 * он записывается сразу и не зависит от кнопок «Сохранить» и «Отменить».
 */
export interface Progress {
  opened: string[]; // id прочитанных писем
  order: string[]; // порядок конвертов после перемешивания
}

const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : []);
const clean = (v: unknown): Progress => {
  const o = (v ?? {}) as Partial<Progress>;
  return { opened: ids(o.opened), order: ids(o.order) };
};

export function useProgress() {
  const [data, setData] = useState<Progress>({ opened: [], order: [] });
  const current = useRef(data);

  const commit = useCallback((next: Progress) => {
    current.current = next;
    setData(next);
    saveProgress(next).catch(() => {}); // приватное окно: прогресс живёт до перезагрузки
  }, []);

  useEffect(() => {
    loadProgress()
      .then((raw) => {
        if (!raw) return;
        current.current = clean(raw);
        setData(current.current);
      })
      .catch(() => {});
  }, []);

  return {
    ...data,
    open: useCallback((id: string) => {
      const p = current.current;
      if (!p.opened.includes(id)) commit({ ...p, opened: [...p.opened, id] });
    }, [commit]),
    /** Достать из копилки: письма снова запечатаны. Тексты и фото не затрагиваются. */
    takeOut: useCallback((list: string[]) => {
      const p = current.current;
      commit({ ...p, opened: p.opened.filter((id) => !list.includes(id)) });
    }, [commit]),
    putBack: useCallback((list: string[]) => {
      const p = current.current;
      commit({ ...p, opened: [...new Set([...p.opened, ...list])] });
    }, [commit]),
    reorder: useCallback((order: string[]) => commit({ ...current.current, order }), [commit]),
    reset: useCallback(() => commit({ ...current.current, opened: [] }), [commit]),
    restore: useCallback((v: unknown) => commit(clean(v)), [commit]),
  };
}
export type ProgressStore = ReturnType<typeof useProgress>;

/** Порядок на экране: сохранённый, а новые письма — в конце. */
export function inOrder<T extends { id: string }>(items: T[], order: string[]): T[] {
  const place = new Map(order.map((id, i) => [id, i]));
  return [...items].sort((a, b) => (place.get(a.id) ?? Infinity) - (place.get(b.id) ?? Infinity) || 0);
}
