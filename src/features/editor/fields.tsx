import { useId, useState, type ReactNode } from 'react';
import { storeImage, useAssetUrl } from '../../storage/assets';

export function Field({ label, value, onChange, multiline }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea id={id} rows={4} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

export function Range({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type="range" value={value} min={min} max={max} step={step} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
}

export function FileButton({ label, onFile, multiple }: { label: string; onFile: (id: string, file: File) => void; multiple?: boolean }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <>
      <label className="button button--quiet file">
        {busy ? 'Загружаю…' : label}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple={multiple}
          onChange={async (e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            if (!files.length) return;
            setBusy(true);
            setError('');
            for (const file of files)
              try {
                onFile(await storeImage(file), file);
              } catch (err) {
                setError((err as Error).message);
              }
            setBusy(false);
          }}
        />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

function Thumb({ id }: { id: string }) {
  const url = useAssetUrl(id);
  return url ? <img className="thumb" src={url} alt="Загруженное изображение" /> : null;
}

export function ImageField({ label, value, onChange }: { label: string; value: string | null; onChange: (id: string | null) => void }) {
  return (
    <div className="field">
      <span>{label}</span>
      <div className="row">
        {value && <Thumb id={value} />}
        <FileButton label={value ? 'Заменить' : 'Загрузить'} onFile={onChange} />
        {value && <button className="link" onClick={() => onChange(null)}>Удалить</button>}
      </div>
    </div>
  );
}

export function ImageList({ label, ids, onChange, replaceable }: { label: string; ids: string[]; onChange: (change: (ids: string[]) => string[]) => void; replaceable?: boolean }) {
  // Изменения передаются функцией: при загрузке нескольких файлов ни один не теряется.
  const swap = (i: number, d: number) => onChange((list) => { const next = [...list]; move(next, i, d); return next; });
  return (
    <div className="field">
      <span>{label}</span>
      <div className="row">
        {ids.map((id, i) => (
          <span key={id} className="photo-item">
            <Thumb id={id} />
            <span className="row">
              <button className="link" aria-label={`Фото ${i + 1}: раньше`} disabled={i === 0} onClick={() => swap(i, -1)}>←</button>
              <button className="link" aria-label={`Фото ${i + 1}: позже`} disabled={i === ids.length - 1} onClick={() => swap(i, 1)}>→</button>
              <button className="link link--danger" onClick={() => onChange((list) => list.filter((x) => x !== id))}>Убрать</button>
            </span>
            {replaceable && <FileButton label="Заменить" onFile={(fresh) => onChange((list) => list.map((x) => (x === id ? fresh : x)))} />}
          </span>
        ))}
        <FileButton label="Добавить картинку" multiple onFile={(id) => onChange((list) => [...list, id])} />
      </div>
    </div>
  );
}

export function Item({ title, index, count, onMove, onRemove, children }: {
  title: string; index: number; count: number; onMove: (d: -1 | 1) => void; onRemove?: () => void; children: ReactNode;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <details className="item">
      <summary>{title || 'Без названия'}</summary>
      {children}
      <div className="row">
        <button className="link" disabled={index === 0} onClick={() => onMove(-1)}>Выше</button>
        <button className="link" disabled={index === count - 1} onClick={() => onMove(1)}>Ниже</button>
        {onRemove && (
          <button className="link link--danger" onClick={() => (confirm ? onRemove() : setConfirm(true))} onBlur={() => setConfirm(false)}>
            {confirm ? 'Точно удалить?' : 'Удалить'}
          </button>
        )}
      </div>
    </details>
  );
}

export const move = <T,>(list: T[], i: number, d: number) => {
  [list[i], list[i + d]] = [list[i + d], list[i]];
};
