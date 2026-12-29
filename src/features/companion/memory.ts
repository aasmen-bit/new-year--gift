import { useSyncExternalStore } from 'react';
import { loadCompanion, saveCompanion } from '../../storage/db';
import { COMPANION } from './config';

/**
 * Память помощника: действия посетителя, а не настройки сайта. Лежит в IndexedDB под своим ключом
 * («companion»), отдельно от писем, фотографий и содержимого, плюс копия в localStorage на случай,
 * если IndexedDB недоступна. В экспорт и «Сохранить» редактора не входит.
 */
export interface Memory {
  /** Персонаж, который уже поздоровался (первое приветствие не повторяется). */
  greetedFor: string | null;
  /** Подсказки, которые уже показывались сами. */
  tips: string[];
  /** Последние реплики, чтобы не повторяться. */
  recent: string[];
  /** Когда помощник последний раз появлялся сам. 0 — ни разу. */
  lastAppearAt: number;
  /** До какого момента помощник отдыхает. 0 — не отдыхает. */
  restUntil: number;
  /** Действия, на которые помощник уже реагировал хотя бы раз. */
  events: string[];
  /** Когда посетитель последний раз был на сайте (для «вернулся после долгого отсутствия»). */
  lastVisit: number;
}

const KEY = 'new-year-gift:companion';
const empty = (): Memory => ({ greetedFor: null, tips: [], recent: [], lastAppearAt: 0, restUntil: 0, events: [], lastVisit: 0 });

const strings = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(-max) : []);
const time = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

export function cleanMemory(raw: unknown): Memory {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    greetedFor: typeof o.greetedFor === 'string' ? o.greetedFor : null,
    tips: strings(o.tips, 60),
    recent: strings(o.recent, COMPANION.recentKeep),
    lastAppearAt: time(o.lastAppearAt),
    restUntil: time(o.restUntil),
    events: strings(o.events, 20),
    lastVisit: time(o.lastVisit),
  };
}

let state = { mem: empty(), ready: false };
const listeners = new Set<() => void>();
let started = false;

const emit = () => listeners.forEach((l) => l());

function readBackup(): unknown {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
}

function persist(mem: Memory) {
  saveCompanion(mem).catch(() => {});
  try {
    localStorage.setItem(KEY, JSON.stringify(mem));
  } catch {
    /* приватное окно: память живёт до перезагрузки */
  }
}

function start() {
  if (started) return;
  started = true;
  loadCompanion()
    .then((raw) => raw ?? readBackup())
    .catch(() => readBackup())
    .then((raw) => {
      // то, что успело измениться до окончания чтения, не теряется
      const loaded = cleanMemory(raw);
      const cur = state.mem;
      state = {
        ready: true,
        mem: {
          greetedFor: cur.greetedFor ?? loaded.greetedFor,
          tips: [...new Set([...loaded.tips, ...cur.tips])],
          recent: cur.recent.length ? cur.recent : loaded.recent,
          lastAppearAt: Math.max(cur.lastAppearAt, loaded.lastAppearAt),
          restUntil: cur.restUntil || loaded.restUntil,
          events: [...new Set([...loaded.events, ...cur.events])],
          lastVisit: Math.max(cur.lastVisit, loaded.lastVisit),
        },
      };
      persist(state.mem);
      emit();
    });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  start();
  return () => listeners.delete(l);
};

export const getMemory = () => state.mem;

export function updateMemory(patch: Partial<Memory> | ((m: Memory) => Partial<Memory>)) {
  const p = typeof patch === 'function' ? patch(state.mem) : patch;
  state = { ...state, mem: { ...state.mem, ...p } };
  if (state.ready) persist(state.mem); // до чтения ничего не пишем, чтобы не затереть сохранённое
  emit();
}

export function useCompanionMemory() {
  return useSyncExternalStore(subscribe, () => state);
}

/** Запомнить реплику как показанную. */
export const remember = (text: string) =>
  updateMemory((m) => ({ recent: [...m.recent.filter((t) => t !== text), text].slice(-COMPANION.recentKeep) }));
