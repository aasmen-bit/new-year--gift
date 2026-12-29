import { useState } from 'react';
import { CELL_COUNT, defaultSurprise, HEART_CELLS, SIZE_DEFAULT, SIZE_MAX, SIZE_MIN, SURPRISE_FONTS, type SurpriseAlign, type SurpriseFont } from '../../content/surprise';
import type { Site } from '../../storage/useSite';
import { CELL_ASPECT, CellPhoto, Heart } from '../surprise/Heart';
import { forgetThumb } from '../surprise/thumbs';
import { Choice, Field, FileButton, Range } from './fields';

/** «Сюрприз»: фотографии в ячейках сердца, заголовок над ним, письмо под ним и настройки показа. */
export function SurprisePanel({ site: { draft, update } }: { site: Site }) {
  const s = draft.surprise;
  const [sel, setSel] = useState(1);
  const [confirmAll, setConfirmAll] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [note, setNote] = useState('');
  const photo = s.photos[String(sel)];
  const filled = Object.keys(s.photos).length;

  const pick = (n: number) => {
    setSel(Math.min(CELL_COUNT, Math.max(1, Math.round(n) || 1)));
    setConfirmDel(false);
    setNote('');
  };
  const setPhoto = (patch: Partial<NonNullable<typeof photo>>) => update((d) => { const p = d.surprise.photos[String(sel)]; if (p) Object.assign(p, patch); });
  const put = (cell: number, assetId: string) =>
    update((d) => {
      const prev = d.surprise.photos[String(cell)];
      if (prev?.assetId) forgetThumb(prev.assetId);
      // при замене фотографии размер рамки остаётся прежним
      d.surprise.photos[String(cell)] = { assetId, zoom: 1, x: 50, y: 50, ...(prev?.w ? { w: prev.w } : {}), ...(prev?.h ? { h: prev.h } : {}) };
    });
  /** Размер хранится только пока он отличается от исходного (100%). */
  const setSize = (axis: 'w' | 'h', v: number) =>
    update((d) => {
      const p = d.surprise.photos[String(sel)];
      if (!p) return;
      if (Math.round(v) === SIZE_DEFAULT) delete p[axis];
      else p[axis] = Math.round(v);
    });
  const resetSize = () => update((d) => { const p = d.surprise.photos[String(sel)]; if (p) { delete p.w; delete p.h; } });
  const sw = photo?.w ?? SIZE_DEFAULT;
  const sh = photo?.h ?? SIZE_DEFAULT;
  const remove = () => {
    if (photo) forgetThumb(photo.assetId);
    update((d) => { delete d.surprise.photos[String(sel)]; });
    setConfirmDel(false);
  };
  const t = s.title;

  return (
    <>
      <p>Сердце состоит из {CELL_COUNT} отдельных рамок. У каждой есть постоянный номер: фотография, загруженная в ячейку № 12, всегда остаётся в ячейке № 12. Ничего не подставляется и не перемешивается само.</p>

      <h3>Ячейки: заполнено {filled} из {CELL_COUNT}</h3>
      <div className="spe-map" aria-label="Карта ячеек: выберите ячейку">
        <Heart photos={s.photos} display={{ ...s.display, tilt: false, showEmpty: true, gap: 3 }} selected={sel} onPick={pick} forceEmpty />
      </div>
      <p className="spe-legend"><span className="spe-dot spe-dot--on" /> есть фотография · <span className="spe-dot" /> пустая · оранжевая рамка — выбранная</p>
      <label className="field">
        <span>Номер ячейки (1–{CELL_COUNT})</span>
        <input type="number" min={1} max={CELL_COUNT} value={sel} onChange={(e) => pick(Number(e.target.value))} />
      </label>

      <h3>Ячейка № {sel}: {photo ? 'есть фотография' : 'пустая'}</h3>
      <div className="row spe-cell">
        <div className="spe-frame" style={{ aspectRatio: String(CELL_ASPECT) }}>
          <span className="spe-frame__in">{photo ? <CellPhoto photo={photo} /> : <i>пусто</i>}</span>
        </div>
        <div className="spe-cell__btns">
          <FileButton label={photo ? 'Заменить фотографию' : 'Загрузить фотографию'} onFile={(id) => { put(sel, id); setNote(''); }} />
          {photo && (
            <button className="link link--danger" onBlur={() => setConfirmDel(false)} onClick={() => (confirmDel ? remove() : setConfirmDel(true))}>
              {confirmDel ? 'Точно удалить?' : 'Удалить фотографию'}
            </button>
          )}
        </div>
      </div>
      {photo ? (
        <>
          <Range label={`Масштаб: ×${photo.zoom.toFixed(1)}`} min={1} max={3} step={0.1} value={photo.zoom} onChange={(v) => setPhoto({ zoom: v })} />
          <Range label="Кадр влево и вправо" min={0} max={100} step={1} value={photo.x} onChange={(v) => setPhoto({ x: v })} />
          <Range label="Кадр вверх и вниз" min={0} max={100} step={1} value={photo.y} onChange={(v) => setPhoto({ y: v })} />
          <button className="link" onClick={() => setPhoto({ zoom: 1, x: 50, y: 50 })}>Сбросить кадрирование</button>

          <h4 className="spe-h4">Размер рамки № {sel}</h4>
          <p className="spe-hint">100% — исходный размер из дизайна сердца. Меняется только эта фотография; рамка растёт и сжимается от центра своей ячейки, остальные не сдвигаются.</p>
          <div className="spe-size" aria-label="Предпросмотр размера рамки">
            <div className="spe-size__slot" style={{ aspectRatio: String(CELL_ASPECT) }}>
              <span className="spe-size__orig" aria-hidden="true" />
              <div className="spe-size__frame" style={{ width: `${sw / SIZE_MAX * 100}%`, height: `${sh / SIZE_MAX * 100}%` }}>
                <span className="spe-frame__in"><CellPhoto photo={photo} /></span>
              </div>
            </div>
            <p className="spe-size__cap">пунктир — исходный размер ячейки</p>
          </div>
          <Range label={`Ширина: ${sw}%`} min={SIZE_MIN} max={SIZE_MAX} step={1} value={sw} onChange={(v) => setSize('w', v)} />
          <Range label={`Высота: ${sh}%`} min={SIZE_MIN} max={SIZE_MAX} step={1} value={sh} onChange={(v) => setSize('h', v)} />
          <p className="spe-values" role="status">Сейчас: ширина {sw}%, высота {sh}%{sw === SIZE_DEFAULT && sh === SIZE_DEFAULT ? ' (исходный размер)' : ''}</p>
          <button className="link" disabled={sw === SIZE_DEFAULT && sh === SIZE_DEFAULT} onClick={resetSize}>Вернуть исходный размер</button>
        </>
      ) : (
        <p>Загрузите фотографию: она появится только в этой ячейке. Рамка обрезает снимок по центру, не растягивая его; масштаб и положение настраиваются после загрузки.</p>
      )}
      <div className="row">
        <button className="button button--quiet" disabled={sel <= 1} onClick={() => pick(sel - 1)}>← № {sel - 1}</button>
        <button className="button button--quiet" disabled={sel >= CELL_COUNT} onClick={() => pick(sel + 1)}>№ {sel + 1} →</button>
      </div>

      <h3>Загрузить сразу много</h3>
      <p>Файлы по очереди занимают свободные ячейки по возрастанию номеров (с № {HEART_CELLS.find((c) => !s.photos[String(c.id)])?.id ?? '—'}). Уже заполненные ячейки не трогаются.</p>
      <div className="row">
        <FileButton label="Добавить в свободные ячейки" multiple onFile={(id) => {
          let placed = true;
          update((d) => {
            const free = HEART_CELLS.find((c) => !d.surprise.photos[String(c.id)]);
            if (free) d.surprise.photos[String(free.id)] = { assetId: id, zoom: 1, x: 50, y: 50 };
            else placed = false;
          });
          queueMicrotask(() => !placed && setNote('Свободных ячеек больше нет: лишние файлы не добавлены.'));
        }} />
        <button className="link link--danger" onBlur={() => setConfirmAll(false)} onClick={() => {
          if (!confirmAll) return setConfirmAll(true);
          Object.values(s.photos).forEach((p) => forgetThumb(p.assetId));
          update((d) => { d.surprise.photos = {}; });
          setConfirmAll(false);
        }} disabled={!filled}>{confirmAll ? 'Точно очистить все ячейки?' : 'Очистить все ячейки'}</button>
      </div>
      {note && <p role="status">{note}</p>}

      <h3>Заголовок над сердцем</h3>
      <Field label="Текст" value={t.text} onChange={(v) => update((d) => { d.surprise.title.text = v; })} />
      <Choice<SurpriseFont> label="Шрифт" value={t.font} options={SURPRISE_FONTS.map((f) => [f.id, f.label])} onChange={(v) => update((d) => { d.surprise.title.font = v; })} />
      <Range label={`Размер: ×${t.size.toFixed(1)}`} min={0.6} max={1.8} step={0.1} value={t.size} onChange={(v) => update((d) => { d.surprise.title.size = v; })} />
      <label className="field">
        <span>Цвет</span>
        <input type="color" value={t.color} onChange={(e) => update((d) => { d.surprise.title.color = e.target.value; })} />
      </label>
      <Choice<SurpriseAlign> label="Выравнивание" value={t.align} options={[['left', 'По левому краю'], ['center', 'По центру'], ['right', 'По правому краю']]} onChange={(v) => update((d) => { d.surprise.title.align = v; })} />
      <p className="spe-sample" style={{ color: t.color, textAlign: t.align, fontFamily: (SURPRISE_FONTS.find((f) => f.id === t.font) ?? SURPRISE_FONTS[0]).css, fontSize: `${1.7 * t.size}rem` }}>{t.text || 'Заголовок'}</p>

      <h3>Письмо под сердцем</h3>
      <p>Это отдельное письмо: оно не входит в коллекцию писем и не влияет на то, сколько писем прочитано. Нажмите «Сюрприз» вверху, чтобы открыть его и посмотреть результат.</p>
      <Field label="Заголовок письма" value={s.letter.title} onChange={(v) => update((d) => { d.surprise.letter.title = v; })} />
      <div className="field">
        <label htmlFor="sp-letter-text">Текст письма</label>
        <textarea id="sp-letter-text" rows={10} value={s.letter.text} onChange={(e) => update((d) => { d.surprise.letter.text = e.target.value; })} />
      </div>

      <h3>Показ</h3>
      <label className="check"><input type="checkbox" checked={s.display.tilt} onChange={(e) => update((d) => { d.surprise.display.tilt = e.target.checked; })} />Рамки слегка наклонены</label>
      <label className="check"><input type="checkbox" checked={s.display.showEmpty} onChange={(e) => update((d) => { d.surprise.display.showEmpty = e.target.checked; })} />Показывать пустые рамки посетителю</label>
      <label className="check"><input type="checkbox" checked={s.display.showNumbers} onChange={(e) => update((d) => { d.surprise.display.showNumbers = e.target.checked; })} />Номера в пустых рамках</label>
      <label className="check"><input type="checkbox" checked={s.display.hint} onChange={(e) => update((d) => { d.surprise.display.hint = e.target.checked; })} />Подсказка под сердцем</label>
      <Range label={`Зазор между рамками: ${s.display.gap}%`} min={0} max={10} step={0.5} value={s.display.gap} onChange={(v) => update((d) => { d.surprise.display.gap = v; })} />
      <button className="link" onClick={() => update((d) => { d.surprise.title = { ...defaultSurprise.title }; d.surprise.letter = { ...defaultSurprise.letter }; d.surprise.display = { ...defaultSurprise.display }; })}>Вернуть исходные заголовок, письмо и показ (фотографии останутся)</button>
    </>
  );
}
