import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Section } from '../content/types';
import { useAssetUrl } from '../storage/assets';

/** Лёгкий наклон снимков: зависит только от места в ряду. */
const tilt = (i: number) => ({ '--tilt': `${[-2.4, 1.8, -1.2, 2.6, -1.8, 1.2][i % 6]}deg` }) as CSSProperties;

function Picture({ id, index, onOpen }: { id: string; index: number; onOpen: (url: string, from: HTMLElement) => void }) {
  const url = useAssetUrl(id);
  return url ? (
    <button type="button" className="polaroid" style={tilt(index)} aria-label={`Фотография ${index + 1}: открыть`} onClick={(e) => onOpen(url, e.currentTarget)}>
      <img src={url} alt="" loading="lazy" />
    </button>
  ) : null;
}

/** Пустые карточки вместо белого листа, пока фотографии не добавлены. */
function Blank() {
  const marks = ['M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9', 'M12 20C4 14 3 11 3 8.5A4.5 4.5 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500c0 2.500-1 5.500-9 11.500Z', 'M12 2 17 10h-3l5 7H5l5-7H7ZM12 17v5'];
  return (
    <div className="section__blank" aria-hidden="true">
      {marks.map((d, i) => (
        <span key={d} className="polaroid polaroid--blank" style={tilt(i)}>
          <svg viewBox="0 0 24 24"><path d={d} /></svg>
        </span>
      ))}
    </div>
  );
}

function Zoomed({ url, onClose }: { url: string; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus({ preventScroll: true }), []);
  return (
    <div
      className="zoomed"
      role="dialog"
      aria-modal="true"
      aria-label="Фотография крупно"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
        if (e.key === 'Tab') e.preventDefault(), close.current?.focus();
      }}
    >
      <figure onClick={(e) => e.stopPropagation()}>
        <img src={url} alt="" />
        <button ref={close} type="button" className="button" onClick={onClose}>Закрыть</button>
      </figure>
    </div>
  );
}

/** Общая заготовка раздела. Особые страницы позже подключаются по id раздела. */
export function SectionPage({ section, onBack }: { section?: Section; onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const from = useRef<HTMLElement | null>(null);
  const [zoomed, setZoomed] = useState<string | null>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <main className="section">
      <button className="button button--quiet section__back" onClick={onBack}>Вернуться к ёлке</button>
      <article>
        <h1 ref={heading} tabIndex={-1}>{section?.title ?? 'Раздел не найден'}</h1>
        <p>{section?.text ?? 'Возможно, его удалили в редакторе.'}</p>
        {section && section.imageIds.length === 0 && <Blank />}
        <div className="section__gallery">
          {section?.imageIds.map((id, i) => (
            <Picture
              key={id}
              id={id}
              index={i}
              onOpen={(url, el) => {
                from.current = el;
                setZoomed(url);
              }}
            />
          ))}
        </div>
      </article>
      {zoomed && (
        <Zoomed
          url={zoomed}
          onClose={() => {
            setZoomed(null);
            from.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </main>
  );
}
