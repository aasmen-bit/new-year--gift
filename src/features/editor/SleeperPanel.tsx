import { useState } from 'react';
import { defaultSleeper } from '../../content/sleeper';
import type { Site } from '../../storage/useSite';
import { LineList } from './LineList';

/** «Реплики котика»: что говорит спящий котик на кресле, когда его разбудили. */
export function SleeperPanel({ site: { draft, update } }: { site: Site }) {
  const lines = draft.sleeper.lines;
  const [preview, setPreview] = useState(lines[0]?.text ?? '');
  const on = lines.filter((l) => l.enabled && l.text.trim()).length;
  return (
    <>
      <p>Нажмите на котика на кресле у ёлки: он проснётся и скажет одну из включённых реплик. Подряд одна и та же не повторяется. Если все реплики выключены, котик просто проснётся молча.</p>
      <h3>Реплики ({on} из {lines.length} включено)</h3>
      <LineList entries={lines} onPreview={setPreview} onChange={(change) => update((d) => { d.sleeper.lines = change(d.sleeper.lines); })} />
      <h3>Как это выглядит</h3>
      <p className="lp-bubble lp-bubble--cat" role="status">{preview.trim() || 'Выберите реплику, чтобы посмотреть'}</p>
      <button className="link link--danger" onClick={() => update((d) => { d.sleeper = structuredClone(defaultSleeper); })}>Вернуть исходные реплики</button>
    </>
  );
}
