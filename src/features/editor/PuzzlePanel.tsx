import { newId } from '../../content/normalize';
import type { PuzzlePhoto } from '../../content/types';
import { usePhotoSource } from '../puzzle/image';
import type { Site } from '../../storage/useSite';
import { Field, FileButton, Item, move, Range } from './fields';

function Square({ photo }: { photo: PuzzlePhoto }) {
  const src = usePhotoSource(photo);
  return (
    <span className="pzed-square" aria-hidden="true">
      {src && <img src={src} alt="" style={{ objectPosition: `${photo.x}% ${photo.y}%` }} />}
    </span>
  );
}

const nameFrom = (file: File) => file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 60);

/** «Головоломка»: фотографии для пятнашек. Квадрат и плитки 3×3, 4×4, 5×5 сайт делает сам. */
export function PuzzlePanel({ site: { draft, update } }: { site: Site }) {
  const photos = draft.puzzle.photos;
  const set = (i: number, patch: Partial<PuzzlePhoto>) => update((d) => { Object.assign(d.puzzle.photos[i], patch); });
  return (
    <>
      <p>Загрузите обычные фотографии. Сайт сам обрежет каждую до квадрата (не растягивая) и нарежет на плитки для всех трёх уровней: 3×3, 4×4 и 5×5.</p>
      <p>Заголовок и приветствие страницы меняются на вкладке «Разделы».</p>
      <h3>Поздравление после сборки</h3>
      <Field label="Надпись" value={draft.puzzle.winTitle} onChange={(v) => update((d) => { d.puzzle.winTitle = v; })} />
      <Field label="Текст под надписью" value={draft.puzzle.winText} onChange={(v) => update((d) => { d.puzzle.winText = v; })} />
      <p>Слова самого аватара меняются на вкладке «Реплики аватаров», ситуация «Успешное завершение головоломки».</p>
      <h3>Фотографии ({photos.filter((p) => p.enabled).length} из {photos.length} включено)</h3>
      {photos.map((p, i) => (
        <Item key={p.id} title={`${p.enabled ? '' : '(выключена) '}${p.title}`} index={i} count={photos.length}
          onMove={(dir) => update((d) => move(d.puzzle.photos, i, dir))}
          onRemove={() => update((d) => { d.puzzle.photos.splice(i, 1); })}>
          <div className="row"><Square photo={p} /><span>Так фотография будет обрезана до квадрата.</span></div>
          <label className="field"><span>Название</span><input value={p.title} onChange={(e) => set(i, { title: e.target.value })} /></label>
          <label className="check">
            <input type="checkbox" checked={p.enabled} onChange={(e) => set(i, { enabled: e.target.checked })} />
            Показывать в галерее
          </label>
          <Range label="Кадр влево и вправо" min={0} max={100} step={1} value={p.x} onChange={(v) => set(i, { x: v })} />
          <Range label="Кадр вверх и вниз" min={0} max={100} step={1} value={p.y} onChange={(v) => set(i, { y: v })} />
          <div className="row">
            <FileButton label="Заменить фотографию" onFile={(id) => set(i, { assetId: id, builtin: '', x: 50, y: 50 })} />
          </div>
        </Item>
      ))}
      {!photos.length && <p>Фотографий нет: посетитель увидит «Фотографии скоро появятся».</p>}
      <div className="row">
        <FileButton label="Добавить фотографии" multiple onFile={(id, file) => update((d) => {
          d.puzzle.photos.push({ id: 'p-' + newId(), title: nameFrom(file) || 'Новая фотография', assetId: id, builtin: '', enabled: true, x: 50, y: 50 });
        })} />
      </div>
    </>
  );
}
