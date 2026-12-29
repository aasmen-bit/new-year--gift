import type { Site } from '../../storage/useSite';

/** «Помощники»: включение и частота. */
export function CompanionPanel({ site: { draft, update } }: { site: Site }) {
  const c = draft.companion;
  return (
    <>
      <label className="check">
        <input type="checkbox" checked={c.enabled} onChange={(e) => update((d) => { d.companion.enabled = e.target.checked; })} />
        Помощники включены
      </label>
      <p>Если выключить, помощника нет совсем, и подсказка про вкладку «Аватар» тоже не показывается.</p>
      <label className="check">
        <input type="checkbox" checked={c.autoEnabled} disabled={!c.enabled} onChange={(e) => update((d) => { d.companion.autoEnabled = e.target.checked; })} />
        Самостоятельные появления и реплики
      </label>
      <p>Сюда входят и реплики-реакции на действия (переход к письмам, открытое письмо). Нажатие на помощника работает всегда.</p>
      <p>Помощник появляется сам ровно раз в 30 секунд. Если в этот момент открыто письмо, праздничное окно или карточка события, появление откладывается до ближайшего свободного момента и происходит один раз. Время показа и остальные тонкости лежат в <code>src/features/companion/config.ts</code>.</p>

      <p>Сами реплики, свои ситуации и порядок реплик — на вкладке «Реплики аватаров».</p>
    </>
  );
}
