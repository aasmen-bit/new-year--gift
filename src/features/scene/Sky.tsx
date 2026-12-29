import { useEffect, useRef, type CSSProperties } from 'react';
import './sky.css';

/** Одинаковый «случайный» рисунок при каждой загрузке. */
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

const rand = seeded(2027);
const STARS = Array.from({ length: 70 }, () => ({
  x: rand() * 100,
  y: rand() * 68,
  r: rand() < 0.12 ? 3.2 : rand() < 0.45 ? 2.2 : 1.4,
  d: rand() * 5,
  t: 2.6 + rand() * 3.4,
}));

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Снег в три слоя: дальние хлопья мелкие и медленные, ближние крупные и мягкие. */
function useSnow(active: boolean) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !active) return;
    const g = canvas.getContext('2d')!;
    let w = 0, h = 0, raf = 0, last = 0;
    let flakes: { x: number; y: number; r: number; v: number; s: number; p: number; a: number }[] = [];
    // мягкая снежинка рисуется один раз, дальше только копируется
    const dot = document.createElement('canvas');
    dot.width = dot.height = 32;
    const d = dot.getContext('2d')!;
    const fill = d.createRadialGradient(16, 16, 0, 16, 16, 16);
    fill.addColorStop(0, 'rgba(255,255,255,1)');
    fill.addColorStop(0.45, 'rgba(255,250,255,.85)');
    fill.addColorStop(1, 'rgba(255,240,255,0)');
    d.fillStyle = fill;
    d.fillRect(0, 0, 32, 32);

    const draw = (dt: number, time: number) => {
      g.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.v * dt;
        if (f.y > h + f.r) {
          f.y = -f.r * 2;
          f.x = Math.random() * w;
        }
        g.globalAlpha = f.a;
        g.drawImage(dot, f.x + Math.sin(time * f.s + f.p) * f.r * 4, f.y, f.r * 2, f.r * 2);
      }
      g.globalAlpha = 1;
    };
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      w = innerWidth;
      h = innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(130, Math.round((w * h) / 9000));
      flakes = Array.from({ length: count }, (_, i) => {
        const near = i % 9 === 0, mid = i % 3 === 0;
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          r: near ? 4 + Math.random() * 3 : mid ? 2.4 + Math.random() * 1.4 : 1.1 + Math.random() * 1.1,
          v: near ? 46 + Math.random() * 22 : mid ? 28 + Math.random() * 14 : 14 + Math.random() * 10,
          s: 0.4 + Math.random() * 0.8,
          p: Math.random() * 6.3,
          a: near ? 0.5 : mid ? 0.75 : 0.6,
        };
      });
      draw(0, 0);
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 30) return; // ~30 кадров в секунду хватает и бережёт батарею телефона
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      draw(dt, now / 1000);
    };
    resize();
    addEventListener('resize', resize);
    if (!calm()) raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
      g.clearRect(0, 0, w, h);
    };
  }, [active]);
  return ref;
}

/** Искорки там, где коснулись экрана. Заодно запоминается место касания — из него «раскрывается» раздел. */
function useTouchMagic() {
  useEffect(() => {
    let alive = 0;
    const down = (e: PointerEvent) => {
      const root = document.documentElement.style;
      root.setProperty('--tap-x', `${Math.round((e.clientX / innerWidth) * 100)}%`);
      root.setProperty('--tap-y', `${Math.round(e.clientY)}px`);
      const target = e.target as Element | null;
      if (!e.isPrimary || alive > 24 || calm() || target?.closest?.('.editor, .gate, input, textarea, select')) return;
      for (let i = 0; i < 6; i++) {
        const spark = document.createElement('i');
        spark.className = 'tap-spark';
        spark.setAttribute('aria-hidden', 'true');
        document.body.append(spark);
        alive++;
        const a = (i / 6) * Math.PI * 2 + Math.random();
        const far = 22 + Math.random() * 26;
        const at = (dx: number, dy: number, s: number) => `translate(${e.clientX + dx}px, ${e.clientY + dy}px) translate(-50%, -50%) scale(${s}) rotate(${s * 90}deg)`;
        spark
          .animate(
            [
              { transform: at(0, 0, 0.3), opacity: 1 },
              { transform: at(Math.cos(a) * far, Math.sin(a) * far, 1), opacity: 1, offset: 0.55 },
              { transform: at(Math.cos(a) * far * 1.25, Math.sin(a) * far * 1.25 + 14, 0.2), opacity: 0 },
            ],
            { duration: 620, easing: 'ease-out' },
          )
          .finished.catch(() => {})
          .then(() => {
            spark.remove();
            alive--;
          });
      }
    };
    addEventListener('pointerdown', down, { capture: true, passive: true });
    return () => removeEventListener('pointerdown', down, { capture: true });
  }, []);
}

const PINE = 'M0-70L18-40H9L28-12H16L36 22H-36L-16-12H-28L-9-40H-18Z';

/** Дальние холмы с ельником и домиком — нижний край неба. */
function Land() {
  return (
    <svg className="sky__land" viewBox="0 0 1440 260" preserveAspectRatio="xMidYMax slice">
      <path d="M0 150Q190 70 420 135T880 110Q1140 60 1440 140V260H0Z" fill="#8e6b9d" opacity=".55" />
      <g fill="#4c3a6b" opacity=".75">
        {[[60, 150, 0.8], [104, 162, 0.55], [330, 140, 0.65], [372, 150, 0.9], [760, 138, 0.6], [1090, 108, 0.75], [1132, 122, 0.5], [1330, 140, 0.95], [1385, 150, 0.65]].map(([x, y, k]) => (
          <path key={x} d={PINE} transform={`translate(${x} ${y}) scale(${k})`} />
        ))}
      </g>
      <path d="M0 195Q240 135 520 188T1040 180Q1260 140 1440 185V260H0Z" fill="#d9c6e4" />
      <g transform="translate(982 166)">
        <path d="M0 22V0L24-18L48 0V22Z" fill="#5a4274" />
        <path d="M-6 2L24-22L54 2" fill="none" stroke="#fbf8ff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M10 6h11v10H10ZM28 6h11v10H28Z" fill="#ffd58a" />
      </g>
      <g fill="#584478">
        {[[196, 190, 0.85], [234, 200, 0.55], [900, 188, 0.7], [1062, 186, 0.6], [1240, 184, 0.8], [620, 196, 0.5]].map(([x, y, k]) => (
          <path key={x} d={PINE} transform={`translate(${x} ${y}) scale(${k})`} />
        ))}
      </g>
      <path d="M0 232Q300 190 640 228T1440 214V260H0Z" fill="#f3eaf7" />
    </svg>
  );
}

/** Общий фон всех страниц, кроме гостиной (она закрывает небо целиком, поэтому снег там не считается). */
export function Sky({ hidden }: { hidden: boolean }) {
  const snow = useSnow(!hidden);
  useTouchMagic();
  return (
    <div className="sky" aria-hidden="true" data-hidden={hidden || undefined}>
      <div className="sky__aurora" />
      <div className="sky__moon" />
      {STARS.map((s, i) => (
        <i key={i} className="sky__star" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.r, height: s.r, animationDelay: `${-s.d}s`, animationDuration: `${s.t}s` } as CSSProperties} />
      ))}
      <i className="sky__comet" />
      <Land />
      <canvas ref={snow} className="sky__snow" />
    </div>
  );
}
