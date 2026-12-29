/** Небольшой канал, чтобы страницы могли сообщить помощнику о действии, не зная о нём. */
export type CompanionSignal =
  | { type: 'chosen'; id: string } // посетитель нажал «Выбрать»
  | { type: 'letter' } // открыто письмо
  | { type: 'call' } // помощника позвали обратно
  | { type: 'event'; name: string; param?: string }; // событие сайта для своих ситуаций (см. EVENTS в content/companion.ts)

type Listener = (s: CompanionSignal) => void;
const listeners = new Set<Listener>();

export const companionBus = {
  emit: (s: CompanionSignal) => listeners.forEach((l) => l(s)),
  on(l: Listener) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};
