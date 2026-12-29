import { useEffect, useRef, useState } from 'react';
import { formatDate, seasonOf } from '../../content/season';
import type { YearEvent } from '../../content/types';
import { useAssetUrl } from '../../storage/assets';
import { SeasonIcon } from './SeasonIcon';

function Photo({ id, alt }: { id: string; alt: string }) {
  const url = useAssetUrl(id);
  return url ? <img src={url} alt={alt} draggable={false} /> : null;
}

function Gallery({ ids }: { ids: string[] }) {
  const [at, setAt] = useState(0);
  const start = useRef<number | null>(null);
  const i = Math.min(at, ids.length - 1); // фото могли убрать в редакторе
  const go = (d: number) => setAt((i + d + ids.length) % ids.length);
  return (
    <div className="gallery">
      <figure
        className="gallery__main"
        onPointerDown={(e) => { start.current = e.clientX; }}
        onPointerUp={(e) => {
          const dx = start.current === null ? 0 : e.clientX - start.current;
          start.current = null;
          if (Math.abs(dx) > 40 && ids.length > 1) go(dx < 0 ? 1 : -1);
        }}
      >
        <Photo key={ids[i]} id={ids[i]} alt={`Фотография ${i + 1} из ${ids.length}`} />
      </figure>
      {ids.length > 1 && (
        <>
          <div className="gallery__nav">
            <button aria-label="Предыдущее фото" onClick={() => go(-1)}>‹</button>
            <span>{i + 1} / {ids.length}</span>
            <button aria-label="Следующее фото" onClick={() => go(1)}>›</button>
          </div>
          <div className="gallery__thumbs">
            {ids.map((id, k) => (
              <button key={id} aria-label={`Показать фото ${k + 1}`} aria-pressed={k === i} onClick={() => setAt(k)}>
                <Photo id={id} alt="" />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function EventCard({ event, onClose }: { event: YearEvent; onClose: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  const season = seasonOf(event);

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    card.current?.focus({ preventScroll: true });
    document.documentElement.classList.add('has-card');
    return () => {
      document.documentElement.classList.remove('has-card');
      back?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div
      className="ecard"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
        if (e.key !== 'Tab') return;
        const all = card.current!.querySelectorAll<HTMLElement>('button');
        const edge = e.shiftKey ? all[0] : all[all.length - 1];
        if (document.activeElement === edge || document.activeElement === card.current) {
          e.preventDefault();
          (e.shiftKey ? all[all.length - 1] : all[0]).focus();
        }
      }}
    >
      <div className="ecard__shade" onClick={onClose} />
      <div className={`ecard__sheet season--${season}`} role="dialog" aria-modal="true" aria-labelledby="ecard-title" tabIndex={-1} ref={card}>
        <button className="ecard__close" aria-label="Закрыть" onClick={onClose}>✕</button>
        <div className="ecard__scroll">
          <span className="ecard__icon"><SeasonIcon season={season} /></span>
          <h2 id="ecard-title">{event.title || 'Без названия'}</h2>
          <p className="ecard__date">
            {formatDate(event.date)}
            {event.time && `, ${event.time}`}
          </p>
          {event.imageIds.length > 0 && <Gallery ids={event.imageIds} />}
          {event.text && <p className="ecard__text">{event.text}</p>}
        </div>
      </div>
    </div>
  );
}
