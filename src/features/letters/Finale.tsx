import { useEffect, useRef } from 'react';
import { HeartJar } from './HeartJar';

const COLORS = ['#e8b4c0', '#b3a2d3', '#a9cbe0', '#fffaf2', '#c96f8c', '#e9d9a8'];

/** Несколько мягких залпов и всё: постоянной анимации после них нет. */
function useSalute() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = canvas.current!;
    const w = (c.width = innerWidth), h = (c.height = innerHeight);
    const g = c.getContext('2d')!;
    const parts = Array.from({ length: 7 }, (_, burst) => {
      const x = w * (0.15 + ((burst * 0.37) % 0.7)), y = h * (0.14 + ((burst * 0.23) % 0.3));
      return Array.from({ length: 30 }, (_, i) => {
        const a = (i / 30) * Math.PI * 2, v = 50 + Math.random() * 90;
        return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, born: burst * 0.55, color: COLORS[(burst + (i % 2)) % COLORS.length], r: 1.8 + Math.random() * 2.2 };
      });
    }).flat();
    let raf = 0;
    const start = performance.now();
    const frame = (now: number) => {
      const t = (now - start) / 1000;
      g.clearRect(0, 0, w, h);
      for (const p of parts) {
        const age = t - p.born;
        if (age < 0 || age > 2) continue;
        const slow = (1 - Math.exp(-2.2 * age)) / 2.2;
        g.globalAlpha = 1 - age / 2;
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x + p.vx * slow * 1.6, p.y + p.vy * slow * 1.6 + 26 * age * age, p.r, 0, 7);
        g.fill();
      }
      if (t < 6) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return canvas;
}

export function Finale({ title, text, total, onClose }: { title: string; text: string; total: number; onClose: () => void }) {
  const canvas = useSalute();
  return (
    <div className="finale" role="dialog" aria-modal="true" aria-labelledby="finale-title" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="finale__card">
        <HeartJar count={total} total={total} />
        <h2 id="finale-title">{title}</h2>
        <p>{text}</p>
        <button className="button" autoFocus onClick={onClose}>Вернуться к письмам</button>
      </div>
    </div>
  );
}
