import { useState } from 'react';
import { lettersSectionId, newId } from '../../content/normalize';
import type { Site } from '../../storage/useSite';
import { Choice, Field, ImageList, move } from './fields';

/** Кнопка с подтверждением вторым нажатием. */
function Danger({ label, confirmLabel, onConfirm }: { label: string; confirmLabel: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <button className="link link--danger" onBlur={() => setArmed(false)} onClick={() => { if (armed) onConfirm(); setArmed(!armed); }}>
      {armed ? confirmLabel : label}
    </button>
  );
}

export function LettersPanel({ site: { draft, update, letters: progress } }: { site: Site }) {
  const { letters, home } = draft;
  const { items } = letters;
  const [selected, setSelected] = useState(items[0]?.id);
  const index = Math.max(0, items.findIndex((l) => l.id === selected));
  const letter = items[index];
  const read = items.filter((l) => progress.opened.includes(l.id)).length;

  const add = (count: number) => {
    const fresh = Array.from({ length: count }, () => ({ id: `letter-${newId()}`, text: '', imageIds: [] as string[] }));
    update((d) => { d.letters.items.push(...fresh); });
    setSelected(fresh[0].id);
  };

  return (
    <>
      <h3>Письма: {items.length}</h3>
      <p>Выберите конверт по номеру. Точка означает, что в письме есть фото.</p>
      <div className="numbers" role="group" aria-label="Выбор письма">
        {items.map((l, i) => (
          <button key={l.id} aria-pressed={l.id === letter?.id} data-photos={l.imageIds.length > 0} title={l.text.slice(0, 60)} onClick={() => setSelected(l.id)}>{i + 1}</button>
        ))}
      </div>
      {letter && (
        <div key={letter.id}>
          <h3>Письмо № {index + 1}</h3>
          <p>{letter.imageIds.length ? `Текст и фото (${letter.imageIds.length})` : 'Только текст'}</p>
          <Field label="Текст письма" multiline value={letter.text} onChange={(v) => update((d) => { d.letters.items[index].text = v; })} />
          <ImageList label="Фотографии (не обязательно)" ids={letter.imageIds}
            onChange={(change) => update((d) => {
              const target = d.letters.items.find((l) => l.id === letter.id);
              if (target) target.imageIds = change(target.imageIds);
            })} />
          <div className="row">
            <button className="link" disabled={index === 0} onClick={() => update((d) => move(d.letters.items, index, -1))}>Номер меньше</button>
            <button className="link" disabled={index === items.length - 1} onClick={() => update((d) => move(d.letters.items, index, 1))}>Номер больше</button>
            <Danger label="Удалить письмо" confirmLabel="Точно удалить?" onConfirm={() => {
              setSelected(items[index + 1]?.id ?? items[index - 1]?.id);
              update((d) => { d.letters.items.splice(index, 1); });
            }} />
          </div>
        </div>
      )}
      <div className="row">
        <button className="button button--quiet" onClick={() => add(1)}>Добавить письмо</button>
        <button className="button button--quiet" onClick={() => add(25)}>Добавить 25</button>
      </div>

      <h3>Копилка и праздник</h3>
      <Field label="Поздравительная надпись" value={letters.finaleTitle} onChange={(v) => update((d) => { d.letters.finaleTitle = v; })} />
      <Field label="Текст под надписью" multiline value={letters.finaleText} onChange={(v) => update((d) => { d.letters.finaleText = v; })} />
      <p>Прочитано в этом браузере: {read} из {items.length}.</p>
      <Danger label="Сбросить прогресс чтения" confirmLabel="Да, сбросить прогресс" onConfirm={progress.reset} />
      <p>Прогресс сбрасывается сразу, без «Сохранить». Тексты и фото не меняются. Сбросьте после своей проверки, прежде чем отдавать это устройство получателю.</p>

      <h3>Где открываются письма</h3>
      <Choice<string> label="Раздел с конвертами" value={lettersSectionId(draft) ?? ''} options={home.sections.map((s) => [s.id, s.title])}
        onChange={(v) => update((d) => { d.letters.sectionId = v; })} />
      <p>Название и текст раздела показываются над копилкой. Изменить их можно на вкладке «Разделы».</p>
    </>
  );
}
