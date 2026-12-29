import { useMemo } from 'react';
import { makeSprite } from '../flowers/art';

/** Два букетика по углам письма. Рисуются тем же кодом, что и цветы из завесы. */
export function LetterLilies() {
  const art = useMemo(
    () => ({
      lily: makeSprite('lily', '#f7bcd6', 160).toDataURL(),
      second: makeSprite('lily', '#cdb4f0', 120).toDataURL(),
      bud: makeSprite('blossom', '#bcdcf7', 80).toDataURL(),
    }),
    [],
  );
  return (
    <>
      {(['tl', 'br'] as const).map((corner) => (
        <span key={corner} className={`lilies lilies--${corner}`} aria-hidden="true">
          <img src={art.second} alt="" />
          <img src={art.lily} alt="" />
          <img src={art.bud} alt="" />
        </span>
      ))}
    </>
  );
}
