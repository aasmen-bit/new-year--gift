/** Оформление зависит только от id письма, поэтому не меняется при перемешивании. */
export function look(id: string) {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const n = h >>> 0;
  return { tone: n % 6, seal: (n >>> 3) % 3, extra: (n >>> 6) % 4, tilt: ((n >>> 9) % 5) - 2 };
}

const SEALS = [
  // сердечко, снежинка, цветок
  'M12 19C5 14 3.5 11 3.5 8.4A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8.5 1.4c0 2.6-1.500 5.600-8.500 10.600Z',
  'M12 2v20M3.300 7l17.400 10M20.700 7 3.300 17M9 3.500l3 3 3-3M9 20.500l3-3 3 3',
  // пять круглых лепестков вокруг середины
  [[12, 6.5], [17.2, 10.3], [15.2, 16.4], [8.8, 16.4], [6.8, 10.3]].map(([x, y]) => `M${x - 3.6} ${y}a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0Z`).join('') + 'M8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0Z',
];

export function Seal({ kind }: { kind: number }) {
  return (
    <span className="seal">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={SEALS[kind]} fill={kind === 1 ? 'none' : 'currentColor'} stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/** Лицевая сторона конверта: клапан, карман, марка, ленточка, печать. */
export function EnvelopeFace({ id, number, mark }: { id: string; number: number; mark?: string }) {
  const l = look(id);
  return (
    <span className={`env env--${l.tone} env--x${l.extra}`}>
      <span className="env__back" />
      <span className="env__front" />
      <span className="env__flap" />
      {l.extra === 1 && <span className="env__ribbon" />}
      {l.extra !== 1 && <span className="env__stamp">{l.extra === 2 ? '❄' : l.extra === 3 ? '✿' : '♡'}</span>}
      <Seal kind={l.seal} />
      <span className="env__number">{mark ?? number}</span>
    </span>
  );
}
