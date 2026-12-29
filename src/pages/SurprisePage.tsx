import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react';
import { SURPRISE_FONTS, type SurpriseSettings } from '../content/surprise';
import type { Section } from '../content/types';
import { LetterView } from '../features/letters/LetterView';
import { EnvelopeFace } from '../features/letters/Envelope';
import { Heart } from '../features/surprise/Heart';
import { useAssetUrl } from '../storage/assets';
import './letters.css';
import '../features/surprise/surprise.css';

const MAX_K = 4;
const LETTER = { id: 'surprise-letter', imageIds: [] as string[] };

interface View {
  k: number;
  x: number;
  y: number;
}

/** Увеличение и перемещение: кнопки и Ctrl + колесо на компьютере, два пальца и один палец на телефоне. */
function useZoom() {
  const box = useRef<HTMLDivElement>(null);
  const [v, setV] = useState<View>({ k: 1, x: 0, y: 0 });
  const live = useRef(v);
  live.current = v;
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ d: number; k: number; x: number; y: number; cx: number; cy: number } | null>(null);
  const moved = useRef(0);

  const clamp = useCallback((k: number, x: number, y: number): View => {
    const el = box.current;
    k = Math.min(MAX_K, Math.max(1, k));
    if (!el || k === 1) return { k, x: 0, y: 0 };
    // можно сдвинуть так, чтобы любой край сердца оказался в центре кадра: все ячейки доступны
    const mx = (el.clientWidth * k - el.clientWidth) / 2 + el.clientWidth * 0.06;
    const my = (el.clientHeight * k - el.clientHeight) / 2 + el.clientHeight * 0.06;
    return { k, x: Math.min(mx, Math.max(-mx, x)), y: Math.min(my, Math.max(-my, y)) };
  }, []);

  /** Увеличение вокруг точки (px, py — от центра окна просмотра): точка под пальцем остаётся на месте. */
  const zoomAt = useCallback((nk: number, px: number, py: number, base: View = live.current) => {
    const k = Math.min(MAX_K, Math.max(1, nk));
    const sx = (px - base.x) / base.k, sy = (py - base.y) / base.k;
    setV(clamp(k, px - sx * k, py - sy * k));
  }, [clamp]);

  const step = (f: number) => zoomAt(live.current.k * f, 0, 0);
  const reset = () => setV({ k: 1, x: 0, y: 0 });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return; // обычная прокрутка колеса листает страницу
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(live.current.k * Math.exp(-e.deltaY * 0.0022), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [zoomAt]);

  const center = (r: DOMRect, a: { x: number; y: number }, b?: { x: number; y: number }) => ({
    x: (b ? (a.x + b.x) / 2 : a.x) - r.left - r.width / 2,
    y: (b ? (a.y + b.y) / 2 : a.y) - r.top - r.height / 2,
  });

  const begin = () => {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const [a, b] = [...pts.current.values()];
    const c = center(r, a, b);
    gesture.current = { d: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0, k: live.current.k, x: live.current.x, y: live.current.y, cx: c.x, cy: c.y };
  };

  const handlers = {
    onPointerDown(e: RPointerEvent) {
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.current.size === 1) moved.current = 0;
      else moved.current = 99; // второй палец: это жест, а не нажатие
      begin();
    },
    onPointerMove(e: RPointerEvent) {
      const p = pts.current.get(e.pointerId);
      const g = gesture.current;
      const el = box.current;
      if (!p || !g || !el) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      const r = el.getBoundingClientRect();
      if (pts.current.size >= 2) {
        const [a, b] = [...pts.current.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const c = center(r, a, b);
        if (g.d > 0) {
          const k = Math.min(MAX_K, Math.max(1, g.k * (d / g.d)));
          const sx = (g.cx - g.x) / g.k, sy = (g.cy - g.y) / g.k;
          setV(clamp(k, c.x - sx * k, c.y - sy * k));
        }
        return;
      }
      moved.current += Math.abs(dx) + Math.abs(dy);
      if (live.current.k > 1 && moved.current > 6) {
        if (!el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
        setV((s) => clamp(s.k, s.x + dx, s.y + dy));
      }
    },
    onPointerUp(e: RPointerEvent) {
      pts.current.delete(e.pointerId);
      if (pts.current.size) begin();
      else {
        gesture.current = null;
        // «было перетаскивание» нужно только до события click, которое приходит сразу за отпусканием
        setTimeout(() => {
          if (!pts.current.size) moved.current = 0;
        }, 60);
      }
    },
    onPointerCancel(e: RPointerEvent) {
      pts.current.delete(e.pointerId);
      gesture.current = pts.current.size ? gesture.current : null;
    },
  };

  return { box, v, step, reset, handlers, wasDrag: () => moved.current > 6 };
}

function Lightbox({ ids, start, assetOf, onClose }: { ids: number[]; start: number; assetOf: (id: number) => string; onClose: () => void }) {
  const [i, setI] = useState(Math.max(0, ids.indexOf(start)));
  const id = ids[i];
  const url = useAssetUrl(assetOf(id));
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => close.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const scroll = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = scroll;
    };
  }, []);
  const go = (d: number) => setI((n) => (n + d + ids.length) % ids.length);
  return (
    <div
      className="sp-box"
      role="dialog"
      aria-modal="true"
      aria-label={`Фотография № ${id}`}
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
        if (e.key === 'ArrowLeft') go(-1);
        if (e.key === 'ArrowRight') go(1);
        if (e.key === 'Tab') e.preventDefault(), close.current?.focus();
      }}
    >
      <figure onClick={(e) => e.stopPropagation()}>
        {url ? <img src={url} alt={`Фотография № ${id}`} draggable={false} /> : <span className="sp-wait sp-wait--big" />}
        <figcaption>Фотография № {id} <small>({i + 1} из {ids.length})</small></figcaption>
        <div className="sp-box__bar">
          <button type="button" className="button button--quiet" onClick={() => go(-1)} disabled={ids.length < 2} aria-label="Предыдущая фотография">‹</button>
          <button ref={close} type="button" className="button" onClick={onClose}>Закрыть</button>
          <button type="button" className="button button--quiet" onClick={() => go(1)} disabled={ids.length < 2} aria-label="Следующая фотография">›</button>
        </div>
      </figure>
    </div>
  );
}

export function SurprisePage({ section, surprise, onBack }: { section: Section; surprise: SurpriseSettings; onBack: () => void }) {
  const { title, photos, letter, display } = surprise;
  const heading = useRef<HTMLHeadingElement>(null);
  const zoom = useZoom();
  const [open, setOpen] = useState<number | null>(null);
  const openFrom = useRef<HTMLElement | null>(null);
  const [reading, setReading] = useState(false);
  const env = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => heading.current?.focus({ preventScroll: true }), []);

  const filled = Object.keys(photos).map(Number).sort((a, b) => a - b);
  const font = SURPRISE_FONTS.find((f) => f.id === title.font) ?? SURPRISE_FONTS[0];
  const { k, x, y } = zoom.v;
  const stage = { transform: `translate(${x}px, ${y}px) scale(${k})` } as CSSProperties;

  return (
    <main className="sp">
      <button className="button button--quiet sp__back" onClick={onBack}>Вернуться к ёлке</button>
      <header className="sp__head" style={{ textAlign: title.align }}>
        <h1
          ref={heading}
          tabIndex={-1}
          className="sp__title"
          style={{ color: title.color, fontFamily: font.css, '--k': title.size } as CSSProperties}
        >
          {title.text.trim() || section.title}
        </h1>
      </header>

      <div className="sp-tools" role="group" aria-label="Масштаб сердца">
        <button type="button" className="sp-tool" onClick={() => zoom.step(1 / 1.4)} disabled={k <= 1} aria-label="Уменьшить">−</button>
        <output className="sp-tool__k" aria-live="polite">{Math.round(k * 100)}%</output>
        <button type="button" className="sp-tool" onClick={() => zoom.step(1.4)} disabled={k >= MAX_K} aria-label="Увеличить">+</button>
        <button type="button" className="sp-tool sp-tool--wide" onClick={zoom.reset} disabled={k === 1 && x === 0 && y === 0}>Исходный масштаб</button>
      </div>

      <div
        ref={zoom.box}
        className={`sp-view ${k > 1 ? 'is-zoomed' : ''}`}
        {...zoom.handlers}
        onClickCapture={(e) => {
          // перетаскивание не должно открывать фотографию под пальцем
          if (zoom.wasDrag()) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
      >
        <div className="sp-stage" style={stage}>
          <Heart
            photos={photos}
            display={display}
            onOpen={(id, el) => {
              openFrom.current = el;
              setOpen(id);
            }}
          />
        </div>
      </div>
      {display.hint && <p className="sp__hint">{filled.length ? 'Нажми на фотографию, чтобы рассмотреть её. Сердце можно увеличивать и двигать.' : 'Фотографии скоро появятся.'}</p>}

      <section className="sp-letter" aria-label="Письмо">
        <button
          ref={env}
          type="button"
          className="envelope sp-letter__env"
          aria-label={`Открыть письмо: ${letter.title || 'Письмо'}`}
          onClick={() => setReading(true)}
        >
          <EnvelopeFace id={LETTER.id} number={0} mark="♡" />
        </button>
        <p className="sp-letter__cap">{letter.title || 'Письмо'}</p>
      </section>

      {open !== null && (
        <Lightbox
          ids={filled}
          start={open}
          assetOf={(id) => photos[String(id)].assetId}
          onClose={() => {
            setOpen(null);
            setTimeout(() => openFrom.current?.focus({ preventScroll: true }), 0);
          }}
        />
      )}
      {reading && env.current && (
        <LetterView
          letter={{ ...LETTER, text: letter.text }}
          number={0}
          mark="♡"
          heading={letter.title || 'Письмо'}
          doneLabel="Закрыть письмо"
          source={env.current}
          onClosed={() => {
            setReading(false);
            setTimeout(() => env.current?.focus({ preventScroll: true }), 0);
          }}
        />
      )}
    </main>
  );
}
