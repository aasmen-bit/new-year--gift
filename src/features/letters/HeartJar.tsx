import { useMemo, type Ref } from 'react';

const HEART = 'M0 3.500C-5 0-6-2.500-4.500-4.500S-1-5.500 0-3c1-2.500 3-3.500 4.500-1.500S5 0 0 3.500Z';
const GLASS = 'M60 104C26 80 8 62 8 39C8 21 21 10 35 10c11 0 20 6 25 15 5-9 14-15 25-15 14 0 27 11 27 29 0 23-18 41-52 65Z';
const COLORS = ['#d98a9f', '#a8436a', '#e9a9bb', '#b3a2d3', '#c96f8c'];

/** Внутри ли контура «копилки» (упрощённо: две окружности и конус). */
function inside(x: number, y: number, r: number) {
  const circle = (cx: number) => Math.hypot(x - cx, y - 40) < 27 - r;
  const cone = y >= 40 && y <= 101 - r && Math.abs(x - 60) < 50 * ((101 - y) / 61) ** 0.8 - r;
  return circle(35) || circle(85) || cone;
}

/** Места для ровно `total` сердечек снизу вверх — подходит и для 50, и для 100 писем. */
function places(total: number) {
  for (let step = 14; step > 2; step -= 0.25) {
    const found: [number, number][] = [];
    for (let row = 0, y = 98; y > 14; row++, y -= step * 0.86)
      for (let x = 10 + (row % 2) * step * 0.5; x < 112; x += step) if (inside(x, y, step * 0.3)) found.push([x, y]);
    if (found.length >= total) return { found: found.slice(0, total), size: step / 9 };
  }
  return { found: [] as [number, number][], size: 0.3 };
}

export function HeartJar({ count, total, jarRef }: { count: number; total: number; jarRef?: Ref<SVGSVGElement> }) {
  const { found, size } = useMemo(() => places(total), [total]);
  return (
    <svg ref={jarRef} className="jar" viewBox="0 0 120 112" role="img" aria-label={`В копилке ${count} из ${total} сердечек`}>
      <path d={GLASS} fill="rgba(255,255,255,.55)" />
      {found.slice(0, count).map(([x, y], i) => (
        <path key={i} className="jar__heart" d={HEART} fill={COLORS[(i * 3) % 5]} transform={`translate(${x} ${y}) rotate(${((i * 47) % 40) - 20}) scale(${size})`} />
      ))}
      <path d={GLASS} fill="none" stroke="#a99bc4" strokeWidth="2.500" />
      <path d="M18 42c-1-13 7-23 18-24" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M50 12h20" stroke="#8e3b59" strokeWidth="4" strokeLinecap="round" />
      <path d="M60 22c-14-12-22 2-8 3M60 22c14-12 22 2 8 3M60 22l-7 13M60 22l7 13" fill="none" stroke="#d98a9f" strokeWidth="2.500" strokeLinecap="round" />
    </svg>
  );
}
