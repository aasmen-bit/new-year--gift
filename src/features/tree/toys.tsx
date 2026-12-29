import { useId } from 'react';
import type { Toy, ToyShape } from '../../content/types';
import { useAssetUrl } from '../../storage/assets';

/** Новый вид игрушки: добавить в ToyShape и сюда. */
export const toyShapes: Record<ToyShape, { label: string; path: string }> = {
  ball: { label: 'Шар', path: 'M32 14a22 22 0 1 1-.1 0Z' },
  star: { label: 'Звезда', path: 'M32 10l7 15 16 2-12 11 3 17-14-9-14 9 3-17L9 27l16-2Z' },
  heart: { label: 'Сердце', path: 'M32 57C14 45 8 36 8 27c0-8 6-13 13-13 5 0 9 3 11 7 2-4 6-7 11-7 7 0 13 5 13 13 0 9-6 18-24 30Z' },
  bell: { label: 'Колокольчик', path: 'M32 12c12 0 15 10 16 22 1 7 4 10 8 13v4H8v-4c4-3 7-6 8-13 1-12 4-22 16-22ZM26 53h12a6 6 0 0 1-12 0Z' },
  snowflake: { label: 'Снежинка', path: 'M32 11l8 12h14l-6 13 6 13H40l-8 12-8-12H10l6-13-6-13h14Z' },
  gift: { label: 'Подарок', path: 'M10 24h44v12h-3v20H13V36h-3ZM22 14c5-3 9 3 10 9 1-6 5-12 10-9s1 9-6 10H28c-7-1-11-7-6-10Z' },
};

export function ToyArt({ toy }: { toy: Toy }) {
  const url = useAssetUrl(toy.imageId);
  const gloss = 'toy' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  if (url) return <img src={url} alt="" />;
  const { path } = toyShapes[toy.shape] ?? toyShapes.ball;
  return (
    <svg viewBox="0 0 64 68" aria-hidden="true">
      <rect x="27" y="4" width="10" height="9" rx="2" fill="#f4dfa6" stroke="#8d6f9f" strokeWidth="1.5" />
      <defs>
        {/* объём: светлое пятно слева сверху и тень по краю */}
        <radialGradient id={gloss} cx=".34" cy=".3" r=".8">
          <stop offset="0" stopColor="#fff" stopOpacity=".75" />
          <stop offset=".4" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#3d1f4f" stopOpacity=".38" />
        </radialGradient>
      </defs>
      <path d={path} fill={toy.color} />
      <path d={path} fill={`url(#${gloss})`} stroke="#fff3dc" strokeWidth="1.8" strokeLinejoin="round" />
      {toy.shape === 'gift' && <path d="M28 24h8v32h-8ZM10 34h44v3H10Z" fill="#fff" opacity=".75" />}
      {toy.shape === 'snowflake' && <path d="M32 21v30M19 29l26 15M45 29 19 44" stroke="#fff" strokeWidth="3" strokeLinecap="round" />}
      {toy.shape === 'ball' && <path d="M12 38q20 10 40 0" fill="none" stroke="#fff" strokeWidth="4" strokeDasharray="1 7" strokeLinecap="round" />}
      <path d="M19 32q1-8 9-11" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".85" />
    </svg>
  );
}
