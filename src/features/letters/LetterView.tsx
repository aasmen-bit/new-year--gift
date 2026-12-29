import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Letter } from '../../content/types';
import { useAssetUrl } from '../../storage/assets';
import { EnvelopeFace } from './Envelope';
import { LetterLilies } from './LetterLilies';
import { tidy } from '../../content/typography';

function Photo({ id, index }: { id: string; index: number }) {
  const url = useAssetUrl(id);
  return url ? (
    <figure className="letter__photo">
      <img src={url} alt={`Фотография ${index + 1}`} />
    </figure>
  ) : null;
}

const ease = 'cubic-bezier(.3,.7,.2,1)';
const play = (el: Element, frames: Keyframe[], ms: number) =>
  el.animate(frames, { duration: ms, easing: ease, fill: 'forwards' }).finished.catch(() => {});

/** Как превратить элемент `to` в прямоугольник `from` (для плавного перелёта). */
function from(src: DOMRect, to: DOMRect) {
  const k = src.width / to.width;
  return `translate(${src.left + src.width / 2 - (to.left + to.width / 2)}px, ${src.top + src.height / 2 - (to.top + to.height / 2)}px) scale(${k})`;
}

interface Props {
  letter: Letter;
  number: number;
  source: HTMLElement;
  onClosed: () => void;
  /** Своя надпись вместо «Письмо № N» (письмо вне коллекции, например в «Сюрпризе»). */
  heading?: string;
  doneLabel?: string;
  mark?: string;
}

/** Конверт вылетает из сетки → открывается клапан → выезжает лист → лист раскрывается. */
export function LetterView({ letter, number, source, onClosed, heading, doneLabel, mark }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<'opening' | 'reading' | 'closing'>('opening');
  const [reduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const busy = useRef(false);

  useLayoutEffect(() => {
    let alive = true;
    const env = stage.current!;
    const paper = sheet.current!;
    (async () => {
      if (reduced) {
        env.style.display = 'none';
        await play(paper, [{ opacity: 0 }, { opacity: 1 }], 200);
      } else {
        const slip = env.querySelector<HTMLElement>('.env__slip')!;
        paper.style.opacity = '0';
        // 1–2. выбранный конверт приподнимается и летит в центр
        await play(env, [{ transform: from(source.getBoundingClientRect(), env.getBoundingClientRect()) }, { transform: 'none' }], 520);
        // 3. клапан открывается
        await play(env.querySelector('.env__flap')!, [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(180deg)' }], 420);
        env.classList.add('is-open');
        // 4. лист постепенно выезжает вверх
        await play(slip, [{ transform: 'translateY(0)' }, { transform: 'translateY(-72%)' }], 620);
        if (!alive) return;
        // 5. лист увеличивается до удобного для чтения размера
        const small = slip.getBoundingClientRect();
        const big = paper.getBoundingClientRect();
        paper.style.opacity = '';
        slip.style.visibility = 'hidden';
        play(env, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(40px)' }], 450);
        await play(
          paper,
          [
            { transform: `translate(${small.left + small.width / 2 - (big.left + big.width / 2)}px, ${small.top + small.height / 2 - (big.top + big.height / 2)}px) scale(${small.width / big.width}, ${small.height / big.height})` },
            { transform: 'none' },
          ],
          600,
        );
      }
      if (alive) setPhase('reading'); // 6. проявляется содержимое
    })();
    return () => {
      alive = false;
    };
  }, []); // eslint-disable-line

  useEffect(() => {
    if (phase === 'reading') sheet.current?.focus({ preventScroll: true });
  }, [phase]);

  useEffect(() => {
    const scroll = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = scroll;
    };
  }, []);

  async function close() {
    if (busy.current) return;
    busy.current = true;
    setPhase('closing');
    const env = stage.current!;
    const paper = sheet.current!;
    if (!reduced) {
      const to = source.getBoundingClientRect();
      paper.getAnimations().forEach((a) => a.cancel());
      await play(paper, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(8vh) scale(.3, .16)', opacity: 0 }], 420);
      env.getAnimations().forEach((a) => a.cancel());
      env.querySelectorAll('*').forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
      env.classList.remove('is-open');
      await play(env, [{ transform: 'none', opacity: 1 }, { transform: from(to, env.getBoundingClientRect()), opacity: 0.9 }], 460);
    } else await play(paper, [{ opacity: 1 }, { opacity: 0 }], 200);
    onClosed();
  }

  return (
    <div
      className={`reader reader--${phase}`}
      role="dialog"
      aria-modal="true"
      aria-label={heading ?? `Письмо № ${number}`}
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
        if (e.key === 'Tab') e.preventDefault(), (e.currentTarget.querySelector<HTMLElement>('.reader__close') ?? sheet.current)?.focus();
      }}
    >
      <div className="reader__shade" onClick={close} />
      <div ref={stage} className="reader__envelope" aria-hidden="true">
        <EnvelopeFace id={letter.id} number={number} mark={mark} />
        <span className="env__slip" />
      </div>
      <div ref={sheet} className="letter" tabIndex={-1}>
        <LetterLilies />
        <button className="reader__close" onClick={close} aria-label="Закрыть письмо">✕</button>
        <div className="letter__scroll">
          <p className="letter__number">{heading ?? `Письмо № ${number}`}</p>
          <p className="letter__text">{tidy(letter.text)}</p>
          {letter.imageIds.length > 0 && (
            <div className={`letter__photos ${letter.imageIds.length === 1 ? 'letter__photos--one' : ''}`}>
              {letter.imageIds.map((id, i) => <Photo key={id} id={id} index={i} />)}
            </div>
          )}
          <button className="button button--quiet letter__done" onClick={close}>{doneLabel ?? 'Вернуться к конвертам'}</button>
        </div>
      </div>
    </div>
  );
}
