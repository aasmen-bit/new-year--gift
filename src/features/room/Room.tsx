import type { ReactNode } from 'react';
import type { LineEntry } from '../../content/companion';
import type { PhotoSettings } from '../../content/types';
import { useAssetUrl } from '../../storage/assets';
import { SleepingCat } from '../cat/SleepingCat';
import './room.css';

/** Зимняя гостиная. Все предметы стоят в общих «единицах комнаты» (--u), поэтому не обрезаются. */
export function Room({ header, children, sleeperLines, photo }: { header: ReactNode; children: ReactNode; sleeperLines: LineEntry[]; photo?: PhotoSettings }) {
  return (
    <div className="room">
      <div className="room__wall" />
      <Floor />
      <div className="room__lights" />
      <div className="room__glow" aria-hidden="true" />
      <div className="room__garland" aria-hidden="true" />
      <div className="room__garland room__garland--blink" aria-hidden="true" />
      <div className="room__prop room__window" aria-hidden="true"><WindowView /></div>
      <div className="room__prop room__wreath" aria-hidden="true"><Wreath /></div>
      <div className="room__prop room__fireplace" aria-hidden="true"><Fireplace /></div>
      {photo && <WallPhoto photo={photo} />}
      <div className="room__prop room__lamp" aria-hidden="true"><Lamp /></div>
      <div className="room__prop room__chair" aria-hidden="true"><Armchair /></div>
      <div className="room__prop room__sleeper"><SleepingCat lines={sleeperLines} /></div>
      <div className="room__prop room__logs" aria-hidden="true"><Basket /></div>
      <div className="room__prop room__rug" aria-hidden="true"><Rug /></div>
      {header}
      <div className="room__tree">{children}</div>
    </div>
  );
}

/** Фотография со вступления: на компьютере висит на стене, на телефоне стоит на камине (пока снимок не загружен, рамки нет). */
function WallPhoto({ photo }: { photo: PhotoSettings }) {
  const url = useAssetUrl(photo.assetId);
  if (!url) return null;
  return (
    <div className="room__prop room__photo" aria-hidden="true">
      <span className="room__photo-frame">
        <img src={url} alt="" draggable={false} style={{ objectPosition: `${photo.x}% ${photo.y}%` }} />
      </span>
    </div>
  );
}

function Floor() {
  return (
    <svg className="room__floor" viewBox="0 0 1600 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <defs>
        <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a6270" />
          <stop offset=".25" stopColor="#a87a7c" />
          <stop offset="1" stopColor="#c0928a" />
        </linearGradient>
      </defs>
      <rect x="-800" width="3200" height="900" fill="url(#floor)" />
      {/* доски сходятся к точке за задней стеной — отсюда глубина */}
      {Array.from({ length: 41 }, (_, i) => {
        const x = 800 + (i - 20) * 90;
        return <path key={i} d={`M${x} 0L${800 + (x - 800) * 4} 900`} stroke="#6f4a5c" strokeOpacity=".5" strokeWidth="2" />;
      })}
      {Array.from({ length: 34 }, (_, i) => {
        const x = 800 + ((i % 17) - 8) * 118 + (i > 16 ? 57 : 0), y = 30 + ((i * 53) % 200);
        return <path key={i} d={`M${x} ${y}h${46 + y / 5}`} stroke="#6f4a5c" strokeOpacity=".4" strokeWidth="2" />;
      })}
      <rect x="-800" width="3200" height="7" fill="#5f3f55" opacity=".45" />
    </svg>
  );
}

function WindowView() {
  return (
    <>
      <svg viewBox="0 0 300 320">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#34406e" />
            <stop offset=".6" stopColor="#7586b4" />
            <stop offset="1" stopColor="#c3d3ea" />
          </linearGradient>
          <linearGradient id="velvet" x1="0" x2="1">
            <stop offset="0" stopColor="#6e2f4d" />
            <stop offset=".25" stopColor="#a4536f" />
            <stop offset=".45" stopColor="#7c3757" />
            <stop offset=".7" stopColor="#b0617b" />
            <stop offset="1" stopColor="#763252" />
          </linearGradient>
        </defs>
        {/* проём и пейзаж за стеклом */}
        <path d="M45 290V105a105 85 0 0 1 210 0v185Z" fill="#f8efe4" />
        <g>
          <path d="M57 278V107a93 74 0 0 1 186 0v171Z" fill="url(#sky)" />
          {/* северное сияние и звёзды */}
          <path d="M57 118q34-30 66-12t62-14q32-20 58-4v26q-30-14-56 6t-64 12q-34-8-66 18Z" fill="#8fe0d2" opacity=".28" />
          <path d="M57 142q40-22 72-6t58-12q28-16 56-2v16q-28-12-54 4t-60 10q-36-6-72 12Z" fill="#d9b8f0" opacity=".3" />
          {[[76, 66], [104, 92], [132, 56], [168, 134], [224, 130], [84, 158], [218, 60], [118, 130]].map(([x, y], i) => (
            <circle key={`${x}-${y}`} className="room__star" style={{ animationDelay: `${-i * 0.6}s` }} cx={x} cy={y} r={i % 3 ? 1.4 : 2.2} fill="#fff8e4" />
          ))}
          <circle cx="196" cy="84" r="17" fill="#fdf6dd" />
          <circle cx="196" cy="84" r="30" fill="#fdf6dd" opacity=".16" />
          <path d="M57 210q50-42 100-12t86-8v88H57Z" fill="#a9bbdc" />
          <path d="M57 244q62-30 112-6t74-10v50H57Z" fill="#e8f0fb" />
          {[[78, 232, 1], [102, 240, 0.7], [214, 222, 0.9], [232, 236, 0.6]].map(([x, y, k]) => (
            <path key={x} transform={`translate(${x} ${y}) scale(${k})`} d="M0-62L14-34H7L21-12H12L27 12H-27L-12-12h-9L-7-34h-7Z" fill="#40567a" />
          ))}
          <path d="M130 238v-24l18-15 18 15v24Z" fill="#4d4670" />
          <path d="M125 216l23-21 23 21" fill="none" stroke="#f4f7ff" strokeWidth="6" strokeLinecap="round" />
          <path d="M141 222h13v10h-13Z" fill="#ffd58a" />
        </g>
        {/* переплёт и подоконник */}
        <path d="M150 34v244M57 115h186M57 196h186" stroke="#f8efe4" strokeWidth="7" />
        <path d="M57 278V107a93 74 0 0 1 186 0v171" fill="none" stroke="#c9aeb4" strokeWidth="3" />
        <path d="M31 284h238v13H31Z" fill="#fbf4ea" />
        <path d="M37 297h226v8H37Z" fill="#c8abb0" />
        <path d="M60 278q22-12 46-3 24-9 44 3ZM176 278q28-13 66 0Z" fill="#fbfdff" />
        {/* карниз и бархатные шторы */}
        <path d="M8 22h284" stroke="#b9925f" strokeWidth="7" strokeLinecap="round" />
        <path d="M14 24h70C80 100 66 168 38 204q16 50 22 114H12q8-120 2-294Z" fill="url(#velvet)" />
        <path d="M286 24h-70c4 76 18 144 46 180q-16 50-22 114h48q-8-120-2-294Z" fill="url(#velvet)" />
        <path d="M22 202q14 10 30 0M248 202q16 10 30 0" fill="none" stroke="#e8c47e" strokeWidth="7" strokeLinecap="round" />
      </svg>
      <div className="room__snow"><i /><i /></div>
    </>
  );
}

function Flame({ d, fill, delay }: { d: string; fill: string; delay: number }) {
  return <path className="flame" d={d} fill={fill} style={{ animationDelay: `${delay}s` }} />;
}

function Fireplace() {
  return (
    <svg viewBox="0 0 290 280">
      <defs>
        <linearGradient id="stone" x1="0" x2="1">
          <stop offset="0" stopColor="#d9c6c6" />
          <stop offset=".18" stopColor="#f6ece4" />
          <stop offset=".8" stopColor="#efe2dc" />
          <stop offset="1" stopColor="#c4aeb4" />
        </linearGradient>
        <radialGradient id="ember" cx=".5" cy="1" r=".8">
          <stop offset="0" stopColor="#ffb46a" />
          <stop offset=".45" stopColor="#8a3d3c" />
          <stop offset="1" stopColor="#2b1b2a" />
        </radialGradient>
      </defs>
      <path d="M22 70h246v188H22Z" fill="url(#stone)" />
      {/* прожилки камня */}
      <path d="M34 96q14 30 6 62t10 70M250 90q-16 40-4 70t-8 66M60 84q40 10 70-2t90 6" fill="none" stroke="#b99fac" strokeOpacity=".45" strokeWidth="1.5" />
      <path d="M36 110h30v132H36ZM224 110h30v132h-30Z" fill="none" stroke="#c9b0b6" strokeWidth="3" />
      {/* топка с кирпичами */}
      <path d="M74 258V150q71-58 142 0v108Z" fill="#3a2433" />
      {Array.from({ length: 30 }, (_, i) => (
        <rect key={i} x={84 + (i % 5) * 25 + (Math.floor(i / 5) % 2) * 8} y={138 + Math.floor(i / 5) * 17} width="22" height="14" rx="1.5" fill={i % 3 ? '#6d3c45' : '#7c4850'} opacity=".75" />
      ))}
      <path d="M74 258V150q71-58 142 0v108Z" fill="url(#ember)" opacity=".62" />
      <Flame d="M98 240c-8-30 20-38 16-70 22 16 22 34 20 44 10-6 8-22 8-22 24 20 14 40 12 48Z" fill="#e8703f" delay={0} />
      <Flame d="M132 240c-18-36 16-52 12-92 30 26 20 44 34 58 8-8 8-20 8-20 16 24 8 46-6 54Z" fill="#f08a45" delay={-0.6} />
      <Flame d="M116 240c-6-24 18-30 17-54 20 18 12 30 24 34 6-6 7-14 7-14 10 16 4 28-4 34Z" fill="#ffc25f" delay={-1.1} />
      <Flame d="M134 240c-6-16 10-22 12-38 16 14 20 28 8 38Z" fill="#ffefb0" delay={-0.3} />
      <path d="M94 236l98 14M98 250l96-16" stroke="#5a3529" strokeWidth="13" strokeLinecap="round" />
      <circle cx="194" cy="234" r="5" fill="#c98a63" />
      <circle cx="94" cy="236" r="5" fill="#c98a63" />
      {[0, 1, 2, 3].map((i) => <circle key={i} className="spark" cx={122 + i * 16} cy="210" r="1.8" fill="#ffd98a" style={{ animationDelay: `${-i * 0.9}s` }} />)}
      <path d="M74 258V150q71-58 142 0v108" fill="none" stroke="#b9925f" strokeWidth="5" />
      {/* каминная полка и основание */}
      <path d="M6 52h278v13H6Z" fill="#fbf4ea" />
      <path d="M14 65h262l-8 14H22Z" fill="#d6c0c2" />
      <path d="M8 258h274v12H8Z" fill="#e6d8d6" />
      <path d="M0 268h290v12H0Z" fill="#b79ba8" />
      {/* свечи и домик на полке */}
      {[[34, 30], [50, 20], [240, 24], [256, 34]].map(([x, h]) => (
        <g key={x}>
          <circle cx={x + 5} cy={46 - h} r="11" fill="#ffd98a" opacity=".28" />
          <path d={`M${x} ${52 - h}h10v${h}H${x}Z`} fill="#fff6e6" />
          <path className="flame" d={`M${x + 5} ${40 - h}q6 8 0 11-6-3 0-11Z`} fill="#ffb347" />
        </g>
      ))}
      {/* еловая гирлянда с ягодами */}
      <path d="M70 58q37 28 75 6 38 22 75-6" fill="none" stroke="#4f7a72" strokeWidth="13" strokeLinecap="round" />
      <path d="M70 58q37 28 75 6 38 22 75-6" fill="none" stroke="#78a8a3" strokeWidth="7" strokeDasharray="2 7" strokeLinecap="round" />
      {[[88, 68], [120, 73], [145, 66], [170, 73], [204, 68]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.5" fill="#b4466b" />)}
      {/* носки */}
      {[[52, '#a8436a'], [218, '#7e74b8']].map(([x, c]) => (
        <g key={x} transform={`translate(${x} 70)`}>
          <path d="M2 4h20v36q0 8-8 14l-10 7q-9 4-12-4t6-13l4-4Z" fill={c as string} />
          <path d="M0 0h24v11H0Z" fill="#fbf4ea" />
          <path d="M8 22h10M13 17v10" stroke="#fbf4ea" strokeWidth="1.8" />
        </g>
      ))}
    </svg>
  );
}

function Wreath() {
  return (
    <svg viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="39" fill="none" stroke="#4f7a72" strokeWidth="21" />
      <circle cx="60" cy="60" r="39" fill="none" stroke="#86b3a8" strokeWidth="15" strokeDasharray="3 8" strokeLinecap="round" />
      {[20, 75, 150, 215, 320].map((a) => <circle key={a} cx={60 + 40 * Math.cos((a * Math.PI) / 180)} cy={60 + 40 * Math.sin((a * Math.PI) / 180)} r="6" fill="#b4466b" />)}
      <path d="M60 97c-24-16-30 8-6 6l-8 16M60 97c24-16 30 8 6 6l8 16" fill="none" stroke="#c96f8c" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}

function Lamp() {
  return (
    <svg viewBox="0 0 90 340">
      <path d="M45 90v236" stroke="#8d6a55" strokeWidth="6" />
      <ellipse cx="45" cy="328" rx="28" ry="8" fill="#6f4e44" />
      <path d="M22 24h46l18 70H4Z" fill="#ffe6bd" />
      <path d="M22 24h46l3 12H19ZM7 82h76l3 12H4Z" fill="#e7b98c" />
    </svg>
  );
}

function Armchair() {
  return (
    <svg viewBox="0 0 180 160">
      <ellipse cx="90" cy="150" rx="82" ry="9" fill="#3d2440" opacity=".25" />
      <path d="M36 128l-6 24M144 128l6 24" stroke="#6b4a40" strokeWidth="9" strokeLinecap="round" />
      <path d="M32 100V36q0-30 58-30t58 30v64Z" fill="#8f81bd" />
      <path d="M44 92V40q0-20 46-20t46 20v52Z" fill="#a294cc" />
      <path d="M26 92h128v44H26Z" fill="#8778b4" />
      <path d="M36 88h108q8 0 8 12v8H28v-8q0-12 8-12Z" fill="#b0a3d8" />
      <path d="M8 76q0-14 17-14t17 14v60H8ZM138 76q0-14 17-14t17 14v60h-34Z" fill="#7f6fae" />
      {/* плед */}
      <path d="M128 66q24-10 44 6l-4 54-10-6-9 8-9-8-9 6Z" fill="#f3d8dc" />
      <path d="M134 80l34 6M132 98l36 5M145 66l-3 56M160 68l-2 56" stroke="#c4768f" strokeWidth="3" opacity=".7" />
      <path d="M52 50q20-10 34 4l-6 32q-18 6-30-6Z" fill="#f6e7da" />
    </svg>
  );
}

function Basket() {
  return (
    <svg viewBox="0 0 90 80">
      {[[24, 24], [46, 18], [66, 26]].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="14" fill="#7a4f3c" />
          <circle cx={x} cy={y} r="9" fill="#d9ab83" />
          <circle cx={x} cy={y} r="4" fill="none" stroke="#a87455" strokeWidth="1.5" />
        </g>
      ))}
      <path d="M6 32h78l-9 44H15Z" fill="#b58a6c" />
      <path d="M9 44h72M11 56h68M14 68h62M26 32l4 44M45 32v44M64 32l-4 44" stroke="#8c6650" strokeWidth="3" />
    </svg>
  );
}

function Rug() {
  return (
    <svg viewBox="0 0 500 90">
      <ellipse cx="250" cy="45" rx="248" ry="43" fill="#8e3b59" opacity=".85" />
      <ellipse cx="250" cy="45" rx="226" ry="37" fill="none" stroke="#f3dcd8" strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" />
      <ellipse cx="250" cy="45" rx="200" ry="31" fill="#eed6d8" />
      <ellipse cx="250" cy="45" rx="150" ry="21" fill="#3d2440" opacity=".22" />
    </svg>
  );
}
