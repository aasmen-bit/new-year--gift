import { useCallback, useEffect, useRef, useState } from 'react';
import { type CompanionSettings, type LineCategory } from '../../content/companion';
import { Sprite, useReducedMotion } from '../../pages/AvatarPage';
import { useAvatarChoice } from '../../storage/useAvatar';
import type { Character } from '../avatar/characters';
import { useRoster } from '../avatar/roster';
import { useAnimator } from '../avatar/useAnimator';
import { companionBus } from './bus';
import { COMPANION as C } from './config';
import { activeLines, eventLines } from './lineSets';
import { getMemory, remember, updateMemory, useCompanionMemory } from './memory';
import { moods, type CompanionMood } from './states';
import './companion.css';

export type CompanionContext = 'home' | 'letters' | 'year' | 'section' | 'avatar' | 'puzzle';
type View = 'hidden' | 'in' | 'on' | 'out';
type EventName = 'onHome' | 'onTree' | 'onLetters' | 'onLetter' | 'onBack' | 'onPuzzle';
type Action = 'talk' | 'tour' | 'hint' | 'fact' | 'rest';

const MENU: [Action, string][] = [
  ['talk', 'Поговорить со мной'],
  ['tour', 'Покажи, что здесь есть'],
  ['hint', 'Мне нужна подсказка'],
  ['fact', 'Расскажи что-нибудь интересное'],
  ['rest', 'Отдохни пока'],
];

const modalOpen = () => !!document.querySelector('[role="dialog"][aria-modal="true"]');

function Figure({ char, reduced, mood }: { char: Character; reduced: boolean; mood: { kind: CompanionMood; key: number } | null }) {
  const anim = useAnimator(char, reduced);
  const play = useRef(anim.playDef);
  play.current = anim.playDef;
  useEffect(() => {
    if (!mood) return;
    const def = moods[char.id]?.[mood.kind] ?? char.animations.find((a) => a.kind === 'select');
    if (def) play.current(def);
  }, [mood?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Sprite char={char} reduced={reduced} anim={anim} />;
}

interface Props {
  settings: CompanionSettings;
  context: CompanionContext;
  /** Вступление, цветочный занавес, редактор: помощника нет вообще. */
  suspended: boolean;
  /** Названия игрушек на ёлке — для «Покажи, что здесь есть». */
  toyNames: string[];
}

export function Companion({ settings, context, suspended, toyNames }: Props) {
  const avatar = useAvatarChoice();
  const memory = useCompanionMemory();
  const reduced = useReducedMotion();
  const roster = useRoster();
  // скрытый в редакторе персонаж помощником не бывает: выбор запоминается, но пока его нет в списке, помощника тоже нет
  const picked = roster.find(avatar.selectedId);
  const char = settings.enabled && avatar.chosen && picked && !picked.hidden ? picked : undefined;

  const [view, setView] = useState<View>('hidden');
  const [bubble, setBubble] = useState<{ text: string; key: number } | null>(null);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [mood, setMood] = useState<{ kind: CompanionMood; key: number } | null>(null);
  const [menu, setMenu] = useState(false);

  // свежие значения для таймеров и обработчиков
  const live = useRef({ char, settings, context, suspended, toyNames, view: 'hidden' as View, menu: false });
  live.current = { ...live.current, char, settings, context, suspended, toyNames, menu };
  const keyN = useRef(0);
  const timers = useRef<number[]>([]);
  const hideT = useRef(0);
  const menuT = useRef(0);
  const dueAt = useRef(0);
  const lastSpeech = useRef(0);
  const seen = useRef(new Set<EventName>());
  const letterAt = useRef(0);
  const pending = useRef<{ name: string; param: string; at: number } | null>(null);
  const lastActivity = useRef(Date.now());
  const awayMs = useRef(0);
  const comebackDone = useRef(false);
  const charBtn = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const after = (fn: () => void, ms: number) => void timers.current.push(window.setTimeout(fn, ms));
  const go = (v: View) => {
    live.current.view = v;
    setView(v);
  };
  const setHide = (fn: () => void, ms: number) => {
    clearTimeout(hideT.current);
    hideT.current = window.setTimeout(fn, ms);
  };

  /** Мгновенно убрать всё (смена страницы, окно поверх). */
  const hideNow = useCallback(() => {
    clearTimeout(hideT.current);
    clearTimeout(menuT.current);
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setBubble(null);
    setToast(null);
    setMenu(false);
    live.current.view = 'hidden';
    setView('hidden');
  }, []);

  const leave = useCallback(() => {
    clearTimeout(hideT.current);
    clearTimeout(menuT.current);
    setBubble(null);
    setMenu(false);
    if (live.current.view === 'hidden') return;
    go('out');
    after(() => go('hidden'), reduced ? 200 : 400);
  }, [reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Включённые реплики ситуации (из редактора или исходные). Пусто — показывать нечего, облачка не будет. */
  const linesFor = (id: string, cat: string): string[] => activeLines(live.current.settings, id, cat);

  /** Реплика, которой не было среди последних; одна и та же подряд не повторяется никогда. */
  const pick = (pool: string[]) => {
    if (!pool.length) return '';
    const { recent } = getMemory();
    const fresh = pool.filter((t) => !recent.includes(t));
    if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
    // все реплики этой ситуации уже звучали: не повторяем ту, что прозвучала из неё последней
    const lastOwn = [...recent].reverse().find((t) => pool.includes(t));
    const rest = pool.filter((t) => t !== lastOwn);
    const from = rest.length ? rest : pool;
    return from[Math.floor(Math.random() * from.length)];
  };

  const render = (raw: string) =>
    raw.replace('{list}', live.current.toyNames.map((n) => `«${n}»`).join(', ') || 'разные разделы');

  /** Показать реплику: помощник появляется (если его не было), говорит и уходит. */
  const speak = (raw: string, kind: CompanionMood, o: { linger?: number; ms?: number } = {}) => {
    const text = render(raw);
    clearTimeout(hideT.current);
    remember(raw);
    lastSpeech.current = Date.now();
    const ms = o.ms ?? Math.min(C.showFor[1], Math.max(C.showFor[0], text.length * 75));
    if (live.current.context === 'avatar') {
      // на странице выбора персонаж уже на сцене: реплика выводится плашкой внизу
      setToast({ text, key: ++keyN.current });
      setHide(() => setToast(null), ms);
      return;
    }
    const fresh = live.current.view === 'hidden';
    const wait = fresh ? (reduced ? 250 : 550) : 0;
    if (fresh) {
      go('in');
      after(() => live.current.view === 'in' && go('on'), reduced ? 200 : 450);
    }
    const key = ++keyN.current;
    after(() => {
      setBubble({ text, key });
      setMood({ kind, key });
    }, wait);
    setHide(() => {
      setBubble(null);
      if (o.linger) setHide(leave, o.linger);
      else leave();
    }, wait + ms);
  };

  /** Приветствие: из ситуации `cat` (первое появление или выбор), а если она пуста, из другой. Нет реплик — null. */
  const greetLine = (id: string, cat: 'greet' | 'first' = 'greet') => {
    const pool = linesFor(id, cat);
    const other = pool.length ? pool : linesFor(id, cat === 'greet' ? 'first' : 'greet');
    return other.length ? pick(other) : null;
  };

  /** Сказать реплику ситуации. false — реплик нет (все выключены), тогда ничего не показывается. */
  const say = (cat: string, kind: CompanionMood, o: { linger?: number; ms?: number } = {}) => {
    const ch = live.current.char;
    const pool = ch ? linesFor(ch.id, cat) : [];
    if (!pool.length) return false;
    speak(pick(pool), kind, o);
    return true;
  };

  // ---------- меню ----------
  const closeMenu = (andLeave = true) => {
    clearTimeout(menuT.current);
    setMenu(false);
    if (andLeave) setHide(leave, C.linger);
  };

  const openMenu = () => {
    clearTimeout(hideT.current);
    // над меню — реплика «нажали на помощника» (если такие есть и включены)
    const ch = live.current.char;
    const tap = ch ? linesFor(ch.id, 'tap') : [];
    if (tap.length) {
      const raw = pick(tap);
      remember(raw);
      const key = ++keyN.current;
      setBubble({ text: render(raw), key });
      setMood({ kind: 'surprise', key });
    } else setBubble(null);
    setMenu(true);
    clearTimeout(menuT.current);
    menuT.current = window.setTimeout(() => closeMenu(), C.menuIdle);
  };

  const tipCategory = (): LineCategory => {
    const ctx = live.current.context;
    return ctx === 'home' ? 'hintHome' : ctx === 'letters' ? 'hintLetters' : 'hintOther';
  };

  const act = (a: Action) => {
    const ch = live.current.char;
    if (!ch) return;
    clearTimeout(menuT.current);
    setMenu(false);
    if (a === 'rest') {
      updateMemory({ restUntil: Date.now() + C.restFor });
      if (!say('rest', 'talk', { ms: 4000 })) leave();
      return;
    }
    if (a === 'hint') {
      // по просьбе посетителя подсказка показывается и повторно; ещё не виденные идут первыми
      const pool = linesFor(ch.id, tipCategory());
      if (!pool.length) return leave();
      const m = getMemory();
      const unseen = pool.filter((t) => !m.tips.includes(t));
      const text = pick(unseen.length ? unseen : pool);
      updateMemory((x) => ({ tips: [...new Set([...x.tips, text])].slice(-60) }));
      speak(text, 'talk', { linger: C.linger });
      return;
    }
    const cat: LineCategory = a === 'talk' ? 'talk' : a === 'tour' ? 'tour' : 'fact';
    if (!say(cat, a === 'fact' ? 'surprise' : 'talk', { linger: C.linger })) leave();
  };

  // ---------- самостоятельные появления и реакции ----------
  /** Через сколько после самостоятельного появления можно следующее: всегда ровно C.autoInterval. */
  const randInterval = () => C.autoInterval;

  const blockedNow = () => live.current.suspended || document.hidden || modalOpen();

  const ambient = (ch: Character): { raw: string; kind: CompanionMood } | null => {
    const m = getMemory();
    if (m.greetedFor !== ch.id) {
      updateMemory({ greetedFor: ch.id });
      const raw = greetLine(ch.id, 'first');
      if (raw) return { raw, kind: 'greet' };
    }
    // посетитель давно ничего не нажимал
    if (Date.now() - lastActivity.current > C.idleAfter) {
      const idle = linesFor(ch.id, 'idle');
      if (idle.length) return { raw: pick(idle), kind: 'talk' };
    }
    const ctx = live.current.context;
    const unseen = linesFor(ch.id, tipCategory()).filter((t) => !m.tips.includes(t));
    if (unseen.length && Math.random() < 0.6) {
      const raw = pick(unseen);
      updateMemory((x) => ({ tips: [...new Set([...x.tips, raw])].slice(-60) }));
      return { raw, kind: 'talk' };
    }
    const specific: string[] = ctx === 'home' ? ['home', 'tree'] : ctx === 'letters' ? ['letters'] : [];
    const cat = specific.length && Math.random() < 0.65 ? specific[Math.floor(Math.random() * specific.length)] : 'general';
    const pool = linesFor(ch.id, cat);
    const from = pool.length ? pool : linesFor(ch.id, 'general');
    return from.length ? { raw: pick(from), kind: 'talk' } : null;
  };

  const autoAppear = (ch: Character) => {
    const res = ambient(ch);
    const now = Date.now();
    dueAt.current = now + randInterval();
    if (!res) return; // все реплики выключены: пустого облачка не будет
    updateMemory({ lastAppearAt: now });
    speak(res.raw, res.kind);
  };

  // ---------- события сайта: головоломка, свои ситуации ----------
  /** Можно ли помощнику появиться самому прямо сейчас (те же условия, что у обычного самостоятельного появления). */
  const canAppear = () => {
    const l = live.current;
    const m = getMemory();
    const now = Date.now();
    return !!l.char && l.settings.autoEnabled && m.restUntil <= now && !blockedNow() && l.context !== 'avatar' && l.view === 'hidden' && !l.menu && now - m.lastAppearAt >= C.autoInterval;
  };

  const eventPool = (ch: Character, name: string, param: string): string[] => eventLines(live.current.settings, ch.id, name, param);

  /** Событие наступило. Показать сразу нельзя — запоминается одно последнее и показывается в первый свободный момент. */
  const runEvent = (name: string, param: string, fromPending = false): boolean => {
    const ch = live.current.char;
    if (!ch || !live.current.settings.enabled) return false;
    const pool = eventPool(ch, name, param);
    if (!pool.length) return false;
    if (!canAppear()) {
      if (!fromPending) pending.current = { name, param, at: Date.now() };
      return false;
    }
    pending.current = null;
    const now = Date.now();
    dueAt.current = now + randInterval();
    updateMemory({ lastAppearAt: now });
    speak(pick(pool), 'talk');
    return true;
  };

  const react = (name: EventName, kind: CompanionMood) => {
    const { char: ch, settings: s } = live.current;
    const now = Date.now();
    const m = getMemory();
    if (!ch || !s.autoEnabled || m.restUntil > now || seen.current.has(name)) return;
    if (blockedNow() || live.current.context === 'avatar' || live.current.view !== 'hidden') return;
    // реакция — тоже самостоятельное появление: не раньше, чем через интервал после предыдущего
    if (now - lastSpeech.current < C.eventGap || now - m.lastAppearAt < C.autoInterval) return;
    const hello = m.greetedFor !== ch.id ? greetLine(ch.id, 'first') : null;
    if (!hello && !linesFor(ch.id, name).length) return; // все реплики выключены: ничего не показываем
    seen.current.add(name);
    dueAt.current = now + randInterval();
    updateMemory((x) => ({ events: [...new Set([...x.events, name])], lastAppearAt: now }));
    if (hello) {
      updateMemory({ greetedFor: ch.id });
      speak(hello, 'greet');
    } else say(name, kind);
  };

  // реакции на переходы между страницами
  const eff = suspended ? 'off' : context;
  const prevEff = useRef<string>('off');
  useEffect(() => {
    const prev = prevEff.current;
    prevEff.current = eff;
    if (!char || eff === 'off' || eff === prev) return;
    let ev: [EventName, CompanionMood] | null = null;
    if (eff === 'home') ev = prev === 'off' ? ['onHome', 'talk'] : ['onBack', 'talk'];
    else if (eff === 'letters') ev = ['onLetters', 'talk'];
    else if (eff === 'puzzle') ev = ['onPuzzle', 'talk'];
    else if (eff === 'year' || eff === 'section') ev = ['onTree', 'surprise'];
    if (!ev) return;
    const [name, kind] = ev;
    const t = window.setTimeout(() => {
      if (live.current.suspended || live.current.context !== eff) return;
      react(name, kind);
    }, C.eventDelay);
    return () => clearTimeout(t);
  }, [eff, char?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // страница или окно поверх: всё убирается сразу
  useEffect(() => {
    if (suspended || context === 'avatar') hideNow();
  }, [suspended, context, hideNow]);
  useEffect(() => {
    if (!char) hideNow();
  }, [char, hideNow]);

  // сигналы со страниц
  useEffect(
    () =>
      companionBus.on((sig) => {
        const s = live.current.settings;
        if (!s.enabled) return;
        if (sig.type === 'letter') {
          letterAt.current = Date.now();
          return;
        }
        if (sig.type === 'chosen') {
          const m = getMemory();
          dueAt.current = Date.now() + C.firstDelay;
          updateMemory({ restUntil: 0 });
          if (m.greetedFor !== sig.id) {
            updateMemory({ greetedFor: sig.id });
            const hello = greetLine(sig.id);
            if (hello) after(() => speak(hello, 'greet'), 700);
          }
          return;
        }
        if (sig.type === 'event') {
          // победа в головоломке поздравляет сама страница (карточка результата): второго поздравления от помощника в углу нет
          if (sig.name === 'puzzleSolved') return;
          runEvent(sig.name, sig.param ?? '');
          return;
        }
        const ch = live.current.char;
        if (ch) {
          updateMemory({ restUntil: 0 });
          dueAt.current = Date.now() + randInterval();
          after(() => say('call', 'joy'), 300);
        }
      }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // когда помощник выбран и память прочитана: первое появление и проверка раз в секунду
  useEffect(() => {
    if (!char || !memory.ready) return;
    const now = Date.now();
    const m = getMemory();
    dueAt.current = Math.max(now + C.firstDelay, m.lastAppearAt + randInterval());
    const id = window.setInterval(() => {
      const t = Date.now();
      const l = live.current;
      if (l.view !== 'hidden' && modalOpen()) return leave();
      if (letterAt.current) {
        if (t - letterAt.current > 5 * 60_000) letterAt.current = 0;
        else if (!modalOpen() && t - letterAt.current > 600) {
          letterAt.current = 0;
          react('onLetter', 'joy');
        }
      }
      if (!l.settings.autoEnabled || l.view !== 'hidden' || l.menu) return;
      const p = pending.current;
      if (p) {
        if (t - p.at > C.pendingTtl) pending.current = null;
        else if (canAppear()) {
          runEvent(p.name, p.param, true);
          return;
        }
      }
      if (t < dueAt.current) return;
      const mm = getMemory();
      // нельзя сейчас (письмо, окно, другая вкладка, отдых): появление откладывается до первого подходящего
      // момента и тогда происходит один раз; пропущенные появления не накапливаются
      if (blockedNow() || l.context === 'avatar' || mm.restUntil > t || t - mm.lastAppearAt < C.autoInterval) return;
      autoAppear(char);
    }, C.tick);
    return () => {
      clearInterval(id);
    };
  }, [char?.id, memory.ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // последняя активность посетителя (для «длительного отсутствия активности»)
  useEffect(() => {
    const mark = () => (lastActivity.current = Date.now());
    const evs = ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll'] as const;
    evs.forEach((e) => addEventListener(e, mark, { passive: true, capture: true }));
    return () => evs.forEach((e) => removeEventListener(e, mark, { capture: true }));
  }, []);

  // «вернулся после долгого отсутствия»: время прошлого визита хранится в памяти помощника
  useEffect(() => {
    if (!memory.ready) return;
    const m = getMemory();
    const now = Date.now();
    awayMs.current = m.lastVisit ? now - m.lastVisit : 0;
    updateMemory({ lastVisit: now });
    const id = window.setInterval(() => updateMemory({ lastVisit: Date.now() }), 60_000);
    return () => clearInterval(id);
  }, [memory.ready]);
  useEffect(() => {
    if (!char || !memory.ready || comebackDone.current) return;
    comebackDone.current = true;
    if (awayMs.current > C.comebackAfter) runEvent('comeback', '');
  }, [char?.id, memory.ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // кадры загружаются заранее, чтобы помощник не «вспыхивал» пустым
  useEffect(() => {
    if (!char) return;
    const imgs = [...Object.values(char.frames), char.rig?.blink].filter(Boolean) as string[];
    imgs.forEach((src) => (new Image().src = src));
  }, [char]);

  useEffect(() => () => {
    clearTimeout(hideT.current);
    clearTimeout(menuT.current);
    timers.current.forEach(clearTimeout);
  }, []);

  // меню: фокус, Escape, нажатие снаружи
  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    const out = (e: PointerEvent) => {
      if (!(e.target as Element).closest('.cmp')) closeMenu();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      closeMenu();
      charBtn.current?.focus({ preventScroll: true });
    };
    addEventListener('pointerdown', out);
    addEventListener('keydown', key);
    return () => {
      removeEventListener('pointerdown', out);
      removeEventListener('keydown', key);
    };
  }, [menu]); // eslint-disable-line react-hooks/exhaustive-deps

  const showBody = char && view !== 'hidden' && context !== 'avatar' && !suspended;

  return (
    <>
      {toast && char && context === 'avatar' && !suspended && (
        <div className="cmp-toast" data-char={char.id} role="status" key={toast.key}>{toast.text}</div>
      )}
      {showBody && (
        <div className={`cmp cmp--${view}`} data-char={char.id}>
          <div className="cmp__stack">
            <div className="cmp__live" role="status" aria-live="polite">
              {bubble && <p className="cmp__bubble" key={bubble.key}>{bubble.text}</p>}
            </div>
            {menu && (
              <div className="cmp__menu" role="group" aria-label="Что сделать помощнику?" ref={menuRef}>
                {MENU.map(([a, label]) => (
                  <button key={a} type="button" onClick={() => act(a)}>{label}</button>
                ))}
              </div>
            )}
            <button
              ref={charBtn}
              type="button"
              className="cmp__char"
              aria-label={`Помощник: ${char.name}. ${menu ? 'Закрыть меню' : 'Открыть меню'}`}
              aria-expanded={menu}
              onClick={() => (menu ? closeMenu() : openMenu())}
            >
              <span className="cmp__sprite">
                <Figure char={char} reduced={reduced} mood={mood} />
              </span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
