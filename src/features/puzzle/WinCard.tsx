import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { Sprite, useReducedMotion } from '../../pages/AvatarPage';
import type { Character } from '../avatar/characters';
import { useAnimator } from '../avatar/useAnimator';
import { moods } from '../companion/states';
import { formatTime } from './engine';

/** Выбранный аватар радуется: та же поза «радость», что и у помощника в углу сайта. */
function Cheering({ char }: { char: Character }) {
  const reduced = useReducedMotion();
  const anim = useAnimator(char, reduced);
  const play = useRef(anim.playDef);
  play.current = anim.playDef;
  useEffect(() => {
    const def = moods[char.id]?.joy ?? char.animations.find((a) => a.kind === 'select');
    // кадры загружаются не мгновенно: небольшая пауза, потом радость
    const t = window.setTimeout(() => def && play.current(def), 500);
    return () => clearTimeout(t);
  }, [char.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Sprite char={char} reduced={reduced} anim={anim} />;
}

const words = (s: string) => s.split(/\s+/).filter(Boolean);

interface Props {
  photoUrl: string;
  photoTitle: string;
  title: string;
  text: string;
  moves: number;
  elapsed: number;
  avatar?: Character;
  /** Поздравление аватара; пусто — облачка нет. */
  line: string;
  confetti: React.ReactNode;
  onNext: () => void;
  onGallery: () => void;
  onAgain: () => void;
  onClose: () => void;
}

/** Окно результата: картинка, поздравление, слова аватара, ходы и время, кнопки дальше. */
export function WinCard({ photoUrl, photoTitle, title, text, moves, elapsed, avatar, line, confetti, onNext, onGallery, onAgain, onClose }: Props) {
  const next = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => next.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const scroll = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = scroll;
    };
  }, []);
  let n = 0;
  const split = (s: string) => words(s).map((w) => <span key={n}><span className="pz-word" style={{ '--w': n++ } as CSSProperties}>{w}</span> </span>);
  return (
    <div
      className="pz-result"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pz-result-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
        if (e.key === 'Tab') {
          const items = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled)')];
          const i = items.indexOf(document.activeElement as HTMLElement);
          const to = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : i === items.length - 1 ? 0 : i + 1;
          e.preventDefault();
          items[to]?.focus();
        }
      }}
    >
      {confetti}
      <div className="pz-result__card" data-char={avatar?.id}>
        <figure className="pz-result__photo">
          <img src={photoUrl} alt={`Собранная картинка: ${photoTitle}`} draggable={false} />
        </figure>
        <h2 id="pz-result-title" className="pz-result__title">{split(title)}</h2>
        {text.trim() && <p className="pz-result__text">{text}</p>}

        {avatar && (
          <div className="pz-cheer" data-char={avatar.id}>
            <div className="pz-cheer__sprite" aria-hidden="true"><Cheering char={avatar} /></div>
            {line && (
              <p className="pz-cheer__bubble" role="status">
                <b className="pz-cheer__name">{avatar.name}</b>
                {line}
              </p>
            )}
          </div>
        )}

        <dl className="pz-result__stats">
          <div><dt>Ходов</dt><dd>{moves}</dd></div>
          <div><dt>Время</dt><dd>{formatTime(elapsed)}</dd></div>
        </dl>
        <div className="pz-result__btns">
          <button ref={next} type="button" className="button" onClick={onNext}>Следующий пазл</button>
          <button type="button" className="button button--quiet" onClick={onGallery}>Выбрать другое изображение</button>
          <button type="button" className="button button--quiet" onClick={onAgain}>Собрать эту ещё раз</button>
          <button type="button" className="link pz-result__close" onClick={onClose}>Закрыть и посмотреть картинку</button>
        </div>
      </div>
    </div>
  );
}
