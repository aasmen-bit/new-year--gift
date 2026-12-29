import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { CompanionSettings } from '../content/companion';
import type { PuzzlePhoto, PuzzleSettings, Section } from '../content/types';
import { useRoster } from '../features/avatar/roster';
import { eventLines } from '../features/companion/lineSets';
import { Confetti } from '../features/puzzle/Confetti';
import { WinCard } from '../features/puzzle/WinCard';
import { useAvatarChoice } from '../storage/useAvatar';
import { companionBus } from '../features/companion/bus';
import { builtinUrl } from '../features/puzzle/builtin';
import { blankPos, formatTime, isSolved, moveTile, neighbors, shuffleBoard, SIZES, type Size } from '../features/puzzle/engine';
import { usePhotoSource, useSquare } from '../features/puzzle/image';
import '../features/puzzle/puzzle.css';

const PLAYABLE = (p: PuzzlePhoto) => p.enabled && (!!p.assetId || !!builtinUrl(p.builtin));
const titleOf = (p: PuzzlePhoto) => p.title.trim() || 'Без названия';

interface Game {
  /** Номер партии: по нему поздравление и конфетти срабатывают один раз на партию. */
  id: number;
  size: Size;
  board: number[];
  /** Расстановка после перемешивания: «Начать заново» возвращает к ней. */
  start: number[];
  moves: number;
  /** Время первого хода; пока ходов нет, таймер не идёт. */
  t0: number | null;
  elapsed: number;
  solved: boolean;
}

let gameSeq = 0;
const newGame = (size: Size): Game => {
  const start = shuffleBoard(size);
  return { id: ++gameSeq, size, board: start, start, moves: 0, t0: null, elapsed: 0, solved: false };
};

function Thumb({ photo }: { photo: PuzzlePhoto }) {
  const src = usePhotoSource(photo);
  return src ? <img src={src} alt="" draggable={false} loading="lazy" style={{ objectPosition: `${photo.x}% ${photo.y}%` }} /> : <span className="pz-thumb-wait" aria-hidden="true" />;
}

function Difficulty({ size, onChange, compact }: { size: Size; onChange: (s: Size) => void; compact?: boolean }) {
  return (
    <div className={`pz-levels ${compact ? 'pz-levels--compact' : ''}`} role="radiogroup" aria-label="Сложность">
      {SIZES.map((s) => (
        <button key={s.size} type="button" role="radio" aria-checked={size === s.size} className="pz-level" onClick={() => onChange(s.size)}>
          <b>{s.label}</b>
          <span>{s.level}</span>
        </button>
      ))}
    </div>
  );
}

function Original({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => close.current?.focus({ preventScroll: true }), []);
  return (
    <div className="pz-modal" role="dialog" aria-modal="true" aria-label={`Оригинал: ${title}`} onClick={onClose} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <figure onClick={(e) => e.stopPropagation()}>
        <img src={url} alt={`Оригинал: ${title}`} draggable={false} />
        <figcaption>{title}</figcaption>
        <button ref={close} type="button" className="button" onClick={onClose}>Закрыть</button>
      </figure>
    </div>
  );
}

const SPARKS = Array.from({ length: 16 }, (_, i) => i);

function Board({ game, url, onTile, title }: { game: Game; url: string; onTile: (pos: number) => void; title: string }) {
  const { size: n, board, solved } = game;
  const blank = blankPos(board);
  const movable = useMemo(() => new Set(solved ? [] : neighbors(blank, n)), [blank, n, solved]);
  const total = n * n;

  const key = (e: KeyboardEvent) => {
    const row = Math.floor(blank / n), col = blank % n;
    // стрелка показывает, куда сдвинется плитка: плитка справа от пустой клетки уезжает влево
    const pos = e.key === 'ArrowLeft' && col < n - 1 ? blank + 1 : e.key === 'ArrowRight' && col > 0 ? blank - 1 : e.key === 'ArrowUp' && row < n - 1 ? blank + n : e.key === 'ArrowDown' && row > 0 ? blank - n : -1;
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    if (pos >= 0) onTile(pos);
  };

  return (
    <div
      className={`pz-board ${solved ? 'is-solved' : ''}`}
      style={{ '--n': n, '--img': `url(${url})` } as CSSProperties}
      tabIndex={0}
      role="group"
      aria-label={`Поле ${n} на ${n}: ${title}. Нажимайте на плитки рядом с пустой клеткой или используйте стрелки.`}
      onKeyDown={key}
    >
      {Array.from({ length: total }, (_, t) => {
        const pos = board.indexOf(t);
        const isBlank = t === total - 1;
        return (
          <button
            key={t}
            type="button"
            tabIndex={-1}
            className={`pz-tile ${isBlank ? 'is-blank' : ''} ${movable.has(pos) ? 'is-movable' : ''}`}
            style={{ '--c': pos % n, '--r': Math.floor(pos / n), '--tc': t % n, '--tr': Math.floor(t / n) } as CSSProperties}
            aria-label={isBlank ? 'Пустая клетка' : `Плитка ${t + 1}`}
            aria-hidden={isBlank && !solved ? true : undefined}
            aria-disabled={!movable.has(pos)}
            onClick={() => onTile(pos)}
          />
        );
      })}
      {solved && (
        <div className="pz-sparks" aria-hidden="true">
          {SPARKS.map((i) => <span key={i} style={{ '--i': i } as CSSProperties} />)}
        </div>
      )}
    </div>
  );
}

export function PuzzlePage({ section, puzzle, companion, onBack }: { section: Section; puzzle: PuzzleSettings; companion: CompanionSettings; onBack: () => void }) {
  const photos = puzzle.photos;
  const roster = useRoster();
  const choice = useAvatarChoice();
  const list = useMemo(() => photos.filter(PLAYABLE), [photos]);
  const heading = useRef<HTMLHeadingElement>(null);
  const [photoId, setPhotoId] = useState<string | null>(null);
  const [size, setSize] = useState<Size>(3);
  const [game, setGame] = useState<Game | null>(null);
  const [now, setNow] = useState(0);
  const [original, setOriginal] = useState(false);
  const [win, setWin] = useState(false);
  /** Партия, для которой уже запущено конфетти (второй раз для той же партии оно не стартует), и партия, где оно закончилось. */
  const [fx, setFx] = useState<{ started: number; ended: number }>({ started: 0, ended: 0 });
  const [cheer, setCheer] = useState<{ game: number; line: string } | null>(null);
  const origBtn = useRef<HTMLButtonElement>(null);

  const photo = list.find((p) => p.id === photoId);
  const { url, failed } = useSquare(game ? photo : undefined);

  useLayoutEffect(() => heading.current?.focus({ preventScroll: true }), []);

  // выбранную в редакторе фотографию могли убрать или выключить, пока игра открыта
  useEffect(() => {
    if (photoId && !photo) {
      setGame(null);
      setPhotoId(null);
      setWin(false);
      setOriginal(false);
    }
  }, [photoId, photo]);

  // таймер идёт со времени первого хода и останавливается при победе
  useEffect(() => {
    if (!game?.t0 || game.solved) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [game?.t0, game?.solved]);

  // результат появляется, когда картинка уже собралась; конфетти и поздравление — ровно один раз на партию
  const solvedId = game?.solved ? game.id : 0;
  useEffect(() => {
    if (!solvedId) return;
    const t = window.setTimeout(() => {
      setWin(true);
      setFx((f) => (f.started === solvedId ? f : { ...f, started: solvedId }));
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 150 : 1300);
    return () => clearTimeout(t);
  }, [solvedId]);

  // слова выбранного аватара: реплика берётся из редактируемых ситуаций («Успешное завершение головоломки» и своих, привязанных к событию)
  const cheering = roster.find(choice.selectedId);
  const avatar = choice.chosen && cheering && !cheering.hidden ? cheering : undefined;
  useEffect(() => {
    if (!solvedId) return;
    setCheer((c) => {
      if (c?.game === solvedId) return c;
      const pool = avatar ? eventLines(companion, avatar.id, 'puzzleSolved', '') : [];
      return { game: solvedId, line: pool.length ? pool[Math.floor(Math.random() * pool.length)] : '' };
    });
  }, [solvedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const begin = useCallback((s: Size) => {
    setGame(newGame(s));
    setWin(false);
    setOriginal(false);
    companionBus.emit({ type: 'event', name: 'puzzleStart' });
  }, []);

  const press = (pos: number) => {
    if (!game || game.solved) return;
    const next = moveTile(game.board, game.size, pos);
    if (!next) return;
    const t = Date.now();
    const t0 = game.t0 ?? t;
    const solved = isSolved(next);
    setNow(t);
    setGame({ ...game, board: next, moves: game.moves + 1, t0, solved, elapsed: solved ? t - t0 : 0 });
    if (solved) companionBus.emit({ type: 'event', name: 'puzzleSolved' });
  };

  const changeSize = (s: Size) => {
    setSize(s);
    if (game) begin(s); // поле перестраивается: новая сетка и новое перемешивание
  };

  const restart = () => {
    if (!game) return;
    setGame({ ...game, board: game.start, moves: 0, t0: null, elapsed: 0, solved: false });
    setWin(false);
  };
  const reshuffle = () => {
    if (!game) return;
    setGame(newGame(game.size));
    setWin(false);
  };
  /** Следующая фотография из галереи (по кругу) на той же сложности. */
  const nextPuzzle = () => {
    const i = list.findIndex((x) => x.id === photoId);
    const next = list[(i + 1) % list.length];
    if (next) setPhotoId(next.id);
    setGame(newGame(size));
    setWin(false);
    setOriginal(false);
    companionBus.emit({ type: 'event', name: 'puzzleStart' });
  };
  const toGallery = () => {
    setGame(null);
    setWin(false);
    setOriginal(false);
    setTimeout(() => heading.current?.focus({ preventScroll: true }), 0);
  };

  const shownTime = game ? (game.solved ? game.elapsed : game.t0 ? Math.max(0, now - game.t0) : 0) : 0;

  return (
    <main className="pz">
      <button className="button button--quiet pz__back" onClick={onBack}>Вернуться к ёлке</button>
      <header className="pz__head">
        <h1 ref={heading} tabIndex={-1}>{section.title}</h1>
        {section.text && <p>{section.text}</p>}
      </header>

      {!game ? (
        <section className="pz-card" aria-label="Выбор фотографии">
          {list.length === 0 ? (
            <p className="pz-empty">Фотографии для головоломки скоро появятся.</p>
          ) : (
            <>
              <h2 className="pz-sub">Выбери фотографию</h2>
              <ul className="pz-gallery">
                {list.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="pz-pick" aria-pressed={photoId === p.id} onClick={() => setPhotoId(p.id)}>
                      <span className="pz-pick__img"><Thumb photo={p} /></span>
                      <span className="pz-pick__name">{titleOf(p)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="pz-setup" aria-live="polite">
                <p className="pz-chosen">{photo ? <>Выбрано: <b>{titleOf(photo)}</b></> : 'Нажми на фотографию, чтобы выбрать её'}</p>
                <h2 className="pz-sub">Сложность</h2>
                <Difficulty size={size} onChange={setSize} />
                <button type="button" className="button pz-start" disabled={!photo} onClick={() => begin(size)}>Начать игру</button>
              </div>
            </>
          )}
        </section>
      ) : (
        <section className="pz-card pz-card--play" aria-label="Игра">
          <h2 className="pz-title">{photo ? titleOf(photo) : ''}</h2>
          <div className="pz-stats" role="status" aria-live="off">
            <span className="pz-chip">Ходы <b>{game.moves}</b></span>
            <span className="pz-chip">Время <b>{formatTime(shownTime)}</b></span>
          </div>
          <div className="pz-boardwrap">
            {url ? (
              <>
                <Board game={game} url={url} title={photo ? titleOf(photo) : ''} onTile={press} />
              </>
            ) : failed ? (
              <p className="pz-empty" role="alert">Не получилось подготовить картинку. Выбери другую фотографию.</p>
            ) : (
              <p className="pz-empty" role="status">Готовлю картинку…</p>
            )}
          </div>
          <Difficulty size={game.size} onChange={changeSize} compact />
          <div className="pz-actions">
            <button type="button" className="button button--quiet" onClick={restart} disabled={!game.moves && !game.solved}>Начать заново</button>
            <button type="button" className="button button--quiet" onClick={reshuffle}>Перемешать</button>
            <button ref={origBtn} type="button" className="button button--quiet" disabled={!url} onClick={() => setOriginal(true)}>Показать оригинал</button>
            <button type="button" className="button button--quiet" onClick={toGallery}>К выбору фотографии</button>
          </div>
        </section>
      )}
      {win && game?.solved && url && photo && (
        <WinCard
          photoUrl={url}
          photoTitle={titleOf(photo)}
          title={puzzle.winTitle}
          text={puzzle.winText}
          moves={game.moves}
          elapsed={game.elapsed}
          avatar={avatar}
          line={cheer?.game === game.id ? cheer.line : ''}
          confetti={fx.started === game.id && fx.ended !== game.id ? <Confetti key={game.id} onDone={() => setFx((f) => ({ ...f, ended: game.id }))} /> : null}
          onNext={nextPuzzle}
          onGallery={toGallery}
          onAgain={reshuffle}
          onClose={() => setWin(false)}
        />
      )}
      {original && url && photo && (
        <Original
          url={url}
          title={titleOf(photo)}
          onClose={() => {
            setOriginal(false);
            setTimeout(() => origBtn.current?.focus({ preventScroll: true }), 0);
          }}
        />
      )}
    </main>
  );
}
