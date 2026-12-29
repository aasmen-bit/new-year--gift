import type { Season } from '../../content/types';

const PINE = 'M0-60L16-34H8L25-10H14L32 18H-32L-14-10H-25L-8-34H-16Z';
const LEAF = 'M0-9C7-5 8 2 0 8C-8 2-7-5 0-9Z';

function Blossom({ x, y, s = 1, fill = '#f6a9c6' }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-7" rx="5" ry="7" fill={fill} transform={`rotate(${a})`} />)}
      <circle r="3.4" fill="#ffe29a" />
    </g>
  );
}

function Side({ season, side }: { season: Season; side: 'l' | 'r' }) {
  const left = side === 'l';
  return (
    <svg className={`yscene yscene--${side}`} viewBox="0 0 200 130" preserveAspectRatio={left ? 'xMinYMax meet' : 'xMaxYMax meet'} aria-hidden="true">
      {season === 'winter' && (
        <>
          <path d="M0 108Q60 86 120 106T200 118V130H0Z" fill="#fff" />
          {left ? (
            <>
              <path d={PINE} transform="translate(34 90)" fill="#4f7f92" />
              <path d={PINE} transform="translate(76 100) scale(.62)" fill="#6a99a8" />
            </>
          ) : (
            <>
              <path d={PINE} transform="translate(176 88) scale(.85)" fill="#4f7f92" />
              <g stroke="#9db3d6" strokeWidth="1.5" fill="#fff">
                <circle cx="124" cy="104" r="16" />
                <circle cx="124" cy="80" r="11" />
              </g>
              <path d="M116 71h16l-3-13h-10Z" fill="#8e3b59" />
              <path d="M114 88q10 6 20 0l4 9" fill="none" stroke="#c96f8c" strokeWidth="4" strokeLinecap="round" />
              <path d="M124 81l9 3-9 1Z" fill="#f08a45" />
              <circle cx="120" cy="77" r="1.6" fill="#3d2a4a" />
              <circle cx="128" cy="77" r="1.6" fill="#3d2a4a" />
            </>
          )}
        </>
      )}
      {season === 'spring' && (
        <g transform={left ? undefined : 'translate(200 0) scale(-1 1)'}>
          <path d="M-4 40Q40 52 66 82T132 110M44 60q8-26 30-32M70 85q28-6 44 4" fill="none" stroke="#8a6070" strokeWidth="4" strokeLinecap="round" />
          <Blossom x={30} y={46} />
          <Blossom x={76} y={28} s={0.8} fill="#fbc9da" />
          <Blossom x={66} y={82} s={1.1} fill="#fbc9da" />
          <Blossom x={114} y={90} s={0.8} />
          <Blossom x={134} y={112} s={0.65} fill="#d9c6ff" />
          <ellipse cx="54" cy="40" rx="9" ry="4" fill="#8fcf9f" transform="rotate(-32 54 40)" />
          <ellipse cx="96" cy="104" rx="9" ry="4" fill="#8fcf9f" transform="rotate(24 96 104)" />
        </g>
      )}
      {season === 'summer' && (
        <>
          <path d="M0 112Q70 92 140 112T200 112V130H0Z" fill="#a9d79c" />
          {left ? (
            [[20, 100, '#fff'], [48, 112, '#f6a9c6'], [78, 102, '#cdb4f0'], [112, 116, '#fff']].map(([x, y, c]) => (
              <g key={x as number}>
                <path d={`M${x} 130V${y}`} stroke="#5f9e6b" strokeWidth="2.5" />
                <Blossom x={x as number} y={y as number} s={0.8} fill={c as string} />
              </g>
            ))
          ) : (
            <g transform="translate(158 46)">
              <circle r="34" fill="#ffd97a" opacity=".3" />
              <circle r="19" fill="#ffcf5c" />
              {Array.from({ length: 10 }, (_, i) => <path key={i} d="M0-25v-9" stroke="#f2b33d" strokeWidth="4" strokeLinecap="round" transform={`rotate(${i * 36})`} />)}
            </g>
          )}
        </>
      )}
      {season === 'autumn' && (
        <>
          <path d="M0 112Q70 96 140 114T200 110V130H0Z" fill="#d9a077" />
          <g transform={left ? 'translate(40 0)' : 'translate(160 0)'}>
            <path d="M0 122V66M0 86l-18-18M0 78l16-20" fill="none" stroke="#7a4b45" strokeWidth="6" strokeLinecap="round" />
            {[[-20, 58, '#e0894a'], [0, 42, '#c4576a'], [20, 52, '#eaa84e'], [-8, 66, '#eaa84e'], [14, 70, '#c4576a'], [-30, 76, '#c4576a'], [30, 70, '#e0894a'], [6, 60, '#e0894a']].map(([x, y, c], i) => (
              <circle key={i} cx={x as number} cy={y as number} r="15" fill={c as string} />
            ))}
          </g>
          {[[96, 118, 30], [116, 110, -40], [left ? 140 : 62, 120, 70]].map(([x, y, a], i) => (
            <path key={i} d={LEAF} fill={i % 2 ? '#c4576a' : '#e0894a'} transform={`translate(${x} ${y}) rotate(${a})`} />
          ))}
        </>
      )}
    </svg>
  );
}

/** Небольшой пейзаж по краям названия сезона. */
export function SeasonScene({ season }: { season: Season }) {
  return (
    <>
      <Side season={season} side="l" />
      <Side season={season} side="r" />
    </>
  );
}
