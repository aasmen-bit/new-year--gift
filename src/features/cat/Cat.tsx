import { useEffect, useState } from 'react';
import type { CatMood } from '../../content/types';
import { useAssetUrl } from '../../storage/assets';
import blink from './img/blink.png';
import ear from './img/ear.png';
import happy from './img/happy.png';
import neutral from './img/neutral.png';
import sad from './img/sad.png';
import './cat.css';

const LABELS: Record<CatMood, string> = {
  neutral: 'Котик ждёт ответа',
  happy: 'Котик радуется',
  sad: 'Котик грустит',
  celebrate: 'Котик очень счастлив',
};

/** Кадры одной и той же кошки (см. design/make_cat.py). */
const FRAMES = { neutral, blink, ear, happy, sad };
type Frame = keyof typeof FRAMES;

/** Редкие моргания и подёргивание ухом, пока кошка ничего не делает. */
function useIdle(active: boolean): Frame | null {
  const [frame, setFrame] = useState<Frame | null>(null);
  useEffect(() => {
    if (!active || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer = 0;
    const next = () => {
      timer = window.setTimeout(() => {
        const twitch = Math.random() < 0.3;
        setFrame(twitch ? 'ear' : 'blink');
        timer = window.setTimeout(() => {
          setFrame(null);
          next();
        }, twitch ? 220 : 150);
      }, 2200 + Math.random() * 2600);
    };
    next();
    return () => {
      clearTimeout(timer);
      setFrame(null);
    };
  }, [active]);
  return frame;
}

/** Персонаж ничего не знает о вопросах: ему передают только настроение. */
export function Cat({ mood, images }: { mood: CatMood; images: Record<CatMood, string | null> }) {
  const custom = useAssetUrl(images[mood]);
  const idle = useIdle(mood === 'neutral' && !custom);
  const frame: Frame = idle ?? (mood === 'celebrate' ? 'happy' : mood);
  // Слои головы и туловища двигаются отдельно; эмоции сменяются мягким перетеканием.
  const layer = (part: 'torso' | 'head') => (
    <div className={`cat__layer cat__layer--${part}`}>
      {(Object.keys(FRAMES) as Frame[]).map((f) => (
        <img key={f} src={FRAMES[f]} alt="" draggable={false} data-frame={f} data-on={f === frame} />
      ))}
    </div>
  );
  return (
    <div className={`cat cat--${mood}`} role="img" aria-label={LABELS[mood]} data-mood={mood}>
      <div className="cat__body">
        {custom ? (
          <img className="cat__custom" src={custom} alt="" />
        ) : (
          <>
            {layer('torso')}
            {layer('head')}
            {mood === 'sad' && [0, 1].map((i) => <span key={i} className={`cat__tear cat__tear--${i}`} />)}
          </>
        )}
      </div>
      {(mood === 'happy' || mood === 'celebrate') && (
        <div className="cat__sparks" aria-hidden="true">
          {Array.from({ length: mood === 'celebrate' ? 10 : 5 }, (_, i) => <i key={i} />)}
        </div>
      )}
    </div>
  );
}
