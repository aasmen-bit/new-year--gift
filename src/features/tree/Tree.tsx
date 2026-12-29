import type { CSSProperties } from 'react';
import type { Toy } from '../../content/types';
import { ToyArt } from './toys';
import './tree.css';

/** Места для игрушек (в долях холста 400×540). Порядок в редакторе = порядок мест. */
export const SLOTS: [number, number][] = [
  [200, 150], [148, 252], [256, 270], [190, 350], [100, 388], [292, 392],
  [142, 448], [250, 450], [200, 230], [318, 448], [82, 448], [240, 340],
];

// ярусы снизу вверх: верх, низ, полуширина, цвет сверху и снизу
const TIERS = [
  { top: 300, base: 468, half: 182, light: '#4f9a93', dark: '#1f4f5e' },
  { top: 232, base: 394, half: 154, light: '#5aa79d', dark: '#245b66' },
  { top: 166, base: 318, half: 126, light: '#67b3a7', dark: '#2a676e' },
  { top: 106, base: 242, half: 96, light: '#77bfb1', dark: '#317275' },
  { top: 56, base: 166, half: 66, light: '#8acdbd', dark: '#397d7d' },
];

/** Снежок по нижнему краю каждого «фестона» яруса. */
function snowPath({ base, half }: (typeof TIERS)[number]) {
  const n = Math.max(3, Math.round(half / 28));
  const step = (half * 2) / n;
  let d = '';
  for (let i = 0; i < n; i++) {
    const x1 = 200 + half - step * i, x0 = x1 - step;
    const y1 = i === 0 ? base - 8 : base, y0 = i === n - 1 ? base - 8 : base;
    d += `M${x1 - 2} ${y1 - 1}Q${(x0 + x1) / 2} ${base + 21} ${x0 + 2} ${y0 - 1}Q${(x0 + x1) / 2} ${base + 6} ${x1 - 2} ${y1 - 1}Z`;
  }
  return d;
}

/** Мерцающие искорки вокруг ёлки. */
const TWINKLES = [[78, 190, 1], [322, 168, 0.8], [44, 312, 0.7], [358, 318, 1], [128, 84, 0.6], [280, 76, 0.9], [20, 408, 0.6], [384, 420, 0.7]];

function tierPath({ top, base, half }: (typeof TIERS)[number]) {
  const n = Math.max(3, Math.round(half / 28));
  const step = (half * 2) / n;
  let d = `M200 ${top} C${200 + half * 0.2} ${top + (base - top) * 0.45} ${200 + half * 0.6} ${base - 34} ${200 + half} ${base - 8}`;
  for (let i = 0; i < n; i++) {
    const x = 200 + half - step * (i + 1);
    d += ` Q${x + step / 2} ${base + 22} ${x} ${i === n - 1 ? base - 8 : base}`;
  }
  return d + ` C${200 - half * 0.6} ${base - 34} ${200 - half * 0.2} ${top + (base - top) * 0.45} 200 ${top}Z`;
}

const GARLANDS = [
  { d: [[166, 134], [205, 170], [240, 146]] },
  { d: [[136, 196], [210, 250], [274, 214]] },
  { d: [[106, 268], [214, 330], [304, 290]] },
  { d: [[76, 342], [196, 420], [334, 362]] },
  { d: [[50, 420], [190, 500], [362, 434]] },
];
const BULBS = ['#ffe39a', '#ffb3d6', '#d9c6ff', '#b9f1ee'];

function Garland({ d: [a, b, c], row }: { d: number[][]; row: number }) {
  const at = (t: number, i: number) => (1 - t) ** 2 * a[i] + 2 * (1 - t) * t * b[i] + t * t * c[i];
  const n = 4 + row * 2;
  return (
    <g>
      <path d={`M${a} Q${b} ${c}`} fill="none" stroke="#e9cf92" strokeWidth="1.4" opacity=".85" />
      {Array.from({ length: n }, (_, i) => {
        const t = (i + 0.5) / n, x = at(t, 0), y = at(t, 1) + 4, color = BULBS[(i + row) % 4];
        return (
          <g key={i} className="bulb" style={{ animationDelay: `${((i * 7 + row * 3) % 10) / 4}s` }}>
            <circle cx={x} cy={y} r="12" fill={color} opacity=".22" />
            <circle cx={x} cy={y} r="7" fill={color} opacity=".4" />
            <circle cx={x} cy={y} r="3.8" fill={color} />
            <circle cx={x - 1.1} cy={y - 1.1} r="1.3" fill="#fff" />
          </g>
        );
      })}
    </g>
  );
}

export interface TabHint { sectionId: string; text: string }

export function Tree({ toys, onOpen, hint }: { toys: Toy[]; onOpen: (t: Toy) => void; hint?: TabHint | null }) {
  const visible = toys.filter((t) => t.visible).slice(0, SLOTS.length);
  return (
    <div className="tree">
      <svg className="tree__art" viewBox="0 0 400 540" aria-hidden="true">
        <defs>
          {TIERS.map((t, i) => (
            <linearGradient key={i} id={`tree-tier-${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={t.light} />
              <stop offset="1" stopColor={t.dark} />
            </linearGradient>
          ))}
          <radialGradient id="tree-halo">
            <stop offset="0" stopColor="#ffeeb8" stopOpacity=".95" />
            <stop offset=".35" stopColor="#ffd9a0" stopOpacity=".45" />
            <stop offset="1" stopColor="#ffc9c0" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="tree-aura">
            <stop offset="0" stopColor="#ffd9e8" stopOpacity=".42" />
            <stop offset="1" stopColor="#ffd9e8" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="tree-star" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff7cf" />
            <stop offset=".55" stopColor="#ffd97a" />
            <stop offset="1" stopColor="#e9a94f" />
          </linearGradient>
        </defs>
        <ellipse cx="200" cy="290" rx="250" ry="290" fill="url(#tree-aura)" />
        <ellipse className="tree__snow" cx="200" cy="512" rx="196" ry="26" fill="#fbf8ff" />
        <path d="M182 450h36l4 48h-44Z" fill="#7d5468" />
        <path d="M190 454v40M205 458v34" stroke="#5f3f52" strokeWidth="3" strokeLinecap="round" />
        {TIERS.map((t, i) => (
          <g key={i}>
            <path d={tierPath(t)} fill={`url(#tree-tier-${i})`} stroke="#1d4450" strokeWidth="2" strokeLinejoin="round" />
            {/* хвоинки в три ряда */}
            {Array.from({ length: 30 - i * 4 }, (_, k) => {
              const u = (k + 0.5) / (30 - i * 4);
              const x = 200 + (u - 0.5) * t.half * 1.56;
              const y = t.base - 10 - (k % 3) * 18 - (1 - Math.abs(u - 0.5) * 2) * 10;
              return <path key={k} d={`M${x - 6} ${y - 6}L${x} ${y + 4}L${x + 6} ${y - 6}`} fill="none" stroke={k % 2 ? '#bfeadf' : '#163f4c'} strokeOpacity={k % 2 ? 0.38 : 0.42} strokeWidth="2" strokeLinecap="round" />;
            })}
            <path d={snowPath(t)} fill="#f7f2ff" />
            <path d={`M${200 - t.half + 6} ${t.base - 9}q16-10 34-8M${200 + t.half - 6} ${t.base - 9}q-16-10-34-8`} fill="none" stroke="#fbf8ff" strokeWidth="6" strokeLinecap="round" />
          </g>
        ))}
        {GARLANDS.map((g, i) => <Garland key={i} d={g.d} row={i} />)}
        <circle className="tree__halo" cx="200" cy="50" r="62" fill="url(#tree-halo)" />
        <g className="tree__rays" stroke="#fff3c4" strokeWidth="2.2" strokeLinecap="round">
          {Array.from({ length: 10 }, (_, i) => <path key={i} d={i % 2 ? 'M200 4V14' : 'M200 -6V12'} transform={`rotate(${i * 36} 200 52)`} />)}
        </g>
        <path d="M200 16l12 25 28 4-20 19 5 27-25-13-25 13 5-27-20-19 28-4Z" fill="url(#tree-star)" stroke="#b97f3c" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M190 50q3-9 10-20" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" opacity=".9" />
        {[[54, 472, 50, '#cdb4f0'], [106, 490, 34, '#f7bcd6'], [292, 478, 46, '#bcdcf7'], [342, 494, 30, '#f6d99a']].map(([x, y, w, c]) => {
          const bx = x as number, by = y as number, bw = w as number, mid = bx + bw / 2;
          return (
            <g key={bx} stroke="#4c3568" strokeWidth="2" strokeLinejoin="round">
              <rect x={bx} y={by} width={bw} height={bw * 0.8} rx="4" fill={c as string} />
              <rect x={bx - 3} y={by - 4} width={bw + 6} height={bw * 0.24} rx="3" fill={c as string} />
              <path d={`M${mid} ${by - 4}v${bw * 0.8 + 4}`} stroke="#fff8ef" strokeWidth="6" />
              <path d={`M${mid} ${by - 4}c-20-2-14-22 0-4 14-18 20 2 0 4Z`} fill="#fff8ef" strokeWidth="1.5" />
            </g>
          );
        })}
        {TWINKLES.map(([x, y, k], i) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
            <path className="tree__twinkle" style={{ animationDelay: `${-i * 0.45}s` }} d="M0-11Q1.6-1.6 11 0Q1.6 1.6 0 11Q-1.6 1.6-11 0Q-1.6-1.6 0-11Z" fill="#fff6d8" />
          </g>
        ))}
      </svg>
      <ul className="tree__toys">
        {visible.map((toy, i) => (
          <li key={toy.id} style={{ left: `${SLOTS[i][0] / 4}%`, top: `${SLOTS[i][1] / 5.4}%` }}>
            <button className={hint?.sectionId === toy.sectionId ? 'toy toy--hint' : 'toy'} style={{ '--toy': toy.color } as CSSProperties} onClick={() => onOpen(toy)}>
              <span className="toy__art" style={{ animationDelay: `${-i * 0.7}s` }}><ToyArt toy={toy} /></span>
              <span className="toy__name">{toy.name}</span>
            </button>
            {hint?.sectionId === toy.sectionId && <span className="toy__pointer" role="note">{hint.text}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
