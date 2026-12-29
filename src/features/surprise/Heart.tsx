import { type CSSProperties } from 'react';
import { HEART_CELLS, HEART_COLS, HEART_ROWS, SIZE_DEFAULT, type SurpriseDisplay, type SurprisePhoto } from '../../content/surprise';
import { useThumb } from './thumbs';

/** Соотношение сторон одной рамки (ширина / высота). От него зависят пропорции всего сердца. */
export const CELL_ASPECT = 0.92;
export const HEART_ASPECT = (HEART_COLS * CELL_ASPECT) / HEART_ROWS.length;

/** Лёгкий постоянный наклон: зависит только от номера ячейки, поэтому при перезагрузке ничего не «прыгает». */
export const tiltOf = (id: number) => ((id * 37) % 9) - 4;

/** Фотография в рамке с кадрированием: масштаб и точка кадра. Один и тот же вид у страницы и у предпросмотра в редакторе. */
export function CellPhoto({ photo }: { photo: SurprisePhoto }) {
  const url = useThumb(photo.assetId);
  if (!url) return <span className="sp-wait" aria-hidden="true" />;
  const style = { objectPosition: `${photo.x}% ${photo.y}%`, transformOrigin: `${photo.x}% ${photo.y}%`, transform: photo.zoom > 1 ? `scale(${photo.zoom})` : undefined } as CSSProperties;
  return <img src={url} alt="" draggable={false} style={style} />;
}

interface Props {
  photos: Record<string, SurprisePhoto>;
  display: SurpriseDisplay;
  /** Нажата рамка с фотографией. */
  onOpen?: (id: number, el: HTMLElement) => void;
  /** Редактор: рамка выбрана / можно выбирать. */
  selected?: number;
  onPick?: (id: number) => void;
  /** Редактор: всегда показывать номера и пустые рамки. */
  forceEmpty?: boolean;
}

/** Сердце: каждая рамка — отдельный элемент со своим постоянным id (номером). */
export function Heart({ photos, display, onOpen, selected, onPick, forceEmpty }: Props) {
  const style = { '--cols': HEART_COLS, '--rows': HEART_ROWS.length, '--aspect': HEART_ASPECT, '--gap': `${display.gap}%`, '--cell': CELL_ASPECT } as CSSProperties;
  return (
    <div className="sp-heart" style={style} role="list" aria-label="Сердце из фотографий">
      {HEART_CELLS.map(({ id, row, col }) => {
        const photo = photos[String(id)];
        if (!photo && !display.showEmpty && !forceEmpty) return null;
        const rot = display.tilt ? tiltOf(id) * 0.55 : 0;
        const slot = { gridRow: row + 1, gridColumn: col + 1, '--rot': `${rot}deg`, '--row': row, '--col': col } as CSSProperties;
        // свой размер есть только у ячеек, где он менялся вручную; у остальных ничего не добавляется
        const w = photo?.w ?? SIZE_DEFAULT;
        const h = photo?.h ?? SIZE_DEFAULT;
        const sized = w !== SIZE_DEFAULT || h !== SIZE_DEFAULT;
        if (sized) Object.assign(slot, { '--sw': w / 100, '--sh': h / 100 });
        const cls = `sp-cell ${photo ? 'is-filled' : 'is-empty'} ${sized ? 'is-sized' : ''} ${selected === id ? 'is-selected' : ''}`;
        const number = (display.showNumbers || forceEmpty) && !photo ? <b className="sp-num">{id}</b> : null;
        const inner = (
          <>
            <span className="sp-cell__photo">{photo ? <CellPhoto photo={photo} /> : number}</span>
            {forceEmpty && photo && <b className="sp-num sp-num--on">{id}</b>}
          </>
        );
        return (
          <div key={id} className={`sp-slot ${sized ? 'sp-slot--sized' : ''}`} style={slot} role="listitem" data-cell={id}>
            {onPick ? (
              <button type="button" className={cls} aria-pressed={selected === id} aria-label={`Ячейка № ${id}${photo ? ', есть фотография' : ', пустая'}`} onClick={() => onPick(id)}>
                {inner}
              </button>
            ) : photo && onOpen ? (
              <button type="button" className={cls} aria-label={`Фотография № ${id}: открыть`} onClick={(e) => onOpen(id, e.currentTarget)}>
                {inner}
              </button>
            ) : (
              <div className={cls} aria-hidden={photo ? undefined : true}>{inner}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
