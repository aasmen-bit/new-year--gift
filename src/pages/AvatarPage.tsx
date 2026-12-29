import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { Section } from '../content/types';
import { categories, DEFAULT_CHARACTER_ID, type Character, type Gender } from '../features/avatar/characters';
import { useRoster } from '../features/avatar/roster';
import { useAnimator } from '../features/avatar/useAnimator';
import { companionBus } from '../features/companion/bus';
import { useCompanionMemory } from '../features/companion/memory';
import { useAvatarChoice } from '../storage/useAvatar';
import './avatar.css';

export const useReducedMotion = () => {
  const [r, setR] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setR(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return r;
};

function Snowflake() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M12 2v20M4 7l16 10M20 7 4 17M12 5l-2-2M12 5l2-2M12 19l-2 2M12 19l2 2" />
    </svg>
  );
}

const SPARKS = Array.from({ length: 8 }, (_, i) => i);

/** Персонаж: кадры лежат стопкой, показывается один; смена кадра — короткое наплыв без «провала» прозрачности. */
export function Sprite({ char, reduced, anim }: { char: Character; reduced: boolean; anim: ReturnType<typeof useAnimator> }) {
  const { pose, hop, head, blink, markLoaded } = anim;
  const [w, h] = char.size;
  return (
    <div className={`av-hopper ${hop ? 'is-hop' : ''}`}>
      <div className="av-sway">
        <div className="av-breathe" style={{ aspectRatio: `${w} / ${h}` } as CSSProperties}>
          {Object.entries(char.frames).map(([name, src]) => {
            const cls = `av-frame ${pose.cur === name ? 'is-cur' : pose.prev === name ? 'is-prev' : ''}`;
            const rig = name === 'stand' ? char.rig : undefined;
            if (rig) {
              // кадр stand с «каркасом»: тело одной картинкой, голова — отдельный слой по линии шеи
              const cut = `${rig.cut * 100}%`;
              return (
                <div
                  key={name}
                  className={`${cls} av-rig`}
                  data-frame={name}
                  style={{ '--cut': cut, '--px': `${rig.pivotX * 100}%` } as CSSProperties}
                >
                  <img className="av-rig__body" src={src} alt={char.name} draggable={false} decoding="async" fetchPriority="high" onLoad={() => markLoaded(name)} />
                  <div className="av-rig__head" data-head={head ?? undefined} aria-hidden="true">
                    <div className="av-rig__sway">
                      <img src={src} alt="" draggable={false} decoding="async" />
                      {rig.blink && <img className={`av-rig__blink ${blink ? 'is-on' : ''}`} src={rig.blink} alt="" draggable={false} decoding="async" />}
                    </div>
                  </div>
                </div>
              );
            }
            return (
              <img
                key={name}
                src={src}
                alt={name === 'stand' ? char.name : ''}
                aria-hidden={name === 'stand' ? undefined : true}
                draggable={false}
                decoding="async"
                fetchPriority={name === 'stand' ? 'high' : 'low'}
                data-frame={name}
                className={cls}
                onLoad={() => markLoaded(name)}
              />
            );
          })}
        </div>
      </div>
      {!reduced && hop && (
        <div className="av-sparks" aria-hidden="true">
          {SPARKS.map((i) => <span key={i} style={{ '--i': i } as CSSProperties} />)}
        </div>
      )}
    </div>
  );
}

export function AvatarPage({ section, onBack }: { section: Section; onBack: () => void }) {
  const reduced = useReducedMotion();
  const { selectedId, chosen, ready, select } = useAvatarChoice();
  const roster = useRoster();
  const { labels, decor } = roster.settings;
  const { find: findCharacter, inCategory } = roster;
  const resting = useCompanionMemory().mem.restUntil > Date.now();
  const heading = useRef<HTMLHeadingElement>(null);
  const [gender, setGender] = useState<Gender>(findCharacter(DEFAULT_CHARACTER_ID)?.gender ?? 'female');
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState<{ char: Character; dir: 1 | -1; key: number } | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  const synced = useRef(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const list = inCategory(gender);
  const char = list[Math.min(index, Math.max(0, list.length - 1))] as Character | undefined;
  const many = list.length > 1;
  const anim = useAnimator(char, reduced);
  // «выбрано» только то, что посетитель действительно выбрал (до первого выбора такого нет)
  const isSelected = !!char && chosen && char.id === selectedId;

  useLayoutEffect(() => heading.current?.focus({ preventScroll: true }), []);

  // когда прочитан сохранённый выбор, окно открывается на нём (один раз)
  useEffect(() => {
    if (!ready || synced.current) return;
    synced.current = true;
    const c = findCharacter(selectedId);
    if (!c || c.hidden) return;
    setGender(c.gender);
    setIndex(Math.max(0, inCategory(c.gender).findIndex((x) => x.id === c.id)));
  }, [ready, selectedId]);

  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setLeaving(null), reduced ? 0 : 380);
    return () => clearTimeout(t);
  }, [leaving, reduced]);

  const go = (step: 1 | -1) => {
    if (!many || !char) return;
    setDir(step);
    setLeaving({ char, dir: step, key: Date.now() });
    setIndex((index + step + list.length) % list.length);
  };

  const pickGender = (g: Gender) => {
    if (g === gender) return;
    const next = inCategory(g);
    const sel = next.findIndex((c) => c.id === selectedId);
    setLeaving(null);
    setGender(g);
    setIndex(Math.max(0, sel));
  };

  const down = (e: PointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const up = (e: PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1);
  };

  const info = categories.find((c) => c.id === gender)!;

  return (
    <main className="avatar">
      <button className="button button--quiet avatar__back" onClick={onBack}>Вернуться к ёлке</button>
      <header className="avatar__head">
        <h1 ref={heading} tabIndex={-1}>{section.title}</h1>
        {section.text && <p>{section.text}</p>}
      </header>

      <div className="av-tabs" role="tablist" aria-label="Категория персонажей">
        {categories.map((c) => (
          <button key={c.id} role="tab" id={`av-tab-${c.id}`} aria-selected={gender === c.id} aria-controls="av-panel" className="av-tab" onClick={() => pickGender(c.id)}>
            {c.label}
          </button>
        ))}
      </div>

      <section className="av-card" id="av-panel" role="tabpanel" aria-labelledby={`av-tab-${gender}`}>
        {decor && <span className="av-card__flake av-card__flake--l"><Snowflake /></span>}
        {decor && <span className="av-card__flake av-card__flake--r"><Snowflake /></span>}
        <div className="av-body" key={gender}>
          <div className="av-stagewrap">
            <button className="av-arrow" aria-label="Предыдущий персонаж" disabled={!many} onClick={() => go(-1)}>‹</button>
            <div
              className="av-stage"
              tabIndex={0}
              role="group"
              aria-roledescription="выбор персонажа"
              aria-label={char ? `${char.name}, ${index + 1} из ${list.length}` : info.label}
              onPointerDown={down}
              onPointerUp={up}
              onPointerCancel={() => (swipe.current = null)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') go(-1);
                if (e.key === 'ArrowRight') go(1);
              }}
            >
              <div className="av-floor" aria-hidden="true" />
              {char ? (
                <>
                  <div className="av-shadow" data-hop={anim.hop || undefined} aria-hidden="true" />
                  {leaving && !reduced && (
                    <div className={`av-slot av-slot--out-${leaving.dir}`} key={`out-${leaving.key}`} aria-hidden="true">
                      <img className="av-ghost" src={leaving.char.frames.stand} alt="" draggable={false} style={{ aspectRatio: `${leaving.char.size[0]} / ${leaving.char.size[1]}` }} />
                    </div>
                  )}
                  <div className={`av-slot ${leaving && !reduced ? `av-slot--in-${dir}` : ''}`} key={char.id}>
                    <Sprite char={char} reduced={reduced} anim={anim} />
                  </div>
                </>
              ) : (
                <div className="av-empty">
                  <Snowflake />
                  <p>{info.empty}</p>
                </div>
              )}
              {isSelected && <span className="av-badge">{char?.badge || 'Твой выбор'}</span>}
            </div>
            <button className="av-arrow" aria-label="Следующий персонаж" disabled={!many} onClick={() => go(1)}>›</button>
          </div>

          <div className="av-info" aria-live="polite">
            <p className="av-chip">{char?.chip || info.single}</p>
            {char && <h2 className="av-name">{char.name}</h2>}
            {char?.description && <p className="av-desc">{char.description}</p>}
            {char?.info && (char.info.long || char.info.character || char.info.manner || char.info.extras) && (
              <details className="av-more" key={char.id}>
                <summary>Подробнее о персонаже</summary>
                <dl>
                  {char.info.long && <div><dt>О персонаже</dt><dd>{char.info.long}</dd></div>}
                  {char.info.character && <div><dt>Характер</dt><dd>{char.info.character}</dd></div>}
                  {char.info.manner && <div><dt>Манера общения</dt><dd>{char.info.manner}</dd></div>}
                  {char.info.extras && <div><dt>Особенности</dt><dd>{char.info.extras}</dd></div>}
                </dl>
              </details>
            )}
            <p className="av-count" aria-label={`Персонаж ${char ? index + 1 : 0} из ${list.length}`}>{char ? index + 1 : 0} / {list.length}</p>
            <div className="av-dots" aria-hidden="true">
              {list.map((c, i) => <i key={c.id} className={`${i === index ? 'is-cur' : ''} ${chosen && c.id === selectedId ? 'is-chosen' : ''}`} />)}
            </div>
          </div>

          <div className="av-actions">
            <button
              className={`button ${isSelected ? 'button--chosen' : ''}`}
              disabled={!char}
              aria-pressed={isSelected}
              onClick={() => {
                if (!char) return;
                if (isSelected) return void anim.play('select');
                select(char.id);
                anim.play('select');
                companionBus.emit({ type: 'chosen', id: char.id });
              }}
            >
              {isSelected ? labels.selected : labels.select}
            </button>
            <button className="button button--quiet" disabled={!char || anim.playing === 'demo'} onClick={() => anim.play('demo')}>
              {labels.demo}
            </button>
            {resting && (
              <button className="button button--quiet" onClick={() => companionBus.emit({ type: 'call' })}>
                Позвать помощника
              </button>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
