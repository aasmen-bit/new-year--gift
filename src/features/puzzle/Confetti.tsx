import { useEffect, useRef } from 'react';

const COLORS = ['#f7bcd6', '#cdb4f0', '#b59ce6', '#fdfaff', '#bcdcf7', '#8fd6d2', '#f2c879', '#c96f8c', '#e8b4c0'];
/** Сколько всего живёт эффект; потом canvas убирается совсем. */
const LIFE = 5200;

interface P {
  x: number; y: number; vx: number; vy: number; w: number; h: number; rot: number; vr: number; color: string; born: number; round: boolean; sway: number; phase: number;
}

/**
 * Лёгкое конфетти: ограниченное число частиц (70 на телефоне, 120 на компьютере), одна canvas поверх страницы
 * без перехвата нажатий. Две «хлопушки» снизу и дождь сверху; через ~5 секунд всё исчезает, цикл останавливается.
 * При включённом «уменьшении движения» не рисуется вовсе.
 */
export function Confetti({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      done.current();
      return;
    }
    const c = ref.current!;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = innerWidth, h = innerHeight;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    const total = w < 700 ? 70 : 120;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const parts: P[] = Array.from({ length: total }, (_, i) => {
      const side = i % 3; // 0 — левая хлопушка, 1 — правая, 2 — дождь сверху
      const base = { w: rnd(5, 9), h: rnd(8, 14), rot: rnd(0, 6.3), vr: rnd(-7, 7), color: COLORS[i % COLORS.length], round: i % 5 === 0, sway: rnd(.4, 1.4), phase: rnd(0, 6.3) };
      if (side === 2) return { ...base, x: rnd(0, w), y: rnd(-h * .2, -10), vx: rnd(-30, 30), vy: rnd(40, 120), born: rnd(300, 1600) };
      const a = (side === 0 ? rnd(-80, -55) : rnd(-125, -100)) * Math.PI / 180; // вверх и к центру
      const v = rnd(.55, 1.05) * Math.min(h, 900) * 1.25;
      return { ...base, x: side === 0 ? w * .04 : w * .96, y: h * rnd(.82, .95), vx: Math.cos(a) * v, vy: Math.sin(a) * v, born: rnd(0, 350) };
    });
    let raf = 0;
    let last = performance.now();
    const start = last;
    const frame = (now: number) => {
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      const t = now - start;
      g.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of parts) {
        if (t < p.born) { alive++; continue; }
        const age = (t - p.born) / 1000;
        // сопротивление воздуха и мягкое падение: частицы разлетаются, потом плавно оседают
        p.vx *= Math.exp(-1.4 * dt);
        p.vy = p.vy * Math.exp(-1.1 * dt) + 520 * dt;
        p.x += p.vx * dt + Math.sin(age * 3 * p.sway + p.phase) * 18 * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.y > h + 30) continue;
        alive++;
        const fade = Math.min(1, Math.max(0, (LIFE - t) / 900));
        g.globalAlpha = fade;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.scale(1, Math.cos(age * 6 * p.sway + p.phase)); // переворот листика
        g.fillStyle = p.color;
        if (p.round) {
          g.beginPath();
          g.arc(0, 0, p.w / 2, 0, 7);
          g.fill();
        } else g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        g.restore();
      }
      if (alive && t < LIFE) raf = requestAnimationFrame(frame);
      else done.current();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} className="pz-confetti" aria-hidden="true" />;
}
