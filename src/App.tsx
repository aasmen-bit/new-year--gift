import { useCallback, useEffect, useState } from 'react';
import { Editor, type PreviewScreen } from './features/editor/Editor';
import { FlowerShower } from './features/flowers/FlowerShower';
import { HomePage } from './pages/HomePage';
import { LettersPage } from './pages/LettersPage';
import { YearPage } from './pages/YearPage';
import { AvatarPage } from './pages/AvatarPage';
import { PuzzlePage } from './pages/PuzzlePage';
import { SurprisePage } from './pages/SurprisePage';
import { Gate } from './features/editor/Lock';
import { avatarSectionId, lettersSectionId, puzzleSectionId, surpriseSectionId, yearSectionId } from './content/normalize';
import { IntroPage } from './pages/IntroPage';
import { SectionPage } from './pages/SectionPage';
import { Companion, type CompanionContext } from './features/companion/Companion';
import { companionBus } from './features/companion/bus';
import { useAvatarChoice } from './storage/useAvatar';
import { RosterProvider, useRoster } from './features/avatar/roster';
import { useSite } from './storage/useSite';
import { Sky } from './features/scene/Sky';

export function App() {
  const site = useSite();
  return (
    <RosterProvider settings={site.draft.avatar}>
      <Shell site={site} />
    </RosterProvider>
  );
}

function Shell({ site }: { site: ReturnType<typeof useSite> }) {
  const roster = useRoster();
  const avatar = useAvatarChoice();
  const [screen, setScreen] = useState<'intro' | 'home'>('intro');
  const [solved, setSolved] = useState(false); // только для предпросмотра «Финал»
  const [shower, setShower] = useState(0);
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [editor, setEditor] = useState<'closed' | 'ask' | 'open'>('closed');

  // Кнопка «назад» на телефоне возвращает из раздела к ёлке.
  useEffect(() => {
    const onPop = () => setSectionId(history.state?.section ?? null);
    const onHash = () => location.hash === '#edit' && setEditor((e) => (e === 'closed' ? 'ask' : e));
    history.replaceState(null, '');
    onHash();
    addEventListener('popstate', onPop);
    addEventListener('hashchange', onHash);
    return () => {
      removeEventListener('popstate', onPop);
      removeEventListener('hashchange', onHash);
    };
  }, []);

  useEffect(() => {
    if (!site.dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [site.dirty]);

  // для своих ситуаций помощника: «открыт раздел …»
  useEffect(() => {
    if (sectionId) companionBus.emit({ type: 'event', name: 'section', param: sectionId });
  }, [sectionId]);

  const startShower = useCallback(() => setShower((n) => n || Date.now()), []);
  const open = (id: string) => {
    history.pushState({ section: id }, '');
    setSectionId(id);
    scrollTo(0, 0);
  };

  const preview = (p: PreviewScreen) => {
    if (p === 'letters' || p === 'year' || p === 'puzzle' || p === 'surprise' || p === 'avatar') {
      setShower(0);
      setScreen('home');
      const id = p === 'year' ? yearSectionId(site.draft) : p === 'puzzle' ? puzzleSectionId(site.draft) : p === 'surprise' ? surpriseSectionId(site.draft) : p === 'avatar' ? avatarSectionId(site.draft) : lettersSectionId(site.draft);
      if (id && id !== sectionId) open(id);
      return;
    }
    setSectionId(null);
    setShower(0);
    setSolved(p === 'success');
    if (p === 'flowers') setShower(Date.now());
    else setScreen(p === 'home' ? 'home' : 'intro');
  };

  const closeEditor = () => {
    setEditor('closed');
    setSolved(false);
    if (location.hash === '#edit') history.replaceState(history.state, '', location.pathname + location.search);
  };

  if (!site.ready) return <p className="loading">Открываю подарок…</p>;
  const content = site.draft;
  const editing = editor === 'open';
  const letters = content.home.sections.find((s) => s.id === sectionId);

  const avatarSection = avatarSectionId(content);
  // первое посещение: пока персонаж не выбран, игрушка «Аватар» подсвечена
  const avatarToy = content.home.toys.find((t) => t.visible && t.sectionId === avatarSection);
  const picked = roster.find(avatar.selectedId);
  const tabHint = content.companion.enabled && avatar.ready && (!avatar.chosen || !picked || picked.hidden) && avatarToy ? { sectionId: avatarToy.sectionId, text: 'Выбери своего помощника!' } : null;
  const companionContext: CompanionContext =
    !sectionId ? 'home' : sectionId === lettersSectionId(content) ? 'letters' : sectionId === yearSectionId(content) ? 'year' : sectionId === avatarSection ? 'avatar' : sectionId === puzzleSectionId(content) ? 'puzzle' : 'section';

  return (
    <div className={editing ? 'app app--editing' : 'app'}>
      <Sky hidden={!sectionId && screen === 'home'} />
      {sectionId && letters && sectionId === lettersSectionId(content) ? (
        <LettersPage section={letters} letters={content.letters} progress={site.letters} onBack={() => history.back()} />
      ) : sectionId && letters && sectionId === yearSectionId(content) ? (
        <YearPage section={letters} events={content.year.events} onBack={() => history.back()} />
      ) : sectionId && letters && sectionId === avatarSectionId(content) ? (
        <AvatarPage section={letters} onBack={() => history.back()} />
      ) : sectionId && letters && sectionId === puzzleSectionId(content) ? (
        <PuzzlePage section={letters} puzzle={content.puzzle} companion={content.companion} onBack={() => history.back()} />
      ) : sectionId && letters && sectionId === surpriseSectionId(content) ? (
        <SurprisePage section={letters} surprise={content.surprise} onBack={() => history.back()} />
      ) : sectionId ? (
        <SectionPage section={content.home.sections.find((s) => s.id === sectionId)} onBack={() => history.back()} />
      ) : screen === 'intro' ? (
        <IntroPage content={content} startSolved={solved} onDone={startShower} />
      ) : (
        <HomePage content={content} onOpen={open} hint={tabHint} />
      )}
      {shower > 0 && <FlowerShower key={shower} config={content.flowers} onCovered={() => setScreen('home')} onDone={() => setShower(0)} />}
      <Companion
        settings={content.companion}
        context={companionContext}
        suspended={(screen === 'intro' && !sectionId) || shower > 0 || editor !== 'closed'}
        toyNames={content.home.toys.filter((t) => t.visible).map((t) => t.name)}
      />
      {editor === 'closed' && content.showEditorButton && !shower && (
        <button className="editor-toggle" onClick={() => setEditor('ask')} title="Редактор">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8Z" />
            <path d="M10.3 3h3.4l.5 2.5 1.7.7 2.1-1.4 2.4 2.4-1.4 2.1.7 1.7 2.5.5v3.4l-2.5.5-.7 1.7 1.4 2.1-2.4 2.4-2.1-1.4-1.7.7-.5 2.5h-3.4l-.5-2.5-1.7-.7-2.1 1.4-2.4-2.4 1.4-2.1-.7-1.7-2.5-.5v-3.4l2.5-.5.7-1.7-1.4-2.1 2.4-2.4 2.1 1.4 1.7-.7Z" />
          </svg>
          <span>Редактор</span>
        </button>
      )}
      {editor === 'ask' && <Gate lock={content.lock} onOpen={() => setEditor('open')} onCancel={closeEditor} />}
      {editing && <Editor site={site} screen={sectionId && sectionId === lettersSectionId(content) ? 'letters' : sectionId && sectionId === yearSectionId(content) ? 'year' : sectionId && sectionId === puzzleSectionId(content) ? 'puzzle' : sectionId && sectionId === surpriseSectionId(content) ? 'surprise' : solved ? 'success' : shower ? 'flowers' : screen} onScreen={preview} onClose={closeEditor} />}
    </div>
  );
}
