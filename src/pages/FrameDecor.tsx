import { useEffect, useRef } from 'react';

/** Запас вокруг рамки: снег лежит чуть поверх края. */
const PAD = 26;

/** Одинаковый «случайный» рисунок при каждой перерисовке. */
function random(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/** Контур в точности повторяет CSS-геометрию рамки (.photo--arch / .photo--soft). */
function outline(w: number, h: number, arch: boolean, inset = 0) {
  const p = new Path2D();
  const rx = arch ? w / 2 - inset : 36 - inset;
  const ry = arch ? w * 0.48 - inset : 36 - inset;
  const rb = Math.max(2, (arch ? 26 : 36) - inset);
  const l = inset, t = inset, r = w - inset, b = h - inset;
  p.moveTo(l, t + ry);
  p.ellipse(l + rx, t + ry, rx, ry, 0, Math.PI, Math.PI * 1.5);
  p.lineTo(r - rx, t);
  p.ellipse(r - rx, t + ry, rx, ry, 0, Math.PI * 1.5, Math.PI * 2);
  p.lineTo(r, b - rb);
  p.arcTo(r, b, r - rb, b, rb);
  p.lineTo(l + rb, b);
  p.arcTo(l, b, l, b - rb, rb);
  p.closePath();
  return p;
}

type Point = [x: number, y: number, weight: number];

/** Участки, где снегу есть на чём лежать: верх дуги и несколько мест по бокам. */
function ledges(w: number, h: number, arch: boolean): Point[][] {
  const runs: Point[][] = [];
  const rx = arch ? w / 2 : 36, ry = arch ? w * 0.48 : 36;
  if (arch) {
    const top: Point[] = [];
    for (let a = 197; a <= 343; a += 1.2) {
      const t = (a * Math.PI) / 180;
      top.push([w / 2 + rx * Math.cos(t), ry + ry * Math.sin(t), Math.pow(Math.max(0, -Math.sin(t)), 2.2)]);
    }
    runs.push(top);
  } else {
    const top: Point[] = [];
    for (let x = 14; x <= w - 14; x += 4) top.push([x, x < 36 ? 8 : x > w - 36 ? 8 : 1, 0.5 + 0.35 * Math.sin(x / 41)]);
    runs.push(top);
  }
  for (const [side, from, to] of [[0, 0.5, 0.57], [0, 0.73, 0.77], [1, 0.62, 0.7], [1, 0.45, 0.48]]) {
    const run: Point[] = [];
    for (let y = h * from; y <= h * to; y += 3) run.push([side ? w : 0, y, 0.22]);
    runs.push(run);
  }
  return runs;
}

/** Плавный замкнутый контур по точкам. */
function blob(g: CanvasRenderingContext2D, pts: [number, number][]) {
  const mid = (i: number) => {
    const a = pts[i % pts.length], b = pts[(i + 1) % pts.length];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  };
  g.beginPath();
  g.moveTo(...mid(0));
  for (let i = 1; i <= pts.length; i++) g.quadraticCurveTo(...pts[i % pts.length], ...mid(i));
  g.closePath();
}

/** Цельные неровные наносы: волнистый верх, голубая тень снизу и крупинки. */
function snow(g: CanvasRenderingContext2D, w: number, h: number, arch: boolean, amount: number, seed: number) {
  const rnd = random(seed);
  const unit = Math.max(6, Math.min(13, w / 34));
  const cx = w / 2, cy = arch ? w * 0.48 : h / 2;
  ledges(w, h, arch).forEach((run, n) => {
    const upper: [number, number][] = [];
    const lower: [number, number][] = [];
    for (let i = 0; i < run.length; i += 3) {
      const [x, y, weight] = run[i];
      const top = n === 0;
      // наружу от рамки: на дуге — по радиусу, на боках — вбок и чуть вверх
      let nx = top ? (x - cx) / (w * 0.5) : x > cx ? 0.8 : -0.8;
      let ny = top ? Math.min(-0.25, (y - cy) / cy) : -0.3;
      if (!arch && top) (nx = 0), (ny = -1);
      const len = Math.hypot(nx, ny);
      (nx /= len), (ny /= len);
      const taper = Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, i / Math.max(1, run.length - 1)))) ** 0.5;
      const lumps = 0.75 + 0.3 * Math.sin(i * 0.17 + seed + n) + 0.18 * Math.sin(i * 0.53 + seed * 3) + (rnd() - 0.5) * 0.35;
      const t = unit * (0.2 + weight) * taper * Math.max(0.3, lumps) * amount;
      upper.push([x + nx * t, y + ny * t]);
      lower.push([x - nx * t * (0.15 + rnd() * 0.35), y - ny * t * (0.15 + rnd() * 0.35) + (top ? rnd() * 2.5 : 0)]);
    }
    if (upper.length < 3) return;
    const ys = [...upper, ...lower].map((p) => p[1]);
    const fill = g.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys) + 2);
    fill.addColorStop(0, '#ffffff');
    fill.addColorStop(n === 0 ? 0.35 : 0.6, '#f6f9fd');
    fill.addColorStop(1, '#d3deee');
    g.fillStyle = fill;
    blob(g, [...upper, ...lower.reverse()]);
    g.fill();
    // зернистая фактура и отдельные хлопья по краю
    for (let i = 0; i < upper.length * 9; i++) {
      const k = (rnd() * upper.length) | 0;
      const a = upper[k], b = lower[lower.length - 1 - k];
      const m = rnd() * 1.18 - 0.12;
      g.fillStyle = rnd() < 0.3 ? 'rgba(168,188,218,.45)' : `rgba(255,255,255,${0.6 + rnd() * 0.4})`;
      g.beginPath();
      g.arc(a[0] + (b[0] - a[0]) * m + (rnd() - 0.5) * 6, a[1] + (b[1] - a[1]) * m + (rnd() - 0.5) * 3, 0.4 + rnd() * 1.1, 0, 7);
      g.fill();
    }
  });
}

function flake(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = color;
  g.lineWidth = Math.max(0.7, r / 8);
  g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    g.rotate(Math.PI / 3);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -r);
    g.moveTo(-r * 0.25, -r * 0.8);
    g.lineTo(0, -r * 0.55);
    g.lineTo(r * 0.25, -r * 0.8);
    g.stroke();
  }
  g.restore();
}

function bloom(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  g.fillStyle = color;
  g.strokeStyle = 'rgba(122,70,104,.35)';
  g.lineWidth = 0.8;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + x;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.55, r * 0.4, a, 0, 7);
    g.fill();
    g.stroke();
  }
  g.fillStyle = '#f3e2b0';
  g.beginPath();
  g.arc(x, y, r * 0.24, 0, 7);
  g.fill();
}

function base(g: CanvasRenderingContext2D, w: number, h: number, arch: boolean) {
  const rnd = random(11);
  // иней только на самой рамке — фотографию он не закрывает
  const band = outline(w, h, arch);
  band.addPath(outline(w, h, arch, 13));
  g.save();
  g.clip(band, 'evenodd');
  for (let i = 0; i < (w + h) * 1.6; i++) {
    const side = rnd();
    const x = side < 0.5 ? (side < 0.25 ? rnd() * 14 : w - rnd() * 14) : rnd() * w;
    g.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.55})`;
    g.beginPath();
    g.arc(x, rnd() * h, 0.4 + rnd() * 1.5, 0, 7);
    g.fill();
  }
  g.restore();
  // веточки с цветами в нижних углах
  const s = Math.max(0.7, Math.min(1.25, w / 360));
  for (const dir of [1, -1]) {
    g.save();
    g.translate(dir > 0 ? 1 : w - 1, h - 4);
    g.scale(dir * s, s);
    g.strokeStyle = '#93aaa6';
    g.lineWidth = 1.6;
    for (const [cx, cy, x, y] of [[6, -34, -6, -68], [30, -4, 62, 4], [22, -26, 34, -36]]) {
      g.beginPath();
      g.moveTo(2, 0);
      g.quadraticCurveTo(cx, cy, x, y);
      g.stroke();
      for (let t = 0.3; t < 1; t += 0.17) {
        const px = 2 * (1 - t) ** 2 + 2 * (1 - t) * t * cx + t * t * x, py = 2 * (1 - t) * t * cy + t * t * y;
        g.fillStyle = '#aec4bd';
        g.beginPath();
        g.ellipse(px + 4, py - 2, 6, 2.4, t * 2 - 1, 0, 7);
        g.fill();
      }
    }
    bloom(g, 8, -10, 13, '#e8b4c0');
    bloom(g, 0, -34, 8, '#b9a9d8');
    bloom(g, 32, -2, 9, '#bcd8ea');
    bloom(g, 24, -22, 6, '#fbf3e8');
    g.restore();
  }
  // бантик на нижней кромке
  g.save();
  g.translate(w / 2, h - 7);
  g.fillStyle = '#c97f98';
  g.strokeStyle = '#8e3b59';
  g.lineWidth = 1;
  for (const d of [1, -1]) {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(d * 16 * s, -15 * s, d * 30 * s, 2, 0, 1);
    g.moveTo(0, 1);
    g.lineTo(d * 14 * s, 16 * s);
    g.lineTo(d * 7 * s, 14 * s);
    g.lineTo(d * 4 * s, 19 * s);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.beginPath();
  g.arc(0, 0, 4 * s, 0, 7);
  g.fill();
  g.stroke();
  g.restore();
  for (const [fx, fy, r] of [[0.08, 0.3, 9], [0.93, 0.36, 7], [0.02, 0.66, 7], [0.98, 0.8, 9], [0.27, 0.035, 8], [0.8, 0.07, 6]]) {
    let x = fx * w, y = fy * h;
    if (arch && fy < 0.1) {
      x = w / 2 + (w / 2 - 7) * Math.cos(Math.PI * (1 + fx));
      y = w * 0.48 + (w * 0.48 - 7) * Math.sin(Math.PI * (1 + fx));
    } else {
      // боковые снежинки лежат на самой рамке, а не на фотографии
      const curve = arch ? w * 0.48 : 36, half = arch ? w / 2 : 36;
      const edge = y < curve ? half - half * Math.sqrt(1 - (1 - y / curve) ** 2) : 0;
      x = fx < 0.5 ? edge + 6 : w - edge - 6;
    }
    flake(g, x, y, r, 'rgba(255,255,255,.95)');
  }
}

/** Два слоя: снег, который уже лежит, и свежий, медленно нарастающий поверх. */
export function FrameDecor({ arch }: { arch: boolean }) {
  const lying = useRef<HTMLCanvasElement>(null);
  const fresh = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // холсты берём сразу: при уходе со страницы ref обнуляется раньше, чем отключается наблюдатель
    const layers = [lying.current!, fresh.current!];
    const frame = layers[0].parentElement!;
    const draw = () => {
      const w = frame.offsetWidth, h = frame.offsetHeight;
      if (!w || !h) return; // рамка уже убрана со страницы
      const dpr = Math.min(devicePixelRatio || 1, 2);
      layers.forEach((c, layer) => {
        c.width = (w + PAD * 2) * dpr;
        c.height = (h + PAD * 2) * dpr;
        const g = c.getContext('2d')!;
        g.setTransform(dpr, 0, 0, dpr, PAD * dpr, PAD * dpr);
        // всё, что рисуется, остаётся вне окна с фотографией (кроме каймы в несколько пикселей)
        const clip = new Path2D();
        clip.rect(-PAD, -PAD, w + PAD * 2, h + PAD * 2);
        clip.addPath(outline(w, h, arch, 11));
        g.save();
        g.clip(clip, 'evenodd');
        snow(g, w, h, arch, layer ? 0.7 : 0.95, layer ? 23 : 5);
        g.restore();
        if (!layer) base(g, w, h, arch);
      });
    };
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(frame);
    return () => watch.disconnect();
  }, [arch]);
  return (
    <>
      <canvas ref={lying} className="photo__decor" aria-hidden="true" />
      <canvas ref={fresh} className="photo__decor photo__decor--fresh" aria-hidden="true" />
    </>
  );
}
