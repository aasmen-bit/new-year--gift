import { useCallback, useEffect, useRef, useState } from 'react';
import type { AnimationDef, AnimationKind, HeadMove } from './animations';
import type { Character } from './characters';

const FADE_MS = 150;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * Один «режиссёр» на персонажа: в каждый момент играет не больше одной анимации.
 * Ожидание чередует эпизоды с паузами; «выбор» и «показ» прерывают ожидание и потом возвращают его.
 */
export function useAnimator(char: Character | undefined, reduced: boolean) {
  const rest = char ? 'stand' : '';
  const [pose, setPose] = useState<{ cur: string; prev: string | null }>({ cur: 'stand', prev: null });
  const [hop, setHop] = useState(false);
  const [head, setHead] = useState<HeadMove | null>(null);
  const [blink, setBlink] = useState(false);
  const [playing, setPlaying] = useState<AnimationKind | null>(null);
  const loaded = useRef(new Set<string>());
  const timers = useRef<number[]>([]);
  const gen = useRef(0);
  const has = useCallback((f: string) => loaded.current.has(`${char?.id}:${f}`), [char?.id]);
  const [loadedCount, setLoadedCount] = useState(0);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  const show = useCallback(
    (frame: string) => {
      setPose((p) => (p.cur === frame ? p : { cur: frame, prev: reduced ? null : p.cur }));
      if (!reduced) later(() => setPose((p) => (p.prev ? { ...p, prev: null } : p)), FADE_MS + 30);
    },
    [reduced],
  );

  const run = useCallback(
    (def: AnimationDef, done: () => void) => {
      const steps = def.steps.filter((s) => has(s.frame));
      const my = ++gen.current;
      let i = 0;
      const next = () => {
        if (my !== gen.current) return;
        const s = steps[i++];
        if (!s) {
          setHead(null);
          return done();
        }
        show(s.frame);
        setHead(s.head ?? null);
        if (s.fx === 'hop' && !reduced) {
          setHop(true);
          later(() => setHop(false), s.ms);
        }
        later(next, s.ms);
      };
      next();
    },
    [show, reduced, has],
  );

  const scheduleIdle = useCallback(() => {
    if (!char || reduced) return;
    const idle = char.animations.filter((a) => a.kind === 'idle');
    if (!idle.length) return;
    let last = '';
    const tick = () => {
      const pool = idle.filter((a) => a.id !== last && a.steps.every((s) => has(s.frame)));
      if (document.hidden || !pool.length) return later(tick, 1500);
      const def = pool[Math.floor(Math.random() * pool.length)];
      last = def.id;
      run(def, () => {
        show(rest);
        later(tick, rand(2800, 5600));
      });
    };
    later(tick, rand(2200, 4000));
  }, [char, reduced, run, show, rest, has]);

  // новый персонаж или снятие паузы: всё сбрасывается и ожидание начинается заново
  useEffect(() => {
    clear();
    gen.current++;
    setPose({ cur: 'stand', prev: null });
    setHop(false);
    setHead(null);
    setPlaying(null);
    scheduleIdle();
    return () => {
      clear();
      gen.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [char?.id, reduced]);

  /** Проиграть произвольную последовательность поз (состояния помощника). После неё возвращается покой. */
  const playDef = useCallback(
    (def: AnimationDef) => {
      if (!char) return;
      clear();
      setPose((p) => ({ cur: p.cur, prev: null }));
      setHop(false);
      setHead(null);
      setPlaying(def.kind);
      run(def, () => {
        show(rest);
        setPlaying(null);
        scheduleIdle();
      });
    },
    [char, run, show, rest, scheduleIdle],
  );

  const play = useCallback(
    (kind: 'select' | 'demo') => {
      const def = char?.animations.find((a) => a.kind === kind);
      if (def) playDef(def);
    },
    [char, playDef],
  );

  // моргание: отдельная цепочка таймеров, не зависит от эпизодов; иногда моргает дважды подряд
  useEffect(() => {
    setBlink(false);
    if (!char?.rig?.blink || reduced) return;
    let alive = true;
    let t = 0;
    const wait = (fn: () => void, ms: number) => {
      t = window.setTimeout(() => alive && fn(), ms);
    };
    const open = () => wait(() => (document.hidden ? open() : shut(Math.random() < 0.22)), rand(2200, 5200));
    const shut = (twice: boolean) => {
      setBlink(true);
      wait(() => {
        setBlink(false);
        if (twice) wait(() => { setBlink(true); wait(() => { setBlink(false); open(); }, 110); }, 140);
        else open();
      }, 120);
    };
    open();
    return () => {
      alive = false;
      clearTimeout(t);
      setBlink(false);
    };
  }, [char?.id, reduced]);

  const markLoaded = useCallback((frame: string) => {
    const key = `${char?.id}:${frame}`;
    if (loaded.current.has(key)) return;
    loaded.current.add(key);
    setLoadedCount(loaded.current.size);
  }, [char?.id]);

  return { pose, hop, head, blink, playing, play, playDef, markLoaded, loadedCount };
}
