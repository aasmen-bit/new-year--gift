import { useState } from 'react';
import type { LineEntry } from '../../content/companion';
import { newId } from '../../content/normalize';

/** Список реплик: включить, изменить, порядок, удалить, добавить. Используется и для аватаров, и для котика. */
export function LineList({ entries, onChange, onPreview, emptyHint }: {
  entries: LineEntry[];
  onChange: (change: (list: LineEntry[]) => LineEntry[]) => void;
  onPreview: (text: string) => void;
  emptyHint?: string;
}) {
  const [fresh, setFresh] = useState('');
  const [confirm, setConfirm] = useState('');
  const patch = (id: string, p: Partial<LineEntry>) => onChange((l) => l.map((e) => (e.id === id ? { ...e, ...p } : e)));
  const swap = (i: number, d: number) => onChange((l) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  const add = () => {
    const text = fresh.trim();
    if (!text) return;
    onChange((l) => [...l, { id: 'l-' + newId(), text, enabled: true }]);
    onPreview(text);
    setFresh('');
  };
  return (
    <>
      {!entries.length && emptyHint && <p>{emptyHint}</p>}
      <ul className="lines">
        {entries.map((e, i) => (
          <li key={e.id} className={e.enabled ? '' : 'lines__off'}>
            <label className="check lines__on">
              <input type="checkbox" checked={e.enabled} onChange={(ev) => patch(e.id, { enabled: ev.target.checked })} aria-label={`Реплика ${i + 1}: включена`} />
            </label>
            <textarea rows={2} value={e.text} aria-label={`Реплика ${i + 1}`} onFocus={() => onPreview(e.text)} onChange={(ev) => { patch(e.id, { text: ev.target.value }); onPreview(ev.target.value); }} />
            <span className="lines__btns">
              <button className="link" disabled={i === 0} onClick={() => swap(i, -1)} aria-label={`Реплика ${i + 1}: выше`}>↑</button>
              <button className="link" disabled={i === entries.length - 1} onClick={() => swap(i, 1)} aria-label={`Реплика ${i + 1}: ниже`}>↓</button>
              <button className="link" onClick={() => onPreview(e.text)}>Показать</button>
              <button className="link link--danger" onBlur={() => setConfirm('')} onClick={() => (confirm === e.id ? onChange((l) => l.filter((x) => x.id !== e.id)) : setConfirm(e.id))}>
                {confirm === e.id ? 'Точно?' : 'Удалить'}
              </button>
            </span>
          </li>
        ))}
      </ul>
      <div className="field">
        <label htmlFor="new-line">Новая реплика</label>
        <textarea id="new-line" rows={2} value={fresh} onChange={(e) => setFresh(e.target.value)} />
        <button className="button button--quiet" disabled={!fresh.trim()} onClick={add}>Добавить реплику</button>
      </div>
    </>
  );
}
