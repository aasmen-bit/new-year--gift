import { useEffect, useRef, useState } from 'react';
import type { LineEntry } from '../../content/companion';
import curled from './img/curled.webp';
import './sleeping-cat.css';

/** Сколько котик не спит после нажатия; каждое новое нажатие продлевает это время. */
const AWAKE_MS = 6000;

/**
 * Следующая реплика: только из включённых, случайная; не повторяет несколько последних
 * (сколько именно, зависит от числа реплик: при двух — просто не ту же самую подряд).
 */
function useLinePicker(lines: LineEntry[]) {
  const recent = useRef<string[]>([]);
  return (): string | null => {
    const pool = [...new Set(lines.filter((l) => l.enabled).map((l) => l.text.trim()).filter(Boolean))];
    if (!pool.length) return null;
    const keep = Math.min(3, pool.length - 1);
    const banned = recent.current.slice(-keep);
    const fresh = pool.filter((t) => !banned.includes(t));
    const text = fresh[Math.floor(Math.random() * fresh.length)];
    recent.current = [...recent.current, text].slice(-4);
    return text;
  };
}

/**
 * Спящий котик на кресле. Это та же кошка, что и на вступительной странице (одна картинка, features/cat/img/curled.webp).
 * Сам он никуда не двигается: дышит; при нажатии «просыпается» (потягивается и поднимается), говорит и через несколько
 * секунд снова засыпает. Картинки с открытыми глазами у этой модели нет, поэтому пробуждение показано движением, а не взглядом.
 */
export function SleepingCat({ lines }: { lines: LineEntry[] }) {
  const [awake, setAwake] = useState(false);
  const [line, setLine] = useState<{ text: string; key: number } | null>(null);
  const timer = useRef(0);
  const n = useRef(0);
  const nextLine = useLinePicker(lines);

  useEffect(() => () => clearTimeout(timer.current), []);

  function wake() {
    setAwake(true);
    const text = nextLine();
    // если все реплики выключены, котик просто просыпается, пустого облачка нет
    setLine(text ? { text, key: ++n.current } : null);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setAwake(false);
      setLine(null);
    }, AWAKE_MS);
  }

  return (
    <div className={`sleeper ${awake ? 'sleeper--awake' : ''}`}>
      {line && (
        <p className="sleeper__bubble" key={line.key} role="status">
          {line.text}
        </p>
      )}
      <button
        type="button"
        className="sleeper__cat"
        onClick={wake}
        aria-label={awake ? 'Котик на кресле проснулся. Нажмите ещё раз, чтобы он что-нибудь сказал' : 'Спящий котик на кресле. Нажмите, чтобы разбудить'}
      >
        <span className="sleeper__zzz" aria-hidden="true">
          <i>z</i>
          <i>z</i>
          <i>Z</i>
        </span>
        <span className="sleeper__pose">
          <img src={curled} alt="" draggable={false} />
        </span>
      </button>
    </div>
  );
}
