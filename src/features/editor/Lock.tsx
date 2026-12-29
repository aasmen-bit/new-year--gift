import { useState, type FormEvent } from 'react';
import { newId } from '../../content/normalize';
import type { SiteContent } from '../../content/types';
import { hashPassword } from '../../storage/password';
import type { Site } from '../../storage/useSite';
import './editor.css';

export function Gate({ lock, onOpen, onCancel }: { lock: SiteContent['lock']; onOpen: () => void; onCancel: () => void }) {
  const [value, setValue] = useState('');
  const [wrong, setWrong] = useState(false);
  const locked = !!lock.hash;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!locked || hashPassword(value, lock.salt) === lock.hash) onOpen();
    else setWrong(true);
  };
  return (
    <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title" onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
      <form onSubmit={submit}>
        <h2 id="gate-title">Режим владельца</h2>
        <p>{locked ? 'Редактор закрыт паролем.' : 'В редакторе видны правильные ответы. Если этот подарок для вас, лучше не открывать.'}</p>
        {locked && (
          <>
            <input type="password" aria-label="Пароль редактора" autoFocus value={value} onChange={(e) => { setValue(e.target.value); setWrong(false); }} />
            {wrong && <p className="error" role="alert">Пароль не подходит.</p>}
          </>
        )}
        <div className="row">
          <button type="button" className="button button--quiet" autoFocus={!locked} onClick={onCancel}>Не открывать</button>
          <button type="submit" className="button">Открыть редактор</button>
        </div>
      </form>
    </div>
  );
}

export function LockSettings({ site: { draft, update } }: { site: Site }) {
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const set = () => {
    if (value.length < 4) return setNote('Нужно не меньше 4 символов.');
    const salt = newId();
    update((d) => { d.lock = { salt, hash: hashPassword(value, salt) }; });
    setValue('');
    setNote('Пароль задан. Нажмите «Сохранить».');
  };
  return (
    <>
      <h3>Пароль редактора</h3>
      <p>{draft.lock.hash ? 'Пароль установлен.' : 'Пароль не задан: редактор может открыть любой.'}</p>
      <label className="field"><span>Новый пароль</span>
        <input type="password" autoComplete="new-password" value={value} onChange={(e) => setValue(e.target.value)} />
      </label>
      <div className="row">
        <button className="button button--quiet" onClick={set}>{draft.lock.hash ? 'Сменить пароль' : 'Задать пароль'}</button>
        {draft.lock.hash && <button className="link link--danger" onClick={() => { update((d) => { d.lock = { salt: '', hash: '' }; }); setNote('Пароль убран. Нажмите «Сохранить».'); }}>Убрать пароль</button>}
      </div>
      <p role="status">{note}</p>
      <p>Запомните пароль: восстановить его нельзя. Это защита от случайного входа, а не от специалиста: сервера у сайта нет. Чтобы пароль действовал у получателя, опубликуйте свежий site-content.json.</p>
    </>
  );
}
