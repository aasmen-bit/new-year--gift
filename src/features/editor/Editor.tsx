import { useRef, useState } from 'react';
import { makeBackup } from '../../storage/backup';
import type { Site } from '../../storage/useSite';
import { CatPanel, FlowersPanel, IntroPanel, SectionsPanel, TreePanel } from './panels';
import { LettersPanel } from './LettersPanel';
import { YearPanel } from './YearPanel';
import { CompanionPanel } from './CompanionPanel';
import { LinesPanel } from './LinesPanel';
import { SleeperPanel } from './SleeperPanel';
import { PuzzlePanel } from './PuzzlePanel';
import { SurprisePanel } from './SurprisePanel';
import { AvatarsPanel } from './AvatarsPanel';
import { LockSettings } from './Lock';
import './editor.css';

export type PreviewScreen = 'intro' | 'success' | 'flowers' | 'home' | 'letters' | 'year' | 'puzzle' | 'surprise' | 'avatar';

const tabs = {
  intro: ['Вступление', IntroPanel], cat: ['Котик', CatPanel], tree: ['Ёлка', TreePanel],
  sections: ['Разделы', SectionsPanel], letters: ['Письма', LettersPanel], year: ['Наш год', YearPanel], puzzle: ['Головоломка', PuzzlePanel], surprise: ['Сюрприз', SurprisePanel], avatars: ['Аватары', AvatarsPanel], companion: ['Помощники', CompanionPanel], lines: ['Реплики аватаров', LinesPanel], sleeper: ['Реплики котика', SleeperPanel], flowers: ['Цветы', FlowersPanel], general: ['Общее', null],
} as const;

const STATUS = {
  clean: 'Изменений нет', dirty: 'Есть несохранённые изменения', saving: 'Сохраняю…',
  saved: 'Сохранено в этом браузере', error: 'Не сохранилось: проверьте место в браузере',
};

function General({ site }: { site: Site }) {
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  async function download() {
    const url = URL.createObjectURL(await makeBackup(site.draft, { opened: site.letters.opened, order: site.letters.order }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'site-content.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNote('Файл site-content.json скачан.');
  }
  return (
    <>
      <h3>Резервная копия</h3>
      <p>В файле лежат тексты, настройки, правильные ответы и все загруженные картинки. Не показывайте его получателю подарка.</p>
      <div className="row">
        <button className="button button--quiet" onClick={download}>Экспортировать</button>
        <button className="button button--quiet" onClick={() => file.current?.click()}>Импортировать</button>
        <input ref={file} hidden type="file" accept="application/json,.json" onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            await site.importBackup(f);
            setNote('Копия загружена. Посмотрите результат и нажмите «Сохранить».');
          } catch (err) {
            setNote((err as Error).message);
          }
        }} />
      </div>
      <p role="status">{note}</p>
      <h3>Кнопка редактора</h3>
      <label className="check">
        <input type="checkbox" checked={site.draft.showEditorButton} onChange={(e) => site.update((d) => { d.showEditorButton = e.target.checked; })} />
        Показывать кнопку посетителям
      </label>
      <p>Если скрыть, редактор открывается по адресу с <code>#edit</code> в конце.</p>
      <LockSettings site={site} />
      <h3>Что важно знать</h3>
      <p>Изменения хранятся только в этом браузере на этом устройстве. На другом телефоне или компьютере их не будет: сервера и синхронизации пока нет. Очистка данных сайта удалит их, поэтому делайте экспорт.</p>
      <h3>Начать заново</h3>
      <button className="link link--danger" onClick={() => { if (confirm) site.restoreDefaults(); setConfirm(!confirm); }}>
        {confirm ? 'Да, вернуть исходное содержимое' : 'Восстановить исходное содержимое'}
      </button>
      <p>Замена произойдёт только после кнопки «Сохранить».</p>
    </>
  );
}

export function Editor({ site, screen, onScreen, onClose }: { site: Site; screen: PreviewScreen; onScreen: (s: PreviewScreen) => void; onClose: () => void }) {
  const [tab, setTab] = useState<keyof typeof tabs>('intro');
  const [peek, setPeek] = useState(false);
  const Panel = tabs[tab][1];
  return (
    <aside className={`editor ${peek ? 'editor--peek' : ''}`} aria-label="Редактор сайта">
      <header>
        <div className="row row--between">
          <h2>Редактор</h2>
          <button className="link editor__peek" onClick={() => setPeek(!peek)}>{peek ? 'Вернуться к настройкам' : 'Посмотреть сайт'}</button>
          <button className="link" onClick={onClose} disabled={site.dirty} title={site.dirty ? 'Сначала сохраните или отмените изменения' : ''}>Закрыть</button>
        </div>
        <div className="chips" role="group" aria-label="Что показать">
          {([['intro', 'Вопросы'], ['success', 'Финал'], ['flowers', 'Цветы'], ['home', 'Ёлка'], ['letters', 'Письма'], ['year', 'Наш год'], ['puzzle', 'Головоломка'], ['surprise', 'Сюрприз'], ['avatar', 'Аватары']] as const).map(([k, label]) => (
            <button key={k} aria-pressed={screen === k} onClick={() => { onScreen(k); setPeek(true); }}>{label}</button>
          ))}
        </div>
        <nav>
          {Object.entries(tabs).map(([k, [label]]) => (
            <button key={k} aria-current={tab === k} onClick={() => {
              setTab(k as keyof typeof tabs);
              if (k === 'intro' || k === 'cat') onScreen('intro');
              if (k === 'tree' || k === 'sections' || k === 'companion' || k === 'lines' || k === 'sleeper') onScreen('home');
              if (k === 'letters' || k === 'year' || k === 'puzzle' || k === 'surprise') onScreen(k);
              if (k === 'avatars') onScreen('avatar');
            }}>{label}</button>
          ))}
        </nav>
      </header>
      <div className="editor__body">{Panel ? <Panel site={site} /> : <General site={site} />}</div>
      <footer>
        <p role="status" className={`editor__status editor__status--${site.state}`}>{site.loadError || STATUS[site.state]}</p>
        <div className="row">
          <button className="button button--quiet" disabled={!site.dirty} onClick={site.cancel}>Отменить</button>
          <button className="button" disabled={!site.dirty || site.state === 'saving'} onClick={site.save}>Сохранить</button>
        </div>
      </footer>
    </aside>
  );
}
