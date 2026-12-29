import { companionBus } from '../features/companion/bus';
import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import type { Section, SiteContent } from '../content/types';
import { EnvelopeFace, look } from '../features/letters/Envelope';
import { Finale } from '../features/letters/Finale';
import { HeartJar } from '../features/letters/HeartJar';
import { LetterView } from '../features/letters/LetterView';
import { useAssetUrl } from '../storage/assets';
import { inOrder, type ProgressStore } from '../storage/useProgress';
import './letters.css';

function Picture({ id }: { id: string }) {
  const url = useAssetUrl(id);
  return url ? <img src={url} alt="" loading="lazy" /> : null;
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function shuffled(ids: string[]) {
  const a = [...ids];
  do {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
  } while (a.length > 1 && a.every((id, i) => id === ids[i]));
  return a;
}

interface Props {
  section: Section;
  letters: SiteContent['letters'];
  progress: ProgressStore;
  onBack: () => void;
}

export function LettersPage({ section, letters, progress, onBack }: Props) {
  const items = inOrder(letters.items, progress.order);
  const opened = new Set(progress.opened);
  const total = letters.items.length;
  const read = letters.items.filter((l) => opened.has(l.id)).length;
  const [view, setView] = useState<{ id: string; source: HTMLElement; fresh: boolean } | null>(null);
  const [flying, setFlying] = useState<string | null>(null); // прочитано, но сердечко ещё летит
  const [tab, setTab] = useState<'envelopes' | 'jar'>('envelopes');
  const [note, setNote] = useState<{ text: string; ids: string[] } | null>(null);
  const [returned, setReturned] = useState<string[]>([]);
  const tabs = useRef<HTMLDivElement>(null);
  const jarList = useRef<HTMLUListElement>(null);
  const focusAt = useRef<number | null>(null);
  const inJar = items.filter((l) => opened.has(l.id) && l.id !== flying);
  const sealed = items.filter((l) => !opened.has(l.id) || l.id === flying);
  const [finale, setFinale] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const jar = useRef<SVGSVGElement>(null);
  const grid = useRef<HTMLUListElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const before = useRef<Map<string, DOMRect> | null>(null);
  const current = view && letters.items.find((l) => l.id === view.id);

  useLayoutEffect(() => heading.current?.focus({ preventScroll: true }), []);

  // Перемешивание: конверты перелетают со старых мест на новые через общую «стопку».
  useLayoutEffect(() => {
    const old = before.current;
    before.current = null;
    if (!old || !grid.current) return;
    const box = grid.current.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const cy = Math.min(Math.max(innerHeight / 2, box.top), box.bottom);
    const moves = [...grid.current.querySelectorAll<HTMLElement>('[data-id]')].map((el, i) => {
      const was = old.get(el.dataset.id!)!;
      const now = el.getBoundingClientRect();
      const visible = (r: DOMRect) => r.bottom > 0 && r.top < innerHeight;
      if (!visible(was) && !visible(now)) return null; // за экраном анимировать незачем
      return el.animate(
        [
          { transform: `translate(${was.left - now.left}px, ${was.top - now.top}px)`, zIndex: 2 },
          { transform: `translate(${(cx - now.left - now.width / 2) * 0.55}px, ${(cy - now.top - now.height / 2) * 0.55}px) rotate(${((i * 37) % 30) - 15}deg)`, zIndex: 2, offset: 0.45 },
          { transform: 'none', zIndex: 2 },
        ],
        { duration: 850, delay: (i % 10) * 18, easing: 'ease-in-out', fill: 'backwards' },
      ).finished;
    });
    Promise.allSettled(moves).then(() => setShuffling(false));
  }, [progress.order]);

  function shuffle() {
    // перемешиваются только конверты; письма из копилки сохраняют свои места в порядке
    const mixed = shuffled(sealed.map((l) => l.id));
    const next = items.map((l) => (opened.has(l.id) ? l.id : mixed.shift()!));
    if (!calm() && grid.current) {
      setShuffling(true);
      before.current = new Map([...grid.current.querySelectorAll<HTMLElement>('[data-id]')].map((el) => [el.dataset.id!, el.getBoundingClientRect()]));
    }
    progress.reorder(next);
  }

  /**
   * «По порядку»: все письма встают по возрастанию номера. Номер письма — его место в списке редактора
   * (1, 2 … 50, считается числом, а не строкой), поэтому порядок берётся прямо из letters.items.
   * Прочитанные остаются прочитанными, тексты и счётчик не меняются: переставляется только порядок.
   */
  const natural = letters.items.map((l) => l.id);
  const inNumberOrder = items.every((l, i) => l.id === natural[i]);
  function sortByNumber() {
    if (inNumberOrder) return;
    if (!calm() && grid.current) {
      setShuffling(true);
      before.current = new Map([...grid.current.querySelectorAll<HTMLElement>('[data-id]')].map((el) => [el.dataset.id!, el.getBoundingClientRect()]));
    }
    progress.reorder(natural);
  }

  /** Сердечко летит от конверта в копилку по дуге. */
  async function sendHeart(source: HTMLElement) {
    const target = jar.current?.getBoundingClientRect();
    if (!target || calm()) return;
    const start = source.getBoundingClientRect();
    const heart = Object.assign(document.createElement('span'), { className: 'flying-heart', textContent: '♥' });
    heart.setAttribute('aria-hidden', 'true');
    document.body.append(heart);
    const x0 = start.left + start.width / 2, y0 = start.top + start.height / 2;
    // копилка могла уехать за верх экрана — тогда сердечко улетает к его краю
    const x1 = target.left + target.width / 2, y1 = Math.max(target.top + target.height / 2, 12);
    const at = (x: number, y: number, s: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s})`;
    await heart
      .animate(
        [{ transform: at(x0, y0, 0.6) }, { transform: at((x0 + x1) / 2, Math.min(y0, y1) - 50, 1.5), offset: 0.5 }, { transform: at(x1, y1, 0.7) }],
        { duration: 900, easing: 'ease-in-out' },
      )
      .finished.catch(() => {});
    heart.remove();
  }

  /** Несколько сердечек летят из копилки обратно к конвертам. */
  function releaseHearts(n: number) {
    const a = jar.current?.getBoundingClientRect();
    const b = tabs.current?.firstElementChild?.getBoundingClientRect();
    if (!a || !b || calm()) return;
    for (let i = 0; i < Math.min(n, 12); i++) {
      const heart = Object.assign(document.createElement('span'), { className: 'flying-heart', textContent: '♥' });
      heart.setAttribute('aria-hidden', 'true');
      document.body.append(heart);
      const x0 = a.left + a.width / 2, y0 = Math.max(a.top + a.height / 2, 12);
      const x1 = b.left + b.width / 2, y1 = Math.max(b.top + b.height / 2, 12);
      const at = (x: number, y: number, s: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s})`;
      heart
        .animate(
          [{ transform: at(x0, y0, 0.6), opacity: 1 }, { transform: at(x0 + ((i % 5) - 2) * 45, y0 - 30, 1.3), offset: 0.4 }, { transform: at(x1, y1, 0.6), opacity: 0.3 }],
          { duration: 850, delay: i * 55, easing: 'ease-in-out', fill: 'backwards' },
        )
        .finished.catch(() => {})
        .then(() => heart.remove());
    }
  }

  function takeOut(ids: string[], text: string) {
    if (!ids.length) return;
    releaseHearts(ids.length);
    progress.takeOut(ids);
    setReturned(ids);
    setNote({ text, ids });
  }

  // после «Достать» фокус остаётся в списке копилки
  useLayoutEffect(() => {
    const at = focusAt.current;
    if (at === null) return;
    focusAt.current = null;
    const buttons = jarList.current?.querySelectorAll<HTMLButtonElement>('.jarcard__out');
    const target = buttons?.length ? buttons[Math.min(at, buttons.length - 1)] : tabs.current?.querySelector('button');
    target?.focus({ preventScroll: true });
  }, [progress.opened]);

  function openLetter(id: string, e: MouseEvent<HTMLButtonElement>) {
    if (view || shuffling || flying) return;
    const fresh = !opened.has(id);
    companionBus.emit({ type: 'letter' });
    setView({ id, source: e.currentTarget, fresh });
    setNote(null);
    if (fresh) {
      setFlying(id);
      progress.open(id);
    }
  }

  async function closed() {
    const { source, fresh, id } = view!;
    setView(null);
    source.focus({ preventScroll: true });
    if (!fresh) return;
    await sendHeart(source);
    setFlying(null);
    if (letters.items.every((l) => l.id === id || progress.opened.includes(l.id))) setFinale(true);
  }

  const shown = inJar.length;
  const complete = total > 0 && read === total;

  return (
    <main className="letters">
      <button className="button button--quiet letters__back" onClick={onBack}>Вернуться к ёлке</button>
      <header className="letters__head">
        <h1 ref={heading} tabIndex={-1}>{section.title}</h1>
        {section.text && <p>{section.text}</p>}
        {section.imageIds.length > 0 && <div className="letters__extra">{section.imageIds.map((id) => <Picture key={id} id={id} />)}</div>}
      </header>
      <div className="shelf">
        <HeartJar jarRef={jar} count={shown} total={total} />
        <div className="shelf__board" />
        <p className="shelf__count" role="status" aria-label={`Прочитано ${shown} из ${total}`}>{shown}/{total}</p>
      </div>
      <div className="segments" role="group" aria-label="Где лежат письма" ref={tabs}>
        <button aria-pressed={tab === 'envelopes'} onClick={() => setTab('envelopes')}>Конверты <b>{sealed.length}</b></button>
        <button aria-pressed={tab === 'jar'} onClick={() => setTab('jar')}>В копилке <b>{inJar.length}</b></button>
      </div>
      <div className="letters__actions">
        {tab === 'envelopes' ? (
          <>
            <button className="button button--quiet" onClick={shuffle} disabled={shuffling || sealed.length < 2}>Перемешать</button>
            <button className="button button--quiet" onClick={sortByNumber} disabled={shuffling || inNumberOrder} title={inNumberOrder ? 'Письма уже идут по порядку' : undefined}>По порядку</button>
          </>
        ) : (
          <button className="button" disabled={!inJar.length} onClick={() => takeOut(inJar.map((l) => l.id), 'Все письма снова в конвертах')}>Достать все письма</button>
        )}
        {complete && <button className="link" onClick={() => setFinale(true)}>Посмотреть праздник ещё раз</button>}
      </div>
      <div className="letters__note" role="status">
        {note && (
          <p key={note.ids.join()}>
            {note.text}
            <button className="link" onClick={() => { progress.putBack(note.ids); setNote(null); }}>Отменить</button>
          </p>
        )}
      </div>
      {total === 0 && <p>Писем пока нет — их можно добавить в редакторе.</p>}
      {tab === 'envelopes' && total > 0 && !sealed.length && <p className="letters__empty">Все письма в копилке. Достаньте их, чтобы открыть заново.</p>}
      {tab === 'jar' && !inJar.length && <p className="letters__empty">Копилка пуста. Открытые письма будут складываться сюда.</p>}
      <ul className="letters__grid" ref={grid} hidden={tab !== 'envelopes'}>
        {sealed.map((l) => {
          const number = letters.items.indexOf(l) + 1;
          return (
            <li key={l.id} data-id={l.id} className={returned.includes(l.id) ? 'is-returned' : undefined}>
              <button
                className={`envelope ${view?.id === l.id ? 'envelope--away' : ''}`}
                style={{ rotate: `${look(l.id).tilt * 0.7}deg` }}
                aria-label={`Письмо № ${number}`}
                onClick={(e) => openLetter(l.id, e)}
              >
                <EnvelopeFace id={l.id} number={number} />
              </button>
            </li>
          );
        })}
      </ul>
      {tab === 'jar' && (
        <ul className="letters__grid letters__jarlist" ref={jarList}>
          {inJar.map((l, i) => {
            const number = letters.items.indexOf(l) + 1;
            return (
              <li key={l.id} data-id={l.id}>
                <button className={`envelope ${view?.id === l.id ? 'envelope--away' : ''}`} aria-label={`Перечитать письмо № ${number}`} onClick={(e) => openLetter(l.id, e)}>
                  <EnvelopeFace id={l.id} number={number} />
                  <span className="envelope__mark" aria-hidden="true">♥</span>
                </button>
                <button
                  className="jarcard__out"
                  aria-label={`Достать письмо № ${number} из копилки`}
                  onClick={() => {
                    focusAt.current = i;
                    takeOut([l.id], `Письмо № ${number} вернулось в конверты`);
                  }}
                >
                  Достать
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {current && <LetterView key={current.id} letter={current} number={letters.items.indexOf(current) + 1} source={view!.source} onClosed={closed} />}
      {finale && <Finale title={letters.finaleTitle} text={letters.finaleText} total={total} onClose={() => setFinale(false)} />}
    </main>
  );
}
