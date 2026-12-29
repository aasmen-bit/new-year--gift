import { useEffect, useRef, useState } from 'react';
import type { SiteContent } from '../../content/types';
import { readAsset } from '../../storage/assets';
import { makeSprite, type FlowerKind } from './art';
import './flowers.css';

interface Flower {
  img: CanvasImageSource;
  x: number; y: number; size: number; delay: number; dur: number;
  sway: number; phase: number; rot: number; spin: number; landed: boolean;
}

/** Сколько длится опускание цветочной завесы. */
const REVEAL = 2600;
const CALM_FADE = 900;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

async function loadSprites(cfg: SiteContent['flowers']) {
  const make = (k: FlowerKind) => cfg.colors.map((c) => makeSprite(k, c));
  const custom: ImageBitmap[] = [];
  for (const id of cfg.customImageIds) {
    const blob = await readAsset(id);
    const bmp = blob && (await createImageBitmap(blob).catch(() => null));
    if (bmp) custom.push(bmp);
  }
  return { lily: make('lily'), small: [...make('blossom'), ...make('bell')], petal: make('petal'), custom };
}

/** Каждому цветку назначено место на сетке — поэтому экран гарантированно заполняется. */
function plan(w: number, h: number, cfg: SiteContent['flowers'], s: Awaited<ReturnType<typeof loadSprites>>): Flower[] {
  const unit = Math.max(78, Math.min(150, Math.sqrt(w * h) / 8));
  const cell = (unit * 0.52) / cfg.density;
  const cols = Math.ceil(w / cell) + 1;
  const rows = Math.ceil(h / cell) + 1;
  const total = cfg.fallSeconds * 1000;
  const pick = <T,>(a: T[]) => a[(Math.random() * a.length) | 0];
  const flowers: Flower[] = [];
  for (let r = -1; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const roll = Math.random();
      const group = s.custom.length && roll < 0.3 ? s.custom : roll < 0.55 ? s.lily : roll < 0.9 ? s.small : s.petal;
      const size = unit * (group === s.lily ? rnd(1, 1.35) : rnd(0.7, 1));
      const dur = rnd(1700, 2900);
      // нижние ряды заполняются раньше; начало редкое, потом всё гуще
      const order = Math.min(1, Math.max(0, (rows - r) / rows + rnd(-0.22, 0.22)));
      flowers.push({
        img: pick<CanvasImageSource>(group), size, dur,
        x: c * cell + rnd(-0.3, 0.3) * cell, y: r * cell + rnd(-0.3, 0.3) * cell,
        delay: Math.sqrt(order) * Math.max(0, total - 2900) + rnd(0, 250),
        sway: rnd(16, 60), phase: rnd(0, 6.3), rot: rnd(0, 6.3), spin: rnd(-1.6, 1.6), landed: false,
      });
    }
  return flowers;
}

function draw(g: CanvasRenderingContext2D, f: Flower, x: number, y: number, rot: number) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.drawImage(f.img, -f.size / 2, -f.size / 2, f.size, f.size);
  g.restore();
}

export function FlowerShower({ config, onCovered, onDone }: { config: SiteContent['flowers']; onCovered: () => void; onDone: () => void }) {
  const veil = useRef<HTMLCanvasElement>(null);
  const still = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const moving = useRef<HTMLCanvasElement>(null);
  const [fading, setFading] = useState(false);
  const [falling, setFalling] = useState(false);
  const [reduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const finish = useRef<() => void>(() => {});

  useEffect(() => {
    let raf = 0;
    let alive = true;
    const timers: number[] = [];
    const w = innerWidth, h = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    // Запас сверху: у завесы должен быть «цветочный», а не обрезанный край.
    const top = 160;
    const layer = (c: HTMLCanvasElement, extra: number) => {
      c.width = w * dpr;
      c.height = (h + extra) * dpr;
      c.style.top = `${-extra}px`;
      c.style.height = `${h + extra}px`;
      const g = c.getContext('2d')!;
      g.scale(dpr, dpr);
      g.translate(0, extra);
      return g;
    };
    const veilCtx = layer(veil.current!, top);
    const back = layer(still.current!, top);
    const fore = layer(front.current!, top);
    const air = layer(moving.current!, 0);
    let flowers: Flower[] = [];
    let covered = false;
    let ending = false;

    const land = (f: Flower, i: number) => {
      f.landed = true;
      // часть цветов лежит на переднем слое — он уходит вниз быстрее заднего
      draw(i % 3 === 0 ? fore : back, f, f.x, f.y, f.rot);
    };

    const reveal = () => {
      covered = true;
      onCovered(); // основной сайт монтируется под цветами
      if (reduced) {
        setFading(true);
        timers.push(window.setTimeout(onDone, CALM_FADE));
        return;
      }
      setFalling(true);
      // два кадра на отрисовку сайта, чтобы под завесой не было пустоты
      raf = requestAnimationFrame(() => (raf = requestAnimationFrame(() => {
        const unit = Math.max(78, Math.min(150, Math.sqrt(w * h) / 8));
        const start = performance.now();
        const drop = (canvas: HTMLCanvasElement | null, y: number) => canvas && (canvas.style.transform = `translate3d(0, ${y}px, 0)`);
        const petals = flowers.filter((_, i) => i % 11 === 0);
        const step = (now: number) => {
          const p = Math.min(1, (now - start) / REVEAL);
          const fall = p * p * (1.6 - 0.6 * p); // плавный разгон, без рывка в начале
          const travel = h + unit * 2.2;
          drop(still.current, travel * fall);
          drop(veil.current, travel * fall);
          drop(front.current, travel * 1.22 * fall);
          // редкие цветы продолжают лететь поверх уже открывшегося сайта
          air.clearRect(0, 0, w, h);
          petals.forEach((f, i) => {
            const y = -f.size + (h + f.size * 2) * Math.min(1, p * (1.05 + (i % 5) * 0.12));
            if (y < h + f.size / 2 && p > 0.02) draw(air, f, f.x + Math.sin(p * 7 + f.phase) * f.sway, y, f.rot + p * f.spin * 3);
          });
          if (p < 1) raf = requestAnimationFrame(step);
          else onDone();
        };
        raf = requestAnimationFrame(step);
      })));
    };

    const end = () => {
      if (ending) return;
      ending = true;
      flowers.forEach((f, i) => !f.landed && land(f, i));
      air.clearRect(0, 0, w, h);
      // мягкая подложка под цветами: сайт не просвечивает сквозь щели, пока завеса на месте
      veilCtx.fillStyle = '#eed9e2';
      veilCtx.fillRect(0, 24, w, h);
      reveal();
    };
    finish.current = () => !covered && end();

    loadSprites(config).then((sprites) => {
      if (!alive || ending) return;
      flowers = plan(w, h, config, sprites);
      if (reduced) {
        // Без падения: спокойный букет по краям, который мягко проявляется и гаснет.
        flowers
          .filter((f) => Math.min(f.x, w - f.x, f.y, h - f.y) < 90)
          .forEach((f) => draw(back, f, f.x, f.y, f.rot));
        timers.push(window.setTimeout(() => { ending = true; reveal(); }, 1100));
        return;
      }
      const start = performance.now();
      const last = Math.max(...flowers.map((f) => f.delay + f.dur));
      const frame = (now: number) => {
        const t = now - start;
        air.clearRect(0, 0, w, h);
        flowers.forEach((f, i) => {
          if (f.landed) return;
          const p = (t - f.delay) / f.dur;
          if (p < 0) return;
          if (p >= 1) return land(f, i);
          const fall = p * (0.65 + 0.35 * p);
          const x = f.x + Math.sin(p * 5 + f.phase) * f.sway * (1 - p);
          draw(air, f, x, -f.size + (f.y + f.size) * fall, f.rot - f.spin * (1 - p));
        });
        // подложка проявляется, когда экран уже почти весь в цветах
        veil.current!.style.opacity = String(Math.min(1, Math.max(0, (t / last - 0.82) / 0.16)));
        if (!veilDrawn && t / last > 0.82) {
          veilDrawn = true;
          veilCtx.fillStyle = '#eed9e2';
          veilCtx.fillRect(0, 24, w, h);
        }
        if (t < last) raf = requestAnimationFrame(frame);
        else end(); // без паузы: движение сразу продолжается вниз
      };
      let veilDrawn = false;
      raf = requestAnimationFrame(frame);
    });

    // Вкладку свернули — кадры не идут; не оставляем посетителя ждать.
    timers.push(window.setTimeout(() => !covered && end(), config.fallSeconds * 1000 + 3000));
    timers.push(window.setTimeout(onDone, config.fallSeconds * 1000 + 9000));
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
  }, []); // eslint-disable-line

  return (
    <div className={`shower ${falling ? 'shower--falling' : ''} ${fading ? 'shower--fading' : ''} ${reduced ? 'shower--calm' : ''}`}>
      <canvas ref={veil} className="shower__veil" aria-hidden="true" />
      <canvas ref={still} aria-hidden="true" />
      <canvas ref={front} aria-hidden="true" />
      <canvas ref={moving} aria-hidden="true" />
      <button className="shower__skip" onClick={() => finish.current()}>Пропустить</button>
    </div>
  );
}
