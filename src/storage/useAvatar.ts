import { useCallback, useSyncExternalStore } from 'react';
import { DEFAULT_CHARACTER_ID, findCharacter } from '../features/avatar/characters';
import { loadAvatar, saveAvatar } from './db';

/**
 * Выбранный персонаж — действие посетителя, как и прогресс писем: записывается сразу,
 * не зависит от «Сохранить» в редакторе и лежит в том же хранилище под своим ключом.
 * Состояние общее для всего сайта (страница выбора и помощник видят одно и то же).
 */
const KEY = 'new-year-gift:avatar';

function readBackup(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

const valid = (id: unknown): id is string => typeof id === 'string' && !!findCharacter(id);

interface State {
  selectedId: string;
  /** true, если посетитель выбирал персонажа сам (или выбор был сохранён раньше). */
  chosen: boolean;
  ready: boolean;
}

let state: State = { selectedId: DEFAULT_CHARACTER_ID, chosen: false, ready: false };
const listeners = new Set<() => void>();
let started = false;

const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

function start() {
  if (started) return;
  started = true;
  loadAvatar()
    .then((raw) => (raw as { selectedId?: unknown } | undefined)?.selectedId ?? readBackup())
    .catch(() => readBackup()) // хранилище недоступно: пробуем запасное
    .then((id) => {
      // выбор, сделанный до окончания чтения, важнее прочитанного
      if (!state.chosen && valid(id)) set({ selectedId: id, chosen: true, ready: true });
      else set({ ready: true });
    });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  start();
  return () => listeners.delete(l);
};

function select(id: string) {
  if (!valid(id)) return;
  set({ selectedId: id, chosen: true });
  saveAvatar({ selectedId: id }).catch(() => {});
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* приватное окно: выбор живёт до перезагрузки */
  }
}

export function useAvatarChoice() {
  const s = useSyncExternalStore(subscribe, () => state);
  return { selectedId: s.selectedId, chosen: s.chosen, ready: s.ready, select: useCallback(select, []) };
}
