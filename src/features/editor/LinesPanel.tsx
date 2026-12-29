import { useState } from 'react';
import { EVENTS, LINE_CATEGORIES } from '../../content/companion';
import { newId } from '../../content/normalize';
import type { Site } from '../../storage/useSite';
import { useRoster } from '../avatar/roster';
import { counts, editEntries, effectiveEntries, resetEntries, isBuiltin } from '../companion/lineSets';
import { Choice, Field } from './fields';
import { LineList } from './LineList';

/**
 * «Реплики аватаров»: для каждого персонажа отдельно — все ситуации (встроенные и свои), реплики каждой,
 * включение, порядок, предпросмотр. Данные: content/companion.ts, выбор реплики: features/companion/Companion.tsx.
 */
export function LinesPanel({ site: { draft, update } }: { site: Site }) {
  const c = draft.companion;
  const { all: characters, find: findCharacter } = useRoster();
  const [charId, setCharId] = useState(characters[0].id);
  const [sit, setSit] = useState<string>(LINE_CATEGORIES[0].id);
  const [preview, setPreview] = useState('');
  const [confirmSit, setConfirmSit] = useState(false);
  const char = findCharacter(charId)!;
  const custom = c.situations.find((s) => s.id === sit);
  const builtin = LINE_CATEGORIES.find((x) => x.id === sit);
  const { entries, source } = effectiveEntries(c, charId, sit);
  const idx = custom ? c.situations.indexOf(custom) : -1;
  const ev = EVENTS.find((e) => e.id === custom?.event);

  const patchSit = (p: Partial<NonNullable<typeof custom>>) => update((d) => { Object.assign(d.companion.situations[idx], p); });
  const addSit = () => {
    const id = 's-' + newId();
    update((d) => { d.companion.situations.push({ id, name: 'Новая ситуация', description: '', event: '', param: '' }); });
    setSit(id);
    setPreview('');
  };
  const removeSit = () => {
    update((d) => {
      d.companion.situations.splice(idx, 1);
      for (const cid of Object.keys(d.companion.sets)) {
        delete d.companion.sets[cid][sit];
        if (!Object.keys(d.companion.sets[cid]).length) delete d.companion.sets[cid];
      }
    });
    setSit(LINE_CATEGORIES[0].id);
    setConfirmSit(false);
  };
  const sections = draft.home.sections;

  const row = (id: string, label: string, own: boolean) => {
    const [on, all] = counts(c, charId, id);
    return (
      <li key={id}>
        <button aria-pressed={sit === id} onClick={() => { setSit(id); setPreview(''); setConfirmSit(false); }}>
          {own && '★ '}{label || 'Без названия'}
          <small>{all ? `включено ${on} из ${all}` : own ? 'реплик нет: говорит «Общие реплики»' : 'реплик нет'}</small>
        </button>
      </li>
    );
  };

  return (
    <>
      <p>У каждого персонажа свои реплики: правка одного не влияет на других. Реплики можно менять, выключать, переставлять и добавлять. Помощник выбирает случайную включённую реплику и старается не повторяться.</p>
      <Choice<string> label="Персонаж" value={charId} options={characters.map((x) => [x.id, x.name])} onChange={(v) => { setCharId(v); setPreview(''); }} />

      <h3>Ситуации</h3>
      <ul className="events">
        {LINE_CATEGORIES.map((x) => row(x.id, x.label, false))}
        {c.situations.map((s) => row(s.id, s.name, true))}
      </ul>
      <button className="button button--quiet" onClick={addSit}>Создать свою ситуацию</button>

      <h3>{custom ? custom.name || 'Без названия' : builtin?.label}</h3>
      {builtin?.hint && <p>{builtin.hint}</p>}
      {custom && (
        <>
          <Field label="Название ситуации" value={custom.name} onChange={(v) => patchSit({ name: v })} />
          <Field label="Описание (для себя)" multiline value={custom.description} onChange={(v) => patchSit({ description: v })} />
          <Choice<string> label="Когда срабатывает" value={custom.event} options={EVENTS.map((e) => [e.id, e.label])} onChange={(v) => patchSit({ event: v, param: '' })} />
          {ev && 'param' in ev && ev.param === 'letter' && <Field label="Номер письма (пусто — любое)" value={custom.param} onChange={(v) => patchSit({ param: v.replace(/\D/g, '') })} />}
          {ev && 'param' in ev && ev.param === 'section' && (
            <Choice<string> label="Раздел" value={custom.param} options={[['', 'Любой раздел'], ...sections.map((s) => [s.id, s.title] as [string, string])]} onChange={(v) => patchSit({ param: v })} />
          )}
          {ev && 'param' in ev && ev.param === 'text' && <Field label="Имя события (его подаёт код: companionBus.emit)" value={custom.param} onChange={(v) => patchSit({ param: v })} />}
          <p>Событие срабатывает не чаще, чем помощник вообще появляется (раз в 30 секунд), и не мешает, пока открыто письмо или окно. Без привязки к событию ситуация остаётся заготовкой.</p>
        </>
      )}
      <h3>Реплики: {char.name}</h3>
      {source === 'default' && <p>Сейчас используются исходные реплики. Любая правка превратит их в ваши собственные, их можно будет менять и выключать.</p>}
      <LineList
        entries={entries}
        onPreview={setPreview}
        onChange={(change) => update((d) => editEntries(d.companion, charId, sit, change))}
        emptyHint={custom ? 'Реплик пока нет. Если добавить их, помощник скажет их в этой ситуации; без них скажет обычную «Общую» реплику.' : undefined}
      />
      <p>{isBuiltin(sit) ? 'Если удалить все реплики, вернутся исходные. Чтобы помощник молчал в этой ситуации, выключите их.' : 'Если выключить все реплики, помощник в этой ситуации промолчит.'}</p>
      <h3>Как это выглядит</h3>
      <div className="lp-preview" data-char={charId}>
        <img src={char.frames.stand} alt="" />
        <p className="lp-bubble" role="status">{preview.trim() ? preview.replace('{list}', '«Письма», «Фотографии»') : 'Выберите реплику, чтобы посмотреть'}</p>
      </div>
      {(source === 'own' || source === 'legacy') && <button className="link" onClick={() => update((d) => resetEntries(d.companion, charId, sit))}>{isBuiltin(sit) ? 'Вернуть исходные реплики' : 'Удалить все реплики этого персонажа'}</button>}
      {custom && (
        <div>
          <button className="link link--danger" onBlur={() => setConfirmSit(false)} onClick={() => (confirmSit ? removeSit() : setConfirmSit(true))}>
            {confirmSit ? 'Точно удалить ситуацию со всеми репликами?' : 'Удалить ситуацию'}
          </button>
        </div>
      )}
    </>
  );
}
