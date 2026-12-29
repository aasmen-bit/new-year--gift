import type { SiteContent, Toy } from '../content/types';
import { Room } from '../features/room/Room';
import { Tree, type TabHint } from '../features/tree/Tree';
import { useAssetUrl } from '../storage/assets';
import './home.css';

export function HomePage({ content, onOpen, hint }: { content: SiteContent; onOpen: (sectionId: string) => void; hint?: TabHint | null }) {
  const { home } = content;
  const bg = useAssetUrl(home.backgroundImageId);
  const header = (
    <header>
      <h1>{home.title}</h1>
      <p>{home.greeting}</p>
    </header>
  );
  const tree = <Tree toys={home.toys} hint={hint} onOpen={(t: Toy) => onOpen(t.sectionId)} />;
  // свой фон, загруженный в редакторе, по-прежнему заменяет оформление
  if (home.backgroundImageId)
    return (
      <main className="home" style={bg ? { backgroundImage: `linear-gradient(rgba(236,228,252,.45), rgba(236,228,252,.45)), url(${bg})` } : undefined}>
        {header}
        {tree}
      </main>
    );
  return (
    <main>
      <Room header={header} sleeperLines={content.sleeper.lines} photo={content.intro.photo}>{tree}</Room>
    </main>
  );
}
