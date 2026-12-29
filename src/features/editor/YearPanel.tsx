import { useState } from 'react';
import { newId, yearSectionId } from '../../content/normalize';
import { bySeason, formatDate, seasonOf, SEASONS } from '../../content/season';
import type { YearEvent } from '../../content/types';
import type { Site } from '../../storage/useSite';
import { SLOTS } from '../tree/Tree';
import { Choice, Field, ImageList } from './fields';

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export function YearPanel({ site: { draft, update } }: { site: Site }) {
  const { events } = draft.year;
  const [selected, setSelected] = useState<string | undefined>();
  const [confirm, setConfirm] = useState(false);
  const groups = bySeason(events);
  const event = events.find((e) => e.id === selected) ?? groups.flatMap((g) => g.events)[0];
  const sectionId = yearSectionId(draft);
  const hasToy = draft.home.toys.some((t) => t.visible && t.sectionId === sectionId);

  const edit = (id: string, change: (e: YearEvent) => void) =>
    update((d) => {
      const target = d.year.events.find((e) => e.id === id);
      if (target) change(target);
    });

  const add = () => {
    const id = `event-${newId()}`;
    update((d) => { d.year.events.push({ id, title: 'Новое событие', date: today(), time: '', text: '', imageIds: [], season: 'auto' }); });
    setSelected(id);
    setConfirm(false);
  };

  return (
    <>
      <h3>События: {events.length}</h3>
      <button className="button button--quiet" onClick={add}>Добавить событие</button>
      {groups.filter((g) => g.events.length).map((g) => (
        <div key={g.id}>
          <h3>{g.title}</h3>
          <ul className="events">
            {g.events.map((e) => (
              <li key={e.id}>
                <button aria-pressed={e.id === event?.id} onClick={() => { setSelected(e.id); setConfirm(false); }}>
                  {e.title || 'Без названия'}<small>{formatDate(e.date)}</small>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {event && (
        <div key={event.id}>
          <h3>Выбранное событие</h3>
          <Field label="Название события" value={event.title} onChange={(v) => edit(event.id, (e) => { e.title = v; })} />
          <label className="field"><span>Дата</span>
            <input type="date" value={event.date} onChange={(x) => { const v = x.target.value; setSelected(event.id); edit(event.id, (e) => { e.date = v; }); }} />
          </label>
          <label className="field"><span>Время (не обязательно)</span>
            <input type="time" value={event.time} onChange={(x) => { const v = x.target.value; setSelected(event.id); edit(event.id, (e) => { e.time = v; }); }} />
          </label>
          <Choice<YearEvent['season']> label="Сезон" value={event.season}
            options={[['auto', `По дате (${SEASONS.find((s) => s.id === seasonOf({ date: event.date, season: 'auto' }))!.title.toLowerCase()})`], ...SEASONS.map((s) => [s.id, s.title] as [YearEvent['season'], string])]}
            onChange={(v) => { setSelected(event.id); edit(event.id, (e) => { e.season = v; }); }} />
          <Field label="Описание и воспоминание" multiline value={event.text} onChange={(v) => edit(event.id, (e) => { e.text = v; })} />
          <ImageList replaceable label="Фотографии" ids={event.imageIds} onChange={(change) => edit(event.id, (e) => { e.imageIds = change(e.imageIds); })} />
          <button className="link link--danger" onBlur={() => setConfirm(false)} onClick={() => {
            if (confirm) {
              setSelected(undefined);
              update((d) => { d.year.events = d.year.events.filter((e) => e.id !== event.id); });
            }
            setConfirm(!confirm);
          }}>{confirm ? 'Точно удалить?' : 'Удалить событие'}</button>
        </div>
      )}

      <h3>Где открывается хронология</h3>
      <Choice<string> label="Раздел с хронологией" value={sectionId ?? ''}
        options={[...(sectionId ? [] : [['', 'Не выбран'] as [string, string]]), ...draft.home.sections.map((s) => [s.id, s.title] as [string, string])]}
        onChange={(v) => update((d) => { d.year.sectionId = v; })} />
      <p>Название и текст раздела меняются на вкладке «Разделы».</p>
      {!hasToy && (
        <>
          <p className="error">На ёлке нет игрушки, открывающей «Наш год».</p>
          <button className="button button--quiet" disabled={draft.home.toys.length >= SLOTS.length} onClick={() => update((d) => {
            let id = yearSectionId(d);
            if (!id) {
              id = newId();
              d.home.sections.push({ id, title: 'Наш год', text: '', imageIds: [] });
              d.year.sectionId = id;
            }
            d.home.toys.push({ id: newId(), name: 'Наш год', shape: 'star', color: '#f2c879', imageId: null, sectionId: id, visible: true });
          })}>Добавить игрушку «Наш год»</button>
        </>
      )}
    </>
  );
}
