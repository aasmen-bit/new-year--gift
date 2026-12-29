import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { bySeason, formatDate } from '../content/season';
import type { Season, Section, YearEvent } from '../content/types';
import { EventCard } from '../features/year/EventCard';
import { SeasonIcon } from '../features/year/SeasonIcon';
import { SeasonScene } from '../features/year/SeasonScene';
import { useAssetUrl } from '../storage/assets';
import './year.css';

type Stop = { key: string; season: Season; x: number; h: number } & (
  | { kind: 'season'; title: string }
  | { kind: 'empty' }
  | { kind: 'event'; event: YearEvent; side: 'left' | 'right' }
);

function Picture({ id }: { id: string }) {
  const url = useAssetUrl(id);
  return url ? <img src={url} alt="" loading="lazy" /> : null;
}

/** Превью монтируется только при наведении: на телефоне лишние фото не грузятся. */
function Preview({ event, up }: { event: YearEvent; up: boolean }) {
  return (
    <span className={`ypreview ${up ? 'ypreview--up' : ''}`} role="tooltip">
      {event.imageIds[0] && <Picture id={event.imageIds[0]} />}
      <b>{formatDate(event.date)}{event.time && `, ${event.time}`}</b>
      {event.text && <span>{event.text.length > 110 ? `${event.text.slice(0, 110).trimEnd()}…` : event.text}</span>}
      {event.imageIds.length > 1 && <small>Фотографий: {event.imageIds.length}</small>}
    </span>
  );
}

function layout(events: YearEvent[]): Stop[] {
  const stops: Stop[] = [];
  let n = 0;
  for (const s of bySeason(events)) {
    stops.push({ kind: 'season', key: s.id, season: s.id, title: s.title, x: 50, h: 150 });
    for (const event of s.events) {
      const left = n++ % 2 === 0;
      stops.push({ kind: 'event', key: `e-${event.id}`, season: s.id, event, side: left ? 'left' : 'right', x: left ? 18 : 82, h: 136 });
    }
    if (!s.events.length) stops.push({ kind: 'empty', key: `${s.id}-empty`, season: s.id, x: 50, h: 96 });
  }
  return stops;
}

/** Где прямая между центрами соседних остановок пересекает их общую границу. */
const joint = (a: Stop, b: Stop) => a.x + ((b.x - a.x) * a.h) / (a.h + b.h);

function Trail({ prev, stop, next }: { prev?: Stop; stop: Stop; next?: Stop }) {
  const mid = stop.h / 2;
  const d = [
    prev ? `M${joint(prev, stop)} 0L${stop.x} ${mid}` : `M${stop.x} ${mid}`,
    next ? `L${joint(stop, next)} ${stop.h}` : '',
  ].join('');
  return (
    <svg className="ytrail" viewBox={`0 0 100 ${stop.h}`} preserveAspectRatio="none" aria-hidden="true">
      <path className="ytrail__base" d={d} />
      <path className="ytrail__dash" d={d} />
    </svg>
  );
}

export function YearPage({ section, events, onBack }: { section: Section; events: YearEvent[]; onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [hover, setHover] = useState<{ id: string; up: boolean } | null>(null);
  // у нижнего края окна превью открывается вверх
  const show = (id: string, el: HTMLElement) => setHover({ id, up: el.getBoundingClientRect().bottom + 300 > innerHeight });
  const stops = layout(events);
  const opened = events.find((e) => e.id === openId);

  useLayoutEffect(() => heading.current?.focus({ preventScroll: true }), []);

  // остановки проявляются по мере прокрутки
  const keys = stops.map((s) => s.key).join();
  useEffect(() => {
    const items = list.current!.querySelectorAll('li');
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        seen.unobserve(e.target);
      }),
      { rootMargin: '0px 0px -5% 0px' },
    );
    items.forEach((li) => seen.observe(li));
    return () => seen.disconnect();
  }, [keys]);

  return (
    <main className="year">
      <button className="button button--quiet year__back" onClick={onBack}>Вернуться к ёлке</button>
      <header className="year__head">
        <h1 ref={heading} tabIndex={-1}>{section.title}</h1>
        {section.text && <p>{section.text}</p>}
        {section.imageIds.length > 0 && <div className="year__extra">{section.imageIds.map((id) => <Picture key={id} id={id} />)}</div>}
      </header>
      <ol className="yline" ref={list}>
        {stops.map((s, i) => (
          <li key={s.key} data-season={s.season} data-kind={s.kind} className={`ystop season--${s.season}`} style={{ height: s.h, '--x': `${s.x}%` } as CSSProperties}>
            <Trail prev={stops[i - 1]} stop={s} next={stops[i + 1]} />
            {s.kind === 'season' && <SeasonScene season={s.season} />}
            {s.kind === 'season' && (
              <h2 className="ybanner"><SeasonIcon season={s.season} />{s.title}<SeasonIcon season={s.season} /></h2>
            )}
            {s.kind === 'empty' && <p className="yempty">Здесь пока нет событий</p>}
            {s.kind === 'event' && (
              <button
                className={`yevent yevent--${s.side}`}
                data-id={s.event.id}
                onClick={() => { setHover(null); setOpenId(s.event.id); }}
                onPointerEnter={(e) => e.pointerType === 'mouse' && show(s.event.id, e.currentTarget)}
                onPointerLeave={() => setHover(null)}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && show(s.event.id, e.currentTarget)}
                onBlur={() => setHover(null)}
              >
                <span className="yevent__node"><SeasonIcon season={s.season} /></span>
                <span className="yevent__label">
                  {s.event.imageIds[0] && <span className="yevent__thumb"><Picture id={s.event.imageIds[0]} /></span>}
                  <small>{formatDate(s.event.date, false)}</small>
                  <b>{s.event.title || 'Без названия'}</b>
                </span>
                {hover?.id === s.event.id && !openId && <Preview event={s.event} up={hover.up} />}
              </button>
            )}
          </li>
        ))}
      </ol>
      {opened && <EventCard key={opened.id} event={opened} onClose={() => setOpenId(null)} />}
    </main>
  );
}
