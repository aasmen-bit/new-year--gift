import { useState, type CSSProperties } from 'react';
import type { PhotoSettings, SiteContent } from '../content/types';
import { Quiz } from '../features/quiz/Quiz';
import { useAssetUrl } from '../storage/assets';
import { FrameDecor } from './FrameDecor';
import './intro.css';

function Photo({ photo }: { photo: PhotoSettings }) {
  const url = useAssetUrl(photo.assetId);
  const [natural, setNatural] = useState(0.8);
  const [w, h] = photo.aspect === 'original' ? [url ? natural : 0.8, 1] : photo.aspect.split('/').map(Number);
  return (
    <figure className={`photo photo--${photo.frame}`} style={{ '--ratio': w / h } as CSSProperties}>
      <div className="photo__window">
        {url ? (
          <img
            src={url}
            alt="Фотография к подарку"
            onLoad={(e) => setNatural(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
            style={{
              objectPosition: `${photo.x}% ${photo.y}%`,
              transform: `scale(${photo.zoom})`,
              transformOrigin: `${photo.x}% ${photo.y}%`,
            }}
          />
        ) : (
          <Placeholder />
        )}
      </div>
      <FrameDecor arch={photo.frame === 'arch'} />
    </figure>
  );
}

function Placeholder() {
  return (
    <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Место для фотографии">
      <rect width="400" height="500" fill="#bcd5f4" />
      <circle cx="290" cy="110" r="46" fill="#fdf6ff" />
      <circle cx="308" cy="98" r="40" fill="#bcd5f4" />
      {[[60, 70], [130, 150], [350, 220], [80, 240], [200, 60], [240, 200], [40, 160]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="4" fill="#fff" />
      ))}
      <path d="M0 360Q110 270 240 345T400 320V500H0Z" fill="#cdbcf0" />
      <path d="M0 420Q150 350 280 410T400 400V500H0Z" fill="#fbf8ff" />
      {[[90, 390, 1], [135, 405, 0.7], [318, 385, 0.85]].map(([x, y, s]) => (
        <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M0-120 30-70H16L46-22H28L62 30H-62L-28-22H-46L-16-70H-30Z" fill="#5bbcb8" stroke="#3f9a9a" strokeWidth="3" strokeLinejoin="round" />
      ))}
      <text x="200" y="468" textAnchor="middle" fontSize="22" fill="#4a3775" fontWeight="700">Здесь будет фотография</text>
    </svg>
  );
}

export function IntroPage({ content, startSolved, onDone }: { content: SiteContent; startSolved?: boolean; onDone: () => void }) {
  const { intro } = content;
  // Изменили вопросы в редакторе — проверка начинается заново.
  const quizKey = JSON.stringify([intro.questions, startSolved]);
  return (
    <main className="intro">
      <header className="intro__head">
        <h1>{intro.title}</h1>
        <p>{intro.subtitle}</p>
      </header>
      <Photo photo={intro.photo} />
      <div className="intro__quiz">
        <Quiz key={quizKey} content={content} startSolved={startSolved} onDone={onDone} />
      </div>
    </main>
  );
}
